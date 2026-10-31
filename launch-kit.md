# Launch kit — dsh-composer-predictions

Only the prediction plugin is public now; kanban, ponytail and mcp-overview are
archived. Everything below needs *your* account — I can't post to X, Reddit or HN
(no credentials, and Chrome blocks page scripting on this machine).

## Live already

- **Official DSH Discussions → "Show Your Plugins!"**
  https://github.com/deepseek-ai/deepseek-harness/discussions/10769
- **dsh-plugin-radar registration PR** — open, mergeable
  https://github.com/AdamPlatin123/dsh-plugin-radar/pull/973
- **awesome-dsh-plugin** — approved 2026-10-24; generated market index still pending
- npm **1.2.0** · repo https://github.com/Stijnus/dsh-composer-predictions

---

## X / Twitter — post now

**Tweet 1** (267 chars, fits the 280 limit) — attach `docs/demo.gif`:

```
Tab-completion for the DeepSeek Harness composer: after each reply it ghosts your next message; while you type it finishes the sentence at the caret. Tab accepts as an editable draft — never sends. Alt+↓ cycles candidates.

github.com/Stijnus/dsh-composer-predictions
```

**Reply to your own tweet** (173 chars):

```
Install: dsh plugin --profile web add dsh-composer-predictions

npm dsh-composer-predictions 1.2.0 · MIT · runs on your session own model, writes nothing to the session log.
```

Notes: attach the GIF to tweet 1 (native uploads autoplay; a link does not). No
hashtags, no "please star". Pin tweet 1 if you keep a pinned slot.

---

## Reddit — r/DeepSeek first, r/LocalLLaMA second

Do **one today**, the other in 2–3 days. The same text cross-posted the same hour
reads as spam.

**Title:**

```
I added Tab-completion to the DeepSeek Harness composer — next-message ghost text plus inline continuation
```

**Body:**

```
DSH's composer had no autocomplete, so I built a plugin bundle for it. Two modes:

- **Next message** — after the agent replies, the empty composer streams a
  suggestion for your likely next message.
- **Inline continuation** — pause mid-draft with the caret at the end and it
  completes the sentence right at the caret.

Tab accepts the suggestion as an editable draft and never sends it. Alt+Down /
Alt+Up cycle up to three candidates, Escape dismisses, typing aborts the request.

A few implementation notes, since that's the interesting part:

- Host side is two routes: POST /composer-prediction (JSON, kept for older
  clients) and POST /composer-prediction/v2, which streams deltas over SSE.
- The prompt gets the session tail plus recent tool calls and their outcomes.
- One small llm call on the session's own provider/model at its lowest reasoning
  effort; results cached per session sequence and per draft, so re-requesting
  unchanged context costs nothing.
- Client side registers into conversation.input.overlay, debounces (600 ms after
  a turn settles, 500 ms after a typing pause), and measures the editor so the
  ghost follows padding, line height and scroll.
- Predictions consume model tokens even though they do not appear in the
  session log or token meter.

This combines next-message suggestions and draft continuations with multiple
ghost-text candidates and keyboard cycling. Settings → General switches both
modes off. Tab accepts only final candidates; interrupted streams are discarded.

Install: `dsh plugin --profile web add dsh-composer-predictions`
(or Plugins → Install → `dsh-composer-predictions`). MIT.

Repo + demo GIF: https://github.com/Stijnus/dsh-composer-predictions
Discussion: https://github.com/deepseek-ai/deepseek-harness/discussions/10769
```

Notes:
- Upload `docs/demo.gif` as the post image if the sub allows it; a text post is
  fine too — Reddit will not embed the raw GitHub GIF URL.
- Flair: "Project" / "Showcase" / "Tool" — whatever the sub calls it.
- **r/LocalLLaMA** is stricter: lead with "plugin, not a model", keep the
  implementation bullets, drop the comparison paragraph.
- Reply to every comment for the first two hours; that is what keeps it ranked.

---

## Hacker News — check account readiness before posting

The previous attempt was throttled; that is historical, not a newly verified
account status. No matching story was found in the HN search index on 2026-10-24.
When the account permits posting, submit once with:

- Title: `Show HN: Tab-completion for the DeepSeek Harness composer`
- URL: `https://github.com/Stijnus/dsh-composer-predictions`

`Show HN:` must be in the title **at submit time** — it cannot be added later.
Never delete and re-post.

---

## Chinese channels (V2EX needs an invite; prefer 即刻/小红书)

```
给 DeepSeek Harness 的输入框加了 Tab 补全。

回复结束后，空输入框会流式出现「下一句话」的灰色建议；打字停顿时，会在光标处续写这句话。按 Tab 采纳为可编辑草稿，不会直接发送；Alt+↓/↑ 切换最多 3 个候选，Esc 关闭。

结合下一句建议、草稿续写和键盘切换多个灰字候选。设置 → 通用可开关预测。Tab 只采纳已完成的候选；中断的流会被清除。使用会话模型，预测会消耗 token，虽然不会显示在会话日志或 token 统计中。

安装：dsh plugin --profile web add dsh-composer-predictions
仓库（含演示 GIF）：https://github.com/Stijnus/dsh-composer-predictions
```

---

## Rules that keep it from backfiring

- One post per platform per week; never the same text everywhere in one hour.
- Never ask for stars directly. Catalogs index the `dsh-plugin` topic
  automatically; stars only affect ranking.
- Don't buy or trade stars — the awesome radar flags ≥100★/day and star/fork
  mismatches and permanently excludes those repos from its boards.
- Link the Discussion rather than the npm page; npm has no comment surface.
