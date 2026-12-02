#!/usr/bin/env node
'use strict';

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseInput } = require('../src/parser.js');
const { render } = require('../src/powerline.js');
const { loadConfig } = require('../src/config.js');

const debugLog = process.env.CLAUDE_CLI_PLUGIN_DEBUG;

// The plan isn't on stdin. Claude Code's own state file carries the display
// name it shows ("Pro", "Max", "Ultra"). That file is not a documented
// interface, so anything unexpected means no label rather than a guess.
function planName() {
  try {
    const dir = process.env.CLAUDE_CONFIG_DIR || os.homedir();
    const state = JSON.parse(fs.readFileSync(path.join(dir, '.claude.json'), 'utf8'));
    const name = state.oauthAccount?.planDisplayName;
    if (typeof name !== 'string') return null;
    // Read from disk, printed to a terminal: no control characters, bounded length.
    return name.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 24) || null;
  } catch {
    return null;
  }
}

// stdin only carries a branch in --worktree sessions (worktree.branch), so
// everywhere else we ask git. Detached HEAD / not a repo / no git → null.
// ponytail: one subprocess per render, cache by cwd if it ever shows as lag.
function gitBranch(cwd) {
  if (typeof cwd !== 'string' || !cwd) return null;
  try {
    return execFileSync('git', ['branch', '--show-current'], {
      cwd, encoding: 'utf8', timeout: 1000, stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() || null;
  } catch {
    return null;
  }
}

let data = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { data += chunk; });
process.stdin.on('end', () => {
  let output = '';
  let status = 'ok';
  try {
    const raw = JSON.parse(data);
    const parsed = parseInput(raw);
    const config = loadConfig();
    if (parsed.branch == null && config.segments.includes('git')) {
      parsed.branch = gitBranch(raw?.workspace?.current_dir);
    }
    if (config.secondLine.enabled && config.secondLine.show.includes('plan')) {
      parsed.planName = planName();
    }
    output = render(parsed, config);
    process.stdout.write(output ? output + '\n' : output);
  } catch (err) {
    status = 'parse-error';
    output = '[claude-cli-plugin-usage: parse error]';
    process.stdout.write(output + '\n');
  }
  if (debugLog) {
    try {
      fs.appendFileSync(
        debugLog,
        `=== ${new Date().toISOString()} [${status}] COLUMNS=${process.env.COLUMNS ?? ''} ===\nSTDIN:\n${data}\nSTDOUT:\n${output}\n\n`
      );
    } catch {}
  }
});
