# U6 — Docs

- **Read first:** every owned file that the Edits name, before editing it.
- **Lazy-load:** `plugins/vwf/skills/docs-sync/SKILL.md` (the procedure);
  `plugins/vwf/assets/memory.md` (the decisions-doc shape);
  `docs/memory/decisions/2026-12-22-lsp-servers-installed-by-bootstrap.md`
  (the newest decisions doc, a shape sample, read only); this folder's
  `index.json` `decisions` (read only — the full text of every decision).

## Ruling

> D14: Confirmed by the user 2026-12-22. It supersedes B3 (Tool knowledge) of
> docs/memory/decisions/2026-11-14-bootstrap-plugins-split.md and D14 and D6
> of docs/memory/decisions/2026-11-26-mise-skill-is-bootstraps.md. U6 writes
> docs/memory/decisions/2026-12-22-tool-knowledge-is-bootstraps.md with a
> Supersedes line for each, and edits neither older doc.

> D7: … Every 4.1.0 floor becomes 7.0.0 … and the docs.

The goal: a repo gets the rules for its tools from bootstrap only, and
stackgen lands only framework, cloud, datastore and stylesheet knowledge.

## Edits

1. Run `vwf:docs-sync` over the run branch's delta and apply its findings,
   plus every `DOCS FALSIFIED:` line that U1-U4 returned, plus the list below.
2. **`CLAUDE.md`** — the stackgen row of the Plugins table (about line 353:
   "tool knowledge under `tools/<slug>/` keyed by bootstrap tool name" and
   "bootstrap 4.1.0 or newer"), the `p:plugins:inventory` and
   `p:plugins:check` bullets of Tasks (the tool-knowledge entries, `tool.yaml`,
   "no `config/` in a tool entry"), the `p:plugins:npm-normalize-test` bullet
   (remove it), and the Hooks section (the `tools/pnpm/` `npm-normalize.sh`
   payload sentence: remove it).
3. **`readme.md`** — line 130 (7.0.0), and lines about 333 and 344 (tool
   knowledge).
4. **`.claude/docs/repo-shape.md`**, **`.claude/docs/ci-and-releases.md`**
   (about line 160, the npm-normalize CI step) and
   **`.claude/docs/plugins.md`** (about line 13) — remove `tools/`, the tool
   knowledge and the npm-normalize test.
5. **`.claude/skills/plugin-authoring/references/checks.md`** — the rules
   that named tool entries; add the D10 refusal to the rule that U1 put it
   in. **`.claude/skills/skill-kit/references/archetype-adapter.md`** and
   **`standard.md`** — any tool-knowledge or mise-skill passage.
6. **`.claude/skills/stackgen-plugin/SKILL.md`** — every tool-knowledge
   passage (about ten), the npm-normalize hook, line 45 (7.0.0); add the
   `framework/web-ui` pack and the `## Tool conventions` paths (D2, D3).
7. **`.claude/skills/vwf-plugin/SKILL.md`** (line 151, 7.0.0),
   **`references/assets.md`** and **`references/skills-and-agents.md`**
   (the doctor row: the floor 7.0.0, and `tool/` rows as old rows).
8. **Site** — `site/src/content/docs/plugins/stackgen.md` (about 21 places,
   and line 761: 7.0.0), `plugins/vwf.md` (lines about 871, 960, 1278, 1352,
   3641: 7.0.0; any tool-knowledge passage),
   `how-to/operate/choosing-your-stack.md` (about line 196),
   `how-to/greenfield/ui-with-design-tool.md` (the ux-gate source).
9. **`docs/memory/decisions/2026-12-22-tool-knowledge-is-bootstraps.md`** —
   new decisions doc in the shape of `memory.md`: every decision of this
   plan save D12, D15, D16 and D19 (run mechanics), with the rejected
   alternatives, and a Supersedes line for each doc named in D14.

## Verification

- `mise x -- mise run code:format --all` passes.
- `mise x -- mise run p:site:check` passes.
- `rg -n -i 'tools/<slug>|tool-knowledge entr|npm-normalize|4\.1\.0|skills/mise/' CLAUDE.md readme.md .claude site/src/content/docs`
  prints only history lines.

## Guardrails

- Do not edit any older decisions doc; write the new one.
- Do not edit `plugins/**` or `scripts/**`: report a falsified passage there
  as `DOCS FALSIFIED:`.
- `CLAUDE.md`, `readme.md` and the site pages are dprint-formatted: a widened
  table cell re-pads every row.
- Do not edit `.claude/skills/typescript/**` or `.claude/skills/pnpm/**`:
  bootstrap syncs them.

## Commit

`docs: tool knowledge is bootstrap's`
