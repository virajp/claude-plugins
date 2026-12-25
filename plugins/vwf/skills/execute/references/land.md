# Land

`plan-index.md` below means
`${CLAUDE_PLUGIN_ROOT}/skills/plan-management/references/plan-index.md`, and `git-rules.md` means
`${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`. Each branch name, path and message in a command below, and in a
command printed for the user, follows *Values in a command* there: checked before its first use, and in single
quotes. `lock` and `unlock` mean the calls of *The landing lock* in [sessions.md](sessions.md). Read that section
first, on every run, with a parent or not.

Land when all of these hold:

- Every unit is `green`.
- Every unit gate, wave gate and plan gate line and every orchestrator gate passed.
- The gap list holds no **blocking gap**. At a landing, that is an open critical or high gap, or an open entry of any
  category whose text starts with `QUESTION` or `STOPPED`. The one exception is the entry of an update conflict
  ([update.md](update.md)): it is `medium`, and the update of step 2 meets the same conflict. Any other open medium or
  small gap does not stop the landing: the folder stays live, and the report shows the count for each category and the
  archive request. The categories are `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`; an entry with no `severity` reads as
  `medium`.

Merges go one at a time, each under the landing lock. The conflict with another plan comes up in this run's own
worktree, at step 2, and is settled there. The main checkout is never left in an open merge.

A resume whose start result has `completion: true` does not start at step 1: go to *A landing that is not complete*.

The steps:

1. **The consent**. Read `consent.merge`: *merge to the integration branch and push on green*,
   `true` read as `yes` and `false` as `no`. Never edit `consent` itself.
   - A run with `--parent` whose `consent.merge` is `false` asks the user, in its own session, whether to land now, per
     *What only the plan session asks* in [questions.md](questions.md). The owner is `landing`. The answer is a
     `decisions` entry: a yes reads as `yes` here, a no or no answer as `no`. An answer that the folder already holds is
     not asked again.
   - A run with no `--parent` asks nothing.

   On `no`, go to *On no* below. On `yes`, make the **release-levels read** below in the run's worktree, then go on.
2. **The update**. Bring the worktree up to date and test it, per *At the landing* in [update.md](update.md). It runs
   the plan gate again when something moved.
3. **The lock and the tip**. Take the `lock`. Then, in each repo that the plan lands in:
   1. With an `origin` remote, run `git fetch origin`, then
      `git rev-list --left-right --count '<integration>...origin/<integration>'` where the local branch exists. The
      merge task does not make this test. When the first number is not 0, the local branch is ahead of its remote or
      diverged: `unlock`, send NEEDS-YOU with the repo and the two numbers — when it is only ahead, also with
      `git push origin '<integration>'`, run from the main checkout — and stop. A branch that is only behind is pulled
      by the merge task.
   2. The tip is `origin/<integration>`, or `<integration>` with no remote. It is the one that step 2 tested when
      `git merge-base --is-ancestor '<tip>' HEAD` exits 0 in the worktree. When it moved, `unlock` and go back to
      step 2. At the third time, keep the lock during step 2, so that no other plan can land between. When the port
      `git:worktree:update` is absent, skip this test: the merge finds a conflict.
4. **The status**. In the worktree, invoke `plan-management status <folder> COMPLETE 'COMPLETE <date> — <commits>'`.
5. **The folder**. The gap list is **empty** when it has no `open` entry, whatever number of `closed`
   and `accepted` ones. With an empty gap list, invoke `plan-management archive <folder>` in the worktree.
   Pass the declared preference **do not ask**.
   - **Archived**: it moves the folder to `docs/plans/archived/`, and leaves the `COMPLETE` status as
     written. It closes the `backlog` ids through `/vwf:backlog done`, records the `backlog_pieces` ids
     through `/vwf:backlog partial`, and edits no row, since the index never rides a run branch. The
     folder is finished, and the archive is its record.
   - **On any completion warning the verb raises**: the folder is **not** archived. It stays live at its path, and the
     backlog split below is made instead. The folder's `status` still reads `COMPLETE`, and
     the row still goes `COMPLETE` at the merge. The final report names the warning, and the
     `plan-management archive <folder>` request to make once it is settled.
   - **When any gap is `open`**: do not invoke `archive`. The folder stays live at its path, as
     the working record of what needs reconciling. Make the same split here instead:
     when the folder's `backlog` names ids, invoke `/vwf:backlog done <ids> <folder>`, and when its
     `backlog_pieces` names ids, invoke `/vwf:backlog partial <ids> <folder>`. That skill is the only writer
     of the backlog project, and its edit touches nothing in the tree.

   Either way, commit all of steps 4 and 5 as one final `docs:` commit in the worktree, **the status commit**. When the
   landing starts again from step 2 after it, that commit stays, and steps 4 and 5 are not done a second time.
6. **The merge**. Call `lock` again, and write down the branch that the main checkout is on. Then land the branch per
   *The two paths* in `git-rules.md`, with the preferences *land and keep the worktree*, in every case, and *the
   caller updates the work branch itself*. The consent was recorded, so nothing asks again.
   - **A conflict** can come only from a push that no lock covers. This run began the merge, so it runs
     `git merge --abort` in the main checkout where it is open, under the lock, and checks out the branch written down
     above. Then it calls `unlock` and starts again from step 2. At the third conflict it aborts in the same way and
     stops, per *A stop of the landing*.
   - **A push that is refused after a clean merge** leaves the merge on the local integration branch. Stop: send
     NEEDS-YOU with `git push origin '<integration>'`, run from the main checkout, and never try it again. Until the user
     pushed, each next landing stops at step 3 with the same line. After the push, the resume command goes on per *A
     landing that is not complete*.
   - **Under the `pr` landing**, the task opens a pull request. Call `unlock`, and wait for it per *Waiting on a pull
     request* in `git-rules.md`. On `MERGED`, take the lock again, repeat the test of the remote of step 3, and go on. On
     `CLOSED`, stop, per *A stop of the landing*.
   - **Any other failure** of the task that the run cannot correct in its worktree is a stop, per *A stop of the landing*.

   The worktree of the run stays, and stays locked, through the merge and the completion write, on both paths: a
   resume of a landing that stops between the two needs it.
7. **The completion**. Call `lock` again, then make *The completion write* below.
8. **The worktree and the cleanup**. Only when the completion write landed, unlock the worktree of the run. After a
   direct landing, then remove it from the main checkout with
   `mise x -- mise run git:worktree:delete -- '<branch>'`. Under the `pr` landing, unlock it only: the cleanup
   removes it. A refused removal is a warning. Then run the cleanup per *Cleanup* in `git-rules.md`, asking nothing.
   Its rows go to the final report.
9. **After landing**. Follow [after-landing.md](after-landing.md), still under the lock, then `unlock`. A run with a live
   parent sends STATE `landed`, per *Messages* in [sessions.md](sessions.md).

## A landing that is not complete

A session can end, or stop, between the status commit and the completion write. The row then still reads `RUNNING`, and
a commit has the folder with the status `COMPLETE`, live or archived. `start.mjs` returns a resume for it with
`completion: true`, `folder` the path where the folder is now, and `merged`. The consent, the units, the gates and the
reviews are done: ask nothing, and run none of them again, save what step 2 runs when the tip moved.

Two cases do not come here:

- **Steps 4 and 5 have changes with no commit**, because the session ended before the status commit. `completion` is
  `false`, and the run is an ordinary resume. When step 5 had already moved the folder, `start.mjs` refuses, and its
  message says to commit that move in the worktree first.
- **The worktree of the run is gone**. `start.mjs` refuses, and its message names the steps to do by hand: the push,
  when the merge is only local, then the completion write with its release levels. Print it and stop.

First take the lock, and make the test of the remote of step 3 in each repo that the plan lands in. A local branch that
is ahead or diverged stops there, with the NEEDS-YOU of that step: the completion wants a pushed integration branch.

When that `lock` call has `replaced` with the plan of this run, its last session died with the lock. Before that
test, do step 1 of *A dead lock* in [sessions.md](sessions.md), the open merge. Leave out its step 2: the completion and
the after-landing steps of this plan are done here, as below, and are not named as *not proved*.

Then:

- **`merged: true`**: the finished folder is on the integration branch, at the tip of `origin` or on the local branch.
  Only the tip of `origin` has it when a pull request merged it. Merge nothing. Do step 7, with the release levels and
  the completion write, then step 8 and step 9.
- **`merged: false`**: only the worktree of the run has the finished folder. Go on there.
  1. When the fetch of step 3 shows the finished folder at the tip (`git show '<tip>:<folder>/index.json'` has the
     status `COMPLETE`), a pull request merged it after the start: go on as with `merged: true`.
  2. Make the test of the tip of step 3. When the tip moved, go back to step 2 as it says, and leave out steps 4 and 5.
  3. Do step 6 and each step after it.

A stop here follows *A stop of the landing*. No after-landing step of this plan ran before, because each one comes after
the completion write.

## On no

Take no lock, and merge nothing. In the worktree, invoke
`plan-management status <folder> RUNNING 'RUNNING — ready to land by hand on <branch>'`. Do not invoke `archive`: the
folder stays live for the hand merge. Make the backlog split of step 5, and commit it all as one `docs:` commit.

Stop with the worktree path and the branch name, and say the branch is ready to land by hand. The
worktree stays locked: print `git worktree unlock '<path>'` beside the branch, for after the hand merge. Say too
that the index row stays `RUNNING` until the hand merge is followed by asking the session to archive the folder.
That request is `plan-management archive <folder>`, made in the worktree of a `git:land:open` write, never as a
direct commit. It moves the folder, and applies the same row edit and sweep. No typed command does this. Ask nothing
further. A run with a live parent sends STATE `stopped`, *ready to land by hand*.

## The completion write

Open it from the main checkout of the base repo, under the lock, per *A write to a core branch* in `git-rules.md`:
`mise x -- mise run git:land:open -- 'vwf-complete-<plan name>' --into '<integration>'`. A `warning` it returns (a
worktree setup that failed) is printed and carried to the final report. Then invoke
`plan-management complete <folder>` in the `worktree` of its result, never as a direct commit. It sets the row's
`status` `COMPLETE` and its `gaps` to the count of `open` entries in the
consolidated gap list, in total and for each category. It re-points the row's `folder` under `archived/` when step 5
moved the folder, and leaves it at the live path otherwise. It runs the sweep, per *Writing a row — the completion*
and *The sweep* in `plan-index.md`.

Before that commit is made, make the **release-levels write** below in the same worktree, right after
`complete` edits the row, and before the row edit is committed. When a `bootstrap config` call of that
write fails, abandon the write with `mise x -- mise run git:land:abandon -- 'vwf-complete-<plan name>'`, so the
partial `.config/bootstrap/releases.toml` goes with it, and stop per that section's last step. An abandon that is
refused is reported with its `reason`. Otherwise
`mise x -- mise run git:land:close -- 'vwf-complete-<plan name>' --into '<integration>' --message 'docs: plan queue — <folder> complete'`,
from the main checkout, lands the row and the raised levels together. Act on its result:

- **`conflict`** → abandon the write, and make it again, the same row and the same raise. It never re-picks, and is the
  only result tried again. When the main checkout still has that merge open, abort it first, as step 6 does. At the
  third conflict, abort and abandon in the same way, and stop: the branch is merged and the row still reads `RUNNING`,
  so the report gives the resume command, which goes on with this write per *A landing that is not complete*.
- **`failed`** → stop, and report its reason. With no `unpushed: true`, the row still reads `RUNNING`, and the resume
  command goes on with this write.
- **`failed` with `unpushed: true`** → the completion write is on the local integration branch, and its push was
  refused. Stop, send NEEDS-YOU with `git push origin '<integration>'`, run from the main checkout, and never try it
  again. After that push the row reads `COMPLETE`, so `start.mjs` refuses a resume: print no resume command. The user
  runs the after-landing steps by hand, after the push. The report lists each one with its command, the plan's own
  steps first, then the default steps, per [after-landing.md](after-landing.md). It lists too the two commands of step 8
  for the worktree of the run, `git worktree unlock '<path>'` and the removal, which is for a direct landing only.
- **`pr`** → `unlock`, wait on the pull request per that section, take the lock again, then run
  `mise x -- mise run git:land:finish -- 'vwf-complete-<plan name>' --into '<integration>'`. A
  `{finished: false, reason, command}` result is reported with its `command`, and the landing goes on.

A session that finishes the completion of another plan, a dead one, per *A dead lock* in [sessions.md](sessions.md),
makes this same write with that plan's name and folder.

## A stop of the landing

A landing that stops, at any step from 2 on:

1. **Before the merge landed**, and with the status commit made: revert that commit in the worktree with
   `mise x -- git revert --no-edit <commit>`. The report names each backlog id that step 5 already closed. Under `pr`,
   push the revert. After the merge landed, revert nothing. A merge that is on the local integration branch with a
   refused push counts as landed here.
2. The row stays `RUNNING`, save after a completion write whose push was refused, and the worktree stays locked.
   Before the merge landed, invoke
   `plan-management status <folder> RUNNING 'RUNNING — stopped at the landing: <reason>'` in the worktree, and commit
   it. A red gate line, a unit or a blocking gap reads `BLOCKED` instead, per *When a landing condition fails*.
3. `unlock`, when the run holds the lock.
4. Log the stop, end the action log, and print the reason and the resume command. After a completion write whose push
   was refused, print the steps by hand in place of that command. A run with a live parent sends STATE: `stopped` for an
   update conflict that nobody answered, a third conflict, an unpushed merge or completion write, or a lock that the
   user took away, and `failed` for a stop that the run cannot get past by itself.

The after-landing steps do not run.

## The release-levels read — before the merge

On `yes`, at step 1, read the folder's `release_levels` and run, in the
run's worktree, `bootstrap config get releases.<id> --json` for each entry, each `<id>` checked first per
`## Passing values` of `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md` — a bad `<id>` gets no call, and the
final report names it. The read only proves that the contract
works; its values are not the "from" level of the write. A failed call stops the run before the merge, with the
`errors` messages of bootstrap's envelope as bootstrap gives them, per
`${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`. The folder's status reads `BLOCKED` with that text, and the
normal resume, `/vwf:execute <folder>`, applies. An empty `release_levels` list makes no call.

## The release-levels write — on a merged landing only

The run bumps no version. It records how far each project it changed must move. A release step a person runs later
bumps, tags and clears the key. The levels live in `.config/bootstrap/releases.toml`, read and written only through
`bootstrap config`, per `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`. This skill never reads or writes that
file itself. Every call below carries `--json` and runs with the worktree as the current folder. Every key and value
below follows `## Passing values` of `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`: a `<key>` or `<id>` that
goes into `releases.<key>` contains only letters, digits, `_` and `-`, no `.`; each `<level>` is passed as raw text,
each `'` replaced with `'\''`, the whole value in single quotes, and a value with a backslash, a newline or another
control character stops that write with a report that names the key.

The verbs of `plan-management` never commit, so this skill, the caller that owns the completion commit, makes the
write itself. It writes in the worktree of the completion write, after the merge. The write comes right
after `complete` edits the row, and before the row edit is committed with `git:land:close`.

1. **The move from `.config/releases.yaml`**. Whenever `.config/releases.yaml` exists in the worktree, before
   anything else, even for an empty `release_levels` list: for each of its keys that is not `NONE`, run
   `bootstrap config get releases.<key> --json`, then `bootstrap config set releases.<key> '<level>' --json`, then the
   same get again. Each key is checked before its first get. A key that fails the name check is skipped: nothing is
   run for it, and the final report names it as *not a valid bootstrap key, kept in `.config/releases.yaml`*. The
   valid keys are still written, and the landing continues. When no key was skipped, delete the file with `rm`. When a
   key was skipped, do not delete the file: remove the moved keys from it, so only the skipped keys stay. Each later
   landing reports the same skip until the user renames the key, and no key is written twice. The final report lists
   each key moved as *moved from `.config/releases.yaml`: `<key>` `<level>`*.
2. Read the folder's `release_levels`: `plan.mjs get docs/plans/archived/<basename>/index.json release_levels` when
   step 5 archived it, at its live path otherwise. An empty list, `[]`, is the old-shape case, which only a migrated
   folder can have. Set nothing. The final report says *old-shape folder — no release levels recorded*.
3. **The sets**. For each entry whose `level` is not `NONE`, the entry's `id` (the project) names the key:
   - `bootstrap config get releases.<id> --json` gives the "from" level;
   - `bootstrap config set releases.<id> '<level>' --json` writes it. bootstrap keeps the higher of the old and the
     new level, so a key is never lowered. Read no field of the set's output;
   - the same get again gives the "to" level. A key changed when "from" and "to" differ. The final report lists
     each changed key, from and to.
4. **The commit**. When `.config/bootstrap/releases.toml` changed, or step 1 deleted or edited `.config/releases.yaml`,
   the one `docs: plan queue — <folder> complete` commit carries `docs/plans/index.json`,
   `.config/bootstrap/releases.toml` and the deletion or the edit of `.config/releases.yaml` — each that changed — and
   nothing else, by the procedure *Writing a row* in `plan-index.md`. This commit is **the one exception to that procedure's
   rule that the write carries the index alone**. When nothing changed, the commit carries the row alone. There is no separate release-levels commit.
5. **A failed call**. When a `bootstrap config` call fails, or the CLI is absent or has no contract 1, abandon the
   write with `git:land:abandon`, so a partial `releases.toml` goes with it. The row stays as it is: merged, not `COMPLETE`.
   Stop with the asset's hint, or with the `errors` messages of bootstrap's envelope as bootstrap gives them. The stop
   names what was not written: the exact `bootstrap config set releases.<id> '<level>' --json` lines, quoted
   per `## Passing values`, and the move of step 1 when `.config/releases.yaml` exists. The report prints the resume
   command: once the cause is corrected, it makes this whole write again, so nobody runs these lines by hand. For a key
   that step 1 skipped, the report prints no command: it names the key, says that it is not a valid bootstrap key, and
   says that it stays in `.config/releases.yaml`.
6. On a conflict, the procedure abandons the write and opens a new one from the new tip. Re-apply the row, and run
   steps 1 to 3 again there — the move, and each get, set and get. They are safe to repeat, because a set keeps the
   higher level, and "from" is read again at the new tip. Then close again. Two runs landing at once thus both keep
   the higher level.

Only the release step clears a key; this skill never unsets one.

Writing through the completion write after the merge, never on the run branch, keeps two concurrent runs from conflicting on
the file at merge time. When the branch did **not** merge — `no`, or a stop before the merge — write nothing.

## When a landing condition fails

A landing condition fails on a red gate line, a unit that is not green, or a blocking gap. Then **stop at the report** with
what failed and the exact resume command, `/vwf:execute <folder>`. The worktree stays committed, and nothing merges. The
folder's status reads `BLOCKED` with the detail. The report lists each failed condition: the gate line, the unit and its
outcome, the blocking gap. The worktree stays locked. The run ends there, asking nothing. A run with a live parent
sends STATE `failed`.

A fix goes into the folder: a ruling into the unit file or one `append` to `decisions`, a finding appended to the unit file.
The person re-runs `/vwf:execute <folder>`, whose resume loops the affected units back through their pipeline per
[blocking and resume](blocking.md).

## Gap reconciliation (after the landing) — with `covers`

Whatever the landing decision, list each open gap in the consolidated gap list, the highest category first, with the command
that closes it, and offer nothing.

**Never silently rewrite either doc.**

- Blueprint holes → `/vwf:blueprint` (the sweep re-stamps coverage).
- Plan holes → `/vwf:plan`, to re-derive the slice against the now-updated blueprint.

Whoever closes a gap sets the entry's `state` to `closed` with the ruling, so a later cycle's read of the folder sees it as
closed. The user can also accept a gap, with the `plan-management accept` request or at the archive. Say too that once no
entry reads `open`, the `plan-management archive <folder>` request retires the folder that stayed live. The person makes that
request in prose, never by a typed command.

## Chain forward — with `covers`

Scan the `plans` list of the base repo's `docs/plans/index.json` for rows whose `requires` names the folder just completed. Do
not walk the members, most of which are not cloned here.

A row is now unblocked when `plan-management resolve <that folder>` returns *runnable*, per *Resolution* in `plan-index.md`. For
each one, print its launch line, `/vwf:execute <next-folder>`, for a fresh session. Launch nothing: under a live parent,
the parent starts it.
