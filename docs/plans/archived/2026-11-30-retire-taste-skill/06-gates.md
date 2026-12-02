# U6 — Gates

- **Read first:** `plugins/stackgen/design-tools/claude-code/tool.yaml` and
  `plugins/stackgen/.claude-plugin/plugin.json`.

## Ruling

> D11: The gates unit U6 bumps
> plugins/stackgen/design-tools/claude-code/tool.yaml from 1.0.1 to 1.1.0
> (D6) and removes the addon sentence from the description in
> plugins/stackgen/.claude-plugin/plugin.json, then runs p:plugins:inventory
> and p:plugins:marketplace, which rewrite inventory.md and
> .claude-plugin/marketplace.json. No other unit edits these four files. The
> description edit is U6's because the plugins-marketplace pre-commit hook
> refuses a commit whose plugin.json description differs from
> marketplace.json.

> D6: design-import-design-system reads both shapes: the vwf template headings
> 1:1, and today's mapping for the seven old headings. An old canvas imports
> with no change, and the next /design-session <project> run rewrites it in
> the new headings. The design tool goes 1.0.1 to 1.1.0.

## Edits

1. **`plugins/stackgen/design-tools/claude-code/tool.yaml`** — `version:
   1.0.1` becomes `version: 1.1.0`. Nothing else.
2. **`plugins/stackgen/.claude-plugin/plugin.json`** — in `description`,
   change "stackgen installs no MCP server and no Claude plugin: MCP servers
   are the user's to install, and an addon is a Claude plugin /vwf:setup
   declares in the bootstrap claude tool's plugins.project, which bootstrap's
   setup:ai installs." to "stackgen installs no MCP server and no Claude
   plugin: MCP servers are the user's to install." Change nothing else, and
   not `version`.
3. Run `mise x -- mise run p:plugins:inventory`. It rewrites
   `plugins/stackgen/stacks/inventory.md` (the `claude-code` row reads
   1.1.0).
4. Run `mise x -- mise run p:plugins:marketplace`. It rewrites
   `.claude-plugin/marketplace.json` from the new stackgen description.

## Verification

- `mise x -- mise run p:plugins:inventory -- --check` passes.
- `mise x -- mise run p:plugins:marketplace -- --check` passes.
- `mise x -- mise run p:plugins:check` passes.
- `mise x -- mise run code:lint --all` passes.
- `git diff --stat` shows only the four owned files.
- `jq . plugins/stackgen/.claude-plugin/plugin.json` parses.

## Guardrails

- Bump no plugin version: the release task does that.
- Do not hand-edit the two generated files.

## Commit

`ops: bump the claude-code design tool and regenerate the manifests`
