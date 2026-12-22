# U4 — vwf: doctor, setup and the bootstrap floor

- **Read first:** every owned file that the Edits name, top to bottom, before
  editing.
- **Lazy-load:** `plugins/stackgen/skills/stackgen-sync/SKILL.md` lines 54-82
  (the conversion that setup calls, read only — U3 edits it in the same wave
  per D4 and D5).

## Ruling

> D3: The materializer writes a section ## Tool conventions in the template
> entry body. It lists the repo-relative path of each
> .claude/skills/<skill>/references/conventions.md whose second line starts
> with Synced from bootstrap: repo/tools/<tool>/ where <tool> is a tool this
> project links or a tool the bundle names. A tool links the project when its
> projects list in data.tools of bootstrap describe --json names the project;
> a tool with no projects key links none. When no tool names the project, the
> tools the bundle names count as linked, as the materializer rule says today.
> The materializer writes the list after its bootstrap step has added and
> synced the tools. With no such file, the section is omitted.
> /stackgen:stackgen-sync re-derives the list and reports a changed list as a
> delta. The text of those files is never copied.

> D6: As an old row. oldPackRows in stack.mjs also flags a source that starts
> with tool/, with the same degraded row and the remedy /vwf:setup. Pack
> versions no longer reads tools/<slug>/tool.yaml and no longer checks tool/
> rows. Setup's Convert old lock rows step names tool/ rows beside the retired
> kinds and calls /stackgen:stackgen-sync for the conversion of D4.

> D7: 7.0.0: the tool skills exist since 6.3.0, and the claude-tool migration
> M62 that cleans the old stackgen copies since 7.0.0. Every 4.1.0 floor
> becomes 7.0.0: plugins/stackgen/assets/bootstrap-contract.md,
> plugins/vwf/assets/bootstrap-contract.md (the sentence names the old example
> install as older than 7.0.0), INSTALL_HINT in
> plugins/vwf/skills/doctor/scripts/lib/bootstrap.mjs, and the docs. The
> contract version (1) does not change. Confirmed by the user 2026-12-22.

> D17: The ux-gate copy of D2 rewrites the words that named the tool entry
> (this entry's stack, this entry owns) to name a web project of the
> framework/web-ui pack; the description stays strict YAML. Every tool/kite
> row of each doctor fixture lockfile becomes pack rows of framework/kite-web;
> a test that edits a row names the row it edits by its path.

> D19: In the wave gate, after p:plugins:inventory regenerates inventory.md. A
> wave 1 unit runs only its own test files with mise x -- pnpm vitest run
> <files>; a failure of the repo-tree tests (check of the repo root, the
> inventory compare) is expected there until the wave ends.

## Edits

1. **`plugins/vwf/skills/doctor/scripts/lib/stack.mjs`** — `oldPackRows`
   (about lines 136-160): a source that starts with `tool/` is an old row too.
   Keep `RETIRED_KINDS` as it is and add the `tool/` test beside it. Update the
   doc comment and the row message so it says "rows of a retired pack kind or
   of tool knowledge". Remove any Pack versions code that reads
   `tools/<slug>/tool.yaml`, if the script has one.
2. **`plugins/vwf/skills/doctor/scripts/lib/bootstrap.mjs`** (line 12) —
   `INSTALL_HINT` says 7.0.0.
3. **`plugins/vwf/skills/doctor/references/stack-checks.md`** (about lines
   509-526) and line 247 ("their knowledge is a tool entry now": it is
   bootstrap's tool skills now) — Pack versions reads `pack/<type>/<slug>@<version>` only; a
   `tool/` row is skipped there and reported by §5's old-row row. Remove the
   `tools/<slug>/tool.yaml` read and the word **tool** from "For a pack or tool
   record". Fix any other `tool/` mention and any 4.1.0 in the file.
4. **`plugins/vwf/skills/setup/references/materialize.md`** — the "Convert old
   lock rows" step (about lines 92-100): also a `tool/<slug>@<v>` row; the
   stackgen-sync conversion removes those rows and offers to delete the
   unedited files. Line about 179: the adapter materializes the bundle's packs
   and writes the paths of bootstrap's tool conventions (D3), not tool
   knowledge.
5. **`plugins/vwf/assets/stack-adapter.md`** — line about 122 (the
   `ux-gate` row can stay), lines 426-434 (the payload no longer lands tool
   knowledge: the entry lists the paths of bootstrap's tool conventions, per
   D3), lines 474-478 (the `ux-gate` comes from a pack of the project's
   stack), and any other tool-knowledge text.
6. **`plugins/vwf/assets/stack-vocabulary.md`** (about lines 64-67) — replace
   "Tool knowledge follows the linked tools" with: the rules for a linked tool
   are bootstrap's skill for that tool, and the template entry lists their
   paths.
7. **`plugins/vwf/assets/bootstrap-contract.md`** (lines 29, 32, 35) — 4.1.0
   becomes 7.0.0; "(a 4.0.0 install)" becomes an install older than 7.0.0.
8. **`scripts/src/fixtures/doctor-checks/single/.claude/stackgen/lock.yaml`**
   and **`scripts/src/fixtures/doctor-checks/multi/dock-app/.claude/stackgen/lock.yaml`**
   — every `tool/kite@1.0.0` row of each file (D17) becomes a current pack row:
   `source: pack/framework/kite-web@1.0.0`, its `component` the matching
   `framework/kite-web`, hash unchanged.
9. **`scripts/src/doctor-checks.test.ts`** — every `source: tool/kite@1.0.0`
   string in a `replace` (about lines 668, 697, 847) becomes the new fixture
   text of edit 8. The test "a current pack row is no finding" then needs no
   replace. Add one test in "retired pack rows (D6, D8)": a `tool/kite@1.0.0`
   row is one `old-pack-row` degraded row whose message names
   `tool/kite@1.0.0`. Update any test that asserts the `INSTALL_HINT` text.

## Verification

- `mise x -- mise run code:format --all` passes.
- `mise x -- pnpm vitest run scripts/src/doctor-checks.test.ts` passes.
- `rg -n '4\.1\.0|tools/<slug>|tool knowledge|tool entry' plugins/vwf -g '!bootstrap.mjs' scripts/src/doctor-checks.test.ts scripts/src/fixtures`
  prints nothing.
- `rg -n 'tool/' plugins/vwf/skills/doctor plugins/vwf/skills/setup` prints
  only the old-row text of edits 1, 3 and 4.

## Guardrails

- Do not edit `plugins/stackgen/**`: U2 and U3 own it.
- Do not edit `scripts/src/check*.ts` or `scripts/src/inventory*.ts`: U1 owns
  them.
- Do not change the contract version 1 or `config_format`.
- `plugins/**/*.md` is not formatted by dprint: keep the fold width by hand.

## Commit

`feat: vwf reports tool knowledge rows and needs bootstrap 7.0.0`
