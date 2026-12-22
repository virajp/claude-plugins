# The Generated Output

Every artifact stackgen materializes lands **directly in the repo's
`.claude/` tree** — committed, repo-owned, and working for every collaborator
with no plugin installed. There is no intermediate tree and no symlink
wiring: what Claude Code discovers is what the repo owns.

The output vocabulary is **closed to four artifact kinds** plus stackgen's
own bookkeeping and **one more target**, the repo config files a pack declares
(below). stackgen writes nothing outside the repo.

**Server configuration is excluded**: an LSP server is bootstrap's, and
stackgen registers none.

The template payload carries no language facts, no package manager, no
lockfile and no harness: a language's facts, its package manager and its
tasks are bootstrap's, read from the repo through the bootstrap CLI.

**`.mcp.json` is no longer written.** It was a target from Wave D until a
later major retired it.
**No MCP server is materialized anywhere**: the user owns every MCP install. A
pack that needs a server names it in its `conventions.md`'s `## MCP servers`
section (`${CLAUDE_PLUGIN_ROOT}/assets/pack-format.md`), the materializer
records those lines in the lockfile's `required_mcp_servers`, and the
agent asks the user to install a missing one. stackgen no longer touches a
repo's `.mcp.json`, and it never copies a declaration out of that file.

```text
.claude/
├── skills/<name>/SKILL.md     # doctrine with references; auto-discovered
├── agents/<name>.md           # subagents; auto-discovered
├── hooks/<name>.sh            # hook SCRIPTS (pack-sourced only, never generated)
├── rules/<name>.md            # short path-scoped constraints
└── stackgen/                  # bookkeeping — not discovered by Claude Code
    ├── lock.yaml              # the materialization record (below)
    ├── bundles/<slug>.md      # repo bundles, written by the menu's compose: verb
    ├── templates/<slug>.md    # template payloads: frontmatter (incl. the
    │                          #   tools: and packs: composition) + conventions body
    │                          #   + a ## Tool conventions list of paths
    └── citations/<component-slug>.yaml  # per-component research sources with URLs + fetch dates
```

A pack's files land in these places: skills in `skills/`, a hook script in
`hooks/`, its `conventions.md` folded into the template entry's body. No
tool knowledge lands: it is bootstrap's tool skills, which bootstrap's sync
writes. The template entry's body ends with a `## Tool conventions` section
listing the path of each bootstrap-synced
`.claude/skills/<skill>/references/conventions.md` of a tool the project
links or the bundle names — the paths only, never the text, and omitted when
there is none (the stack-template skill's materializer).

**Skills vs rules — one mechanism per content, never both.** Doctrine that
needs references and judgment is a paths-scoped skill; a one-screen
constraint bound to a glob is a rule. The kind definitions
(`${CLAUDE_PLUGIN_ROOT}/assets/kinds.md`) say which each kind uses.

## The second target — repo config files

`.claude/` is the target above, and a repo's own configuration is not part of
it. The toolchain of a repo — tool
pins, gates, gate configs, generic tasks, pre-commit hooks — is bootstrap's,
and stackgen asks bootstrap for it (the stack-template skill's bootstrap
handoff). What is left is the repo-specific part, which a component
genuinely owns, so a pack declares it in a **`config/` tree that mirrors the
repo root** (`${CLAUDE_PLUGIN_ROOT}/assets/pack-format.md`):

```text
stacks/<type>/<slug>/
└── config/              # tree mirrors the repo root
```

`config/.config/mise/tasks/p/_project/deploy.py` lands at
`<repo>/.config/mise/tasks/p/<id>/deploy.py`, the same way `skills/` mirrors
`.claude/skills/`.

**What the tier covers is an allowlist**, and `p:plugins:check` rule 11
refuses any other path — a test task among them: the test tasks are
bootstrap's tool parts.

- **A project task** — `.config/mise/tasks/p/_project/<name>.py`.
  `_project` is a **marked position** the materializer renames to the
  pinned project's id, not a task group. A deploy target ships its deploy
  task there (`cloud-service/workers-static-assets` was the first), and a
  framework pack its own project task (`framework/astro` ships `icons`).
  The position is shared on purpose — a project has one task group, and two
  packs contributing a file each into it is how it fills up — so a pack
  adding one names a task no other pack in the same bundle already ships.
- **A root file on the allowlist below** — a deploy target's root
  `wrangler.jsonc` is the case.
- **`config/_<name>/`** — pack-private payload, never copied.

A task that a pack ships is a Python uv script that imports bootstrap's
`_scripts/helpers.py`, so the repo must have adopted bootstrap before
anything lands.

**The root allowlist** is stackgen's, and the materializer enforces it as
a ceiling. It is the list of what may **sit** at a shaped repo's root —
these entries and only these — and it has four tiers:

- **What a pack may land**: `readme.md`, `eslint.config.mjs`,
  `wrangler.jsonc`, and the directory `.github/` — **excluding
  `.github/workflows/`**. This is the tier `p:plugins:check` enforces over a
  pack's `config/` root.
- **What bootstrap's sync writes** — its own list, read from bootstrap,
  never restated here; `.github/ISSUE_TEMPLATE/` is its github tool's. A
  pack never ships one of those files and adds no line to one.
- **What `/vwf:init` writes from its own assets**: `CONTRIBUTING.md`,
  `SECURITY.md` and `LICENSE`.
- **What sits there because vwf writes it** — **vwf's — no pack lands
  it**: `CLAUDE.md`, fenced out below as `/vwf:setup`'s, with
  `p:plugins:check` refusing a pack that ships one at the root.

A language's manifests and lockfiles are **not** on it: a manifest is
fenced out below, as it always was, and a lockfile is the manifest's
shadow. A `config/` tree landing a root path that is not on this list is a
**pack authoring error**: the materializer refuses it and reports it,
rather than quietly adding one more dotfile to a place the doctrine says is
closed. Everything else a pack configures lives under `.config/`.

**Why `.github/` is at the root**: the forge discovers issue templates, and
the rest of its furniture, only from that directory. `.github/workflows/` is
**refused inside it**: the CI fence below is unchanged, and a pack that may
write a template still may not write a pipeline.

`wrangler.jsonc` joined on 2026-09-05, and it is the same exception
`eslint.config.mjs` already is: a deploy tool that discovers its config only
at the repo root leaves a pack two ways to ship one — the root file, or
`--config` on every invocation any caller might type — and a flag every
caller has to remember is the worse of the two.

Being on that list is a ceiling, never a licence: `readme.md` is on it
because a shaped repo has one, and **no pack may ship it** — it belongs to
`/vwf:readme`. `CLAUDE.md` is on it in the second tier only: it is fenced
out below, it is `/vwf:setup`'s, and `p:plugins:check` refuses a pack that
ships one at the root. The rule reaches `wrangler.jsonc` unchanged:
being on the list makes it landable, not standard, and the three Cloudflare
deploy packs ship one (`workers-static-assets`, `workers-ssr`, `containers`).

The rules mirror the ones the other targets already have:

- **It merges, never owns.** Only the paths this repo's lockfile recorded are
  touched by sync or removal; a landing set colliding with an unlisted path is
  a conflict for the user, not a write.
- **Recorded in the lockfile per file**, with the **component** that supplied
  it — the same grain sync acts at everywhere else, and what makes a tree two
  components both write auditable.
- **Its own consent line**, the same tier `.claude/settings.json`
  gets (tier 2 below). A declined config write leaves the skills
  landed and says the tasks will be absent — never a silent partial landing.
- **Mode is preserved.** `.config/mise/tasks/**` must land executable (755) or
  `mise run <task>` fails as an *unknown task* rather than as a permission
  error. `p:plugins:check` asserts the bit on the authored packs, because an
  invisible exec bit has cleared every other gate in this repo before.

**Composition order, since more than one component may write one tree.**
By component type: `app-framework`, then
`capability-provider`, then `cloud-provider`, then `cloud-service` — a
later component's file wins, and the lockfile records per file which
component supplied the version that landed.

The two ends are what the order is for. The baseline every pack lands
beside — the whole task library, the test tasks and the toolchain — is
bootstrap's, synced before any pack lands. The **deploy target
goes last** because it is the most specific thing a repo pins: a
`cloud-service` pack's `wrangler.jsonc`, and the `p/<id>/deploy` task beside
it, are the answer to how this repo actually ships, and nothing may
overwrite that.

The two cloud types were absent from this order until 2026-09-05, for a
plain reason rather than an oversight: no `cloud-provider` or
`cloud-service` pack shipped a `config/` tree, so there was nothing of
theirs to compose. `cloud-service/workers-static-assets` is the first that
does, and is what put them on it.

**Precedent, and its limit.** A pack may already ship a hook script copied
into a target repo. This generalizes that from `hooks/` to a declared tree,
for this reason: the alternative is that the one
thing which writes a repo's config lives in a plugin that exists for no other
reason.

**The fence, and where it now runs.** The tier was opened on 2026-09-05 for
gate and provider config files, and closed again for them on 2026-10-23, when
bootstrap took the toolchain: a gate's config, a provider's environment and
every generic task are bootstrap's now, and the test tasks followed as
bootstrap's tool parts. What stays is what only the repo's own stack
decides — its project tasks, and a deploy target's root config.

Four things stay **outside** the fence, and they are the whole of it:

1. **`package.json` and every language manifest** — `pyproject.toml`,
   `Cargo.toml`, `pubspec.yaml`, `go.mod`. A manifest is the project's own
   declaration of what it is; a pack that writes one is deciding the
   project's dependencies for it.
2. **CI workflow files.** A pack states which task names CI must run; the
   workflow that runs them is the repo's, and a generated pipeline nobody
   maintains is worse than none.
3. **Editor settings.** A pack never ships `.vscode/` files or any other
   editor configuration. The editor files a shaped repo carries are
   bootstrap's.
4. **`CLAUDE.md`** — vwf's, out of scope outright, as it always was.

**Charters ratchet**, which is why the four are enumerated rather than left
to judgment: each file the tier absorbs makes the argument for the next one
easier, and "gate configs went in, so why not the manifest" is exactly the
argument this list exists to answer. Moving one of the four is a decision on
the record, never an implementer's call.

**The lockfile records what the materializer copied, and the bootstrap
tools and plugins it asked for — never a file bootstrap's sync writes.**
Those files are bootstrap's, kept by its `mise run setup:configs`.
`.config/` holds the repo's own files too, and presence in the tree has
never meant stackgen put it there.

## The two consent tiers

1. **Files in the tree above** land through the materializer's ordinary
   dry-run consent gate — every path listed, nothing written unapproved.
2. **`.claude/settings.json` and a pack's `config/` tree are
   NEVER modified without the
   user's explicit consent, as their own separate lines in the gate.** Hook *scripts* are files
   (tier 1); the settings entry that wires a hook to its event is a
   settings.json edit (tier 2), presented separately and skippable — a
   declined wiring leaves the script landed but inert, and says so. When
   stackgen does edit settings.json it **merges, never owns**: the keys it
   added are recorded in the lockfile so sync and removal touch only those.
   A hooks entry merges **event by event, by appending** — never replacing
   an event's list, and never coalescing two groups whose matchers happen to
   agree, either of which would silently rewrite a hook the user owns. Its
   lockfile spelling is `hooks.<Event>[<matcher>]`, since a hooks entry is
   not a top-level key and removal needs a name for exactly one group.

**CLAUDE.md is vwf's domain.** stackgen never writes it. After a
materialization lands, stackgen recommends `/vwf:setup` as the next step —
that is where the repo's CLAUDE.md and workspace wiring get reconciled.

## The lockfile

`.claude/stackgen/lock.yaml` is what makes ownership real. `.claude/` also
holds the user's own hand-written skills, agents and rules, so nothing may
be inferred from presence in the tree. One record per materialized path,
each carrying the **component** it landed for — the grain sync acts at:

```yaml
entries:
  - path: .claude/skills/gin/SKILL.md
    slug: go-service # the template (bundle) it landed with
    component: framework/gin # the component ref — <type>/<slug> (assets/taxonomy.md)
    source: generated # or pack/<type>/<slug>@<version>
    hash: <content hash — at landing>
  - path: .claude/skills/ux-gate/SKILL.md
    slug: astro-ssg
    component: framework/web-ui # a shipped pack — stacks/<type>/<slug>/
    source: pack/framework/web-ui@<version>
    hash: <content hash — at landing>
  - path: .config/mise/tasks/p/web/deploy # a `config/` tier file — outside .claude/
    slug: cloudflare-workers-static
    component: cloud-service/workers-static-assets # which component's version won, per file
    source: pack/cloud-service/workers-static-assets@<version>
    hash: <content hash — at landing>
    mode: "755" # preserved for .config/mise/tasks/** — mise runs the file itself
bootstrap: # what stackgen asked bootstrap for — absent when it asked for nothing
  tools:
    <tool>: [ <slug>, … ] # a tool this repo did not select before; the bundles that name it
settings_keys: [] # exact settings.json keys stackgen added, with consent — a hooks entry is spelled `hooks.<Event>[<matcher>]`
required_mcp_servers: # each `## MCP servers` line of a landed component's conventions.md — a record; nothing installs it
  - { name: <server name>, purpose: <one line>, install: <official URL>, optional: true, components: [ <component ref>, … ] } # optional: only on a line marked (optional)
```

**Every item records its owners as a list**: a `bootstrap.tools` entry its
slugs, a `required_mcp_servers` line its `components:`, a skill entry its
`component:`. A lockfile with no
`required_mcp_servers` key declares no server; `/stackgen:stackgen-sync` fills
it when it updates a component to a version whose `conventions.md` has a
`## MCP servers` section.

**Lockfiles written earlier** may carry a top-level `mcp_servers` list of
`.mcp.json` keys. Every verb ignores it, and `/vwf:setup`'s step 26 deletes it.
They may also carry a `local_plugin` block and rows of the retired `language`,
`package-manager`, `toolchain-gate`, `design-tool` and `addon` packs, rows of
stackgen's old tool knowledge (`tool/<slug>@<v>`), of the
test task files the packs no longer ship, and a `bootstrap.plugins` block:
`/stackgen:stackgen-sync` converts those once. The sample above shows none of
these.

Rules the lockfile enforces:

- **Sync diffs against the lockfile, mechanically, per component**:
  unchanged / pack moved / repo edited are hash comparisons, not inference,
  and one component's drift never churns the rest of its bundle.
- **Sync drops a retired record whose file is gone.** A recorded path its
  recording component — the `component:` ref — no longer ships, and that is
  absent from the tree, leaves `entries:` with no row in the delta:
  nothing lands and nothing is deleted. The sync report names every
  record it dropped. A path no longer shipped that is still present is
  not this rule's.
- **`hash:` has two writers, and a differing hash means the file changed
  after they ran.** The materializer writes it at landing, and sync rewrites
  it for a component it lands again. `/vwf:init` calls no materializer and
  records no hash.
- **Anything not in the lockfile is not stackgen's** — never diffed, never
  overwritten, never removed. A landing set that collides with an unlisted
  path is a conflict for the user, not a write.
- **Removal removes exactly the listed entries** and
  `settings_keys`, nothing else — the same receipt invariant this repo's
  installer CLI lives by. A recorded path that resolves outside the repo root
  is refused and reported, never deleted: the lockfile is committed, so a path
  is not trusted for being recorded. A tool under `bootstrap:` is
  removed only when no remaining slug names it, through bootstrap's own
  `remove` instruction; one the repo selected itself has no record and is
  never removed.
