# dsh-moodboard audit — v0.2.5

Target: `/Users/stijnus/Developer/GitHub/Deepseek Plugins/dsh-moodboard` (read-only; no edits, no `npm install`).
Audited revision: `0fd8528` (`HEAD -> main`, tag `v0.2.5`), clean tree, no `node_modules`. Node `v24.18.0`. Local timezone Europe/Brussels (CEST, UTC+1); **playwright-cli file names are UTC (`Z`), commits are `+0100`**. No live-GUI verification was performed; findings are source/log/git evidence only.

## Summary

| Plugin | Bugs found | Resolved | Open | Verification | Evidence |
|---|---|---|---|---|---|
| dsh-moodboard 0.2.5 bundle (host `index.js` + client `client.js`) | 35 claimed points (38 CHANGELOG bullets) + 1 GUI ReferenceError (`CHANGELOG.md:1-134`) | 33 resolved + 2 partial (a11y/contrast), all code-present (`index.js:209-315`, `f483a2d`) | 1 crash unverified; client render untested (`test/plugin.test.mjs:58`); palette 0.3 planned (`CHANGELOG.md:17-19`) | `node --check` 2/2; `node --test` 17/17 pass (`test/plugin.test.mjs:12-268`) | `0fd8528`, `e4ebb8f`, `93f4468`, `f483a2d`; `index.js:209-315`, `client.js:3321-3327` |

Status legend: **resolved** = patched code/test present at cited line; **partial** = code present, verification unfinished; **open** = known defect or missing coverage; **unverified** = cannot be confirmed from available evidence.

## 1. Inventory — entry points and surface

- Package `@stijnus/dsh-moodboard` v0.2.5, ESM, `main` `index.js` (`package.json:2-9`); exports `.`, `./client`, `./locale/*.json`, `./icon` (`package.json:8-15`); `files` includes both halves, `cordis.patch.yml`, locales, icon (`package.json:16-22`).
- Bundle wiring: `dsh.bundle.patch` → `./cordis.patch.yml` (`package.json:44-51`); patch inserts one row `id: moodboard`, `name: '@stijnus/dsh-moodboard'` (`cordis.patch.yml:5-7`).
- Client wiring: `dsh.client.platform "web"`, `immediately: true`, injects locale, ui-layout, ui-sidebar (`package.json:52-59`).
- Host entry: `export const name = 'moodboard'`, `inject = ['attachments','tools','systemPrompt','webServer','connection']` (`index.js:29-32`); `apply()` starts the board store, registers prefix route `/moodboard`, the tool, and the prompt section (`index.js:118-148`).
- Client entry: `window.__ModuleLoader__.load({ id: '@stijnus/dsh-moodboard', factory(require) })` (`client.js:16-19`); only `react` is required; no build step.
- UI slots: sidebar panel entry `sidebar.panellist` id `moodboard`, order 20 (`client.js:4885-4896`); keyed main page `main`/`moodboard` (`client.js:4897-4906`); composer control `conversation.input.right` id `moodboard`, order 15 (`client.js:4908-4919`). Components: `MoodboardPage` (`client.js:3146`), `MetadataPanel` (`client.js:2309`), `TagMergeDialog` (`client.js:2798`), `ShortcutsDialog` (`client.js:3030`), `ReferenceButton` (`client.js:4831`).
- Agent tool `moodboard` with actions `active|list|query|get|brief` (`index.js:63-64`, `index.js:1422-1560`); image blocks capped at 6 (`index.js:1616-1625`); prompt section `moodboard:style-guide`, order 2450 (`index.js:141-147`, `index.js:1318-1350`).
- HTTP API under owner-authenticated prefix `/moodboard` (`index.js:123-137`, auth `index.js:434-452`): `GET /api/state`, `/api/active`, `/api/query`, `/api/health`, `POST /api/images`, `PATCH|DELETE /api/images/<id>`, `POST /api/images/<id>/replace`, `POST /api/images/reorder`, `POST /api/images/bulk`, `POST /api/tags/merge`, `GET /image/<id>` (`index.js:469-528`; contract table `README.md:121-140`).
- Persistence: `<DSH_HOME>/moodboard/board.json`, atomic temp+rename writes, corrupt-file backup (`index.js:178-179`, `index.js:203-269`; `README.md:147-149`). Images via `ctx.attachments` (`index.js:784-800`).

## 2. Claimed bugs/fixes — verification (each claim re-read against current code)

CHANGELOG.md 0.1.0–0.2.5 contains 38 bullets (0.1.1/0.1.2 are metadata-only); they collapse to the 35 verification points below.

### 0.1.0 — persistence / recovery / API (CHANGELOG.md:116-134)

- **Corrupt-file recovery + atomic persistence — resolved.** Quarantine copies `board.json` to `board.corrupt-<stamp>.json` before resetting (`index.js:203-216`); load parses/normalizes and quarantines on bad JSON/schema (`index.js:218-247`); writes go to `<board>.tmp-<pid>-<rand>` then `rename` (`index.js:256-269`); schema normalizer `index.js:333-380`. Covered partly by test `test/plugin.test.mjs:257-268` (failed initial read).
- **Owner-authenticated HTTP route — resolved.** `authorize()` enforces `ctx.connection.admit` + owner principal (`index.js:434-452`); prefix route registered `index.js:123-137`.
- **Agent tool + prompt section + composer control — resolved.** Tool `index.js:1422`; prompt `index.js:140-147`; composer `ReferenceButton` `client.js:4831` inserted via slot `client.js:4908-4918` (directive insert `client.js:1585-1615`).
- **EN/ZH UI copy, theme tokens, smoke tests, release workflow — resolved.** Dictionaries `client.js:51-477`; 114 lines use `--dsw-alias-*` tokens (e.g. `client.js:1665-1680`); tests `test/plugin.test.mjs:12-268`; tag-driven release `.github/workflows/release.yml`; CI runs `npm test` `.github/workflows/test.yml:16`.

### 0.2.0 — paste/reorder/bulk (CHANGELOG.md:86-101)

- **Clipboard paste — resolved.** `clipboardImageFiles` `client.js:574-600`, paste listener `client.js:3222-3277`.
- **Drag reorder with persisted manual order — resolved.** `DRAG_ID_TYPE` `client.js:42`; drop/reorder `client.js:3490-3565`; host `handleReorderImages` `index.js:661-686`; order normalization `index.js:333-380`.
- **Multi-select + bulk actions — resolved.** Host `handleBulkImages` `index.js:687-723`; client bulk toolbar `client.js:3756-3800`; selection state `client.js:1123-1147`.
- **Gallery order is manual, not pinned-first — resolved.** `boardView` returns `sortImages(...)` order (`index.js:1230-1243`); pinned refs stay in active strip (`client.js:3313-3316`).

### 0.2.1 — search/lightbox, reorder guard (CHANGELOG.md:77-85)

- **Gallery search + lightbox — resolved.** `matchesSearch` `client.js:676-700`; lightbox dialog `role=dialog`/`aria-modal` `client.js:4351-4357`; Esc/arrow/Tab handling `client.js:3443-3490`.
- **Drag reordering pauses while filter/search active — resolved.** `canReorder` requires empty tag filter, empty needle, `filtered.length === images.length` (`client.js:3369-3378`); introduced in commit `93f4468`.

### 0.2.2 — tag merge/autocomplete/copy; palette (CHANGELOG.md:66-76)

- **Tag autocomplete — resolved.** `TAG_SUGGESTIONS_ID` `client.js:43`; suggestions list `client.js:4750-4760`.
- **Tag rename/merge across board — resolved.** Route `index.js:502-504`; handler loops tags dedupe + persist `index.js:725-757`; dialog `client.js:2798-3010`.
- **Copy/paste metadata — resolved.** `metadataClipboard` `client.js:1452`, copy `client.js:2389-2394`, paste `client.js:2395-2415`.
- **Palette strip added — superseded** (removed in 0.2.4, see below).

### 0.2.3 — selection/a11y/drag edge cases (CHANGELOG.md:48-65)

- **Select all (⌘/Ctrl+A) and invert — resolved.** `selectAllImages` `client.js:1123-1131`, `invertSelectedImages` `client.js:1132-1141`; shortcuts handler `client.js:3186-3240`; toolbar actions `client.js:4175-4215`.
- **Lazy thumbnails + progressive gallery — resolved.** `useInView` `client.js:847-878`, `IntersectionObserver` `client.js:861`, `GALLERY_PAGE_SIZE` `client.js:880`, `LoadMore` `client.js:2288-2308`, `renderLimit` slice `client.js:4313-4327`.
- **Keyboard reorder, focus follows card — resolved.** `moveCardByOffset` `client.js:3893-3935`; `aria-keyshortcuts` `client.js:3935`; `pendingCardFocusId` refocus `client.js:3936-3941` / `client.js:3904`.
- **`/` focuses search, `?` opens shortcuts dialog — resolved.** `client.js:3201-3210`; dialog `client.js:3030-3140`.
- **Drag end drop zone — resolved.** `onEndDrop` `client.js:3569-3585`; end zone rendered only while dragging `client.js:4313-4321`; handler `client.js:3587-3597`.
- **Escape cancels in-flight drag — resolved.** `client.js:3254-3260` sets `reorderCancelled` and clears drag state.
- **Touch/accessible Move left/right fallback — resolved.** Buttons `client.js:2688-2712` (labels `client.js:198-199`, `client.js:410-411`).
- **Accessibility pass — partial (code present, live AT/axe unverified).** Focus-trapped dialogs `client.js:2885-2915` (merge), `client.js:3055-3100` (shortcuts), `client.js:3443-3490` (lightbox); `aria-modal` `client.js:2929-2930`, `client.js:3101-3102`, `client.js:4353-4354`; live status region `client.js:4775-4778`; focus rings `client.js:1887-1888`; reduced motion `client.js:2010-2017`. No axe/screen-reader test in `test/` (see §3).

### 0.2.4 — redesign + removals (CHANGELOG.md:13-47)

- **Palette strip removed — resolved.** `f483a2d` deleted palette extraction/UI (486-line client diff; 72 removed palette lines, 1 residual word). Current `client.js` has no `PALETTE_*`/`dsh-mb-palette`/swatch code (`grep` 0 hits); only prose copy (`client.js:60`, `client.js:124`) and a CSS-token comment (`client.js:1657`). Changelog keeps palette return as planned 0.3 work (`CHANGELOG.md:17-19`).
- **Permanent drop zone removed, drag overlay only while dragging — resolved.** No `dropzone` component remains (only locale labels `client.js:86`, `client.js:299`); overlay is conditional on `dragActive` (`client.js:4795-4802`), state `client.js:3149`.
- **Bulk bar only for ≥2 selected — resolved.** `data-bulk` and render guard `client.js:4763`, `client.js:4782`.
- **Auto-dismissing upload status pills — resolved.** Pills CSS `client.js:1727-1729`, timer `client.js:3293-3297`, rendering `client.js:4679`.
- **Inspector bottom sheet on narrow screens — resolved (code).** `@media (max-width: 1024px)` `client.js:1967-1974`; ghost border comment only, visual unverified.
- **Light-theme contrast + reduced-motion fallbacks — partial (code present, visual unverified).** `color-mix` contrast rules `client.js:1728`, `client.js:1861`, `client.js:1878`; reduced-motion `client.js:2010-2017`, `client.js:2026`.
- **Lightbox counter, inline pin, Edit details — resolved.** Counter `client.js:4365`; edit-details action `client.js:4367-4390`; pin toggle `client.js:4391-4415`.
- **Clickable active style-guide thumbnails — resolved.** `client.js:4120-4140` opens lightbox.
- **Skeleton gallery + richer empty state — resolved.** Skeleton `client.js:4500-4508`; empty state with Add images/paste `client.js:4526-4560`.
- **`Merge tags` naming (merges into a new tag name) — resolved.** `tagMergeTitle` `client.js:224`/`client.js:436`; dialog heading `client.js:2936`.

### 0.2.5 — failed-load protection (CHANGELOG.md:3-7)

- **Block reads and writes after initial load failure, keep existing data — resolved.** `mutate()` now rethrows `loadError` before cloning/persisting (`index.js:279`); `start()` records `loadError` instead of resetting the board to empty (`index.js:305-307`); `ready()` rethrows so every read endpoint returns 500 (`index.js:312-315`, e.g. `index.js:549-553`); prompt section stays empty because `loaded` stays false (`index.js:317-319`, `index.js:1319-1320`). Covered by `test/plugin.test.mjs:257-268` (passes).
- **Require a successful backup before replacing corrupt data — resolved.** `quarantine()` rethrows when `copyFile`/`chmod` backup fails (`index.js:203-212`), so `load()` aborts before `board = emptyBoard()` (`index.js:236-247`) and the corrupt file is retained.
- **Behavior tests (metadata, pins, model image blocks, failed load) — resolved.** Harness `test/plugin.test.mjs:203-238`; tests `test/plugin.test.mjs:240-256` and `test/plugin.test.mjs:257-268`; both pass.

### Not a claim: "rename shadow"

No changelog entry, commit message, or test mentions a rename-shadow bug. `client.js` contains zero `rename` identifiers; the host uses the `node:fs/promises` `rename` only for atomic writes (`index.js:21`, `index.js:262`). The only rename-related claim is the tag-manager rename/merge naming fix (0.2.4, verified above). Closest code smell: `function mutate(mutate)` parameter shadows the outer function (`index.js:277`) — intentional callback use, harmless. **Not a plugin bug; unverified premise.**

## 3. Tests — exact result

Command run in repo (deps never installed; `node_modules` absent):

```
node --check index.js && node --check client.js && node --test test/plugin.test.mjs
```

- `node --check index.js` → pass; `node --check client.js` → pass.
- `node --test test/plugin.test.mjs`: **tests 17, pass 17, fail 0, cancelled 0, skipped 0, todo 0**, duration ~51.6 ms.
- Coverage character: 15 tests are manifest/source-string assertions; only 2 execute host behavior (`test/plugin.test.mjs:240-268`). `client.js` is only `readFile`d (`test/plugin.test.mjs:59`, `104`, `116`, `139`, `151`, `164`, `178`, `191`) — it is never imported/rendered, so a client-side TDZ-style render error is unobservable to this suite.

## 4. Runtime-error forensics from agent GUI testing

Scanned all 14 `.playwright-cli/console-*.log` files and 117 `page-*.yml` snapshots (131 artifacts, repo). Plugin-attributable errors across all logs: exactly one event, in `console-2026-10-25T13-45-07-170Z.log`:

- `console-2026-10-25T13-45-07-170Z.log:2` — `[ERROR] ReferenceError: Cannot access 'filtered' before initialization`, `MoodboardPage`, at 4896 ms after load.
- `console-2026-10-25T13-45-07-170Z.log:13` — `[ERROR] slot entry crashed in 'main': ReferenceError: Cannot access 'filtered' before initialization` (same stack).
- **When:** file name is UTC; `13:45:07Z` = **14:45:07 local**, crash at ≈**14:45:12 local** (14:45:07 + 4.9 s); the stack URL carries served bundle `rev=0de7a6f0ddea`. This is between `f9caf21` (0.2.2, 12:47:31Z) and `e4ebb8f` (0.2.3 select-all, 13:47:47Z) — i.e. during the **uncommitted 0.2.3 select-all/invert work**, not against a tagged revision.
- Page snapshots agree: `page-...13-45-07-642Z.yml` shows the sidebar Moodboard button; `page-...13-45-12-579Z.yml` shows the Moodboard button active with no panel content (crashed mount); after reload `page-...13-45-44-704Z.yml` (new page refs) and `page-...13-45-48-428Z.yml:56-71` show the panel rendering "Your moodboard is empty". The panel therefore recovered ~30 s later in the same session.
- **Fate:** commit `e4ebb8f` (13:47:47Z) is the first commit containing the 0.2.3 select-all code; it adds `visibleIdsRef.current = filtered.map((image) => image.id)` *after* the `const filtered` filter block. No committed revision contains a broken initialization order: every `filtered` reference in `93f4468` (0.2.1) and `f9caf21` (0.2.2) is after its declaration (grep + `git show`), and `git fsck --unreachable --dangling` reports no dangling objects, so the transient broken WIP file is not recoverable. Causation is therefore **unverified**, but the crash window maps to the select-all WIP and its fix landed in `e4ebb8f`.
- **Current source:** `const filtered` is declared at `client.js:3321`, before every use (`client.js:3327` `visibleIdsRef`, `client.js:3335-3336` lightbox list, `client.js:3374` `canReorder`, `client.js:3746`, `client.js:3862`, `client.js:4182-4327`); the only earlier occurrence is a comment (`client.js:1354`). The main slot registers `MoodboardPage` (`client.js:4897-4906`, component `client.js:3146`) with no intervening TDZ. **Static conclusion: the defect is not present in v0.2.5.**
- **Tests:** no coverage. See §3 — client render is never executed, so this class of crash is untestable by the current suite; no later console log (13:53Z–14:30Z, 11 logs) repeats the ReferenceError.
- **Noise excluded:** `[deepseek-account] account read failed {field: profile}` and `net::ERR_INCOMPLETE_CHUNKED_ENCODING` / `ERR_CONNECTION_REFUSED` / `connection lost` on ports 54321/54322 are host/server-restart noise, not moodboard defects; no moodboard stack appears in those lines.

## 5. Stash / agent-work / Codex forensics

- **Two stashes exist, both based on `b38eb2f` (0.2.3):**
  - `stash@{0}` "On main: other-agent-current-a11y-and-screenshot", created 14:21:43Z (`9a1a8d2`): 2-line `client.js` change `aside` → `div role="region"` in the details panel, plus `docs/panel.png` 374,733 bytes.
  - `stash@{1}` "On main: other-agent-wip-before-palette-removal", created 14:20:06Z: 178 insertions/85 deletions in `client.js` (warm-walnut CSS, light-theme contrast, `tagMergeTitle`/`editDetails`, `IconPencil`, details/a11y markup, palette CSS) and `.gitignore` entries.
- **Integration status: not missing — integrated into `ed5f560` (0.2.4 UI modernization, 14:24Z).** `ed5f560:client.js` differs from `stash@{1}:client.js` by only 6 lines (3 insertions/3 deletions); one of those hunks *is* stash@{0}'s `aside → div role="region"` change (`ed5f560:client.js:5007`; current `client.js:4736`). So both stashes' client changes reached `main`; stash@{0}'s screenshot was superseded by the refreshed `docs/panel.png` (239,259 bytes, `bdf5ef7`). The stashes were never dropped, so they remain as a duplicate snapshot, not as lost work. Ambiguity: "other-agent" is only the user-supplied stash message; nothing records who wrote it.
- **Author-email switch does not partition agents.** noreply `72551117+Stijnus@users.noreply.github.com` is used for 0.1.0–0.2.2 (`6727c54`…`f9caf21`), for `ed5f560`, `bdf5ef7`, `0fd8528`, and for both stash commits; local `stijnus@Stijnuss-MacBook-Air.local` is used for all five 0.2.3 commits (`e4ebb8f`, `ee30ebe`, `b090a23`, `35ff620`, `b38eb2f`) **and** for `f483a2d` (0.2.4 palette removal), which sits between noreply commits. Conclusion: email correlates loosely with the 0.2.3 series but is not a reliable agent boundary (identity/config toggles within the 0.2.4 window).
- **Reflog:** `git log -g` shows 11 commit entries plus `clone: from https://github.com/Stijnus/dsh-moodboard.git` (`ac61468`); no reset/amend/checkout entries. `git fsck` finds no unreachable objects. No hidden or abandoned agent branch; any uncommitted intermediate state (including the TDZ WIP) is unrecoverable from this repo.
- **Codex / agent markers:** `git grep -i "codex"` across tracked files → none; `grep -ri "codex"` across all 131 `.playwright-cli` artifacts → none. `/Users/stijnus/Documents/Codex` returns **`Operation not permitted`**, so external Codex logs are unavailable — Codex involvement in the moodboard work is **unverified**, not asserted. (The workspace file `HANDOFF.md:71-73` cites `/Users/stijnus/Documents/Codex/...` outputs, but those concern the separate `dsh-composer-predictions` release, not this repo.)

## 6. Unverified / not tested

1. **No live-GUI verification.** The running profile has **0.2.4 installed**, not 0.2.5: `~/.dsh/profiles/desktop/node_modules/@stijnus/dsh-moodboard/package.json` says `"version": "0.2.4"`; installed `index.js` is 62,200 bytes vs repo 62,406 bytes at `0fd8528`. `client.js` is byte-identical (`md5 bf28ec35…`). The 0.2.5 load-protection fix was therefore never exercised in the running GUI by this audit.
2. **ReferenceError root cause / exact fixing line** — uncommitted WIP state is gone (no dangling objects); only the time correlation with `e4ebb8f` is evidence. Classified unverified, not "fixed by commit X" in the strict sense; current source is statically clean.
3. **Accessibility (0.2.3/0.2.4) and light-theme contrast/reduced-motion** — code present but no axe/AT/manual visual re-test was performed here; no a11y tooling in the profile.
4. **Palette return** — explicitly planned for 0.3 (`CHANGELOG.md:17-19`); no code exists yet → in progress/roadmap, not shipped.
5. **"other-agent" authorship** and Codex attribution — unverified (stash messages only; external logs unreadable).
6. **Browser rendering/runtime** — not executed in this session (no deps installed, no browser run); all client findings are static.
7. **npm registry/provenance state** — not re-checked against the registry (out of scope of the read-only code audit).

## 7. Additional observations (low severity, documentation)

- `CHANGELOG.md` ordering anomaly: `0.2.5` section sits above the boilerplate "All notable changes…" line and an empty `[Unreleased]` heading remains (`CHANGELOG.md:3-13`); heading form `## 0.2.5 —` differs from tagged `## [0.2.4]`.
- `README.md:196` (load-failure retention paragraph) dangles after the License section, outside the Persistence/Data sections.
- `CHANGELOG.md:17-19` removes palette but promises its return in 0.3 — track as roadmap.
