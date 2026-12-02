# claude-cli-plugin-usage

**Powerline-style status line for the [Claude Code CLI](https://claude.ai/code)** — see your model, git branch, context usage, rate limits, and reset countdowns at a glance.

[![npm version](https://img.shields.io/npm/v/claude-cli-plugin-usage.svg)](https://www.npmjs.com/package/claude-cli-plugin-usage)
[![npm downloads](https://img.shields.io/npm/dm/claude-cli-plugin-usage.svg)](https://www.npmjs.com/package/claude-cli-plugin-usage)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org)
[![Tests](https://img.shields.io/badge/tests-81%20passing-brightgreen.svg)](#testing)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)
[![Status](https://img.shields.io/badge/status-experimental%20v0.1.0-orange.svg)](#roadmap)
[![AI Generated](https://img.shields.io/badge/🤖%20AI-generated-8A2BE2.svg)](#-ai-generated-project)

```
 🧠 Opus 4.6  main  ████████░░ 78%  ⚡ 5h 32% │ 7d 15% 
📁 mvp │ ↻ 5h 2h15m │ 7d 3d12h
```

---

> ## 🤖 AI-Generated Project
>
> **This project was designed, implemented, tested, and documented by an AI agent (Claude / Claude Code).**
> Every module, test, and doc — including this README — was produced through agent-driven development.
> It works and is covered by tests, but treat it as an experiment: review the code before relying on it in
> a critical setup, and see [Known Limitations](#known-limitations) for issues the agents deliberately left open.

---

## Table of Contents

- [Features](#features)
- [Installation](#installation)
- [Usage](#usage)
- [For AI Agents](#for-ai-agents)
- [Configuration](#configuration)
- [How It Works](#how-it-works)
- [Project Structure](#project-structure)
- [Development](#development)
- [Testing](#testing)
- [Roadmap](#roadmap)
- [Known Limitations](#known-limitations)
- [Contributing](#contributing)
- [Troubleshooting](#troubleshooting)
- [Requirements](#requirements)
- [License](#license)
- [Acknowledgements](#acknowledgements)

## Features

- **Powerline visual style** — ANSI 256-color segments with arrow transitions
- **Adapts to your plan** — shows whatever Claude Code reports: rate limits for subscribers, cost for API usage, with no configuration
- **Dynamic context bar** — green → yellow → red as context usage climbs
- **Rate-limit tracking** — the 5-hour and 7-day windows your plan has (Pro / Max: both; verified Ultra: 7-day only)
- **Reset countdowns** — time until each rate-limit window resets
- **Cost tracking** — cumulative session cost in USD (sessions without rate limits, e.g. API users)
- **Session name line** — worktree / project / directory, at a glance
- **Plan label** — your subscription's name (Pro, Max, Ultra) as Claude Code itself shows it
- **Zero config** — sensible defaults out of the box; fully customizable when you want it
- **Zero dependencies** — pure Node.js standard library
- **Cross-platform** — macOS, Linux, Windows

## Installation

Two ways to install — both end up adding a `statusLine` entry to your `settings.json`:

- **npm** (fully automatic) — recommended for most users.
- **Claude Code plugin** — via `/plugin`; you run one command afterward to enable the status line.

### Via npm (recommended)

```bash
npm install -g claude-cli-plugin-usage
```

The `postinstall` script automatically wires the status line into `~/.claude/settings.json`.

### From source

```bash
git clone https://github.com/freejerry/claude-cli-plugin-usage.git
cd claude-cli-plugin-usage
npm install -g .
```

### As a Claude Code plugin

The repo doubles as its own plugin marketplace. In Claude Code:

```
/plugin marketplace add freejerry/claude-cli-plugin-usage
/plugin install claude-cli-plugin-usage@claude-cli-plugin-usage
```

A plugin can't set the status line on its own, so enable it afterward with the bundled command:

```
/claude-cli-plugin-usage:enable-statusline
```

It resolves the tool's `bin/cli.js` — first from the plugin cache, then falling back to a global npm install (`command -v claude-cli-plugin-usage`), and finally asking you — then merges `{ "statusLine": { "type": "command", "command": "node <absolute-path>/bin/cli.js", "padding": 0, "refreshInterval": 60 } }` into your `settings.json`. (Claude Code does **not** expand `${CLAUDE_PLUGIN_ROOT}` in the `statusLine` field, so a real absolute path is written; re-run the command after updating the plugin.) Claude Code reloads `settings.json` when it is saved, so no restart is needed.

### Manual setup

If automatic configuration didn't run, add this to `~/.claude/settings.json` (merge into existing keys — don't overwrite the file):

```json
{
  "statusLine": {
    "type": "command",
    "command": "claude-cli-plugin-usage",
    "padding": 0,
    "refreshInterval": 60
  }
}
```

`refreshInterval` re-runs the command every 60 seconds so the reset countdowns keep ticking while the session is idle. Keep `padding` at `0`: the first line is sized to fill the terminal width Claude Code reports. Claude Code reloads `settings.json` when it is saved, so no restart is needed.

## Usage

Once installed and wired up, the status line renders automatically at the bottom of every Claude Code session. Claude Code pipes a JSON status payload to the command on stdin; this tool parses it and prints one or two colored lines.

**First line** — Powerline segments:

| Segment | Shows | When |
|---------|-------|------|
| 🧠 Model | Current model name | Always |
|  Git | Current branch, read from git in the current directory (hidden outside a git repo or on a detached HEAD) | Always |
| Context | Usage bar + percentage | Always |
| ⚡ Rate Limits | Usage of each window Claude Code reports: `5h`, `7d`, or both | Subscribers (Pro / Max / Ultra) |
| 💰 Cost | Session cost in USD | No rate limits reported (e.g. API) |

**Second line** — a low-key gray line:

- **📁 Session name** — worktree name, or project folder (fallback: current directory)
- **👤 Plan** — your subscription's display name, e.g. `👤 Ultra`. Claude Code doesn't send this to status lines, so it is read from `oauthAccount.planDisplayName` in Claude Code's state file (`~/.claude.json`, or `$CLAUDE_CONFIG_DIR/.claude.json`). That file is not a documented interface: if the field is missing the label is simply omitted. Hidden for pay-per-use sessions (cost but no rate limits)
- **↻ Reset countdowns** — time until each reported window (5h, 7d) resets; the value is highlighted, turning green when the reset is under an hour away

The second line is omitted when there's nothing to show and can be disabled via [configuration](#configuration).

## For AI Agents

Point any Claude Code agent at the self-contained, copy-paste-runnable install guide so it can install, wire up, and **verify** this tool in a single conversation:

- In-repo: [`docs/agent-install.md`](docs/agent-install.md)
- Raw URL: `https://raw.githubusercontent.com/freejerry/claude-cli-plugin-usage/main/docs/agent-install.md`

## Configuration

All configuration is optional. To customize, create `~/.claude/claude-cli-plugin-usage.json`. Any omitted key falls back to its default:

```json
{
  "theme": "default",
  "segments": ["model", "git", "context", "ratelimit"],
  "contextBar": {
    "width": 10,
    "thresholds": { "warn": 60, "danger": 80 }
  },
  "ratelimit": {
    "thresholds": { "warn": 60, "danger": 80 }
  },
  "secondLine": {
    "enabled": true,
    "show": ["session", "plan", "resets"]
  }
}
```

### Options

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `theme` | string | `"default"` | Color theme — `default`, `minimal`, or `solarized` |
| `segments` | string[] | `["model","git","context","ratelimit"]` | First-line segment order; also acts as show/hide |
| `contextBar.width` | number | `10` | Width of the context progress bar, in cells |
| `contextBar.thresholds.warn` | number | `60` | % at which the bar turns yellow |
| `contextBar.thresholds.danger` | number | `80` | % at which the bar turns red |
| `ratelimit.thresholds.warn` | number | `60` | Rate-limit warning threshold |
| `ratelimit.thresholds.danger` | number | `80` | % at which rate-limit text turns red |
| `secondLine.enabled` | boolean | `true` | Set `false` for single-line output |
| `secondLine.show` | string[] | `["session","plan","resets"]` | Which second-line blocks to render, in order |

### Themes

- `default` — deep blue, purple, green/yellow/red
- `minimal` — monochrome with color alerts only
- `solarized` — solarized palette

### Segment order

Reorder or hide first-line segments by editing `segments`:

```json
{ "segments": ["context", "model"] }
```

## How It Works

A simple stdin → stdout pipeline, each stage a small pure module:

```
Claude Code
    │  (JSON status payload on stdin)
    ▼
┌─────────────────────────────────────────────────────────┐
│ bin/cli.js — read stdin, orchestrate, write stdout       │
└─────────────────────────────────────────────────────────┘
    │            │              │                │
    ▼            ▼              ▼                ▼
 parser.js    git           config.js      powerline.js
 (raw JSON   (current      (defaults +    (render segments +
  → fields)   branch)       user overrides) second line)
                                                │
                                    theme.js · width.js · format-duration.js
    │
    ▼  (ANSI-colored line(s) on stdout)
Claude Code status bar
```

- **`parser.js`** — extracts a clean field set from Claude Code's raw JSON.
- **`bin/cli.js`** — also asks `git` for the current branch (Claude Code only sends one in `--worktree` sessions) and reads the plan name from Claude Code's state file.
- **`config.js`** — loads `~/.claude/claude-cli-plugin-usage.json` and deep-merges over defaults.
- **`powerline.js`** — builds segments and lays out the two lines. There is no plan detection: rate-limit windows are shown when present, otherwise the session cost.
- **`theme.js`** — ANSI 256-color palettes and powerline transitions.
- **`width.js`** — visible-width measurement (emoji/CJK-aware) and the usable line width (`COLUMNS` − 4).
- **`format-duration.js`** — human-readable reset countdowns (`2h15m`, `3d12h`).

## Project Structure

```
claude-cli-plugin-usage/
├── .claude-plugin/
│   ├── plugin.json         # Claude Code plugin manifest
│   └── marketplace.json    # self-hosted marketplace entry
├── commands/
│   └── enable-statusline.md # /claude-cli-plugin-usage:enable-statusline
├── bin/cli.js              # entry point — stdin/stdout orchestration
├── src/
│   ├── parser.js           # raw JSON → clean fields
│   ├── config.js           # defaults + user override merge
│   ├── powerline.js        # segment building + layout
│   ├── theme.js            # ANSI color themes
│   ├── width.js            # visible-width / line-width helpers
│   └── format-duration.js  # reset-countdown formatting
├── scripts/
│   ├── postinstall.js      # auto-inject statusLine into settings.json
│   └── preuninstall.js     # remove it on uninstall
├── tests/                  # node:test suites + fixtures
└── docs/
    └── agent-install.md    # LLM-oriented install guide
```

## Development

```bash
git clone https://github.com/freejerry/claude-cli-plugin-usage.git
cd claude-cli-plugin-usage
npm install          # no runtime deps; installs nothing but sets up the repo
npm test             # run the full suite
```

Run the renderer locally by piping a sample payload:

```bash
echo '{"model":{"display_name":"Opus 5.5"},"workspace":{"current_dir":"'"$PWD"'"},"context_window":{"used_percentage":78},"rate_limits":{"seven_day":{"used_percentage":15,"resets_at":9999999999}}}' | COLUMNS=100 node bin/cli.js
```

## Testing

Tests use Node's built-in test runner (`node:test`) — no framework, no fixtures beyond a sample JSON file.

```bash
npm test
```

Each `src/` module has a matching `tests/*.test.js` (unit), plus `tests/integration.test.js` exercising the full stdin → stdout pipeline. Current status: **84 tests passing**.

## Roadmap

- [x] Publish to npm registry
- [x] Fix the arrow-width undercount
- [ ] Configurable second-line blocks beyond `session` / `plan` / `resets`
- [ ] Additional built-in themes
- [ ] CI workflow (lint + test on push)

## Known Limitations

- **Experimental.** As an AI-generated project, edge cases in unusual terminals or payload shapes may not be fully covered.

## Contributing

Everyone's welcome to help maintain this — no ceremony required.

Open an issue, or send a PR. If you're adding logic, a quick `npm test` to keep it green is appreciated. That's it.

## Troubleshooting

- **No arrows / boxes shown** → your terminal needs a [Powerline-compatible font](https://github.com/powerline/fonts).
- **Second line missing** → expected when there's nothing to show (no session name, no rate limits), or `secondLine.enabled` is `false`.
- **Rate-limit / reset segments absent** → Claude Code only sends `rate_limits` to Pro / Max / Ultra subscribers, and only after the first response of a session. Each window is sent separately: verified Ultra accounts have no 5-hour limit, so they see `7d` only.
- **`[claude-cli-plugin-usage: parse error]`** → the stdin JSON was malformed; check what Claude Code is sending.
- **Nothing changes in Claude Code** → settings reload on save, so a restart isn't needed. If the line stays blank, accept the workspace trust dialog for the folder, check that `disableAllHooks` isn't set, and run `claude --debug` to see the command's stderr.

## Requirements

- Node.js ≥ 18 (already present if you use Claude Code)
- A terminal with ANSI 256-color support
- A [Powerline-compatible font](https://github.com/powerline/fonts) for arrow glyphs

## License

[MIT](LICENSE)

## Acknowledgements

- Built for the [Claude Code CLI](https://claude.ai/code).
- Visual style inspired by [Powerline](https://github.com/powerline/powerline).
- Designed and implemented by AI agents via agent-driven development.
