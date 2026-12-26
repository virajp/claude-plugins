---
title: "Start a product from an empty repo"
description: "Walk the whole vwf spine, install through first deploy verification, as one continuous session log."
order: 1
---

You have an idea, an empty git repo, and `vwf` installed. This guide walks the
whole spine — install through first deploy verification — as one continuous
session log, so you can follow it without having read anything else. Every other
guide in `docs/how-to/` links into a stage of it.

The worked example is **Relay**, a team task manager. Relay is one repo holding
one project: a TypeScript service that serves both its own API and its web app,
backed by Postgres. At the end you have a described product, a complete
blueprint, one slice built and merged by `/vwf:execute`, and a verified staging
deploy.

Mechanics — flags, halt conditions, config keys, file formats — live in the
[vwf plugin manual](../../plugins/vwf.md). This guide covers the journey and the
decisions; when it names a command, the manual section is the link.

## The journey

### Install the plugins

One install brings everything Relay needs.

```sh
claude plugin marketplace add virajp/claude-plugins # once

claude plugin install vwf@virajp-plugins
```

One name is the whole list: `stackgen` is a vwf dependency and arrives with it
at the same scope. `stackgen` is what supplies every bundle Relay will pin — the
project-axis template with its TypeScript language doctrine, Postgres on the
backing axis. vwf ships no stack templates of its own, so without `stackgen`
the stack menus come back empty. The design needs no plugin at all: vwf designs
in Claude Design, through the claude-artifacts tools the Claude host provides.
Scopes and upgrades:
[the installer CLI](../../installer/usage.md#installing-plugins).

**Then run `/vwf:doctor`.** Nothing is checked at install time, so doctor is
what tells you whether the binaries vwf shells out to are actually on your
`PATH` — see [Prerequisites](../../plugins/vwf.md#prerequisites). Memory needs
nothing installed: it is the markdown tree under `docs/memory/` that setup
writes — [Memory](../../plugins/vwf.md#memory).

Restart Claude Code, then `cd` into the empty Relay repo.

### /vwf:setup

```text
/vwf:setup
```

One command, and it does two things in order. **Step 0 runs first and finds no
shape** — `bootstrap config get repo.format --json` says the repo is not shaped
— so it says what is absent and offers [`init`](../../plugins/vwf.md#vwfinit),
which is what lays it down. Say yes. `init` is not something you type: this
offer and `/vwf:setup reshape` are the only two ways it is reached. Declining is
legal and is recorded as a deferral, with `/vwf:setup reshape` as the unlock
whenever you want it.

Relay's repo is empty — at most a readme, which is not evidence — so `init`
resolves it to mode **`blank`**: not shaped, no old layout, no manifest, no
source directory, no root tool config. (Had the repo already carried a
`package.json` or a `src/` directory, the mode would be **`source`**: the same
landing, and a hygiene file already there is kept.) It asks at most three
rounds: a one-line brief, whether Relay is **public or private** — proposed from
what the forge says where the repo already has an `origin`, `private` otherwise
— and, shaped by that answer, the licence, asked only for a public repo, and a
security contact, an advisories-page URL for a public repo or a free email or
internal URL for a private one. It then shows **one plan** and applies it on one
yes. Relay is one repo, so each question is a single row; on a product with
member repos the same rounds carry a row per repo where the answer can differ.

The plan's main step is **the bootstrap step**: `init` runs
`bootstrap migrate --json --dry-run`, asks you each question bootstrap lists —
the repo's values, how work lands on each branch, the secrets tools — one at a
time, then runs `bootstrap migrate --json --yes` with your answers, which syncs
the toolchain config, the task library grouped `setup:*` / `code:*` / `p:*`, the
gates and hooks, the ignore files and the issue forms, recording the answers in
Relay's `.config/bootstrap/` folder. `init` then lands its hygiene files, the
licence Relay chose among them.

It closes with the commit step: `init` asks once whether to **commit** or
**commit and push**. Relay's repo has no commit yet, so bootstrap's sync and
`init`'s own files go into **one first commit**, made in place on the branch
`git init` made; a repo that already has a commit gets them as separate commits,
[in a worktree](../../plugins/vwf.md#git-work).

If you chose *commit and push*, the **forge pass** can follow, on one more
consent. Relay takes it only when that first commit was pushed on its
integration branch: `repo.default_branch` when it has a value, else `develop`
when it is a core branch, else `main`. With no `origin`, or with the commit
pushed on another branch, the report lists Relay's `Forge` line as `pending`
with the reason, and the pass is skipped. When it runs, it shows what it will
set on the forge — the default branch (the integration branch), protection on
each core branch (no force-push, no deletion, and a pull request required on
each whose landing you set to `pr`), and the
backlog project it hands you the browser to create — and applies it through the
forge CLI, leaving any protection already there untouched. Without the CLI, or
on a forge it has none for, it prints the same list for you to apply by hand —
the form the hygiene assets' `CONTRIBUTING.md` keeps — and carries on. Its
report prints, and setup carries on with its own work.

**Then setup does its half.** A repo with no manifest, no source directories and
no `docs/blueprint/` is *blank*, and setup treats it as such: it asks nothing
about architecture, because nothing is there to interrogate and those decisions
belong to the two commands that will have the product contract to derive them
from. What it does instead is make the repo ready for that conversation — the
empty doc trees, the memory tree, a vwf section in `CLAUDE.md` — and stop there.
The repo's own tooling is `/vwf:init`'s, and setup's first act is to check it is
there.

It asks exactly one question, proposed from the directory name: the product
name. Relay answers `relay`.

Everything is shown for approval before it is written, and nothing is written
until you approve. What the run stamps describes a repo that has been
bootstrapped and nothing more: the absence of a topology or project block is the
honest *structure-pending* state, not drift, and the commands that follow are
what fill it in. Details: [`/vwf:setup`](../../plugins/vwf.md#vwfsetup).

Relay now has a committed repo that the rest of the workflow can read, with the
blueprint and plan trees empty and waiting.

### /vwf:product

```text
/vwf:product
```

The Phase −1 outcome contract, and the first real conversation. It elicits the
problem and why now, the users, measurable goals under stable anchors, the slice
priority, non-goals, and the riskiest assumptions — one question per round.

Relay's answers:

- **Problem** — small teams track work in chat, so ownership and status live in
  someone's memory and are re-asked every standup.
- **Users** — team members, who create and complete tasks; team admins, who
  manage membership.
- **Goals** — `#goal-ownership-visible` (every open task shows one owner and one
  due date; measured as the share of open tasks with both, target 90% by week
  four of use) and `#goal-standup-free` (a team's open work is readable in one
  screen; measured as median time to answer "what is blocked", target under 30
  seconds).
- **Slice priority** — create and assign a task first, because nothing else in
  the product is worth anything without it; then the team board; then
  notifications.
- **Non-goals** — time tracking, billing, anything resembling a Gantt chart.

A `product-reviewer` subagent gates the doc: an unmeasurable metric or a
solution-shaped problem statement comes back as a gap, not a pass. Relay's first
draft failed on "make standups faster" and was reworked into the timing metric
above. Each goal also states how it is measured in one of four fixed forms, the
first goal carries a `Re-evaluate if:` kill criterion, and every risk names how
it gets validated — free text in any of the three is a gap.

Output: `docs/blueprint/product.md`. Re-run it on any product change — see
[`/vwf:product`](../../plugins/vwf.md#vwfproduct).

### /vwf:architecture

```text
/vwf:architecture
```

With `product.md` written and no registry yet, this command **derives rather
than interviews**: it reads the structural answers out of the contract you just
approved and hands each one back as a proposal quoting the sentence it rests on.
You correct by MCQ, one decision per round; anything the contract
underdetermines falls back to the interview.

Relay's round of corrections:

- **Topology** — proposed `repo`, accepted. One codebase, one release cadence.
- **Projects** — one, named `relay`.
- **Platforms** — `[service, webapp]`. A screen platform is never assumed, so
  `webapp` is confirmed explicitly; confirming it is what gives Relay screens
  to design.
- **Capabilities** — task ownership implies accounts, so the auth capability
  goes on the registry entry. That decision reappears in the blueprint as a
  mandate.

Then the stack menu, one round per axis, presenting the union of what the
installed stack plugins offer. Relay pins `typescript-hono-refine` on the
project axis (it is the template that serves `service` and `webapp` from one
codebase), `postgres` on the backing axis and `container-generic` on the deploy
axis, both from `stackgen`. The repo axis is answered once for the checkout
rather than per project. Because `relay` declares `webapp`, one more round
follows — the **stylesheet** axis, where Relay pins
`tailwindcss`; a project declaring neither `site` nor `webapp` is never asked.
What each axis means and why they never merge:
[stack templates](../../plugins/vwf.md#stack-templates).

Last comes the product-foundations walk — thirteen concerns; the eight elective
ones take one accept / adapt / not-applicable question each, the five core ones
accept / adapt / defer. Relay's answers are in
[The thirteen foundations](#the-thirteen-foundations) below.

Output: `docs/blueprint/registry.yaml` (authoritative) and
`docs/blueprint/architecture.md` (its prose view, with a system-shape diagram),
plus the stack block in `.config/vwf.yaml`. This is the one doc that names
technologies — see [`/vwf:architecture`](../../plugins/vwf.md#vwfarchitecture).

### /vwf:design

```text
/vwf:design system
```

Relay declared `webapp`, so it has screens to design — but design is **outside
the chain**: nothing in the blueprint waits on it, and you run it whenever you
are ready, before, during or after the blueprint. The first run asks one
question: build a new Design System artifact in Claude Design, or paste the URL
of one you already made with Claude. Relay's team builds one; vwf generates it
from the `design-system-authoring` doctrine and `product.md`, asks only what
they leave open — such as the accessibility conformance target, where Relay
answers WCAG 2.2 AA — and writes `docs/blueprint/design-system.md` as a pointer
to the artifact, which the reviewers, the coder and the execute UX gate read.

A flow's screens are designed the same way, with `/vwf:design <flow>`, which
builds the flow's boards on a canvas or syncs them with the contract item by
item. `/vwf:plan` halts a UI flow whose design does not match its contract.
That whole loop is its own guide:
[design a UI in Claude Design](./ui-with-design-tool.md). Reference:
[`/vwf:design`](../../plugins/vwf.md#vwfdesign).

### /vwf:blueprint

```text
/vwf:blueprint
```

The longest stage, and the one that decides how much `plan` and `execute` have
to guess. A run is a **sweep**: it derives a coverage worklist and works it flow
by flow until whole-product coverage holds and the whole-product coherence
review passes, then stamps the coverage in `.config/vwf.yaml`.

Relay's worklist opens with the standard flows its registry entry mandates —
`100-home`, which every project declaring a screen platform carries, and
`020-signin`, `030-recover-account`, `910-profile`, `940-delete-account`, which
the auth capability brings with it — then the product's own journeys from the
slice priority: `110-create-task`, `120-team-board`, and
`130-task-notifications`, which Relay elicits for itself rather than inheriting.

Per flow the conversation is the same shape: trigger and actors, the ordered
steps, what happens when each one fails, the screens and their components, the
jobs, the acceptance criteria. For `110-create-task` Relay pins that an
unassigned task is invalid — an owner is chosen at creation, not after — and
that a due date in the past is rejected at the boundary rather than coerced.
Each flow then derives what it stands on: the `task`, `team` and `user` entities
with their `schema.yaml` data models, the operations in
`apis/relay.openapi.yaml`, the catalog rows, the ER diagram.

A completeness reviewer gates each doc; a flow's screens are pinned as
contract — codes, components, states — and their look is left to the design.
Relay's reviewer bounced
`120-team-board` once for a filter whose empty state nobody had pinned.

When the worklist empties, the coherence reviewer walks every flow end to end
across entities, schemas and contracts. Relay's first pass came back with one
gap: `130-task-notifications` sent on a status change the `task` lifecycle had
no transition for. Fixing the lifecycle cleared it, and coverage stamped
complete. Full mechanics, including the density bars and the standard-flow
vocabulary: [`/vwf:blueprint`](../../plugins/vwf.md#vwfblueprint).

Stopping early is fine — the stamp records what remains and the next run picks
it up. But `plan` will not run until it reads complete.

### /vwf:plan

```text
/vwf:plan create-task
```

A plan is a **diff**: desired state (the blueprint slice, its schemas, the API
contract, conventions, the registry) against actual state (the code the registry
maps it to), written as the delta and nothing else. On a greenfield repo the
delta is nearly everything, which is exactly why the dependency chain matters —
`110-create-task` stands on the `task` entity, which nothing has built, so that
entity becomes its own plan first, planned and approved behind its own gate and
linked to the flow's plan by the `requires` list of its `index.json`.

Relay reviews two plan folders in `docs/plans/`, in order — each an `index.json`
holding the plan's structured facts, an `index.md` holding its prose, and one
file per unit. Each unit names the failing test that defines "done", and the
folder names every third-party package the run is allowed to install and carries
a consent block — whether the run may merge on green, and what ships — so
approving the plan is where you consent to each of those. Relay approves the
entity plan, then the flow plan; each is committed and pushed with its row in
`docs/plans/index.json`, and the flow plan, the last of the chain, ends on a
launch line for a fresh session — once nothing at its priority is left to plan.
See [`/vwf:plan`](../../plugins/vwf.md#vwfplan).

### /vwf:execute

```text
/vwf:execute next
```

This is the build stage, run in a **fresh session** — or, with
`/vwf:execute all`, every plan that can start, at the same time, [each in its
own session](../../plugins/vwf.md#run-all-plans-in-parallel). `next` reads
`docs/plans/index.json` and takes the oldest plan that can start, of either kind
— the entity plan first, since the flow plan requires it. It claims the row,
cuts a dedicated worktree and works the folder's units in dependency order, each
code unit through TDD and coverage, and the review rows the plan places through
code and security review, looping findings back into the code. After all units
land, one acceptance and UX pass runs against the whole slice. It asks you only
what the plan missed — a hole a unit or a reviewer found, one question at a time
with its recommendation first — and what to do about a gap that [still blocks
after three fresh attempts](../../plugins/vwf.md#the-stalled-loop). It records
each answer in the folder; its stops and its questions are listed under
[`/vwf:execute`](../../plugins/vwf.md#vwfexecute).

It ends at a **final report**, read back out of the run state in the plan
folder's `index.json`: per-unit commits, coverage, the acceptance and UX
results, the implementation stamps it wrote onto the blueprint docs, and the
consolidated gap list. Relay's entity run reaches the report clean; the flow run
asks one question — the blueprint never said what happens to a task whose
assignee leaves the team. The run asks rather than guesses, and records the
answer in the folder's `decisions`.

Both folders recorded consent to merge on green, so each run lands itself —
merge and push per the [git work](../../plugins/vwf.md#git-work) rules, the
index row set `COMPLETE`, then the finished worktree removed; a rule the
blueprint should hold still belongs in `/vwf:blueprint`, which Relay then runs.
A red gate, an open critical or high gap, a question no one answered or an
answer that said stop, or a `no` in the consent block would have stopped at the
report instead, with the worktree left intact and locked. The stage table and
the resource caps: [`/vwf:execute`](../../plugins/vwf.md#vwfexecute).

A long run can pause on a resource cap and hand off instead of finishing, which
needs an external caps hook (`brew install virajp/tap/claude-status`) —
[sessions and handoff](../operate/sessions-and-handoff.md) covers that.

### /vwf:verify

vwf never deploys. Relay's pipeline pushes a staging tag, and once the deploy is
live:

```text
/vwf:verify staging
```

It health-checks every deployed project in that environment, then re-runs the
blueprint's acceptance criteria against the real thing — **all** flows, not just
the one just built, so a regression in something untouched still surfaces. A
behaviour failure becomes a gap with a blueprint or plan offer, unless you
[accepted](../../plugins/vwf.md#how-to-accept-a-gap) that gap before: then it
counts as passed, and the report names it. An infrastructure failure is reported
as operational and never filed as a blueprint gap.

Relay's staging run passes. Later, after the first production deploy, a clean
`/vwf:verify production` offers to record a release, freezing each standalone
`service` project's contract and every entity's schema so backward compatibility
is enforceable from then on. Relay's contract is skipped: it declares
`[service, webapp]`, so its API serves its own UI in the same deployable and
there is no independent consumer to protect — its entity schemas are frozen
either way. Details: [`/vwf:verify`](../../plugins/vwf.md#vwfverify).

From here the loop is production talking back: route what it says with
[the production feedback loop](../operate/production-feedback-loop.md), and when
a session runs long, hand it off rather than losing it —
[sessions and handoff](../operate/sessions-and-handoff.md).

## Decision points

### The topology answer

Relay is one repo because its code shares one dependency graph and one release
cadence. That, not project count, is the deciding question: a second project
that ships on a different cadence — a mobile app beside this service — makes it
a multi-repo product, and that is a different guide. Getting it wrong is
recoverable but expensive, since the topology decides where the blueprint lives
and how `plan` maps a slice to code. The three templates and the multi-repo
member types are in [Structure](../../plugins/vwf.md#structure).

Note where this question is *asked*: on a blank repo, `/vwf:setup` does not ask
it. `/vwf:architecture` derives it from `product.md` and confirms it with you.

### Stack pins, one axis at a time

The axes are independent by construction — a project template names no vendor, a
backing template names no framework — so Relay picking Hono does not silently
buy it a database or a deploy target. Each axis is its own question, answered
from a closed menu: the union of what your installed plugins offer *is* the
vocabulary. Nothing on the menu fitting is a halt, not a free-text pin, because
a stack no plugin defines supplies no conventions to plan against, no harness to
build against and no UX gate — and a run against it would lose every guarantee
while reporting itself healthy.

The practical consequence, and it has two halves: install the plugins that own
your technology, and list them in the product's `stacks:` roster, before you
reach `/vwf:architecture` — or the menu is short and you will pin something you
did not want. [Stack templates](../../plugins/vwf.md#stack-templates).

**Answering the menu records a slug and lands nothing.** When
`/vwf:architecture` is done it invokes `/vwf:setup` for you, and setup's
[materialize pass](../../plugins/vwf.md#the-materialize-pass) is what asks
`stackgen` for each pinned template and lands it in your repo, one consent per
pin. Decline a landing and the pin stays, but `/vwf:doctor` reports it as
**pinned, not materialized** — blocking — until a later `/vwf:setup` lands it.

### The thirteen foundations

`/vwf:architecture` walks thirteen concerns every product eventually hits, each
with a default contract. Eight are **elective** — accept / adapt /
not-applicable, and declining one is a recorded decision. Five are **core**
(users & operators, observability, reliability targets, DR & backup, incident
response): they have no not-applicable answer, only accept / adapt / defer — not
production-bound, and a deferral records a `<foundation>: deferred-preprod`
token that `/vwf:plan` (on a production-bound slice) and
`/vwf:verify
production` report as blocking. Relay's answers, and why:

| Foundation           | Relay                                                              |
| -------------------- | ------------------------------------------------------------------ |
| Users & operators    | Accept — members and admins, exactly the two classes product named |
| Observability        | Accept — the default is vendor-neutral, so it costs nothing now    |
| Audit logs           | Adapt — membership changes only; task edits are not privileged     |
| Change logs          | Accept                                                             |
| Background processes | Accept — notifications are durable work, so they get a worker      |
| Data retention & PII | Accept — delete by default, no PII in logs                         |
| Notifications        | Accept — email first, push deferred with the platform              |
| Runtime settings     | Accept                                                             |
| Rate limiting        | Accept                                                             |
| Reliability targets  | Adapt — one service, so one availability target, no per-tier SLOs  |
| DR & backup          | Accept — the datastore has an RPO/RTO, restores drilled quarterly  |
| Cost guardrails      | Not applicable — one small deployment, revisit at scale            |
| Incident response    | Accept — one alert table, one runbook per probe, postmortems filed |

Answer these honestly rather than accepting everything: each accepted foundation
becomes contract that `/vwf:blueprint` expands into `conventions.md` anchors and
per-flow surfaces, and every one of those is work. The reference per foundation
is the `product-foundations` skill, indexed under
[vwf skills](../../plugins/vwf.md#vwf-skills).

### Slice priority

Slice priority in `product.md` is the order the blueprint sweeps and the order
you plan in, so it is a build order, not a wish list. The test Relay used: which
slice, if it were the only thing that shipped, would still serve a goal? Task
creation with an owner does. A team board with nothing on it does not.

Re-ranking later is a `/vwf:product` update, and `/vwf:feedback` offers exactly
that when a metric reading misses.

### Plan approval

The plan gate is the last point where a *how* question is cheap. Two things are
worth reading closely before approving: the unit order, since it is what
`execute` runs and each unit's failing test is what "done" means; and the
dependency list, since the coder installs only the packages the plan names and
one it missed becomes a gap instead of an install. The consent block is the
third: it is what lets the run merge without asking you again.

A *what* question — a behaviour the blueprint never pinned — is never settled in
the plan. It routes back through `/vwf:blueprint` and the diff is re-derived, so
an approved plan carries no open decisions into the run. The run asks you only
what the plan missed and what to do about a gap that still blocks after three
fresh attempts, one question at a time, so stay near it.

### The execute merge gate

The merge decision is made once, at plan approval, as the folder's consent block
— the run lands itself on green and asks nothing at the landing. Only a session
that `/vwf:execute all` started asks you there whether to land now, when its
consent said no. It is a merge decision, not a code review: the adversarial
review happens inside the run, two reviewers — code and security — at the review
row the plan places. What stops the run at its report instead is a red gate
line, an open critical or high gap, a question no one answered or an answer that
said stop, or a consent block that said no; then you read the run's account —
the gap list, the acceptance and UX results, whether the stages that were
skipped were skipped for reasons you accept. A stop is not a question: a fix
goes into the folder — a ruling into the unit file or the decisions table — and
you re-run `/vwf:execute <folder>` to resume; leaving it unmerged is the
rejection. If the folder could not be read and the report came from `git log`
and the action log, it says it is reconstructed; that changes how much weight it
carries.

Non-blocking gaps do not stop the landing and should not be treated as blockers.
A medium or a small gap lands and keeps the plan folder live. Let it land, then
decide about each one: fix it in a new plan, with the command the report names
beside it, or [accept it](../../plugins/vwf.md#how-to-accept-a-gap). The archive
of the folder asks about each one that is still open.

## When things halt

Each of these is a genuine stop, not a warning, and each is explained where it
is enforced.

- **Setup halts on a blocking `/vwf:doctor` finding.**
  [`/vwf:setup`](../../plugins/vwf.md#vwfsetup)
- **Blueprint halts without `product.md`**.
  [`/vwf:blueprint`](../../plugins/vwf.md#vwfblueprint)
- **Design halts with no registry**, since it has nothing to design against.
  [`/vwf:design`](../../plugins/vwf.md#vwfdesign)
- **Plan halts unless the blueprint coverage stamp reads complete**, on any
  blocking doctor finding across the chain's projects, and on a UI flow whose
  Claude Design boards do not match its contract.
  [`/vwf:plan`](../../plugins/vwf.md#vwfplan)
- **Execute halts on a plan whose prerequisites have not landed.**
  [`/vwf:execute`](../../plugins/vwf.md#vwfexecute)
- **A stack axis with nothing fitting on the menu halts** rather than recording
  a free-text pin. [Stack templates](../../plugins/vwf.md#stack-templates)
