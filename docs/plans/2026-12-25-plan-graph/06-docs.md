# U6 — The list of owed documents

- **Read first:** `plugins/vwf/skills/plan-management/references/plan-index.md` and `docs/plans/2026-12-24-gap-severity/docs-owed.md`, live or archived, for the format.

## Ruling

- **D4:** "It stays valid: the schema takes the key as optional and nothing reads it. add writes a row without it. No format bump and no migration. A session that loaded an older vwf refuses a row without the key, so such a session must restart: U6 puts that in docs-owed.md as an upgrade note."
- **D8:** "When one request gives two or more plans, the last one has all the others as parents. It holds the corrections of the documents for all of them, and each edit that two or more of them need and whose order does not matter. The user: in case of multiple plans, we can move docs and common edits to the last plan. Each earlier plan keeps a docs unit, NN-docs.md, that edits no document: it runs the docs-sync survey and writes docs-owed.md in its plan folder, one line for each untrue passage: path, heading, what is untrue, the correction. It still writes its own decision record. The docs unit of the last plan reads the docs-owed.md that its owns names, live or archived, and of no other parent, corrects each line that is still true, and puts the line `Corrected by <folder name>` first in that file. When the plans change different repos, the last plan of each repo holds the documents of that repo. A request with one plan keeps its docs unit as today. The owned paths show the two cases: an earlier plan has a docs unit that owns the docs-owed.md of its own folder, and a correcting plan has a docs unit that owns docs/plans/**/<parent>/docs-owed.md for each parent whose list it corrects, a pattern that also fits the archived path. docs-sync gets a survey-only mode, /vwf:docs-sync --survey [<commit-range>], which returns every finding, with no limit on their number and no BROAD DRIFT line, edits nothing and writes no changelog entry: that entry is one line of docs-owed.md. The docs unit always writes docs-owed.md; with no finding it holds only the owed levels, and the correcting plan marks it all the same. When one of those parents has no docs-owed.md yet, the correcting docs unit returns a QUESTION. When the request spans repos, the last plan of a repo has the other plans of that repo as parents, and the common edits of a repo are in its last plan."
- **D9:** "Each earlier plan writes NONE for each project that its units or its owed documents touch. The reason starts with `owed: <level>`, and docs-owed.md repeats it, one line for each project: `- owed level: <project> <level> — <reason>`. The last plan reads these reasons, or the lines of docs-owed.md when a reason has no `owed:`, and writes the highest level of each project over all the plans. This does not hold back a level that an earlier landing already recorded: for the four plans of this rework, the line on releases in index.md is the only guard, accepted by the user on 2026-12-25. The landing does not change. This plan is itself the second of four, so it follows D8 and D9."

## Edits

1. Run `vwf:docs-sync` over the run's branch delta. Apply none of its findings, whether or not the loaded copy already has the survey-only mode. When its surveyor stops at a limit or returns `BROAD DRIFT`, read that document and list its passages yourself.
2. **`docs-owed.md`** in the plan folder — new, in the format of D8, from the survey and each `DOCS FALSIFIED:` line. Examine at least `CLAUDE.md`, `readme.md`, `.claude/docs/`, `.claude/skills/vwf-plugin/`, `site/src/content/docs/` and `docs/plans/migrate.md`. Add the new sections that the manual needs, the upgrade note of D4, and the owed levels: vwf MINOR, site PATCH.
3. **`docs/memory/decisions/2026-12-25-plan-graph.md`** — new, per `plugins/vwf/assets/memory.md`: D1 to D15, and what they reverse.

## Verification

- `grep -rnEil 'priorit' CLAUDE.md readme.md .claude/docs .claude/skills/vwf-plugin site/src docs/plans/migrate.md`: each file that states the priority of a plan is in `docs-owed.md`.
- `mise x -- mise run code:lint --all`.

## Guardrails

- Edit no other document (D8).
- Keep a code span on one line. Do not end a table cell with `*`.

## Commit

`docs: list the documents that the plan graph changes`
