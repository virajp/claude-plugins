---
title: "Change something the blueprint does not describe"
description: "Plan and run work with no blueprint slice behind it — tooling, CI, docs, a refactor — without inventing a flow to hang it on."
order: 4
---

Not everything you change is a product behavior. The release notes are pasted by
hand and should come from CI. A docs tree has drifted. Two packages should share
a lint config. A module wants restructuring without moving a single behavior.
None of that is a flow, none of it belongs in `docs/blueprint/`, and pushing it
through `/vwf:plan` would mean inventing a slice to hang it on.

That work has its own planner:
**[`/vwf:change-plan`](../../plugins/vwf.md#vwfchange-plan)** writes a plan
folder and queues it in `docs/plans/index.json`, and the one executor,
**[`/vwf:execute`](../../plugins/vwf.md#vwfexecute)**, runs it in a fresh
context, asking you only what the plan missed and what to do about a gap that
still blocks after three fresh attempts — by name, `next` to take the queue's
pick, or `all` to run every plan that can start, each in its own session, at the
same time. The planner sits beside the chain rather than in it, and reads
neither the blueprint nor the architecture registry; the executor reads the
blueprint only for a plan that covers a slice. The folder it writes and the
index it queues in are the same ones `/vwf:plan` uses; what differs is what runs
over a unit.

The worked example picks up **Relay**, the team task manager from
[start a product from an empty repo](../greenfield/single-repo.md), some months
after its first deploy. Relay ships from a tag, and its release notes are
assembled by hand every time. The change: generate them in CI from the merged
pull requests, and delete the hand-written step from the contributing guide.

Mechanics — the folder format, the halt conditions, what each status means —
live in the [vwf plugin manual](../../plugins/vwf.md). This guide covers the
journey and the decisions.

## Is it a slice or a change?

One question decides it: **does the blueprint say anything about this?**

- A flow, an entity, an API operation, a screen — something a user or an
  integrator experiences — is a **slice**. It goes to `/vwf:blueprint` first if
  the contract does not describe it yet, then
  [`/vwf:plan`](../../plugins/vwf.md#vwfplan) →
  [`/vwf:execute`](../../plugins/vwf.md#vwfexecute), with TDD, a coverage gate
  and an implementation stamp.
- Everything else — the toolchain, CI, the gates, the docs, a refactor that
  moves no behavior, a tree the blueprint never modelled — is a **change**.

When it is genuinely both — a CI change that also alters an API's published
version, say — plan the slice and let the change ride along in its cycle plan;
both pairs write the same folder shape, so nothing is lost by folding it in. Two
folders for one landing is how you get two merge conflicts.

You do not always have to make that call yourself.
[`/vwf:feedback`](../../plugins/vwf.md#vwffeedback) asks the same question of
every report it takes, and one of its eight classes is *not a blueprint gap* —
which hands the report here, verbatim, with the reason it was ruled outside the
blueprint. So a production report about tooling or docs reaches `change-plan`
without ever being forced into a flow it does not fit.

## The journey

### 1. Ask for the plan, not the change

```text
/vwf:change-plan "generate the release notes in CI instead of by hand"
```

The first thing it does is **read before it asks**. It looks through
`docs/memory/decisions/`, the last archived plan that touched the same tree, the
base repo's [backlog project](../../plugins/vwf.md#vwfbacklog) through
`/vwf:backlog list` if the product keeps one — the request is often an item
already on it. Each id it covers goes into the plan's `source` list, and the
plan finishes the item unless the request names one part of it: a finishing id
goes into `backlog`, a piece id into `backlog_pieces`, with what remains written
as a `- Bnn: <piece>` line under *Parked*. A landed plan's gaps close first:
when a plan index row has an open critical, high or medium
[gap](../../plugins/vwf.md#the-categories-of-a-gap) and the request does not
take those gaps, the planner stops here and prints the command that plans them.
Only small gaps give one line, and planning continues. A request that takes them
names that folder in `gaps_of`, and the hand-off sets its `open` count and the
four category counts to `0` and adds this plan to `gaps.moved_to`; when `gh`
cannot reach the project the recall says so and reads nothing — and
`docs/memory/gaps/`, reading only the files whose names match the request. This
matters more than it sounds: Relay's release-notes request turns out to be
sitting in the *Parked* list of the plan that set up its CI six weeks earlier,
together with the reason it was deferred. That is a fact the interview now does
not have to re-derive, and a decision it will not accidentally reverse in
silence.

Then it surveys — concurrent `Explore` subagents that return `file:line`
conclusions rather than file contents, so the session stays small enough to hold
a conversation afterwards.

Two of those reads exist because earlier runs got them wrong. It reads your
repo's **commit convention**, so every unit's commit line already uses a type
your commit-message hook accepts rather than one that has to be swapped at the
last moment. And when the request **retires or renames** something — Relay's
hand-written release-notes step is exactly that — it greps that name across
every tree you have, and every hit gets an owner in the unit map before you are
shown the plan. (In an earlier plan of several, a hit in a document needs none:
its docs unit lists it for the last plan.) A hit with no owner is what becomes a
stray doc edit halfway through the run.

If your request is really several things, it says so **before** refining any of
them, and states one folder per piece with an order — planned one after another
in the same session, each piece going straight back to the interview for the
next, with no launch line until the last. The last piece, one for each repo, has
the others as parents, corrects the documents for all of them and holds the
edits they have in common ([Several plans from one
request](../../plugins/vwf.md#several-plans-from-one-request)). Relay's is: the
CI change first, the contributing-guide cleanup inside it, and "switch the whole
repo to a different task runner" — which you mentioned in passing — parked, not
absorbed.

### 2. Answer one question at a time

The interview is one decision per turn, never batched, and it asks only what has
more than one reasonable answer given the repo. Where there is a real choice it
puts two or three approaches in front of you with their trade-offs and a
recommendation, and records the one you pick **with the alternative it
rejected** — which is what stops the next plan re-opening the same argument.

Many items are not asked at all. Each is a default you ruled on once, stated in
the plan and shown at the approval gate, where you change it with *revise*: the
wave order, `opus` on every unit, the `teams` execution mode, the gates below,
landing on green without a prompt, and each after-landing step the survey
proposes. When a unit needs a new package, the planner first runs
`/stackgen:stackgen-reputation` over it and shows the verdict, then asks.

Three things matter most to the run later; all three are stated rather than
asked:

- **The three gates.** The exact commands the run must pass, proposed from your
  repo's own task list and the harness capabilities whose tasks exist, in three
  tiers: the **unit
  gate** runs once before each unit's commit, the **wave gate** once after every
  wave, and the **plan gate** once over the finished tree. When your repo has
  them, the plan states `code:format --all`, `code:lint --all` and
  `code:precommit`, in that order, so the cheap check runs most often and the
  full hook pass runs once, over every file. The unit and wave lines take
  `--all`: without it, `code:format` and `code:lint` examine only the
  uncommitted files, and the wave gate runs on a clean worktree, where that set
  is empty. Relay's wave gate is its lint task and the workflow
  linter, and its plan gate adds its test task. `/vwf:execute` runs **what is
  written and nothing it infers** — a check you leave out is a check the run
  will not do, however obvious it looks in the tree. It also runs the unit gate
  and the wave gate once **before** the first wave, so every line in them has to
  be green on the untouched branch — which means a check that can only pass once
  one of the units has landed does not belong there. That one goes in the unit's
  own verification. If the repo has no task runner and no stamp, the answer is
  `none`, and the plan says plainly that the wave review is then the only gate.
- **The after-landing steps.** What happens once the branch is in. Each step
  the survey proposes is recorded `run`; only a step the survey cannot decide is
  asked, and recorded `run` or dropped. A `run` step runs on a green landing
  without a prompt — approving the plan is the consent. A step you want to check
  first
  is dropped, and you run it by hand later; the run never stops to ask. No step
  ever ships a release, and a command your `.config/vwf.yaml` already lists
  under `after_landing:` is not proposed, since it runs after every landing. An
  empty list is a perfectly good answer.
- **The release levels.** Per project the change touches, the planner derives
  how far the version must move — `MAJOR` when it breaks users, `MINOR` for new
  behaviour, `PATCH` for a fix, `NONE` when no user sees it — with a one-line
  reason, and shows it at the approval gate, where you change a level you
  disagree with. Relay's is `NONE` — CI plumbing, no user-visible change. In a
  request with several plans, an earlier plan writes `NONE` with a reason that
  starts with `owed: <level>`, and the last plan writes the highest level of
  each project.

A level is a record, not a release. No unit bumps a version; at landing the run
raises each project's key in `.config/bootstrap/releases.toml` through
`bootstrap config set` — the highest level wins — and the release itself is
always a later hand step, `/release` or your repo's own.

Two consent keys are written without a question: `consent.merge` is `true`, so
a green run lands without a prompt, and **End an `all` run after landing** is
always `false`, since a `/vwf:execute all` run is meant to run every plan.

### 3. Approve the shape

Nothing has been written to disk yet. The plan is presented as a shape first, in
one message, with no question per section: the goal and any standing decision it
reverses, the assumed-decisions table, the unit map with each unit's owned
paths, every new third-party dependency any unit would add, the gates, the
parents of the plan with the reason for each, the consent block, the release
levels and the parked list.

Read the **unit map** and the **decisions table** properly; they are the review
surface. A unit is one subagent with one commit and no memory of this
conversation, so anything you would have to explain in person has to be in its
file. Units in the same wave own disjoint paths — that is the rule that lets
them run concurrently without fighting over a file. Every unit sits in wave 1
unless the map names a reason for it to wait — it edits a path an earlier unit
creates or moves, or its verification needs an earlier unit's output. A later
wave with no reason is a serial step the run pays for, so question it here.

Then: **approve**, **revise** or **abandon**. *Revise* names the section or the
stated default to change. Abandoning leaves nothing on disk
except a one-line note the next attempt can recall. Approving writes
`docs/plans/2026-09-08-ci-release-notes/` — an `index.json` holding every
structured fact (the units, the rulings, the gates, the consent, the release
levels), an `index.md` holding the prose, and one file per unit.

Expect a few more questions before the run. A fresh reviewer reads the written
folder against the tree and lists the cases the rulings leave open — an input no
ruling handles, two rulings that disagree, a passage the change makes untrue in
a file no unit owns (save a passage of a document in an earlier plan of
several). `change-plan` asks you each critical, high and medium one, one at a
time, and writes your answer into the folder. It settles the small ones itself
and lists them at the hand-off. The rounds continue until only small gaps or
none are left; after three rounds in a row with no reduction, it asks you once
whether to continue or to accept what is open. Each answer here is a question
the run does not ask you later.

Then it finishes the hand-off for you. A row for the plan is appended to
`docs/plans/index.json` — the queue every plan of either kind sits in, this one
with `kind` `change` — reading `APPROVED`, with the names of its **parents**:
the plans that must land first. A chain runs in order because each plan waits
for its parents. The planner also makes each waiting or running plan that [owns
the same path](../../plugins/vwf.md#two-plans-that-own-the-same-path) a parent,
and says so in one line. Any backlog item the plan covers, finished or a piece,
is marked `planned` with this folder added to its `Planned in:` list — an edit
to the project on the forge, nothing in the tree — and the folder and the index
**land on the integration branch**: never a direct commit, but a worktree and a
local branch of their own, one commit there, landed with bootstrap's
`git:land:*` tasks and pushed, then removed (a pull request instead, when the
integration branch's landing is `pr`). That is not housekeeping: the next step
runs in a worktree cut from the integration branch, and it can only see a folder
that is already committed there. Only then does it **check that nothing is left
to plan**: [`/vwf:backlog unplanned`](../../plugins/vwf.md#vwfbacklog) at the
highest priority among the plan's backlog ids — or, with none, the highest
priority any open item carries — plus any piece of your request not yet planned.
When it lists something, it prints the unplanned items and the planner command
for the next one, then the launch line, so you can copy either. When it lists
nothing, or the backlog cannot be read (one line says so), it prints the launch
line alone.

It does not start executing, and that is deliberate.

### 4. Run it in a fresh session

Once the launch line is printed, open a new session, `/clear` or a new window,
and paste it:

```text
/vwf:execute docs/plans/2026-09-08-ci-release-notes
```

or, when you would rather the queue decide:

```text
/vwf:execute next
```

`next` reads that index — every row, cycle plan and change plan alike — and
takes the oldest `APPROVED` row whose parents are all satisfied, tells you which
it took, and runs it as if you had named it. When nothing can start, it prints
each waiting plan with the parents that hold it. With Relay's one plan in the
queue the two lines do the same thing; with several, `next` is how a chain runs
in order without you typing each folder.

To run the whole queue in one go:

```text
/vwf:execute all
```

`all` starts one full session for each plan that can start, at the same time,
and your session becomes the **parent** of the run. Each plan has its own
worktree and branch and lands by itself, one landing at a time. A plan that
needs another starts when that one has landed. If a plan stops, the others go on
and land; only the plans that need the stopped one wait. At the end the parent
runs each after-landing step **once** and prints one table, a row for each
session, with the command that continues each plan that did not land.

The parent asks you the questions of all sessions, one at a time, and sends each
answer back; you can also open a session and answer there. Some things only the
plan session can ask: whether to land a plan that is recorded not to merge, for
example. The details are in [Run all plans in
parallel](../../plugins/vwf.md#run-all-plans-in-parallel), and the [progress
pane](../../plugins/vwf.md#the-progress-pane) of the parent shows the plans as a
graph.

The fresh context is the whole point: the planning session's context was a
survey and an interview, and none of it should ride along into the run. Under
`all`, each session it starts is that fresh context, and your session keeps only
the results. For the same reason, when the model starts the skill itself rather
than you typing it, it first asks (not in a session that `all` started) whether
to start a new session or continue in the current one — only you can promise a
clean window.

It refuses a folder that is not committed on the integration branch, which after
a normal approval it always is. If you wrote or moved one by hand, land it
first with bootstrap's
[`git:land:*` tasks](../../plugins/vwf.md#git-work) — or re-run
`/vwf:change-plan` on
it — then re-launch. It also
stops, before it changes anything, on a repo still in the old markdown plan
format — a `docs/plans/index.md` — and points you to the
[migration guide](https://github.com/virajp/claude-plugins/blob/main/docs/plans/migrate.md);
migrate, then re-run the same command.

Its whole start is one script call in your main checkout, `start.mjs`: it
resolves the plan, runs the start checks — the blocking checks `/vwf:doctor`
runs too, without the audit, the drift checks or the doctor skill — and claims
it. A blocking finding stops the run there, before it has claimed anything, so
the fix and a re-launch need no clean-up. A degraded finding — a project no
bootstrap language tool links, say — never stops it and is never asked about.
Then it **claims the plan**: the row in `docs/plans/index.json` is set to
`RUNNING`, and the folder's `run` to the worktree and [action
log](../../plugins/vwf.md#the-action-log) paths the run will use, in one commit
landed on the integration branch before any worktree exists — through its own
short-lived worktree and branch, landed with bootstrap's `git:land:*` tasks,
never a direct commit. When the integration branch's landing is `pr`, a pull
request opens instead, and the session waits for it to merge before it goes on;
a landing the task's hook pass refuses stops the run. Your main checkout's
uncommitted changes stay uncommitted and are never part of the merge. In a repo
with no remote, nothing is pushed. That landed row is what makes a second
session safe: another `/vwf:execute next` at the same time sees the row taken
and picks something else, and if two sessions race for the same row, the one
that lands second finds that it no longer reads `APPROVED`, and picks again —
or, for a named folder, stops and tells you another session has it. When only
another row changed, the claim is made again. A second `all` is refused while
the parent of the first one lives. A `RUNNING` row is never taken over, however
long it has sat there, with one exception: an `all` that takes over its own
earlier run asks you once whether to resume the plans whose session is gone. If
the session that claimed it is gone, ask the session to unclaim it — its
worktree must be gone first — and the plan is runnable again.

From there it needs you only for what the plan missed, and for a gap that still
blocks after three fresh attempts, so stay near it. It creates one worktree,
runs the plan's unit gate and wave gate once as a preflight (a red line here is
the branch's problem, not the plan's, and it says so rather than fixing it),
then works wave by wave: every unit in a wave — all `edit` units, in a change
plan — dispatched at once as its own subagent, a reviewer over the wave's diff,
in rounds that continue until only small gaps or none are left, the unit gate
for each unit and the wave gate, each line once, and one commit per green unit.
Before the next wave it [merges the core branch](../../plugins/vwf.md#git-work)
into its worktree, so a long run stays current; a conflict it cannot settle is
put to you as a question. The plan gate runs once, at the end, and again at the
landing when the update there moved something. Each of those commits stages only
what that unit owns, and unstages anything else that reached the index first, so
one unit's work never rides another's commit. The loop has one exception: a docs
finding in a file no unit owns has nowhere to loop back to, so it goes to the
docs unit, which is given that passage to own for the rest of the run, and you
see it in the report as a closed gap naming the widening. (In an earlier plan of
several, it becomes one line of `docs-owed.md` instead.) When a round brings no
reduction, a fresh agent makes the next fix. After three such attempts you are
asked about each gap that still blocks: [fix it in a direction, or accept
it](../../plugins/vwf.md#the-stalled-loop). The last two units are fixed — a
docs unit that runs [`/vwf:docs-sync`](../../plugins/vwf.md#vwfdocs-sync) over
the branch delta (in an earlier plan of several it only surveys, edits no
document and writes `docs-owed.md`), and a gates unit, which runs the generators
and the full gate and bumps nothing. Relay's docs unit is what actually deletes
the hand-written step from the contributing guide.

The orchestrator never reads a unit's files itself, so a long run costs you the
size of the reports, not the size of the diff.

When a unit or a reviewer meets something the plan does not settle, the run asks
you rather than guessing: one question at a time, its options with their
consequences, the recommendation first, and the line of the plan that leaves it
open. Your answer becomes a new entry in the folder's `decisions`, and the unit
resumes with it; the progress pane reads *waiting for your answer* meanwhile. A
headless run, with no one to answer, records each question as an open gap and
stops at the report; the next `/vwf:execute <folder>` asks them first.

### 5. Read the report

The final report is rendered from the run state in the folder's `index.json`
rather than from memory — by then the run may have spanned dozens of dispatches.
It gives you every unit with its outcome and commit, every question the run
asked you with the answer it recorded, every gap still open, by category, the
highest first — a small gap that a review left, a recorded fact of the run such
as a coverage short of target, a question no one could answer, or a `STOPPED:`
answer — each gap you accepted, with its record, each review loop that stalled,
every unit whose owned paths the run widened, with the finding that widened them
(read these), the gate results, the updates from the core branch that moved or
failed, and the worktree path.

If everything is green it marks every backlog item the plan finishes `done` and
every item it landed a piece of `Partially done` — the item stays open, with a
line recording which plan landed on it — archives the folder to
`docs/plans/archived/` (a landing with a gap still open leaves the folder live
instead, to be archived when you ask and each open gap [has a
decision](../../plugins/vwf.md#how-to-accept-a-gap)), and lands per the consent
you recorded. Once the merge is in, one more commit, landed the same way, sets
the plan's row to `COMPLETE`, pointing at the archived folder, and drops every
`COMPLETE` row that no waiting plan still requires — the queue only ever holds
what is waiting, running, or still needed. The same commit raises the plan's
release levels in `.config/bootstrap/releases.toml`, moving an old
`.config/releases.yaml` there at first sight. Then it runs the after-landing
steps — in a session that `all` started, the parent runs them once at the end
instead — every one recorded `run`, in order and without a prompt, then each
command your `.config/vwf.yaml` lists under `after_landing:` that the plan did
not already run — where a step stages something, only a **restarted** session
will pick it up. A step that fails stops the rest, and the report names it, its
exit code and each step not run. If the branch did not merge, no step runs; the
report lists each with its command, for after your hand merge. The same holds
when the last commit could not be pushed: you run the steps after you push it.
If the landing stopped before that, the resume runs them. If the archive raises
a completion warning, the folder stays live, the row still goes `COMPLETE`, and
the report names the warning and the archive to ask for once it is settled.

## When it stops early

A failure does not abandon the run. The unit that failed, and everything
depending on it, is skipped; the rest carries on, and the run stops **once at
the end** with everything it needs. A hole in the plan is not a failure: it is a
question, asked when it comes up.

What you get is the same final report, plus a `BLOCKED` status naming the ruling
that is missing. Resuming is two steps:

1. Write the answer into the folder where the block names it — the ruling in the
   `decisions` list of `index.json`, the scope in the unit file. Everything
   already green stays green.
2. Re-run the same command. It reads the status, sees a resume, and starts at
   the first unit that is not `green`.

A context cap ends the same way: run state written, green units committed, the
status set to `RUNNING — paused at unit <n> for context`, and the launch line to
re-run. Nothing that has landed is redone.

A **merge conflict at the landing** comes up in the worktree of the run, never
as a half-finished merge in your main checkout. An agent resolves what is clear,
and you are asked about the rest. With no answer the landing stops, with the row
still `RUNNING`, and the same command continues it. A conflict in the main
checkout itself is aborted and landed again, and the run stops at the third one.
The run's worktree stays locked, so no [cleanup](../../plugins/vwf.md#git-work)
removes it.

A **landing that stopped half-way** needs the same command too: it runs no unit
and no review, and does only the rest of the landing. There is one exception.
When the push of the last commit was refused, there is nothing to resume: run
the push that the report names, then the after-landing steps, by hand. See [A
landing that is not
complete](../../plugins/vwf.md#a-landing-that-is-not-complete).

A plan you decide **not** to run at all is retired by asking for it to be
archived. The archive refuses while a worktree of its run exists. With none, and
with gaps open, it asks you one question: close them all because the plan did
not land, or stop. (A folder that did land needs a decision on each open gap:
accept it, or fix it in a new plan.) Then the session invokes
[`plan-management`](../../plugins/vwf.md#vwfplan-management)'s `archive` verb,
which moves the whole folder into `docs/plans/archived/` and marks its status as
archived-and-not-run, naming what it was before — gives its row in
`docs/plans/index.json` the same `COMPLETE`-and-sweep edit a landing would — and
marks every backlog item the folder still has open `done` — or `Partially done`
for an item the folder lists as a piece — so nothing is left waiting on a plan
that will not run. A folder that lists an id as finished while its *Parked* list
keeps a `- Bnn:` piece of it is refused, since closing that item would close
work the folder itself says is left; `archive <folder> --force` archives it
anyway and records the item as a piece, never `done`. Nothing of the folder is
deleted, and the next plan's recall still reads it; the archive deletes only the
action logs of archived plans untouched for more than 30 days.

## What this will not do for you

- **It will not read the blueprint**, so it will not notice that your "small
  refactor" changes a contract. That judgment is step 0 of this guide, and it is
  yours.
- **It will not gate on what you did not name.** The unit, wave and plan gates
  are lists you wrote in the interview.
- **It will not pick up an item from *Out of scope* or *Parked***, however
  adjacent it looks once the run is underway. That is what the next plan's
  recall is for.
- **It will not release anything.** No plan carries a release step; the run
  records each project's release level in `.config/bootstrap/releases.toml` and
  bumps no version. A release is `/release`, or your repo's own release step,
  run by hand.

## Where to go next

- The command reference for both halves:
  [`/vwf:change-plan`](../../plugins/vwf.md#vwfchange-plan) and
  [`/vwf:execute`](../../plugins/vwf.md#vwfexecute).
- If the change turned out to be a slice after all:
  [keep the blueprint true once the product is live](./production-feedback-loop.md).
- If the planning session is going to outlast its window:
  [hand off work that outlives one session](./sessions-and-handoff.md).
