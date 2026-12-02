'use strict';

function stripAnsi(str) {
  return str.replace(/\x1b\[[0-9;]*m/g, '');
}

function visibleLength(str) {
  const stripped = stripAnsi(str);
  // Emoji and CJK characters are typically 2 columns wide
  let len = 0;
  for (const ch of stripped) {
    const code = ch.codePointAt(0);
    if (
      code >= 0x1F000 || // emoji & symbols
      (code >= 0x2600 && code <= 0x27BF) || // misc symbols
      (code >= 0x2B50 && code <= 0x2B55) || // stars
      (code >= 0x4E00 && code <= 0x9FFF) || // CJK
      (code >= 0x3000 && code <= 0x303F)    // CJK punctuation
      // Note: powerline private-use glyphs (U+E0xx) render as a single cell,
      // so they are intentionally NOT width-2 here.
    ) {
      len += 2;
    } else {
      len += 1;
    }
  }
  return len;
}

// Widest line Claude Code shows without cutting it off with "…". stdout is a
// pipe, so Claude Code passes the terminal width in COLUMNS and keeps 4 columns
// for its own spacing. process.stdout.columns only helps manual runs in a TTY.
// ponytail: assumes statusLine.padding is 0 (what the installers write);
// subtract 2×padding here if that ever becomes configurable.
function getMaxLineWidth() {
  return (parseInt(process.env.COLUMNS, 10) || process.stdout.columns || 80) - 4;
}

module.exports = { visibleLength, getMaxLineWidth };
