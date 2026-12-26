# The plugins, their structure, and the marketplace manifest

The inventory of what ships, the native manifest shape every plugin has, and the
one generated file at the repo root. Linked from [`CLAUDE.md`](../../CLAUDE.md).
The authoring doctrine itself is the `plugin-authoring` skill, which
auto-applies under `plugins/`.

## Plugins

| Plugin     | Source             | What it provides                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `vwf`      | `plugins/vwf`      | Skills (slash-invocable workflow skills + auto-applying doctrine skills, incl. the guarded planner `plan`, the ad-hoc planner `change-plan` beside the chain, and the one executor `execute` — both planners writing one plan folder shape, every structured fact in the folder's `index.json` and queued in one plan index, `docs/plans/index.json`, both read and written by `plan-management`'s `plan.mjs`, which `execute` runs by each unit's `kind`, taking a folder, `next`, or `all`, which starts one full Claude session for each plan that can start, all at the same time, from the session where the user typed it, the parent, which runs no plan — the absorbed `documentation-standards` + `readme` and the vendored `karpathy-guidelines`), subagents, the `docs/memory/` file store, the five `/vwf:execute` action-log hooks plus the `/vwf:execute` progress pane — a TypeScript hooks module, `hooks/monitor/register.tsx`, listed under `modules` in `hooks/hooks.json`, with its state contract in `types/index.d.ts` named by the manifest's `types` key; the parent of `/vwf:execute all` gets the graph of all plans, a session that runs a plan gets the details of that plan, and each other session gets no plan; the row above the prompt has the project and the worktree in each session, and the counts of the backlog items that wait for a plan, which the pane also lists; it reads the rows of `docs/plans/index.json`, the state and every unit, wave and stage time from each folder's `index.json` (the copy at `run.worktree`, else the main checkout's; `plan.mjs` stamps the times), from a replay of the log at `run.log` only each unit's agent, the log's freshness, the last tool call and its age, the session that started the run and the open questions, the parent and the sessions from the run file `~/Library/Caches/vwf/<repo>/all.json`, and the backlog from the base repo's GitHub Project with `gh`, with one copy for all sessions in the store of the plugin — and **no** MCP server: the user installs any MCP server, and the agent asks for it. Names **no** technology: no stack templates, no language list |
| `stackgen` | `plugins/stackgen` | The **principles-driven stack materializer** — implements the vwf stack-adapter contract over bundles that name bootstrap `tools:` and knowledge `packs:` — framework, cloud, datastore and stylesheet knowledge; the rules for a tool are bootstrap's tool skills, whose paths the template entry lists — and a per-pack dispatch rule (a component a shipped pack covers is copied verbatim; an uncovered one is generated behind the `stackgen-skill-reviewer` gate, every concrete third-party name it emits vetted first by `stackgen-reputation` — `pass`, `warn` or `block` from public read APIs, a `block` halting the component until the user names a replacement; the same skill is user-invocable as `/stackgen:stackgen-reputation <ecosystem>:<name> …`), landing in the repo's committed `.claude/` tree plus one consent-gated target beside it, a pack's `config/` tree. It writes nothing outside the repo and installs no server: LSP servers are bootstrap's, and a pack that needs an MCP server names it in a `## MCP servers` section of its `conventions.md`, and the user installs it. The only stack plugin. Every universal file a repo runs is [bootstrap](https://github.com/virajp/bootstrap)'s, and a pack ships no toolchain: its tool pins, gates and generic tasks are bootstrap's, which the materializer finds with `bootstrap catalog` and adds with `bootstrap add tool`, a plugin a pack names written to the `claude` tool's values with `bootstrap config set` and installed by `setup:ai`; a pack's `config/` payload is its `p/_project/` tasks and allowlisted root files, a test task being a bootstrap tool's part. Its shape, the consent tiers, the pack rules and the inventory pointers are the `stackgen-plugin` skill, which auto-applies under `plugins/stackgen/`                                                                                                                                                                                                                                                                                                                                                       |

## Plugin Structure

Every plugin is a directory under `plugins/` with a `.claude-plugin/plugin.json`
— Claude Code's native manifest. Minimal form:

```json
{
  "$schema": "https://www.schemastore.org/claude-code-plugin-manifest.json",
  "name": "<plugin-name>",
  "version": "0.1.0",
  "description": "<one line>"
}
```

The `$schema` line is what gives an editor the field list, and that schema is
authoritative for the shape — there is no zod copy of it in this repo any more.

A manifest declares **no install-time eligibility at all** — no scope, no opt-in
flag, and no `requires`. Scope is whichever `--scope` the user passes to
`claude plugin install`; there is no default set to be in or out of. `requires`
was a hard install gate the retired CLI enforced over the dependency-expanded
set; a missing binary now surfaces as a **blocking** finding of the start
checks (`checks.mjs`, which `/vwf:doctor` reports too) instead, which is the
trade taken on the grounds that those checks already halt `setup` and
`execute` on it.

Skills, agents, and hooks are **auto-discovered by directory convention** and
are never listed in the manifest:

- `skills/<name>/SKILL.md` → skills. This repo has **no `commands/` dirs**:
  former commands are skills, so one artifact serves both invocation paths.
- `agents/<name>.md` → subagents
- `hooks/hooks.json` → hooks, with their scripts beside them, and a `modules`
  list naming a plugin's hooks modules (vwf's progress pane)

Optional manifest blocks: `lspServers`, `dependencies`, `author`,
`repository`, `keywords`, and `types` — the state contract a hooks module
declares. No `mcpServers`: a plugin declares no MCP server, and the checker
refuses the key.

> Field by field, including the cross-marketplace dependency rules:
> `.claude/skills/plugin-authoring/references/structure.md`.

### The marketplace manifest

One file, `.claude-plugin/marketplace.json`, at the repo **root** — generated by
`p:plugins:marketplace` from the 2 plugin manifests. Root rather than under
`plugins/`, because that is where Claude looks when this repo is added.

There is a **second** manifest,
`.dev-marketplace/.claude-plugin/marketplace.json`, generated in the same run
from the same 2 manifests. It is the authoring machine's and is never published;
everything below describes the published one unless it says otherwise. The two
differ in exactly one field per entry — `source` — and the dev form is a
repo-relative `./plugins/<name>` into the `.dev-marketplace/plugins/` staging
directory `p:plugins:local` fills. Why that shape is forced, and the loop for
using it, are [`repo-shape.md`](repo-shape.md) and
[`dev-marketplace.md`](dev-marketplace.md).

Every `source` is a **`git-subdir` fetch pinned to a per-plugin tag**, not the
`./plugins/<name>` path form it used to be:

```json
{
  "source": "git-subdir",
  "url": "https://github.com/virajp/claude-plugins.git",
  "path": "plugins/vwf",
  "ref": "vwf-vX.Y.Z"
}
```

That is what decouples **merged** from **released** — see The branch model
below. A relative source resolves against the marketplace root, so it always
served whatever the default branch held and no change could be kept back.

**The ref is derived, not authored**: `<name>-v<version>`, read off each
manifest's `version`. So the generator stays a pure function of the 2 manifests
— no git, no network, `--check` works offline and in a fresh clone. That purity
is why no `sha` is emitted alongside the ref, unlike the official marketplace;
resolving a tag to a commit is exactly the impurity avoided. The cost is that a
ref can name a tag that does not exist yet, which `plugins.yml` asserts against
on `main` only.

Do not edit it by hand; `p:plugins:marketplace --check` will fail, in pre-commit
and in CI. Because it is derived from the manifests, a plugin cannot be
unregistered, orphaned, or disagree with its own entry — which is the drift the
old `plugin.json`-plus-hand-written-entry pair existed to create.

One trap rides on it, verified against the real tool and silent when wrong:
**every entry must state its own `version`** — omitting it does not leave the
version unset, the tool falls back through a chain that resolves by accident and
the plugin lists as `0.0.0`. It is now load-bearing twice over, since the ref is
derived from it, and the generator **throws** rather than emit a ref-less entry
(a `git-subdir` with no `ref` silently tracks the default branch, which is the
same accidental resolution in a new place). Details:
`.claude/skills/plugin-authoring/references/structure.md`.
