# U3 — stackgen skills and assets

- **Read first:** every owned file that the Edits name, top to bottom, before
  editing.
- **Lazy-load:** `plugins/stackgen/stacks/framework/html/pack.yaml` (a pack
  shape, read only); one bootstrap-synced file such as
  `.claude/skills/typescript/references/conventions.md` of this repo (the
  header shape of D3, read only).

## Ruling

> D1: Delete plugins/stackgen/tools/ whole … bootstrap's tool skills
> (typescript, pnpm, kotlin, gradle, swift, since bootstrap 6.3.0) are the one
> source of tool knowledge. A tool that bootstrap ships no skill for gets none
> from stackgen.

> D3: The materializer writes a section ## Tool conventions in the template
> entry body. It lists the repo-relative path of each
> .claude/skills/<skill>/references/conventions.md whose second line starts
> with Synced from bootstrap: repo/tools/<tool>/ where <tool> is a tool this
> project links or a tool the bundle names. A tool links the project when its
> projects list in data.tools of bootstrap describe --json names the project;
> a tool with no projects key links none. When no tool names the project, the
> tools the bundle names count as linked, as the materializer rule says today.
> The materializer writes the list after its bootstrap step has added and
> synced the tools. With no such file, the section is omitted.
> /stackgen:stackgen-sync re-derives the list and reports a changed list as a
> delta. The text of those files is never copied.

> D4: The one-time conversion of /stackgen:stackgen-sync removes every row
> whose source is tool/<slug>@<v>, and every row of the old tool-pack kinds
> pack/language/, pack/package-manager/ and pack/toolchain-gate/ (these no
> longer become tool/ rows). Then sync offers one consent line that names the
> files to delete: each file of a removed row that is unchanged against its
> landing hash and has no Synced from bootstrap header in its first five
> lines; when .claude/hooks/npm-normalize.sh is among them, also the
> PreToolUse entry of .claude/settings.json whose command names that path,
> named and deleted only together with the hook file. A repo copy of the hook
> is always stackgen's: bootstrap ships its hook at user level. On a yes it
> deletes them; on a no they stay as the repo's own. An edited file and a file
> with the bootstrap header always stay and are not named. bootstrap 7.0.0 has
> its own claude-tool migration M62 that offers the same deletes; a file that
> one already deleted is absent and not named by the other. Confirmed by the
> user 2026-12-22 (keep D4). D5 is the one exception.

> D5: When the repo pins one of the six web bundles of D2, the conversion re-
> points the .claude/skills/ux-gate/SKILL.md row to component
> pack/framework/web-ui and source pack/framework/web-ui@1.0.0, the file kept
> and its hash unchanged, whether the old source is tool/typescript@<v> or
> pack/language/typescript@<v>. Step 2 of sync then diffs it as any pack file.
> Without such a bundle, the row takes the D4 treatment. A ux-gate row of a
> compose, swiftui or flutter pack is a pack row and is not touched.

> D7: 7.0.0: the tool skills exist since 6.3.0, and the claude-tool migration
> M62 that cleans the old stackgen copies since 7.0.0. Every 4.1.0 floor
> becomes 7.0.0: plugins/stackgen/assets/bootstrap-contract.md,
> plugins/vwf/assets/bootstrap-contract.md (the sentence names the old example
> install as older than 7.0.0), INSTALL_HINT in
> plugins/vwf/skills/doctor/scripts/lib/bootstrap.mjs, and the docs. The
> contract version (1) does not change. Confirmed by the user 2026-12-22.

> D16: Confirmed by the user 2026-12-22. The units commit in wave order U1,
> U2, U3, U4. U1 (tooling) commits first: the new check.ts and inventory.ts,
> and the npm test removal of D11, so .config/pre-commit-config.yaml is staged
> in that commit and no later commit meets it modified and unstaged; no
> plugins/ hook runs on U1. The unit gate runs p:plugins:inventory before each
> commit, so U2 commits the inventory.md that the committed inventory.ts
> writes, and U2 owns inventory.md in wave 1 (U7 owns it again in wave 4). U3
> changes no part of kinds.md that the inventory reads (the kind headings), so
> its commit passes the inventory check with the inventory.md of U2.

> D8: Each prose mention of .claude/skills/mise/ in stackgen's assets and
> generator says the bootstrap section of CLAUDE.md in its place.

> D9: No. bootstrap's skill covers the language. The generator generates
> framework, cloud and datastore knowledge only, and a generated skill cites
> the bootstrap skill by path when it needs it.

The six web bundles of D2: `html`, `astro-csr`, `astro-hybrid`, `astro-ssg`,
`astro-ssr`, `typescript-hono-refine`.

> D18: Confirmed by the user 2026-12-22. When
> .claude/stackgen/templates/<slug>.md is unchanged against its landing hash,
> the conversion writes it again from the current bundle and packs, with the
> ## Tool conventions list of D3, and its row gets the component and source
> the materializer gives a template entry today, with the new hash. When it is
> edited, sync reports it and leaves the file and its row; the user re-pins
> it. The entry is never named for delete.

> D20: Confirmed by the user 2026-12-22. The row keeps its own slug. D5
> applies only when that slug pins one of the six web bundles; otherwise the
> row takes the D4 treatment.

> D21: Confirmed by the user 2026-12-22. Yes: the D4 consent line names each
> template entry it will write again beside the files it will delete. On a no,
> the entry and its row stay as they are and sync reports them.

> D22: Confirmed by the user 2026-12-22. Those topics are covered by
> bootstrap's tool skills. For a tool with no bootstrap skill, the topics are
> recorded n/a, and the generator does not fill them (D9).

## Edits

1. **`plugins/stackgen/skills/stackgen-stack-template/references/materializer.md`**
   — replace the `## Tool knowledge` section (lines 322-342) with a
   `## Tool conventions` section that states D3. Remove the tool-knowledge
   parts of lines 17-18, 41, 47-49 (the `tools/pnpm/hooks/` case: hooks now
   come only from packs), 178 and 393. Fix every link to `#tool-knowledge`.
2. **`plugins/stackgen/skills/stackgen-stack-template/SKILL.md`** — the
   frontmatter description (it says "with the tool knowledge those tools call
   for") and lines about 22, 63-64 and 149-152: the entry carries the paths of
   bootstrap's tool conventions (D3), and no tool knowledge lands. Keep the
   frontmatter strict YAML.
3. **`plugins/stackgen/skills/stackgen-stack-template/references/generator.md`**
   — lines 131 and 172 per D8; line about 140 and any other tool-knowledge
   passage per D9.
4. **`plugins/stackgen/skills/stackgen-sync/SKILL.md`** — the description
   (lines 5 and 8), the conversion (lines 54-82) per D4 and D5, step 2 (lines
   84-97): the conversion also applies D18 to the template entry; no
   `tool/<slug>` component, no tool-knowledge landing offer, and the
   `## Tool conventions` list re-derived per D3. Keep the design-tool, addon,
   test-task, `bootstrap.tools` and `local_plugin` conversion bullets.
5. **`plugins/stackgen/skills/stackgen-stack-menu/SKILL.md`** (lines 50-53) —
   remove the tool-knowledge entries and the sentence about them.
6. **`plugins/stackgen/assets/pack-format.md`** — remove the
   `## Tool knowledge — tools/<slug>/` section (about lines 164-190) and the
   tool-knowledge parts of lines 15, 73, 137 and 217.
7. **`plugins/stackgen/assets/taxonomy.md`** (lines 9, 37, 200) — tool
   knowledge is bootstrap's tool skills; stackgen ships none.
8. **`plugins/stackgen/assets/output-tree.md`** — lines 42 and 68 (no
   tool-knowledge entry lands), the "Precedent" paragraph at line 169 (the
   `pnpm` hook no longer ships), and the `tool/typescript` sample at line 247
   (use a pack component). Add the `## Tool conventions` section to the
   description of the template entry body, if the file describes that body.
9. **`plugins/stackgen/assets/kinds.md`** (lines 106, 267, 328, 480, 505) per
   D8, the topic bar (about lines 107-111) per D22, and any topic-bar text that says a tool-knowledge entry covers a topic:
   it is bootstrap's skill (D9).
10. **`plugins/stackgen/assets/artifact-doctrine.md`** — any passage that names
    a tool-knowledge entry or the language pack's ux-gate (about line 83).
11. **`plugins/stackgen/assets/bootstrap-contract.md`** (lines 23, 26, 29) —
    4.1.0 becomes 7.0.0; the example "(a 4.0.0 install)" becomes an install
    older than 7.0.0.

## Verification

- `mise x -- mise run code:format --all` passes.
- `rg -n -i 'tool knowledge|tool-knowledge|tools/<|tool/<slug>|skills/mise/|4\.1\.0' plugins/stackgen/skills plugins/stackgen/assets -g '!stackgen-reputation/**'`
  prints only the conversion bullets of stackgen-sync that name the old rows,
  and the sentences of edit 7 and the pack-format, output-tree and kinds
  edits that say tool knowledge is bootstrap's tool skills.

## Guardrails

- Do not edit `plugins/stackgen/stacks/**` or `plugins/stackgen/tools/**`: U2
  owns them. Do not edit `plugins/stackgen/.claude-plugin/plugin.json`: U7
  owns it.
- D16: in `kinds.md`, change prose only; do not change a kind heading or
  any text that `scripts/src/inventory.ts` reads.
- Do not edit `plugins/vwf/**`: U4 owns the vwf side of D6 and D7.
- `plugins/**/*.md` is not formatted by dprint: keep the fold width by hand.
- Delete with `rm`, never `git rm`.

## Commit

`refactor: stackgen points to bootstrap tool conventions`
