---
title: "Design a product's screens in Claude Design, then build them"
description: "Design the design system and the screens with Claude in Claude Design, at any time, keep them in sync with the contract, and build once the design matches."
order: 2
---

Your product is mostly interface, and the visuals are decided on a canvas rather
than in a table. vwf designs in **Claude Design** — the claude.ai Design and
Design System artifact types — and keeps the design **outside the chain**: you
design with Claude whenever you like, before, during or after the blueprint,
and `/vwf:design` keeps the design and the contract in step. The blueprint flows
own **what** each screen holds; Claude Design owns **how** it looks and behaves.
`/vwf:plan` is the one place a design can stop the build.

The worked example is **Centwise**, a Flutter expense tracker for phones. One
repo, one project, one platform — `mobile`. At the end Centwise has a Design
System artifact, one canvas for its phone app whose boards match its flow
contracts, and one slice built and merged with its screens checked against
those contracts by Flutter's own golden and accessibility tests.

This is a **delta guide**. The spine it diverges from is
[start a product from an empty repo](./single-repo.md), which walks setup
through verification for a product with no canvas in the loop; read it first.
Everything below narrates only where Centwise's journey differs. Mechanics —
flags, halt wording, config keys — stay in the
[vwf plugin manual](../../plugins/vwf.md).

## The journey

### 1. Install the plugins

Centwise's install is the spine's exactly.

```sh
claude plugin install vwf@virajp-plugins
```

`stackgen` supplies the `dart-flutter` bundle — its Flutter doctrine, beside
bootstrap's tool skills for Kotlin and Swift — plus the `ux-gate` that renders
Flutter screens, which matters at the
end of the run. Scopes and upgrades:
[the installer CLI](../../installer/usage.md#installing-plugins); the rest of
this step is the spine's
[Install the plugins](./single-repo.md#install-the-plugins).

There is no design plugin and no MCP server to install. vwf reaches Claude
Design through the claude-artifacts tools, which are part of the Claude host,
like Claude Code itself. When they are not reachable, `/vwf:design`,
`/vwf:plan`'s design gate and `/vwf:feedback canvas` stop with one line naming
the missing connector. This is not the standalone Claude Design app, which
closes on 2026-12-14.

### 2. /vwf:setup, /vwf:product and /vwf:architecture

No divergence in setup or product: Centwise bootstraps the repo
([`/vwf:setup`](./single-repo.md#vwfsetup)) and writes its outcome contract
([`/vwf:product`](./single-repo.md#vwfproduct)) exactly as Relay does. The goals
worth carrying forward are `#goal-capture-in-seconds` (an expense is recorded
without leaving the home screen) and `#goal-month-is-legible` (this month's
spend is readable at a glance), and the slice priority opens with capturing an
expense.

In [`/vwf:architecture`](./single-repo.md#vwfarchitecture) the delta is one
answer: **platforms** `[mobile]` alone. That is a **device** platform, not a
browser one, and it reaches further than it looks: it decides which standard
flows the blueprint mandates, that screens land in `mobile.md` files, which
frame the canvas draws, and which toolchain checks the built screens at the end
of the run. On the stack menu Centwise pins `dart-flutter` on the project axis
([stack templates](../../plugins/vwf.md#stack-templates)). The **stylesheet**
axis is asked only of a project declaring `site` or `webapp`, so Centwise never
sees it. There is no design round: design is not a stack axis.

### 3. /vwf:design system — whenever you are ready

```text
/vwf:design system
```

Design can start as soon as the registry exists. The first run asks one
question: **build** a new design system, or **paste** the URL of a Design System
artifact you already made with Claude. Centwise's designer has been exploring a
look in their own Claude chats and pastes that artifact; vwf pins it and syncs
it against the `design-system-authoring` checklist, listing each gap — here a
missing light theme and no stated accessibility standard — for the designer to
decide. Built new instead, the artifact is generated from that doctrine and
`product.md`, with a dark and a light theme, and vwf asks only what they leave
open.

Then `docs/blueprint/design-system.md` becomes a **pointer** — the artifact's
slug and URL and a short summary — and `design.design_system_id` pins it. Every
reader that needs a token or a component reads the artifact itself, so there is
no second copy to drift. Reference:
[`/vwf:design`](../../plugins/vwf.md#vwfdesign).

### 4. /vwf:blueprint

```text
/vwf:blueprint
```

The sweep works as the spine describes
([`/vwf:blueprint`](./single-repo.md#vwfblueprint)), with one consequence of the
device platform: Centwise's mandated standard flows include `010-splash`
alongside `100-home`. Its own journeys follow the slice priority —
`110-capture-expense`, then `120-month-summary`. Each flow's Screens section
pins the screens, their codes, components and states, and defers the look to
the design. The pass renders nothing and never waits on a design.

### 5. /vwf:design capture-expense

```text
/vwf:design capture-expense
```

With no canvas pinned for Centwise's `mobile` platform, the run asks build or
paste again. Built, the canvas is titled `centwise — mobile` and holds this
flow's folder: one artboard per pinned screen code, linked into the happy path,
each with its `theme`, `state` and `platform` (`ios` | `android`) tweaks and the
phone frame always drawn. A link to a screen another flow homes gets a stub that
flow's own run later replaces. The run ends with the canvas link and the play
link of the flow's first screen.

Now the designer works with Claude on the canvas, as long as it takes. They
decide things the contract left open — that the amount field takes focus on
open, that the category picker is a sheet rather than a screen — and leave a
comment or two on the boards.

### 6. /vwf:design capture-expense again — the sync

Run it again whenever the design or the contract has moved. The run reads the
canvas and lists every item: each **difference** from the flow contract (codes,
components, states, links), each **gap** in the vwf standard, each **open
comment**, and each **orphan** board the contract no longer names. You decide
each one: the **design wins**, the **contract wins**, or **each wins in part**;
a comment that asks for nothing can be declined. One preview shows every canvas
edit, every comment reply and every contract change, and one consent applies
them. A design win is handed to
[`/vwf:blueprint`](../../plugins/vwf.md#vwfblueprint)
— `/vwf:design` never edits a flow doc itself, which keeps a design-driven
change under the same reviewer gate as one you elicited in conversation.

For Centwise the sheet and the focus behaviour are design wins; a board the
canvas added for a "recent merchants" list nobody had specified is removed as an
orphan, because it is product scope and belongs in the blueprint conversation.
What to do with each kind of item is
[what to accept from a sync](#what-to-accept-from-a-sync) below.

### 7. /vwf:plan and /vwf:execute

```text
/vwf:plan capture-expense
```

Planning is the spine's ([`/vwf:plan`](./single-repo.md#vwfplan),
[plan approval](./single-repo.md#plan-approval)) with one gate added:
`/vwf:plan` reads the flow's boards **live** and compares the codes, components,
states and links with the current contract. A missing pin, a missing flow folder
or any mismatch halts the plan, naming `/vwf:design capture-expense`; a purely
visual edit never does. Centwise's sync left the two in step, so the plan goes
through.

The execute run's shape is the spine's
([`/vwf:execute`](./single-repo.md#vwfexecute)). The delta is the UX gate at the
end of the run. vwf's UX reviewer delegates rendering and the accessibility scan
to the repo's own `ux-gate` skill, then judges what comes back against the
Design System artifact and the flow's Screens contract. For Centwise that gate
came from the `dart-flutter` bundle: it runs the project's golden tests
headlessly and Flutter's accessibility guideline assertions — contrast,
tap-target size, labelled targets. A changed screen with no visual check is
reported, not passed, and no render is kept after the run
([the execute merge gate](./single-repo.md#the-execute-merge-gate)). Centwise's
first slice takes one round of findings — a hardcoded colour where a token
existed — and merges clean.

### 8. /vwf:verify, then the canvas comments

Verification is the spine's ([`/vwf:verify`](./single-repo.md#vwfverify)). What
this scenario adds is `/vwf:feedback canvas`: it harvests the open comments on
every pinned canvas and on the Design System artifact, routes each like any
production feedback, and resolves each one it routes. See
[`/vwf:feedback`](../../plugins/vwf.md#vwffeedback).

## Decision points

### When to run /vwf:design

At any time after `/vwf:architecture`, and as often as you like. Design before
the blueprint and a flow's first `/vwf:design` on a flow with no contract has
the design propose one, through `/vwf:blueprint`; design after it and the canvas
is built from the contract. The only hard line is `/vwf:plan`: a UI flow is not
planned until its design matches its contract on every platform it implements.

### Build or paste

Paste when you already have a design you like — vwf pins it and brings it to
the vwf standard through the sync, rewriting whatever the standard needs. Build
when you do not: vwf builds a full design of every coded screen of the flow, to
the standard, as a starting point for the work with Claude.

### What to accept from a sync

Three kinds of item arrive, and only one of them is really a decision.

An item where **the design decided something the contract left open** —
Centwise's category sheet, the focus behaviour — is what the design work is for:
let the design win, and the blueprint pass records it as contract. A **standard
gap** — a missing state tweak, a link that should be real — is canvas rework:
the contract stands and vwf fixes the canvas. And a board that is **new product
scope** — a screen serving a journey nobody blueprinted — is neither: pixels
carry no steps and no acceptance criteria, so a genuinely new journey goes
through a full blueprint pass before it means anything.

Let the contract win freely. A contract win costs one canvas edit; a design win
that nobody thought about becomes contract, then a plan unit, then code.

## When things halt

The spine's [halts](./single-repo.md#when-things-halt) all still apply. These
are the ones this scenario adds.

- **No claude-artifacts tools.** `/vwf:design`, the plan's design gate and
  `/vwf:feedback canvas` stop with one line naming the missing connector.
- **A flow's screens with no design system.** `/vwf:design <flow>` stops until
  `/vwf:design system` has pinned one.
  [`/vwf:design`](../../plugins/vwf.md#vwfdesign)
- **A flow with neither a contract nor a folder on any canvas.** There is
  nothing to build from: blueprint it, or design it on the canvas first.
- **A pin that does not resolve** — an old tool's id, a deleted artifact, one
  you
  cannot open. `/vwf:design` names it and asks build or paste again; the plan's
  design gate halts and names `/vwf:design`.
- **The design does not match the contract.** `/vwf:plan` halts a UI flow with
  no pin, no flow folder or any mismatch, naming `/vwf:design <flow>`.
  [`/vwf:plan`](../../plugins/vwf.md#vwfplan)
