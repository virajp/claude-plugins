# The run rules

These rules hold on every run. `execute-stages.md` below means
`${CLAUDE_PLUGIN_ROOT}/assets/execute-stages.md`.

## Order and isolation

- **Implement the whole plan**. Implement every entry of the folder's `units` — no
  cherry-picking, no partial delivery.
- **Waves in order, kind decides concurrency**. The order is the `units` list: each
  entry's `wave`, then its `depends_on`. Go wave by wave, a unit only after every unit
  it depends on is done. Within a wave:
  1. Each `review` row runs first, serially, over the committed tree. Every unit it
     covers is in an earlier wave. This comes before anything else is dispatched.
  2. Every `edit` unit is dispatched in one message and awaited.
  3. Each `code` unit runs serially through its pipeline.
  4. The wave review runs.
  5. The unit gate and the wave gate run.

  Reorder only to honor a real dependency the list left implicit. If the derivation
  finds a **cycle or genuine ambiguity**, fall back to the list's **written order** as
  is. If even that is not executable, it is an H8 **question** naming the order to settle,
  per [questions.md](questions.md). Never invent an order.
- **One plan, one worktree**. Per `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`, create a
  dedicated isolated worktree for this plan, with the declared preference *isolate without a
  question*, and lock it. Implement everything there, and **commit each unit autonomously**
  (no consent). The merge happens **only at the landing**, per the plan's `consent`.

## Review

- **The review runs at the `review` row, and only there**. A `code` unit is TDD →
  coverage → commit. Its `review` and `security` stages run when wave order reaches the
  `review` row that covers it.
  - An `execute-engine` agent runs each review engine and writes its log. The
    orchestrator filters each log to the row's range, and hands it to the two reviewers,
    dispatched concurrently.
  - A row that covers `edit` units alone runs the security engine and reviewer only.
  - Each round after the first reviews the previous round's fix commits alone.
  - Both findings sets merge into one loop-back to the units whose commits the findings
    fall on, by kind, before the row is done. Never run a separate round per reviewer.
  - The loop, its scope, the commit-based unit map and the one rule for an uncovered
    unit's file are [review-unit.md](review-unit.md), the authority every other passage
    cites.
  - An `edit` unit has no stage of its own: its report and the wave review are its whole
    pipeline.
- **The shared stage rules** in `execute-stages.md` hold throughout.
  - The ones marked *every unit* reach an `edit` unit and the wave review too. They are model
    enforcement through `pipeline.models`, the pipeline knobs, terse subagent output,
    loop on findings, and the convergence guard, the test for a stalled round.
  - An `edit` unit's or the wave reviewer's dispatch honours an override of its tier the
    same way, and states the downgrade.
  - The ones marked *`code` units with `covers`* never fire on a plan without one.
- **Always fix every security finding**. At a `review` row, security findings gate the
  row. Loop back to the owning unit's coder until security review is clean. Fix each one,
  whatever its category; a security finding is **never** deferred or left as a small gap. Only
  the user can accept one, as the answer to H7.
- **Always fix every breaking-API finding**. At a `review` row, a `[breaking-api]` finding
  comes from the review stage. It is a code change that would break a **released** API contract
  under `docs/blueprint/apis/released/`. It gates exactly like a security finding: loop
  back to the owning unit's coder until the `API COMPAT:` line reads clean. It is never
  deferred or left as a small gap, and never configurable off. Only the user can accept one,
  as the answer to H7.
- **Review findings: rounds until only small gaps are left**. One rule holds for every review
  loop of a run — a `review` row's, a late re-run's, the wave review's, the contract
  review's, the acceptance and the UX stage's: *The review loop* and *A stalled loop* in
  `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`. There is no limit on the rounds.
  - A stalled round makes the next fix a fresh attempt. After three of them, the run asks
    about each gap that still blocks, per [questions.md](questions.md). Other units continue
    meanwhile.
  - The question's diagnosis is the loop, which failed to settle. The contract is not the
    suspect and must not be named as one; reconciliation looks at the loop first.
  - An unanswered H7 leaves an open entry that is at least `high`, so the run does not land,
    and its resume asks the question.

## Gaps

- **A run takes no assumption**. A blueprint or plan hole, not a code finding, is a question
  to the user, per [questions.md](questions.md). The answer goes into the folder's `decisions`.
  The folder's `gaps` list, per [the plan files](plan-files.md), is the one place a run's
  gaps go.
  - A unit's `QUESTION` lines, and an old `GAP:` or `UNRESOLVED:` line, are asked, never
    recorded as an assumption.
  - An *isolated block* means that the unit cannot proceed without a human decision, but other
    units can: an unanswered question, or a stop answer. Skip that unit **and its dependents**,
    document, and continue, per [blocking and resume](blocking.md).
- **Every gap entry carries its category**. Its `severity` is `critical`, `high`, `medium` or
  `small`, by *The categories* in `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`. A review
  finding keeps the category the reviewer gave. The orchestrator gives any other entry its
  category, with the floors of that section.
- **Every gap entry carries its state**. Each entry of `gaps` has a `state`, `open`, `closed`
  or `accepted`. A `closed` entry's `text` reads `<what the plan left open> · <how it was settled>`.
  - An entry is `closed` only when the run settled it with no ruling owed. Examples:
    - an Owns widened under the plan's Goal and the fix applied;
    - a finding a later round resolved;
    - a citation corrected.

    Its `text` ends with how.
  - Everything that still wants a person is `open`. A run writes four kinds: an unanswered
    question, its `text` starting `QUESTION Q<n>: `, and a stop answer, its `text` starting
    `STOPPED: `, per [questions.md](questions.md); a recorded fact of the run — no harness,
    no capture, a coverage short of target — which stays an `open` `medium` gap in
    its usual text form and is not asked; and each small gap that a loop leaves.
  - The entry of a dead agent and a `STOPPED: ` entry close when the work they name passes on a
    resume: the unit or the stage is green, or the gate of the wave is.
  - An `accepted` entry is one the user accepted, per *Accepting a gap* in `gap-severity.md`. It
    is not open: it blocks nothing and is not counted.
  - Only the `open` entries are the gap list: the count, the archive rule and the
    reconciliation read them alone.
  - A person who later rules on an entry sets its `state` to `closed`, and ends its `text`
    with the ruling.
- **The backlog is never edited here**. The backlog project has one writer, `/vwf:backlog`.
  This command only calls it at the landing: `done` with the plan's `backlog` ids, `partial`
  with its `backlog_pieces` ids. No unit, subagent or reconcile pass touches the project.

## Git, gates, commits

- **All git through `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`**, by *The two paths* there. A
  read-only git command, such as `git log` or `git diff`, needs neither path. A git command that
  writes goes through one of them, except these:
  - The claim and completion writes of the index row. They use the `git:land:*` tasks, per *A write
    to a core branch* there and
    `${CLAUDE_PLUGIN_ROOT}/skills/plan-management/references/plan-index.md`, around the
    `plan-management` verb that makes the edit.
  - The staging discipline below, whose `git add` and `git reset` are the plain commands
    that keep one unit's commit to its own Owns.
  - The lock and the unlock of the run's worktree, per *The lock* there. The unlock and the removal
    come after the completion write, never before it. Also the unlock of the worktree of a dead plan
    whose completion this run wrote, right after that write, per *A dead lock* in
    [sessions.md](sessions.md).
  - `git merge` and its `--abort`, which settle a conflict of an update in [update.md](update.md).

  On each mid-run call, declare *isolate without a question*, *commit only* and *the caller updates
  the work branch itself*. Without them, the question after a commit fires on every unit commit and
  stalls the run.
- **Each value in a command**. A branch name, a `ref`, a path or a message from a config value, the plan
  folder or the output of a task follows *Values in a command* in `git-rules.md`: checked before its first
  use, and in single quotes, never bare. This holds for every command of these files, for each call of a
  vwf script, and for each command printed for the user. Free text in a `log.mjs` argument follows *The
  calls* in [action-log.md](action-log.md), and in a `plan.mjs` value *Reads and writes* in
  [plan-files.md](plan-files.md).
- **The push of the run branch**. The landing model of the integration branch decides, per *Commit*
  in `git-rules.md`. Under `pr`, the branch is pushed when it is made and after each commit; a push
  that fails is a warning. Under `direct-merge` or `direct-commit`, it stays local until the landing.
  The run never merges it before the landing.
- **The three gate tiers, each line once.**
  - The **unit gate**, `gates.unit`, runs before every commit the orchestrator makes on a
    unit's behalf: a unit's own commit and each fix commit. It never runs while another unit
    is still editing, so in a wave of `edit` units it runs after every report is in.
  - The **wave gate**, `gates.wave`, runs after each wave.
  - The **plan gate**, `gates.plan`, runs once, over the finished tree.
  - Each line runs **once** at each of those points, through the action log's `log.mjs run`
    wrapper, which times it and keeps its exit code.
  - A red unit gate line is that unit's failure, handled as [waves.md](waves.md) step 5
    handles a red gate line.
  - An empty `gates.unit` runs no unit gate. An empty `gates.plan` runs every wave gate line
    once more in its place.
- **One commit per unit, staged to its Owns**. Commit every green unit, of either kind, on
  its own, in wave order. Its Owns is its `owns` list in `index.json`.
  1. Stage exactly that unit's Owns: `git add -- '<owned path>' …`, with every owned path,
     which stages a deletion as readily as an edit.
  2. Read `git diff --cached --stat`. For any path outside that unit's Owns, run
     `git reset -q HEAD -- '<path>'` before committing. A path another unit staged is that
     unit's, and rides its own commit.
  3. Commit with the unit file's commit line, per *Commit* in `git-rules.md`.
  4. `set` the short hash into `units.<id>.commit`.

  The record of an accepted gap is in no unit's Owns. Like the plan folder, it rides the next
  commit the orchestrator makes on the run branch, per *An accepted record* in
  [reconcile.md](reconcile.md), so step 1 also stages it and step 2 does not reset it. This holds
  only for a record that passes *A record of the run branch* in [waves.md](waves.md), tested
  before each such commit, and for the removal or restoration of a record that is *repaired*
  there, while `HEAD` still has the failed version. Any other `-accepted.md` file outside the
  unit's Owns is not staged, and step 2 resets it.

  Commits are free: they make a later failure roll back to the last green unit, not discard
  the run. An Owns the orchestrator widens at run time is one `set` of
  `units.<id>.owns '<the whole widened list>' --json`, recorded as a `closed` gap naming the
  finding that caused it.

## Memory and the record

- **Memory through `docs/memory/`**. Follow `${CLAUDE_PLUGIN_ROOT}/assets/memory.md`.
  - For a **`code` unit**, **recall per unit**, before dispatching the coder, not only before
    the first unit. Read the files of `docs/memory/decisions/`, `docs/memory/problems/` and
    `docs/memory/gaps/` whose slug or title matches that unit's slice, newest first, at most ten.
    Skip a gaps file whose name ends in `-accepted`, unless its text holds the user's contrary
    decision with no later acceptance: that gap is open. Pass the hits to the coder.
  - **Persist incrementally**: write each unit's durable decisions as `docs/memory/decisions/`
    files as it lands. Write them inside the run's worktree, so they land with the merge. When
    the target member's `type` is `sibling`, write them in the base checkout as the second
    working tree, as Reconcile writes its stamps, per the run exception in `memory.md`. Leave them unstaged
    until the Reconcile commit carries them.
  - A run writes one record in `docs/memory/gaps/`: that of a gap the user accepted. It writes no
    other record and files no finding.
  - An **`edit` unit** takes neither: its ruling is in its file, and its `DECIDED:` lines ride
    its report and the final report.
- **The record, for every plan**. Set the unit's fields in `index.json`: `status`, `rounds`, and `commit` once it has one.
  Set them as each *node* returns for a `code` unit or a `review` row. Set them as each *report*
  returns for an `edit` unit too, not only at reconcile. Follow each with its
  `log.mjs event row` per [the plan files](plan-files.md), its `detail` the node's outcome.
  - The unit fields, the `gaps` list, the `stages` and `git log` are the run record. A
    resumed run reads it after a pause, **and** the final report renders it. A field left unset
    under context pressure is work a resumed run repeats, and a result the report cannot vouch
    for.
  - The execute subagents return their findings and questions in their report blocks. The
    orchestrator asks each question per [questions.md](questions.md), records each answer in
    `index.json`, and hands each finding back, as its lines, to the unit a fix loop-back
    re-dispatches.

## What does not stop the run

The plan is approved and every ruling it could carry is in the folder. The run does **not** pause to:

- re-ask a ruling, or confirm a unit's scope;
- report progress between units or waves;
- ask whether to continue after a green gate, or ask before a commit;
- ask before the claim or the landing row;
- ask about a missing LSP server;
- ask about a point the folder or the rules settle — the run asks only where the plan is silent,
  per [questions.md](questions.md).

A unit's open point is asked, and the run continues meanwhile: the unit ends its turn with its
`QUESTION` lines, the orchestrator asks the user one question at a time, records the answer in the
folder, and resumes the unit. No gate and no commit runs while a question of the wave is open. The
run asks only per [questions.md](questions.md).

It stops at the Pause Conditions and at the final report, nowhere else. An inherited red preflight,
a merge conflict and a resource cap are among those conditions. Each stop is a report with its
resume command. Record everything else in the folder's `index.json` and the action log.

## What this skill never does

The reason for each is on its line, and the correct action follows the semicolon.

- Read a unit's owned files itself, or do a unit's work inline because it looks small; dispatch the
  unit.
- Dispatch a wave whose predecessor is not green or explicitly skipped; wait for it, or skip it per
  the rules.
- Give an agent a `name` outside a `teams` wave; a `name` makes a teammate when agent teams are on, and a
  teammate cannot start named agents. Start its `description` with its id.
- Run two `code` units' pipelines at once, or a `review` row beside a `code` unit's pipeline; run
  them serially. Never run an engine anywhere but at a `review` row. Never infer a `review` row the folder's
  `units` does not write; report it.
- Bump a version, ever; the landing records a release level, and a release step a person runs bumps
  it.
- Run a generator outside the gates unit; leave it to that unit. A consented after-landing step is
  the one exception, and it is the orchestrator's because it may write outside the worktree.
- Lower, clear or unset a release level in `.config/bootstrap/releases.toml`, read or write that file
  but through `bootstrap config`, or set a level anywhere but the release-levels write on a merged
  landing; raise it there alone.
- Take an assumption where the folder is silent; ask per [questions.md](questions.md). The session
  question is asked before the run starts, and the landing question of a plan session at its landing.
- Write a lock file with Write, Edit, `sed` or a script, or let a unit do it. A lock file is the
  file a package manager or a toolchain manager writes to pin what it resolved. A lock file changes only as the
  output of the CLI that owns it, per the unit contract in
  `${CLAUDE_PLUGIN_ROOT}/assets/templates/plan-folder.md`. A gate fix or a landing that needs a new
  lock file runs that CLI.
- Run an after-landing step on a landing that was not green, or merge past the integration branch;
  list the step with its command, per [after-landing.md](after-landing.md).
- Edit `docs/plans/index.json` or a folder's `status` itself; every such edit is a `plan-management`
  verb. The index one and the claim's `run` edit happen only in the main checkout. Never edit a row
  but its own plan's, and the sweep the landing's `complete` applies.
- Edit or remove a line of the action log; it is append-only, and a resume appends a new `run.start`,
  which supersedes the earlier run.
- Rewrite a folder's `index.json` whole, or edit it with anything but one `plan.mjs set` or `append`
  per change.
- Call `plan.mjs rewave`, or renumber a folder's waves any other way; waves are the planner's.
- Take a `RUNNING` row, however stale, or invoke `unclaim`; the person's own
  `plan-management unclaim <folder>` request, once its worktree is gone, is the only release.
- Edit the backlog itself, or let a unit do it; `/vwf:backlog` owns the project. The landing calls
  it, `done` for `backlog` and `partial` for `backlog_pieces`.
- Edit a blueprint doc beyond the `implementation:` stamp, or run a blueprint-bound step on a plan
  without `covers`; stamp only, and skip the step.
- Run a gate that `gates.unit`, `gates.wave`, `gates.plan` or `gates.keeps` do not name, or skip one
  they do. Run each named line once, and never twice at one point. `gates.keeps` entries run as
  [reconcile.md](reconcile.md) says.
- Pick up an item from *Out of scope* or *Parked*, however adjacent; leave it to a later plan.
- Run on a repo or a folder in the old plan format, or migrate one itself; print the migration
  message.
- Report the run from recollection when the folder's `index.json` can be read; render it from the
  record.
