#!/usr/bin/env node
/**
 * Static validation of the authored `plugins/` tree.
 *
 * The successor to the renderer's 1000-line checker, and much smaller — not
 * because less is checked, but because a whole half of what it checked stopped
 * existing. There is one tree now, authored in Claude Code's native format, so
 * the per-target passes (no surviving template tags, per-target frontmatter,
 * per-target reference resolution, the coverage report) have nothing to run
 * against, and the neutral-schema assertions they existed to protect —
 * `it.cmd()` targets, `prefixSkillNames` bare-name delegation, cross-plugin
 * skill-name uniqueness, invocation projection — describe mechanisms that are
 * gone. Deleting them was the point of the cutover, not a regression.
 *
 * What survives is what no format and no type can state: cross-file agreement,
 * things that must exist on disk, and the two contracts vwf enforces by
 * *constructing* a skill name — where the failure mode is silence rather than an
 * error, which is what makes a static check the only place they are catchable.
 *
 * Usage: node scripts/src/check.ts
 */
import {
  existsSync,
  globSync,
  readdirSync,
  statSync,
} from "node:fs";
import {
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { parse as parseYaml } from "yaml";
import type {
  Dependency,
  Plugin,
  PluginFile,
} from "./plugins.ts";
import {
  agentName,
  bodyOf,
  frontmatterBlock,
  readPlugins,
  readText,
  skillName,
} from "./plugins.ts";

export interface Finding {
  /**
   * What was being checked — a plugin name, `<plugin>:<path>`, or
   * `<plugin>:<path>:<line>` for a rule that fires on one line.
   */
  readonly scope: string;
  readonly message: string;
}

/** The one marketplace every dependency in this repo resolves within. */
const MARKETPLACE = "virajp-plugins";

/** A bare kebab-case code span — how prose names the agents it dispatches. */
const TOKEN_RE = /`([a-z0-9]+(?:-[a-z0-9]+)+)`/g;
/** A relative markdown link to a doc, minus any anchor. */
const LINK_RE = /\]\((\.{1,2}\/[^)\s#]+\.(?:md|ya?ml))(?:#[^)\s]*)?\)/g;
/** A plugin-root-relative reference, and the path behind it. */
const ROOT_REF_RE = /\$\{CLAUDE_PLUGIN_ROOT\}\/([A-Za-z0-9_./-]+)/g;
/**
 * Loose semver, minus build metadata. Claude accepts a `+N` version, and the
 * dev marketplace uses exactly that for its staged copies (`p:plugins:local`) —
 * but a tracked manifest carrying one is that local counter leaking into what
 * an end-user install pins to.
 */
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-.+)?$/;

export function check(repoRoot: string): Finding[] {
  const pluginsRoot = join(repoRoot, "plugins");
  const plugins = readPlugins(pluginsRoot);
  const dirs = new Set(plugins.map((p) => p.dir));

  const findings: Finding[] = [];
  for (const plugin of plugins) {
    findings.push(...checkManifest(plugin));
    findings.push(...checkManifestMcpServers(plugin));
    findings.push(...checkDependencies(plugin, dirs));
    findings.push(...checkHookScripts(plugin));
    findings.push(...checkSkillScripts(plugin));
    findings.push(...checkPackConfigTier(plugin));
    findings.push(...checkFrontmatterYaml(plugin));
    findings.push(...checkAgentReferences(plugin));
    findings.push(...checkExampleLinks(plugin));
    findings.push(...checkRootRefs(plugin, pluginsRoot));
    findings.push(...checkRetiredVocabulary(plugin));
    findings.push(...checkLandedCitations(plugin));
    findings.push(...checkBareMiseUse(plugin));
  }

  findings.push(...checkDesignAdapters(plugins));
  findings.push(...checkStackAdapters(plugins));
  findings.push(...checkBundleDefaults(plugins, readToolSnapshot(repoRoot)));
  findings.push(...checkVwfIsTechnologyFree(plugins));
  return findings;
}

// ---------------------------------------------------------------------------
// The manifest
// ---------------------------------------------------------------------------

/**
 * The manifest fields the marketplace projection depends on.
 *
 * Deliberately not a schema. `plugin.json` is Claude Code's own format with a
 * published `$schema`, so the editor and the client validate its shape already;
 * reintroducing a zod package to restate that would put the drift back that the
 * cutover removed. What is asserted here is narrower and repo-specific: the four
 * values `scripts/src/marketplace.ts` reads, the name↔directory agreement no
 * schema can see, and the two things the version itself must be — plain semver,
 * and free of a 13 or 17 component.
 */
function checkManifest(plugin: Plugin): Finding[] {
  const findings: Finding[] = [];
  const m = plugin.manifest;
  const at = (message: string) => findings.push({ scope: plugin.dir, message });

  if (typeof m.name !== "string" || m.name === "") {
    at("plugin.json declares no `name`");
  } // The directory is what the marketplace `source` points at and what Claude
  // keys the installed bundle by; the name is what dependency lists and prose
  // use. A disagreement installs a plugin nothing can refer to.
  else if (m.name !== plugin.dir) {
    at(`plugin.json name "${m.name}" != directory "${plugin.dir}"`);
  }

  if (typeof m.version !== "string" || !SEMVER_RE.test(m.version)) {
    at(
      `plugin.json version ${JSON.stringify(m.version)} is not plain semver — it `
        + `is what an end-user install pins to, and a +N build number belongs `
        + `only to the staged dev copy`,
    );
  } // 13 and 17 are never issued, on any version line this repo maintains. Only a
  // whole component counts — `1.130.0` and `113.0.0` are fine. The prerelease
  // suffix `SEMVER_RE` allows comes off first, so `1.0.17-rc.1` is caught too.
  // Reached only when the assertion above passed, so the split is safe.
  else if (
    m.version.replace(/-.*$/, "").split(".").some((n) => n === "13" || n === "17")
  ) {
    at(
      `plugin.json version ${JSON.stringify(m.version)} has a 13 or 17 `
        + `component — those integers are never issued`,
    );
  }

  if (typeof m.description !== "string" || m.description.trim() === "") {
    at(
      "plugin.json declares no `description` — the marketplace entry needs one",
    );
  }

  return findings;
}

/**
 * Every dependency resolves inside this marketplace.
 *
 * Both halves matter and both fail silently. A name that resolves to nothing
 * makes `claude plugin install` fail for the dependent, not for whoever typo'd
 * it; a wrong `marketplace` sends Claude looking in a marketplace the user has
 * very likely never registered, and the install of the *parent* is what breaks.
 */
function checkDependencies(
  plugin: Plugin,
  dirs: ReadonlySet<string>,
): Finding[] {
  const declared = plugin.manifest.dependencies;
  if (!Array.isArray(declared)) {
    return [];
  }

  const findings: Finding[] = [];
  for (const dep of declared as readonly Partial<Dependency>[]) {
    const name = JSON.stringify(dep.name);
    const marketplace = JSON.stringify(dep.marketplace);

    if (dep.marketplace !== MARKETPLACE) {
      findings.push({
        scope: plugin.dir,
        message: `dependency ${name} names marketplace ${marketplace} — every `
          + `dependency in this repo is authored here and resolves from `
          + `"${MARKETPLACE}"`,
      });
      continue;
    }
    if (typeof dep.name !== "string" || !dirs.has(dep.name)) {
      findings.push({
        scope: plugin.dir,
        message: `dependency ${name} is not a plugin in this marketplace`,
      });
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// On disk
// ---------------------------------------------------------------------------

/** Hook scripts must exist and be executable, or the hook dies at run time. */
function checkHookScripts(plugin: Plugin): Finding[] {
  const hooks = plugin.files.find((f) => f.path === "hooks/hooks.json");
  if (hooks === undefined) {
    return [];
  }

  const findings: Finding[] = [];
  const byPath = new Map(plugin.files.map((f) => [f.path, f]));

  let doc: { hooks?: Record<string, unknown> };
  try {
    doc = JSON.parse(readText(hooks.absolute));
  } catch (error) {
    return [{
      scope: plugin.dir,
      message: `hooks/hooks.json is not valid JSON — ${firstLine(error)}`,
    }];
  }

  for (const [event, command] of hookCommands(doc.hooks ?? {})) {
    // Matched rather than assumed: a hook may be an inline shell command with no
    // script at all, and only the ones naming a bundled file have anything to
    // exist.
    for (const path of captures(command, ROOT_REF_RE)) {
      const file = byPath.get(path);
      if (file === undefined) {
        findings.push({
          scope: plugin.dir,
          message: `${event} hook names a missing script: ${path}`,
        });
      } else if (!file.executable) {
        findings.push({
          scope: plugin.dir,
          message: `${event} hook script is not executable: ${path}`,
        });
      }
    }
  }
  return findings;
}

/** The one interpreter a skill's script entry may name. */
const SKILL_SCRIPT_SHEBANG = "#!/usr/bin/env node";
/** A static module specifier: `from "x"`, `import "x"` or `import("x")`. */
const MODULE_SPECIFIER_RE = /\b(?:from\s*|import\s*\(?\s*)["']([^"']+)["']|\brequire\s*\(/g;

/**
 * A skill's node scripts run from the installed plugin with nothing installed
 * beside them.
 *
 * An entry file — directly under `scripts/` — is what a skill tells the
 * session to run, so it is shebanged and executable; a module under
 * `scripts/lib/` is only ever imported, so it needs neither. And no file may
 * reach for a package: the plugin ships no `node_modules`, so a `require(` or
 * a bare specifier other than a `node:` built-in fails at the first run, on
 * the user's machine rather than here.
 */
function checkSkillScripts(plugin: Plugin): Finding[] {
  const findings: Finding[] = [];
  for (
    const path of globSync("skills/*/scripts/**/*.mjs", { cwd: plugin.root })
  ) {
    const absolute = join(plugin.root, path);
    const text = readText(absolute);
    const at = (message: string) => findings.push({ scope: `${plugin.dir}:${path}`, message });

    if (path.split("/").length === 4) {
      if (text.split("\n", 1)[0] !== SKILL_SCRIPT_SHEBANG) {
        at(`skill script entry does not start with ${SKILL_SCRIPT_SHEBANG}`);
      }
      if ((statSync(absolute).mode & 0o111) === 0) {
        at("skill script entry is not executable");
      }
    }
    for (const [, specifier] of text.matchAll(MODULE_SPECIFIER_RE)) {
      if (specifier === undefined) {
        at("calls `require(` — a skill script is ESM with zero dependencies");
      } else if (!/^(?:\.{1,2}\/|\/|node:)/.test(specifier)) {
        at(
          `imports ${JSON.stringify(specifier)} — a skill script ships no `
            + "node_modules, so only `node:` built-ins and relative modules",
        );
      }
    }
  }
  return findings;
}

/** Every `command` in a `hooks.json`, paired with the event declaring it. */
function* hookCommands(
  byEvent: Record<string, unknown>,
): Generator<[string, string]> {
  for (const [event, groups] of Object.entries(byEvent)) {
    for (const group of asArray(groups)) {
      const entries = (group as { hooks?: unknown }).hooks;
      for (const hook of asArray(entries)) {
        const command = (hook as { command?: unknown }).command;
        if (typeof command === "string") {
          yield [event, command];
        }
      }
    }
  }
}

/** Where a landed tree puts the file-based mise task library. */
const PACK_MISE_TASKS = join(".config", "mise", "tasks");
/** Where `/vwf:init` keeps its own landed trees — the hygiene assets. */
const INIT_ASSETS = "skills/init/assets";
/**
 * The only paths an init asset tree may land, relative to the tree: three root
 * files and one directory, `/`-terminated. The two contribution guides are the
 * two-branch and the one-branch variant; init copies the chosen one to the
 * repo as `CONTRIBUTING.md`. init writes the hygiene files and nothing else;
 * every tool config and the issue forms are bootstrap's.
 */
const INIT_ROOT_ALLOWLIST = [
  "CONTRIBUTING.md",
  "CONTRIBUTING-one-branch.md",
  "SECURITY.md",
  "licenses/",
];
/** The retired pack tier of rendered files; now refused. */
const PACK_TEMPLATES = "templates";
/** Where a pack keeps the hook scripts that land in `.claude/hooks/`. */
const PACK_HOOKS = "hooks";
/**
 * What a pack's `hooks/` tier holds that is not a script: `hooks.yaml`, the
 * settings.json fragment that wires them, and any prose beside it.
 */
const PACK_HOOK_METADATA = /\.(?:ya?ml|json|md)$/;

/**
 * The one shebang a shipped task may carry: bootstrap's M51 form, a Python uv
 * script that imports bootstrap's `helpers.py`. One form on purpose: a bash
 * task could source a shell library bootstrap retired, and it would fail only
 * at its first run in the target repo.
 */
const PACK_TASK_SHEBANG = "#!/usr/bin/env -S uv run --script";

/**
 * The interpreters a shipped hook script may name.
 *
 * A narrower set than a task's, and deliberately so: a hook is wired into
 * settings.json as a bare path, so the host execs it and only a shell it can
 * find on `PATH` will do. `sh` is on the list because a hook that means to be
 * portable says so here — `shellcheck` reads the same line to pick its dialect,
 * so a POSIX hook declaring `bash` would be checked as bash and its bashisms
 * would ship.
 */
const PACK_HOOK_SHEBANGS = new Set([
  "#!/usr/bin/env bash",
  "#!/usr/bin/env sh",
]);

/**
 * The files a pack may ship at the top of its `config/` tier.
 *
 * The tier mirrors the target repo's root, and the repo doctrine puts every
 * tool's configuration under `.config/`. What is left at the root is the short
 * list of files a tool or a host *cannot* be told to look elsewhere for, plus
 * the readme. Anything else arriving here is a pack quietly widening the root
 * of every repo it materializes into.
 *
 * This is the **landable** tier of the doctrine's root allowlist
 * (`stackgen/assets/output-tree.md`). The files bootstrap, init and vwf write
 * there — the ignore files, `CONTRIBUTING.md`, `CLAUDE.md` and
 * the rest — are deliberately absent: they may sit at a shaped root, and no
 * pack may land them.
 */
const PACK_CONFIG_ROOT_FILES = new Set([
  "eslint.config.mjs",
  "readme.md",
  // wrangler discovers its config only at the repo root, so a `static-hosting`
  // pack shipping a deploy target has nowhere else to put it.
  "wrangler.jsonc",
]);

/**
 * The directories a pack may ship at the top of its `config/` tier.
 *
 * `.config/` is where the doctrine puts everything a tool can be pointed at,
 * and a `_`-prefixed directory is materializer staging. `.github/` is the third
 * because a forge reads it only from there — but a *workflow* file inside it is
 * refused by {@link PACK_CONFIG_FORGE_FENCE}: a pack states which task CI runs
 * and never writes the workflow.
 */
const PACK_CONFIG_ROOT_DIRS = new Set([
  ".config",
  ".github",
]);

/**
 * The only folders under `.config/` a pack's `config/` tier may ship into,
 * `/`-terminated: a task of the pinned project. The toolchain — tool pins,
 * gates, gate configs, generic tasks, test tasks, hooks — is bootstrap's, so
 * any other `.config/` path is a pack shipping what bootstrap owns. The list
 * names no bootstrap tool, so it does not drift when bootstrap changes.
 */
const PACK_CONFIG_DOTCONFIG_ALLOWLIST = [
  ".config/mise/tasks/p/_project/",
];

/**
 * Where a test task would sit. Refused with its own message: a test task is a
 * part of a bootstrap tool, never a pack's payload.
 */
const PACK_CONFIG_TEST_TASKS = ".config/mise/tasks/test/";

/**
 * The one path inside an allowlisted root directory a pack may not ship.
 *
 * `.github/workflows/` is the forge's CI surface, and the charter fence is that
 * a pack contributes the task vocabulary a workflow calls, never the workflow
 * itself — a payload that writes one takes over a file the repo's own release
 * model owns.
 */
const PACK_CONFIG_FORGE_FENCE = join(".github", "workflows");

/**
 * What a stackgen pack ships to run in a target repo must be materializable
 * as-is.
 *
 * Seven assertions, all of them about a file whose failure mode in the target
 * repo is silence rather than an error:
 *
 * - a task file lands **executable** — `.config/mise/tasks/**` is a *file-based*
 *   task library, so one arriving 644 fails as an unknown task rather than as a
 *   permission error, which reads as a pack that never shipped it;
 * - and is a **Python uv script** in bootstrap's M51 form — named `<name>.py`
 *   and starting with {@link PACK_TASK_SHEBANG}: mise executes the file
 *   directly, so a missing shebang is an exec-format error at the first
 *   `mise run`, and a bash task could source a shell library bootstrap retired;
 * - a **hook script** lands executable and shebanged too, on the same reasoning
 *   from the other end: the materializer copies `hooks/*.sh` to
 *   `.claude/hooks/` and wires it into settings.json as a bare path, so the
 *   host execs the file — and a hook fault is the quietest fault there is,
 *   because nothing downstream of it ever reports that it did not run;
 * - the `config/` tier's **root stays allowlisted**, because everything else
 *   belongs under `.config/` and nothing else looks at what a pack puts beside
 *   it — and inside the one forge directory the list admits, a **workflow file
 *   is refused**: a pack states which task CI runs and never writes the
 *   workflow;
 * - under `.config/`, the tier is an **allowlist** — a task of the pinned
 *   project ({@link PACK_CONFIG_DOTCONFIG_ALLOWLIST}); the toolchain, test
 *   tasks included, is bootstrap's, so any other path is a second copy of a
 *   bootstrap file, and a pack `templates/` tier is refused outright;
 * - a **tool entry** under `tools/` ships no `config/` tier at all, and its
 *   hook scripts are held to the pack's rule;
 * - the retired keys are refused in a `pack.yaml` and a `tool.yaml`
 *   (`packFactFaults`).
 *
 * Each `/vwf:init` asset tree is walked as a landed tree too, and lands only
 * its hygiene allowlist.
 *
 * The walk is its own rather than `plugin.files`: most of these paths run
 * through `.config/`, and the reader's glob does not descend into a dot
 * segment, so the whole tier is invisible there.
 */
function checkPackConfigTier(plugin: Plugin): Finding[] {
  const findings: Finding[] = [];
  const at = (message: string) => findings.push({ scope: plugin.dir, message });
  const path = (absolute: string) => relative(plugin.root, absolute);

  const landedTree = (
    tree: string,
    label: string,
    rootFiles: ReadonlySet<string> | null,
  ) => {
    for (const absolute of filesUnder(join(tree, PACK_MISE_TASKS))) {
      if ((statSync(absolute).mode & 0o111) === 0) {
        at(`mise task file is not executable: ${path(absolute)}`);
      }
      if (!absolute.endsWith(".py")) {
        at(
          `mise task file is not named <name>.py — a task is a Python uv `
            + `script in bootstrap's M51 form: ${path(absolute)}`,
        );
      }
      const shebang = readText(absolute).split("\n", 1)[0] ?? "";
      if (shebang !== PACK_TASK_SHEBANG) {
        at(
          `mise task file does not start with ${PACK_TASK_SHEBANG}: `
            + `${path(absolute)}`,
        );
      }
    }

    if (existsSync(tree) && rootFiles !== null) {
      for (const entry of readdirSync(tree, { withFileTypes: true })) {
        const allowed = entry.isDirectory()
          ? PACK_CONFIG_ROOT_DIRS.has(entry.name) || entry.name.startsWith("_")
          : rootFiles.has(entry.name);
        if (!allowed) {
          at(
            `${label} holds an unallowlisted root entry — everything `
              + `else belongs under .config/: ${path(join(tree, entry.name))}`,
          );
        }
      }
    }

    for (const absolute of filesUnder(join(tree, PACK_CONFIG_FORGE_FENCE))) {
      at(
        `${label} ships a CI workflow — a pack states which task CI `
          + `runs and never writes the workflow: ${path(absolute)}`,
      );
    }
  };

  // init picks one licence from its tree, so its root holds more than lands.
  for (const tree of assetTrees(plugin, INIT_ASSETS)) {
    const landed = join(plugin.root, tree);
    landedTree(landed, "init asset tree", null);
    for (const absolute of filesUnder(landed)) {
      const rel = relative(landed, absolute).split(sep).join("/");
      const allowed = INIT_ROOT_ALLOWLIST.some((entry) => entry.endsWith("/") ? rel.startsWith(entry) : rel === entry);
      if (!allowed) {
        at(
          `init asset tree lands a file outside its allowlist — only `
            + `${INIT_ROOT_ALLOWLIST.join(", ")}: ${path(absolute)}`,
        );
      }
    }
  }

  const hookScripts = (entry: string) => {
    for (const absolute of filesUnder(join(plugin.root, entry, PACK_HOOKS))) {
      if (PACK_HOOK_METADATA.test(absolute)) {
        continue;
      }
      if ((statSync(absolute).mode & 0o111) === 0) {
        at(`hook script is not executable: ${path(absolute)}`);
      }
      const shebang = readText(absolute).split("\n", 1)[0] ?? "";
      if (!PACK_HOOK_SHEBANGS.has(shebang)) {
        at(
          `hook script does not start with one of `
            + `${[...PACK_HOOK_SHEBANGS].join(", ")}: ${path(absolute)}`,
        );
      }
    }
  };

  const manifestFaults = (manifest: string, label: string) => {
    if (!existsSync(manifest)) {
      return;
    }
    let document: unknown;
    try {
      document = parseYaml(readText(manifest));
    } catch (error) {
      at(
        `${path(manifest)}: ${label} is not valid YAML — ${firstLine(error)}`,
      );
      return;
    }
    for (const message of packFactFaults(document)) {
      at(`${path(manifest)}: ${message}`);
    }
  };

  // A tool entry lands knowledge only: its tasks and configs are bootstrap's.
  for (const entry of globSync("tools/*", { cwd: plugin.root })) {
    hookScripts(entry);
    const config = join(plugin.root, entry, "config");
    if (existsSync(config)) {
      at(
        `tool entry ships a config/ tier — a tool entry lands knowledge only; `
          + `its tool's tasks and configs are bootstrap's: ${path(config)}`,
      );
    }
    manifestFaults(join(plugin.root, entry, "tool.yaml"), "tool.yaml");
  }
  for (const entry of globSync("design-tools/*", { cwd: plugin.root })) {
    manifestFaults(join(plugin.root, entry, "tool.yaml"), "tool.yaml");
  }

  const packs = globSync("stacks/*/*", { cwd: plugin.root });
  for (const pack of packs) {
    hookScripts(pack);

    const config = join(plugin.root, pack, "config");
    landedTree(config, "pack config/ tier", PACK_CONFIG_ROOT_FILES);
    // Under `.config/`, a pack ships a project task and nothing else: the
    // toolchain, test tasks included, is bootstrap's.
    for (const absolute of filesUnder(join(config, ".config"))) {
      const rel = relative(config, absolute).split(sep).join("/");
      if (rel.startsWith(PACK_CONFIG_TEST_TASKS)) {
        at(
          `pack config/ tier ships ${rel} — a test task is a part of `
            + `bootstrap's tool, never a pack's: ${path(absolute)}`,
        );
        continue;
      }
      if (
        !PACK_CONFIG_DOTCONFIG_ALLOWLIST.some((entry) => rel.startsWith(entry))
      ) {
        at(
          `pack config/ tier ships ${rel} — under .config/ a pack ships only `
            + `${PACK_CONFIG_DOTCONFIG_ALLOWLIST.join(", ")}; the toolchain `
            + `is bootstrap's: ${path(absolute)}`,
        );
      }
    }
    // The tier of rendered files is retired with the key that fed it.
    const templates = join(plugin.root, pack, PACK_TEMPLATES);
    if (existsSync(templates)) {
      at(
        `pack ships a templates/ tier — retired: a pack's tool pins and `
          + `environment values are bootstrap's: ${path(templates)}`,
      );
    }

    manifestFaults(join(plugin.root, pack, "pack.yaml"), "pack.yaml");
  }
  return findings;
}

/**
 * The keys a `pack.yaml` or a `tool.yaml` may no longer carry.
 *
 * A key in {@link RETIRED_PACK_KEYS} is refused — nothing reads one any more,
 * so a manifest still carrying one is asking for lines and values that never
 * land.
 */
function packFactFaults(document: unknown): string[] {
  if (!isPlainObject(document)) {
    return [];
  }
  const faults: string[] = [];
  for (const [key, remedy] of RETIRED_PACK_KEYS) {
    if (document[key] !== undefined) {
      faults.push(`\`${key}:\` is retired — ${remedy}`);
    }
  }
  return faults;
}

/** The pack.yaml and tool.yaml keys nothing reads any more, and what replaced each. */
const RETIRED_PACK_KEYS: ReadonlyMap<string, string> = new Map([
  ["tool-config", "a pack's toolchain is bootstrap's, chosen from a clone"],
  [
    "machine_env",
    "a machine value is found by bootstrap's task, or set in conf.d/zz-repo",
  ],
  [
    "values",
    "a machine value is found by bootstrap's task, or set in conf.d/zz-repo",
  ],
  ["conditional", "no pack used it; every config/ path lands"],
  [
    "user_mcp_servers",
    "a pack names a server it needs in a `## MCP servers` section of its "
    + "conventions.md, and the user installs it",
  ],
  [
    "languages",
    "a language's facts are its bootstrap tool's, which a bundle names under "
    + "`tools:`",
  ],
  ["lsp_servers", "vwf-tools takes its LSP entries from `bootstrap lsp --json`"],
  [
    "package_manager",
    "the package manager is a bootstrap tool a bundle names under `tools:`",
  ],
  ["lockfile", "the lockfile is the package manager's bootstrap tool's"],
  ["harness", "the harness tasks are bootstrap's"],
]);

/** Every landed tree directly under `assets`, plugin-relative. */
function assetTrees(plugin: Plugin, assets: string): string[] {
  return globSync(`${assets}/*`, { cwd: plugin.root })
    .filter((tree) => statSync(join(plugin.root, tree)).isDirectory());
}

/** A JSON object — not an array, not `null`. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Every regular file under a directory, recursively; none when it is absent. */
function* filesUnder(dir: string): Generator<string> {
  if (!existsSync(dir)) {
    return;
  }
  const entries = readdirSync(dir, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile()) {
      yield join(entry.parentPath, entry.name);
    }
  }
}

/**
 * Frontmatter must parse under a *strict* YAML parser.
 *
 * A lenient host accepting it proves nothing: a colon-space inside a folded
 * plain scalar shipped for months because Claude tolerated it, while a strict
 * host dropped the whole skill with no error at all. Nothing normalises the
 * block on its way to disk any more — it *is* the authored bytes — so this is
 * the only reader that ever holds it to the spec.
 *
 * A pack's skills and agents are held to it too, and they are the larger half:
 * they outnumber the plugin's own, they are the documents that actually land in
 * a user's repo — where the host reading them is not this one — and until this
 * widened not one of them had ever been parsed. So are the skills of a tool
 * entry under `tools/` and of `design-tools/`, which land the same way. A
 * pack's `rules/*.md` is left out: frontmatter there is optional, so absence
 * is not a fault.
 */
function checkFrontmatterYaml(plugin: Plugin): Finding[] {
  const findings: Finding[] = [];

  for (const path of frontmatteredDocs(plugin)) {
    const raw = frontmatterBlock(readText(join(plugin.root, path)));
    if (raw === null) {
      findings.push({
        scope: plugin.dir,
        message: `${path}: no YAML frontmatter — the host drops the whole `
          + `document, silently`,
      });
      continue;
    }
    try {
      parseYaml(raw);
    } catch (error) {
      findings.push({
        scope: plugin.dir,
        message: `${path}: frontmatter is not valid YAML — ${firstLine(error)}`,
      });
    }
  }
  return findings;
}

/**
 * A pack's skills and agents, a tool entry's skills and a design tool's
 * skills, which the reader's plugin-root globs miss.
 */
const PACK_SKILL_RE = /^stacks\/[^/]+\/[^/]+\/skills\/[^/]+\/SKILL\.md$/;
const PACK_AGENT_RE = /^stacks\/[^/]+\/[^/]+\/agents\/[^/]+\.md$/;
const TOOL_SKILL_RE = /^tools\/[^/]+\/skills\/[^/]+\/SKILL\.md$/;
const DESIGN_TOOL_SKILL_RE = /^design-tools\/(?:[^/]+\/)?skills\/[^/]+\/SKILL\.md$/;
const LANDED_DOC_RES = [
  PACK_SKILL_RE,
  PACK_AGENT_RE,
  TOOL_SKILL_RE,
  DESIGN_TOOL_SKILL_RE,
];

/** Every document in a plugin whose frontmatter a host parses. */
function frontmatteredDocs(plugin: Plugin): string[] {
  const packs = plugin
    .files
    .map((f) => f.path)
    .filter((path) => LANDED_DOC_RES.some((re) => re.test(path)));
  return [...plugin.skills, ...plugin.agents, ...packs];
}

/** Relative links inside the worked example bundle must resolve. */
function checkExampleLinks(plugin: Plugin): Finding[] {
  const findings: Finding[] = [];

  for (const file of plugin.files) {
    if (!file.path.includes("assets/examples/") || !file.path.endsWith(".md")) {
      continue;
    }
    for (const rel of captures(readText(file.absolute), LINK_RE)) {
      if (!existsSync(join(file.absolute, "..", rel))) {
        findings.push({
          scope: plugin.dir,
          message: `${file.path}: unresolved link ${rel}`,
        });
      }
    }
  }
  return findings;
}

/**
 * Every `${CLAUDE_PLUGIN_ROOT}` reference names something that exists.
 *
 * Resolved for real, against the plugin that wrote it — which is what the
 * predecessor could not do. With four render trees to satisfy, the old check
 * matched a reference against the *tail* of every emitted path across every
 * plugin, so `${CLAUDE_PLUGIN_ROOT}/assets/x.md` in plugin A passed on the
 * strength of `plugins/B/assets/x.md`. One tree means one unambiguous
 * resolution, and a real path is the only thing Claude expands this to.
 *
 * Directories resolve: half the corpus points at a tree and tells the reader to
 * pick the entry matching their case. `../<plugin>/` also resolves — Claude
 * installs every plugin as a sibling, so a relative hop between them is stable —
 * but it may not climb past `plugins/`, since nothing above it is installed.
 *
 * A landed pack file is skipped: it may not carry the token at all, resolvable
 * or not, and {@link checkLandedCitations} owns that — so a bad reference there
 * is one finding rather than two.
 */
function checkRootRefs(plugin: Plugin, pluginsRoot: string): Finding[] {
  const findings: Finding[] = [];

  for (const file of plugin.files) {
    if (isLandedPath(file.path)) {
      continue;
    }
    for (const ref of captures(readText(file.absolute), ROOT_REF_RE)) {
      const target = resolveRootRef(plugin.root, ref);
      if (outside(pluginsRoot, target)) {
        findings.push({
          scope: `${plugin.dir}:${file.path}`,
          message: `reference to ${ref} climbs out of plugins/ — only sibling `
            + `plugins are installed alongside this one`,
        });
      } else if (!existsSync(target)) {
        findings.push({
          scope: `${plugin.dir}:${file.path}`,
          message: `reference to ${ref} resolves to nothing (${relative(pluginsRoot, target)})`,
        });
      }
    }
  }
  return findings;
}

/** `${CLAUDE_PLUGIN_ROOT}/<ref>` as an absolute path. Exported for the tests. */
export function resolveRootRef(pluginRoot: string, ref: string): string {
  return resolve(pluginRoot, ref.replace(/\/+$/, ""));
}

function outside(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel === "" || rel.startsWith("..") || isAbsolute(rel);
}

// ---------------------------------------------------------------------------
// Landed pack files
// ---------------------------------------------------------------------------

/**
 * The tiers of a pack that are copied into a target repo, verbatim.
 *
 * A pack is materialized, never referenced in place: `skills/`, `agents/`,
 * `rules/`, `hooks/` and `config/` are copied byte-for-byte, a pack's
 * `conventions.md` — like a bundle's body — lands as the body of
 * `.claude/stackgen/templates/<slug>.md`, and the materializer's only mutation
 * is the `p/_project/` -> `p/<id>/` rename. Nothing else is rewritten. A tool
 * entry under `tools/` lands the same tiers and its `conventions.md`, and every
 * file under `design-tools/` but a `tool.yaml` installs into `vwf-tools`.
 */
const LANDED_TIERS = [
  "skills",
  "agents",
  "rules",
  "hooks",
  "config",
];

/** The literal token, matched for its own sake rather than for its path. */
const LANDED_TOKEN_RE = /\$\{CLAUDE_PLUGIN_ROOT\}/g;
/**
 * A bare reference into the plugin's `assets/` tree.
 *
 * The lookbehind is load-bearing twice over, and the `-` in it is not
 * decoration: it keeps `${CLAUDE_PLUGIN_ROOT}/assets/x.md` from being counted a
 * second time here, and it keeps a word merely ending in `assets` —
 * `pnpm-assets/x.md` — out, which without the hyphen it does not.
 */
const LANDED_ASSET_RE = /(?<![\w./-])(assets\/[A-Za-z0-9_./-]+\.(?:md|ya?ml))/g;
/** A relative path that climbs. Where it lands is decided by resolving it. */
const LANDED_CLIMB_RE = /(?<!\w)((?:\.\.\/)+[A-Za-z0-9_./-]+)/g;

/** A landed file, by its plugin-relative path and where it is on disk. */
interface LandedFile {
  readonly path: string;
  readonly absolute: string;
}

/**
 * A landed pack file may not cite anything by a path only the plugin has.
 *
 * A pack's whole point is that its output works for every collaborator on a
 * repo where **no plugin is installed** (`assets/output-tree.md`), and the
 * materializer copies these tiers without rewriting a word. Inside the plugin
 * every one of these citations resolves, so rule 6 is silent about all of them;
 * after landing not one of them does, and nothing reports it — the reader is
 * simply sent to a path that is not there. That is the failure this rule exists
 * for, and it is why rule 6 now skips the same files: one bad reference is one
 * finding, from the rule that knows what the file is for.
 *
 * Four forms, matched separately because they fail differently and are fixed
 * differently:
 *
 * - **the token** `${CLAUDE_PLUGIN_ROOT}`, anywhere and even without a path,
 *   because outside a plugin the host expands it to nothing at all. Checked in
 *   every landed file, not just prose: a shell task or a config fragment can
 *   spell it as readily as a skill;
 * - **a bare `assets/…`** path, which reads as repo-relative in the target and
 *   resolves to nothing there;
 * - **a `../` chain** that leaves the directory the file lands in. A pack's
 *   skills land as sibling directories in `.claude/skills/`, so a link within
 *   a skill's own `references/`, and a link across to another skill of the
 *   same pack, both still resolve — but only a `skills/` file has a tree to
 *   move within. Every other landed `.md` — an agent, a rule, a
 *   `conventions.md`, a bundle body — lands as one file with nothing above
 *   it, so any climb at all is a break;
 * - **a path into another pack**, `<type>/<slug>/<segment…>`, since a sibling
 *   pack is only materialized when the composition also picked it, and even
 *   then it lands under its own template name rather than at that path. A bare
 *   `<type>/<slug>` (or `<type>/<slug>@<version>`) is the lockfile's and a
 *   bundle's identifier vocabulary and is never refused — only a trailing
 *   segment makes it a path.
 *
 * Forms (b)–(d) hold for `.md` files only, and after fenced blocks are blanked:
 * a shell script under `config/` legitimately points at files that land beside
 * it, and a fence is a worked example — the `extends` samples in the `tsconfig`
 * pack's skill show a real relative path a *target* repo will hold. The
 * blanking preserves line count, because the finding's whole value is the line
 * it names: the links from the `flutter-ios` skill's `references/standards.md`
 * across to the `flutter` skill beside it are legitimate and stay unflagged, so
 * an author sent to the wrong line learns nothing.
 *
 * What replaces a citation is in the message, and it is never another path:
 * name the asset by role ("stackgen's secrets contract"), or state the rule it
 * carries inline.
 */
function checkLandedCitations(plugin: Plugin): Finding[] {
  const findings: Finding[] = [];
  const packPath = packPathPattern(stackTypes(plugin));

  for (const file of landedFiles(plugin)) {
    const markdown = file.path.endsWith(".md");
    const text = readText(file.absolute);
    const lines = (markdown ? blankFences(text) : text).split("\n");
    const landingRoot = landingRootOf(file.path);

    for (const [index, line] of lines.entries()) {
      const at = (message: string) =>
        findings.push({
          scope: `${plugin.dir}:${file.path}:${index + 1}`,
          message,
        });

      for (const _ of line.matchAll(LANDED_TOKEN_RE)) {
        at(
          "spells `${CLAUDE_PLUGIN_ROOT}` in a file that is copied into a "
            + "target repo, where the token expands to nothing — name what it "
            + "pointed at by role, or state the rule it carries inline",
        );
      }
      if (!markdown) {
        continue;
      }

      for (const [, ref] of line.matchAll(LANDED_ASSET_RE)) {
        at(
          `cites \`${ref}\`, a path that exists only inside this plugin — this `
            + `file lands in a repo with no plugin installed, so name the asset `
            + `by role or state its rule inline`,
        );
      }

      for (const [, ref] of line.matchAll(LANDED_CLIMB_RE)) {
        if (ref !== undefined && climbEscapes(plugin, file, landingRoot, ref)) {
          at(
            `cites \`${ref}\`, which climbs out of what this file lands as — `
              + `nothing sits above it in the target repo, so state what it `
              + `needs inline`,
          );
        }
      }

      if (packPath === null) {
        continue;
      }
      for (const [, component] of line.matchAll(packPath)) {
        at(
          `cites a path inside the \`${component}\` pack — a pack is copied, `
            + `never referenced in place, so say "the \`${component}\` `
            + `component's conventions, in this composition's template"`,
        );
      }
    }
  }
  return findings;
}

/** Is this plugin-relative path one of the files a pack lands? */
function isLandedPath(path: string): boolean {
  if (path.startsWith(`${INIT_ASSETS}/`)) {
    return true;
  }
  const parts = path.split("/");
  if (parts[0] === "tools") {
    // tools/<slug>/conventions.md, or a file under one of its landed tiers.
    const [, slug, tier] = parts;
    if (slug === undefined || tier === undefined) {
      return false;
    }
    return parts.length === 3
      ? tier === "conventions.md"
      : LANDED_TIERS.includes(tier);
  }
  if (parts[0] === "design-tools") {
    // Everything installs into vwf-tools but a tool's own manifest.
    return parts.length > 2 && parts[parts.length - 1] !== "tool.yaml";
  }
  const [stacks, type, slug, tier] = parts;
  if (stacks !== "stacks" || type === undefined || slug === undefined) {
    return false;
  }
  if (type === "bundles") {
    return parts.length === 3 && slug.endsWith(".md");
  }
  if (parts.length === 4) {
    return tier === "conventions.md";
  }
  return parts.length > 4 && tier !== undefined && LANDED_TIERS.includes(tier);
}

/**
 * Every landed file of every pack, walked rather than filtered.
 *
 * `plugin.files` is one glob and a glob does not descend into a dot segment, so
 * most of the `config/` tier is invisible there — the same reason
 * {@link checkPackConfigTier} walks its own way.
 */
function* landedFiles(plugin: Plugin): Generator<LandedFile> {
  for (const tree of assetTrees(plugin, INIT_ASSETS)) {
    for (const found of filesUnder(join(plugin.root, tree))) {
      yield { path: relative(plugin.root, found), absolute: found };
    }
  }
  for (const tree of ["tools", "design-tools"]) {
    for (const found of filesUnder(join(plugin.root, tree))) {
      const path = relative(plugin.root, found).split(sep).join("/");
      if (isLandedPath(path)) {
        yield { path, absolute: found };
      }
    }
  }
  for (const pack of globSync("stacks/*/*", { cwd: plugin.root })) {
    const absolute = join(plugin.root, pack);
    if (pack.startsWith("stacks/bundles/")) {
      if (isLandedPath(pack)) {
        yield { path: pack, absolute };
      }
      continue;
    }
    for (const tier of LANDED_TIERS) {
      for (const found of filesUnder(join(absolute, tier))) {
        yield { path: relative(plugin.root, found), absolute: found };
      }
    }
    const conventions = join(absolute, "conventions.md");
    if (existsSync(conventions)) {
      yield { path: `${pack}/conventions.md`, absolute: conventions };
    }
  }
}

/**
 * The retired pack types: the tool packs moved to `tools/`, and the design
 * tools and the addon left the stacks tree. None is a pack type any more,
 * even where a directory of that name is left behind.
 */
const RETIRED_STACK_TYPES = new Set([
  "language",
  "package-manager",
  "toolchain-gate",
  "design-tool",
  "addon",
]);

/**
 * The pack types, read from the tree at check time.
 *
 * A new type directory therefore extends the cross-pack form without an edit
 * here — which is what keeps this rule from being one `mkdir` behind the
 * taxonomy it polices.
 */
function stackTypes(plugin: Plugin): string[] {
  return globSync("stacks/*", { cwd: plugin.root })
    .filter((path) =>
      path !== "stacks/bundles"
      && statSync(join(plugin.root, path)).isDirectory()
    )
    .map((path) => path.slice("stacks/".length))
    .filter((type) => !RETIRED_STACK_TYPES.has(type));
}

/** `<type>/<slug>/<segment…>`, or null when the plugin ships no packs. */
function packPathPattern(types: readonly string[]): RegExp | null {
  if (types.length === 0) {
    return null;
  }
  const alternation = types
    .map((type) => type.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  return new RegExp(
    `(?<![\\w./-])((?:${alternation})/[a-z0-9-]+)/[A-Za-z0-9_]`,
    "g",
  );
}

/**
 * Fenced code blocks, blanked to their own line count.
 *
 * Unlike {@link stripFences} this keeps the lines: a finding whose whole value
 * is the line it names cannot afford to renumber the file under it.
 */
function blankFences(body: string): string {
  return body.replace(
    /^```[\s\S]*?^```/gm,
    (block) => "\n".repeat((block.match(/\n/g) ?? []).length),
  );
}

/**
 * The tree a `../` may move within, mirrored from where the file lands.
 *
 * A pack's `skills/` becomes `.claude/skills/`, so every skill of one pack
 * keeps its neighbours: the whole tier is the boundary, not one skill's own
 * directory. Everything else lands flattened — an agent and a rule become one
 * file each under `.claude/`, a `conventions.md` and a bundle body one file
 * each under `.claude/stackgen/templates/` — so there is no tree to move
 * within and this is null.
 */
function landingRootOf(path: string): string | null {
  const parts = path.split("/");
  // An init asset tree lands whole as the repo root.
  if (path.startsWith(`${INIT_ASSETS}/`)) {
    return parts.slice(0, 4).join("/");
  }
  // A tool entry's skills land as sibling directories, like a pack's.
  if (parts[0] === "tools") {
    return parts[2] === "skills" && parts.length > 4
      ? parts.slice(0, 3).join("/")
      : null;
  }
  // design-tools/skills/<role>/… and design-tools/<tool>/skills/<skill>/…
  // land as skill directories in vwf-tools; a tool's reference lands inside
  // another skill's folder, so it has no tree of its own to climb within.
  if (parts[0] === "design-tools") {
    if (parts[1] === "skills" && parts.length > 3) {
      return parts.slice(0, 2).join("/");
    }
    return parts[2] === "skills" && parts.length > 4
      ? parts.slice(0, 3).join("/")
      : null;
  }
  return parts[3] === "skills" && parts.length > 5
    ? parts.slice(0, 4).join("/")
    : null;
}

/** Does this `../` chain leave the tree the file lands in? */
function climbEscapes(
  plugin: Plugin,
  file: LandedFile,
  landingRoot: string | null,
  ref: string,
): boolean {
  if (landingRoot === null) {
    // An agent, a rule, a conventions.md or a bundle body lands as one file.
    // There is no `..`.
    return true;
  }
  const target = resolve(join(file.absolute, ".."), ref);
  const rel = relative(join(plugin.root, landingRoot), target);
  return rel.startsWith("..") || isAbsolute(rel);
}

// ---------------------------------------------------------------------------
// Cross-references
// ---------------------------------------------------------------------------

/**
 * Agent cross-references, both directions.
 *
 * Agent names are role-suffixed (`-coder`, `-reviewer`, `-writer`), and the
 * suffix set is derived from the plugin's own `agents/` dir — so any role-shaped
 * token in its prose must name a real agent. The orphan direction covers what
 * the forward one cannot: a rename that takes the last holder of a suffix with
 * it leaves the new name referenced by nothing.
 */
function checkAgentReferences(plugin: Plugin): Finding[] {
  if (plugin.agents.length === 0) {
    return [];
  }

  const declared = new Set(plugin.agents.map(agentName));
  const roles = new Set([...declared].map(roleOf));
  const tokens = new Set(
    proseOf(plugin).flatMap((t) => [...captures(t, TOKEN_RE)]),
  );

  const findings: Finding[] = [];
  for (const token of [...tokens].sort()) {
    if (roles.has(roleOf(token)) && !declared.has(token)) {
      findings.push({
        scope: plugin.dir,
        message: `reference \`${token}\` names no agent under agents/`,
      });
    }
  }
  for (const orphan of [...declared].sort()) {
    if (!tokens.has(orphan)) {
      findings.push({
        scope: plugin.dir,
        message: `agent "${orphan}" is referenced by no skill or asset`,
      });
    }
  }
  return findings;
}

/** The three role skills vwf's design adapter delegates to, by fixed name. */
const DESIGN_ROLES = [
  "design-import-screens",
  "design-import-design-system",
  "design-import-conversations",
] as const;

/**
 * The design-adapter contract, on the materialized side.
 *
 * vwf calls three fixed skill names, which in turn delegate to three more fixed
 * names — the generic role skills under `design-tools/skills/`, which install
 * into `vwf-tools` and read the named project's tool reference. Every way of
 * getting that second hop wrong fails silently. A missing skill imports
 * nothing and reports no error; a skill carrying `disable-model-invocation: true`
 * is removed from the model's context altogether, so it cannot be invoked
 * programmatically and the import returns an empty payload that reads exactly
 * like a design nobody authored. And a tool folder missing one role's
 * reference leaves that role skill nothing to follow for that tool. Static
 * checking is the only place any of these is catchable.
 *
 * So a plugin shipping a `design-tools/` tree ships the three role skills, each
 * at the explicit `disable-model-invocation: false` — asserting the literal
 * absence of `true` would also pass a file that says nothing — and every
 * `design-tools/<tool>/` folder carries `tool.yaml`, `conventions.md` and one
 * `references/<role>.md` per role. Tools are discovered from the file list, so
 * adding one extends the rule without touching it.
 */
function checkDesignAdapters(plugins: readonly Plugin[]): Finding[] {
  const findings: Finding[] = [];

  for (const plugin of plugins) {
    const paths = new Set(plugin.files.map((file) => file.path));
    const tree = [...paths].filter((path) => path.startsWith("design-tools/"));
    if (tree.length === 0) {
      continue;
    }

    for (const role of DESIGN_ROLES) {
      const wanted = `design-tools/skills/${role}/SKILL.md`;
      const file = plugin.files.find((entry) => entry.path === wanted);
      if (file === undefined) {
        findings.push({
          scope: `${plugin.dir}:design-tools`,
          message: `design-tools is missing its "${role}" skill — vwf delegates `
            + `to that exact name, and a missing one is silently unavailable `
            + `rather than a smaller feature`,
        });
        continue;
      }
      const front = frontmatterBlock(readText(file.absolute)) ?? "";
      if (!/^disable-model-invocation:\s*false\s*$/m.test(front)) {
        findings.push({
          scope: `${plugin.dir}:design-tools`,
          message: `${role} is not \`disable-model-invocation: false\` — vwf `
            + `delegates to it by name, and a skill the model cannot invoke `
            + `returns an empty payload rather than an error, which is `
            + `indistinguishable from a design nobody authored`,
        });
      }
    }

    const tools = [
      ...new Set(
        tree
          .map((path) => /^design-tools\/([^/]+)\//.exec(path)?.[1])
          .filter((tool): tool is string => tool !== undefined && tool !== "skills"),
      ),
    ]
      .sort();
    for (const tool of tools) {
      const wanted = [
        "tool.yaml",
        "conventions.md",
        ...DESIGN_ROLES.map((role) => `references/${role}.md`),
      ];
      for (const file of wanted) {
        if (!paths.has(`design-tools/${tool}/${file}`)) {
          findings.push({
            scope: `${plugin.dir}:design-tools/${tool}`,
            message: `design tool is missing its ${file} — a role skill `
              + `follows the named tool's reference, and a tool without one `
              + `is silently unavailable for that role`,
          });
        }
      }
    }
  }
  return findings;
}

/**
 * The vwf stack-adapter contract.
 *
 * The same failure as the design adapter, on the other constructed name. vwf
 * reaches a stack plugin at `<plugin>-stack-menu` and `<plugin>-stack-template`
 * and never at anything it read from config, so a skill the model cannot invoke
 * does not error — `architecture` gets an empty menu, which is
 * indistinguishable from a plugin that genuinely offers nothing. The stack
 * menu is closed, so an empty one silently removes every option that plugin
 * was the only source of.
 *
 * Both keys are asserted, and they say different things. The explicit
 * `disable-model-invocation: false` rather than the mere absence of `true`,
 * because absence is not a claim — a file that never mentions the key would
 * pass a ban on `true` while saying nothing about the state vwf depends on.
 * And `user-invocable: false`, because an adapter skill is vwf's to call, not
 * a user's to type: it answers in a payload shape only vwf reads, so offering
 * it in the `/` menu spends a slot on a skill no user has a use for.
 *
 * It is checked in **both directions**, for the same reason the agent
 * cross-reference rule is. The keyword is what selects a plugin into this rule,
 * so a diff that drops the keyword also turns the rule off — silently, and
 * while leaving the half-built adapter in place. Since the Wave E retirement
 * exactly one plugin carries the keyword, which makes that one edit enough to
 * disable the rule outright. So the inverse also holds: a plugin shipping
 * either adapter skill must claim the keyword. Only deleting the keyword *and*
 * both skills clears the rule, and that is a deliberate, visible retirement of
 * the adapter rather than an accident.
 */
const STACK_ADAPTER_KINDS = ["stack-menu", "stack-template"] as const;

function checkStackAdapters(plugins: readonly Plugin[]): Finding[] {
  const findings: Finding[] = [];

  for (const plugin of plugins) {
    const skills = new Map(
      plugin.skills.map((path) => [skillName(path), path] as const),
    );
    const keywords = plugin.manifest.keywords;
    if (!Array.isArray(keywords) || !keywords.includes("vwf-stack-adapter")) {
      const shipped = STACK_ADAPTER_KINDS
        .filter((kind) => skills.has(`${plugin.dir}-${kind}`));
      if (shipped.length > 0) {
        findings.push({
          scope: plugin.dir,
          message: `ships ${
            shipped
              .map((kind) => `"${plugin.dir}-${kind}"`)
              .join(" and ")
          } `
            + `but does not declare the \`vwf-stack-adapter\` keyword — the `
            + `keyword is what selects a plugin into this contract, so dropping `
            + `it disables the very check that would have caught the adapter `
            + `being half-retired`,
        });
      }
      continue;
    }

    for (const kind of STACK_ADAPTER_KINDS) {
      const expected = `${plugin.dir}-${kind}`;
      const path = skills.get(expected);
      if (path === undefined) {
        findings.push({
          scope: plugin.dir,
          message: `stack adapter is missing its "${expected}" skill`,
        });
        continue;
      }
      const front = frontmatterBlock(readText(join(plugin.root, path))) ?? "";
      if (!/^disable-model-invocation:\s*false\s*$/m.test(front)) {
        findings.push({
          scope: plugin.dir,
          message: `${expected} is not \`disable-model-invocation: false\` — vwf `
            + `reaches it by constructed name, and a skill the model cannot `
            + `invoke returns an empty menu rather than an error, which is `
            + `indistinguishable from a plugin that offers nothing`,
        });
      }
      if (!/^user-invocable:\s*false\s*$/m.test(front)) {
        findings.push({
          scope: plugin.dir,
          message: `${expected} is not \`user-invocable: false\` — an adapter skill `
            + `is vwf's to call, not a user's to type, and leaving it in the `
            + `\`/\` menu offers a skill that answers only a program`,
        });
      }
    }
  }
  return findings;
}

/** Where `scripts/src/bootstrap-tools.ts` writes bootstrap's tool names. */
export const TOOL_SNAPSHOT = join("scripts", "src", "bootstrap-tools.json");

/**
 * Every bootstrap tool name in the committed snapshot, or null when the file
 * is absent or unreadable — then every `tools:` name a bundle carries is a
 * finding, since nothing can vouch for it. The checker never calls bootstrap.
 */
function readToolSnapshot(repoRoot: string): ReadonlySet<string> | null {
  const path = join(repoRoot, TOOL_SNAPSHOT);
  if (!existsSync(path)) {
    return null;
  }
  try {
    const list = JSON.parse(readText(path)) as unknown;
    return new Set(
      asArray(list)
        .map((entry) => (entry as { name?: unknown }).name)
        .filter((name): name is string => typeof name === "string"),
    );
  } catch {
    return null;
  }
}

/** A bundle's `packs:` entry: `<type>/<slug>@<version>`. */
const BUNDLE_PACK_REF_RE = /^([a-z0-9-]+)\/([a-z0-9-]+)@(.+)$/;

/**
 * A bundle's composition, and at most one default bundle per (axis, platform).
 *
 * The composition is two lists. `tools:` names bootstrap tools, each of which
 * must be in the committed snapshot ({@link TOOL_SNAPSHOT}) — a name bootstrap
 * does not know is a tool nobody can add. `packs:` names knowledge packs, each
 * of which must exist under `stacks/<type>/<slug>/` unless it is `@generated`,
 * which names no pack by design. The retired single `components:` list is
 * refused outright.
 *
 * A bundle's frontmatter may carry `default: true`, which the stack menu passes
 * through and vwf's architecture menu preselects among the entries it offers
 * on a round — a list it has already filtered by the project's platforms. Two
 * flagged bundles on one axis conflict when either declares no `platforms:`
 * list (it is offered on every round of the axis) or their platform lists
 * intersect (both are offered on the shared platform's round). A conflict fails
 * nowhere: the menu preselects whichever it met first, which is the bundle
 * directory's sort order — a silent nondeterminism that a rename flips. An axis
 * whose flagged bundles all declare disjoint platforms carries one default per
 * platform. A non-boolean value (`default: "true"`, `default: yes`) is the
 * other silent case — the menu passes the key through as data and the
 * preselect rule asks for boolean `true`, so a string never preselects and
 * nobody is told.
 *
 * The frontmatter is parsed with the same reader the inventory generator uses,
 * so a bundle this rule reads is a bundle the inventory reads.
 */
function checkBundleDefaults(
  plugins: readonly Plugin[],
  snapshot: ReadonlySet<string> | null,
): Finding[] {
  const findings: Finding[] = [];

  for (const plugin of plugins) {
    const paths = new Set(plugin.files.map((file) => file.path));
    const flagged = new Map<
      string,
      { path: string; platforms: string[] | null }[]
    >();

    for (const file of plugin.files) {
      if (!/^stacks\/bundles\/[^/]+\.md$/.test(file.path)) {
        continue;
      }
      const block = frontmatterBlock(readText(file.absolute));
      if (block === null) {
        continue;
      }
      let doc: unknown;
      try {
        doc = parseYaml(block);
      } catch {
        continue; // rule 4's finding, not this one's
      }
      if (typeof doc !== "object" || doc === null) {
        continue;
      }
      const { axis, default: value, platforms } = doc as Record<
        string,
        unknown
      >;
      findings.push(
        ...bundleCompositionFaults(
          doc as Record<string, unknown>,
          paths,
          snapshot,
        )
          .map((message) => ({ scope: `${plugin.dir}:${file.path}`, message })),
      );
      if (value === undefined) {
        continue;
      }
      if (value !== true && value !== false) {
        findings.push({
          scope: `${plugin.dir}:${file.path}`,
          message:
            `bundle \`default\` is ${
              JSON.stringify(value)
            }, not a boolean — the menu preselects on \`default: true\` alone, `
            + `so any other spelling never preselects and reports nothing`,
        });
        continue;
      }
      if (value !== true) {
        continue;
      }
      const key = typeof axis === "string" ? axis : "";
      // An absent or empty list is "offered on every round of the axis".
      const declared = Array.isArray(platforms)
        ? platforms.filter((p): p is string => typeof p === "string")
        : [];
      flagged.set(key, [
        ...(flagged.get(key) ?? []),
        { path: file.path, platforms: declared.length > 0 ? declared : null },
      ]);
    }

    for (const [axis, entries] of flagged) {
      entries.forEach((a, i) => {
        for (const b of entries.slice(i + 1)) {
          const pair = `"${a.path}" and "${b.path}"`;
          if (a.platforms === null || b.platforms === null) {
            const bare = a.platforms === null ? a : b;
            findings.push({
              scope: plugin.dir,
              message: `${pair} both carry \`default: true\` on the `
                + `\`${axis}\` axis, and "${bare.path}" declares no `
                + `\`platforms:\` list, so it is offered on every round of `
                + `the axis — the menu preselects one entry per round, and two `
                + `flagged is whichever sorts first rather than a choice`,
            });
            continue;
          }
          const theirs = b.platforms;
          const shared = a.platforms.filter((p) => theirs.includes(p));
          if (shared.length === 0) {
            continue;
          }
          findings.push({
            scope: plugin.dir,
            message: `${pair} both carry \`default: true\` on the `
              + `\`${axis}\` axis and share the platform${shared.length > 1 ? "s" : ""} ${
                shared.map((p) => `\`${p}\``).join(", ")
              } — the menu `
              + `preselects one entry per round, and two flagged is whichever `
              + `sorts first rather than a choice`,
          });
        }
      });
    }
  }
  return findings;
}

/** What is wrong with one bundle's `tools:`, `packs:` and `components:`. */
function bundleCompositionFaults(
  doc: Record<string, unknown>,
  paths: ReadonlySet<string>,
  snapshot: ReadonlySet<string> | null,
): string[] {
  const faults: string[] = [];
  if (doc["components"] !== undefined) {
    faults.push(
      "bundle carries `components:` — retired: a bundle lists bootstrap tools "
        + "under `tools:` and knowledge packs under `packs:`",
    );
  }
  for (const tool of asArray(doc["tools"])) {
    if (typeof tool !== "string" || !snapshot?.has(tool)) {
      faults.push(
        `bundle tool ${JSON.stringify(tool)} is not in ${TOOL_SNAPSHOT} — `
          + `a bundle names only tools bootstrap ships; re-run `
          + `scripts/src/bootstrap-tools.ts if bootstrap added it`,
      );
    }
  }
  for (const ref of asArray(doc["packs"])) {
    const match = typeof ref === "string" ? BUNDLE_PACK_REF_RE.exec(ref) : null;
    if (match === null) {
      faults.push(
        `bundle pack ref ${JSON.stringify(ref)} is not <type>/<slug>@<version>`,
      );
      continue;
    }
    const [, type, slug, version] = match;
    if (version === "generated") {
      continue;
    }
    if (!paths.has(`stacks/${type}/${slug}/pack.yaml`)) {
      faults.push(
        `bundle pack ref "${ref}" names no pack — there is no `
          + `stacks/${type}/${slug}/pack.yaml`,
      );
    }
  }
  return faults;
}

// Rule 15 (one formatter exclusion set) is retired: the formatters' lists are
// bootstrap's now. Rules 16 and 17 keep their numbers.

// ---------------------------------------------------------------------------
// The technology-free vwf guard
// ---------------------------------------------------------------------------

/**
 * Tokens that name a concrete technology. vwf may not use any of them.
 *
 * Anchored on both sides on purpose. The unanchored form this list started as
 * matched `hono` inside "honor" and "honored" across a dozen files, which is the
 * kind of false positive that gets a guard deleted rather than fixed.
 */
const TOOL_TOKENS = [
  "firebase",
  "firestore",
  "cloud run",
  "cloud-run",
  "playwright",
  "axe-core",
  "pnpm",
  "npm",
  "bun",
  "turbo",
  "turborepo",
  "docker",
  "wait-on",
  "temporal",
  "terraform",
  "pulumi",
  "refine",
  "astro",
  "hono",
  "vitest",
  "doppler",
  "postgres",
  "grafana",
  "opentelemetry",
  // The design tools. Only ONE of the three tokens is listable, and the reason
  // is the same false-positive trap the anchoring above exists for:
  //
  //   `stitch` is an ordinary English word, and vwf's screens doctrine leans on
  //   it — "stitch its happy path", "the stitch contract", "an out-of-order
  //   stitch". Three vwf documents use it that way and name no design tool at
  //   all. Anchoring does not help, because this is the same word, not a
  //   substring of a different one.
  //
  //   `lovable` is likewise an ordinary adjective. It happens to be unused in
  //   vwf today, so listing it would pass right now and break on the first
  //   sentence that calls an interface lovable — a guard that fails later, for a
  //   reason unrelated to what it guards.
  //
  // `claude-design` is a retired token. Standalone Claude Design closes on
  // 2026-12-14 and its pack was removed on 2026-11-09; the token stays here so
  // vwf prose cannot prescribe it again. Any MCP server prefix is guarded
  // separately below, independent of this list.
  "claude-design",
];

/**
 * The two places vwf is allowed to name a tool, both reviewed and both
 * recognition rather than prescription — vwf naming a tool to read a repo it did
 * not choose, never to tell anyone what to use.
 *
 * Deliberately a path allowlist, not a weakened pattern. Adding a third entry
 * should require arguing for it, which is the point.
 */
const TOOL_NAME_EXCEPTIONS = new Set([
  // States the rule, which cannot be stated without an example of what it bans.
  "assets/stack-adapter.md",
  // Documents a repo it did not choose, so it has to recognise what is there.
  "skills/readme/SKILL.md",
  // Maps product names to the prose nouns that replace them. The names are the
  // LOOKUP KEY: an author who wrote "npm" finds the row by searching for it, so
  // removing them would break the one job the table has. Pure recognition —
  // every occurrence sits in an "instead of" column whose row prescribes the
  // opposite.
  "assets/capability-vocabulary.md",
  // The three design-adapter references USED TO BE allowlisted here. They are
  // gone: Wave D moved them to stackgen's `design-tool` packs, which materialize
  // the resolved tool's adapter into the repo's own `.claude/` under three fixed
  // skill names vwf invokes. vwf now names no design tool anywhere, so the
  // exceptions that entry needed are retired rather than maintained.
  //
  // That is the intended direction whenever an allowlist entry stops feeling
  // arguable: move the naming out of vwf, never widen the pattern.
]);

/** How far either side of a match still counts as the same enumeration. */
const ENUMERATION_WINDOW = 100;

/**
 * Tokens that prove an enumeration without being banned themselves.
 *
 * `claude-code`, `lovable` and `stitch` are the values of the `design` config
 * key, so their presence beside a banned token is exactly what makes a passage
 * a vocabulary rather than a recommendation — but none goes in TOOL_TOKENS:
 * `lovable` and `stitch` are ordinary English words (see the note there), and
 * `claude-code` names the host itself. Keeping the evidence set wider than the
 * prohibition set is what lets a token be recognised as enumerated by a peer
 * that is not itself policed.
 */
const ENUMERATION_PEERS = ["claude-code", "lovable", "stitch"];

/**
 * Drop fenced code blocks. A fence is a worked example of a config file, and a
 * config example has to show real accepted values — `design: lovable`
 * prescribes nothing, it demonstrates the key's shape.
 */
function stripFences(body: string): string {
  return body.replace(/^```[\s\S]*?^```/gm, "");
}

/**
 * The two sides are deliberately asymmetric.
 *
 * Leading keeps `-`, so a token is not matched as the *tail* of a longer
 * compound: `axe-core` must not be found inside some other hyphenated name, and
 * `npm` must not be found inside `pnpm-workspace`.
 *
 * Trailing drops it, because a banned token used as the *head* of a compound is
 * still the banned token doing the prescribing. `Grafana-side by default` and
 * `deploy/npm-package` both escaped the symmetric form — as would
 * `docker-compose`, `postgres-backed` and `terraform-managed`.
 */
const anchored = (token: string) => new RegExp(`(^|[^a-z0-9-])${token}([^a-z0-9]|$)`, "g");

/**
 * Does this document *prescribe* the token, rather than enumerate it?
 *
 * The distinction that matters: naming ONE tool tells the reader what to use;
 * listing the alternatives describes the domain of a config key vwf owns. The
 * design-adapter contract has to say the value is one of `claude-code`,
 * `lovable` or `stitch` — that is the vocabulary, not a recommendation.
 *
 * So an occurrence is exempt when at least one OTHER token sits within
 * `ENUMERATION_WINDOW` characters of it. The window is character-based rather
 * than line-based on purpose: the real enumerations wrap mid-list, and a
 * line-based rule would flag the first line of every one of them.
 */
export function prescribes(body: string, token: string): boolean {
  const others = [...TOOL_TOKENS, ...ENUMERATION_PEERS].filter((t) => t !== token);
  for (const match of body.matchAll(anchored(token))) {
    const at = match.index ?? 0;
    const window = body.slice(
      Math.max(0, at - ENUMERATION_WINDOW),
      at + token.length + ENUMERATION_WINDOW,
    );
    const enumerated = others.some((other) => anchored(other).test(window));
    if (!enumerated) {
      return true;
    }
  }
  return false;
}

/**
 * A plugin declares no MCP server. Every server is the user's install, so an
 * `mcpServers` key in any plugin manifest is refused outright.
 */
function checkManifestMcpServers(plugin: Plugin): Finding[] {
  if (plugin.manifest.mcpServers === undefined) {
    return [];
  }
  return [{
    scope: `${plugin.dir}:.claude-plugin/plugin.json`,
    message: "declares `mcpServers` — a plugin declares no MCP server; "
      + "every server is the user's install, and an agent that needs one asks "
      + "the user to install it",
  }];
}

/**
 * The regression guard: vwf ships no stack template and names no tool.
 *
 * `assets/stack-adapter.md` has stated this since it was written and nothing
 * enforced it, which is how 17 templates accumulated inside vwf. Without this
 * check the whole re-architecture is one refactor away from unwinding.
 *
 * The `languages` half of the old guard is gone with the key it read: the
 * neutral manifest's `languages:` had no consumer but this check and the two
 * plugins declaring it folded their rows into `keywords`, where they are
 * metadata rather than a vocabulary anything resolves against.
 */
function checkVwfIsTechnologyFree(plugins: readonly Plugin[]): Finding[] {
  const findings: Finding[] = [];
  const vwf = plugins.find((p) => p.dir === "vwf");
  if (vwf === undefined) {
    return findings;
  }

  for (const file of vwf.files) {
    if (file.path.startsWith("stacks/")) {
      findings.push({
        scope: "vwf",
        message: `ships a stack template at ${file.path} — vwf states the `
          + `requirement and a plugin states the mechanism, so every template `
          + `belongs to a stack plugin (assets/stack-adapter.md)`,
      });
    }
  }

  for (const file of vwf.files) {
    if (!file.path.endsWith(".md") || TOOL_NAME_EXCEPTIONS.has(file.path)) {
      continue;
    }
    // The conformance bundle is a worked EXAMPLE of a product's blueprint, not
    // vwf's own prose. A blueprint names its product's technology by design.
    if (file.path.startsWith("assets/examples/")) {
      continue;
    }
    const body = stripFences(readText(file.absolute).toLowerCase());

    // vwf reaches NO MCP server, whoever installed it: it calls the fixed
    // adapter skill names and the adapter resolves which tool answers, and a
    // server is the user's install. Reaching a server by prefix skips that
    // entirely, and does it for exactly one server — which is how `feedback
    // canvas` came to work for `claude-design` and silently do nothing for the
    // other design tools the menu advertises.
    //
    // Matched by prefix, independent of TOOL_TOKENS, so a server name no token
    // list knows is caught too: the old plugin-scoped
    // `mcp__plugin_design-tools_`, the `vwf-tools` local plugin's
    // `mcp__plugin_vwf-tools_`, and the bare `mcp__<server>__`.
    const mcpPrefixes = [
      ...new Set(
        body.match(
          /mcp__plugin_vwf-tools_[a-z0-9_-]*|mcp__plugin_design-tools_[a-z0-9_-]*|mcp__[a-z0-9_-]+__/g,
        ) ?? [],
      ),
    ];
    if (mcpPrefixes.length > 0) {
      findings.push({
        scope: `vwf:${file.path}`,
        message: `reaches an MCP server directly (${
          mcpPrefixes
            .map((p) => `"${p}"`)
            .join(", ")
        }) — vwf reaches no MCP server; it calls the fixed adapter skills, `
          + `and a server is the user's install.`,
      });
    }
    // The tokens named inside a reported prefix, kept out of the generic rule.
    const designMcp = TOOL_TOKENS.filter((token) => mcpPrefixes.some((p) => p.includes(token)));

    // A token already reported above is not reported again by the generic rule.
    // Both would fire on the same line — an MCP tool name reads as prescription
    // — and the generic message's advice ("add the path to TOOL_NAME_EXCEPTIONS")
    // is exactly wrong here: an allowlist entry would bless the seam violation
    // rather than fix it. The specific finding is the one that helps.
    const hits = TOOL_TOKENS.filter((token) => !designMcp.includes(token) && prescribes(body, token));
    if (hits.length > 0) {
      findings.push({
        scope: `vwf:${file.path}`,
        message: `names ${hits.map((h) => `"${h}"`).join(", ")} — vwf states the `
          + `requirement, the plugin states the mechanism, so a tool name here `
          + `is a bug in that contract (assets/stack-adapter.md). If this is `
          + `genuinely recognition rather than prescription, add the path to `
          + `TOOL_NAME_EXCEPTIONS with a reason.`,
      });
    }
  }

  return findings;
}

// ---------------------------------------------------------------------------
// Retired vocabulary
// ---------------------------------------------------------------------------

/**
 * A word the corpus stopped meaning, and the one condition under which a line
 * carrying it is still a live claim rather than history.
 */
interface RetiredTerm {
  /** How a finding names the term. */
  readonly name: string;
  readonly pattern: RegExp;
  /**
   * A further test on the whole line, for a term whose bare presence proves
   * nothing. Omitted, the pattern alone decides.
   */
  readonly when?: (line: string) => boolean;
}

/**
 * The vocabulary the 2026-09-04 drift sweep found stated as live long after it
 * was retired — each entry is a class of finding that recurred across files,
 * not a one-off. Case-sensitive on purpose: the retired spellings are exact,
 * and `Web` in a sentence is the ordinary word.
 *
 * The list is meant to stay short. A hit on a genuinely historical line is
 * fixed by the narrowest exemption in `RETIRED_LINE_EXEMPT` or
 * `RETIRED_FILE_EXEMPT`, never by deleting the pattern — a pattern that goes
 * is a class of drift that comes back.
 */
const RETIRED_TERMS: readonly RetiredTerm[] = [
  // The screen platform token, retired at format 22 for `site` / `webapp`.
  // Backticked only, since bare `web` is a word — and even backticked it is a
  // perfectly good registry PROJECT name (`api`, `web`, `console`), which the
  // worked example uses. What marks the platform sense is company: a sibling
  // platform token on the same line, or the word "token".
  {
    name: "`web` platform",
    pattern: /`web`/,
    when: (line) => /`(?:mobile|tablet|desktop|auto)`|token/.test(line),
  },
  // The UX gate is the repo's own unprefixed `ux-gate` skill. The literal
  // `<plugin>-ux-gate` spelling names no skill and only ever appears where the
  // retired construction is being explained, so it is not a hit.
  { name: "-ux-gate", pattern: /(?<!<plugin>)-ux-gate/ },
  // The template paths of the layer vwf no longer ships or describes.
  { name: "stacks/project/", pattern: /stacks\/project\// },
  { name: "assets/stacks/", pattern: /assets\/stacks\// },
  // Six axes, per assets/stack-adapter.md.
  {
    name: "four axes",
    pattern: /four (?:stack |independent )?axes|four menus|four stack rounds/,
  },
  // Dropped from both plugins' template shape.
  { name: "private_plane", pattern: /private_plane/ },
  // The plugin that dissolved into stackgen, named as one that still exists.
  // The uninstall instruction is the one live sentence that must keep naming
  // it; "dissolved" is covered by the line exemption below.
  {
    name: "`devtools` plugin",
    pattern: /`devtools`/,
    when: (line) => line.includes("plugin") && !line.includes("uninstall"),
  },
];

/**
 * A line that carries one of these is talking about the past, which is the
 * only way retired vocabulary is allowed to appear. Stems rather than words
 * (`retire` covers "retires" and "retirement", `migrat` covers "migrating")
 * because the migration notes conjugate freely; `dissolved` and `moved` are
 * how this corpus says a plugin or a template stopped being where it was; and
 * `format 2N` covers the lineage notes naming the format a token retired at.
 *
 * Tested against the flagged line alone, by ruling. A migration note wrapped
 * over a dozen lines with its marker on the first therefore has to repeat a
 * marker on whichever line carries the token — a small tax, paid so that a
 * "retired at format 22" sentence never shields a live claim beneath it.
 */
const RETIRED_LINE_EXEMPT = /retire|migrat|dissolved|moved|→|pre-22|[Ff]ormat 2\d/;

/**
 * Files whose whole job is history: the format lineage, and any changelog.
 * The lineage path is vwf's, and a second plugin growing one would be a second
 * entry here rather than a wider match.
 */
const RETIRED_FILE_EXEMPT = [
  /^skills\/setup\/references\/format-lineage\.md$/,
  /(?:^|\/)changelog\.md$/i,
];

/**
 * Retired vocabulary stated as live.
 *
 * The recurrence class of every drift sweep this repo has run: a token is
 * renamed at the source of truth, the lineage records the rename, and a dozen
 * other files keep using the old word as if nothing happened. Nothing fails —
 * the old word is prose, not a reference — so the only reader that can catch it
 * is a static one holding the retired spellings. The line-level exemption is
 * what keeps this a gate on *claims* rather than on words: a line that says
 * the token was retired is the one place it must still be spelled.
 */
function checkRetiredVocabulary(plugin: Plugin): Finding[] {
  const findings: Finding[] = [];

  for (const file of plugin.files) {
    if (!/\.(?:md|ya?ml)$/.test(file.path)) {
      continue;
    }
    if (RETIRED_FILE_EXEMPT.some((re) => re.test(file.path))) {
      continue;
    }
    const lines = readText(file.absolute).split("\n");
    for (const [index, line] of lines.entries()) {
      if (RETIRED_LINE_EXEMPT.test(line)) {
        continue;
      }
      for (const term of RETIRED_TERMS) {
        if (term.pattern.test(line) && (term.when?.(line) ?? true)) {
          findings.push({
            scope: `${plugin.dir}:${file.path}:${index + 1}`,
            message: `states retired vocabulary ${term.name} as live — say `
              + `what replaced it, or mark this line as history (retired, `
              + `migration, dissolved, moved, →, pre-22, format 2N)`,
          });
        }
      }
    }
  }
  return findings;
}

/** Every `mise use`, whatever flag or argument follows it. */
const BARE_MISE_USE = /\bmise use\b/g;
/** A forbidding mention: "never a bare `mise use`", "bare \"mise use\"". */
const BARE_MISE_USE_FORBID_BEFORE = /\b(?:never|bare)\s+[`"']?$/i;
/** A forbidding mention: "`mise use` is never run", "`mise use` — never". */
const BARE_MISE_USE_FORBID_AFTER = /^[`"']?\s*(?:is never|— never)\b/;

/** Whether one occurrence of `mise use` in a line runs it, not forbids it. */
function runsMiseUse(line: string, at: number): boolean {
  const after = line.slice(at + "mise use".length);
  return !BARE_MISE_USE_FORBID_BEFORE.test(line.slice(0, at))
    && !BARE_MISE_USE_FORBID_AFTER.test(after);
}

/**
 * No bare `mise use` anywhere a plugin ships.
 *
 * It writes a pin nobody reviewed into the settings-only `.config/mise.toml`.
 * A tool is added through bootstrap, with `bootstrap add tool <tool>`, never by
 * a hand edit of the config. The walk is the whole plugin root, dot
 * segments included, since a landed tree sits under one.
 */
function checkBareMiseUse(plugin: Plugin): Finding[] {
  const findings: Finding[] = [];
  for (const absolute of filesUnder(plugin.root)) {
    const lines = readText(absolute).split("\n");
    for (const [index, line] of lines.entries()) {
      const runs = [...line.matchAll(BARE_MISE_USE)].some((match) => runsMiseUse(line, match.index));
      if (runs) {
        findings.push({
          scope: `${plugin.dir}:${relative(plugin.root, absolute)}:${index + 1}`,
          message: "runs a bare `mise use` — add the tool with "
            + "`bootstrap add tool <tool>`",
        });
      }
    }
  }
  return findings;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Every piece of authored prose in a plugin.
 *
 * Frontmatter is stripped from skills and agents and kept for everything else:
 * a `description:` is a folded scalar full of the same backticked vocabulary the
 * body uses, and letting it into the token set makes an agent look referenced by
 * its own file.
 */
function proseOf(plugin: Plugin): string[] {
  const isDoc = (f: PluginFile) => f.path.endsWith("/SKILL.md") || f.path.startsWith("agents/");

  const docs = plugin.files.filter((f) => f.path.endsWith(".md"));
  return docs.map((f) => isDoc(f) ? bodyOf(readText(f.absolute)) : readText(f.absolute));
}

/** First capture group of every match, skipping any that did not participate. */
function* captures(text: string, pattern: RegExp): Generator<string> {
  for (const match of text.matchAll(pattern)) {
    const value = match[1];
    if (value !== undefined) {
      yield value;
    }
  }
}

/** The role suffix an agent name ends with — `execute-coder` -> `coder`. */
function roleOf(name: string): string {
  return name.slice(name.lastIndexOf("-") + 1);
}

/** First line of an error message, for a one-line finding. */
function firstLine(error: unknown): string {
  return String((error as Error).message).split("\n")[0] ?? "";
}

function asArray(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : [];
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

if (import.meta.main) {
  const repoRoot = join(import.meta.dirname, "..", "..");
  const plugins = readPlugins(join(repoRoot, "plugins"));
  const findings = check(repoRoot);

  for (const { scope, message } of findings) {
    console.error(`  FAIL ${scope}: ${message}`);
  }

  const skills = plugins.reduce((n, p) => n + p.skills.length, 0);
  const agents = plugins.reduce((n, p) => n + p.agents.length, 0);
  console.log(
    `\nchecked ${plugins.length} plugins, ${skills} skills, ${agents} agents`,
  );

  if (findings.length > 0) {
    console.error(`\n${findings.length} finding(s)`);
    process.exit(1);
  }
  console.log("\nAll checks passed.");
}
