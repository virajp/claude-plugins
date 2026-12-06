GAP 2026-12-06 ★2 | execute kept renders | a run keeps no screen renders for
review after it ends | parked, no plan

**Source** the plan `2026-12-06-claude-design-only`, ruling D10. That plan
removes `/vwf:mockups`, and with it `renders.mjs` and the
`docs/scratchpad/<project>/renders/` copy that `/vwf:execute` kept for review
after a run. The UX reviewer still renders and judges each screen during the
run.

- The point: a user cannot review the built screens of a run after it ends,
  except through the repo's own run task.
- Options named at planning: move `renders.mjs` and a review server under
  `skills/execute/`, or publish the renders as a "Built" page on the
  platform's Claude Design canvas beside the designed screens.

Belongs to a later vwf plan, if the need returns.
