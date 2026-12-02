const { describe, it } = require('node:test');
const assert = require('node:assert');
const { visibleLength, getMaxLineWidth } = require('../src/width.js');

describe('width', () => {
  describe('visibleLength', () => {
    it('counts plain ASCII as 1 each', () => {
      assert.strictEqual(visibleLength('hello'), 5);
    });

    it('counts emoji as 2 wide', () => {
      assert.strictEqual(visibleLength('🧠'), 2);
    });

    it('ignores ANSI codes', () => {
      assert.strictEqual(visibleLength('\x1b[48;5;25mAB\x1b[0m'), 2);
    });

    it('counts powerline arrow as a single cell', () => {
      assert.strictEqual(visibleLength('\ue0b0'), 1);
    });

    it('counts CJK as 2 wide', () => {
      assert.strictEqual(visibleLength('中文'), 4);
    });
  });

  describe('getMaxLineWidth', () => {
    const withColumns = (value, fn) => {
      const savedEnv = process.env.COLUMNS;
      const savedOut = process.stdout.columns;
      if (value === undefined) delete process.env.COLUMNS;
      else process.env.COLUMNS = value;
      process.stdout.columns = 0;
      try {
        fn();
      } finally {
        if (savedEnv === undefined) delete process.env.COLUMNS;
        else process.env.COLUMNS = savedEnv;
        process.stdout.columns = savedOut;
      }
    };

    it('uses COLUMNS minus the 4 columns Claude Code reserves', () => {
      withColumns('120', () => assert.strictEqual(getMaxLineWidth(), 116));
    });

    it('falls back to an 80-column terminal when COLUMNS is unset or junk', () => {
      withColumns(undefined, () => assert.strictEqual(getMaxLineWidth(), 76));
      withColumns('wide', () => assert.strictEqual(getMaxLineWidth(), 76));
    });
  });
});
