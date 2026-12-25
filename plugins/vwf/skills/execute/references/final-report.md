# The final report

Before landing, **render the report from the record**: the folder's `index.json` (`units`,
`gaps`, `stages`, `release_levels`), the branch's `git log` and the action log. Do not render
from memory. By now the run may have spanned dozens of dispatches, a compaction, or a
resource-cap handoff. The record is the account that survived all three intact. Read
`plan.mjs get <folder>/index.json` back and present:

- every unit with its `status`, `rounds`, `model`, `commit`, and any `skipped` or `failed`
  reason. Read round counts **from the fields**, and never recall them. For a `review` row, also:
  - every node beneath it with its round and outcome, from the action log's `review.round` and
    `row` events;
  - the units its findings re-dispatched;
  - each late re-run's rounds beside the main loop's, per [review-unit.md](review-unit.md)
- every `decisions` entry the run appended from an answer, with its question id, the question and the
  answer, per [questions.md](questions.md)
- every `open` entry of `gaps`, by category, the highest first, with the count for each category:
  each unanswered question (`QUESTION Q<n>: `) and each stop answer (`STOPPED: `), with the resume
  command that asks it again; and each recorded fact of the run — no harness, no capture, a coverage
  short of target — listed as a fact, with no resume command, per [the run rules](rules.md); and
  each small gap a loop left. Include every Owns the orchestrator widened at run time, a `closed`
  entry, with the finding that caused it
- every `accepted` entry of `gaps`, with its category, the user's reason and its record. Name each acceptance criterion
  that counts as passed because it was accepted
- for a `sibling` member, each `-accepted.md` of the base checkout that fails *A record of the run branch* in
  [waves.md](waves.md), found by running that test again now, as a file the run did not pass, stage or change
- each review loop that stalled, with its fresh attempts and the answer each question of it was given
- **model downgrades**, named on the nodes that ran under them
- the unit gate, wave gate, plan gate and orchestrator gate results
- the release levels recorded: the folder's `release_levels` entries, and, once the landing has
  written them, each key it raised in `.config/bootstrap/releases.toml` through `bootstrap config`,
  from and to, and each key it moved, as *moved from `.config/releases.yaml`: `<key>` `<level>`*.
  For a folder whose `release_levels` is `[]`, the one line *old-shape folder — no release levels
  recorded*. When a `bootstrap config` call failed after the merge, what was not written: the exact
  `config set` lines, and the resume command that writes them, per *The release-levels write* in [land.md](land.md)
- for a plan with no `code` unit, each `lsp-check` event of the action log after its last `run.start`, its
  `subject`, `message` and `remedy`, all three on every event, a value that starts with `--` carrying a
  leading space: a server `code:lsp:check` could not resolve, or the check that could not run. An earlier
  start's events are not listed, so a server fixed before the latest start leaves the report
- for an earlier plan of a request with several plans, whose docs unit's `owns` holds the `docs-owed.md` of its own folder:
  the path of that `docs-owed.md`, and the plan that corrects it. That plan is the `APPROVED` or `RUNNING` row of the base
  repo's `docs/plans/index.json`, at the integration branch's tip, whose `requires` names this folder and whose docs unit's
  `owns` holds `docs/plans/**/<this folder's name>/docs-owed.md`. With no such row, say that no plan corrects the list yet
- the execution mode the run used, from the action log's `execution` event, and the reason when it fell
  back from what the plan recorded
- the worktree path, and whether it is still locked, with the command `git worktree unlock '<path>'` when the run does
  not merge, or when the push of its completion write was refused, the path per *Values in a command* in
  `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`
- the updates between waves and at the landing that moved or failed, from the action log's `update` and `update.result` events, and, by
  name, the last update of the run when it failed, per [update.md](update.md)
- each `warning` of a push that failed or of a removal that was refused
- once the cleanup has run, one line for each item it removed, and one for each item it kept or failed on, with the
  reason, per *Cleanup* in `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`
- the action log's path, the folder's `run.log`, and its `log.mjs summary`. The summary reports each run
  of the plan (one `run.start` to the next, the pause between them not counted) and the totals. The
  totals are the phases, the agents and the parallel factor, the gates by tier
- each after-landing step and its outcome, once After landing has run, or *left to the parent*, or *left to a new
  parent* with its command, per [after-landing.md](after-landing.md)
- when the completion write is on the local integration branch and its push was refused: the push command, then each
  after-landing step with its command, plan step and default step, as *to run by hand after the push*, and the removal
  of the worktree, per *The completion write* in [land.md](land.md). This report has no resume command, because
  `start.mjs` refuses a plan whose row reads `COMPLETE`
- the work done for a dead run, per *A dead lock* in [sessions.md](sessions.md): the merge aborted, the completion
  written, and each of its after-landing steps as *not proved*
- on a landing that stopped after the status commit, each backlog id that is already closed, per [land.md](land.md)
- each decision passed to another plan of the run, and each one taken from another plan

With `covers`, also:

- **coverage** against the configured target
- the **acceptance** (per-criterion pass or fail) and **ux** (findings + a11y) results, each from its
  `stages` entry, or its `skipped` entry's `why`
- **the implementation stamps written**: each `covers` doc and the state it was set to, with why anything
  is short of `complete`
- **the consolidated gap list**: the `open` entries of the folder's `gaps`, plus one line counting the
  `closed` and the `accepted` ones. Mark which came from a loop that stalled: there the loop is the
  suspect, not the contract

Fall back to `git log` and the action log only when the folder cannot be read. Say so plainly, and mark the
report **reconstructed**. The reader needs to know whether it is a record or a recollection. A reconstructed
report is a valid thing to land on; an undisclosed one is not.

If any unit is `skipped`, `failed` or `unresolved`, this report is the block notice, and the run stops here
with the status set to `BLOCKED`.
