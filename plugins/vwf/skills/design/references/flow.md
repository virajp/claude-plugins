# Mode: `<flow>`

Read this when the argument names a flow. The doctrine is
`${CLAUDE_PLUGIN_ROOT}/assets/claude-design.md`; every section named here is
its.

## 1. Load and resolve

1. Load the claude-artifacts tools with one ToolSearch `select:` call; absent
   → halt H1.
2. Read `docs/blueprint/registry.yaml` (absent → H5) and the `design:` block
   of `.config/vwf.yaml`.
3. Find the flow: the folder `docs/blueprint/flows/<project>/<NNN>-<flow>/`
   whose name, or whose name without its `<NNN>-` number, is the argument,
   under every registry project. One match gives the project. Two or more →
   ask which project, one question. No match → the flow has no contract: go
   to §4, which reads the canvas only and skips steps 4 and 5.
4. The platforms are the flow's `<platform>.md` files that name a screen
   platform (never `cli`). None → halt H4. A project or platform the registry
   does not declare → halt H3.
5. `design.design_system_id` unset → halt H2. A set pin that does not resolve
   (`get_artifact`) → name the key, its value and why, then ask the Adopt or
   build question for the design system and replace the pin with the answer,
   per `system.md`; then go on.

Then run step 2 once per platform, in the order of the flow's Platforms
table, each platform being its own canvas.

## 2. Per platform

Resolve `design.projects.<project>.<platform>` with `get_artifact`.

- **No pin** → ask the Adopt or build question once for this platform: build
  a new canvas, or paste the URL of an existing artifact.
  - *Paste* → `get_artifact` on the URL; an artifact that is not of the Design
    type, or does not resolve, is said so and the question asked again. Pin its
    slug, then sync it (below).
  - *Build* → step 3.
- **A pin that does not resolve** → name the key, its value and why, then ask
  the Adopt or build question again and replace the pin with the answer.
- **A pin that resolves** → sync: follow [sync.md](sync.md) for this flow on
  this canvas. A flow folder the canvas does not hold yet is listed there, each
  pinned screen code one contract difference.

## 3. Build

A new canvas holds this flow only; every other flow is added by its own run,
through the sync. It meets the vwf standard, all eight items, built per the
Design type's own rules, read first with `describe_type` and its `format.md`,
except where the doctrine overrides them.

1. `create_from_type` the Design type once, titled `<project> — <platform>`.
   Pin its slug at `design.projects.<project>.<platform>`.
2. Write `project/canvas.json` first: the one `pages` entry
   `{"id":"screens","name":"<project> — <platform>"}`, the flow's row of
   `boards` with the `title1` note `<NNN> <flow>`, sized per The frame table,
   and the `index` board.
3. Install the design system pinned at `design.design_system_id`, per the
   Design type's install step (The Design System artifact).
4. Write every coded artboard of the flow,
   `project/<NNN>-<flow>/<CODE>.dc.html`, one file per send: the three tweaks
   of standard item 5, the frame of item 6 and The frame table, the links and
   the state hand-over of item 4, every pinned component and state (item 8),
   composed per What a screen shows.
5. Write a stub board for each link to a screen another flow homes, per What a
   screen shows.
6. Write `project/index/index.dc.html` per standard item 3.
7. Read the canvas back and run The comparison and the standard over it; a
   mismatch is fixed before the report.

Report the canvas link and the `#play-` link of the flow's first screen, as
the Design type's `format.md` forms it.

## 4. A flow with no contract

The argument names no flow folder (step 1.3), or the sync's user picked *a new
flow* for an unmatched flow folder. The design proposes the contract, per A
design with no contract:

1. Ask which project and which platform canvases hold the design, one
   question, listing the pinned canvases.
2. On each, read the folder `project/<NNN>-<flow>/` whose name matches the
   argument, into the Screens payload of the doctrine. No such folder on any
   pinned canvas → halt: "<flow> has no contract and no design: blueprint it
   with /vwf:blueprint, or design it on the canvas first."
3. Propose the flow's screens, codes, components, states and links from the
   payloads, and hand them to `/vwf:blueprint <flow>` as that pass's input,
   for the user's approval there. This skill writes no flow doc.

## 5. Record the pin

When a pin changed, write it to `.config/vwf.yaml` and commit per
`${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`, as the *Output* of `SKILL.md` says:
`docs: design <flow>`. No pin changed → no commit.
