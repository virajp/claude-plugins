# U2 — stackgen without design tools

- **Read first:** every owned file, top to bottom, before editing.
- **Lazy-load:** `scripts/src/check.ts` rule 6 (`checkRootRefs`), read only, to
  know which `${CLAUDE_PLUGIN_ROOT}/...` references fail once a path is gone.

## Ruling

D23 puts this unit in wave 2, after the checker of U3. D3, D16, D24, D30 and D31 are
in `index.json` `decisions`; edits 9 and 10 and the guardrails apply them.

> D16: Every pack passage that sends the coder or the ux-gate to
> docs/blueprint/design-system.md for token or component values reads them
> from the Design System artifact (project/tokens.json and project/README.md,
> through the claude-artifacts read tools) when design.design_system_id is
> set, and from docs/blueprint/design-system.md on the text-only path.

Quoted from `index.json` `decisions` D2:

> Remove the seam. … Delete stackgen design-tools/ (claude-code, lovable,
> stitch, the three design-import-* role skills, design-session), the
> vwf:import-screens, vwf:import-design-system and vwf:import-conversations
> skills, assets/design-adapter.md, the design axis and the
> projects.<p>.design tool token.

## Edits

1. **`plugins/stackgen/design-tools/`** — delete the whole tree (`rm -r`).
2. **`skills/stackgen-stack-menu/SKILL.md`** — the payload returns bundles
   and the compose entry only: drop step 2's `design-tools/` listing (around
   :66-71), `design` from the `axis` enum and the design-tool fields of the
   payload schema (:89-90), the design tools in the empty-bundles case
   (:122), the `design` mention in compose (:136), and the description words
   "and the design tools".
3. **`skills/stackgen-stack-template/SKILL.md`** and its
   **`references/local-plugin.md`** and **`references/materializer.md`** —
   remove the design-tool resolution step, the "## The design tools"
   section of `materializer.md` and every anchor to it, the `design-tool:<tool>`
   claims key, the design-tool removal and reconcile text, `design` from the
   payload `axis` enum, and the description words about a design-tool pin.
   `vwf-tools` holds the LSP servers alone. The tier-3 consent names LSP
   servers only.
4. **`skills/stackgen-sync/SKILL.md`** — the local-plugin diff covers LSP keys
   only. The once-only conversion of an old `pack/design-tool/<tool>@<v>` lock
   row now removes the row and offers nothing for `vwf-tools`. On that
   conversion and on every run that finds them, from any lock state, it
   removes the `design-tool:<tool>` claims and the `design-import-*` role
   skills and `design-session` from the target repo's `vwf-tools` (D30); say
   so in one line.
5. **`assets/output-tree.md`**, **`assets/taxonomy.md`**,
   **`assets/pack-format.md`**, **`assets/artifact-doctrine.md`** — remove the
   design-tool passages and sections; `taxonomy.md`'s tool axes are `cicd` and
   `stylesheet`; `pack-format.md` drops "## Design tools — `design-tools/`"
   and the line on the third tool axis. Keep the `design-tool` kind only where
   it is listed as retired. In `pack-format.md`'s `os:` passage (around
   :270-272), the first token is the `platform` tweak's default and the
   primary frame, and D6 sets the OS list (D31).
6. **`stacks/readme.md`** — drop the "Design tools" paragraph; the inventory
   is generated from `../tools/` alone.
7. **`stacks/bundles/claude-code-plugin.md`** — line 18 says the bundle
   "never reaches the canvas, mockups or the scratchpad": drop "mockups or the
   scratchpad"; it never reaches the Claude Design canvas.
8. **`.claude-plugin/plugin.json`** — the description no longer names design
   tools or design-import role skills. Do not touch `version`.

9. **The kept-renders sentence** (D3) — in
   `plugins/stackgen/tools/typescript/skills/ux-gate/SKILL.md` (around :68)
   and `plugins/stackgen/stacks/app-framework/compose/skills/ux-gate/SKILL.md`
   (around :124), remove the sentence "vwf copies the `renders:` files out
   of the worktree after the run, …" and what it says a person does with
   them. The `renders:` field stays: the reviewer still reads it during the
   run.
10. **The token readers** (D16) — run
    `grep -rn "design-system\.md" plugins/stackgen/stacks plugins/stackgen/tools`
    and edit every passage that sends a reader to that file for token or
    component values, in the owned paths: `app-framework/swiftui/skills/`,
    `app-framework/compose/skills/`, `app-framework/flutter/skills/` (their
    `ui-composition.md` and `ux-gate/SKILL.md` Inputs) and
    `tools/typescript/skills/ux-gate/SKILL.md` (its Inputs). Each now reads
    the Design System artifact per D16, and `design-system.md` on the
    text-only path. The stylesheet packs name no file and stay as they are
    (D16). Keep the generic words "design system" where they name
    no file. Do not bump any version: U12 bumps every edited pack and tool.
    Return the list of packs and tools you edited in a DECIDED line.

## Verification

- The unit gate.
- `grep -rn "design-tools\|design-import\|design-session\|lovable\|stitch" plugins/stackgen --include=*.md --include=*.json --include=*.yaml | grep -v "stacks/inventory.md"`
  prints only lines that list `design-tool` as a retired kind, and the
  lines of `skills/stackgen-sync/SKILL.md` that remove the old claims and
  role skills (D30).
- `test ! -e plugins/stackgen/design-tools`.

## Guardrails

- Do not touch `plugins/stackgen/stacks/inventory.md` (generated, U12),
  `.claude-plugin/marketplace.json` (generated, U12), any `pack.yaml`,
  `tool.yaml` or bundle pin (U12 bumps them).
- Do not touch `scripts/src/` (U3) or anything under `plugins/vwf/`.
- `plugins/**/*.md` is not dprint-formatted: match the fold width by hand.
- Format only the files you edited:
  `mise x -- mise run code:format --fix <your files>` (D24). The unit gate only
  examines the format.
- Delete with `rm`, never `git rm`.

## Commit

`feat: remove the design tools from stackgen`
