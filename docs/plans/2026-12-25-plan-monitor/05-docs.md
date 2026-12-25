# U5 — The other documents for the four plans

- **Read first:** the three `docs-owed.md`, then each owned file that they name.

## Ruling

- **D12:** "The missing earlier plans in all mode: D6 shows them. p:plugins:check does not run the tests of the module, because CI has no claude command; they stay a gate line in each plan that changes the module, and U5 writes this into the plugin-authoring skill when it is not there."
- **D13:** "This is the last of the four plans, so it corrects the documents for all of them, by the rule of the second plan. The user: in case of multiple plans, move docs and common edits to the last plan. U4 corrects the lines of the three docs-owed.md that name site/, and U5 each other line; each also covers what this plan changes. U5 then puts `Corrected by 2026-12-25-plan-monitor` first in each of the three files. A line that is no longer true at the time is left out, and U5 names it in its report."
- **D14:** "vwf MINOR, stackgen PATCH and site PATCH, or a higher one that a docs-owed.md names; U5 then names it in its report, and the orchestrator sets it with plan.mjs. The plan releases nothing. Release nothing before it lands."

## Edits

1. Correct each line of the three lists that U4 does not have (D13), and each passage on the monitor in `CLAUDE.md`, `.claude/docs/plugins.md`, `vwf-plugin/SKILL.md` and `references/assets.md`.
2. Run `/vwf:docs-sync` over the run's branch delta, and correct its findings in the owned files.
3. **`docs/memory/decisions/2026-12-25-plan-monitor.md`** — new, per `plugins/vwf/assets/memory.md`: D1 to D13, and what they reverse, as the Goal of `index.md` lists it.
4. Put the `Corrected by` line first in the three lists. Compare the owed levels with D14.

## Verification

- `head -1` of the three lists shows the `Corrected by` line.
- `grep -rnE 'execute-runner|review_round_cap|each in its own .execute-runner|lowest .priority' CLAUDE.md readme.md .claude/docs .claude/skills` prints nothing on a plan.
- `mise x -- mise run code:lint --all`.

## Guardrails

- A finding in `site/` goes into the report: U4 owns that tree, and the orchestrator sends it there.
- Change no rule of the repo that the four plans do not name.
- Keep a code span on one line. Do not end a table cell with `*`.

## Commit

`docs: correct the documents for the new plan system`
