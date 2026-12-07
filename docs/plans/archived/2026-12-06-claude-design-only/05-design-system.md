# U5 — /vwf:design system and the readers of the design system

- **Read first:** `plugins/vwf/assets/claude-design.md` (U1) whole, then
  every owned file, then `plugins/vwf/skills/design-system/` (today's skill,
  which you replace).
- **Lazy-load:** the claude.ai Design System type's instructions, through
  `mcp__claude-artifacts__list_types` (query `Design System`) and
  `mcp__claude-artifacts__describe_type`, read only. Create no artifact.

## Ruling

Every entry of `index.json` `decisions` that lists U5: D2, D5, D7, D8, D12,
D13, D14, D15, D24, D25, D28, D29, D31. Read each there in full. The core:

> D13: The Design System artifact is the source.
> docs/blueprint/design-system.md becomes a pointer … The text-only path for
> a product with no screen platform (cli, system) is unchanged and still
> writes a full design-system.md.

> D14: design-system-reviewer, execute-ux-reviewer, execute-code-reviewer
> and execute-coder list the claude-artifacts read tools in their `tools:`
> frontmatter by name (mcp__claude-artifacts__read_file,
> mcp__claude-artifacts__list_files, mcp__claude-artifacts__get_artifact) …
> An agent that must read the artifact and cannot reach the tools returns
> `ERROR: claude-artifacts unavailable` … execute-code-reviewer must read it
> only when design.design_system_id is set and the delta touches a cli
> project (Terminal UX); otherwise it reviews as before. execute-coder must
> read it only for a UI unit.

> D25: In the Design System artifact: its README carries a Terminal UX
> section when the registry has a cli project.

## Edits

1. **`plugins/vwf/skills/design/references/system.md`** (new) — the
   `/vwf:design system` mode: the text-only path when the registry has no
   screen platform (move today's `design-system/references/text-only.md`
   content here); no pin → the D7 question; generate → create the artifact
   (`create_from_type`, Design System type), fill it per the type's
   instructions with both themes from the `vwf:design-system-authoring`
   doctrine and `docs/blueprint/product.md` (a full
   `docs/blueprint/design-system.md` is the input when it exists), write the
   Terminal UX section when the registry has a cli project (D25), dispatch
   `design-system-reviewer` with the slug and loop on its gaps; a pinned
   artifact → the sync of `references/sync.md` (U4's file, cited) with the
   design-system-authoring checklist as the standard and the artifact's open
   comments (D12). Then write the pointer doc and pin the slug, committed
   through `/vwf:git-workflow` (`docs: design system`). Move from today's
   `land.md` and `doc.md` whatever the pointer form still needs.
2. **`plugins/vwf/skills/design-system/`** and
   **`plugins/vwf/skills/import-design-system/`** — delete (`rm -r`).
3. **`plugins/vwf/skills/design-system-authoring/`** — it applies to the
   artifact's content as well as to `docs/blueprint/design-system.md`; the
   checklist bars do not change; every `/vwf:design-system` becomes
   `/vwf:design system`.
4. **`plugins/vwf/agents/design-system-reviewer.md`** — the input is the
   artifact slug (or, on the text-only path, the doc path); D14 tools and
   halt.
5. **`plugins/vwf/agents/execute-ux-reviewer.md`** — reads tokens, contrast
   and components from the artifact (D14); the frame table it reads moves
   from `canvas-claude.md` to `assets/claude-design.md`; it emits no
   `RENDER:` line for a kept copy (D3). Its frame resolution (around :92-97)
   follows D31: the OS list is D6's, `design.viewports` sets sizes only.
6. **`plugins/vwf/agents/execute-code-reviewer.md`** — D25's reading rule
   and D14's tools and halt, the halt only when it must read.
7. **`plugins/vwf/agents/execute-coder.md`** — D14's tools; for a UI unit (D14:
   its owns include screen files of a project with a screen platform) it
   reads token and component values from the artifact
   (`project/tokens.json`, `project/README.md`), on the text-only path from
   `docs/blueprint/design-system.md`; the halt only when it must read.
8. **`plugins/vwf/assets/format-check.md`** and
   **`plugins/vwf/assets/templates/design-system.md`** — the pointer form,
   and the full form for the text-only path.
9. **`plugins/vwf/assets/examples/blueprint/design-system.md`** — the
   pointer form with a placeholder slug; **`design-system-text-only.md`**
   (new, same folder) — a full doc for a cli product, from today's content
   cut to what a cli needs (D28).
10. **`plugins/vwf/assets/examples/blueprint/flows/web/{100-home,110-place-order,120-cancel-refund}/webapp.md`**
    (around :22-24) — the visual language comes from the Design System
    artifact that `design-system.md` points to.
11. Every agent of D14 halts per D29 on a pin that does not resolve.

## Verification

- The unit gate.
- `test ! -e plugins/vwf/skills/design-system && test ! -e plugins/vwf/skills/import-design-system`.
- `grep -rn "import-design-system\|design-import\|lovable\|stitch\|claude-code\|RENDER:\|/vwf:design-system" plugins/vwf/skills/design/references/system.md plugins/vwf/skills/design-system-authoring plugins/vwf/agents`
  prints nothing.
- Each of the four agents' frontmatter lists the three tool names of D14.

## Guardrails

- Do not edit `assets/claude-design.md` (U1), `skills/design/SKILL.md`,
  `references/flow.md` or `references/sync.md` (U4), or `skills/execute/`
  (U7). When one of them lacks a fact you need, return a QUESTION.
- Strict YAML frontmatter in agents and skills.
- `plugins/**/*.md` is not dprint-formatted; keep 80 columns by hand.
- Format only the files you edited:
  `mise x -- mise run code:format --fix <your files>` (D24). The unit gate
  only examines the format.
- Delete with `rm`, never `git rm`.

## Commit

`feat: add /vwf:design system and read the Design System artifact`
