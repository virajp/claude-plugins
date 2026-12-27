---
name: vwf-plugin
description: The vwf plugin's own shape — its skills, agents, assets, hooks
  and vendored code, the docs tree its commands maintain, the two format
  stamps, the workflow ordering and what each gate means, how to add a skill
  and pick its invocation mode, and why it depends on exactly one plugin.
  Auto-applies when editing anything under plugins/vwf/.
user-invocable: false
allowed-tools: Read Grep Glob Edit Write Bash
paths:
  - "plugins/vwf/**"
---

# The vwf Plugin

`vwf` is the flagship plugin — a full Product → Blueprint → Plan → Execute
workflow: slash-invocable workflow skills, auto-applying doctrine skills, the
subagents they delegate to, the shared doctrine in `assets/` (the `docs/memory/`
file store's protocol among it), the five `/vwf:execute` action-log hooks and
the `/vwf:execute` progress pane (one TypeScript hooks module). It declares
**no**
MCP server: the user installs any MCP server, and the agent asks for it. It
names **no** technology — no
stack templates, no language list;
what each axis offers comes from a stack plugin behind the stack-adapter
contract, and `p:plugins:check`'s technology-free guard enforces it.

**Each SKILL.md, agent file and asset is authoritative for its own behavior.**
The references below are an index of which file owns what, not a second copy of
their contents — a prose copy of the skill table drifted twice in one session
before it was cut.

| Read                         | For                                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------------- |
| [`skills-and-agents.md`][sa] | the `/vwf:` workflow skills and their gates, the subagents, the auto-applying doctrine skills |
| [`assets.md`][as]            | `assets/` — which file owns which doctrine — plus `hooks/` and `vendor/`                      |
| [`docs-tree.md`][dt]         | the `docs/blueprint/` tree vwf writes, the OKF profile, and the two format stamps             |
| [`dependencies.md`][de]      | why `stackgen`, what the retired dependencies became, memory as files, the vendored code      |

[sa]: references/skills-and-agents.md
[as]: references/assets.md
[dt]: references/docs-tree.md
[de]: references/dependencies.md

The fifteen checker rules, the two mise gates and the authoring traps are the
sibling `plugin-authoring` skill, which also applies here. The user-facing
reference is `site/src/content/docs/plugins/vwf.md`, published at
`https://claude-plugins.virajp.dev/plugins/vwf/`.

## Dependencies

vwf depends on exactly one plugin, `stackgen`, resolved from this marketplace —
declared in `plugin.json` with `"marketplace": "virajp-plugins"`, which
`p:plugins:check` asserts resolves. `devtools` was the other until it dissolved
into stackgen. `andrej-karpathy-skills` is **vendored** rather than depended on,
with provenance under `vendor/`; `mempalace` was vendored too and is now
removed; `markdown` was **absorbed**, and `context7` was too until it left vwf's
manifest, became a stackgen `addon` pack, and was removed on 2026-11-09 — the
user installs it. The reasoning is [`dependencies.md`][de].

## Git work

vwf ships no git workflow since 2026-12-24: bootstrap owns it, as the user-level
skill `git-workflow` and the `git:*` tasks. `assets/git-rules.md` is the one
owner of how a vwf skill does git work: the test for the skill, the preferences
a call declares (*the caller updates the work branch itself* on every call), and
the rules to follow without it. vwf works on either path and never asks for the
skill. The ports and the JSON they print are *The git ports* of
`assets/bootstrap-contract.md`; a repo has a task when
`bootstrap describe --json` lists the port. Point a skill at a section of these
files; never restate the rules, and never write raw git in place of a task.

`skills/plan-management/scripts/lib/land.mjs` is only the queue library: it
starts a `git:land:*` task and reads its JSON, and `queue.mjs` is its one
caller. The lock of a run's worktree, its update between waves and at the
landing, and the cleanup are `git-rules.md` too, with the steps of the update in
`skills/execute/references/update.md`. Each claim and each landing takes the
**landing lock**, so that they go one at a time: *The landing lock* of
`skills/execute/references/sessions.md`, through
`skills/execute/scripts/all.mjs`. Every branch name, path and message in a
command follows *Values in a command* of `assets/git-rules.md`, and free text in
a `plan.mjs` or `log.mjs` call goes in single quotes.

## Foundations & ordering

The workflow is
`setup → product → architecture → blueprint → plan → execute`, with `verify`
(post-deploy) and `feedback` (production intake) closing the loop
back into `product`/`architecture`/`blueprint`/`plan`. Design is **outside**
the chain since 2026-12-06: `/vwf:design` builds and syncs the design in Claude
Design (`assets/claude-design.md`) any time after `architecture` — before,
during or after the blueprint — and `/vwf:plan` is the one design gate, halting
a UI flow whose design does not match its contract. The ad-hoc planner
`change-plan` sits **beside** that workflow line and never joins it — it plans
work with no blueprint slice behind it, reads neither the blueprint nor the
registry, and names the commands its plan folder gates on. Both planners write
the **same plan folder** — an `index.json` holding every structured fact, an
`index.md` holding the prose, and one file per unit, shaped by
`assets/templates/plan-folder.md`, interviewed from `assets/plan-interview.md` —
and every plan of either kind is one row of the base repo's
`docs/plans/index.json`, whose rows, every folder's `status` and `run`, the
archive move and the action-log prune after it are written by one skill-invoked
skill, `plan-management` — its `references/plan-index.md` is the contract and
the procedure, its `scripts/plan.mjs` (`get`, `set`, `append`, `remove`,
`rewave`, `validate`, and the queue verbs
`pick`, `resolve`, `graph` and `claim`, of which only `claim` writes; `node:`
builtins only; a unit moving above wave 1 gets its `waits` from `set` before
`rewave`) the one reader and writer of both JSON files, and the planners and the
executor call its verbs (`add`, `claim`, `status`, `complete`, `archive`,
`next`, `resolve`, `graph [folder]`, `list`) rather than carrying it — `unclaim`
and `accept <folder> <gap id>… [reason]` are requests of the user that a session
runs, not calls of a planner or the executor. The plans form a **graph**: `plan`
and `change-plan` append the row at hand-off, its `requires` naming the parents
of the plan, none, one or many, and push the folder; a plan can start when each
parent is satisfied. The **one executor** is `execute <folder>`, or
`execute next`, which reads the index with no `kind` filter and takes the oldest
plan that can start, or `execute all`, which finds the plans with
`plan.mjs graph` and starts one full Claude session for each plan that can
start, all at the same time, with no limit on their number. The session where
the user typed `all` is the **parent**: it starts the sessions, asks the user,
passes messages and reports, and runs no plan and lands none. Each run starts
with one script call in the main checkout, `start.mjs` (the
format test, the pick or resolve, `checks.mjs`'s blocking checks, the log start
and the claim, no doctor skill), which claims the plan `RUNNING` through
bootstrap's `git:land:*` tasks (their own worktree and branch, never a direct
commit; a pull request only when that branch's `repo.branches.<b>.landing` is
`pr`) before cutting
a worktree, which it locks — the same commit writing the folder's `run`, the
worktree and action-log paths — runs each unit by its `kind` (a `code` unit
through TDD and
the coverage gate, a `review` row through the two engines, each in its own
`execute-engine` agent, plus the code and security reviewers over the branch
delta since the last row — each later round over the last round's fix commits
alone, the security half alone on a row covering `edit` units alone — the `edit`
units of a wave concurrently under the wave review, the acceptance and UX pass
and the blueprint reconcile only when the plan has `covers`), runs the folder's
unit gate before each unit commit, its wave gate after each wave and its plan
gate once at the end, merges the core
branch into its worktree with `git:worktree:update` (`references/update.md`)
between waves and at the landing, where it runs the plan gate again when
something moved, and sets the row `COMPLETE` after the merge lands — moving the
folder to `archived/` and re-pointing the row when no gap is open, leaving it
live when one is, for the `archive` verb once the user asks in prose, which asks
about each open gap and moves the folder only when none is open, and raising
the folder's `release_levels` in `.config/bootstrap/releases.toml` through
`bootstrap config set`, moving an old `.config/releases.yaml` there at first
sight, in that same commit and bumping no version — and runs each after-landing
step without a prompt on a green landing — every
one is recorded `run` at the interview, none releases, and the
`.config/vwf.yaml` `after_landing:` commands follow; with a live parent the plan
session runs none, and the parent runs each distinct step once, at the end of
its run. At run time it asks the user what the plan missed, and about each gap
that still blocks after three fresh attempts of its review loop — fix it in a
direction, or accept it (`assets/gap-severity.md`) — per the execute skill's
`references/questions.md`: a unit or reviewer returns
`QUESTION Q<n>:`, `OPTIONS Q<n>:` and `WHY Q<n>:` lines in place of the old
`GAP:` and `UNRESOLVED:`, the orchestrator asks each with `AskUserQuestion`, one
at a time, records the answer as a `decisions` entry and resumes the unit; a
headless run records each as an open `QUESTION Q<n>:` gap and stops at the final
report. Under `all` a plan session sends each question to the
parent as a `QUESTION` message, and the parent asks and sends `ANSWER` or
`NO-ANSWER`; what needs the user's own approval, such as the landing of a plan
whose `consent.merge` is `false`, is asked in the plan session itself. Each plan
has its own worktree and lands itself, one landing at a time. A plan that stops
leaves the other sessions running, only its descendants wait, and the parent
prints its resume command at once. Which member of the run sent a message comes
from the read-only verb `all.mjs sender <value>` alone, never from the name in
the message: a sender in a terminal shows only a socket path, which the verb
resolves by its process id. A lost message is sent again once, a repeated one
does nothing, and for a session that ended the parent reads the plan index and
the plan folder. A `DECISION` or a note is only a pointer to the `decisions` of
the plan that made it, and a changed ruling of another plan is always asked. The
rules are `workflows/all.md` and `references/sessions.md` of the execute skill.
A resume after the user stopped a
run asks nothing
first (`start.mjs`'s `open_questions.stopped_outside`). On the old markdown plan
format — a `docs/plans/index.md` in the base repo, or a live folder with
`index.md` and no `index.json` — `execute` and every `plan-management` verb stop
before any change and point to `docs/plans/migrate.md` in this repo; no
old-format copy of either skill exists. `init` is not a command on that line:
since 2026-09-06 it is **skill-invoked** and runs inside setup's Step 0, or
alone via `/vwf:setup reshape`. `init` shapes the **base repo and every member
repo the product has** and `setup` sets up **vwf** in the base — two different
things, and a repo can have either without the other. It resolves that set
itself and takes no argument: the base per the membership asset (so a run
started inside a member walks up and shapes the product), the members as the
**union** of `.gitmodules` walked recursively and the `submodule` and `sibling`
members of bootstrap's `repo.members`, deduped on realpath, with a path in only
one of two present sources reported as a disagreement and never shaped, and an
absent member offered a **clone row inside the same plan**. Mode resolves per
repo from what its tree contains, never a flag or setup's fork — `shaped` (the
shaped test of `assets/bootstrap-contract.md`:
`bootstrap config get repo.format --json` answers `ok`), `old layout`
(`.config/stackgen.yaml`, `.config/mise/conf.d/tools.toml`, `conf.d/env.toml` or
a root `.config/mise.dev.toml`, with no such file), `source` (none of those, but
a language manifest, a source directory, a root tool config or a `.config/`),
`blank` (none of those). **bootstrap owns the shape.** Every universal file and
each repo's values are bootstrap's, and `init` reaches them through one step, in
each repo, the base first: after the contract check (bootstrap 7.0.0 or newer,
contract 1), it runs `bootstrap migrate --json --dry-run`, asks the user each
question of `data.plan.pending` one at a time, and runs
`bootstrap migrate --json --yes` with each answer as
`--answer <tool>.<key>=<value>`, up to 3 rounds — each answer quoted per
`## Passing values` of `assets/bootstrap-contract.md`, the rule for every value
and every name in a key of a bootstrap call. In the base alone, the step's last
part adds bootstrap's `virajp-plugins` tool, which gives vwf's `.gitignore`
lines and its `vwf@virajp-plugins` entry:
`bootstrap add tool virajp-plugins --json --dry-run`, then `--yes`, inside the
same consent — skipped with a warning where `bootstrap catalog --json` lists no
such tool, and reported *stopped* on a non-zero exit while the base goes on to
its hygiene files, commit and forge pass. A repo is **green** when it passes the
shaped test and `bootstrap sync --json --dry-run` lists no change; that read
writes nothing in the repo and fetches bootstrap's clone each run, which the
resolved-set line discloses, since the survey runs it before the consent. An
`old layout` repo always takes the step, and `init` deletes
`.config/stackgen.yaml` in each repo that reads green. A repo that fails the
shaped test after the step stops there. `init` writes only its **hygiene
assets** from `skills/init/assets/hygiene/` (`CONTRIBUTING.md` for a repo with
`develop` and `main` as core branches, `CONTRIBUTING-one-branch.md` copied as
`CONTRIBUTING.md` for a repo with one, `SECURITY.md`, the licence texts, with no
adapter fetch and no lock record), a two-line readme stub, and
`enforcement.kept_files` in the base's `.config/vwf.yaml`, the one key it writes
there, in a stub (`config_format` + `enforcement`) where the file is missing. A
hygiene asset the repo already has is kept; a struck create is a recorded keep.
It asks **three rounds** at most — one round each for the whole product, a
per-repo answer showing as a row inside its single round: a one-line brief for a
`blank` or `source` repo with no readme; each repo's **visibility**, `public` or
`private`, defaulted from the forge where the repo has an origin the forge CLI
answers for and `private` otherwise, written nowhere in the tree; and its two
dependent parts, 2a the licence, rows for `public` repos only, and 2b the
security contact. There is **one plan with a section per repo and one consent**,
answered **commit** or **commit and push**, a tree that is not clean stopping
the run before anything is written. Landing follows `assets/git-rules.md`,
members
before the base with the moved **gitlinks** staged: bootstrap's sync, where it
left one uncommitted, is the first commit, `init`'s own files the second — a
repo
with no commit makes one first commit of both, in place, with
`SKIP=no-commit-to-branch` for that commit alone — and a
member on no branch is a **refused** row naming the branch to check out. **After
the base lands comes the forge pass**, on one further consent for the whole
product: it sets each eligible repo's default branch on the forge, protects each
core branch of its `repo.core_branches` there — no force-push, no deletion, and
a pull request required on each branch whose `repo.branches.<b>.landing` reads
`pr`; a branch already protected in any form is left exactly as it is — and
reaches the backlog skill's missing-project procedure for the base. Those three
are the only forge settings it touches; a repo it could not reach is listed
`pending`, and a forge it has no CLI for gets the by-hand list, which the
hygiene assets' `CONTRIBUTING.md` keeps, naming `gh` and `glab` where vwf's
`SKILL.md` prose may not (the init references name them, as the backlog skill
already did). Init is **not a one-time bootstrap**: its "when it runs again"
doctrine names the moments **and the four commands that bring the user to the
door** — `/vwf:setup` after its materialize pass, `/vwf:architecture` through
setup, `/stackgen:stackgen-sync` invoking `/vwf:setup reshape` in-session, and
`/vwf:recall` printing its drift lines from `/vwf:doctor baseline`, which runs
no mise task and no bootstrap command but the contract check and the shaped
test, and so does not report config drift — each an offer the Step 0 way, silent
when clean. `/vwf:doctor`'s full mode reports config drift, through
`bootstrap check --json` and `bootstrap sync --json --dry-run`, each finding and
planned change a drift row, never blocking; a missing contract and a repo the
shaped test refuses are blocking. `setup` is the Phase-0 bootstrapper — it
onboards a repo (a Step-0 shape check, run over **every repo in the product** —
the base and every locally-present member — that offers `/vwf:init` once when
any of them has fails the shaped test **or** doctor's Bootstrap drift or Forge
state predicate fails in any of them — its drift read being
`bootstrap sync --json --dry-run` — **repeated once after the materialize pass**
against the lockfile that pass just wrote so a pack version moved in the run is
offered in the run — never on `reshape`, which runs no pass — the `reshape`
argument forcing that offer and stopping once init returns, detect-or-ask
topology via MCQ, consent-gated reconciliation into the `docs/blueprint/`
format, the CLAUDE.md vwf section, the memory tree, the `environment.md`
bootstrap) and is **re-runnable**: re-running *is* the resume mechanism, since
Step 0 re-resolves the mode from what is on disk and a conforming repo resolves
to `current`. Setup is also where a **pinned** stack is landed: **architecture
decides, setup pins.** Its **materialize pass** runs once per run in every mode
— `current` included, which is the mode a repo architecture just wrote pins into
resolves to — per repo, base first: on consent, invoking
`/stackgen:stackgen-sync` to convert a lockfile row of a removed pack kind;
grouping the axes holding a bundle slug the target repo's adapter lockfile does
not name, deduping by slug per repo; adding each bundle `tools:` entry the repo
does not select with `bootstrap add tool` and linking it with
`bootstrap detect --add`, on one consent line; invoking `-stack-template` once
per `(repo, slug)` with the contract's `repo:` line. A template pinned months
after `init` ran lands the same way; an **absent** axis is written `unresolved`
and a pinned slug is never rewritten. On the spine it runs before the doctor
gate, and a declined landing is the expected way to reach doctor's blocking
*pinned, not materialized*. **It runs none of the foundations** — it ends by
printing the chain and offering to start `/vwf:product`, because each of those
commands resolves its own mode and reports what it did, which a gate inside
setup could only guess at on their behalf. The one return trip is
`/vwf:architecture`'s, which invokes `/vwf:setup` in-session after its own
commit so the pins it just recorded get materialized. `product.md` (the Phase −1
outcome contract, type `vwf-product`, gated by the `product-reviewer`) and
`architecture` (the registry) are both unconditionally required before
`blueprint` — every **flow's** Purpose must `Serves:`-link a product goal anchor
(entities trace to goals transitively via their `Used by:` flow links), which
the `blueprint-reviewer` verifies and the minimalism check traces to.
The design system is no foundation of the chain: `blueprint` no longer halts
on a flow with a Screens surface and no design system. `/vwf:plan` halts a UI
flow with no `design.design_system_id` pin, no canvas pin, no flow folder on the
canvas, or any mismatch with its contract, naming `/vwf:design`.
`environment.md` (the per-project env-var/secret catalog, type
`vwf-environment`) is a third foundation, **required once the registry declares
an external integration or a secrets-manager `config`** — `setup` bootstraps it
from the repo's existing env-var/secret usage (names only, never values) and
`blueprint` maintains it as flows add integrations, with `conventions.md#config`
holding only the injection mechanism. **Everything up to `blueprint` is done in
full before planning**: a blueprint run sweeps until whole-product coverage
holds (every goal served by a flow, every referenced entity/schema/API operation
authored + reviewed, every registry surface represented, the coherence review
clean) and stamps it; `plan` hard-halts on a partial stamp and chains its
slice's unimplemented dependencies as their own plans, so per-slice execution
never builds on an unblueprinted or unbuilt dependency. The blueprint is a
**code-independent technical contract** — it records only decisions that have
more than one reasonable answer *and* are true regardless of how the code is
written today; reuse/placement/ordering/library choices are `plan`'s job. The
`blueprint-reviewer` gate enforces the per-doc completeness bars (flow steps,
acceptance, screens, jobs; entity lifecycle, relationships, concurrency, schema;
API errors + idempotency), the goal-traceability bars (`Serves:` on flows,
`Used by:` on entities), and the code-independence guardrail (no
file/class/library/CSS/pixel leakage); the `blueprint-coherence-reviewer` closes
the sweep with the cross-doc pass (flow↔lifecycle↔schema↔operationId agreement,
catalog/erDiagram sync, goal-counter resolution, and the additive-only diff
against released APIs and released entity schemas).

## Adding a skill

Create `skills/<name>/SKILL.md` — no other registration is needed
(auto-discovered by directory convention; this repo has no `commands/` dirs, a
former command is a skill so one artifact serves both invocation paths). Then
pick the invocation mode per the policy below, and run
`mise run p:plugins:check` — strict-YAML frontmatter drops a skill **silently**
when it fails to parse.

Write the skill to the repo standard first: scaffold it with
[`skill-kit`](../skill-kit/SKILL.md) (`/skill-kit new <archetype> <name>`), and
run `/skill-kit lint` on it: one of the eight archetypes, both invocation keys
declared. Every vwf skill meets that standard, save the vendored
`karpathy-guidelines`, which stays verbatim.

### Invocation policy

Claude spells this with two independent booleans, and the useful states are
four:

| State              | Frontmatter                                                              | For                         |
| ------------------ | ------------------------------------------------------------------------ | --------------------------- |
| user **and** model | `disable-model-invocation: false`                                        | anything delegated to       |
| model only         | `user-invocable: false`, `paths:` optional                               | doctrine                    |
| **skill-invoked**  | `user-invocable: false` + `disable-model-invocation: false`, no `paths:` | a skill another skill calls |
| user only          | `disable-model-invocation: true`                                         | the user owns the timing    |

It is **not cosmetic**: a user-only skill is removed from the model's context
entirely, so it **cannot be invoked by another skill**, and the failure is
**silent** — the caller simply cannot see it. The rule: model-invocable when
anything delegates to it, user-only when nothing does.

The planners and the executor are the one place the rule is applied by hand
rather than read off the delegation graph. `execute` is **user and model**,
though nothing delegates to it: it must run in a fresh context — a fresh
session, or a session that `all` starts — which no caller can guarantee, so
when the model invokes it rather than the person typing it, its first step asks
one question — start a **new session** (the host's session tool where it has
one, else the launch line printed) or **continue in this session** — before the
format test; a call with `--parent` is not asked, because that key answers it
with *continue here*. The plan's own launch line is the usual invocation, and
the folder
that line names arrives **already committed and pushed** on the integration
branch, because `plan` and `change-plan` commit it at hand-off with its index
row; a folder that is not on that branch is refused rather than swept into a
wave commit. The session that `all` starts invokes the skill with `--parent`, so
it
never meets the question. `execute` was
user-only from 2026-09-16, when `/vwf:plan`'s in-session execute hand-off was
retired, until 2026-11-03, when the user ruled that the model may start a run
as long as it asks where. `recall` still prints a cap-paused run's launch line
rather than launching it. `plan` and
`change-plan` are **user and model**: `plan` is reached by name from
`/vwf:feedback`'s blueprint-gap routes and by `execute`'s gap reconciliation,
and the seam `change-plan` reserved is live too — `/vwf:feedback`'s *not a
blueprint gap* route calls it by name, which marking it user-only would have
made a silent no-op. `setup` is **user and model** too: `/vwf:architecture`
hands off to it in-session once its commit lands, and `/stackgen:stackgen-sync`
invokes `/vwf:setup reshape` on drift. It was user-only from 2026-07-31, when
nothing called it, until 2026-10-28 — both calls, added after that, were silent
no-ops until the flag flipped. `recall` and `verify` stay user-only:
nothing calls them, and the user owns their timing. `design` is **user and
model** though nothing calls it by name, as `design-system`, which it replaced
on 2026-12-06, was.

**Skill-invoked** is the fourth state and the newest: hidden from the `/` menu,
still reachable by the skill that owns its seam. Four skills are in it today —
vwf's `init`, called by `/vwf:setup` (Step 0's offer, or `/vwf:setup reshape`);
vwf's
`plan-management`, called by `plan`, `change-plan` and `execute` at every write
to the plan index or a folder's `status` or `run`, and by a session when the
user asks in prose to archive or unclaim a folder, list the queue, or accept a
gap of a landed plan — that verb writes the gap's `state` and `text`, the
accepted record and an implementation stamp that only the gap held back — the
typed archive
command it replaced was retired on 2026-09-18; and stackgen's
`stackgen-stack-menu` and `stackgen-stack-template`, called by vwf through the
adapter contract. Both keys are load-bearing together: `user-invocable: false`
alone would be the model-only row minus its `paths:`, and
`disable-model-invocation: true` would silently break the call. Checker rule 9
asserts the pair on the two stack-adapter skills, so `init` and
`plan-management` carry
`user-invocable: false` as their own choice, not a contract, and rule 4 plus
`claude plugin validate` are all that check it.

**The frontmatter does not tell this state apart from doctrine.** Seven vwf
skills
carry `user-invocable: false`: the two above, the four **path-scoped** doctrine
skills (`blueprint-authoring`, `design-system-authoring`,
`documentation-standards`, `product-foundations`), and `rest-api-design`, which
is doctrine with **no** `paths:` — no file pattern is narrow enough to mean "an
API is being designed", so the model loads it on its own judgment. So
`user-invocable: false` without `paths:` reads identically on `init` and on
`rest-api-design`. What separates them is **who calls** — a named caller, a
file, or the model's own judgment — and only the first is written down, in the
caller's own step. Adding a hidden skill means saying which of the three it is
in its own prose, because nothing in the frontmatter will say it for you.

Cross-plugin skill-name uniqueness is no longer required — Claude scopes a skill
to its plugin. The `<plugin>-` prefix on adapter skill names is readability now,
not correctness, and `prefixSkillNames` is gone.

> The host rules behind this — the three states and the silent failure — are
> `plugins/stackgen/assets/artifact-doctrine.md` §2. The per-skill rulings and
> the contract the checker enforces (the stack adapter's menu + template
> pair, rule 8's design-adapter contract retired on 2026-12-06) are
> `.claude/skills/plugin-authoring/references/checks.md`.

## Hooks

`hooks/hooks.json` is authored directly in Claude's own format, with the scripts
beside it: the five action-log hooks (`PreToolUse`, `PostToolUse`,
`SubagentStart`, `SubagentStop`, `SessionEnd`), plus one hooks module under
`modules`, described below. Plugin hooks are auto-discovered from that file and
**never written to `settings.json`**, so verify them with `/hooks`.

The verdict trap that shipped here: **a script's verdict shape is decided by its
event**. `hookSpecificOutput.permissionDecision` is `PreToolUse`-only — `Stop`
and `PreCompact` deny with the top-level `decision`/`reason`, and Claude rejects
the whole verdict if a `hookSpecificOutput` arrives without a matching
`hookEventName`. The retired mempalace checkpoint hook shipped with that
mistake, where a rejected verdict reads exactly like a hook that decided to stay
quiet. A shell-script test of a hook belongs under `installer/src/` or
`scripts/src/`, because `vitest.config.mts` collects only
`{installer,scripts}/src/**`.

The **action-log hooks** fire on every tool call of every session, so
`hooks/action-log.sh` exits at once unless some session holds a run marker under
`~/Library/Caches/vwf/active/`; only then does it run `hooks/action-log.mjs`,
which appends the event to that session's log and prints nothing, ever — it
gives no verdict and never blocks a tool. A Bash call is logged by its
description, else by its program name alone — `(command)` when that is unclear —
never by its arguments. On `SessionEnd` it appends `session.end` and deletes the
session's marker. The marker and the file are written by the execute skill's
`scripts/log.mjs`, which the orchestrator calls for what only it knows (phases,
gates, commits, review rounds, unit and stage `row` events, gaps, each
`question` before it is asked and each `answer` once recorded, stops; and
`next-question`, the next plan-wide `Q<n>`), per
`skills/execute/references/action-log.md`. The log is one append-only JSONL file
per plan at `~/Library/Caches/vwf/<repo>/<plan folder basename>.jsonl` — each
`start`, fresh or resume, appends a `run.start`, and every line carries its run
id `<YYYYMMDD-HHMMSS>-<session8>` — never committed, and never cleared by macOS;
`plan-management archive` runs `log.mjs prune`, which deletes the log of an
archived plan once it is more than 30 days old, and `start` sweeps dead markers.
The claim writes the log path, with a literal `~`, and the worktree path into
the folder's `run`. Two other files are in `~/Library/Caches/vwf/<repo>/`:
`all.json`, the run file of `/vwf:execute all`, and `landing.lock`, the landing
lock of each run. `skills/execute/scripts/all.mjs` writes both, and `start.mjs`
takes and releases the lock around the claim. `$VWF_LOG_ROOT` moves the root,
for the tests, of these two files too. Both log scripts are tested for real in
`scripts/src/execute-log.test.ts`.

The host rules a hook must satisfy (BSD `sed`, the per-event verdict shapes),
are `plugins/stackgen/assets/artifact-doctrine.md` §4 and the `plugin-authoring`
skill.

The same `hooks/hooks.json` also lists one **hooks module** under `modules`:
`hooks/monitor/register.tsx`, a Claude Code mod that draws the `/vwf:execute`
progress pane and registers `/vwf-monitor` (no colon: a registered command name
refuses one).

**What it reads** — it writes no file of the repo, and only the backlog copy
below in `$.store`: the rows of the base repo's
`docs/plans/index.json`, with each plan's `started`, `ended` and parents, or a
folder with no row under `docs/plans/` or `docs/plans/archived/`, and the names
in `docs/plans/archived/` of the base repo and of each member, which count as
complete plans; the folder's `index.json` for the state, the gaps and every
unit, wave and stage time, which `plan.mjs` stamps on each status set — the copy
at `run.worktree` (or archived there during the landing), else the main
checkout's or its archived copy; the log at `run.log`, `~` expanded from `HOME`,
replayed whole at each read (from its last 4,000,000 bytes, through `tail`, when
it is over 4 MiB) for each unit's agent and its liveness, the transcript, the
last tool call and its age, the sessions that started the run and the open
questions alone — it computes no time from it; and
`~/Library/Caches/vwf/<repo>/all.json`, the run file of `/vwf:execute all`, for
the parent and the session and state of each plan of the run. It does not honour
`$VWF_LOG_ROOT` and never searches a worktree.

**The backlog** (`backlog.ts`) is the GitHub Project of the base repo, read in
each session with `gh repo view`, `gh project list` and `gh project item-list`,
and never changed. `register.tsx` finds the repo from the `origin` of its main
checkout; a host other than github.com, or no open project with the repo's name,
shows nothing. The rules of the project and of an unplanned item are those of
`skills/backlog/references/github.md`: change both together. One copy for each
repo, with the texts, is in `$.store` under `backlog:<owner>/<name>`, at most
400 KB each and 8 repos. A session claims a read with `ifVersion`, so only one
reads. A session looks at the store each 30 s, and each 5 s while the list or a
first read shows; the project is read again when the last try is 10 minutes old,
over 1 minute old when the list opens, or over 10 s old on Refresh. No view
waits for a read, and a problem is a fixed sentence, never the text that `gh`
printed. Each text loses its control and invisible characters, because the pane
shows it and the button copies it.

**The role of the session** (`roleOf` in `plan.ts`, by `$.session.id()`, read
again at each refresh) decides what shows by itself:

- **parent** — the parent in `all.json` of a run that has not ended: the graph
  of all plans;
- **plan** — the last `run.start` of a plan whose row reads `RUNNING`, or
  `COMPLETE` and not archived, names this session, the latest one when there are
  several: the details of that plan, but Monitor and a bare `/vwf-monitor` open
  Home once its row is `COMPLETE`;
- **none** — each other session: no plan by itself; Monitor and a bare
  `/vwf-monitor` open Home.

A session that is both is the parent until its run ends.

**The names of the screens**, for each discussion and document: **Prompt row**
(`drawChip`), **Home** (`drawGraph`, with `drawBacklog` and its `home` below the
plans), **Plan summary** (`drawSummary`, a part of Home), **Plan details**
(`drawTimeline`, and the terminal tree in `register.tsx`), **Backlog**
(`drawBacklog` over a view), **Notice** (`drawLine`) and **Closing message**
(`finish`).

**What a command opens.** `/vwf:execute <folder>` shows the details of that plan
with `claim in progress`; `/vwf:execute next` shows `Waiting for the claim`,
then the details of the plan that this session started since, or
`No plan was claimed` after ten minutes; `/vwf:execute all` shows the graph.
`/vwf-monitor <plan>` shows the details of a plan in any status, save one that
runs in another live session, and a bare `/vwf-monitor` starts over with what
the role gives: the plan that it runs, else Home, and it keeps only a wait for a
claim. A plan that runs in another live session gives one line,
`<plan> runs in the session <name>`, and so does `/vwf:execute all` while
another live session is the parent. Each other opening shows the graph, in every
session. `live` comes from `claude agents --json --all` and `ps`, tested once
for each command and never waited for; a failed test counts as live and the line
says so. Only the old markdown format, and a missing `docs/plans/index.json`
under `/vwf:execute` or a named plan, show one message for 10 s and close, but
not while the list of the backlog is open over the message: the 10 s start again
when the list closes.

**The backlog in the pane.** `drawBacklogLine` gives each view but Home one line
with the counts and a `Backlog` button, and `drawBacklog` draws the list in
place of the view, in each role. With `home` it draws a part of Home: the P0 and
P1 items that wait for a plan, and one line for the others that opens the list.
An item open there is the atom with `isInline`, which `isListOver` does not
count as an open list. The list has its own atom, apart from `monitorRun`,
because a refresh builds that one again: a change of the view below does not
close the list. Back, Close, Esc, each `/vwf-monitor` command, a press on
Monitor, a new start of `/vwf:execute`, a `/clear` and another repo close it. A
question closes the pane while the list is open, whatever is below, and the list
is there again after the answer. An item opens its text, and an item that waits
for a plan and has an id has a button that copies
`/vwf:change-plan <id> <title>`.

**The graph** (`layout` in `plan.ts`, `drawGraph` in `view.tsx`) has a box for
each plan that is not archived, each plan of the run and each archived direct
parent of an open one, in the column after the last of its parents, with a line
from each parent that another parent does not already cover. A loop or an
unknown parent goes to the last column with its text in red. The archived plans
are one line that opens their names. A column under 22 characters, or on the
desktop more than six columns, gives a tree instead (`treeOf`): a plan sits
under the
last of its parents, and `[-]` and `[+]` hide and show the plans under one.
Above the graph, `drawRunning` gives each plan that goes on a block that
collapses too: its units, what runs now with its agent, the last tool call, the
questions and the session, from `PlanSummary.activity`. `Run.collapsed` holds
what is collapsed, through each new opening. A box shows the
sign, the name, the state (`stateOf`), the wave and units while the plan goes
on, and the open gaps in words, `gaps: 1 high · 2 small`, or as letters where
these have no room (`gapWords`); its name opens a **summary** under the graph,
with the text of each open gap, the session of the plan and a button that copies
what opens it. When the run of a parent ends, its graph keeps the last state and
reads nothing more, until the pane closes or a `/clear`.

**The details.** A folder `BLOCKED` or `COMPLETE`, or the row `COMPLETE`, is an
ended run; a `RUNNING` one is live while an agent is live or the log's last line
is under 10 minutes old, and the header reads `paused or stopped` otherwise; a
`question` event with no later `answer`, after the last `run.start` and with no
`run.end` after it, makes the phase `question` — `waiting for your answer` and
the question text, however old the last line — and once a `run.end` follows, the
usual phase with one line per open question,
`open question: Q<n>, asked at the resume`; a row `APPROVED` is `not-run`. The
open gaps are grouped by category, the highest first, with the number of
accepted ones. A landed plan stays on screen.

The pane hook branches on `e.surface`: the terminal keeps its cell-padded
`fit()` columns, block-character bar and key hints; every other surface draws
the details with `view.tsx`'s `drawTimeline`, its tracks and bars as `Svg` and
the unit id as the `Button`, since an `Svg` takes no press, and a
`role: "dismiss"` Close. `drawGraph` and `drawLine` draw the graph and the one
line on all surfaces, the lines between two columns an `Svg` strip or
box-drawing characters.

**The row above the prompt.** `drawChip` draws the `AbovePrompt` band from the
`monitorIdentity` and `monitorLive` states, which `refreshLive` reads on its own
5 s timer in every session, separate from what the pane shows, and from the
counts of `monitorBacklog`; outside a git repository the band has the `Monitor`
button alone. On the left, `project.ts` gives the project block and, in a folder
under one that matches `worktreePattern`, the worktree block: a port of
claude-status's `git.rs` identity (a linked worktree names its main checkout, a
submodule its outermost superproject), its config layers (shipped defaults, then
`~/.config/claude-status/config.json` whole, then `projectName` alone from the
repo's `.config/claude-status.json`) and its colour resolve; the terminal draws
them as claude-status's powerline, every other surface as text in each segment's
`bg` color, a dim `·` between, with the private-use glyphs dropped. In a plan
session come the plan's colored `Text` glyphs, its name, its state, and its open
gaps by category with no zeros; the glyphs are outside the `Monitor` `Button`,
since a desktop `Button` draws one plain label; that plan stays with its final
status until its row points under `docs/plans/archived/` or `session.end` says
`clear`. In the parent come the counts of the plans of the run — running,
waiting, done, failed, need you — until the run ends. In every role the counts
of the backlog come last, from 80 columns in the role none and 120 in the
others, and only when `hasRoom` finds their whole place: a cut count reads as
another number. The `Monitor` button shows in every session. In the role none,
and after the plan of the session is complete, it opens what a bare
`/vwf-monitor` opens, and so keeps a wait for a claim.

`notify` in `register.tsx` raises a toast when a followed run changes, and
`settleStatus` holds the status line of a plan that is blocked, paused or asks,
while the pane shows that plan. `plan.ts` holds the parsers, the replay, the
roles, the states and the layout, and strips terminal control characters from
plan and log text before it renders; `backlog.ts` holds the read of the backlog,
its copy and its counts; `view.tsx` holds the drawing. `plan.test.ts`,
`project.test.ts`, `backlog.test.ts`, `backlog.test.tsx`, `pane.test.tsx`,
`graph.test.tsx`, `refresh.test.tsx` and `agents.test.tsx` are its tests. Its
`$.state` keys (`monitorRun`, `monitorNoted`, `monitorQuiet`, `monitorViewing`,
`monitorLive`, `monitorIdentity`, `monitorBacklog`, `monitorBacklogView`) sit
under the plugin name `vwf` and are declared in `types/index.d.ts`, which the
manifest's `types` key names. It ties an agent to a unit through the log: the
Agent call's `tool.start` summary names a unit (`U<n>`, `U<n>-late<k>`) or a
wave review (`R<wave>`, `R<wave>-late`, `R-late`), or a `vwf:execute-*`
review-row reviewer, and `tool.end` gives the child id. In an `all` run each
plan has a log of its own.

`claude plugin test plugins/vwf` and
`claude plugin validate --strict plugins/vwf` are its gates, run locally — CI
has no `claude`, and `p:plugins:check` does not run the tests, so a plan that
changes the module names the first one as a gate line. Why it lives inside vwf
rather than as its own plugin is
`docs/memory/decisions/2026-10-21-execute-monitor-inside-vwf.md`; how it reads
the log and ties agents to units is
`docs/memory/decisions/2026-10-25-pane-replays-the-log.md`, amended there by its
*times live in the JSON* section; the roles, the graph and the run file are
`docs/memory/decisions/2026-12-25-plan-monitor.md`; the backlog is
`docs/memory/decisions/2026-12-26-monitor-backlog.md`; the button in every
session and the default screen are
`docs/memory/decisions/2026-12-27-monitor-entry-points.md`.

## Documentation

Any change to vwf's behaviour must reconcile `readme.md`, `CLAUDE.md` and
`site/src/content/docs/plugins/vwf.md` in the **same commit** — the repo's hard
rule. In a request with several plans, the last plan corrects the
documents, from the `docs-owed.md` of each earlier plan; a request with one plan
keeps the rule. Delegate the sweep to `/vwf:docs-sync` (its surveyor agent reads
the docs)
rather than reading those files inline; that file is large enough that loading
it costs the rest of the session. A behaviour change also bumps `version` in
`plugin.json` (plain `X.Y.Z`, and never onto a **13 or 17 component** — those
two integers are never issued on any version line, so `19.12.0` minor goes to
`19.14.0`; `p:plugins:check` refuses the manifest otherwise) and regenerates the
marketplace with `mise run p:plugins:marketplace`.
