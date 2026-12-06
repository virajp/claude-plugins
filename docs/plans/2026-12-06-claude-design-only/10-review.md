# U10 — Review: the runnable code of U1 to U9

## Scope

Covers U1 to U9, the branch delta since the branch base. The runnable code is
`scripts/src/check.ts`, `scripts/src/inventory.ts`, their tests,
`plugins/vwf/skills/doctor/scripts/lib/stack.mjs` and
`scripts/src/doctor-checks.test.ts`, and the deletion of the shipped script
`plugins/stackgen/design-tools/claude-code/skills/design-session/scripts/serve.mjs`.
The deletion of `plugins/vwf/skills/mockups/` is U12's (wave 6, D30): it
removes code and adds none, and U12's gates (`p:plugins:check`, the
check tests) prove nothing cites it.
Decision D21 records why this plan has a review unit.
