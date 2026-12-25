# §8 — Hand off

Run these in order.

1. **Hand the folder to `plan-management`.** First run *Parents from an overlap*
   of `${CLAUDE_PLUGIN_ROOT}/assets/plan-interview.md` one more time, because the
   rulings review can widen an `owns`. Then invoke
   `plan-management add <folder>`.
   - It sets `status` to `APPROVED` with the date, and appends the row with
     `kind` `change`. That skill's *add* verb owns both edits.
   - It refuses a loop and an unknown parent, in one line, and edits nothing.
     Correct `requires`, and invoke it again.
   - Until then the folder is `DRAFT`, and `/vwf:execute` refuses it.
   - On a refusal for the old plan format, take halt H2 in `SKILL.md`.
2. **Mark the backlog items planned.** When `backlog` or `backlog_pieces` names
   ids, invoke `/vwf:backlog planned <ids> <folder>` with the ids of both lists.
   That skill edits the project, not a file.
3. **Land the folder on the integration branch** with the `git:land:*` tasks,
   never a direct commit, per *A write to a core branch* of
   `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`. Run each task from the main
   checkout of the repo that gets the write.
   Say why: the run's worktree is cut from the integration branch, so it sees
   the folder only once it lands there, and the index row lands with it.
   - Open the worktree, `<integration>` the branch that *The integration
     branch* of that file gives:
     `mise x -- mise run git:land:open -- vwf-approve-<name> --into <integration>`.
     Print a `warning` it returns, a worktree setup that failed, and go on.
   - **Move** into the `worktree` of its JSON, at the same paths, exactly the
     plan folder and each parked record this interview wrote to
     `docs/memory/gaps/`, so the main checkout no longer carries them. **Write**
     there one `docs/memory/gaps/<date>-<slug>-accepted.md` for each gap the
     user accepted in the rulings review, from its `decisions` entry, per
     *Accepting a gap* of `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`, so the
     record and the folder land together. Then the row: read it from the main
     checkout with
     `plan.mjs get docs/plans/index.json plans.<basename>`, append it in the
     worktree with `plan.mjs append docs/plans/index.json plans --json '<row>'`,
     and restore the main checkout's index with
     `git checkout -- docs/plans/index.json`. When the tip has no
     `docs/plans/index.json` yet, move the file instead. Nothing else goes in.
     The `plan-management` edit rides this write, because that skill never
     commits. Step 2 changed nothing in the tree.
   - Land it:
     `mise x -- mise run git:land:close -- vwf-approve-<name> --into <integration> --message 'docs: change plan — <name> — approved, awaiting execution'`.
     The approve in §5 is the user's consent to this merge and push, so do not
     ask again.
   - A `pr` result waits on its pull request per that section, then runs
     `mise x -- mise run git:land:finish -- vwf-approve-<name> --into <integration>`;
     a `{finished: false, reason, command}` result is reported with its
     `command`, and the hand-off goes on. A `conflict` or `failed` result:
     report it with the worktree path, and stop; the folder is not on the
     integration branch yet. A `failed` with `unpushed: true` is reported with
     `git push origin <integration>`, run from the main checkout, and the write
     is never retried.

## List the small gaps that were settled

When the rulings review returned small gaps, print one line for each that you
settled: the gap, the ruling and the rejected alternative, from its `decisions`
entry. Print nothing when there were none. The list comes before the ending
that Output in `SKILL.md` gives.

## Check that nothing at this priority is left to plan

Run this before recommending a run. `/vwf:backlog`'s *unplanned* verb defines an
**open** and an **unplanned** item.

The **check priority** is the highest priority among the `backlog` and
`backlog_pieces` ids of `index.json`. When both are empty, it is the highest
priority that has an open item.

Invoke `/vwf:backlog unplanned <priority>`, with no argument when the plan names
no id. Count, beside what it lists, the pieces of this session's request not yet
planned (§2's split). Then end as Output in `SKILL.md` says.
