# The Materializer

Read this on a **first pin** — a slug with no
`.claude/stackgen/templates/` entry yet — and for
[removing a component](#removing-a-component). It is the one code path
that writes to a repo, and every write it makes is consent-gated and committed
once.

## Inputs

- The resolved composition — the bundle's `tools:`, and one source per
  pack ref: a pack directory
  (`${CLAUDE_PLUGIN_ROOT}/stacks/<type>/<slug>/`), or the generator's
  output for that component (an in-memory pack in the same shape —
  `pack.yaml` fields including the classification, conventions prose,
  artifacts).
- The tool knowledge those tools call for — entries under
  `${CLAUDE_PLUGIN_ROOT}/tools/<slug>/` ([tool knowledge](#tool-knowledge)).
- The target repo root — the current repo by default, or the repo the
  invocation's `repo: <path>` line names, a path relative to the current
  repo's root. Every write below, and the lockfile, resolve under that
  root: read "the repo" throughout as that repo.
- **The repo's bootstrap tools** — the tools it already selects and the
  projects each links, read with `bootstrap describe --json`. A repo that
  fails the shaped test of `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`
  stops the landing set before anything is written
  ([the bootstrap handoff](bootstrap-handoff.md), step 1).

## Steps

1. **Assemble the landing set** — the whole composition lands as one set,
   structured by the bundle's kind
   (`${CLAUDE_PLUGIN_ROOT}/assets/kinds.md`), each component contributing
   the slice its type owns (`${CLAUDE_PLUGIN_ROOT}/assets/taxonomy.md`),
   closed to the output vocabulary
   (`${CLAUDE_PLUGIN_ROOT}/assets/output-tree.md`):

   - `.claude/stackgen/templates/<slug>.md` — **one entry for the bundle**:
     the payload fields (including `kind`, the `tools:` and the `packs:`
     refs) as frontmatter, the conventions prose of the bundle, of its
     packs and of the tool knowledge it lands as body.
   - `.claude/stackgen/citations/<component-slug>.yaml` — per component:
     the research sources with URLs and fetch dates (generation; a pack
     lists its provenance here).
   - `.claude/skills/<name>/…`, `.claude/agents/<name>.md`,
     `.claude/rules/<name>.md` — copied verbatim from each component's
     source, a tool-knowledge entry among them.
   - `.claude/hooks/<name>.sh` — **shipped scripts only**, a pack's or a
     tool-knowledge entry's (`tools/pnpm/hooks/` is the case); generation
     never emits an executable.
   - **The repo config files a component declares** — each component's
     `config/` tree (`${CLAUDE_PLUGIN_ROOT}/assets/pack-format.md`)
     mirrors the **repo root**, not `.claude/`, so
     `config/.config/mise/tasks/p/_project/deploy.py` lands at
     `<repo>/.config/mise/tasks/p/<id>/deploy.py`, exactly the way `skills/`
     mirrors `.claude/skills/`. It is a **target, not a fifth artifact
     kind**: copied verbatim like every other pack file, but a **tier-2**
     one, so it is presented at its own consent line in step 3 rather
     than riding the file plan
     (`${CLAUDE_PLUGIN_ROOT}/assets/output-tree.md`).

     **Five copy rules inside that tree**, all of them assertions rather
     than preferences:

     - **`config/_<name>/` is never copied.** A leading underscore marks a
       pack-private payload a reader picks from — the licence texts under
       `config/_licenses/` are the case — so copying the directory would
       land every option instead of the one chosen. Skip it silently; it
       is not a landing set member and never appears in the plan.
     - **A `p/_project/` directory is renamed as it is copied.** Where a
       payload carries `.config/mise/tasks/p/_project/`, `_project` is a
       **marked position**, not a task group: rename the directory to the
       registry id of the project this stack is being pinned for,
       slugified per `${CLAUDE_PLUGIN_ROOT}/assets/ids.md` — so
       `p/_project/deploy.py` lands as `p/<id>/deploy.py` and runs as
       `p:<id>:deploy`. This is **not** the skip rule above: that one is
       about a `config/_<name>/` entry at the top of the tier, and this
       directory is nested well below it, so it is copied. An unrenamed
       copy is **inert rather than wrong** — mise ignores a task
       directory whose name starts with an underscore, the same rule that
       keeps `_scripts/` out of `mise tasks` — so forgetting the rename
       costs the task and never publishes one under a name nobody meant.
       The lockfile records the **landed** path, not the authored one.
     - **An old task without the extension is replaced.** A pack's
       `p/_project/` task is a Python uv script `<name>.py`. Where it
       lands `p/<id>/<name>.py` and `.config/mise/tasks/p/<id>/<name>`
       — the same name, no extension — already exists **and the
       lockfile records it**, stackgen's old landing, classify it by hash
       first: a copy that matches its landing hash is shown in the plan
       as **replaced** by the `.py`; one that does not is shown as
       **repo edited, replaced by the `.py`**, on a consent line of its
       own that names the edit. Before removing it, resolve its real
       path: no path segment below the repo root may be a symlink, and
       the file's real path must sit under the real path of the repo's
       `.config/mise/tasks/p/` — else it is refused and reported. On the
       user's consent remove it with plain `rm`, drop its lockfile row
       and record the `.py` path in its place. Leaving it is not
       harmless: mise runs the file without the extension first, so it
       hides the `.py` and the old task keeps running under the name. An
       extension-less file the lockfile does **not** record is the
       repo's own and takes the collision check below: a conflict, named
       and listed in the plan, and nothing is written to that path.
     - **A root path must be on the allowlist.** Only `readme.md`,
       `eslint.config.mjs`, `wrangler.jsonc` and the directory `.github/`
       — never `.github/workflows/` — may land at the repo root
       (`${CLAUDE_PLUGIN_ROOT}/assets/output-tree.md`). That doctrine's
       list is what may **sit** at a shaped root, and its other tiers
       nothing here ever lands: the files bootstrap's sync writes are
       bootstrap's,
       `CONTRIBUTING.md`, `SECURITY.md` and `LICENSE` are `/vwf:init`'s,
       and `CLAUDE.md` is vwf's, so a pack shipping any of them is
       refused like any other unallowlisted path. A language's manifests
       and lockfiles are not on the list at all. Any
       other root path in a `config/` tree is a **pack authoring error**:
       halt the landing set, name the pack and the path, and write nothing.
       This is the materializer's own assertion because a pack author is
       the only one who can fix it and the plan is the last place anyone
       would read it. `readme.md` is on
       the landable tier because a shaped repo has one, not because a pack
       may ship it — no pack may, and `CLAUDE.md` is separately out of
       scope below. `wrangler.jsonc` is on it because the deploy tool that
       reads it discovers its config only at the root, and the three
       Cloudflare deploy packs ship one (`workers-static-assets`,
       `workers-ssr`, `containers`).
     - **A pack ships no pre-commit hook fragment and no gate.** A
       toolchain gate, its config and its `code:lint:NN-<name>` or
       `code:format:NN-<name>` task are bootstrap's, asked for below.
   - **The bootstrap instructions** — the tools the bundle names that the
     repo does not select yet, each checked against
     `bootstrap catalog --json` and sent with `bootstrap add tool`.
     **The procedure is [the bootstrap handoff](bootstrap-handoff.md)**:
     steps 1 to 5 run here, step 6 is a consent line in step 3, and steps
     7 to 9 run in step 4. No pack names a bootstrap tool — the bundle does
     — and stackgen never writes a file in `.config/bootstrap/` itself.
   - The lockfile update — every path above, with its component ref,
     source and content hash, plus the **mode** for a `config/` file, and
     the `bootstrap:` block the handoff records. The
     per-component record is what lets sync act on one component alone,
     and per file it is what makes `config/` precedence auditable: it
     names which component supplied the version that actually landed.
     The hash written here is the landing hash, and no later writer
     re-records it: `/vwf:init` touches no file a pack landed, so a
     differing hash is what `/vwf:doctor`'s Content drift predicate judges.
     The files bootstrap's sync writes have no record here: they are
     bootstrap's.
   - **The required MCP servers** — each component's `conventions.md`
     `## MCP servers` section (`${CLAUDE_PLUGIN_ROOT}/assets/pack-format.md`),
     read line by line and recorded in the lockfile's
     `required_mcp_servers` list, each line's `name`, `purpose` and
     `install` URL with the component as an owner, and `optional: true`
     for a line marked `(optional)`
     (`${CLAUDE_PLUGIN_ROOT}/assets/output-tree.md`). It is a record, not a
     write: nothing installs a server, and no consent line shows it.
     `/vwf:doctor` reads it; a component with no section adds nothing.

   **Composition order, and why a bug in it is silent.** More than one
   component may write into one `config/` tree — `.config/mise/tasks/` is
   the first destination that happens for. Compose by component type in
   the order `app-framework`, then `capability-provider`, then
   `cloud-provider`, then `cloud-service`; a **later component's file
   wins**, and the
   lockfile records per file which one that was. The baseline library
   every pack lands beside is bootstrap's, synced before any pack lands,
   and no pack ships a path a bootstrap tool ships; the deploy
   target sits last, because how a repo ships is the most specific thing
   it pins. The two cloud types joined the order
   on 2026-09-05, when the first cloud pack shipped a `config/` tree
   (`${CLAUDE_PLUGIN_ROOT}/assets/output-tree.md`). Get it backwards and
   nothing errors: a generic `p/<id>/deploy.py` shadowing the deploy
   target's would simply ship the wrong way, in a repo where the task
   still exists and still exits zero.

   **The fence: stackgen writes only what a pack declares in `config/`.**
   Landing a config tree does not make stackgen the owner of a repo's
   configuration. What a pack **may** declare is the repo-specific rest:
   its `p/_project/` tasks and the root files on the allowlist. Gate
   configs, tool pins, generic and test tasks are bootstrap's, and a
   tool-knowledge entry declares no `config/` tree at all.
   What stays outside is enumerated
   (`${CLAUDE_PLUGIN_ROOT}/assets/output-tree.md`): a language manifest, a
   CI workflow, editor settings — the editor is the user's to configure —
   and CLAUDE.md. Charters ratchet: each file the tier absorbs makes the
   argument for the next one easier, which is why the four are restated
   here, where an implementer meets them, and not only where they were
   decided. A pack declaring one of the four is an authoring error, not a
   judgment call — treat it the way a disallowed root path is treated
   above.

   **Never in the set**: CLAUDE.md — that one is vwf's, out of scope
   outright.

   **Server configuration is not in the set either.** A language server is
   bootstrap's, and stackgen registers none. **No MCP
   server is landed anywhere**: the user owns every MCP install, and a
   component that needs one names it in its `## MCP servers` section, which
   the lockfile records (above) and nothing installs.

   **A pin whose pack no longer exists is reported and skipped**, on every
   axis, never an error: a pack ref
   with no `${CLAUDE_PLUGIN_ROOT}/stacks/<type>/<slug>/pack.yaml` lands
   nothing, and the plan names it. Its materialized files stay until
   `/vwf:setup`'s step 26 removes them through
   [`remove:`](#removing-a-component).

2. **Collision check, against the lockfile.** Any target path that exists
   but is **not** in the target repo's own
   `.claude/stackgen/lock.yaml` — never a sibling repo's — is that
   repo's own file: a
   conflict listed for the user to resolve, never a write. So is an
   extension-less `.config/mise/tasks/p/<id>/<name>` the lockfile does
   not record, beside a `p/<id>/<name>.py` target that does not exist
   yet: mise would run it in place of the `.py`. Anything not in the
   lockfile is not stackgen's to touch.

   **A `config/` target is checked by exactly this rule, not a softer
   one.** A repo that already has `.config/mise/tasks/p/<id>/deploy.py` and no
   lockfile entry for it wrote that file itself; it is a conflict, and
   overwriting it would be the one silent write this whole design exists
   to prevent. The tier **merges, never owns**: only paths this repo's
   lockfile recorded are ever rewritten or removed.

3. **The dry-run consent gate.** Present the full landing set as a plan —
   every path, created or conflicting, and (for generation) the reviewer's
   clean verdict beside the **reputation table** — and ask before writing
   anything. The user may deselect artifacts; the template entry itself is
   not deselectable (it is what the pin means). Declined → **nothing is
   written at all**, the caller's pin is left exactly as it was — this
   skill never rewrites a pin, and a decline is not a downgrade — and the
   caller is told the slug is pinned but not materialized. Reporting the
   decline is the caller's, and the repo's unmaterialized state is what
   `/vwf:doctor` reports until a later run lands it.

   **The reputation table is shown whole.** The generator vetted every
   concrete third-party name the component emits through
   `stackgen-reputation` ([the generator](generator.md), step 4); show
   every row, and call each `warn` row out in one line of its own — the
   name, the signal, and its source — so the user consents to a warned
   name knowingly rather than by scrolling past it. **A gate never shows a
   `block` row**: a block halted the component upstream, before anything
   reached this plan, and the user picked the replacement there. A `block`
   row that does reach the gate is a defect in the pipeline to report,
   never a choice to offer — halt and say so.

   **Hook wiring is its own consent line.** A hook script is a file (the
   list above); the `hooks` entry that wires it lives in
   `.claude/settings.json`, and **settings.json is never modified without
   the user's explicit consent** — present the exact entries as a separate,
   individually skippable item. Declined wiring leaves the script landed
   but inert, and the plan says so. A consented edit **merges** into
   settings.json (never rewrites it) and records the added keys under the
   lockfile's `settings_keys`.

   The entries come from the pack's `hooks/hooks.yaml`
   (`${CLAUDE_PLUGIN_ROOT}/assets/pack-format.md`), whose top-level
   `hooks:` map is **settings.json's own hook shape written as YAML** —
   event name → a list of matcher groups, each with its `matcher` and its
   `hooks:` list of `{type, command, …}` entries. Merge it **event by
   event, appending matcher groups**; never replace an event's list, and
   never merge two groups because their matchers match. Record each
   appended group under `settings_keys` as `hooks.<Event>[<matcher>]`, so
   sync and removal can find exactly the group stackgen added and leave
   the user's own groups on the same event alone.

   One spelling in a landed `command` is load-bearing: a script path is
   written **`${CLAUDE_PROJECT_DIR}/.claude/hooks/<name>.sh`**, never
   relative. A relative path resolves against whatever the hook's working
   directory happens to be, and a hook that cannot find its script fails
   the way every hook fault fails — quietly.

   **The `config/` tree is its own consent line too**, the same tier
   (`${CLAUDE_PLUGIN_ROOT}/assets/output-tree.md`). It writes outside
   `.claude/`, into paths the repo's collaborators own and read, so it is
   presented as a separate, individually skippable item listing **every
   target path** — not folded into the file plan above. State the decline
   outcome in the plan, in these terms: **the skills stay landed and the
   tasks are simply absent** — a repo with the deploy doctrine in
   `.claude/skills/` and no `mise run p:<id>:deploy` behind it. Say that at
   the gate, because the failure it prevents is a user discovering it a
   week later as a missing task.

   **The bootstrap instructions are their own consent line too** — step 6
   of [the bootstrap handoff](bootstrap-handoff.md). List each instruction
   as it will be sent, and for each tool the bundle that names it. A delta
   with no instruction shows no line.

4. **Write and commit.** On approval: write the set, then, when the
   bootstrap line was consented, send its instructions — steps 7 to 9 of
   [the bootstrap handoff](bootstrap-handoff.md). A stop that
   bootstrap reports is shown as it is; the files already written
   stay, and the plan names the tools that are absent. Update the
   lockfile, then commit as **one commit**
   via the repo's git workflow (the vwf
   git-workflow skill when present; plain `git add <paths>` + a conventional
   commit otherwise — never `git add -A`). The commit is what makes the
   output repo-owned: collaborators pull files, not a plugin obligation.

   **The commit is made in the target repo, and in no other.** Where that
   repo is a submodule of the caller's base repo, the gitlink the commit
   moves is left **unstaged for the caller** — say so in the return. The
   materializer never commits in two repos: a base-repo commit is the
   caller's own git pass, and making one here would land a gitlink the
   user never saw in a plan.

   **Preserve the mode when writing a `config/` file, and record it.**
   Everything under `.config/mise/tasks/**` lands **executable (755)**.
   The reason is not self-evident and the failure does not read as a
   permission problem: mise runs a task file **directly**, so a file that
   lands 644 is reported as an **unknown task** —
   `mise run p:<id>:deploy` claims the task does not exist while the
   file sits right there. The restore is `mise run init`, which re-marks
   the task library
   executable; say so rather than leaving a user to chmod by hand. The
   mode goes into the file's lockfile entry, so sync writes it back the
   same way.

5. **Return, and point forward.** Re-read the freshly written
   `.claude/stackgen/templates/<slug>.md` and return the payload from it —
   the same read every later fetch performs. Then recommend **`/vwf:setup`**
   as the next step: the repo's CLAUDE.md and workspace wiring are vwf's
   domain, and stackgen never edits them.

## Tool knowledge

A bundle never lists tool knowledge: it follows the tools. Each entry
`${CLAUDE_PLUGIN_ROOT}/tools/<slug>/` holds a `tool.yaml` whose `tools:`
list names bootstrap tools, a `conventions.md`, and optionally `skills/` and
`hooks/`. The landing set takes:

- **every entry whose `tools:` meets a tool this project links** — a tool
  whose `projects` list in `data.tools` of `bootstrap describe --json` names
  the project the pin is for — **or a tool the bundle names**. When
  `describe` lists no project yet, every tool the bundle names counts as
  linked;
- **every entry whose `tools:` is `[]`** — `bash` and `markdown` apply to
  every repo.

An entry lands where a pack's files land: its skills in `.claude/skills/`,
its `hooks/` script in `.claude/hooks/` with its `hooks.yaml` wiring behind
the settings consent line of step 3, and its `conventions.md` folded into the
template entry's body. Each landed file is a lockfile entry with the
component `tool/<slug>` and the source `tool/<slug>@<version>`. An entry
already landed in this repo by another slug is not landed twice: its records
stay with the slug that landed it.

## Removing a component

`remove: <slug>` takes out one materialized slug, on any axis, such as a
component whose pack was removed. It deletes the component with all its records,
in the current repo or the one a `repo:` line names — `/vwf:setup` calls it once
inside each member repo, the way it materializes members, and it takes no repo
argument of its own. `/vwf:setup` is the caller.

**Consent.** A call carrying a `consented` line — `/vwf:setup` passes one into
each call it makes under a consent it already asked, in step 26 — asks nothing,
and step 2 below shows the plan without a question. A call without one asks its
own consent at step 2.

1. **Collect what the lockfile records.** Every `entries` record with this
   `slug:` — the template entry, the skill files, the citations. Every
   `bootstrap:` tool
   [the handoff's removal](bootstrap-handoff.md#removal) selects for this
   slug, and the component's `required_mcp_servers` records. Nothing outside
   the lockfile is ever in the set. The lockfile is committed, so a recorded
   path is not trusted for being recorded: one that is absolute, climbs out
   with `..`, or whose parent directory resolves outside the repo root once
   symlinks are followed is **refused** — never deleted, named in the plan and
   the report, its record dropped with the others at step 4.
2. **One plan, one consent.** Show every path, marking a file whose hash
   differs from its record as edited since landing, and each bootstrap
   instruction as it will be sent. With a `consented` line the plan is shown
   and not asked. Declined → nothing is removed, the caller says so, and
   `/vwf:setup` offers it again on the next run.
3. **Apply.** Delete the recorded files step 1 did not refuse, and send the
   bootstrap instructions. A failed call or a stop bootstrap reports is shown
   as it is, and that tool keeps its record, where sync's bootstrap
   delta finds it.
4. **Update the lockfile and commit.** Drop the entries, the bootstrap records
   and the `required_mcp_servers` records, then commit once, as step 4 of the
   steps above commits. Return one line: **removed**, or **declined**.

## Rules

- **Copy, never reference in place.** The repo owns its copies; the pack
  evolving does not change a repo until `/stackgen:stackgen-sync` shows the
  diff and the user takes it.
- **The lockfile is the ownership boundary** — sync diffs against it, and
  paths outside it are invisible to every stackgen write path.
- **A slug removed takes its bootstrap tools with it** — only the ones
  this handoff added and no other slug needs
  ([the bootstrap handoff](bootstrap-handoff.md#removal)). A pack dropped
  from a composition has its recorded files removed with its lockfile
  entries — and so has a dropped generated component, its `.claude/` skill
  and citations included, and a tool-knowledge entry no remaining tool
  calls for.
- **Two targets, and nothing else.** Inside `.claude/`, nothing lands outside
  the output vocabulary. Outside `.claude/` but inside the repo, there is
  exactly one: the repo config files a component declares in its `config/`
  tree — tier 2, behind its own consent line, and **merging, never owning**,
  so only what the lockfile records is ever rewritten or removed. stackgen
  writes nothing outside the repo. **Server configuration never lands**
  whatever the source ships: an LSP server is bootstrap's, and the user
  installs an MCP server. A repo's `.mcp.json` is never written, and no
  declaration is ever copied out of it.
- **The `config/` tier is what a pack declares, and no more.** The
  toolchain, its gates and their configs are bootstrap's; the
  repo's manifests, its CI workflows, its editor settings and its CLAUDE.md
  are not (`${CLAUDE_PLUGIN_ROOT}/assets/output-tree.md`), and neither is
  any root path off the allowlist.
