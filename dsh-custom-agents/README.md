# Custom agents (agent presets) for DeepSeek Harness

This folder contains a ready-to-install example of a **custom agent preset**.

- `reviewer-preset/` — a read-only reviewer agent: file reads + glob/grep +
  web search, skills, compaction; **no shell**, **no write/edit**, **no web_fetch**.

A preset is an ordinary Cordis plugin row:

```yaml
- id: preset-<id>                 # Loader row id (convention: preset-<id>)
  name: '@deepseek-ai/dsh-agent-preset'
  config:
    id: <id>                      # preset identity stored in the session
    name: <display name>          # optional
    description: <one line>       # optional
    order: <number>               # optional roster position
    plugins: [ ...entry list... ] # this agent's tools, persona, prompt sections, skills
```

The folder must also contain a `package.json` with `"dsh": { "bundle": { "patch": "./cordis.patch.yml" } }`.

Persona text is a template. In 0.2.1 only variables the prompt system actually
registers are safe — `{{model}}` is; **`{{cwd}}` is not** (the shipped 0.2.1
presets dropped it, and an unresolved reference fails prompt assembly). The
working directory reaches the model through runtime context, not the persona.

## Status on this machine

The preset is **installed in the live Desktop profile** by appending its
`- insert:` block to `~/.dsh/profiles/desktop/cordis.patch.yml` (Option C below;
the profile backup it produced stays in `verification/`). It was verified in the
running app: the card appears under **Custom** in **Settings → Agent presets**,
is healthy (enabled, no "Failed to load"), and its complete 11-plugin composition
is shown by **View configuration**. HMR applied the profile patch without an app
restart. Proof: `verification/settings-agent-presets-reviewer.png`.

> `verification/` is **local evidence, excluded from git** (it contains a backup
> of the user's desktop profile patch and a screenshot of their own running
> sessions). The two files referenced above stay on disk; recreate the evidence
> by re-running the steps in *Verify* below.

## Install it

**Option A — Creator mode (recommended, works in the Desktop app):**

1. Open **Settings → Agent presets**.
2. Choose **Let the agent help me create a preset** (or **Plugins → Add plugin → Let the agent create a plugin**).
3. Ask it to install the bundle at the absolute path of `reviewer-preset/`, e.g.
   `/Users/stijnus/Documents/deepseek-harness/default-workspace/dsh-custom-agents/reviewer-preset`.
   Creator mode has the `plugin_manager` tool and will call `install_bundle`.
4. Approve the install (it needs Full access or a one-off approval because a
   bundle patch can execute host code).
5. Start a **new task**. The mode picker's **Custom** group now lists
   **Reviewer**; you can also **Set as new task default** in Settings.

**Option B — CLI (CLI profiles such as `web`/`headless`):**

```sh
dsh plugin --profile web add /Users/stijnus/Documents/deepseek-harness/default-workspace/dsh-custom-agents/reviewer-preset
```

This installs the bundle package and adds its patch layer to that profile. The
Desktop app's `desktop` profile is managed by the app; use Option A there.

**Option C — direct profile/home patch (power-user file edit):**

Append the same `- insert:` block from `reviewer-preset/cordis.patch.yml` to:

- `~/.dsh/profiles/desktop/cordis.patch.yml` (the profile's user layer), or
- `~/.dsh/cordis.patch.yml` (home layer, which applies **after** the profile
  layer and therefore outranks it).

This is a plain file edit, not a managed bundle: it does not appear in the
Plugins page's bundle list. It is the route used for the current install, and
HMR picked it up live (~3-5 s after the write, no restart needed); restart is
the fallback if a preset does not appear. Do not edit the shipped
`app.asar` presets, and never insert a second declaration with a duplicate
`config.id`; to change a shipped preset, override its Loader row id
(`preset-standard`, `preset-ptc`, `preset-minimal`, `preset-cordis`) with the
full `config` restated (a patch replaces the whole config; there is no merge).

## Uninstall

Remove the whole `- insert:` block (from `# Custom agent preset: read-only
Reviewer.` to the end of the block) from
`~/.dsh/profiles/desktop/cordis.patch.yml`. HMR removes the card from the
roster; a session already running under Reviewer keeps its composition.

## Verify

- **Settings → Agent presets**: the card appears under **Custom**; **View configuration**
  shows the composed plugin list read-only. This was verified live after install
  (see `verification/settings-agent-presets-reviewer.png`).
- A healthy card's default button is enabled. A failed preset stays on the roster
  with its diagnostic and a disabled card; existing sessions keep the composition
  they started with, so always validate in a new task.
- Activation gotcha in 0.2.1: `@deepseek-ai/dsh-tool-todo` requires
  `allowParallelInProgress: true`; a bare `tool-todo` row fails the whole preset
  with `invalid config … missing required value`. This bundle sets it.
- Start a new task under Reviewer and check the tool list in the transcript —
  there should be no `bash`, `write`, `edit`, or `web_fetch` tools.
- `plugin_manager` `list_plugins` (Creator mode) shows the `preset-reviewer`
  row's activation state if you install it as a bundle instead.

## Give it its permission boundary

Presets choose **capabilities**; they do not choose the sandbox mode. The
boundary is per session:

- **Settings → General → Permission** sets the default for *future* sessions
  (`Read Only`, `Workspace Write`, `Full access`; plus `Auto review` when that
  experimental bundle is enabled).
- In an existing session, use the composer's Permission picker or
  `/permission read-only`.
- **Read Only** + the reviewer preset = no write tools and the sandbox denies
  writes from anything else. Note the sandbox vocabulary governs **file effects
  only**: reads, network, and process spawning are not confined by it. It has no
  network sandbox, so a preset with `bash` can still reach the network.

Tools are the capability boundary; the permission preset is the enforcement
boundary. For the hard combination you usually want both: omit dangerous tool
families *and* start the session under the narrowest permission preset.

## Adding your own skills

`skill-filesystem` (as mounted in `reviewer-preset`) discovers skills from the
global user skill root (`<dshHome>/skills`, default `~/.dsh/skills`) at rank
400. The simplest way to give this agent extra review checklists is to drop a
skill directory there — no patch change needed.

A bundle-local `skills/` folder is possible via `skill-filesystem`'s
`customSkillDirs`, but the package-relative `!!js createRequire(baseUrl)...`
expression only has a proven example for the shipped, installation-owned
`@deepseek-ai/dsh-agent-preset` package. For a profile-local bundle, treat that
expression as needing verification; a small plugin that registers its own skill
provider/dir is the more reliable bundle-local route.

## Variants

- **Full coding agent**: copy `presets/standard.patch.yml` plugins from a source
  checkout of DSH 0.2.1 (`packages/bundle/web-app/presets/standard.patch.yml`)
  and trim what you do not want.
- **Editor without shell**: include `tool-fs`, `tool-fs-search`, `tool-todo`,
  `tool-ask-user`, compaction; omit `tool-bash`/`tool-pwsh`/terminal rows; use
  **Workspace Write** permission.
- **Let the reviewer be delegated to**: in a parent preset, configure the
  delegation tool with `agentPreset: reviewer` and optionally
  `allowedAgentPresets: [reviewer]` so the model can choose it, e.g.

  ```yaml
  - id: tool-subagent
    name: '@deepseek-ai/dsh-tool-subagent'
    config:
      provider: spawn
      toolName: subagent
      agentPreset: reviewer
      allowedAgentPresets: [reviewer]
      maxDepth: 1
  ```

  In-process children inherit the parent's permission scope and cannot widen it,
  so delegate from a session that is already under the boundary you want.
