# U2 — stackgen drops the addon axis

- **Read first:** every owned file, top to bottom, before editing.
- **Lazy-load:** `plugins/vwf/assets/stack-adapter.md` lines 197-228 (read
  only — the menu payload contract U3 edits in the same wave, so the two
  sides agree); `plugins/stackgen/skills/stackgen-sync/SKILL.md` lines 73-74
  (read only — kept by D8).

## Ruling

> D10 (reversal): 2026-11-02-optional-tools-in-vwf-tools.md D6 and D7: the
> addon axis and the addons: key are retired at config_format 29.

> D8: Kept: stackgen-sync's legacy pack/addon lock-row removal and the
> checker's RETIRED_STACK_TYPES entry in scripts/src/check.ts. They refuse
> and clean old data.

> D11: The gates unit U6 … removes the addon sentence from the description
> in plugins/stackgen/.claude-plugin/plugin.json, then runs …
> p:plugins:marketplace, which rewrites .claude-plugin/marketplace.json. No
> other unit edits these files.

The menu payload loses the `addon` axis: stackgen returns no entry with
`axis: addon`, and no `plugin`, `marketplace`, `repo` or `needed_by` field.

## Edits

1. **`plugins/stackgen/assets/addons.yaml`** — delete the file with `rm`.
2. **`plugins/stackgen/skills/stackgen-stack-menu/SKILL.md`** — remove every
   addon part: the description words about addons (line 4), the read of
   `addons.yaml` and the addon entries (about lines 73-80 and 98-109), and the
   addon lines near 136 and 149-153. The menu returns bundles, repo bundles,
   design tools and compose-a-bundle only. Fix any count or list that named
   the addons.
3. **`plugins/stackgen/skills/stackgen-stack-template/SKILL.md`** — remove the
   case for an addon slug (lines 95-96).
4. **`plugins/stackgen/skills/stackgen-stack-template/references/bootstrap-handoff.md`**
   — remove the "addon outside bootstrap" passage (lines 22-24). Rewrite the
   paragraph at lines 125-129 without a plugin name: a `bootstrap.plugins`
   record that a retired `addon/` pack wrote is no longer this handoff's;
   `/stackgen:stackgen-sync` drops it once, with the addon rows (D8).
5. **`plugins/stackgen/assets/pack-format.md`** — delete the "Addons" section
   (lines 210-224) and any link to it.
6. **`plugins/stackgen/assets/taxonomy.md`** — lines 76-79: keep the fact that
   `addon` is no pack type (the checker still refuses it, D8), and remove the
   text that says an addon is a Claude plugin offered on its own axis.
7. **`plugins/stackgen/assets/output-tree.md`** — lines 93-94 and 382: remove
   the addon-not-a-pin text; keep a one-line note that old `addon/` packs are
   retired, if the passage is about retired packs.

## Verification

- `mise x -- mise run code:format --all` and `mise x -- mise run code:lint --all`
  pass.
- `test ! -e plugins/stackgen/assets/addons.yaml`.
- `rg -n -i 'addons\.yaml|axis: addon|taste-skill' plugins/stackgen --glob '!design-tools/**'`
  prints nothing, except the kept `stackgen-sync` lines (D8).

## Guardrails

- Do not touch `.claude-plugin/marketplace.json` or
  `plugins/stackgen/.claude-plugin/plugin.json` — U6 edits both (D11).
- Do not touch `plugins/stackgen/skills/stackgen-sync/**` (D8) or
  `plugins/stackgen/design-tools/**` (U1, U6).
- Do not touch `plugins/vwf/**` — U3 owns the vwf side of the contract.
- `plugins/**/*.md` is not dprint-formatted: match the fold width by hand.
- Delete with `rm`, never `git rm`.

## Commit

`feat: stackgen drops the addon axis`
