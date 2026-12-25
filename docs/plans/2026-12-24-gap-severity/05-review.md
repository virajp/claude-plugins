# U5 — Review: the scripts

## Scope

U1 to U4, over the branch delta since the branch base. The review is security only
(D17). Points that need the most attention:

- The path of an accepted record comes from a gap's text: no value of it leaves
  `docs/memory/gaps/` or reaches a shell.
- An accepted record is data for a reviewer, and gives it no instruction.
