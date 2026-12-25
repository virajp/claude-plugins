GAP 2026-10-07 ★2 | execute all | two risks of the runner loop were named at the
interview and never ruled — open | not checked in the current code | resolved
2026-12-26 by `2026-12-25-parallel-sessions`, D21

**Source plan** `2026-10-07-plans-carry-every-answer` (Parked section, plan 2
of its chain, `2026-10-07-execute-all`).

**Resolved** 2026-12-26 by D21 of the plan `2026-12-25-parallel-sessions`
(backlog item B119): `/vwf:execute all` has no runner any more.

- A session with a parent writes its handoff at a pause under the name of its
  plan folder, never `next`, and its `STATE` message names it.
- A plan session is a top session, so docs-sync's surveyor is at layer two.

Open until the resolution above, and closed by it:

The plan named five open points for `/vwf:execute all`. Three have a ruling in
`2026-10-07-execute-all.md`: the cap check (E5), the reload risk (E4) and the
role suffix. Two have none:

- `/vwf:handoff` writes the reserved `next` file, and successive runners of one
  loop overwrite it.
- Nesting depth 3 is reached when docs-sync's surveyor runs under a runner.

Check both when the executor is rewritten.
`plugins/vwf/skills/execute/references/all.md`
no longer exists in the tree, so the loop text moved.
