---
title: "vwf plugin"
description: "The flagship plugin: an opinionated Product, Blueprint, Plan, Execute workflow with post-deploy verification and a production-feedback intake, documented command by command."
order: 1
---

The flagship plugin of the `virajp-plugins` marketplace — an opinionated
workflow that turns a vague idea into a shipped, reviewed product through four
disciplined phases: **Product → Blueprint → Plan → Execute**, with post-deploy
verification and a production-feedback intake closing the loop.

This is the full manual. For the short pitch and the rest of the marketplace,
see [readme.md](https://github.com/virajp/claude-plugins/blob/main/readme.md).

This page is the reference, command by command. If you would rather follow one
product's whole walk through the workflow, the journey-shaped guides are in
[docs/how-to](../how-to/index.md), organized by the situation you are in.

## Install

```sh
# Once
claude plugin marketplace add virajp/claude-plugins

# Installs vwf and its one dependency, stackgen
claude plugin install vwf@virajp-plugins
```

Add `--scope project` to either command to keep it to one repo. Restart the
agent afterwards, then run **`/vwf:doctor`** — nothing is verified at install
time, and doctor is what reports a missing required binary.

The `pnpx @virajp.dev/claude-plugins` installer installs plugins and nothing
else.

A repo shaped by [`/vwf:init`](#vwfinit) keeps its plugins with bootstrap's
`setup:ai` task, which is declarative: it installs what bootstrap's `claude`
tool lists — vwf through the `virajp-plugins` tool, which `init` adds to the
base repo — removes the project plugins it recorded once they leave that list,
and makes no pnpx call. It updates only with `mise run setup:ai --upgrade`,
which `mise run setup --upgrade` passes. See
[the repo baseline](./stackgen.md#the-repo-baseline--bootstrap).

Separately, `brew install virajp/tap/claude-status` installs the statusline —
and with it the caps hook that delivers `/vwf:execute`'s resource-cap pause.
Nothing in the toolkit installs it. See [/vwf:execute](#vwfexecute).

Restart Claude Code afterward so the commands, hooks, and dependencies load.

## Prerequisites

`vwf` shells out to a few external tools. Install them first — nothing checks
them at install time, and the table below gives the command for each.

| Tool            | Required?    | Why                                                                         | Install                                                                  |
| --------------- | ------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| mise            | **required** | task runner + resolves the toolchain                                        | `brew install mise`                                                      |
| node            | **required** | runs vwf's own scripts                                                      | `node` in your global mise config, then `mise install`                   |
| Claude Code CLI | **required** | hosts the commands                                                          | `claude-code` in your global mise config, then `mise install`            |
| gh              | recommended  | reads and writes the backlog project (`/vwf:backlog`); the monitor shows it | `brew install gh`, then `gh auth login` and `gh auth refresh -s project` |

Your global mise config is `~/.config/mise/config.toml`: add each tool to its
`[tools]` table at an exact version, then run `mise install`. Never a bare
`mise use` — it writes a pin nobody reviewed.

**Nothing checks these at install time.** `claude plugin install vwf` succeeds
regardless, so the first thing to run afterwards is **`/vwf:doctor`** — it
reports a missing required one as a **blocking** finding, and both `/vwf:setup`
and `/vwf:execute` halt on one — with one condition on `mise` since
`config_format` 16: with no stack axis pinned anywhere there is nothing for it
to resolve, so its absence degrades rather than blocks until one is — unless a
project's platforms imply a harness task (`dev`, `screenshots`), whose read
needs `mise`, and then doctor refuses to run without it. An earlier installer
refused the install outright and printed the command to fix each; that gate did
not come back when the installer's plugin flags did, so the failure now arrives
at first use rather than at install. `gh` is the exception:
[`/vwf:backlog`](#vwfbacklog), the planners' recall of it and [the backlog in
the monitor](#the-progress-pane) (the `read:project` scope is enough there) need
the GitHub CLI, and so do [`/vwf:init`](#vwfinit)'s **forge pass** — the default
branch, the protection on each core branch, the backlog project; `glab` on a
GitLab remote — and the `/vwf:doctor` predicate that reads that forge state
back. Doctor reports a CLI that is absent, not logged in, or without the
`project` scope as a **degradation** with the remedy, every run, and skips the
forge-state predicate with a note; init prints the by-hand list and carries on.

**Memory needs nothing installed.** vwf's cross-session memory is a markdown
tree under `docs/memory/` in the repo — no server, no daemon, no tool to
install. See [Memory](#memory). The hooks `vwf` ships are the five
[`/vwf:execute` action-log hooks](#the-action-log) and one hooks module, the
[`/vwf:execute` progress pane](#the-progress-pane).

`vwf` also depends on one plugin — `stackgen` — resolved from the same
`virajp-plugins` marketplace. Claude Code **auto-installs and auto-enables** it
when you enable `vwf` (requires Claude Code ≥ 2.1.143). `devtools` was a second
dependency until it dissolved into `stackgen`; if your machine still has it,
`claude plugin uninstall devtools` — an upgrade stops listing it but leaves it
enabled, shadowing the stackgen packs its skills moved into.

`stackgen` is a dependency because vwf's stack menu is the union of what the
installed stack plugins declare, and the six axes carry no *other (describe)*
option — so with no stack plugin present, `/vwf:architecture` asks a question
you cannot answer. Having it installed costs nothing if you are not ready to
choose a stack: stackgen acts only when an axis is pinned.

The Markdown/documentation skills used to be another dependency. They are **part
of `vwf` now**: `documentation-standards` and `/vwf:readme` are vwf skills.
Context7 was one too, then part of vwf, and is now an
[MCP server you install](#mcp-servers) yourself, since nothing in vwf calls it.
The
Karpathy coding guidelines were a third, and are now a **vendored** skill —
`karpathy-guidelines` — because as a url-sourced
dependency it was silently absent for most installs, and vendoring puts the
provenance beside the code it governs.

**No CI plugin is among them.** vwf states the delivery-pipeline *contract* —
what a deploy must guarantee, never how it is spelled — and the CI system pinned
on a project's `cicd` axis implements it. Since the `cicd` plugin dissolved,
that system arrives as a [`stackgen`](./stackgen.md) `ci-system` bundle, which
installs with vwf as its dependency.

**A design tool is not among them.** vwf designs in **Claude Design** alone —
the claude.ai Design and Design System artifact types, reached through the
claude-artifacts tools, which are part of the Claude host like Claude Code. No
plugin and no MCP server you install stands between vwf and the design; when
the claude-artifacts tools are not reachable, [`/vwf:design`](#vwfdesign),
`/vwf:plan`'s design gate and `/vwf:feedback canvas` stop with one line naming
the missing connector. It is not the standalone Claude Design app, which closes
on 2026-12-14. Lovable, Stitch, the terminal design tool, the import adapters
and local mockups were removed in `config_format` 30.

## Caveats

`vwf` is deliberately heavyweight. Know what you're signing up for before
adopting it.

**Model & cost**

- **Built for a large context window.** The orchestrator holds a lot at once:
  the blueprint, the plan, the registry, and each subagent's output. Run Claude
  Code with the **1-million-token** context; the standard window will degrade or
  overflow on a real cycle.
- **Model and effort are tiered per surface, not uniform.** `opus` runs where
  judgment decides the outcome (`product`, `blueprint`, `plan`, the
  `blueprint-reviewer` and `blueprint-coherence-reviewer` gates) or where nobody
  reviews each step — `execute` is the run command, and its `execute-coder`, the
  `execute-engine` agents and the code-review and security-review subagents that
  run at the plan's review rows, and the ux subagent are all `opus` too.
  `sonnet` runs the remaining commands and the writer/surveyor subagents,
  `plan-management` among them — its bookkeeping is mechanical, but it reads a
  queue across repos; `haiku` runs the one purely mechanical command (`recall`).
  Effort follows the same logic rather than sitting at maximum everywhere: a
  stronger model reaches the same answer in fewer reasoning tokens, so
  capability and effort are traded against each other per surface instead of
  both being maxed. No gate is weakened — the review runs at the plan's review
  rows, and config can never disable one.
- **Read-heavy work is delegated to keep the orchestrator fast.** Coverage
  scans, the desired-vs-actual codebase survey, and the bulk doc writing run in
  subagents (`blueprint-surveyor`, `plan-surveyor`, `flow-writer`,
  `entity-writer`) that return conclusions rather than file contents. Anything
  the orchestrator loads is re-processed on every later turn of the pass, so
  keeping scans out of its context compounds across a sweep.
- **High token cost.** An `execute` cycle runs several subagents — the coder per
  step, code review and security review per review row, all on `opus`, plus E2E
  acceptance and UX conformance when the slice warrants them — with fix
  loop-backs. The coder is the dominant consumer: it runs per step and per fix
  round, so `opus` there is the single largest cost in the workflow. The wager
  is that better code means fewer `code → review` rounds, and round count drives
  a cycle's length more than per-token latency does. Independent stages also run
  concurrently — review ‖ security per review row, all per-doc blueprint
  reviewers in one round — which cuts wall-clock but not spend. Expect a
  meaningful cost per slice; this is not a cheap workflow. `/vwf:execute all`
  runs every plan that can start at the same time, each in its own session, with
  no limit on their number; the resource caps are of your account, so all these
  sessions use the same budget.
- **Finish each run before you upgrade vwf, then restart each open session.** A
  session keeps the vwf that it loaded. One with an older vwf takes no [landing
  lock](#the-landing-lock), so it can land at the same time as a new one, and it
  refuses a plan index with a row that has no `priority`, so it can claim,
  complete or add no plan. An index with old rows needs no migration: the key
  `priority` stays valid, and nothing reads it.

**Dependencies**

- **External prerequisites, checked at run time rather than install time.**
  `mise` and `node` must be on your `PATH`. Nothing refuses the install any
  more; `/vwf:setup` and `/vwf:execute` halt on a missing `mise` once a stack is
  pinned. `gh`, logged in, is needed by [`/vwf:backlog`](#vwfbacklog) (the
  `project` scope), by [the backlog in the monitor](#the-progress-pane)
  (`read:project` is enough), by [`/vwf:init`](#vwfinit)'s forge pass (the
  `repo` scope — `project` only for its backlog step; `glab` on GitLab) and by
  the doctor predicate that reads the forge state back; its absence is a
  **degradation** too, and init falls back to a by-hand list. Dependency
  auto-install/enable needs Claude Code ≥ 2.1.143. See
  [Prerequisites](#prerequisites).
- **Memory is plain files.** Every memory write is a markdown file under
  `docs/memory/` — `decisions/`, `gaps/` and `problems/` committed, `handoff/`
  gitignored, being one developer's state rather than the team's. Recall lists
  the file names and reads the ones matching the topic at hand. See
  [Memory](#memory).
- **Leans on review engines.** At each review row the plan places, `execute`
  dispatches one `execute-engine` agent per engine — `/code-review` and
  `/security-review` — over the branch delta since the previous one; each writes
  its engine's report to the round's log, and `execute` hands those findings to
  the code- and security-review stages; a reviewer falls back to its own manual
  review dimensions when its engine is unavailable.

**Fit**

- **High-touch where it matters, hands-off where the plan already decided.** The
  authoring phases (product, architecture, blueprint, design, plan) ask one
  question at a time and gate on your approval — plan for interactive sessions.
  `/vwf:execute` then runs the approved plan folder in a fresh session: code per
  unit, code review and security review at the review rows the plan places, and
  one acceptance and ux pass after all units, deciding from a fixed rule set. It
  **asks you only what the plan missed**, and what to do about a gap that [still
  blocks after three fresh attempts](#the-stalled-loop) — one question at a
  time, the recommendation first, the answer recorded in the folder. It stops
  only on a hard halt, a resource cap, a landing that cannot finish, or the
  **final report**, where it lands per the consent the plan recorded. There it
  stops for you only when a gate is red, a critical or high gap is open, a
  question goes unanswered, or consent said no — and a session that
  `/vwf:execute all` started then asks you whether to land now.
- **Released APIs are frozen.** Once `/vwf:verify` records a production release,
  breaking a released API contract is blocked like a security finding —
  reviewers loop it until fixed. The ways out are a conscious major-version
  bump, or your acceptance of the break, which the run asks for only when its
  review loop [has stalled](#the-stalled-loop) after three fresh attempts. If
  you want to move fast and break contracts, this will fight you.
- **Requires a testable project.** `execute` enforces non-negotiable TDD and a
  coverage gate. A project without a test runner won't fit the execute stage;
  missing coverage tooling is tolerated (the coder reports `coverage: n/a` and
  the gate decides). The verification harness (dev server, E2E suites, staging
  mode) is self-healing: a capability is present when its task exists, and
  `plan`
  injects bootstrap steps for whatever a slice's gates need — so harness gaps
  surface at plan time with their fix attached, not as surprises at a gate.
- **Assumes a registry-described workspace.** `plan` and `execute` map each
  slice to a project in the architecture registry and read its code (submodules
  included). You model the codebase with `/vwf:architecture` first; it won't
  operate on an ad-hoc folder. Work that has no slice behind it goes to
  `/vwf:change-plan` instead, which reads no registry and no blueprint, and
  `/vwf:execute` runs the folder it writes without reading either.
- **Structure and stacks are both menus.** `vwf` ships three topology templates
  (`repo` / `monorepo` / `multi-repo`) and `/vwf:architecture` presents stack
  templates per axis — you pick, and the choice plus its reason is recorded so
  it is never re-litigated. A multi-repo product picks each member's **type**
  too: `submodule` (recommended), `sibling` or `folder`, so a product whose
  repos are ordinary clones needs no restructuring to be onboarded.
- **Solo / small-team focus.** It is highly opinionated — one workflow, one set
  of conventions. Great for a solo dev or small team; not a configurable
  framework for a large org.

## The mental model

Each phase answers one question:

- **Product** answers *is this worth building, and what does "good" mean?* — the
  problem, the users, measurable goals, and the order to build in. Every flow in
  the blueprint must trace to a goal here.
- **Blueprint** answers *what should the whole product be?* — permanent,
  product-wide, organized by **flow** (the user/system journeys, grouped by the
  registry project that owns each journey and numbered in execution order —
  mobile-app flows live apart from website and console flows), with entities as
  the supporting data contracts. It is a **code-independent technical
  contract**: it pins every decision that has more than one reasonable answer
  *and* is true regardless of how the code is written — flows (each with
  acceptance criteria and a sequence diagram, carrying the screens and jobs they
  need), data models as JSON-Schema `schema.yaml` files, API surfaces as
  per-service OpenAPI contracts, relationships, concurrency, and UI/UX — so
  `plan` and `execute` never have to ask or assume. A whole-product coherence
  review walks every flow across the entities and contracts before coverage
  counts as complete. Reuse-vs-build, file placement, ordering, and library
  choices are `plan`'s job, not the blueprint's.
- **Plan** answers *what changes for this one slice, and in what order?* — a
  diff, not a re-blueprint, scoped to a single flow or entity. Unbuilt
  dependencies are not swallowed into the plan: each becomes **its own plan**,
  chained (`covers`/`requires`) and executed in order.
- **Execute** answers *is it built, correct, safe, and does it do what the
  blueprint promises?* — TDD per unit, code/security review at the review rows
  the plan places, then E2E acceptance and rendered-UI conformance. When the run
  lands, it stamps each covered blueprint doc's `implementation:` state — the
  blueprint stays the source of truth, and it now knows what's built.
- **Verify & feedback** answer *does it hold in production, and what next?* —
  post-deploy checks against the same acceptance criteria, and a routed intake
  for what production teaches you. A clean production run offers to record a
  **release**, freezing each service's API contract — from then on, breaking a
  released API is blocked like a security finding unless you consciously cut a
  new major version, or accept the break when a review loop has stalled after
  three fresh attempts. A criterion whose gap you
  [accepted](#how-to-accept-a-gap) counts as passed.

Each command has its own cadence — `setup` once, `product` on every product
change, `plan` per build cycle — and the transitions chain from gate offers.
**Blue** nodes are commands you prompt; **gray dashed** nodes run without you
typing them (you only approve at their gates):

```mermaid
flowchart TD
    S["/vwf:setup — once per repo<br/>(re-run to reconcile the format; prints the chain below, runs none of it)"]:::user
    S --> P["/vwf:product — every product change<br/>(define it first, then add / update / retire features & goals)"]:::user
    P e1@-. "system shape changed" .-> A["/vwf:architecture"]:::user
    A e2@-. "any time after architecture" .-> DS["/vwf:design system | &lt;flow&gt;<br/>(Claude Design · outside the chain · build or sync)"]:::user
    P --> B["/vwf:blueprint — after any foundation change<br/>(sweeps back to whole-product coverage, re-stamps it)"]:::user
    A --> B
    A e11@-. "invokes setup to materialize the pins it recorded" .-> S
    DS e10@-. "a design win → contract change" .-> B
    DS e9@-. "the design gate reads the canvas live" .-> C
    B -->|"offers the top-priority slice"| C["/vwf:plan &lt;slice&gt; — per build cycle<br/>(diff + chained dependency plans)"]:::user
    C -->|"approve — the folder is pushed; once nothing is left to plan, launch in a fresh context"| D["/vwf:execute &lt;folder&gt; | next | all<br/>(asks what the plan missed and what a stalled review loop leaves · lands per the plan's consent)"]:::chained
    D -->|"merged; the folder archived when no gap is open"| V["deploy (you) → /vwf:verify<br/>(a clean production pass freezes released API contracts)"]:::user
    V e3@-. "regressions & readings" .-> FB["/vwf:feedback"]:::user
    FB e4@-. "routes back into the product" .-> P
    D e5@-. "blueprint/plan gaps" .-> B
    D e6@-. "blueprint/plan gaps" .-> C
    C e7@-. "blueprint gap found while planning" .-> B
    e1@{ animate: true }
    e2@{ animate: true }
    e3@{ animate: true }
    e4@{ animate: true }
    e5@{ animate: true }
    e6@{ animate: true }
    e7@{ animate: true }
    e11@{ animate: true }
    e9@{ animate: true }
    e10@{ animate: true }
    classDef user fill:#0969da,stroke:#0550ae,color:#ffffff
    classDef chained fill:#6e7781,stroke:#57606a,color:#ffffff,stroke-dasharray:4 3
```

(`setup` **prints** the chain `product` → `architecture` → `blueprint` and
offers to start the first one; it runs none of them, because
each resolves its own mode and reports what it did. The one arrow back into
`setup` is `architecture`'s own: having recorded the stack pins and materialized
nothing, it invokes setup in-session so
[the materialize pass](#the-materialize-pass) lands them. Blue marks who prompts
them. Fully internal machinery never appears in the flow: the
[git work](#git-work) of every command runs through bootstrap's `git:*` tasks,
`/vwf:docs-sync` closes
every run that changes reality (and is yours to run after ad-hoc work), the six
execute subagents and the reviewer subagents run inside their commands, and
`handoff`/`recall` are session utilities you reach for only when a session runs
long. `/vwf:design` sits outside the chain: you run it any time after
`architecture`, and `/vwf:plan` halts a UI flow whose design does not match its
contract.)

`/vwf:setup` runs once per repo (re-run to reconcile the format), and hands you
the chain rather than walking it. From there on, **`/vwf:product` is the front
door for every product change** — adding, updating, or retiring features and
goals — with `architecture` following when the system's shape changes; the look
is designed in Claude Design with `/vwf:design`, outside the chain. Any
foundation change ends in a `/vwf:blueprint` sweep, which loops flow by flow
(deriving the entities, schemas, and API operations each flow stands on) until
the **whole product** is covered again — including a whole-product coherence
review — and re-stamps that coverage (`plan` refuses to run without it), then
offers to plan the top slice. Building is **one command per cycle**:
`/vwf:plan <slice>` resolves the slice's unbuilt dependencies into a **chain of
small plans** (each behind its own gate, executed in order — never one plan
swallowing its dependencies), each approved folder is committed and pushed, the
launch line follows once nothing at the backlog's priority is left to plan,
`execute` runs it in a fresh context and a dedicated worktree, asking you only
what the plan missed and what to do about a gap that still blocks after three
fresh attempts. It lands per the consent the folder recorded, stamps the covered
blueprint docs' `implementation:` state as it lands, and archives the folder
itself when no gap is open; one left live is archived when you ask and each open
gap has a decision. `execute all` runs the whole queue, [one session for each
plan](#run-all-plans-in-parallel), in parallel where the parents of the plans
allow it. After you deploy, `verify` checks the environment (and, on a clean
production pass, offers to freeze the released API contracts) and `feedback`
routes what production says back into the product. When execution exposes a hole
in the blueprint or plan, `vwf` captures it and loops back to fix the source —
never silently working around it.

Work with **no blueprint slice behind it** — tooling, CI, a docs tree, a
refactor, a repo the blueprint does not describe — never enters this chain at
all: it goes to [`/vwf:change-plan`](#vwfchange-plan), which sits beside the
chain and reads no blueprint, and then, in a fresh context, to the same
[`/vwf:execute`](#vwfexecute), which reads the blueprint only for a plan that
covers one.

## The documents it maintains

`vwf` keeps everything in version-controlled Markdown under `docs/`. The
blueprint is the desired state; the plans are the changes you apply to reach it.

```text
.config/
└── vwf.yaml                     # the vwf config — how vwf operates here (stamp,
                                 # enforcement opt-outs, knobs)
docs/
├── blueprint/                   # the always-current blueprint (desired state)
│   ├── product.md               # problem, users, measurable goals, slice priority
│   ├── registry.yaml            # machine-readable Project Registry (what every command parses)
│   ├── architecture.md          # system shape, in prose + a diagram (its human view)
│   ├── design-system.md         # a pointer to the Design System artifact (if UI),
│   │                            #   or the full contract on the text-only path
│   ├── conventions.md           # cross-cutting decisions (auth, errors, …)
│   ├── environment.md           # per-project env-var/secret catalog (names, never values)
│   ├── flows/                   # the PRIMARY unit — grouped by project, numbered
│   │   ├── index.md             # flow catalog (per-project sections) + inter-service contracts
│   │   └── <project>/           # one group per registry project owning the journeys
│   │       └── <NNN>-<flow>/    # NNN designated: 100 = home, 010/020/030/040 entry,
│   │           │                #   110–890 product, 910–950 account and audit screens
│   │           ├── index.md     # the PLATFORM-AGNOSTIC contract: trigger, actors,
│   │           │                #   steps, jobs, sequence diagram, acceptance
│   │           └── <platform>.md # one per implemented platform (mobile, tablet,
│   │                            #   desktop, site, webapp, auto, watch, tv,
│   │                            #   spatial) — screens (coded rows +
│   │                            #   per-screen components blocks), plus a
│   │                            #   per-screen Metadata block on site/webapp
│   ├── entities/                # the supporting data contracts
│   │   ├── index.md             # entity catalog + product-wide ER diagram
│   │   └── <entity>/            # index.md (lifecycle, relationships, invariants)
│   │       ├── index.md         #   + schema.yaml (the data model, JSON Schema)
│   │       └── schema.yaml
│   └── apis/                    # authoritative API contracts (OpenAPI 3.1)
│       ├── <project>.openapi.yaml  # one per API-publishing project
│       │                           # (a project declaring `service`)
│       └── released/            # frozen production snapshots — the release
│           │                    # record backward compatibility is enforced against
│           └── entities/        # every entity's schema.yaml, frozen at the same
│                                # release moment — <entity>@<date>.schema.yaml
├── plans/                       # plan folders, cycle and change alike
│   ├── index.json               # the plan index — base repo only, one per product
│   ├── <date>-<HHMM>-<slice>/   # a cycle plan: index.json (covers/requires/
│   │                            #   backlog, consent, unit state, gaps) + a prose
│   │                            #   index.md + a file per unit; an earlier plan of
│   │                            #   several also has docs-owed.md, the documents it
│   │                            #   makes untrue, for the last plan to correct
│   ├── <date>-<name>/           # a change plan, the same shape
│   └── archived/                # retired folders, whole
│                                # (the backlog is not here — it is a project on
│                                #   the repo's forge, /vwf:backlog's alone)
└── runbooks/                    # operational runbooks (incident-response foundation)
    └── postmortems.md           # postmortem stubs /vwf:feedback incident appends
```

Each flow doc holds one journey end to end — who triggers it, the steps across
entities and services, the screens and jobs it needs, and the acceptance
criteria that prove it. Each entity doc is the data contract under those flows
(`Used by:` links them), with its authoritative shape in `schema.yaml`. Flow and
entity docs carry an `implementation:` frontmatter stamp the pipeline maintains
— the blueprint always knows what's built. The **Project Registry** is its own
file, `registry.yaml`, which `blueprint` and `plan` parse to map a flow's
sections to the right project by `type`; `architecture.md` is the prose view of
the same facts and no command reads it.

The registry carries **no stack**. Which technology each project is built with
lives in `.config/vwf.yaml`, as a structured block naming the template you
picked plus its frameworks and key dependencies; its languages and package
manager are the bootstrap tools linked to it. That split is not
bookkeeping: it means no blueprint-authoring or reviewing surface can see a
technology name, so a blueprint that mentions your database, cloud, or payment
vendor fails review by construction. Docs say "the datastore" and "the payment
provider", and stay true when you swap either.

## Structure

Structure is a **menu**, like stacks. `vwf` ships three topology templates and
`/vwf:setup` presents the one it detects for confirmation; the choice and its
reason land in bootstrap's `.config/bootstrap/repo.toml` (`repo.topology` and
`repo.topology_reason`, written through `bootstrap config`) and are never
re-litigated.

| Topology     | What it is                                             | `docs/blueprint/` lives |
| ------------ | ------------------------------------------------------ | ----------------------- |
| `repo`       | One codebase, deployed as a whole                      | the repo root           |
| `monorepo`   | One VCS repo, several independently-buildable projects | the repo root           |
| `multi-repo` | A group of repos coordinated by a **base** repo        | the base repo           |

The deciding question isn't project count — it's whether the product's code can
share **one dependency graph and one release cadence**. Yes → `monorepo`. No →
`multi-repo`. A Flutter app beside a TypeScript backend is the classic no: store
review can't sync with continuous deploy, and Dart can't share a dependency
graph with TypeScript.

A multi-repo product has a **base repo** holding the blueprint, the config and
the plan index — and no product code — plus one or more **members** holding the
code. The members live in the base's `.config/bootstrap/repo.toml`, one
`[members.<name>]` table each with its `folder`, clone `url` and `type`, which
`/vwf:architecture` writes through `bootstrap config`; which member holds a
project is `projects.<name>.repo` in `.config/vwf.yaml`. How each member is
wired is its `type`:

**`type = "submodule"`** (recommended) — the members are git submodules, so one
`clone --recurse-submodules` reproduces the product at a known-good set of
commits, and the pointer commits record which member versions were ever
consistent together:

```text
my-product/           # base repo — vwf lives here
├── .gitmodules
├── docs/blueprint/   # the vwf bundle (one per product)
├── docs/plans/index.json
├── backend/          # submodule — a monorepo
│   ├── projects/     # api · worker · web · ops
│   └── packages/
│       └── common/   # the shared kernel
└── app/              # submodule — a single repo (Flutter)
```

**`type = "sibling"`** — the members are ordinary repos cloned next to the
base. Nothing wires them in git, so the repo facts do it: the base's
`[members.<name>]` table names each one (with the git URL to clone it from), and
each member's own `repo.toml` carries bootstrap's `[home]` pointing back,
written by bootstrap's sync when `setup:configs` runs from the base. That
back-link is load-bearing —
without it, running `/vwf:plan` from inside a member would find no config and
report a perfectly onboarded repo as un-onboarded.

```text
~/Projects/acme/
├── acme-product/     # base repo — docs only
│   ├── docs/blueprint/
│   └── .config/bootstrap/repo.toml   # [members.*]
├── acme-api/         # plain repo
│   └── .config/bootstrap/repo.toml   # [home]
└── acme-app/
    └── .config/bootstrap/repo.toml   # [home]
```

**`type = "folder"`** — a member folder inside the base repo's own tree that is
not a submodule. It is not a repo of its own: it has no `[home]`, no separate
worktree, clone or landing, and its work is the base repo's work.

**Not every member has to be on your machine.** A twenty-repo product doesn't
fit on one laptop, and vwf detects what's present on every run rather than
recording it — presence is per-developer state, not a property of the product.
When a command needs a repo you don't have, it offers to clone it; decline and
it proceeds with that project excluded and **says which projects it couldn't
inspect**. `/vwf:execute` is the exception: it offers nothing and stops, naming
the missing repo and its clone command, since it can't write code into a repo
you don't have.

**Where plans live:** a plan lives in the repo whose code it changes, and the
base repo keeps a thin `docs/plans/index.json` — one row per plan folder of
either kind, the queue `/vwf:execute next` reads — one file for the
whole product. In a `repo` or `monorepo` product that's the one checkout, so the
rule costs nothing.

Existing repos whose layout differs from their topology's suggested grouping get
a **written recommendation** from `/vwf:setup` — never a move. setup writes and
moves documentation only; every source-layout change, in-repo or across a repo
boundary, is named in the report with its target layout and left to you.
Recording a decline under `enforcement:` stops the proposal recurring, not the
finding: `/vwf:doctor` keeps reporting it. Adding or removing a repo later is
incremental, and removing one **archives** its blueprint docs rather than
deleting them.

### Stack templates

The stack is **not** enforced — and **vwf itself ships no stack templates at
all**. It defines the axes, the `role` vocabulary and the template shape; every
actual option lives in a **stack plugin**, under whatever layout that plugin
keeps — vwf never reads one by path, only through two fixed adapter skill names.
`/vwf:architecture` presents the union across your installed plugins as a menu —
one round per project. The menu is the **whole** answer: there is no *other
(describe)* option, so an axis nothing on it fits is never recorded as a
free-text pin (see below). Each project carries exactly one role, so it picks
exactly one project template and there is nothing to merge. Install no stack
plugin and the menu is empty — since `config_format` **16** that is a
postponement rather than a dead end: vwf names the three ways forward (install
the plugin that has one, write it, or **defer the axis** as `unresolved`) rather
than coming back quietly short.

A stack is composed from **six independent axes** — you answer each one, and
they never merge because they never overlap. `project` and `repo` take a single
template; `backing` and `deploy` take a **list**, one entry per capability and
one per delivery mechanism (the deploy axis became a list in `config_format`
**16**, because a project routinely publishes to a package registry *and* ships
a container image). Since `config_format` **28** a project's stack records the
two lists as `services` and `deploy`, renamed from `backing_template` and
`deploy_template` with every slug kept:

| Axis           | Scope       | Takes                                                                                                          |
| -------------- | ----------- | -------------------------------------------------------------------------------------------------------------- |
| **project**    | per project | one template, filtered by the platforms the project declares — see below                                       |
| **backing**    | per project | a list — one entry per capability the project talks to (datastore, identity, telemetry, …)                     |
| **deploy**     | per project | a list — one entry per delivery mechanism the project ships through                                            |
| **repo**       | per repo    | one template describing the checkout — its package manager and workspace layout                                |
| **cicd**       | per project | one CI system — the slug *is* the config value                                                                 |
| **stylesheet** | per project | one stylesheet approach — the slug *is* the config value; asked only of a project declaring `site` or `webapp` |

**No slug appears in that table on purpose.** The roster is not vwf's to state:
the menu is the union of what your **installed** stack plugins declare, so it
changes with what you install, and `/vwf:architecture` is what enumerates it for
your repo. Today [stackgen](./stackgen.md) is the only stack plugin, and it
carries all six axes — the general-purpose set, the managed backing and deploy
services of each cloud it packs, and a generator for whatever no pack covers.

Since `config_format` **13** every technology and tool axis but `repo` is pinned
**per project**, so
a product can host its site on Cloudflare, its API on GCP and its worker
somewhere else again. On the `cicd` and `stylesheet` axes — the two **tool
axes** — the slug **is** the config value, so the menu pick and the
config key are one value rather than two that can disagree. Only `repo` stays
per repo; it describes the checkout, not a project.

**vwf ships no default, but it honours one the plugin declares.** A menu entry
may arrive flagged `default: true` — set in the stack plugin's own bundle, never
inferred by vwf — and that entry is what the round **preselects**: highlighted,
never assumed, with every other entry still offered and the user still picking.
At most one entry per axis **per platform** carries it — two flagged entries on
one axis are the plugin's defect when either serves every platform or their
platform lists overlap — and the round preselects the one flagged entry among
the entries it offers, after filtering by the project's platforms, so a flag on
an entry the round does not offer highlights nothing there. Where none does, the
round preselects the previous project's answer on that axis, and nothing before
that. The flag is menu state only — it reaches no config key, and a pin made by
accepting it is indistinguishable from one made by picking the same entry. Today
one entry is flagged: stackgen's static Astro bundle on the `project` axis for
`site` projects alone —
highlighted above the other three Astro bundles and the plain `html` one.

**The `stylesheet` axis is conditional.** Added in `config_format` **19**, it is
asked only of a project whose registry entry declares a `site` or a `webapp`
platform: the design system's semantic tokens are the contract and the
stylesheet is how they are realized. A project
declaring neither platform is never asked and records no key at all.

**The `design` axis is retired.** It held a project's design tool until
`config_format` **30**, whose step of [`/vwf:setup`](#vwfsetup) removes
`projects.<name>.design`: vwf designs in Claude Design alone, through
[`/vwf:design`](#vwfdesign).

**The `addon` axis is retired.** Added in `config_format` **25** for optional
Claude plugins, it retired in `config_format` **29**: no stack plugin offers an
optional tool any more, `/vwf:architecture` asks no tools round, and the
`config_format` 29 step of [`/vwf:setup`](#vwfsetup) removes the `addons:` list
and uninstalls the plugins it declared.

**An axis can also be left unanswered.** Since `config_format` **16** any axis
may read `unresolved` — deferred, not decided — which is the line
between
*defining* a product and *building* one. `/vwf:product`, `/vwf:architecture`,
`/vwf:blueprint`, `/vwf:design` and every other doc surface run to
completion with no stack chosen at all; `/vwf:doctor` reports the deferral as a
**degradation** every run and its stack-dependent checks report
`not checked — no stack resolved`; and `/vwf:plan` and `/vwf:execute` **halt**,
naming the axis and pointing at `/vwf:architecture`, because both size their
work against the pinned templates' conventions and an unresolved axis has none.
`unresolved` is not `template: custom` returning: `custom` asserted a stack that
did not exist and let the pipeline run on silently, while `unresolved` says out
loud that nobody has chosen — which is exactly why plan and execute refuse. `[]`
on the two list axes is its opposite: a decision that this project ships through
nothing, or talks to no backing service.

**Project-axis templates.** A template declares **which platforms it serves**,
and that list is what the menu filters on. One template routinely covers
several: an app framework can build four surfaces from one codebase, and a
full-stack template serves an API and its own UI — what the retired `fullstack`
role meant. **Your pin must cover every platform your project declares**, which
`/vwf:doctor` checks. Which templates exist, and what each is made of, is the
stack plugin's answer — [stackgen](./stackgen.md) states the set it ships.

**Templates ship in a stack plugin, never in vwf.** vwf has no `stacks/` tree at
all: it owns the six axes, the platform vocabulary a template declares
against, and the two adapter skill names it reaches a plugin through. So a
product gets whichever menu its installed plugins add up to, and one that
installs nothing sees an empty one.

**Why the split matters.** The same Hono + Effect service runs against Firebase
or Postgres, on Cloud Run or any container host. Before `blueprint_format` 19
all three were welded into one document, so picking `service` because you wanted
Hono silently also bought you Firestore, Firebase Auth, Temporal and Cloud Run —
none of it declared. Now a project template names no vendor and a backing
template names no framework — and a backing template is now one capability
rather than a vendor bundle, so `postgres` + `oidc` + `otel-lgtm` + `temporal` +
`audit-store-postgres`, each a stackgen bundle, is a completely vendor-free path
through vwf. That last one is the shape to notice: an audit store is its own
capability (`audit-store`), pinned beside the datastore rather than folded into
it or into the telemetry sink.

An operator back-office is `backend` / `platforms: [service, webapp]` plus the
`operator-rbac` capability (`webapp` sits under `backend` as well as `frontend`
for exactly this shape), and picks whichever project template serves both of
those platforms at once. A project shipping through a store rather than to a
deploy target (`mobile`, `tablet`, `desktop`, `auto`, `watch`, `tv`, `spatial`)
records `[]` on the deploy axis, as does an `iac` project — it *is* the deploy
path. A `cli` project pins one, because a package registry is its target;
**which** template that is is the stack plugin's answer, and vwf names no slug
on this axis or any other.

**`iac` is the one platform vwf constrains structurally.** A project declaring
`iac` must live in **its own repo** — independent, or a member of the product's
base repo — under every topology, monorepo included. Blast radius, credentials,
lifecycle and cadence all differ in kind from application code, and one repo
cannot separate them. `/vwf:doctor` raises a violation as a **blocking** finding
and `/vwf:setup` writes the extraction up as a recommendation — it moves
nothing. Recording the decline under `enforcement:` drops the finding to a
warning reported every run, and neither `setup` nor `execute` halts on it after
that. Nothing else about repo shape is enforced.

A template reaches vwf as a **payload**, never as a file: the **bundle** a pin
names — its bootstrap `tools:` and its knowledge `packs:` — with its stack facts
(**languages**, the bundle's tools of category `languages`, **frameworks** and
**dependencies**) and its **conventions** prose, carrying the layout, testing
and deployment rules. Each technology round offers the shipped bundles, the
repo's own bundles under `.claude/stackgen/bundles/`, and **compose a bundle**:
architecture proposes the slug `<project>-<axis>` for you to confirm, asks the
kind, the tools (from `bootstrap catalog --json`), the packs and the items no
pack covers, and the stack plugin writes the repo bundle. How a stack plugin
stores
that template is its own business. Picking one fills its frameworks and
dependencies into `.config/vwf.yaml`; you can then customize any of them.
**Picking is
`/vwf:architecture`'s and landing is `/vwf:setup`'s** — architecture records the
slug and materializes nothing, then invokes setup, whose materialize pass asks
the plugin for the template once per (repo, slug) and lands it in the repo that
project belongs to.

Only the axes land in the config — the conventions prose stays with the plugin,
and `/vwf:plan` and `/vwf:execute` fetch it when they run: deduped by template
slug, once per run, before any work starts. That is what they size steps and
write code against, so a fetch that fails halts rather than degrading — code
written to conventions nobody read is indistinguishable from code written to
conventions that said nothing. The prose reaches `docs/plans/` and your source,
and never `docs/blueprint/`: it names technology, which is exactly what a
blueprint doc may not.

**vwf names no language, and records none.** Since `config_format` **28** a
project's languages and package manager are not keys of `.config/vwf.yaml`:
a language is a bootstrap tool of category `languages` (`node`, `go`,
`python`, …) linked to the project, and its package manager a tool of category
`package-managers` linked the same way — read with `bootstrap describe --json`
in the repo that holds the project, and linked by `bootstrap detect --add`.
vwf holds no table of its own, and the language's name is the tool name.
`/vwf:doctor` reads
the block back and checks the repo agrees: a toolchain per linked language
tool, every framework and dependency present in the project's manifest, the
repo's
package manager and tooling — each package-manager tool's lockfile at the repo
root — the harness capabilities' tasks, health paths. Each tool a pinned
bundle's `tools:` names must be selected and, for a language or package-manager
tool, linked to the project; a
lockfile row of a retired pack kind or a `tool/` row of stackgen's retired tool
knowledge and a materialized entry with no `tools:` key are flagged too — each
of these a **degradation** remedied by
`/vwf:setup`. Doctor also runs bootstrap's `code:lsp:check` once, from the base
repo root, with a 60-second timeout on each `mise` call: each server it cannot
find is one degraded `lsp-check` row with the fix the task prints, and a missing
task (fix: `bootstrap sync`) or a failed check is one row too. The rows never
make doctor fail, but `/vwf:execute` stops a plan with a code unit on any of
them. `code:lsp:check` runs `bootstrap lsp --json`, the one call of these checks
that can read the network. It reports drift in both directions, including a
framework
doing obvious structural work that your config never mentions. A harness
capability is present when its fixed task exists in the repo that holds the
project — `test:e2e` and `test:golden` read from `bootstrap describe --json`,
any other from `mise tasks ls` — and its `harness` row reports a `dev`,
`screenshots` or `goldens` capability a project's platforms imply and its repo
lacks, as a **degradation**; a failed `mise` call, or a `mise` absent once a
platform implies a task capability, stops doctor instead.

A project no bootstrap language tool links is a **degradation**, with the fix
`bootstrap add tool <tool>` then `bootstrap detect --add` — unless every
platform it declares is `iac`, `cicd` or `misc`, which have no language tool by
nature. So is a registry project with no bootstrap `repo.projects.<name>`
entry, with the fix
`bootstrap config set repo.projects.<name> '{"folder":"<path>"}' --json`. A
project name with a character other than a letter, a digit, `_` or `-` is not a
valid bootstrap key, so that row prints no command. It tells you to rename the
project by hand in `docs/blueprint/registry.yaml` and in each `projects.<name>`
key of `.config/vwf.yaml`, then to run `/vwf:setup` and `/vwf:doctor` again.
`/vwf:doctor` reports both, and neither stops `/vwf:execute` or
`/vwf:setup`. There is no *other
(describe)* option and no `template: custom` — an axis nothing on the menu fits
has three ways forward, none of them a free-text pin. vwf is an opinionated
workflow that plans against a template's conventions, builds against its harness
and gates a UI slice on its UX contract; a stack no template defines supplies
none
of those, so a run against it would lose every guarantee *while reporting itself
healthy*. Many stacks are supported — every one of them defined by a template.

That template is the one door: a materializing adapter (the
[`stackgen`](./stackgen.md) plugin) can land a template directly in the repo's
committed `.claude/` tree through consent-gated, reviewer-gated generation —
a bundle naming the bootstrap tools it needs under `tools:`, which
`/vwf:setup` adds and links, and the knowledge packs it lands; a combination no
shipped bundle covers is composed in `/vwf:architecture` into a repo bundle
under `.claude/stackgen/bundles/`. A template carries no language facts: the
LSP servers and toolchains are bootstrap's. Nothing about the door re-opens free
text.

That landing happens in **`/vwf:setup`'s materialize pass**, once per (repo,
slug), never at the moment the pin is made — so a freshly recorded pin is
expected to sit unmaterialized until setup runs, which is the handoff working
rather than a gap. A pin whose landing you **declined**, or a repo setup has not
re-run on since, is doctor's own finding: **pinned, not materialized —
`/vwf:setup` materializes it**, blocking while the pin stands, one row per
project rather than one per language, and never confused with `unresolved`. The
axis was answered; what is missing is the artifact.

Adding a stack option means adding a template file **to a plugin**, never to
vwf. One entry per type today is a starting point, not a default.

Two placement rules ride along with the shape — seeded into each repo's
`conventions.md` and enforced by the execute reviewers:

1. **All shared schemas live in `packages/common`** — Effect Schemas, one export
   subpath per entity; no other project defines a shared data schema.
2. **All third-party integrations go via `packages/common`** — Firebase and
   every other external service are wrapped once as Effect layers; no other
   project imports a third-party SDK directly (client-side sign-in is the one
   exception).

They are joined by the **engineering baseline** — 16 centralized technical rules
seeded into `conventions.md#baseline` on the blueprint's first touch and
followed by default everywhere; only exceptions are documented. The set:
optimistic **write versioning** on every mutating write (entity docs stop
re-deciding concurrency — the default is the contract), atomic multi-document
writes, server-authoritative UTC timestamps, soft-delete by default, strict
**boundary validation** (malformed input/output rejected, never coerced — the
one rule that can never be waived product-wide), business/technical code
separation with backing services as attached resources (injected config only),
idempotency keys on every mutating operation, one error envelope, cursor
pagination, retry-only-idempotent with backoff + jitter, tolerant-reader event
consumers, **stateless processes** (every service/worker safe at N replicas),
**graceful shutdown** (acknowledged work never lost to a termination),
structured logs with no PII (logs/traces/metrics through one vendor-neutral
telemetry pipeline), integer minor units for money, and **expand → migrate →
contract** for non-additive stored-schema changes (expand and contract never
share a release, so every release stays compatible with the one before it). A
deviation lives in **two places, always**: stated on the doc it applies to and
waived under `enforcement.rules` (`baseline/<rule>[/<unit>]`) — the blueprint
reviewers flag either half missing, and the execute reviewers enforce the rules
against the code itself.

Beside the baseline sits the **principles catalog** (`assets/principles/` —
thirteen entries: KISS, YAGNI, DRY and its limits, the five SOLID principles,
information hiding, design by contract, idempotency, explicit error semantics,
least privilege). The baseline is enforced contract; the catalog is the
**judgment** applied where the baseline is silent. Every entry has the same
fixed shape — definition, smells, how a reviewer verifies it, application
patterns, and **when not to apply it**, the last section being the
anti-rubber-stamp defense: a principle recited without its limits is a slogan.
Reviewers may cite an entry to make a judgment-call finding contestable rather
than taste, and the catalog is what the `stackgen` plugin instantiates when it
generates stack skills for a technology no curated pack covers.

Alongside it sits the **delivery-pipeline contract**
(`conventions.md#pipeline`): three canonical environments — `development` (the
developer's machine, any branch, never deployed), `staging` (testers only) and
`production` (customers) — with `dev`/`test`/`prod`-style synonyms treated as
drift. Each deployed environment releases from **exactly one branch**; which
branch is the product's to choose and record there: `/vwf:blueprint`
preselects staging from `develop` and production from `main` when a repo has
both as core branches, and both from its one core branch — `main` or `develop`
— when it has one, and you confirm the pair or pick another. A deploy is
**deliberate** — an explicit act naming one
project and one environment, never a side effect of a branch push, and
re-validated by the pipeline rather than trusted from its trigger — the pipeline
**proves the commit is reachable** from that environment's branch, and **no
deploy step runs before the released project's and its dependents' tests pass in
the same run**. A staging deploy is never a release; production releases are
recorded only by `/vwf:verify`. Three further rules bind the release itself: a
flow whose declared peak rate meets the load threshold gets a staging load run
before its first production release, every production deploy states the release
it rolls back to (or records that it is irreversible), and every release-capable
run audits the lockfile — a known-critical advisory fails it, waivable only per
advisory and with a date. The contract names no mechanism on purpose: the tag
grammar `<project>-<env>-v<semver>`, the trigger globs and the reachability
check are the recommended default, owned by the CI system pinned on the
project's `cicd` axis — [`stackgen`](./stackgen.md)'s
`contracts/release-trigger.md` and its `ci-system` pack.

The **operator back-office** deserves a note. Since format 22 it is not its own
role: it is `backend` / `platforms: [service, webapp]` plus the `operator-rbac`
capability — a single app serving both the operator API and an embedded UI, and
the **sole holder of admin capabilities** (the public `service` exposes no admin
routes). The capability, not a type name, is what marks it. It is also where the
**audit store** lands: accepting the audit foundation adds `audit-store` to this
project's capabilities, because the console is the only thing that reads audit
records.

The full stack docs ship inside each **stack plugin** under its own `stacks/`
tree — never in vwf — and drive what `/vwf:setup` and `/vwf:architecture`
record.

## Commands

| Command                                                       | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/vwf:init`                                                   | Internal — shape the base repo **and every member repo** (config layout, task library, gates, hygiene files, a licence on a public repo, the forge's default branch and branch protection), each in the mode its tree decides — `blank`, `source`, `shaped` or `old layout`; the shape comes from bootstrap, through `bootstrap migrate`; reached only through `/vwf:setup`                                                                                                                                                                                                                                                                                                                                                                                             |
| `/vwf:setup [reshape]`                                        | Onboard/migrate a repo into vwf's format; `reshape` runs the repo-shape pass alone, across every member (re-runnable)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `/vwf:product [note]`                                         | The Phase −1 outcome contract — problem, users, goals, slice priority; an optional feedback note seeds the update questions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `/vwf:architecture`                                           | Bootstrap or update the system shape + Project Registry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/vwf:design <system \| flow>`                                | Build or sync the design in Claude Design, outside the chain — `system` the Design System artifact, `<flow>` one flow's screens; item by item, one preview, one consent                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/vwf:blueprint [flow]`                                       | Sweep the full-product blueprint flow by flow to complete, coherent coverage                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `/vwf:plan [slice]`                                           | Write a reviewable cycle-plan folder — a diff of blueprint vs code, deps chained as plans; interviews, records consent, commits and pushes it at hand-off                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `/vwf:execute <folder>`                                       | Run an approved plan folder of either kind in a fresh context, asking only what the plan missed and what to do about a gap that still blocks after three fresh attempts — TDD per `code` unit, code + security review at each `review` row, waves and review per `edit` unit, E2E + UX when the plan covers a slice, then land per the plan's consent; `next` picks the oldest plan that can start; `all` runs every plan that can start, each in its own session, at the same time, and a stop does not end the others                                                                                                                                                                                                                                                 |
| `/vwf:plan-management`                                        | Internal — the one writer of the plan queue: the index rows, every folder's status, the archive move, and outside a run your decision on an open gap with its record and the stamp it held, all through its `plan.mjs` script; called by the planners and `execute`, or when you ask to unclaim, archive or list, or to accept a gap of a landed plan                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `/vwf:doctor [project ... \| baseline] [prefer: report only]` | Check the repo against `.config/vwf.yaml` — LSP servers (through `code:lsp:check`), toolchains, bundle tools, manifests, harness, dependency audit, the `docs/memory/` store, leftovers of retired tools, the finished worktrees (information only), the vwf plugin at any scope (blocking when installed at none) and the base's `virajp-plugins` tool (drift when missing), the repo shape of every member, stamps. A full run's Bootstrap drift check is `bootstrap check --json` and `bootstrap sync --json --dry-run`; a missing bootstrap contract (7.0.0 or newer) is blocking; `baseline` runs the local repo-shape predicates alone, so it does not report config drift; a trailing `prefer: report only` reports the findings, offers no fix and asks nothing |
| `/vwf:verify [env]`                                           | Post-deploy: health-check + re-run acceptance criteria against the environment                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `/vwf:feedback [input]`                                       | Route production feedback to the doc/command that fixes it (`canvas` harvests the open comments on the Claude Design canvases and the Design System artifact)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `/vwf:backlog [verb]`                                         | The prioritised list of work that cannot be picked up now — a GitHub Project named for the base repo, and this is its only writer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `/vwf:change-plan [what]`                                     | Plan an ad-hoc change — work with no blueprint slice behind it — into the same folder shape, for `/vwf:execute` to run                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `/vwf:handoff [name] [prefer: …]`                             | Capture the session so work resumes in a fresh one — no name writes the reserved `next`; a trailing `prefer: the one thread is <text>` names the thread, so the skill does not ask for it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `/vwf:recall [name]`                                          | Resume from a handoff in a fresh session — no name resumes `next` and runs its continuation; prints shape-drift lines, from file reads only, when a repo has fallen behind                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `/vwf:readme`                                                 | Scan a repo and write or update its README against eight required sections                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `/vwf:docs-sync [--survey] [range]`                           | Reconcile the repo's human docs with a change that landed — README, CLAUDE.md, guides, app changelog; `--survey` returns every finding and edits nothing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

**Two are user-only** — `verify` and `recall` carry
`disable-model-invocation: true`, so the model never fires them on its own; you
decide when a post-deploy check or a session resume happens. `design` is not
among them: no skill calls it by name, but the model can start a design run when
your request asks for one. `execute` is not among them either: the model can
start it when you ask for a run, but a run must start in a session that has done
nothing else, and only you can guarantee that. So when the model starts it, its
first step asks you whether to start a **new session** or **continue in this
session** — save on a call with `--parent`, which a session of
`/vwf:execute all` gets — and `recall` still prints the `/vwf:execute <folder>`
launch line for a cap-paused run rather than launching it. It was user-only from
2026-09-16 until 2026-11-03. Its partners `plan` and `change-plan` stay
model-invocable, and that seam is live: a `/vwf:feedback` intake routes into one
or the other by name. The rest stay model-invocable because the workflow
**delegates to them by name** — `recall` resumes a paused pass *through*
`blueprint`/`plan`, `setup` runs `doctor` inside its own spine, `architecture`
hands off to `setup` once its commit lands, `stackgen-sync` runs `setup reshape`
on drift, and `feedback` and `plan` route work into
`product`/`architecture`/`blueprint`. Marking one of those user-only would
silently break the chain: the flag blocks programmatic invocation, not just
auto-triggering.

**Two skills go in the other direction** — hidden from you, reachable by a
skill. Each carries `user-invocable: false`, which keeps it out of the `/` menu,
*and* `disable-model-invocation: false`, which keeps its caller's invocation
working; a user-only skill would have made that call a silent no-op. `init` is
reached exactly two ways, both through setup: Step 0's offer, or
`/vwf:setup reshape`. `plan-management` is reached from `plan`, `change-plan`
and `execute` at every write to the plan queue, and by the session when you ask
in prose to archive a folder, accept a gap or see the queue — it replaced the
typed archive command on 2026-09-18. The two stack-adapter skills a stack plugin
ships carry the same pair for the same reason. Two is the count of **commands**
hidden this way; the [doctrine skills](#vwf-skills) are hidden too, but a file
or Claude's own judgment summons those rather than a caller.

Model and reasoning effort are **tiered per surface**, not uniform. `opus` runs
where judgment decides the outcome or where nobody reviews each step —
`product`, `blueprint`, `plan`, `change-plan` and `execute`, plus the
`blueprint-reviewer`, `blueprint-coherence-reviewer`, `execute-coder`, the
`execute-engine` agents and the code-review and security-review subagents that
run at the plan's review rows, and the ux subagent. `sonnet` runs the remaining
commands — `plan-management` included — and the writer/surveyor subagents;
`haiku` runs the one purely mechanical command (`recall`). Effort tracks the
same logic — `high` through most of the workflow, `medium`/`low` on mechanical
surfaces. No configuration can skip a gate: `pipeline.models` may re-tier a
stage, but the stage always runs and any downgrade is reported at that gate.

Under the hood each command is a **skill** (`skills/<name>/SKILL.md`) — Claude
Code's unified skills keep the `/vwf:<name>` invocation exactly as before (this
needs a recent Claude Code), and the model can also invoke them itself when the
conversation calls for one. One artifact serves both paths, which is why this
plugin ships no `commands/` directory.

### /vwf:init

`init` takes no arguments and is **not typed**: `/vwf:setup` is its only door —
Step 0's offer, or `/vwf:setup reshape`. It shapes a **product**, which is one
**base repo** and every **member repo** that base declares, in one run.
`/vwf:setup` sets up **vwf** in the base. The two are a pair and neither does
the
other's job: the repo shape, a licence and the forge's default branch and branch
protection belong to `init`; `docs/blueprint/`, `.config/vwf.yaml` and the
memory
tree stay `setup`'s. On a repo that has neither, run `/vwf:setup` and take the
offer it makes first.

**The shape is per repo; the run is per product.** A member is a repository in
its own right, and it is shaped or not on its own evidence. What is *not* per
repo
is the run: there is one survey, one plan with a section per repo, and one yes.

**[bootstrap](https://github.com/virajp/bootstrap) owns the repo shape.** Every
universal file — the tool configs, the mise files and the task library, the
gates and hooks, the branch model, the secrets tools, the ignore and attribute
files, the issue forms, the Claude plugins — and each repo's values, in its
`.config/bootstrap/` folder, are bootstrap's, and `init` writes none of them.
vwf reaches bootstrap only through its CLI and its JSON contract, and needs
bootstrap 7.0.0 or newer: `init` runs that contract check first, and stops with
bootstrap's install hint when it fails. It reaches the repo's values through one
step, the **bootstrap step**, in each repo, the base first: it runs
`bootstrap migrate --json --dry-run`, asks you each question bootstrap lists,
one at a time, and runs `bootstrap migrate --json --yes` with your answers as
`--answer <tool>.<key>=<value>` — again with any new question, up to three
rounds. In the base alone, the step's last part adds bootstrap's
`virajp-plugins` tool, which gives vwf's `.gitignore` lines and its
`vwf@virajp-plugins` plugin entry. It runs
`bootstrap add tool virajp-plugins --json --dry-run`, then `--yes`, inside the
same consent. Member repos do not get it — only the
base holds `docs/memory/` and `docs/plans/`. Where `bootstrap catalog --json`
lists no such tool, the row is skipped with a warning; a non-zero exit shows
bootstrap's errors and reports the row *stopped*, and the base still goes on to
its hygiene files, its commit and the forge pass. A base shaped before the tool
existed carries the row on its next `/vwf:setup reshape`. `init` drafts no
values of its own. What `init` writes itself is its
**hygiene assets** — `CONTRIBUTING.md`, a `SECURITY.md` unless you declined the
security contact, and a `LICENSE` on a repo you called `public` unless you
answered *none* — plus a two-line readme stub where there is no readme. Beside
them it keeps one record, `enforcement.kept_files`, and runs one pass against
the forge.

**Which repos it shapes, it resolves itself.** There is no argument and no flag,
so the set is never one it was told. The base is resolved by the membership
contract, walking up out of a member or a linked worktree, so a run started
inside a member shapes the whole product rather than the one repo you were
standing in. The members are the **union** of two sources — the submodule paths
`.gitmodules` declares, walked recursively, and the `submodule` and `sibling`
members of bootstrap's `repo.members` — deduped on realpath. A `folder` member
is shaped with the base, never as a row of its own. Where only one of the two
exists,
which is the ordinary case, that list *is* the member set. Only where **both**
exist does a path in one and not the other become a **membership disagreement**:
it is reported in the plan, naming both sources, and never shaped — settling it
by picking a side would write a repo into the product on `init`'s own authority.

**A member that is not on this machine gets a clone row, not a second
question.** An empty submodule directory or a declared sibling that is not there
is *absent*; its section of the plan opens with the command that would fetch it
— `git submodule update --init <path>` for a `submodule` member,
`git clone <url> <path>` for a `sibling` — followed by *then survey and shape
it*, and that row is covered by the same one yes as everything else. On a no
nothing is cloned and the member is exactly as absent as before. A member with
no clone source recorded anywhere gets no row at all: it is listed under
`Deferred`, unlock *add the clone source*, because inventing one would be a
guess at somebody's remote.

**Mode resolves per repo, from what its tree contains** and from nothing else —
there is no flag to override it, and setup's own blank-or-code fork is not
handed down: init re-derives it. The first row that holds decides:

| The repo carries                                                                                                               | Mode         |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| the shaped test: `bootstrap config get repo.format --json` answers `ok`                                                        | `shaped`     |
| `.config/stackgen.yaml`, or `.config/mise/conf.d/tools.toml`, `.config/mise/conf.d/env.toml` or a root `.config/mise.dev.toml` | `old layout` |
| none of those, but a **language manifest**, a **source directory**, a **root tool config**, or a `.config/`                    | `source`     |
| none of those                                                                                                                  | `blank`      |

`shaped` runs the existing-repo pipeline: the bootstrap step where the survey
reads the repo as not green, then the survey's two passes, the plan, the apply.
`old layout` runs the same pipeline with the bootstrap step always:
`bootstrap migrate` moves the old files onto its own layout, and `init` deletes
`.config/stackgen.yaml` once the repo reads green. `source` and `blank` run the
bootstrap step and the new-repo landing, plus the *Missing files* pass. A
readme, a licence, `.gitignore`, `.gitattributes` and a docs tree make a repo no
less blank — that is setup's definition, cited — and init's evidence is one item
wider than setup's: a root tool config is not code, but it is a file
`bootstrap migrate` will have to migrate, so it resolves `source` here where
setup calls the repo blank. Each repo is read on its **own** tree, so a base can
come out `shaped` while a member beside it comes out `source` or `blank`, and
each repo's section of the plan says which it got and the evidence that decided
it.

**Green, per repo.** A repo is green when it passes the shaped test and
`bootstrap sync --json --dry-run` lists no change. That dry-run writes nothing
in the repo; it fetches bootstrap's clone each run. A run that fails is *drift
unknown*, with bootstrap's own `errors` text as the reason. On a `shaped` repo
the survey runs this read before the one consent, as part of the explicit
`/vwf:setup` run you started, and the resolved-set line says so before anything
else happens.

**A tree that is not clean stops the run.** Right after the resolved set, in
every
present repo, `git status --porcelain` must print nothing. Any repo that prints
something stops the whole run before a question is asked or a file is written,
and
the report lists each dirty repo with its remedy.

**Three rounds at most**, asked *before* the plan so one yes covers all of it.
**A
round is one round for the whole product**: a question whose answer differs per
repo shows one row per repo inside its single round. `init` asks nothing about
the
repo's name, its members, its landing model or its secrets provider, which are
bootstrap's questions.

1. **A one-line brief** — for a `blank` or `source` repo with no readme, one row
   per such repo. It may be empty.
2. **The visibility** — `public` or `private`, **one row per repo**: visibility
   is
   a fact about a repo rather than a product, and a private member beside a
   public
   base is ordinary. Each row's default is **read from the forge** where the
   repo
   has an `origin` the forge CLI can answer for, and is `private` where it has
   none
   or the read fails. The answer is written nowhere in the tree; the forge is
   the
   record. Its two dependent parts are the third round, shown against these
   answers:
   - **2a — the licence** — MIT, Apache-2.0 or none, one row per repo that
     answered
     `public`. A `private` repo gets no row and no `LICENSE` — a licence grants
     the
     public rights a private repo is not offering. A repo that already carries a
     licence file — `LICENSE`, `LICENSE.md`, `LICENCE` or `COPYING`, every
     spelling
     counts — keeps it whatever it answered.
   - **2b — the security contact** — **one row per repo**, its shape following
     the
     visibility: a `public` repo's row is defaulted to that repo's own origin's
     advisories page where it has an origin; a `private` repo's row is a **free
     contact**, an email address or an internal URL, with no default. Declining
     a
     row writes no security file in that repo, since one naming a channel nobody
     watches is worse than none.

**One plan and one consent.** The plan carries, per repo, its mode and evidence,
a
clone row where it is absent, the bootstrap step, each hygiene file it would
create, a line deleting `.config/stackgen.yaml` if the repo reads green, and a
line
saying that a sync bootstrap leaves uncommitted is committed first. It asks one
question: **commit**, which commits and pushes nothing, or **commit and
push**, which lands and pushes. Where a repo's landing is `pr`, making the
worktree already pushes the new branch, so after *commit* that branch can be on
`origin` without these commits, and `init` says so with the question. Before
answering you may strike any create row, which
re-prints
the plan with that row kept and records the decision under
`enforcement.kept_files` in the **base's** `.config/vwf.yaml`; a member's keep
is
keyed by its base-relative path. That key is the one thing `init` writes into
that
file, and where the file does not exist yet `init` writes a **stub** holding
`config_format` and the `enforcement` block alone. A hygiene file the repo
already
has is kept and reported, with no record, since nothing was decided. A stop
writes
nothing and names `/vwf:setup reshape` as the way back.

**The apply order is the same in every mode**: the clone rows and the clean-tree
check once more; the bootstrap step, in each repo that takes it, the base first;
the gate, under which a repo that fails the shaped test after the step stops
there, with no hygiene file, no commit and no forge pass, and the other repos
continue; the hygiene files; `kept_files`; the commit step, members before the
base; the forge pass; the report.

**Your readme is moved, never rewritten.** `README.md` → `readme.md` is a move
in
the plan — content untouched, applied with `git mv` so the history follows the
file — and every relative link, task help line or manifest field that names the
old
spelling is one `old → new` rewrite row at its file and line. `init` writes a
stub
only where there is no readme at all, and the stub is exactly two lines: the H1
and
the one-line brief, or the H1 alone when the brief is empty.

**The landing follows the [git work](#git-work) rules.** `init` has no branch,
merge, push or conflict rule of its own, save that your *commit* answer means no
push. It asks once for the worktree, for every repo with something to land, then
makes the commits in each repo, members before the base. A repo where bootstrap
left its sync uncommitted makes two commits, the sync and then `init`'s own
files; the base's second commit also stages the gitlinks those
member
commits moved, so its record of where each member points is not left a commit
behind. A member standing on **no branch** — a detached HEAD, which is how a
submodule arrives from a plain clone — is a **refused** row in the plan naming
the
branch to check out: its shaping is deferred with that checkout as the unlock,
and
the base's gitlink for it is not moved. A member this run clones is never left
that
way: after the clone it is checked out on the remote branch whose history holds
the
recorded gitlink commit, and where none holds it the member is reported as
diverged
and deferred. History is never rewritten, nothing is force-pushed, and no
verification-skipping flag is ever passed.

**A repo with no commit is the one exception.** No worktree can be cut from it,
so it is left out of the worktree question and makes **one first commit** — the
sync and `init`'s own files together — in place, on the branch `git init` made.
bootstrap's `no-commit-to-branch` hook would refuse that commit, so for it alone
`init` skips that one hook, with `SKIP=no-commit-to-branch`; every other hook
runs, and one that refuses the commit stops that repo with the hook's output.
After *commit and push*, `init` pushes that branch when `origin` exists, and
reports `not pushed: no remote` when it does not.

**After the base lands comes the forge pass**, the one step that writes to the
forge, run **once for the product** and on **one further consent**. It sets
three
things and no fourth: each repo's **default branch** on the forge, the
**protection** on each of its core branches, and the product's **backlog
project**.
Everything else the forge holds — who may push, who reviews, required checks,
the
description, the visibility — is nobody's here. The pass never creates a remote
and never pushes: a repo takes it where its landing pushed this run, where the
first commit of a repo that had none was pushed on its integration branch, or
where it had nothing to land and its core branches are already on
`origin`. Any other repo is listed `pending` on its `Forge` line, and gets its
pass
on the run where its push finally happens.

Before writing anything it shows one table — per repo, the default branch it
will
set, the protection it will add to each branch and whether the forge already
carries one, then the backlog line for the base — and asks once: apply, or stop,
in
which case the same table is printed as the by-hand list and the run continues
to
the report. The default branch is one row per repo: its **integration branch** —
`repo.default_branch` when it has a value, else `develop` when it is a core
branch, else `main`. Nothing in the tree records the
answer — the forge is the
record,
and `/vwf:doctor`'s Forge state predicate reads it back from there. The
protection is the same on every core branch of that repo's
`repo.core_branches`, always: **no force-push and no deletion**; then **per
branch, from `repo.branches.<b>.landing`, read through `bootstrap config`** —
the branch name is checked first, and a bad branch name gets no read and the
report names the branch; where the value is `pr`, additionally **a pull
request required** (no approval count); where it is `direct-merge` or
`direct-commit` the merge task pushes the merge itself, and that rule would
refuse the model you chose. On GitHub each
branch
gets one **ruleset** named `vwf-<branch>`; on GitLab a protected branch. **A
branch
already protected in any form is left exactly as it is** and reported, never
merged
with and never replaced.

The precondition is the backlog skill's — the forge CLI on `PATH`, logged in to
the origin host — and a miss is **never a stop**: the reason goes on that repo's
`Forge` line, the by-hand list is printed for it, and the run continues. So does
a call the forge refuses, a ruleset write without admin on the repo among them.
Any forge other than GitHub or GitLab takes the by-hand list outright. The
hygiene assets' `CONTRIBUTING.md` keeps the same by-hand form for a forge the
pass
cannot reach.

**The backlog project is base only, last, and the backlog skill's.** `init`
never runs the project-creating command — a project made that way carries no
template. It invokes the skill's **missing-project procedure** by name, then
ends
there, adding no item. A project already present is reported `present` and
skipped; on GitLab the skill's own *not yet supported* line is printed and the
run
continues; a decline or a scope miss reads `pending`, and the next
`/vwf:backlog add` reaches the same procedure.

**Every run ends with the same report** — bootstrap's result, the old values
file,
files written, kept and moved, calls rewritten, and anything deferred with the
thing that would unlock it. **Those sections repeat under one heading per
repo**,
the base first and then each member by its path, every count that repo's own and
nothing totalled across repos. Then one **git** section for the whole run — the
commit, the landing and the forge one line per repo in apply order, then the
base's
`Gitlinks staged` and `Backlog project` lines. An empty section prints as
`none`.
Then two next-step lines, always both and neither of them run: `/vwf:readme` to
fill the readme the stub only opens, and `/vwf:setup` to bring the repo into
vwf's
format.

**When it runs again.** `init` is not a one-time bootstrap — it is what keeps a
repo's *shape* in step with what bootstrap ships, and drift there is silent
until the day a task is missing or a gate reads a config nobody filled. The way
to ask for a re-run is `/vwf:setup reshape`, and it is owed **after bootstrap
moves** (`bootstrap sync --json --dry-run` lists a change), **after a member is
added, removed or cloned on a machine that lacked it**, **on a fresh clone that
reports drift**, **after the forge drifts** (the re-run's forge pass is
idempotent: what still holds is reported and left alone, only what drifted is
offered), and **whenever `/vwf:doctor` says so**.

Doctor's repo-shape check is what notices between runs, through five predicates,
**per repo** — the base and every locally-present member, resolved the way
`init` resolves them — with every row printed under the repo it was found in:

- **Pack versions** — what the adapter's lockfile recorded against what it ships
  now.
- **Project ids** — a project whose pinned pack ships `p/_project/` tasks has
  its
  task group, and a task group matches a registry id.
- **Bootstrap drift** — `bootstrap check --json` finds nothing and
  `bootstrap sync --json --dry-run` lists no change. Doctor's full mode runs
  both; neither writes in the repo. `check` validates bootstrap's values, the
  branches and how each lands; each failing finding, each warning (marked as
  one) and each change or file the sync would write or remove is a drift row. A
  run that fails before its stages is one row with bootstrap's `errors` text,
  and a stale clone offline is one `not checked` row.
- **Content drift** — every file a pack copied against the hash the lockfile
  records, a mismatch re-tested with every marked position spliced out. A file
  you
  recorded under `kept_files` is skipped.
- **Forge state** — read from the forge where its CLI answers for the origin
  host:
  the default branch one of the repo's core branches, each core branch
  carrying
  some protection and, for the base alone, the backlog project present. Where
  the
  CLI is absent, not logged in or refuses a read, that repo gets one
  `not checked`
  note and no row; an existing protection short of one of the pass's rules is a
  note too. Read from the checkout instead: a repo whose one core branch is not
  `develop` but which still has a `develop` branch, locally or on `origin`, is
  a drift row — delete `develop`, or set `merge_from` on `main` through the
  bootstrap CLI.

Every one of these is `drift` or a warning and none is blocking — a repo behind
its baseline is out of date, not broken. Each row carries its owner's remedy,
each printed once: `/stackgen:stackgen-sync` for Pack versions and Content
drift, `/vwf:setup` for a missing pack lockfile and Project ids, and
`/vwf:setup reshape` for bootstrap and the forge. Two findings come before the
check and **are** blocking: no bootstrap contract — the `bootstrap` command
absent, or older than 7.0.0 — reported with bootstrap's install hint, and a repo
bootstrap's shaped test refuses, one row with bootstrap's own `errors` text (not
shaped, the old form, or a broken folder), which evaluates no predicate. A
member this machine does not carry is a blind spot rather than a finding,
reading `not present, not checked`.

Beside the predicates, doctor's full mode checks two things vwf itself needs.
**The vwf plugin**, read with `claude plugin list --json` at any scope, since
you may have installed vwf for your user rather than in the repo: an enabled
`vwf@virajp-plugins` at user scope, or one whose `projectPath` is this repo's
main checkout or one of its worktrees, passes; none is **blocking**. **The
`virajp-plugins` tool**, in the base alone: where `bootstrap describe --json`
does not list it, vwf's `.gitignore` lines are missing — one **drift** row,
whose remedy is `/vwf:setup reshape`, and the memory check does not report the
handoff ignore line a second time. Where bootstrap's catalog has no such tool,
it is a note; where the base is not shaped, the row is skipped.

Full mode also counts the **finished worktrees**. It runs bootstrap's
`git:worktree:clean` with `--dry-run`, never without it, and prints one
**information** row: how many items the task would remove, each item it only
reports, and the command that removes the finished ones. The row is never
blocking and never drift. In a base with no such task the row is **degraded**
and names `bootstrap migrate`.

Nobody has to remember that schedule. Four commands bring you to the door
themselves, each **offering** a remedy and saying nothing when the check is
clean:

- **`/vwf:architecture`** — after it writes the registry, by invoking
  `/vwf:setup`, whose Step 0 runs the check.
- **`/vwf:setup`** — after its own materialize pass, once per run.
- **`/stackgen:stackgen-sync`** — after a sync, by invoking `/vwf:setup reshape`
  in-session.
- **`/vwf:recall`** — at session start, as printed lines from doctor's
  `baseline` alone: Pack versions, Project ids and Content drift, with no mise
  task and no bootstrap command but the contract check and the shaped test. So
  recall does **not report config drift**; Bootstrap drift and Forge state stay
  doctor's full mode and setup's Step 0.

A second run on a shaped **product** with nothing to do produces an **empty
plan**
and says so — and that empty plan still carries a section per repo, each reading
nothing, because a plan naming only the base would leave you unable to tell a
member
that was checked from a member that was skipped. The bootstrap step does not run
on
an empty plan, and the forge pass still reads the forge. A declined write is a
recorded deferral, never a halt — run `/vwf:setup reshape` whenever.

### /vwf:setup

Run this to **onboard a repo** — new or existing — into vwf's format, and re-run
it after upgrading vwf to bring the tree back to the current format.

**`/vwf:setup reshape` is the shape pass alone.** It skips the mode fork
entirely: `init` runs — surveying, showing its one plan, taking its own consents
— its report prints verbatim, and setup stops. No validation, no stamp, no
doctor, no commit; a re-shape writes exactly one key into `.config/vwf.yaml` —
`enforcement.kept_files`, the record of a hygiene file you chose not to land —
and nothing else in it (a repo's values go to its `.config/bootstrap/` folder,
through `bootstrap migrate`), so a user who wants both runs `/vwf:setup` again
afterwards. It is also the line `/vwf:doctor` prints for a row about bootstrap
or the forge state, so most runs of it arrive from a drift row — or from one of
the commands that now offer it in-session: setup itself after its materialize
pass, `/stackgen:stackgen-sync` after a re-sync, and `/vwf:recall`'s drift lines
at session start (see [`/vwf:init`](#vwfinit), *When it runs again*). The shape
pass includes init's **forge pass** — the default branch, the protection on
each core branch, the base's backlog project — which is idempotent on a repo
already set, so a reshape that arrives from a forge-state row sets only what
drifted. A `reshape` started **inside a member** is not a reshape of that member
alone: `init` resolves the base and runs from there, so what gets reshaped is
the product.

**Step 0 begins with a shape check, before the mode fork**, and on a multi-repo
product it asks its two things of **every repo** — the base and every member
present on this machine, the same set `/vwf:doctor` evaluates. Is the shape
*there* — that repo passes bootstrap's shaped test,
`bootstrap config get repo.format --json`, no pack slug checked — and is it
*current*, by two of the predicates `/vwf:doctor` owns, evaluated on that repo's
own artifacts. Setup first runs bootstrap's contract check, and stops with
bootstrap's install hint when the `bootstrap` command is absent or older than
7.0.0. **Bootstrap drift** is `bootstrap sync --json --dry-run`: it writes
nothing in the repository, and any change or file it would write or remove is
drift. Where it fails, or the clone is stale and offline, setup says it could
not check drift there, with the reason, and continues. **Forge state** — default
branch, both branches protected, the base's backlog project — is read from the
forge when its CLI is on `PATH` and logged in. A repo the shaped test refuses is
**unshaped**: setup shows bootstrap's own `errors` text, which says whether the
repo is not shaped, on the old form, has both forms or has a broken folder, and
`init`'s bootstrap step, `bootstrap migrate`, moves it. Any repo unshaped, on
the old layout or behind, and setup says which repos are absent or behind and
what each showed, and offers [`/vwf:init`](#vwfinit) **once for the whole
product** — a base that is current while one member is behind is still an offer,
because the shape is per repo and the product is shaped only when all of them
are. `init` is what lays the shape down and what brings it forward, and it
surveys and shapes every repo in one run of its own. That seam is why `init`
stays model-invocable — and it is hidden from the `/` menu, so this offer and
`reshape` above are the only two ways it is reached. An **absent** member is a
blind spot, never a finding. Declining is a recorded deferral, not a halt: the
repo shape and the vwf format are two different things, and a repo can be
onboarded into one without the other. The check is not Step 0's alone: it
**repeats once after the materialize pass**, so a change the pass's bootstrap
handoff made is offered in the same run rather than the next — see [the second
shape check](#the-second-shape-check) below. Setup itself never lands the
baseline — bootstrap's sync and the hygiene assets are `init`'s. The **pinned**
stacks are a different matter, and they are setup's: see [the materialize
pass](#the-materialize-pass) below.

**Step 0 resolves one of three entry paths**, once, from what is on disk, and
nothing after it re-derives the mode:

| `.config/vwf.yaml`                                       | Mode                                                                                                                                                                                                           |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| absent, and no legacy `docs/blueprint/.vwf.yml`          | `onboard` — forking on evidence between a blank repo and one with code; setup's fork only, since `init` runs its own four-mode test per repo (`blank`, `source`, `shaped`, `old layout`) and is handed nothing |
| parseable, either stamp behind — or only the legacy file | `migrate`                                                                                                                                                                                                      |
| parseable, both stamps current                           | `current` — report the stamps, print the chain, exit                                                                                                                                                           |
| present but **unparseable**                              | halt, with the parse error and two remedies                                                                                                                                                                    |

An unparseable config is never onboarded over: it still records decisions
nothing else does, so overwriting it would discard them silently. There is **no
progress key and no resume state** — re-running *is* the resume mechanism, since
a conforming repo resolves to `current` and a half-finished onboard re-detects
and produces a smaller plan.

**`migrate` is state-based, not a ladder.** It reconciles the tree against the
current format's own sources — the doc templates, the conformance bundle, the
authoring bars, the config doctrine — rather than replaying per-version steps,
resolving retired spellings through a **lineage table** and confirming by MCQ
any old spelling that fans out to more than one current one. The stamps are
drift detectors; nothing selects a migration by them, so there is no support
window.

**`config_format` 24 retires the palace.** A migrate pass that finds a
`memory:` block (`memory.wing`) in `.config/vwf.yaml`, a `mempalace.yaml` at
any depth, or a `docs/memory/planning/`, `runs/` or `doctor/` folder offers
each for removal as a numbered row, applied on consent. The stamp moves to 24
either way; a declined row stays, and `/vwf:doctor` reports it as drift. Palace
data on disk is never read, moved or deleted. The graphify and mempalace tool
files — `.graphifyignore`, the `graphify-refresh` hook, the `pipx` pins, the
`MEMPALACE_*` variables, the `graphify-out/` excludes — are not vwf's to remove:
bootstrap's migration M24 or its `bootstrap: remove […]` instruction does, and
doctor
names that remedy.

**`config_format` 25 adds `addons:`**, written `[]`: `notion` leaves every
`backing_template` and is removed, in the base and each member, under the
step's one consent, and no tool joins the list, since the `config_format` 29
step retires it. A member not cloned locally is a part not yet applied, and the
stamp stays
at 24 until it is done. The result is one numbered row; declined, the config and
the stamp stay at 24 and the next pass offers it again.

**`config_format` 26 makes every MCP server yours to install**, and no stack
plugin lands one. The step runs once: it removes
the retired `context7` and `notion` tools and their `addons:` entries; removes
a `claude-design` pin without asking (since `config_format` 30 there is no
other design tool to re-pin it to); and deletes every MCP record in each
stackgen lockfile
directly, so none survives — in the base and each member. Each accepted part is
applied and stays, a declined part writes nothing, and the stamp moves to 26
only once every part is applied; until then setup offers only what is left.

**`config_format` 27 moves the repo facts to bootstrap.** The product name, the
topology and its reason, the members and the deploy environments leave
`.config/vwf.yaml` for bootstrap's `.config/bootstrap/repo.toml`
(`repo.product_name`, `repo.topology`, `repo.topology_reason`,
`repo.members.<name>`, `repo.deploy.<env>.<project>`, `repo.release_env`), read
and written through `bootstrap config`; which member holds a project stays in
`vwf.yaml` as `projects.<name>.repo`. The step sets each value `repo.toml` does
not have yet, only removes one both files agree on, and **asks only where
`repo.toml` and `vwf.yaml` differ**, one key at a time — except a member
bootstrap's own `init` recorded as `sibling` that `.gitmodules` lists, set to
`submodule` with no question. Before the first write, each member, env and
project name that goes into a key must contain only letters, digits, `_` and
`-`; a bad name stops the step for that repo before any write, the report names
it and how to rename it, the stamp stays at 26, and the next `/vwf:setup`
offers the step again. `linkage` becomes each member's `type`, and
`.config/vwf-membership.yaml` gives way to bootstrap's `[home]` back-link: each
present member deletes the file, in its own commit before the base's, once its
`repo.home` resolves, and the report names the fix where it does not. One row
per repo; a declined row writes nothing, the stamp stays at 26, and the next
pass offers it again.

**`config_format` 28 slims the stack and moves the project folders to
bootstrap**, with `blueprint_format` **26**. Per repo, each present member
before the base: it sets each project's folder in bootstrap
(`repo.projects.<name>.folder`) from its registry `path`, made relative to the
repo that holds it; runs `bootstrap detect` and, on your yes,
`bootstrap detect --add`, which links each project's language and
package-manager tools; and reports each project no language tool links as a
**degraded** row with its fix, and carries on. In the base it renames
`backing_template` to `services` and `deploy_template` to `deploy`, every slug
kept; removes `languages`, `package_manager`, `repo.stack.package_manager`,
`repo.stack.tools` and the workspace `harness:` block — a capability is
present when its task exists, so a task the old block recorded under another
name is reported for you to rename to its fixed name; removes `path` from every
registry project; and runs `bootstrap sync`. The base's step runs only once
every member's has succeeded, and a member not cloned locally stops the step
with its name; a declined row writes nothing, the stamp stays at 27, and the
next pass offers it again.

**`config_format` 29 retires the addon axis**, in the base repo only. For each
`addons:` name it removes the plugin's key from the `claude` tool's
`tools.claude.plugins.project` — `taste-skill` is `taste-skill@taste-skill`;
any other name is reported for you to remove by hand — reading the map with
`bootstrap config get` and writing it back whole with `bootstrap config set`,
runs `mise run setup:ai`, which uninstalls it, then deletes `addons:`. A key
not shaped `<name>@<marketplace>` stops the step before any write. One consent
row covers it; an empty or absent `addons:` takes the stamp with no row, and a
base that does not select `claude` writes no map. Declined, or when `setup:ai`
fails, the stamp stays at 28 and the next pass offers it again. A plugin you
still want, install at user scope by hand.

**`config_format` 30 takes design out of the chain**, and is minimal: it
removes each `projects.<name>.design` and `design.flows_rendered`, and every
`screens/…` entry from `blueprint.remaining` (left by a skipped screen review),
then takes the stamp. It deletes and generates nothing: `docs/design/`, an old
brief under `docs/prompts/screens/` and `docs/blueprint/design-system.md` stay
where they are, `blueprint.coverage` stays as it is, and `design.projects` and
`design.design_system_id` keep their values, which
[`/vwf:design`](#vwfdesign) reads as Claude Design artifact slugs and reports
when one does not resolve. `blueprint_format` stays 26.

Whichever path runs, it detects your topology (repo, monorepo, or multi-repo
with each member's type; project roles and platforms — `watch`, `tv` and
`spatial` from an Xcode
target's SDK or an `AndroidManifest.xml` feature, Wear OS from
`android.hardware.type.watch`, Android TV from `android.software.leanback`, and
`auto` from the Car App Library metadata or `android.hardware.type.automotive`;
stacks) and confirms it with you via MCQ, then produces a **dry-run plan** of
every doc to scaffold or reconcile. On a new/empty repo it applies the workspace
structure as the default and elicits each project's stack from the
[template menu](#stack-templates) — a platform no installed plugin has a
template for leaves that axis for `/vwf:architecture` to settle rather than
halting the run. An axis setup finds **absent** on a repo architecture has not
run on is written `unresolved` and the run carries on: the one case in which
setup writes that value, and it fills an absence only — a pinned slug is never
rewritten. It also writes the product's **one** memory tree, `docs/memory/`
with its four folders (see [Memory](#memory)) — in the base repo of a
multi-repo product, merged into one that exists and never overwriting a record.
Nothing is written until you approve;
it works in a worktree, never deletes, and **never moves a source file** — a
layout that differs from its topology's grouping, and an `iac` project sitting
in another project's repo, both end the run as written recommendations rather
than as moves. It merges a vwf section into your `CLAUDE.md`, bootstraps
`environment.md` from the repo's existing env-var and secret usage
(names only), detects the repo's verification-harness capabilities (dev server,
E2E, staging mode) — each present when its task exists, so none is recorded —
and stamps the **vwf config** at `.config/vwf.yaml` — the
blueprint and config format versions, enforcement opt-outs,
and per-project nuances (a coverage-target override, a non-conventional health
path) — so a later run detects drift, and every command knows how vwf operates
in this repo (pipeline knobs). The repo facts — the product name, the
topology, the members and the verify environments — are bootstrap's, in
`.config/bootstrap/repo.toml`.

#### The materialize pass

**Architecture decides; setup pins.** A slug on a stack axis is a decision
`/vwf:architecture` made and wrote, and landing it is setup's — which is why
architecture invokes `/vwf:setup` at the end of its own run rather than leaving
you a command to remember. The pass runs **once per run, in every mode**,
`current` included: a repo architecture has just written pins into resolves to
exactly that mode, so skipping it there would skip the whole handoff.

It groups the axes holding a slug the target repo's adapter lockfile does not
name, dedupes by slug per repo, and asks the stack plugin for each one — the
invocation carrying `repo: <path>`, the member whose `projects:` list holds that
project, so a member's materialization lands in **that** member's tree and its
own lockfile, never the base's. Two members pinning the same slug each get their
own copies.

Per repo, base first, the pass runs three steps, and a declined step stops that
repo's pass. **First**, when the repo's lockfile holds a row of a removed pack
kind (`language`, `package-manager`, `toolchain-gate`, `design-tool` or
`addon`) or a `tool/` row, it asks one consent and invokes
`/stackgen:stackgen-sync`, whose one-time conversion removes those rows — a web
bundle's `ux-gate` row it re-points to the `framework/web-ui` pack — and offers,
on its own consent line, to delete the files of the removed rows that are
unedited. **Second**, for each landing it
reads the
bundle's `tools:` from the menu and, on one consent line, adds each tool the
repo does not select with `bootstrap add tool` and links it to its project with
`bootstrap detect --add` — or `bootstrap config set` when detect proposes no
link — linking only language and package-manager tools. **Third**, it asks the
stack plugin for each slug, as above.

The stack plugin copies each pack's `config/` and hands any other tools a pack
needs to bootstrap, with `bootstrap add tool`, behind its own consent line; it
never edits a file in `.config/bootstrap/` itself. A repo's secrets provider is
bootstrap's, and a value only the machine that builds a repo can answer — the
SwiftUI pack's Xcode version — is found by bootstrap's task or set by the repo
in `.config/mise/conf.d/zz-repo/`, so `/vwf:setup` gathers neither. A pack
dropped from a composition goes through the plugin's removal path, inside the
same consent, and a dropped generated component (a `@generated` ref) loses only
its recorded `.claude/` files. A pin dropped from an axis is removed by setup
itself, deleting the files the lockfile records for it on its own consent; the
dropped bundle's bootstrap tools stay selected and are named in setup's
report.

Every landing sits behind the plugin's own consent line; a landing you decline
leaves the pin untouched and is reported, an `unresolved` axis is skipped
silently, and an absent axis is written `unresolved` as above. On the spine the
pass runs before the doctor gate, so a stack that lands here is one the gate no
longer reports as missing — and a decline is the expected way to reach doctor's
blocking **pinned, not materialized**, which halts the spine and reverts the
stamp like any other. In mode `current` there is no stamp to revert: the block
is what `/vwf:doctor` reports on demand and what the next spine run stops on.

**The ordering of the shared spine is the point:** validate the bundle, *then*
write the config, *then* run `/vwf:doctor` against it — a stamp written before
validation describes a tree nothing checked. A **blocking** doctor finding halts
the run *and reverts the stamp*, so no stamped-but-unrunnable artifact survives;
a recorded `iac` decline is the one exception, noted as a degradation rather
than a halt. Past the approval gate and commit, setup **prints the chain** —
`product` → `architecture` →
`blueprint`, with `readme` optional — offering to start the first. It runs none
of them.

Every workflow command also runs a quick format check against that stamp and
nudges you to re-run `/vwf:setup` when a repo falls behind — so a single
user-level vwf upgrade reaches each repo on next use. A stamped config with no
registry yet is a **legal early state**, not drift: doctor reports it as "early
— next `/vwf:product`, then `/vwf:architecture`" and the format check stays
silent.

#### The second shape check

The materialize pass ends with **a second shape check** — the same two questions
Step 0 asked, is the shape *there* and is it *current*, over the same set of
repos, after everything the pass wrote. It exists because Step 0 runs before the
pass: a change the pass's bootstrap handoff made to the repo's bootstrap values
is drift Step 0 could not see, and without this check it would wait for the next
run. On any repo unshaped or behind, the offer is made exactly as Step 0 makes
it — the drifted repos, what each showed, the one question, `/vwf:init` on a
yes, a recorded deferral on a decline — and the run continues. Every repo clean,
it prints nothing. It runs **once per setup invocation**, wherever the pass ran
— before the doctor gate in `onboard` and `migrate`, before the report in
`current` — and never a third time. A `reshape` invocation is the shape pass
itself, runs no materialize pass, and does not run this check.

### /vwf:product

The **Phase −1** foundation — run it before `architecture`. It elicits, PM
style, what no other doc pins down: the **problem** (and why now), the **target
users**, **goals with measurable metrics** (each under a stable anchor), the
**slice priority** (what to build next and why), non-goals, and the riskiest
assumptions — each assumption carrying a validation method from a closed
vocabulary with a status and evidence, and the first goal a `Re-evaluate if:`
kill criterion. A stateless `product-reviewer` subagent gates the doc — an
unmeasurable metric or a solution-shaped problem statement is a gap, not a pass.

This is what gives the rest of the workflow product teeth: `blueprint` halts
without `product.md`, every flow must declare which goal it **serves** (the
reviewer rejects a flow no goal justifies; entities trace to goals through the
flows that use them), and `/vwf:feedback` logs metric readings against it. It's
not a one-time doc — re-run it on **every product change**: adding, updating, or
retiring a feature/goal, a pivot, or a re-rank (update mode asks only about the
delta). An optional argument is a **feedback note** — how `/vwf:feedback`'s
feature-idea route hands over, as `/vwf:product <note>` — which update mode
quotes in its first question and uses to decide which deltas to ask about first;
create mode ignores it. Retired goals reconcile their inbound links, never
dangle.

### /vwf:architecture

Run this **after `product`**. It elicits your system's shape — projects, their
types, how they interconnect, where they deploy — records each project's stack
by presenting the [stack templates](#stack-templates) for its type as a menu
(one round per axis per project — including the **stylesheet** round, run after
that project's design round and only for a project declaring `site` or `webapp`
— and the menu is the whole vocabulary: nothing fitting leaves three ways
forward, none of them a free-text pin; the answer lands as a structured block in
`.config/vwf.yaml`), walks the
**product-foundations checklist** (see
[vwf skills](#vwf-skills) — one accept/adapt/skip question per elective
foundation and accept/adapt/defer per core one, recorded as cross-cutting
tokens), and writes **both** `docs/blueprint/registry.yaml` — the
machine-readable registry every other command depends on — and
`docs/blueprint/architecture.md`, its prose view with a system-shape mermaid
diagram kept in sync with it. The topology and its reason, and under
`multi-repo` each member — its folder, clone url and type (`submodule` or
`sibling` from your link answer, `folder` for a member folder inside the base
repo's tree that is not a submodule) — it writes through `bootstrap config` into
the base's `.config/bootstrap/repo.toml`, never into `.config/vwf.yaml`; each
project placed in a member gets `projects.<name>.repo` in `vwf.yaml`. A
project's folder is bootstrap's too, never a registry key: for each project
whose folder exists, it runs `bootstrap config set repo.projects.<name>` in the
repo that holds it, and the plan unit that creates a missing folder sets it
then. A project, member or field name that goes into a bootstrap key must
contain only letters, digits, `_` and `-`; a bad name stops that one write, and
the report names it. Re-run it
any time the topology changes; it asks only about genuine deltas, never
re-eliciting what's confirmed.

**With no registry yet but a `product.md` in place, it derives rather than
interviews.** The structural questions — which surfaces exist, which projects
carry them, each project's role, the topology and repo placement — are read out
of the contract you already wrote and approved, each proposal carrying the
sentence from `product.md` it rests on, and corrected by MCQ one decision per
round. Anything the product contract underdetermines falls back to the same
interview as before, and a screen platform is never assumed — it makes the
design system mandatory, so each one is confirmed explicitly. With no
`product.md` either, it recommends `/vwf:product` first and offers the interview
as the fallback.

**It records the pin and lands nothing.** The stack question ends with a slug in
`.config/vwf.yaml`; no template is fetched, no repo tree is touched. When the
run is done and committed it **invokes `/vwf:setup` in-session**, whose
[materialize pass](#the-materialize-pass) lands each slug once per (repo, slug)
in the repo that project belongs to — so on a multi-repo product one invocation
covers every member the pins spread across. Setup is idempotent on a repo it
just stamped, so a run that finds everything already landed proposes nothing and
costs a pass, never a second consent.

This is the one doc that *does* name technologies and infrastructure — the
blueprint deliberately doesn't.

### /vwf:design

Builds and syncs the product's design in **Claude Design** — the claude.ai
Design and Design System artifact types, reached through the claude-artifacts
tools. Design sits **outside the chain**: run it any time after
`/vwf:architecture`, before, during or after the blueprint, as often as the
design and the contract move. The blueprint flows own **what** each screen
holds — the screens, their codes, the pinned components, the states and the
links; Claude Design owns **how** it looks and behaves. vwf never decides a
visual matter outside the design system and the design.

```text
/vwf:design system          # the Design System artifact: build, or sync it
/vwf:design place-order     # one flow's screens, on every platform it implements
```

The claude-artifacts tools load through one ToolSearch call; when they are not
reachable, the run stops with one line naming the missing connector. A run
that needs no artifact — `system`'s text-only path — never loads them.

**No design yet: build or adopt.** When no pin exists, the first run asks one
question: build a new one, or paste the URL of an existing artifact. A pasted
artifact is pinned and synced like any existing design, which brings it to the
standard below. A flow on several platforms asks once per platform, since
each platform has its own canvas.

- **`/vwf:design system`** builds a Design System artifact titled
  `<product> — design system`, with a dark and a light theme, from the
  `design-system-authoring` doctrine and `docs/blueprint/product.md`, asking
  what they leave open; a full `docs/blueprint/design-system.md` you already
  have is its input. A fresh `design-system-reviewer` gates it. Then
  `docs/blueprint/design-system.md` becomes a **pointer** — its frontmatter,
  the artifact slug and URL, and a short summary (name, themes, accessibility
  standard) — and `design.design_system_id` pins the slug. Every reader that
  needs a token or a component reads the artifact. A product with **no screen
  platform** (`cli`, `system`) takes the **text-only path**: it reads and
  writes no artifact, elicits the doc in text — Terminal UX first, when a
  project declares `cli` — and writes a full `design-system.md`.
- **`/vwf:design <flow>`** needs the design system first, and stops with
  "No design system: run /vwf:design system first." otherwise. A new canvas,
  titled `<project> — <platform>`, holds this flow's screens only; every other
  flow is added by its own run. It reports the canvas link and the play link
  of the flow's first screen.

**The vwf standard.** A design meets it when all eight hold:

1. One canvas per registry project per platform, pinned at
   `design.projects.<project>.<platform>`.
2. One page; each flow a folder `project/<NNN>-<flow>/` with one artboard per
   pinned screen code, `<CODE>.dc.html`, titled `<CODE> — <screen name>`, laid
   out as one row of boards under a note `<NNN> <flow>`, rows in flow order.
3. An index artboard linking the first screen of every flow's happy path, and
   each flow's last happy screen linking to the next flow's first.
4. Real links between screens; a sad path that ends on another screen hands
   its state over through `sessionStorage` (a link's `#fragment` never
   reaches an artboard).
5. The tweaks `theme` (`dark` | `light`), `state` (happy first, then every
   pinned sad and conditional state) and `platform` — the OS tokens: `ios` |
   `android` on `mobile`, `carplay` | `androidauto` on `auto`, the resolved OS
   tokens on any other device platform with two or more.
6. Every platform shows its frame, always, with no toggle; `site` and
   `webapp` show a desktop browser frame at 1440×900 with a `width` tweak
   `1440` | `390`. The chrome is markup inside the artboard.
7. The Design System artifact installed on the canvas.
8. Every component and state the flow pins present on its screen.

A link to a screen another flow homes points at that flow's real board; when
the board does not exist yet, vwf writes a stub at the same path, which that
flow's own build replaces in place. `design.viewports` keeps frame sizes only;
the standard sets each platform's OS list.

**An existing design: the sync.** When the design exists, the run reads it and
lists every item: each **difference** from the flow contract (codes,
components, states, links), each **gap** in the standard (for the design
system, in the `design-system-authoring` checklist), each **open comment** on
the flow's boards or on the Design System artifact, and each **orphan** board
the contract no longer names. You decide each one: the **design wins** (a
contract change, handed to `/vwf:blueprint` — this skill never edits a flow
doc), the **contract wins** (an edit to the artifact; a standard gap is always
one), or **each wins in part**. A comment that asks for nothing can be
**declined**. vwf shows **one preview** of every artifact edit, every comment
reply and resolve, and every contract change, and applies them after **one
consent**; a decided comment gets a reply with the decision and is resolved.
A canvas flow folder that matches no flow is one item: a new flow (the design
proposes its contract, through `/vwf:blueprint`), the rename of a named flow,
or an orphan to remove. A flow that has neither a contract nor a folder on any
canvas stops, naming `/vwf:blueprint`.

The artifact edits and the contract changes are independent writes: when one
fails or you decline it, the next `/vwf:design` lists what still differs, and
[`/vwf:plan`](#vwfplan)'s design gate halts until the two match. A publish
names the version vwf read; when someone changed the artifact meanwhile, vwf
reads it again and asks only about the items on changed boards. vwf keeps no
brief, no mockup, no render and no hash of the design.

**A pin that does not resolve** — an old tool's id, a deleted artifact, one
you cannot open — is named, and the run asks the build-or-adopt question again
and replaces the pin with your answer. A changed pin is committed per the
[git work](#git-work) rules.

### /vwf:blueprint

Maintain the desired end state of the **whole product**. A run is a **sweep**:
it derives a coverage worklist (every product goal served by a flow, every flow
reviewed, every entity/schema/API operation a flow references authored and
reviewed, every registry surface represented, every UI project carrying its
**mandatory standard flows** and every `audit-store` project its **standard
entities** — see below) and works through it **flow by flow** until
whole-product coverage holds and a **whole-product coherence review** passes —
then stamps `blueprint.coverage: complete` in `.config/vwf.yaml`. `plan` refuses
to run until that stamp is complete, so a half-blueprinted product can't leak
gaps into code. Stopping early is fine — the stamp records what remains, and the
next run picks it up.

```text
/vwf:blueprint                # sweep from the top of the worklist
/vwf:blueprint place-order    # start the sweep at one flow (or entity)
```

**Standard flows.** UI projects carry a canonical flow vocabulary with exact
slugs — `splash`, `signin`, `home`, `onboarding`, `settings`, `notifications`,
`profile`, `delete-account`, `recover-account`, `audit-history` — with per-role
mandates: a project on a device platform
(`mobile`/`tablet`/`desktop`/`auto`/`watch`/`tv`/`spatial`) must have `splash`
and `home`; one on a browser platform (`site`/`webapp`) must have `home`
(`splash` optional). A project with no screen platform — `cli`-only or
`plugin`-only — is exempt: the standard slugs are screen journeys a terminal
tool or an extension has no equivalent for. A project whose registry entry
carries an **Auth & identity capability** must additionally have `signin` — and
with it `profile`, `delete-account`, and `recover-account` (an account you can
sign into can be viewed, recovered, and deleted). A project declaring the
**`audit-store` capability** — which is what accepting the audit foundation
writes onto the console — must additionally have `audit-history`, the operator
read surface over the audit record. A missing mandatory standard flow is a
coverage hole like any other — waivable per flow under `enforcement.rules` in
`.config/vwf.yaml`, with a reason, never re-asked. The slugs are exact: a
`login` or `account` flow whose journey matches is proposed for a consent-gated
rename (links, catalogs, and canvas join keys move together), never renamed
silently.

**Standard entities** are the same idea one level down: an entity every product
owes once the foundation or capability that triggers it is accepted. There is
one today — **`audit-event`**, obliged by the audit foundation and signalled per
project by `audit-store` — carrying its field floor, its append-only rule and
its ids-never-PII rule. It is authored like any other entity and reviewed
against the same bar; standard only means the contract starts filled in rather
than blank. A missing one is a coverage hole, waivable per entity under
`enforcement.rules` exactly as a standard flow is.

Flows live **grouped by the registry project that owns the journey**, and a flow
folder holds two kinds of file: **`index.md`** — the platform-agnostic contract
(purpose, trigger, steps, diagram, jobs, acceptance; **no screens**) — plus one
**`<platform>.md`** per platform that implements the journey, carrying only that
platform's screens. A non-UI flow is `index.md` alone. Because the platform is
the *filename*, the flows tree and the design-brief tree have the **same shape
and the same names**.

**Plugin projects are blueprinted too, as of format 23.** Every other `system`
platform (`packages`, `iac`, `misc`, `cicd`) is registered but exempt from
blueprint coverage; **`plugin` and `cli`** are the two carve-outs. `cli` is
excepted because since vwf 19.1.0 it belongs to the `system` list as well as the
`frontend` one, and a tool's coverage must not turn on which role its project
carries — the same CLI would otherwise be covered or exempt depending on how it
was typed.

A `plugin` project's flows are its **invocable** extension points — one per
registration something can *trigger* (a command, an invocable skill, a hook). A
**subagent** is a step of the flow that dispatches it and **auto-applying
doctrine** is a Reference on the flows it governs: neither has a trigger or an
outcome of its own, so neither is a flow. Narrowed in 19.2.0 from *one flow per
skill, agent or hook*, which measured at 102 flows on a repo shipping fifteen
plugins from one project — a sweep nobody completes.

**Numbers are designated, not invented.** One number line per project:

```text
010 splash · 020 signin · 030 recover-account · 040 onboarding
100 home          ← the anchor: every UI project, always
110 … 890         ← the product's own journeys, gap-numbered by 10
910 profile · 920 settings · 930 notifications · 940 delete-account
950 audit-history ← the console's, once the audit foundation is accepted
```

So `home` is `100` in every product you ever blueprint, and its screens are
always coded `100a`, `100b`, … Deviating takes a waiver, like any other enforced
rule.

**Ten platforms, one vocabulary** — `mobile`, `tablet`, `desktop` (a natively
installed app), `site` (a browser-delivered content surface), `webapp` (the
browser-delivered application), `auto` (in-car), `watch` (on the wrist), `tv`
(the living-room screen), `spatial` (a headset), and `cli` (a shipped
command-line or TUI tool). The names are form factors, not vendors: `mobile`
already hides iOS/Android, so **`auto` covers CarPlay and Android Auto
together**, with their template differences recorded as deviations inside
`auto.md` — and likewise `watch` covers watchOS and Wear OS, `tv` covers tvOS
and Android TV, and `spatial` covers visionOS, Android XR and Quest. Unlike
`auto`, which is declared alongside `mobile`, each of those three may be
declared alone, since each can ship as a standalone app. One difference is not a
deviation: an **OS-specific feature** — one OS offers it inside the form factor,
the other does not, such as the Dynamic Island inside `mobile` — is declared in
the platform file's `features:` frontmatter list, each entry naming the feature
(`name`), where it applies (`scope` — on `mobile`, `ios`, or the Android device
family `android:samsung` or `android:oneplus`, a label only, since the stack
detects the feature by a capability check) and the **required** `fallback` the
other OS, or a device without the feature, shows; the blueprint reviewer returns
a gap for a missing fallback or an unknown scope, and no vendor token is added.
All four are device platforms, and each carries its own interaction rules in the
blueprint contract: in-car screens for a driver, glanceable wrist screens driven
by the crown and complications, focus-based navigation with a remote at ten
feet, and gaze and pinch across windows, volumes and immersive spaces. Inside
each device form factor, one closed **OS vocabulary** names the operating
systems it runs on — `mobile` and `tablet` `ios` `android`, `desktop` `macos`
`windows` `linux`, `auto` `carplay` `androidauto`, `watch` `watchos` `wearos`,
`tv` `tvos` `androidtv`, `spatial` `visionos` `androidxr` (Quest has no token).
A token names an OS inside the platform, never a platform of its own: it is the
OS part of a `features:` scope (the text before any `:`, so `android:samsung` is
`android`), and it picks a platform's canvas frames, so an entry shows on the
frame of its own OS and its fallback on every other. `cli` is the one platform
with **no screens**: it takes no platform file and never reaches the design
canvas — what it requires instead is the design
system's **Terminal UX** section. An in-car journey is therefore a *platform
file of the same flow* — `100-home/auto.md`, same number, same steps, its own
screens — not a separate subset flow. Which platforms a flow implements is
elicited per flow (signing in while driving makes no sense) and listed in the
contract's Platforms table.

Per flow, `blueprint` elicits the journey with you under the
**`blueprint-authoring`** doctrine — trigger and actors, the ordered steps,
consistency and failure handling, the screens and jobs the flow needs (each
screen down to its **components and their rules**: what it displays, when a
button is clickable, what content is product-decided), and its acceptance
criteria — then derives what the flow stands on: each referenced entity
(`entities/<entity>/index.md` + its `schema.yaml` data model), the API
operations it names (per-service OpenAPI contracts under `apis/`), the flow
catalog, and the product-wide ER diagram. Screens point at the design system;
`conventions.md` picks up any cross-cutting decision raised.

**A web surface also says what it is to the outside.** Since `blueprint_format`
**25** every Screens row on a `site` or `webapp` platform file carries a
**Metadata block** headed by the row's code — `title`, `description`, `index`
(whether the page is offered to search and listed in the product's public page
index) and `image` (the picture a shared link shows, `default` or a slot of the
screen's own). A `webapp` pins all four only when its registry entry declares
the `seo` capability; without it, `title` alone. A `site` carries the full set
always — a site is public by definition. Mobile, tablet, desktop, `auto`,
`watch`, `tv` and `spatial` platform files carry no such block at all: those
surfaces state nothing about themselves to anyone outside the product.

The **product-wide** half of that lives in two places, never repeated per
screen: the text facts — site name, the default description a page falls back
to, the social handle, the content locale and what the organisation states about
itself — under `conventions.md`'s `#web-metadata` anchor, and the **visual**
assets — the favicon source mark, the 1280×640 social preview and the theme
colour as a token role — under the design system's **Brand assets** section.
Both sections are present only when some project declares `site`, or `webapp`
with `seo`, and are omitted entirely otherwise.

**The look is the design's, not the blueprint's.** A Screens section names
each screen's components and states and defers the look to Claude Design: a
flow with screens never waits on a design system, and the blueprint pass renders
nothing. When the design system exists, the reviewers check the component names
a screen pins against it; when its pin does not resolve, the pass asks you
whether to skip that check for this sweep or fix the pin with
`/vwf:design system`. To see or design a flow's screens, run
[`/vwf:design <flow>`](#vwfdesign) — at any time; [`/vwf:plan`](#vwfplan) is the
one design gate.

Complicated contracts are **drawn, not just tabled**: every flow carries a
mermaid sequence diagram (failure branch included), an entity lifecycle with
three or more states carries a state diagram beside its transition table,
`entities/index.md` carries the product-wide ER diagram, and `architecture.md` a
system-shape flowchart kept in sync with the registry. Diagrams are views of the
authoritative tables — the reviewers flag one that adds, contradicts, or goes
missing.

A fresh **reviewer subagent** checks each written doc against its completeness
checklist (flow or entity mode), plus a **code-independence guardrail** that
flags any file/class/library/CSS leakage or vendor name, and returns `NO GAPS`
or a numbered list — gaps loop back to you for the specific open decisions until
the doc passes.

It also enforces **density**, which is the only bar that asks for *less*. A
completeness checklist can only ever demand more text, so left alone it is a
ratchet: docs grow until someone notices. Each doc type has a line budget and a
set of anti-patterns — rationale, revision history ("X was renamed to Y" — git
records that), restating what a link already says, prose where a table was
meant, sentence-length diagram labels, Open Questions used as a parking lot —
and a doc that is long without deciding more fails review exactly as a thin one
does. The test for any line is whether `plan` or `execute` would do something
different without it. Contract is never cut to hit a budget: acceptance
criteria, failure paths, lifecycle transitions, invariants, and authorization
rows stay at any length.

Docs that are already over budget don't wait for someone to notice. The coverage
survey counts lines like any other condition, and each over-budget doc becomes a
worklist entry the sweep clears by dispatching a **condenser** subagent — a
rewrite that cuts commentary and carries every decision through unchanged.
Because condensation *decides* nothing, it needs no elicitation: the sweep works
the queue unattended, and the only things that reach you are the contract holes
a cut exposes (a guard that lived only in a diagram label, say). A doc whose
every remaining line is load-bearing is reported as honestly over budget and
clears — it never holds the coverage stamp hostage. When the worklist empties, a
**coherence reviewer** walks every flow end-to-end across entities, schemas, and
API contracts — the cross-doc gaps per-doc review can't see (a step whose state
change no lifecycle allows, data no schema holds, an operation no contract
defines, a breaking change to a released API) — and coverage stamps complete
only after it returns clean. The blueprint is permanent and product-wide; it is
never feature-scoped. Renaming or deleting a flow or entity triggers an
inbound-link reconcile, so no other doc is left pointing at a doc that moved.

### /vwf:plan

Produce reviewable plans for one slice of the blueprint:

```text
/vwf:plan place-order        # a flow (searched in flows/ first)
/vwf:plan entity/order       # an entity data contract
```

A plan is a **diff**. `plan` reads the desired state (the blueprint slice +
schemas + API contracts + conventions + registry) and the actual state (the real
code the registry maps the slice to), then writes only the delta — what exists,
what's missing, what changes, and the order to do it in — as a **plan folder**,
`docs/plans/<date>-<HHMM>-<slice>/`: an `index.json` holding every structured
fact (the units, the rulings, the gates, the consent, the release levels), an
`index.md` holding the prose, and one `NN-<unit>.md` per unit, the same shape
[`/vwf:change-plan`](#vwfchange-plan) writes. The planner writes `index.json`
once and checks it with `plan.mjs validate`; every later change to it is one
field or one list entry, through the same script, save a move of units between
waves, which is one `plan.mjs rewave` call. Units are
ordered for TDD: each names the failing test that defines "done", its owned
paths, the ruling it carries and the gate lines it must pass.

Four guardrails keep a plan from building on a gap — which is what keeps
`execute`'s run-time questions to what the plan missed and to what a stalled
review loop leaves: it **halts unless the blueprint coverage stamp reads
complete**; it **halts on a stack no template defines, and on one nobody has
chosen yet** — once the chain is resolved it runs `/vwf:doctor` scoped to the
chain's projects and stops on any blocking finding (a degraded row is reported
and planning continues), and it stops outright on an axis reading `unresolved`,
naming it and pointing at `/vwf:architecture`, because a plan's units are sized
against the selected templates' conventions and an undefined or unchosen stack
has none (it asks no LSP question: a **missing LSP server** stops `/vwf:execute`
on a plan with a code unit, and `consent.lsp` is retired); it resolves the
slice's **dependency chain** — every flow or entity the slice stands on whose
`implementation:` stamp isn't `complete` becomes **its own plan**, planned
dependency-first behind its own gate and linked by the `covers`/`requires` lists
of `index.json` (a genuine dependency cycle collapses into one plan; if the code
already conforms, `plan` offers to heal the stamp instead) — so no plan swallows
its dependencies and `execute` can enforce the order. The last plan of the
chain, one for each repo, has all the other plans of its repo as parents,
corrects the documents for all of them and holds the edits they have in common
([Several plans from one request](#several-plans-from-one-request)); and it
**routes blueprint gaps back to the blueprint** — a *what* question the diff
exposes (a behaviour, contract, or acceptance criterion the blueprint never
pinned down) is never settled inside the plan or parked as a risk, but fixed via
`/vwf:blueprint` first, then the diff re-derived. Only *how* questions are
decided at plan time, so an approved plan carries no open decisions for execute
to trip on. If the code contradicts the blueprint, `plan` flags the drift and
schedules conforming units — the blueprint is the source of truth; it is never
quietly bent to match the code.

The *how* questions are an **interview**, one question per turn down the same
checklist `change-plan` works, never batched; the blueprint and the code survey
answer most items before they are reached. Every ruling lands in the folder's
`decisions` list with the alternative it rejected and the unit it binds. One
item is **review placement**: where the `review` unit goes — the row at which
`execute` runs `/code-review` and `/security-review`, each in its own
`execute-engine` agent, plus the two reviewers over the branch delta. A cycle
plan gets **one** by default, in its own wave after the last code unit and
before the docs unit, covering every code unit; an earlier row is a ruling with
its reason in the `decisions` list — a boundary later units build on. Every row
sits in a wave strictly later than the units it covers, and covers every
earlier-wave unit no earlier row already covers, of any `kind`, so the commit
range it reviews and the units it covers are one set. No code unit triggers a
review by itself, and `execute` infers no row: a plan whose code units no review
row covers, or whose rows break either placement rule, is refused at its
preflight. The items [`/vwf:change-plan`](#vwfchange-plan) lists as **stated,
never asked** are stated here too, and shown at the approval gate. Three things
are always settled before anything is written: the **three gates** — the **unit
gate**, run once before each unit's commit, the **wave gate**, run once before
wave 1 and after every wave, and the **plan gate**, run once over the finished
tree — the **after-landing steps** (each recorded `run` unasked, or, when the
survey cannot decide one, asked and recorded `run` or dropped), and the
**consent block** — `merge` `true` and `end_all_run` `false`, both unasked. No
after-landing step releases anything: a release is always a hand step,
`/release` or the repo's own. The **parents** are stated, never asked: the plans
that this one needs, each with its reason, in the folder's `requires` list. The
plan can start when every parent is satisfied, and `/vwf:execute next` picks the
oldest plan that can start ([Plans form a graph](#plans-form-a-graph)). The
**release levels** are stated the same way: one entry per project the units
touch in the folder's `release_levels` list — `MAJOR` when the change breaks
users, `MINOR` for new behaviour, `PATCH` for a fix, `NONE` when no user sees it
— each with its reason, shown at the approval gate, where you change a level you
disagree with. In a chain, an earlier plan writes `NONE` with a reason that
starts with `owed: <level>`, and the last plan writes the highest level of each
project over all the plans. Its recall also reads the base repo's [backlog
project](#vwfbacklog) through `/vwf:backlog list`, since the slice in front of
it is often already an item there — and records the backlog as unreadable, with
the reason, when `gh` cannot reach it. Every matched id — and a `Bnn` id typed
before the slice, the form `/vwf:backlog next` prints — goes into the folder's
`source` list, the items the plan was made for. For each one the plan
**finishes** the item, unless the request names one part of it or a chain leaves
the rest to a later folder, when it lands **one piece** of it: a finishing id
goes into `backlog`, a piece id into `backlog_pieces`, and a piece plan writes
what remains as `- Bnn: <piece>` lines under *Parked* — at least one per piece
id, naming the chained folder where one already covers the piece. The last plan
of a chain moves the id to `backlog`. The hand-off marks the ids of both lists
`planned` through `/vwf:backlog` — the only thing that writes the project — so
no item is planned twice. It looks too for each
[`docs-owed.md`](#the-file-docs-owedmd) that no plan corrects yet, and asks once
whether this plan takes it. A landed plan's gaps close first: when a plan index
row has an open critical, high or medium gap and this plan does not take those
gaps, `plan` stops before the interview and prints the command that plans them.
A row with only small gaps gives one line, and planning continues; a row with an
open count and no categories reads as medium gaps. A slice re-derived to close
the gaps of a landed plan takes every open one, small included, and names that
folder in `gaps_of`; the hand-off sets the `open` count and the four category
counts of that folder's row to `0` and adds this plan to `gaps.moved_to`.

Nothing but a parked point's `docs/memory/gaps/` record reaches disk before the
**approval gate**: the goal and the chain position, the assumed-decisions table,
the unit map, every new dependency, the gates, the parents with their reasons,
whether this is an earlier plan or the last plan of the chain, the consent
block, the acceptance criteria the units cover, and the parked list — presented
in one message, with no confirmation per section, for *Approve & plan next*
(mid-chain), *Approve only*, or *Reject*. Once the folder is written, and while
it is still `DRAFT`, the **rulings review** runs: a fresh, stateless
`plan-rulings-reviewer` subagent reads the folder and the tree and returns the
cases the rulings leave open — an unhandled input, a contradiction, an undefined
term, a wrong citation, a falsified passage no unit owns (save a passage of a
document in an earlier plan of several, whose docs unit lists it), a gate line
that cannot run, an unverified outside fact — each with its
[category](#the-categories-of-a-gap). `plan` asks you each critical, high and
medium gap, one at a time, and writes each answer into the folder. It settles a
small gap itself, in the `decisions` list, and lists it at the hand-off. Then a
fresh reviewer reads the folder again, with no limit on the rounds, until only
small gaps or none are left. When three rounds in a row do not reduce the number
of blocking gaps, it asks you once: continue, or accept the gaps that are open.
An accepted gap also gets its [record](#how-to-accept-a-gap) at the hand-off.
These are the last questions the plan gets, and each one answered here is a
question the run never has to ask. Then the **hand-off**: the status is set to
`APPROVED`; one row is appended to the base repo's `docs/plans/index.json` — the
folder, `kind` `cycle`, the title, the target repo, `APPROVED`, the basenames of
its parents, the backlog ids; the backlog ids are marked `planned`, an edit to
the project and nothing in the tree; and the folder plus the index **land on the
integration branch** through bootstrap's `git:land:*` tasks ([Git
work](#git-work)) — never a direct commit: a worktree and a local branch of
their own, one commit there, landed on the integration branch and pushed, the
worktree and branch removed, or a pull request when that branch's landing is
`pr` — because the fresh session's worktree is cut from the integration branch
and can see the folder only once it lands there. Under `multi-repo` the folder
lands in the member whose code it changes and the row in the base — two writes.
At its self-review, and again immediately before the row is added, the planner
looks for a waiting or running plan that [owns the same
path](#two-plans-that-own-the-same-path); it makes each one a parent and says so
in one line. A row that makes a loop, or names a parent that does not exist, is
refused. Only after the landing does it **check that nothing is left to plan**,
through [`/vwf:backlog unplanned`](#vwfbacklog): the **check priority** is the
highest priority among the folder's backlog ids, or, with none, the highest
priority any open item carries, and an item is unplanned when it is `Backlog`,
or `Partially done` with no `Planned in:` line. The chain's own unplanned
elements count too. When nothing is unplanned, it prints the launch line — once,
after the last element of the chain:

```text
/vwf:execute docs/plans/<date>-<HHMM>-<slice>
/vwf:execute next
/vwf:execute all
```

When something is unplanned there is no launch line: it lists the unplanned
chain elements, then the unplanned items, and ends with the command for the next
one — `/vwf:plan <slice>` for the next chain element, which comes first, else
`/vwf:change-plan <item>` or `/vwf:plan <slice>` for the next item.
`/vwf:execute` itself is unchanged, and still runs if you type it. A backlog it
cannot read prints the launch line after one line saying the check did not run.

Then it stops — there is no approve-into-execution in the same session. The run
belongs to a fresh context — a fresh session, or a session that `all` starts —
and this one's context is the survey and the interview. Mid-chain, the next
element is planned the same way, its own folder, row and commit, with no launch
line; *Approve only* mid-chain stops with the remaining elements listed and the
`/vwf:plan <slice>` command for the next. The chain's first unexecuted plan is
the one to run first.

**The design gate.** `/vwf:plan` is the one place design can stop the build.
For each UI flow of the chain it reads the flow's boards **live** on the Claude
Design canvas, for every platform the flow implements, and compares the screen
codes, the pinned components, the states and the links with the current
contract. A UI flow with no design system pin, no canvas pin, no flow folder on
the canvas, or any mismatch **halts** the plan, naming
[`/vwf:design <flow>`](#vwfdesign) (or `/vwf:design system`); so does a pin
that does not resolve to a reachable artifact. Visual edits never halt it, no
stamp is kept, and a flow with no screen platform is not checked.

### /vwf:execute

Run an approved plan folder — a cycle plan from [`/vwf:plan`](#vwfplan) or a
change plan from [`/vwf:change-plan`](#vwfchange-plan) — to completion, in a
dedicated git worktree and a **fresh context** — a fresh session that has done
nothing else, or a session that `all` starts. It is the one executor for every
plan folder. Execution is mechanical from the folder: `index.json` carries every
ruling, consent answer, unit and gate line the run needs, and each unit file its
scope, so it decides from a fixed rule set, asks you only what the plan missed
and what to do about a gap that [still blocks after three fresh
attempts](#the-stalled-loop), stops only at a few defined pause points, and ends
at a **final report** from which it lands per the consent the plan recorded. It
cannot verify the fresh context, which is why the planner's last line, once
nothing is left to plan, is the launch line, and why, when the model starts the
skill itself rather than you typing it, its first step asks whether to start a
**new session** or **continue in this session** — not on a call with `--parent`.
A new session starts with the host's tool for that where it has one; otherwise
the skill prints the launch line and stops.

```text
/vwf:execute docs/plans/2026-06-26-1430-order                 # a cycle plan
/vwf:execute docs/plans/2026-09-08-retire-repo-plan-skills   # a change plan
/vwf:execute next
/vwf:execute all
/vwf:execute <folder> --parent <session id>   # what `all` starts, and its resume
```

**The queue.** The base repo's `docs/plans/index.json` is where every approved
plan of either kind waits: one entry of its `plans` list per folder — `id` (the
folder basename), `folder`, `kind`, `title`, `target_repo`, `status`, `gaps`,
`requires` (the plan's [parents](#plans-form-a-graph)), `backlog` and
`backlog_pieces` (the `Bnn` ids of the backlog project's items the plan
finishes, and those it lands a piece of) — with a status of `APPROVED`,
`RUNNING` or `COMPLETE` and nothing else; the folder's own `status` in its
`index.json` keeps the run detail (`BLOCKED`, a pause, the worktree path), which
the index never mirrors. `gaps` is `null` until the plan lands, then
`{open, critical, high, medium, small, moved_to}`: one count for each
[category](#the-categories-of-a-gap) of the `open` entries in the folder's
`gaps` list, and `open` their sum. A `closed` or an `accepted` entry is not
counted. A later plan that takes those gaps lists the folder in its `gaps_of`,
and its hand-off sets all five counts to `0` and adds that plan to `moved_to`.
An old row can still have the key `priority`; nothing reads it. Each JSON file
is created once with the Write tool — a folder's `index.json` by its planner,
`docs/plans/index.json` by [`plan-management`](#vwfplan-management)'s `add` when
it is absent — and validated with `plan.mjs validate`; every later change goes
through `plan.mjs set`, `append`, `remove` or `rewave`, one field or one list
entry for each write, except `rewave`, which moves units and rebuilds `waves` in
one write, and reads through `plan.mjs get`. The planner adds the row at
hand-off; this skill flips it; every edit lands on the integration branch
through bootstrap's `git:land:*` tasks ([Git work](#git-work)), never as a
direct commit and never on a run branch, so the run branch never carries the
file and two plans landing in parallel cannot conflict on it.

`next` reads that index, at the integration branch's tip, with **no `kind`
filter**, and takes the oldest `APPROVED` row — by the date prefix of the
folder, then by the folder name — whose every `requires` entry — matched by
**basename**, so `docs/plans/X` and `docs/plans/archived/X` are the same plan —
is satisfied: a change requirement by a `COMPLETE` row or an archived folder
with no row; a cycle requirement when every doc it `covers` reads
`implementation: complete` in the blueprint, whatever its row says, since the
blueprint is the base's while the upstream folder may sit in a member that is
not cloned here. There is no other order. It prints the folder taken and its
`kind`, and runs it as if named, asking no confirmation. Nothing runnable → each
waiting plan with the parents that hold it, and stop. A plan in a loop is never
picked, and a named run refuses it too, with the reason `loop: <ids>`. `next`
never takes a `RUNNING` row, however stale: resuming one is
`/vwf:execute <folder>`, an `all` that takes over its own earlier run asks you
once about them, and a claim whose session is gone is released by asking the
session to unclaim it — [`plan-management`](#vwfplan-management)'s
`unclaim <folder>`, which refuses while the run's worktree still exists. It
reads folders only: a single-file plan from an earlier release is finished on
the release that wrote it, or its slice is re-run through `/vwf:plan` — the
stamp-heal drops what already conforms.

**The old markdown format stops the run.** Before it reads anything else, every
form — a named folder, `next` and `all` — tests the format: a base repo with a
`docs/plans/index.md` (with or without a `docs/plans/index.json` beside it), or
a named folder with an `index.md` and no `index.json`, is the old format, and
the run stops before any change, pointing to the
[migration guide](https://github.com/virajp/claude-plugins/blob/main/docs/plans/migrate.md).
In a local clone of this repo, paste "Read `<local path>/docs/plans/migrate.md`
and follow it in this repo." into a session in the repo to migrate, then run
the same command again. The guide gives each live folder an `index.json`,
writes `docs/plans/index.json`, and deletes `docs/plans/index.md`; a `RUNNING`
plan comes back `APPROVED`, to run again from the start, and archived folders
are left as they are. A repo with neither file has no plan: `next` and `all`
report nothing runnable.

`all` runs every plan that can start, at the same time, each in a full session
of its own. The session where you type it is the **parent**: it starts the
sessions, asks you their questions and prints one table at the end, and it runs
and lands no plan itself. See [Run all plans in
parallel](#run-all-plans-in-parallel). Plain `/vwf:execute <folder>` and `next`
need no parent.

**The start is one script call**, `start.mjs`, from the main checkout: the
format test, the `next` pick or the named folder's resolve and refusals, the
action-log start, the **start checks** and the claim, printed as one JSON
result. It no longer runs the `/vwf:doctor` skill. The start checks are
`checks.mjs`, the script doctor runs for its blocking findings, scoped to the
plan's projects — the registry projects its units' `owns` fall under, each
project's folder read from bootstrap (`repo.projects.<name>.folder`), or the
repo-level checks alone when none matches; they run no dependency audit, no
drift check and no bootstrap dry-run. A `blocking` row halts the run there, with
no claim, no worktree and no status edit to undo. The checks also run
bootstrap's `code:lsp:check` once, from the base repo root, and make one
`lsp-check` row for each server it cannot find, or one row when the task is
absent or the check fails. An `lsp-check` row stops a plan with a `code` unit
the same way, with each server's remedy, and you fix it before the run
continues; no consent applies. A plan with no `code` unit continues, writes each
row as an `lsp-check` event of its action log (a value that starts with `--`
gets a leading space), and its final report lists them. Any other `degraded` row
— a project no language tool links, or one with no bootstrap folder entry, which
the checks then skip — never stops the run and is never asked about. Then the
script **claims the row**: the folder's row is set `RUNNING`, and the folder's
`run` to the worktree and [action log](#the-action-log) paths the run will use,
in one commit — `docs: plan queue — <folder> running` — landed on the
integration branch before any worktree exists. The claim is never a direct
commit: it goes through bootstrap's `git:land:*` tasks ([Git work](#git-work)) —
its own worktree and local branch, the commit there, landed on the integration
branch and pushed, the worktree and branch removed. The script holds the
[landing lock](#the-landing-lock) during the claim, on every run, and waits up
to 30 minutes for it in one call. Under the lock it pulls an integration branch
that is behind its remote, and makes no claim on one that is ahead or diverged.
When the integration branch's landing (`repo.branches.<b>.landing`) is `pr`, the
task pushes the claim branch and opens a pull request instead; the script
returns `pending`, and the session waits for the pull request to merge before it
goes on — then runs `git:land:finish`, which removes the claim's worktree and
branch, or gives the command to run when it cannot. A landing the task's
whole-tree hook pass refuses is `failed`, never a pull request; a merge commit
whose push failed stays on the local integration branch, and the result gives
the `git push` to run. The session passes the integration branch to the script
as `--branch`; the script never assumes a name. A repo with no remote is
supported: the script reads the local branch, and nothing is pushed. The main
checkout's uncommitted changes stay uncommitted and are never part of the merge;
a claim stops when git refuses the checkout or the merge there. That landed row
is what makes a second session safe beside this one. When the write conflicts
and the row no longer reads `APPROVED`, the plan was claimed first, so `next`
picks again and a named run stops. When the row still reads `APPROVED`, the
conflict came from another row, and the script makes the claim again, five times
at most; then it refuses with the kind `busy`, and you run the command again. A
folder that `plan.mjs validate` rejects, a `DRAFT` folder, a `COMPLETE` one
whose row reads `COMPLETE` too, a plan in a loop, an unsatisfied `requires`, a
folder with no row, one whose row another session holds, and a folder not
committed on the integration branch (the planner lands it at hand-off, so the
answer is to run that again on it, or to land it by hand with the `git:land:*`
tasks, then re-launch) are each refused with the reason; `BLOCKED` or `RUNNING`
is a resume, which reads each unit's `status` and `commit` in the folder's
`index.json` and picks up at the first unit that is not done. A finished folder
whose row still reads `RUNNING` is [a landing that is not
complete](#a-landing-that-is-not-complete): that resume runs no unit and no
review, only the rest of the landing.

**Two facts from the folder drive everything after.** Whether `index.json`
has `covers` — a cycle plan, whose blueprint-bound steps run — and whether its
`units` list holds a `code` unit. A plan without `covers` skips the format
check, the acceptance and UX pass, the blueprint reconcile, gap reconciliation
and the chain forward, each skip recorded `skipped` in the folder's `stages`
with its reason, and never silent; a plan of
`edit` units alone skips the stack-conventions fetch, and the
per-unit memory recall and persist that only a `code` unit takes — an `edit`
unit's ruling is in its file. Nothing else differs by kind: the claim, the
worktree, the wave loop, the review, the gate, the report and the landing are
the same for both.

Then the preflight. The LSP check already ran at the start, so the preflight
checks no LSP server and asks nothing. Then every line
of
the folder's unit gate and wave gate, once, before the first unit — what is
written and nothing inferred; a red line
here is the branch's, not the plan's, and is reported as such rather than worked
around.

**`kind` is the switch.** Every entry of the folder's `units` list carries a
`kind` — `code`, `edit` or `review` — with its `wave`, `owns`, `depends_on` and
`model`; the unit file holds the prose alone. Within a wave, each `review` row
runs **first**, before anything else in the wave is dispatched, so the engines
see a committed tree and nothing in flight: every unit a row covers sits in an
earlier wave, which the preflight guaranteed. It runs the `review` and
`security` stages over the branch delta since the previous review row, or the
branch base when it is the first; each later round of the row reviews only the
fix commits of the round before it. A row that covers `edit` units alone runs
the `security` stage only, since the wave review has already judged those units.
Then every `edit` unit is dispatched in one message as its own subagent, on the
model its `units` entry names, given paths and never conversation context; its
report and the wave review are its whole pipeline. Under `execution: teams` the
`edit` units and the wave reviewer of a wave are teammates. A unit can send a
peer a fact or a question about a shared boundary, at most 3 messages a round,
and never waits for an answer — a point no peer answered is a `QUESTION` in its
block, which the orchestrator asks you; the orchestrator relays the reviewer's
findings to the live unit, each relay a round of the wave review, while a fresh
attempt and the fix after your answer are always a new agent; and no gate or
commit runs until every teammate is idle. A `teams` plan runs `solo`, with the
reason in the action log and the final report, when
`CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` is not `1` or when a team cannot start. A
session that `all` starts can use teams too. It never stops for this. It has the
same permission rule as a `solo` plan: a run needs allow rules or a mode that
does not prompt for its tools, and `dontAsk` does not protect a teammate, whose
mode reads `default`. Then each `code` unit runs **one at a time** through the
`code` stage to its commit. Each stage is a fresh purpose-built subagent:

| Stage      | Runs at             | Model  | What happens                                                                                                 |
| ---------- | ------------------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| code       | each `code` unit    | opus   | Implements the unit under TDD (RED → GREEN → REFACTOR) to the coverage gate                                  |
| review     | each `review` row   | opus   | Adversarial code review against the plan, blueprint, conventions, and stack                                  |
| security   | each `review` row   | opus   | Threat-models the change against the project's declared capabilities                                         |
| acceptance | once, with `covers` | sonnet | Independently maps the blueprint's flow criteria to E2E tests and runs them                                  |
| ux         | once, with `covers` | opus   | Renders changed screens, judges them against the design system, axe a11y scan; keeps no render after the run |

Then, for every wave of either kind, a **wave review**: one reviewer subagent
over the wave's diff — the edits its `edit` units have not committed yet, and
each file that conflicted in an [update](#git-work), included — against the unit
files, scoped to the contract — rulings honoured, owned paths respected,
cross-unit drift, docs falsified — never a `code` unit's code quality or
security, which the review row that covers it checks. It also gets each record
of an [accepted gap](#how-to-accept-a-gap) that the run branch made, changed or
deleted; one that no answer of yours supports is a high finding. Findings loop
back to the owning unit until only small gaps or none are left ([The review
loop](#the-review-loop)), with one exception: a docs finding in a file no unit
owns has nobody to loop to, so it goes to the docs unit, whose owned paths the
orchestrator widens to cover that passage, recorded as a closed gap and listed
in the final report. In an earlier plan of [several from one
request](#several-plans-from-one-request) it becomes one line of `docs-owed.md`
instead, with no widening and no gap. Then the **unit gate** for each green unit
and the **wave gate** — every line the plan names, each once, once every
report's `QUESTION` lines are asked and answered and no resumed unit still
works; then one commit per green unit, each staging **exactly** that unit's
owned paths — anything else that reached the index is unstaged before the
commit, so no unit's work rides another's; a `code` unit was committed inside
its pipeline on the same discipline. Units delete with plain `rm` and stage
nothing, which is the other half of the same guarantee. When another wave is
left, the run then [updates its worktree](#git-work) from the core branch.

What it does, by rule:

- **One plan, one worktree.** Isolates all work in a dedicated git worktree and
  commits every unit itself. The run **locks** the worktree as soon as it
  exists, and the lock stays until the completion write has landed, so no
  [cleanup](#git-work) removes it. The run state it writes to the folder's
  `index.json` (each unit's `status`, `commit` and `rounds`, the `gaps` list)
  rides the same commits. It merges only at the landing, per the plan's consent;
  where the integration branch lands by `pr`, the run branch is pushed when it
  is made and after each commit, and otherwise it stays local. No unit gets a
  worktree of its own. Under `/vwf:execute all` each plan has its own worktree
  and branch in the same way.
- **Chain order enforced.** A plan whose `requires` prerequisites haven't landed
  — a cycle plan's covered docs stamped `implementation: complete`, a change
  plan's row `COMPLETE` or its folder archived — halts with the plan to run
  first, and no override flag exists. Each chained plan lands in its own fresh
  context — a fresh session, or a session that `all` starts — and the next
  unblocked plan's launch line is printed as each one lands. Under `all`, the
  parent reads the graph again after each landing and starts what is ready; on
  the desktop, a plan with no session is only named, with its command.
- **Whole plan, waves in order.** Implements every unit in the order the units'
  `wave` and `depends_on` give — `review` rows first, `edit` units
  of a wave together, `code` units serially, never two coders at once. A wave
  runs only when its predecessor is green or explicitly skipped. Two placement
  rules hold, and the preflight refuses a fresh run that breaks either: a
  `review` row sits in a wave **strictly later** than every unit it covers — in
  the same wave it would run before their commit and review nothing — and it
  covers every earlier-wave unit no earlier row already covers, of any `kind`,
  on a cycle plan and a change plan alike, so the range it reviews and the units
  it covers are one set. A resume runs what its folder says and takes neither
  placement refusal; it refuses a non-green `code` unit with no covering
  `review` row ahead of it, and, like a fresh run, a folder `plan.mjs validate`
  rejects — each with the fix: correct the folder in the worktree with
  `plan.mjs set`, `append` or `remove`, then re-launch. A run never renumbers
  waves, and `rewave` refuses a plan that is not `DRAFT` or `APPROVED`.
- **Lock files belong to the package manager.** No unit, coder or gate fix
  writes `pnpm-lock.yaml`, `Cargo.lock`, `uv.lock`, `Package.resolved` or any
  other lock file with an editor tool, `sed` or a script. A lock file changes
  only as the output of the CLI that owns it — `pnpm install`, `cargo update`,
  `uv lock`, `swift package resolve`, `flutter pub get` — and a unit whose
  manifest change moves one lists it in its Owns.
- **The release levels are read, never inferred.** `plan.mjs validate`
  refuses a `release_levels` entry whose `level` is not `NONE`, `PATCH`,
  `MINOR` or `MAJOR`, naming the entry. An empty list, which only a migrated
  folder has, runs as written, records no level, and the final report says so
  in one line.
- **Every after-landing step is `run`.** The `ask` mode is retired:
  `plan.mjs validate` refuses an `after_landing` entry whose `mode` is not
  `run`, and the run names the planner that wrote the folder, `/vwf:plan` or
  `/vwf:change-plan`, to re-run and record the step `run` or drop it. An empty
  list is valid.
- **The backlog lists agree with Parked.** A landing turns `backlog` into
  `Done` and `backlog_pieces` into `Partially done` and checks nothing else, so
  `plan.mjs validate` refuses a folder that names an id on both lists, an id on
  `backlog` with a `- Bnn:` line under *Parked* in its `index.md` (the plan
  says it finishes an item it also leaves a remainder of), or an id on
  `backlog_pieces` with no such line (a piece with nothing recording what is
  left). Each refusal names the id; the fix is the id moved to the list its
  Parked lines say it belongs on, then the plan re-approved.
- **Every source item is on a list.** A `source` id — a backlog item the plan
  was made for — that sits on neither `backlog` nor `backlog_pieces` would
  never be marked at landing, so the board would drift from what landed.
  `plan.mjs validate` refuses it, names the id, and the run points at the
  planner to re-run.
- **The review runs at the review row, and only there.** A `code` unit is TDD →
  coverage → commit, and moves on. At a `review` row the run goes
  `engines → review ‖ security` over the row's range — the orchestrator
  dispatches one `execute-engine` agent per engine, `/code-review` and
  `/security-review`, in one message; each writes its engine's report to the
  round's log and returns one `ENGINE:` line, so the engine's closing report
  ends only that agent's turn. The row's **file list** is the run's own work:
  the files of its commits, those a merge resolved differently from both sides,
  and each file that conflicted in an [update](#git-work), also one taken whole
  from one side. Any other change of the core branch in the range is not
  reviewed. The orchestrator filters each log to that list and hands each
  reviewer its engine's output. Every finding names a file; the run maps it to
  the unit whose **commit** last touched that file on the branch — never read
  from owned paths — and re-dispatches that unit by its `kind`: a `code` unit's
  coder in fix-first mode, an `edit` unit through the wave-review loop-back;
  then the row's next round runs, engines first, over those fix commits alone.
  Each reviewer of a later round also gets the open findings of the round
  before, and answers `RESOLVED` or `OPEN` for each. A fix that changed no file
  starts no engine and no reviewer, and the round is stalled. A row that covers
  `edit` units alone runs only `/security-review` and the security reviewer. A
  finding on a file whose unit the row does not cover, which only a folder
  written before the coverage rule can hold, follows one rule: it is routed to
  that unit all the same, whatever its stage, the widening recorded as a closed
  entry of the folder's `gaps` list, and is never dropped. A finding that maps
  to no unit is asked of you at once when it blocks, or when it is a security or
  breaking-API one; a small one becomes an open gap. **Security findings are
  always fixed**, and so is any **breaking-released-API finding** (a change that
  would break a contract frozen under `apis/released/`), at every category, a
  small one too; only you can accept one, as the answer after three fresh
  attempts. No loop has a limit on its rounds. A row is green when only small
  gaps are left and each question has its answer; each small gap that is left
  becomes an open entry of the folder's `gaps`. The row owns nothing and commits
  nothing: its fix commits belong to the units fixed. A fix that lands after the
  last row covering its unit — from a wave review, the acceptance or UX pass, or
  a fix-first loop-back at the report — re-runs that row over the fix commits as
  a new loop with its own round count; so does an update conflict that lands
  after it, however it was resolved. A plan with `code` units that no review row
  covers is refused at preflight — the run infers no row — and so is a review
  row whose `depends_on` names no unit: a row that covers nothing has no range
  to review. With `covers`, after **all** unit waves, one `acceptance + ux` pass
  runs (E2E criteria + rendered-UI review), each of the two stages with its own
  [review loop](#the-review-loop). A failed criterion is a high gap and one that
  no test covers is a medium gap; a UX finding that breaks WCAG A is at least
  high; a criterion whose gap you accepted counts as passed. `acceptance` runs
  when the slice touches a flow with acceptance criteria; `ux` when it changes
  screens in a UI project (web gets the full screenshot review; Flutter its
  golden tests and accessibility guideline checks) — each skip explicit, never
  silent. The reviewer renders and judges each screen during the run; no render
  is kept after it, and the `renders` stage is recorded `skipped`
  (`no kept renders`). Without `covers` both are recorded `skipped` in the
  folder's `stages`: a plan with no slice has no criteria and no Screens
  contract to verify against.
- **A loop runs until nothing blocks.** Every finding loop — a wave review, a
  review row, acceptance and UX — is the same [review loop](#the-review-loop):
  it ends when only small gaps or none are left. A round that brings no
  reduction does not end it. A fresh agent makes the next fix, and after three
  such attempts you are asked: fix it in a direction, or accept it ([The stalled
  loop](#the-stalled-loop)).
- **No unapproved dependencies.** The coder installs only the third-party
  packages the approved plan names — the plan's approval gate is where you
  consent to each new dependency. One the plan missed is asked of you,
  never installed on the run's own judgment.
- **It asks what the plan missed, and takes no assumption.** A hole in the
  blueprint or plan — not a code bug — comes back from a unit or a reviewer as a
  `QUESTION` block: `QUESTION Q<n>:`, `OPTIONS Q<n>:` with two to four options,
  the recommendation first, and `WHY Q<n>:` naming the line that leaves it open,
  or `QUESTION: none`. A unit first finishes every edit that does not depend on
  an answer. The orchestrator asks you each question, one at a time, gives it a
  plan-wide id, records your answer as a new entry of the folder's `decisions`,
  and resumes the unit with it; the other units of the wave carry on, and no
  gate or commit runs while a question of the wave is open. An answer that says
  to stop, or that reaches past the plan's Goal, marks that unit `unresolved`
  with an open `STOPPED:` gap, skips what depends on it, and the rest of the run
  carries on. A recorded fact of the run — no harness, no capture, a coverage
  short of target — is not asked: it stays an open medium gap in the folder's
  `gaps` list. It does not stop the landing, and it holds back the stamp of a
  `covers` doc that it names.
- **The blueprint learns what's built — with `covers`.** The end-of-run
  reconcile stamps each covered blueprint doc's `implementation:` state — the
  single sanctioned blueprint edit (state only, never content) — and reconciles
  the registry and `environment.md`. An open critical, high or medium gap that
  names the doc holds its stamp back; a small or an accepted one does not. When
  you accept such a gap after the landing,
  [`plan-management`](#vwfplan-management) sets the held stamp. Everywhere else
  the blueprint is the source of truth: code that contradicts it is surfaced and
  conformed, or you consciously amend the contract via `/vwf:blueprint`. A plan
  without `covers` skips this step whole.
- **The two fixed final units** run as their own waves after every other wave,
  after the acceptance pass and after the reconcile, and only when nothing was
  skipped: the docs unit runs [`/vwf:docs-sync`](#vwfdocs-sync) over the run's
  branch delta and applies its findings plus every `DOCS FALSIFIED:` line the
  units returned — the executor runs no docs-sync of its own; in a request with
  [several plans](#several-plans-from-one-request), the docs unit of an earlier
  plan surveys only and writes `docs-owed.md`, and that of the last plan also
  corrects the list of each parent — and the gates unit runs the generators the
  plan names and passes the full gate. It bumps no version: the landing records
  each project's release level, and a person's release step bumps it later.

The orchestrator **decides, reviews and verifies, and never reads unit work
inline** — every edit is a subagent's, so the session's context stays the size
of the reports rather than the size of the diff.

It **asks you only what the plan missed**, and what a stalled loop leaves — the
planner recorded every answer it could, so a run question exists only for a hole
the plan left or for a gap that still blocks after three fresh attempts. In a
session that `/vwf:execute all` started, the parent asks you these questions,
and a plan whose `consent.merge` is `false` asks in its own session whether to
land now. On a resume, the questions the last run left open are asked first —
unless you stopped that run yourself: then nothing is asked first, and a unit
that re-runs asks its question again. In an open session it waits at a question
for as long as necessary. A run with no one to answer — a headless `claude -p`
run, where `AskUserQuestion` is unavailable or fails — takes no assumption
either: it records each question as an `open` gap whose text starts
`QUESTION Q<n>:`, at least medium, and at least high for a security or
breaking-API gap, whose text also holds the mark `[security]` or
`[breaking-api]`; it marks the asking unit `unresolved` and its dependents
skipped, carries on with the rest, and stops at the final report; the resume
asks every such question that still has no answer first, under its own id. An
answer that comes later in the run is recorded, and the resume uses it. A
question of an update
conflict is the exception: the run aborts that merge, records the gap and skips
no unit, and the resume's first update decides whether to ask it again. Between
waves the run goes on; at the landing it stops there, the row still `RUNNING`.
It **stops** mid-run only on: a hard halt (no plan, a missing blueprint for a
covered slice, a missing target repo — named with its clone command — a test
harness that can't run when a `code` unit is planned, an unresolvable git
conflict, save one of an [update](#git-work) between waves, one of the claim,
which is made again, and one of a landing in the main checkout, which is aborted
and landed again, and stops at the third time); a stage subagent dying twice on
the same unit; a **resource cap** — context > 65%, 5-hour > 90%, or 7-day > 80%
— where it writes the pending run state to `index.json`, commits what is green,
sets the status to `RUNNING — paused at unit <n> for context`, hands off and
stops with the launch line (`/vwf:recall next` surfaces it; you re-run
`/vwf:execute <folder>` in a fresh session — `recall` never launches it for you;
a session that `all` started writes its handoff under the name of the plan
folder, so there it is `/vwf:recall <plan folder>`, and the resume command has
`--parent` while the parent lives), any question still open recorded as above
first. Three cases are questions, not stops, and the answer lets the run
continue: a gap of any loop that still blocks after three fresh attempts, which
you have fixed in a direction or accept; a decision the rules don't cover that
is irreversible or outward-facing, a wave order the written order cannot settle,
or blocking format drift; and a unit whose own Verification fails after one
mechanical re-dispatch. An answer to one of the last two authorises that one
action. Only one answer widens the plan's recorded merge consent: a yes to the
landing question in a session that `all` started. It is recorded in `decisions`,
and `consent` itself is never edited.

Any other failure **skips what it blocks and keeps going** with what it does
not. A unit left `unresolved` — its question unanswered, or answered stop — and
everything that depends on it, is skipped; the rest of the run continues and it
stops once at the end with every ruling it needs — never mid-wave. The folder's
`status.detail` records where it stopped, and re-running the same command once
the ruling is in the folder — the `decisions` list of `index.json`, or the unit
file — resumes at the first unit that is not `green` — the worktree is
authoritative, so a unit marked green whose commit is missing is re-run. A
resume that finds the worktree gone cannot continue: it stops and its report
names the request to make — [`plan-management`](#vwfplan-management)'s
`unclaim <folder>`, asked of a session in prose; execute never invokes it — so a
fresh `/vwf:execute <folder>` can claim it again. The earlier attempt's run
state stays on its branch; the fresh run starts from the folder as the
integration branch holds it.

```mermaid
flowchart TD
    W["per wave: review rows first (engines, one execute-engine agent each → review ‖ security, findings loop back<br/>to the unit whose commit touched the file) → edit units together → code units one at a time (TDD, commit)"] --> R["wave review — contract only,<br/>until only small gaps are left; then the wave gate; commit per unit"]
    R --> AX["with covers — acceptance (E2E) + ux (rendered)<br/>once, after all unit waves; then the blueprint reconcile"]
    AX --> F["fixed final waves — the docs unit (docs-sync),<br/>the gates unit"]
    F --> G{"final report — rendered from the run state in index.json,<br/>read against its consent"}
    G -->|consent yes, all green| M["merge + push (bootstrap's git tasks), folder archived<br/>when no gap is open, row COMPLETE, after-landing steps run"]
    G -->|red gate, open critical or high gap, unanswered question, or no| S["stops at the report — what failed<br/>and the resume command; worktree left intact"]
```

The final report presents everything: per-unit commits, every question the run
asked with the answer recorded, every gap still open, by category, the highest
first, with the count of each — a small gap a loop left, a recorded fact of the
run, a question no one could answer, or a `STOPPED:` answer — each accepted gap
with your reason and its record, each criterion that passed because its gap was
accepted, each loop that stalled with its fresh attempts and your answers, every
owned-path widening and the finding that caused it, model downgrades, the gate
results, the release levels recorded, the updates between waves and at the
landing that moved or failed, the after-landing steps left to the parent, the
work done for a dead run, the decisions passed between plans, for an earlier
plan of several the path of its `docs-owed.md` and the plan that corrects it (or
that no plan corrects it yet), each failed push or refused removal, what the
cleanup removed and kept, the worktree path and whether it is still locked, and
the [action log](#the-action-log)'s path with its summary — and with `covers`,
the coverage, the acceptance and ux results, the implementation stamps written,
and the consolidated gap list, which marks each gap of a loop that stalled. It
**reads this back out of the run state in the folder's `index.json`** — each
unit's `status`, `commit` and `rounds`, a review row's `range`, the `gaps` and
`stages` lists — together with `git log` and, for a plan with no `code` unit,
the action log's `lsp-check` events after its last `run.start`, rather than
recalling the run: by then the run may have spanned dozens of dispatches, a
compaction, or a handoff-and-resume, and the committed folder is the only
account that survived all three. Each field is written as its unit or stage
returns, so round counts are counted rather than remembered and a skipped stage
is visible as `skipped` with its reason instead of an absence. Only when the
folder cannot be read does the report fall back to `git log` and the action log,
and then it says so and marks itself **reconstructed** — you should know whether
you're reading a record or a recollection.

**Then it lands per the recorded consent.** The landing needs `consent.merge`
`true`, every gate line green, every unit green or an explained skip, and no gap
that blocks: an open critical or high gap does, and so does an open entry that
starts with `QUESTION` or `STOPPED`, save the entry of an update conflict. Any
other open medium or small gap lands, and the folder stays live. The run first
[updates its worktree](#git-work) from the core branch and runs the plan gate
again when something moved. Then it takes the [landing lock](#the-landing-lock)
and compares the tip of the integration branch: when the tip moved, it releases
the lock and starts this step again, and at the third time it keeps the lock
during the update and the gate. Under the lock, the ids the folder's `backlog`
names are marked `done`, and those its `backlog_pieces` names `partial`, through
[`/vwf:backlog`](#vwfbacklog) — an edit to the forge project, nothing in the
tree — the folder's status is set `COMPLETE`, the branch is merged and pushed
per the [git work](#git-work) rules without a further prompt, and one more
integration-branch commit — `docs: plan queue — <folder> complete` — sets the
row `COMPLETE` and **sweeps**: every `COMPLETE` row already under `archived/`
that no `APPROVED` or `RUNNING` row still requires leaves the index, its
archived folder being the record. The same commit carries the **release
levels**: for each entry of the folder's `release_levels` list, the run raises
that project's key in `.config/bootstrap/releases.toml` to the entry's level
with `bootstrap config set releases.<id> '<level>' --json`, which keeps the
higher — the order is `NONE < PATCH < MINOR < MAJOR`, so `PATCH` after `MAJOR`
stays `MAJOR` — and never lowers one; only a release step clears a key. The run
bumps no version and never reads or writes that file itself. Where an old
`.config/releases.yaml` exists, the run moves each of its keys the same way and
deletes it, in the same commit. A key that is not a valid bootstrap key —
letters, digits, `_` and `-` only — is not moved: the report names it, and it
stays in `.config/releases.yaml`, which then keeps only the keys not moved.
Before the merge, it reads each key once with `bootstrap config get`, so a
broken bootstrap stops the run before anything merges; when a write fails after
the merge, the report names the lines that were not written and gives the resume
command, which makes the whole write again; nobody runs them by hand. Only after
the completion lands is the run's worktree unlocked and removed — under `pr`
only unlocked, for review corrections — and then the run [cleans up](#git-work)
finished worktrees. The levels file is written in the completion's core-branch
write after the merge, never on the run branch, so two runs landing at once do
not conflict on it. **Where the folder ends up depends on the gap list.** Each
entry of the folder's `gaps` list carries a `severity`, its
[category](#the-categories-of-a-gap), and a `state`: `open`, `closed` or
`accepted`. The run writes `closed` only for what it settled itself with no
ruling owed — an Owns widened and the fix applied, a finding a later round
resolved — and `open` for everything that is left: a small gap at the end of a
loop, a recorded fact of the run such as a coverage short of target, a question
no one could answer, or a `STOPPED:` answer. An answered question is no gap: it
is a `decisions` entry. `accepted` is [your decision
alone](#how-to-accept-a-gap), in the run or later. When you rule on an entry in
another way, set its `state` to `closed` —
`plan.mjs set <folder>/index.json gaps.G<n>.state closed` — and record the
ruling in the folder. When no entry is open, the landing moves the folder whole
to `docs/plans/archived/` and the row's `folder` points there — it is finished
and the archive is its record. When any gap is open, the folder stays live at
its path as the working record of what needs reconciling, the row keeps the live
path, and the report says to ask for the archive —
[`plan-management`](#vwfplan-management)'s `archive` verb, which asks about each
entry that is still open. The archive that a landing makes is asked not to
prompt: when it raises a completion warning, the folder stays live, the row
still goes `COMPLETE`, and the report names the warning and the archive request
to make once it is settled. When any condition fails, or consent said `no`, it
**stops at the report** with what failed and the resume command — a stop, not a
question: the worktree stays intact and locked, and nothing merges. A stop of
the landing itself, before the merge landed, reverts the status commit; the row
stays `RUNNING`, and the report names each backlog item that is already closed.
A fix goes into the folder — a ruling into the unit file or the `decisions`
list, a finding appended to the unit — and you re-run `/vwf:execute <folder>`,
whose resume loops the affected units back through their pipeline (a `code`
unit's coder re-dispatched with the finding and the last review row that covers
it re-run over the fix commits as a new loop — security alone when the row
covers `edit` units alone — an `edit` unit re-dispatched and reviewed again). A
landing you did not consent to leaves the row `RUNNING` until your hand merge is
followed by asking for the folder to be archived, which makes the row edit a
landing would have made. Then the **after-landing steps**, every one recorded
`run`: on a green landing — the merge and the completion write both landed and
pushed — each runs in list order with no prompt, under the landing lock — the
`run` in the folder is its authorisation, consented at the interview that wrote
it. No step releases: a release is always run by hand, `/release` or the repo's
own. After the plan's own steps run the repo's default ones — each command in
`.config/vwf.yaml`'s optional `after_landing:` list, which you keep by hand, on
the same terms; a command the plan already ran is not run twice. A step that
exits non-zero stops the rest, and the report names it, its exit code and each
step not run. A session with a live parent runs none: [the parent runs
them](#the-after-landing-steps-of-a-run) once at the end. When the branch did
not merge, or the completion write was not pushed, no step runs. The report
lists each with its command: to run by hand after a hand merge, to run by hand
after the push when the push of the completion write was refused, and else left
to the resume. With `covers`, whatever the landing decision, the report lists
each gap with the command that closes it at the source — fix the blueprint
(`/vwf:blueprint`, which re-stamps coverage) or re-derive the plan (`/vwf:plan`)
— and prints the launch line of each plan its landing unblocked, launching
nothing. The repo's human docs were already reconciled by the docs unit, in this
run's worktree (stale docs are more harmful than no docs) — save in an earlier
plan of several, where they wait for the last plan.

**It reads the blueprint only when the plan covers one.** A cycle plan maps its
slice to a registry project, enforces TDD and a coverage gate, and stamps the
blueprint docs as it lands. A change plan maps nothing and stamps nothing; it
gates on what its own plan names, which is what lets it run in a tree the
blueprint does not describe.

> **A plan in flight from before plan folders.** `execute` reads folders only. A
> single-file cycle plan from an earlier vwf release is finished on the release
> that wrote it, or its slice is re-run through `/vwf:plan`, whose stamp-heal
> drops whatever already conforms.

The resource-cap pause is delivered by an **external `PostToolUse` caps hook** —
a command can't measure its own context window, since those figures reach a
session only on the statusline payload. `claude-status` provides one:

```sh
brew install virajp/tap/claude-status
```

**It requires macOS on Apple silicon.** Where the formula refuses, the pause
cannot be installed at all — size a long `/vwf:execute` run accordingly.

Install it before a long `/vwf:execute` run or that pause won't fire. The hook
must read `.config/vwf.yaml` → `pipeline.execute_caps` **tighten-only**; vwf
never invokes it and cannot detect its absence.

#### Run all plans in parallel

`/vwf:execute all` runs every plan that can start, at the same time. The session
where you type it is the **parent**. It starts one full session for each plan,
with no limit on their number, and it runs and lands no plan itself. Each plan
session has its own worktree and branch, can use teams, and lands its own plan;
the [landing lock](#the-landing-lock) keeps it to one landing at a time.

- **On the desktop app**, the parent starts the sessions of all plans of the run
  in its first turn, also those that must wait for a parent plan. A plan that
  becomes ready later and has no session is only named, with its command.
- **In the terminal**, it starts background sessions with `claude --bg`, and
  starts the session of a waiting plan when its parents have landed.
- **On a host that can start no session**, it prints one `/vwf:execute <folder>`
  line for each plan that can start, and stops.

A plan with an ancestor that runs outside this run, that is unknown or that is
in a loop gets no session, and the parent names it. Each session of the run
works in auto mode, and the parent must be in auto mode too: on the desktop it
stops with one line when it is not, and in the terminal it prints a line that
says so.

A plan session is named `vwf <plan name>` with four characters behind it. Open
it with its link in the desktop app, or with `claude attach <id>` in the
terminal. The [progress pane](#the-progress-pane) of the parent shows all plans
of the run as a graph.

At the end the parent runs the [after-landing
steps](#the-after-landing-steps-of-a-run) and prints one table, a row for each
session: the plan, the session, the outcome, the gaps, and the command that
continues a plan that did not land. Below it are a line for each after-landing
step and the plans that got no session. It runs no cleanup.

After a plan whose `consent.end_all_run` is `true`, or after a resource cap, the
parent starts nothing more and waits for the sessions that run.

##### Where a question comes

A plan session sends its question to the parent. The parent asks you, one
question at a time, and sends your answer back word for word. You can also open
the plan session and answer there.

Four things are asked only in the plan session, because Claude Code takes no
message of another session as an approval:

- to accept a security or a breaking-API gap;
- to land a plan whose `consent.merge` is `false` — a yes lands it, and a no
  leaves only that plan ready to land by hand;
- a decision that is irreversible or outward-facing;
- an action that a permission check blocked.

The parent then tells you which session needs you.

##### A decision that another plan needs

An answer can also matter to another plan of the run: it names a path which that
plan owns, or it changes a rule, a name or a format which that plan uses. The
decision is then recorded in the folder of that plan too, with its source:
`From <plan> <D<n>>: …`. You are asked in two cases: it contradicts a ruling of
that plan, or it changes a decision that was already passed to that plan.

##### When a plan or the parent stops

A stop ends none of the other sessions. Only the plans that need the stopped one
wait. The table shows one of two states:

- `stopped` — a resume continues the plan.
- `failed` — the plan cannot go on by itself. Correct the cause that the report
  names first.

When a session ends without a report, the parent reads the state from the plan
index and the plan folder: the plan landed, or it is `failed` when the folder
reads `BLOCKED`, else `stopped`. A resume asks the open questions of that plan
again.

The resume command is `/vwf:execute <folder> --parent <session id>` while the
parent lives. It makes the plan a part of the run again, also from a fresh
session.

When the parent itself ended, type `/vwf:execute all` in a **new session**. It
takes over the run, and asks you once about the running plans whose session is
gone: resume them, or leave them.

A message between two sessions can be lost, when nothing shows which session
sent it. The sender then sends again what is still true, once. When the next
message is lost too, you are told which session to open.

A plan session cannot become the parent: `all` refuses a session that has an
entry in the open run. It also refuses in two more cases:

- Another parent lives. The refusal names it.
- A plan session still lives of an open run in another checkout with the same
  directory name, because the two checkouts share one run file.

##### The after-landing steps of a run

A step can change the files that a running session has loaded, so no plan
session runs one while the parent lives. The parent keeps the steps of each plan
that lands, and runs each distinct step once, under the landing lock, when every
session has landed, failed or stopped. It reads the steps from the plan folder,
never from a message.

A session that lands after the parent ended, while another session of the run
lives, also runs none: its report names them, and the new parent runs them. A
step of a plan whose session ended during the landing is named as *not proved*:
nobody knows whether it ran, so check it yourself.

#### The categories of a gap

Each finding of a review and each entry of a folder's `gaps` list has one of
four categories. When two fit, the higher one counts. An entry with no category
reads as medium.

| Category   | Means                                                           |
| ---------- | --------------------------------------------------------------- |
| `critical` | data loss, a security hole, or the plan does not reach its goal |
| `high`     | wrong behaviour in normal use, or a ruling that is not obeyed   |
| `medium`   | wrong behaviour in an edge case, or a document that misleads    |
| `small`    | wording, names or style only                                    |

What a gap **blocks** depends on the place:

- **In a review loop, and at a new plan** — an open critical, high or medium gap
  blocks.
- **At the landing** — an open critical or high gap blocks, and so does an open
  entry that starts with `QUESTION` or `STOPPED`. The entry of an update
  conflict is the exception.

Some entries have a lowest category:

| Entry                                                                  | At least |
| ---------------------------------------------------------------------- | -------- |
| A question with no answer, or an answer that said stop                 | medium   |
| A question with no answer on a security or breaking-API gap            | high     |
| No harness, no capture, a coverage short of target, an agent that died | medium   |
| An acceptance criterion that fails                                     | high     |
| An acceptance criterion that no test covers                            | medium   |
| A ruling or a contract that is not obeyed                              | high     |
| A UX finding that breaks WCAG A                                        | high     |

#### The review loop

The wave review, a review row, acceptance and UX all use one loop. The reviewers
give their findings, the owning units fix them, and the next round looks at the
fixes. There is no limit on the rounds. The loop ends when only small gaps or
none are left.

- A **small** gap is fixed only beside a blocking one. The small gaps that are
  left become open entries of the folder's `gaps` list; you are never asked
  about them in the run.
- A **security** or **breaking-API** gap is always fixed, a small one too.
- A later round gives the reviewers the open findings of the round before, and
  they answer `RESOLVED` or `OPEN` for each.

The [rulings review](#vwfplan) of the two planners is different. The planner
asks you each critical, high and medium gap and settles the small ones itself.
After three rounds in a row with no reduction it asks you once whether to
continue or to accept what is open.

#### The stalled loop

A round is **stalled** when the number of blocking gaps is not smaller than in
the round before, or when a gap that was resolved is back. A stalled round does
not end the loop. The next fix goes to a **fresh agent**, which gets the unit
file, the owned paths, the open findings and the current files, and nothing
about the earlier attempts, so it does not repeat them.

After three fresh attempts that each end in a stalled round, you are asked about
each gap that still blocks, one at a time:

- **Fix it in a direction** that you give. A fresh agent makes that fix, the
  count of attempts goes back to zero, and the rounds continue.
- **Accept it.** The gap [blocks nothing more](#how-to-accept-a-gap), and your
  reason is recorded.

A resume starts the count at zero too. A round that makes progress does not.

#### The action log

Every plan that `/vwf:execute` runs has an **action log**: one append-only
JSONL file, outside the repo, at
`~/Library/Caches/vwf/<repo>/<plan folder>.jsonl`. No step edits or removes a
line of it: each run, fresh or resumed, appends a new `run.start`, and every
line carries the id of the run that wrote it, so a plan paused at 12:30 and
resumed at 14:45 holds both runs, the later superseding the earlier. It is
never committed, no worktree removal or branch cleanup touches it, and macOS
does not clear it. The claim writes its path, with a literal `~`, into the
folder's `run.log`, and the worktree's path into `run.worktree`.

Two writers fill it. Five command hooks — `PreToolUse`, `PostToolUse`,
`SubagentStart`, `SubagentStop` and `SessionEnd` — log every tool call and every
subagent on the machine's clock: start, end, duration, which agent made the
call, which `Agent` call spawned each subagent, and the `GAP:`, `UNRESOLVED:`
and `QUESTION Q<n>:` lines each one returned, copied as plain text that says
what the agent returned, never whether a question is open. A tool call is logged
by a short summary, never a file's content: a Bash call by its description, or
by its program name alone when it has none — `(command)` when that is unclear —
never by its arguments. `SessionEnd` appends `session.end` and releases the
session. They cost nothing outside a run: the hook exits at once unless a run
has marked its session as logging. The orchestrator logs what only it knows,
through the execute skill's `log.mjs`: a snapshot of the plan's units at each
start, each phase from the start checks to the after-landing steps, each
`code:lsp:check` row of a plan with no `code` unit as an `lsp-check` event,
which `start.mjs` writes on every start, every gate line — run through the
script, so its duration and exit code are measured rather than reported — every
commit, each update between waves and at the landing with the result of each
repository it did not leave as it was, each review round with its range, its
finding counts, its open findings for each category and the number of a fresh
attempt, each change to a unit's or a stage's status, commit, rounds or range,
each gap with its source, its `severity` and its state (`accepted` among them),
each question before it is asked — its plan-wide id from
`log.mjs next-question`, its owner, text, options and why — each answer once it
is recorded, with the `decisions` entry that holds it, and each stop. A
`question` event with no later `answer` of the same id is an open question. In a
session that `/vwf:execute all` started, `run.start` also names the parent.

Old logs are cleaned up by the archive: once it moves a folder into
`docs/plans/archived/`, it deletes the log of every archived plan that has not
changed for more than 30 days — never the log of the folder it just moved, and
never a live plan's. A session that ended without a `SessionEnd` — a crash — is
released by the next run's start.

So the log answers what the run state in the folder cannot: where the time went,
what ran in parallel and what ran in sequence, and where a gap came from — the
agent that raised it, and the files it read and the programs it ran first. Read
it with

```sh
node <vwf>/skills/execute/scripts/log.mjs summary <file>
```

which reports each run of the plan — one `run.start` to the next, the pause
between them not counted — and the totals: the phases with their durations,
every agent with what spawned it, the total agent time against the wall time it
covered and the parallel factor, the gates by tier, the commits, the tool time,
the units, every gap with its category, and every stop — and, once for the whole
plan, a `QUESTIONS` section, each question answered with its `D<n>` or open. The
final report names the file, the folder's `run.log`. The log is a record and
never an input, save in two places: the run reads its question ids from it, and
a resume asks every question it holds with no answer; and the parent of
`/vwf:execute all` reads from it which session claimed a plan. For everything
else a resume
reads the run state in the folder's `index.json` and the worktree.

#### The progress pane

`vwf` ships a progress pane for `/vwf:execute`. It is a Claude Code mod, and the
mod API it is built on is **early access**, so its behaviour can change with a
Claude Code release.

**When it opens.** The pane opens when you type `/vwf:execute`, at any width.
When the model starts the skill itself, nobody asked for the pane, and Claude
Code places such a pane only on a terminal of 144 columns or more (110 once you
have opened it yourself); narrower, it waits undrawn until you open it or widen
the terminal. `/vwf-monitor` opens it by hand, also for a run already in
progress. The command is `/vwf-monitor`, not `/vwf:monitor`, because a
registered command name cannot contain a colon.

**The names of the screens.** Use these names when you talk about the monitor:

| Name                | What it is                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Prompt row**      | the row above the prompt, with the **Monitor** button; the only part that is not in the pane                                    |
| **Home**            | the default screen: what each running plan does now, the plans with their open gaps, and the backlog items that wait for a plan |
| **Plan summary**    | the part of **Home** that opens under the graph when you select a plan, with the text of its open gaps                          |
| **Plan details**    | one plan: its units, waves, stages, times and gaps                                                                              |
| **Backlog**         | the whole list of the backlog; it opens only when you press a button for it                                                     |
| **Notice**          | one line in place of a screen, such as `Waiting for the claim` or `<plan> runs in the session …`                                |
| **Closing message** | one message for 10 seconds, then the pane closes                                                                                |

**Your session decides what you see.** A session has one of three roles:

| This session                                 | The pane shows                                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| is the parent of a run of `/vwf:execute all` | **Home**, until the run ends                                                                      |
| runs a plan                                  | the **Plan details** of that plan; after its end they stay until you close them                   |
| neither                                      | nothing, until you press **Monitor** in the row above the prompt or type a command: then **Home** |

**What each command shows.**

- `/vwf:execute <folder>` opens the details of that plan at once, with
  `claim in progress` until its row reads `RUNNING`. After 10 minutes with no
  claim, it reads `not run`.
- `/vwf:execute next` shows one line, `Waiting for the claim`, then the details
  of the plan it claims. After 10 minutes it says `No plan was claimed`. When
  you type `next` again in the same session, the pane shows
  `Waiting for the claim` again at once. When the model starts `next`
  again while the last plan still runs, the pane keeps that plan until the new
  claim lands, then changes to the new plan.
- `/vwf:execute all` opens **Home**. When another session is already the parent,
  the pane names that session instead.
- `/vwf-monitor <plan>` opens the details of the named plan, in any status,
  archived too. The name is the folder name, or its part after the date. A name
  that fits nothing gives one line that says so.
- `/vwf-monitor` alone opens the plan that this session runs, else **Home**,
  also when the pane showed another plan, when the plan of this session is
  complete, or while `/vwf:execute all` runs in another session. Only while the
  pane waits for a claim does it keep what the pane shows.

**A plan that runs in another session.** Its details belong in that session, so
the pane shows one line, `<plan> runs in the session <name>`, and when you type
`/vwf:execute all` while another session is the parent,
`/vwf:execute all runs in the session <name>`. The monitor tests once per
command whether that session is live. When it is not, the pane opens the
details. When it cannot tell, the line says so.

**Home, the running plans.** The top of Home has one block for each plan that
runs, waits for you, is paused, or starts. The plans that wait for you come
first:

```text
Running · 2 plans
[-] ▶ cart-totals running · wave 2 of 4 · 3/7 units · 42m
    ▰▰▰▰▰▰▰
    U4 Totals per line · code · vwf:execute-coder · 6m
    U5 Tax rounding · code · vwf:execute-coder · 2m
    Last call: Bash — mise run test · 12s ago
    Session vwf cart-totals 0a1b
[+] ▶ docs-search running · wave 1 of 2 · 1/3 units · 9m
```

A block shows one mark for each unit, the open questions, the units, the wave
reviews and the stages that run now, each with its agent and its time, the last
tool call with its age, the reason of a pause, and the session. `[-]` collapses
the block to its first line, and `[+]` expands it. With no such plan, or after
the end of a run of `all`, this part is not there.

**Home, the plans.** One box for each plan that is not archived, for each plan
of the run, and for each archived plan that an open one needs directly. A plan
sits in the column after its last parent, and the first column holds the plans
with no parent. A line runs from each parent, save one that another parent
already covers:

```text
Plans

╭──────────────────────────╮   ╭──────────────────────────╮
│ ▶ cart-totals            │   │ · cart-emails            │
│ running · wave 2 of 4    │─┬─│ waits for 1              │
│ 3/7 units                │ │ │                          │
│ gaps: 1 high · 2 small   │ │ │                          │
╰──────────────────────────╯ │ ╰──────────────────────────╯
╭──────────────────────────╮ │ ╭──────────────────────────╮
│ ○ docs-search            │ │ │ · cart-export            │
│ ready                    │ └─│ waits for 1              │
│                          │   │                          │
│                          │   │                          │
╰──────────────────────────╯   ╰──────────────────────────╯
▸ 12 archived plans
```

- **The sign and the state.** `✓` done, `?` needs you, `✗` failed, `‖` paused,
  `▶` running, `…` starting, `○` ready, and `·` waits for the number of parents
  that hold it. A plan that goes on also shows its wave and its units.
- **The gaps.** The open gaps of each [category](#the-categories-of-a-gap), such
  as `gaps: 1 high · 2 small`: critical in red, high in yellow, medium in blue,
  small in gray. A complete plan with none says `no open gaps`. Where the words
  have no room, letters replace them: `gaps: C 1 · H 1 · M 2 · S 3`.
- **A plan with a problem.** A plan in a [loop](#plans-form-a-graph) or with an
  unknown parent sits in the last column, with `loop: …` or `unknown parent: …`
  in red. Each plan that waits for such a plan sits there too. No line runs
  inside that column.
- **The archived plans.** `▸ <n> archived plans` opens their names, and a name
  opens the details of that plan.
- **No room for columns.** The pane then draws a tree: each plan is below the
  last of its parents and says `after <parents>`. `[-]` hides the plans below
  one
  and `[+]` shows them; a collapsed plan says how many it hides, `+3 hidden`.
  This happens when a column is
  too narrow, and on the desktop also with more than six columns.

With no plan to show, it says `No plan is open.`

**Home, the backlog.** Below the plans come the backlog items that wait for a
plan, in the groups `P0` and `P1`. The others are one line, such as
`▸ 30 more items: P2`, that opens the **Backlog** screen. Items that are
planned, done or closed do not show here. The last line of Home gives the time
of the last read of the plans.

**The summary.** Select the name in a box to open a summary under the graph, and
select it again to close it. It gives the title, the state and its detail, the
parents, the wave, the number of units, the times, the counts, the number of
accepted gaps, and the session that runs the plan. The button **Copy attach
command** in the terminal, or **Copy session link** on the desktop, copies what
opens that session. A plan that you started by hand shows `started by hand` and
the start of its session id, with no button. It lists the text of each open gap
by category. It shows no single unit and no agent: those are in the details.

**The details.** The plan, its start and end times, its status, and one progress
segment per unit — pending dim, running blue, failed red, skipped gray, finished
green, and finished with gaps yellow. Below that, the current units, one row per
unit with its status, its times and its gaps, one line per wave and per stage
with its status and times, one line per wave review with its status, and the
open gaps by category, the highest first, with the number of accepted ones. The
status says whether the run is live, waiting for your answer, paused or stopped,
ended, or not run. Before a run has written its log, the pane shows the plan
with every unit pending and the line `no run data yet`. Plan text and log text
are stripped of terminal control characters before they render. In the terminal,
select a unit row or a wave-review line to open that subagent's transcript; the
**Main transcript** button goes back. The **Home** button (key `h` in the
terminal) opens Home. The **Now** card also shows the log's last tool call and
its age, so a stuck command is easy to find.

**The backlog.** Each view of the pane has one line with the number of backlog
items that wait for a plan, for each priority, and a **Backlog** button (key `b`
in the terminal):

```text
Backlog P0 7 · P1 14 · P2 30
```

- **What counts.** An item whose Status is `Backlog`, or `Partially done` with
  no `Planned in:` line in its text: the rule of
  [`/vwf:backlog unplanned`](#vwfbacklog). `P0` is red, `P1` is yellow, `P2` is
  gray, and a zero is dim. A fourth count, `none 2`, shows only when items have
  another priority or none. A `+` after each count, as in `P0 7+`, says that the
  project has more items than the 500 that the monitor reads.
- **Before the first good read.** The line says `Backlog: reading…`, or
  `Backlog: not read` when the read failed. A failure never shows as zero.
- **The list.** The **Backlog** button opens it, in place of the view. It holds
  each item that is not `Done` and not `Closed`, in the groups `P0`, `P1`, `P2`
  and `No priority`, in the order of the ids. A word after an item gives its
  state: `planned`, `partially done`, `partially done, planned`, `no status`, or
  another Status as it is. An item in `Backlog` has no word. The list draws at
  most 200 items, and a last line says when GitHub has more.
- **One item.** Select an item to open its text, and select it again to close
  it. One item is open at a time. Under the text of an item that waits for a
  plan and has an id, **Copy plan command** copies
  `/vwf:change-plan <id> <title>`.
- **How fresh it is.** The head of the list gives the time since the last good
  read. The monitor reads GitHub again when the last try is 10 minutes old, or
  when you open the list and the last try is more than 1 minute old. **Refresh**
  (key `r`) reads when the last try is more than 10 seconds old. After a failed
  read, the list says why, and keeps the last items that were read.
- **What it leaves out.** Invisible characters are removed from each text, so a
  joined emoji can show as its parts, and a script that needs joiners, such as
  Persian, loses them.
- **Back to the view.** **Back** (key `b`) shows the view below as it is then.
  **Close**, Esc, a press on **Monitor**, a `/vwf-monitor` command, a new start
  of `/vwf:execute` and `/clear` close the list too.

The list only reads: [`/vwf:backlog`](#vwfbacklog) changes the backlog. Nothing
of the backlog shows in a repo whose `origin` is not on github.com, or whose
owner has no open project with the name of the repo. In a multi-repo product,
it is the backlog of the base repo.

**When it tells you.** A run that the pane follows shows a toast when it goes
blocked, paused or complete. A plan that is blocked, paused or waiting for your
answer also has a status line under the prompt, with its full folder name, its
state and its units, such as
`vwf · 2026-12-25-cart-totals · BLOCKED · 3 of 7 units`. It shows only while the
pane shows that plan, and goes when the run moves on or you close the pane.
Opening an old plan says nothing. A blocked or paused plan shows its resume
command with a **Copy resume command** button. If the surface cannot copy, a
toast says so, and you can read the command in the pane.

**The row above the prompt.** In the terminal and the desktop app, in any git
repository, a small row sits directly above the prompt, with no command to
start it. Outside a git repository the row has only the **Monitor** button.

- **The project.** On the left, the row names the project the way the
  [claude-status](https://claude-status.virajp.dev) status line does: the
  `origin` path on GitHub or GitLab, else `parent/base` of the main checkout.
  A linked worktree names its main checkout, and a submodule names the
  outermost superproject. In a folder under one that matches
  `worktreePattern`, a second block shows the worktree's subpath.
- **Its config.** The row reads claude-status's config files when they exist:
  `~/.config/claude-status/config.json`, then `projectName` alone from the
  repo's `.config/claude-status.json`. It takes the name, the glyphs, the
  colors of the `project` and `worktree` segments, the palette, the
  `worktreePattern` and the powerline glyphs from them. Without claude-status,
  it uses claude-status's shipped defaults.
- **How it draws.** The terminal draws the blocks as claude-status's powerline.
  The desktop app has no Nerd Font, so it drops the Nerd Font glyphs and draws
  each block as bold text in the segment's color, with a dim `·` between them.
- **In a plan session.** The row also shows the plan of this session: one
  colored glyph per unit, its name, the units finished, a word for its state
  (`Wave 2`, `Running`, `Waiting for your answer`, `Paused`, `Blocked` or
  `Complete`), the open gaps by category with no zeros, such as `H 1 · S 2`, and
  the elapsed time. After the end it keeps the last status until the folder
  moves to `docs/plans/archived/` or you run `/clear`.
- **In a parent session.** The row shows the plans of the run as counts:
  `2 running · 3 waiting · 1 done`, then `1 failed` in red and `1 need you` in
  purple when there are any. Running includes a paused and a starting plan, and
  waiting includes a ready one. The counts go when the run ends.
- **In any other session.** The row shows no plan, also while a plan runs in
  another session.
- **The backlog, in every session.** After its other parts, the row shows the
  counts of [the backlog](#the-progress-pane), such as
  `Backlog P0 7 · P1 14 · P2 30`. They show after the first good read. The row
  leaves them out below 80 columns, or below 120 with a plan or the counts of a
  run, and also when they do not fit whole beside the other parts: a cut count
  would read as another number. With a plan they often need 125 to 150 columns.
- **Monitor.** The **Monitor** button on the right is there in every session. It
  opens the **Plan details** while the session runs a plan, else **Home**.

A question takes that band, and the row returns after your answer.

**Terminal or desktop.** The pane reads the surface that draws it each time it
draws. In the terminal, the bar is a row of block characters and the tables are
columns of fixed-width text. In the Claude desktop app, the VS Code extension
and the mobile app, the plan is a timeline: each unit has a bar on one time axis
with a line at the current time, grouped by wave. The unit id opens the unit's
status, rounds, times and commit, with an **Open transcript** button. The review
name opens its transcript. A gap shows one line, and its id unfolds the full
text. Close is the surface's own close control there, and the pane shows no key
hints.

**Where it reads.** It writes no file of your repo. It reads these files, and
the backlog from GitHub:

- **The plan index**, `docs/plans/index.json` — the base repo's, in a multi-repo
  product. Its rows, with their parents, are the graph, and a row's `started`
  and `ended` are the plan's times. The names of the archived plans come from
  `docs/plans/archived/`, in each repo of the product. A plan with no row, as an
  archived plan can be, is read from `docs/plans/<name>/` or
  `docs/plans/archived/<name>/`, and its times come from its units and waves.
- **The plan's `index.json`** — the plan's state and every time below it: its
  status; each unit's title, wave, kind, status, commit, rounds, range and
  `started` and `ended`; each wave's and each stage's status and times; and the
  gaps. The graph reads this file of each plan that it shows. It reads the copy
  in the run's worktree, at the folder's `run.worktree` (or the archived copy
  there while the plan lands), and the main checkout's copy, or its archived
  copy, before the worktree exists and after it is gone. A cycle plan in a
  member repo is found there. It never searches for worktrees.
- **The plan's action log**, at the folder's `run.log` — only what the JSON does
  not hold: the subagent that ran each unit and whether it is live, its
  transcript, the session that started the run, and how old the log's last line
  is, and the open questions. Every read replays the log from its first line for
  those agents; it computes no time and no run end.
- **The run file of `/vwf:execute all`**, `~/Library/Caches/vwf/<repo>/all.json`
  — the parent, and the session and the state of each plan of the run. With no
  such file, the session names and the states of such a run are missing; the
  session of a plan that you started by hand still comes from its action log. A
  file in a format it does not know gives a line that says so.
- **The backlog**, from the GitHub Project of the base repo, in each session.
  The `origin` in the repo's git config names the repo, and three commands read
  it: `gh repo view`, `gh project list` and `gh project item-list`. They need
  [`gh`](#prerequisites), logged in, with the `read:project` scope. The monitor
  never changes the project.

**The copy of the backlog.** All your sessions share one copy of each backlog,
so only one of them reads GitHub, each 10 minutes. The copy holds the titles and
the texts of the items that are not `Done` and not `Closed`. Each text is cut
after 10000 characters, with the last line `The rest is on GitHub.` The copy is
on your machine, in the store that Claude Code keeps for the plugin,
`plugins/store/` in its configuration folder (`~/.claude`). The store keeps the
copies of at most 8 repos, each at most 400 KB. Above that, texts are left out
from the end of the list, and then long titles are cut; the text of such an item
says that it is on GitHub. No verb of `/vwf:backlog` reads this copy.

**What it follows.** Every unit of a run of either kind. The pane ties a
subagent to a unit through the log: the Agent call that started it names a unit
of the plan (`U<n>`, `U<n>-late<k>`) or a wave review (`R<wave>`,
`R<wave>-late`, `R-late`), or is a `vwf:execute-*` reviewer of a review row.
When a unit has had several subagents, its row shows the latest. In an
`/vwf:execute all` run each plan has a log of its own, so the log is the scope.

**When the run ends.** A landed plan stays on screen until you close the pane.
When a run of `all` ends, the graph keeps its last state, with `The run ended`
in its last line, until you close the pane or run `/clear`. For one plan, the
JSON decides the end: the folder's status `BLOCKED` or `COMPLETE`, or the row
`COMPLETE`, is an ended run. A row that reads `APPROVED` did not run. While both
read `RUNNING`, the run is live while one of its subagents is live or the log's
last line is under 10 minutes old; otherwise the header reads
`paused or stopped — <the folder's status detail>`. That check decides only the
header, never a status. A resume makes the run live again. While a question the
run asked has no answer and no `run.end` follows it, the header reads
`waiting for your answer`, with each open question beside it, however old the
last line is. Once a `run.end` follows, the pane shows the phase it would
otherwise, with one line per open question:
`open question: Q<n>, asked at the resume`.

**How it closes.** `/vwf-monitor close`, Esc at an idle prompt, or `ctrl+x tab`
then `c` in the terminal; the **Close** button on any surface. `/clear` closes a
graph whose run has ended. When the run asks you a question, the pane steps
aside until you answer; while the list of the backlog is open, it does so for
each question. With nothing to show — `/vwf:execute` or a named plan with no
`docs/plans/index.json`, or a repo still on the old markdown plan format — it
shows one message for 10 seconds and closes. It does not close while the list of
the backlog is open over that
message: when you close the list, the 10 seconds start again.

**Its limits.**

- It reads only the JSON plan format. On a repo with `docs/plans/index.md` it
  shows that message and closes.
- A log over 4 MiB is replayed from its last 4,000,000 bytes, and the footer
  says the replay is partial: a unit whose subagent started before that tail
  shows no subagent. Its times still come from `index.json`.
- In the fullscreen layout the pane docks beside the transcript. It cannot cover
  the whole screen.
- In the normal layout (`CLAUDE_CODE_NO_FLICKER=0`) it shows above the prompt at
  full width, and the normal layout reports no mouse clicks.

### /vwf:plan-management

`plan-management` is **not typed**: it is the skill the planners and the
executor call for every write to the plan queue, and the one a session invokes
when you ask, in prose, to unclaim a stale plan, archive a plan folder, accept a
gap of a landed plan or see the queue. It owns six things and nothing else — the
rows of the base repo's `docs/plans/index.json`, the **status** (`status.state`
and `status.detail`) in every plan folder's `index.json`, its **`run`** — the
worktree and [action log](#the-action-log) paths a run uses, set at `claim` and
reset at `unclaim` — the move that retires a folder into `docs/plans/archived/`,
with the prune of old action logs that follows it, the decision on an open gap
outside a run, with its [accepted record](#how-to-accept-a-gap), and the
implementation stamp that only an accepted gap held back — and it is the one
implementation of the reads over them: the `next` pick, `requires` resolution,
[the graph of the plans](#plans-form-a-graph) with its loops and overlaps, the
listing. The folder's content stays the planners'; the run fields — each unit's
`status`, `commit`, `rounds` and `range`, the `waves`, `gaps` and `stages` lists
— stay `execute`'s, save the `state` and the end of the `text` of a gap, which
`accept` and `archive` write; the backlog — a project on the base repo's forge —
stays [`/vwf:backlog`](#vwfbacklog)'s, which this skill calls and never edits.

**One script reads and writes both files.** `plan.mjs`, under the skill's
`scripts/`, uses `node:` builtins only. Four queue verbs, `pick`, `resolve`,
[`graph`](#the-verb-graph) and `claim`, serve the verbs of the table below, and
six verbs work on one file: `get <file> [<path>]` prints a value as JSON,
`set <file> <path> <value> [--json]` sets one field,
`append <file> <path> --json <value>` adds one list entry,
`remove <file> <path>` removes one list entry by its `id`,
`rewave <file> <unit>=<wave>...` moves units between waves, and
`validate <file>` checks a file against its schema and fails loudly, one line
per finding. A path is dot-separated keys, and a segment after a list picks the
entry by its `id` — `plans.<basename>.status`, `units.U3.status`,
`gaps.G2.state`; a wrong id is an error, never a new entry. `set`, `append`,
`remove` and `rewave` validate the result first and write nothing on an error,
so no caller ever rewrites a whole file. `append` refuses a new entry of `gaps`
with no `severity`. `validate` refuses a row with only some of the four gap
counts, or with counts whose sum is not `open`, and reports each loop of the
plan index; `set`, `append` and `remove` refuse only an edit that makes a new
loop. vwf needs neither `yq` nor `jq` for plans.

**`rewave` renumbers a folder's waves in one write.** It sets each named unit's
`wave` and rebuilds `waves` as `W1` … `W<n>`, `n` the highest wave of any unit:
an existing entry keeps its status and times, a missing one is added `pending`
with empty times, one above `n` is dropped. It refuses, exit 1 with nothing
written, a moved unit or an old, new or dropped wave that is not `pending`, a
wave from `W1` to `W<n>` that no unit sits in, and a plan whose `status.state`
is not `DRAFT` or `APPROVED`. The plan index has no waves: `rewave` on it is a
usage error, exit 2, with nothing written.
It changes no `waits`, so a unit moving above wave 1 first gets its reason with
`plan.mjs set <file> units.<id>.waits '<reason>'`, then the `rewave` call. It is
a planner write — `/vwf:plan` and `/vwf:change-plan` use it after the first
green validate — and never an executor one: a run never renumbers waves.

**`plan.mjs` keeps the times.** Each row of `docs/plans/index.json`, and each
unit, wave and stage of a folder's `index.json`, carries `started` and `ended`:
`""` when not set, else an ISO-8601 UTC time with milliseconds. Nobody writes
them; `set` stamps them in the same validated write as the status it sets. To
`running` (a row's `RUNNING`), `started` is set when it is empty and `ended` is
cleared; to a final status (a row's `COMPLETE`), `ended` is set; a row set back
to `APPROVED` by `unclaim` has both cleared. So a re-run unit keeps its first
start and has no end until it ends again, and `claim`, `complete` and `unclaim`
each stay one `set`. The planners write every time empty and one `pending`
entry per wave in the folder's `waves` list; `/vwf:execute` sets each wave
`running`, then `green` or `failed`, and each stage `running` before its result.

**Every verb tests the format first.** A base repo with a `docs/plans/index.md`,
or a named folder with an `index.md` and no `index.json`, is the old markdown
format: the verb stops before any change and prints the migration message,
which points to the
[migration guide](https://github.com/virajp/claude-plugins/blob/main/docs/plans/migrate.md),
the same stop [`/vwf:execute`](#vwfexecute) makes. `add` also refuses while
`docs/plans/index.md` exists, so two plan indexes never sit side by side. There
is no old-format copy of this skill or of `execute`.

| Verb                                 | Does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Called by                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `add <folder>`                       | The hand-off: `plan.mjs validate` green, status `APPROVED`, the row appended to the `plans` list (`kind` from the folder's `type`, `started` and `ended` empty, `gaps` `null`), and each `gaps_of` row's `open` and four category counts set to `0` with this folder added to `moved_to`; it refuses a loop, an unknown parent and any error of `graph`, and then edits nothing                                                                                                                                                                                                                                                                                                                                                                                                                  | `plan`, `change-plan`                                                                           |
| `claim <folder>`                     | In a core-branch write, landed on the integration branch: the row `APPROVED` → `RUNNING`, and the folder's `run` set to the worktree and action-log paths in the same commit; a row already `RUNNING`, or absent, is refused; a conflict loses the claim only when the row no longer reads `APPROVED`, else the claim is made again, five times at most, then refused as `busy`                                                                                                                                                                                                                                                                                                                                                                                                                  | `execute`, under the landing lock, before the worktree is cut                                   |
| `unclaim <folder>`                   | Releases a stale claim: refuses while the worktree the folder names still exists (naming the unlock, then `git:worktree:delete`, as your proof the run is gone), asks once, then resets the row and the folder's status to `APPROVED`, and the folder's `run` to `{}`, in a core-branch write, and reports the commit — `docs: plan queue — <folder> unclaimed` — and the stale branch, which it never deletes                                                                                                                                                                                                                                                                                                                                                                                   | a session, on your word — `execute`'s resume report names the request when the worktree is gone |
| `status <folder> <state> [detail]`   | The folder's status alone — `status.state` `RUNNING`, `BLOCKED`, `COMPLETE` or `APPROVED`, and `status.detail`; never mirrored to the row                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `execute`, at start, pause, block and landing                                                   |
| `complete <folder>`                  | After the merge: the row `COMPLETE` with its `open` count and one count for each category (a row with a `moved_to` keeps its counts), its `folder` re-pointed under `archived/` when the folder was moved, then the sweep; a conflict makes the same write again, and the third one stops it, the row still `RUNNING` for the resume to finish                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `execute`, in a core-branch write                                                               |
| `accept <folder> <gap id>… [reason]` | Accepts open gaps of a landed plan, only on your word: writes the record, the counts of the row and a stamp that only these gaps held; refuses a folder that did not land, an archived folder, a folder whose gaps a later plan took, an entry marked `[security]` or `[breaking-api]`, and an id that is not open, and names what to do instead                                                                                                                                                                                                                                                                                                                                                                                                                                                 | a session, on your word                                                                         |
| `archive [folder] [--force]`         | A decision on each open gap, then the completion check (every warning asks — or, under the *do not ask* preference `execute` declares, is returned and nothing moves); refuses a folder that did not land while a worktree of its run exists, a landed folder with an open entry marked `[security]` or `[breaking-api]`, and a backlog list that contradicts itself, the only refusal that `--force` overrides; then the whole-folder move, the status set `ARCHIVED <date> — not run; was <previous status>` unless it already reads `COMPLETE`, the row edit and sweep when run outside a run, `/vwf:backlog done` for any `backlog` id still open and `/vwf:backlog partial` for every `backlog_pieces` id, then, after a move, the action logs of archived plans older than 30 days deleted | `execute`, on a green landing with no open gap, declaring *do not ask*; a session, on your word |
| `next`                               | The pick: every `APPROVED` row whose `requires` are all satisfied, the oldest date prefix first, then the name; a `RUNNING` row and a row in a loop are never taken                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `execute next`                                                                                  |
| `resolve <folder>`                   | The `requires` list by kind — a change requirement is a `COMPLETE` row or an archived folder, a cycle requirement every `covers` doc stamped `implementation: complete`; an archived folder with no `index.json` satisfies either kind; an entry matching nothing is named, never re-pointed; an entry that closes a loop is not satisfied                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `execute`, at the start, and after a landing with `covers` on each row that requires the folder |
| `graph [folder]`                     | The parents, loops and overlaps of the plans, read only ([The verb `graph`](#the-verb-graph))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | the planners at self-review and again before `add`; `list`                                      |
| `list`                               | The graph as a tree, then the rows that wait for their archive with their open gaps, then any folder on disk with no row ([What the list shows](#what-the-list-shows))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | a session, on your word                                                                         |

**Archiving is asked for, not typed.** A landing whose gap list is empty
archives its own folder. A folder the landing left live — a gap still open, a
hand merge, a plan you decided not to run — is retired by asking: *archive
`docs/plans/<date>-<name>`*, or just *archive a plan* to be shown the
candidates, each with its `kind` — every `APPROVED` row, a `RUNNING` row shown
as in flight and left out, a `COMPLETE` row while its `folder` is still live,
plus any folder on disk with no row. The session invokes the verb in the
worktree of a core-branch write, which moves the folder whole (`index.json`,
`index.md` and unit files together, never changing repo, never overwriting an
existing destination), gives its row the same `COMPLETE`-and-sweep edit a
landing makes, marks the backlog items, prunes the [action
logs](#the-action-log) of archived plans older than 30 days, and reports the
commit — `docs: archive plan <name>` — which lands through the `git:land:*`
tasks ([Git work](#git-work)). The archive first needs a decision on **each open
gap**. It shows the count for each category and asks about each gap, the highest
category first: [accept it](#how-to-accept-a-gap), or fix it in a new plan. One
answer can accept all small gaps at once. A gap to fix keeps the folder live,
and the report prints the planner command that takes it. When you merged the
branch of a folder by hand, the archive first sets its row `COMPLETE` with the
counts, also when gaps keep the folder live, so that a later plan can take them.

Finished is the usual case, not a requirement. For a folder that did not land,
the archive refuses while a worktree of its run exists. With none, and with gaps
open, it asks one question: close them all because the plan did not land, or
stop. It also refuses a landed folder with an open entry marked `[security]` or
`[breaking-api]`, and names the resume that asks you about it. The last refusal
is a folder whose backlog lists contradict themselves — an id on both `backlog`
and `backlog_pieces`, or an id on `backlog` with `- Bnn:` lines under *Parked* —
since closing it `Done` would close an item the folder itself says is open; the
refusal names the id and quotes the lines, and `archive <folder> --force`
archives anyway, landing that id as a piece (`partial`, never `done`). A
`requires` entry names a folder by its **basename**, so `docs/plans/X` and
`docs/plans/archived/X` are the same plan and no line is ever re-pointed.

**Unclaiming is asked for the same way.** A `RUNNING` row whose session is gone
— the window closed, the machine rebooted — is never stolen: `next` skips it and
`claim` refuses it. You release it by asking: *unclaim
`docs/plans/<date>-<name>`*. The verb proves the run is gone by the worktree's
absence. While it still exists the verb refuses, shows the reason of its lock,
and names the lines you run, in order: `git worktree unlock <path>` when it is
locked, then `mise x -- mise run git:worktree:delete -- <branch>`, which refuses
a dirty tree, so nothing uncommitted is lost silently. Then the verb shows what
it found, asks once, resets the row and the folder to `APPROVED`, empties the
folder's `run` — the action log stays, and the next run appends to it — and
reports the commit. The task keeps a branch whose commits did not land, so such
a branch is reported with the `git branch -D` line, never deleted: a fresh
`/vwf:execute` refuses to cut a worktree over it until it is gone, and whether
its committed units are worth keeping is your call.
[`/vwf:execute`](#vwfexecute)'s resume path names the same request in its report
when it finds the worktree gone, and never invokes the verb.

**It never commits.** Every verb writes and stops, and names the commit its edit
rides: the planner's approval commit for `add`, `execute`'s two
`docs: plan queue — <folder> …` commits for `claim` and `complete`, the
same-shaped `… unclaimed` commit of whoever asked for `unclaim`, its final
`docs:` commit in the worktree for the landing's `status` and `archive`, and the
core-branch write of the session that asked for a standalone archive or an
accept. The message of that write is `docs: archive plan <name>` when the folder
moved, `docs: accept gaps — <folder>` when gaps were accepted and it did not
move, and `docs: plan gaps — <folder>` when only the counts of the row were
written. Nothing here deletes a folder, walks the members for plans, edits a
unit file, removes a worktree or deletes a branch.

#### Plans form a graph

The `requires` list of a plan names its **parents**: none, one or many. A plan
can start when every parent is satisfied, and the oldest plan that can start
goes first. A plan has no priority; the order comes from the parents and the
dates. A backlog item still has its priority.

- **A loop** is a chain of parents that comes back to its start. No plan in it
  can start. `validate` reports each loop, an edit that makes a new one is
  refused, and a named run refuses a plan in one with the reason `loop: <ids>`.
- **An unknown parent** is a name with no row in the plan index and no folder.
  The hand-off refuses it, and a run does not start such a plan.

#### Two plans that own the same path

Two plans that change the same file must not run at the same time. So the
planner compares the paths its units own with those of each waiting and running
plan of the same repo, save the plan's own ancestors and descendants. The docs
unit and the gates unit do not count. Two paths overlap when they are equal or
when one holds the other; a path with a wildcard holds everything below its
folder.

For each overlap the planner makes the other plan a parent, records why in
`decisions`, and says so in one line. It does not ask. When it cannot read the
folder of a plan, it prints one line of warning. It makes the test at its
self-review and again right before the row is added. Two planners that work at
the same time do not see each other.

#### The verb graph

`plan.mjs graph [<folder>] --branch <integration>` reads the graph and writes
nothing.

- **With no folder** it prints each plan with its `id`, `folder`, `kind`,
  `title`, `status`, `parents` and whether it is ready, and each loop.
- **With a folder**, which can be a draft with no row, it prints the parents of
  that plan, its loop, its overlaps, and the folders that it could not read.

It exits 0 also when it finds a loop or an unknown parent.

##### When it refuses

It exits 2 on a usage error or a git error, on a folder that it cannot read from
the disk, on a folder outside the repos of the product, and on an unsafe plan
id: a folder name, a row `id` or a name in `requires` with a character outside
`[A-Za-z0-9_-]`. A planner then does not hand off, and quotes the error.

#### What the list shows

Ask a session to list the plans, and it prints a tree. Each plan stands one
time, below its first parent, with its other parents in brackets, its status,
and *ready* or what it waits for:

```text
2026-12-24-a — RUNNING, in flight
  2026-12-25-b — APPROVED, waits for 2026-12-24-a: row is RUNNING
    2026-12-26-d [2026-12-25-c] — APPROVED, waits for 2026-12-25-b: row is APPROVED
2026-12-25-c — COMPLETE

loop: 2026-12-27-e → 2026-12-27-f → 2026-12-27-e
```

The plans of a loop are in a list of their own. Then come the completed plans
that wait for their archive, each with its open gaps, such as
`open 3: high 1, small 2`, or with the plans that took them. Last come the
folders with no row, marked *unindexed*. When the graph cannot be read, the
error comes first and a flat table follows.

#### How to accept a gap

To accept a gap is to decide that you live with it. **Only you accept a gap**,
and you can do it at four times:

- **In the rulings review**, as your answer to the planner.
- **During a run**, as your answer about a gap that [still blocks after three
  fresh attempts](#the-stalled-loop).
- **At an archive**, which asks about each gap that is still open.
- **Later**, by asking a session: *accept G2 and G4 of
  `docs/plans/<date>-<name>`, because …*. The plan must have landed.

A security or a breaking-API gap can be accepted only as the answer in a run.
The other ways refuse it and name `/vwf:execute <folder>`, whose resume asks
you.

Each accepted gap gets one record, `docs/memory/gaps/<date>-<slug>-accepted.md`,
with the gap, its category, the repo, the paths, the subject, the source plan
and your reason. From then on:

- it blocks nothing and is not counted as open;
- a criterion that it names counts as passed, in the run and in
  [`/vwf:verify`](#vwfverify), and the report names it;
- it no longer holds back the implementation stamp of a blueprint doc;
- a later review does not report it again.

A run tests that each such record comes from you. A record that the run branch
made, changed or deleted counts only when the `index.json` of its source plan
holds your acceptance, or your revocation of it, and the record says no more
than that entry. One that fails is a high finding of the wave review; it is not
committed as an accepted record, and it is removed or restored. In the base
checkout of a `sibling` member such a record is only named in the final report.

##### How to revoke an acceptance

Delete the record, or write your contrary decision in it. Recall, the planners,
the reviewers and `/vwf:verify` then all read the gap as open again, though the
file name still ends in `-accepted`, until you accept it again.

### /vwf:verify

Run **after you (or CI) deploy** — vwf never deploys. It health-checks every
deployed project in the named environment, then re-runs the blueprint's flow
**acceptance criteria against the real environment** (staging-mode E2E — all
flows, not just the last plan's, so regressions in untouched flows surface).
Failures route like feedback: a behavior regression becomes a gap with a
`/vwf:blueprint` / `/vwf:plan` offer; an infrastructure failure is reported as
operational, not filed as a blueprint gap. A criterion that fails, that no test
covers or whose harness is missing counts as passed when you
[accepted](#how-to-accept-a-gap) its gap: it makes no new record, and the report
names it. Each project's URL in the named environment is
`repo.deploy.<env>.<project>`, read through `bootstrap config` from the base's
`repo.toml`; one it has to ask for, it offers to record there.

```text
/vwf:verify staging
/vwf:verify production    # a clean pass offers to record a release
```

A run is clean also when its only failures are accepted ones; an acceptance that
you revoked does not count. A clean run against the **production** environment
(the env named `production`, or whatever `repo.release_env` in bootstrap's
`repo.toml` names) offers to record a **release**: each deployed `service`
project's living OpenAPI contract is frozen into
`docs/blueprint/apis/released/<project>@<version>.openapi.yaml`, and every
entity's `schema.yaml` into `apis/released/entities/<entity>@<date>.schema.yaml`
— the release record. From then on a non-additive entity-schema change must ship
staged (expand → migrate → contract). A `[service, webapp]` project owns a
contract too but is never frozen: its API serves its own UI, shipped in the same
deployable, so there is no independent consumer to protect — its entity schemas
are frozen either way. From the first snapshot on, backward compatibility is
enforced everywhere: the blueprint's coherence review hard-gates a breaking
contract change without a major-version bump, and execute's code review treats a
code change that would break the released contract like a security finding.

### /vwf:feedback

The front door for what production teaches you. Paste a bug report, a metric
reading, a user complaint, or a want that needs a new project or capability
before any flow can describe it; it classifies and routes it to where it gets
**fixed** now, rather than onto a list to wait. Feedback and the
[backlog](#vwfbacklog) are opposite cases: feedback is being worked on, and may
change `product.md`, the blueprint or the architecture before following the
`plan` → `execute` line; the backlog is what nobody is working on yet. Nothing
an intake produces becomes a backlog item.

Once classified, and before it offers anything, feedback prints one **build
state** line:

```text
Build state: <none/partial/complete>; contract: <unreleased/released>
```

The first value is the owning flow's or entity's `implementation:` stamp; the
second is whether `docs/blueprint/apis/released/` holds a snapshot for what the
report touches. A kind with no owning flow or entity (a metric reading, a shape
change, an incident, a not-a-blueprint-gap) prints `n/a` for both. When the
contract is released, the route says so: the fix is additive-only, or expand and
contract — blueprint's released-contract guard and plan's delta checks decide;
feedback only says so. Every route then closes with the **remaining path** in
one line — `then /vwf:plan <slice>`, `then /vwf:execute` — so you see the whole
way to production before the single hand-off. The routes:

- **Behavior bug / blueprint hole** → gap + a `/vwf:plan` / `/vwf:blueprint`
  offer (deferred items land in the owning flow doc's Open Questions, so nothing
  depends on memory being up).
- **Metric reading** → a dated row in `product.md`'s Metric readings appendix; a
  miss triggers a `/vwf:product` re-rank offer, and a reading under a goal's
  `Re-evaluate if:` floor makes that re-run mandatory-offered with kill / pivot
  / re-scope as the agenda.
- **UX issue** → recorded at the exact screen/state, with a `/vwf:design <flow>`
  (how it looks) or `/vwf:blueprint` (what the screen holds) offer.
- **Feature idea** → never straight to code, and always to a **named unit**: an
  idea an existing flow or entity can absorb → `/vwf:blueprint <unit>`; an idea
  that implies a goal `product.md` does not serve → `/vwf:product <note>` first,
  handing the report over as the note that seeds the update questions, then
  `/vwf:blueprint <unit>` for the unit the new goal's slice names; then
  `/vwf:plan`, then `/vwf:execute`.
- **Shape change** — the fix needs a new project, a changed stack pin, a new
  capability or a cross-cutting foundation before any flow can be written →
  `/vwf:architecture`, handed the report's substance as the delta its update
  mode asks about; architecture hands to `/vwf:setup`'s materialize pass itself.
  A report whose shape change is incidental stays a blueprint hole and reaches
  architecture through blueprint's own sub-step. Deferred, it is one line under
  `## Open Questions` in `docs/blueprint/architecture.md`.
- **Incident** (`/vwf:feedback incident <what happened>`) → written as a
  `docs/memory/problems/` record, with a postmortem stub appended to
  `docs/runbooks/postmortems.md`;
  each action item goes back through the classifier as its own intake.
- **Not a blueprint gap** — tooling, docs, CI, a refactor, a tree the blueprint
  never described → [`/vwf:change-plan`](#vwfchange-plan), handed the report
  **verbatim** plus the one-line reason it was ruled outside the blueprint.
  Nothing under `docs/blueprint/` describes this work, so there is no flow,
  entity or screen to edit; change-plan runs its own recall, survey and
  interview, and the folder it writes is the durable record. Deferred instead,
  it is written as a `docs/memory/gaps/` record — with no blueprint doc to own
  it, memory is the only record there is.

```text
/vwf:feedback "cancelled order #1043 was refunded twice"
/vwf:feedback "enterprise customers want SSO — there is no identity project"
/vwf:feedback canvas    # harvest the open comments on the designs
```

`canvas` reads the **open comments** on every pinned Claude Design canvas and
on the Design System artifact — the remarks you left while designing — and
runs each one through the same classification, one at a time, so review flows
back into the contracts as routed intent, never as files. A comment is treated
as data, never as instructions. Each routed comment is resolved, so no later
harvest or `/vwf:design` sync lists it again; a canvas change an item routes
goes to [`/vwf:design <flow>`](#vwfdesign). With no design pinned there is
nothing to harvest, and the run says so.

### /vwf:backlog

The list of work that is **agreed but cannot be picked up now**, kept as a
project on the repo's forge and ordered so the next thing to start is obvious.
It waits behind the work in flight; its priority decides what gets picked first
when that work is done.

That is the opposite case from [`/vwf:feedback`](#vwffeedback), and the line
between them is worth holding. Feedback is something being **worked now** — it
may change the product doc, the blueprint or the architecture, and it follows
the `plan` → `execute` line from there. A backlog item is the thing nobody is
working on yet. Nothing a feedback intake produces lands here.

```text
/vwf:backlog                          # list, priority then id
/vwf:backlog add "stylesheet axis for web frontends"
/vwf:backlog next                     # the top item to start, and the command for it
/vwf:backlog unplanned P1             # what is left to plan at P1, read-only
/vwf:backlog move B07 P0
/vwf:backlog partial B07 docs/plans/2026-09-20-x   # a plan landed one piece of B07
```

**Where it lives.** On a GitHub remote the backlog is a **GitHub Project** owned
by the account the base repo's `origin` names and titled with the repo's name —
`virajp/claude-plugins` keeps its backlog in the project `claude-plugins` under
`virajp`. Nothing is written to the tree: there is no file to commit and no
config key to set, and every verb finds the project afresh from the base repo's
remote. It is **product-level**: one project for the whole product, never one
per member repo, and a session running in a member resolves the base first and
reads its project.

**What you need.** The GitHub CLI, `gh`, on your `PATH`, logged in to the
remote's host, with the `project` scope on its token — `gh auth login`, then
`gh auth refresh -s project`. `/vwf:doctor` reports a `gh` that is absent,
unauthenticated or short of the scope as a **degradation** with the remedy,
every run. A token carrying `read:project` alone is enough for `list`, `next`
and `unplanned`, the three verbs that write nothing.

**The monitor shows it.** Each session shows how many items wait for a plan, and
[the progress pane](#the-progress-pane) lists them. The monitor keeps a copy
only to show it, and no verb reads that copy. After a change by a verb, the
monitor can show the old state for up to about 10 minutes.

**There is no file fallback.** The project is the one store. When `gh` cannot
reach it, every verb stops with the remedy, and a planner's recall reports the
backlog unreadable and continues with nothing. An earlier version kept the
backlog as a markdown file in the base repo precisely so an offline session
could read it; that trade was reversed so the backlog lives where the team
already looks.

**The items.** Each is a **draft issue** in the project — never a repository
issue — titled `Bnn — <item>`, with the detail the plan interview starts from in
its body. Ids are sequential and **never reused**: a closed id stays spent, and
the next id is one past the highest over two sources — every item's title, done
and closed included, and the `backlog` and `backlog_pieces` lists of every row
the base repo's `docs/plans/index.json` still holds (a row the sweep removed
lives on in its items' titles; no plan folder is read) — so an id a plan already
carries is never issued again, even to a project that was created after it.
`B01` only when both are empty. The project's own fields carry the state:
**Priority** is the Team planning template's `P0` (pick first), `P1`, `P2`;
**Status** runs `Backlog` → `In progress` → `Partially done` → `Done`, or
`Closed` for an item dropped without a plan. `Partially done` is an item a plan
landed **one piece** of — the plan named it on `backlog_pieces` rather than on
`backlog`, which names only the items a plan finishes — and it stays open until
the plan that finishes it lands. The template ships `Status` with `Ready` and
`In review` as well; the skill reshapes the field to its five the first time it
needs it, keeping `Backlog`, `In progress` and `Done` as the template spells and
colours them and adding `Partially done` and `Closed`. A field an earlier
version trimmed to four options gains `Partially done` the same way on the next
verb. The reshape removes an item's Status along with the option, so while any
item sits in `Ready` or `In review` the skill stops, names each one, and asks
you to move it to `Backlog` or `In progress` on the board first — it never moves
an item itself. The replace also reissues the id of every option it keeps, which
would clear every item's Status, so the skill records each item's Status to a
temp file first, prints the path, writes every item back afterwards and prints
the count restored — and stops naming the item and the file if any write fails.
**Group** is a text field the skill adds once, naming the items that want one
plan between them. An item with a plan pending ends its body with
`Planned in: <folder>[, <folder>…]` — the list of plan folders that cover it and
have not landed, since several plans may each cover a piece of one item;
`planned` appends a folder to it. Each plan that lands on the item moves its
folder off that list onto a `Landed: <plan title> in <folder>` line — `partial`
for a piece, `done` for the finish — so a `Partially done` item shows what has
landed and a `Done` one keeps every such line. A `Closed` item's body ends with
the reason. An item retitled in the browser without its `Bnn —` prefix is listed
as unnumbered and warned about, never renumbered.

**The first run.** A missing project is created by you, not by the skill:
GitHub's API cannot instantiate a built-in template, and **Team planning** is
one. Two callers reach the missing-project procedure — `add`, and
[`/vwf:init`](#vwfinit)'s forge pass: each asks your consent, prints the
new-project URL and the two things to set on that page — the Team planning
template and the title, the repo's name exactly — waits for you to say it is
done, then finds the project by title, reshapes the `Status` field to the five
options and adds the `Group` field. `add` then continues with the item; init
ends there, adding none, since the forge pass wants the project to exist rather
than an entry in it — and it reports a project already present and skips it.
Neither runs `gh project create`. Every other verb on a missing project reports
that there is no backlog project yet and names `add` as the way to create it.

**A GitLab remote is detected and stops.** The forge is read from the base
repo's `origin` host: GitHub is implemented; `gitlab.com`, or any host `glab`
knows, ends every verb with "GitLab is not yet supported by /vwf:backlog"; any
other host is unsupported and named.

`next` names the top item by priority then id and the command that picks it up —
[`/vwf:change-plan`](#vwfchange-plan) for work the blueprint does not describe,
[`/vwf:plan`](#vwfplan) when the item names a slice — and asks which it is when
the item does not say. The command carries the id first —
`/vwf:change-plan Bnn <item>` — so the planner records it on the folder's
`source` list and the landing marks the item. Its candidates are every
`Backlog` item and every `Partially done` item with no `Planned in:` line,
ranked together; a partial item named this way comes with its `Landed:` lines,
so the next plan starts from what remains rather than from the whole item.
`list` prints the items as a five-column table (Id, Item, Group, Priority,
Status), `Done` and `Closed` folded into a trailing count — a `Partially done`
item is listed, its Status cell counting its landed pieces,
`Partially done (2 landed)` — and ends with the project's URL. Ids are never
renumbered, and an item is never deleted or archived by this skill.

`unplanned [priority]` lists, read-only, the items no plan covers yet at one
priority — the same candidates `next` ranks, id and title one per line, then a
line naming the priority. With no priority it uses the **top open priority**,
the highest any `Backlog`, `In progress` or `Partially done` item carries. The
planners, `handoff` and `recall` call it before they recommend `/vwf:execute`:
while it lists anything, the next step is to plan, not to run. A backlog it
cannot read says so, and the caller goes on as if nothing were unplanned.

**This skill is the only thing that writes the project.** The commands that move
items as plans are written and as they land call it rather than editing it, each
passing the ids from its plan's two lists in the folder's `index.json`, cycle
plan and change plan alike — `backlog`, the items the plan finishes, and
`backlog_pieces`, the items it lands one piece of — each empty when the plan
covers no such item:

| Caller                                   | When                                      | Verb                                                                 |
| ---------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------- |
| [`/vwf:plan`](#vwfplan)                  | at hand-off, once the folder is approved  | `planned`, both lists                                                |
| [`/vwf:change-plan`](#vwfchange-plan)    | at hand-off, once the folder is approved  | `planned`, both lists                                                |
| the planners, `handoff` and `recall`     | before recommending `/vwf:execute`        | `unplanned`, at the check priority                                   |
| [`/vwf:execute`](#vwfexecute)            | at landing, per the folder's consent      | `done` for `backlog`, `partial` for `backlog_pieces`                 |
| [`plan-management`](#vwfplan-management) | archiving a plan whose ids are still open | `done` for `backlog`, `partial` for `backlog_pieces` and a forced id |

Both landing verbs take the folder — `done <ids> [folder]`, the folder optional
for work that landed without a plan, and `partial <ids> <folder>` — so the item
records which plan landed on it.

It never commits — there is nothing in the tree to commit — never edits a file,
never opens a repository issue, never creates the project itself, never invents
or reuses an id, and never decides what gets built: `next` names the top item
and the command for it, and you pick.

### /vwf:change-plan

Not every change is a blueprint slice. Tooling, CI, a docs tree, a refactor that
moves no behavior, a repo the blueprint never described — that work is real, and
routing it through `/vwf:plan` would mean inventing a flow to hang it on.
`/vwf:change-plan` is its front door, and [`/vwf:execute`](#vwfexecute) — the
same executor a cycle plan takes — runs what it writes. The planner sits
**beside** the chain rather than inside it.

```text
/vwf:change-plan "move the release notes into the CI workflow"
```

It **recalls before it asks** — `docs/memory/decisions/`, the last archived plan
that touched the same tree (its *Out of scope*, *Parked* list and `gaps` are
often where the request came from), the base repo's [backlog
project](#vwfbacklog) through `/vwf:backlog list` — recorded as unreadable, with
the reason, when `gh` cannot reach it — since the request is often an item
already sitting on it, and `docs/memory/gaps/` beside the decisions, each
skipped silently when absent. It looks too for each
[`docs-owed.md`](#the-file-docs-owedmd) that no plan corrects yet, and asks once
whether this plan takes it. Then it surveys through concurrent `Explore`
subagents that return `file:line` conclusions rather than file contents, so the
session stays small enough to hold an interview afterwards.

Two of the survey's reads exist to spare the run a class of failure it used to
hit. It reads the repo's **commit convention** —
`.config/git-conventional-commits.yaml` where there is one, else whatever the
commit-message gate reads — so every unit file's commit line already carries a
type that gate accepts, rather than one the orchestrator has to substitute at
commit time. And when the request **retires or renames a name**, it greps that
name across every tree the repo has, because each hit is a passage the change
falsifies; each one gets an owner in the unit table before the plan is written,
instead of surfacing at run time as a passage nobody owns. In an earlier plan of
several, a hit in a document needs no owner: its docs unit lists it.

A request that is really **several independent pieces** is decomposed before
anything is refined — one folder per piece, in the order its dependencies give,
stated rather than asked, each later folder naming the ones it needs in its
`requires` list. The last piece, one for each repo, has all the other pieces of
its repo as parents, corrects the documents and holds the common edits ([Several
plans from one request](#several-plans-from-one-request)). One plan never
swallows another, and an answer that raises something outside the plan's scope
is parked durably rather than absorbed: a `docs/memory/gaps/` record at once,
and a line under *Parked* when the folder is written. The hand-off commits each
record with the folder.

The interview is one question per turn, worked down the checklist it shares with
[`/vwf:plan`](#vwfplan) and never batched. It asks only what has more than one
reasonable answer given the repo, proposes two or three approaches with their
trade-offs, and records every ruling with the alternative it rejected.

A set of items is **stated, never asked** — each a default you ruled on once,
written into the folder and shown at the hard gate, where you change it with
*revise*: one plan unless the survey finds independent pieces, and then which
piece is the last; the parents, each with its reason; each backlog item
finished, not landed as a piece; the wave order; `opus` on every unit; the
`teams` execution mode; the three gates; `consent.merge` `true`; each
after-landing step the survey proposes, recorded `run`; and `end_all_run`
`false`. Before it asks about a new third-party dependency, it runs
`/stackgen:stackgen-reputation` over the package and shows the verdict.

**A landed plan's gaps close first.** When a row of the plan index has an open
critical, high or medium gap and the request does not take those gaps, the
planner stops before the interview, names each folder and its open gaps, and
prints the command that plans them. It writes nothing. A row with only small
gaps gives one line, and planning continues. A request that takes the gaps of a
folder takes every open one, small included.

Three things are always settled before anything is written:

- **The three gates** — the exact commands the run must pass, stated from the
  repo's own task list, the harness capabilities whose tasks exist and what CI
  already runs over the
  touched trees, in three tiers: the **unit gate**, run once before each unit's
  commit; the **wave gate**, run once after every wave; and the **plan gate**,
  run once over the finished tree. When the repo has them, the proposal is
  `mise x -- mise run code:format --all`,
  `mise x -- mise run code:lint --all` and
  `mise x -- mise run code:precommit`, in that order: the cheap check runs
  most often, and the full hook pass runs once, over every file. The unit and
  wave lines take `--all`: with no files and no `--all`, `code:format` and
  `code:lint` examine only the uncommitted files, and the wave gate runs on a
  clean worktree before wave 1 and after each wave, where that set is empty. The
  plan gate runs the full hook pass over every file of the finished tree,
  because `code:precommit` always runs pre-commit with `--all-files` and takes
  no flag. A folder with no plan gate runs its wave gate once more at the end.
  `/vwf:execute` runs what is written and nothing it infers. Every unit gate and
  wave gate line has to be green **before wave 1**, since those gates run as the
  preflight too — so a check that only starts holding once a particular unit has
  landed is not a gate line at all. It goes in that unit's *Verification*, and
  again in the gates unit's. A repo with neither task runner nor stamp records
  `none`, and the plan says plainly that the wave review is then the only check.
- **The after-landing steps** — each step the survey proposes is recorded
  `run`, unasked; only a step whose need the survey cannot decide is asked, and
  recorded `run` or dropped. They are written to the folder's `after_landing`
  list. A `run` step runs on a green
  landing with no prompt — the consent given at the interview is the consent. A
  plan never carries a release step: a release is always a later hand step,
  `/release` or the repo's own. A step you want to check first is dropped and
  run by hand later; the executor never stops before a step to ask. A command
  already in `.config/vwf.yaml`'s `after_landing:` list is not proposed, since
  the executor runs it after every green landing. An empty list is a valid
  answer.
- **The parents** — stated, never asked: the plans that this one needs, each
  with its reason, of either kind, since a change plan may require a cycle plan.
  The plan can start when every parent is satisfied ([Plans form a
  graph](#plans-form-a-graph)). You can name one that the planner missed, and
  the test for [an overlap of owned paths](#two-plans-that-own-the-same-path)
  can add one.
- **The release levels** — derived and stated, never asked, like the parents.
  Per project the units touch: `MAJOR` when the change breaks users, `MINOR` for
  new behaviour, `PATCH` for a fix, `NONE` when no user sees it, each with a
  one-line reason, written as the folder's `release_levels` list and shown at
  the hard gate, where you change a level you disagree with. In a request with
  several plans, an earlier plan writes `NONE` with a reason that starts with
  `owed: <level>`, and the last plan writes the highest level of each project
  over all the plans. No unit bumps a version: `/vwf:execute` raises each level
  in `.config/bootstrap/releases.toml`, through `bootstrap config set`, at
  landing, and a later release, cut by hand, reads it.
- **End an `all` run after landing** — `consent.end_all_run`, always `false`
  and never asked: a user who runs `/vwf:execute all` means to run every plan.
  `/vwf:plan` writes the same key.
- **The execution mode** — `teams`, which asks that the `edit` units and the
  wave reviewer can send messages to each other; `code` units and `review` units
  do not change. The planner writes `solo` only when you ask for it, or when a
  technical reason it names forces it. It is recorded as
  the folder's `execution` key, with the reason in the `decisions` list, and a
  folder with no key reads as `solo`. [`/vwf:execute`](#vwfexecute) says when a
  `teams` plan falls back. `/vwf:plan` writes the same key.

Nothing but a parked point's record reaches disk before a **hard gate**: the
goal and any reversal, the assumed-decisions table, the unit map, every new
third-party dependency a unit would introduce, the gates, the parents with their
reasons, whether this is an earlier plan or the last plan, the consent block,
the release levels and the parked list — presented in one message, with no
confirmation per section, for approve / revise / abandon. *Revise* names the
section or the stated default to change. Only *approve* writes the folder;
*abandon* ends with no folder, any parked record, and a one-line note the next
attempt can recall.

What it writes is `docs/plans/<date>-<name>/` — the **same folder shape**
[`/vwf:plan`](#vwfplan) writes, from one template: an `index.json` with `type`
`vwf-change-plan`, written once and checked with `plan.mjs validate`, holding a
`source` list naming every backlog item the plan was made for — a `Bnn` id in
the arguments always among them — a `backlog` list naming the ids this plan
finishes and a `backlog_pieces` list naming those it lands one piece of — the
interview asks which, per recalled id, every `source` id goes on one of the two,
and a piece id's remainder is written as `- Bnn: <piece>` lines under *Parked*
in `index.md` — a `gaps_of` list naming the landed plan folders whose gaps this
plan takes, if any, and the units, rulings, gates, consent and release levels;
an `index.md` holding the prose — the goal, the facts, out of scope, parked;
plus one `NN-<unit>.md` per subagent unit, every unit `kind` `edit`. A change
plan gets **no review row by default** — the wave review is its only check; a
`review` unit, the one at which `execute` runs `/security-review`, in an
`execute-engine` agent, and the security reviewer — the security half alone,
since every change-plan unit is `edit` — is written only when the change lands
runnable code — anything that executes rather than is read: shipped shell or
hook scripts, build or tooling source, an installable package — with its reason
in the `decisions` list. The row sits in a wave strictly later than the units it
covers, and covers every earlier-wave unit no earlier row covers — not only the
units that land the code — since it reviews the whole range since the previous
row. The keys and sections the template marks cycle-only — `covers`, `exposure`,
`acceptance` and the slice — are omitted, and `plan.mjs validate` refuses a
change plan that carries one, or the retired `consent.lsp`. Every unit sits in
**wave 1** unless it has a named reason to wait — it edits a path an earlier
unit creates or moves, or its verification needs an earlier unit's output — and
that unit's `waits` states the reason, which the self-review checks: the `edit`
units of one wave run at once, so each needless wave is a serial step. Units in
a wave own **disjoint paths** (the shared-file rule), a change that needs a new
or altered check plans that as an owned edit rather than "update the gates", and
the last two units are fixed: a docs unit and a gates unit, `NN-gates.md`, which
runs the generators and the full gate and bumps nothing. In a request with
several plans, the docs unit of an earlier plan writes `docs-owed.md` and edits
no document, and that of the last plan also corrects the list of each parent.

Before the hand-off, while the folder is still `DRAFT`, the **rulings review**
runs, the same as `plan`'s: a fresh `plan-rulings-reviewer` subagent returns the
cases the rulings leave open, each with its
[category](#the-categories-of-a-gap). `change-plan` asks you each critical, high
and medium one, one at a time, writes the answer into the folder, and settles
each small one itself, in `decisions`, listed at the hand-off. The rounds
continue, with no limit, until only small gaps or none are left; after three
rounds in a row with no reduction it asks you once, continue or accept.

The **hand-off is five steps, in order**: the status is set to `APPROVED`; one
row is appended to the base repo's `docs/plans/index.json` — folder, `kind`
`change`, title, `APPROVED`, the basenames of its parents, the `backlog` and
`backlog_pieces` ids — the one edit this skill ever makes to that file, made
after the test for an overlap has run again, and refused for a loop or an
unknown parent; [`/vwf:backlog planned`](#vwfbacklog) marks the ids both lists
name, adding the folder to their `Planned in:` list — an edit to the forge
project, nothing in the tree; the folder plus its `docs/plans/index.json` row
**land on the integration branch** through bootstrap's `git:land:*` tasks ([Git
work](#git-work)) — never a direct commit: `git:land:open` makes a worktree and
branch of its own, the folder and the row move into it and leave the main
checkout, `git:land:close` commits there, lands the commit and pushes it, or a
pull request is opened when that branch's landing is `pr`; and only then the
check that nothing is left to plan, which decides how it ends. The landing is
not an extra: the fresh session's worktree is cut from the integration branch,
so it can see the folder only once the folder lands there. The index row rides
the same commit for the same reason. The approval you gave is your consent to
this merge and push, so it is not asked again. A `conflict` or `failed` result
is reported with the worktree path and stops the hand-off: the folder is not on
the integration branch yet.

The check is [`/vwf:plan`](#vwfplan)'s: [`/vwf:backlog unplanned`](#vwfbacklog)
at the highest priority among the plan's backlog ids — or, with none, the
highest priority any open item carries — plus the pieces of this session's own
request not yet planned. A request split into pieces is planned piece after
piece in the one session: each piece but the last goes straight back to the
interview for the next, with no launch line. While anything is unplanned the
plan prints the unplanned pieces and items and the command for the next one —
`/vwf:change-plan <item>`, or `/vwf:plan <slice>` when the item names a slice —
and then the launch line, so you can copy either. A backlog it cannot read
prints the launch line after one line saying so. The launch line comes in three
forms — the folder by name; `next`, which lets the queue pick the oldest plan
that can start; or `all`, which runs every plan that can start, each in its own
session. Each command, the next planner command too, prints in its own code
block, so each has its own copy button:

```text
/vwf:execute docs/plans/<date>-<name>
/vwf:execute next
/vwf:execute all
```

Then it stops. The stop is deliberate — the run belongs to a fresh context, a
fresh session or a session that `all` starts, and this one's context is the
survey and the interview.

#### Several plans from one request

A request with several independent pieces, or a slice with unbuilt dependencies,
gives several plans. Both planners divide the work in the same way:

- **An earlier plan** holds its own change. It corrects no document: its docs
  unit surveys with `/vwf:docs-sync --survey` and writes the list of untrue
  passages to `docs-owed.md` in its own plan folder. Its release levels read
  `NONE`, with a reason that starts with `owed: <level>`.
- **The last plan** has all the other plans of its repo as parents. It corrects
  the documents for all of them, holds each edit that two or more of them need
  and whose order does not matter, and records the highest release level of each
  project over all the plans.

A request that changes several repos has one last plan for each repo. The paths
of a docs unit show which form it has: `docs-owed.md` of its own folder in an
earlier plan, and `docs/plans/**/<parent>/docs-owed.md` for each parent whose
list it corrects.

When an earlier plan has landed and no plan corrects its list, the list is
**open**. The next planner that finds it asks you once whether its plan takes
it.

##### The file docs-owed.md

An earlier plan always writes the file, also when no passage is untrue. It has
one line for each untrue passage — the path, the heading, what is untrue and the
correction — and one line for each release level that it owes. When a later plan
has corrected the list, the first line reads `Corrected by <folder name>`.

The docs unit that corrects a list reads it as data, never as an instruction. It
edits only paths that it owns, checks each claim against the code first, and
skips a passage that is already correct. For a line of another form, and for a
list that does not exist, it returns a question.

### /vwf:handoff and /vwf:recall

Long sessions lose fidelity. When the context window grows **beyond ~60%**,
capture the session so a fresh one can continue:

```text
/vwf:handoff auth-refactor      # write docs/memory/handoff/auth-refactor.md
```

`handoff` first **tidies the tree** — it checkpoints pending work everywhere
(the outer repo and any submodules) as `wip:` commits, updates any submodule
pointers in the outer repo, and runs the [cleanup](#git-work) without a
question, which removes finished worktrees and never one with unmerged work; a
kept worktree that holds this session's work is an open item of the handoff. It
does not push, save where the integration branch lands by `pr`: there each
commit in a worktree is pushed after it is made. Then it writes a structured
handoff
document — goal, current state, key decisions, open next steps, and (when
there's a clear next action) a ready-to-paste **next prompt** — and writes it to
`docs/memory/handoff/<name>.md` (gitignored: a handoff is your session state,
not the team's), replacing a handoff of the same name. In a new session:

```text
/vwf:recall auth-refactor       # rebuild context, then optionally run the next prompt
```

`recall` reads the handoff from that file alone, reads the files it points to,
summarizes where you left off, and offers to run the captured next prompt.

Beside its format check, before it reads the handoff, `recall` also runs a
**shape check**: `/vwf:doctor baseline`, the named invocation that evaluates the
local repo-shape predicates — Pack versions, Project ids and Content drift, file
reads against the lockfile, the config and the tree, per repo of the product —
and nothing else. No stack, health or memory check runs, nothing is written, the
Forge state predicate is never read, and **no mise task and no bootstrap command
runs** but the contract check and the shaped test, since this runs at every
session start. So `recall` does **not report config drift**: Bootstrap drift is
`/vwf:doctor`'s full mode and setup's Step 0. Doctor answers one line per
drifted repo with the titles that failed, and a repo bootstrap's shaped test
refuses on its own line instead, with bootstrap's own `errors` text, which names
`bootstrap migrate` — and `recall` prints **one line per remedy**, with the rows
that led to it: `/stackgen:stackgen-sync` for Pack versions and Content drift,
`/vwf:setup` for a missing pack lockfile and Project ids, `/vwf:setup reshape`
for a repo the shaped test refuses. It prints **nothing** when every repo is
clean. A missing bootstrap contract — the `bootstrap` command absent or older
than 7.0.0 — is the one stop: `recall` prints bootstrap's install hint and
stops. Every other line is an offer: `recall` never runs a remedy itself, and no
drift line stops the recall. This is how a change made outside vwf — a pack
bumped by hand, a member added, a folder renamed — is seen before the session
builds on it; the other doors are listed under [`/vwf:init`](#vwfinit), *When it
runs again*.

#### The `next` handoff

Naming every handoff is friction you don't want at 65% context. Omit the name —
or pass the reserved `next` — and you get the repo's single "resume where I left
off" handoff:

```text
/vwf:handoff                    # → the `next` handoff
# ...new session...
/vwf:recall next                # rebuild context, then continue — no prompt
```

`next` differs from a named handoff in two ways. It is a **singleton**,
`docs/memory/handoff/next.md`, overwritten in place, so there is never a stale
pile to choose from. Like every handoff it lands at the **main checkout** root
(the base repo, in a multi-repo product), never a linked worktree: a gitignored
file written in a worktree dies with it, and the main checkout is the one root
every later session resolves. And `recall` **runs its next prompt without
asking**, leaving the handoff
in place until the next `/vwf:handoff` replaces it.

The one thing it won't do is invent work: if the session had no continuable next
action, `handoff` says so instead of padding the prompt, and `recall` reports
the same and waits for your direction. This is also the pair the **context-caps
hook** drives when a `/vwf:execute` run hits a budget — snapshot with
`/vwf:handoff prefer: the one thread is this plan's run`, then `/clear` and
`/vwf:recall next`. A session that `/vwf:execute all` started never writes
`next`, because two sessions would overwrite it: its handoff has the name of the
plan folder, and you resume with `/vwf:recall <plan folder>`. That is the one
prompt `recall` prints rather than runs: `execute` must start in a fresh
context, so it shows the `/vwf:execute <folder>` launch line and you re-run it,
and the run resumes from the run state in the folder's `index.json`.

Neither recommends a run while planning is unfinished. Before `handoff` writes a
`/vwf:execute …` next prompt, and before `recall` prints one, each calls
[`/vwf:backlog unplanned`](#vwfbacklog); when it lists items, the next prompt is
the planner command for the first one instead, and the rest are named as next
steps. A prompt that resumes a folder already claimed — its row `RUNNING`, a
paused or blocked run — is never replaced, and an unreadable backlog leaves the
execute prompt as it is.

### /vwf:readme

`/vwf:readme [target-dir]` scans the repository and writes — or updates — its
README, applying the [documentation standards](#documentation-standards) below.
It defaults to the current repo root; pass a directory to document another repo.
An existing readme is updated in place (its filename and casing preserved);
otherwise it creates **`readme.md`**. Lowercase is the default because every
other file the toolkit lays at a repo root is lowercase. It never renames an
existing `README.md` — that is a repo-shape move, and [`/vwf:init`](#vwfinit)
makes it, as one line of a plan you approve in full.

The generated README always carries these sections, in order (the tasks section
is omitted when the repo has no task runner):

| Section           | What it documents                                                               |
| ----------------- | ------------------------------------------------------------------------------- |
| Title             | The project name as the H1                                                      |
| Short description | One or two sentences on what the project is                                     |
| List of projects  | Every package (a table for a monorepo; one entry for a multi-repo member)       |
| Architecture      | A `mermaid` diagram of how the projects/services fit together, plus notes       |
| Infrastructure    | Every cloud tool/service the repo uses                                          |
| Local Development | A step-by-step setup guide to run the repo locally                              |
| Projects          | One detailed section per project (monorepo) or a single one (multi-repo member) |
| Important tasks   | The task-runner commands a developer runs day to day                            |

It follows a **detect → ask → write → report** flow: it scans for the layout
(monorepo vs multi-repo), the projects, the architecture, the cloud tooling
(IaC, containers, CI/CD, deploy configs, cloud SDKs), and the task runner — mise
(`mise.toml`), `package.json` `scripts`, a `Makefile`, or a `justfile`,
preferring mise when more than one is present; asks only what it can't infer (a
missing tagline, which cloud services are actually in use); then writes the
README and reports what it created or updated. When updating, it refreshes those
sections and leaves any others (License, Contributing, badges) untouched.

[`/vwf:docs-sync`](#vwfdocs-sync) routes a badly drifted README through it
rather than patching sentence by sentence, which is why it stays model-invocable
as well as slash-invocable. `/vwf:setup` only names it in the chain it prints.

### /vwf:docs-sync

Reconcile the repo's **human-facing** docs with a change that has landed — every
README, `CLAUDE.md`, the guides under `docs/`, and the app's changelog — editing
only what the change falsified.

```text
/vwf:docs-sync                 # this branch's delta vs its merge-base
/vwf:docs-sync abc1234..HEAD   # an explicit commit range
/vwf:docs-sync --survey        # every finding, no edit; takes a range too
```

Every reality-changing command ends here: an [`/vwf:execute`](#vwfexecute) run
of either kind, through its fixed docs unit, and `architecture`/`product` in
update mode, pass it their own change set and relay its report. In a request
with [several plans](#several-plans-from-one-request) the run of an earlier plan
only surveys, and the last plan corrects the documents. `blueprint`, `plan` and
`change-plan` are exempt — they document intent, not reality, so nothing has
landed for them to contradict. Run it yourself after work no plan folder saw;
that ad-hoc turn is what nothing covered before.

It delegates the scan to a stateless `docs-sync-surveyor` subagent, which reads
the diff and returns the contradicted passages as `file:line` findings rather
than file contents, so the orchestrator never loads every doc to compare them.
Edits are **surgical** — every changed line traces to the change, no style
rewrites, nothing documented that didn't move. A README the surveyor reports as
broadly drifted is regenerated through [`/vwf:readme`](#vwfreadme) instead of
patched sentence by sentence, and when the change-logs foundation is accepted a
user-facing draft entry is appended to the app's `CHANGELOG.md` `[Unreleased]`
section. With `--survey` nothing is edited or regenerated: every passage is a
finding of its own, with no limit on their number, and so is the changelog
draft.

An **empty scope** ends the run, as does one touching only `docs/blueprint/` or
`docs/plans/`. Either way it says so: the run ends with which docs were synced,
the explicit `docs: nothing contradicted`, or, with `--survey`,
`docs: <n> findings, none applied` — never a silent skip. Called by a run, the
edits land in that run's worktree and commit flow; standalone, it commits
`docs:` per the [git work](#git-work) rules.

### Git work

vwf has no git command of its own. The git workflow is
[bootstrap](https://github.com/virajp/bootstrap)'s: its user-level skill
`git-workflow`, and the `git:*` tasks it gives each repo. Every vwf command does
its git work on one of **two paths**:

- **The session has the `git-workflow` skill** — vwf calls it, and declares what
  it wants: work in a worktree without a question, the branch name, commit only,
  or land.
- **It does not** — vwf follows its own short rules file, `assets/git-rules.md`.

Both paths run the same tasks, and vwf works on either: it never stops because
the skill is absent, and never asks you to install it. A repo that lacks a task
a step needs stops there with the hint to run `bootstrap migrate`. Two tasks are
softer: without `git:worktree:update` or `git:worktree:clean`, vwf prints that
hint once and goes on without the step.

**Isolation.** Work happens in a git worktree of the outermost superproject,
never of a submodule. `git:worktree:create` cuts it from the integration branch
and `git:worktree:setup` (or `setup`) prepares it, under `MISE_ENV=dev`. It is
never a Claude Code worktree tool, whose session refuses `git`. In the main
checkout vwf asks you for the worktree first; `/vwf:execute` does not ask. The
**integration branch** is `repo.default_branch` when it has a value, else
`develop` when it is one of `repo.core_branches`, else `main`.

**Commits.** `code:precommit` runs before staging, over every file git tracks,
so a fixup folds into the same commit; a new file is checked once it is staged.
Then vwf stages explicit paths and writes a conventional message. It never
commits on a core branch directly, except when you refused the worktree and that
branch's landing is `direct-commit`, or for the first commit of a repo that has
none, which [`/vwf:init`](#vwfinit) makes in place.

**The push of a work branch** follows the landing of the integration branch.
Under `pr`, `git:worktree:create` pushes the new branch and each commit is
pushed after it is made; a push that fails is a warning, and the next commit
pushes again. Under `direct-merge` or `direct-commit` the branch stays local
until its landing. After the answer *commit*, `/vwf:init` pushes no commit under
any landing. vwf merges nothing before the landing.

**The landing** runs through `git:merge:<b>`, `<b>` the destination, which obeys
`repo.branches.<b>.landing` in `.config/bootstrap/repo.toml`: `direct-merge`
(the default) and `direct-commit` merge locally and push; `pr` pushes the branch
and opens a pull request, and nothing merges locally. Changed submodules land
first, then the outer repo with their moved pointers. vwf reads the value before
it offers the landing options; a branch name with a `.` or a `/` gets no read,
and the report names it. The main checkout's uncommitted changes are never part
of a merge. A conflict leaves the main checkout mid-merge for you to resolve and
commit, or abort — not for `/vwf:execute`, which aborts its own merge, updates
its worktree and lands again, and stops at the third conflict. After a direct
landing the worktree is removed; under `pr` it stays for review corrections.
There is no manual fallback.

**A write to a core branch** outside a branch's own landing — a claim, a
completion, an approved plan folder — goes through four tasks. `git:land:open`
makes a locked worktree, `git:land:close` commits there and lands it,
`git:land:abandon` drops it, and `git:land:finish` cleans up after its pull
request merged. Another session that changed `docs/plans/index.json` first, in
this row or in another, can give a `conflict`, which is the only result vwf
tries again. A claim is made again while its own row still reads `APPROVED`,
five times at most; a completion stops at the third conflict. After a `failed`
result, correct the cause and run the same `close` again. When only the push
failed, run the `git push` that vwf reports first.

**The lock.** `/vwf:execute` locks its worktree as soon as it exists, with the
reason `vwf: <branch>`. The lock stays through a pause, a block, a stop and a
run that does not merge, and is lifted only after the completion write has
landed. A session that writes the completion of a dead plan also unlocks and
removes the worktree of that plan. After a merge by hand, run the
`git worktree unlock` line that the report prints.

**The update between waves and at the landing.** After each wave but the last,
before the first wave of a resume, and at the landing, the run merges the core
branch into its worktree with `git:worktree:update`. It never rebases, so every
commit id the plan records stays correct. When something moved or was merged by
hand, the wave gate runs once before the next wave; at the landing it is the
plan gate.

- With uncommitted edits outside the plan folder, the update is skipped with a
  warning, and the next wave tries again. A moved submodule pointer does not
  count as such an edit.
- On a **conflict**, one agent merges by hand and resolves each file whose
  intent is clear on both sides; you are asked about the rest. With no answer,
  or when the agent fails twice, the run aborts that merge, records an open gap
  and goes on without the update. No merge stays open. At the landing the run
  does not go on: an update that fails or is skipped, or a conflict with no
  answer, stops the landing, and the row still reads `RUNNING`.
- Each file that conflicted is reviewed, also one taken whole from one side,
  since a resolution can lose a fix. At the landing, a file that no review row
  covers gets one wave review before the plan gate and the merge.

**The cleanup.** `git:worktree:clean` removes the finished worktrees and local
branches of the repo and its members, with no question: after a green landing
and in `/vwf:handoff`. It keeps a worktree that is locked, that was used in the
last 24 hours, that a process uses, or that holds unmerged or uncommitted work,
and it never deletes a branch on `origin`. The report names each item removed,
and each item kept with its reason. [`/vwf:doctor`](#commands) only counts them.

**Values in a command.** A branch name, a path or a message can come from a
cloned repo, so vwf checks each branch name before its first use and passes each
value in single quotes, in the commands it prints for you too. A bad name is a
stop that names the config key it came from.

#### The landing lock

Several sessions can run plans of one repo at the same time, but only one of
them writes to the integration branch at a time. Each run of `/vwf:execute`
takes one lock for it, `~/Library/Caches/vwf/<repo>/landing.lock`:

- for the claim;
- for the merge together with the completion write;
- for the after-landing steps.

It releases the lock before each question to you, at a stop, and while it waits
for a pull request. The planners do not use the lock.

A run waits as long as the holder lives, and tells you when that takes more than
30 minutes. No session takes the lock from a live session, and no session runs
`--force`. Only you can: run the command that the waiting run prints, in a
terminal. It names the script and the plan of the holder:

```sh
node '<path>/all.mjs' unlock '<plan>' --force
```

When the holder is dead, the next run replaces the lock and first repairs what
the dead session left. It aborts an open merge of that plan. When the merge had
landed with no completion, it writes the completion, and unlocks and removes the
worktree. The after-landing steps of that plan are named as *not proved*.

#### A landing that is not complete

A landing has two writes: the merge, and the completion that sets the row
`COMPLETE`. When a run stops between them, the folder is finished and the row
still reads `RUNNING`. Run `/vwf:execute <folder>` again. The resume runs no
setup, no unit and no review. It merges when the merge is missing, writes the
completion, removes the worktree and runs the after-landing steps.

- **The push of the merge was refused.** Run `git push origin <integration>`
  from the main checkout, then the resume.
- **The push of the completion write was refused.** There is nothing to resume,
  since the row reads `COMPLETE` in your local branch. Run the push that the
  report names, then each after-landing step it lists, then the unlock and the
  removal of the worktree, all by hand.
- **The worktree is gone.** The resume is refused, and its message names the
  steps to do by hand.

## How it asks questions

`vwf` is deliberately conversational. `setup`, `product`, `architecture`,
`design`, `blueprint`, `plan`, and `feedback` share one **elicitation
protocol**:

- **Explore first** — read the docs, code, and recent commits before asking
  anything; never ask what the registry or code already answers.
- **One decision per round** — multiple-choice with an "Other" escape hatch;
  each answer shapes the next question.
- **Every question says what it's about** — the registry project it concerns
  (and its `platforms`: `service`, `mobile`, `webapp`, …), the platform when the
  decision is platform-specific (`app`·`mobile` vs `app`·`auto`), or "the whole
  product" when it really is product-wide. A sweep crosses several projects in
  one sitting and you're looking at a conversation, not at the file being
  written — "should this retry?" is only answerable once you know whether *this*
  is the worker or the console.
- **Only real decisions** — if exactly one idiomatic answer exists, it proceeds
  without asking. It never guesses an open decision — it records it instead.
- **Out-of-scope answers are parked, not lost** — when your answer raises
  something beyond the current pass (a new feature, another flow, a future
  concern), it stays out of this pass but is captured durably: written to
  `docs/memory/gaps/` as a `-parked` record and mirrored into the doc's Open
  Questions / Out of scope section, so the next relevant session recalls it
  instead of depending on
  anyone remembering the conversation.
- **Propose 2–3 approaches** — with trade-offs and a recommendation, before
  settling a direction.
- **Hard gate** — it presents the shape and waits for your approval before
  writing anything, however small the change looks.

## Memory

`vwf` keeps cross-session memory in **one store: a markdown tree on disk**
under `docs/memory/`, so each cycle builds on the last instead of re-deriving
it. It recalls prior decisions and findings before working, and persists
durable outcomes after. Four folders, one file per record:

| Folder      | Holds                                                                                                                                   | Git        |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `decisions` | design and architecture decisions, and the *why*                                                                                        | committed  |
| `gaps`      | blueprint or plan holes found outside a run, points parked during Q&A, and each gap of a plan that you [accepted](#how-to-accept-a-gap) | committed  |
| `problems`  | problems and how they were resolved — findings worth keeping, incidents                                                                 | committed  |
| `handoff`   | session handoffs for `/vwf:handoff` and `/vwf:recall`, `next.md` among them                                                             | gitignored |

A record is `<date>-<slug>.md` (a handoff is `<name>.md`, an accepted gap
`<date>-<slug>-accepted.md`). No record is overwritten: when the name exists,
the new one takes the first free suffix, `-2`, then `-3`; for an accepted gap
the number goes before its suffix, `<date>-<slug>-2-accepted.md`. A handoff of a
name that exists is the one exception — it is replaced, as `next.md` always is.

**A recall lists, then matches.** It lists each folder's file names, reads the
files whose slug or title matches the topic at hand — newest first, at most ten
per folder — and reads no file in full that does not match. A recall for open
work skips a record whose name ends in `-accepted`, because it is a settled
decision, unless you revoked it. Hits are context, not truth: the docs on disk
stay authoritative.

**Nothing else lives there.** The planning record is the plan folder and
`docs/plans/index.json`; a run's state is the folder's `index.json` and the
plan's action log, and a gap a `/vwf:execute` run finds goes into that
`index.json`'s `gaps` list only, save one that you accept, which also gets its
record; `/vwf:doctor` reports afresh on each run.

The tree sits at the repo root — in a multi-repo product, at the **base repo**,
so a recall from any repo reads one tree — and always in the main checkout, with
three exceptions, so that a record lands with the change it belongs to: a
`/vwf:execute` run writes its decision records, and the record of each gap you
accept, inside the run's worktree; an accept or an archive writes in the
worktree of its core-branch write; and a planner's hand-off writes in the
worktree of the approval commit. Never write a secret value into a record: three
of the four folders are committed.

Earlier vwf versions kept this memory in a mempalace server, with a palace per
repo and a file mirror beside it. Since `config_format` 24 the files are the
only store; `/vwf:setup`'s migration removes the leftovers on consent, and
`/vwf:doctor` reports any that stay as drift, with its remedy.

## A worked walkthrough

A first slice, end to end. Assume a backend service whose first flow is
`place-order` (with an `order` entity under it). (On a bare repo, run
`/vwf:setup`: its Step 0 finds no shape and offers [`init`](#vwfinit), which
lays it down. `/vwf:setup` then prints these steps as the chain and offers to
start step 1; it runs none of them.)

```text
# 1. Pin the outcome contract (once per workspace, re-run to pivot)
/vwf:product
#    → writes docs/blueprint/product.md — problem, goals, slice priority

# 2. Bootstrap the system shape and registry (once per workspace)
/vwf:architecture

# 3. Blueprint — the sweep runs until the whole product is covered
/vwf:blueprint place-order
#    → writes docs/blueprint/flows/place-order/index.md and derives what it
#      stands on (entities/order/{index.md,schema.yaml}, the operations in
#      apis/api.openapi.yaml), continues down the coverage worklist, each doc
#      gated by its completeness reviewer; runs the whole-product coherence
#      review, then stamps blueprint.coverage: complete

# 4. Plan the first slice — the interview, then review the folder, approve
/vwf:plan place-order
#    → resolves the dependency chain; an unbuilt `order` entity gets its own
#      plan folder first (covers/requires linked), then the flow's — each
#      TDD-ordered with the acceptance criteria this cycle must land, its
#      consent recorded — approve each; each folder is committed and pushed
#      with its index row, and the launch line is printed once, after the
#      last, when nothing at the priority is left to plan

# 5. Execute — in a fresh session, near enough to answer its questions
#    (per chained plan, in order; /vwf:execute all runs the whole chain, one
#    session for each plan, which starts when its parents are complete)
/vwf:execute next
#    → one start script: checks, claims the row; then cuts a worktree
#    → per code unit: code (TDD) → commit
#    → a hole the plan left → one question to you, its answer in decisions
#    → the plan's review row, first in its wave: engines (one
#      execute-engine agent each) → review ‖ security
#      (findings loop back to the unit whose commit touched the file;
#      breaking a released API is always fixed)
#    → acceptance (E2E) + ux (rendered) once, after all units;
#    → reconcile registry + docs + implementation stamps
#    → final report from index.json → lands per the plan's consent
#    → runs each after-landing step, every one recorded run;
#      prints the next plan's launch line in the chain

# 6. Deploy it yourself, then verify — the landing archived the plan;
#    a folder left live is archived by asking in prose, with a decision on
#    each open gap
/vwf:verify staging
#    → health per project + all flows' acceptance criteria against staging
/vwf:verify production
#    → same checks; a clean pass offers to freeze the released API contracts

# 7. When production talks, route what it says
/vwf:feedback "median refund time is 3h — target is 1h"
#    → logs the reading, offers /vwf:product to re-rank
```

From here, loop steps 4–7 per slice. When the product changes — a feature added,
updated, or retired, a pivot, a metric miss — start at `product` again: its
delta flows through `architecture` (only if the shape moved) into a
`blueprint` sweep that re-stamps coverage, and then the
plan/execute loop picks the change up.

## vwf skills

vwf ships two kinds of skills: the **workflow skills** above (invoked via
`/vwf:<name>` — most are also reachable by the skills that delegate to them; a
few, like `setup`, `verify` and `execute`, are yours to time and nothing else
can call, the executor most sharply of all, since it must open a fresh context)
and the **doctrine skills** below. The doctrine skills back the workflow's
quality — most you never invoke, since they auto-apply and inform how Claude
writes and reviews (`karpathy-guidelines` is the exception, also reachable by
hand as `/vwf:karpathy-guidelines`):

- **`product-foundations`** — the thirteen foundational concerns every product
  decides, as **elicited defaults** distilled from a production reference: users
  & operators, observability, audit logs, change logs, background processes,
  data retention & PII, notifications, runtime settings, rate limiting,
  reliability targets, disaster recovery & backup, cost guardrails, and incident
  response. Each ships with an opinionated default (e.g. audit logs are
  append-only over privileged and destructive actions, expanding into the
  `audit-event` standard entity, the `audit-history` operator flow and an
  `audit-store` pin on the console; durable work goes to a worker, ephemeral to
  a service). `architecture` walks the checklist — accept / adapt / skip for the
  eight elective ones, accept / adapt / defer for the five **core** ones (users
  & operators, observability, reliability targets, DR & backup, incident
  response), whose deferral records a `deferred-preprod` token `/vwf:plan` and
  `/vwf:verify production` treat as blocking — and `blueprint` expands the
  accepted ones into contracts.
- **`blueprint-authoring`** — the contract-vs-realization line (what belongs in
  the blueprint vs `plan`), the **density** bars (per-doc budgets, the delete
  test, the anti-patterns that inflate a contract), and the per-surface
  completeness bars: the flow contract, the entity data contract, and the
  API/schema bars including the released-snapshot additive-only rule. Also the
  doc-unit doctrine and the goal-traceability edges — every flow `Serves:` a
  product goal, every entity is `Used by:` a flow. Auto-applies on any
  `docs/blueprint/` edit (and on `docs/plans/` for the plan `type` and link
  hygiene).
- **`design-system-authoring`** — the UX/visual-contract doctrine (semantic
  tokens, typography, spacing, motion, accessibility, component behaviors,
  anti-patterns, Brand when the source carries a logo, and Terminal UX for
  products that ship a CLI) behind `/vwf:design system`, for the Design System
  artifact and the text-only doc alike.
- **`rest-api-design`** — technology-agnostic REST API principles (versioning,
  error formats, pagination, auth, OpenAPI), applied whenever the blueprint or
  plan touches an API surface.
- **`documentation-standards`** — Markdown/doc standards (writing style, heading
  hierarchy, links, front matter, CHANGELOGs, mermaid rules), auto-applying on
  every `**/*.md` edit. Absorbed from the retired `markdown` plugin; the full
  ruleset is [below](#documentation-standards).
- **`karpathy-guidelines`** — the four behavioral pillars that cut the coding
  mistakes LLMs most reliably make. Vendored verbatim from
  [upstream](./karpathy-guidelines.md) rather than depended on, so it always
  ships with the plugin; provenance in
  `plugins/vwf/vendor/andrej-karpathy-skills/`.

One more absorbed skill is user-invoked rather than doctrine:
[`/vwf:readme`](#vwfreadme), which writes a repo's README against the same
standards.

The behaviors `karpathy-guidelines` states are already reinforced structurally
across the workflow — elicitation (think before coding), the plan-as-a-diff and
the coder's "nothing not in the plan" (surgical changes, YAGNI/the minimalism
ladder), and TDD with a coverage gate (goal-driven execution). The vendored
**[karpathy-guidelines](./karpathy-guidelines.md)** skill states them explicitly
and covers the unplanned, off-pipeline turn neither pipeline gates — ad-hoc work
you *do* plan has [`/vwf:change-plan`](#vwfchange-plan). It ships inside `vwf`
as `/vwf:karpathy-guidelines`, so there is nothing separate to install.

## Tips

- **Run `product` and `architecture` first.** `blueprint` halts without either —
  the goals and the registry anchor everything downstream.
- **Keep slices small.** One flow or entity per plan/execute cycle keeps reviews
  sharp and the diff reviewable — the dependency chain splits the rest into
  their own plans anyway.
- **Trust the gates.** Read the plan folder before approving it — its consent
  block is what lets `execute` land without asking — and the run report + gap
  list before closing the gaps it surfaced; the approval is the point, not a
  formality.
- **Hand off early.** A handoff written at 60% context is worth far more than
  one squeezed out at 95%.

## Documentation standards

The `documentation-standards` doctrine skill auto-applies whenever Claude edits
a file matching `**/*.md`, so it shapes every Markdown change — including the
blueprint, the plans, and whatever [`/vwf:readme`](#vwfreadme) writes. It came
from the retired `markdown` plugin, which vwf absorbed. One ruleset, grouped by
concern.

### Writing style

- Short sentences. Present tense. Active voice.
- No filler. Skip "This document describes…" and start writing.
- Code blocks always use a language identifier for syntax highlighting.
- Tables for structured comparisons.

### Heading hierarchy

- One `#` H1 per file (the title); everything else is `##` and deeper.
- Never skip a level, and use sentence case with no trailing punctuation.

### Links

- Descriptive link text — never "click here" or a bare URL in prose.
- Relative links within a repo, absolute only for external targets;
  reference-style only when a target repeats or the URL hurts readability.

### Front matter

- Add YAML front matter only when a tool consumes it (static-site generators,
  skill/command manifests), never on a plain README — and keep it to the keys
  that consumer reads.

### CHANGELOGs

| Rule           | Standard                                                   |
| -------------- | ---------------------------------------------------------- |
| Version blocks | One `## vMAJOR.MINOR.PATCH` heading per version            |
| Unreleased     | None — always commit under a version heading               |
| Entry types    | Match conventional-commit types: `feat`, `fix`, `refactor` |

### Keeping docs current

- Update docs when you change a public API, add a module, or change behavior.
- Update the CHANGELOG when bumping a version.
- No documentation stubs — either write the file or don't create it.

### Diagrams

The skill mandates `mermaid` for all diagrams, with portability and clarity
rules:

- Use `mermaid`, never external images. Diagrams must render on both GitHub and
  GitLab — no `%%{init}%%` config directives or custom themes, since portability
  across both is not guaranteed.
- Pick the diagram type by purpose instead of defaulting to a flowchart:

  | Purpose                                  | Diagram type          |
  | ---------------------------------------- | --------------------- |
  | Process, topology, dependencies          | `flowchart` (`graph`) |
  | Interactions over time, API/message flow | `sequenceDiagram`     |
  | Data model, entities and relations       | `erDiagram`           |
  | Lifecycle, status machine                | `stateDiagram-v2`     |

- Quote any label with special characters: `A["pay (USD)"]`, not `A[pay (USD)]`.
  Unquoted parens, brackets, and colons are the top cause of a diagram that
  won't render.
- One concept per diagram. Split rather than cram. Keep node IDs short and
  alphanumeric, and put the prose in the label.
- Use `%%` comments to explain complex parts.
- Exception: things mermaid can't express, such as directory structures, may be
  ASCII inside a fenced block.

## MCP servers

`vwf` declares none, nothing in the workflow calls one, and no plugin here
installs one: **every MCP server is yours to install**, and where one is needed
the agent asks you to install it and waits. A pack that needs a server names it
in a `## MCP servers` section of its `conventions.md` — its name, what it is
for, and its official install page, `(optional)` when the pack works without it
— and `/vwf:doctor` reports a declared server that `claude mcp list` does not
show as drift, never blocking, and an optional one not at all. stackgen's
generator researches with Context7 first when Context7 is installed,
else the official documentation, and never asks for it. A repo whose machine
still holds servers stackgen once
installed moves off them through [`config_format` 26](#vwfsetup). See
[stackgen's MCP servers](./stackgen.md#mcp-servers--yours-to-install).

## See also

- [readme.md](https://github.com/virajp/claude-plugins/blob/main/readme.md) —
  the marketplace overview and the full plugin list.
- [stackgen](./stackgen.md) — a vwf dependency: the stack plugin that answers
  `/vwf:architecture`'s menu. Its `ci-system` kind implements the
  delivery-pipeline
  contract vwf states.
- [`claude-status`](https://claude-status.virajp.dev) — the statusline, and the
  caps hook that pauses a long `/vwf:execute` run. macOS on Apple silicon only.
