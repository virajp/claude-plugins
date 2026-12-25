# `next` — the oldest plan whose parents are all satisfied

The pick is `start.mjs next` ([claim.md](../references/claim.md)): one call that
picks, resolves, checks and claims. The pick is `plan.mjs pick`'s, per *Reading the
queue* in `${CLAUDE_PLUGIN_ROOT}/skills/plan-management/references/plan-index.md`.
The candidates are every `APPROVED` row whose parents, the plans its `requires` names,
are all satisfied, `cycle` or `change` alike. There is no kind filter. The pick is the
first by the date prefix of the folder, the oldest first, then by the folder name.

- **On a pick:** the result names the folder taken and its `kind`; print them.
  Ask no confirmation — the pick is the queue's, and the run asks only what its plan
  left open. The script then runs [folder.md](folder.md) on that folder as if it had
  been named.
- **A refusal of the picked folder** (a fresh-run refusal, or `validate`): the result
  is `refused`, its `message` naming the picked folder and the refusal, the same as a
  named folder. Stop; there is no re-pick.
- **A lost claim:** another session claimed the row first, so it no longer reads
  `APPROVED` at the tip. The script closes that
  log with the outcome `claim-lost` and picks again on its own; only a lost claim
  re-picks. A claim that failed otherwise is `refused`, with no re-pick: what its
  kind asks for is in [claim.md](../references/claim.md).
- **Nothing runnable:** the result is `nothing`. Stop with its `message`: each
  waiting plan, an `APPROVED` row, with the parents that hold it, or that the index is
  absent or holds no rows.
