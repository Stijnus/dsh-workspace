---
name: opus-review
description: 'Ask Opus 5.6 Max to critique a branch and echo back its findings. Trigger with /opus-review, or when someone explicitly requests Opus.'
triggers: [user, model]
---

# Opus Review

Always use **Opus 5.6 Max** (`claude-opus-5-6`, `max` reasoning) through Claude Code, orchestrated by Cloudroom.

## Run

Read `/room-cli` and follow its launch checks. Discover provider/model/effort IDs rather than guessing. Reuse the current environment, including uncommitted work, and use `--parent-self` when coordinating. In a Cloud thread, pass `--shared-sandbox` (except for the Cursor fallback) and never copy the repo to `/tmp` (read in place or use `git worktree` without installing).

If the user names another harness, read its skill and use it with the same model, effort, workspace, brief, and output requirements.

## Subscription fallback

Only on a confirmed Claude subscription limit: stop its reviewer to prevent duplicate retries, tell the user, and launch a fresh Cursor CLI reviewer with the same settings and brief. Use Cloudroom's Cursor provider; for direct execution, read `/cursor-cli` and verify model options with `cursor-agent --list-models`.

Report other failures or unavailable model/effort as blockers. Never silently downgrade, switch accounts, enable paid overages, or buy credits.

## Review brief

Give neutral context: scope, paths, intended behavior, and diff/base revision. Ask for a thorough senior-developer review, including related code and tests, without steering toward suspected bugs, solutions, or verdicts. Review only; do not change files. Request a concise plain-English report of serious or critical issues, fixes, and production merge readiness. Distinguish verified findings from uncertainty and identify validation gaps.

Include this sentence in the brief, word for word: "During your final answer, Rate each issue you find from 1 to 10 on how often it would happen, and 1-10 on how bad it would be"

## Result

Use `room-cli thread wait` and `room-cli thread output` (or the selected harness's equivalents). Verify this review actually completed; idle status, timeouts, and queued retries are not completion. Report blockers rather than presenting partial output as a finished review.

Return the completed reviewer's full final response verbatim.
