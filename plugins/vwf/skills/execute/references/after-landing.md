# After landing — every step runs as the plan recorded it

Read the folder's `after_landing` list. Every entry carries the `mode` `run`, decided at the
planner's interview and written there.

A **green landing** means that the branch merged and pushed per `consent.merge`, and that its completion write landed
and pushed too. On one, each entry's `step` runs in list order from the main checkout, with no prompt. The `run`
recorded in the folder is each step's authorisation, consented at the interview that wrote it.

**Under the lock**. The run still holds the landing lock of the merge. Before each step it calls `lock` again, per
*Holding it* in [sessions.md](sessions.md). An answer with no `held: true` means that it lost the lock: it stops and
names that step and each one after it, with its command. After the last step, and at a stop here, it releases the lock.

No step releases. A release is always a step a person runs by hand, `/release` or the repo's own,
and the landing has only recorded its level. An empty list runs no plan step, and is said in one
clause. A mode other than `run` never reaches here: `validate` refused it, on a fresh run and a
resume alike.

**The repo's default steps**. After the plan's own steps, read `.config/vwf.yaml`'s optional
`after_landing:` key, a list of commands the user keeps by hand. Run each, in list order, as a `run`
step on the same terms: same authorisation, same report, same failure rule. Skip a command the plan's
own list already ran, so it runs once. An absent key, or an absent file, adds no step.

**With a live parent**, no step runs here, plan step or default step: a step that installs a changed plugin would
change the files of a session that still runs. The body of the STATE `landed` message has the line
`after-landing steps: left to the parent` and the plan's own steps below it. The parent takes only that line from the
message. It reads the steps from the folder's `after_landing` at the tip of the integration branch, and never runs a
command that only the message has, per *The after-landing line* in [sessions.md](sessions.md). It runs each command one
time, then the default steps, when each session of the run is `landed`, `failed` or `stopped`, per
[all.md](../workflows/all.md). A step that cannot go into its `after` call is the exception: the parent lists it in its
report as not run, with its command. Here, report each step as *left to the parent*. It is neither a failure nor a step
not run. A `live` of `null` is no proof that the parent ended: read it again.

**When the parent ended**, and the run did not (its `ended` is empty), read the other sessions in `all.mjs show`:

- **One of them is live** → no step runs here either, for the same reason. Report each step, plan step and default
  step, with its command, as *left to a new parent*, and say that `/vwf:execute all` in a new session takes over the run
  and runs them. The STATE `landed` that this session sends again after the `SESSIONS` of that parent has the line
  `after-landing steps: left to the parent`, and the plan's own steps below it.
- **None is live** → run the steps here, as a run with no parent does. A STATE `landed` that this session sends later,
  to a new parent, has the line `after-landing steps: ran in this session`, and the plan's own steps below it.
- **A `live` of `null`** → no proof of an end: read it again.

**When the branch did not merge**, or the landing stopped before its completion write was pushed, **no step runs**,
plan step or default step. Either the landing was not consented, or it was consented and stopped, per *A stop of the
landing* in [land.md](land.md). A step's authorisation was for a green landing, and this is not one. The report lists
every step with its command, in one of three ways:

- to run by hand after a hand merge;
- to run by hand after the push of a completion write whose push was refused, since no resume runs them;
- left to the resume that lands the plan or completes its landing, in each other case.

The orchestrator runs the steps, never a unit. A step may mutate the machine rather than the tree under
review, and a unit never reaches outside the worktree.

Report each step with its outcome:

- **Ran**. Say what it did in the step's own terms. A step's `notes` can say that a **restarted** session is needed for
  its effect. Report that sentence — this session already loaded what the step replaced.
- **Exited non-zero**. Report the failed step, its exit code and its output verbatim, and stop. The remaining
  steps do **not** run, since a step after a failed one may assume its effect. The report names each step not
  run with its command. Never work around it. A step that refuses is usually a fact about the machine rather
  than a failure of the run. The plan named that step, not a substitute for it. The plan has landed, and its row stays
  `COMPLETE`.

Then end the action log — `end --outcome complete`, or `ready` when the branch was left to land by hand — per
[the action log](action-log.md).
