# U12 — Gates

- **Read first:** the DECIDED line of U2's return block (the packs and tools
  it edited), from the run's action log or the orchestrator's prompt.

## Ruling

> D24: … A deletion that a file of another unit cites through
> ${CLAUDE_PLUGIN_ROOT} moves to U12, after every citer is gone:
> assets/design-adapter.md, assets/templates/canvas-claude.md and
> assets/templates/screen-prompt.md.

> D30: The mockups deletion … moves to U12, after U7 removes the last
> citer of renders.mjs.

> D16: … U12 bumps each edited pack and tool one patch and its bundle pins.

No plugin version is bumped: `release_levels` are recorded by
`/vwf:execute` at landing.

## Edits

0. Delete `plugins/vwf/skills/mockups/`, `plugins/vwf/agents/mockup-generator.md`
   and `scripts/src/mockups-{serve,links,routes,renders}.test.ts` (`rm -r`,
   `rm`; D30). First run
   `grep -rn "skills/mockups\|mockup-generator\|renders.mjs" plugins scripts/src --include=*.md --include=*.ts --include=*.mjs --include=*.json | grep -v "^plugins/vwf/skills/mockups/\|^scripts/src/mockups-\|^plugins/vwf/agents/mockup-generator.md"`
   — it must print nothing; a citer left is a QUESTION.
1. Delete `plugins/vwf/assets/design-adapter.md`,
   `plugins/vwf/assets/templates/canvas-claude.md` and
   `plugins/vwf/assets/templates/screen-prompt.md` (`rm`). First run
   `grep -rn "design-adapter.md\|canvas-claude.md\|screen-prompt.md" plugins`
   — it must print nothing outside those three files; a citer left is a
   QUESTION, not a fix.
2. Bump one patch each pack and tool that U2 edited, and its pins:
   `stacks/app-framework/swiftui/pack.yaml` 2.0.1 → 2.0.2 with
   `bundles/swift-swiftui.md`; `compose/pack.yaml` 1.0.1 → 1.0.2 with
   `bundles/kotlin-compose.md`; `flutter/pack.yaml` 2.0.1 → 2.0.2 with
   `bundles/dart-flutter.md`; `tools/typescript/tool.yaml` 1.0.2 → 1.0.3
   (all under `plugins/stackgen/`). Skip a pack U2 did not edit. A target
   with a 13 or 17 component steps past it.
3. Run `mise x -- mise run p:plugins:inventory` — regenerates
   `plugins/stackgen/stacks/inventory.md`.
4. Run `mise x -- mise run p:plugins:marketplace` — regenerates
   `.claude-plugin/marketplace.json`.

## Verification

- `mise x -- mise run p:plugins:inventory -- --check` passes.
- `mise x -- mise run p:plugins:marketplace -- --check` passes.
- `mise x -- mise run p:plugins:check` passes.
- `mise x -- mise run code:lint --all` passes.

## Guardrails

- Edit no generated file by hand.
- Do not touch a plugin's `plugin.json` version.
- Do not run `p:plugins:local` or any release task.

## Commit

`ops: delete the cited leftovers, bump the packs and regenerate`
