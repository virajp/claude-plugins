---
name: plan
description: Produce reviewable cycle plans as diffs for one slice of the
  blueprint (a flow or an entity). Reads desired (blueprint) vs actual (code),
  writes only the delta as a plan folder, docs/plans/<date>-<HHMM>-<slice>/ (an
  index.json, an index.md and one file per unit), that /vwf:execute runs in a
  fresh context — a fresh session, or a session that /vwf:execute all
  starts — asking the user only what the plan missed.
  Resolves the slice's transitive dependency chain and plans each
  unimplemented dependency as its own plan folder first, in order; routes any
  blueprint gap it uncovers back through /vwf:blueprint before writing — so no
  cycle builds on a gap. Requires the blueprint coverage stamp to read complete,
  halts on any /vwf:doctor blocking finding across the chain's projects, and
  halts a UI flow whose Claude Design boards do not match its contract.
argument-hint: "[Bnn] [flow/<name> | entity/<name> | <name>]"
model: opus

disable-model-invocation: false
---

# plan — Cycle Plans (Diffs, Chained by Dependency)

Produce reviewable cycle plans for a chosen slice of the blueprint. A plan is a
**diff**: it reads the blueprint (desired state) and the actual code (actual
state) for one slice and writes only the delta — what exists, what is missing,
what changes, and in what order — as a **plan folder** ordered for TDD, one
unit per step, that `/vwf:execute` runs in a fresh context — a fresh
session, or a session that `all` starts. A run asks the user only what the
plan missed, so the plan carries every answer it can.

A slice is never planned over unbuilt ground: the slice's **dependency chain**
is resolved first, and every dependency with an unimplemented delta gets **its
own plan folder**, planned and approved before the slice that stands on it —
small, focused plans executed in order, instead of one plan swallowing its
dependencies.

You own the user conversation and the approval gates. Do **not** restate the
blueprint; reference it.

Adopt the **Senior Developer & Architect** persona: read code before forming
opinions; order units test-first; surface drift rather than silently resolving
it. When a planning decision is genuinely open, elicit it following the
**elicitation protocol** in `${CLAUDE_PLUGIN_ROOT}/assets/elicitation.md`.

## Doc Paths

| Doc            | Path                                                                                |
| -------------- | ----------------------------------------------------------------------------------- |
| Registry       | `docs/blueprint/registry.yaml`                                                      |
| Conventions    | `docs/blueprint/conventions.md`                                                     |
| Flow (slice)   | `docs/blueprint/flows/<project>/<NNN>-<flow>/` (`index.md` + `<platform>.md` files) |
| Entity (slice) | `docs/blueprint/entities/<entity>/` (`index.md` + schema)                           |
| API contract   | `docs/blueprint/apis/<project>.openapi.yaml`                                        |
| Released APIs  | `docs/blueprint/apis/released/`                                                     |
| Plan           | `<target-repo>/docs/plans/<date>-<HHMM>-<slice>/` — **the repo whose code it changes**; `index.json`, `index.md` and one `NN-<unit>.md` per unit |
| Plan index     | `docs/plans/index.json` (base repo) — its `plans` list, one row per plan folder of either kind, written only by `plan-management` (`${CLAUDE_PLUGIN_ROOT}/skills/plan-management/references/plan-index.md`) |
| Plan template  | `${CLAUDE_PLUGIN_ROOT}/assets/templates/plan-folder.md` — the `index.json` keys, the `index.md` sections, the unit file shape |
| Plan script    | `${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs` — `get`, `set`, `append`, `remove`, `rewave` and `validate` over both JSON files, and `graph`, which reads the plans as a graph |
| Interview      | `${CLAUDE_PLUGIN_ROOT}/assets/plan-interview.md`                                    |
| Backlog        | a project on the base repo's forge, never a path — read at §2 via `/vwf:backlog list`; marked planned via `/vwf:backlog` |
| Membership     | `${CLAUDE_PLUGIN_ROOT}/assets/membership.md`                                        |

## References

| Reference                                    | When to read                                                                                                                    |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| [§3 conditional checks](references/delta-checks.md) | While working §3 — stamp-heal (empty delta), the released-contract check (a touched `apis/released/` snapshot), the harness preflight (always), and the deferred-core-token check (a production-bound slice) |
| [Writing the plan folder](references/plan-doc.md)   | At §7, once the shape is approved — the folder's `index.json` keys, the chain position in Slice, the acceptance-criteria transcription, and the one-unit-per-step rule |

---

## Pipeline

### 1. Resolve the slice

**Coverage gate.** Read the `blueprint:` block in `.config/vwf.yaml` (per the
vwf-config asset). **Halt unless `coverage: complete`:** "The blueprint is not
complete (`<remaining list, or 'never swept'>`). Run `/vwf:blueprint` to finish
the sweep — a plan cut from a partial blueprint builds gaps into the code." A
missing block means no sweep has stamped this repo yet — same halt.

The slice is a single unit from `$ARGUMENTS`: `flow/<name>`, `entity/<name>`, or
a bare `<name>`, after an optional leading `Bnn` backlog id — the form
`/vwf:backlog next` prints, held for §2 and never read as the slice — resolve a bare name against `docs/blueprint/flows/` first
(matching the flow **slug**, ignoring the project group and `NNN-` prefix —
`signin` matches `flows/app/020-signin/`; the same slug in two projects → MCQ),
then `docs/blueprint/entities/`; if both exist, ask (MCQ). There is no `api/`
slice — an API contract change rides the flow or entity plan that needs it.
**Halt if no blueprint doc exists** for the slice: "No blueprint found for
`<slice>`. Run `/vwf:blueprint` first." A request that spans **several flows**
is not one slice — apply the scope check (§2 of
`${CLAUDE_PLUGIN_ROOT}/assets/elicitation.md`): decompose it, agree on order,
and run this pipeline per slice.

**Format check.** Run the preflight in
`${CLAUDE_PLUGIN_ROOT}/assets/format-check.md`; if the repo's blueprint format
is behind what vwf ships, nudge `/vwf:setup` (proceed unless a needed artifact
is missing).

### 2. Resolve the dependency chain

**Recall first.** Per `${CLAUDE_PLUGIN_ROOT}/assets/memory.md`, read prior
decisions for this slice (`docs/memory/decisions/`) before computing anything —
build on them, don't re-derive resolved choices. Skip silently if the folder is
absent. Read the backlog too, through
`/vwf:backlog list` — the product's backlog, a project on the **base repo's**
forge that the `backlog` skill alone writes; it is product-level, resolved from
the base's remote whichever member this slice will land in. When the verb
reports the backlog unreadable — `gh` absent, unauthenticated or without the
`project` scope, or no project yet — record that with its reason in the plan's
facts and continue with nothing. A slice that is already a backlog item carries
its id into §7's `index.json`, so the item is marked planned rather than
planned twice — on `source` always, and on `backlog` when this element
finishes the item, on `backlog_pieces` when it lands one piece of it;
interview item 2a settles which. A `Bnn` id in `$ARGUMENTS` is always such an
id. Look for the open lists of owed documents too, the `docs-owed.md` files of
earlier plans that no plan corrects yet, per *Open lists* of
`${CLAUDE_PLUGIN_ROOT}/assets/plan-interview.md`; interview item 15 asks about
each, once, and a chain asks only at its last plan.

Derive the slice's dependency graph from the blueprint's typed links:

- **Dependency edges:** a flow's Steps/Screens links to entities; a flow's link
  to a precondition flow; an entity's Relationships links to entities.
- **Not dependencies:** `Used by:` back-links (they invert the edge and would
  make every pair a cycle) and links to `conventions.md`, `design-system.md`,
  `product.md`, `architecture.md`, or `registry.yaml` (references, not buildable
  units).

Traverse **transitively**. Prune every reached doc whose frontmatter reads
`implementation: complete` — and stop traversing through it (its own
dependencies are already built under it). What remains, plus the requested
slice, is the **chain**.

- **Cycles:** a strongly-connected component (e.g. two entities that reference
  each other) collapses into **one chain element** covering all its docs —
  planned together in a single plan; the only multi-doc plan.
- **Present the chain** in topological order, deepest dependency first, the
  requested slice last — one numbered line each:
  `1. entity/customer — implementation: none`, `2. flow/checkout — requested`.
  The user may **approve the chain**, **trim an element** (a conscious hole —
  record it as an assumed decision of every downstream plan in the chain),
  or **abort**. A chain of length 1 (no unbuilt dependencies) proceeds without
  ceremony.
- **Name the last plan** with the chain. It is the last element or, when the
  chain spans repos, the last element in each repo. It has all the other
  elements of its repo as parents, corrects the documents for all of them, and
  holds each edit that two or more of them need and whose order does not matter.
  *Several plans from one request* of
  `${CLAUDE_PLUGIN_ROOT}/assets/plan-interview.md` owns what an earlier plan and
  the last plan each write.

**Member gate.** Before the stack gate, resolve which repo each chain project
lives in, per `${CLAUDE_PLUGIN_ROOT}/assets/membership.md`. For every repo not on this
machine, say what it is needed for and **offer a consent-gated clone**. On
accept, clone and continue. **On decline, continue with that project excluded
and record the blind spot** — name every uninspected project in the §6 approval
presentation *and* in the folder's *Facts the survey established*, so a reader
knows the delta was computed without seeing them. A plan written against
incomplete knowledge is useful; one that looks complete is not.

**Stack gate.** Once the chain is approved, run `/vwf:doctor` scoped to every
registry project the chain's elements map to **that is present on this machine**,
and **halt on any `blocking`
finding** — report it with its remedy and stop. An absent, declined project is
skipped rather than blocking: it is already recorded as a blind spot, and
halting on a repo the user chose not to clone would override the consent they
just gave. A `custom` template pin is the
finding this gate exists for: a plan's units are sized against the selected
templates' conventions, and when there is no template there are no conventions
— the plan would read as ordinary while resting on nothing
(`${CLAUDE_PLUGIN_ROOT}/assets/stack-vocabulary.md`). An **unknown** language —
one the pinned template does not list — is a `degraded` row in doctor's report,
not a blocking one: report it and continue (`/vwf:setup` alone stops on it).

**An `unresolved` axis halts too, and doctor is not what catches it** — doctor
reports deferral as a degradation, deliberately, since defining a product with
no stack chosen is a supported state. The halt belongs to the step below and
fires there, before any adapter is called: see *Resolving the conventions* in
`${CLAUDE_PLUGIN_ROOT}/assets/stack-adapter.md`, step 1. Report it
**distinguishably from a failed fetch** — one is a question nobody answered and
points at `/vwf:architecture`, the other is a plugin that broke.

**Design gate.** After the stack gate, for every chain element that is a flow
with a screen platform, compare its design with its contract live, per
`${CLAUDE_PLUGIN_ROOT}/assets/claude-design.md`. An entity element, and a flow
with no screen platform, is not checked.

1. Load the claude-artifacts tools through one ToolSearch `select:` call, per
   *The surface* in that asset. Absent, halt with its one line naming the
   missing connector.
2. Read the pins `design.design_system_id` and
   `design.projects.<project>.<platform>`, for every screen platform the flow
   implements. A missing design system pin halts, naming
   `/vwf:design system`; a missing canvas pin halts, naming
   `/vwf:design <flow>`.
3. Resolve each pin with `get_artifact`. A pin that does not resolve halts
   with the one line of *A pin that does not resolve*: the key, its value and
   the fix.
4. Run *The comparison* of that asset against the current contract, per
   platform. A missing flow folder, or any mismatch, halts.

A halt prints one line per mismatch, the flow and platform first, and then the
command that fixes it: `/vwf:design <flow>`, or `/vwf:design system` for the
design system pin. A visual difference never halts. No stamp is kept: every
plan reads the canvas again.

Three things about its placement and scope, each deliberate:

- **Here, not in §1.** The scope is the *chain's* projects, not the requested
  slice's — a dependency planned into another project must be gated too, and
  which projects those are is not known until the chain resolves.
- **Before §3, because §3 is the expensive part.** The surveyor is the largest
  inline read in the workflow; halting after it would spend exactly the work the
  gate exists to avoid.
- **Blocking only.** Every other finding is noted, not acted on — planning
  compiles nothing, and asks no LSP question: `/vwf:execute` stops a plan with
  a code unit when bootstrap's `code:lsp:check` reports a missing server, and
  the user fixes it before the run.

This is a delegation, never a second copy of the rule — the finding kinds and
their remedies live in `doctor` alone, so closing the menu further never means
editing this file.

**Resolve the stack conventions.** With the gate clean, fetch the `conventions:`
prose for every template the chain's projects pin, per *Resolving the
conventions* in `${CLAUDE_PLUGIN_ROOT}/assets/stack-adapter.md` — deduped by
slug, **once for the whole chain**, before §3. Its step 1 is where an
`unresolved` axis halts, ahead of any fetch. The config block names the
templates; only the plugin holds what they say, and the *how* questions this
command settles — where a file goes, what a test looks like, which existing
shape to extend — are answered by that prose. Sizing units without it is
guessing at a layout the repo already has an opinion about.

**Under a `multi-repo` topology, pass the target repo with each fetch.** Each
project's pins were materialized into *its own* repo, so the invocation carries
the `repo: <path>` line that asset's *The target repo* defines — the member
that the project's `projects.<name>.repo` names, per the membership asset
(`${CLAUDE_PLUGIN_ROOT}/assets/membership.md`); a project with no `repo` key is
the base's, and so is a project of a `folder` member, fetched with no `repo:`
line, since its pins landed in the base repo. The dedupe still holds, now per
(repo, slug) rather than per slug: two members on the same slug are two
materializations, and resolving one for both would size units against prose the
other repo does not contain.

Once per chain rather than per element, because every element of a chain sits in
the same few projects and the prose cannot change between them. Hold the result
for §§3–7.

Then run §§3–8 **once per chain element, in order** — each element produces its
own plan folder behind its own approval gate.

### 3. Read desired vs actual & compute the delta

- **Desired:** the blueprint docs for this element — a flow's doc plus the
  `schema.yaml` of each entity it links, the operations it names in
  `apis/<project>.openapi.yaml`, and its **Acceptance block** (the criteria the
  cycle must land); an entity's `index.md` + `schema.yaml` plus the API
  operations that serve it — plus `conventions.md`, the registry, and — when the
  element consumes external credentials/env vars —
  `docs/blueprint/environment.md`.
- **Actual:** the real code in the submodule(s) the registry maps this element
  to (resolve section→project by `role` and `doc_unit`, as in `blueprint` §2).

**Delegate the survey.** Dispatch a fresh `plan-surveyor` subagent per chain
element rather than reading the codebase yourself — this is the largest inline
read in the workflow, and everything it loads would otherwise tax every
subsequent turn of the pass. Pass it the element's blueprint doc path(s), the
registry `projects:` block, **each project's `stack` block** from
`.config/vwf.yaml` (the registry carries none — the surveyor's Inputs require
it, and it is what lets a reuse candidate be recognised as one), the relevant
`conventions.md` anchors, and the API contract path(s) the element references.

The resolved **stack conventions prose** stays here rather than going with it.
The surveyor answers *what exists*; the prose answers *where a new thing
belongs*, which is this command's question when it sizes the units. Sending it
along would grow the workflow's largest read to settle a question the surveyor
is not asked. It surveys by direct reads and returns terse `PRESENT:` /
`PARTIAL:` / `ABSENT:` / `REUSE CANDIDATES:` / `CONTRADICTIONS:` / `HARNESS:`
lines with `file:line` pointers — never code. When a chain has several
unimplemented elements, **dispatch their surveyors in a single message** so they
run concurrently.

Read a pointed-at file yourself only when a specific decision genuinely needs
its contents. From the surveyor's return, determine what must change and the
order to do it in. Reference blueprint sections; do not restate them.

A `CONTRADICTIONS:` entry is never resolved in the plan — route it per §4, like
any blueprint gap. `HARNESS:` seeds the preflight below.

Apply the **minimalism decision ladder** in
`${CLAUDE_PLUGIN_ROOT}/assets/minimalism.md` as you size each unit: include a
unit only if a blueprint requirement needs it (rung 1), and prefer reusing
existing code, the stdlib, a native platform feature, or an installed dependency
over new code or a new dependency (rungs 2–5). The plan carries no speculative
units and no unrequested abstraction or configurability — never at the cost of a
safety guardrail. Every **new third-party dependency** a unit introduces is
named explicitly in that unit and in the `dependencies` list of the folder's
`index.json` (package, what it's for, which unit): the plan's approval gate
is where the user consents to new dependencies, and execute never installs
one the plan doesn't name.

**Then run the four checks** in
[§3 conditional checks](references/delta-checks.md) — stamp-heal, the
released-contract check, the harness preflight and the deferred-core-token
check. The harness preflight fires on every element; the other three only when
their condition holds. The harness preflight's
injected bootstrap step is an injected **unit**, ordered before the units whose
verification depends on it.

### 4. Route blueprint gaps back; flag drift

**A blueprint gap goes back to the blueprint — before the plan is written.**
When diffing or elicitation exposes a hole in the *contract* — a behaviour the
blueprint never pinned down, a missing relationship, flow, or acceptance
criterion, a schema property or API operation the element needs that no doc
specifies — do **not** settle it inside the plan and do not park it as an
assumed decision: pause, present the gap, and offer
`/vwf:blueprint <flow|entity>` (or `/vwf:architecture` for a registry hole).
After that pass lands (and re-stamps coverage), re-derive the affected part of
the diff (§3) against the updated contract. A plan written over a known
blueprint gap defeats execute's autonomy: execute would hit the same hole
mid-run and could only document it as a gap, where the contract should already
have answered it.

**Drift: the blueprint is the source of truth — code follows.** When the code
**contradicts** the blueprint (not merely lags it), never adjust the blueprint
to match the code silently. Either the plan carries units that conform the code,
or the user consciously amends the contract via `/vwf:blueprint` (which demotes
the doc's `implementation:` stamp). Every contradiction is an entry of the
`decisions` list — the contradiction as the decision, the conforming unit (or
the amendment decision) in its `units`. If the blueprint implies a
surface the registry/code lacks (e.g. a background job with no worker project),
surface that there too.

**Consume execution-surfaced gaps.** If a prior plan for this slice exists —
**the most recent un-archived plan folder** (folder names are timestamped; take
the latest one still under `docs/plans/`, not `archived/`) — read the `gaps`
list of its `index.json`
(`node ${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs get <folder>/index.json gaps`),
or, in an old-format folder with an `index.md` and no `index.json`, the "Gaps
surfaced during execution" section of its `index.md` — and per
`${CLAUDE_PLUGIN_ROOT}/assets/memory.md` read `docs/memory/gaps/` for the
slice. Take the `open` entries alone, and skip a record whose name ends in
`-accepted`: an accepted gap is a settled decision, not a hole to close, unless
its text holds the user's contrary decision with no later acceptance: that gap
is open. When this plan is a reconcile loop-back from `/vwf:execute`, closing
those plan holes is the point of the pass — fold each into the units (against
the now-updated blueprint) rather than re-deriving blind. Skip the recall
silently if the folder is absent.

**A landed plan's gaps close first.** Read the rows of the base repo's
`docs/plans/index.json`. When a row has blocking gaps — critical, high or
medium, as interview item 2b counts them — and this plan does not take them,
stop before the interview: name each such folder and its open gaps, print the
planner command that plans them first, and write nothing. A row whose open gaps
are all small gives one line, with the folder and the count, and planning
continues. A plan that takes the gaps of a folder puts it on `gaps_of`,
unasked, and takes every open gap of it, small included.

### 5. Interview

Work through `${CLAUDE_PLUGIN_ROOT}/assets/plan-interview.md` top to bottom,
one item per turn, following its *Cycle plans:* notes — the blueprint and the
surveyor answer most items before they are reached, and an answered item is
confirmed in a sentence, never re-asked. An item the checklist marks
**Stated** is never asked: write its default, and show it at the §6 gate. **Never batch** — one decision per
turn, and never assume one.

The plan is a diff — most of it is mechanical. But where the blueprint
underdetermines **how** to land a change (unit ordering with competing valid
sequences, how to resolve a drift §4 surfaced, an ambiguous delta with more than
one reasonable implementation path), elicit it per the protocol — one question
at a time, MCQ + "Other", proposing 2-3 approaches with a recommendation. Apply
the decisions-vs-mechanics filter: if exactly one idiomatic path exists given
the blueprint, conventions, and code, don't ask — proceed. Never guess — and
apply the **what-vs-how test**: a question about what the product should *do*
(behaviour, contract, data shape, acceptance) is a blueprint gap — route it per
§4, never settle it here. An approved plan carries no unresolved decisions.

Every ruling lands in the `decisions` list with the alternative it rejected and
the units it binds; anything raised that belongs to a later plan goes to a
`docs/memory/gaps/` record before the next question, per the parked-scope rule
in `${CLAUDE_PLUGIN_ROOT}/assets/memory.md`, and to *Parked* when §7 writes the
folder — and what remains of an item this element
lands one piece of goes there as a `- Bnn: <piece>` line, at least one per
`backlog_pieces` id, naming the chained folder where one already covers the
piece. The **parents** (item 12) are stated as a fact, never asked: the chain
gives them — this element's direct prerequisites, and for the last plan every
other element of its repo — each with the reason this plan needs it. The
self-review adds the plans whose owned paths overlap. Item 10a places the
`review` unit(s) — one after the last code unit by default, an earlier one
only on a ruling recorded in the `decisions` list. Item 10b writes
`execution` — `teams`, unless the user asked for `solo` or a named technical
reason forces it — with its reason in the `decisions` list. Items 16–17
produce the consent: `merge` `true`, unasked, and the `after_landing` steps
each carrying `run` — a step the survey proposes is `run` unasked, a step it
cannot decide is asked, and one not confirmed `run` is dropped; a cycle plan carries no release step, as
a release is always a hand step with `/release`. Item 18 — the **release
levels** — is stated as a fact, never asked, as the parents are: one
`release_levels` entry per project the units touch, `NONE` included, each level
derived from the change — breaks users → `MAJOR`, new behaviour → `MINOR`, a fix
→ `PATCH`, no user-visible change → `NONE` — with its reason. A slice lands
blueprint behaviour, so its levels are normally `MINOR` or `MAJOR`, but that
rule decides, not the habit; the user changes a level at the §6 gate. In a
chain, an earlier plan writes `NONE` with a reason that starts with
`owed: <level>`, and the last plan the highest level of each project over all
the plans. Item 18a writes `consent.end_all_run` `false`, unasked, on every
plan: after one that reads `true`, `/vwf:execute all` starts nothing more, and a
user who runs it means to run every plan.

### 6. Present the shape — the approval gate (per chain element)

**Nothing is written to disk before this gate, save a parked record (§5).**
Present the folder's sections per
`${CLAUDE_PLUGIN_ROOT}/assets/templates/plan-folder.md`, scaled to their
weight, in one message with no confirmation per section — each stated default
among them, since this gate is where the user changes one: the goal and the Slice (chain position);
the assumed decisions, every ruling with its rejected alternative and every
drift entry; the unit map — id, wave, owns, depends-on, the reason each unit
in a later wave waits, the failing test each names; the execution mode, with
its reason; every new dependency
(package, what for, which unit); the unit gate, the wave gate and the plan
gate, the after-landing steps, the gates the orchestrator keeps, and the
parents, each with its reason, and whether this is an earlier plan or the last
plan of the chain; the consent, `merge` and
`end_all_run`; the release levels, each with
its reason; the
acceptance criteria the units cover; the blind spots, when any; the parked
list. Then wait for explicit approval. Offer:

- **Approve & plan next** (mid-chain) — write the folder (§7), hand it off
  (§8), then proceed to the next chain element (§3).
- **Approve only** — write the folder (§7), hand it off (§8), and stop.
  Mid-chain, the rest of the chain stays unplanned: say so, list the remaining
  chain elements, and end with the command for the next one,
  `/vwf:plan <slice>` — no launch block.
- **Reject** — then either **Revise** (apply feedback to the section named,
  re-present, looping until approved or abandoned) or **Abandon** (no folder is
  on disk, and a parked record stays; leave a one-line note of what was
  decided so the next attempt can
  recall it — and abandon the chain's downstream elements too, since they stand
  on it).

### 7. Write the folder

Write `docs/plans/<date>-<HHMM>-<slice>/` from
`${CLAUDE_PLUGIN_ROOT}/assets/templates/plan-folder.md`, following [Writing the
plan folder](references/plan-doc.md): `index.json` — every key of the template
with `type` `vwf-plan`, the cycle-only keys `covers` and `acceptance` included,
and `exposure` when the slice ships dark; `status` at `DRAFT`; the `consent`;
the `release_levels` list; the `decisions` list; the `units` list; the `waves`
list, one `pending` entry per wave with empty `started` and `ended`, as on every
unit and stage — then `index.md`, the prose sections with the cycle-only Slice
section, plus one `NN-<unit>.md` per unit. Write
`index.json` **once**, whole, with the Write tool, then run
`node ${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs validate <folder>/index.json`
— the Write and its validate are one step, the creation. A red validate
means the creation is not finished: correct the content and Write the whole
file again, then validate again, until it prints
`<folder>/index.json: valid` — `set` refuses to write a file that does not
validate, and no Edit touches `index.json`. From that first green validate
on, every change to it, the self-review's fixes included, is one
`plan.mjs set`, `append`, `remove` or `rewave` call; never an Edit, never a
whole-file rewrite. To move units between waves — a split or a merge of
waves, from the self-review or the rulings review — use one
`plan.mjs rewave <file> <unit>=<wave>...` call, which rebuilds `waves` with
it; when a unit moves above wave 1, first `set` its `waits`, then `rewave`.
Each unit file starts with its H1, `# U<n> — <title>`, the same
text as its `title`, and carries no header lines: wave, kind, model, owns and
depends-on live in its `units` entry alone. Every slice unit is `kind`
`code`, on `model` `opus` unless the interview recorded another tier, with
its `wave` from dependency order, its `owns` the files it touches, its
`depends_on`, its `waits` past wave 1, its **Test first** line, its ruling
quoted from the `decisions` list, its Verification (the gate lines) and its
Commit line. Harness bootstrap units and the expand / backfill / contract
units of `delta-checks.md` are units like any other, ordered before what
depends on them. Then **one `review` unit** after the last code unit and
before the docs unit — `owns` `[]`, `depends_on` naming every earlier unit,
`model` `opus`, a `range` of `{"from": "", "to": ""}`, its `NN-review.md` a
Scope section as the template's `NN-review.md` shape says. An earlier
`review` unit is written only on a ruling item 10a recorded in the
`decisions` list, and its Scope names that reason. Every `review` unit sits in
a wave strictly later than every unit it covers — one in the same wave runs
before their commit and reviews nothing — and it covers, directly or
transitively through `depends_on`, every unit in an earlier wave that no
earlier `review` unit already covers, of any kind, so the commit range it
reviews and the units it covers are one set. No code unit triggers a review
by itself, and `/vwf:execute` refuses a plan whose code units no later
`review` unit covers, or whose review units break either placement rule. The
two fixed final units — the docs unit and the gates unit, `NN-gates.md`,
which runs the generators the plan names and passes the full wave gate and
bumps nothing — are written as the template says. In a chain, the docs unit of
an earlier plan edits no document: it owns and writes `docs-owed.md` in its own
plan folder. The docs unit of the last plan owns
`docs/plans/**/<parent>/docs-owed.md` for each parent whose list it corrects,
beside the documents — per *Several plans from one request* of
`${CLAUDE_PLUGIN_ROOT}/assets/plan-interview.md`.

**`backlog` and `backlog_pieces`.** `index.json` also carries two lists of
the `Bnn` ids of the backlog project's items §2's recall matched to this
element: `backlog` names the items this element **finishes** — landing sets
them `Done` — and `backlog_pieces` the items it lands **one piece of** —
landing sets them `Partially done`, and each needs at least one
`- Bnn: <piece>` line under *Parked* in `index.md`. No id sits on both; the
last plan of a chain moves the id to `backlog`. A third list, `source`, names
every item §2 matched — the items this element was made for — and each of
its ids also sits on `backlog` or `backlog_pieces`. Write all three `[]` when
the slice came from nowhere in the backlog, and when `backlog` and
`backlog_pieces` both are, §8 calls nothing.

**`gaps_of`.** The landed plan folders whose gaps this element takes —
interview item 2b, for a slice re-derived to close the plan holes a run
surfaced; the element takes every open gap of each, small included. At hand-off
`plan-management add` sets each one's `gaps` in the plan index to `open` `0`
and its four counts to `0`, with this folder on its `moved_to`. `[]`
otherwise.

**Dark exposure.** A plan may declare `"exposure": "dark"` for its slice — the
slice ships behind a **release flag** in the runtime-settings document (per the
runtime-settings foundation: same schema/cache/audit path, no new
infrastructure). Declaring it injects the flag key into the plan — **name,
owner, removal date** — and an explicit **flag-removal unit**, so the flag's
retirement is planned work, never silently accumulated debt.

**Into the repo whose code this plan changes.** In a `repo` or `monorepo`
topology that is the one checkout and the rule costs nothing. In `multi-repo` it
is the member holding the chain element's project — resolve it from the
project's `projects.<name>.repo` and `repo.members`, per
`${CLAUDE_PLUGIN_ROOT}/assets/membership.md`. A chain spanning two members already
produces one plan per element, so each simply lands in its own repo; a plan is
never split across repos. The folder is written **in place on the current
branch** — this skill cuts no worktree; the fresh context that runs the plan —
a fresh session, or a session that `all` starts — cuts its own.

**The dependency gate does not move.** `execute` halts until every `requires`
plan's `covers` docs read `implementation: complete`, and those stamps live in
the blueprint — in the base repo. So the chain resolves from the base alone even
when the upstream plans sit in members that are not cloned here.

**Self-review** before handing off, fixing inline. First run
`node ${CLAUDE_PLUGIN_ROOT}/skills/plan-management/scripts/plan.mjs validate <folder>/index.json`;
a red result is fixed before any other check — each finding names the path
that broke. It already checks the shape: every required key and enum value,
unique ids, each unit's `file` present, `depends_on` naming an earlier wave,
`waits` where a later wave needs it, the `review` unit's shape, and the
`backlog`, `backlog_pieces` and `source` rules against the `- Bnn:` Parked
lines of `index.md`. Then: every `decisions` entry is quoted in the unit file
of each id its `units` names; every owned path appears in exactly one unit's
`owns` per wave; every unit past wave 1 — the fixed final units and a
`review` unit aside — names a real reason in its `waits`; every `acceptance`
entry is covered by some unit's E2E test; every `code` unit is covered by a
later `review` unit, every `review` unit's wave is strictly later than every
unit it covers, it covers — directly or transitively — every earlier-wave
unit no earlier review covers, of any kind, and a `review` unit placed before
the last code unit names its reason; every unit's Verification names a gate
line (a `review` unit has none, by shape); every `requires` entry is known and
the folder is in no loop — run `plan.mjs graph '<folder>'`, per the next
paragraph, and never hand off a folder with an unknown parent or a loop; every
id §2 matched is on `source`; no `gaps_of` entry names a row of the plan index
that is not `COMPLETE`, or whose `gaps` is `null` or has `open` `0`; in a
chain, the docs unit's `owns`, the `requires` list and the `release_levels`
have the shape of an earlier plan or of the last plan; every open list the user
gave to this plan is on `requires`, in the docs unit's `owns` and in
`release_levels`; every `consent` key carries an answer, and no `after_landing`
entry carries a `mode` other than `run`; the launch line names this folder.

Then run *Parents from an overlap* of
`${CLAUDE_PLUGIN_ROOT}/assets/plan-interview.md`, which owns the command and
what each part of its output needs: each waiting or running plan that owns a
path of this one becomes a parent, with one `decisions` entry and one line to
the user, and no question.

Then the **rulings review**, item 20 of
`${CLAUDE_PLUGIN_ROOT}/assets/plan-interview.md`: a fresh
`plan-rulings-reviewer` over the `DRAFT` folder, looped until only small gaps
or none are left. Each critical, high and medium gap is asked of the user one at
a time and written into the folder; each small gap you settle yourself, as a
`decisions` entry. When three rounds in a row do not reduce the number of
blocking gaps, item 20's one question follows: continue, or accept the gaps that
are open. A gap that is a hole in the blueprint contract, not in the
plan, is routed back through `/vwf:blueprint` as §4 routes any blueprint gap,
and the folder waits for it. These are the last questions the plan gets
before the run — `/vwf:execute` asks only what the plan missed, and each such
question is the planner's miss.

### 8. Hand off

In this order.

1. **Hand the folder to `plan-management`.** First run *Parents from an
   overlap* of `${CLAUDE_PLUGIN_ROOT}/assets/plan-interview.md` one more time,
   because the rulings review can widen an `owns`. Then invoke
   `plan-management add <folder>` — its `add` verb sets the folder's `status`
   to `APPROVED` with the date (until then it is `DRAFT` and `/vwf:execute`
   refuses it) and appends the folder's row to the `plans` list of the base
   repo's `docs/plans/index.json`, `kind` `cycle`
   (`${CLAUDE_PLUGIN_ROOT}/skills/plan-management/references/plan-index.md` is
   the shape). That skill edits the `status` key and the index; this one never
   does. `add` refuses a loop and an unknown parent, in one line, and edits
   nothing: correct `requires`, and invoke it again. It also refuses while the
   base repo's `docs/plans/index.md` exists — the old plan format — and prints
   the migration message. On that second refusal, stop here:
   the folder stays `DRAFT` and uncommitted, nothing below runs — mid-chain,
   the rest of the chain is not planned — and the output is the refusal as
   `add` printed it.
2. **Mark the backlog items planned.** When the `backlog` or `backlog_pieces`
   list of `index.json` names ids, invoke
   `/vwf:backlog planned <ids> <folder>` with the ids of both lists — that
   skill edits the project, not a file; this one never does either.
3. **Land the folder on the integration branch** with the `git:land:*` tasks,
   never a direct commit, per *A write to a core branch* of
   `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`, each task run from the main
   checkout of the repo that gets the write — the run's worktree is cut from the
   integration branch, so it can see the folder only once the folder lands
   there, and the index row lands with it:
   - open the worktree, `<integration>` the branch that *The integration
     branch* of that file gives:
     `mise x -- mise run git:land:open -- vwf-approve-<slice> --into <integration>`;
     print a `warning` it returns, a worktree setup that failed, and go on
   - **move** into the `worktree` of its JSON, at the same paths, exactly the
     plan folder and each parked record this interview wrote to
     `docs/memory/gaps/`, so the main checkout no longer carries them; **write**
     there one `docs/memory/gaps/<date>-<slug>-accepted.md` for each gap the
     user accepted in the rulings review, from its `decisions` entry, per
     *Accepting a gap* of `${CLAUDE_PLUGIN_ROOT}/assets/gap-severity.md`, so the
     record and the folder land together; then the row — read it from the main
     checkout with
     `plan.mjs get docs/plans/index.json plans.<basename>`, append it in the
     worktree with `plan.mjs append docs/plans/index.json plans --json '<row>'`,
     and restore the main checkout's index with
     `git checkout -- docs/plans/index.json` (when the tip has no
     `docs/plans/index.json` yet, move the file instead). Nothing else goes in —
     the `plan-management` edit rides this write and that skill never commits;
     step 2 changed nothing in the tree
   - land it:
     `mise x -- mise run git:land:close -- vwf-approve-<slice> --into <integration> --message 'docs: plan — <slice> — approved, awaiting execution'`.
     The approve in §6 is the user's consent to this merge and push; do not
     ask again
   - a `pr` result waits on its pull request per that section, then runs
     `mise x -- mise run git:land:finish -- vwf-approve-<slice> --into <integration>`;
     a `{finished: false, reason, command}` result is reported with its
     `command`, and the hand-off goes on. A `conflict` or `failed` result is
     reported with the worktree path, and the hand-off stops — the folder is not
     on the integration branch yet; a `failed` with `unpushed: true` is reported
     with `git push origin <integration>`, run from the main checkout, and the
     write is never retried

   Under `multi-repo` the folder and the index are two repos: two writes,
   the member's (the folder) first, the base's (the index row and each
   parked or accepted record) last. The backlog project is the base's —
   resolved from the base's remote
   — so a member session addresses the same project and commits nothing for
   it.

4. **List the small gaps that were settled.** When the rulings review returned
   small gaps, print one line for each that you settled — the gap, the ruling
   and the rejected alternative, from its `decisions` entry — before the ending
   below. Print nothing when there were none.

5. **Check that nothing is left to plan.** A launch block is a
   recommendation to execute, and planning finishes first: every item at the
   check priority is planned before anything runs. Compute the **check
   priority** — the highest priority among this folder's `backlog` and
   `backlog_pieces` ids, or, with no id, the highest priority that has an open
   item (`Backlog`, `In progress` or `Partially done`). Invoke
   `/vwf:backlog unplanned <priority>`, which lists the **unplanned** items at
   it — `Backlog`, or `Partially done` with no `Planned in:` line. Count too
   the elements of this session's own chain not yet planned. Then:
   - **nothing unplanned** — end with the launch block below, once;
   - **something unplanned** — omit the launch block. List the unplanned
     chain elements, then the unplanned items, and end with the command for
     the next one: `/vwf:plan <slice>` for the next chain element, which comes
     first, else `/vwf:change-plan <item>` or `/vwf:plan <slice>` for the
     next item. `/vwf:execute` still runs if the user types it;
   - **the backlog unreadable** — the verb says so: end with the launch block
     below, after one line saying the backlog could not be checked and why.

When nothing is unplanned, or the backlog is unreadable (after its one line),
end with exactly this, and nothing after it:

```text
Run in a fresh context — a fresh session, or a session that `all` starts:

/vwf:execute docs/plans/<date>-<HHMM>-<slice>

or let the queue pick the oldest plan that can start:

/vwf:execute next

or run every plan that can start, each in its own session:

/vwf:execute all
```

Do not start executing. The fresh context is the point — this session's context
is the survey and the interview, and the run should carry none of it.

**Mid-chain**, after the push, continue to the next element (§3) — each element
is its own folder, its own row, its own commit. Mid-chain, no launch line is
printed: the next element is planned, and the launch block prints once, after
the last element, when the check passes. The chain's first unexecuted plan is
the one to run first.

## What this skill never does

- Writes anything to disk before the gate in §6 is approved, save a parked
  record
- Executes a unit, edits a file the plan names, or bumps a version
- Asks two things in one turn, or asks what the blueprint, the surveyor or the
  repo already answers
- Settles a *what* question — behaviour, contract, data shape, acceptance — that
  belongs to `/vwf:blueprint`
- Records a landing consent it did not explicitly ask for, or records a release
  step
- Pushes anywhere but the branch it stands on, and merges nothing
- Edits the backlog itself — it calls `/vwf:backlog`, which owns the project
- Edits `docs/plans/index.json` or a folder's `status` key itself — `add` is
  the one `plan-management` verb it calls on them; every later status is
  `/vwf:execute`'s to call, and the archive move is the same skill's
