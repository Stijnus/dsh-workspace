# Audit — dsh-move-to-workspace 0.1.9 and dsh-workspace-status 0.1.0

Auditor: `move-workspace-auditor` (delegated teammate). Date: 2026-10-25 (Europe/Brussels).
Scope: read-only audit of two DSH plugins. No target file was edited and no `npm install` was run.
Only this file was written (`audit/move-workspace.md`). Node v24.18.0.

Evidence rules used below: every status cell cites `file:line` or a commit hash. "Resolved" means the
fix is present at HEAD and its shape matches the claim — not that a live GUI was exercised. No live-GUI
verification was performed; nothing here proves runtime behaviour in the app.

## 1. Summary

| Plugin | Bugs found | Resolved | Open | Verification | Evidence |
|---|---|---|---|---|---|
| dsh-move-to-workspace 0.1.9 | 8 claimed fixes; 0 new bugs | 8/8 code-present; 5 test-backed (2 partial) | 5 partial/unverified risks; 0 confirmed open | `node --test` 23/23 pass; static + fake-host only | `CHANGELOG.md:3-75`; commits `59e9b19`…`ef775d4`; `index.js:147-316`; `client.js:1455-1772` |
| dsh-workspace-status 0.1.0 | 0 claimed bugs; 0 new bugs | n/a; no fix claims | 0 confirmed; static-only risks flagged | `node --test` 21/21 pass; live screenshot unprovable | `package.json:40-60`; `client.js:26-508`; `test/*.mjs`; no `.git` |

Counts: A = 22 commits, 10 annotated tags, clean tree; B = 0 commits, 0 tags, 0 history.

## 2. dsh-move-to-workspace — v0.1.9

Root: `/Users/stijnus/Developer/GitHub/Deepseek Plugins/dsh-move-to-workspace`.
State verified: `git status --porcelain` empty; `package.json:3` = `0.1.9`; HEAD `7307b5e` is
v0.1.9 + one market-index commit, and `git diff v0.1.9..HEAD -- index.js client.js test/ locale/
package.json cordis.patch.yml` is empty (runtime files identical to tag `v0.1.9`, tag object `a49ee04`
→ commit `ef775d4`). Tags `v0.1.0`–`v0.1.9` are annotated tags, all tagged by the same identity as the
commits (see §4).

### 2.1 Inventory (manifest / entry)

- `package.json:39-49` — `dsh.bundle.patch: "./cordis.patch.yml"`, `dsh.client.platform: "web"`,
  `dsh.client.immediately: true`, `dsh.client.inject: ["@deepseek-ai/dsh-client-ui-workspace",
  "@deepseek-ai/dsh-client-locale"]`; `package.json:23-31` exports `.` → `index.js`, `./client` →
  `client.js`, patch, locales, icon; `package.json:61` engine `dsh >=0.2.1-rc.3 <0.3.0-0`.
- `cordis.patch.yml:1-6` — inserts Loader row `id: move-to-workspace`, `name: dsh-move-to-workspace`.
- Host `index.js:26-28` — `name = 'move-to-workspace'`, injects
  `connection, webServer, workspaceRegistry, sessionPersistence, sessionQuery`; `index.js:67-89`
  registers `POST /move-to-workspace` (`:31`), `POST /organize` (`:37`), `POST /delete-session` (`:43`).
  Admission/validation: `admitOwnerJson` `index.js:381-398` (owner-only, JSON content type, 401/403/415).
- Client `client.js:14-24` — module loader id `dsh-move-to-workspace`, `ENDPOINT`,
  `ORGANIZE_ENDPOINT`, `DELETE_ENDPOINT`, `MENU_SLOT = 'sidebar.workspaces.session.menu.item'`,
  `OVERLAY_SLOT = 'shell.overlay'`. Registrations at `client.js:1682-1772`: Move row (`:1682`),
  Organize row (`:1694`), Delete row (`:1706`), Move overlay (`:1718`), Rename shadow row (`:1729`,
  `priority: -1` at `:1735`), rename/move/organize/delete overlays (`:1741-1772`).
- Client surfaces: Move dialog `client.js:502-729`; Organize preview/apply `client.js:923-1175`;
  Delete confirmation `client.js:1249-1400`; Rename confirmation `client.js:1455-1620`.

### 2.2 Claimed bug/fix ledger (CHANGELOG + commit messages)

Classification labels: **resolved** = present at HEAD and matches claim; **in progress** = partial;
**open** = defect still reachable; **unverified** = no executable evidence.

1. **0.1.3 — delivery-marker retarget** — **resolved** (code + test).
   `rewriteSessionReferences` rewrites only `session-log-deepseek/delivery-accepted` events whose
   `data.sessionId` equals the source Session, preserving quoted ids in message content:
   `index.js:246-265`, invoked from `index.js:291`. Test asserts retarget and content preservation:
   `test/host.test.mjs:71-85`. Commit `59e9b19` ("0.1.3: retarget delivery markers…"), CHANGELOG
   `CHANGELOG.md:72-81`.
2. **0.1.5 — refuse delete for live/subagent sessions** — **resolved in code; unverified at runtime**.
   Subagent refusal `index.js:816-818` (`subagent-session`); live refusal `index.js:819-823`
   (`session-live`) via optional `ctx.get('sessions')` / `ctx.get('agents')`; route `POST
   /delete-session` `index.js:764-792`; client confirmation sends only after confirm
   `client.js:1305-1330` with code→message mapping `:1326-1337`. Commit `83ce03c`, CHANGELOG
   `CHANGELOG.md:43-57`. Tests cover only route registration (`test/host.test.mjs:139-149`); no test
   executes delete or the refusals, so the refusal behaviour is code-reviewed, not exercised.
3. **0.1.6 — confirming rename row shadows the built-in** — **resolved** (code + partial test).
   Row `client.js:1455-1476`; dialog prefills title `:1496`, saves only on confirm `:1521-1537`,
   refuses empty title `:1522-1524`, maps host `session/title-invalid` inline `:1532-1536`; test
   `test/client.test.mjs:179-200` asserts prefill, confirm button and one rename call. Commit
   `c3442b8`, CHANGELOG `CHANGELOG.md:33-42`. The 0.1.6 regression (same-priority registration
   aborting the Client half) is confirmed by version history: `c3442b8` added no `priority` option;
   it first appears as `priority: 1` in `29a4365` (0.1.7). The abort itself is not reproducible from
   static code — no test covers activation failure.
4. **0.1.7 — priority 1 registrations still lost the election** — **resolved/superseded; runtime
   unverified**. `git show 29a4365 -- client.js` adds `priority: 1`; commit body says it lost to the
   built-in priority 0. CHANGELOG `CHANGELOG.md:24-31`. No executable evidence of slot election.
5. **0.1.8 — priority -1 for the rename shadow** — **resolved in code; election unverified**.
   `client.js:1733-1736`: `id: 'rename'`, `order: 200`, `priority: -1`. Commit `2bb1cd4` changed
   `priority: 1` → `priority: -1`; CHANGELOG `CHANGELOG.md:16-22`. The client test asserts the
   rename row is registered once with `order: 200` but **does not assert `priority`**
   (`test/client.test.mjs:126-132`), so the shadowing mechanism is not test-backed.
6. **0.1.9 — persist before archive** — **resolved** (code + test). Copy path creates the handle,
   appends, flushes and closes before attach: `index.js:294-304`; then attach, re-read source,
   archive: `index.js:213-219`. The regression test drives all steps and asserts the exact order
   `create, append, flush, close, attach, archive` and that no archive happens on earlier failure:
   `test/host.test.mjs:198-246` (order assert `:236`). Commit `ef775d4` is the 0.1.9 tag target;
   it also flips the old archive-first block to copy-first (diff of `index.js` in `ef775d4`).
7. **0.1.9 — reject active conversations before copying** — **resolved** (code + test). Activity
   waterfall check before any copy `index.js:204-209`; `WorkspaceActiveSessionError` in the catch
   `index.js:231-236`; contract test `failureAt='active'` asserts the call list is empty
   `test/host.test.mjs:240`.
8. **0.1.9 — title no longer shows `undefined`** — **resolved** (code + partial test). `displayTitle`
   is threaded from the row (`client.js:447`, `:464`) and guarded with `typeof !== 'string'` +
   `t('dialog.untitled')` in the move dialog `client.js:626`, delete dialog `:1348`, rename dialog
   `:1539`; commit `ef775d4`. Test `test/client.test.mjs:219-231` asserts the move dialog renders
   "Copy Row" (title retained) but does not exercise a missing/undefined title.
9. **0.1.9 — cover transfer ordering + append/flush/attach/archive/concurrent-change failures** —
   **resolved** (tests). Seven loop cases including `changed` and `active`: `test/host.test.mjs:198-246`.

Feature claims (not bug fixes, also checked): 0.1.0 move/copy/archive/pin-restore/announce is present
(`index.js:147-243`, `:327-354`; client `client.js:447-576`, `:1672-1680`); 0.1.0 in-place attach
`index.js:188-201` is present but has **no test**; 0.1.0 new-workspace picker `client.js:578-618`,
`:1664-1671` is present but its creation flow is **not exercised** by `test/client.test.mjs:219-231`;
0.1.4 organize plan is present and tested (`index.js:604-696`, `test/host.test.mjs:87-137`) while
`applyOrganization` (`index.js:706-755`) and the client apply call (`client.js:1004-1035`) are
**untested** — classification **unverified**. Endpoint admission guards are tested
(`test/host.test.mjs:151-195`).

### 2.3 Test results (exact)

Command: `node --test` in the repository root, Node v24.18.0, no dependencies installed.
Files: `test/client.test.mjs` (6 tests), `test/host.test.mjs` (17 tests). npm `test` script is
`node --test` (`package.json:8-9`); CI runs it (`.github/workflows/test.yml:1-16`).

```
tests 23
suites 0
pass 23
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 56.332833
```

All 23 named tests passed, including the seven `move preserves the original until the copy is
durable: <step>` cases and the rename/delete/move client-row tests.

### 2.4 Partial fixes / open risks (flag loudly)

- **P1 — no rollback of a durable copy after attach/archive failure (partial).** The 0.1.9 ordering is
  correct, but once the copy is flushed and announced there is no cleanup or compensation: the catch
  announces the copy and returns an error naming it (`index.js:229-241`), while `copySession` only
  closes the handle (`index.js:294-304`). The README states the design explicitly: "an already
  attached copy remains available alongside the original" (`README.md:31`). Result on a failed attach
  or archive: original visible (good) **plus** an orphan/duplicate copy session, with no removal path.
  This is a partial fix of "transaction ordering", not an atomic transaction.
- **P2 — partial copy failure can leave a half-written new session log (open risk).**
  `copySession` creates the new session, then appends/flushes; on append/flush throw the `finally`
  only calls `handle.close()` (`index.js:294-304`). Nothing removes the created log directory, so a
  failed copy can leave a truncated session behind. The original is preserved, so the user-facing
  failure mode claimed in the CHANGELOG ("Failed copies leave the original visible") holds, but
  rollback on partial copy failure is absent.
- **P3 — recheck→archive TOCTOU window (partial).** The source is re-read and compared by event count
  and last `seq` (`index.js:215-218`), then archived on the next line (`:219`). An append in that
  window is not detected; the comparison also cannot detect a same-count/same-last-seq rewrite. No
  lock/transaction is taken.
- **P4 — delete mutates state before the destructive step, with no compensation (partial).**
  `deleteSession` detaches from workspaces (`index.js:824-831`, detach errors only warn `:826-830`),
  clears archive/pin (`:832-837`, errors swallowed), then resolves `persistence.locate` (`:838-841`),
  then removes the log directory (`:842-847`) and a hard-coded projection-cache path
  (`:849`). If `locate`/`rm` fails, workspace/archive/pin state has already been changed and is not
  restored; if detach failed but `rm` succeeds, workspace accounting can keep a stale session id.
  The live-session refusal itself depends on optional services (`ctx.get('sessions')`,
  `ctx.get('agents')`, `:819-823`) — if either service is absent, the live guard silently disappears.
- **P5 — organize reuse path unverified.** For a `reuse` group, apply still calls
  `registry.create(canonical)` after computing `existed` (`index.js:725-733`); whether `create` is
  idempotent or throws for an existing workspace is not tested, and a throw would skip that group's
  sessions.

### 2.5 Explicit unverified list — dsh-move-to-workspace

- Live-GUI behaviour of every row action/dialog; no app was driven (tests use a fake `React`/`ctx`).
- Slot `priority` election semantics: `priority: -1` is present (`client.js:1735`) but the framework's
  slot implementation lives in the packed `app.asar` and was not read; no test asserts priority.
- Runtime meaning/availability of `ctx.get('sessions')`, `ctx.get('agents')`,
  `ctx.get('sessionProjectionCache')`, `ctx.emit('api-session/added'/'removed')`,
  `ctx.waterfall('workspace/session-activity')`, `persistence.locate` — all faked or optional.
- Real deletion: detach, archive/pin clear, log-dir `rm`, projection-cache path
  `~/.dsh/storages/session_projcache/...` (`index.js:849`) never executed in tests.
- Organize apply, in-place attach, and the new-workspace picker flow (see §2.2).
- npm publication/provenance claims in README/RELEASING (`README.md:74-96`, `RELEASING.md:6-40`)
  were not checked against the registry (no network call made).
- The 0.1.6 activation abort and 0.1.7 election loss are historical claims supported only by
  CHANGELOG/commit diffs; they cannot be reproduced from HEAD.

## 3. dsh-workspace-status — v0.1.0

Root: `/Users/stijnus/Developer/GitHub/Deepseek Plugins/dsh-workspace-status`. **There is no `.git`
directory** and no parent repository (`git rev-parse --git-dir` → "not a git repository", both in the
plugin dir and in `Deepseek Plugins/`). Sibling plugins do have `.git`, so the absence is specific to
this package, not the whole tree. Therefore this plugin has **no commits, no tags, no reflog, no
author/committer identity, and no fix history**.

### 3.1 Inventory (manifest / entry)

- `package.json:2-3` name `dsh-workspace-status`, version `0.1.0`; `:7` main `index.js`; `:9` test
  `node --test`; exports `:23-31` (`.`, `./client`, patch, locales, icon, `./package.json`).
- `package.json:40-53` — `dsh.bundle.patch: "./cordis.patch.yml"`, `dsh.client.platform: "web"`,
  `immediately: true`, injects `dsh-client-locale`, `dsh-client-ui-sidebar`,
  `dsh-client-ui-workspace`, `dsh-client-ui-session`; `:54-55` compatibility and `:58-60` engines
  `dsh >=0.2.1-rc.2 <0.3.0-0`, node `>=22.18.0`.
- `cordis.patch.yml:1-6` — inserts Loader row `id: workspace-status`, `name: dsh-workspace-status`.
- Host `index.js:12-18` — name, `inject = []`, no-op `apply()` (deliberately host-empty).
- Client `client.js:26-27` classic-script envelope `window.__ModuleLoader__.load({ id:
  'dsh-workspace-status' … })`; slot `sidebar.footer.action` `:32`, entry id `:34`, order 950 `:38`;
  aggregation `:237-345`; CSS generation `:355-409`; hidden description `:420-444`; component
  `:468-495`; registration `:501-504`; test hooks `:507`.
- Docs/assets: `CHANGELOG.md:9-23` (only "Added", no "Fixed"),
  `README.md` (claims, install, verification steps), `RELEASING.md`, `docs/preview-mock.png`
  (640×520, explicitly "a design preview, not a live screenshot", `README.md:27-30`),
  `.verification/sidebar-live.png` (1500×1020, mtime 2026-10-25 14:58 local), `market-index.json`
  (`version 0.1.0`, npm source `:51-58`), `.github/workflows/{test,release}.yml`.

### 3.2 Claims — all static-only / unverified (no history)

Because there is no git history, **every claim is classified `unverified` / static-only**. No bug was
claimed in the CHANGELOG (only Added entries) and none is invented here.

1. **Workspace row marks (waiting/running/finished)** — static code present: aggregation
   `client.js:237-345`, precedence `:303-309` (waiting > running > done), CSS `:371-409`. Covered by
   tests `test/client.test.mjs` (15 tests). No commit/PR evidence exists.
2. **One mark per workspace / shipped precedence** — code `client.js:328-339`, tests
   `test/client.test.mjs` ("waiting for the user outranks running…", "each state groups its
   workspaces into one selector list"). Static-only.
3. **Hidden screen-reader description, bounded names** — code `client.js:420-444`, `:493`; tests
   "the hidden description is bounded to four workspace names". Static-only.
4. **Archived sessions ignored; ungrouped bucket** — code `client.js:280-283`, `:301`; tests
   "archived sessions never mark a workspace", "sessions outside every workspace mark the ungrouped
   bucket". Static-only.
5. **One-hour finished window** — `client.js:50`, `:177-180`; test "the finished window is one hour".
   Static-only.
6. **Zero-fork additive footer entry, no DOM writes** — code `client.js:32-38`, `:501-504`; the
   component renders only `<style>` + hidden `<span>` (`:489-494`). Static-only; nothing was observed
   in the running app.
7. **"Developed and verified against 0.2.1-rc.3"** — `README.md:127-128`. **Unverified**: no commit,
   tag, CI run or runtime artifact binds the code to that version.
8. **Market/npm publication of 0.1.0** — `market-index.json:51-58` lists an npm source, while
   `RELEASING.md:10` says trusted publishing is "Not configured yet". **Unverified/inconsistent**;
   registry was not contacted.
9. **Documented internal dependency** — `data-row-key="workspace:<id>"` is an internal detail of
   `@deepseek-ai/dsh-client-ui-workspace` (`README.md:116-124`); a future rename silently removes the
   marks. Self-documented risk, not a confirmed bug.

No new bug is claimed: static reading found no contract violation in the tested paths.

### 3.3 Test results (exact)

Command: `node --test` in the repository root, Node v24.18.0, no dependencies installed.
Files: `test/client.test.mjs` (15 tests), `test/manifest.test.mjs` (6 tests).

```
tests 21
suites 0
pass 21
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 49.390917
```

All 21 named tests passed, including manifest/patch/exports/locale parity and the status-mark cases.

### 3.4 The no-git gap (flagged loudly)

- No `.git` in the plugin dir and no parent repository; `git log`, `git tag`, `git reflog` all fail or
  are empty. Sibling plugins (`dsh-moodboard`, `dsh-composer-predictions`, `dsh-prompt-optimizer`)
  do have `.git`, so the gap is specific to this package.
- Consequences: no provenance for any line, no reviewable diffs, no release tags, no author/committer
  identity, no way to distinguish authored code from generated code, and no audit trail for the
  claimed 0.1.0 release.
- `.verification/sidebar-live.png` is excluded by `.gitignore:5-6` (`.verification/`), so it would not
  have been tracked even in a repo. It is a 1500×1020 sidebar screenshot whose visible marks are
  consistent with the plugin, but it has no creator/where-from metadata (`mdls` returns null) and
  cannot prove runtime origin or which build produced it. The README's own preview is explicitly a
  mock (`README.md:24-30`).
- Therefore this package must be treated as **static-read-only evidence**: code and tests are
  reviewable, provenance is not.

### 3.5 Explicit unverified list — dsh-workspace-status

- Live app behaviour of the indicator; no GUI run and no runtime screenshot provenance.
- Whether the published npm 0.1.0 exists, and whether the CI workflows ever ran.
- Compatibility with DSH `0.2.1-rc.2`/`rc.3` (`README.md:127`, `package.json:54-55`).
- That the `.verification/sidebar-live.png` green mark came from this plugin rather than a native or
  other indicator.
- All 0.1.0 feature claims, because there is no commit history (all static-only).

## 4. Codex / agent attribution hunt (both targets)

Method: searched commit messages/bodies, author vs committer identities, reflog, tags, `.git`
internals (config, notes, hooks, COMMIT_EDITMSG), worktree text (case-insensitive
`codex|claude|openai|anthropic|co-authored|generated by|copilot|agent task|chatgpt`), README,
CHANGELOG, RELEASING, docs, tests, locale and logs. External Codex task logs were **not available**:
`/Users/stijnus/Documents/Codex` metadata is readable but its contents are
`Operation not permitted` (EPERM), so no Codex session logs were read. Nothing below is guessed.

### 4.1 dsh-move-to-workspace

- 22 commits, all with **author = committer = `Stijnus <72551117+Stijnus@users.noreply.github.com>`**
  (`git log --all --format` distinct-identity check returned exactly one pair). The
  effective `git config --list --show-origin` reports the same `user.name`/`user.email` (from
  `~/.gitconfig`); the local `.git/config` only sets remote/branch, so no alternate identity is present.
- 10 annotated tags `v0.1.0`–`v0.1.9`, all **tagger** `Stijnus <72551117+Stijnus@users.noreply.github.com>`
  (e.g. `v0.1.9` → commit `ef775d4`, tagger time 2026-10-25 14:45:34Z).
- Reflog contains only the same identity's local commits (`commit:` entries); `.git/notes` empty;
  no `Co-authored-by`/`Signed-off-by` trailers in any commit body; no agent markers in worktree files.
- The history is granular and human-shaped (0.1.6 → 0.1.7 → 0.1.8 incremental fixes; separate
  `market-index` commits; an initial commit amended before publish), but **style is not attribution**.
- Conclusion: **work present and reviewable; no agent authorship marker found in the repository;
  agent attribution unverified.** The "verified" in commit `7307b5e` refers to market/index
  verification, not to live-GUI testing.

### 4.2 dsh-workspace-status

- **No `.git`**: no commits, reflog, tags, author/committer identity or notes to inspect — attribution
  is **fully unverified**, by construction.
- Text grep of the worktree found **no** `codex`/`claude`/`openai`/`anthropic`/agent/`co-authored`
  markers in README, CHANGELOG, RELEASING, docs, tests, locale or code.
- The only visible "Codex" strings are **user conversation titles** in the untracked screenshot
  `.verification/sidebar-live.png` (e.g. rows reading "Codex composer predictions tab completion").
  These are sidebar content captured in pixels, **not evidence about who wrote this plugin**; the
  screenshot has no creator/where-from metadata.
- Conclusion: **work present and reviewable; agent attribution entirely unverified; external Codex
  logs unavailable (EPERM), so nothing can be concluded from agent-side records.**

### 4.3 What can and cannot be said

| Question | dsh-move-to-workspace | dsh-workspace-status |
|---|---|---|
| Work present and reviewable? | Yes: 22 commits, tags, clean tree | Yes: files + 21 tests, but no history |
| Human-authored? | No evidence either way | No evidence either way |
| Agent-authored? | No marker found; unverified | No marker found; unverified |
| External logs available? | No (`Documents/Codex` EPERM) | No (`Documents/Codex` EPERM) |

## 5. Limits of this audit

- Read-only: no target file edited, no dependency installed, no app run, no network/registry check.
- Tests were executed only with the repositories' own fake `ctx`/`React` harnesses; passing tests
  prove the mocked contracts, not the live host.
- `app.asar` is a packed file, not a readable directory, so framework slot semantics (`priority`
  election) could not be confirmed from the installed DSH build.
- Everything labelled `unverified` above needs a live-profile run (and, for B, recovery of the
  omitted git history) before it can be called verified.
