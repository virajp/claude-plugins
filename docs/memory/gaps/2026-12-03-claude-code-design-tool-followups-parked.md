GAP 2026-12-03 ★2 | claude-code design tool follow-ons | the favicon mark is
not derived from the `brand:` logo, and a different terminal design doctrine
has no sibling pack | parked, no plan

**Source** `2026-11-06-claude-code-design-tool-parked.md`, first raised by the
plan `2026-09-14-terminal-design-tool`. The plan
`2026-11-30-retire-taste-skill` resolved that record's required-plugin point
and left these two points open; its ruling D26 files them here so they stay
findable as open gaps.

- Favicon from `brand:`: the web-head `icons` task reads
  `public/brand/favicon.svg`, supplied by the product. It does not read the
  canvas logo at `docs/design/<project>/brand/logo.svg`. The frontend packs can
  rasterize from the logo the way this repo's `p:site:icons` does.
- A product that wants a different design doctrine in the terminal needs a
  sibling pack. It is not a variant of `claude-code`.

Out of scope for the retire plan, which removed `taste-skill` only. Each point
belongs to a later stackgen plan: the first to the frontend packs, the second
to a new design tool beside `claude-code`.

Superseded by plan
[`2026-12-06-claude-design-only`](../decisions/2026-12-06-claude-design-only.md),
which removes mockups and every design tool but Claude Design.
