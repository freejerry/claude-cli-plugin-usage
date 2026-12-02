const { describe, it } = require('node:test');
const assert = require('node:assert');
const { render, buildProgressBar, buildSegment } = require('../src/powerline.js');
const { DEFAULT_CONFIG } = require('../src/config.js');
const { getTheme } = require('../src/theme.js');
const { visibleLength } = require('../src/width.js');

const plain = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

describe('powerline', () => {
  describe('buildProgressBar', () => {
    it('renders 0%', () => {
      const bar = buildProgressBar(0, 10);
      assert.strictEqual(bar, '░░░░░░░░░░');
    });

    it('renders 100%', () => {
      const bar = buildProgressBar(100, 10);
      assert.strictEqual(bar, '██████████');
    });

    it('renders 50%', () => {
      const bar = buildProgressBar(50, 10);
      assert.strictEqual(bar, '█████░░░░░');
    });

    it('renders with custom width', () => {
      const bar = buildProgressBar(50, 6);
      assert.strictEqual(bar, '███░░░');
    });
  });

  describe('buildSegment', () => {
    it('renders text with bg and fg color', () => {
      const result = buildSegment(' hello ', 25, 255);
      assert.ok(result.includes('\x1b[48;5;25m'));
      assert.ok(result.includes('\x1b[38;5;255m'));
      assert.ok(result.includes(' hello '));
    });
  });

  describe('render', () => {
    const theme = getTheme('default');

    it('renders full powerline with both rate-limit windows', () => {
      const parsed = {
        modelName: 'Opus 4.6',
        branch: 'main',
        contextPercent: 45,
        contextWindowSize: 200000,
        fiveHourPercent: 32,
        sevenDayPercent: 15,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: null,
      };
      const result = render(parsed, DEFAULT_CONFIG);
      assert.ok(result.includes('Opus 4.6'));
      assert.ok(result.includes('main'));
      assert.ok(result.includes('45%'));
      assert.ok(result.includes('32%'));
      assert.ok(result.includes('15%'));
    });

    it('hides git segment when branch is null', () => {
      const parsed = {
        modelName: 'Sonnet 4.6',
        branch: null,
        contextPercent: 60,
        contextWindowSize: 200000,
        fiveHourPercent: 50,
        sevenDayPercent: 20,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: null,
      };
      const result = render(parsed, DEFAULT_CONFIG);
      assert.ok(result.includes('Sonnet 4.6'));
      assert.ok(!result.includes('\ue0a0'));
    });

    it('shows cost when no rate-limit window is present', () => {
      const parsed = {
        modelName: 'Opus 4.6',
        branch: 'dev',
        contextPercent: 30,
        contextWindowSize: 200000,
        fiveHourPercent: null,
        sevenDayPercent: null,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: 4.56,
      };
      const result = render(parsed, DEFAULT_CONFIG);
      assert.ok(result.includes('$4.56'));
      assert.ok(!result.includes('5h'));
    });

    it('shows only the windows that are present, no placeholder', () => {
      const parsed = {
        modelName: 'Fable 5.2',
        branch: null,
        contextPercent: 7,
        contextWindowSize: 1000000,
        fiveHourPercent: null,
        sevenDayPercent: 21,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: 0.79,
      };
      const result = plain(render(parsed, DEFAULT_CONFIG));
      assert.ok(result.includes('⚡ 7d 21% '));
      assert.ok(!result.includes('5h'));
      assert.ok(!result.includes('—'));
      assert.ok(!result.includes('$'), 'rate limits win over cost');
    });

    it('shows cost, not empty rate limits, for a 1M-context session without rate limits', () => {
      const parsed = {
        modelName: 'Opus 5.5',
        branch: null,
        contextPercent: 7,
        contextWindowSize: 1000000,
        fiveHourPercent: null,
        sevenDayPercent: null,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: 2.5,
      };
      const result = plain(render(parsed, DEFAULT_CONFIG));
      assert.ok(result.includes('$2.50'));
      assert.ok(!result.includes('5h') && !result.includes('7d'));
    });

    it('pads the first line to COLUMNS minus the 4 columns Claude Code reserves', () => {
      const saved = process.env.COLUMNS;
      process.env.COLUMNS = '120';
      try {
        const parsed = { modelName: 'Opus 5.5', contextPercent: 45, sevenDayPercent: 15 };
        const [first] = render(parsed, DEFAULT_CONFIG).split('\n');
        assert.strictEqual(visibleLength(first), 116);
      } finally {
        if (saved === undefined) delete process.env.COLUMNS;
        else process.env.COLUMNS = saved;
      }
    });

    it('hides last segment when there are no rate limits and no cost', () => {
      const parsed = {
        modelName: 'Sonnet 4.6',
        branch: 'main',
        contextPercent: 20,
        contextWindowSize: 200000,
        fiveHourPercent: null,
        sevenDayPercent: null,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: null,
      };
      const result = render(parsed, DEFAULT_CONFIG);
      assert.ok(result.includes('Sonnet 4.6'));
      assert.ok(result.includes('20%'));
      assert.ok(!result.includes('5h'));
      assert.ok(!result.includes('$'));
    });

    it('respects custom segment order', () => {
      const parsed = {
        modelName: 'Opus 4.6',
        branch: 'main',
        contextPercent: 50,
        contextWindowSize: 200000,
        fiveHourPercent: 10,
        sevenDayPercent: 5,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: null,
      };
      const config = { ...DEFAULT_CONFIG, segments: ['context', 'model'] };
      const result = render(parsed, config);
      const ctxIdx = result.indexOf('50%');
      const modelIdx = result.indexOf('Opus 4.6');
      assert.ok(ctxIdx < modelIdx, 'context should appear before model');
    });

    it('renders second line with session name', () => {
      const parsed = {
        modelName: 'Opus 4.6',
        branch: 'main',
        contextPercent: 45,
        contextWindowSize: 200000,
        fiveHourPercent: null,
        sevenDayPercent: null,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: null,
        sessionName: 'mvp',
      };
      const result = render(parsed, DEFAULT_CONFIG);
      assert.ok(result.includes('\n'), 'output should contain a newline');
      assert.ok(result.includes('📁 mvp'), 'second line should show session');
    });

    it('omits second line entirely when disabled', () => {
      const parsed = {
        modelName: 'Opus 4.6',
        branch: 'main',
        contextPercent: 45,
        contextWindowSize: 200000,
        fiveHourPercent: null,
        sevenDayPercent: null,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: null,
        sessionName: 'mvp',
      };
      const config = {
        ...DEFAULT_CONFIG,
        secondLine: { enabled: false, show: ['session', 'resets'] },
      };
      const result = render(parsed, config);
      assert.ok(!result.includes('\n'), 'output should not contain a newline');
      assert.ok(!result.includes('📁'), 'no session icon');
    });

    it('omits second line when sessionName is null and no resets available', () => {
      const parsed = {
        modelName: 'Opus 4.6',
        branch: null,
        contextPercent: 45,
        contextWindowSize: 200000,
        fiveHourPercent: null,
        sevenDayPercent: null,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: null,
        sessionName: null,
      };
      const result = render(parsed, DEFAULT_CONFIG);
      assert.ok(!result.includes('\n'), 'no newline when second line would be empty');
    });

    it('renders second line with 5h and 7d countdown', () => {
      const NOW = 1_700_000_000;
      const parsed = {
        modelName: 'Opus 4.6',
        branch: 'main',
        contextPercent: 45,
        contextWindowSize: 200000,
        fiveHourPercent: 32,
        sevenDayPercent: 15,
        fiveHourResetsAt: NOW + 2 * 3600 + 15 * 60, // 2h15m
        sevenDayResetsAt: NOW + 3 * 86400 + 12 * 3600, // 3d12h
        costUsd: null,
        sessionName: 'mvp',
      };
      const result = render(parsed, DEFAULT_CONFIG, NOW);
      assert.ok(result.includes('📁 mvp'));
      assert.ok(plain(result).includes('↻ 5h 2h15m'));
      assert.ok(plain(result).includes('7d 3d12h'));
      // countdown value is colored, label is not
      assert.ok(result.includes(`↻ 5h ${'\x1b[38;5;'}`));
    });

    it('shows the plan name between session and resets', () => {
      const NOW = 1_700_000_000;
      const parsed = {
        modelName: 'Fable 5.2',
        sevenDayPercent: 21,
        sevenDayResetsAt: NOW + 2 * 86400,
        costUsd: 0.79,
        sessionName: 'mvp',
        planName: 'Ultra',
      };
      const second = plain(render(parsed, DEFAULT_CONFIG, NOW)).split('\n')[1];
      assert.strictEqual(second, '📁 mvp │ 👤 Ultra │ ↻ 7d 2d0h');
    });

    it('shows the plan name before the first response, when nothing is billed yet', () => {
      const parsed = { modelName: 'Fable 5.2', costUsd: 0, sessionName: 'mvp', planName: 'Ultra' };
      assert.ok(plain(render(parsed, DEFAULT_CONFIG)).includes('📁 mvp │ 👤 Ultra'));
    });

    it('hides the plan name for a pay-per-use session (cost, no rate limits)', () => {
      const parsed = { modelName: 'Opus 5.5', costUsd: 2.5, sessionName: 'mvp', planName: 'Ultra' };
      const result = plain(render(parsed, DEFAULT_CONFIG));
      assert.ok(result.includes('$2.50'));
      assert.ok(!result.includes('Ultra'));
    });

    it('hides resets block when no rate-limit window is present', () => {
      const NOW = 1_700_000_000;
      const parsed = {
        modelName: 'Opus 4.6',
        branch: 'main',
        contextPercent: 45,
        contextWindowSize: 200000,
        fiveHourPercent: null,
        sevenDayPercent: null,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: 1.23,
        sessionName: 'mvp',
      };
      const result = render(parsed, DEFAULT_CONFIG, NOW);
      assert.ok(result.includes('📁 mvp'));
      assert.ok(!result.includes('↻'), 'no reset icon without rate limits');
    });

    it('shows only 7d when 5h resets_at is null', () => {
      const NOW = 1_700_000_000;
      const parsed = {
        modelName: 'Opus 4.6',
        branch: 'main',
        contextPercent: 45,
        contextWindowSize: 200000,
        fiveHourPercent: 32,
        sevenDayPercent: 15,
        fiveHourResetsAt: null,
        sevenDayResetsAt: NOW + 2 * 86400,
        costUsd: null,
        sessionName: 'mvp',
      };
      const result = render(parsed, DEFAULT_CONFIG, NOW);
      assert.ok(!result.includes('↻ 5h'), 'no 5h label in resets block');
      assert.ok(plain(result).includes('↻ 7d 2d0h'));
    });

    it('shows em-dash when reset is in the past', () => {
      const NOW = 1_700_000_000;
      const parsed = {
        modelName: 'Opus 4.6',
        branch: 'main',
        contextPercent: 45,
        contextWindowSize: 200000,
        fiveHourPercent: 32,
        sevenDayPercent: 15,
        fiveHourResetsAt: NOW - 60,
        sevenDayResetsAt: NOW + 86400,
        costUsd: null,
        sessionName: 'mvp',
      };
      const result = render(parsed, DEFAULT_CONFIG, NOW);
      assert.ok(plain(result).includes('5h —'));
    });

    it('honors custom secondLine.show order and filtering', () => {
      const NOW = 1_700_000_000;
      const parsed = {
        modelName: 'Opus 4.6',
        branch: 'main',
        contextPercent: 45,
        contextWindowSize: 200000,
        fiveHourPercent: 32,
        sevenDayPercent: 15,
        fiveHourResetsAt: NOW + 3600,
        sevenDayResetsAt: NOW + 86400,
        costUsd: null,
        sessionName: 'mvp',
      };
      const config = {
        ...DEFAULT_CONFIG,
        secondLine: { enabled: true, show: ['resets'] },
      };
      const result = render(parsed, config, NOW);
      assert.ok(!result.includes('📁'), 'session hidden');
      assert.ok(result.includes('↻'), 'resets shown');
    });

    it('renders second line alone when first line has no segments', () => {
      const parsed = {
        modelName: null,
        branch: null,
        contextPercent: null,
        contextWindowSize: null,
        fiveHourPercent: null,
        sevenDayPercent: null,
        fiveHourResetsAt: null,
        sevenDayResetsAt: null,
        costUsd: null,
        sessionName: 'mvp',
      };
      const config = { ...DEFAULT_CONFIG, segments: [] };
      const result = render(parsed, config);
      assert.ok(!result.startsWith('\n'), 'should not have leading newline');
      assert.ok(result.includes('📁 mvp'));
    });
  });
});
