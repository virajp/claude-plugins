# U1 — Claude Design doctrine

- **Read first:** `plugins/vwf/assets/design-adapter.md` and
  `plugins/vwf/assets/templates/canvas-claude.md` whole (read only: you move
  parts of them; U12 deletes them).
- **Lazy-load:** the claude.ai Design type's own rules, through
  `mcp__claude-artifacts__list_types` (query `Design`) and
  `mcp__claude-artifacts__describe_type`, and its file
  `artifact-type/reference/format.md` — read only, to cite the format
  correctly. Create no artifact.

## Ruling

Every entry of `index.json` `decisions` that lists U1: D1, D5, D6, D7, D8,
D9, D10, D12, D13, D15, D23, D24, D26, D27, D29, D31, D33. Read each there in full. The core:

> D1: The blueprint flows own WHAT each screen holds: the screens, their
> codes, the pinned components, the states and the links. Claude Design owns
> HOW each screen looks and behaves (UI/UX).

> D8: … The user decides each item: the design wins, the contract wins, or
> each wins in part. A design win becomes a contract change routed through
> /vwf:blueprint … A contract win or a standard gap becomes an edit to the
> artifact; vwf may rewrite anything in the artifact that the decision needs
> … vwf shows one preview … applies them after one consent, and publishes
> with base_version set to the version it read; on a conflict it reads the
> artifact again and rebuilds the list. … vwf keeps no hash of the design.

> D10: /vwf:plan reads each UI flow's boards live (its folder
> project/<NNN>-<flow>/ on the canvas) … compares the codes,
> pinned components, states and links with the current contract. … Visual
> edits never halt it. No stamp is kept.

## Edits

1. **`plugins/vwf/assets/claude-design.md`** (new) — the one doctrine for
   every Claude Design read and write vwf makes. Sections, in order:
   1. *Ownership* — D1.
   2. *The surface* — D26 and D15: the claude.ai Design and Design System
      artifact types; the claude-artifacts tools loaded through one ToolSearch
      `select:` call; the one-line halt when they are absent. Name the tools
      vwf uses: `list_types`, `create_from_type`, `describe_type`,
      `list_files`, `read_file`, `publish_files` (with `remove` and
      `base_version`), `get_artifact`, `read_comments`, `read_all_comments`, `reply_comment`,
      `resolve_comment` (D12).
      A canvas follows the Design type's own rules (its `describe_type`
      instructions and `format.md`), read at build time, except where this
      file overrides them (D6's chrome).
   3. *The pins* in `.config/vwf.yaml`: `design.projects.<project>.<platform>`
      (canvas slug), `design.design_system_id` (Design System slug),
      `design.viewports` (sizes only, D31: D6 sets the OS list). No other
      design key.
   4. *The vwf standard* — D6 items 1 to 8 in full, numbered, so the sync and
      the gate cite them by number. Item 4's state hand-over in code: the
      `onClick` that stores `vwf.state`, and the target's
      `componentDidMount` that reads it, removes the key and keeps it in its
      own state. The doc names no `#state=` fragment (D27: the runtime
      drops it). Add: every coded artboard's `boards`
      entry carries `"is_interactive": true` and the one page's id, at the `x`/`y` of its
      flow's row; `launch` stays as the type writes it. Show one short example
      `data-props` JSON with the three tweaks.
   5. *The frame table* — move the whole Layout block of
      `assets/templates/canvas-claude.md` (the frame table, each OS's size and
      chrome, the resolution rule of the OS list) here byte for byte, then
      change only: `device` tweak → `platform` tweak, drop every mention
      of the `frame` toggle and of `darkMode`, and rewrite the resolution of
      the OS list per D31 (D6 sets the list; `design.viewports` sets sizes;
      the primary frame is the first OS token of D6's list).
   6. *What a screen shows* — move from `canvas-claude.md` the behaviour
      conventions, the stub treatment rewritten per D33 (a real cross-folder
      link; a stub board at the other flow's path until it is built) and the OS
      features rule (a `features:` entry shows on each `platform` value equal
      to the OS part of its scope, its fallback on every other value). No
      visual decision outside the design system and the design.
   7. *Adopt or build* — D7: the first-run question, the pin, a full build
      (one file per send, `canvas.json` first), the halt with no design
      system.
   8. *The sync* — D8 and D12 in full: the four item kinds (contract
      difference, standard gap, open comment, orphan board), the three
      answers per item, the routing of a design win through `/vwf:blueprint`,
      the one preview and the one consent, `base_version` and the conflict
      loop, the orphan removal with `publish_files` `remove`, a flow rename.
   9. *A design with no contract* — D9. *A pin that does not resolve* — D29.
   10. *The comparison* — the one procedure the sync and the plan gate share:
       read `canvas.json` and each artboard of the flow's folder; for each
       pinned screen code, the board exists, the pinned components and states
       are present (the `state` enum lists every pinned state), the links of
       the flow contract exist. List each mismatch as one item. A visual
       difference is never a mismatch. Cite D10 for the gate.
   11. *The Design System artifact* — D13: two themes `dark` and `light`;
       installed on every canvas per the Design type's install step; the
       pointer form of `docs/blueprint/design-system.md` (frontmatter, slug,
       URL, name, themes, accessibility standard, nothing else); readers read
       `project/tokens.json` and `project/README.md`.
   12. *Payloads* — move from `design-adapter.md` the screens payload and the
       conversations payload with their join-key rules (`code` is the join
       key, `null` plus a note beats a guess), with `source.tool` fixed to
       `claude-design` and `source.reference` the artifact slug. Do not move
       the design-system payload or the `brand:` block.
   13. *What stays vwf's job* — vwf never edits a flow doc from a design: a
       design win goes through `/vwf:blueprint`.
2. Do **not** delete `assets/design-adapter.md`,
   `assets/templates/canvas-claude.md` or `assets/templates/screen-prompt.md`:
   wave-3 files still cite them, and U12 deletes them (D24).

## Verification

- The unit gate.
- `grep -n "darkMode\|index--\|CLAUDE--\|design-adapter\|design\.built\|frame toggle\|#state=" plugins/vwf/assets/claude-design.md`
  prints nothing.
- `test -s plugins/vwf/assets/claude-design.md`.

## Guardrails

- Touch nothing outside `owns`. The wave-3 units cite your file, so write
  every key, path and section name once, exactly as the rulings give it.
- `plugins/**/*.md` is not formatted by dprint: keep the fold width of the
  neighbouring assets by hand (80 columns).
- Format only the files you edited:
  `mise x -- mise run code:format --fix <your files>` (D24). The unit gate
  only examines the format.
- Rule 13: no plugin-relative citation in a file that lands in a user repo.
  Cite other vwf files as `${CLAUDE_PLUGIN_ROOT}/assets/...` as the
  neighbouring assets do.
- Create no artifact. The kept check K2 is the orchestrator's.

## Commit

`feat: add the Claude Design doctrine`
