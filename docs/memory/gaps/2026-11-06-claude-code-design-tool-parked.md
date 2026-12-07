GAP 2026-09-14 ★2 | claude-code design tool follow-ons | open — no doctor row
checks that the plugins init's question 5 records are installed, and the favicon
mark is not derived from the `brand:` logo | resolved 2026-11-30 by
2026-11-30-retire-taste-skill

**Source plan** `2026-09-14-terminal-design-tool`.

**Resolved** by the plan `2026-11-30-retire-taste-skill`: `taste-skill` left
the `claude-code` design tool, and `design-session` authors with vwf's own
design-system doctrine, so no design tool requires a plugin and no doctor row
is needed. The two other points below stay open in
`2026-12-03-claude-code-design-tool-followups-parked.md`.

- Required plugins: the pack's skills halt at first use when `taste-skill` is
  missing. Doctor has an LSP plugin check but no row for a pack's required
  plugin. A row that compares the `setup:ai` plugin list with
  `claude plugin list` closes the case.
- Favicon from `brand:`: the web-head `icons` task reads
  `public/brand/favicon.svg`, supplied by the product. It does not read the
  canvas logo at `docs/design/<project>/brand/logo.svg`. The frontend packs can
  rasterize from the logo the way this repo's `p:site:icons` does.
- A product that wants a different design doctrine in the terminal needs a
  sibling pack. It is not a variant of `claude-code`.

Superseded by plan
[`2026-12-06-claude-design-only`](../decisions/2026-12-06-claude-design-only.md),
which removes mockups and every design tool but Claude Design.
