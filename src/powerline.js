'use strict';

const { getTheme, ansi256Bg, ansi256Fg, reset, buildTransition } = require('./theme.js');
const { formatResetDelta } = require('./format-duration.js');
const { visibleLength, getMaxLineWidth } = require('./width.js');

function buildProgressBar(percent, width) {
  const filled = Math.round((percent / 100) * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

function buildSegment(text, bgColor, fgColor) {
  return `${ansi256Bg(bgColor)}${ansi256Fg(fgColor)}${text}${reset()}`;
}

function getContextBgColor(percent, thresholds, theme) {
  if (percent >= thresholds.danger) return theme.contextDanger;
  if (percent >= thresholds.warn) return theme.contextWarn;
  return theme.contextOk;
}

function getRateLimitColor(percent, thresholds, theme) {
  if (percent >= thresholds.danger) return theme.contextDanger;
  return theme.textLight;
}

// Reset countdown: bright so it reads at a glance, green once relief is under
// an hour away. ponytail: fixed threshold, make it config if asked.
function getResetColor(resetsAt, now, theme) {
  return resetsAt - now <= 3600 ? theme.contextOk : theme.textLight;
}

function buildModelSegment(parsed, theme) {
  if (!parsed.modelName) return null;
  return { text: ` 🧠 ${parsed.modelName} `, bg: theme.model, fg: theme.textLight };
}

function buildGitSegment(parsed, theme) {
  if (!parsed.branch) return null;
  // \ue0a0 = powerline branch glyph, kept as an escape so tools can't silently drop it.
  return { text: ` \ue0a0 ${parsed.branch} `, bg: theme.git, fg: theme.textLight };
}

function buildContextSegment(parsed, config, theme) {
  if (parsed.contextPercent == null) return null;
  const pct = Math.round(parsed.contextPercent);
  const bar = buildProgressBar(pct, config.contextBar.width);
  const bg = getContextBgColor(pct, config.contextBar.thresholds, theme);
  return { text: ` ${bar} ${pct}% `, bg, fg: theme.textLight };
}

function rateLimitWindows(parsed) {
  return [['5h', parsed.fiveHourPercent], ['7d', parsed.sevenDayPercent]]
    .filter(([, percent]) => percent != null);
}

// Spend without any rate-limit window: the session is billed per use (API key
// or similar), whatever subscription the stored login says.
function isPayPerUse(parsed) {
  return rateLimitWindows(parsed).length === 0 && parsed.costUsd > 0;
}

// Driven by what Claude Code sent, not by a guessed plan: each rate-limit
// window can be absent on its own, and sessions with none are pay-per-use.
function buildRatelimitSegment(parsed, config, theme) {
  const windows = rateLimitWindows(parsed);
  if (windows.length === 0) {
    if (!isPayPerUse(parsed)) return null;
    return { text: ` 💰 $${parsed.costUsd.toFixed(2)} `, bg: theme.ratelimit, fg: theme.textLight };
  }
  const light = ansi256Fg(theme.textLight);
  const text = windows.map(([label, percent]) => {
    const pct = Math.round(percent);
    const color = ansi256Fg(getRateLimitColor(pct, config.ratelimit.thresholds, theme));
    return `${label} ${color}${pct}%${light}`;
  }).join(' │ ');
  return { text: ` ⚡ ${text} `, bg: theme.ratelimit, fg: theme.textLight };
}

const SEGMENT_BUILDERS = {
  model: (parsed, _config, theme) => buildModelSegment(parsed, theme),
  git: (parsed, _config, theme) => buildGitSegment(parsed, theme),
  context: buildContextSegment,
  ratelimit: buildRatelimitSegment,
};

function renderFirstLine(parsed, config, theme) {
  const segments = [];

  for (const name of config.segments) {
    const builder = SEGMENT_BUILDERS[name];
    if (!builder) continue;
    const seg = builder(parsed, config, theme);
    if (seg) segments.push(seg);
  }

  if (segments.length === 0) return '';

  // Build content: segments with arrows between them, NO trailing arrow
  let contentParts = [];
  let contentVisLen = 0;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const segStr = buildSegment(seg.text, seg.bg, seg.fg);
    contentParts.push(segStr);
    contentVisLen += visibleLength(seg.text);

    if (i + 1 < segments.length) {
      const arrow = buildTransition(seg.bg, segments[i + 1].bg);
      contentParts.push(arrow);
      contentVisLen += visibleLength(arrow);
    }
  }

  let output = contentParts.join('');

  // Pad remaining width with last segment's bg, then trailing arrow
  const maxWidth = getMaxLineWidth();
  const lastBg = segments[segments.length - 1].bg;
  // Trailing arrow: last segment bg → default terminal bg
  const trailingArrow = buildTransition(lastBg, null);
  const remaining = maxWidth - contentVisLen - visibleLength(trailingArrow);
  if (remaining > 0) {
    output += `${ansi256Bg(lastBg)}${' '.repeat(remaining)}`;
  }
  output += trailingArrow;

  return output;
}

function renderSecondLine(parsed, config, theme, now) {
  if (!config.secondLine?.enabled) return '';
  const show = config.secondLine.show || [];
  if (show.length === 0) return '';

  const text = ansi256Fg(theme.secondaryText);
  const dim = ansi256Fg(theme.secondaryDim);
  const sep = `${dim} │ ${text}`;

  const blocks = [];
  for (const name of show) {
    if (name === 'session' && parsed.sessionName) {
      blocks.push(`📁 ${parsed.sessionName}`);
    } else if (name === 'plan' && parsed.planName && !isPayPerUse(parsed)) {
      blocks.push(`👤 ${parsed.planName}`);
    } else if (name === 'resets') {
      const fiveHourDelta = formatResetDelta(parsed.fiveHourResetsAt, now);
      const sevenDayDelta = formatResetDelta(parsed.sevenDayResetsAt, now);
      const parts = [];
      const val = (delta, resetsAt) =>
        `${ansi256Fg(getResetColor(resetsAt, now, theme))}${delta}${text}`;
      if (fiveHourDelta != null) parts.push(`5h ${val(fiveHourDelta, parsed.fiveHourResetsAt)}`);
      if (sevenDayDelta != null) parts.push(`7d ${val(sevenDayDelta, parsed.sevenDayResetsAt)}`);
      if (parts.length > 0) {
        blocks.push(`↻ ${parts.join(sep)}`);
      }
    }
  }

  if (blocks.length === 0) return '';
  return `${text}${blocks.join(sep)}${reset()}`;
}

function render(parsed, config, now = Math.floor(Date.now() / 1000)) {
  const theme = getTheme(config.theme);
  const first = renderFirstLine(parsed, config, theme);
  const second = renderSecondLine(parsed, config, theme, now);
  if (!first && !second) return '';
  if (!second) return first;
  if (!first) return second;
  return `${first}\n${second}`;
}

module.exports = { render, renderFirstLine, renderSecondLine, buildProgressBar, buildSegment };
