# Plan — Retire taste-skill and the addon axis (2026-11-30)

## Goal

After the plan lands, vwf and stackgen depend on no third-party Claude plugin.
`design-session` authors the design system, the logo and the screens from
vwf's own doctrine, in vwf's design-system template sections. The addon axis
is gone, and a `config_format` 28 → 29 step removes taste-skill from shaped
repos.

The framing: taste-skill 2.5.x is now one skill, `design-taste-frontend`, for
marketing websites. The sub-skills `design-session` calls (`taste-skill`,
`soft-skill`, `minimalist-skill`, `brutalist-skill`, `stitch-skill`,
`brandkit`) moved to `Leonxlnx/taste-skill-classics` and
`Leonxlnx/imagegen-skills`, so the design tool is broken against the current
plugin. The user chose to remove the dependency rather than follow the moves.

Two reversals, confirmed by the user (D10):

- `docs/memory/decisions/2026-11-06-claude-code-design-tool-pack.md` — taste-skill
  was a declared requirement and "vendoring the doctrine" was rejected. Now
  `design-session` authors from vwf's doctrine and vendors none of
  taste-skill's text.
- `docs/memory/decisions/2026-11-02-optional-tools-in-vwf-tools.md` D6 and D7 —
  the `addon` axis and the `addons:` list. Both retire at `config_format` 29.

## Facts the survey established

- The seven-section shape exists only in
  `plugins/stackgen/design-tools/claude-code/skills/design-session/SKILL.md:86-98`,
  credited to `taste-skill:stitch-skill`. vwf's own section list is
  `plugins/vwf/assets/templates/design-system.md` (Brand & Mood, Color Tokens,
  Typography, Spacing & Layout, Motion, Brand assets, Accessibility Standard,
  Component Behaviors, Brand, Terminal UX, Anti-Patterns, Open Questions).
  Each old section maps onto one template section.
- `design-session` calls taste-skill in §2 (the installed check, lines 64-75),
  §3 (lines 76-108), §4 (110-135), §6.3 (about 165-169), line 269 and §7.4
  (about 315). `conventions.md:12, 68-75` and
  `design-import-design-system.md:25` name it too. The other design tools
  (`lovable`, `stitch`, `skills`) do not.
- `vwf:design-system-authoring` is model-invocable
  (`disable-model-invocation: false`) and auto-applies only under
  `docs/blueprint/design-system*`, not on the canvas `docs/design/<project>/`.
- The addon axis lives in `plugins/stackgen/assets/addons.yaml` (one entry,
  taste-skill), the stack menu and template skills, `pack-format.md`,
  `taxonomy.md`, `output-tree.md`, stackgen's `plugin.json` description, vwf's
  `stack-adapter.md`, `stack-vocabulary.md`, `vwf-config.md`, the
  architecture tools round, setup's "Declare the addons" step
  (`materialize.md:199-227`), and doctor's `addonRows`
  (`stack.mjs:290-315`, called from `index.mjs:76`), tested in
  `scripts/src/doctor-checks.test.ts:747-782`.
- No JSON schema defines `addons:`. No checker rule reads `addons.yaml`.
  `scripts/src/check.ts:1071-1080` lists `addon` as a retired pack type.
- The current stamp is `config_format: 28`. Removing a key is not additive. The
  25 → 26 step that removed `context7` and `notion` from `addons:` is the
  precedent (`migrate-pipeline.md:81-87`, `format-lineage.md:133`).
- `setup:ai` uninstalls a project plugin once its key leaves
  `tools.claude.plugins.project`, and only a plugin it installed itself.
- The stackgen `plugin.json` description names the addon, and
  `.claude-plugin/marketplace.json` copies it.
- `plugins/stackgen/design-tools/claude-code/tool.yaml` is version 1.0.1, and
  `plugins/stackgen/stacks/inventory.md:177` shows it.
- The gates: `code:format`, `code:lint`, `code:precommit`, `p:plugins:check`,
  `p:plugins:inventory`, `p:plugins:marketplace`, and `pnpm vitest run` (CI,
  `plugins.yml:61`).
- Commit types: `.config/git-conventional-commits.yaml`, ten types, no scopes.
- `.config/vwf.yaml` lists `mise run p:plugins:local` under `after_landing:`.

## Unit contract

Every unit prompt carries, in order: its ruling quoted from this plan, its
owned paths plus "touch nothing outside this list", the facts section, the
plan's shared files, and the return block below. A unit never bumps a version,
never runs a generator, never edits a doc, never adds a dependency the plan
does not list, never commits. A unit deletes with plain `rm`, never `git rm` —
it stages nothing. A unit never writes a lock file.

U6 is the exception for the version and the generators: it bumps the design
tool's `tool.yaml` and runs the two generators (D11).

A unit returns exactly this block and nothing else — no file contents, no diff:

    CHANGED: <path> — <one line>            (one per file)
    DECIDED: <what> — <why>                 (choices made inside scope, or none)
    DOCS FALSIFIED: <path> — <passage>      (reported, never edited; or none)
    QUESTION Q<n>: <the question, readable alone>
    OPTIONS Q<n>: <option 1, the recommendation> — <consequence> | <option 2> — <consequence> [| <option 3> | <option 4>]
    WHY Q<n>: <path:line or plan section> — <why the plan does not decide it>

A block with no question carries the one line `QUESTION: none`.

## Out of scope

- B43 and B44 — wiring other design skills (image-to-code, Vercel guidelines,
  Awesome Design) into vwf. They stay on the backlog; the user removed
  taste-skill from both items on 2026-11-30.
- A new way to offer optional plugins. When the axis is gone, nothing offers
  one; B136 (the Notion addon) was closed on 2026-11-30.
- The `lovable`, `stitch` and `skills` design tools — none names taste-skill.
- The vwf design-system template's sections — unchanged. B36 (a Layout
  section) stays separate.
- The checker's `RETIRED_STACK_TYPES` entry and `stackgen-sync`'s legacy
  `pack/addon` lock-row removal — kept (D8).

## Parked

- `design-session/SKILL.md:17` says "The repo's mise skill, .claude/skills/mise/,
  lists every task." Bootstrap ships no repo mise skill since its tool-skills
  plan (D12 there). The line is stale but outside this plan's ruling; U1 does
  not change it.

## Launch

This folder is already committed and pushed on the branch it was planned on, so
the run's worktree — cut from the integration branch — can see it.

Run in a fresh context — a fresh session, or a runner that `all` dispatches —
whichever kind the plan is:

/vwf:execute docs/plans/2026-11-30-retire-taste-skill

or let the queue pick it, by priority:

/vwf:execute next

or run every runnable plan, highest priority first:

/vwf:execute all
