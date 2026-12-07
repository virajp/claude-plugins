DECISION 2026-11-30 ★4 | claude-code design tool | design-session authors the
design system, the logo and the screens from vwf's own doctrine, in vwf's
design-system template sections, and vendors none of taste-skill's text | alt
follow taste-skill's moved sub-skills, vendor a copy of the doctrine rejected

**Date** 2026-11-30 · **Plan** `docs/plans/2026-11-30-retire-taste-skill/`
· **Supersedes** the `taste-skill` bullet of
[`2026-11-06-claude-code-design-tool-pack.md`](./2026-11-06-claude-code-design-tool-pack.md)

## What was decided before

On 2026-09-14 `taste-skill@taste-skill` became a declared requirement of the
`claude-code` design tool: `design-session` authored through its sub-skills
and halted when the plugin was absent. Vendoring the doctrine was rejected.

## What changed

taste-skill 2.5.x is one skill, `design-taste-frontend`, for marketing
websites. The sub-skills `design-session` called moved to
`Leonxlnx/taste-skill-classics` and `Leonxlnx/imagegen-skills`, so the design
tool was broken against the current plugin. The user chose to remove the
dependency rather than follow the moves (D10, confirmed 2026-11-30). The
tool-owns-authoring line stays: vwf imports and never authors.

- **D1 — the doctrine comes from vwf.** `design-session` invokes
  `vwf:design-system-authoring` with the Skill tool and follows its routing per
  layer. It lists the vwf template section headings itself, so the shape is in
  the file the session reads. vwf is always installed when `vwf-tools` exists.
- **D2 — the session writes the screen HTML.** From the brief, the canvas
  `design-system.md` and `brand/`, with the components, anti-patterns and
  accessibility rules of `vwf:design-system-authoring`, every token from the
  design system and nowhere else. The OS frames, the 1440x900 web frame and the
  per-code pages stay. Review comments are applied the same way.
- **D3 — the opening move.** A one-line design read of the brief, and one
  question to the user, in the terminal, where the brief is ambiguous. The
  three dials go.
- **D4 — the logo.** The session explores the concepts itself (monogram,
  product action, metaphor, negative space, construction geometry), with the
  brand reference of `vwf:design-system-authoring`. The SVG files and
  `brand/README.md` do not change.
- **D6 — old canvases still import.** `design-import-design-system` reads both
  shapes: the vwf template headings 1:1, and the mapping for the seven old
  headings. The next `/design-session <project>` run rewrites an old canvas in
  the new headings. The design tool goes 1.0.1 to 1.1.0.
- **D16 — nine canvas sections**, in template order: Brand & Mood, Color
  Tokens, Typography, Spacing & Layout, Motion, Accessibility Standard,
  Component Behaviors, Terminal UX (only when `cli` is a project platform) and
  Anti-Patterns. Brand assets, Brand and Open Questions are left out. Brand &
  Mood replaces the old Visual Theme & Atmosphere.
- **D17 — unmapped sections are dropped by the import.** Brand & Mood, Terminal
  UX and the old Visual Theme & Atmosphere are not read; `/vwf:design-system`
  asks the user for them. The adapter contract (Payload 2) does not change.

## The alternatives rejected

- **D1** — a copy of the doctrine in `design-session/references/` (two copies
  drift); the headings alone, with no doctrine (lower quality).
- **D2** — a frontend skill from the repo's materialized stack (a design-only
  repo has none).
- **D3** — keep the three dials.
- **D4** — `taste-skill:brandkit`, which moved to `Leonxlnx/imagegen-skills`.
- **D6** — the new shape only, tool 2.0.0 (an old canvas imports null sections
  with no warning).
- **D16** — all twelve sections (Brand duplicates `brand/README.md`, and Brand
  assets gets values the product must supply).
- **D17** — mood and terminal fields in Payload 2 (changes the vwf adapter
  contract and every design tool adapter).
- **D10** — keep the standing decision and follow taste-skill's moved
  sub-skills.

> **Superseded by**
> [`2026-12-06-claude-design-only`](./2026-12-06-claude-design-only.md) —
> `design-session` is removed with the `claude-code` design tool.
