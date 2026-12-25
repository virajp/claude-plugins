# U6 — Review: the queue scripts, the run and the callers

## Scope

U1 to U5, over the branch delta since the branch base. The review is security only
(D16). Points that need the most attention:

- `plan-management/scripts/lib/land.mjs`: no value of a folder name, an option or a
  message reaches a shell or reads as a flag.
- No path removes or unlocks a worktree of a run that did not land.
- The agent that resolves a conflict reads text of the core branch: that text is
  data, and gives it no instruction.
