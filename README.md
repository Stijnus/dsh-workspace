# dsh-workspace

DeepSeek Harness (DSH) plugin and skill work — bundles, a local skill pack, custom agent
presets, compatibility notes, audits, and verification evidence. Everything here targets
**DSH 0.2.1-rc.5**.

The Skills settings plugin now has its own public repository:
**[Stijnus/dsh-skills-studio](https://github.com/Stijnus/dsh-skills-studio)** (formerly `dsh-skills-manager`; old links redirect).

![Skills settings page](https://raw.githubusercontent.com/Stijnus/dsh-skills-studio/main/verify/screenshots/ui-installed-light.png)

## Projects

| Project | What it is | Status |
|---|---|---|
| [dsh-skills-studio](https://github.com/Stijnus/dsh-skills-studio) | **Settings → Skills** page plus a validated skill-registry HTTP API: installed vs available skills, add/edit/delete, library install/update, conflicts blocked before save, three-state registry visibility. | Public repo · npm [`dsh-skills-studio`](https://www.npmjs.com/package/dsh-skills-studio) v0.1.3 · 105 unit tests · 61 API · 28 real-browser UI assertions · installed live in the desktop profile via profile HMR |
| [dsh-claude-skills](dsh-claude-skills/README.md) | Read-only **Claude Code skill provider** for DSH: contributes project and user `.claude/skills` roots, with duplicate precedence and live reload, without writing into `.claude/`. | 54 tests in its suite · live reload verified on a running host |
| [ds-stack](ds-stack/README.md) | Adapted [aicodeking/deepseek-stack](https://github.com/aicodeking/deepseek-stack) pack: **29 optimized skills + 6 gesture aliases**, built from a pristine `upstream/` (d4f1ebe, MIT) through a reviewable patch, with build/validate/conflicts/install tooling. Installed to `~/.agents/skills`. | 0 drift vs the installed copy · pack validator and conflict check clean |
| [dsh-custom-agents](dsh-custom-agents/README.md) | Example custom agent preset: a read-only **Reviewer** (no shell, no write/edit, no web_fetch), packaged as an ordinary DSH bundle. | Installed in the desktop profile · verified live in Settings → Agent presets |
| [plugins/dsh-sidebar-hello](plugins/dsh-sidebar-hello/README.md) | Minimal worked example of a third-party DSH plugin: bundle patch + empty host half + hand-written client half that adds a sidebar row and panel. | Demo |
| [github/star-repos.sh](github/star-repos.sh) | Dry-run-by-default helper that stars owned GitHub repos (writes only with `--apply`). | Utility |

## Skills settings — screenshots

Hosted by the standalone plugin repository (public images):

| Installed (light) | Available (libraries + plugins) |
|---|---|
| ![Installed skills](https://raw.githubusercontent.com/Stijnus/dsh-skills-studio/main/verify/screenshots/ui-installed-light.png) | ![Available skill libraries](https://raw.githubusercontent.com/Stijnus/dsh-skills-studio/main/verify/screenshots/ui-available-light.png) |

| Installed (dark) | Conflicts blocked before save |
|---|---|
| ![Installed skills in dark theme](https://raw.githubusercontent.com/Stijnus/dsh-skills-studio/main/verify/screenshots/ui-installed-dark.png) | ![Duplicate-name conflict blocking save](https://raw.githubusercontent.com/Stijnus/dsh-skills-studio/main/verify/screenshots/ui-duplicate-blocked-light.png) |

The full gallery, including the add/edit editor, delete confirmation and the desktop-shaped
host-scope catalog note, is in the
[plugin repository README](https://github.com/Stijnus/dsh-skills-studio#screenshots).

## Documentation and evidence

| File | Contents |
|---|---|
| [SKILLS-AUDIT.md](SKILLS-AUDIT.md) | Audit of the installed skill roots: 49 skills (29 ds bundles + 6 aliases + 14 community), all valid; 0 duplicate names, 0 alias collisions, 0 deepseek-stack drift; live model catalog cross-check and risk list. A copy lives in the plugin repo next to its verification report. |
| [plugin SKILLS-VERIFICATION.md](https://github.com/Stijnus/dsh-skills-studio/blob/main/SKILLS-VERIFICATION.md) | Independent end-to-end verification of `dsh-skills-studio`: API (61/61), real-browser GUI (28/28), managed-root/host-scope topologies, desktop HMR delivery, installed-skills invariants, honest limits. |
| [audit/](audit/) | Per-plugin audit reports (claude-skills, moodboard, composer-predictions, optimizer sidebar, move-to-workspace). |
| [plugin-audit-report.txt](plugin-audit-report.txt) | Consolidated cross-plugin audit status: 7 plugins inventoried, 74 claimed bugs reviewed, 164 tests executed, with blockers and evidence limits. |
| [dsh-compat-landscape.md](dsh-compat-landscape.md) | DSH ↔ Claude Code/Codex compatibility landscape and gaps. |
| [launch-kit.md](launch-kit.md) | Public launch/social copy for `dsh-composer-predictions`. |

## Repository layout

```
dsh-workspace/
├── dsh-claude-skills/         read-only .claude/skills provider (+ watcher, tests)
├── ds-stack/                  adapted deepseek-stack pack: skills/, aliases/, tools/, docs/
├── dsh-custom-agents/         Reviewer agent preset example
├── plugins/dsh-sidebar-hello/ minimal third-party plugin example
├── audit/                     per-plugin audit reports
├── SKILLS-AUDIT.md            installed-skills audit (copy also in the plugin repo)
├── plugin-audit-report.txt, dsh-compat-landscape.md, launch-kit.md
└── github/star-repos.sh
```

The `dsh-skills-studio` plugin tree (Settings → Skills UI, host API, tests, E2E evidence,
screenshots) moved to **https://github.com/Stijnus/dsh-skills-studio**; its full commit
history was preserved with `git subtree split`.

## Verified state (2026-10-31)

- `~/.agents/skills` — **49 entries** (29 ds bundles + 6 flat gesture aliases + 14 community
  bundles), all valid, **0 conflicts**, source drift **0/29 + 0/6**.
- Live agent catalog — **71 entries**: all **43** model-invocable user skills served; the 6
  `/ds-*` gesture aliases are intentionally user-only and excluded from the model catalog.
- `dsh-skills-studio` — `node --test` **105/105**, API **61/61**, real-browser GUI **28/28**,
  late-fix delta **6/6**; loaded into the running desktop app via profile HMR, no restart.
  CI in the standalone repo re-runs the test suite on every push.
- `ds-stack` pack tooling — pack source validates clean; pack-scoped validation of the
  installed root reports 35 skills | 0 FAIL | 0 WARN.

## Not committed (deliberately local)

`HANDOFF.md`, `.dsh-recon/`, `.playwright-cli/`, workspace symlinks, the
`dsh-composer-predictions` tarball, `dsh-custom-agents/verification/` and the live desktop
screenshot are gitignored: they contain another project's operational notes, extracted
proprietary app internals, browser state, or captures of the user's own running sessions.
They stay on disk; see [.gitignore](.gitignore).

## Third-party

- `ds-stack/upstream/deepseek-stack/` is the pristine upstream pack © 2026 AICodeKing, MIT;
  its `LICENSE` applies to that source tree.
- Claude Code and DeepSeek Harness are their owners' products; names are used descriptively.

## License

MIT — see [LICENSE](LICENSE). Third-party material vendored under `ds-stack/upstream/` keeps the
licence stated above.
