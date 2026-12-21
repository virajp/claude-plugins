DECISION 2026-12-22 ★4 | plugin:stackgen, plugin:vwf | bootstrap installs the
LSP servers; stackgen no longer generates the local plugin `vwf-tools` | alt
keep `vwf-tools` with LSP servers alone rejected

**Date** 2026-12-22 · **Branch** `retire-vwf-tools` · **Plan** none

## Why

bootstrap already owns the declaration, the binary and the check of each LSP
server. The local plugin only copied `bootstrap lsp --json` to the machine, with
its own claims file, consent gate and migration.

## Rulings

- stackgen writes nothing outside the repo and registers no server. The verbs
  `remove: key <name>` and `reconcile-claims:`, the `declined:` line and the
  `stackgen-lsp` migration are gone. `/stackgen:stackgen-sync` drops an old
  `local_plugin` lockfile block.
- `/vwf:setup` no longer reads or writes a plugin on the machine: the claims
  reconcile and the machine part of the `config_format` 25 → 26 step are gone.
- `/vwf:doctor` drops the `lsp` row and the drift rows of the local plugin. It
  keeps the `lsp-check` rows of bootstrap's `code:lsp:check`.
- A `vwf-tools` plugin that is already on a machine stays there. Its removal is
  the user's, or bootstrap's, and not a step of these plugins.

## Supersedes

- [`2026-11-02-optional-tools-in-vwf-tools`](./2026-11-02-optional-tools-in-vwf-tools.md)
