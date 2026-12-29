# U3 — The executor without priority

- **Read first:** `workflows/next.md`, `workflows/all.md`, `references/claim.md`, `reconcile.md`, `edit-unit.md`, `waves.md`, `final-report.md`.

## Ruling

- **D1:** "The requires list of a plan names its parents: none, one or many. A plan can start when every parent is satisfied, by the rule of today in plan-index.md. No key is added for the link."
- **D2:** "It is removed: no planner states it, no verb derives it, no pick reads it and no output shows it. The user: the priority order is not working out. The priority of a backlog item (P0, P1, P2) and of a product slice does not change."
- **D3:** "The date prefix of the folder, the oldest first, then the folder name."
- **D6:** "plan.mjs graph [<folder>] --branch <integration> reads only. It takes the options of pick, and --branch is necessary, as there. With no folder it prints {nodes: [{id, folder, kind, title, status, parents: [{id, satisfied, reason}], ready}], loops: [[id]]}, one node for each row, ready true for an APPROVED row whose parents are all satisfied and that is in no loop. With a folder, which can be a DRAFT with no row, it prints {parents: [{id, known, satisfied, reason}], loop: [id] or null, overlaps: [{id, folder, files: [{mine, theirs}]}], unread: [{id, reason}]}. It reads the rows and the folders of the other plans at the tip of the integration branch, as pick does, and the named folder from the disk. Exit 0, also with a loop or an unknown parent; exit 2 on a usage or a git error."
- **D8:** "When one request gives two or more plans, the last one has all the others as parents. It holds the corrections of the documents for all of them, and each edit that two or more of them need and whose order does not matter. The user: in case of multiple plans, we can move docs and common edits to the last plan. Each earlier plan keeps a docs unit, NN-docs.md, that edits no document: it runs the docs-sync survey and writes docs-owed.md in its plan folder, one line for each untrue passage: path, heading, what is untrue, the correction. It still writes its own decision record. The docs unit of the last plan reads the docs-owed.md that its owns names, live or archived, and of no other parent, corrects each line that is still true, and puts the line `Corrected by <folder name>` first in that file. When the plans change different repos, the last plan of each repo holds the documents of that repo. A request with one plan keeps its docs unit as today. The owned paths show the two cases: an earlier plan has a docs unit that owns the docs-owed.md of its own folder, and a correcting plan has a docs unit that owns docs/plans/**/<parent>/docs-owed.md for each parent whose list it corrects, a pattern that also fits the archived path. docs-sync gets a survey-only mode, /vwf:docs-sync --survey [<commit-range>], which returns every finding, with no limit on their number and no BROAD DRIFT line, edits nothing and writes no changelog entry: that entry is one line of docs-owed.md. The docs unit always writes docs-owed.md; with no finding it holds only the owed levels, and the correcting plan marks it all the same. When one of those parents has no docs-owed.md yet, the correcting docs unit returns a QUESTION. When the request spans repos, the last plan of a repo has the other plans of that repo as parents, and the common edits of a repo are in its last plan."
- **D11:** "It becomes one line of docs-owed.md, through the docs unit, and the owns of that unit is not widened."
- **D12:** "next takes the first plan by D3. all still runs one plan at a time, in that order: the parallel sessions are the next plan of the four. When nothing can start, both print each waiting plan with the parents that hold it."

## Edits

1. **`workflows/next.md`** and **`workflows/all.md`** — D3 and D12, and the pick result with no `priority`.
2. **`references/claim.md`** — the key leaves the table of the output.
3. **`references/reconcile.md`** and **`waves.md`** — a docs unit whose `owns` holds the `docs-owed.md` of its own folder edits no document (D8).
4. **`references/edit-unit.md`** — D11, beside the rule for a single plan.
5. **`references/final-report.md`** — name `docs-owed.md` and the plan that corrects it by the test of D8, or say that none does yet.
6. **`assets/docs-sync.md`** and **`skills/docs-sync/SKILL.md`** and **`agents/docs-sync-surveyor.md`** — the survey-only mode, and D8 as the one exception to the rule that docs are never updated later. **`change-logs.md`** — the draft entry of an earlier plan comes with the last plan.
7. **`SKILL.md`**, **`execute-stages.md`** and **`execute-runner.md`** — only a passage that these rules make untrue.

## Verification

- `mise x -- mise run p:plugins:check`.
- `grep -rn priority plugins/vwf/skills/execute --include='*.md' plugins/vwf/agents/execute-runner.md` prints no passage on the priority of a plan.

## Guardrails

- The scripts are U1's.
- Do not make `all` parallel.
- `plugins/**/*.md` is not formatted: keep the fold width of each file by hand.

## Commit

`feat: run the oldest plan whose parents are complete`
