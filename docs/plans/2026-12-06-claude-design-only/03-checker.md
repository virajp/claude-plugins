# U3 — Checker and inventory without design tools

- **Read first:** every owned file, top to bottom, before editing.
- **Lazy-load:** `.claude/skills/plugin-authoring/references/checks.md`
  (rule 8, rule 10, the retired-rules table), read only.

## Ruling

Quoted from `index.json` `decisions`:

> D2: … Checker rule 8 is retired and keeps its number, with a row in the
> retired-rules table.

> D17: Claude Design and claude-artifacts are part of the Claude host, like
> Claude Code, so they are allowed in vwf. Remove claude-design from the
> retired tokens, remove the ENUMERATION_PEERS claude-code, lovable and
> stitch with their prescription tests, and add one named exemption to the
> bare mcp__<server>__ prefix check for the server name claude-artifacts,
> with a comment naming this plan. check.ts has no name allowlist, only path
> exceptions (TOOL_NAME_EXCEPTIONS). Every other bare mcp__name still fails,
> and the retired prefixes mcp__plugin_design-tools_and
> mcp__plugin_vwf-tools_ still fail.

`TOOL_NAME_EXCEPTIONS` sits around :1683 of `check.ts`, and the bare-prefix
check around :1838-1856.

## Edits

1. **`scripts/src/check.ts`**
   - Rule 8: remove `checkDesignAdapters`, `DESIGN_ROLES`, its doc comment and
     its call site; leave a one-line comment at the call site that rule 8 is
     retired (2026-12-06, plan `2026-12-06-claude-design-only`), as retired
     rule 15 is marked.
   - Remove the `design-tools` branches of rules 4 (`DESIGN_TOOL_SKILL_RE`),
     11 (`design-tools/*/tool.yaml`), and 13 (`isLandedPath`, the
     `landedFiles` loop, the landed-tree root). Keep `"design-tool"` in
     `RETIRED_STACK_TYPES`.
   - Rule 10: D17. Keep the retired MCP prefix patterns
     (`mcp__plugin_design-tools_`, `mcp__plugin_vwf-tools_`), which guard
     against old names coming back.
   - Rule 12: if the code enumerates the stack axes, remove `design`; fix the
     "Six axes" comment to the new count.
2. **`scripts/src/check.test.ts`** — remove the rule-8 suite
   ("the design-adapter contract"), the `besideDesignRule` helper if nothing
   else uses it, the design-tools fixtures of rules 4, 11 and 13, and the
   claude-design / lovable / stitch enumeration tests; add one test that vwf
   prose naming "Claude Design" and `mcp__claude-artifacts__read_file` passes
   rule 10. Rename the arbitrary `bundle("design")` axis labels to an axis
   that still exists.
3. **`scripts/src/inventory.ts`** — remove `DESIGN_TOOLS_DIR`, `DesignTool`,
   `readDesignTools`, the "## Design tools" table, the header citation and
   the "design tools" term of the count line.
4. **`scripts/src/inventory.test.ts`** — remove the design-tool fixtures and
   the design-tools half of "tool entries and design tools".
5. **`scripts/src/marketplace.test.ts`** — the comment at :133 names
   `design-tools`; drop that name from it.
6. Rule 10 in `check.ts` and its tests: the named exemption of D17. Add a test that a bare
   `mcp__claude-artifacts__read_file` in vwf prose passes and a bare
   `mcp__other__x` still fails.

## Verification

- The unit gate.
- `mise x -- pnpm exec vitest run scripts/src/check.test.ts scripts/src/inventory.test.ts`
  passes.
- `mise x -- pnpm exec tsc --noEmit -p scripts` passes.
- `mise x -- mise run p:plugins:check` passes over the whole tree.
- `grep -n "design-tools\|DESIGN_ROLES\|checkDesignAdapters\|ENUMERATION_PEERS" scripts/src/check.ts scripts/src/inventory.ts`
  prints only the retired MCP prefix lines.

## Guardrails

- Do not touch `scripts/src/doctor-checks.test.ts` (U9) or any doc.
- Do not run the inventory or marketplace generators (U12).
- This unit runs alone in wave 1 (D23): every later commit passes the
  pre-commit `p:plugins:check` because of it. `p:plugins:check` over the
  whole tree must pass at this commit: the tree still holds the design
  tools, and no retired check reads them any more.
- Format only the files you edited:
  `mise x -- mise run code:format --fix <your files>` (D24). The unit gate only
  examines the format.

## Commit

`ops: retire checker rule 8 and allow Claude Design in vwf`
