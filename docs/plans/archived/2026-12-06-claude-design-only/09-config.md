# U9 — Config format 30, setup and doctor

- **Read first:** every owned file you edit, top to bottom, then
  `plugins/vwf/assets/claude-design.md` (U1), its *The pins* section.
- **Lazy-load:** the 28 → 29 step as the pattern:
  `assets/vwf-config.md` (its migrations entry, around :968-990),
  `skills/setup/references/format-lineage.md` (row 136),
  `skills/setup/references/migrate-pipeline.md` (:252-299),
  `skills/setup/references/migration-and-consent.md` (:73-80),
  `skills/setup/SKILL.md` (:166-202).

## Ruling

Every entry of `index.json` `decisions` that lists U9: D2, D4, D5, D13,
D18, D19, D24, D28, D30, D31. Read each there in full. The core:

> D18: config_format moves 29 -> 30. The /vwf:setup 29 -> 30 step is
> minimal: it removes projects.<p>.design and design.flows_rendered and
> stamps 30; it deletes and generates nothing. … The 25 -> 26 step removes a
> claude-design pin without asking and no longer offers claude-code, lovable
> or stitch. blueprint_format stays 26.

> D4: Design leaves the chain. The chain is setup -> product -> architecture
> -> blueprint -> plan -> execute, with verify and feedback closing the loop.

## Edits

1. **`plugins/vwf/assets/vwf-config.md`** — `config_format: 30`; the schema:
   drop `projects.<p>.design` and `design.flows_rendered`;
   `design.projects` and `design.design_system_id` hold Claude Design slugs;
   keep `design.viewports` with sizes only: the list form no longer replaces
   the OS list and its order sets nothing; the Reading rules entry (around
   :356-368) resolves the OS list per D6 (D31); drop the `screens/<project>/<NNN>-<flow>/<platform>`
   entry kind of `blueprint.remaining` (D30). The citations of
   `canvas-claude.md`'s Layout block (around :134 and :364-365) point to
   `${CLAUDE_PLUGIN_ROOT}/assets/claude-design.md`. Add the 29 → 30
   migrations entry per D18 and D30 (it also removes every `screens/…` entry
   from `blueprint.remaining`),
   stating that `blueprint_format` does not move. Leave the older entries as
   history.
2. **`plugins/vwf/skills/setup/`** — the 29 → 30 step in the five places the
   pattern uses (`format-lineage.md` row and "What the stamps mean now",
   `migrate-pipeline.md` procedure, `migration-and-consent.md` paragraph,
   `SKILL.md` summary naming it first), minimal per D18. The 25 → 26 step
   per D18: its design MCQ in `migration-and-consent.md` (:40-52) and its
   procedure in `migrate-pipeline.md` (:77-97). `SKILL.md`: the chain line
   (:20) per D4, and the "chain forward" print (around :367) names
   `/vwf:design` as optional after `/vwf:architecture`, not as a step.
   `references/claude-md.md` (around :10): the same chain line per D4.
   `materialize.md`: no design tool moves into or is installed in
   `vwf-tools`. Where setup cites the conformant design-system example,
   name both examples of D28. Every `/vwf:design-system` and
   `/vwf:screens` becomes `/vwf:design system` or `/vwf:design <flow>`.
3. **`plugins/vwf/skills/doctor/`** — `scripts/lib/stack.mjs`: drop `design`
   from `PROJECT_AXES`, drop `DESIGN_ROLES` and `designRows()` and its call;
   keep `design-tool` in `RETIRED_KINDS`. `references/stack-checks.md` and
   `SKILL.md`: remove the design-tool row and the "screen projects need
   `design`" rule; the `design.viewports` check stays and adds D31's non-blocking finding
   (a list entry outside D6's OS list, or a list missing one of them).
   `skills/setup/references/materialize.md` (around :203): the list form no
   longer outranks the stack's OS list (D31). A repo still holding
   `projects.<p>.design` is `config_format` drift, reported as such.
4. **`scripts/src/doctor-checks.test.ts`** — remove the "design tools (D8)"
   cases; add one case that a `projects.<p>.design` key yields no design row.
5. **`plugins/vwf/.claude-plugin/plugin.json`** — keywords: drop `mockups`
   and `vwf-design-adapter`, add `claude-design`. Do not touch `version`.

## Verification

- The unit gate.
- `mise x -- pnpm exec vitest run scripts/src/doctor-checks.test.ts` passes.
- `grep -rn "DESIGN_ROLES\|designRows" plugins/vwf/skills/doctor` prints
  nothing.
- `grep -rn "design-system → blueprint" plugins/vwf/skills/setup/`
  prints nothing.

## Guardrails

- Never issue 13 or 17 as a format number: 30 is correct.
- Do not touch `plugins/vwf/skills/init/` (it reads the format number from
  `vwf-config.md`) or the test fixtures that hold `config_format: 27`.
- Do not touch `scripts/src/check*.ts` (U3).
- 95octane's migration is not this unit's (D19).
- `plugins/**/*.md` is not dprint-formatted; keep 80 columns by hand.
- Format only the files you edited:
  `mise x -- mise run code:format --fix <your files>` (D24). The unit gate
  only examines the format.

## Commit

`feat: move vwf to config format 30 and take design out of the chain`
