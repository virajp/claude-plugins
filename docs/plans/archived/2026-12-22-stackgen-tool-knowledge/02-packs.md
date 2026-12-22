# U2 — Packs: the web-ui pack, the bundles and the pointer line

- **Read first:** `plugins/stackgen/tools/typescript/skills/ux-gate/SKILL.md`
  (before you delete it), `plugins/stackgen/stacks/framework/html/pack.yaml`
  (the pack.yaml shape), `plugins/stackgen/stacks/readme.md`, and each file
  before you edit it.
- **Lazy-load:** `plugins/stackgen/assets/pack-format.md` (the pack shape, read
  only — U3 edits it); `plugins/stackgen/assets/taxonomy.md` lines 84-87 (the
  `framework` categories, read only).

## Ruling

> D1: Delete plugins/stackgen/tools/ whole: the 18 entries, their skills, the
> pnpm hooks/ folder with npm-normalize.sh and hooks.yaml, and every
> tool.yaml. bootstrap's tool skills (typescript, pnpm, kotlin, gradle, swift,
> since bootstrap 6.3.0) are the one source of tool knowledge. A tool that
> bootstrap ships no skill for gets none from stackgen.

> D2: A new pack plugins/stackgen/stacks/framework/web-ui/ at version 1.0.0:
> pack.yaml (name Web UI gate, type framework, category testing, kind
> language-bundle, axis project), a short conventions.md, and skills/ux-
> gate/SKILL.md, the byte copy of plugins/stackgen/tools/typescript/skills/ux-
> gate/SKILL.md with only the mise pointer line changed per D8 and the tool-
> entry words changed per D17. The six web bundles html, astro-csr, astro-
> hybrid, astro-ssg, astro-ssr and typescript-hono-refine add framework/web-
> ui@1.0.0 as the last entry of packs:.

> D8: Each line The repo's mise skill, .claude/skills/mise/, lists every task.
> becomes The bootstrap section of CLAUDE.md lists every task.

> D16: Confirmed by the user 2026-12-22. The units commit in wave order U1,
> U2, U3, U4. U1 (tooling) commits first: the new check.ts and inventory.ts,
> and the npm test removal of D11, so .config/pre-commit-config.yaml is staged
> in that commit and no later commit meets it modified and unstaged; no
> plugins/ hook runs on U1. The unit gate runs p:plugins:inventory before each
> commit, so U2 commits the inventory.md that the committed inventory.ts
> writes, and U2 owns inventory.md in wave 1 (U7 owns it again in wave 4). U3
> changes no part of kinds.md that the inventory reads (the kind headings), so
> its commit passes the inventory check with the inventory.md of U2.

> D17: The ux-gate copy of D2 rewrites the words that named the tool entry
> (this entry's stack, this entry owns) to name a web project of the
> framework/web-ui pack; the description stays strict YAML. Every tool/kite
> row of each doctor fixture lockfile becomes pack rows of framework/kite-web;
> a test that edits a row names the row it edits by its path.

## Edits

1. **`plugins/stackgen/stacks/framework/web-ui/skills/ux-gate/SKILL.md`** —
   create it with
   `cp plugins/stackgen/tools/typescript/skills/ux-gate/SKILL.md <new path>`
   before step 4. Then change its line 17 per D8, and per D17 the words that named the tool entry.
2. **`plugins/stackgen/stacks/framework/web-ui/pack.yaml`** — create it in the
   key order of `framework/html/pack.yaml`: `name: Web UI gate`, a one-line
   `summary:` (renders a web UI slice's changed screens and runs an
   accessibility scan for vwf's UX-review stage), `version: 1.0.0`,
   `type: framework`, `category: testing`, `kind: language-bundle`,
   `axis: project`.
3. **`plugins/stackgen/stacks/framework/web-ui/conventions.md`** — create it:
   one H1 and two short paragraphs. Say that the pack lands the repo's
   `ux-gate` skill for a web project, that vwf's `execute-ux-reviewer` invokes
   it, and that the language rules are bootstrap's skills under
   `.claude/skills/`. Name no task.
4. **`plugins/stackgen/tools/`** — delete the whole tree with `rm -r`.
5. **The 18 pointer lines** — in each SKILL.md below, replace the line
   `The repo's mise skill, .claude/skills/mise/, lists every task.` with
   `The bootstrap section of CLAUDE.md lists every task.`:
   `framework/{astro/skills/astro,android/skills/android,effect/skills/effect,html/skills/html}/SKILL.md`,
   `capability-provider/fnox/skills/fnox/SKILL.md`,
   `ci-system/github-actions/skills/github-actions/SKILL.md`,
   `cloud-service/{workers-ssr/skills/workers-ssr,cloud-run/skills/gcp-cloud-run,containers/skills/cloudflare-containers,workers-static-assets/skills/workers-static-assets,email-service/skills/cloudflare-email,gke/skills/gcp-gke}/SKILL.md`,
   `app-framework/{swiftui/skills/swiftui,swiftui/skills/ux-gate,compose/skills/compose,compose/skills/ux-gate,flutter/skills/flutter,flutter/skills/flutter-ios}/SKILL.md`
   (all under `plugins/stackgen/stacks/`).
6. **The web bundles** — in `plugins/stackgen/stacks/bundles/` `html.md`,
   `astro-csr.md`, `astro-hybrid.md`, `astro-ssg.md`, `astro-ssr.md` and
   `typescript-hono-refine.md`, append `- framework/web-ui@1.0.0` as the last
   entry of `packs:`. Do not change any other pin.
7. **Prose that names tool knowledge** — make each passage name bootstrap's
   skill or the `framework/web-ui` pack in its place:
   - `framework/html/conventions.md` (about line 123) and
     `framework/html/skills/html/references/testing.md` (about line 55): the
     ux-gate is the `framework/web-ui` pack's.
   - `bundles/html.md` (about line 97): the same.
   - `bundles/android-library.md` (about lines 32, 35, 60),
     `bundles/kotlin-compose.md` (about 71, 74), `bundles/kotlin-library.md`
     (about 48), `bundles/swift-package.md` (about 49) and
     `app-framework/compose/skills/compose/references/testing.md` (about 11,
     88): a "`kotlin`/`gradle`/`swift` pack" or a "language pack" becomes
     bootstrap's `kotlin`, `gradle` or `swift` skill under `.claude/skills/`.
   - Any other hit of the Verification `rg` line in the owned tree, fixed the
     same way.
8. **`plugins/stackgen/stacks/readme.md`** (lines 24-38) — remove the
   "Tool knowledge — `../tools/`" paragraph and the `../tools/` mentions. Say
   in one sentence that tool knowledge is bootstrap's tool skills.
9. **`plugins/stackgen/stacks/inventory.md`** — do not edit it by hand. The
   unit gate regenerates it before this unit's commit, and the commit carries
    it (D16).

## Verification

- `mise x -- mise run code:format --all` passes.
- `test ! -e plugins/stackgen/tools`.
- `rg -n 'skills/mise/' plugins/stackgen/stacks` prints nothing.
- `rg -n 'framework/web-ui@1.0.0' plugins/stackgen/stacks/bundles` prints
  exactly six lines.
- `rg -n -i 'language pack|tool knowledge|tools/<|`(kotlin|gradle|swift)` pack' plugins/stackgen/stacks -g '!inventory.md'`
  prints only the readme sentence of edit 8.
- `diff <(git show HEAD:plugins/stackgen/tools/typescript/skills/ux-gate/SKILL.md) plugins/stackgen/stacks/framework/web-ui/skills/ux-gate/SKILL.md`
  shows only the pointer line and the D17 lines (the description and the
  "this entry" words); use `command diff`.

## Guardrails

- Do not change a `version:` in an existing `pack.yaml`, and do not change a
  version in a bundle `packs:` pin: U7 bumps them (S4).
- Do not hand-edit `plugins/stackgen/stacks/inventory.md` (edit 9).
- Do not edit `.config/` or `.github/`: U1 owns the npm test removal.
- Do not edit `plugins/stackgen/skills/**` or `plugins/stackgen/assets/**`:
  U3 owns them.
- Delete with `rm`, never `git rm`.
- `plugins/**/*.md` is not formatted by dprint: keep the fold width of the
  surrounding text by hand. Frontmatter must stay strict YAML.

## Commit

`refactor: move the web ux-gate to a pack and drop stackgen tool knowledge`
