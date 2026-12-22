# U7 — Gates

- **Read first:** `plugins/stackgen/.claude-plugin/plugin.json`, and the
  `pack.yaml` of each pack in edit 1.

## Ruling

> D13: U7 alone: it bumps the PATCH component of the version in pack.yaml of
> each existing pack that U2 edited, moves every bundle packs: pin of those
> packs to the new version, edits the description in
> plugins/stackgen/.claude-plugin/plugin.json so it no longer names tool
> knowledge, then runs p:plugins:inventory and p:plugins:marketplace.
> framework/web-ui stays 1.0.0. No plugin version is bumped.

## Edits

1. **PATCH bumps** — in `plugins/stackgen/stacks/`, bump the PATCH component
   of `version:` in the `pack.yaml` of: `framework/astro`, `framework/android`,
   `framework/effect`, `framework/html`, `capability-provider/fnox`,
   `ci-system/github-actions`, `cloud-service/workers-ssr`,
   `cloud-service/cloud-run`, `cloud-service/containers`,
   `cloud-service/workers-static-assets`, `cloud-service/email-service`,
   `cloud-service/gke`, `app-framework/swiftui`, `app-framework/compose`,
   `app-framework/flutter`. Also any other existing pack whose files
   `git diff --name-only origin/develop...HEAD -- plugins/stackgen/stacks`
   shows. Skip a component that would become 13 or 17: step past it.
2. **Bundle pins** — in `plugins/stackgen/stacks/bundles/*.md`, change every
   `packs:` ref of a pack in edit 1 to its new version. Change nothing else.
3. **`plugins/stackgen/.claude-plugin/plugin.json`** — in `description`,
   remove the words about tool knowledge under `tools/` and say that tool
   rules are bootstrap's tool skills. Change nothing else, and not `version`.
4. Run `mise x -- mise run p:plugins:inventory`. It rewrites
   `plugins/stackgen/stacks/inventory.md`.
5. Run `mise x -- mise run p:plugins:marketplace`. It rewrites
   `.claude-plugin/marketplace.json`.

## Verification

- `mise x -- mise run p:plugins:inventory -- --check` passes.
- `mise x -- mise run p:plugins:marketplace -- --check` passes.
- `mise x -- mise run p:plugins:check` passes.
- `mise x -- mise run code:lint --all` passes.
- `jq . plugins/stackgen/.claude-plugin/plugin.json` parses.
- `rg -n -i 'tool knowledge' plugins/stackgen/stacks/inventory.md` prints
  nothing.

## Guardrails

- Bump no plugin version: the release task does that.
- Do not hand-edit the two generated files.

## Commit

`ops: bump the edited packs and regenerate the manifests`
