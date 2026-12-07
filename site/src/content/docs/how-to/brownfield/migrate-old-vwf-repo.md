---
title: "Catch a repo up after a vwf upgrade"
description: "Bring a repo blueprinted under an earlier vwf format up to the current one with one command and a handful of confirmations."
order: 2
---

You upgraded vwf, and a repo you blueprinted a while ago is still written
against the format that shipped back then. Nothing is broken — the tree is
*correct for the format it was written in*, and wrong only for this one. The
whole job is one command and a handful of confirmations.

The worked example is **Jotter**, a notes app blueprinted several vwf releases
ago: one repo, one project, ungrouped and unnumbered flow folders, entities
written as single files. Its `.config/vwf.yaml` still carries the stamps it was
written under, which is what makes this a migration rather than an onboarding.
At the end Jotter's documentation sits where the current format puts it, that
config carries both current stamps, and the repo has been checked against it.

Mechanics — modes, halt conditions, config keys — live in the
[vwf plugin manual](../../plugins/vwf.md). If you have not run the workflow end
to end, [start a product from an empty repo](../greenfield/single-repo.md) is
the spine this guide re-enters partway through.

## The journey

### 1. The nudge arrives during normal work

You do not go looking for this. vwf installs once at user level, so an upgrade
does not re-run itself per repo — instead each workflow command opens with a
cheap format check, and that is what reaches Jotter. The next `/vwf:plan` there
names the repo's format, the one vwf now ships, and `/vwf:setup` as the way to
reconcile them. (The upgrade itself is
`claude plugin marketplace update virajp-plugins` then
`claude plugin update vwf` — the [installer CLI](../../installer/usage.md) never
updates a plugin it has already installed.)

The nudge is not a halt. The command carries on if the docs it needs are
present, and stops only when the old tree lacks something the current format
introduced. [`/vwf:setup`](../../plugins/vwf.md#vwfsetup)

### 2. Run `/vwf:setup`

```text
/vwf:setup
```

Step 0 reads `.config/vwf.yaml` and compares both of its stamps against the ones
vwf now ships. Jotter's config parses and its stamps are behind, so the mode
resolves directly to `migrate` — once, with nothing later in the run re-deriving
it. [`/vwf:setup`](../../plugins/vwf.md#vwfsetup)

What follows is **state-based reconciliation**: setup diffs the tree against
what the current format *is* — the doc templates, the conformant example bundle,
the authoring bars, the config doctrine — and converges on it, rather than
replaying one step per version between Jotter's stamp and today's. How far
behind Jotter sits therefore does not change the run, and there is no version
history for you to look up.

Most of the diff is mechanical, precisely because an older tree names things
correctly for its own format. Jotter's flat, unnumbered flow folders are the
retired spelling of the grouped and numbered ones; its single-file entity docs
are the retired spelling of a folder holding the prose beside the data model;
the `Serves:` line on each of those entities is the retired spelling of
`Used by:`. Each resolves through vwf's lineage table and lands in the plan as a
move, never as a question. Jotter's `.config/vwf.yaml` still carries the
`memory:` block an older format wrote, and its root a `mempalace.yaml`: the
`config_format` 24 step offers each for removal as one numbered row.

Eleven lineage rows are about recent formats rather than about old spellings,
and they behave differently from each other. `config_format` **30**, the
current one, takes design out of the chain: it removes each
`projects.<name>.design` and `design.flows_rendered`, and every `screens/…`
entry from `blueprint.remaining`, deletes and generates nothing, and leaves
`blueprint.coverage` as it is; `design.projects` and `design.design_system_id`
keep their values, which [`/vwf:design`](../../plugins/vwf.md#vwfdesign) reads
as Claude Design artifact slugs and reports when one does not resolve.
`config_format` **29** retires the addon axis, in the base repo only: for each
`addons:` name it removes the plugin's key from the `claude` tool's
`tools.claude.plugins.project` (`taste-skill` is `taste-skill@taste-skill`; any
other name is reported for you to remove by hand), runs `mise run setup:ai`,
which uninstalls it, and deletes `addons:`. It is one consent row, and none
when `addons:` is empty; declined, the stamp stays at 28 and the next pass
offers it again. `config_format` **28**, with `blueprint_format` **26**, slims
each project's stack to a
decision record and moves each project's folder to bootstrap. Per repo, each
present member before the base, it sets `repo.projects.<name>.folder` from the
registry `path`, runs `bootstrap detect` and, on your yes,
`bootstrap detect --add`, which links each project's language and
package-manager tools, and reports a project no language tool links as a
degraded row with its fix, carrying on. In the base it renames
`backing_template` to `services` and `deploy_template` to `deploy`, removes
`languages`, `package_manager`, `repo.stack.package_manager`,
`repo.stack.tools` and the workspace `harness:` block — a capability is present
when its task exists, so a task the old block recorded under another name is
reported for you to rename — and removes `path` from the registry. The base
runs only once every member has succeeded, and a member not cloned locally
stops the step with its name; declined, the stamp stays at 27 and the next
pass offers it again. `config_format` **27** moves the repo facts — the product
name, the topology, the members
and the deploy environments — out of `.config/vwf.yaml` into bootstrap's
`.config/bootstrap/repo.toml`, read and written through `bootstrap config`. It
sets each value `repo.toml` does not have yet, asks only where `repo.toml` and
`vwf.yaml` differ, one key at a time, and replaces each member's
`.config/vwf-membership.yaml` with bootstrap's `[home]` back-link. It is one row
per repo; declined, the stamp stays at 26 and the next pass offers it again.
`config_format` **26** makes every MCP server yours to install. Its repo part
runs once: it
removes the retired `context7` and `notion` tools and their `addons:` entries,
removes a `claude-design` pin without asking, and deletes every MCP record in
each
stackgen lockfile directly, so none survives. Each accepted part stays; the
stamp stays at 25 until every part is applied, and the next pass offers only
what is left. Its machine part runs on every `/vwf:setup`: when this machine's
`vwf-tools` still holds an MCP server, one consent removes them all and setup
lists them for you to install by hand. `config_format` **25** added the
top-level `addons:` list, written `[]`: `notion` leaves every
`backing_template` and is removed, and no tool joins the list, which
`config_format` 29 retires. It is one numbered row; declined, the stamp stays at
24 and
the next pass offers it again. `config_format` **23** retires the top-level
`answers:` block: a repo's secrets provider is bootstrap's now, the forge is
read live, and the dependency-bot key goes with the bot config it chose. Its
step is applied by `/vwf:setup reshape`, and until then a repo still stamped 22
stays as it is: its `answers:` block is ignored wherever it would have been
read, and `/vwf:doctor` reports 22 against 30. A repo carrying
`.config/stackgen.yaml`, `.config/mise/conf.d/tools.toml`,
`.config/mise/conf.d/env.toml` or a root `.config/mise.dev.toml` that
bootstrap's shaped test refuses is **shaped on the old layout**: setup and
`init` name it, and `/vwf:setup reshape` runs `bootstrap migrate`, which maps
the old keys, then deletes `.config/stackgen.yaml` once the repo reads green.
`config_format` **22** retired the editor axis: vwf no longer ships, asks about
or composes any editor configuration, so the editor answer and the editor-key
record an earlier run wrote are removed with nothing to convert, each per-pack
editor settings file an earlier `init` landed under `.config/` is offered for
delete — one row each, defaulting to delete — and Jotter's `.vscode/` is left
exactly as it is, any block an earlier run composed there included, for you to
keep or edit by hand. `config_format` **21** added the top-level `answers:`
block that 23 retires — the conditional answers a pack's conditional file was
evaluated against. Nothing converted then either: no surface wrote any of them
into the tree before 21. `config_format` **19** added the `stylesheet` axis, so
Jotter's project — which turns out to publish its own API from a browser surface
— gains `stylesheet: unresolved`: nothing is converted, the key is written so
the deferred decision is **visible**, and `/vwf:architecture` elicits it on its
next run. A project declaring neither `site` nor `webapp` takes no key at all.
`blueprint_format` **25** added the per-screen `Metadata` block on
`site`/`webapp` platform files, and that one is **proposed, never auto-filled**:
setup offers one block per Screens row — the title taken from the Screen cell,
an empty description, `index: yes` for a `site` and `no` for a `webapp`,
`image: default` — and you fill in what the pages actually say.

### 3. Confirm the spellings that fan out

A few retired names map to more than one current name, and vwf picks none of
them silently. It reads the directory for evidence, proposes the mapping that
evidence supports while quoting it, and confirms by MCQ — one decision per
round.

Jotter hits two:

- Its one project is typed `web`, which today could be a content site or a UI
  that publishes its own API. setup quotes the API contract the project already
  ships, proposes the latter, and Jotter confirms.
- Its config names a `test` environment, and the current vocabulary has no
  single partner for that word. setup proposes rather than rewrites; Jotter
  answers `staging`.

### 4. Approve the plan, then let the spine run

Everything above arrives as one dry-run plan — every file created, moved and
updated — and nothing is written until you approve it. Jotter approves. setup
works in its own worktree, moves with `git mv` so history survives, never
deletes, and merges rather than overwrites.

Then the shared spine runs in an order that is itself the point: validate the
reconciled bundle, write `.config/vwf.yaml` with both current stamps, run
[`/vwf:doctor`](../../plugins/vwf.md#commands) against the config just written,
then commit behind one approval gate. A stamp written before the validation
would describe a tree nobody checked. Jotter's doctor run comes back with
nothing blocking, so the run commits. It ends by printing the chain forward, and
starts none of it. [`/vwf:setup`](../../plugins/vwf.md#vwfsetup)

Jotter now has its documentation under `docs/blueprint/` in the current shape,
both stamps current in `.config/vwf.yaml`, and one commit recording the whole
reconciliation.

### 5. If it stops partway, run it again

There is no resume flag and no progress key: re-running setup **is** the resume
mechanism. Step 0 re-resolves the mode from what is on disk, so an interrupted
Jotter picks up what is left and produces a smaller plan, and a finished one
resolves to `current`, reports both stamps, and exits.

## Decision points

There are almost none, and that is the feature. A migration you have to research
is a migration people postpone, so vwf reconciles against the current format
itself rather than asking you to reason about the distance from yours. What is
genuinely yours to answer is below.

### The spellings that fan out

An old name with exactly one current spelling is a rename, and setup applies it.
An old name with several is put to you with the evidence quoted, because the
wrong answer here can be invisible forever — a project typed to the wrong role
still behaves identically today and misroutes every slice planned against it
later. Answer these from the code, not from what the directory used to be
called.

### The consent gate

The dry-run plan covers every write, and it is the one that matters; one lighter
approval follows it — the summary before the commit. Read the moves rather than
skimming them: a move is where an old tree's shape becomes the current one, and
it is also the only place a link you care about can change. Nothing structural
is hiding in there — setup writes and moves documentation and config, and never
a source file.

That last rule has a consequence worth expecting: a repo whose code sits
somewhere the current topology would not put it ends the run as a written
recommendation, not a change. Acting on it is a separate, later decision of
yours. [Structure](../../plugins/vwf.md#structure)

## When things halt

Each of these is a genuine stop, and each is explained where it is enforced.

- **An unparseable `.config/vwf.yaml` halts Step 0**, with the parse error
  verbatim; it is never onboarded over, since it records decisions nothing else
  does. [`/vwf:setup`](../../plugins/vwf.md#vwfsetup)
- **A blocking `/vwf:doctor` finding halts the run and reverts the stamp**, so
  no stamped-but-unrunnable config survives.
  [`/vwf:setup`](../../plugins/vwf.md#vwfsetup)
- **Leftovers of retired tools are drift, never blocking.** A declined removal
  row, or a graphify or mempalace file a tool install left, is reported by
  `/vwf:doctor` with its remedy, and the stamp still moves to 24.
  [`/vwf:setup`](../../plugins/vwf.md#vwfsetup)
- **A stack pin no installed plugin defines is blocking** — the likeliest reason
  an old repo halts here, since free-text pins have been retired. A project no
  bootstrap language tool links is not: setup and `/vwf:doctor` report it as a
  degraded row with its fix, and the run carries on.
  [Stack templates](../../plugins/vwf.md#stack-templates)
- **A pin whose template was never landed is blocking too**, reported as
  *pinned, not materialized* — the state an
  old repo is in when its pins predate materialization altogether. Setup's
  [materialize pass](../../plugins/vwf.md#the-materialize-pass) offers the
  landing in the same run; declining it is what leaves the block standing.
- **A workflow command halts before you ever reach setup** when the operation
  needs an artifact the old format lacks — a blueprint sweep reaching a flow
  with screens and no design system is the common one.
  [`/vwf:blueprint`](../../plugins/vwf.md#vwfblueprint)
