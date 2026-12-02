DECISION 2026-11-30 ★4 | addon axis | the addon axis and the addons: list
retire at config_format 29; the 28 → 29 step uninstalls what the list declared,
in the base repo only | alt delete the key only, keep addons.yaml as a lookup
table rejected

**Date** 2026-11-30 · **Plan** `docs/plans/2026-11-30-retire-taste-skill/`
· **Supersedes** D6 and D7 of
[`2026-11-02-optional-tools-in-vwf-tools.md`](./2026-11-02-optional-tools-in-vwf-tools.md)

## What was decided before

On 2026-11-02 optional tools became their own axis, `addon` (D6), recorded in
a top-level `addons:` list of `.config/vwf.yaml`, one per product (D7).
`/vwf:architecture` asked a tools round, `/vwf:setup` declared each pick in the
`claude` tool's `tools.claude.plugins.project`, and `setup:ai` installed it.

## What changed

The one addon left, `taste-skill`, left the `claude-code` design tool
([`2026-11-30-design-session-without-taste-skill.md`](./2026-11-30-design-session-without-taste-skill.md)),
so nothing is offered on the axis. The user retired it (D10, confirmed
2026-11-30): `assets/addons.yaml`, the tools round, setup's declare step and
doctor's addon row are gone, and `config_format` 28 → 29 removes the key.

- **D5 — the step uninstalls.** For each name in `addons:`, remove its key from
  `tools.claude.plugins.project` (D14), run `mise run setup:ai`, which
  uninstalls it, then delete `addons:`, on the one setup consent — the 25 → 26
  precedent for `context7` and `notion`. A user who still wants `taste-skill`
  installs it at user scope by hand.
- **D8 — the guards stay.** `stackgen-sync`'s legacy `pack/addon` lock-row
  removal and the checker's `RETIRED_STACK_TYPES` entry still refuse and clean
  old data.
- **D12 — the key of a name.** `taste-skill` maps to `taste-skill@taste-skill`,
  the one addon a shipped menu offered after `config_format` 26. Any other
  name is reported for the user to remove by hand; `addons:` is still deleted.
  The step runs in the base repo only, where the declare step wrote the key.
- **D13 — the old steps add nothing.** The 24 → 25 and 25 → 26 steps no longer
  add `taste-skill` to `addons:`, so a migrating repo never installs a plugin
  it removes two steps later.
- **D14 — read, edit, write the whole map.** `bootstrap config get
  tools.claude.plugins.project --json`, remove the keys, quote per
  `## Passing values` of `assets/bootstrap-contract.md`, and write it back with
  `bootstrap config set … --json`. A map that would not change writes nothing.
- **D15 — an empty list asks nothing.** An `addons: []` or absent key takes the
  stamp with no consent row.
- **D18 — no map, no write.** When the base does not select `claude`, or
  `tools.claude.plugins.project` is absent, the step writes no map and runs no
  `setup:ai`; it still deletes `addons:`, moves the stamp to 29 and reports
  that no plugin was removed. Any other failed `bootstrap` call stops the step.
- **D19 — the key-shape check stays.** Every key must be
  `<name>@<marketplace>`; any other key stops the step, writes nothing, and the
  stamp stays at 28.
- **D22 — a failed `setup:ai` stops the step.** `addons:` and the stamp stay at
  28; the next pass finds no addon key to write, runs `setup:ai` again, then
  deletes `addons:` and moves the stamp to 29.

## The alternatives rejected

- **D5** — delete the `addons:` key only (the plugin stays installed and vwf no
  longer knows it).
- **D8** — remove the guards with the axis.
- **D12** — keep `addons.yaml` as a retired lookup table read only by a
  migration.
- **D13** — keep the old steps and let 28 → 29 remove what they added.
- **D14** — `bootstrap config unset` on the dotted key (not verified to
  address one map entry).
- **D15** — always show a consent row.
- **D18** — stop the step on any failed `config get`.
- **D19** — remove the check (the quoting rule is then the only guard on a map
  a cloned repo controls).
- **D22** — continue, with the plugin still installed.
