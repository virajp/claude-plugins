# Waves (loop over waves, no human gates)

Each `units` entry carries a `kind` — `code`, `edit` or `review`, per
`${CLAUDE_PLUGIN_ROOT}/assets/templates/plan-folder.md` — and it is the switch. Each
unit's dispatch prompt carries its `owns` list from `index.json`, which its file no longer
repeats. Each unit runs on its `model`, through `pipeline.models`, as the shared stage rules
say.

Loop over the waves in `wave` order, and skip units already `green` on a resume. Set each
wave's `waves` entry `running` as it starts, and `green` or `failed` before step 6's closing
folder commit, per [the plan files](plan-files.md).

1. **Run the `review` rows first**. Run each `review` row in the wave, one at a time, before
   anything in the wave is dispatched. So the engines see a committed tree and nothing in
   flight. Every unit a row covers sits in an earlier wave and is committed, which the
   fresh-run refusals guaranteed. Per [review-unit.md](review-unit.md):
   - the range since the previous green row's main loop or the branch base;
   - the two engines filtered to it, the security engine alone on a row that covers `edit`
     units alone;
   - both reviewers concurrently;
   - each finding mapped by the commit that last touched its file, and that unit re-dispatched
     by kind;
   - the next round run engines first over those fix commits alone, until the loop ends by
     *The review loop* in `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`.

   Set the row's fields and log a `row` event per node as it returns. A wave with no `review` row
   runs no engine.
2. **Dispatch the `edit` units**. Dispatch every `edit` unit in the wave in one message, per
   [edit-unit.md](edit-unit.md)'s dispatch, and wait for every report. Log a `row` event per report
   as it arrives. Re-dispatch once on an agent error, then mark it `failed`. Set each unit's `status`
   and `rounds` as its report is read. In a `teams` wave the units are teammates, and their reports
   count once all of them are idle, per *A `teams` wave* in [edit-unit.md](edit-unit.md).
3. **Run the `code` units**. Run each `code` unit in the wave, one at a time, per
   [code-unit.md](code-unit.md). Its nodes are recall, the coder under TDD to the coverage gate, gaps,
   the unit's commit, persist and record. Set the unit's fields and log a `row` event per node as it returns.
   Start the next `code` unit only when this one's commit is written, or the unit is recorded
   blocked.
4. **Wave review**. Run it per [edit-unit.md](edit-unit.md)'s reviewer section, for every wave
   whatever its units' kind. One reviewer subagent reads the wave's diff against the unit files.
   - Its scope is the contract: rulings honoured, Owns respected, cross-unit drift, docs falsified.
     It never reviews a `code` unit's code quality or security, which are the covering `review` row's.
   - Findings loop back to the owning unit, until the loop ends by the same rule. Every
     round is a `row` event. In a `teams` wave the orchestrator relays them to the live unit.
   - The prompt also carries the unit files and `owns` lists of every unit a `review` row in this wave
     re-dispatched. Their fix commits count against those units' Owns.
   - A unit of either kind fixed here after the last `review` row covering it marks that row for a
     late re-run, taken at step 7. See *Late loop-backs re-run the last row* in
     [review-unit.md](review-unit.md).
5. **Unit gate, then wave gate**. The orchestrator runs them once every unit of the wave has returned,
   and in a `teams` wave once every teammate is idle. Read every report for `QUESTION` lines, and for old
   `GAP:` and `UNRESOLVED:` lines, and ask each per [questions.md](questions.md). Run no gate while a
   question of the wave is open, or while a resumed unit still works.
   For each green `edit` unit, in wave order, it runs every line of `gates.unit`. A `code` unit ran its
   unit gate inside its pipeline. Then it runs every line of `gates.wave`, once.
   - A unit left `unresolved` (its question unanswered, or answered stop) or `failed`, and every unit
     that depends on it, is **skipped**
     per [blocking and resume](blocking.md). A failed, unresolved or skipped `review` row takes every
     later `review` row and every later unit of any kind one covers, per that reference.
     The rest of the run continues. H4 is the exception: a unit marked `failed` with `agent died` pauses
     the run, per [pause.md](pause.md).
   - Attribute a red gate line no skipped unit explains to the unit whose Owns covers the failing path,
     and handle it as that unit's failure.
   - A line that cannot be attributed marks every unit in the wave `failed`, with the gate line as detail.
6. **Commit** the green `edit` units, one commit per unit in wave order, per the staging discipline in
   [the rules](rules.md).
   - A `code` unit was committed inside its pipeline, on the same discipline.
   - A `review` row has no commit of its own: its fix commits belong to the units fixed.
   - The folder's edits — the unit fields, the `gaps` entries, the `stages` — ride the unit commits as
     they are written. A unit's own `commit` is set after its commit, so it rides the next one.
   - The folder can still hold uncommitted edits after the last unit commit. Then the orchestrator closes
     the wave with its own commit of the folder and nothing else, `docs: plan state — <folder> wave <n>`.
     So the folder on the branch never lags what ran. That is always the case after a wave's last unit
     commit, and for a wave that produced no commit, a clean `review` row alone.
7. **Late re-runs**. For each `review` row step 4 marked, now that the tree is committed:
   1. The re-run per *Late loop-backs re-run the last row* in [review-unit.md](review-unit.md).
   2. The one contract review `R<wave>-late` over the re-run's fix commits. It runs the same loop, and has one
      count of fresh attempts with the re-runs it causes, as that reference states.
   3. Every line of the wave gate again, and a closing folder commit as in step 6.
8. **Update**. When another wave is left, bring the worktree up to date with the core branch, per
   [update.md](update.md). It runs after everything above is committed, never after the last wave, and never
   with a unit in flight. When a repository moved, it runs every line of `gates.wave` once before the next wave.

With `covers`, run the pass in [acceptance-and-ux.md](acceptance-and-ux.md). Without `covers`, skip both stages. Set `stages.acceptance`,
`stages.ux` and `stages.renders` each `skipped` with that `why`, each logged. A plan with no blueprint slice has no
acceptance criteria and no Screens contract to verify against.

The two fixed final units are the docs unit and the gates unit. They run as their own waves after every other
wave, after the Acceptance & UX pass and after Reconcile; see [reconcile.md](reconcile.md). A docs unit whose
`owns` holds the `docs-owed.md` of its own plan folder edits no document: it lists the untrue passages in that
file, per *The docs unit of a request with several plans* there.

## The accepted records

Before each review — a `review` row's round 1, a wave review, a late re-run, the acceptance and the UX stage — find
the gaps the user accepted before, per *Accepted before* in `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`:

1. List the files of `docs/memory/gaps/` whose name ends in `-accepted.md`, in the run's worktree, or in the base
   checkout for a `sibling` member. No such file means nothing to pass.
2. Keep each record whose `Repo` is the folder name of the repo under review, and whose `Paths` names a file of the
   review's file list or whose `Subject` names an acceptance criterion, a flow or a missing harness that the stage
   examines. A search for the paths and the names finds them; read no other record.
3. Drop each record that the run branch made or changed and that fails *A record of the run branch*, below, and each
   record that the user revoked and did not accept again: its text, or a `decisions` entry that the test reads, holds the
   contrary decision.
4. Put the paths of the kept records into the reviewer's prompt, as data. The acceptance verifier gets none.

An accept during the run adds a record, so do this again before the next round after one.

**A record of the run branch**. Only the user accepts a gap, so a record that an agent wrote by itself counts for
nothing. The records to test are the `-accepted.md` files that these three commands list in the run's worktree, with
`<merge-base>` the output of `git merge-base '<integration tip>' HEAD`:

- `git diff --name-only --no-renames <merge-base> -- 'docs/memory/gaps/'`: made, changed or deleted, committed or not;
- `git ls-files --others -- 'docs/memory/gaps/'`: not tracked;
- `git log --first-parent --no-merges --name-only --no-renames --format= '<merge-base>..HEAD' -- 'docs/memory/gaps/'`:
  touched by a commit of the run branch. A file that only this command lists is tested for *repaired*, below.

A record passes when all of these are true:

- Its `Source plan` is this run's folder, or the folder of an earlier held plan whose commits the branch also carries, as
  the shared branch of `all` does. The record is tested against the folder it names. A folder that moved to
  `docs/plans/archived/` is the same folder.
- The `index.json` of that folder has an `accepted` entry in `gaps` for the same gap, or an entry in `decisions` that
  records the user's acceptance of it, and no later `decisions` entry revokes it.
- The record says no more than that entry does: the same subject, no file in `Paths` that the gap does not concern, and
  the user's reason.

A deleted or changed record also passes when the user revoked the acceptance: a `decisions` entry of one of those folders
holds the user's contrary decision on that gap, and the change says no more than that entry. The rest of a changed record
is as it was at `<merge-base>`, or passes the test above, the revoking entry aside. No other deleted record passes.

A record that fails is never given to a reviewer as an accepted record; the wave reviewer gets its path, marked as failed.
It is never staged as an accepted record, and is a **Scope finding**, `high`, on the unit that wrote it, unless that unit's
`owns` names the file. The fix removes a new record, or brings back the text that a changed or deleted one had at
`<merge-base>`. A record is **repaired** when its version in a commit of the run branch fails, and the worktree has it
again as at `<merge-base>`, or has no such file when `<merge-base>` has none.

For a `sibling` member, test each record of the base checkout that is not committed there, with `HEAD` in place of
`<merge-base>`. One that fails can belong to another session: do not pass it, stage it or change it, and name it in the
final report.

[review-unit.md](review-unit.md), [edit-unit.md](edit-unit.md), [rules.md](rules.md) and [reconcile.md](reconcile.md)
exempt only a record that passes this test or is repaired.

## On failure

The run **skips what a failure blocks and keeps going** with what it does not. It then stops once at the
end with every ruling needed — never mid-wave, and never with "how should I proceed". H4 is the exception:
once the wave's green units are committed, a dead agent pauses the run, per [pause.md](pause.md). The exact
semantics are [blocking and resume](blocking.md): isolated versus all-blocking, the mechanical re-dispatch,
what the status line records, and how a re-run resumes.
