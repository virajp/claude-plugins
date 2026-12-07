# Format Check (preflight)

A cheap drift check the vwf workflow commands run before consuming the
blueprint. Because vwf is installed **once at user level**, an upgrade does not
re-run per repo — this check is what prompts each repo to migrate, the next time
you use the workflow there.

Steps:

1. Read the **shipped** format: the integer in
   `${CLAUDE_PLUGIN_ROOT}/assets/blueprint-format`.
2. Read the **repo** format: `blueprint_format` in `.config/vwf.yaml` (the vwf
   config). When that file is absent, fall back to the **legacy stamp**
   `docs/blueprint/.vwf.yml` — finding the stamp only there is itself
   pre-format-6 drift.
3. Compare:
   - **Config present and equal to the shipped value** → silent; proceed. This
     holds even when the blueprint tree is thin or absent: a stamped config with
     no `registry.yaml` yet is a repo **early in the chain**, not a repo that
     drifted, and setup has nothing left to do for it. Never nudge there — the
     command's own foundation gate names the doc it actually needs.
   - **Stamp behind, only at the legacy location, OR missing while a
     `docs/blueprint/` (or legacy `docs/specs/`) tree exists** → tell the user,
     then offer `/vwf:setup`:
     > "This repo is on blueprint format `<N>`; vwf now ships `<M>`. Run
     > `/vwf:setup` to reconcile the tree to the current format."

     `/vwf:execute` takes this report and never the offer: it does not migrate,
     so blocking drift is its H8 question, naming what is needed — `/vwf:setup`
     — per
     `${CLAUDE_PLUGIN_ROOT}/skills/execute/references/questions.md`.
   - **No config and no blueprint tree at all** → not a drift case; the
     command's own bootstrap halt handles it.
4. **Halt only if blocking.** Proceed with the requested operation when its
   required docs are present; hard-halt only when the operation needs an
   artifact the old format lacks (e.g. the pointer form of `design-system.md`,
   or a section the new format introduced in its full, text-only form). Never
   auto-migrate — `/vwf:setup` does that behind its
   own consent gate.

Skip silently if neither config/stamp nor the format constant can be read.
