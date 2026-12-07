# U11 — Docs

- **Read first:** `index.md`'s *Facts the survey established*, then each file
  you edit, the passage before you change it.
- **Lazy-load:** `plugins/vwf/assets/claude-design.md` and the changed vwf
  and stackgen skills, read only, to describe them correctly.

## Ruling

Every entry of `index.json` `decisions` reaches the docs. The ones that name
this unit:

> D17: Claude Design and claude-artifacts are part of the Claude host, like
> Claude Code, so they are allowed in vwf. …

> D20: B143 … and B144 … are closed at hand-off …

> D24: Each unit runs `mise x -- mise run code:format --fix <file>...` over
> the files it edited …

> D26: Claude Design means the claude.ai Design and Design System artifact
> types … It is not the standalone Claude Design app …

## Edits

1. Run `/vwf:docs-sync` over the branch delta and apply its findings, plus
   every `DOCS FALSIFIED:` line the earlier units returned, plus the list in
   `index.md`'s facts.
2. **`docs/memory/decisions/2026-12-06-claude-design-only.md`** (new, per
   `plugins/vwf/assets/memory.md`) — the reversal: every entry of
   `index.json` `decisions` (D1 to D33) in short, naming the records it
   supersedes: `2026-11-06-claude-code-design-tool-pack`,
   `2026-11-06-design-review-loop-server`,
   `2026-11-30-design-session-without-taste-skill`,
   `2026-10-08-mockups-on-production-routes`,
   `2026-11-06-execute-renders-review-after-the-run`,
   `2026-10-10-os-device-frames` (the `device` tweak is now `platform`), and
   the `frame`-toggle part of `2026-10-09-web-canvas-layout`.
3. **`docs/memory/gaps/2026-12-03-claude-code-design-tool-followups-parked.md`**,
   **`2026-11-06-os-chrome-in-local-mockups-parked.md`**,
   **`2026-11-06-claude-code-design-tool-parked.md`** and
   **`2026-11-06-design-review-loop-parked.md`** (all in `docs/memory/gaps/`)
   — add one closing line to each: superseded by plan
   `2026-12-06-claude-design-only`, which removes mockups and every design
   tool but Claude Design.
3a. **The seven superseded records** in `docs/memory/decisions/`:
    `2026-11-06-claude-code-design-tool-pack.md`,
    `2026-11-06-design-review-loop-server.md`,
    `2026-11-30-design-session-without-taste-skill.md`,
    `2026-10-08-mockups-on-production-routes.md`,
    `2026-11-06-execute-renders-review-after-the-run.md`,
    `2026-10-10-os-device-frames.md` and `2026-10-09-web-canvas-layout.md`
    (its `frame`-toggle part only) — mark each in place, as
    `2026-10-25-pane-replays-the-log.md` does: "Superseded by
    `2026-12-06-claude-design-only`" on the superseded entries. Change no
    other line.
4. **`.claude/skills/plugin-authoring/references/checks.md`** — rule 8 moves
   to the retired-rules table (2026-12-06); the rule count heading says
   fifteen live rules, rules 8 and 15 retired; rule 10 per D17; rules 4, 11,
   13 lose their design-tools clauses.
5. **`site/src/content/docs/how-to/greenfield/ui-with-design-tool.md`** —
   keep the path (it is linked from `site/src/pages/index.astro:73` and three
   pages); rewrite the content for the decoupled model: you design with
   Claude in Claude Design at any time; `/vwf:design system` generates or
   imports the design system; `/vwf:design <flow>` builds a flow's design
   when none exists and otherwise syncs it with the contract item by item;
   the vwf standard; `/vwf:plan`'s design gate; `/vwf:feedback canvas`.
   Update its title and the card text in `index.astro` and `how-to/index.md`.
6. **`site/src/content/docs/plugins/vwf.md`** — remove the `### /vwf:mockups`,
   `### /vwf:screens` and `### /vwf:design-system` sections and every link
   to their anchors (vwf.md, stackgen.md, the how-to pages); add a
   `### /vwf:design` section; the chain without design (D4); add config
   format 30 to the format history; remove the three import adapters and the
   design axis.
7. The rest of the survey's list: `readme.md`, `CLAUDE.md` (the workflow
   line "`setup` → `product` → `architecture` → `design-system` → …", the
   inventory counts, rule 8, the stackgen row, the sixteen-rules line),
   `.claude/docs/`, `.claude/skills/{stackgen-plugin,vwf-plugin}/`, the two
   skill-kit references (replace the `design-import-screens` / `stitch`
   example with an existing adapter-shaped skill, or a neutral one), and
   `.claude/agents/target-verifier.md`.

## Verification

- The unit gate.
- `mise x -- mise run p:site:check` passes (the link checker fails a removed
  anchor or a moved route).
- `grep -rn "design-tools\|/vwf:mockups\|/vwf:screens\|/vwf:design-system\|mockup-generator\|import-screens\|import-design-system\|import-conversations\|design-session\|lovable\|stitch" readme.md CLAUDE.md .claude/docs .claude/skills site/src/content/docs site/src/pages`
  prints only format-history lines and retired-rule rows.

## Guardrails

- `readme.md`, `CLAUDE.md` and site markdown are dprint-formatted. After you
  edit a table, run `mise x -- mise run code:format --fix <your files>`
  (D24): it re-pads every row. The unit gate only examines the format.
- Only relative `.md` links inside the site collection; heading ids follow
  GitHub's rules.
- Do not touch `site/CLAUDE.md` or `docs/design/site/`: they are this repo's
  own site design, a different thing from vwf's canvas.
- Touch no file under `plugins/` or `scripts/`.

## Commit

`docs: describe vwf design in Claude Design, outside the chain`
