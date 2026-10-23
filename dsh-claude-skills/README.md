# dsh-claude-skills

Read-only **Claude Code skill provider** for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH).

It contributes `<gitRoot>/.claude/skills` and `~/.claude/skills` (or `$CLAUDE_CONFIG_DIR/skills`) to `ctx.skills`, so skills you already maintain for Claude Code appear in DSH's catalog and `skill({ name })` tool — **without copying, converting, or writing anything into `.claude/`**.

Part of the A+B build described in [`../dsh-compat-landscape.md`](../dsh-compat-landscape.md): gap **G1** (no `.claude/skills` provider) plus the conformance suite from **G3**.

> **Status: v0.2.0 (live reload) installed and verified on DeepSeek Harness `0.2.1-rc.2.** Mounted in the `web` and `headless` profiles as `id: claude-skills`. Verified through the live registry on a fresh host boot: `.claude`-only skills are served as `user-claude/claude-code` and `project-claude/claude-code`. While wiring this up, one real mount bug surfaced: Cordis refuses `ctx.skills` access unless the plugin declares `export const inject = ['skills']` — the error is `cannot get property "skills" without inject`, and the plugin silently does not activate. There is a regression test for it.

## What it does

| | |
|---|---|
| Roots | `<gitRoot>/.claude/skills` (project) and `<claudeHome>/skills` (user) |
| Discovery | directory bundles (`<name>/SKILL.md`) and flat files (`<name>.md`), non-recursive — same shape as the shipped provider |
| Precedence | project `.claude` beats user `.claude` (900 < 950); **both lose to every native DSH root** (100–600), so a skill that exists in both places keeps the DSH-native copy |
| Read-only | never writes, renames, or migrates anything; `.claude/` remains the source of truth |
| Failure mode | one bad skill is skipped with a warning; an unreadable root degrades to an *incomplete observation* (candidates still usable, result not cached) instead of hiding the catalog |

Deliberate **Claude Code compatibility** beyond the shipped DSH provider: `name` may be omitted and is derived from the directory/file name (Claude Code does this; DSH's local provider requires it). Unknown frontmatter keys (`allowed-tools`, `license`, …) are preserved as candidate `metadata` rather than dropped.

## Relationship to `~/.agents/skills`

DSH's shipped provider already reads `<projectRoot>/.agents/skills` (rank 200) and `<agentsHome>/skills` (rank 500) — the same `SKILL.md` format. On a machine where `~/.agents/skills` and `~/.claude/skills` hold the **same** skills (a common setup), every `.claude` copy loses duplicate resolution to the native one and the plugin changes nothing visible. That is the intended default: shared `.agents` skills stay canonical.

The plugin earns its keep when:
- a skill exists **only** in `~/.claude/skills` (falls through to this provider), or
- the project has `.claude/skills` and no `.agents/skills` equivalent.

To make Claude Code win duplicates instead, set the ranks below the native ones:

```yaml
- target: claude-skills
  config:
    projectClaudeRank: 150
    userClaudeRank: 450
```

## Install

```bash
# from a checkout
dsh plugin --profile web add link:/path/to/dsh-claude-skills
# or, once published
dsh plugin --profile web add dsh-claude-skills
```

The profile mounts it through `cordis.patch.yml`:

```yaml
- insert:
    - id: claude-skills
      name: 'dsh-claude-skills'
```

## Configuration

All fields optional; validated at apply time (a malformed value throws instead of silently defaulting).

| Field | Default | Meaning |
|---|---|---|
| `providerName` | `claude-code` | registry provider name |
| `claudeHome` | `$CLAUDE_CONFIG_DIR` or `~/.claude` | Claude config directory |
| `includeProject` | `true` | scan `<gitRoot>/.claude/skills` |
| `includeUser` | `true` | scan `<claudeHome>/skills` |
| `projectClaudeRank` | `900` | duplicate rank, project root |
| `userClaudeRank` | `950` | duplicate rank, user root |
| `followSymlinks` | `true` | follow symlinked bundles/files |
| `watch` | `true` | invalidate the catalog when `.claude` changes (live reload) |
| `watchDebounceMs` | `150` | debounce window for watcher bursts |

Example `~/.dsh/profiles/web/cordis.patch.yml` override:

```yaml
- target: claude-skills
  config:
    includeUser: false
    projectClaudeRank: 250   # let .claude win over native project roots
```

## Frontmatter subset

No YAML dependency, so the plugin and its tests run with zero installs. Supported:

- `key: value`, single/double quoted values, unquoted trailing `# comments`
- booleans (`true`/`false`, plus the registry's coercion of `yes`/`on`/`1`/`no`/`off`/`0`), numbers, `null`/`~`
- inline arrays: `allowed-tools: [Read, Grep]`
- literal (`|`) and folded (`>`, `>-`) block scalars
- one-or-more level nested mappings (e.g. `metadata:`)
- BOM and CRLF

Anything outside the subset (tabs for indentation, top-level sequences, anchors) raises `FrontmatterError` and the provider skips **that one skill** with a warning — matching the shipped provider's behaviour. Multi-line `description` therefore works via `|` or `>`.

Fields: `name` (optional → derived), `description` (**required**), `whenToUse` / `when-to-use` / `when_to_use`, `disable-model-invocation`, `user-invocable`. The camelCase legacy keys (`disableModelInvocation`, …) are rejected exactly as the registry rejects them.

## Diagnostics

The registry, not the provider, decides what a session sees. To dump the composed catalog of a real host boot without spending a model call:

```bash
DSH_CLAUDE_SKILLS_PROBE=/tmp/skills.txt dsh --profile headless --json "hi"
cat /tmp/skills.txt   # count, then: name <TAB> source <TAB> provider
```

`-` writes to stderr instead of a file. The probe is off unless the variable is set.

## Live reload (watcher)

Without a watcher, the registry caches a complete catalog per scope — a skill added while a session is running stays invisible until the host restarts. With the watcher on (default), the provider watches each root it has seen and, on any change, calls the registration's `invalidate()` after a **150 ms** debounce. That emits `skills/change`, the next model step re-snapshots, and a new `<available_skills>` catalog lands in the live session — **no restart**.

- Implementation: `node:fs.watch`, no dependency. Recursive where the platform supports it (macOS, Windows, Node ≥ 19.1 Linux); otherwise it degrades to top-level watching and logs one warning.
- Roots are attached lazily on the first `list()` for a cwd. A root that does not exist yet is picked up on a later `list()`.
- Watchers are `persistent: false` (they never keep a headless host alive) and are disposed when the registration aborts.
- A body-only edit also invalidates; that costs one catalog rebuild, and since `name`/`description` are unchanged no catalog message is emitted (the registry digests rendered entries).

Turn it off if you synchronise `~/.claude` over a network filesystem and see event storms:

```yaml
- target: claude-skills
  config:
    watch: false
```

**Verify it live:** in a running session, add a skill that nothing else defines —

```bash
mkdir -p ~/.claude/skills/my-new-skill
printf -- '---\nname: my-new-skill\ndescription: Live reload check.\n---\nLIVE-OK\n' \
  > ~/.claude/skills/my-new-skill/SKILL.md
```

then ask the same session to load `my-new-skill`. Before v0.2.0 that returned `unknown or no longer available`; now it loads within a step or two.

## Tests

```bash
node --test          # 54 tests, no dependencies
```

The suite is the point, not an afterthought — it encodes the rules so drift is visible:

| File | Asserts |
|---|---|
| `test/frontmatter.test.js` | parser subset, name inference, kebab rule, invocation coercion, legacy-key rejection |
| `test/roots.test.js` | git-root walk (dir **and** worktree file), root flags, rank invariants |
| `test/provider.test.js` | real temp `.claude/` trees: sources/ranks, flat + bundle skills, skip rules, `get()` body, deletion, unreadable root → incomplete, symlinks |
| `test/precedence.test.js` | `docs/subsystems/skills.md` duplicate rule: rank → provider order → local order |
| `test/watcher.test.js` | real `fs.watch`: add/edit triggers invalidation, debounce coalesces bursts, dispose stops it, provider wires `control.invalidate`, abort disposes |
| `test/entry.test.js` | `apply()` registers exactly one provider synchronously; `inject = ['skills']` regression; config validation |

`node --test` with no arguments discovers `test/**/*.test.js` (Node 24 does not accept a bare directory argument).

## Known limitations (v1)

- **Watcher scope:** recursive `fs.watch` where available, top-level fallback otherwise; project roots attach on first `list()` for their cwd, so a *brand-new* project root is watched from the next list, not retroactively. No polling or Chokidar-grade stability heuristics.
- **Skills only.** `.claude/commands/*.md`, `agents/*.md`, `hooks/hooks.json` and `settings.json` permissions are out of scope — see the landscape doc, gaps G2/G4. Note that DSH already bridges Claude Code *mods* officially and reads `CLAUDE.md` natively.
- No recursive `**/SKILL.md` discovery (matches both Claude Code and the shipped provider).
- Structural type copies in `src/contracts.js` instead of importing `@deepseek-ai/dsh-skill`; swap to `import type` once the peer dependency is installed.

## Layout

```
src/index.js        apply() + public exports
src/provider.js     ClaudeSkillProvider (list/get)
src/roots.js        git-root walk, roots, ranks, claudeHome
src/frontmatter.js  YAML subset + Claude Code → DSH mapping
src/merge.js        duplicate-resolution rule as executable spec
src/watcher.js      debounced fs.watch → registration.invalidate()
src/contracts.js    mirrored 0.2.1-rc.2 types (JSDoc only)
types/index.d.ts    public typings (no peer install needed)
cordis.patch.yml    profile mount
test/*.test.js      54 conformance tests
```

MIT.
