# U1 — claude-code design tool authors without taste-skill

- **Read first:** every owned file, top to bottom, before editing.
- **Lazy-load:** `plugins/vwf/assets/templates/design-system.md` (read only —
  the vwf template whose section headings the canvas now uses);
  `plugins/vwf/skills/design-system-authoring/SKILL.md` (read only — its
  routing table names the references the session follows).

## Ruling

> D1: design-session invokes vwf:design-system-authoring with the Skill tool
> and follows its routing per layer. design-session lists the vwf template
> section headings itself, so the shape is in the file the session reads. vwf
> is always installed when vwf-tools exists.

> D2: The session writes the HTML itself, from the brief, the canvas
> design-system.md and brand/, with the components, anti-patterns and
> accessibility rules of vwf:design-system-authoring. It takes every token
> from the design system and nowhere else. The OS frames, the 1440x900 web
> frame and the per-code pages stay as they are. §7.4 applies comments the
> same way.

> D3: The session keeps the move in its own words: a one-line design read of
> the brief, and one question to the user, in the terminal, where the brief is
> ambiguous. The three dials go.

> D4: The session explores the logo concepts itself (monogram, product action,
> metaphor, negative space, construction geometry), with the brand reference
> of vwf:design-system-authoring. The SVG files and brand/README.md do not
> change.

> D16: The canvas carries nine sections, in the template order: Brand &
> Mood, Color Tokens, Typography, Spacing & Layout, Motion, Accessibility
> Standard, Component Behaviors, Terminal UX only when cli is one of the
> project platforms, and Anti-Patterns. It leaves out Brand assets (the product supplies
> them and /vwf:design-system elicits them), Brand (import-only, written from
> brand/) and Open Questions (vwf doc only). Brand & Mood replaces the old
> Visual Theme & Atmosphere.

> D17: The import drops Brand & Mood and Terminal UX, and the old Visual
> Theme & Atmosphere heading, and states in its step 3 that it does not read
> them. /vwf:design-system asks the user for these sections, as it does today
> for sections no tool decides. The adapter contract (design-adapter.md
> Payload 2) does not change.

> D6: design-import-design-system reads both shapes: the vwf template headings
> 1:1, and today's mapping for the seven old headings. An old canvas imports
> with no change, and the next /design-session <project> run rewrites it in
> the new headings. The design tool goes 1.0.1 to 1.1.0. (The version bump is
> U6's, not this unit's.)

> D10 (reversal): taste-skill is no longer a requirement of the claude-code
> design tool; design-session authors from vwf's doctrine and vendors none of
> taste-skill's text; the tool-owns-authoring line stays.

## Edits

1. **`plugins/stackgen/design-tools/claude-code/skills/design-session/SKILL.md`**
   - Frontmatter `description` (line 5): drop "through the taste-skill
     plugin's design skills" and "through its brand kit". Say the design
     system and the logo are authored in session with vwf's design-system
     doctrine. Keep the rest of the sentence.
   - The file-layout block (line 22): `design-system.md` is "the design
     system, in vwf's design-system template sections".
   - Delete **§2 Check the plugin** whole (lines 64-75). Renumber the later
     sections (§3 → §2, and so on) and every in-file cross-reference to them
     (for example "§6.3" in the review mode, "§2's sentence", "§7"). Delete
     the line "Halt with §2's sentence when `taste-skill` is absent." (line
     269).
   - **The design system section (today §3):** replace the taste-skill
     opening with D3: a one-line design read of the brief, and one question to
     the user in the terminal where the brief is ambiguous. Then: invoke
     `vwf:design-system-authoring` with the Skill tool and follow its routing
     per layer (D1). Replace the seven-section list with the vwf template's
     section headings, copied exactly from
     `plugins/vwf/assets/templates/design-system.md` in its order, leaving
     out the sections the canvas does not carry (D16): "Brand assets",
     "Brand" and "Open Questions", and "Terminal UX" unless `cli` is one of the
     project's platforms. Keep the rules that follow the list today:
     every value beside a role, the accessibility standard stated, and the
     section-by-section review in the terminal. Remove every mention of
     `stitch-skill`, `DESIGN.md` structure and the narrower taste-skill
     skills.
   - **The logo section (today §4):** replace the `taste-skill:brandkit`
     paragraph with D4. Keep the SVG files, the variants list,
     `brand/README.md` and the review sentence unchanged.
   - **Mode `screens <flow>`, step 3 (today §6.3):** replace "invoke
     `taste-skill:taste-skill` … `taste-skill:brutalist-skill` where the
     design system points there;" with D2: the session writes each page
     itself, from the brief, the canvas `design-system.md` and `brand/`,
     following the components, anti-patterns and accessibility references of
     `vwf:design-system-authoring`, every token from the design system and
     nowhere else. Keep the device-frame, web-frame and OS-list text exactly.
   - **Mode `review <flow>`, step 4 (today §7.4):** replace "through the same
     `taste-skill` skill §6.3 used" with "the same way the screens step
     authors a page" (with the renumbered reference).
   - After the edit, the file names no `taste-skill`, `soft-skill`,
     `minimalist-skill`, `brutalist-skill`, `stitch-skill` or `brandkit`.
2. **`plugins/stackgen/design-tools/claude-code/conventions.md`**
   - The canvas block (line 12): `design-system.md` is "the design system, in
     vwf's design-system template sections".
   - Delete the paragraph **"The plugin this entry needs."** and its quoted
     halt sentence (lines 68-75). In its place write one short paragraph:
     `design-session` authors with vwf's `vwf:design-system-authoring`
     doctrine, invoked by name; the entry needs no other Claude plugin.
3. **`plugins/stackgen/design-tools/claude-code/references/design-import-design-system.md`**
   - Step 2 (line 25): `design-system.md` is in vwf's design-system template
     sections. A canvas written before this change may carry the seven older
     headings (Visual Theme & Atmosphere, Color Palette & Roles, Typography
     Rules, Component Stylings, Layout Principles, Motion & Interaction,
     Anti-Patterns); read either shape (D6). Do not name taste-skill.
   - Step 3: map the template sections 1:1 onto the payload (Color Tokens →
     color roles; Typography, Spacing & Layout, Motion → scales; Component
     Behaviors and Anti-Patterns → components; Accessibility Standard → the
     standard). Keep today's mapping for the old headings as the second case,
     in one short list: the palette section → color roles; typography, layout
     and motion → scales; component stylings and anti-patterns → components.
     Add one sentence (D17): the import does not read Brand & Mood, Terminal
     UX or the old Visual Theme & Atmosphere, because the payload has no
     field for them; `/vwf:design-system` asks the user for those sections.

## Verification

- `mise x -- mise run code:format --all` and `mise x -- mise run code:lint --all`
  pass.
- `rg -n 'taste-skill|soft-skill|minimalist-skill|brutalist-skill|stitch-skill|brandkit' plugins/stackgen/design-tools/claude-code`
  prints nothing.
- `rg -n 'vwf:design-system-authoring' plugins/stackgen/design-tools/claude-code/skills/design-session/SKILL.md`
  prints at least three lines (the design system, the logo, the screens).
- `mise x -- mise run p:plugins:check` passes (rule 8: the three import
  adapters stay).

## Guardrails

- Do not touch `tool.yaml` or `plugins/stackgen/stacks/inventory.md` — U6
  bumps the version and regenerates the inventory.
- Do not touch `plugins/vwf/**` — read the template and the doctrine only.
- `plugins/**/*.md` is not dprint-formatted: match the fold width of the
  surrounding text by hand.
- Frontmatter is strict YAML: keep the `description` one line.
- Write no new prose about taste-skill's history in these files.
- Delete with `rm`, never `git rm`.

## Commit

`feat: design-session authors with vwf's design-system doctrine, without taste-skill`
