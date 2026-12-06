# U4 — /vwf:design for a flow

- **Read first:** `plugins/vwf/assets/claude-design.md` (U1) whole, then
  `plugins/vwf/skills/screens/SKILL.md` and its `references/` (today's
  skill, which you replace).
- **Lazy-load:** `plugins/vwf/skills/blueprint-authoring/references/ui-ux-contract.md`
  and `flow-contract.md` (read only: what a Screens contract pins);
  `plugins/vwf/skills/design-system/SKILL.md` (read only: the frontmatter
  shape of a user-invocable vwf skill).

## Ruling

Every entry of `index.json` `decisions` that lists U4: D1, D2, D5, D6, D7,
D8, D9, D11, D12, D15, D24, D29, D33. Read each there in full. The core:

> D5: One skill, /vwf:design, at plugins/vwf/skills/design/. `/vwf:design
> system` handles the design system; `/vwf:design <flow>` handles one flow's
> screens on every platform the flow implements. /vwf:screens and
> /vwf:design-system are removed, with no alias. … Its files: SKILL.md (U4)
> and references/flow.md, references/sync.md (U4), references/system.md
> (U5).

> D7: When no pin exists, the first run … asks one question: build a new
> one, or paste the URL of an existing artifact. … Building a flow's screens
> with no design system pinned halts: run /vwf:design system first.

> D9: When /vwf:design <flow> names a flow that has no contract yet, or the
> canvas holds a flow folder that matches no flow, the design proposes the contract
> … routed through /vwf:blueprint for the user's approval.

## Edits

1. **`plugins/vwf/skills/design/SKILL.md`** (new) — frontmatter: `name:
   design`, a quoted description that names both modes and says the skill
   builds a design when none exists and otherwise syncs it with the
   contract item by item; `argument-hint: "system | <flow>"`;
   `disable-model-invocation: false`; `depends-on` names `vwf:blueprint`
   and `vwf:design-system-authoring`. Body: the two modes and their
   dispatch (`system` → `references/system.md`, which U5 writes; a flow →
   `references/flow.md`); the State table (`.config/vwf.yaml` pins, the
   artifacts, the flow docs read only); a Halt table: the D15 connector
   halt, "no design system — run `/vwf:design system` first" (D7), an
   unknown project or platform, a flow that names no screen platform; the
   Never list (never edits a flow doc, never publishes without the one
   consent, never writes a brief file). Cite
   `${CLAUDE_PLUGIN_ROOT}/assets/claude-design.md` for the standard, the
   pins, the sync and the payloads; do not restate them.
2. **`references/flow.md`** (new) — the flow mode, per platform the flow
   implements: resolve the project and the pin; no pin → the D7 question,
   once per platform; a pin that does not resolve → D29;
   build → write every coded artboard and `index/index.dc.html` per the
   doctrine's standard, install the design system, then report the canvas
   link and the `#play-` link of the flow's first screen; a pinned canvas →
   `references/sync.md`; a flow with no contract → D9, the design proposes
   the screens payload, handed to `/vwf:blueprint`. Record the pin and
   commit `.config/vwf.yaml` through `/vwf:git-workflow` (`docs: design
   <flow>`) only when a pin changed.
3. **`references/sync.md`** (new) — the D8 procedure for a flow: the
   comparison of the doctrine, the standard gaps, the open comments (D12:
   reply to and resolve each decided one in the same preview), the orphans
   and each unmatched flow folder (D8's three answers); the stub boards of
   D33; one question per item with the three answers (design wins,
   contract wins, both in part, the part named); the one preview; the one
   consent; the contract changes routed through `/vwf:blueprint`; the
   artifact edits published with `base_version`; the conflict loop. It is
   written so U5's `system.md` can cite it for the design system's sync.
4. **`plugins/vwf/skills/screens/`** and **`plugins/vwf/skills/import-screens/`**
   — delete (`rm -r`).

## Verification

- The unit gate.
- `test ! -e plugins/vwf/skills/screens && test ! -e plugins/vwf/skills/import-screens`.
- `grep -rn "prompt <flow>\|CLAUDE--\|index--\|import-screens\|darkMode\|flows_rendered\|design\.built\|docs/prompts/screens\|#state=" plugins/vwf/skills/design`
  prints nothing.
- The frontmatter parses as strict YAML:
  `node -e 'const s=require("fs").readFileSync("plugins/vwf/skills/design/SKILL.md","utf8");console.log(s.split("---")[1])'`
  shows every value with a colon quoted.

## Guardrails

- Do not write `references/system.md` (U5), and do not edit
  `assets/claude-design.md` (U1): when it lacks a fact you need, return a
  QUESTION.
- Strict YAML frontmatter: a colon inside an unquoted description value drops
  the skill silently; quote it.
- `plugins/**/*.md` is not dprint-formatted; keep 80 columns by hand.
- Format only the files you edited:
  `mise x -- mise run code:format --fix <your files>` (D24). The unit gate
  only examines the format.
- Delete with `rm`, never `git rm`.

## Commit

`feat: add /vwf:design for a flow and remove /vwf:screens`
