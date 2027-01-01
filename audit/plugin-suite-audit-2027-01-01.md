# Plugin suite audit — 2027-01-01

Read-only audit of the 13 workspace plugins in `plugins/` and the DeepSeek Harness
(DSH) contracts they rely on, done right after the sidebar rail overlap bug was fixed.
**No plugin or host file was changed by this audit.** Proposed changes are listed per finding.

| Item | Value |
|---|---|
| Audit date | 2027-01-01 (Europe/Brussels) |
| Running DSH | Desktop `0.4.1-alpha.1` (`DSH Local Build 0.4.1-alpha.1-fa0c71e`), profile `desktop` |
| Host package root | `app.asar/dsh/node_modules/@deepseek-ai/` (read with the Electron runtime) |
| Plugins in scope | 13 workspace plugins under `plugins/` (plus `dsh-sidebar-hello`, private, not installed) |
| Method | 4 parallel reviewers (workspace-status, workspace-studio, other plugins, DSH 0.4.1 compatibility) + lead spot-checks |
| Tests observed | `dsh-workspace-status` 79/79 pass, `dsh-workspace-studio` 116 pass (run by the reviewers) |

## 0. Summary

| Severity | Count | IDs |
|---|---:|---|
| High | 2 | H1, H2 |
| Medium | 9 | M1–M9 |
| Low / hygiene | 14 | L1–L14 |
| Enhancements / optimisations | 8 ranked | §3 |

Two findings are direct continuations of the bug just fixed: H2 is the same failure mode
waiting to come back, and the mount-probe in §3 covers that whole class.

---

## 1. Context: the sidebar rail overlap bug (fixed in this session)

### 1.1 What was wrong

- `dsh-workspace-status` injects its rail host (`.dsws-pinned`: status bar + Waiting/Active/Recently done rails + Pinned) into the native sidebar scroller `.scrollArea`, which in DSH 0.4.1 is a 4-row CSS grid:
  `grid-template-rows: 8px max-content 2px max-content; align-content: start; overflow-y: auto`
  (row 2 panel list, row 3 spacer, row 4 `.regionArea` = the Workspaces browser).
- The plugin placed the host in row 3 and patched the template to
  `8px max-content minmax(<2px spacer>, max-content) max-content`.
- A growable `minmax(2px, max-content)` track only grows in CSS Grid track sizing when the
  container has **positive free space**. With the sidebar full (panel rows + Workspaces region
  already fill the scroller) there is none, so row 3 stayed at 2px, the host measured 0px
  (its 6px bottom margin did not fit either) and the 146px of rail content overflowed onto the
  Workspaces header and rows.
- Measurements from a sandboxed copy of the profile in the running build:
  `.scrollArea` 641px tall / `scrollHeight` 648; computed rows `8px 244px 2px 394px`;
  `.dsws-pinned` rect height **0**; children 28px (`dsws-topbar`) + 114px (`dsws-rail-section`);
  `.regionArea` starting at y 368 — same y the rail painted at.
- Evidence: a reproduced overlap capture, a `row 3 = max-content` capture, and a host-hidden
  capture (list clean, proving workspace-studio sections were not involved) were taken during
  the diagnosis in a sandboxed copy of this profile; those temporary files were removed after
  the fix (see §6).

### 1.2 The fix applied

`plugins/dsh-workspace-status/client.js`:

- `computeGridTemplateRows` now emits `8px max-content max-content <row4>` — the rail row is
  `max-content`, so it always takes its full content height and the scroller scrolls (the
  shipped layout's own overflow); row 4 keeps the `max-content` / `minmax(0, 1fr)` branch.
- `.dsws-pinned` CSS: only `[data-rail="true"]` (collapsed sidebar) is `display:none`; an empty
  expanded host keeps the native 2px gutter via `.dsws-pinned:empty{min-height:2px;margin-bottom:0}`.
- Tests updated (`test/client.test.mjs`), README bullet and `CHANGELOG.md` `[Unreleased] → Fixed`.
- No build step exists for the plugin, and the desktop profile links the repo directory, so the
  host HMR transport stat-polled `client.js` and hot-swapped it into the open GUI. Verified on the
  real desktop window: `status bar → Active now → Recently done → Workspaces header → list`,
  no overlap (content 798px in a 641px scroller, so the sidebar scrolls).

### 1.3 Why it was not found earlier

- **Introduced in 0.5.0** (plugin commit `4a77e4e`, 2026-12-28, "DSH 0.3 fixes"). The 0.4.x code
  wrote `8px max-content max-content <row4>` (correct). 0.5.0 changed row 3 to
  `minmax(<spacer>, max-content)` "so it preserves the native gutter when empty/collapsed",
  which is the regression. Earlier QA sweeps (0.4.3/0.4.4, Dec 13) could not have seen it.
- **0.5.0 also made the host always non-empty** (always-on compact status bar). Before, the host
  was often `display:none`, so the row only needed to grow when the pinned section existed.
- **Unit tests cannot see CSS layout.** They assert the `grid-template-rows` *string* in a fake
  DOM whose `getComputedStyle` is stubbed (`test/client.test.mjs`), and 0.5.0 simply updated the
  expected string to the broken value. The plugin repo has no browser/DOM-layout check.
- **No visual verification after 0.5.0.** The `.verification/` screenshots are from Oct 26 – Dec 12
  (0.1–0.4.x); the rail/status-bar feature shipped without a screenshot of a populated sidebar.
- **It is conditional.** With spare vertical space the wrong rule renders correctly; it only
  breaks when sidebar content fills or exceeds the viewport — the normal state for this profile
  (648px of content in a 641px scroller).
- **Process:** nothing watches the sidebar DOM; a plugin that writes into native layout needs a
  layout contract test, not only screenshot spot-checks. (Added as enhancement 7.)

---

## 2. Findings

Paths are relative to the workspace root. All findings are read-only observations; nothing was fixed.

### High

#### H1 — Bulk-organize titles are always empty on DSH 0.4.1 (workspace-studio) — VERIFIED

- Where: `plugins/dsh-workspace-studio/index.js:560`
  (`cache.cachedSnapshot?.(header)?.values?.title ?? ""`), and `test/host.test.mjs:668` stubs it.
- Evidence: the shipped `dsh-session-projection-cache` exposes only `checkpointRowsFor`,
  `checkpointRowsForHeader`, `write`; no package in 0.4.1 defines `cachedSnapshot` or
  `coldSnapshot` (ASAR scan).
- Impact: `session.title` is `""` for every row, so `bestProjectMatch("")` never matches;
  conversations in a catch-all/default workspace are never filed into project workspaces, the
  dialog falls back to raw session ids, and the pass usually says "No changes needed".
  The test stub returning an empty title hides the regression.
- Proposed change: read the title through the supported service,
  `sessionProjections.getProjectionsFromCache(header, new Set(["title"]))?.values?.title`
  (`dsh-session-projection` exports it in 0.4.1), fall back to the header `cwd` basename, and make
  the test stub the real service.

#### H2 — The just-fixed grid failure can silently return (workspace-status) — VERIFIED

- Where: `plugins/dsh-workspace-status/client.js:2596-2609` sets `gridRow=3; gridColumn=2`
  *before* `computeGridTemplateRows` validates the template (`client.js:2503-2508`).
- Evidence: the patch is refused when `tracks.length !== 4 || !(parseFloat(tracks[2]) < 6)`, but
  the host stays pinned to row 3. Native 0.4.1: `SidebarRoot.module.css`
  `.scrollArea { grid-template-rows: 8px max-content 2px max-content }`, `.regionArea { grid-row: 4 }`.
- Impact: if DSH adds/removes a track or row 3 resolves ≥ 6px, the host is left in a 2px track
  with `max-content` content that overflows onto Workspaces — the exact overlap just fixed — with
  no warning and no fallback. README promised "no mark / no section", not "broken sidebar".
  Secondary: `tracks[0]` and `tracks[3]` are resolved pixel values, so rows are frozen rather than authored.
- Proposed change: pin the cell only when the patch succeeds; on `null`, warn once and fall back
  (e.g. a flex child of `.scrollRegion` before `.scrollArea`, or leave the host unplaced);
  re-validate on every `place()`; add table tests for 5-track, 3-track and `tracks[2] >= 6px`.

### Medium

#### M1 — Moved conversations lose their title/checkpoint (workspace-studio) — VERIFIED

- Where: `plugins/dsh-workspace-studio/index.js:380` (`cache.coldSnapshot?.(header, inheritedEventCount, events)`).
- Evidence: same removed method as H1; result `undefined`, so `announceSession` (`index.js:411-419`) sends no
  `projections` and `lastPromptAt` is 0.
- Impact: relocated rows show untitled/id in the sidebar until first opened; list `updatedAt` understated.
- Proposed change: rebuild the checkpoint through a supported path (open/attach the copy via `ctx.sessions`
  so `sessionProjectionCache.write(session)` persists it, or copy the cached projection rows from the source).

#### M2 — Session-status hook called without its injection (predictions, ds-kanban) — VERIFIED

- Where: `plugins/dsh-composer-predictions/client.js:1145` injects `["slots","locale"]` but calls
  `useSessionStatus` at `:645,653`; `plugins/dsh-ds-kanban/lib/client.js:829-830, 955, 1627-1629, 1983`
  calls it while its inject list (`lib/client.js:2766-2775`) omits it.
- Evidence: native `dsh-client-ui-session-status/README.md` says a plugin whose components call
  `useSessionStatus` injects `uiSession:sessionStatus` as well, so it unloads and reloads with the hook;
  the hook is a `provideRoot` contribution.
- Impact: if that package is absent or reloading, the prop is missing and the component throws on first render.
- Proposed change: add `"uiSession:sessionStatus"` to both inject lists, or guard with
  `typeof useSessionStatus === "function"` and fall back to session summary fields.

#### M3 — Section CSS order rules target nodes that do not exist (workspace-studio) — VERIFIED

- Where: `plugins/dsh-workspace-studio/client.js:1735-1739` (`[class*="groupSection"] > [data-row-key^="session:"]` etc.).
- Evidence: in 0.4.1 session rows are wrapped in a HoverCard `<span class="…root">` (`Rows.tsx:616`, nested
  `<span>` at `HoverCard.tsx:354,385`), so the direct-child selector never matches; with the forced
  `display:flex; flex-direction:column` on `groupSection`, session rows stay at `order:0` while
  `[role="group"]` (nested child workspaces, `WorkspaceBrowser.tsx:587-591`) gets `order:2`.
- Impact: the "selected session first" rule is dead; nested workspace groups render after the conversations of the parent (reverse of the host layout).
- Proposed change: drop the direct-child session selectors; give `[role=group]` the same order as sessions,
  or remove CSS `order` and set order only in the ordering logic of the plugin itself.

#### M4 — Workspace-studio physically reorders React-owned rows inside `AnimatedRows` — MEDIUM

- Where: `plugins/dsh-workspace-studio/client.js:2778-2803` (`reorderChildren`, `applyListOrder`).
- Evidence: the list is the native `AnimatedRows` primitive (`WorkspaceBrowser.tsx:673-685`), which
  tracks rows by `data-row-key` order and clones rows for exit animations (`AnimatedRows.tsx:66-86,144`).
  Physical order diverging from React child order risks later inserts landing before the wrong
  sibling and FLIP snapshots reading stale positions.
- Impact: fragile under any future render/insert in the sidebar; the plugin also adds/removes headers
  in that DOM (`client.js:2824-2854`).
- Proposed change: stop moving/hiding native rows; use a supported slot for grouping, or keep only CSS
  ordering inside a container the plugin owns, and never insert headers into the React list.

#### M5 — Pencil button injected into the reserved header cluster with `!important` (workspace-studio) — VERIFIED

- Where: `plugins/dsh-workspace-studio/client.js:2824-2854` injects `<button data-dsh-sections-edit>`
  into `[class*="headerActions"]`; `:1694` overrides `max-width:92px !important`.
- Evidence: native `.headerActions` is `max-width:60px; overflow:hidden` sized for two 28px controls;
  a supported cluster `.headerActionList` and slot `sidebar.workspaces.header.action` exist
  (`WorkspaceBrowser.module.css:144-165`, `WorkspaceBrowser.tsx:1439-1446`, `contract/slots.ts:62-82`).
- Impact: today 60+4+28=92 happens to match; the next header control change clips a native button.
- Proposed change: register the pencil as a `sidebar.workspaces.header.action` occupant and drop the `!important`.

#### M6 — Dead status fallback in workspace-status (0.4.1 hooks missing) — VERIFIED

- Where: `plugins/dsh-workspace-status/client.js:3477-3485` (`useSessionPendingInteraction`),
  `:905-906` reads `row.completed` / `row.failed`, `:3468-3470` reads `state?.current`.
- Evidence: ASAR scan: `useSessionPendingInteraction` has zero matches in 0.4.1 packages;
  `SessionListState` has `{ids, byId, phase, projectionsBySession}` (no `current`); `SessionSummary`
  has `{id,title,displayTitle,parentId,origin,running,retainedBy,blank,updatedAt,projectionValues}`
  (no `completed`/`failed`). The real hook is `useSessionStatus` (a `ReadonlyMap`), which the plugin
  does use and which matches today.
- Impact: if `useSessionStatus` is ever missing/renamed, waiting/finish/failure marks and both rails
  silently empty while *running* still works — hard to diagnose.
- Proposed change: derive pending from `ctx.uiSession`/pendingInteractions as a guarded fallback, or at
  minimum `console.warn` once when `useSessionStatus` is absent; delete the fields that cannot exist;
  add a test asserting the warning.

#### M7 — Section icon/colour wiped by two menu actions (workspace-studio) — VERIFIED

- Where: `plugins/dsh-workspace-studio/client.js:5137-5141` (`addWorkspaceToSection`) and `:5046-5048`
  (`beginRenameSection`) rebuild sections as `{ id, name, ids }` and drop `icon`/`color`; every other
  site spreads (`:4709, 5072, 5090`).
- Impact: "Add workspace…" wipes the emoji/accent of every section; rename wipes one — then `commitPlanChange` persists it.
- Proposed change: route both through one `patchSections()` / `clonePlan()` helper that preserves `icon`/`color`.

#### M8 — Sidebar sections re-applied up to ~6.7×/s while anything streams + organizer log parsed sync — VERIFIED

- Where: `plugins/dsh-workspace-studio/client.js:5184-5187` observes `document.body` with
  `{childList:true, subtree:true}`, `schedule()` at `:2927-2934` uses a 150 ms delay; each pass runs
  `document.querySelector`, list scans, `collectRunningCounts`, `collectBranchCounts` (may POST `/branch`),
  `buildPlan`, `orderMatches`. Organizer log: `sections.js:304-325` (`readFileSync` + `JSON.parse` +
  `normalizeOrganizerLog`, up to 32 MB, 40 entries × 2 plan snapshots) called from `:410, 524, 705`,
  polled by the client every 6 s (`client.js:5196-5200`).
- Impact: unnecessary main-thread work during every response/token stream; multi-MB sync parse on each poll.
- Proposed change: observe the `[class*="listArea"]`/list seat only and filter records by containment;
  stretch `APPLY_DELAY` when idle; cache the parsed log keyed on mtime+size and keep snapshots out
  of the polled payload.

#### M9 — Workspace-status rebuilds ~300 static CSS declarations every render — MEDIUM

- Where: `plugins/dsh-workspace-status/client.js:3849, 3864-3866`:
  `cssText = BASE_CSS + RAIL_CSS + PINNED_CSS + rowCss(...) + branchCss(...) + hideCss(...)`
  every render; the component subscribes to `useSessions`, `useSessionStatus`, `useWorkspaces`.
- Impact: on any mark change React rewrites the entire `<style>` text node, so the browser reparses all
  rules and recalculates styles document-wide (selectors are global `[data-row-key=…]`).
- Proposed change: one static `<style>` for BASE/RAIL/PINNED at mount; a second, memoized by a stable
  key (sorted activity arrays + branch ids + pinned ids), holds only dynamic rules.

### Low / hygiene

| ID | Finding | Where | Proposed change |
|---|---|---|---|
| L1 | Turning notifications **off** can prompt for OS permission: prompting is gated on `livePermission === "default"` and either `!currentlyOn` or a fresh `askedPermissionRef.current`; after enabling in Settings and dismissing the prompt, the sidebar bell (tooltip "Turn notifications off") prompts and leaves notifications on | `plugins/dsh-workspace-status/client.js:3566-3597` (esp. `3571-3573`), `3128-3130`, `4019-4027` | gate prompting on `!currentlyOn` only; mirror in `PinnedSection` |
| L2 | local-router stats flush race: the temp file name is constant per process (`<file>.<pid>.tmp`); async `flush()` reachable from debounce, `reset()` and `dispose()` concurrently: interleaved `writeFile` and `rename` can lose or corrupt `stats.json` (errors swallowed) | `plugins/dsh-local-router/lib/index.js:2655-2660, 2616, 2665-2672` | random suffix per flush or serialize on a promise chain (the `writeChain` in `plugins/dsh-moodboard/index.js:248-360` is the pattern) |
| L3 | local-router `stats.load()` fire-and-forget: routing events recorded before it resolves are overwritten; `since` resets; counters under-count after reload | `plugins/dsh-local-router/lib/index.js:3121-3122, 2581-2591` | keep a `readyPromise` and gate `record()`/`snapshot()`, or merge persisted and in-memory counts |
| L4 | local-router profile-dir fallback (`DSH_PROFILE ?? "web"`) writes stats to a `web` profile on launches without `profileContext` | `plugins/dsh-local-router/lib/index.js:2504-2513` | require `profileContext` (or resolve from DSH env), else memory-only |
| L5 | ds-kanban host settings registration is dead code: `if (typeof settings.register !== "function") return` — 0.4.1 `SettingsForms` exposes `configure()` only (zero `register(` in `dsh-settings`); the board is localStorage-only but the client reports `mode: "host"` | `plugins/dsh-ds-kanban/lib/index.js:105-108`, `lib/client.js:2564-2578, 2614` | delete the host block or register a `Config` schema on the plugin entry; label persistence truthfully |
| L6 | dsh-supabase volatile-update withdraws the MCP server before re-registering, no try/catch; a rejected `register` leaves no server and escapes the Loader event | `plugins/dsh-supabase/src/index.js:74-82` | resolve next config first, swap with rollback (re-register previous on failure), log via `ctx.logger` |
| L7 | Dead 0.3-era `connection.requestRejection` fallback (no such API in 0.4.1; safe only because the host passes an admitted Peer) | `plugins/dsh-skills-studio/src/api.js:220` | declare `auth: "required"` explicitly and drop the branch, or replace with an `admit()`-based check |
| L8 | Skill providers rescan every `SKILL.md` per `get()` (readdir + readFile per skill) | `plugins/dsh-rev-eng/src/index.js:117-119` → `82-100`; `plugins/dsh-supabase/src/skills.js:62-84` | cache the last scan keyed on directory mtime/names, or reuse the `list()` snapshot |
| L9 | Hard `connection:authentication` inject in predictions/snippets (exists today, but a host without the split service leaves both plugins permanently pending, making their own pre-0.4 fallback unreachable) | `plugins/dsh-composer-predictions/index.js:20`; `plugins/dsh-composer-snippets/index.js:37` | inject only `connection`, rely on the Peer, keep the `admit()` fallback |
| L10 | Removed theme tokens: `--dsw-alias-fill-l3` (no `--dsw-alias-fill-*` in 0.4.1), `--dsw-alias-state-warning-primary` (0.4.1 uses `--dsw-alias-state-warn-primary`), `--dsw-alias-label-error` (does not exist; use `--dsw-alias-state-error-primary`) | `plugins/dsh-composer-predictions/client.js:37, 34`; `plugins/dsh-supabase/client.js:112` | update the token names (or give fallbacks) |
| L11 | Native `title` attribute deleted on cleanup instead of restored; could overwrite a future native tooltip | `plugins/dsh-workspace-status/client.js:1137-1140`, `1126-1129`, `1913-1922` | stash the previous value in `data-dsws-prev-title` and restore it |
| L12 | A workspace whose sessions are all pinned still renders its group header (hide rules target only `session:` rows) — confidence medium, not observed live | `plugins/dsh-workspace-status/client.js:1812-1816` | document it, or hide the `workspace:` row when every id in its group is pinned (guarded) |
| L13 | ARIA: `role="treeitem"` rows live under `role="group"` with no `role="tree"`; rail rows are `role="button"` containing `<button>` actions; `aria-current` where DSH uses `aria-selected` | `plugins/dsh-workspace-status/client.js:3352`, `2765-2800`, `2828-2870` | use `role="listitem"` / move action buttons out of the clickable element |
| L14 | Global Cmd/Ctrl+Z hijacked while `lastUndo` is set (never expires); `findList()` depends on exact DOM depth/hover wrap; `/attach` with `""` resolves to host cwd and prepends order; `scanJsonObjects` is quadratic on pathological replies; branch endpoint assumes `insertSessionBefore` and never prunes `branches.json`; workspace-studio has hard-coded English strings | `plugins/dsh-workspace-studio/client.js:4884-4893`, `2068-2075`; `sections.js:1074-1092, 1128-1159`; `organizer.js:802-811, 847-850` | scope undo to sidebar focus / expire it; find the `role=tree` list containing `workspace:` rows and resolve groups via `closest()` on the groupSection class token; guard `insertSessionBefore` and prune `branches.json`; cap/parse depth-0 objects; move strings to `ctx.locale` |

Additional low items from the status review: a second distinct pending request of the same kind in one
session is not notified (`client.js:2221-2223` — compare on `pendingInteraction.key` too);
`WorkspaceStatus` rebuilds derived models up to 6× per render (`childMap` in `deriveActivity`,
`buildPinnedView`, three `railScope` calls, `buildNotificationSessions` — `client.js:961, 1394, 1489,
1746, 1539, 1608, 1670`); the footer fallback is not hidden while collapsed and its lazily created
`AudioContext` is never closed; language is re-read from `document.documentElement.lang` at 121 call sites;
`querySelectorAll` in `syncBranchTitles`/`syncWorkspaceBadges` scans the whole document.

---

## 3. Enhancements / optimisations (ranked)

| # | Change | Effort | Payoff |
|---|---|---|---|
| 1 | Delete the grid hack for the rail host: register the rail as a `sidebar.workspaces` slot occupant (renders inside `.regionArea` in the React flow) or make the mount self-verifying (measure after patch; fall back to a flex sibling of `.scrollArea`). Removes the whole class of silent layout failures. | M–L | Highest |
| 2 | One mount-time compatibility probe: check region/root/collapsed tokens, `data-row-key` prefixes and `.scrollArea` tracks once; emit one `console.warn` listing what is missing. Replace every `[class*="…"]` selector with shipped stable attributes: `data-sidebar-scrollport`, `data-sidebar-list-area`, `data-sidebar-workspace-header` (all verified present in 0.4.1). | S–M | High |
| 3 | Fix session-projection reads (H1, M1): titles via `getProjectionsFromCache`, moved sessions rebuild the checkpoint through a supported path, tests stub the real service. | S | High |
| 4 | Stop moving React-owned rows (workspace-studio): order-only styling or a slot; use `sidebar.workspaces.header.action` for the pencil and drop `!important`; scope the MutationObserver to the list seat or drive updates from `workspaces.list`/`sessions.list` subscriptions instead of DOM observation + polling. | M | High |
| 5 | Workspace-status hot path: split static vs dynamic `<style>` (memoized by sorted key); one `childMap` per render instead of 6×; skip `deriveStatusMap` when `useSessionStatus` is present; one 30 s tick instead of per-rail intervals. | S–M | Medium |
| 6 | Data/IO: unique temp name + serialized flush (local-router), cache parsed organizer log keyed on mtime/size, cache skill scans, raise the 3 s revision poll of moodboard and skip it while unfocused. | S | Medium |
| 7 | Regression protection for this bug class: a headless-browser fixture test that mounts the native sidebar grid + the plugin host and asserts no overlap (plus a table test for the 4-track / 5-track / flex layouts of the grid helper); a real-DOM test harness for workspace-studio (tests currently pass `document: undefined`). | M | High |
| 8 | Add `uiSession:sessionStatus` to predictions/ds-kanban inject lists (M2); delete the dead hooks/fallbacks (`useSessionPendingInteraction`, `state.current`, stale comments); update removed theme tokens (L10). | S | Medium |

---

## 4. Compatibility verified OK (no action)

Checked against the shipped 0.4.1 packages; all present and matching how the plugins use them:

- Slots: `conversation.input.overlay` (with `useSessionStatus`/`useInput`/`inputActions`/`sessionId`),
  `conversation.input.right`/`dock`, `settings.general.item`, `settings.section`, `shell.overlay`,
  `settings.general.group.updates.item`, `sidebar.panellist`, `main`, `plugins.row.config`,
  `plugins.detail.actions`, `sidebar.workspaces`, `sidebar.settings`, `sidebar.footer.action`.
- Services/APIs: `uiWorkspace.openSession/pinSession/unpinSession`, `IWorkspaces`, `sessionQuery`,
  `workspaceRegistry` archive/pin, `webServer.register`, `pluginManager.listBundles/listVersions/updateBundle`,
  `pluginNavigation.openList/openBundle`, `plugin-manager/changed|update-state`, `__ModuleLoader__`,
  `ctx.connection.admit`, `connection:authentication`, `llm.prepareCall`, `configEditor.edit`,
  `ctx.fiber.entry`, `loader/volatile-update`, `mcpAccounts.register`, `systemPrompt.getSectionOrder`,
  `workingDirectory.get`, `credentials.resolve`, `skills.registerProvider`, `skills.list`,
  `attachments.saveImage/readImage/imageLimits`.
- DOM anchors: `data-composer-card`, `placeholder`, `[contenteditable]`, `[role="textbox"]`, `data-sidebar-*` attributes,
  `[class*="_regionArea"]` (generated as e.g. `VsfN_q_regionArea`), `data-row-key` (`workspace:<id>`, `session:<id>`).
- `@deepseek-ai/dsh-client-store` is a baseline module; moodboard and update-watch tear down listeners and intervals;
  no `innerHTML`/`outerHTML` sinks found; Host routes either check the owner or inherit the default `auth: "required"` of DSH.
- Test suites: `dsh-workspace-status` 79/79 pass (after the fix), `dsh-workspace-studio` 116 pass.

---

## 5. Verification status, limits, suggested order

**Verified directly by the lead after the reviewer reports:** H1, H2, M1, M2, M3, M5, M7, M8, M9
(ASAR scans: `cachedSnapshot` / `coldSnapshot` / `useSessionPendingInteraction` absent;
`getProjectionsFromCache` present; `dsh-settings` has no `register()`; `Rows.tsx:616` HoverCard wrap;
stable `data-sidebar-*` attributes present; `dsh-session-projection-cache` exposes only
`checkpointRowsFor`, `checkpointRowsForHeader`, `write`).

**Not verified live (static analysis only):**
- No DOM/DevTools exercise of the app; computed layout was measured only in the earlier sandboxed
  repro (since removed), not re-measured for every finding.
- The `AnimatedRows` reorder risk (M4), the nested-workspace ordering impact (M3), the empty pinned group
  (L12), the collapsed-footer fallback, and the `/attach` empty-cwd edge are inferred from code paths.
- The `dsh-supabase` re-register failure path (L6) depends on `mcpManager.register` validation; not exercised.
- The `useSessionStatus` provision timing (M2) is contract/doc based, not live-reproduced.
- Moodboard source adapters (SSRF/secret handling) and artex-recon secret-scan rules were only skimmed.
- `dsh-sidebar-hello` (private, not installed) was only checked for slot/module compatibility.

**Suggested fix order when work starts:** H1 → H2 → enhancement 2 (mount probe) → enhancement 7
(layout regression test) → M1/M2/M6 → enhancement 4 (studio row handling) → enhancement 5/6 (perf/IO).

---

## 6. Evidence artifacts from the fixed bug

The diagnosis used a temporary `.sidebar-repro/` folder (overlap, `max-content` and host-hidden
captures plus the Playwright/CDP probe scripts); it has been removed. The reproduced measurements
are recorded in §1.1 above.

Live desktop after the fix: the sidebar renders the status bar, the notice card, the Active now and
Recently done rails, the Workspaces header and the rows without overlap (verified with `screencapture`
and the fixed-row crop).

---

## 7. Follow-up: High findings fixed (2027-01-01, after this audit)

- **H1 fixed** — `plugins/dsh-workspace-studio/index.js` + `test/host.test.mjs`.
  `planFromHost` now reads each conversation title through
  `sessionTitleFromProjections()` → `sessionProjections.getProjectionsFromCache(header, ['title'],
  { acceptLowerFormatVersion: true })`, the shipped 0.4 reader; the removed
  `sessionProjectionCache.cachedSnapshot` call and the stub that hid it are gone.
  The new host test stubs the real service and asserts that a titled catch-all
  conversation is filed into its project while an untitled one stays. Scope note:
  the audit also proposed falling back to the `cwd` basename; that fallback was
  deliberately left out because a folder name can share a token with a project
  candidate and misfile untitled conversations (matching stays at 0.3 parity, which
  also used the projection title only). `node --test`: 117 pass.
- **H2 fixed** — `plugins/dsh-workspace-status/client.js` + `test/client.test.mjs`.
  `place()` re-reads the shipped template on every run (releasing its own override
  first), claims `grid-column: 2` / `grid-row: 3` only together with an accepted
  patch, rolls the patch back and keeps the host out of the DOM when the template
  does not match, and reports the placement so the component renders the rail in
  the footer fallback with one console warning. A non-grid scroller needs no cell.
  New tests cover a refused template (12px row 3), 3-track and 5-track grids,
  re-validation recovering and failing again, and the non-grid scroller.
  `node --test`: 81 pass.
- Live check on the running desktop after the HMR reload: the rail still sits in
  its own row above the Workspaces header, no overlap and no fallback warning. The
  workspace-studio Host half loads at boot, so H1 needs a Host restart to become
  active in the desktop app.
- **L12 fixed** — pinned rows are hidden from the Workspaces tree only while the
  Pinned section shows them, and never when that would empty a workspace group.
  The parent now owns the pinned view state (`pinnedView`), `pinnedShownIds` and
  `liftablePinnedIds` compute the hide set, and three new tests cover collapsed
  section, collapsed group, all-pinned workspace, archived/subagent/blank rows
  and the ungrouped bucket. `node --test`: 83 pass.
