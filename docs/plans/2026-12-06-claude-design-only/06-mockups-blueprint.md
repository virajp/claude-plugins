# U6 — Remove mockups; blueprint out of the design

- **Read first:** every owned file you edit, top to bottom, then
  `plugins/vwf/assets/claude-design.md` (U1).

## Ruling

Every entry of `index.json` `decisions` that lists U6: D1, D3, D4, D5, D14, D24, D30, D32.
Read each there in full. The core:

> D3: Remove /vwf:mockups, agents/mockup-generator.md, blueprint §6a and
> references/screen-review.md, and the kept execute renders.

> D4: … /vwf:blueprint no longer halts when a UI flow has no design system.
> /vwf:plan is the one design gate (D10).

## Edits

1. Do not delete `plugins/vwf/skills/mockups/` or its agent and tests: U12
   deletes them (D30), after U7 removes the last citer.
2. **`plugins/vwf/skills/blueprint/SKILL.md`** — remove §6a from the phase
   table and routing, the coverage-stamp condition on the §6a visual review,
   the `flows_rendered` drop and its `/vwf:mockups` pointer, the §6a section,
   the §6a review outcome and the "skipped §6a downgrades" rule, and the
   `screens/<project>/<NNN>-<flow>/<platform>` entry kind of
   `blueprint.remaining` (around :163, :506, :562; D30), and the same kind in
   `plugins/vwf/agents/blueprint-surveyor.md` (its condition 6 around :63-64
   and the WORKLIST line around :144). Remove the
   halt "This flow has UI but no design system. Run `/vwf:design-system`
   first." (around :231-235): a Screens contract names components and states
   and defers the look to the design (D1); when the design system exists,
   the component names it pins are checked against it, else that check is
   skipped. Where a reader wants to see screens, point to
   `/vwf:design <flow>`.
3. **`plugins/vwf/skills/blueprint/references/screen-review.md`** — delete.
4. **`plugins/vwf/agents/blueprint-reviewer.md`** and
   **`blueprint-coherence-reviewer.md`** — a check against
   `design-system.md` runs only when the design system is pinned or a full
   text-only doc exists; with the pointer form they read the component list
   from the pointer's artifact through the claude-artifacts read tools, which
   they list per D14, and skip the check when the tools are absent. On a
   pin that does not resolve they skip the check and return the D32 `PIN:`
   line; they never halt on it.
5. **`plugins/vwf/skills/blueprint/SKILL.md`** — on a reviewer's `PIN:`
   line, ask the user the D32 question (skip the component-name check for
   this sweep, or fix the pin now with `/vwf:design system`), one question,
   the skip first.

## Verification

- The unit gate.
- `grep -rn "mockups\|mockup-generator\|flows_rendered\|§6a\|screen-review\|/vwf:design-system\|/vwf:screens" plugins/vwf/skills/blueprint plugins/vwf/agents/blueprint-reviewer.md plugins/vwf/agents/blueprint-coherence-reviewer.md`
  prints nothing.

## Guardrails

- Do not touch `skills/plan/` or `skills/execute/` (U7), or the
  `blueprint-authoring` skill (U8).
- `plugins/**/*.md` is not dprint-formatted; keep 80 columns by hand.
- Format only the files you edited:
  `mise x -- mise run code:format --fix <your files>` (D24). The unit gate
  only examines the format.
- Delete with `rm`, never `git rm`.

## Commit

`feat: remove /vwf:mockups and take the design out of the blueprint`
