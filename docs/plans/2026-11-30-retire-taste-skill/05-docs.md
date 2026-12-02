# U5 — Docs

- **Read first:** every owned file that exists, top to bottom, before
  editing.
- **Lazy-load:** `plugins/vwf/skills/docs-sync/SKILL.md`
  (the procedure); `plugins/vwf/assets/memory.md` (the
  decisions-doc and gap-record shape);
  `docs/plans/2026-11-30-retire-taste-skill/index.json` `decisions` (read only
  — the full text of D1-D22 for the two new decisions docs).

## Ruling

> D10 (reversal): Confirmed by the user 2026-11-30.
> 2026-11-06-claude-code-design-tool-pack.md: taste-skill is no longer a
> requirement of the claude-code design tool; design-session authors from
> vwf's doctrine and vendors none of taste-skill's text; the tool-owns-authoring
> line stays. 2026-11-02-optional-tools-in-vwf-tools.md D6 and D7: the addon
> axis and the addons: key are retired at config_format 29. U5 writes one
> decisions doc for each.

> D12: The step knows the one addon a shipped menu ever offered after
> config_format 26: the name taste-skill maps to the key
> taste-skill@taste-skill. Any other name in addons: is reported by name and
> left for the user to remove from tools.claude.plugins.project by hand; the
> addons: key is still deleted. The step runs in the base repo only, where
> the declare step wrote the key.

The goal: after the plan lands, vwf and stackgen depend on no third-party
Claude plugin. design-session authors the design system, the logo and the
screens from vwf's own doctrine, in vwf's design-system template sections.
The addon axis is gone, and a config_format 28 → 29 step removes taste-skill
from shaped repos.

> D20: Add mise x -- mise run p:site:check to the plan gates. U5 edits seven
> site pages and removes the stackgen addon section that
> site/src/content/docs/plugins/vwf.md:641 links to; the site gate catches a
> broken link before the landing.

## Edits

1. Run `vwf:docs-sync` over the run branch's delta and apply its findings,
   plus every `DOCS FALSIFIED:` line U1, U2 and U3 returned, plus the list
   below.
2. **`readme.md`** (lines 354-366) — remove the eighth axis and taste-skill;
   fix the axis count.
3. **`CLAUDE.md`** (line 283, the stackgen row) — remove "the `addon` axis of
   optional Claude plugins (`taste-skill`) listed in `assets/addons.yaml`,
   picked in `/vwf:architecture` and recorded in `addons:`". Keep the row's
   other text.
4. **`.claude/docs/plugins.md`** (line 13) — remove the addon axis and
   taste-skill from the stackgen row.
5. **`.claude/settings.json`** (line 4) — remove the entry
   `"taste-skill@taste-skill": false`. Keep the file valid JSON.
6. **`.claude/skills/stackgen-plugin/SKILL.md`** (lines 19, 60, 196-217) —
   remove the addon-axis doctrine and the taste-skill text; say in one line
   that the axis retired at `config_format` 29.
7. **`.claude/skills/vwf-plugin/`** — `SKILL.md` (lines 58, 228; the
   `config_format` stamp it names becomes 29),
   `references/dependencies.md` (line 94), `references/assets.md` (lines 24,
   26; the stamp "currently `config_format` 28" at line 24 becomes 29),
   `references/skills-and-agents.md` (lines 30, 32, 42): remove the addon
   declare step, the tools round and the doctor addon row; keep history
   lines as history.
8. **Site** — `site/src/content/docs/plugins/vwf.md` (lines 586, 627-644, 747,
   906, 1454-1468, 1571-1583, 1672), `plugins/stackgen.md` (480-501, 525-533,
   568-587, 642-644, 714, 946-948), `how-to/operate/choosing-your-stack.md`
   (200-203), `how-to/greenfield/ui-with-design-tool.md` (52, 88),
   `how-to/brownfield/migrate-old-vwf-repo.md` (95-105): remove the tools
   round, the addon axis and every taste-skill requirement; say that
   design-session authors with vwf's design-system doctrine; add the
   `config_format` 28 → 29 step to the migration passages. Fix every axis
   count: "eight axes" becomes "seven axes" at `plugins/vwf.md:100, 592,
   668`, "eight independent axes" becomes "seven independent axes" at
   `plugins/vwf.md:568`, and `how-to/operate/choosing-your-stack.md:3, 12`.
   Keep the history of formats 25 and 26 as history.
9. **`docs/memory/decisions/2026-11-30-design-session-without-taste-skill.md`**
   — new decisions doc for the first reversal: D1, D2, D3, D4, D6, D16 and
   D17, with the rejected alternatives; it supersedes the taste-skill bullet of
   `2026-11-06-claude-code-design-tool-pack.md`.
10. **`docs/memory/decisions/2026-11-30-addon-axis-retired.md`** — new
    decisions doc for the second reversal: D5, D8, D12, D13, D14, D15, D18,
    D19 and D22; it supersedes D6 and D7 of
    `2026-11-02-optional-tools-in-vwf-tools.md`.
11. **`site/src/content/docs/how-to/index.md`** (line 63) — "the eight axes"
    becomes "the seven axes".
12. **`.claude/skills/vwf-plugin/references/docs-tree.md`** (line 141) —
    `config_format` "currently **28**" becomes 29, with the 28 → 29 step named
    in the same style.
13. **`docs/memory/gaps/2026-11-06-claude-code-design-tool-parked.md`** and
    **`docs/memory/gaps/2026-11-06-notion-workspace-parked.md`** — mark each
    resolved, per the memory rule's resolve shape: the first because
    taste-skill left the design tool (this plan), the second because backlog
    item B136 was closed on 2026-11-30: vwf will not add Notion.
14. **`site/src/content/docs/how-to/greenfield/single-repo.md`** (line 191)
    — remove the tools round from the architecture steps.

## Verification

- `mise x -- mise run code:format --all` and `mise x -- mise run code:lint --all`
  pass.
- `jq . .claude/settings.json` parses.
- `mise x -- mise run p:site:check` passes: no link names the removed
  addon section.
- `rg -n 'taste-skill|addons\.yaml|tools round' readme.md CLAUDE.md .claude site/src/content/docs`
  prints only history lines and migration passages.

## Guardrails

- Do not edit any older decisions doc; write the two new ones.
- Do not edit `plugins/**` — report a falsified passage there as
  `DOCS FALSIFIED:`.
- `CLAUDE.md`, `readme.md` and the site pages are dprint-formatted: a widened
  table cell re-pads every row.
- Delete with `rm`, never `git rm`.

## Commit

`docs: reconcile the docs with the retired taste-skill and addon axis`
