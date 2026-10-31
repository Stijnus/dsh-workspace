# Audit — dsh-claude-skills v0.2.0 (tag v0.2.0 → 78531f1)

Scope: `/Users/stijnus/Documents/deepseek-harness/default-workspace/dsh-claude-skills` — plugin only
(git history `2015bca`, `b5ee35e`, `78531f1`; `package.json` version 0.2.0). Method: read `package.json`,
`cordis.patch.yml`, `README.md`, `types/index.d.ts`, all 7 `src/*.js`, all 6 `test/*.js`; ran the suite
3×; executed two edge probes; cross-checked host-side mechanism in the local DSH checkout. Did **not**
run `npm install`, did **not** modify the plugin (git status for the directory is clean).

| Plugin | Bugs found | Resolved | Open | Verification | Evidence |
|---|---|---|---|---|---|
| dsh-claude-skills v0.2.0 | 7 (5 resolved, 2 open) | 5 | 2 | Read all files; 3× node --test 54/54; host-source cross-check | src/index.js:17; src/watcher.js:47; commit 78531f1 |

## Test run result

`cd dsh-claude-skills && node --test` on Node v24.18.0 (no dependencies, no install):
**tests 54 · pass 54 · fail 0 · skipped 0 · cancelled 0 · todo 0** (~1.7 s). Three consecutive runs gave
identical counts (54/54), so the README's "54 tests" claim (`README.md:138`) and the commit's
"8 new watcher tests (54 total)" claim (`78531f1`) are verified. The unreadable-root test actually ran
(no skip) — the suite reported 0 skips.

## Bugs and issues (classification + evidence)

1. **Cordis mount bug — plugin silently inactive without `inject`** — **resolved**.
   Claimed in `README.md:9` (`cannot get property "skills" without inject`, "silently does not activate"),
   `src/index.js:13-16` comment, and `2015bca` ("Mount fix: ... needs `export const inject = ['skills']`").
   Code-confirmed at HEAD: `src/index.js:17` named export `inject = ['skills']`, propagated through the
   default export at `src/index.js:71`; defensive guard at `src/index.js:26-28`. Host mechanism confirmed
   in the local checkout: Cordis 4.0.2 throws that exact string at `cordis/lib/index.js:675`, and DSH's
   profile shim re-exports plugin named exports (`app-boot/src/profile.ts:481`). Regression test
   `test/entry.test.js:51-56` (asserts both `inject` and `plugin.inject`) passes.

2. **Live reload — skill added to `~/.claude/skills` stayed invisible to a running session** — **resolved**
   (code + unit-level wiring; live-session end-to-end unverified, see below).
   Claimed in `78531f1` body and `README.md:110`. Code: `src/watcher.js:1-134` (dependency-free
   `fs.watch`, 150 ms debounce at `:100-112`, lazy root attach `:47-53`, absent-root retry `:56-63`,
   handle close on error `:81-84`, dispose `:114-122`); provider wiring at `src/provider.js:120-128`
   (watcher construction, abort listener), `:146-148` (watch before scan, lazy per-cwd roots), `:261-264`
   (`control.invalidate()`), `:266-270` (dispose); config defaults `watch: true`,
   `watchDebounceMs: 150` at `src/provider.js:59-60`, documented `README.md:70-71`. Executed tests:
   `test/watcher.test.js:44-173` (add, body edit, burst coalescing, late root, dispose, provider→invalidate
   →re-list, abort disposal, config validation) all pass. The "new catalog in a live session without
   restart" claim is external only (see Unverified).

3. **Unreadable root hid the whole catalog instead of degrading** — **resolved**.
   Claimed in `2015bca` ("unreadable root degrades to an incomplete observation instead of hiding the
   catalog") and `README.md:19`. Code-confirmed: `src/provider.js:152-165` catches a non-absent scan
   error, keeps already-found candidates, sets `complete = false`, returns `{ candidates, complete }`;
   absent roots (`ENOENT`/`ENOTDIR`) are skipped at `src/provider.js:157,199-206`. Executed test
   `test/provider.test.js:137-153` (chmod 000 root, asserts observation shape, `complete === false`,
   project candidates retained) passes as non-root.

4. **Watcher test flakiness — `fs.watch` arming race (1 run in 10 recorded no event)** — **resolved**
   (test-level; residual production arming window is a documented limitation, not a new bug).
   Claimed in `78531f1` ("Hardened against a real fs.watch arming race ... allow 8 s for delivery;
   12/12 clean runs"). Code-confirmed: `test/watcher.test.js:18-36` (`waitFor` 8 s timeout + `settle()`
   before mutating); production side attached before scanning with an explanatory comment at
   `src/provider.js:146-148`. Our 3/3 clean 54/54 runs are consistent. Residual inherent gap (event in
   the instant between `watch()` and OS arming) has no production mitigation; README already disclaims
   "No polling or Chokidar-grade stability heuristics" (`README.md:156`).

5. **Malformed config silently defaulted instead of throwing** — **resolved**.
   Claimed by wording in `README.md:59` ("validated at apply time (a malformed value throws instead of
   silently defaulting)"). Code-confirmed: validators throw in `src/provider.js:65-96`; `normalizeConfig`
   is called synchronously in `apply()` at `src/index.js:29`; executed tests
   `test/entry.test.js:79-84` (empty providerName, string boolean, negative rank, NaN rank) pass.

6. **Stale in-source docs after the watcher change: `provider.js` still says "v1 intentionally ships no
   watcher"** — **open** (documentation defect; the 78531f1 doc fix was partial).
   HEAD `src/provider.js:5-8` claims no watcher and "a future watcher", while the same file constructs
   `RootWatcher` at `:120-127`; `normalizeConfig`'s JSDoc return type at `src/provider.js:46` also omits
   the new `watch`/`watchDebounceMs` fields. `78531f1` updated `README.md` and `types/index.d.ts` but not
   these source comments. Also minor wording drift: `78531f1`/`README.md:112` say a "single warning" for
   the recursive fallback, but `src/watcher.js:64-66` warns once per root (two warnings with two roots).

7. **Frontmatter claim "anything outside the subset raises `FrontmatterError`" is false for some YAML** —
   **open** (genuine parser defect; lower severity, executed evidence).
   `README.md:93` names anchors as rejected, but `src/frontmatter.js:166-182` (`parseScalar` fallback)
   silently treats unsupported tokens as strings. Executed probe:
   `parseYamlSubset('description: &a foo\n')` → `{description: "&a foo"}` and
   `toParsedSkill(...)` → `ok: true` with description `"&a foo"`; `description: |+` alone →
   description `"|+"`. Result: a malformed/anchor-laden skill is silently mounted with a wrong
   description instead of skipped with a warning. (`README.md:93` is otherwise accurate: tabs and
   top-level sequences do throw — verified.)

## Documented limitations (not counted as bugs)

- Brand-new project roots are watched only from the next `list()`, not retroactively; no polling
  (`README.md:156`; code `src/watcher.js:47-53`, `src/provider.js:146-148`).
- Skills only: `.claude/commands`, agents, hooks, settings are out of scope (`README.md:157`).
- No recursive `**/SKILL.md` discovery (`README.md:158`; `src/provider.js:199-235` is non-recursive).
- Structural type copies instead of importing the peer types (`README.md:159`; `src/contracts.js:1-12`).
- `.claude` copies intentionally lose duplicates to native `.agents`/`.dsh` roots (`README.md:17,25`;
  `src/roots.js:17-19`, ranks 900/950).
- No live verification environment here; live-GUI/session behavior is reported as unverified, not failed.

## Unverified (no live host; not claimed as verified)

- **Live mount and live catalog refresh in a running DSH session** — `README.md:9`, `README.md:110,133`,
  and commit bodies `2015bca`/`78531f1` ("Verified on DSH 0.2.1-rc.2 desktop", `RESTART-PROOF-8812`,
  `LIVE-WATCH-9921`, mid-session `<available_skills>` replacement). This environment has no running
  DSH desktop/session and the GUI is not available; these are external claims only.
- **Registry-side behavior**: that `invalidate()` emits `skills/change`, that the next step re-snapshots,
  and that a body-only edit emits no catalog message because "the registry digests rendered entries"
  (`README.md:110,115`). Host behavior not exercised; only the plugin's invalidate call is unit-tested.
- **`DSH_CLAUDE_SKILLS_PROBE` diagnostics path** (`src/index.js:35,45-63`; `README.md:97-106`) — read only,
  not executed against a host boot. `ctx.skills.list()` exists in the locally inspected registry types
  (`dsh-skill` 0.1.2-alpha.3 `lib/types/index.d.ts:268`, control `invalidate` at `:194`), contract shapes
  match; the target 0.2.1-rc.2 host package could not be read (app.asar is not directly inspectable).
- **Historical "12/12 clean runs"** (`78531f1`) — cannot be re-verified; our own 3/3 clean runs are reported.
- **Non-recursive watch fallback** (`src/watcher.js:56-71`) — unexercised here (macOS supports recursive
  `fs.watch`); branch verified by reading only.
- Version/peer caveat: plugin targets `@deepseek-ai/dsh-skill@0.2.1-rc.2`, but the only locally readable
  installed copy is 0.1.2-alpha.3 (artifact node_modules) plus Cordis 4.0.2; shapes matched, exact
  target-version behavior remains unverified.
