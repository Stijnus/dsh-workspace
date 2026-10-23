# DSH ⇄ Claude Code / Codex compatibility: landscape and build options

**Date:** 2026-10-23 · **Installed host:** DeepSeek Harness `0.2.1-rc.2` (desktop app) · **Upstream docs read from:** `deepseek-ai/deepseek-harness@master`
**Star counts:** GitHub API, 2026-10-23 · **Author:** research pass for this workspace

---

## TL;DR

1. DSH's official answer to Claude Code is a **mods bridge** — for *JavaScript hook modules* (`defineMod`, `ctx.claudeCodeMods`), documented with an unusually honest per-event compatibility matrix. It is **not** a general `.claude/` asset loader.
2. **Skills are format-compatible** (`SKILL.md` is the same Agent Skills format) and skills are pluggable via `ctx.skills` / `SkillProvider`, but the host has **no `.claude/skills` provider**. That is the cleanest build seam in the ecosystem.
3. **Commands are a programmatic registry** (`dsh-commands`), not markdown files on disk. `.claude/commands/*.md` therefore needs a plugin.
4. The community gap is filled by **~10 small plugins (2–29★)** in three families — whole-`.claude` loaders, hooks-only bridges, and "run Claude Code itself as the loop". They overlap, and several are partly redundant with the official bridge.
5. Biggest risks: **mods run with full process authority and no sandbox**, overlapping hook plugins **double-fire**, and README compatibility claims are almost entirely **unevidenced**.

---

## 1. The two foreign plugin models

### 1.1 Claude Code — a real plugin package format

A plugin is one directory, declared by `.claude-plugin/plugin.json`, distributed through a repo carrying `.claude-plugin/marketplace.json` ([components](https://code.claude.com/docs/en/plugins/components), [manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference)).

| Component | Path / key | What it is |
|---|---|---|
| Skills | `skills/<name>/SKILL.md` | description loaded at startup, body injected on invoke |
| Commands | `commands/*.md` | legacy single-file slash commands (skills superseded, still supported) |
| Subagents | `agents/*.md` | separate assistant, own context window |
| Hooks | `hooks/hooks.json` | shell commands at lifecycle points |
| MCP servers | `.mcp.json` → `mcpServers` | local + remote tool servers |
| Output styles | `output-styles/` | rewrite reply formatting |
| Channels | manifest `channels` | message channels bound to plugin MCP servers |
| **Mods** | JS module | hooks as JS functions; can draw panes and add commands |

Ecosystem scale: [anthropics/claude-code](https://github.com/anthropics/claude-code) **153k★**; flagship third-party marketplace [obra/superpowers](https://github.com/obra/superpowers) **304k★** — more stars than Codex itself.

### 1.2 Codex — deliberately no plugin format

Extension points, no package/manifest/marketplace ([spec](https://developers.openai.com/codex/skills)):

| Surface | Location | Notes |
|---|---|---|
| Config, providers, MCP | `~/.codex/config.toml` | `[mcp_servers.<name>]`, stdio + streamable HTTP; precedence CLI → profile → root → defaults |
| Custom prompts | `~/.codex/prompts/*.md` | invoked `/prompts:<name>`; `$1`–`$9`, `$ARGUMENTS`, `$KEY` |
| Instructions | `AGENTS.md` chain | global (`AGENTS.override.md` → `AGENTS.md`) then root→cwd; closer file overrides |
| Skills | `.agents/skills/`, `~/.agents/skills/`, `/etc/codex/skills` | `SKILL.md`, name ≤100 chars, description ≤500; `/skills` or `$skill-name` |

---

## 2. What DSH covers officially

### 2.1 Claude Code **mods** bridge — the deepest official integration

Source: [`docs/subsystems/claude-code-mods.md`](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/claude-code-mods.md) (17 KB compatibility matrix, benchmarked against **Claude Code 2.1.287**).

Packaging: a mod is a DSH plugin. `defineMod({ name, version, root, userConfig, register })` wraps the hooks module; it mounts through `cordis.yml` after the bridge. **`plugin.json` and `hooks.json` are not read.** Tiers (`user`/`project`/`managed`) collapse to `user`; `next.to` is rejected.

**Events raised vs. not raised:**

| Raised | Not raised |
|---|---|
| `session.start`, `session.end` (root agent only) | `tool.check`, `tool.describe`, `tool.list`, `tool.register` (served as `$` calls instead) |
| `prompt.submit`, `turn.start`, `turn.complete` | `turn.step` |
| `tool.call` (around `tools/execute`, *after* the harness permission decision) | all other `prompt.*`, `skill.prompt`, `attribution.text`, `command.describe`, `config.*`, other `session.*`, `agent.*`, `plugin.register`, `engine.create`, `telemetry.*` |
| `command.run` | most `ui.*` — `ui.render` only for `AbovePrompt`, once per redraw |
| — | `classic.*` refused at `register` |

**Behavioural deltas:** `next` runs once (a second call returns the first result); timeouts are 10 s own-time / 1 s `.catch`, configurable; `tool.call` cannot rewrite arguments or reroute the call (rewriting is *skipped with a report*, pending a pre-tool input-rewrite proposal) — but `{ deny }`, `{ result }`, and post-`next` observation do work.

**`$` surface:** served — `plugin`, `ui` (subset), `command`, `tool` (registered tools appear as `mcp__<plugin>__<tool>`), `prompt`, `session` (subset), `state`, `store` (4 MiB), `clock`, `fs` (all but `ancestors`), `process` (`run` only, argv without shell), `http`, `env`.
**Rejected (`no implementation`):** `model`, `agent`, `config`, `settings`, `mcp`, `audio`, `telemetry`, `turn`.

**Reality check from the doc itself — real Anthropic example mods assessed:**

| Anthropic example mod | Runnable through the bridge? |
|---|---|
| Token Weather, Blast Radius, Replay Theater (blog post mods) | ✅ yes, unchanged |
| `diff` | ❌ needs `$.settings.read`, `$.telemetry.*`, placed `Pane`, `ui.focus`/`ui.scroll` |
| `agents-md` | ❌ `prompt.context`, `agent.spawn` not raised; `$.fs.ancestors` not served |
| `sec-default` | ❌ managed-tier policy over unraised events |
| `telemetry` | ❌ `telemetry.*`, `engine.create` not raised |

**Security note from the same doc:** *"The hooks module runs in-process with Node's globals, no access rule, and the process's full authority… No sandbox is applied to mods; mount only mods you would run as a plugin."*

### 2.2 Skills — same format, open registry, no `.claude` root

[`docs/subsystems/skills.md`](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/skills.md): the skill family is a **provider registry** (`ctx.skills`, `SkillProvider`, `SkillProviderObservation`). Local provider accepts `<name>/SKILL.md` and flat `<name>.md`; names are kebab-case (`^[a-z0-9]+(?:-[a-z0-9]+)*$`). Dedupe within a layer resolves by **rank → provider order → local order**.

**Verified: the doc contains zero occurrences of "claude"** — `.claude/skills` is not a native root. This is the single clearest gap.

### 2.3 Commands — programmatic, not markdown

[`docs/subsystems/commands.md`](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/commands.md): `dsh-commands` is a human-command **registry service** (`register`, invoke handlers; global definitions, agent-scoped children shadow globals). Nothing scans `commands/*.md` from disk. Hence the gap.

### 2.4 MCP — an in-box client, not a plugin

DSH ships an MCP client (`@deepseek-ai/dsh-mcp-client` per ecosystem entries). MCP servers are **configuration**; community "MCP plugins" are management UIs (`dsh-mcp-manager`, `dsh-mcp-panel`, `dsh-mcp-lens`), not protocol implementations.

### 2.5 `CLAUDE.md` / `AGENTS.md` — ✅ natively read (verified in the installed build)

The community claim is **correct**, and stronger than the docs suggest. Strings in the installed `0.2.1-rc.2` bundle expose the instruction-file config:

- default `instructionFileCandidates: ['AGENTS.md', 'CLAUDE.md']`
- `AGENTS.local.md` / `CLAUDE.local.md` are additive
- the project chain runs **every existing candidate file from the project root down to the session working directory**, broad-to-specific, with `.git` marking the project root

So `CLAUDE.md` needs no plugin. (The `master` docs' `system-prompt.md` simply never names the field.)

---

## 3. Community compatibility plugins

Three families. Star counts 2026-10-23; "—" = not captured.

### 3.1 Whole-`.claude/` asset loaders

| Plugin | ★ | Claimed coverage | Install |
|---|---|---|---|
| [dsh-claude-compat](https://github.com/biedongbin/dsh-claude-compat) | 14 | skills, commands, rules, agents, hooks, MCP; npm `v0.8.4`, "zero migration" | `dsh plugin --profile web add dsh-claude-compat@latest` |
| [dsh-cc-ecosystem](https://github.com/Bcy2020/dsh-cc-ecosystem) | 6 | skills, commands, rules, **permissions allow/deny/ask enforced**, subagents, hooks, MCP; read-only, `.claude/` stays source of truth | `dsh plugin --profile web add dsh-cc-ecosystem@0.4.0` |
| [dsh-dotclaude](https://github.com/RUI-debug769/dsh-dotclaude) | — | deliberately narrow: project/user `.claude/commands/**` + `permissions.deny` (allow/ask reported only, never widened) | `dsh plugin --profile web add dsh-dotclaude` |
| [dsh-claude-move](https://github.com/PerryLink/dsh-claude-move) | 29 | migration wizard: sessions, memories, skills from Claude Code/Codex/OpenCode/Hermes | — |
| [dsh-movein](https://github.com/sjh9714/dsh-movein) | 16 | preview-then-apply import of an existing Claude Code setup | — |
| [dsh-skills-hub](https://github.com/lcthe/dsh-skills-hub) | — | skill manager; import from Codex/Claude Code/ZCode, symlink discovery | — |

### 3.2 Hooks-only bridges

| Plugin | ★ | Mechanism |
|---|---|---|
| [dsh-hooks-plugin](https://github.com/KYinCode/dsh-hooks-plugin) | 3 | `.dsh/hooks.json` using Claude Code's `matcher[] + hooks[]` schema and stdin JSON protocol; 4-layer config (global → preset → project → project-local) |
| [dsh-plugin-hooks](https://github.com/truelove-dreamer/dsh-plugin-hooks) | 2 | `pre-tool` / `post-tool` on `tools/pre-execute` / `tools/post-execute` waterfalls; non-zero pre-tool exit blocks the call (= CC `PreToolUse` error) |
| [hooks-adapter](https://github.com/JohnXu22786/hooks-adapter) | 2 | reads hooks directly from `.claude/settings.json`, `.codex/hooks.json`, `opencode.json` |
| [dsh-hooks](https://github.com/PeterBon/dsh-hooks) | 6 | event→command declared in `cordis.patch.yml` |
| [stent](https://github.com/omdsh-dev/stent) | 18 | Cordis/DSH hook processor |

### 3.3 "Run Claude Code itself" escape hatches

| Plugin | ★ | Approach |
|---|---|---|
| [dsh-claude](https://github.com/Norman-else/dsh-claude) | 15 | Claude Code as a DSH conversation, preserving its native loop, tools, skills, hooks, MCP |
| [claude-in-dsh](https://github.com/GeekRicardo/claude-in-dsh) | — | per-session engine selector (DSH \| Claude Code) |
| [dsh-claude-code-web](https://github.com/zhoulvyuan/dsh-plugin) | — | embeds Claude Code as a workbench panel |
| [deepseek-harness-acp](https://github.com/Fleey/deepseek-harness-acp) | — | registers Codex/Claude Code/Gemini CLI as ACP model providers |

### 3.4 Ports (content, hand-migrated)

[HYClub/deepseek-harness-game-studios](https://github.com/HYClub/deepseek-harness-game-studios) 4★ — Claude Code Game Studios → 76 skills, 49 agents, hook bridge · [oh-my-dsh-slim](https://github.com/ninipa/oh-my-dsh-slim) 15★ — port of `oh-my-opencode-slim` · [behavior-enhancer-generic](https://github.com/Zoria-Lind/behavior-enhancer-generic) 5★

---

## 4. Coverage matrix

| Claude Code component | Official DSH | Community | Verdict |
|---|---|---|---|
| **Mods (JS hooks)** | ✅ `defineMod` bridge + matrix | — | best covered; some real mods not runnable |
| **Skills** (`SKILL.md`) | ⚠️ format identical, `ctx.skills` open, no `.claude` root | 3 loaders + skill manager | **clean gap** |
| **Commands** (`*.md`) | ⚠️ registry exists, programmatic only | 3 loaders | **clean gap** |
| **Hooks** (`hooks.json`) | ❌ not read by the mods bridge (it reads JS modules) | 5 plugins | fragmented |
| **Permissions** allow/deny/ask | ⚠️ `permission-presets` subsystem | 2 loaders | partial |
| **Subagents** (`agents/*.md`) | ⚠️ DSH has its own subagent + agent-team subsystems | 2 loaders | partial |
| **MCP** | ✅ in-box client | management UIs | covered |
| **Output styles** | ❌ none | — | missing |
| **Channels** | ❌ none | — | missing |
| **`plugin.json` / marketplaces** | ❌ replaced by `cordis.yml` + pnpm + DSH catalog | `dsh-market` (DSH only) | not portable |
| **`CLAUDE.md`** | ✅ native (`instructionFileCandidates` incl. `AGENTS.local.md`/`CLAUDE.local.md`) | editor plugins for convenience | covered |

**Codex side:** `AGENTS.md` ✅ natively read · skills ✅ same `SKILL.md`, different roots, no `.agents/skills` discovery documented · `~/.codex/prompts` ❌ no equivalent · `config.toml` ❌ maps conceptually to profiles + `cordis.patch.yml`, format incompatible.

---

## 5. Ranked gaps

| # | Gap | Evidence | Notes |
|---|---|---|---|
| G1 | **No `.claude/skills` provider** | `skills.md` has 0 "claude" mentions; registry is explicitly open | Smallest surface; `SkillProvider` is a documented interface |
| G2 | **No `.claude/commands` loader** | `commands.md` registry is programmatic only | Needs command registration + `$ARGUMENTS`/`$1` expansion |
| G3 | **No conformance verification of community claims** | 10 plugins, 0 published test suites; only the *official* mods doc has a matrix | Cheap to build, high signal |
| G4 | **hooks.json vs mods confusion** | Official bridge reads JS mods; 5 plugins reimplement shell hooks with different schemas (`hooks.json` in `$DSH_HOME`, `.dsh/hooks.json`, `.claude/settings.json`) | Three schemas for one concept |
| G5 | **No cross-harness skill portability** | Codex name ≤100/desc ≤500 vs DSH kebab-case; 6,565 DSH plugins, 304k★ CC content | Translation/lint unclaimed |
| G6 | **No pre-install capability report** | mods/plugins run unsandboxed with full authority; 6,565 installable | Incumbents 4–5★ |

## 6. Risks

1. **No sandbox for mods/plugins** — official doc states full process authority; every install is a trust decision.
2. **Double-firing** — installing two hook plugins (e.g. `hooks-adapter` + `dsh-plugin-hooks`) runs both; some plugins also overlap the official bridge.
3. **Unevidenced claims** — "works" means "author says so"; e.g. the `CLAUDE.md`-already-read claim contradicts docs.
4. **Version skew** — mods matrix targets Claude Code 2.1.287; a `master`-branch doc may be ahead of installed `0.2.1-rc.2`.
5. **Star inflation & stale rankings** — `#dsh` topic is polluted by unrelated repos (`morluto/rea` 370k, `nexu-io/open-design` 104k are not DSH plugins); Roo Code (24k★) was archived 2026-05.
6. **Single-maintainer plugins** — most compat plugins are 1-person, weeks old, unversioned.

## 7. Build options

| Option | Fills | Effort | Why / why not |
|---|---|---|---|
| **A. `SkillProvider` for `.claude/` skills + commands** | G1, G2 | 1–2 wk | Documented seam; read-only; provenance + CC precedence (project shadows user); directly unlocks 304k★ of skill content |
| **B. Conformance test kit + published matrix** | G3 | 3–5 d | Turns "claimed" into "verified"; natural companion to A; no incumbent |
| **C. Skill translator/linter (CC ⇄ Codex ⇄ DSH)** | G5 | ~1 wk | Different frontmatter limits per harness; useful both directions |
| **D. Pre-install capability diff** | G6 | ~1 wk | Security story; crowded-ish but weak incumbents |
| **E. Cross-ecosystem compat marketplace** | G4, G5 | 1 mo+ | `dsh-market` indexes DSH only; big surface, needs A/C first |

**Recommendation:** A + B together. A is the only gap that the official architecture explicitly leaves as a plugin seam; B makes it credible. C is the natural v2 (export DSH skills to Claude/Codex).

> **Status:** A+B is built and **installed** at [`dsh-claude-skills/`](./dsh-claude-skills) — provider (`list`/`get`), mirrored `0.2.1-rc.2` contracts, 46 dependency-free conformance tests. Mounted in the `web` and `headless` profiles; verified end-to-end through the real registry on a fresh host boot. One mount bug found and fixed: Cordis requires `export const inject = ['skills']`.
>
> **Caveat that matters:** on this machine `~/.agents/skills` and `~/.claude/skills` are duplicates, and the native `user-agents` root (rank 500) wins duplicate names. The plugin is therefore a *fallback* for skills absent from `.agents`, plus the project-level `.claude/skills` root (which has no native equivalent). Lower `userClaudeRank` below 500 if `.claude` should win instead.

## 8. Open questions to settle at runtime

1. Does `0.2.1-rc.2` actually ship `ctx.claudeCodeMods`? Local bundle contains `defineMod` and `claudeCodeMods` strings, but **not** `dsh-claude-code-mods` or the `claude_code_mods` storage-domain literal → **likely present, unconfirmed**. Check in a session: does `ctx.claudeCodeMods` resolve, and does `defineMod` mount a trivial mod?
2. ~~Does the host read `CLAUDE.md`?~~ **Answered: yes** — `instructionFileCandidates: ['AGENTS.md', 'CLAUDE.md']` in the installed bundle (§2.5).
3. Do `dsh-claude-compat` / `dsh-cc-ecosystem` actually coexist with the official mods bridge without double-firing? Needs a controlled test.
4. ~~Where does this session's 12-skill catalog come from?~~ **Answered:** `~/.agents/skills`, DSH's native `user-agents` root (rank 500). It holds the same 12 (+`vibe-to-ui`) as `~/.claude/skills`, so the `.claude` copies are shadowed by rank. The two directories are duplicates on this machine, not a wiring path.

---

## Appendix A — Sources

**Official DSH (master):** [claude-code-mods](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/claude-code-mods.md) · [skills](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/skills.md) · [commands](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/commands.md) · [system-prompt](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/subsystems/system-prompt.md) · subsystem index (66 docs, incl. `mcp`, `subagent`, `agent-team`, `permission-presets`, `tools`, `webhook`)

**Anthropic:** [plugins overview](https://code.claude.com/docs/en/plugins) · [components](https://code.claude.com/docs/en/plugins/components) · [manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference) · [Anthropic marketplaces](https://code.claude.com/docs/en/plugins/anthropic-marketplaces) · [mods reference](https://code.claude.com/docs/en/plugins/mods/reference)

**OpenAI:** [Codex skills](https://developers.openai.com/codex/skills) · [custom prompts](https://developers.openai.com/codex/custom-prompts) · [AGENTS.md](https://developers.openai.com/codex/guides/agents-md) · [MCP](https://developers.openai.com/codex/mcp)

**Ecosystem indexes:** [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) (6,565 entries; live [count.json](https://awesome-dsh-plugin.com/count.json)) · [dsh-market](https://github.com/dsh-market/dsh-market) (3,361-entry npm catalog) · [awesome-deepseek-harness](https://github.com/Zoria-Lind/awesome-deepseek-harness)

## Appendix B — Verification log

| Check | Method | Result |
|---|---|---|
| Plugin component list | fetched docs as Markdown (`.md` suffix) | confirmed 8 component types |
| Mods bridge coverage | read 17 KB matrix, events/chain/`$`/examples sections | confirmed, incl. 4 real mods not runnable |
| `.claude` skills support | `grep -ic claude` on `skills.md` | **0 matches** |
| `CLAUDE.md` support | `grep -ic 'claude.md'` on `system-prompt.md` | **0 matches** |
| Commands are programmatic | `commands.md` prose + `dsh-commands` registry API | confirmed |
| Community claims | read READMEs of 5 plugins | claims recorded as claims, not verified |
| Star counts | GitHub API `/repos` + `/search/repositories` | captured 2026-10-23 |
| Installed version | `dsh --version`, `Info.plist` | `0.2.1-rc.2` |
| Mods bridge in *installed* build | `grep -a -F` on `app.asar` | ambiguous — see §8.1 |
| `CLAUDE.md` support | `strings` on `app.asar` → `instructionFileCandidates` | **confirmed** (§2.5) |
| `.claude/skills` native support | `strings` on `app.asar` for `.claude/skills` | **absent** — gap G1 holds for the installed build |
| Provider prototype vs real `~/.claude/skills` | ran `ClaudeSkillProvider.list()` / `.get()` | 12 skills discovered, 13 KB body loaded |
| Native user root contents | composed-catalog probe (see below) | 13 skills from `user-agents` (`~/.agents/skills`); `.claude` copies shadowed |
| Plugin mounts in `0.2.1-rc.2` | `dsh plugin add` + `dsh --profile web --dump-config` | mounted as `id: claude-skills`; initially failed (`without inject`), fixed |
| Plugin serves through the real registry | `DSH_CLAUDE_SKILLS_PROBE=… dsh --profile headless --json` | `dsh-probe-skill → user-claude/claude-code`, `project-probe → project-claude/claude-code` |

**Not verified:** runtime behaviour of any community plugin; whether the official bridge exists in `0.2.1-rc.2`; npm download counts; whether `dsh-cc-ecosystem`'s permission enforcement matches CC eval order in practice.
