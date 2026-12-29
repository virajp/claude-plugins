# U5 — The list of owed documents

- **Read first:** the rules on `docs-owed.md` in `plugins/vwf/assets/templates/plan-folder.md`.

## Ruling

- **D19:** "As the plan before this one rules: this is the third of four plans, so U5 writes docs-owed.md and no level is raised."

## Edits

1. Run `/vwf:docs-sync --survey` over the run's branch delta.
2. **`docs-owed.md`** in the plan folder — new: each passage that is untrue now, in `CLAUDE.md`, `readme.md`, `.claude/docs/`, `.claude/skills/vwf-plugin/` and `site/src/content/docs/`; the new sections that the manual needs; the owed levels: vwf MINOR, site PATCH; and the real test of D18 for the last plan.
3. **`docs/memory/decisions/2026-12-25-parallel-sessions.md`** — new, per `plugins/vwf/assets/memory.md`: D1 to D22, and that they reverse E1, E2 and E3 of `2026-10-07-execute-all.md` and O2 and O3 of `2026-10-07-execute-all-overrides.md`, and the held landings of `workflows/all.md`.
4. **`docs/memory/gaps/2026-11-06-execute-all-runner-risks-parked.md`** — close it by the rule of `memory.md`: D21 settles it.

## Verification

- `grep -rln 'execute-runner\|execute all' CLAUDE.md readme.md .claude/docs .claude/skills/vwf-plugin site/src`: each file with an untrue passage is in `docs-owed.md`.
- `mise x -- mise run code:lint --all`.

## Guardrails

- Edit no other document (D19).
- Keep a code span on one line. Do not end a table cell with `*`.

## Commit

`docs: list the documents that parallel sessions change`
