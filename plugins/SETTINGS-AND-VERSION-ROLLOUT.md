# Plugin Settings tab and version checker rollout

Status: **all 13 workspace plugins are done and live-verified (2027-01-01).** Screenshots
and the machine-readable check log are in `plugin-review-screenshots/` on disk at
the workspace root (kept local, like the other verification screenshots). The twelve
npm-published plugins were committed, tagged, released on npm and GitHub, and their
marketplace indexes were updated on 2027-01-01. `dsh-artex-recon` is prepared and
committed locally at 0.1.0; its GitHub repository and first npm publish still need
the owner's credentials and consent.

The goal is to give every released workspace plugin the same My Plugins experience
as “dsh-cost-meter”: a real **Settings** tab on the plugin page, and a **Version
information** card with a **Check again** button that verifies the latest npm
release. Do one plugin per conversation; stop after each plugin for review.

## Client sync gotcha (found on Supabase)

- `plugins.bundle.config` is a keyed slot. Some package names are already claimed
  by a built-in connector account UI (for `@stijnus/dsh-supabase`, the **Supabase
  account** section). Registering the same key at the same priority makes the
  whole client plugin fail to sync with: `keyed slot "plugins.bundle.config"
  already has an entry for key "<package>" at priority 0 ...` — so none of its
  slots register.
- The Plugins page shows a **Some plugins didn’t sync** notice (click **Refresh**
  to recompute it); expand it to read the exact failure.
- Fix: render the settings form from the list slot `plugins.bundle.settings`
  (id e.g. `supabase-settings`, order 50), gate it on `subject.pkg.name`, and keep
  the built-in account config. Use `ctx.get('configForms')` for the shared form
  when `inject` does not include `configForms`. After fixing a client sync error,
  the client hot-reloads and the notice clears.

## Why the native version rail is not enough

The native **Version information** rail only *lists* versions for a bundle the
profile installed from the registry (`pkg.update === 'registry'`). Every plugin
in `plugins/` is installed with `link:`, so its rail shows only Current version,
Code source and Package name — no status and no **Check again**. The plugin has
to contribute that status itself through the slots the page already renders.

DSH slots used (from `@deepseek-ai/dsh-client-ui-plugin-manager`):

- `plugins.bundle.config` — keyed by the npm package name; rendered in the bundle
  page's **Settings** tab. The component receives `{ view: 'summary' | 'page', form? }`.
  `form` is not supplied for bundle pages, so reuse the plugin's own settings UI.
- `plugins.bundle.settings` — a list slot rendered after the bundle config and
  before its component rows, in the **Settings** tab. The component receives
  `{ subject }`; return `null` unless `subject.pkg.name` matches your plugin.
  In the template this entry mounts the version card into the right-hand
  version rail with `createPortal(react-dom)`; its in-place output is null.

## Implemented for Composer predictions (the template)

Files changed in `plugins/dsh-composer-predictions/`:

- `client.js`
  - `PredictionsSetting` (existing switch / model / typing-pause / Save / Star
    form) is re-registered as `plugins.bundle.config` with key
    `dsh-composer-predictions`; `view: 'summary'` returns the new `summary` copy.
  - New `VersionInformation` component + `VERSION_CSS`; it fetches
    `/composer-prediction/version` on mount, shows one of
    up-to-date / update-available / ahead / unpublished / unreachable,
    formats the server `checkedAt` as local `HH:MM`, and renders **Check
    again** which calls `?refresh=1`.
  - `VersionRail` mounts the card as the last child of the plugin page's
    native `[data-package-info]` rail via `ReactDOM.createPortal`, after the
    native Current version / Code source / Package name facts. DSH has no
    slot inside that rail. The rail card is titled **Latest release**, shows
    only the Latest version fact (the native block above already shows Current
    version), and stays beside the settings instead of scrolling below the
    form. It is registered as `plugins.bundle.settings` id
    `composer-predictions-version`; the portal container is removed on unmount.
  - New en + zh locale keys (`version*`, `summary`).
- `lib/version-check.js` (new, generic):
  - `compareVersions(a, b)`, `versionStatus(current, latest)`,
    `fetchLatestVersion(name, options)`, `createVersionProbe(options)`.
  - Registries tried in order: `https://registry.npmjs.org` then
    `https://registry.npmmirror.com`; `GET <registry>/<pkg>/latest`; 8 s timeout.
  - Successful answers cached 5 minutes; errors are not cached; concurrent reads
    share one in-flight request; `refresh` bypasses the cache.
  - Scoped packages encode `/` as `%2F`.
- `index.js`
  - Imports `readFileSync` and the helper; reads the package name/version from
    its own `package.json`.
  - Registers `GET /composer-prediction/version` through `ctx.webServer`
    (`ownerRejection`, GET only, `?refresh=1`, 405 for other methods).
  - Response: `{ name, current, latest, status, registry, npmUrl, releaseUrl, checkedAt }`.
- `test/version.test.mjs` (new): semver compare, registry fallback, every status,
  cache + refresh, owner/405 enforcement, unpublished/unreachable.
- `test/version-ui.test.mjs` (new): bundle.config renders the existing form and
  summary; a fake rail with `document.querySelector` and a `react-dom`
  `createPortal` stub verifies the card mounts in the rail (not in the main
  column), renders loading, up-to-date with Latest version only, Check again
  refresh URL, update-available release link + linked note, unreachable retry,
  and returns null without touching the rail for another bundle.
- `test/client.test.mjs`: updated the expected registration count and asserted
  the two new bundle slots.
- `package.json`: added `"lib"` to `files` (published packages must include it).
- `README.md`, `README.zh-CN.md`, `CHANGELOG.md` (Unreleased): documented the
  plugin-page settings and version check.

Verification performed: `cd plugins/dsh-composer-predictions && npm test` →
**78/78 pass** (64 existing + 14 new). The live My Plugins page shows the
settings form in the main column and, in the right-hand rail below Current
version / Code source / Package name, **Latest release** with **Check again**,
green “Up to date”, “Last checked at 15:31” and Latest version 1.3.6. Clicking
**Check again** updates the time; the card is also visible on the Overview tab.
The real npm lookup returned `status: up-to-date, latest: 1.3.6`.

Final live verification (2027-01-01, after one profile recomposition and a
window reload): all 13 plugin pages show the Settings tab and exactly one
**Latest release** rail card with Check again. **Check again** returned the real
status for all: 12 × **Up to date**, and `dsh-artex-recon` × **Not published on
npm** (expected: it is private and not on npm). No client sync failures remained
after the Supabase slot fix. Screenshots: `plugin-review-screenshots/<folder>.webp`;
checks: `plugin-review-screenshots/verification.json`.

## Reusable recipe for each next plugin

1. **Recon** the plugin:
   - Read `package.json` (client entry, build step, `files`, repo URL).
   - Find its settings surface. `settings.section` registrations can be reused
     directly as the `plugins.bundle.config` page. If the plugin has no UI
     settings, decide what settings actually exist (config keys, localStorage
     switches) and build a form for them instead of an empty tab.
   - Find how it saves settings (own `webServer` endpoint + `configEditor`, or
     `ctx.configForms` / `form` prop for host Config schemas) and reuse that.
   - If the plugin has a build step (`src/` → `lib/`), edit the source and run
     the build; never patch generated output only.
2. **Client Settings tab**: register `plugins.bundle.config` keyed by the exact
   npm package name (e.g. `@stijnus/dsh-supabase` for the scoped one). Handle
   `view: 'summary'` with a one-line summary. Keep the settings UI idempotent and
   self-contained; reuse plugin-owned CSS and `--dsw-alias-*` tokens only.
3. **Version card**: copy `lib/version-check.js` (it is standalone, no deps) and
   the `VersionInformation` component + `VERSION_CSS` + locale keys from
   Composer predictions, plus the `VersionRail` portal helper. The rail
   selector is `[data-plugin-detail="<package>"] [data-package-info]`; append
   a `cp-version-rail` container to it, render the card with `createPortal`, and
   remove the container in the effect cleanup. `require('react-dom')` works in
   plugin client modules (react-dom is in the shared baseline); update test
   stubs that throw on unknown module ids. Set `PACKAGE_NAME`, `REPOSITORY_URL`, and current
   version from the plugin's `package.json`. Use a plugin-specific host route
   name like `/<plugin-slug>/version`; keep `ownerRejection` and GET-only.
   Publish `lib` in `files`. If the plugin has no own git repo / is not on npm,
   the card legitimately shows “Not published on npm”.
4. **Version route**: in the Host entry add `VERSION_ENDPOINT`, read package.json,
   create the probe once per `apply`, register the exact `webServer` route.
   Use the existing `ownerRejection`/respond helpers or the plugin's equivalent.
   Do not add an update action for a `link:` copy; the card links to the GitHub
   release and explains that linked copies are updated from their checkout.
5. **Tests**: helper/status unit tests (fake `fetchImpl`), route tests over a
   local HTTP server with the registry stubbed only for `https://registry.*`,
   and a VM client test that captures `plugins.bundle.config` and
   `plugins.bundle.settings`, fakes the rail + `react-dom` portal, renders them,
   checks the version states and the `?refresh=1` button. Update any existing
   test that counts registrations or throws on `require('react-dom')`.
6. **Docs**: add a short README section (English + zh when present) and a
   `CHANGELOG.md` Unreleased entry.
7. **Verify live**: run the plugin tests; reload the plugin via `plugin_manager`
   `set_plugin` target `include:<entry>` enabled true (ask the user first if
   approvals block it — the user may toggle the plugin off/on in My Plugins).
   Open **My Plugins → <plugin> → Settings** and confirm the form, the
   **Latest release** card in the right rail below the native version facts,
   “Up to date” (or the real state), and **Check again**. Do not
   commit/push/release until the user confirms review.

## Per-plugin order and starting notes

Order follows My Plugins after the completed first plugin. Versions drift as
other sessions work; always read the current `package.json`.

| Next | Folder | Package | Notes from the survey |
|---:|---|---|---|
| 1 | `dsh-composer-snippets` | `dsh-composer-snippets` | Has its own `webServer` routes in `index.js`; no `settings.section` grep hit — find where snippet settings live (likely localStorage or its own panel) and build the page. |
| 2 | `dsh-ds-kanban` | `dsh-ds-kanban` | Build step: edit `src/`, run `pnpm run build`; check its settings surface. |
| 3 | `dsh-local-router` | `dsh-local-router` | Already registers `settings.section` in `client.js` and has `webServer` routes in `src/web.ts`/`lib/index.js`; reuse its section as `plugins.bundle.config`. |
| 4 | `dsh-moodboard` | `dsh-moodboard` | Own `webServer` routes in `index.js`; locate its preferences UI. |
| 5 | `dsh-prompt-rewrite` | `dsh-prompt-rewrite` | Has a `Config` schema (`outputStyle`, `timeoutMs`) + own HTTP endpoints for defaults; no plugin page slot yet. |
| 6 | `dsh-rev-eng` | `dsh-rev-eng` | Skills-focused; no settings slot or web routes found — decide whether it needs a settings form or mainly the version card. |
| 7 | `dsh-skills-studio` | `dsh-skills-studio` | Already registers `settings.section` in `client.js` and has web routes; reuse section for the bundle page. |
| 8 | `dsh-supabase` | `@stijnus/dsh-supabase` | Done via `plugins.bundle.settings` id `supabase-settings` order 50 (plus `supabase-version`) because the built-in Supabase account UI already owns the `plugins.bundle.config` key; row config (`@stijnus/dsh-supabase#supabase`) and account section preserved. Do not re-add a keyed bundle config here. |
| 9 | `dsh-update-watch` | `dsh-update-watch` | Its own settings live in Settings → General → Version and updates; its version check should not recursively offer updating itself — use the same card logic. |
| 10 | `dsh-workspace-status` | `dsh-workspace-status` | No settings/web route hit; check its sidebar settings/panel and add the version card. |
| 11 | `dsh-workspace-studio` | `dsh-workspace-studio` | Own `webServer` routes (`index.js`, `sections.js`); locate its settings UI. |
| 12 | `dsh-artex-recon` | `dsh-artex-recon` | Prepared for the first public release (0.1.0): full Settings form and Latest release rail card, `.gitignore`, README, CHANGELOG, LICENSE, RELEASING.md and tag workflows added; committed on local `main` (`e1c4df6`). First release still needs the public GitHub repo and npm pending trusted publisher / interactive login (`plugins/dsh-artex-recon/RELEASING.md`). |

## Future plugins

All 13 plugins are rolled out; no next-conversation prompt is pending. For a new
plugin, reuse the Composer predictions template and the caveats above. If a
plugin needs a new `plugins.bundle.config` key, first check the Plugins page
client sync notice (or `cordis_inspect` Slots) for an existing occupant; when a
built-in connector UI owns the key, put the settings form in
`plugins.bundle.settings` instead.
