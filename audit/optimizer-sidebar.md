# Audit: prompt-optimizer (A) and dsh-sidebar-hello (B)

Read-only audit — neither plugin was edited, no `npm install` was run, and no live GUI
verification was performed. Every "resolved" verdict below is code + test evidence, not a
browser run.

- A: `prompt-optimizer/` → symlink to `/Users/stijnus/Developer/GitHub/Deepseek Plugins/dsh-prompt-optimizer`,
  v0.2.1, HEAD `ad5922d` (clean), tag `v0.2.1` → commit `c4952a2`. `git diff c4952a2..HEAD -- client.js index.js test/` is empty.
- B: `plugins/dsh-sidebar-hello/`, v0.1.0, untracked directory, no git history, no tests, no `node_modules`.

## Summary table

| Plugin | Bugs found | Resolved | Open | Verification | Evidence |
| --- | --- | --- | --- | --- | --- |
| prompt-optimizer | 5 claimed fixes | 5 resolved (1 partial) | 0 | 13/13 client tests pass; 11 host tests blocked | commit `c4952a2`; client.js:231-234, 549; index.js:273 |
| dsh-sidebar-hello | 0 documented; none static | 0 | 0 | Static-only; no tests, history, or runnable evidence | client.js:17, 156-175; package.json:2 |

## A) prompt-optimizer — claimed bugs/fixes

Claim sources enumerated from git log: only two product `fix:` commits exist in the standalone
repo — `f8c1122` "fix(plugin): fit prompt panel to composer column" (0.1.0-era) and `c4952a2`
"fix: preserve optimizer state on interrupted and cancelled streams" (tag `v0.2.1`). The other
commits are `feat`/`docs`/`chore`/CI-diagnostic commits (`93c9b0e`, `2ba326b`) and claim no product
fixes. CHANGELOG 0.2.1 (CHANGELOG.md:3-7) adds three bullets; `f8c1122`'s message adds the
panel-geometry and applied-state/Undo fixes.

### Per-claim classification

**1. Incomplete/interrupted streams are reported as errors and cannot replace the draft — RESOLVED (partial).**
- Host: `runModel()` throws `unfinished` when the model stream ends without a `finish` chunk
  (`index.js:273`), and maps a non-`stop`/non-`max-tokens` finish to the failure reason
  (`index.js:274-283`). The throw is caught and emitted as an SSE `error` event (`index.js:234-235`);
  only a `done` event carries text (`index.js:232-233`).
- Client: only `done` sets `status: 'done'` (`client.js:222-225`); a stream that closes while still
  loading becomes `error: 'empty-output'` or `'unfinished'` (`client.js:231-234`). Use is gated on
  `status: 'done'` (`client.js:527`, `client.js:549`, `client.js:589`) and its click handler returns
  early otherwise, so a partial rewrite never writes the draft.
- Regression test: `test/client.test.mjs:298` ("an interrupted stream cannot replace the draft")
  asserts `/unfinished/`, a disabled Use button, and zero draft writes. Passes.
- **Partial:** the host explicitly treats `finish.kind === 'max-tokens'` as success
  (`index.js:274`), so a rewrite truncated by the 1600-token output budget (`index.js:61`) is
  delivered as `done` and can replace the draft. The 0.2.1 claim and its tests cover only
  no-finish / failure finishes, not length truncation.

**2. Cancelled requests cannot overwrite a newer optimization request — RESOLVED.**
- `optimize()` aborts the prior in-flight controller and replaces the identity before the new
  request (`client.js:176-178`); the resolved fetch is ignored if aborted or superseded
  (`client.js:203`); every SSE event is ignored under the same guard (`client.js:211`); the catch
  block ignores aborted/superseded requests instead of resetting state (`client.js:236`); the
  `finally` only clears its own identity (`client.js:239`).
- Regression test: `test/client.test.mjs:313` rejects request A after starting request B, asserts
  B still shows the loading state, then B's `done` replaces and Undo restores the original draft.
  Passes.

**3. Regression tests for interrupted streams and Use/Undo draft preservation — RESOLVED.**
- `test/client.test.mjs:298` (interrupted stream) and `test/client.test.mjs:313` (cancel + Use/Undo
  preservation) exist and pass. `c4952a2` added 51 lines to `test/client.test.mjs`, including these
  two tests (`git show --stat c4952a2`).

**4. Fit prompt panel to the composer column (commit `f8c1122`, 0.1.0-era) — RESOLVED.**
- Dock wrapper caps at the inherited composer column and tucks under the composer stack:
  `width: '100%'`, `maxWidth: 'var(--dsh-chat-content-width, 920px)'`, negative bottom margin
  (`client.js:329-335`).
- Panel uses top-only radius, no bottom border, 0.5px border (`client.js:339-351`); scroll body is
  40vh with right padding so text does not run under the scrollbar (`client.js:363`, `client.js:369`).
- Test: `test/client.test.mjs:235` ("dock adopts the host composer column geometry") asserts the
  width/maxWidth/margin/border/radius values. Passes. (Static style-prop assertion in a VM mock, not
  a layout measurement.)

**5. Undo becomes primary and the applied note is an `aria-live` status region (same `f8c1122`) — RESOLVED.**
- `applied = state.backup !== null` (`client.js:548`) swaps Use for Undo (`client.js:582-583`);
  Undo uses the brand-primary style (`client.js:583`, `actionStyle(true)` at `client.js:378-389`).
  The applied note is `role="status"` + `aria-live="polite"` (`client.js:578`). Use is disabled
  unless `status === 'done'` and not yet applied (`client.js:549`, `client.js:589-593`). Use
  captures `backup: draft` (`client.js:526-530`); Undo writes it back and clears backup
  (`client.js:532-536`). README documents this at README.md:133-134 and README.md:172.
- Test: `test/client.test.mjs:211` ("applied state makes Undo primary and announces the change")
  asserts button order, brand background, and exactly one polite live region. Passes.

**Status counts:** 5 claimed fixes, 5 resolved, 0 confirmed open, 1 partial nuance (item 1).

### Unverified (prompt-optimizer)
- **Live browser render and real model round-trip are not verified.** `test/client.test.mjs` evaluates
  `client.js` in a `vm` sandbox with a mocked React (`test/client.test.mjs:21-53`); `test/host.test.mjs`
  streams from a stubbed `llm` (`test/host.test.mjs:122-134`). No running Harness page, no real SSE,
  no real provider call was observed by this audit.
- **Host SSE error framing for interrupted streams** (`index.js:228-239`, `index.js:273-283`) is
  confirmed by reading only; its test suite cannot execute here (see testability).
- **Partial gap:** max-token truncation is accepted as `done` (`index.js:274`), so a cut-off rewrite
  can still be applied (see item 1).
- **90 s deadline / disconnect-abort paths** (`index.js:217-219`, `index.js:373-386`) were read but
  not executed.
- **Output-style features** (0.2.0, `index.js:38-40`, `client.js:426-475`) are code-present but their
  host-side tests did not run; no bug is claimed for them in 0.2.1.

### Test run result (prompt-optimizer)

Run from `prompt-optimizer/` with `node --test` (Node v24.18.0), exit code 1:

```
ℹ tests 24
ℹ suites 0
ℹ pass 13
ℹ fail 11
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 63.57575
```

All 13 passing tests are `test/client.test.mjs`; all 11 failing tests are `test/host.test.mjs`.
Each host failure has the same root cause:

```
Error: ENOENT: no such file or directory, lstat
  '/Users/stijnus/Developer/GitHub/Deepseek Plugins/dsh-prompt-optimizer/node_modules'
  at async buildFixture (…/test/host.test.mjs:37:3)
```

**Testability gap:** the checkout has no `node_modules`, so `buildFixture()` cannot copy the
dependency tree (`test/host.test.mjs:37`). The host half imports `@deepseek-ai/schemastery` and
`oss-prompt-optimizer` (`index.js:21-22`; pinned in `package-lock.json`), and the task forbids
`npm install`, so the host route, SSE framing, owner-only admission, and route-resolution tests
could not run. The client suite is dependency-free and was also run alone:
`node --test test/client.test.mjs` → 13 tests, 13 pass, 0 fail. So the two 0.2.1 state-preservation
fixes are executable-verified at the client store/state boundary only, not end-to-end.

### Dangling-commit forensics (workspace repo)

- `git log`/`git reflog --date=iso` in `default-workspace`: `35f69f9` "feat(plugin): add
  prompt-optimizer as standalone plugin" at 2026-10-25 11:17:24, then `88a6775` "fix(plugin): fit
  prompt panel to composer column" at 11:23:29, then `reset: moving to 78531f1` at 11:29:29.
  `ORIG_HEAD` is `88a67753b008eb8ed050c57b12b7774af039f576`. Both commits are now unreachable:
  `git fsck --no-reflogs --unreachable` reports `unreachable commit 88a6775` and
  `unreachable commit 35f69f9`, with their trees/blobs.
- The chain is `78531f1 → 35f69f9 → 88a6775` (author = committer = Stijnus, author and committer
  timestamps identical). `git diff 78531f1 88a6775 -- prompt-optimizer` adds 9 files, 1003
  insertions, 0 deletions: `index.js` (308 lines), `client.js` (501), `README.md` (119),
  `package.json` (44), `cordis.patch.yml` (6), `locale/en.json` + `locale/zh.json` (6 each),
  `icon.svg` (12), `.gitignore` (1). This is the 0.1.0-era host+client plugin; it contains **no**
  tests, CI workflows, CHANGELOG/LICENSE/RELEASING, and no 0.2.0 `outputStyle` or 0.2.1
  state-preservation work.
- Standalone repo first commits `383f423` / `f8c1122` carry the same subjects and the **same author
  timestamps** (11:17:24 / 11:23:29). Their file blobs are **byte-identical** to the workspace pair
  (e.g. `client.js` `95f62ca` then `866d2ae`; `index.js` `4e1f3f8`; `package.json` `feb3dd0` in both
  trees). The standalone reflog shows `am: feat…` → `commit (amend)` and `am: fix…` → `commit
  (amend)` at 11:27:03, i.e. the two workspace commits were re-applied with `git am`, preserving
  author dates but with committer dates set to 11:27:03.
- **Nothing from the dangling work is missing:** after the migration, the standalone repo added the
  0.1.0 release prep at 11:28:31 (`4709891`: tests, CI, CHANGELOG, LICENSE, npmrc, package-lock) and
  then 0.2.0/0.2.1 work; the workspace main was reset at 11:29:29. The later 15:40 `prompt-optimizer`
  symlink and `git status` confirm the workspace now only links to the standalone repo.
- **Ambiguous/not determinable from git:** the repo records only the human author/committer identity
  (Stijnus) in both histories; it does not record which agent or tool produced the patches, who ran
  `git am`, or why the pair was committed to the workspace and then reset. No agent attribution is
  inferred. The dangling commits are unreachable and prunable, so they are preserved only by the
  reflog/`ORIG_HEAD` and are fragile.

## B) dsh-sidebar-hello — static-only audit

Files: `package.json`, `cordis.patch.yml`, `lib/index.js`, `lib/client.js`, `README.md`, `panel.png`.
`package.json` is `private`, has no `scripts`, no dependencies, `main`/`exports` → `lib/index.js`,
and `dsh.client.platform: "web"` (`package.json:7`, `package.json:23-25`). `cordis.patch.yml:5-6`
inserts row id `sidebar-hello` for package `dsh-sidebar-hello`. `lib/index.js:8` is an empty
`apply()`. No `.git`, no tests, no `node_modules` (verified by directory listing).

There are **no documented bugs and no executable evidence** for this plugin, so no bug is claimed.
All behavioral claims are classified below.

### Unverified (dsh-sidebar-hello)

- **"The sidebar row renders"** (README.md:110) — UNVERIFIED. Static path exists: the client module
  (`id: "dsh-sidebar-hello"`, `lib/client.js:2`) declares `inject = ["slots"]` (`lib/client.js:17`,
  exported at `lib/client.js:182`) and registers an icon into `sidebar.panellist` with
  `id: "sidebar-hello"`, `order: 10`, `label: "Hello"` (`lib/client.js:156-166`). No runnable test
  or console capture exists.
- **"The panel opens"** (README.md:110) — UNVERIFIED. The row id is `sidebar-hello` (`lib/client.js:20`,
  registered at `lib/client.js:160`) and the `main` keyed slot uses the same `PANEL_ID`
  (`lib/client.js:171`), matching the README's contract (README.md:81-83) and DSH's own sidebar
  package doc ("the same id addresses the component registered in the layout's root-scoped `main`
  keyed slot"). The click path itself was not executed.
- **"React state inside the panel works"** (README.md:110) — UNVERIFIED. `HelloPanel` uses
  `React.useState` (`lib/client.js:112`) and renders a counter with an Increment button
  (`lib/client.js:111-147`); `react` is a shell-provided baseline module (`lib/client.js:10`).
  `panel.png` (1280×860) shows the row, panel, and counter at 2, but it is a user-supplied static
  screenshot — no reproducibility, no console capture.
- **"The browser console reports no errors"** (README.md:110) — UNVERIFIED. No browser/devtools run,
  no log artifact.
- **"Tested against DSH `0.2.1-rc.2`"** (README.md:110) — UNVERIFIED/stale context: the installed
  runtime in this session is `@deepseek-ai/dsh-desktop-runtime` 0.2.1-rc.3 (app.asar `dsh/package.json`),
  one rc newer than the claimed tested target.
- **Install routes A/B and mtime hot reload** (README.md:24-47) — UNVERIFIED; they describe Host
  behaviour and no install/reload was performed.

### Structural checks (code vs README) — no contradiction found

- `inject: ["slots"]` is declared and exported (`lib/client.js:17`, `lib/client.js:182`), as
  required by README.md:77-80.
- `main` key equals the `sidebar.panellist` id (`lib/client.js:20`, `lib/client.js:160`,
  `lib/client.js:171`), as required by README.md:81-83.
- Client module `id` equals the package name (`lib/client.js:2` vs `package.json:2`), the bundle row
  name equals the package name (`cordis.patch.yml:6` vs `package.json:2`), and `main` matches the
  host entry (`package.json:7` vs `lib/index.js:8`).
- Icon component accepts the host-provided `{ size }` prop (`lib/client.js:89-107`, README.md:86-87);
  registration happens through `ctx.slots.inject`, never a direct `register` in `apply`
  (`lib/client.js:155-176`, README.md:88-90).
- Minor, non-contradicting observations (not counted as bugs): `dsh.client` omits the
  `immediately`/`inject` fields shown by the official decoration template
  (`…/skills/cordis-plugin-development/templates/decoration/package.json`); DSH's boot code starts
  every manifest entry and uses `immediately` only for prefetch, so this looks like a non-blocking
  template deviation, but it was not exercised. No `dsh.compatibility`/`engines` range is declared
  (prompt-optimizer declares one), so compatibility rests on the stale README claim.

**Why nothing could be run:** `package.json` has no `scripts`/test files, the directory has no git
history or `node_modules`, and the plugin only executes inside the DSH Web shell after profile
installation. Installing it or driving the browser would exceed this read-only audit's scope, so no
live-GUI verification was performed. Zero bugs are asserted for this plugin.
