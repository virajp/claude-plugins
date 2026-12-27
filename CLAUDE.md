<!-- Shared with bootstrap: repo/tools/claude/files/CLAUDE.md.merge.toml. -->
<!-- A change in this file stays. A removed bootstrap item comes back at the next -->
<!-- sync, unless .config/bootstrap/tools.toml has an override for it. -->
<!-- bootstrap:start - the next sync writes this part again, and a change in it is lost -->

**Tasks**

- Run a task with `mise run <task>`, and list the tasks with `mise tasks`.
- The aggregate tasks are `setup`, `setup:deps`, `setup:secrets`, `code`,
  `code:format`, `code:check`, `code:lint`, `code:sec`, `code:precommit`,
  `test`, `test:e2e` and `test:golden`.
- A part of an aggregate has a number prefix for its run order, for example
  `code:lint:NN-<name>` or `setup:deps:NN-<name>`.
- To add a tool, run `bootstrap add tool <tool>`. Do not run a bare
  `mise use`, and do not edit a synced file (a file with the
  `Synced from bootstrap` header) by hand.
- Prefix each tool call with `mise x --`, for example `mise x -- dprint check`.
- An own task is a Python uv script below `.config/mise/tasks/` that imports
  `helpers` from `_scripts/`.

**Dependencies**

- Install the dependencies with `mise run setup`, and upgrade them with
  `mise run setup --upgrade`. Do not run the package manager directly.
- Write a range in the manifest. The lockfile holds the exact version.
- Ask the user before you add a dependency: name it and what it is for.
- For a merge conflict in a lockfile, take one side, then install again with
  `mise run setup`.
- mise run setup installs from the lockfile and fails when it does not agree
  with its package.json; after an edit of a package.json, run mise run setup
  --upgrade, which writes the lockfile inside the ranges and never edits a
  range, and commit both files.
- pnpm 11 ignores onlyBuiltDependencies and its related keys; allow a build with
  an allowBuilds entry in pnpm-workspace.yaml, and never weaken strictDepBuilds
  or minimumReleaseAge.
- Python comes from mise: never run uv python install and never pin a Python
  version in uv; use uv sync --locked through mise run setup, never --frozen by
  hand.

**Gates**

- `code:check:50-pyrefly`: pyrefly checks the types of the Python files, in a
  repository with a `pyproject.toml`.
- `code:check:80-tsc`: tsc --noEmit checks the types of each folder with a
  tsconfig.json.
- `code:format:05-dprint`: dprint checks the format of each file type that
  `dprint.jsonc` configures.
- `code:lint:05-linter`: the house linter (`@virajp.dev/linter`) lints the
  TypeScript, JavaScript, JSON, YAML, TOML, Markdown, CSS, HTML and Astro files.
- `code:lint:06-shellcheck`: ShellCheck finds the problems of severity warning
  or higher in the shell scripts.
- `code:lint:07-pinact`: each GitHub Action of a workflow or an `action.yml`
  must be pinned to a commit SHA; `mise run setup --upgrade` pins and upgrades
  them.
- `code:lint:60-bootstrap`: bootstrap check validates the values in
  `.config/bootstrap/`.
- `code:lint:70-ruff`: ruff lints the Python files, in a repository with a
  `pyproject.toml`.
- `code:lint:90-uv`: each `uv.lock` must agree with its `pyproject.toml`.
- `code:lint:91-node`: each pnpm or aube lockfile must agree with its
  package.json; mise run setup --upgrade writes it.
- `code:sec:10-gitleaks`: gitleaks finds secrets in the files and in the staged
  changes; its seed is `.config/gitleaks.toml`: fix the code, not the seed.
- `code:sec:20-grype`: grype finds the known vulnerabilities of the
  dependencies; its seed is `.config/grype.yaml`: fix the code, not the seed.
- `code:sec:30-osv-scanner`: osv-scanner finds the known vulnerabilities of the
  lockfiles and of the container images in the OSV database; its seed is
  `.config/osv-scanner.toml`: fix the code, not the seed.

<!-- bootstrap:end - add own text below this line -->

# CLAUDE.md

## Rules

- ALWAYS ask user before running a release task —
  `release:<project>:production`, `release:installer:ci`, `p:plugins:release`,
  `p:i:release` or `p:site:release` — `--dry-run` alone excepted
- **Docs ship with the change.** Any change to plugin behavior must reconcile
  `readme.md`, this file, and the manual under `site/src/content/docs/` in the
  same commit — stale docs are more harmful than no docs. One exception: when
  one request gives several plans, each earlier plan lists the untrue passages
  in its `docs-owed.md`, and the last plan corrects them

## What This Repo Is

A multi-agent plugin toolkit (`virajp-plugins`) containing `stackgen`, the
principles-driven stack materializer, and `vwf` — a full
Product → Blueprint → Plan → Execute workflow plugin (with post-deploy
verify + production-feedback intake).

The repo also ships a small **installer CLI** (`@virajp.dev/claude-plugins`),
which sequences Claude's own plugin commands and nothing else — see The
installer CLI.

It also ships the **website** (`site/`) — the Astro build of the user manual,
published at `https://claude-plugins.virajp.dev` — see Four projects, four
homes.

### Four projects, four homes

This file is the repo-wide map. Each project carries its own context, rules and
traps, loaded the moment you work in its tree — **look there first**, and put a
project-specific fact there, not here:

| Project            | Context lives in                        | Loads when                         |
| ------------------ | --------------------------------------- | ---------------------------------- |
| `installer/`       | [`installer/CLAUDE.md`][icl]            | Claude reads or edits `installer/` |
| `plugins/vwf/`     | [`.claude/skills/vwf-plugin/`][vwf]     | editing `plugins/vwf/**`           |
| `plugins/stackgen` | [`.claude/skills/stackgen-plugin/`][sg] | editing `plugins/stackgen/**`      |
| `site/`            | [`site/CLAUDE.md`][scl]                 | Claude reads or edits `site/`      |

The two plugin homes are path-scoped skills rather than nested CLAUDE.md files
on purpose: `plugins/<name>/` is the installed shape, so a file there ships to
every user and is scanned by `p:plugins:check`'s prose rules. The installer and
site trees are not shipped (npm publishes `bin/` alone, and the site deploys
only its build output), so their context can sit in place.

### Where the detail lives

Each row below is loaded **on demand** — follow the link when you need more than
the summary here. The `.claude/skills/` rows also auto-apply the moment you edit
the tree they govern; `release` is a slash command; a change to this repo is
planned with `/vwf:plan` (a blueprint slice) or `/vwf:change-plan` (anything
else), each of which **lands the approved folder** on the integration branch
through bootstrap's `git:land:*` tasks together with its row in
`docs/plans/index.json`, the **one plan index**, created once with the Write
tool and validated, every later change made through `plan.mjs set`, `append` or
`remove`, and a folder's waves renumbered by the planner through
`plan.mjs rewave`, after `plan.mjs set` gives each unit moving above wave 1 its
`waits` reason — `/vwf:plan` printing the launch line only once
`/vwf:backlog unplanned` finds nothing left to plan at its priority, else the
next item to plan, and `/vwf:change-plan` always printing it, with the next item
to plan above it when one is left — and run, in a fresh context, by the one
executor, `/vwf:execute <folder>` — or `/vwf:execute next`, which reads that
index
alone, of either kind, and picks the oldest plan whose parents (its `requires`)
are all satisfied, by the date prefix of the folder, then by its name, or
`/vwf:execute all`, which starts one full Claude session for each plan that can
start, all at the same time, the session where you typed it being the parent,
which asks you, passes messages and reports, and runs no plan; each plan session
has its own worktree and lands its own plan, one landing at a time, and when one
stops the others go on and only its descendants wait — which refuses a folder
that is not on that branch, and starts with one script call, `start.mjs`,
that runs its start checks and claims the row `RUNNING` with a commit landed
through the same tasks — never a direct commit — before it cuts a worktree — the
same commit writing the folder's `run`, the worktree and action-log paths — and
marks it `COMPLETE` once the merge lands (archiving the folder there and
re-pointing the row when no gap is open; leaving it live when one is, archived
once you
ask and each open gap has a decision: accepted, or fixed in a new plan) — each
plan folder carries this repo's gate lines in three tiers
(a unit gate before each unit commit, a wave gate after each wave, a plan gate
once at the end, run again at the landing when the update there moved something
or a merge was made by hand), `mise run p:plugins:local` as an after-landing
step, recorded
`run` unasked, and the release levels it derives per
project, which `/vwf:execute` writes to `.config/bootstrap/releases.toml`
through `bootstrap config set` at landing, moving an old `.config/releases.yaml`
there at first sight: it runs the step on a green landing without a prompt
— under `all` the parent runs each distinct step once, when each session of the
run is `landed`, `failed` or `stopped` — bumps no version, releases nothing, and
at run time asks you what the plan missed, and about each gap that still blocks
after three fresh attempts of its review loop, fix it in a direction or accept
it — one question at a time, the recommendation first, the answer recorded in
the folder's `decisions`; a session of `all` whose plan
was recorded not to merge asks there whether to land now; every stop is a report
with its resume command, save a completion write whose push was refused, whose
report gives the push command and the after-landing steps to run by hand. A repo
still on the old markdown plan format (a `docs/plans/index.md`)
is stopped before any change and pointed to `docs/plans/migrate.md`.

| Read                                                         | For                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`.claude/docs/repo-shape.md`][repo]                         | the one authored tree, what the installer writes, the mise tasks, the traps                                                                                                                                                                                                                                                                                   |
| [`.claude/docs/plugins.md`][plug]                            | the full plugin inventory, the native manifest shape, the generated marketplace manifest                                                                                                                                                                                                                                                                      |
| [`.claude/docs/ci-and-releases.md`][ci]                      | the mise environments, the branch model, the three tag families, the workflows, the rituals                                                                                                                                                                                                                                                                   |
| [`.claude/docs/dev-marketplace.md`][dev]                     | running the plugins you are editing — setup, the refresh loop, and why `update` is not it                                                                                                                                                                                                                                                                     |
| [`installer/CLAUDE.md`][icl]                                 | the installer — flags, the read-only receipt path, the interactive uninstall, testing                                                                                                                                                                                                                                                                         |
| [`site/CLAUDE.md`][scl]                                      | the website — the tree, the link rule, the gate, the release model, the design source, traps                                                                                                                                                                                                                                                                  |
| [`.claude/skills/vwf-plugin/`][vwf]                          | vwf's own shape — skills, agents, assets, hooks, adding a skill, the docs tree it maintains                                                                                                                                                                                                                                                                   |
| [`.claude/skills/stackgen-plugin/`][sg]                      | stackgen's own shape — the dispatch rule, packs and bundles, where output lands, consent                                                                                                                                                                                                                                                                      |
| [`.claude/skills/plugin-authoring/`][auth]                   | the fifteen checker rules, the invocation frontmatter, the plugin-root trap, dprint exclusions                                                                                                                                                                                                                                                                |
| [`.claude/skills/skill-kit/`][kit]                           | the standard for every skill — archetypes, the lint, the scaffold, and the rule ledger that proves a rewrite keeps every rule                                                                                                                                                                                                                                 |
| [`.claude/skills/release/`][rel]                             | the release ritual, the note format, the CI facts that make a failed publish legible                                                                                                                                                                                                                                                                          |
| [`site/src/content/docs/plugins/vwf.md#vwfchange-plan`][chg] | planning a change to this repo with the ad-hoc planner — the interview, the folder; running it is [`/vwf:execute`][chge] — waves, the gate, after-landing steps; the how-to is [`how-to/operate/ad-hoc-change.md`][chgh]. A blueprint slice is the guarded planner, [`#vwfplan`][pln], run by the same [`#vwfexecute`][exe] — the same folder shape and index |

[repo]: .claude/docs/repo-shape.md
[plug]: .claude/docs/plugins.md
[ci]: .claude/docs/ci-and-releases.md
[dev]: .claude/docs/dev-marketplace.md
[icl]: installer/CLAUDE.md
[scl]: site/CLAUDE.md
[vwf]: .claude/skills/vwf-plugin/SKILL.md
[sg]: .claude/skills/stackgen-plugin/SKILL.md
[auth]: .claude/skills/plugin-authoring/SKILL.md
[kit]: .claude/skills/skill-kit/SKILL.md
[rel]: .claude/skills/release/SKILL.md
[chg]: site/src/content/docs/plugins/vwf.md#vwfchange-plan
[chge]: site/src/content/docs/plugins/vwf.md#vwfexecute
[chgh]: site/src/content/docs/how-to/operate/ad-hoc-change.md
[pln]: site/src/content/docs/plugins/vwf.md#vwfplan
[exe]: site/src/content/docs/plugins/vwf.md#vwfexecute

The user-facing docs are a different tree and a different audience: `readme.md`,
and `site/src/content/docs/{installer,plugins,how-to}/`, published as the
website at `https://claude-plugins.virajp.dev`.

### One authored tree

Plugins are **authored natively for Claude Code**, once, and installed by
Claude's own plugin commands. What you edit is exactly what a user gets:

```text
plugins/<plugin>/          the authored source, and the installed shape
  .claude-plugin/plugin.json   the manifest
  skills/ agents/ hooks/ assets/ stacks/ vendor/ types/
  ↓  scripts/src/marketplace.ts
.claude-plugin/marketplace.json    generated at the repo root, committed
.dev-marketplace/                  generated too — the authoring machine's, gitignored

installer/src/**                 installer source (TypeScript)
  ↓  tsup
bin/installer.mjs          gitignored build output — the published entrypoint
scripts/src/**             repo tooling: the generator and the checker
sunset/**                  the retired @askviraj/ai-plugins stub — standalone, never built, published by hand once
site/**                    the website (Astro) — src/content/docs/ is the user manual
  ↓  astro build + pagefind
site/dist/                 gitignored build output — deployed on a site-v* tag
```

**Two files are generated**, both projections of the same 2 plugin manifests and
differing in exactly one field per entry — `source`:

| File                                               | Is                                                                                                                                                                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.claude-plugin/marketplace.json`                  | **published** — what users read from `main`. `git-subdir` at a per-plugin tag, so a merge ships nothing until `p:plugins:release` cuts it                                                                           |
| `.dev-marketplace/.claude-plugin/marketplace.json` | **local authoring only**, gitignored and never published. Repo-relative sources into `.dev-marketplace/plugins/`, the staged copies `p:plugins:local` writes under `X.Y.Z+N`, so this machine runs the working tree |

The dev marketplace is what lets the toolkit be **used before it is published**
— without it, the author runs the last release and a plugin edited today reaches
nobody, including them. Both declare the **same marketplace `name`**, which is
load-bearing: a plugin's `dependencies` edge names its marketplace by name, so
vwf installed from a differently-named one would send its `stackgen` edge back
to the tagged marketplace and fail on a tag that does not exist yet. A machine
registers one or the other, never both. Setup and the refresh loop are
[`.claude/docs/dev-marketplace.md`](.claude/docs/dev-marketplace.md).

Note the three neighbours that read confusingly: `.claude-plugin/` is the
published manifest, `.dev-marketplace/` is the local one, and `.claude/` is this
repo's own skills, docs, agents and worktrees. None of them is `plugins/`.

The template layer and the four render trees this replaced, and the receipts the
installer no longer writes, are in [`repo-shape.md`][repo].

### Tasks

Run in `plugins.yml` (never in `release.yml`, which is the installer's and whose
trigger surface must stay untouched, and never in `site.yml`, which is the
website's); the first three also run locally via pre-commit, with marketplace,
inventory and check in that order — freshness before validity:

- **`p:plugins:marketplace`** — generates **both** marketplace manifests from
  the 2 plugin manifests, plus the `.dev-marketplace/plugins/` staging directory
  the dev sources resolve into; **`--check`** fails if the committed file
  differs, or if that path is the retired symlink.
- **`p:plugins:inventory`** — generates `plugins/stackgen/stacks/inventory.md`
  from the stacks tree and the kinds, so no pack, bundle or kind count is ever
  typed by hand; **`--check`** fails if
  the committed file differs. Generation
  itself fails a bundle missing its `tools:` or `packs:` list, still carrying
  the retired `components:`, or whose `packs:` ref is malformed, names no pack,
  or pins a version that pack no longer carries — `@generated` refs name no pack
  by design and are skipped.
- **`p:plugins:check`** — validates the authored tree, fifteen rules, rules 8
  and 15 retired and the rest keeping their numbers: the manifest (rule 1
  refuses a version with a 13 or 17 component), a pack's `config/` payload —
  under `.config/` only `p/_project/` tasks, each a Python uv script
  `<name>.py`,
  mode 755, with the `#!/usr/bin/env -S uv run --script` shebang, no test task,
  no `templates/` folder, no `tools/` directory in a plugin, since tool
  knowledge is bootstrap's, no retired key in a `pack.yaml` (`tool-config:`,
  `machine_env:`, `values:`, `conditional:`,
  `user_mcp_servers:`, `languages:`, `lsp_servers:`, `package_manager:`,
  `lockfile:`, `harness:`), since the toolchain is bootstrap's and the user
  installs every MCP server (rule 11), no plugin-relative citation in anything
  that lands (rule 13), each bundle's `tools:` in bootstrap's snapshot and its
  `packs:` refs under `stacks/`, and one `default: true` bundle per axis per
  platform (rule 14), a skill's node script shebanged, executable and
  dependency-free (rule
  16),
  and no bare `mise use` anywhere a plugin ships — a tool is added with
  `bootstrap add tool` (rule 17). Each rule in full is
  the [`plugin-authoring`][auth] skill's `references/checks.md`.
- **`p:releases:test`** — table-tests `.config/mise/tasks/_scripts/local.py`:
  the version guard and its 13/17 skip, the manifest floor and the
  `releases.toml` levels. In `plugins.yml`, not in pre-commit.
- **`vitest run`** — the `scripts/` and `installer/` suites.
- **`tsc --noEmit`** per TypeScript project — `installer/` and `scripts/`.
- **`p:site:check`** — the website's gate: `astro check`, `p:site:build` (Astro
  plus the pagefind index), then the link checker over `site/dist/**/*.html` and
  the markdown mirror it also emits (`dist/**/*.md`, `llms.txt`,
  `llms-full.txt`, plus each page's markdown alternate link). Runs in
  `site.yml`, not `plugins.yml`, and not in pre-commit. Beside it:
  **`p:site:dev`**, **`p:site:build`**, **`p:site:icons`** (rasterizes the
  committed favicon set, by hand when the mark changes) and
  **`p:site:release`**, which bumps, merges and tags — see CI & Releases.

**`p:plugins:bootstrap-tools`** runs `node scripts/src/bootstrap-tools.ts`,
which writes the committed snapshot `scripts/src/bootstrap-tools.json` of every
tool `bootstrap catalog --json` supports; **`--check`** fails when it is stale.
Rule 14 reads the snapshot, so the checker never calls bootstrap. The task and
its pre-commit hook running `--check` are added by hand to this repo's
`.config/`.

Beside them the local gate runs **tool-neutral hooks** — `format`, `lint` and
`sec` among them — each of which calls a mise task rather than a tool. Those
hooks, the `setup:*` and `code:*` tasks and their configs are
[bootstrap](https://github.com/virajp/bootstrap)'s, synced into this repo like
any
other. No plugin uses graphify or mempalace any more.

What each rule asserts, and what the checker deliberately no longer checks, is
in [`repo-shape.md`][repo].

### Traps worth knowing

- **Only the published manifest is committed.** `.dev-marketplace/`, `bin/`,
  `site/dist/`, `site/.astro/` and the per-package `dist/` are gitignored. The
  published manifest is meant to be diffed in review; a bundle diff is noise,
  and a second committed file declaring the marketplace name `virajp-plugins` is
  a footgun on the branch users read. So `p:plugins:marketplace --check` reports
  an **absent** dev manifest as not applicable — the normal state in CI and in a
  fresh clone — and a **present but stale** one as a failure.
- **`claude plugin marketplace add` needs a path that looks like one.**
  `add .dev-marketplace` is rejected with *"Invalid marketplace source format"*;
  `add ./.dev-marketplace` works. The leading `./` is not optional.
- `CLAUDE.md`, `installer/CLAUDE.md`, `site/CLAUDE.md` and `readme.md` **are**
  dprint-formatted, so widening one table cell re-pads every row.
  `plugins/**/*.md` is **not** formatted — match the surrounding fold width by
  hand. A path that no gate may examine goes in `code_files.excludes` of
  `[tools.mise]` in `.config/bootstrap/tools.toml`, and one for a single group
  in `code_files.<group>.excludes`: the gates run the linter with `--no-ignore`,
  so an `ignores` list in `.config/linter.yaml` does nothing. `site/` is out of
  `code:check` that way: `astro check` of `p:site:check` is its type gate.
- **`plugins/*/stacks/*/*/config/` is excluded whole, and the reason is not
  style.** That tree is **payload**: it is copied byte-for-byte into a target
  repo, where the dprint config bootstrap syncs there formats it. Format a
  payload file here under a different config and a freshly shaped repo fails its
  own first hook run on a file nobody touched. The exclusion is on the
  **directory**, so a new payload file type cannot silently re-acquire the
  defect. When a payload file needs formatting, run bootstrap's config over it,
  never this repo's overrides.
- The authoring traps — strict-YAML frontmatter dropping a skill silently, the
  dprint exclusion, and `${CLAUDE_PLUGIN_ROOT}` naming only its own plugin — are
  in `.claude/skills/plugin-authoring/`.

## Plugins

Two plugins ship. Each row's linked home is authoritative; the cells are an
index.

| Plugin     | Is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vwf`      | The flagship: the Product → Blueprint → Plan → Execute workflow, its subagents, `init` (the repo-shape orchestrator, reached through `/vwf:setup`), the two planners `plan` and `change-plan`, one executor `execute`, writing and running one plan folder shape, the `docs/memory/` file store, the `/vwf:execute` action log (five command hooks and one append-only JSONL file per plan under `~/Library/Caches/vwf/`), and the `/vwf:execute` progress pane (a TypeScript hooks module, `/vwf-monitor`). Ships **no** MCP server: the user installs any MCP server, and the agent asks for it. Ships no git workflow either: it calls the user-level `git-workflow` skill of bootstrap when the session has it, else follows its `assets/git-rules.md`, and both run bootstrap's `git:*` tasks. Names **no** technology. Depends on `stackgen` alone. → [`vwf-plugin`][vwf]                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `stackgen` | The principles-driven stack materializer — bundles naming bootstrap `tools:` and knowledge `packs:`, shipped packs for the covered path — framework, cloud, datastore and stylesheet knowledge; the rules for a tool are bootstrap's tool skills, whose paths the template entry lists under `## Tool conventions` — a generator for the uncovered tail that researches with Context7 first when Context7 is installed, else the official documentation and the package registries, and never halts on or asks for Context7. It writes nothing outside the repo and installs no server: LSP servers are bootstrap's, and a pack that needs an MCP server names it in its `conventions.md`, and the user installs it. Every universal file a repo runs — the mise config and task library, the gates, the hooks, git, the editor settings — is [bootstrap](https://github.com/virajp/bootstrap)'s, and a repo's values are its `.config/bootstrap/` folder, reached only through the bootstrap CLI and its JSON contract (bootstrap 7.0.0 or newer). A pack ships no toolchain: its tool pins, gates and generic tasks are bootstrap's, which the materializer finds with `bootstrap catalog` and adds with `bootstrap add tool`, a plugin a pack names written to the `claude` tool's values with `bootstrap config set` and installed by `setup:ai`; a pack's `config/` payload is its `p/_project/` tasks, a test task being a bootstrap tool's part. `/vwf:init` drives `bootstrap migrate` and writes its own hygiene assets. → [`stackgen-plugin`][sg] |

Full inventory, the native manifest shape, and the generated marketplace
manifest: [`.claude/docs/plugins.md`][plug]. Authoring doctrine that applies to
both — the checker rules, the two mise gates, the hook rules, the traps — is the
[`plugin-authoring`][auth] skill, which auto-applies under `plugins/`.

The workflow runs `setup` → `product` → `architecture` → `blueprint` → `plan`
→ `execute`, with `verify` and `feedback` closing the loop. Design sits outside
the chain: `/vwf:design` builds and syncs the design in Claude Design any time
after `architecture`, and `/vwf:plan` halts a UI flow whose design does not
match its contract.
`init` is **skill-invoked**, reached only from `setup` (Step 0's offer, or
`/vwf:setup reshape`), and shapes the base repo and every member repo on one
consent. **Architecture decides the stack and setup pins it.** **Everything up
to `blueprint` is done in full before planning.** The ad-hoc planner
`change-plan` sits beside that line; both planners write one folder shape into
one plan index, and one executor, `execute`, runs both, each unit's `kind` in
the folder's `index.json` deciding what runs over it. How `init` surveys, asks
and adopts, what it records in `.config/vwf.yaml` — `enforcement.kept_files`
alone; a repo's answers live in its own `.config/bootstrap/` folder, written and
read by the bootstrap CLI — the materialize pass, the ordering gates, the skill
and agent tables, and the dependency reasoning are the [`vwf-plugin`][vwf]
skill.

## The installer CLI

`@virajp.dev/claude-plugins`, run as `pnpx @virajp.dev/claude-plugins …`, does
two things: **plugin installs as a thin wrapper** that sequences Claude's own
marketplace registration and plugin install commands, and **`--uninstall`**. It
never edits Claude's settings itself and writes **no receipt**. `installer/` is
the source; `bin/` is the tsup output, is gitignored, and is what npm publishes.
The statusline is a separate package (`claude-status`), not a plugin and not
installed here.

**It is the one-shot, not a repo's reconcile step.** A repo shaped by
`/vwf:init` keeps its plugins with bootstrap's `setup:ai` task, which is
declarative: it installs what the `claude` tool lists — vwf through the
`virajp-plugins` tool, which `/vwf:init` adds to the base repo — removes the
project plugins it recorded once they leave that list, updates only with
`mise run setup:ai --upgrade` (which `mise run setup --upgrade` passes), and
makes no pnpx call.

Everything else — the flag surface, the legacy-receipt reader, the interactive
uninstall, the GitHub token rule, testing — is [`installer/CLAUDE.md`][icl]; the
user-facing reference is `site/src/content/docs/installer/`, published at
`https://claude-plugins.virajp.dev/installer/`.

## CI & Releases

**`develop` takes the work; `main` is what users read** — Claude resolves the
marketplace against the default branch, so `main` stays default and PRs target
`develop`. `main` is merge-only, enforced by pre-commit locally and a ruleset
remotely. The landing model is **per branch** — `repo.branches.<b>.landing`,
the `[branches.<b>]` table of `.config/bootstrap/repo.toml`, `pr`,
`direct-merge` or `direct-commit`, a missing key reading `direct-merge`; here
`develop` is `direct-commit` and `main` the default. A release task bumps,
commits on `develop`, lands `develop` on `main`
with `git:merge:main`, and only then tags `main` — so `main` stays merge-only.

Every plugin is pinned to its own tag in the marketplace manifest, which is what
decouples **merged** from **released**. Three tag families, all namespaced:

| Tag                    | Releases                     | Triggers                       |
| ---------------------- | ---------------------------- | ------------------------------ |
| `<name>-v<version>`    | one plugin                   | nothing — refs resolve to it   |
| `installer-v<version>` | `@virajp.dev/claude-plugins` | `release.yml` → npm publish    |
| `site-v<version>`      | the website                  | `site.yml` → `wrangler deploy` |

A tracked plugin version is always plain `X.Y.Z` — `p:plugins:check` fails one
carrying build metadata. The `X.Y.Z+N` the authoring machine runs between
releases exists only in the gitignored staged copies `mise run p:plugins:local`
writes, so `claude plugin update` sees each edit without a commit.

**13 and 17 are never issued as a version component** — the two plugin
manifests, the installer, the site, `config_format`, `blueprint_format` alike.
`p:plugins:check` refuses such a manifest; the release tasks **skip past** the
number, computing the target first, stepping the bumped component past a 13 or
17 and printing what they skipped, refusing before they write anything when the
level cannot reach the forbidden component, and refusing a manifest above the
target that carries one. The guard is `forbidden`, `bump`, `next_version` and
`release_target` in `.config/mise/tasks/_scripts/local.py`, this repo's own
Python module beside bootstrap's `helpers.py`, which nothing bootstrap ships may
import; the release-level functions sit beside it — `read_level`,
`raise_level` and `clear_level` — and so does `release()`, the one release flow
of every project. Versions issued before the rule stand, and the `+N` staging
counter is not a component.

**A release is two stages, and only the second reaches anyone else.** Local
first — `mise run p:plugins:local` stages the changed plugins into the dev
marketplace and updates this machine's install, publishing nothing and cutting
no tag, so `/vwf:execute` takes it as the plan's after-landing step — run
without a prompt on a green landing, as the plan records it `run`, and named in
`.config/vwf.yaml`'s `after_landing:` so every landing here runs it — and a
staged plugin loads in the next **restarted** session. Public second — the tags.

**No person and no plan bumps a version by hand**, and a tracked version moves
only at release. A plan records each project's release level, and `/vwf:execute`
raises it at landing in `.config/bootstrap/releases.toml`, which the release
tasks read and clear through `_scripts/local.py` (not `bootstrap config`: the
engine is a macOS binary). Each release is
a `[release.<project>.<kind>]` table of `.config/bootstrap/repo.toml`, and
bootstrap ships its task `release:<project>:<kind>`, which runs the own task
with fixed arguments: `release:vwf:production` and
`release:stackgen:production` run `p:plugins:release --plugin <name>`,
`release:installer:production` runs `p:i:release` (`release:installer:ci` adds
`--ci`), and `release:site:production` runs `p:site:release`;
`release:<plugin>:local` runs `p:plugins:local --plugin <name>`, the local
stage, which publishes nothing. Each release task bumps its project from the
last tag by the recorded level, never below the manifest, clears its own key,
makes one commit `ops: release <tag>` on `develop`, lands it on `main` and tags
`main`. **Ask the user before running a
`release:<project>:production` task, `release:installer:ci`,
`p:plugins:release`, `p:i:release` or `p:site:release`** — always; no plan
carries a release step.

The mise environment split, the three workflows, the supply-chain settings and
the one-time npm setup are [`.claude/docs/ci-and-releases.md`][ci]. The release
ritual itself is the [`release`][rel] skill — run `/release`.

## Hooks

What ships as a plugin hook today is vwf's only — the five `/vwf:execute`
action-log hooks (`PreToolUse`, `PostToolUse`, `SubagentStart`, `SubagentStop`
and `SessionEnd`, each running `hooks/action-log.sh`, which exits at once unless
a run is logging; on `SessionEnd` it appends `session.end` and deletes the
session's run marker), plus one hooks module, `hooks/monitor/register.tsx`,
listed under `modules` in `hooks/hooks.json`, which draws the `/vwf:execute`
progress pane against the state contract the manifest's `types` key names — and
is the [`vwf-plugin`][vwf] skill's. What the pane shows by itself depends on the
session: the parent of a running `/vwf:execute all` gets Home, what each running
plan does now, then the graph of the plans that are not archived, each with its
state and its open gaps for each
category, and below it the backlog items that wait for a plan; a session that
runs a plan gets the details of that plan; any other session gets no pane until
`/vwf-monitor` or a press on the Monitor button of its row, which is there in
every session: both open Home, as they do once the plan of the session is
complete, and the command also a named plan in any status, of the archive too —
save a plan that runs in another live session: the pane then names that session.
The details give the plan's times from its row, its state and the unit, wave and
stage times from that folder's `index.json` — the copy in the run's worktree,
else the main checkout's; `plan.mjs` stamps every `started` and `ended` as it
sets a status — and from the plan's action log only each unit's agent, the log's
freshness, which tells a live run from a paused one, the last tool call and its
age, the session that started the run, and the open questions — a `question`
event with no later `answer` — which show a run waiting for your answer. The
parent and the session of each plan come from the run file of `all`,
`~/Library/Caches/vwf/<repo>/all.json`. In any git repository its row above the
prompt names the project and the worktree as
[claude-status](https://claude-status.virajp.dev) does, with a port of its logic
in `hooks/monitor/project.ts` that reads claude-status's config files when they
exist — the one place vwf knows that tool's name; beside them it shows the plan
of a plan session or, in the parent, the counts of the plans of its run, and in
every session how many backlog items wait for a plan, for each priority, when
they fit whole. The same counts are in each view of the pane, whose Backlog
button opens the list of the items over that view. The module reads the backlog
from the base repo's GitHub Project with `gh` (`gh repo view`,
`gh project list`, `gh project item-list`), each 10 minutes for all sessions
together, never changes it, writes no file of the repo, and keeps one copy with
the texts in the store of the plugin (`$.store`). The three host rules that bite
any command hook — BSD `sed`, never in `settings.json`, the per-event verdict
shape — and the local gates of a hooks module are the [`plugin-authoring`][auth]
skill's.

## Adding a Plugin

1. Create `plugins/<name>/.claude-plugin/plugin.json` with `name`, `version`
   (what an install pins to; plain `X.Y.Z`, bumped to ship changes) and
   `description`.
2. Run `mise run p:plugins:marketplace` and stage the result.
3. Give it a home: a path-scoped skill under `.claude/skills/<name>-plugin/`,
   and a row in the two tables above.

There is no second place to register it: the marketplace manifest is generated
from the manifests, so step 2 *is* the registration.

## Installation (end-user)

```sh
# The wrapper: registers the marketplace and installs in one run
pnpx @virajp.dev/claude-plugins --all                      # vwf (+ stackgen) at user scope
pnpx @virajp.dev/claude-plugins --project <plugin-name>    # into this repo

# Or Claude's own commands directly — the same thing, unsequenced
claude plugin marketplace add --scope user virajp/claude-plugins
claude plugin install --scope project <plugin-name>@virajp-plugins
```

Available plugin names: `vwf`, `stackgen`. Every one of them is authored here —
no name on this list is re-listed from another repo. (The statusline is not
among them and is not a plugin — it is a separate package,
`brew install virajp/tap/claude-status`.)

Installing `vwf` pulls in its dependency (`stackgen`) automatically from the
same `virajp-plugins` marketplace — no other marketplace needs to be registered.
`mempalace` is not a name here at all — vwf's memory is the `docs/memory/` file
store, and `devtools` is not one either — its toolchain and gate doctrine ships
inside `stackgen`. **A machine that installed `devtools` before it dissolved
must uninstall it by hand** (`claude plugin uninstall devtools`): an update
simply stops listing it as a dependency, leaving it enabled and its stale skills
shadowing the stackgen packs they moved into. The reasoning is
[`dependencies.md`](.claude/skills/vwf-plugin/references/dependencies.md).

**On a repo that has been shaped, the reconcile step is the repo's own.**
`mise run setup:ai` is bootstrap's task. A pack names a plugin of its own in its
`conventions.md`, and the materializer writes it to the `claude` tool's values
with `bootstrap config set`, then runs `mise run setup:ai`, which installs it —
no pack ships a `setup:ai` task. The installer above is the one-shot for a
person; this
is what a checkout re-runs.

Upgrading is `claude plugin marketplace update virajp-plugins` then
`claude plugin update <name>`. The **manifest** is served from this repo's
`main`, which `plugins.yml` validates on every push; each plugin's **content**
comes from the `<name>-v<version>` tag that manifest pins it to. So a merge to
`main` no longer reaches users — only a tag does, which is what
`mise run release:<plugin>:production` cuts. The `marketplace update` step is
what picks up new refs, and it is not optional: without it `plugin update`
re-reads the same pins and finds nothing.

**Nothing is gated at install time**, so the first thing to run afterwards is
`/vwf:doctor` — it is what reports a missing required binary, as a **blocking**
finding. On a repo that has never been shaped, run `/vwf:setup` — its Step 0
offers `init`, which lays down the config layout and the gates the rest of the
workflow assumes — in that repo and every member repo it has — and
`/vwf:setup reshape` runs that pass alone on a product that has drifted.

For **other agents** there is no marketplace and no rendered tree: point the
tool at this repo and ask it to adapt the plugin. `readme.md`'s "Other tools"
section carries the prompts and states plainly what is and is not promised.
