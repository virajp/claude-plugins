---
type: vwf-design-system
title: Design System
description: Minimal product-wide terminal UX contract for a cli-only product.
status: reviewed
---

# Design System

<!-- Conformance example (blueprint-format 26), the full form of the text-only
     path. It belongs to a product whose only surface is a terminal — a
     project declaring platform `cli` and no screen platform — so there is no
     Design System artifact and this doc is the design system. It holds only
     what a cli needs: semantic color roles, the accessibility standard, the
     Terminal UX section and the anti-patterns; never a component library,
     CSS framework, or design file. -->

## Brand & Mood

Calm, dependable tooling. Keywords: terse, predictable, scriptable. Output
leads with the result; decoration never competes with it.

## Color Tokens

<!-- Roles, not literals: a terminal maps each role to the user's own palette.
     The values are the ANSI colors a role falls back to. -->

| Token (role) | Light  | Dark   | Usage                   | Contrast pairing   |
| ------------ | ------ | ------ | ----------------------- | ------------------ |
| `success`    | green  | green  | Completed operations    | never color alone  |
| `warning`    | yellow | yellow | Recoverable problems    | never color alone  |
| `danger`     | red    | red    | Errors, destructive ops | never color alone  |
| `emphasis`   | bold   | bold   | Ids and key values      | text weight only   |
| `muted`      | dim    | dim    | Hints, secondary lines  | ≥ 4.5:1 on default |

## Accessibility Standard

- Conformance target: every state is legible with color off.
- Color is never the only signal: each colored line carries a word or a symbol
  (`ok`, `warn`, `error`); `NO_COLOR` and a non-TTY stdout turn color off.

## Terminal UX

- Output formatting: human output is a table or a list on stdout; `--json`
  prints one machine-readable document on stdout and is required for every
  command another tool consumes; `-q` prints only errors, `-v` adds detail;
  diagnostics and progress go to stderr.
- Color semantics: `success`, `warning`, `danger`, `emphasis` and `muted` by
  role, as the Color Tokens table maps them; `NO_COLOR`, `--no-color` or a
  non-TTY stdout prints no escape codes.
- Progress conventions: a spinner on a TTY for work over one second; silent
  until done when piped, then one summary line.
- Errors & exit codes: an error says what happened, why, and what to do, on
  stderr; exit `0` on success, `1` on a failure, `2` on a usage error, which
  also prints the usage line.
- Help & naming conventions: noun-verb commands (`order cancel`); every flag
  has a long form, common ones a short form; a boolean flag negates as
  `--no-<flag>`; help text leads with one example.

## Anti-Patterns

- No color as the only signal for state.
- No prompt when stdin is not a TTY; fail with the flag that answers it.
- No progress output on stdout.

## Open Questions

- [ ] A `--format` beyond `--json` (yaml, csv) — deferred. (2026-07-01)
