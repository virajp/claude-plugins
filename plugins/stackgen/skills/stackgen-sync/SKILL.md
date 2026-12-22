---
name: stackgen-sync
description: Diff the repo's materialized entries — the .claude/ tree and
  the repo config files a component landed — against the
  current knowledge packs (and offer regeneration per generated component),
  presenting the delta for consent — the explicit re-sync that makes drift
  visible without ever overwriting silently. Also converts, once, a lockfile
  with rows of stackgen's old tool knowledge, now bootstrap's. Run after
  upgrading stackgen, or any time you want to see how far the repo's copies
  have drifted; /vwf:setup also invokes it, on consent, to convert old lock rows.
disable-model-invocation: false
---

# stackgen-sync

The explicit re-sync. Everything stackgen materializes is **repo-owned** —
copies the project may edit, that a pack upgrade must never overwrite
silently. This skill is the one place drift becomes visible and the user
decides what to take, and it works **per component**: one component's drift
or upgrade never churns the rest of its bundle. The user runs it, and
`/vwf:setup` invokes it on consent to convert old lock rows — so a sync only
ever happens on the user's say-so.

## Steps

1. **Inventory, from the lockfile.** Read `.claude/stackgen/lock.yaml`
   (`${CLAUDE_PLUGIN_ROOT}/assets/output-tree.md`). No lockfile → report
   "nothing materialized" and stop. The lockfile is the whole inventory:
   a path it does not list is the repo's own and is invisible to this
   skill. Partition entries by **component** (every landing carries its
   component ref) and by source: pack-sourced vs `generated`. Read the
   `settings_keys` block too, which diffs on its own terms below. A
   top-level `mcp_servers` list an older stackgen wrote is an MCP record and is
   ignored: sync lands no server and reports nothing for it, and `/vwf:setup`'s
   step 26 deletes it.

   **Entries are not all under `.claude/`.** A component may have landed
   repo config files from its `config/` tree — a
   `p/<id>/` task, a deploy target's root config —
   and those are ordinary lockfile entries carrying a `path`, a
   `component`, a `hash` and a `mode`. Inventory them with the rest; they
   differ only in where they sit and in the consent line they take. What
   may sit at the repo **root** is the allowlist in
   `${CLAUDE_PLUGIN_ROOT}/assets/output-tree.md`, which is the one
   statement of it — never re-list it here.

   **What bootstrap syncs is never diffed here.** The tool pins, the
   gates, their configs, the generic and test tasks and the LSP servers
   carry no lockfile record: bootstrap's
   `mise run setup:configs` keeps them. The lockfile's `bootstrap:` block —
   the tools stackgen asked bootstrap for — is inventoried here and diffed
   at step 2.

   **The conversion, once.** An older lockfile holds rows of the retired
   kinds, and rows of stackgen's tool knowledge, which bootstrap's tool
   skills replaced. Sync converts the rows before anything else, with no
   consent line of its own — it lands nothing and deletes nothing — and the
   report lists each change:

   - a row whose source is `tool/<slug>@<v>`, `pack/language/<slug>@<v>`,
     `pack/package-manager/<slug>@<v>` or `pack/toolchain-gate/<slug>@<v>`
     is removed, the file kept for the consent line below — save a
     template entry's own row, which the template-entry rule below
     handles;
   - the exception: a `.claude/skills/ux-gate/SKILL.md` row whose source is
     `tool/typescript@<v>` or `pack/language/typescript@<v>`, when the row's
     own slug pins one of the six web bundles — `html`, `astro-csr`,
     `astro-hybrid`, `astro-ssg`, `astro-ssr`, `typescript-hono-refine` —
     is re-pointed to the component `framework/web-ui` and the source
     `pack/framework/web-ui@1.0.0`, the file kept and its hash unchanged;
     step 2 then diffs it as any pack file. The row keeps its slug. Under
     another slug it is removed as above. A `ux-gate` row of a compose,
     swiftui or flutter pack is a pack row and is not touched;
   - a row whose source is `pack/design-tool/<tool>@<v>` is removed; its old
     `.claude/skills/design-import-*` files are left in place and reported,
     and are the repo's own from then on;
   - a row whose source is `pack/addon/<slug>@<v>` is removed, with any
     `bootstrap.plugins` record whose components are all addon refs; the
     files are left in place, nothing is sent to bootstrap, and the plugin
     stays as bootstrap lists it;
   - a row of a test task file the packs no longer ship —
     `.config/mise/tasks/test/e2e` and `.config/mise/tasks/test/golden` — is
     removed, and the file is left in place: those tasks are bootstrap's
     tool parts now.
   - a `bootstrap.tools` entry that lists component refs is rewritten to
     the slugs whose `entries` carry those components, since a bundle now
     names its tools;
   - a `local_plugin` block is removed: stackgen registers no LSP server, and
     nothing on the machine is touched.

   **The template entry of a converted slug.** For each slug that had a
   row the conversion removed, or whose template entry row's source is
   `tool/<slug>@<v>`: when `.claude/stackgen/templates/<slug>.md` is
   unchanged against its landing hash, sync writes it again from the
   current bundle and packs, with the `## Tool conventions` list of the
   materializer
   (`${CLAUDE_PLUGIN_ROOT}/skills/stackgen-stack-template/references/materializer.md`),
   and its row gets the component and source the materializer gives a
   template entry — those of the bundle's first `packs:` ref — with the
   new hash. An edited entry is reported and
   left, file and row: the user re-pins it. An entry is never named for
   delete.

   **One consent line for the old tool files.** It names each template
   entry sync will write again, and each file of a removed tool row that
   is unchanged against its landing hash and carries no
   `Synced from bootstrap` header in its first five lines. When
   `.claude/hooks/npm-normalize.sh` is among those files, the line also
   names the `PreToolUse` entry of `.claude/settings.json` whose command
   names that path: the two are named and deleted only together. A repo
   copy of that hook is always stackgen's: bootstrap ships its hook at user
   level. On a yes, sync deletes the files, removes that settings entry and
   writes the entries again, at step 5; on a no, the files stay as the
   repo's own, and the entries and their rows stay as they are and are
   reported. An edited file and a file with the bootstrap header always
   stay and are never named. bootstrap 7.0.0's claude-tool migration
   offers the same deletes: a file one of them already deleted is absent,
   and the other does not name it. With nothing to name, there is no line.

   **Every conversion path is checked before it is touched.** The paths
   and the `<slug>` come from the committed lockfile, so a `<slug>` must
   be a single path segment — no `/`, no `..` — before
   `.claude/stackgen/templates/<slug>.md` is built from it. Each path the
   consent line names, and each entry path sync writes again, is then
   refused and reported — never deleted or written — when it is absent
   from the lockfile's row set, is absolute, contains a `..` segment, has
   a symlink path segment below the repo root, or has a real path outside
   the real path of the repo root.

   A lockfile with none of these rows has nothing to convert, and the report
   says nothing of it. After the conversion, sync diffs the knowledge packs
   by version, as below.

2. **Diff shipped components.** For each component, re-derive its
   landing set from the current pack
   (`${CLAUDE_PLUGIN_ROOT}/stacks/<type>/<slug>/`, per
   `${CLAUDE_PLUGIN_ROOT}/assets/pack-format.md`), and classify each copied
   file by hash against the lockfile and the tree — three states, reported per
   file: **unchanged**, **pack moved** (the pack's version/content changed,
   the copy still matches its landing hash), **repo edited** (the copy no
   longer matches its landing hash — whether or not the pack also moved).
   A pack that no longer exists in this stackgen version is reported,
   never deleted.

   **The tool conventions list.** For each template entry, derive its
   `## Tool conventions` list again by the materializer's rule, from the
   bootstrap-synced files in the tree now. A list that differs from the
   entry's — a tool the project linked since, or a file bootstrap no
   longer syncs — is a delta, shown and taken as a change to that entry.

   **The required MCP servers.** A component updated to a pack version whose
   `conventions.md` has a `## MCP servers` section gets its lines recorded in
   the lockfile's `required_mcp_servers`, on the terms of the materializer —
   filled when the key is missing, rewritten when the lines changed. It rides
   the component's update and has no consent line of its own: it is a record,
   and nothing installs a server.

   **A retired record whose file is gone is dropped.** A recorded path
   that its recording component — the `component:` ref — no longer
   ships, **and** that is absent from the
   tree, leaves `entries:` at step 5 with no row in the delta: nothing
   lands and nothing is deleted, so there is nothing to consent to. The
   sync report names every record it dropped. The motivating case is the
   `.config/vscode.d/*.jsonc` fragments vwf's 21→22 migration deletes. A
   path the component no longer ships that is still **present** is not
   this rule's.

   **The bootstrap delta.** Run steps 1 to 5 of the bootstrap handoff
   (`${CLAUDE_PLUGIN_ROOT}/skills/stackgen-stack-template/references/bootstrap-handoff.md`) for the
   `tools:` of each bundle the lockfile records, and compare its result with
   the lockfile's `bootstrap:` block. A tool that a bundle names and the
   repo does not select is an `add`; one whose recorded slugs all left is a
   `remove`, on the terms of that file's Removal section.
   A repo that fails the shaped test of
   `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md` is not shaped:
   report the `errors` messages as bootstrap gives them, and offer no
   bootstrap line.

   A component's `config/` files diff on **exactly these terms** — same three
   states, same hashes, same per-component grain — with two things to carry
   through. **Mode is part of the file**: a `.config/mise/tasks/**` entry
   recorded `755` and now sitting 644 is a drift worth reporting, because mise
   reports a non-executable task file as an *unknown task* rather than as a
   permission error, and `mise run init` is the restore. And where two
   components write into one tree, re-derive in composition order —
   `app-framework`, then `capability-provider`, then `cloud-provider`, then
   `cloud-service`, later wins — and diff each file against the component the
   lockfile says supplied it. A file whose supplying component **changed** is a
   real delta, reported as such: it means precedence moved, not that the pack
   did. **An old task without the extension is replaced.** A pack's
   `p/_project/` task is now a Python uv script `<name>.py`; a
   `.config/mise/tasks/p/<id>/<name>` file with no extension, beside the
   `<name>.py` the pack now ships, is removed only when the lockfile
   records that extension-less path — stackgen's old landing — since mise
   runs the file without the extension first, so it hides the `.py`.
   Classify it by hash first: a copy that matches its landing hash is
   shown as **replaced**; one that does not is shown as **repo edited,
   replaced by the `.py`**, on a consent line of its own that names the
   edit. Before removing it, resolve its real path: no path segment below
   the repo root may be a symlink, and the file's real path must sit under
   the real path of the repo's `.config/mise/tasks/p/` — else it is
   refused and reported. On the user's consent it is removed with plain
   `rm`, its lockfile row is dropped and the `.py` path recorded in its
   place. An extension-less file the lockfile does not record is the
   repo's own: a conflict, named and listed in the delta, and nothing is
   written to that path.

3. **Offer regeneration per generated component.** A `generated` component
   has no pack to diff against; offer to re-run the generator for that
   component alone (the pipeline in `/stackgen:stackgen-stack-template`'s
   references — fresh research against its recorded citations, reviewer
   gate included) and diff its output against the repo's copy. A
   regenerated component goes through the generator and so through its
   `stackgen-reputation` check: every concrete name it emits is re-checked
   at regeneration, a name that passed at first generation included, and
   a `block` halts the component the same way. Skip any component the
   user declines — regeneration costs research and review; it is an
   offer, not a default, and taking one component never forces another.

4. **Present the delta for consent.** One consolidated dry-run plan,
   grouped **per component**: every file that would change, with its
   three-state classification. **Repo edits are never overwritten by
   default** — a *repo edited* file is taken only if the user picks it
   explicitly, and the default selection covers only *pack moved* files.
   Three things get their **own** consent lines rather than riding the
   file plan, and each is separately declinable:

   - any change to entries under `settings_keys` — a
     `.claude/settings.json` edit, and **settings.json is never modified
     without explicit consent**;
   - any change to a `config/`-tier entry — a write **outside
     `.claude/`**, into files the repo's collaborators own and read, so it
     is its own **tier-2** line listing every path, on the same
     merges-never-owns terms: only the paths this lockfile records are
     updated or removed — a recorded extension-less task file the `.py`
     replaces is listed as replaced, stackgen's old landing recorded in
     the lockfile, and removed with plain `rm` on step 2's real-path
     check — and a declined line leaves the `.claude/` side landed and says
     the tasks stay as they are;
   - the bootstrap delta of step 2 — each instruction as it will be sent,
     on the terms of step 6 of the bootstrap handoff.

   Nothing selected → done, nothing written.

5. **Apply and commit.** Write only what was selected, update the changed
   components' lockfile hashes and the `bootstrap:` block, with the conversion
   of step 1 and what its consent line took, and commit as one commit via
   the repo's git workflow. A consented bootstrap delta is sent first —
   steps 7 to 9 of the bootstrap handoff — and the files its sync changes
   join the commit. The retired records step 2 found are dropped here too,
   on every run — whatever was selected, nothing included.

6. **Re-check the shape.** Once everything selected is written and
   committed — or nothing was selected — run the shape check `/vwf:setup`
   runs in its Step 0, in-session, over the base and every member: is
   the shape there, and is it current, evaluated against the lockfile
   this sync just updated. On drift, **offer** `/vwf:setup reshape` the
   way Step 0 offers it — one line naming the drifted repos and the
   failing predicate, then the question — and invoke `/vwf:setup reshape`
   in-session on a yes; a decline ends the sync. A clean check says
   nothing, and nothing reshapes unprompted.

## Rules

- **Visible, never silent** — every write traces to a line the user saw in
  the delta, save a retired record whose file is already gone (step 2) and the
  conversion (step 1), which the report names instead.
- **The component is the grain.** A framework's major bump regenerates that
  framework component alone; the components beside it are untouched
  unless their own pack moved.
- **The lockfile is the boundary**, and it is the boundary **outside**
  `.claude/` too: a `.config/` file stackgen did not materialize is the
  repo's own and is never diffed, updated or removed, however exactly its
  path matches something a pack ships — an unrecorded extension-less
  `p/<id>/<name>` beside a shipped `<name>.py` included, which is a
  conflict listed in the delta with nothing written to that path; only a
  recorded one is replaced (step 2). Nothing in the repo is ever
  deleted without a line the user picked — a retired pack's copies stay
  until the user removes them. The lockfile is committed, so a recorded path
  that resolves outside the repo root is refused and reported, never deleted.
- **Mode travels with a `config/` file.** Write back the recorded mode
  when a task file is taken; a `.config/mise/tasks/**` file restored 644
  is a task that has disappeared as far as mise is concerned.
