# Plan — vwf designs in Claude Design, outside the chain (2026-12-06)

## Goal

After this lands, vwf designs only in Claude Design (the claude.ai Design and
Design System artifact types, reached through the claude-artifacts tools), and
design is no longer a step of the workflow chain. The blueprint flows own what
each screen holds; Claude Design owns how it looks and behaves. One skill,
`/vwf:design`, builds a full design when none exists (`/vwf:design system`
for the design system, `/vwf:design <flow>` for a flow's screens) and
otherwise syncs the design and the contract item by item, the user deciding
which side wins, with one preview and one consent. `/vwf:plan` reads the
canvas live and halts a UI flow whose design does not match its contract.
There is no other design tool, no adapter seam, no static mockup, no brief
file and no kept render.

The user asked for this because the plugins are Claude-specific, and because a
design needs long work with Claude that a one-shot build in the chain cannot
give: the user designs in their own Claude chats, before, during or after the
blueprint, and feedback changes both sides constantly. This reverses standing
decisions; the docs unit records it as `docs/memory/decisions/2026-12-06-claude-design-only.md`,
superseding `2026-11-06-claude-code-design-tool-pack`,
`2026-11-06-design-review-loop-server`,
`2026-11-30-design-session-without-taste-skill`,
`2026-10-08-mockups-on-production-routes`,
`2026-11-06-execute-renders-review-after-the-run`, `2026-10-10-os-device-frames`
and the `frame`-toggle part of `2026-10-09-web-canvas-layout`.

## Facts the survey established

- **The Design type.** An artifact of the claude.ai Design type is a canvas:
  `project/canvas.json` (boards, order, pages, launch, notes, designSystems)
  plus one `project/<path>.dc.html` per artboard. Artboards link with
  `<a href="X.dc.html">`, which moves the Play view; `#play-<path>` plays a
  flow. `data-props` enum and boolean editors become Tweaks. A Design System
  type exists: README, tokens across themes, type scale, components, assets.
  The Design type's craft rules forbid fake status bars; D6 overrides that.
  Verified in Chrome on a scratch canvas: an artboard runs as
  `about:srcdoc`, so a link's `#fragment` never arrives, and
  `sessionStorage` set in a link's `onClick` reaches the target, in one
  folder and across folders; `read_file` returns exact bytes with a
  `sha256`, and `publish_files` takes `remove` and rejects a stale
  `base_version` (D27). A canvas holds at most 40 pages, so each flow is a
  folder on one page (D6).
- **Standalone Claude Design** closes on 2026-12-14 (site/CLAUDE.md:132-137,
  decision 2026-11-09). This plan does not use it (D26).
- **The chain today:** `plugins/vwf/skills/setup/SKILL.md:20` prints
  `setup → product → architecture → design-system → blueprint → plan →
  execute`; `skills/blueprint/SKILL.md:231-235` halts a UI flow with no
  design system; `skills/plan/references/delta-checks.md:95-110` holds a
  soft visual-review advisory, never a halt.
- **Token readers in stackgen:** the `swiftui`,
  `compose` and `flutter` skills (`ui-composition.md`, `ux-gate/SKILL.md`)
  and `tools/typescript/skills/ux-gate/SKILL.md` send the reader to
  `docs/blueprint/design-system.md`. The stylesheet packs say only "the
  design system" and name no file. Pack versions: swiftui, flutter 2.0.1; compose 1.0.1; typescript tool 1.0.2.
- **vwf today** (plugin 25.0.0, `config_format` 29, `blueprint_format` 26):
  the adapter contract `assets/design-adapter.md`; three import wrappers
  `skills/import-{screens,design-system,conversations}/`; `/vwf:screens`
  `prompt`/`import` with `references/prompt-mode.md`, `import-mode.md`,
  templates `screen-prompt.md` and `canvas-claude.md` (frame table, standing
  tweaks `darkMode`, `frame`, `device`, `width`); `/vwf:mockups` with
  `scripts/{routes,links,serve,renders}.mjs` and `agents/mockup-generator.md`;
  blueprint §6a in `skills/blueprint/SKILL.md` and
  `references/screen-review.md`; execute's "Keep the renders" in
  `skills/execute/references/acceptance-and-ux.md:39-65` calling
  `renders.mjs`; feedback canvas in `skills/feedback/SKILL.md:25-66`; the
  design axis in `skills/architecture/` and `assets/stack-adapter.md`; doctor
  `scripts/lib/stack.mjs` (`PROJECT_AXES`, `DESIGN_ROLES`, `designRows()`)
  tested by `scripts/src/doctor-checks.test.ts:708-745`.
- **Readers of `docs/blueprint/design-system.md`:** blueprint's gate
  (SKILL.md:231-235), the blueprint reviewers and authoring references (they
  check that Screens defer to it), `execute-ux-reviewer`,
  `execute-code-reviewer` (Terminal UX of `cli`), `design-system-reviewer`,
  `assets/format-check.md:36`, templates that link it. `plan-surveyor` does
  not read it.
- **stackgen today** (plugin 6.0.0): `design-tools/{claude-code,lovable,stitch,skills}`;
  design passages in `stackgen-stack-menu`, `stackgen-stack-template` (+
  `local-plugin.md`, `materializer.md` "## The design tools"),
  `stackgen-sync`, `assets/{output-tree,taxonomy,pack-format,artifact-doctrine}.md`,
  `stacks/readme.md`, the generated `stacks/inventory.md`. No bundle has a
  design entry. Six `${CLAUDE_PLUGIN_ROOT}/design-tools/` references fail
  rule 6 once the folder goes; U2 removes them.
- **Checker:** rule 8 `checkDesignAdapters` (check.ts :98, :1225-1314); design
  branches in rules 4, 11, 13; rule 10 `TOOL_TOKENS` with `claude-design`
  retired and `ENUMERATION_PEERS` claude-code/lovable/stitch (:1653-1717);
  tests in check.test.ts (:1268-1362, :1629-1838). `inventory.ts`
  `readDesignTools` returns `[]` when the folder is gone but still renders an
  empty table, and `inventory.test.ts:100` throws ENOENT.
- **Gates:** `code:format`, `code:lint`, `code:precommit` (runs
  `p:plugins:marketplace --check`, `p:plugins:inventory --check` and
  `p:plugins:check`), `test`, `p:site:check`. `.config/vwf.yaml`'s
  `after_landing:` runs `mise run p:plugins:local`.
- **Docs falsified** (the docs unit's list): `readme.md:318, 352, 358-362`;
  `CLAUDE.md:244-245, 253-254, 345`; `.claude/docs/plugins.md:13`,
  `repo-shape.md:147, 193, 203-204, 219`;
  `.claude/skills/stackgen-plugin/SKILL.md:19, 28, 59, 65-66, 174-198, 205-206, 225-240, 300, 399`;
  `.claude/skills/plugin-authoring/references/checks.md:33, 61-64, 77-87, 157, 187, 312, 320-330, 371-386`;
  `.claude/skills/vwf-plugin/SKILL.md:347-348, 371`,
  `references/dependencies.md:110-138`, `assets.md:23-26`,
  `skills-and-agents.md:33`;
  `.claude/skills/skill-kit/references/archetype-adapter.md:3, 12-13, 27-29`,
  `standard.md:48`; `.claude/agents/target-verifier.md:115`;
  `site/src/content/docs/plugins/vwf.md` (58, 121-134, 303-304, 423-428, 583,
  598, 615, 735, 888-906, 933-935, 1443-1458, 1573-1575, 1713-1752, 1879-1882,
  1922-1933, 1983-2121 the mockups section, 2123-2230 the screens section,
  2398-2399, 2767-2768, 2887, 3454-3466, 4163, 4358);
  `plugins/stackgen.md` (267, 501, 511-553, 581-585, 616-620, 706, 821-822,
  920-922); `how-to/greenfield/ui-with-design-tool.md` (whole page);
  `how-to/index.md:23-25`; `greenfield/single-repo.md:37-39, 212, 222, 253-254`;
  `greenfield/api-only-service.md:36-37, 74, 115`;
  `greenfield/cli-product.md:39, 108, 127`;
  `brownfield/migrate-old-vwf-repo.md:103-104`;
  `brownfield/onboard-existing-codebase.md:42, 223-230`;
  `operate/choosing-your-stack.md:31, 201, 242, 248-256, 321`;
  `operate/production-feedback-loop.md:149, 226, 339`;
  `operate/sessions-and-handoff.md:93`; `site/src/pages/index.astro:71-73`.
- **Not in scope of the name grep:** `docs/design/site/` and `site/CLAUDE.md`
  describe this repo's own site design, not vwf's canvas.
- **Commit types:** `feat`, `fix`, `perf`, `refactor`, `revert`, `test`, `ops`,
  `docs`, `merge`, `wip`; no scopes.

## Unit contract

Every unit prompt carries, in order: its ruling quoted from this plan, its
owned paths plus "touch nothing outside this list", the facts section, the
plan's shared files, and the return block below. A unit never bumps a version,
never runs a generator, never edits a doc, never adds a dependency the plan
does not list, never commits. A unit deletes with plain `rm`, never `git rm` —
it stages nothing. A unit never writes a lock file — the file a package
manager or a toolchain manager writes to pin what it resolved — with Write,
Edit, `sed` or a script: a lock file changes only as the output of the CLI
that owns it, the command the stack's package-manager conventions name, and
the unit keeps what that CLI wrote. A unit whose manifest change moves a lock
file lists that lock file in its `owns` beside the manifest.

A unit returns exactly this block and nothing else — no file contents, no diff:

    CHANGED: <path> — <one line>            (one per file)
    DECIDED: <what> — <why>                 (choices made inside scope, or none)
    DOCS FALSIFIED: <path> — <passage>      (reported, never edited; or none)
    QUESTION Q<n>: <the question, readable alone>
    OPTIONS Q<n>: <option 1, the recommendation> — <consequence> | <option 2> — <consequence> [| <option 3> | <option 4>]
    WHY Q<n>: <path:line or plan section> — <why the plan does not decide it>

The three QUESTION lines repeat per question, `n` counting from 1 in the
block, with two to four options; a block with no question carries the one
line `QUESTION: none`. A question is a point the plan does not decide and the
unit cannot settle inside its scope; the unit never proceeds on an
assumption.

A unit completes every edit that does not depend on an answer, never builds on
a part an answer can change, then returns all its open questions in one block.
Its edits stay uncommitted in the worktree. The orchestrator asks the user,
records each answer in `decisions`, and resumes the unit with the question ids
and answers; the resumed unit applies them and returns the whole block again
(the execute skill's `references/questions.md`).

## Out of scope

- Converting an old `claude-code` canvas, or a Lovable or Stitch design, into
  Claude Design artifacts, and migrating 95octane: a scratchpad prompt the
  planner wrote does that, outside this plan (D19).
- The design skills of the backlog (B36, B41, B42, B43, B44, B64): they build
  on the design path but are separate items.
- The plan schema's `stages.renders` key: it stays (D3).
- This repo's own site design (`docs/design/site/`, `site/CLAUDE.md`).
- `.config/linter.yaml` (its comment at :9-10 names mockups): the user edits
  this repo's own `.config` files by hand.

## Parked

- Kept renders for review after a run, dropped by D3:
  `docs/memory/gaps/2026-12-06-execute-kept-renders-parked.md`.

## Launch

This folder is already committed and pushed on the branch it was planned on, so
the run's worktree — cut from the integration branch — can see it.

Run in a fresh context — a fresh session, or a runner that `all` dispatches —
whichever kind the plan is:

/vwf:execute docs/plans/2026-12-06-claude-design-only

or let the queue pick it, by priority:

/vwf:execute next

or run every runnable plan, highest priority first:

/vwf:execute all
