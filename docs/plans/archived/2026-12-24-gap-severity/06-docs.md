# U6 — The list of owed documents

- **Read first:** `plugins/vwf/assets/gap-severity.md` and `plugins/vwf/assets/memory.md`.

## Ruling

- **D28:** "In the last of the four plans, the monitor plan, for all four at once. This plan edits no document of the repo. Its docs unit writes docs-owed.md in the plan folder: each passage that the change makes untrue, with the correction in one line. The user: in case of multiple plans, move docs and common edits to the last plan. No release until that plan lands. This suspends the rule of CLAUDE.md that docs ship with the change."
- **D29:** "The last of the four plans records them for all four, vwf at MINOR or higher. This plan records NONE for each project and names the owed levels in docs-owed.md: vwf MINOR, stackgen PATCH, site PATCH. A release before the last plan would publish documents that are not correct."

## Edits

1. Run `vwf:docs-sync` over the run's branch delta as a survey only: apply none of its findings.
2. **`docs-owed.md`** in the plan folder — new. One line for each finding and each `DOCS FALSIFIED:` line of the earlier units: `- <path> — <heading> — <what is untrue> — <the correction>`. Examine at least `CLAUDE.md`, `readme.md`, `.claude/docs/`, `.claude/skills/vwf-plugin/`, `site/src/content/docs/plugins/vwf.md`, `how-to/operate/ad-hoc-change.md` and `how-to/greenfield/single-repo.md`. End with the new sections that the manual needs: the categories, the loop, the stalled loop, and how to accept a gap.
3. **`docs/memory/decisions/2026-12-24-gap-severity.md`** — new, per `plugins/vwf/assets/memory.md`: the reversals in the Goal of `index.md`, with D1 to D15 and D20 to D28.

## Verification

- `grep -rnEil 'review_round_cap|closing pass|convergence guard|four rounds' CLAUDE.md readme.md .claude/docs .claude/skills/vwf-plugin site/src`: `docs-owed.md` names each file that it prints, except `stackgen.md`.
- `mise x -- mise run code:lint --all`.

## Guardrails

- Edit no other document (D28).
- Keep a code span on one line. Do not end a table cell with `*`.

## Commit

`docs: list the documents that the gap rules change`
