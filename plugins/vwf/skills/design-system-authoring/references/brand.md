# Brand

The design system's contract for the **logo**. It is required when the design
system's source carries a logo — the Design System artifact's logo assets, or
the Brand section of a full doc given as input — and deleted otherwise. Unlike
every other section it is **never elicited in text**. A logo is a file the
source holds, so the section is written from the source or not at all.
Brand & Mood states what the product should feel like; this section states what
the mark *is* and what may never be done to it.

A complete Brand section states:

- **Source** — one repo-relative path to the file every variant derives from
  (a vector source). `null` only when the tool holds variants and no single
  source, with a rule line that says so.
- **At least one variant** — name, repo-relative path, and where it is used
  (mark, wordmark, lockup, mono, dark, …). A variant with no stated use is a
  file nobody can place.
- **Clear space** — the exclusion zone, in the logo's own units (a fraction of
  the mark's height, never a pixel count that changes with scale).
- **A minimum size** — the smallest legible rendering, per variant where they
  differ.
- **A mono or dark rule** — which variant stands in on a single-colour or dark
  surface. State whether the mark may be recoloured with a Color Token role.

Out (realization): the file formats per platform, the favicon set, the app
icons, the social preview. Each **derives** from the source in `plan` and
`execute`. The Brand assets section above names those surfaces by role. A
Brand section that lists rasterised sizes has leaked the build into the
contract. The source and the rules are what survive a rebuild.

In the doc, every path is **relative to the repo root**, never absolute and
never a URL: the doc is an offline contract, and it must resolve from a fresh
clone. In the Design System artifact, the source and every variant are its own
asset files, under its logo asset group.
