/**
 * vwf's execute start.mjs, run for real over temp repos with a bare `origin`:
 * the base's main checkout and a second clone standing in for another
 * session, a scratch log root ($VWF_LOG_ROOT) and session id, and a stub
 * `mise` on a temp PATH. Every fixture name is invented.
 */
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import {
  dirname,
  join,
} from "node:path";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

const SKILLS = join(import.meta.dirname, "..", "..", "plugins", "vwf", "skills");
const START = join(SKILLS, "execute", "scripts", "start.mjs");
const PLAN = join(SKILLS, "plan-management", "scripts", "plan.mjs");
const CHANGE = join(import.meta.dirname, "fixtures", "execute-start", "change");

const NOW = "2026-11-13T02:00:00.000Z";
const SESSION = "c0ffee00-1111-2222-3333-444455556666";
const A = "2026-11-01-alpha";
const B = "2026-11-02-beta";

/** A parsed JSON file. */
type Json = any;

let root: string;
let origin: string;
let base: string;
let other: string;
let logs: string;
let env: NodeJS.ProcessEnv;

/** The git:land tasks a test repo has. */
const VERBS = ["open", "close", "abandon"];

/**
 * bootstrap's git:land:<verb> of the contract, run in the repo: the JSON alone
 * on stdout, and noise on stderr that reads like a landing. A file
 * stub-<verb>.json of the git dir (see `canned`) with an exit is the whole
 * answer, for the branch name it gives or each; one with a warning adds that to
 * a real result. $RACE is a script that runs once at the start of $RACE_AT, or
 * of close. $STUB_LANDING pr opens a pull request.
 */
const LAND = `#!${process.execPath}
const { spawnSync } = require("node:child_process");
const { appendFileSync, existsSync, readFileSync, rmSync } = require("node:fs");
const { basename, join } = require("node:path");
const verb = basename(process.argv[1]);
const [name, ...flags] = process.argv.slice(2);
const flag = (f) => flags[flags.indexOf(f) + 1];
const into = flag("--into");
const repo = process.cwd();
const wt = join(repo, ".worktrees", name);
process.stderr.write('noise {"landed": true, "commit": "noise"}\\n');
const git = (cwd, ...args) => {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  process.stderr.write(r.stderr);
  return { ok: r.status === 0, out: r.stdout.trim() };
};
const stop = (text) => {
  process.stderr.write(text + "\\n");
  process.exit(2);
};
const must = (cwd, ...args) => {
  const r = git(cwd, ...args);
  return r.ok ? r.out : stop("git " + args.join(" ") + " failed");
};
appendFileSync(join(repo, ".git", "stub-tasks.log"), JSON.stringify([verb, name, ...flags]) + "\\n");
if (process.env.RACE && existsSync(process.env.RACE) && (process.env.RACE_AT || "close") === verb) {
  spawnSync("sh", [process.env.RACE]);
  rmSync(process.env.RACE);
}
const file = join(repo, ".git", "stub-" + verb + ".json");
const canned = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
if (canned.exit !== undefined && (canned.name === undefined || canned.name === name)) {
  process.stderr.write(canned.err || "");
  process.stdout.write(canned.out || "");
  process.exit(canned.exit);
}
const print = (code, value) => {
  const out = code === 0 && canned.warning ? { ...value, warning: canned.warning } : value;
  process.stdout.write(JSON.stringify(out) + "\\n");
  process.exit(code);
};
const remote = git(repo, "remote", "get-url", "origin").ok;
const tip = remote ? "origin/" + into : into;
if (remote) must(repo, "fetch", "-q", "origin");
if (verb === "open") {
  if (git(repo, "rev-parse", "-q", "--verify", "refs/heads/" + name).ok) stop("the branch " + name + " already exists");
  must(repo, "worktree", "add", "-q", "--no-track", "-b", name, wt, tip);
  must(repo, "worktree", "lock", "--reason", "git:land: " + name, wt);
  print(0, { worktree: wt, branch: name, into, base: tip });
}
if (verb === "abandon") {
  must(repo, "worktree", "remove", "--force", "--force", wt);
  must(repo, "branch", "-D", name);
  print(0, { abandoned: true, branch: name });
}
if (existsSync(join(wt, ".stub-hook-fail"))) {
  print(1, { landed: false, kind: "failed", reason: "git:merge:" + into + " failed: A hook failed" });
}
must(wt, "add", "-A");
must(wt, "commit", "-q", "-m", flag("--message"));
if (process.env.STUB_LANDING === "pr") {
  must(wt, "push", "-q", "origin", name);
  must(repo, "worktree", "remove", "--force", "--force", wt);
  print(1, { landed: false, kind: "pr", url: "https://example.com/pr/7", branch: name });
}
if (!git(wt, "rebase", "-q", tip).ok) {
  const files = must(wt, "diff", "--name-only", "--diff-filter=U").split("\\n");
  must(wt, "rebase", "--abort");
  print(1, { landed: false, kind: "conflict", files, reason: "the rebase conflicts on " + files.join(", ") });
}
if (remote) must(repo, "pull", "-q", "--no-rebase", "origin", into);
must(repo, "merge", "-q", "--no-ff", "--no-edit", name);
if (remote) must(repo, "push", "-q", "origin", into);
must(repo, "worktree", "remove", "--force", "--force", wt);
must(repo, "branch", "-D", name);
print(0, { landed: true, commit: must(repo, "rev-parse", "refs/heads/" + into) });
`;

/**
 * A `mise` that runs `run git:land:<verb> -- <args>` as that stub file of its
 * cwd. `tasks ls --json --hidden` lists code:lsp:check, and `run
 * code:lsp:check` passes (lsp-check D22); $STUB_LSP_ABSENT lists no task, and
 * $STUB_LSP is the output of a check that fails with exit 1.
 */
const MISE = `#!/bin/sh
if [ "$*" = "tasks ls --json --hidden" ]; then
  if [ -n "$STUB_LSP_ABSENT" ]; then echo "[]"; else echo '[{"name":"code:lsp:check"}]'; fi
  exit 0
fi
if [ "$*" = "run code:lsp:check" ]; then
  if [ -n "$STUB_LSP" ]; then printf '%s\n' "$STUB_LSP"; exit 1; fi
  exit 0
fi
if [ "$1" = run ]; then
  name=$2; shift 2
  if [ "$1" = -- ]; then shift; fi
  stub=".config/mise/tasks/$(echo "$name" | tr ':' '/')"
  if [ ! -x "$stub" ]; then echo "mise ERROR no task $name found" >&2; exit 1; fi
  exec "$stub" "$@"
fi
echo "mise stub: unexpected call: $*" >&2
exit 1
`;

/**
 * A `bootstrap` that answers `config get <key> --json` from the
 * .bootstrap-stub.json of its cwd (a key it lacks reads null), and
 * `describe --json` from that file's describe key, in the shape the real
 * bootstrap prints (D29): data.tools[] {name, category, values.projects},
 * data.ports[] {name, present}. With no such file it exits 2 as a repo with
 * no .config/bootstrap/ does; a describe key of "fail" fails the describe.
 */
const BOOTSTRAP = `#!${process.execPath}
const { existsSync, readFileSync } = require("node:fs");
const args = process.argv.slice(2);
const command = args[0] === "describe" ? "describe" : "config get";
const out = (ok, code, data, errors) => {
  process.stdout.write(JSON.stringify({ contract: 1, command, ok, code, data, errors, warnings: [] }) + "\\n");
  process.exit(code);
};
const describe = args.length === 2 && args[0] === "describe" && args[1] === "--json";
const get = args.length === 4 && args[0] === "config" && args[1] === "get" && args[3] === "--json";
if (!describe && !get) {
  out(false, 2, null, [{ code: "usage", message: "the stub answers config get and describe only" }]);
}
if (!existsSync(".bootstrap-stub.json")) {
  out(false, 2, null, [{ code: "config", message: "no .config/bootstrap/ here: run bootstrap migrate" }]);
}
const facts = JSON.parse(readFileSync(".bootstrap-stub.json", "utf8"));
if (describe) {
  if (facts.describe === "fail") {
    out(false, 1, null, [{ code: "describe", message: "the values file does not parse" }]);
  }
  out(true, 0, facts.describe ?? { repo: {}, tools: [], members: [], ports: [], lsp: {} }, []);
}
const key = args[2];
out(true, 0, { key, value: key in facts ? facts[key] : null, source: "file" }, []);
`;

function git(cwd: string, ...args: string[]) {
  const r = spawnSync("git", args, { cwd, env, encoding: "utf8" });
  if (r.status !== 0) {
    throw new Error(`git ${args.join(" ")} in ${cwd}: ${r.stderr}`);
  }
  return r.stdout.trim();
}

/** Runs start.mjs; a call with arguments and no --branch gets --branch develop. */
function start(args: string[], extra: NodeJS.ProcessEnv = {}, cwd = base) {
  const add = args.length > 0 && !args.includes("--branch");
  return startRaw(add ? [...args, "--branch", "develop"] : args, extra, cwd);
}

function startRaw(args: string[], extra: NodeJS.ProcessEnv = {}, cwd = base) {
  const r = spawnSync("node", [START, ...args], {
    cwd,
    env: { ...env, ...extra },
    encoding: "utf8",
  });
  let json: Json;
  try {
    json = JSON.parse(r.stdout);
  } catch {
    json = null;
  }
  return { status: r.status, json, stderr: r.stderr };
}

function write(file: string, text: string) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function writeJson(file: string, doc: Json) {
  write(file, `${JSON.stringify(doc, null, 2)}\n`);
}

function readJson(file: string): Json {
  return JSON.parse(readFileSync(file, "utf8"));
}

function row(id: string, over: Json = {}): Json {
  return {
    id,
    folder: `docs/plans/${id}`,
    kind: "change",
    title: `Plan ${id}`,
    target_repo: null,
    status: "APPROVED",
    started: "",
    ended: "",
    gaps: null,
    requires: [],
    backlog: [],
    backlog_pieces: [],
    ...over,
  };
}

/** The change fixture at `repo`/`path`, its index.json passed through `edit`. */
function folder(repo: string, path: string, edit: (doc: Json) => void = () => {}) {
  cpSync(CHANGE, join(repo, path), { recursive: true });
  const file = join(repo, path, "index.json");
  const doc = readJson(file);
  edit(doc);
  writeJson(file, doc);
}

interface Seed {
  rows: Json[];
  build?: (seed: string) => void;
  config?: string;
  skip?: string[];
}

/**
 * Commit the seed on develop and push it, then clone the base and the other
 * session. A row whose folder `build` does not write, and is not in `skip`,
 * gets the change fixture.
 */
function seed({ rows, build = () => {}, config = "after_landing: []\n", skip = [] }: Seed) {
  const s = join(root, "seed");
  git(root, "clone", "-q", origin, s);
  git(s, "symbolic-ref", "HEAD", "refs/heads/develop");
  write(join(s, ".config", "vwf.yaml"), config);
  writeJson(join(s, "docs", "plans", "index.json"), { format: 1, plans: rows });
  build(s);
  for (const r of rows) {
    if (!skip.includes(r.id) && !existsSync(join(s, r.folder, "index.json"))) {
      folder(s, r.folder);
    }
  }
  git(s, "add", "-A");
  git(s, "commit", "-q", "-m", "seed");
  git(s, "push", "-q", "origin", "develop");
  git(root, "clone", "-q", "-b", "develop", origin, base);
  git(root, "clone", "-q", "-b", "develop", origin, other);
  stubTasks(base);
}

/** The bootstrap stub's facts in `dir`, kept out of git status. */
function facts(dir: string, value: Json = {}) {
  writeFileSync(join(dir, ".bootstrap-stub.json"), JSON.stringify(value));
  appendFileSync(join(dir, ".git", "info", "exclude"), "/.bootstrap-stub.json\n");
}

/** The stub git:land tasks in `dir`'s .config/mise/tasks/git/land/, and empty bootstrap facts, kept out of git status. */
function stubTasks(dir: string) {
  for (const verb of VERBS) {
    const file = join(dir, ".config", "mise", "tasks", "git", "land", verb);
    write(file, LAND);
    chmodSync(file, 0o755);
  }
  appendFileSync(join(dir, ".git", "info", "exclude"), "/.config/mise/tasks/git/\n");
  facts(dir);
}

/** The answer of `dir`'s git:land:<verb> stub. */
function canned(dir: string, verb: string, value: { exit: number; out: string }) {
  writeFileSync(join(dir, ".git", `stub-${verb}.json`), JSON.stringify(value));
}

function atOrigin(path: string): Json {
  return JSON.parse(git(origin, "show", `develop:${path}`));
}

function rowAtOrigin(id: string): Json {
  return atOrigin("docs/plans/index.json").plans.find((r: Json) => r.id === id);
}

/** The events of a plan's log in the base repo's log dir. */
function events(id: string): Json[] {
  const file = join(logs, "base", `${id}.jsonl`);
  if (!existsSync(file)) {
    return [];
  }
  return readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l));
}

/** The event names of a log, with phase events as name:phase. */
function trail(id: string): string[] {
  return events(id).map((e) => (e.phase ? `${e.event}:${e.phase}` : e.event));
}

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), "vwf-start-")));
  origin = join(root, "origin.git");
  base = join(root, "base");
  other = join(root, "other");
  logs = join(root, "logs");
  const bin = join(root, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "mise"), MISE);
  chmodSync(join(bin, "mise"), 0o755);
  writeFileSync(join(bin, "bootstrap"), BOOTSTRAP);
  chmodSync(join(bin, "bootstrap"), 0o755);
  writeFileSync(
    join(bin, "claude"),
    "#!/bin/sh\n[ \"$*\" = 'agents --json --all' ] && exec cat \"$FAKE_AGENTS\"\nexit 9\n",
  );
  chmodSync(join(bin, "claude"), 0o755);
  writeFileSync(join(root, "agents.json"), "[]");
  const gitconfig = join(root, "gitconfig");
  writeFileSync(gitconfig, "[init]\n\tdefaultBranch = develop\n[advice]\n\tdetachedHead = false\n");
  env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    GIT_CONFIG_GLOBAL: gitconfig,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Example Author",
    GIT_AUTHOR_EMAIL: "author@example.com",
    GIT_COMMITTER_NAME: "Example Author",
    GIT_COMMITTER_EMAIL: "author@example.com",
    PLAN_NOW: NOW,
    VWF_LOG_ROOT: logs,
    CLAUDE_CODE_SESSION_ID: SESSION,
    FAKE_AGENTS: join(root, "agents.json"),
  };
  delete env.RACE;
  delete env.RACE_AT;
  delete env.STUB_LANDING;
  delete env.STUB_LSP;
  delete env.STUB_LSP_ABSENT;
  git(root, "init", "-q", "--bare", "-b", "develop", origin);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("the format test", () => {
  it("refuses a repo with docs/plans/index.md before anything else", () => {
    seed({ rows: [row(A)], build: (s) => write(join(s, "docs", "plans", "index.md"), "# Plans\n") });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "refused", mode: null, claim: null });
    expect(r.json.message).toMatch(/old plan format.*migrate\.md/);
    expect(existsSync(logs)).toBe(false);
    expect(rowAtOrigin(A).status).toBe("APPROVED");
  });

  it("refuses a named folder holding index.md and no index.json", () => {
    seed({ rows: [] });
    write(join(base, "docs", "plans", "2026-10-01-old", "index.md"), "# Old\n");
    const r = start(["docs/plans/2026-10-01-old"]);
    expect(r.status).toBe(1);
    expect(r.json.message).toMatch(/old plan format/);
  });
});

describe("next", () => {
  it("returns nothing when no row is runnable", () => {
    seed({ rows: [row(A, { status: "COMPLETE" })] });
    const r = start(["next"]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "nothing", claim: null });
    expect(existsSync(logs)).toBe(false);
  });

  it("re-picks after a lost claim, closing the lost run's log", () => {
    seed({ rows: [row(A), row(B)] });
    const race = join(root, "race.sh");
    writeFileSync(
      race,
      [
        `cd "${other}"`,
        `PLAN_NOW=2026-11-13T01:00:00.000Z node "${PLAN}" set docs/plans/index.json plans.${A}.status RUNNING`,
        "git add -A && git commit -q -m 'docs: plan queue — other session' && git push -q origin develop",
        "",
      ]
        .join("\n"),
    );
    const r = start(["next"], { RACE: race });
    expect(r.status).toBe(0);
    expect(r.json).toMatchObject({ result: "ready", mode: "fresh", folder: `docs/plans/${B}` });
    expect(r.json.claim).toMatchObject({ claimed: true });
    expect(trail(A).slice(-3)).toEqual(["phase.end:claim", "stop", "run.end"]);
    expect(events(A).at(-1).outcome).toBe("claim-lost");
    expect(rowAtOrigin(B).status).toBe("RUNNING");
  });

  it("refuses a picked plan that fails a refusal, with no re-pick", () => {
    seed({
      rows: [row(A), row(B)],
      build: (s) => folder(s, `docs/plans/${A}`, (d) => d.units[2].depends_on = ["U1"]),
    });
    const r = start(["next"]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "refused", folder: `docs/plans/${A}` });
    expect(r.json.message).toMatch(new RegExp(`picked docs/plans/${A}: .*uncovered code unit`));
    expect(rowAtOrigin(B).status).toBe("APPROVED");
  });
});

describe("the refusals", () => {
  it("refuses a DRAFT folder", () => {
    seed({ rows: [row(A)], build: (s) => folder(s, `docs/plans/${A}`, (d) => d.status.state = "DRAFT") });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json.message).toMatch(/not approved.*\/vwf:change-plan/);
    expect(existsSync(logs)).toBe(false);
  });

  it("refuses a COMPLETE folder", () => {
    seed({ rows: [row(A)], build: (s) => folder(s, `docs/plans/${A}`, (d) => d.status.state = "COMPLETE") });
    expect(start([`docs/plans/${A}`]).json.message).toMatch(/COMPLETE: nothing to do/);
  });

  it("refuses a plan in a loop, with the ids of the loop", () => {
    seed({ rows: [row(A, { requires: [`docs/plans/${B}`] }), row(B, { requires: [`docs/plans/${A}`] })] });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json.message).toBe(`${A} is not runnable: loop: ${A}, ${B}`);
    expect(existsSync(logs)).toBe(false);
  });

  it("refuses an APPROVED folder with no row", () => {
    seed({ rows: [], build: (s) => folder(s, `docs/plans/${A}`) });
    expect(start([`docs/plans/${A}`]).json.message).toMatch(/not in the plan index/);
  });

  it("refuses a folder that is not on develop", () => {
    seed({ rows: [row(A)], skip: [A] });
    folder(base, `docs/plans/${A}`);
    expect(start([`docs/plans/${A}`]).json.message).toMatch(
      /is not on develop: .*land it by hand with the git:land tasks/,
    );
  });

  it("refuses a plan whose required change plan has not run", () => {
    seed({ rows: [row(A, { requires: [B] }), row(B)] });
    expect(start([`docs/plans/${A}`]).json.message).toMatch(`run /vwf:execute ${B} first`);
  });

  it("refuses an unresolvable requires entry", () => {
    seed({ rows: [row(A, { requires: ["2026-01-01-ghost"] })] });
    expect(start([`docs/plans/${A}`]).json.message).toMatch(/neither in the plan index nor archived/);
  });

  it("refuses an absent sibling target repo with the clone that fetches it", () => {
    seed({ rows: [row(A, { target_repo: "dock-app", kind: "cycle" })] });
    facts(base, {
      "repo.members": {
        "dock-app": { folder: "../dock-app", type: "sibling", url: "git@example.com:harbor/dock-app.git" },
      },
    });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json.message).toMatch(/git clone git@example.com:harbor\/dock-app.git \.\.\/dock-app/);
  });

  it("refuses an absent submodule target repo with the submodule update that fetches it", () => {
    seed({ rows: [row(A, { target_repo: "dock-app", kind: "cycle" })] });
    facts(base, { "repo.members": { "dock-app": { folder: "apps/dock-app", type: "submodule" } } });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json.message).toMatch(/git submodule update --init apps\/dock-app/);
  });

  it("refuses a target repo that repo.members does not list", () => {
    seed({ rows: [row(A, { target_repo: "dock-app", kind: "cycle" })] });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json.message).toMatch(/dock-app of .* is not listed in bootstrap's repo\.members/);
  });

  it("refuses a base with no .config/bootstrap/ with bootstrap's errors text", () => {
    seed({ rows: [row(A)] });
    rmSync(join(base, ".bootstrap-stub.json"));
    const r = startRaw([`docs/plans/${A}`, "--branch", "develop"]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/no \.config\/bootstrap\/ here: run bootstrap migrate/);
  });

  it("refuses when the working copy differs from the tip", () => {
    seed({ rows: [row(A)] });
    const file = join(base, "docs", "plans", A, "index.json");
    const doc = readJson(file);
    doc.title = "Edited locally";
    writeJson(file, doc);
    expect(start([`docs/plans/${A}`]).json.message).toMatch(/check out develop and pull/);
  });

  it("refuses a red validate", () => {
    seed({ rows: [row(A)], build: (s) => folder(s, `docs/plans/${A}`, (d) => d.release_levels[0].level = "HUGE") });
    expect(start([`docs/plans/${A}`]).json.message).toMatch(/plan\.mjs validate: release_levels/);
  });

  it("refuses an uncovered code unit and a misplaced review row", () => {
    seed({ rows: [row(A)], build: (s) => folder(s, `docs/plans/${A}`, (d) => d.units[2].depends_on = ["U1"]) });
    const m = start([`docs/plans/${A}`]).json.message;
    expect(m).toMatch(/uncovered code unit: no review row covers U2/);
    expect(m).toMatch(/review row placed wrong: R3 does not cover U2/);
  });

  it("refuses a RUNNING row whose worktree is not on this machine", () => {
    seed({
      rows: [row(A, { status: "RUNNING" })],
      build: (s) => folder(s, `docs/plans/${A}`, (d) => d.run = { worktree: ".worktrees/alpha", log: "x.jsonl" }),
    });
    expect(start([`docs/plans/${A}`]).json.message).toMatch(/another session is running/);
  });

  it("exits 2 on a usage error", () => {
    seed({ rows: [] });
    const r = start([]);
    expect(r.status).toBe(2);
    expect(r.json).toBeNull();
    expect(start(["next", "--continue-unknown-language"]).status).toBe(2);
    expect(startRaw(["next"]).status).toBe(2);
    expect(startRaw(["next", "--branch"]).status).toBe(2);
  });

  it("refuses a branch that does not exist on origin", () => {
    seed({ rows: [row(A)] });
    const r = start([`docs/plans/${A}`, "--branch", "main"]);
    expect(r.status).toBe(1);
    expect(r.json.message).toMatch(/origin\/main does not exist .*; the work branch is main/);
  });
});

describe("a fresh run", () => {
  it("runs a folder member's plan in the base repo, with no clone and no member branch", () => {
    seed({ rows: [row(A, { target_repo: "dock-yard" })] });
    facts(base, { "repo.members": { "dock-yard": { folder: "yard", type: "folder" } } });
    const r = start([`docs/plans/${A}`]);
    expect(r.json).toMatchObject({ result: "ready", mode: "fresh", claim: { claimed: true } });
    expect(rowAtOrigin(A).status).toBe("RUNNING");
  });

  it("stops when git:land:close fails, the log closed claim-failed", () => {
    seed({ rows: [row(A)], build: (s) => write(join(s, ".stub-hook-fail"), "") });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "refused", mode: "fresh", claim: { claimed: false, kind: "failed" } });
    expect(r.json.message).toMatch(/the claim failed: .*A hook failed/);
    expect(events(A).at(-1)).toMatchObject({ event: "run.end", outcome: "claim-failed" });
    expect(rowAtOrigin(A).status).toBe("APPROVED");
  });

  it("never reads a close with no result as claimed", () => {
    seed({ rows: [row(A)] });
    canned(base, "close", { exit: 0, out: "landed" });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "refused", claim: { claimed: false, kind: "failed" } });
    expect(events(A).at(-1)).toMatchObject({ event: "run.end", outcome: "claim-failed" });
  });

  it("gives the reason of an unpushed merge commit, never a retry", () => {
    seed({ rows: [row(A)] });
    const reason = "not pushed: run git push origin develop";
    canned(base, "close", {
      exit: 1,
      out: JSON.stringify({ landed: false, kind: "failed", reason, unpushed: true }),
    });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "refused", claim: { kind: "failed", unpushed: true } });
    expect(r.json.message).toMatch(/run git push origin develop; the merge commit is not pushed .* never retry/);
  });

  it("is pending when develop lands through a pull request, the log left open", () => {
    seed({ rows: [row(A)] });
    const r = start([`docs/plans/${A}`], { STUB_LANDING: "pr" });
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "pending", mode: "fresh" });
    expect(r.json.claim).toMatchObject({ kind: "pr", url: "https://example.com/pr/7" });
    expect(r.json.message).toMatch(/waits on its pull request https:\/\/example.com\/pr\/7/);
    expect(trail(A)).not.toContain("end");
    expect(rowAtOrigin(A).status).toBe("APPROVED");
  });

  it("claims on the local branch in a repo with no origin", () => {
    seed({ rows: [row(A)] });
    git(base, "remote", "remove", "origin");
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(0);
    expect(r.json).toMatchObject({ result: "ready", mode: "fresh" });
    expect(git(base, "log", "-1", "--format=%s", "develop^2")).toBe(`docs: plan queue — ${A} running`);
    expect(git(origin, "log", "-1", "--format=%s", "develop")).toBe("seed");
  });

  it("is ready: the row RUNNING and pushed, run set, the phases in order", () => {
    seed({ rows: [row(A)] });
    const r = start([`docs/plans/${A}`, "--worktree", ".worktrees/shared"]);
    expect(r.status).toBe(0);
    expect(r.json).toMatchObject({
      result: "ready",
      mode: "fresh",
      folder: `docs/plans/${A}`,
      kind: "change",
      has_code_unit: true,
      has_covers: false,
      projects: [],
      findings: [],
      open_questions: null,
    });
    expect(r.json).not.toHaveProperty("lsp");
    expect(r.json).not.toHaveProperty("priority");
    expect(r.json.claim).toMatchObject({ claimed: true });
    expect(rowAtOrigin(A).status).toBe("RUNNING");
    expect(atOrigin(`docs/plans/${A}/index.json`).run.worktree).toBe(".worktrees/shared");
    expect(trail(A)).toEqual([
      "run.start",
      "plan.snapshot",
      "phase.start:checks",
      "phase.end:checks",
      "phase.start:claim",
      "phase.end:claim",
    ]);
    expect(events(A)[0]).toMatchObject({ mode: "fresh" });
    const [ps, pe] = events(A).slice(2, 4);
    expect(Date.parse(ps.started)).toBeLessThanOrEqual(Date.parse(pe.ended));
    expect(Date.parse(pe.ended)).toBeLessThanOrEqual(Date.parse(ps.ts));
  });

  it("is blocked on a blocking row: no claim, the log closed", () => {
    seed({ rows: [row(A)], config: "repo:\n  stack:\n    template: repo/custom\n" });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "blocked", claim: null });
    expect(r.json.findings).toEqual(
      expect.arrayContaining([expect.objectContaining({ rule: "custom-pin", severity: "blocking" })]),
    );
    expect(r.json.findings.every((f: Json) => f.severity === "blocking")).toBe(true);
    expect(rowAtOrigin(A).status).toBe("APPROVED");
    expect(trail(A).slice(-2)).toEqual(["stop", "run.end"]);
    expect(events(A).at(-1).outcome).toBe("blocked");
  });

  /** Two registry projects with no path (D11): their folders are bootstrap's, in `facts`. */
  function projectSeed(folders: Json) {
    seed({
      rows: [row(A)],
      config: "projects:\n  tool:\n    stack:\n      template: unresolved\n",
      build: (s) =>
        write(
          join(s, "docs", "blueprint", "registry.yaml"),
          "vwf_registry: 3\nprojects:\n  - name: tool\n    platforms: [cli]\n  - name: site\n    platforms: [site]\n",
        ),
    });
    facts(base, folders);
  }

  it("scopes the checks by the owns paths, each project by its bootstrap folder; a degraded row never stops", () => {
    projectSeed({ "repo.projects.tool.folder": "scripts", "repo.projects.site.folder": "web" });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(0);
    expect(r.json).toMatchObject({ result: "ready", mode: "fresh", projects: ["tool"], claim: { claimed: true } });
    expect(r.json.findings).toEqual([]);
    expect(rowAtOrigin(A).status).toBe("RUNNING");
  });

  it("skips a project bootstrap has no repo.projects entry for (D26)", () => {
    projectSeed({ "repo.projects.site.folder": "web" });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(0);
    expect(r.json).toMatchObject({ result: "ready", projects: [] });
  });

  it("reads a folder member's project folder in the base repo", () => {
    seed({
      rows: [row(A)],
      config: "projects:\n  tool:\n    repo: dock-yard\n",
      build: (s) =>
        write(
          join(s, "docs", "blueprint", "registry.yaml"),
          "vwf_registry: 3\nprojects:\n  - name: tool\n    platforms: [cli]\n",
        ),
    });
    facts(base, {
      "repo.members": { "dock-yard": { folder: "yard", type: "folder" } },
      "repo.projects.tool.folder": "scripts",
    });
    const r = start([`docs/plans/${A}`]);
    expect(r.json).toMatchObject({ result: "ready", projects: ["tool"] });
  });

  it("a failed describe stops the checks with bootstrap's errors text, no claim", () => {
    projectSeed({ "repo.projects.tool.folder": "scripts", "describe": "fail" });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/bootstrap describe failed/);
    expect(rowAtOrigin(A).status).toBe("APPROVED");
  });

  it("refuses a lost claim under a named folder", () => {
    seed({ rows: [row(A)] });
    const race = join(root, "race.sh");
    writeFileSync(
      race,
      [
        `cd "${other}"`,
        `PLAN_NOW=2026-11-13T01:00:00.000Z node "${PLAN}" set docs/plans/index.json plans.${A}.status RUNNING`,
        "git add -A && git commit -q -m 'docs: plan queue — other session' && git push -q origin develop",
        "",
      ]
        .join("\n"),
    );
    const r = start([`docs//plans/${A}`], { RACE: race });
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "refused", claim: { claimed: false, kind: "lost" } });
    expect(events(A).at(-1).outcome).toBe("claim-lost");
  });
});

describe("the LSP check (lsp-check D4, D14, D17, D19, D23)", () => {
  const MISSING = "kite-ls: kite-ls not found - run MISE_ENV=dev mise install";
  const LSP = { STUB_LSP: MISSING };

  /** A plan of edit units alone: U2 made an edit unit. */
  function editSeed(over: Partial<Seed> = {}) {
    seed({ rows: [row(A)], build: (s) => folder(s, `docs/plans/${A}`, (d) => d.units[1].kind = "edit"), ...over });
  }

  it("blocks a fresh plan with a code unit: no log start, no claim", () => {
    seed({ rows: [row(A)] });
    const r = start([`docs/plans/${A}`], LSP);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "blocked", mode: "fresh", has_code_unit: true, claim: null });
    expect(r.json.findings).toEqual([
      expect.objectContaining({ rule: "lsp-check", severity: "degraded", subject: "kite-ls", message: MISSING }),
    ]);
    expect(r.json.message).toBe(`docs/plans/${A}: LSP check: kite-ls — run MISE_ENV=dev mise install`);
    expect(existsSync(join(logs, "base", `${A}.jsonl`))).toBe(false);
    expect(rowAtOrigin(A).status).toBe("APPROVED");
  });

  it("blocks on an absent code:lsp:check task (D2)", () => {
    seed({ rows: [row(A)] });
    const r = start([`docs/plans/${A}`], { STUB_LSP_ABSENT: "1" });
    expect(r.json).toMatchObject({ result: "blocked", claim: null });
    expect(r.json.message).toMatch(/LSP check: code:lsp:check — run bootstrap sync/);
  });

  it("takes the blocking path when a blocking row is beside it, the message naming both (D19)", () => {
    seed({ rows: [row(A)], config: "repo:\n  stack:\n    template: repo/custom\n" });
    const r = start([`docs/plans/${A}`], LSP);
    expect(r.json).toMatchObject({ result: "blocked", claim: null });
    expect(r.json.message).toMatch(/blocking findings: .*custom-pin.*; LSP check: kite-ls — /);
    expect(r.json.findings.map((f: Json) => f.rule)).toEqual(expect.arrayContaining(["custom-pin", "lsp-check"]));
    expect(trail(A).slice(-2)).toEqual(["stop", "run.end"]);
    expect(events(A).at(-1).outcome).toBe("blocked");
  });

  it("goes on for a plan of edit units, the row in findings and one lsp-check event (D23)", () => {
    editSeed();
    const r = start([`docs/plans/${A}`], LSP);
    expect(r.status).toBe(0);
    expect(r.json).toMatchObject({ result: "ready", has_code_unit: false, claim: { claimed: true } });
    expect(r.json.findings).toEqual([expect.objectContaining({ rule: "lsp-check", subject: "kite-ls" })]);
    expect(trail(A)).toEqual([
      "run.start",
      "plan.snapshot",
      "phase.start:checks",
      "phase.end:checks",
      "lsp-check",
      "phase.start:claim",
      "phase.end:claim",
    ]);
    expect(events(A)[4]).toMatchObject({
      subject: "kite-ls",
      message: MISSING,
      remedy: "run MISE_ENV=dev mise install",
    });
  });

  it("keeps all three keys of an lsp-check event whose captured value starts with --", () => {
    editSeed();
    const line = "--evil-ls: --evil-ls not found - run mise install";
    const r = start([`docs/plans/${A}`], { STUB_LSP: line });
    expect(r.json).toMatchObject({ result: "ready", findings: [expect.objectContaining({ subject: "--evil-ls" })] });
    const e = events(A)[4];
    expect(e).toMatchObject({ subject: " --evil-ls", message: ` ${line}`, remedy: "run mise install" });
    expect(Object.keys(e).sort()).toEqual(
      ["agent", "event", "message", "remedy", "run", "session", "subject", "ts"],
    );
  });

  it("keeps no degraded row of another rule, and blocks on none (D17)", () => {
    seed({
      rows: [row(A)],
      config: "projects:\n  tool:\n    stack:\n      template: unresolved\n",
      build: (s) =>
        write(
          join(s, "docs", "blueprint", "registry.yaml"),
          "vwf_registry: 3\nprojects:\n  - name: tool\n    platforms: [cli]\n",
        ),
    });
    facts(base, { "repo.projects.tool.folder": "scripts" });
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(0);
    expect(r.json).toMatchObject({ result: "ready", findings: [] });
    expect(trail(A)).not.toContain("lsp-check");
  });

  it("changes nothing with no lsp-check row", () => {
    seed({ rows: [row(A)] });
    const r = start([`docs/plans/${A}`]);
    expect(r.json).toMatchObject({ result: "ready", findings: [] });
    expect(trail(A)).not.toContain("lsp-check");
  });
});

describe("a resume", () => {
  function resumeSeed() {
    seed({
      rows: [row(A, { status: "RUNNING" })],
      build: (s) => folder(s, `docs/plans/${A}`, (d) => d.run = { worktree: ".worktrees/alpha", log: "x.jsonl" }),
    });
    folder(join(base, ".worktrees", "alpha"), `docs/plans/${A}`, (d) => {
      d.status = { state: "BLOCKED", detail: "UNRESOLVED: which store" };
      d.units[0].status = "green";
      d.gaps = [
        { id: "G1", unit: "U1", stage: "", text: "QUESTION Q1: which store?", state: "open" },
        { id: "G2", unit: "U1", stage: "", text: "a plain gap", state: "open" },
      ];
    });
    const log = join(logs, "base", `${A}.jsonl`);
    write(
      log,
      [
        { event: "question", id: "Q2", unit: "U1", text: "t", options: "o", why: "w" },
        { event: "question", id: "Q3", unit: "U2", text: "t3", options: "o3", why: "w3" },
        { event: "answer", id: "Q3", decision: "D2" },
      ]
        .map((e) => JSON.stringify(e))
        .join("\n") + "\n",
    );
    return log;
  }

  it("is ready with no claim and the open questions filled", () => {
    resumeSeed();
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(0);
    expect(r.json).toMatchObject({ result: "ready", mode: "resume", claim: null });
    expect(r.json.open_questions).toEqual({
      gaps: ["G1"],
      events: [{ id: "Q2", unit: "U1", text: "t", options: "o", why: "w" }],
      stopped_outside: false,
    });
    expect(trail(A).slice(-4)).toEqual(["run.start", "plan.snapshot", "phase.start:checks", "phase.end:checks"]);
    expect(events(A).at(-4)).toMatchObject({
      mode: "resume",
      folder: join(base, ".worktrees", "alpha", "docs", "plans", A),
    });
  });

  it("reads stopped_outside true when the last run.start has no run.end", () => {
    const log = resumeSeed();
    write(
      log,
      [{ event: "run.start" }, { event: "stop" }, { event: "run.end" }, { event: "run.start" }]
        .map((e) => JSON.stringify(e))
        .join("\n") + "\n",
    );
    const r = start([`docs/plans/${A}`]);
    expect(r.json.open_questions.stopped_outside).toBe(true);
  });

  it("reads stopped_outside false when the last run.start has a run.end", () => {
    const log = resumeSeed();
    write(
      log,
      [{ event: "run.start" }, { event: "stop" }, { event: "run.end" }].map((e) => JSON.stringify(e)).join("\n") + "\n",
    );
    const r = start([`docs/plans/${A}`]);
    expect(r.json.open_questions.stopped_outside).toBe(false);
  });

  it("stops a resume of a plan with a code unit on an lsp-check row (lsp-check D14)", () => {
    resumeSeed();
    const r = start([`docs/plans/${A}`], { STUB_LSP: "kite-ls: kite-ls not found - run MISE_ENV=dev mise install" });
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ result: "blocked", mode: "resume", claim: null });
    expect(r.json.message).toMatch(/LSP check: kite-ls — run MISE_ENV=dev mise install/);
    expect(trail(A).slice(-4)).toEqual(["phase.start:checks", "phase.end:checks", "stop", "run.end"]);
    expect(events(A).at(-1).outcome).toBe("blocked");
  });

  /** A marker of another session that names the plan log. */
  function marked() {
    const log = resumeSeed();
    const marker = join(logs, "active", "other-session");
    write(marker, `${log}\n20261113-010000-othersess\n`);
    return marker;
  }

  it("refuses while the session of another marker is live", () => {
    const marker = marked();
    writeFileSync(join(root, "agents.json"), JSON.stringify([{ sessionId: "other-session", pid: process.pid }]));
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json.message).toMatch(/another session is running/);
    expect(existsSync(marker)).toBe(true);
  });

  it("removes the marker of a session that ended, and goes on", () => {
    const marker = marked();
    writeFileSync(join(root, "agents.json"), JSON.stringify([{ sessionId: "other-session" }]));
    expect(start([`docs/plans/${A}`]).json).toMatchObject({ result: "ready", mode: "resume" });
    expect(existsSync(marker)).toBe(false);
  });

  it("refuses with that reason when claude cannot say whether the session is live", () => {
    const marker = marked();
    rmSync(join(root, "agents.json"));
    const r = start([`docs/plans/${A}`]);
    expect(r.status).toBe(1);
    expect(r.json.message).toMatch(/claude agents failed/);
    expect(existsSync(marker)).toBe(true);
  });
});

describe("a resume of a landing that is not complete", () => {
  const LIVE = `docs/plans/${A}`;
  const ARCHIVED = `docs/plans/archived/${A}`;
  const worktree = () => join(base, ".worktrees", "alpha");

  /** A RUNNING row, and the run's real worktree on its branch. */
  function running() {
    seed({
      rows: [row(A, { status: "RUNNING" })],
      build: (s) =>
        folder(s, LIVE, (d) => d.run = { worktree: ".worktrees/alpha", log: `~/Library/Caches/vwf/base/${A}.jsonl` }),
    });
    git(base, "worktree", "add", "-q", "-b", "alpha", worktree());
  }

  /** The status commit of the landing in the worktree, the folder then at `path`. */
  function finish(path = LIVE, state = "COMPLETE") {
    const file = join(worktree(), LIVE, "index.json");
    const doc = readJson(file);
    doc.status = { state, detail: state };
    writeJson(file, doc);
    if (path !== LIVE) {
      mkdirSync(dirname(join(worktree(), path)), { recursive: true });
      git(worktree(), "mv", LIVE, path);
    }
    git(worktree(), "add", "-A");
    git(worktree(), "commit", "-q", "-m", "docs: complete");
  }

  const merge = () => git(base, "merge", "-q", "--no-ff", "-m", "merge", "alpha");
  const push = () => git(base, "push", "-q", "origin", "develop");

  it.each([
    ["COMPLETE at the tip", LIVE],
    ["archived at the tip", ARCHIVED],
    ["archived at the tip under a number", `${ARCHIVED}-2`],
  ])("is ready for a folder %s", (_, path) => {
    running();
    finish(path);
    merge();
    push();
    const r = start([LIVE, "--parent", "parent-1"]);
    expect(r.status).toBe(0);
    expect(r.json).toMatchObject({
      result: "ready",
      mode: "resume",
      folder: path,
      completion: true,
      merged: true,
      claim: null,
      parent: "parent-1",
    });
    expect(rowAtOrigin(A).status).toBe("RUNNING");
  });

  it.each([["COMPLETE", LIVE], ["archived", ARCHIVED]])(
    "is ready for a folder %s in the worktree, merged and unpushed, or not merged",
    (_, path) => {
      running();
      finish(path);
      expect(start([LIVE]).json).toMatchObject({ result: "ready", folder: path, completion: true, merged: false });
      merge();
      expect(start([LIVE]).json).toMatchObject({ result: "ready", folder: path, completion: true, merged: true });
      expect(events(A).at(-2)).toMatchObject({ event: "run.start", mode: "resume", folder: join(worktree(), path) });
    },
  );

  it("runs no checks, so none blocks it", () => {
    running();
    finish();
    const r = start([LIVE], { STUB_LSP: "kite-ls: kite-ls not found - run MISE_ENV=dev mise install" });
    expect(r.json).toMatchObject({ result: "ready", completion: true, has_code_unit: true, findings: [] });
    expect(trail(A)).toEqual(["run.start", "plan.snapshot"]);
  });

  it("is an ordinary resume with no status commit: a COMPLETE that is not committed, or one reverted", () => {
    running();
    const file = join(worktree(), LIVE, "index.json");
    const doc = readJson(file);
    doc.status.state = "COMPLETE";
    writeJson(file, doc);
    expect(start([LIVE]).json).toMatchObject({ mode: "resume", completion: false, merged: null });
    finish();
    git(worktree(), "revert", "--no-edit", "HEAD");
    expect(start([LIVE]).json).toMatchObject({ mode: "resume", completion: false, merged: null });
  });

  it("refuses an archive move that is not committed, and says to commit it", () => {
    running();
    mkdirSync(join(worktree(), "docs", "plans", "archived"));
    git(worktree(), "mv", LIVE, ARCHIVED);
    const r = start([LIVE]);
    expect(r.json).toMatchObject({ result: "refused", completion: false });
    expect(r.json.message).toMatch(/commit that move there, then re-run/);
  });

  it("refuses with what to do when the worktree does not exist", () => {
    running();
    finish(ARCHIVED);
    merge();
    git(base, "worktree", "remove", worktree());
    const unpushed = start([LIVE]);
    expect(unpushed.status).toBe(1);
    expect(unpushed.json).toMatchObject({ result: "refused", completion: false });
    expect(unpushed.json.message).toMatch(
      /worktree .*alpha does not exist.* run git push origin develop in .*, then make/,
    );
    push();
    const { message } = start([LIVE]).json;
    expect(message).toMatch(new RegExp(`plan-management complete ${ARCHIVED} .*git:land:open`));
    expect(message).not.toMatch(/git push/);
  });

  it("refuses while the session of another marker is live, and when nothing shows it", () => {
    running();
    finish();
    write(join(logs, "active", "other-session"), `${join(logs, "base", `${A}.jsonl`)}\nrun\n`);
    writeFileSync(join(root, "agents.json"), JSON.stringify([{ sessionId: "other-session", pid: process.pid }]));
    expect(start([LIVE]).json.message).toMatch(/another session is running/);
    rmSync(join(root, "agents.json"));
    expect(start([LIVE]).json.message).toMatch(/claude agents failed/);
  });

  it("does not take a folder that was archived and not run for a finished one", () => {
    running();
    finish(ARCHIVED, "ARCHIVED");
    merge();
    push();
    expect(start([LIVE]).json).toMatchObject({ result: "refused", completion: false });
    expect(start([LIVE]).json.message).toMatch(/is archived: nothing to do/);
  });
});

describe("the landing lock around the claim", () => {
  const lockFile = () => join(logs, "base", "landing.lock");

  function held(over: Json = {}) {
    writeJson(lockFile(), {
      root: base,
      session: "other-session",
      plan: B,
      pid: process.pid,
      pid_started: null,
      at: new Date().toISOString(),
      ...over,
    });
  }

  /** The lock of a process that is gone. */
  const DEAD = { pid: 2 ** 30 };

  it("holds the lock during the claim, releases it, and returns the parent", () => {
    seed({ rows: [row(A)] });
    const race = join(root, "race.sh");
    writeFileSync(race, `cp "${lockFile()}" "${join(root, "seen.json")}"\n`);
    const r = start([`docs/plans/${A}`, "--parent", "parent-1"], { RACE: race });
    expect(r.json).toMatchObject({ result: "ready", parent: "parent-1" });
    expect(readJson(join(root, "seen.json"))).toMatchObject({ session: SESSION, plan: A, root: base });
    expect(existsSync(lockFile())).toBe(false);
    expect(events(A)[0]).toMatchObject({ event: "run.start", parent: "parent-1" });
  });

  it("releases the lock after a failed claim; parent is null with no --parent", () => {
    seed({ rows: [row(A)], build: (s) => write(join(s, ".stub-hook-fail"), "") });
    expect(start([`docs/plans/${A}`]).json).toMatchObject({ claim: { kind: "failed" }, parent: null });
    expect(existsSync(lockFile())).toBe(false);
  });

  it("is locked when the wait ends, the holder on stderr, the plan still APPROVED", () => {
    seed({ rows: [row(A)] });
    held();
    const r = start([`docs/plans/${A}`], { VWF_LOCK_WAIT_S: "1" });
    expect(r.json).toMatchObject({ result: "refused", claim: { claimed: false, kind: "locked", holder: { plan: B } } });
    expect(r.stderr).toMatch(new RegExp(`waiting for the landing lock of ${B}`));
    expect(rowAtOrigin(A).status).toBe("APPROVED");
    expect(readJson(lockFile()).session).toBe("other-session");
  });

  it("replaces a dead lock whose plan left nothing", () => {
    seed({ rows: [row(A), row(B, { status: "RUNNING" })] });
    held(DEAD);
    const r = start([`docs/plans/${A}`]);
    expect(r.json).toMatchObject({ result: "ready" });
    expect(r.stderr).toMatch(/replaced the dead landing lock/);
  });

  it("is held by a dead lock with a merge open in the main checkout", () => {
    seed({ rows: [row(A)] });
    git(base, "checkout", "-q", "-b", "side");
    git(base, "commit", "-q", "--allow-empty", "-m", "side");
    git(base, "checkout", "-q", "develop");
    git(base, "merge", "-q", "--no-ff", "--no-commit", "side");
    held(DEAD);
    const r = start([`docs/plans/${A}`]);
    expect(r.json).toMatchObject({ result: "refused", claim: { kind: "held", holder: { plan: B } } });
    expect(r.json.message).toMatch(/a merge is open in /);
    expect(readJson(lockFile()).plan).toBe(B);
  });

  it.each([
    ["at its live path", `docs/plans/${B}`],
    ["archived", `docs/plans/archived/${B}`],
  ])("is held by a dead lock whose plan is merged %s with no completion", (_, path) => {
    seed({
      rows: [row(A), row(B, { status: "RUNNING" })],
      skip: [B],
      build: (s) => folder(s, path, (d) => d.status.state = "COMPLETE"),
    });
    held(DEAD);
    const r = start([`docs/plans/${A}`]);
    expect(r.json).toMatchObject({ result: "refused", claim: { kind: "held" } });
    expect(r.json.message).toMatch(/its completion is not written/);
  });

  it("looks in the member repo that the dead plan lands in", () => {
    seed({ rows: [row(A), row(B, { status: "RUNNING", target_repo: "dock-app" })], skip: [B] });
    facts(base, { "repo.members": { "dock-app": { folder: "../dock-app", type: "sibling", url: origin } } });
    const member = join(root, "dock-app");
    git(root, "init", "-q", "-b", "trunk", member);
    folder(member, `docs/plans/${B}`, (d) => d.status.state = "COMPLETE");
    git(member, "add", "-A");
    git(member, "commit", "-q", "-m", "merged");
    facts(member);
    held(DEAD);
    expect(start([`docs/plans/${A}`]).json.message).toMatch(/pass --member-branch/);
    const r = start([`docs/plans/${A}`, "--member-branch", "trunk"]);
    expect(r.json.claim).toMatchObject({ kind: "held", reason: expect.stringMatching(/is merged in .*dock-app/) });
  });

  it("is held by a dead lock of another checkout", () => {
    seed({ rows: [row(A)] });
    held({ ...DEAD, root: "/elsewhere/base" });
    expect(start([`docs/plans/${A}`]).json.claim).toMatchObject({
      kind: "held",
      reason: expect.stringMatching(/elsewhere/),
    });
  });

  it("refuses the claim when the local branch has commits that origin does not have", () => {
    seed({ rows: [row(A)] });
    git(base, "commit", "-q", "--allow-empty", "-m", "local only");
    const r = start([`docs/plans/${A}`]);
    expect(r.json).toMatchObject({ result: "refused", claim: { kind: "failed", unpushed: true } });
    expect(r.json.message).toMatch(/is ahead of origin\/develop: run git push origin develop/);
    expect(r.json.message).toMatch(/no claim was made — do what the reason says, then re-run/);
    expect(r.json.message).not.toMatch(/merge commit is not pushed/);
    expect(existsSync(lockFile())).toBe(false);
  });

  it("says to merge first when the local branch diverged, and names no merge commit", () => {
    seed({ rows: [row(A)] });
    git(other, "commit", "-q", "--allow-empty", "-m", "theirs");
    git(other, "push", "-q", "origin", "develop");
    git(base, "commit", "-q", "--allow-empty", "-m", "local only");
    const { message } = start([`docs/plans/${A}`]).json;
    expect(message).toMatch(/have diverged: merge origin\/develop, then run git push .*; no claim was made/);
    expect(message).not.toMatch(/merge commit is not pushed/);
  });

  it("is busy after five conflicts, the plan still APPROVED", () => {
    seed({ rows: [row(A)] });
    const out = { landed: false, kind: "conflict", files: ["docs/plans/index.json"], reason: "conflicts" };
    canned(base, "close", { exit: 1, out: JSON.stringify(out) });
    expect(start(["next"]).json).toMatchObject({ result: "refused", claim: { kind: "busy" } });
    expect(rowAtOrigin(A).status).toBe("APPROVED");
  });
});
