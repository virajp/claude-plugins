---
name: setup
description: Bring a repo into vwf's format and keep it there. Step 0 resolves
  one of three entry paths — onboard (a blank repo bootstraps, a repo with code
  is detected and confirmed), migrate (reconcile a tree written against an older
  format), or current (say so and exit) — then runs the shared spine that
  validates, stamps .config/vwf.yaml, checks the repo, commits, and prints the
  chain forward. The argument reshape skips the fork and runs the repo-shape
  pass alone.
argument-hint: "[reshape]"
model: sonnet

disable-model-invocation: false
---

# setup — Onboard & Keep a Repo in vwf Format

Bring any repo — new, existing, or written against an older vwf format — into
the shape the rest of the workflow reads. `setup` is the Phase-0 bootstrapper of
`setup → product → architecture → blueprint → plan → execute`, and the only
vwf command that onboards. It is also where a **pinned** stack is
materialized: `/vwf:architecture` decides the slug, setup lands it, and **the
materialize pass runs in every mode** — which is why `/vwf:architecture` comes
back here when it is done.

**The mode is resolved once, in Step 0, and never re-derived.** Everything after
it branches on the named mode. There is no progress key and no resume state:
re-running **is** the resume mechanism — a conforming repo resolves to
`current`, and a half-finished onboard re-detects and produces a smaller plan.

You own the user conversation, per `${CLAUDE_PLUGIN_ROOT}/assets/elicitation.md` — one
decision per round, MCQ where an option set exists. Every write is
consent-gated; never delete, never overwrite without consent.

## References

Read the one the step needs, not all of them.

| Reference                                                      | Read it when                                                       |
| -------------------------------------------------------------- | -------------------------------------------------------------------- |
| [materialize pass](references/materialize.md)                  | every mode — landing the pinned stacks, and the absent axes        |
| [onboard pipeline](references/onboard-pipeline.md)             | mode `onboard` — both sub-paths                                    |
| [migrate pipeline](references/migrate-pipeline.md)             | mode `migrate`, and an old tree found under `onboard`              |
| [topology detection](references/topology-detection.md)         | detecting or confirming topology, roles, platforms, stacks         |
| [structure](references/workspace-structure.md)                 | presenting the topology menu, or writing a layout recommendation   |
| [migration & consent](references/migration-and-consent.md)     | the dry-run discipline every write in either pipeline goes through |
| [format lineage](references/format-lineage.md)                 | a retired spelling has to resolve to what it became                |
| [environment bootstrap](references/environment-bootstrap.md)   | the registry declares integrations or a secrets-manager `config`   |
| [memory tree](references/memory-tree.md)                       | writing `docs/memory/` and its four folders                        |
| [CLAUDE.md section](references/claude-md.md)                   | merging the vwf section into the repo's `CLAUDE.md`                |

## Hard Rules

- **Consent + dry-run.** Present the full plan — every create, move and update —
  and get approval before any write.
- **Worktree-safe; all git via /vwf:git-workflow.** Operate in an isolated
  worktree and keep it local; never push. If the working tree is dirty, ask
  whether to commit, stash, or proceed before creating it.
- **Never move source.** setup writes and moves documentation only. Layout
  drift is a written recommendation — see Recommendations, never moves.
- **Don't write repo tooling.** The repo shape — the toolchain manager's config
  and task library, the repo gates, the secrets provider — belongs to
  [bootstrap](https://github.com/virajp/bootstrap), reached through
  `/vwf:init`, which also writes its own hygiene files. Setup checks for it and
  offers init; it never writes any of it itself. Setup
  is also the **only** way init is reached — Step 0's offer, or `reshape` —
  since init is hidden from the `/` menu. On a multi-repo product the shape is
  **per repo**, and one init run reaches them all, so setup checks every repo
  and still offers init once. **Never write a README by hand**
  either — `/vwf:readme` owns it, and setup only names it in the chain.
- **Idempotent.** A migrate run reconciles only what drifted; a conforming tree
  yields an empty plan, and Step 0 routes it to `current` before that.

## The `reshape` argument — the shape pass, alone

`$ARGUMENTS` carries at most one word. With `reshape`, setup **skips the
detection below entirely**: invoke `/vwf:init` — which surveys **the base and
every member**, shows its one plan, takes its own consents and runs its
bootstrap step, which adopts a repo and also brings an adopted repo up to
date — print init's report verbatim, and **stop**. No mode fork, no validation,
no stamp, no doctor, no commit; a re-shape never touches `.config/vwf.yaml`,
because the spine below is a setup run's, and a user who wants both runs
`/vwf:setup` again afterwards.

A run of `/vwf:setup reshape` started **inside a member** is not a reshape of
that member alone. init resolves the base per the membership asset
(`${CLAUDE_PLUGIN_ROOT}/assets/membership.md`) and runs from there, so what
gets reshaped is the product — the base and every member — whichever repo the
user happened to be standing in.

`/vwf:setup reshape` is the line `/vwf:doctor` prints for a row about bootstrap
or the forge state, so most runs of it arrive from a drift row and should act
on exactly what that row named. A row about a pack names `/vwf:setup` instead:
a reshape runs no materialize pass. The shape pass includes init's **forge
pass** — the default branch, the protection on each core branch, the base's backlog
project — which is idempotent on a repo already set, so a reshape that arrives
from a forge-state row sets only what drifted.

## Step 0 — Resolve the mode

**The shape check comes first, before the mode fork**, and on a multi-repo
product it asks its two questions of **every repo in the product**. Resolve the
base per `${CLAUDE_PLUGIN_ROOT}/assets/membership.md`, and take with it every
member that base's `repo.members` lists (`bootstrap config get repo.members
--json`) and that is present on this machine — the same set
`/vwf:doctor` evaluates. A run started inside a member therefore checks the
product rather than the one repo it is standing in, and an **absent** member is
a blind spot, never a finding. On a single-repo product the set is one repo and
everything below reads as it always did.

Setup reaches bootstrap only through its CLI, by the rules of
`${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`, which owns the contract
check, the shaped test and the envelope. Run the contract check first; when it
fails, stop with that asset's install hint, word for word.
First, is the shape **there**: in **each** repo of that set, the shaped test
passes — `bootstrap config get repo.format --json` prints an envelope with
`ok` true. No pack slug is checked. On code 2 the repo is **unshaped**: show
the envelope's `errors` messages as bootstrap gives them — they say whether
the repo is not shaped, on the old form, has both forms or has a broken
folder — and write no text of setup's own per case. Second, is it
**current**, evaluated **per repo** on that repo's own artifacts by two
predicates under **"The repo shape against its baseline"** in
`/vwf:doctor`'s stack-checks reference, named here by title. **Bootstrap
drift**: `bootstrap sync --json --dry-run`, run in that repo, lists no change
— an empty `data.plan.changes`, and no item of `data.plan.files` whose `kind`
is `changed`, `new`, `seeded` or `removed`. It writes nothing in the
repository. Each such item is drift, named by its `path`. A run that fails
before its plan (`data` `null`) is unknown, with the envelope's `errors`
messages as the reason; code 5 is unknown, with the reason
`the clone is stale and offline`.
**Unknown**, either way: say setup could not check drift in that repo, with
the reason, and continue as current. **Forge state**:
the default branch as chosen, both branches protected, and the base's backlog project present,
read from the forge when its CLI is on `PATH` and logged in, else not checked.
Doctor owns both predicates. Its Pack versions, Project ids and
Content drift rows are not part of this check. Every repo shaped and holding
both predicates — say so in one line, naming the repos checked, and read on.

**Otherwise some repo needs init, and setup offers it — once, for the whole
product.** A repo the shaped test refuses is **unshaped**, in bootstrap's
words. Either predicate failing in a repo, that repo
is **behind its baseline**: name which, in the words doctor's rows use. The
offer fires when **any** repo in the set is unshaped or
behind, and it names **which repos** and what each of them showed — a base that
is current while one member is behind is still an offer, because the shape is
per repo and the product is shaped only when all of them are. Both causes
reach the same offer — init is what runs bootstrap, which lays the shape down,
brings it forward and moves an old form to the new one — and on a yes
invoke `/vwf:init`, which surveys the base and every member and shapes them
in one run of its own, and continue once it returns. init is
**skill-invoked**: hidden from the `/` menu and called from here alone, so
this offer and `reshape` above are the only two ways it is reached. A
**decline** is a recorded deferral on the terms
in [the onboard pipeline](references/onboard-pipeline.md), named with its
unlock (`/vwf:setup reshape`, run whenever), and the run continues to the mode
table. setup never materializes a bundle itself and never halts on an unshaped
or drifted repo: the repo shape and the vwf format are two different things,
and a repo can be onboarded into one without the other. The check **repeats
after the materialize pass**, once per run, so a change that pass's bootstrap
handoff makes in this run is caught in this run — see [the second shape
check](#the-second-shape-check) under the pass.

Read `.config/vwf.yaml`, then compare its `blueprint_format` and `config_format`
against the shipped integers (`${CLAUDE_PLUGIN_ROOT}/assets/blueprint-format`, and the
current `config_format` named in `${CLAUDE_PLUGIN_ROOT}/assets/vwf-config.md`).
The current stamp is `config_format: 30`. The latest config step, `29 → 30`,
is minimal: in the base it removes every `projects.<name>.design` pin,
`design.flows_rendered` and each `screens/…` entry of `blueprint.remaining`,
and stamps 30, deleting no file and generating nothing — vwf designs in Claude
Design alone; the [format lineage](references/format-lineage.md) row for 30
and [migrate pipeline](references/migrate-pipeline.md) step 1 run it. The step
before it, `28 → 29`, retires the addon axis: in the base repo it removes each
`addons:` name's key from the `claude` tool's `plugins.project` map, runs
`mise run setup:ai` to uninstall it, and deletes `addons:` — the
[format lineage](references/format-lineage.md) row for 29 and
[migrate pipeline](references/migrate-pipeline.md) step 1 run it. The step
before it, `27 → 28`, renames `backing_template` and `deploy_template` to
`services` and `deploy`, drops `languages`, `package_manager`,
`repo.stack.package_manager`, `repo.stack.tools` and the workspace `harness`
block — a project's language and package-manager tools are bootstrap's, linked
by `bootstrap detect --add`, and a capability is present when its task exists —
and moves each registry `path` to bootstrap's `repo.projects.<name>.folder`,
stamping `blueprint_format: 26`; the
[format lineage](references/format-lineage.md) row for 28 maps the keys and
[migrate pipeline](references/migrate-pipeline.md) step 1 runs it, each member
before the base. The step before it, `26 → 27`, moves the repo facts — the
product name, the topology, the members and the deploy environments — out of
`vwf.yaml` into bootstrap's `repo.toml` through `bootstrap config set`, asks
only where the two disagree, and deletes each member's
`.config/vwf-membership.yaml` once its `repo.home` resolves; the
[format lineage](references/format-lineage.md) row for 27 maps the keys and
[migrate pipeline](references/migrate-pipeline.md) step 1 runs it. The step
before it, `25 → 26`, makes every MCP server the user's to install: its repo
part removes the retired tools from `addons:` and each lockfile, deletes every
MCP record left in each lockfile, removes every project's `claude-design`
pin with no question and no tool offered in its place, adding nothing to
`addons:`,
and moves the stamp only once every part is applied; its machine part runs on
every run, beside the claims reconcile in the materialize pass. The
[format lineage](references/format-lineage.md) row for 26 names both. The step
before it, `24 → 25`, writes `addons: []`, takes `notion` out of every
`backing_template` and removes its pack, asking no question and adding no tool
to `addons:`; the row for 25 names its parts. Before that,
`23 → 24` retires the palace — the `memory:` block, each `mempalace.yaml`, and
the `docs/memory/planning/`, `runs/` and `doctor/` folders, one removal row
each on consent — and is this pipeline's, offered by state at any stamp;
[migrate pipeline](references/migrate-pipeline.md) step 1 names all three, and
the `22 → 23` step before them, which `/vwf:setup reshape` applies.

| `.config/vwf.yaml`                                       | Mode      |
| -------------------------------------------------------- | --------- |
| absent, and no legacy `docs/blueprint/.vwf.yml`          | `onboard` |
| parseable, either stamp behind — or only the legacy file | `migrate` |
| parseable, both stamps current                           | `current` |
| present but **unparseable**                              | halt      |

**Unparseable halts.** Report the parse error verbatim with the line it names,
and give the two remedies — fix the file, or delete it and re-run to onboard
from scratch. Never onboard over it: a config that will not parse still records
decisions nothing else does, and overwriting it discards them silently.

**`onboard` forks once more — on evidence, not on a second mode.** A **blank**
repo has no package or language manifest, no source directories, and no
`docs/blueprint/` tree. A README, LICENSE, `.gitignore` and `.gitattributes`
(bootstrap's git tool), and
tooling-only configs (mise, formatter, linter, pre-commit — at the root or under
`.config/`) are **not** code: a repo holding only those is blank. Anything else
takes the code sub-path. Both are in the onboard pipeline. This fork chooses
setup's onboard sub-path only: `/vwf:init` runs its **own** mode test per repo,
the table in `${CLAUDE_PLUGIN_ROOT}/skills/init/SKILL.md`, and nothing is
handed down, since init takes no argument.

**An old `docs/blueprint/` tree found under `onboard`** is handed to the migrate
pipeline once detection is confirmed. The two are one reconciliation at
different elicitation depths — onboard elicits every decision, migrate carries
most forward and maps the renames.

**`current` reports and exits — after the materialize pass.** Name both stamps,
say the repo is current, run [the materialize pass](#the-materialize-pass)
below on the config already there, and print the chain with that pass's report.
Nothing else re-walks the repo: that is `/vwf:doctor`'s job, and saying so is
the whole report.

## The materialize pass

**Architecture decides; setup pins.** A slug on a stack axis is a decision
`/vwf:architecture` made and wrote; landing it is setup's, and the pass that
does it is [materialize](references/materialize.md) — read it there, in full,
rather than reconstructing it here. The pass adds and links each bundle's
bootstrap tools, then calls the stackgen materializer for the bundle.

It runs **once per run, in every mode**, on a `.config/vwf.yaml` that is
already current: in `onboard` and `migrate` between the spine's steps 2 and 3
below, and in `current` before that mode's report. `current` is not an
exception to be optimized away — a repo `/vwf:architecture` has just written
pins into resolves to exactly that mode, and skipping the pass there is
skipping the whole handoff.

In one paragraph, so a reader knows what the reference will say: per repo,
setup first offers `/stackgen:stackgen-sync`'s one-time conversion when the
lockfile holds a pack row of a removed kind. It groups the axes holding a
bundle slug the target repo's adapter lockfile does not name, dedupes by slug
per repo, adds each bundle tool the repo does not select with
`bootstrap add tool` and links them with `bootstrap detect --add` on one
consent line, then invokes the adapter once per `(repo, slug)`, each landing
behind the **adapter's own** consent line. Setup reads nothing from
`.config/stackgen.yaml`, and a repo's secrets provider is bootstrap's. A
declined landing leaves the pin untouched and is reported. An `unresolved`
axis is skipped silently. An **absent** axis is written `unresolved` and the
run continues — a slug is never rewritten. A declined step, or a failed
`bootstrap` or `mise` call, stops that repo's pass; the others go on. Beside
the claims reconcile, on every run, the pass offers the machine part of the
`25 → 26` step: when this machine's stack plugin manifest holds an MCP server
key, one consent removes every key and setup lists the servers for the user to
install by hand.

### The second shape check

The pass ends with **a second shape check** — the same two questions Step 0
asked, is the shape *there* and is it *current*, over the same set of repos,
after everything the pass wrote. It exists because Step 0 runs before the pass:
a change the pass's bootstrap handoff made to the repo's bootstrap values is
drift Step 0 could not see, and without this check it would wait for the next
run.
Evaluate the repos by the same doctor predicates; on any repo unshaped or
behind, make the offer exactly as Step 0's paragraph makes it — the drifted
repos, what each showed, the one question, `/vwf:init` on a yes, a recorded
deferral on a decline — and continue. Every repo clean, print nothing: a clean
second check is not a report line.

It runs **once per setup invocation**, wherever the pass ran — before step 3 in
`onboard` and `migrate`, before the report in `current` — and never a third
time. A `reshape` invocation is the shape pass itself, runs no materialize
pass, and does not run this check.

## The shared spine

Run the mode's pipeline. It returns the facts the config is written from and the
recommendations the report carries. Then, in this order — the ordering is the
point, since a stamp written before validation describes a tree nothing checked:

1. **Validate the bundle.** Every `docs/blueprint/` doc opens with valid OKF
   frontmatter and every relationship link resolves (the blueprint-authoring
   `frontmatter-and-links` reference); every YAML artifact parses; the required
   foundations are present for what the registry declares; `environment.md`
   carries no secret values. A bundle that fails here never reaches a stamp.
2. **Write `.config/vwf.yaml`.** `${CLAUDE_PLUGIN_ROOT}/assets/vwf-config.md` is
   authoritative for every key — write the two stamps plus exactly what the
   pipeline elicited, and nothing it did not. The repo facts are not
   `vwf.yaml` keys: set each the pipeline returned — `repo.product_name`,
   `repo.topology`, `repo.topology_reason`, and for a multi-repo product each
   `repo.members.<name>` — with `bootstrap config set <key> '<value>' --json`,
   by `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`, and write each
   member's project placement as `projects.<p>.repo`. A project's folder is
   bootstrap's too, never a registry `path`: in the repo that holds it, run
   `bootstrap config set repo.projects.<name> '{"folder":"<folder>"}' --json`,
   the folder relative to that repo, for each project whose folder exists.
   Each value is quoted and each member or project name in a key is checked
   per `## Passing values` of that file: a bad name stops that one write with
   a report that names it, and nothing is written for it. A
   member's way back to the base is its `repo.home`, which bootstrap writes
   when `setup:configs` runs from the base with the member's flag
   (`--<member>`), per
   `${CLAUDE_PLUGIN_ROOT}/assets/membership.md`; setup writes no file into a
   member. Which members are on this machine is detected every run and never
   recorded. When the repo is unshaped, `config set` exits 2 and the product
   name is **deferred**: left unset and named in the report. On every later
   run, once `bootstrap config get repo.product_name --json` reads `source`
   `default` in a shaped repo, ask the onboard path's one product-name question
   and set the answer here.

   **Then run [the materialize pass](#the-materialize-pass)**, before step 3 —
   the config it reads and writes is the one just written, and a stack that
   landed here is a stack the doctor gate below no longer reports as missing.

3. **Run /vwf:doctor** over the repo — it checks the config just written
   against what the repo actually is. setup **records** what it reports and does
   not gate on most of it: a missing LSP plugin or an unbuilt harness capability
   is a normal state for a freshly onboarded repo.

   **Halt on a `blocking` finding, and revert the stamp** — delete
   `.config/vwf.yaml` if this run created it, else `git checkout --` it — so no
   stamped-but-unrunnable artifact survives the halt. Report the finding with
   its remedy.

   **A pinned project no language tool links does not halt.** A project whose
   `template` is pinned but that no bootstrap tool of category `languages`
   links is a `degraded` row like any other: setup reports it with its fix,
   `bootstrap add tool <tool>` then `bootstrap detect --add`, a form whose
   `<tool>` follows `## Passing values` of
   `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`, and continues.

   **A declined landing is the expected way to reach "pinned, not
   materialized".** That finding is blocking, so it halts here and reverts the
   stamp like any other — the honest outcome of a repo whose stack the user
   chose not to land, with the pin left for `/vwf:setup` to offer again. A
   decline in mode `current` never reaches this step at all: that mode reports
   and exits with no stamp to revert, so the block is what `/vwf:doctor`
   reports on demand and what the next spine run halts on. An `unresolved` axis
   is the opposite case and **never** blocks: it is a degradation doctor
   reports every run, and setup names its unlock (`/vwf:architecture`) and
   finishes.

   **One exception.** A **declined `iac` extraction** recorded under
   `enforcement.rules.topology/iac-own-repo/<project>` is a settled choice,
   not an unmet mandate: the finding stays, as a warning reported every run,
   and neither setup nor `/vwf:execute` halts on it.
4. **Approval gate & commit.** Summarize everything created and updated, plus
   the recommendations, and wait for approval. On approval commit via
   `/vwf:git-workflow` with an `ops:` or `docs:` message.
5. **Chain forward.** Print the ordered chain and stop:
   `/vwf:product` → `/vwf:architecture` → `/vwf:blueprint`, with
   `/vwf:design system` and `/vwf:design <flow>` optional at any point after
   `/vwf:architecture` (once a project declares a screen platform) — before,
   during or after the blueprint, never a step of the chain — and
   `/vwf:readme` optional at any point. Offer to start
   `/vwf:product` now. **setup runs none of them** — each
   resolves its own mode and reports what it did, which a gate here can only
   guess at on their behalf.

   **`/vwf:architecture` comes back here when it is done** — it invokes
   `/vwf:setup` in-session at the end of its own run, so the pins it just
   decided are materialized by the pass above without the user remembering a
   second command. Printing the chain is still what this step does; the return
   trip is architecture's, not a gate here.

## Recommendations, never moves

setup moves no source file. A repo whose layout differs from its topology
template's grouping, and an `iac` project sitting inside another project's repo,
both end the run as **written recommendations** in the report — each naming the
target layout (`references/workspace-structure.md`) and why it is worth the
work. A declined `iac` extraction is recorded, on the user's consent, as
`enforcement.rules.topology/iac-own-repo/<project>`, set to
`{ waived: true, reason: <one line> }`
in `.config/vwf.yaml` — setup writes exactly that key, the one `/vwf:doctor` and
`/vwf:execute`'s start checks read. Recording a decline stops the proposal
recurring, not the finding: `/vwf:doctor` keeps reporting it as a warning,
which is the honest state of a repo that chose its own shape.

**Persist the decisions.** Per `${CLAUDE_PLUGIN_ROOT}/assets/memory.md`, write the
durable onboarding decisions and their rationale — topology, each member's
`type`, roles and platforms, screen surfaces, stack pins — as `docs/memory/decisions/<date>-<slug>.md`
records (a slug already taken that day takes `-2`, then `-3`; no record is
overwritten), skipping what the docs capture verbatim. **Recall** them before
Step 0 so a re-run builds on what was settled: list the folder's file names and
read the files whose slug or title matches the onboarding at hand, newest first,
at most ten.
