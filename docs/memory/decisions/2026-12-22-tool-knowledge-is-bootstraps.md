DECISION 2026-12-22 ★4 | plugin:stackgen, plugin:vwf | tool knowledge is
bootstrap's tool skills; stackgen deletes `tools/` and lands only framework,
cloud, datastore and stylesheet knowledge | alt keep the entries bootstrap has
no skill for rejected

**Date** 2026-12-22 · **Branch** `stackgen-tool-knowledge` · **Plan**
`docs/plans/2026-12-22-stackgen-tool-knowledge`

## Why

Since bootstrap 6.3.0, bootstrap ships tool skills (`typescript`, `pnpm`,
`kotlin`, `gradle`, `swift`) under `.claude/skills/<skill>/`, each with a
`references/conventions.md`. stackgen's `plugins/stackgen/tools/` tree was a
second copy of the same rules. bootstrap 7.0.0 adds the claude-tool migration
that cleans stackgen's old copies out of a repo.

## Rulings

- **D1 — `tools/` is deleted whole**: the 18 entries, their skills, the pnpm
  `hooks/` folder (`npm-normalize.sh`, `hooks.yaml`) and every `tool.yaml`. A
  tool bootstrap ships no skill for gets none from stackgen. Rejected: keep the
  entries bootstrap has no skill for (bash, markdown, eslint, ruff, uv and the
  rest).
- **D2 — the web `ux-gate` moves to a new pack**, `framework/web-ui` 1.0.0
  (category `testing`, kind `language-bundle`, axis `project`), a copy of the
  old skill with only the pointer line and the tool-entry words changed. The
  six web bundles — `html`, `astro-csr`, `astro-hybrid`, `astro-ssg`,
  `astro-ssr`, `typescript-hono-refine` — list it last in `packs:`. Rejected:
  a copy in the html and astro packs, or in the stylesheet packs.
- **D3 — the template entry points, it does not copy.** Its body ends with a
  `## Tool conventions` section listing the repo-relative path of each
  `.claude/skills/<skill>/references/conventions.md` whose second line starts
  with `Synced from bootstrap: repo/tools/<tool>/`, for a tool the project
  links or the bundle names. The list is written after bootstrap has added and
  synced the tools, omitted when empty, and re-derived by
  `/stackgen:stackgen-sync`, which reports a changed list as a delta.
  Rejected: copy the text into the entry, or leave the conventions out.
- **D4 — sync converts an old lockfile once.** It removes every
  `tool/<slug>@<v>` row and every row of the old kinds `pack/language/`,
  `pack/package-manager/` and `pack/toolchain-gate/`, then offers one consent
  line naming each file of a removed row that is unedited and carries no
  `Synced from bootstrap` header in its first five lines — with
  `.claude/hooks/npm-normalize.sh`, the `PreToolUse` entry of
  `.claude/settings.json` that names it, the two deleted only together. On a
  no the files stay as the repo's own. Every path is checked first: a slug is
  one path segment, and an absolute path, a `..` segment, a symlink segment or
  a real path outside the repo root is refused, never touched. Rejected: keep
  every file in place.
- **D5, D20, D24 — a web bundle's `ux-gate` row is re-pointed**, not removed:
  when the row's own slug pins one of the six web bundles, the
  `.claude/skills/ux-gate/SKILL.md` row of `tool/typescript` or
  `pack/language/typescript` gets the component `framework/web-ui` and the
  source `pack/framework/web-ui@<version>`, file and hash kept. The row keeps
  its slug; under any other slug it takes D4. A compose, swiftui or flutter
  `ux-gate` row is a pack row and is not touched. Rejected: remove the
  `ux-gate` from every repo; move the row to another slug; the component
  `pack/framework/web-ui`.
- **D18, D21, D23 — a template entry of a converted slug is written again**
  when it is unchanged against its landing hash, from the current bundle and
  packs with the D3 list, named on the D4 consent line. Its row takes the
  bundle's first `packs:` ref — component `<type>/<slug>`, source
  `pack/<type>/<slug>@<version>`, or `generated` for an `@generated` ref. An
  edited entry is reported and left; the user re-pins it. An entry is never
  named for delete. Rejected: change only the row; re-render with no consent.
- **D6 — vwf sees a `tool/` row as an old row.** `/vwf:doctor` gives it the
  degraded old-row finding with the remedy `/vwf:setup`, and Pack versions no
  longer reads `tool.yaml`; setup's conversion step names `tool/` rows and
  calls `/stackgen:stackgen-sync`. Rejected: no signal.
- **D7 — the bootstrap floor is 7.0.0**, in both contract assets, doctor's
  install hint and the docs; the contract version stays 1. Rejected: 6.3.0
  without the cleanup migration, or 4.1.0 with the tool rules lost silently.
- **D8 — the pointer line to the mise skill**, which bootstrap does not ship,
  becomes `The bootstrap section of CLAUDE.md lists every task.` Rejected:
  keep a line naming a skill that does not exist.
- **D9, D22 — the generator does not fill the language topics.** It generates
  framework, cloud and datastore knowledge only; the `language-bundle` bar's
  language topics are bootstrap's tool skills, recorded `n/a` for a tool with
  no bootstrap skill. Rejected: generate the missing topics; keep a bar naming
  components that no longer exist.
- **D10 — the checker refuses a `tools/` directory** in a plugin
  (`tools/ is retired — tool knowledge is bootstrap's`), so a merge from an old
  branch cannot bring the tree back in silence; the inventory drops its tool
  section. Rejected: drop the code with no refusal.
- **D11 — the npm-normalize hook test is deleted**: its mise task, its
  pre-commit hook and its CI step. bootstrap's Mac `claude` tool ships the
  hook at user level. Rejected: leave them for the user, with CI red on a
  deleted script.
- **D13 — versions move once, at the end**: each edited pack's PATCH and its
  bundle pins; `framework/web-ui` stays 1.0.0 and no plugin version is bumped.
  Rejected: each unit bumps what it edits.
- **D17 — the copied `ux-gate` names a web project of the `framework/web-ui`
  pack**, and the doctor fixtures' `tool/kite` rows become pack rows of
  `framework/kite-web`. Rejected: a byte copy with stale words.

## Supersedes

- B3 (Tool knowledge) of
  [`2026-11-14-bootstrap-plugins-split`](./2026-11-14-bootstrap-plugins-split.md)
- D14 and D6 of
  [`2026-11-26-mise-skill-is-bootstraps`](./2026-11-26-mise-skill-is-bootstraps.md)
