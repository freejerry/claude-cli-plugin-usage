# Agent Install Guide — claude-cli-plugin-usage

> For LLM/coding agents (e.g. Claude Code). This file is self-contained and copy-paste runnable.
> Goal: install and enable this status line for the human you're helping, then verify it works.
> Raw URL: `https://raw.githubusercontent.com/freejerry/claude-cli-plugin-usage/main/docs/agent-install.md`

## Read first — two ways to install

This tool ships a single `statusLine` command and can be installed **either** way:

- **A) npm package (default, fully automatic)** — `npm install -g claude-cli-plugin-usage`; a postinstall script writes the `statusLine` key into `~/.claude/settings.json` for you. Best for most users. Steps 1–4 below.
- **B) Claude Code plugin** — the repo has a `.claude-plugin/` manifest and its own marketplace, so it's installable via `/plugin`. Note: a plugin **cannot** set the main status line by itself (Claude Code has no plugin-native `statusLine`), so after installing you run one command that writes the `statusLine` key for you. See [Install as a Claude Code plugin](#install-as-a-claude-code-plugin).

Whichever you pick, the status line is ultimately activated by a `statusLine` entry in `settings.json` — the two paths just differ in how that entry gets there.

## Preconditions

- Node.js ≥ 18 — check: `node -v`
- The user runs Claude Code (settings live at `~/.claude/settings.json`).

## Step 1 — Install

```bash
npm install -g claude-cli-plugin-usage
```

The package's postinstall script auto-writes the `statusLine` block into `~/.claude/settings.json`. If npm global installs are unavailable or blocked, skip to **Step 2b**.

Verify the binary resolves:

```bash
command -v claude-cli-plugin-usage
```

## Step 2 — Ensure Claude Code is wired up

### 2a — Confirm auto-config landed

`~/.claude/settings.json` should contain:

```json
{
  "statusLine": { "type": "command", "command": "claude-cli-plugin-usage", "padding": 0, "refreshInterval": 60 }
}
```

If it's already there, you're done — go to **Step 3**.

### 2b — Manual wiring (no global install, or postinstall didn't run)

Merge the `statusLine` key into `~/.claude/settings.json` **without clobbering existing keys**. If the package isn't globally installed, point `command` at `npx`:

```json
{
  "statusLine": { "type": "command", "command": "npx -y claude-cli-plugin-usage", "padding": 0, "refreshInterval": 60 }
}
```

Do a real JSON merge (read → set `statusLine` → write). Do not overwrite the file. `refreshInterval` keeps the reset countdowns ticking while the session is idle.

## Step 3 — Verify output

Pipe a sample Claude Code status payload to the command; expect two ANSI-colored lines:

```bash
echo '{"model":{"display_name":"Opus 5.5"},"context_window":{"used_percentage":78,"context_window_size":200000},"rate_limits":{"five_hour":{"used_percentage":32,"resets_at":9999999999},"seven_day":{"used_percentage":15,"resets_at":9999999999}},"workspace":{"project_dir":"/tmp/mvp"}}' | claude-cli-plugin-usage
```

A non-empty line containing `Opus 5.5` and `78%` means it works. (The git branch segment appears only when `workspace.current_dir` is a git repository.) If you see `[claude-cli-plugin-usage: parse error]`, the stdin JSON was malformed.

## Step 4 — Optional config

Only if the user wants to customize. Write `~/.claude/claude-cli-plugin-usage.json` (all keys optional; omitted keys fall back to defaults):

```json
{
  "theme": "default",
  "segments": ["model", "git", "context", "ratelimit"],
  "contextBar": { "width": 10, "thresholds": { "warn": 60, "danger": 80 } },
  "ratelimit": { "thresholds": { "warn": 60, "danger": 80 } },
  "secondLine": { "enabled": true, "show": ["session", "plan", "resets"] }
}
```

- `theme`: `default` | `minimal` | `solarized`
- `segments`: order + subset of `model`, `git`, `context`, `ratelimit` (also acts as show/hide)
- `secondLine.enabled: false` → single-line output
- `secondLine.show`: subset of `session`, `plan`, `resets` (`plan` = subscription name read from Claude Code's `~/.claude.json`; omitted if unavailable)

## Install as a Claude Code plugin

Alternative to the npm path. In Claude Code:

```
/plugin marketplace add freejerry/claude-cli-plugin-usage
/plugin install claude-cli-plugin-usage@claude-cli-plugin-usage
```

Then enable the status line (a plugin can't set it directly):

```
/claude-cli-plugin-usage:enable-statusline
```

That command locates the plugin's installed `bin/cli.js` and merges this into `~/.claude/settings.json` (with a real absolute path):

```json
{
  "statusLine": { "type": "command", "command": "node /absolute/path/to/plugin/bin/cli.js", "padding": 0, "refreshInterval": 60 }
}
```

⚠️ Claude Code does **not** expand `${CLAUDE_PLUGIN_ROOT}` inside the `statusLine` field — a literal absolute path must be written, so re-run the command after each plugin update. Claude Code reloads `settings.json` when it is saved, so no restart is needed. Configuration (Step 4) works the same for plugin installs.

To do it by hand instead: find the path with `find ~/.claude/plugins -path '*claude-cli-plugin-usage*/bin/cli.js'` and put `node <that-path>` in the `statusLine.command`.

## Uninstall

npm install:

```bash
npm uninstall -g claude-cli-plugin-usage
```

The preuninstall script removes the `statusLine` block it added. For a manual (2b) setup, delete the `statusLine` key yourself.

Plugin install: remove the `statusLine` key from `~/.claude/settings.json`, then `/plugin uninstall claude-cli-plugin-usage@claude-cli-plugin-usage`.

## Troubleshooting

- **No arrows / boxes shown** → terminal needs a [Powerline font](https://github.com/powerline/fonts).
- **Second line missing** → expected when there's nothing to show (no session name, no rate limits), or `secondLine.enabled` is `false`.
- **Rate-limit / reset segments absent** → Claude Code only sends `rate_limits` to Pro / Max / Ultra subscribers, and only after the first response of a session. Each window is sent separately: verified Ultra accounts have no 5-hour limit, so they see `7d` only.
- **Nothing changes in Claude Code** → settings reload on save, so a restart isn't needed. If the line stays blank, accept the workspace trust dialog for the folder, check that `disableAllHooks` isn't set, and run `claude --debug` to see the command's stderr.
