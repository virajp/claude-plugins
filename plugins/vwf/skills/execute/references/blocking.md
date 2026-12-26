# Blocking and resume

Read this when a unit is left `unresolved` by a question, or fails its verification, or when a
run starts against a `BLOCKED` or `RUNNING` plan. A dead agent is H4, per [pause.md](pause.md).

Every mark below is one call that sets the unit's `status` in the folder's `index.json`, made
in the worktree:

    node ${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs set <folder>/index.json units.U<n>.status <status>

A unit entry has no detail field. A mark's detail rides the status line below, and the `detail`
of the mark's `row` event in the action log. Follow each mark, the resets of Resume steps 4 and 5
included, with one `log.mjs event row`, `{"unit", "wave", "status"}`. Follow each `append` to
`gaps` with one `log.mjs event gap`, per [the plan files](plan-files.md).

## Isolated versus all-blocking

A unit's open point is first a question, per [questions.md](questions.md). A unit blocks only when:

- its question goes unanswered — no one can answer, per *No one to answer* there;
- the answer says to stop, or needs a change outside the plan's Goal, per *An answer that stops* there;
- its own Verification fails after the one mechanical re-dispatch below. That failure is first a
  question; it blocks once the answer is stop.

An agent that errors twice is H4, a pause, per [pause.md](pause.md). A run takes no assumption, so no
point blocks silently and none proceeds on a guess.

- **Isolated block**. Mark the unit `unresolved` or `failed`. Mark every unit that transitively
  depends on it `skipped`, with `depends on U<n>` as detail. **Continue** with every unit that does
  not. Later waves still run for their unblocked units, with these exceptions:
  - A failed, unresolved or skipped `review` row skips **every later `review` row** too, with
    `depends on <row>` as detail. Rows review consecutive ranges and are never run out of order.
  - It also skips **every later unit of any kind a later `review` row covers**, with
    `review row <row> <status>` as detail. A unit never lands without its row ahead of it. A
    commit between skipped rows would be swallowed as uncovered by the first row's range on resume, per
    [review-unit.md](review-unit.md).
  - The two fixed final units do **not** run while anything is skipped. Docs reconciled against a
    half-landed change would describe a state that never existed.
- **All-blocking**. When every remaining unit is skipped, there is nothing left to run. Go straight to
  the final report.

Either way the run stops **once**, at the final report. It lists what was not answered — each open
`QUESTION Q<n>: ` and `STOPPED: ` gap — together, with the resume command. The resume asks each
question again under its own id. A run with a live parent then sends STATE `failed`, per *Messages* in
[sessions.md](sessions.md).

## The mechanical re-dispatch

A failure can be inside the unit's own scope and need no ruling. Examples are a typo, a stale fold width, a grep
check it missed, and a verification line it forgot to run. Then re-dispatch that unit alone, once, with the failure appended
to its prompt. A second failure blocks. Anything that would need a decision the unit file does not
carry is not mechanical, however small it looks.

## What the status line records

Write the block with `plan-management status <folder> BLOCKED '<detail>'` in the worktree, the detail being:

`BLOCKED at wave <n> — U<a> unresolved: Q<n> <text>; U<b> failed: <gate line>; U<c>, U<d> skipped (depend on U<a>)`
plus the worktree path. The lock of the worktree stays, so the cleanup cannot remove it.

Each unit's `status` and `commit` in `index.json` carry the facts per unit. The status line is the summary a
reader sees first. The plan's row in the base repo's `docs/plans/index.json` is **not** updated on a block or a
pause. It stays `RUNNING`, the claim this session holds, and carries none of this detail. Only
`plan-management`'s `unclaim` releases the row, on the user's ask.

## Resume

When the start result has `completion: true`, only the landing is not complete: take none of the steps below, and follow
*A landing that is not complete* in [land.md](land.md). The worktree of the run is there: it is removed only after the
completion write, and without it `start.mjs` refuses.

A re-run against `BLOCKED` or `RUNNING`:

1. Confirm that the worktree in the status line exists. If it does not, the run cannot resume: report it and
   **stop**, with the row as it was. The report names the request that resets it, which the person makes in prose:
   `plan-management unclaim <folder>`, the verb in
   `${CLAUDE_PLUGIN_ROOT}/skills/plan-management/SKILL.md`. That verb proves the worktree absent, and never touches
   the run's branch. It resets the row and the folder's `status` to `APPROVED`. Then comes the fresh claim, a new
   `/vwf:execute <folder>`. Execute never invokes `unclaim` itself, and nothing takes a `RUNNING` row otherwise.
   When a merge of an update is open there, or in a submodule of it, `git rev-parse -q --verify MERGE_HEAD` exits 0:
   run `git merge --abort` in it before anything else. The next update finds the conflict again.
2. The index row stays `RUNNING` through the resume, and is not touched. A row found reading `APPROVED` was
   unclaimed, and the Resolve step claims it again before continuing.
3. **Ask what was not answered first**, per *No one to answer* in [questions.md](questions.md), each id once and
   under its own id — except when the start result's `open_questions.stopped_outside` is `true`. That means the
   last run has a `run.start` with no `run.end`: the user stopped it, or its session ended, and the run did not
   stop itself. Then ask nothing here. A unit that re-runs returns its question again, and the run asks it then.
   Otherwise ask:
   - every `open` gap whose `text` starts `QUESTION Q<n>: `;
   - every `question` event in the plan's action log with no `answer` event of the same id.

   A gap whose question has its `answer` event already is never asked: that section takes the answer up, also when
   `stopped_outside` is `true`.
   Leave a question of an update conflict, whose owner is `W<n>` or `landing`, to the first update, as that section says.
   Record each answer, and close its gap. A `STOPPED: ` gap stays `open` until a person rules on it in the unit file or
   the `decisions` list of `index.json`. If none is there, stop and name it. Once it is ruled on, it closes when the
   work it names passes: the unit or the stage is green, or the gate of the wave is. The gap of a dead agent closes the
   same way.
4. **The worktree is authoritative**. Read the units with the script above, `plan.mjs get <folder>/index.json units`.
   For every unit whose `status` is `green`, check that its `commit` exists on the branch.
   - Reset a `green` unit whose commit is absent to `pending`, and re-run it. The unit fields can be ahead of what
     landed if a session died between the report and the commit. The committed tree is ground truth.
   - A `green` `review` row is exempt: its `commit` is empty by design, and it is skipped on its `status` alone, per
     [review-unit.md](review-unit.md).
   - The exception is a `code` or `edit` unit it covers whose `commit` is **not an ancestor of** the row's
     `range.to`. That value is the `to` its main loop recorded. The test is that `git merge-base --is-ancestor <commit> <to>` fails. That is a
     **pending late re-run**, run before continuing, per *Late loop-backs re-run the last row* there.
   - A second case owes the same re-run: a merge commit after the row's `range.to` in which a file of a covered unit
     conflicted, however it was resolved, or got a resolution of its own, with no later row that covers the unit. Find
     it with `git log --first-parent --merges --format=%H <to>..HEAD`, and its files with the two merge commands of
     *scope* in [review-unit.md](review-unit.md), `git diff-tree --cc` and `git merge-tree --write-tree`. When it is not clear that the re-run was done, run it again.
   - A merge commit after the last wave in which a file that no `review` row covers conflicted owes the wave review of
     *At the landing* in [update.md](update.md). When it is not clear that it was done, the landing runs it again.
   - `index.json` holds no late loop's `to`, and the action log is never read to decide a resume, save the open
     questions of step 3. So a late re-run already done runs once more — a repeat, never a skip.
   - The test is by ancestry, never by recency, so a resume after a row's main loop that already reviewed the commit
     finds nothing pending. Each covered unit is tested **once**, whether the row's `depends_on` names it directly or
     reaches it transitively, so no unit counts twice.
5. Reset `unresolved`, `failed` and `skipped` units to `pending`, one `plan.mjs set` of `units.U<n>.status` each. A reset
   stamps nothing. The unit's next `running` clears its `ended` and keeps its first `started`. A `failed` wave goes
   `running` again the same way when it re-runs, per [the plan files](plan-files.md).
6. Re-run the preflight, run the update once per [update.md](update.md), then continue from the first wave with a
   pending unit. With no such wave, run no update here: the landing makes its own. The preflight decides the execution mode again, and no teammate of an
   earlier session survives: a `teams` wave starts its team anew, per [edit-unit.md](edit-unit.md).
   - `review` rows run in `units` order, each ranged from the previous row in `units` order that reached `green`.
   - A plan-level stage whose entry in `stages` reads `green` or `skipped` already ran, and is not run again.
   - Each review loop starts with a count of zero fresh attempts, per *A stalled loop* in
     `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`.
   - The `gaps` list and the action log's lines from the earlier attempt stay. A unit's `rounds` continues from the value
     recorded, so the final report shows the whole history.

The user edits the plan and re-runs `/vwf:execute <folder>`, with `--parent <session id>` while the parent of the run
is live. Nothing else is needed to resume.
