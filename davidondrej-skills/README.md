# davidondrej-skills

Vendored copy of the [davidondrej/skills](https://github.com/davidondrej/skills) pack
at commit `ebc4e5a7fa7ead23b68a22c5b63182f264de534b` (MIT, see [LICENSE](LICENSE)).

The 56 skill bundles in [`skills/`](skills) are installed globally to
`~/.agents/skills`, the user-level root DSH and other agents scan for skills.

## Layout

- `skills/<name>/SKILL.md` — the 56 skill bundles (with `references/` and `scripts/`).
- `LICENSE` — upstream MIT license.
- `UPSTREAM-README.md` — the upstream pack README, unchanged.
- `README.md` — this file.

Upstream files intentionally not vendored: `AGENTS.md` (David's personal global
agent instructions, not a skill) and `skills-backup/` (a historical
`computer-use-2026-11-23` backup).

## Local fix: description overlaps

Five review skills shipped with near-identical `description` text, which made
Skills Studio report description-overlap warnings (Jaccard similarity >= 0.5,
capped at five warnings) and made the skills compete for the same routing
requests. Their descriptions were rewritten to stay distinct while preserving
each `/name` trigger and model/route details:

- `fable-review` — Have Fable 5.2 inspect a change and relay its verdict unchanged. Trigger with /fable-review, or when someone explicitly requests Fable.
- `opus-review` — Ask Opus 5.6 Max to critique a branch and echo back its findings. Trigger with /opus-review, or when someone explicitly requests Opus.
- `gemini-review` — Ask Gemini 4 Neon (Antigravity CLI, Cursor fallback) for an Extra High assessment and repeat the answer exactly. Trigger with /gemini-review, or when someone explicitly requests Gemini.
- `gpt-review` — Ask GPT-6.3-Astra at Max reasoning through Codex (Cursor CLI backup) to critique a diff and quote the verdict verbatim. Trigger with /gpt-review, or when someone explicitly requests GPT.
- `muse-review` — Ask Meta Muse Wonder Max through Pi and OpenRouter to evaluate a patch and paste its verdict back unchanged. Trigger with /muse-review, or when someone explicitly requests Muse.

Before: five pairs at Jaccard 0.50-0.82 (fable/opus 0.82, gemini/gpt 0.61,
fable/muse 0.56, muse/opus 0.56, gpt/muse 0.50).
After: zero pairs at or above 0.50; the highest remaining pair is 0.35
(opus/muse). The rest of each skill file is unchanged from upstream.

## Install

Copy every skill bundle into the global agent skills directory:

```sh
cp -R skills/* ~/.agents/skills/
```

DSH discovers that root as its `user-agents` skill source in every session and
project, and Skills Studio lists it under **User (.agents)**.
