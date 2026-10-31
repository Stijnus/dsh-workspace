# Audit — dsh-composer-predictions 1.2.5

Scope: plugin symlink `composer-predictions/` (own git repo, read-only, not modified) at
version 1.2.5, tags v1.1.0–v1.2.5. Evidence read: CHANGELOG.md, README.md, index.js,
client.js, test/*.mjs, tools/live-probe.mjs, .github/workflows/, git log/show/diff,
workspace HANDOFF.md, launch-kit.md, stale workspace tarball. No live Harness GUI,
Electron, browser, VoiceOver or npm registry access was available; nothing here is a
live-GUI verification claim.

## Summary row

| Plugin | Bugs found | Resolved | Open | Verification | Evidence |
|---|---|---|---|---|---|
| dsh-composer-predictions 1.2.5 | 18 claimed fixes, 1.2.0–1.2.5 | 18 code-confirmed; 0 open code bugs | 0 | node --test 36/36; 12 tested, 2 partial, 3 untested | client.js:208,529; index.js:215,251,327; commit 6fe092f |

Counts: 18 = 1.2.0 (6) + 1.2.2 (9) + 1.2.4 (2) + 1.2.5 (1). "Resolved" means
the patched code is present at HEAD; it does not mean live behavior was observed.
3 fixes have no distinguishing automated regression test (see Unverified U1/U4).

## Bug inventory (every claimed fix, classification, code evidence)

Classification legend: **resolved+tested** / **resolved, partial test** /
**resolved, code only** / **resolved, docs only**.

### 1.2.0 — commit 046eca1 ("make composer completion safe and add a settings switch")

1. **Tab accepted a streaming/preview or unnormalized candidate, duplicating draft text
   and echoing the prompt — resolved+tested.**
   Client blocks Tab while `ghost.active` (preview) and re-checks caret/final state:
   `client.js:726` (`if (value === '' || ghost.active) return`), `client.js:791-792`;
   host normalizes/filters candidates before `done`: `index.js:479-521`,
   echo/label filter `index.js:514,529-533`; tests `test/client-ui.test.mjs:41-54`,
   `test/host.test.mjs:425-437`.
2. **A stream without a terminal event left the partial suggestion visible — resolved+tested.**
   Host turns a missing `finish` into `unfinished` and emits an error:
   `index.js:325-326,339-346`; client requires `done`/`error`:
   `client.js:355-396,488`; tests `test/client-ui.test.mjs:83-92`,
   `test/client.test.mjs:113-132`.
3. **Continuation could be clamped left over the draft instead of following the caret or
   hiding — resolved+tested.** No `maxLeft` clamp; `maxWidth < 48` and off-card carets
   clear the box: `client.js:680-692`; test `test/client-ui.test.mjs:73-81`.
4. **Joining a continuation doubled a draft's trailing space — resolved+tested.**
   `joinContinuation` strips a separator the exact draft already has:
   `client.js:307-318`; host also trims continuation tails `index.js:504-508`;
   tests `test/client.test.mjs:79-94`, `test/host.test.mjs:294-305`.
5. **A refused editor insertion fell back to replacing the whole draft (`setDraft`) —
   resolved+tested.** `accept` returns on non-true/throw and never calls `setDraft`:
   `client.js:732-737`; test `test/client-ui.test.mjs:56-62` (mock `setDraft` throws).
6. **Comparison copy described the differences inaccurately — resolved, docs only.**
   README comparison table `README.md:25-43`; claims about four *other* packages are
   external and unverified here.

### 1.2.2 — commit 6fe092f ("secure prediction routes and fix completion edge cases")

7. **Both routes lacked connection admission and owner access (security) —
   resolved+tested (delegated enforcement).** `inject` includes `connection`
   (`index.js:17`); `ctx.connection.admit(request)` precedes all parsing/session/token
   work (`index.js:214-221`, owner check `index.js:220`); HTTP-level regression exits
   on 401/403 before `sessions.get` or model: `test/host.test.mjs:439-482`.
   *The plugin itself has no Host/Origin check; it delegates that contract to
   `connection.admit` (see U2).*
8. **Non-JSON, malformed, oversized and invalid-mode requests reached the model —
   resolved+tested.** Content-type 415 `index.js:227-229`; shape/mode 400
   `index.js:237-238`; 64 KiB body cap `index.js:26,557-560`; model/session untouched
   `test/host.test.mjs:467-474`.
9. **Simultaneous requests from different views cancelled each other —
   resolved+tested.** Per-request controller set, no key-based supersede:
   `index.js:266-278`; client only aborts its own previous request
   `client.js:420-422`; test `test/host.test.mjs:502-524`.
10. **Disabling the host plugin did not cancel outstanding model calls or clear its
    cache — resolved, partial test.** `ctx.effect` teardown aborts all in-flight calls
    and `cache.clear()` `index.js:90-94`; test asserts the abort
    (`test/host.test.mjs:518-519`) but not the cache clear.
11. **Draft cached via an FNV hash, so a hash collision reused another draft's
    suggestion — resolved+tested.** Exact key
    `JSON.stringify([sessionId, seq, mode, draft])` `index.js:250-251`; collision
    regression `test/host.test.mjs:491-500`.
12. **Cancelled/disconnected calls could cache partial output — resolved+tested.**
    Cache write gated on non-empty items and no aborted controller/link signal
    `index.js:271`; disconnect regression `test/host.test.mjs:526-547`.
13. **Token-limited output offered its last, unfinished line — resolved+tested.**
    `max-tokens` truncates to the last newline `index.js:327`; tests
    `test/host.test.mjs:200-207,484-489`.
14. **A refused insertion left the ghost visible — resolved+tested.** Ghost/box are
    cleared before the insertion attempt, so refusals leave no ghost:
    `client.js:728-734`; test `test/client-ui.test.mjs:56-62`.
15. **IME composition end did not re-arm prediction timers — resolved, partial test.**
    `compositionEnd` counter is a dependency of both timers:
    `client.js:405,512-515,560,576`; test only asserts the counter increments
    (`test/client-ui.test.mjs:64-71`), not that a request actually fires.

### 1.2.4 — commit 2330e2e ("anchor the ghost to its own composer card")

16. **Ghost measured the document's first `[data-composer-card]`, so with multiple
    composers it could paint over another conversation and Tab consulted the wrong card
    — resolved, code only (no regression test).** Own-ancestry lookup:
    `composerElementsNear(anchorRef.current)` → `anchor.closest('[data-composer-card]')`
    `client.js:205-212` (208), all call sites scoped `client.js:570,610,636,656,707,
    740,763`; anchor node `client.js:801-808`. Mutation check below proves the suite
    still passes the old `document.querySelector` version.
17. **Switching Sessions cleared the suggestion but not the measured box —
    resolved, code only (no test).** `setBox(null)` in the `sessionId` effect
    `client.js:524-531` (529). Mutation check below proves removing it keeps 36/36.

### 1.2.5 — commit 31f5b5c ("draw the settings switch locally")

18. **Settings row loaded `@deepseek-ai/dsh-client-ui-primitives`; a harness-side change
    to that package could fail the whole plugin at load — resolved, code only (no test).**
    No such `require` remains in `client.js`; local `Switch` plus plugin-owned CSS:
    `client.js:24-54` (CSS 30-38, component 40-54), settings row `client.js:123-133`
    (inline `<style>` at 126). `test/client.test.mjs:36` still *offers* the removed
    package to the fake require (dead branch), and no test renders the settings row.

### Commit-message fixes not in the sections above

- v1.2.1 commit 305aaa6 and v1.2.3 commit a5cdacd claim "runtime unchanged":
  `git diff v1.2.0 v1.2.1 -- index.js client.js` is empty; v1.2.3 changed only
  CHANGELOG/package.json keywords/market index — confirmed by `git diff --stat`.
- 1.2.2 also added README/RELEASING guidance and made the manual probe require an
  authenticated cookie and fail on HTTP errors: `tools/live-probe.mjs:12-14,29-32`
  (docs/tooling, not a runtime bug fix).
- 1.2.3 keyword narrowing (six terms now in `package.json`) is a distribution
  experiment, not a code bug.

## Test run result

`node --test` in `composer-predictions/` (Node v24.18.0, no `node_modules`, nothing
installed): **tests 36 · pass 36 · fail 0 · cancelled 0 · skipped 0 · todo 0**,
duration ≈122 ms. Per file: host 25, client-ui 6, client 5.

Archive cross-check: `git archive v1.2.0` → 30/30 pass; `git archive v1.2.3` → 36/36
pass. HANDOFF's 30→36 test-count claims are accurate.

Mutation probes (copies under /tmp; plugin repo untouched):
- Revert anchoring to `document.querySelector('[data-composer-card]')` → **36/36 still
  pass** (no regression test for the 1.2.4 headline fix).
- Remove `setBox(null)` from the session-switch effect → **36/36 still pass** (no test).
- Remove the owner-principal check → 1 host test fails (admission covered).
- Remove the client `if (!terminal) settle([])` guard → 1 client-ui test fails
  (terminal-event handling covered).

## Unverified (explicit)

- **U1 — Multi-composer bleed has no automated repro.** HANDOFF says it is "covered by
  construction and by the reporter's confirmation, not by an automated repro"
  (HANDOFF.md:18-22). Confirmed: the harness mock always returns one card and stubs
  `closest()` on the anchor (`test/client-ui.test.mjs:16,21-25`), and reverting the fix
  still passes 36/36. No live multi-composer environment was available to re-test;
  reporter confirmation is unverified-by-log.
- **U2 — Host/Origin and live auth enforcement.** The plugin calls
  `ctx.connection.admit(request)` but contains no Host/Origin logic; the
  Origin / `Sec-Fetch-Site` assertions live in the test's fake `admit`
  (`test/host.test.mjs:441-445`), not in plugin code. Real Harness `admit()` semantics
  and HANDOFF's "verified unauthenticated POST now gets 401" (HANDOFF.md:106-107)
  cannot be verified from this repo. Harness docs bundled in the app archive describe
  `admit(request)` as trust plus browser/API authentication; Host/Origin is not
  evidenced there either.
- **U3 — Live GUI / OS / browser / VoiceOver claims.** HANDOFF claims both modes, Tab,
  Alt+Up/Down, Escape, settings, preference reload, Web + macOS Electron, and
  "native Windows/Linux and VoiceOver untested" (HANDOFF.md:97-102,174). No live
  environment exists for this audit; these remain unverified-by-log, and CI pass
  claims (HANDOFF.md:93,164) cannot be confirmed locally.
- **U4 — Local settings switch rendering.** 1.2.5 is the least verified change: no
  test renders `PredictionsSetting`, the removed package is still mocked at
  `test/client.test.mjs:36`, and visual/behavioral parity, inline `<style>` handling
  and CSP behavior were not observed live.
- **U5 — Distribution and registry claims.** npm search visibility, publish timestamps,
  provenance, "tarball still 10 files", SHA-512 and empty-profile install
  (HANDOFF.md:51-55,93-95,163) are registry/CI facts outside the repo. Locally,
  `package.json` `files` + npm defaults implies 10 files and there are no runtime
  dependencies, but no fresh tarball was built (`npm pack` runs in CI). The workspace
  artifact `dsh-composer-predictions-1.0.0.tgz` is stale: version 1.0.0, 9 files,
  pre-fix client/host, and version 1.0.0 was never published (CHANGELOG.md:116-117).
- **U6 — README comparison claims about other packages**
  (`dsh-composer-prediction`, `dsh-input-prediction`, `dsh-ghost-prompt`) are external
  and were not checked.

## HANDOFF / docs overclaims and gaps

- **HANDOFF 1.2.0 says "Truncated streams are discarded" (HANDOFF.md:169).** At the
  v1.2.0 tag the `max-tokens` last-line drop did not exist; it was added in 1.2.2
  (`index.js:327`, commit 6fe092f). The 1.2.0 statement was therefore ahead of the
  code at that time; it is true for 1.2.2+.
- **HANDOFF 1.2.2 says admission includes "the app's Host/Origin checks"
  (HANDOFF.md:87-88).** Over-precise: the plugin only delegates to
  `connection.admit`; Host/Origin enforcement is not in plugin code and is emulated by
  the test mock (see U2).
- **HANDOFF 1.2.4 says "Verified: 36/36 tests; in a live GUI..." and that the test
  harness now assigns refs (HANDOFF.md:18-22).** True as far as it goes, but the suite
  does not distinguish own-card from first-card lookup (mutation proof above); the
  live-GUI sentence is unverifiable-by-log here.
- **HANDOFF is stale relative to HEAD.** Its newest section is 1.2.4 (file mtime
  11:52; 1.2.5 commit 31f5b5c at 14:51), so 1.2.5's switch change and market listing
  are not represented. `launch-kit.md:14,33` still says npm **1.2.0**.
- **CHANGELOG link footers are stale.** `CHANGELOG.md:151-155` only defines links up to
  1.1.3 and `[Unreleased]` compares `v1.1.3...HEAD`; 1.2.x link refs are missing
  (documentation defect, not runtime).
- **Documentation/distribution, not code bugs:** HANDOFF/launch-kit staleness, stale
  1.0.0 tarball, npm search absence and publish/CI claims. None of these is a defect
  in the 1.2.x runtime.
- **No genuine open code bug was found.** The residual code risks are (a) the 1.2.4
  anchor depends on the overlay slot rendering inside `[data-composer-card]` — if a
  harness change portals the slot, `closest()` returns `null` and the ghost silently
  never shows; (b) 1.2.5's inline `<style>` is injected on every settings render and
  may be affected by CSP — both unverified live.

## Evidence index

- Commits/tags: v1.2.0 `046eca1`, v1.2.1 `305aaa6` (runtime unchanged), v1.2.2
  `6fe092f`, v1.2.3 `a5cdacd` (keywords only), v1.2.4 `2330e2e`, v1.2.5 `31f5b5c`;
  HEAD `0ec5376` (market only), working tree clean.
- Host: `index.js:17,26,90-94,214-221,227-238,250-251,266-278,325-327,339-346,
  479-521,542-576`.
- Client: `client.js:24-54,98-133,205-212,307-318,355-396,416-495,505-531,
  551-576,680-692,724-745,757-799,801-808,816`.
- Tests: `test/host.test.mjs:200-207,294-305,425-437,439-482,484-500,502-547`;
  `test/client-ui.test.mjs:16,21-25,41-99`; `test/client.test.mjs:36,79-147`.
- Docs: `CHANGELOG.md:9-56,151-155`; `README.md:25-43,195-201`;
  `HANDOFF.md:1-23,39-55,78-116,154-186`; `launch-kit.md:14,33`;
  workspace `dsh-composer-predictions-1.0.0.tgz` (v1.0.0, 9 files).
