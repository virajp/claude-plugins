# U7 — The live design gate of /vwf:plan; execute without kept renders

- **Read first:** every owned file you edit, top to bottom, then
  `plugins/vwf/assets/claude-design.md` (U1), its *The comparison* section
  above all.

## Ruling

Every entry of `index.json` `decisions` that lists U7: D3, D5, D10, D15,
D24, D29. Read each there in full. The core:

> D10: /vwf:plan reads each UI flow's boards live (its folder
> project/<NNN>-<flow>/ on the canvas), through the claude-artifacts read tools, for every platform the flow implements, and
> compares the codes, pinned components, states and links with the current
> contract. A UI flow with no design system pin, no canvas pin, no flow folder or any
> mismatch halts the plan, naming /vwf:design <flow> (or /vwf:design system).
> Visual edits never halt it. No stamp is kept. A flow with no screen
> platform is not checked.

> D3: … where /vwf:execute used to copy renders (a plan with `covers`) it
> sets stages.renders `skipped` with the detail `no kept renders`, and a plan
> without `covers` keeps the `no covers` reason.

## Edits

1. **`plugins/vwf/skills/plan/SKILL.md`** — add the design gate to §2, after
   the doctor and unresolved-axis halts (around :150-200), for every chain
   element that is a flow with a screen platform: load the tools (D15), run
   the doctrine's comparison, and halt per D10 with one line per mismatch
   and the command that fixes it; a pin that does not resolve halts per D29. Add the gate to the halt list and the
   description's halt clause. An entity slice is not checked.
2. **`plugins/vwf/skills/plan/references/delta-checks.md`** — remove the
   "Visual-review advisory" section (around :95-110): the gate replaces it.
   Remove `flows_rendered`, `/vwf:mockups` and `docs/prompts/screens`.
3. **`plugins/vwf/skills/execute/SKILL.md`**,
   **`references/acceptance-and-ux.md`**, **`references/final-report.md`**,
   **`references/rules.md`**, **`plugins/vwf/assets/execute-stages.md`** —
   remove "Keep the renders", the `renders.mjs` call, the scratchpad renders
   path, the rule that asks before copying, the `RENDER:` relay and every
   `/vwf:mockups renders` pointer; set `stages.renders` per D3.

## Verification

- The unit gate.
- `grep -rn "mockups\|renders.mjs\|flows_rendered\|RENDER:\|docs/prompts/screens\|/vwf:screens\|/vwf:design-system" plugins/vwf/skills/plan plugins/vwf/skills/execute plugins/vwf/assets/execute-stages.md`
  prints nothing.
- `grep -n "no kept renders" plugins/vwf/skills/execute plugins/vwf/assets/execute-stages.md -r`
  prints at least one line.

## Guardrails

- Do not touch the plan schema, `plan.mjs` or `assets/templates/plan-folder.md`:
  the `stages.renders` key stays.
- Do not touch `skills/blueprint/` (U6).
- `plugins/**/*.md` is not dprint-formatted; keep 80 columns by hand.
- Format only the files you edited:
  `mise x -- mise run code:format --fix <your files>` (D24). The unit gate
  only examines the format.

## Commit

`feat: gate /vwf:plan on a matching design and drop the kept renders`
