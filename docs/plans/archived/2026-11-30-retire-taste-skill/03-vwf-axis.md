# U3 — vwf retires the addon axis at config_format 29

- **Read first:** every owned file, top to bottom, before editing.
- **Lazy-load:** `plugins/stackgen/skills/stackgen-stack-menu/SKILL.md` (read
  only — U2 removes its addon entries in the same wave); `scripts/src/check.ts`
  lines 1071-1080 (read only — kept by D8).

## Ruling

> D5: For each name in addons:, remove its key from
> tools.claude.plugins.project by the procedure of D14, run mise run setup:ai (which uninstalls it), then
> delete the addons: key, on the one setup consent. This follows the 25 to 26
> precedent for context7 and notion. A user who still wants taste-skill
> installs it at user scope by hand.

> D8: Kept: stackgen-sync's legacy pack/addon lock-row removal and the
> checker's RETIRED_STACK_TYPES entry in scripts/src/check.ts. They refuse
> and clean old data.

> D10 (reversal): 2026-11-02-optional-tools-in-vwf-tools.md D6 and D7: the
> addon axis and the addons: key are retired at config_format 29.

> D12: The 28 to 29 step knows the one addon a shipped menu ever offered
> after config_format 26: the name `taste-skill` maps to the key
> `taste-skill@taste-skill`, because addons.yaml no longer exists to look it
> up. Any other name in addons: is reported by name and left for the user to
> remove from tools.claude.plugins.project by hand; the addons: key is still
> deleted. The step runs in the base repo only, where the declare step wrote
> the key.

> D13: The old steps stop adding taste-skill. U3 edits the 24 to 25 and 25
> to 26 steps (migrate-pipeline.md), their lineage rows (format-lineage.md)
> and the re-pin offer (migration-and-consent.md:43): they add nothing to
> addons: now, and each row gets one note that the 28 to 29 step retires the
> key. A migrating repo never installs a plugin that it removes two steps
> later.

> D14: Read, edit and write the whole map: bootstrap config get
> tools.claude.plugins.project --json; remove the key of each addons: name
> (D12); quote the serialized map per ## Passing values of
> assets/bootstrap-contract.md; write it back with bootstrap config set
> tools.claude.plugins.project <JSON object> --json. A map that would not
> change writes nothing. The procedure is written out in full in the
> migrate-pipeline step, because U3 deletes the Declare the addons section of
> materialize.md that holds it today.

> D15: No consent row. The step removes an empty addons: [] and moves the
> stamp to 29 with the normal stamp write of the setup spine; it asks
> nothing, because nothing is installed or removed. This matches the format
> 23 rule that a config that never carried the block only takes the stamp. A
> consent row is shown only when addons: names at least one entry.

> D18: Skip the map write. When the base repo does not select the claude
> tool, or tools.claude.plugins.project is absent, the step writes no map and
> does not run setup:ai; it still deletes addons: and moves the stamp to 29,
> with one report line that no plugin was removed. Any other failed bootstrap
> call stops the step with bootstrap errors messages.

> D19: Keep the check. Before the step writes the map, it examines every
> key. A key that is not <name>@<marketplace> (a name and a marketplace of
> letters, digits, ., _ and -, one @ between them) stops the step with a
> report that names the key; the step writes nothing and the stamp stays 28.
> This is the check of materialize.md step 3 today.

> D22: Stop, and let the next pass finish. The step stops and shows the
> setup:ai error; addons: stays and the stamp stays 28. The next migrate pass
> reads a map with no addon key, so it writes nothing (D14); it runs setup:ai
> again, then deletes addons: and moves the stamp to 29. The consent row of
> that pass names only the uninstall.

## Edits

1. **`plugins/vwf/assets/stack-adapter.md`** — remove the `addon` axis from
   the contract: the axis list (line 15 and 87), the addon menu fields
   `plugin`, `marketplace`, `repo`, `needed_by` and `axis: … | addon` in the
   menu payload schema (lines 197-228), and the addon passages at lines
   116-118, 305, 339-374, 422 and 462-463. Fix every axis count ("eight axes"
   becomes "seven axes", and so on).
2. **`plugins/vwf/assets/stack-vocabulary.md`** — delete the eighth axis
   (lines 72-98) and fix the axis count.
3. **`plugins/vwf/assets/vwf-config.md`**
   - Remove `addons:` from the schema (lines 47-49, 81) and from the readers
     and writers table (259, 306), and the "additive, no bump" note on
     `addons:` (around 380-392).
   - Line 16: "eight axes" becomes "seven axes".
   - The current stamp (around lines 62-65) becomes `config_format: 29`.
   - Add a **`28 → 29` migration** bullet after the `27 → 28` one (around line
     941), in the same style: the addon axis retires; in the base repo, for
     each name in `addons:`, remove its key from `tools.claude.plugins.project`
     (D12 for the key, D14 for the write), then `mise run setup:ai` when `claude` is selected
     and a key was removed, then delete `addons:`; one consent; a declined step
     writes nothing and the stamp stays 28; an empty or absent `addons:`
   takes the stamp with no consent row (D15). State that `blueprint_format`
     stays unchanged and that neither 13 nor 17 is in play.
   - Keep the history bullets for 25 and 26 as they are.
4. **`plugins/vwf/skills/architecture/SKILL.md`** and
   **`plugins/vwf/skills/architecture/references/stack-menu.md`** — remove the
   tools round (SKILL.md lines 247, 270-272, 392; stack-menu.md lines 13, 27,
   63, 217-243) and every write of `addons:`. Fix the round list and counts.
5. **`plugins/vwf/skills/setup/references/materialize.md`** — delete the
   section "## Declare the addons" (lines 199-227) and its other mentions
   (lines 39, 46, 74-75, 91, 101, 106, 127-144, 258-260, 370-371), including
   its report line. The rest of the pass does not change.
6. **`plugins/vwf/skills/setup/references/migrate-pipeline.md`** — add the
   **`config_format` 28 → 29** step after `27 → 28`, in the same style:
   it runs once the stamp reads 28, in the base repo only, with the work of
   D5 and D12, the map written by the procedure of D14, in full, the empty
   case of D15, the absent-map case of D18 and the key-shape check of D19,
   and the failed setup:ai case of D22;
   quote each value per
   `## Passing values` of `${CLAUDE_PLUGIN_ROOT}/assets/bootstrap-contract.md`;
   any other failed `bootstrap` call stops the step with bootstrap's `errors`
   messages; one consent row; a
   declined row writes nothing and the next migrate pass offers it again.
   In the 24 → 25 and 25 → 26 steps (lines 60-87), remove the part that adds
   `taste-skill` to `addons:` and the offer to add it, and add one note that
   the 28 → 29 step retires the key (D13). Keep the rest of both steps.
7. **`plugins/vwf/skills/setup/references/format-lineage.md`** — add the row
   for `config_format` 29: from "an `addons:` list in `.config/vwf.yaml`"
   to "retired: the addon axis is gone", kind `retirement`, the work as D5
   and D12. In the rows for 25 and 26, remove the text that adds
   `taste-skill` to `addons:` and add one note that the 28 → 29 step retires
   the key (D13). Keep the rest of both rows. The current stamp the file
   names (line 18, **28**) becomes **29**.
8. **`plugins/vwf/skills/setup/references/migration-and-consent.md`** — line
   33: the consent row of the 28 → 29 step replaces the addon consent row.
   Line 43: remove the offer to add `taste-skill`; on a claude-code re-pin
   the question offers no addon.
9. **`plugins/vwf/skills/setup/SKILL.md`** — the current stamp (line 166)
   becomes `config_format: 29`, with one sentence for the latest step,
   `28 → 29`. Remove the addon lines at 184, 190 and 259-265.
10. **`plugins/vwf/skills/doctor/scripts/lib/stack.mjs`** — delete
    `addonRows` (lines 290-315) and its export. In the header comment (line
    10), remove "an addon absent from the claude tool's plugins.project," and
    keep the rest. Keep `RETIRED_KINDS` (line 56) unchanged.
11. **`plugins/vwf/skills/doctor/scripts/lib/index.mjs`** — remove the import
    and the call of `addonRows` (lines 17, 76).
12. **`plugins/vwf/skills/doctor/SKILL.md`** and
    **`plugins/vwf/skills/doctor/references/stack-checks.md`** — remove the
    "Addons" check (SKILL.md lines 210, 250, 357; stack-checks.md lines 13,
    208-220, 258-271, 305-306).
13. **`scripts/src/doctor-checks.test.ts`** — delete the addons test block
    (lines 747-782) and any import it alone used.

## Verification

- `mise x -- mise run code:format --all` and `mise x -- mise run code:lint --all`
  pass.
- `mise x -- pnpm vitest run scripts/src/doctor-checks.test.ts` passes.
- `rg -n 'addonRows' plugins scripts` prints nothing.
- `rg -n -i '\baddons?\b' plugins/vwf` prints only the migration history
  (vwf-config.md, migrate-pipeline.md, format-lineage.md,
  migration-and-consent.md, setup SKILL.md's 28 → 29 sentence) and
  `RETIRED_KINDS` in stack.mjs.
- `node plugins/vwf/skills/doctor/scripts/checks.mjs --repo .` exits 0.

## Guardrails

- Do not touch `scripts/src/check.ts` (D8) or any file under
  `plugins/stackgen/**` (U1, U2).
- Do not edit `.config/vwf.yaml` of this repo, or
  `scripts/src/fixtures/plan-queue/yaml/vwf.yaml` (a valid format 28 config).
- `plugins/**/*.md` is not dprint-formatted: match the fold width by hand.
- Write `mise run <task> -- --flag` when a task gets a flag that its usage
  spec does not declare (D21); `code:format --all` and `code:lint --all` take
  the bare flag.
- Delete with `rm`, never `git rm`.

## Commit

`feat: vwf retires the addon axis at config_format 29`
