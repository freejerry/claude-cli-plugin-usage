const { describe, it } = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const CLI_PATH = path.join(__dirname, '..', 'bin', 'cli.js');
const FIXTURE_PATH = path.join(__dirname, 'fixtures', 'sample-input.json');

// Point Claude Code's state lookup at a directory with no .claude.json unless a
// test supplies one, so results don't depend on the plan of whoever runs them.
const NO_STATE_DIR = path.join(os.tmpdir(), 'claude-cli-plugin-usage-no-state');
const run = (input, configDir = NO_STATE_DIR) =>
  execFileSync('node', [CLI_PATH], {
    input,
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_CONFIG_DIR: configDir },
  });

describe('integration: cli.js end-to-end', () => {
  it('renders powerline output for the subscriber fixture', () => {
    const input = fs.readFileSync(FIXTURE_PATH, 'utf8');
    const result = run(input);

    assert.ok(result.includes('Opus 5.5'), 'should contain model name');
    assert.ok(!result.includes('\ue0a0'), 'no git segment: fixture dir is not a repo');
    assert.ok(result.includes('79%') || result.includes('78%'), 'should contain context %');
    assert.ok(result.includes('33%') || result.includes('32%'), 'should contain 5h rate limit');
    assert.ok(result.includes('15%'), 'should contain 7d rate limit');
    assert.ok(result.includes('\x1b['), 'should contain ANSI escape codes');
    assert.ok(result.includes('\x1b[48;5;'), 'should contain powerline background color transitions');
    assert.ok(result.includes('\n'), 'should contain newline separator');
    assert.ok(result.includes('📁'), 'second line should show session');
    assert.ok(result.includes('↻'), 'second line should show reset icon');
    assert.ok(result.includes('project'), 'session name should be project_dir basename');
  });

  it('shows the git branch of workspace.current_dir outside worktree sessions', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-git-'));
    try {
      execFileSync('git', ['init', '-q'], { cwd: repo });
      execFileSync('git', ['symbolic-ref', 'HEAD', 'refs/heads/feat-x'], { cwd: repo });
      const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
      fixture.workspace.current_dir = repo;
      const result = run(JSON.stringify(fixture));
      assert.ok(result.includes('\ue0a0 feat-x '), 'should contain git segment with branch');
    } finally {
      fs.rmSync(repo, { recursive: true, force: true });
    }
  });

  it('shows the plan name from Claude Code state, and nothing when it is unreadable', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-state-'));
    const fixture = fs.readFileSync(FIXTURE_PATH, 'utf8');
    const second = () => run(fixture, dir).replace(/\x1b\[[0-9;]*m/g, '').split('\n')[1];
    try {
      assert.ok(second().startsWith('📁 project │ ↻ 5h'), 'no state file: no plan block');
      fs.writeFileSync(path.join(dir, '.claude.json'),
        JSON.stringify({ oauthAccount: { planDisplayName: 'Ultra\x1b[31m' } }));
      assert.ok(second().startsWith('📁 project │ 👤 Ultra[31m │ ↻ 5h'), 'plan shown, escape byte stripped');
      fs.writeFileSync(path.join(dir, '.claude.json'), '{"oauthAccount":{"planDisplayName":{}}}');
      assert.ok(second().startsWith('📁 project │ ↻ 5h'), 'unexpected shape: no plan block');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('renders gracefully for empty JSON input', () => {
    const result = run('{}');
    assert.strictEqual(result, '');
  });

  it('renders parse error for invalid JSON', () => {
    const result = run('not json');
    assert.ok(result.includes('[claude-cli-plugin-usage: parse error]'));
  });

  it('renders cost when there are no rate_limits, even with 1M context', () => {
    const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
    delete fixture.rate_limits;
    fixture.context_window.context_window_size = 1000000;
    const result = run(JSON.stringify(fixture));
    assert.ok(result.includes('$1.23'), 'should show cost');
    assert.ok(!result.includes('5h'), 'should not show rate limits');
    assert.ok(result.includes('📁'), 'session name still shown');
    assert.ok(!result.includes('↻'), 'no reset icon without rate limits');
  });
});
