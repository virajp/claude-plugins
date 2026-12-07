DECISION 2026-12-06 ★5 | plugin:vwf, plugin:stackgen | vwf designs only in
Claude Design (the claude.ai Design and Design System artifact types), outside
the chain; one `/vwf:design`, synced item by item; `/vwf:plan` is the one design
gate | alt keep the adapter seam, keep local mockups, keep design-system in the
chain rejected

**Date** 2026-12-06 · **Branch** `claude-design-only` · **Plan**
`docs/plans/2026-12-06-claude-design-only/`

## Why

The plugins are Claude-specific, and a design needs long work with Claude that
a one-shot build in the chain cannot give: the user designs in their own Claude
chats, before, during or after the blueprint, and feedback changes both sides
constantly.

## Supersedes

- [`2026-11-06-claude-code-design-tool-pack`](./2026-11-06-claude-code-design-tool-pack.md)
- [`2026-11-06-design-review-loop-server`](./2026-11-06-design-review-loop-server.md)
- [`2026-11-30-design-session-without-taste-skill`](./2026-11-30-design-session-without-taste-skill.md)
- [`2026-10-08-mockups-on-production-routes`](./2026-10-08-mockups-on-production-routes.md)
- [`2026-11-06-execute-renders-review-after-the-run`](./2026-11-06-execute-renders-review-after-the-run.md)
- [`2026-10-10-os-device-frames`](./2026-10-10-os-device-frames.md) — the
  `device` tweak is now `platform`, and the vwf standard sets the OS list.
- [`2026-10-09-web-canvas-layout`](./2026-10-09-web-canvas-layout.md) — its
  `frame`-toggle part only.

## Rulings

- **D1** The blueprint flows own what each screen holds (screens, codes, pinned
  components, states, links); Claude Design owns how it looks and behaves.
  Rejected: vwf owns the look through a brief.
- **D2** The design adapter seam goes: stackgen `design-tools/` (`claude-code`,
  `lovable`, `stitch`, the `design-import-*` role skills, `design-session`),
  `vwf:import-screens`, `vwf:import-design-system`, `vwf:import-conversations`,
  `assets/design-adapter.md`, the design axis and `projects.<p>.design`.
  Checker rule 8 retires and keeps its number. Rejected: the seam with Claude
  Design as its one tool.
- **D3** `/vwf:mockups`, `mockup-generator`, blueprint §6a,
  `screen-review.md` and the kept execute renders go. The UX reviewer still
  renders during the run; `stages.renders` stays, set `skipped` with
  `no kept renders`. Parked:
  `docs/memory/gaps/2026-12-06-execute-kept-renders-parked.md`. Rejected: local
  mockups beside Claude Design.
- **D4** Design leaves the chain: setup → product → architecture → blueprint →
  plan → execute. `/vwf:blueprint` no longer halts on a UI flow with no design
  system. Rejected: `/vwf:design-system` before the blueprint.
- **D5** One skill, `/vwf:design`: `system` and `<flow>`. `/vwf:screens` and
  `/vwf:design-system` are removed with no alias;
  `vwf:design-system-authoring` stays. Rejected: a rename only, or separate
  build, conform, import and sync modes.
- **D6** The vwf standard: one canvas per registry project per platform, one
  page, one folder per flow with one artboard per pinned screen code, an index
  linking each flow's happy path, real links with the sad-path state carried
  in `sessionStorage`, the `theme`, `state` and `platform` tweaks, the frame
  always shown (overriding the Design type's rule against fake status bars),
  the design system installed, every pinned component and state present.
  Rejected: a page per flow, a `#state=` fragment, frameless site and webapp, a
  frame toggle.
- **D7** With no pin, the first run asks: build new, or paste an existing
  artifact's URL. A new design is full; a flow's screens with no design system
  halts. Rejected: a separate adopt command, a seeded empty canvas.
- **D8** An existing design is synced item by item — contract differences,
  standard gaps, open comments, orphan boards — the user deciding which side
  wins, one preview, one consent; a design win goes through `/vwf:blueprint`.
  The two writes are independent; vwf keeps no hash. Rejected: two one-way
  commands, a limited conform pass, a sha256 guard.
- **D9** A design with no contract proposes one, through `/vwf:blueprint`.
  Rejected: contract first only.
- **D10** `/vwf:plan` reads each UI flow's boards live and halts on a missing
  pin, folder or any mismatch; visual edits never halt it; no stamp. Rejected:
  a stamp, a halt at execute, no gate.
- **D11** No brief file; `docs/prompts/screens/` is no longer written.
- **D12** `/vwf:design` lists open comments as sync items, replies and resolves
  them; `/vwf:feedback canvas` still harvests them as production feedback.
- **D13** The Design System artifact is the source;
  `docs/blueprint/design-system.md` becomes a pointer, except on the text-only
  path of a product with no screen platform.
- **D14** Six agents read the artifact through the claude-artifacts read
  tools, returning `ERROR: claude-artifacts unavailable` when they cannot.
  Rejected: the orchestrator passes the values.
- **D15** One ToolSearch `select:` call loads the tools; a missing connector
  halts with one line.
- **D16** The swiftui, compose and flutter packs and the typescript ux-gate
  read token values from the artifact when `design.design_system_id` is set.
- **D17** Claude Design and claude-artifacts are part of the Claude host, like
  Claude Code, so vwf may name them: `claude-design` leaves the retired tokens,
  the design `ENUMERATION_PEERS` go, and `mcp__claude-artifacts__` is the one
  named exemption to the bare MCP prefix check.
- **D18** `config_format` 29 → 30: the step removes `projects.<p>.design` and
  `design.flows_rendered`, deletes and generates nothing. `blueprint_format`
  stays 26.
- **D19** 95octane migrates by a scratchpad prompt, outside the plan.
- **D20** Backlog B143 and B144 closed at hand-off.
- **D21** A review unit covers the runnable code the plan lands.
- **D22–D24** Teams execution; the checker first; each unit formats only its
  own files, and a `${CLAUDE_PLUGIN_ROOT}`-cited deletion moves to the gates
  unit.
- **D25** Terminal UX lives in the Design System artifact's README when the
  registry has a cli project.
- **D26** Claude Design means the claude.ai artifact types, not the standalone
  app closing on 2026-12-14, nor its remote MCP server.
- **D27** Verified on a scratch canvas: an artboard runs as `about:srcdoc`, so
  a link's fragment never arrives, while `sessionStorage` set in `onClick`
  reaches the target across folders; `publish_files` takes `remove` and
  rejects a stale `base_version`; a canvas holds at most 40 pages.
- **D28** The design-system example becomes the pointer form; a new
  text-only example keeps a full doc.
- **D29** A pin that does not resolve halts the gate and the reading agents
  with one line; `/vwf:design` asks the D7 question again.
- **D30** The mockups deletion moves to the gates unit; 29 → 30 also drops
  `screens/…` entries from `blueprint.remaining`; `stackgen-sync` removes the
  design tools from a target repo's `vwf-tools`.
- **D31** `design.viewports` keeps sizes only; the standard sets the OS list.
- **D32** A bad design-system pin in a blueprint review asks the user: skip the
  component check for the sweep, or fix the pin.
- **D33** A link to another flow's screen points at that flow's real board; a
  missing one is a stub at the same path.
- **D34–D40** (answered during the run) A new canvas's one page is `screens`,
  named `<project> — <platform>`; an artboard takes the largest frame of its
  OS list; a new canvas holds only the flow built, others stubbed; a comment
  may be declined (replied and resolved, no change); a flow with no contract
  and no folder halts; the Design System artifact is titled
  `<product> — design system`; the 29 → 30 step leaves `blueprint.coverage`
  as it is.
