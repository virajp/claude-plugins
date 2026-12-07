---
type: vwf-flow-platform
title: <Flow name> — <platform>
description: <one-line — this platform's take on the journey>
status: draft # draft | reviewed | stable
platform: mobile # mobile | tablet | desktop | site | webapp | auto | watch | tv | spatial — MUST match the filename
implementation: none # none | partial | complete — written by the pipeline only
features: [] # OS-specific features on this platform; [] when none. Each entry:
#   - name: <the feature, in words>
#     scope: ios # one value the platform doctrine names: on `mobile`, `ios` for
#                # the iOS side, or `android:samsung` / `android:oneplus` for an
#                # Android device family. A vendor value is a label only — the
#                # stack detects the feature itself by a capability check.
#     fallback: <what the other OS, or a device without the feature, shows> # required
# optional, standardized: timestamp: <ISO 8601>  owner: [<project from registry>]  resource: <url|path>  tags: [<...>]
---

# <Flow name> — <platform>

Flow contract: [<Flow name>](./index.md)

<!-- ONE platform file per SCREEN platform that implements this journey, named
     for the platform (mobile.md | tablet.md | desktop.md | site.md |
     webapp.md | auto.md | watch.md | tv.md | spatial.md) and
     sitting beside index.md in the flow folder. `auto` covers CarPlay and
     Android Auto together — their template differences are recorded as
     deviations here, never as separate files. Likewise `watch` covers watchOS
     and Wear OS, `tv` tvOS and Android TV, and `spatial` visionOS, Android XR
     and Quest.

     THIS FILE HOLDS ONLY SCREENS. Purpose, Serves:, trigger, steps, diagram,
     jobs, and acceptance live once in index.md and are never restated here —
     the journey is the same on every platform; only its rendering differs.
     The link above is mandatory (an OKF edge the reviewer verifies), and this
     file must be listed in index.md's Platforms table.

     Screens live here because a screen only exists on a platform: a mobile
     home screen and an auto home screen are the same CONCEPT (same code),
     rendered differently. -->

## Screens → <UI project, from registry>

| Code | Screen | Route | Reads (operationId) | States (loading/error/empty) | Actions | Form validation |
| ---- | ------ | ----- | ------------------- | ---------------------------- | ------- | --------------- |

<!-- Code = <NNN><letter> where NNN is the flow's number (100a, 100b, … in step
     order) — the per-screen sync key: the canvas boards are named by it
     (<NNN>-<flow>/<CODE>.dc.html) and /vwf:design matches on it.

     CODES ARE SHARED ACROSS PLATFORM FILES: 100a is the same screen concept
     everywhere it appears. A platform that does not have a screen simply omits
     its row; a screen unique to this platform takes the next letter free
     across the WHOLE flow (so codes never collide between platform files).
     Stable once assigned: an inserted screen takes the next free letter, never
     a re-letter.

     STANDARD SCREEN NAMES: a standard flow's primary screen takes the flow's
     slug — the `home` flow's main screen is named `home`, never "Dashboard" or
     "Main Feed" (same for signin, profile, settings, notifications). Secondary
     screens in the flow are free-named (`profile-edit`).

     HOME RULE: every screen is defined in exactly one flow (its home journey);
     another flow that touches it links the home flow's row instead of
     redefining it — a reference row whose Code cell is a markdown link to
     that row, e.g. [004a](../004-checkout/mobile.md#004a). Any other form of
     the cell reads as a second definition.

     OVERLAYS: a modal, dialog or sheet that opens over another screen puts
     its parent's code in the Route cell instead of a route — `modal of 004b`,
     `dialog of 004b` or `sheet of 004b` — and shares the parent's route. The
     marker is the whole cell, optionally after one route word, which must be
     the parent's (`/orders/:id sheet of 004b`); any other text makes it a
     plain Route cell. Both codes are letters, digits and _ only. The parent
     is a screen of this platform, in any flow, and not itself an overlay.
     Two screens on one route are an error unless all but one carry the
     marker.

     Error and empty are MANDATORY pins per screen (or an explicit
     "n/a — <why>") — sad paths are contract; so are the CONDITIONAL product
     states the screen genuinely has (empty data, an entity-state variant).
     Every pinned state is a value of the board's `state` tweak on the
     canvas.

     Visual language (tokens, type, spacing, motion, component behavior) comes
     from the design system (docs/blueprint/design-system.md points to it) —
     reference it; record only deviations. An optional screen-navigation
     mermaid flowchart is allowed only when this platform has 3+ screens with
     branching navigation. -->

### `<code>` — `<Screen>` components

| Component | Rules |
| --------- | ----- |

<!-- One Components block per Screens row, headed by the row's Code. Component
     = each element the screen displays — text, info, error surfaces, buttons,
     inputs, lists, media — named with its kind. Rules = the behavior contract
     where more than one reasonable answer exists: when the component is
     visible or enabled (e.g. a button clickable only once the form validates),
     what activating it does (naming the operationId it calls or the coded
     screen it navigates to), and its content where the wording is a product
     decision (error messages, empty-state copy, CTA labels). Every entry in
     the row's Actions cell appears as a component; rules must agree with the
     row's States and index.md's steps.

     Components are largely SHARED across platforms (same rules, same content)
     — what differs is placement and density. State the platform's difference
     here rather than re-deriving the component set. Code-independent: kinds
     and behavior only — never component-library names, CSS, or pixels. -->

### `<code>` — `<Screen>` metadata

| Field       | Value |
| ----------- | ----- |
| title       |       |
| description |       |
| index       |       |
| image       |       |

<!-- One Metadata block per Screens row, headed by the row's Code — on a `site`
     or `webapp` platform file ONLY (format 25). Delete the whole block on
     mobile/tablet/desktop/auto/watch/tv/spatial: those surfaces state nothing
     about themselves to the outside.

     title       = what the page calls itself, and what a shared link announces.
     description = the one-sentence summary a search result or link preview
                   reads.
     index       = yes | no — whether the page is offered to search and listed
                   in the product's public index of pages.
     image       = default | <slot> — the picture a shared link shows.
                   `default` is the product-wide social preview named in the
                   design system's Brand assets; a <slot> names art this screen
                   supplies of its own.

     A `webapp` whose project does NOT declare the `seo` capability pins `title`
     alone — delete the other three rows.

     Product-wide values are NOT repeated here: site name, default description,
     social handle, locale and the organisation facts are conventions.md's
     #web-metadata anchor, and the favicon mark, social preview and theme colour
     are the design system's Brand assets. Code-independent: what the page says
     about itself, never the tags that carry it. -->

## Platform deviations

<!-- An OS-specific feature — one OS offers it, the other does not — is not a
     deviation: it is the frontmatter `features:` list, the structured record,
     each entry naming the feature, its `scope` and its required `fallback`.
     Prose deviations below stay for every other difference. -->

<!-- Only what genuinely differs on this platform: navigation/input idiom,
     density, omitted screens or actions and why, and (for `auto`) the OS
     template each screen maps to (list / grid / map / now-playing) plus the
     driver-distraction constraints, noting any CarPlay-vs-Android-Auto
     difference; (for `watch`) the glanceable content, the Digital Crown or
     rotary input, the complications and widgets, the short-session shape;
     (for `tv`) the focus order and focus state under a remote, the 10-foot
     type and safe-area margins, no touch and no hover; (for `spatial`) gaze
     and pinch, the window / volume / immersive-space surface each screen
     uses, depth and placement, ornaments — each noting every other vendor
     difference (an OS-specific feature goes in `features:`, above).
     Omit the section when nothing deviates. -->

- <deviation> — <why>

## Open Questions

- [ ] item + date
