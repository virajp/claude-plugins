# Packs

Packs — the dispatch rule's preferred, pre-created path, one pack per
**component** — live here in the shape `../assets/pack-format.md` defines
(`<type>/<slug>/pack.yaml` + prose + optional skills/agents).

**Knowledge packs — the kinds this tree holds.** `app-framework/` (Flutter,
SwiftUI, Compose: the SDK that owns the build), `framework/` (Effect, Astro,
the Agents SDK, plain HTML, Android), `datastore/` (Postgres),
`capability-provider/` (the flavour half of a capability: identity,
telemetry, workflow, secrets, audit), `ci-system/` (GitHub Actions),
`cloud-provider/` and `cloud-service/` (GCP and Cloudflare, one component per
service), `deploy-target/` (the container image) and `stylesheet/` (Tailwind
CSS, StyleX, plain CSS). Each carries judgment — conventions, skills, the
neutral contracts in `../assets/contracts/` it is judged against — and no
toolchain: a pack's tool pins, gates, LSP servers and generic tasks are
bootstrap's. A pack's `config/` payload is its `p/_project/` tasks and the
files a deploy pack owns; its test tasks are bootstrap's tool parts.

**Bundles — `bundles/`, the recorded compositions users actually pick.** A
bundle lists the bootstrap tools it needs under `tools:`, by name and with no
version, and its knowledge packs under `packs:`, as
`<type>/<slug>@<version>` refs that mix shipped packs with `@generated` ones
researched on first fetch. A component answers *what is TypeScript*; a
bundle answers *what is a TypeScript service*, and the menu lists bundles
only.

Tool knowledge is bootstrap's tool skills, which bootstrap syncs under a
repo's `.claude/skills/` with the tools a bundle names.

**The inventory is [`inventory.md`](inventory.md)** — generated from this tree
by `mise run p:plugins:inventory`, never typed by hand, and guarded by
`--check` in pre-commit and CI.
