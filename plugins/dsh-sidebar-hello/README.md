# dsh-sidebar-hello

A minimal DSH plugin (bundle + client half) that adds **its own entry to the Web
sidebar** and a panel behind it. No build step: the browser half is a
hand-written bundle in the format the shell's module loader expects.

![The sidebar row and the panel it opens](panel.png)

## Files

| File | Role |
| --- | --- |
| `package.json` | Declares `dsh.bundle.patch` (what makes this an installable bundle) and `dsh.client.platform: "web"` (what makes the browser half served). |
| `cordis.patch.yml` | The bundle layer: inserts the Loader row `sidebar-hello` for this package. |
| `lib/index.js` | Host half. Empty `apply()` — the row must exist for the browser half to attach to it. |
| `lib/client.js` | Browser half: registers the sidebar row into `sidebar.panellist` and the page into `main`. |
| `panel.png` | Screenshot of the result. |

## Install

The package must live in the profile (`~/.dsh/profiles/desktop`) like any other
bundle. Two supported routes:

**A. From the GUI (recommended).** Sidebar → **Plugins** → **Add plugin** →
enter the absolute path to this directory → **Install**. The Host runs pnpm in
the profile, appends the package to `dsh.profile.bundles`, applies its bundle
patch, and recomposes. A new browser half may need a page reload (⌘R) to appear.

**B. From a shell.**

```sh
dsh plugin --profile desktop add /absolute/path/to/dsh-sidebar-hello
```

Both routes are recorded in `~/.dsh/profiles/desktop/package.json` as
`"dependencies": {"dsh-sidebar-hello": "link:/…"}` plus an entry in
`dsh.profile.bundles`.

Uninstall by switching the bundle off and removing it on the Plugins page, or
`dsh plugin --profile desktop remove dsh-sidebar-hello`.

## Edit it

`lib/client.js` is the only file that draws UI. Change it, then **reload the
page** — the host serves the bundle from disk and derives a new revision from
the file's mtime and size, so no host restart is involved. The panel id:
`sidebar-hello`.

## The sidebar contract

A sidebar entry is exactly two slot registrations that share one id:

```js
const PANEL_ID = "sidebar-hello";

function apply(ctx) {
  // 1. The row: icon + label + position in the sidebar.
  ctx.slots.inject("sidebar.panellist", () =>
    ctx.slots.register(
      { name: "sidebar.panellist", id: PANEL_ID, order: 10, label: "Hello" },
      HelloIcon, // receives { size, active }
    ),
  );

  // 2. The page the row opens.
  ctx.slots.inject("main", () =>
    ctx.slots.register({ name: "main", key: PANEL_ID }, HelloPanel),
  );
}

// Slots are a service, not a global: without this the plugin never activates.
const inject = ["slots"];
```

Details that matter:

- **`inject: ["slots"]` is required.** Without it the fiber fails and the boot
  audit aborts the whole Web client with `web boot: N entries did not activate`.
  Add `"locale"` if you use `ctx.locale`, `"layout"` if you call
  `ctx.layout.*`.
- **`main` must have `key === ` the `sidebar.panellist` `id`.** The row click
  calls `ctx.layout.selectPanel(id)`, which throws
  `main panel "<id>" is not registered` when no such key exists.
- `order` sorts the rows (the shipped **Plugins** row uses `0`).
- `label` may be a plain string or a function; omit it to fall back to the id.
- The icon component receives `{ size, active }` (`active` = this panel is
  selected) and should honor `size`.
- Never call `ctx.slots.register` directly in `apply`: an undeclared slot throws.
  `ctx.slots.inject` waits for the parent entry to declare it, and its
  disposer is owned by your plugin's fiber.

## Why there is no build step

The shell fetches each plugin half as a **classic script** and expects it to
call `window.__ModuleLoader__.load({ id, factory })` synchronously, where
`id` is the package name and `factory(require)` returns the module's exports.
`require` only resolves the shell's shared module table — `react`,
`react/jsx-runtime`, `react-dom`, `react-dom/client`, `@deepseek-ai/cordis`,
`zod`, `@tanstack/react-virtual`, `@deepseek-ai/dsh-client-store`,
`@deepseek-ai/dsh-client-ui-slots`, `@deepseek-ai/dsh-client-ui-primitives`,
`@deepseek-ai/dsh-client-ui-dockkit`. Anything else either needs a
`dsh.client.external` entry or belongs on the Host side.

The app also ships an authoring skill with templates and guidance at
`@deepseek-ai/dsh-agent-preset/skills/cordis-plugin-development/` (see
`references/ui-plugin.md`) if you prefer to follow the official template.

## Verified

Tested against DSH `0.2.1-rc.2`: the row renders in the sidebar, the panel opens,
React state inside the panel works, and the browser console reports no errors.
