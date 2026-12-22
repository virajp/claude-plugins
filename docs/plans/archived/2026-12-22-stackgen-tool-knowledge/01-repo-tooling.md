# U1 — Repo tooling: checker and inventory

- **Read first:** every owned file, top to bottom, before editing.
- **Lazy-load:** `.claude/skills/plugin-authoring/references/checks.md` (the
  rule text, read only — U6 edits it).

## Ruling

> D10: check.ts drops every tools/ branch: the tools/* loop in
> checkPackConfigTier, the tool.yaml manifest read, the tools branch of
> isLandedPath and the tools/ docs of LANDED_TIERS and checkFrontmatterYaml.
> It adds one finding: a plugin that holds a tools/ directory gets tools/ is
> retired — tool knowledge is bootstrap's. The -ux-gate rule and
> RETIRED_STACK_TYPES stay. inventory.ts drops TOOLS_DIR, readToolEntries and
> the ## Tool knowledge section.

> D11: Confirmed by the user at the shape gate 2026-12-22: delete
> .config/mise/tasks/p/plugins/npm-normalize-test.py, the npm-normalize-hook-
> test hook in .config/pre-commit-config.yaml, and the npm-normalize hook
> tests step in .github/workflows/plugins.yml. The hook ships from bootstrap's
> Mac claude tool now. U1 does it, so the config change is staged in the first
> commit of the run and the old hook is gone before U2 deletes
> plugins/stackgen/tools/pnpm/hooks/ (D16).

> D16: Confirmed by the user 2026-12-22. The units commit in wave order U1,
> U2, U3, U4. U1 (tooling) commits first: the new check.ts and inventory.ts,
> and the npm test removal of D11, so .config/pre-commit-config.yaml is staged
> in that commit and no later commit meets it modified and unstaged; no
> plugins/ hook runs on U1. The unit gate runs p:plugins:inventory before each
> commit, so U2 commits the inventory.md that the committed inventory.ts
> writes, and U2 owns inventory.md in wave 1 (U7 owns it again in wave 4). U3
> changes no part of kinds.md that the inventory reads (the kind headings), so
> its commit passes the inventory check with the inventory.md of U2.

> D19: In the wave gate, after p:plugins:inventory regenerates inventory.md. A
> wave 1 unit runs only its own test files with mise x -- pnpm vitest run
> <files>; a failure of the repo-tree tests (check of the repo root, the
> inventory compare) is expected there until the wave ends.

## Edits

1. **`scripts/src/check.ts`** — per D10: the doc comment at about lines
   456-459, the `tools/*` loop at about 571-582 (keep the `stacks/*/*` loop),
   the `tool.yaml` wording of `packFactFaults` and its doc (about 626-645),
   the doc at about 713 and 850, the `tools` branch of `isLandedPath` (about
   994-1003), and the `tools/` mention in the `RETIRED_STACK_TYPES` doc (about
   1058). Add the D10 finding in the function that walks the plugin root:
   `<plugin>/tools/` exists → one finding with the D10 message. Keep the
   message text exactly `tools/ is retired — tool knowledge is bootstrap's`.
2. **`scripts/src/check.test.ts`** — remove or rewrite every test that builds
   a `tools/` fixture (about lines 326-345, 541-614, 890-896, 1045-1052,
   1183-1191): a hook test keeps only its `stacks/` half; a rule that also
   applied to a tool entry keeps its pack case. Add one test: a plugin with
   `tools/swift/tool.yaml` gets the D10 finding.
3. **`scripts/src/inventory.ts`** — remove `TOOLS_DIR` (line 54), the tool
   entry type (about 79), `readToolEntries` (about 201-211) and its call
   (about 111), the `## Tool knowledge` section of the output, and the
   `../tools/<slug>/tool.yaml` text of the header (about 238 and 295) and of
   the file doc (line 9).
4. **`scripts/src/inventory.test.ts`** — remove the test "lists every
   tools/<slug>/tool.yaml" (about line 96) and any other `tools/` fixture.
5. **`.config/mise/tasks/p/plugins/npm-normalize-test.py`** — delete it with
   `rm` (D11).
6. **`.config/pre-commit-config.yaml`** — remove the hook entry with
   `id: npm-normalize-hook-test` (about lines 125-130), and nothing else.
   Keep the `repo: local` block and its other hooks.
7. **`.github/workflows/plugins.yml`** — remove the step
   `npm-normalize hook tests` and its comment line (about lines 63-65).

## Verification

- `mise x -- mise run code:format --all` passes.
- `mise x -- pnpm vitest run scripts/src/check.test.ts scripts/src/inventory.test.ts`
  passes, save the repo-tree tests that D19 names.
- `rg -n 'npm-normalize' .config .github` prints nothing.
- `mise x -- pnpm exec tsc --noEmit -p scripts` passes.
- `rg -n 'TOOLS_DIR|tools/\*|tool\.yaml' scripts/src`
  prints only the D10 test and the D10 finding.

## Guardrails

- Do not edit `scripts/src/doctor-checks.test.ts` or
  `scripts/src/fixtures/**`: U4 owns them.
- Do not regenerate `plugins/stackgen/stacks/inventory.md`: the unit gate
  does, and U2 commits it (D16).
- Do not change any other hook of `.config/pre-commit-config.yaml`.
- Delete with `rm`, never `git rm`.

## Commit

`refactor: the checker and the inventory drop tool knowledge`
