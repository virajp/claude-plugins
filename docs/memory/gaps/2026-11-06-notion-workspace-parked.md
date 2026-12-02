GAP 2026-09-14 ★2 | notion addon has no consuming vwf step | open: no vwf step
reads Notion, and no ruling names which step or what the agent may write back
| resolved 2026-11-30: backlog item B136 closed, vwf will not add Notion

**Source plan** `2026-09-14-notion-workspace`.

**Resolved** 2026-11-30: backlog item B136 (the Notion addon) was closed, and
vwf will not add Notion. The `addon` axis itself retired with the plan
`2026-11-30-retire-taste-skill`.

History: the plan wired Notion as "available" only. The server choice (hosted
over stdio) and the no-token reason lived in the addon pack's references, and
the `workspace` contract and the moves to the `addon` axis landed; the axis has
since retired.

Open until the resolution above, and closed by it:

- A vwf step that uses Notion, for example `/vwf:feedback` harvesting a
  database or `/vwf:product` reading a page as its source. Decide first which
  steps may read it and what the agent may write back.
- A headless path (stdio server with a token from the secrets provider) is not
  shipped. It would be the first pack entry that carries `env`, and checker
  the checker rule on runner overridability would need to cover pack entries.
