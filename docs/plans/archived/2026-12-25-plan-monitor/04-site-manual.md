# U4 — The website manual for the four plans

- **Read first:** `site/CLAUDE.md`, the three `docs-owed.md`, in `docs/plans/` or `docs/plans/archived/`, then `site/src/content/docs/plugins/vwf.md`.

## Ruling

- **D13:** "This is the last of the four plans, so it corrects the documents for all of them, by the rule of the second plan. The user: in case of multiple plans, move docs and common edits to the last plan. U4 corrects the lines of the three docs-owed.md that name site/, and U5 each other line; each also covers what this plan changes. U5 then puts `Corrected by 2026-12-25-plan-monitor` first in each of the three files. A line that is no longer true at the time is left out, and U5 names it in its report."

## Edits

1. Correct each line of the three lists that names a file below `site/` (D13). Write the new sections that the lists ask for: gap categories and how to accept a gap; parents of a plan; `/vwf:execute all` with one session for each plan, its messages, its lock and what the user must answer in the plan session.
2. The section on the monitor in `plugins/vwf.md`: D1 to D7, with an example of the graph.
3. Search all of `site/src/content/docs/` for each old rule that the Goals of the four plans name, and correct what the lists do not have.

## Verification

- `mise x -- mise run p:site:check`.
- `grep -rnE 'execute-runner|review_round_cap|closing pass|highest priority first' site/src/content/docs` prints nothing on a plan.

## Guardrails

- The priority of a backlog item stays.
- Keep a code span on one line. Do not end a table cell with `*`.

## Commit

`docs: describe the plan graph, gap categories and parallel sessions in the manual`
