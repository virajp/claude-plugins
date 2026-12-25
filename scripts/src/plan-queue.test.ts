/**
 * vwf's plan.mjs queue verbs — pick, resolve, graph and claim — run for real over
 * temp repos with a bare `origin`: the base's main checkout, and a second
 * clone standing in for another session. Every fixture name is invented.
 */
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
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

const SCRIPT = join(
  import.meta.dirname,
  "..",
  "..",
  "plugins",
  "vwf",
  "skills",
  "plan-management",
  "scripts",
  "plan.mjs",
);
const LIB = join(dirname(SCRIPT), "lib", "land.mjs");
const FOLDERS = join(import.meta.dirname, "fixtures", "plan-script");

/** The time PLAN_NOW pins for every run of the script. */
const NOW = "2026-11-13T02:00:00.000Z";

/** A parsed plan file. */
type Json = any;

let root: string;
let origin: string;
let base: string;
let other: string;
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

/** A `mise` that runs `run git:land:<verb> -- <args>` as that stub file of its cwd. */
const MISE = `#!/bin/sh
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
 * .bootstrap-stub.json of its cwd (a key it lacks reads null); with no such
 * file it exits 2 as a repo with no .config/bootstrap/ does.
 */
const BOOTSTRAP = `#!${process.execPath}
const { existsSync, readFileSync } = require("node:fs");
const [cmd, sub, key, flag] = process.argv.slice(2);
const out = (ok, code, data, errors) => {
  process.stdout.write(JSON.stringify({ contract: 1, command: "config get", ok, code, data, errors, warnings: [] }) + "\\n");
  process.exit(code);
};
if (cmd !== "config" || sub !== "get" || flag !== "--json") {
  out(false, 2, null, [{ code: "usage", message: "the stub answers config get only" }]);
}
if (!existsSync(".bootstrap-stub.json")) {
  out(false, 2, null, [{ code: "config", message: "no .config/bootstrap/ here: run bootstrap migrate" }]);
}
const facts = JSON.parse(readFileSync(".bootstrap-stub.json", "utf8"));
out(true, 0, { key, value: key in facts ? facts[key] : null, source: "file" }, []);
`;

function git(cwd: string, ...args: string[]) {
  const r = spawnSync("git", args, { cwd, env, encoding: "utf8" });
  if (r.status !== 0) {
    throw new Error(`git ${args.join(" ")} in ${cwd}: ${r.stderr}`);
  }
  return r.stdout.trim();
}

/** Runs plan.mjs; a queue verb with no --branch gets --branch develop. */
function plan(cwd: string, args: string[], extra: NodeJS.ProcessEnv = {}) {
  const queue = ["pick", "resolve", "graph", "claim"].includes(args[0] ?? "") && !args.includes("--branch");
  return planRaw(cwd, queue ? [...args, "--branch", "develop"] : args, extra);
}

function planRaw(cwd: string, args: string[], extra: NodeJS.ProcessEnv = {}) {
  const r = spawnSync("node", [SCRIPT, ...args], {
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

/** A change folder copied from the plan-script fixture, in `repo`. */
function changeFolder(repo: string, path: string) {
  cpSync(join(FOLDERS, "change"), join(repo, path), { recursive: true });
}

/** A cycle folder whose covers list is `covers`, in `repo`. */
function cycleFolder(repo: string, path: string, covers: string[]) {
  cpSync(join(FOLDERS, "cycle"), join(repo, path), { recursive: true });
  const file = join(repo, path, "index.json");
  const doc = JSON.parse(readFileSync(file, "utf8"));
  doc.covers = covers;
  writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
}

/**
 * Commit the seed on develop and push it, then clone the base and the other
 * session. `build` writes into the seed checkout; a row whose folder it does
 * not write gets a change folder.
 */
function seed(rows: Json[], build: (seed: string) => void = () => {}, config = "after_landing: []\n") {
  const s = join(root, "seed");
  git(root, "clone", "-q", origin, s);
  git(s, "symbolic-ref", "HEAD", "refs/heads/develop");
  write(join(s, ".config", "vwf.yaml"), config);
  write(join(s, "docs", "plans", "index.json"), `${JSON.stringify({ format: 1, plans: rows }, null, 2)}\n`);
  build(s);
  for (const r of rows) {
    if (!r.target_repo && !readExists(join(s, r.folder, "index.json"))) {
      changeFolder(s, r.folder);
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

/** The answer or the warning of `dir`'s git:land:<verb> stub. */
function canned(
  dir: string,
  verb: string,
  value: { exit?: number; out?: string; err?: string; name?: string; warning?: string },
) {
  writeFileSync(join(dir, ".git", `stub-${verb}.json`), JSON.stringify(value));
}

/** Each call of a git:land stub in `dir`: [verb, name, ...flags]. */
function calls(dir: string): string[][] {
  const file = join(dir, ".git", "stub-tasks.log");
  return readExists(file) ? readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : [];
}

function readExists(file: string) {
  try {
    readFileSync(file);
    return true;
  } catch {
    return false;
  }
}

/** A file's text at origin/develop, fetched fresh. */
function atOrigin(path: string): string {
  return git(origin, "show", `develop:${path}`);
}

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), "vwf-queue-")));
  origin = join(root, "origin.git");
  base = join(root, "base");
  other = join(root, "other");
  const bin = join(root, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "mise"), MISE);
  chmodSync(join(bin, "mise"), 0o755);
  writeFileSync(join(bin, "bootstrap"), BOOTSTRAP);
  chmodSync(join(bin, "bootstrap"), 0o755);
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
  };
  delete env.RACE;
  delete env.RACE_AT;
  delete env.STUB_LANDING;
  git(root, "init", "-q", "--bare", "-b", "develop", origin);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("pick", () => {
  it("orders by date prefix, then name, and reads no priority", () => {
    seed([
      row("2026-11-03-late", { priority: 1 }),
      row("2026-11-02-beta"),
      row("2026-11-02-alpha"),
    ]);
    const r = plan(base, ["pick"]);
    expect(r.status).toBe(0);
    expect(r.json).toEqual({
      pick: { folder: "docs/plans/2026-11-02-alpha", kind: "change" },
    });
  });

  it("never picks a RUNNING row", () => {
    seed([
      row("2026-11-01-running", { status: "RUNNING", started: NOW }),
      row("2026-11-05-waiting"),
    ]);
    const r = plan(base, ["pick"]);
    expect(r.status).toBe(0);
    expect(r.json.pick.folder).toBe("docs/plans/2026-11-05-waiting");
  });

  it("lists what each APPROVED row waits on when nothing is runnable", () => {
    seed([
      row("2026-11-01-running", { status: "RUNNING", started: NOW }),
      row("2026-11-02-next", { requires: ["docs/plans/2026-11-01-running"] }),
      row("2026-11-03-lost", { requires: ["docs/plans/2026-01-01-nowhere"] }),
    ]);
    const r = plan(base, ["pick"]);
    expect(r.status).toBe(1);
    expect(r.json.nothing).toEqual([
      { folder: "docs/plans/2026-11-02-next", waits: ["2026-11-01-running: row is RUNNING"] },
      { folder: "docs/plans/2026-11-03-lost", waits: [expect.stringMatching(/unresolvable/)] },
    ]);
  });

  it("never takes a row in a loop, and names the loop", () => {
    const [a, b] = ["2026-11-01-a", "2026-11-02-b"];
    const loop = [row(a, { requires: [`docs/plans/${b}`] }), row(b, { requires: [`docs/plans/${a}`] })];
    seed([...loop, row("2026-11-03-free")]);
    expect(plan(base, ["pick"]).json.pick.folder).toBe("docs/plans/2026-11-03-free");
    write(join(base, "docs", "plans", "index.json"), JSON.stringify({ format: 1, plans: loop }));
    git(base, "commit", "-q", "-a", "-m", "the loop alone");
    git(base, "push", "-q", "origin", "develop");
    const r = plan(base, ["pick"]);
    expect(r.status).toBe(1);
    expect(r.json.nothing).toEqual([
      { folder: `docs/plans/${a}`, waits: [`loop: ${a}, ${b}`] },
      { folder: `docs/plans/${b}`, waits: [`loop: ${b}, ${a}`] },
    ]);
  });

  it("reads the tip, not the working copy", () => {
    seed([row("2026-11-01-only", { status: "RUNNING", started: NOW })]);
    const local = join(base, "docs", "plans", "index.json");
    const doc = JSON.parse(readFileSync(local, "utf8"));
    doc.plans[0].status = "APPROVED";
    writeFileSync(local, JSON.stringify(doc));
    const r = plan(base, ["pick"]);
    expect(r.status).toBe(1);
    expect(r.json).toEqual({ nothing: [] });
  });

  it("finds nothing when the tip has no plan index", () => {
    seed([], (s) => rmSync(join(s, "docs", "plans", "index.json")));
    const r = plan(base, ["pick"]);
    expect(r.status).toBe(1);
    expect(r.json).toEqual({ nothing: [] });
  });
});

describe("resolve", () => {
  const ID = "2026-11-10-target";

  it("satisfies a change requirement on a COMPLETE row", () => {
    seed([
      row("2026-11-01-done", { status: "COMPLETE", started: NOW, ended: NOW }),
      row(ID, { requires: ["docs/plans/2026-11-01-done"] }),
    ]);
    const r = plan(base, ["resolve", `docs/plans/${ID}`]);
    expect(r.status).toBe(0);
    expect(r.json).toEqual({
      runnable: true,
      entries: [{
        entry: "2026-11-01-done",
        kind: "change",
        satisfied: true,
        reason: "2026-11-01-done: row is COMPLETE",
      }],
    });
  });

  it("satisfies an archived folder with no row, read from the tip", () => {
    seed([row(ID, { requires: ["docs/plans/2026-11-01-swept", "docs/plans/2026-11-02-old"] })], (s) => {
      changeFolder(s, "docs/plans/archived/2026-11-01-swept");
      write(join(s, "docs", "plans", "archived", "2026-11-02-old", "plan.md"), "# old format\n");
    });
    const r = plan(base, ["resolve", ID]);
    expect(r.status).toBe(0);
    expect(r.json.entries.map((e: Json) => [e.entry, e.kind, e.satisfied])).toEqual([
      ["2026-11-01-swept", "change", true],
      ["2026-11-02-old", null, true],
    ]);
  });

  it("does not see an archived folder that is only on disk", () => {
    seed([row(ID, { requires: ["docs/plans/2026-11-01-local"] })]);
    changeFolder(base, "docs/plans/archived/2026-11-01-local");
    const r = plan(base, ["resolve", ID]);
    expect(r.status).toBe(1);
    expect(r.json.entries[0].reason).toMatch(/unresolvable/);
  });

  it("does not satisfy a change requirement on an APPROVED row", () => {
    seed([row("2026-11-01-first"), row(ID, { requires: ["docs/plans/2026-11-01-first"] })]);
    const r = plan(base, ["resolve", ID]);
    expect(r.status).toBe(1);
    expect(r.json).toEqual({
      runnable: false,
      entries: [{
        entry: "2026-11-01-first",
        kind: "change",
        satisfied: false,
        reason: "2026-11-01-first: row is APPROVED",
      }],
    });
  });

  it("resolves a cycle requirement by its covers docs' frontmatter", () => {
    const flow = "docs/blueprint/flows/example/001-sign-in/index.md";
    const entity = "docs/blueprint/entities/account/index.md";
    seed(
      [
        row("2026-11-01-0900-sign-in", { kind: "cycle", status: "COMPLETE", started: NOW, ended: NOW }),
        row("2026-11-02-0900-account", { kind: "cycle", status: "COMPLETE", started: NOW, ended: NOW }),
        row(ID, { requires: ["docs/plans/2026-11-01-0900-sign-in", "docs/plans/2026-11-02-0900-account"] }),
      ],
      (s) => {
        cycleFolder(s, "docs/plans/2026-11-01-0900-sign-in", [flow]);
        cycleFolder(s, "docs/plans/2026-11-02-0900-account", [entity]);
        write(join(s, flow), "---\nkind: flow\nimplementation: complete\n---\n# Sign in\n");
        write(join(s, entity), "---\nkind: entity\nimplementation: partial # pipeline\n---\n# Account\n");
      },
    );
    const r = plan(base, ["resolve", ID]);
    expect(r.status).toBe(1);
    expect(r.json.entries).toEqual([
      {
        entry: "2026-11-01-0900-sign-in",
        kind: "cycle",
        satisfied: true,
        reason: "2026-11-01-0900-sign-in: every covers doc reads implementation: complete",
      },
      {
        entry: "2026-11-02-0900-account",
        kind: "cycle",
        satisfied: false,
        reason: `2026-11-02-0900-account: covers doc ${entity} reads implementation: partial`,
      },
    ]);
  });

  it("refuses an entry with no row and no folder", () => {
    seed([row(ID, { requires: ["docs/plans/2026-01-01-nowhere"] })]);
    const r = plan(base, ["resolve", ID]);
    expect(r.status).toBe(1);
    expect(r.json.entries[0]).toMatchObject({ entry: "2026-01-01-nowhere", kind: null, satisfied: false });
    expect(r.json.entries[0].reason).toMatch(/unresolvable/);
  });

  it("leaves a cycle requirement in an uncloned member unsatisfied", () => {
    seed(
      [
        row("2026-11-01-0900-remote", {
          kind: "cycle",
          target_repo: "example-api",
          status: "COMPLETE",
          started: NOW,
          ended: NOW,
        }),
        row(ID, { requires: ["docs/plans/2026-11-01-0900-remote"] }),
      ],
    );
    facts(base, {
      "repo.members": {
        "example-api": { folder: "../example-api", type: "sibling", url: "git@example.com:example/api.git" },
      },
    });
    const r = plan(base, ["resolve", ID]);
    expect(r.status).toBe(1);
    expect(r.json.entries[0].reason).toBe(
      "2026-11-01-0900-remote: member example-api is not cloned; clone it to resolve this requirement",
    );
  });

  it("reads a cycle requirement of a folder member from the base tip", () => {
    seed(
      [
        row("2026-11-01-0900-yard", {
          kind: "cycle",
          target_repo: "example-yard",
          status: "COMPLETE",
          started: NOW,
          ended: NOW,
        }),
        row(ID, { requires: ["docs/plans/2026-11-01-0900-yard"] }),
      ],
      (s) => cycleFolder(s, "docs/plans/2026-11-01-0900-yard", []),
    );
    facts(base, { "repo.members": { "example-yard": { folder: "yard", type: "folder" } } });
    const r = plan(base, ["resolve", ID]);
    expect(r.status).toBe(0);
    expect(r.json.entries[0]).toMatchObject({ entry: "2026-11-01-0900-yard", kind: "cycle", satisfied: true });
  });

  it("is refused in a repo with no .config/bootstrap/, with bootstrap's errors text", () => {
    seed([row(ID)]);
    rmSync(join(base, ".bootstrap-stub.json"));
    const r = plan(base, ["resolve", ID]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/no \.config\/bootstrap\/ here: run bootstrap migrate/);
  });

  it("is not runnable in a loop, also when the parent is COMPLETE", () => {
    seed([
      row("2026-11-01-done", { status: "COMPLETE", started: NOW, ended: NOW, requires: [`docs/plans/${ID}`] }),
      row(ID, { requires: ["docs/plans/2026-11-01-done"] }),
    ]);
    const r = plan(base, ["resolve", ID]);
    expect(r.status).toBe(1);
    expect(r.json).toEqual({
      runnable: false,
      entries: [{
        entry: "2026-11-01-done",
        kind: "change",
        satisfied: false,
        reason: `loop: ${ID}, 2026-11-01-done`,
      }],
    });
  });

  it("exits 2 on a folder with no row", () => {
    seed([row(ID)]);
    const r = plan(base, ["resolve", "docs/plans/2026-01-01-absent"]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/no row for 2026-01-01-absent/);
  });
});

describe("graph", () => {
  const A = "2026-11-01-a";
  const B = "2026-11-02-b";
  const C = "2026-11-03-c";
  const NEW = "2026-11-20-new";
  const path = (id: string) => `docs/plans/${id}`;
  const on = (...ids: string[]) => ({ requires: ids.map(path) });
  const DONE = { status: "COMPLETE", started: NOW, ended: NOW };

  /** Ids that a shell or a terminal would act on. */
  const UNSAFE = ["x$(touch y)", "x'; y", "x\u001b[31my", "x\ny"];

  /** The refusal of an unsafe id: it names the place and prints no id. */
  function refused(r: ReturnType<typeof plan>, place: string) {
    expect(r.status).toBe(2);
    expect(r.json).toBeNull();
    expect(r.stderr).toContain(`${place} is not a safe plan id`);
    expect(r.stderr).not.toMatch(/touch|'; y|x\ny/);
    expect(r.stderr).not.toContain("\u001b");
  }

  /** The plan index at the tip holds `rows` from now on. */
  function seedRows(rows: Json[]) {
    write(join(other, "docs", "plans", "index.json"), JSON.stringify({ format: 1, plans: rows }));
    git(other, "commit", "-q", "-a", "-m", "other rows");
    git(other, "push", "-q", "origin", "develop");
  }

  /** The change fixture at `repo`/docs/plans/`id`, its first unit owning `owns`. */
  function owning(repo: string, id: string, owns: string[], over: (doc: Json) => void = () => {}) {
    changeFolder(repo, path(id));
    const file = join(repo, path(id), "index.json");
    const doc = JSON.parse(readFileSync(file, "utf8"));
    doc.units[0].owns = owns;
    doc.units[1].owns = [];
    over(doc);
    writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
  }

  /** A DRAFT folder with no row, on the base's disk alone. */
  function draft(owns: string[], requires: string[] = [], repo = base) {
    owning(repo, NEW, owns, (d) => {
      d.status.state = "DRAFT";
      d.requires = requires.map(path);
    });
  }

  describe("of every row", () => {
    it("is empty with no row", () => {
      seed([]);
      const r = plan(base, ["graph"]);
      expect(r.status).toBe(0);
      expect(r.json).toEqual({ nodes: [], loops: [] });
    });

    it("gives a root as ready, with every key of a node", () => {
      seed([row(A)]);
      expect(plan(base, ["graph"]).json).toEqual({
        nodes: [{
          id: A,
          folder: path(A),
          kind: "change",
          title: `Plan ${A}`,
          status: "APPROVED",
          parents: [],
          ready: true,
        }],
        loops: [],
      });
    });

    it("gives a node its two parents, ready only when both are satisfied", () => {
      seed([row(C, on(A, B)), row(B), row(A, DONE)]);
      const { nodes } = plan(base, ["graph"]).json;
      expect(nodes.map((n: Json) => [n.id, n.ready])).toEqual([[A, false], [B, true], [C, false]]);
      expect(nodes[2].parents).toEqual([
        { id: A, satisfied: true, reason: `${A}: row is COMPLETE` },
        { id: B, satisfied: false, reason: `${B}: row is APPROVED` },
      ]);
    });

    it.each([
      ["one", { [A]: [A] }, [A]],
      ["two", { [A]: [B], [B]: [A] }, [A, B]],
      ["three", { [A]: [C], [B]: [A], [C]: [B] }, [A, C, B]],
    ])("lists a loop of %s, exit 0, no row of it ready", (_, plans, loop) => {
      seed(Object.entries(plans).map(([id, requires]) => row(id, on(...requires))));
      const r = plan(base, ["graph"]);
      expect(r.status).toBe(0);
      expect(r.json.loops).toEqual([loop]);
      expect(r.json.nodes.some((n: Json) => n.ready)).toBe(false);
      expect(r.json.nodes[0].parents[0]).toMatchObject({ satisfied: false, reason: `loop: ${loop.join(", ")}` });
    });

    it("exits 0 with an unknown parent, and satisfies an archived one", () => {
      seed([row(B, on("2026-01-01-nowhere")), row(C, on(A))], (s) => changeFolder(s, `docs/plans/archived/${A}`));
      const r = plan(base, ["graph"]);
      expect(r.status).toBe(0);
      expect(r.json.nodes[0].parents[0]).toMatchObject({ id: "2026-01-01-nowhere", satisfied: false });
      expect(r.json.nodes[1]).toMatchObject({ ready: true, parents: [{ id: A, satisfied: true }] });
    });

    it("does not satisfy a parent in a member that is not cloned", () => {
      seed([row(A, { kind: "cycle", target_repo: "example-api" }), row(B, on(A))]);
      facts(base, { "repo.members": { "example-api": { folder: "../example-api", type: "sibling" } } });
      const r = plan(base, ["graph"]);
      expect(r.status).toBe(0);
      expect(r.json.nodes[1].parents[0].reason).toMatch(/member example-api is not cloned/);
    });
  });

  describe("of one folder", () => {
    it("takes a DRAFT with no row: its parents, known and unknown", () => {
      seed([row(A), row(B, DONE)], (s) => changeFolder(s, `docs/plans/archived/${C}`));
      draft(["src/new.ts"], [A, B, C, "2026-01-01-nowhere"]);
      const r = plan(base, ["graph", path(NEW)]);
      expect(r.stderr).toBe("");
      expect(r.status).toBe(0);
      expect(r.json).toEqual({
        parents: [
          { id: A, known: true, satisfied: false, reason: `${A}: row is APPROVED` },
          { id: B, known: true, satisfied: true, reason: `${B}: row is COMPLETE` },
          { id: C, known: true, satisfied: true, reason: `${C}: archived, its row swept` },
          {
            id: "2026-01-01-nowhere",
            known: false,
            satisfied: false,
            reason: expect.stringMatching(/unresolvable/),
          },
        ],
        loop: null,
        overlaps: [],
        unread: [],
      });
    });

    it.each([
      ["itself", [], [NEW], [NEW]],
      ["a row that waits for it", [row(A, on(NEW))], [A], [NEW, A]],
      ["a longer way back", [row(A, on(B)), row(B, on(NEW))], [A], [NEW, A, B]],
    ])("gives the loop through %s", (_, rows, requires, loop) => {
      seed(rows);
      draft([], requires);
      const r = plan(base, ["graph", path(NEW)]);
      expect(r.status).toBe(0);
      expect(r.json.loop).toEqual(loop);
      expect(r.json.parents[0]).toMatchObject({ known: true, satisfied: false, reason: `loop: ${loop.join(", ")}` });
    });

    it("reads its own requires from the disk, not from its row", () => {
      seed([row(A), row(NEW, on("2026-01-01-nowhere"))]);
      draft([], [A]);
      expect(plan(base, ["graph", path(NEW)]).json.parents.map((p: Json) => p.id)).toEqual([A]);
    });

    it.each([
      ["two equal paths", "a/b.md", "a/b.md", true],
      ["a path in a wildcard", "a/b/c.md", "a/**", true],
      ["two wildcards, one in the other", "a/**", "a/b/*.md", true],
      ["a wildcard inside a name", "a/b-*.md", "a/b-c.md", true],
      ["an entry that is only a wildcard", "**", "x/y.md", true],
      ["a folder and a file below it", "a/b", "a/b/c.md", true],
      ["a folder with a last slash and a file below it", "a/b/", "a/b/c.md", true],
      ["two files in one folder", "a/b.md", "a/c.md", false],
      ["a sibling with the same start of its name", "a/bc", "a/b/**", false],
      ["two wildcards in two folders", "a/b/**", "a/c/**", false],
    ])("compares %s, in both directions", (_, x, y, hit) => {
      seed([row(A)], (s) => owning(s, A, [y]));
      const files = () => plan(base, ["graph", path(NEW)]).json.overlaps;
      draft([x]);
      expect(files()).toEqual(hit ? [{ id: A, folder: path(A), files: [{ mine: x, theirs: y }] }] : []);
      seedOwns(A, [x]);
      draft([y]);
      expect(files()).toEqual(hit ? [{ id: A, folder: path(A), files: [{ mine: y, theirs: x }] }] : []);
    });

    /** A row's folder at the tip owns `owns` from now on. */
    function seedOwns(id: string, owns: string[]) {
      owning(other, id, owns);
      git(other, "commit", "-q", "-a", "--allow-empty", "-m", "other owns");
      git(other, "push", "-q", "origin", "develop");
    }

    it("compares APPROVED and RUNNING rows, and leaves its own and a COMPLETE one out", () => {
      const all = [A, B, C, NEW];
      seed(
        [row(A), row(B, { status: "RUNNING", started: NOW }), row(C, DONE), row(NEW)],
        (s) => all.forEach((id) => owning(s, id, ["src/x.ts"])),
      );
      expect(plan(base, ["graph", path(NEW)]).json.overlaps.map((o: Json) => o.id)).toEqual([A, B]);
    });

    it("leaves its parents, its ancestors and its descendants out", () => {
      const [D, E, F] = ["2026-11-04-d", "2026-11-05-e", "2026-11-06-f"];
      seed(
        [row(A), row(B, on(A)), row(C, on(NEW)), row(D, on(C)), row(E), row(F, on(A))],
        (s) => [A, B, C, D, E, F].forEach((id) => owning(s, id, ["src/x.ts"])),
      );
      draft(["src/**"], [B]);
      expect(plan(base, ["graph", path(NEW)]).json.overlaps.map((o: Json) => o.id)).toEqual([E, F]);
    });

    it("leaves the docs and the gates units out, on both sides", () => {
      const shared = (d: Json) => {
        d.units[3].owns = ["readme.md"];
        d.units[4].owns = ["lock.json"];
      };
      seed([row(A)], (s) => owning(s, A, ["src/a.ts"], shared));
      owning(base, NEW, ["src/b.ts"], shared);
      expect(plan(base, ["graph", path(NEW)]).json.overlaps).toEqual([]);
      owning(base, NEW, ["readme.md", "lock.json"]);
      expect(plan(base, ["graph", path(NEW)]).json.overlaps).toEqual([]);
    });

    it("leaves a row of another repo out, and takes one of a folder member", () => {
      seed(
        [row(A, { target_repo: "example-api" }), row(B, { target_repo: "example-yard" })],
        (s) => [A, B].forEach((id) => owning(s, id, ["src/x.ts"])),
      );
      facts(base, {
        "repo.members": {
          "example-api": { folder: "../example-api", type: "sibling" },
          "example-yard": { folder: "yard", type: "folder" },
        },
      });
      draft(["src/x.ts"]);
      const { overlaps, unread } = plan(base, ["graph", path(NEW)]).json;
      expect(overlaps.map((o: Json) => o.id)).toEqual([B]);
      expect(unread).toEqual([]);
    });

    it("compares a member's folder with the rows of that member alone", () => {
      const member = join(root, "example-api");
      seed([row(A, { target_repo: "example-api" }), row(B)], (s) => owning(s, B, ["src/x.ts"]));
      git(root, "init", "-q", "-b", "trunk", member);
      owning(member, A, ["src/x.ts"]);
      git(member, "add", "-A");
      git(member, "commit", "-q", "-m", "the folder");
      facts(base, { "repo.members": { "example-api": { folder: "../example-api", type: "sibling" } } });
      facts(member, { "repo.home": { folder: "../base", type: "sibling" } });
      draft(["src/x.ts"], [], member);
      const args = ["graph", path(NEW), "--branch", "develop"];
      const r = planRaw(member, [...args, "--member-branch", "trunk"]);
      expect(r.stderr).toBe("");
      expect(r.json.overlaps.map((o: Json) => o.id)).toEqual([A]);
      const without = planRaw(member, args);
      expect(without.status).toBe(2);
      expect(without.stderr).toMatch(/pass --member-branch <name>/);
    });

    it("lists a folder it cannot read at the tip as unread", () => {
      seed([row(A), row(B, { target_repo: "example-lost" })]);
      git(other, "rm", "-q", "-r", path(A));
      git(other, "commit", "-q", "-m", "the folder is gone");
      git(other, "push", "-q", "origin", "develop");
      draft(["src/x.ts"]);
      const r = plan(base, ["graph", path(NEW)]);
      expect(r.status).toBe(0);
      expect(r.json.unread).toEqual([
        { id: A, reason: expect.stringMatching(/not a plan file at origin\/develop/) },
        { id: B, reason: expect.stringMatching(/example-lost is not listed/) },
      ]);
    });

    it("reads the folder of a linked worktree, as the base's", () => {
      seed([row(A)], (s) => owning(s, A, ["src/x.ts"]));
      const wt = join(base, ".worktrees", "new");
      git(base, "worktree", "add", "-q", "-b", "new", wt);
      draft(["src/x.ts"], [], wt);
      expect(plan(wt, ["graph", path(NEW)]).json.overlaps.map((o: Json) => o.id)).toEqual([A]);
      expect(plan(base, ["graph", join(wt, path(NEW))]).json.overlaps).toHaveLength(1);
    });

    it("exits 2 on a folder that is not on the disk, or not JSON", () => {
      seed([]);
      expect(plan(base, ["graph", path(NEW)]).stderr).toMatch(/has no index\.json on the disk/);
      write(join(base, path(NEW), "index.json"), "{");
      const r = plan(base, ["graph", path(NEW)]);
      expect(r.status).toBe(2);
      expect(r.stderr).toMatch(/cannot be read/);
      expect(r.stderr).not.toContain("Expected property name");
    });

    it("reads no folder outside every repo of the product, by path or by symlink", () => {
      seed([]);
      const lone = join(root, "lone", NEW);
      const foreign = join(root, "foreign", NEW);
      git(root, "init", "-q", join(root, "foreign"));
      [lone, foreign].forEach((d) => write(join(d, "index.json"), "hidden-text"));
      mkdirSync(join(base, path(A)), { recursive: true });
      symlinkSync(lone, join(base, path(B)));
      symlinkSync(join(lone, "index.json"), join(base, path(A), "index.json"));
      for (const folder of [lone, `../lone/${NEW}`, foreign, path(B), path(A)]) {
        const r = plan(base, ["graph", folder]);
        expect(r.status).toBe(2);
        expect(r.stderr).toMatch(/not a git repository|is in no repo of the product|is a link out of its folder/);
        expect(r.stderr).not.toContain("hidden");
      }
    });

    it.each(UNSAFE)("exits 2 on an unsafe id of a row or a parent, and does not repeat it: %j", (bad) => {
      seed([row(A), { ...row(B), id: bad }]);
      draft(["src/x.ts"]);
      refused(plan(base, ["graph", path(NEW)]), "plans[1].id");
      seedRows([row(A)]);
      draft(["src/x.ts"], [A, bad]);
      refused(plan(base, ["graph", path(NEW)]), `requires[1] of ${NEW}`);
    });
  });

  it.each(UNSAFE)("exits 2 with no folder on an unsafe id of a row or a parent: %j", (bad) => {
    seed([row(A), { ...row(B), id: bad }]);
    refused(plan(base, ["graph"]), "plans[1].id");
    seedRows([row(A, on(B, bad))]);
    refused(plan(base, ["graph"]), `requires[1] of ${A}`);
  });

  it("exits 2 on two folders, on --worktree and on a missing branch", () => {
    seed([]);
    expect(plan(base, ["graph", "x", "y"]).stderr).toMatch(/graph takes at most one folder/);
    expect(plan(base, ["graph", "--worktree", "x"]).status).toBe(2);
    const r = plan(base, ["graph", "--branch", "nowhere"]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/nowhere does not exist/);
  });
});

describe("claim", () => {
  const ID = "2026-11-10-example-change";
  const FOLDER = `docs/plans/${ID}`;
  const MESSAGE = `docs: plan queue — ${ID} running`;
  const RUN = { worktree: ".worktrees/example-change", log: `~/Library/Caches/vwf/base/${ID}.jsonl` };

  function claimed() {
    const index = JSON.parse(atOrigin("docs/plans/index.json"));
    const folder = JSON.parse(atOrigin(`${FOLDER}/index.json`));
    return { row: index.plans.find((p: Json) => p.id === ID), run: folder.run };
  }

  it("claims on a clean tree: the row RUNNING and run, one pushed commit", () => {
    seed([row(ID)]);
    const r = plan(base, ["claim", FOLDER]);
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(r.json).toEqual({ claimed: true, commit: git(base, "rev-parse", "HEAD") });
    expect(git(origin, "log", "-1", "--format=%P", "develop").split(" ")).toHaveLength(2);
    expect(git(origin, "log", "-1", "--format=%s", "develop^2")).toBe(MESSAGE);
    expect(git(origin, "show", "--name-only", "--format=", "develop^2").split("\n").sort())
      .toEqual([`${FOLDER}/index.json`, "docs/plans/index.json"]);
    expect(git(base, "branch", "--list", "vwf-claim-*")).toBe("");
    expect(git(base, "worktree", "list").split("\n")).toHaveLength(1);
    const { row: claimedRow, run } = claimed();
    expect(claimedRow).toMatchObject({ status: "RUNNING", started: NOW, ended: "" });
    expect(run).toEqual(RUN);
    expect(git(base, "status", "--porcelain")).toBe("");
  });

  it("writes the --worktree path in place of the default", () => {
    seed([row(ID)]);
    const r = plan(base, ["claim", FOLDER, "--worktree", ".worktrees/all-2026-11-13-0200"]);
    expect(r.status).toBe(0);
    expect(claimed().run.worktree).toBe(".worktrees/all-2026-11-13-0200");
  });

  it("names the worktree dir worktrees when only that one exists", () => {
    seed([row(ID)]);
    mkdirSync(join(base, "worktrees"));
    expect(plan(base, ["claim", FOLDER]).status).toBe(0);
    expect(claimed().run.worktree).toBe("worktrees/example-change");
  });

  it("leaves the main checkout's own changes uncommitted and out of the claim", () => {
    seed([row(ID)], (s) => write(join(s, "notes.md"), "tracked\n"));
    writeFileSync(join(base, "notes.md"), "edited\n");
    writeFileSync(join(base, "scratch.txt"), "untracked\n");
    const r = plan(base, ["claim", FOLDER]);
    expect(r.status).toBe(0);
    expect(r.json.warning).toBeUndefined();
    expect(readFileSync(join(base, "notes.md"), "utf8")).toBe("edited\n");
    expect(readFileSync(join(base, "scratch.txt"), "utf8")).toBe("untracked\n");
    expect(git(origin, "show", "--name-only", "--format=", "develop^2")).not.toMatch(/notes|scratch/);
  });

  it("loses a same-row conflict at the rebase: exit 1, nothing pushed, the main checkout untouched", () => {
    seed([row(ID)]);
    const race = join(root, "race.sh");
    writeFileSync(
      race,
      [
        `cd "${other}"`,
        `PLAN_NOW=2026-11-13T01:00:00.000Z node "${SCRIPT}" set docs/plans/index.json plans.${ID}.status RUNNING`,
        "git add -A && git commit -q -m 'docs: plan queue — other session' && git push -q origin develop",
        "",
      ]
        .join("\n"),
    );
    const before = git(base, "rev-parse", "HEAD");
    const r = plan(base, ["claim", FOLDER], { RACE: race });
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ claimed: false, kind: "lost" });
    expect(git(origin, "log", "-1", "--format=%s", "develop")).toBe("docs: plan queue — other session");
    expect(claimed().row.started).toBe("2026-11-13T01:00:00.000Z");
    expect(git(origin, "log", "--format=%s", "develop")).not.toMatch(MESSAGE);
    expect(git(base, "status", "--porcelain")).toBe("");
    expect(git(base, "symbolic-ref", "--short", "HEAD")).toBe("develop");
    expect(git(base, "rev-parse", "HEAD")).toBe(before);
    expect(git(base, "branch", "--list", "vwf-claim-*")).toBe("");
  });

  it("waits on a pull request when develop lands through one, claiming nothing yet", () => {
    seed([row(ID)]);
    const r = plan(base, ["claim", FOLDER], { STUB_LANDING: "pr" });
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({
      claimed: false,
      kind: "pr",
      url: "https://example.com/pr/7",
      branch: "vwf-claim-example-change",
      repo: base,
    });
    expect(git(origin, "log", "-1", "--format=%s", "develop")).toBe("seed");
    expect(git(origin, "log", "-1", "--format=%s", "vwf-claim-example-change")).toBe(MESSAGE);
    expect(git(base, "status", "--porcelain")).toBe("");
  });

  it("fails when git:land:close fails, claiming nothing", () => {
    seed([row(ID)], (s) => write(join(s, ".stub-hook-fail"), ""));
    const r = plan(base, ["claim", FOLDER]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ claimed: false, kind: "failed" });
    expect(r.json.reason).toMatch(/A hook failed/);
    expect(r.json.unpushed).toBeUndefined();
    expect(claimed().row.status).toBe("APPROVED");
    expect(git(base, "branch", "--list", "vwf-claim-*")).toBe("");
  });

  it("refuses a row already RUNNING at the tip as lost", () => {
    seed([row(ID, { status: "RUNNING", started: NOW })]);
    const r = plan(base, ["claim", FOLDER]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ claimed: false, kind: "lost" });
  });

  const LOST = { claimed: false, kind: "lost" };
  const FAILED = { claimed: false, kind: "failed" };

  /** The claim with `value` as the answer of git:land:close: exit 1, never claimed. */
  function closing(value: Parameters<typeof canned>[2]) {
    seed([row(ID)]);
    canned(base, "close", value);
    const r = plan(base, ["claim", FOLDER]);
    expect(r.status).toBe(1);
    expect(r.json.claimed).toBe(false);
    expect(claimed().row.status).toBe("APPROVED");
    return r.json;
  }

  it("runs open and close in the repo, each value one argument, the branch by its name", () => {
    seed([row(ID)]);
    expect(plan(base, ["claim", FOLDER]).status).toBe(0);
    expect(calls(base)).toEqual([
      ["open", "vwf-claim-example-change", "--into", "develop"],
      ["close", "vwf-claim-example-change", "--into", "develop", "--message", MESSAGE],
    ]);
  });

  it("is failed with the end of stderr on a close with exit 2 and no stdout", () => {
    const err = Array.from({ length: 30 }, (_, i) => `line ${i + 1}`).join("\n");
    const json = closing({ exit: 2, err });
    expect(json).toMatchObject(FAILED);
    expect(json.unpushed).toBeUndefined();
    expect(json.reason).toMatch(/git:land:close gave no result \(exit 2\): line 11\n[\s\S]*line 30\n/);
    expect(json.reason).not.toMatch(/line 10\n/);
    expect(json.reason).toMatch(/read the tip of develop/);
    expect(calls(base).filter(([verb]) => verb === "close")).toHaveLength(1);
    expect(calls(base).at(-1)).toEqual(["abandon", "vwf-claim-example-change"]);
    expect(git(base, "branch", "--list", "vwf-claim-*")).toBe("");
  });

  it.each([
    ["no output", 0, ""],
    ["text", 0, "landed"],
    ["a list", 0, "[]"],
    ["null", 0, "null"],
    ["two objects", 0, "{\"landed\":true,\"commit\":\"a\"}\n{\"landed\":true,\"commit\":\"b\"}"],
    ["no commit", 0, "{\"landed\":true}"],
    ["landed false with exit 0", 0, "{\"landed\":false,\"kind\":\"failed\",\"reason\":\"x\"}"],
    ["landed true with exit 1", 1, "{\"landed\":true,\"commit\":\"a\"}"],
    ["landed true with exit 2", 2, "{\"landed\":true,\"commit\":\"a\"}"],
    ["an unknown kind", 1, "{\"landed\":false,\"kind\":\"other\",\"reason\":\"x\"}"],
    ["a conflict with no files", 1, "{\"landed\":false,\"kind\":\"conflict\",\"reason\":\"x\"}"],
  ])("never reads a malformed close as claimed: %s", (_, exit, out) => {
    const json = closing({ exit, out });
    expect(json).toMatchObject(FAILED);
    expect(json.reason).toMatch(/git:land:close gave no result/);
  });

  it.each([
    ["exit 2", { exit: 2, err: "the worktree /x/y stays\n" }, /exit 2.*the worktree \/x\/y stays/s],
    ["text", { exit: 0, out: "made it" }, /git:land:open gave no result/],
    ["no worktree", { exit: 0, out: "{\"branch\":\"b\"}" }, /git:land:open gave no result/],
  ])("fails on an open with %s, with no close", (_, value, reason) => {
    seed([row(ID)]);
    canned(base, "open", value);
    const r = plan(base, ["claim", FOLDER]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject(FAILED);
    expect(r.json.reason).toMatch(reason);
    expect(calls(base).map(([verb]) => verb)).toEqual(["open"]);
  });

  it.each(["open", "close"])("fails with the bootstrap migrate hint when git:land:%s is missing", (verb) => {
    seed([row(ID)]);
    rmSync(join(base, ".config", "mise", "tasks", "git", "land", verb));
    const r = plan(base, ["claim", FOLDER]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({
      ...FAILED,
      reason: "the repo has no bootstrap git task for this step: run `bootstrap migrate`",
    });
  });

  const conflict = (files: string[]) => ({
    exit: 1,
    out: JSON.stringify({ landed: false, kind: "conflict", files, reason: `conflicts on ${files.join(", ")}` }),
  });

  const BUSY = { claimed: false, kind: "busy" };
  const closes = (dir: string) => calls(dir).filter(([verb]) => verb === "close");

  it("is busy after five conflicts of the plan index, the row still APPROVED", () => {
    const json = closing(conflict(["notes.md", "docs/plans/index.json"]));
    expect(json).toMatchObject({ ...BUSY, reason: expect.stringMatching(/^5 landings .*conflicts on notes.md/) });
    expect(closes(base)).toHaveLength(5);
    expect(git(base, "branch", "--list", "vwf-claim-*")).toBe("");
  });

  it("reads a conflict that names the plan index by its absolute path", () => {
    const file = join(base, ".worktrees", "vwf-claim-example-change", "docs", "plans", "index.json");
    expect(closing(conflict([file]))).toMatchObject(BUSY);
  });

  /** Another session's edit of this row, pushed at the first close: its rebase conflicts. */
  function race(command: string) {
    const file = join(root, "race.sh");
    writeFileSync(
      file,
      `cd "${other}" && PLAN_NOW=2026-11-13T01:00:00.000Z ${command} && git commit -qam other && git push -q origin develop\n`,
    );
    return plan(base, ["claim", FOLDER], { RACE: file });
  }

  it("claims again after a conflict with the row still APPROVED", () => {
    seed([row(ID)]);
    const r = race(`node "${SCRIPT}" set docs/plans/index.json plans.${ID}.started 2026-11-12T00:00:00.000Z`);
    expect(r.json).toMatchObject({ claimed: true });
    expect(closes(base)).toHaveLength(2);
    expect(claimed().row.status).toBe("RUNNING");
  });

  it("is lost after one conflict with the row RUNNING", () => {
    seed([row(ID)]);
    const r = race(`node "${SCRIPT}" set docs/plans/index.json plans.${ID}.status RUNNING`);
    expect(r.json).toMatchObject({ ...LOST, reason: `${ID} is RUNNING at the tip` });
    expect(closes(base)).toHaveLength(1);
  });

  it("aborts a merge of the claim that stopped in the main checkout, goes back to its branch, and claims again", () => {
    seed([row(ID)], (s) => write(join(s, "notes.md"), "one\n"));
    git(base, "checkout", "-q", "-b", "mine");
    // The merge task: it goes to develop, and its merge conflicts there.
    const file = join(root, "race.sh");
    const wt = join(base, ".worktrees", "vwf-claim-example-change");
    writeFileSync(
      file,
      [
        `cd "${wt}" && echo two > notes.md && git commit -qam two`,
        `cd "${base}" && git checkout -q develop && echo three > notes.md && git commit -qam three`,
        "git merge -q vwf-claim-example-change",
        `echo '{"exit":1,"out":"{\\"landed\\":false,\\"kind\\":\\"failed\\",\\"reason\\":\\"mid-merge\\"}"}' > .git/stub-close.json`,
        "",
      ]
        .join("\n"),
    );
    const r = plan(base, ["claim", FOLDER], { RACE: file });
    expect(r.json).toMatchObject({ ...FAILED, reason: "mid-merge" });
    expect(closes(base)).toHaveLength(2);
    expect(git(base, "status", "--porcelain")).toBe("");
    expect(git(base, "symbolic-ref", "--short", "HEAD")).toBe("mine");
  });

  it("leaves a merge that is not of the claim open", () => {
    seed([row(ID)]);
    git(base, "checkout", "-q", "-b", "side");
    git(base, "commit", "-q", "--allow-empty", "-m", "side");
    git(base, "checkout", "-q", "develop");
    git(base, "merge", "-q", "--no-ff", "--no-commit", "side");
    canned(base, "close", { exit: 1, out: JSON.stringify({ landed: false, kind: "failed", reason: "mid-merge" }) });
    expect(plan(base, ["claim", FOLDER]).json).toMatchObject(FAILED);
    expect(git(base, "rev-parse", "MERGE_HEAD")).toBe(git(base, "rev-parse", "side"));
  });

  it("is failed on a conflict of another file", () => {
    const json = closing(conflict(["sub/docs/plans/index.json"]));
    expect(json).toMatchObject({ ...FAILED, reason: "conflicts on sub/docs/plans/index.json" });
  });

  it("is pr with url null when the task gives none", () => {
    const branch = "vwf-claim-example-change";
    const json = closing({ exit: 1, out: JSON.stringify({ landed: false, kind: "pr", url: null, branch }) });
    expect(json).toMatchObject({ claimed: false, kind: "pr", url: null, branch, repo: base });
    expect(json.reason).toMatch(/waits on it/);
    expect(calls(base).map(([verb]) => verb)).toEqual(["open", "close"]);
  });

  it("carries unpushed and the task's reason", () => {
    const reason = "not pushed: run git push origin develop";
    const json = closing({ exit: 1, out: JSON.stringify({ landed: false, kind: "failed", reason, unpushed: true }) });
    expect(json).toMatchObject({ ...FAILED, reason, unpushed: true });
  });

  it("joins the warning of open with the one of close", () => {
    seed([row(ID)]);
    canned(base, "open", { warning: "the setup failed" });
    canned(base, "close", { warning: "the worktree stays" });
    const r = plan(base, ["claim", FOLDER]);
    expect(r.status).toBe(0);
    expect(r.json).toMatchObject({ claimed: true, warning: "the setup failed; the worktree stays" });
  });

  const REFUSED = { exit: 1, out: JSON.stringify({ abandoned: false, branch: "b", reason: "a process is in it" }) };

  it("stays failed when the abandon is refused, with its reason as the warning", () => {
    seed([row(ID)], (s) => write(join(s, ".stub-hook-fail"), ""));
    canned(base, "abandon", REFUSED);
    const r = plan(base, ["claim", FOLDER]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject(FAILED);
    expect(r.json.reason).toMatch(/A hook failed/);
    expect(r.json.warning).toBe("git:land:abandon kept vwf-claim-example-change: a process is in it");
  });

  it("is lost when the row is taken before open cuts the worktree, also with a refused abandon", () => {
    seed([row(ID)]);
    canned(base, "abandon", REFUSED);
    const race = join(root, "race.sh");
    writeFileSync(
      race,
      `cd "${other}" && node "${SCRIPT}" set docs/plans/index.json plans.${ID}.status RUNNING && git commit -qam other && git push -q origin develop\n`,
    );
    const r = plan(base, ["claim", FOLDER], { RACE: race, RACE_AT: "open" });
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ ...LOST, warning: expect.stringMatching(/a process is in it/) });
    expect(calls(base).map(([verb]) => verb)).toEqual(["open", "abandon"]);
  });

  it("refuses a name or a branch that starts with -, with no task started", async () => {
    seed([row(ID)]);
    const land: Json = await import(LIB);
    const bad = /does not start with "-"/;
    expect(() => land.open({ repo: base, into: "develop", name: "-x" })).toThrow(bad);
    expect(() => land.open({ repo: base, into: "--help", name: "x" })).toThrow(bad);
    expect(() => land.close({ repo: base, into: "develop", name: "-x", message: "m" })).toThrow(bad);
    expect(() => land.close({ repo: base, into: "-x", name: "x", message: "m" })).toThrow(bad);
    expect(() => land.abandon({ repo: base, name: "-x" })).toThrow(land.LandError);
    expect(calls(base)).toEqual([]);
  });
});

describe("origin/develop absent", () => {
  beforeEach(() => {
    const s = join(root, "seed");
    git(root, "clone", "-q", origin, s);
    git(s, "symbolic-ref", "HEAD", "refs/heads/main");
    write(join(s, ".config", "vwf.yaml"), "after_landing: []\n");
    write(join(s, "docs", "plans", "index.json"), `${JSON.stringify({ format: 1, plans: [] })}\n`);
    git(s, "add", "-A");
    git(s, "commit", "-q", "-m", "seed");
    git(s, "push", "-q", "origin", "main");
    git(root, "clone", "-q", "-b", "main", origin, base);
    facts(base);
  });

  it("refuses pick and resolve with exit 2", () => {
    for (const args of [["pick"], ["resolve", "docs/plans/2026-11-10-x"]]) {
      const r = plan(base, args);
      expect(r.status).toBe(2);
      expect(r.stderr).toMatch(/origin\/develop does not exist/);
    }
  });

  it("refuses the claim as failed", () => {
    const r = plan(base, ["claim", "docs/plans/2026-11-10-x"]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ claimed: false, kind: "failed" });
    expect(r.json.reason).toMatch(/origin\/develop does not exist/);
  });

  it("reads origin/main with --branch main", () => {
    const r = plan(base, ["pick", "--branch", "main"]);
    expect(r.status).toBe(1);
    expect(r.json).toEqual({ nothing: [] });
  });
});

describe("the branch flags", () => {
  const ID = "2026-11-10-example-change";
  const FOLDER = `docs/plans/${ID}`;
  const MESSAGE = `docs: plan queue — ${ID} running`;

  /** A repo at `dir` with one commit on `branch`: the plan index and `rows`' folders. */
  function local(dir: string, branch: string, rows: Json[], config = "after_landing: []\n") {
    git(root, "init", "-q", "-b", branch, dir);
    write(join(dir, ".config", "vwf.yaml"), config);
    write(join(dir, "docs", "plans", "index.json"), `${JSON.stringify({ format: 1, plans: rows }, null, 2)}\n`);
    for (const r of rows) {
      if (!r.target_repo) {
        changeFolder(dir, r.folder);
      }
    }
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "seed");
    stubTasks(dir);
  }

  it.each([
    ["pick", ["pick"]],
    ["resolve", ["resolve", FOLDER]],
    ["graph", ["graph"]],
    ["claim", ["claim", FOLDER]],
  ])("refuses %s with no --branch as a usage error", (_, args) => {
    seed([row(ID)]);
    const r = planRaw(base, args);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/needs --branch <name>/);
  });

  it("refuses --branch with no name", () => {
    seed([row(ID)]);
    expect(planRaw(base, ["pick", "--branch"]).status).toBe(2);
  });

  it("claims on origin/main in a main-only repo", () => {
    const s = join(root, "seed");
    git(root, "clone", "-q", origin, s);
    git(s, "symbolic-ref", "HEAD", "refs/heads/main");
    write(join(s, ".config", "vwf.yaml"), "after_landing: []\n");
    write(join(s, "docs", "plans", "index.json"), `${JSON.stringify({ format: 1, plans: [row(ID)] }, null, 2)}\n`);
    changeFolder(s, FOLDER);
    git(s, "add", "-A");
    git(s, "commit", "-q", "-m", "seed");
    git(s, "push", "-q", "origin", "main");
    git(root, "clone", "-q", "-b", "main", origin, base);
    stubTasks(base);
    expect(plan(base, ["pick", "--branch", "main"]).json).toEqual({
      pick: { folder: FOLDER, kind: "change" },
    });
    const r = plan(base, ["claim", FOLDER, "--branch", "main"]);
    expect(r.status).toBe(0);
    expect(git(origin, "log", "-1", "--format=%s", "main^2")).toBe(MESSAGE);
  });

  it("reads and claims on the local branch in a repo with no origin", () => {
    local(base, "main", [row(ID)]);
    expect(plan(base, ["pick", "--branch", "main"]).json).toEqual({
      pick: { folder: FOLDER, kind: "change" },
    });
    const r = plan(base, ["claim", FOLDER, "--branch", "main"]);
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    expect(r.json).toEqual({ claimed: true, commit: git(base, "rev-parse", "main") });
    expect(git(base, "log", "-1", "--format=%s", "main^2")).toBe(MESSAGE);
    const index = JSON.parse(git(base, "show", "main:docs/plans/index.json"));
    expect(index.plans[0]).toMatchObject({ status: "RUNNING", started: NOW });
    expect(git(base, "remote")).toBe("");
  });

  it("refuses a local branch that does not exist in a repo with no origin", () => {
    local(base, "main", [row(ID)]);
    const r = plan(base, ["pick"]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/develop does not exist .*; the work branch is develop/);
  });

  it("needs --member-branch to claim a member folder, then commits on its branch", () => {
    const member = join(root, "example-api");
    const memberRow = row(ID, { target_repo: "example-api" });
    local(member, "trunk", []);
    changeFolder(member, FOLDER);
    git(member, "add", "-A");
    git(member, "commit", "-q", "-m", "the folder");
    local(base, "develop", [memberRow]);
    facts(base, { "repo.members": { "example-api": { folder: "../example-api", type: "sibling" } } });
    const without = plan(base, ["claim", FOLDER]);
    expect(without.status).toBe(1);
    expect(without.json).toMatchObject({ claimed: false, kind: "failed" });
    expect(without.json.reason).toMatch(/is a member repo; pass --member-branch <name>/);
    const r = plan(base, ["claim", FOLDER, "--member-branch", "trunk"]);
    expect(r.status).toBe(0);
    expect(git(base, "log", "-1", "--format=%s", "develop^2")).toBe(MESSAGE);
    expect(git(member, "log", "-1", "--format=%s", "trunk^2")).toBe(MESSAGE);
  });

  /** A base whose row's folder is in the member example-api, on its branch trunk. */
  function memberPlan() {
    const member = join(root, "example-api");
    local(member, "trunk", []);
    changeFolder(member, FOLDER);
    git(member, "add", "-A");
    git(member, "commit", "-q", "-m", "the folder");
    local(base, "develop", [row(ID, { target_repo: "example-api" })]);
    facts(base, { "repo.members": { "example-api": { folder: "../example-api", type: "sibling" } } });
    return member;
  }

  const baseRow = () => JSON.parse(git(base, "show", "develop:docs/plans/index.json")).plans[0];

  it("puts the base row back to APPROVED when the member landing fails", () => {
    const member = memberPlan();
    write(join(member, ".stub-hook-fail"), "");
    git(member, "add", "-A");
    git(member, "commit", "-q", "-m", "a failing hook");
    const r = plan(base, ["claim", FOLDER, "--member-branch", "trunk"]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ claimed: false, kind: "failed" });
    expect(r.json.reason).toMatch(/A hook failed[\s\S]*the base row reads APPROVED again/);
    expect(baseRow()).toMatchObject({ status: "APPROVED", started: "", ended: "" });
    expect(git(base, "log", "-1", "--format=%s", "develop^2")).toBe(`docs: plan queue — ${ID} unclaimed`);
    for (const dir of [base, member]) {
      expect(git(dir, "branch", "--list", "vwf-*")).toBe("");
    }
  });

  it("is member-failed with the unclaim request when the base row cannot be put back", () => {
    const member = memberPlan();
    write(join(member, ".stub-hook-fail"), "");
    git(member, "add", "-A");
    git(member, "commit", "-q", "-m", "a failing hook");
    git(base, "branch", "vwf-unclaim-example-change");
    const r = plan(base, ["claim", FOLDER, "--member-branch", "trunk"]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ claimed: false, kind: "member-failed" });
    expect(r.json.reason).toMatch(/could not be put back: .*already exists.*unclaim/s);
    expect(baseRow().status).toBe("RUNNING");
  });

  it("puts the base row back when the member close gives no result", () => {
    const member = memberPlan();
    canned(member, "close", { exit: 0, out: "" });
    const r = plan(base, ["claim", FOLDER, "--member-branch", "trunk"]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ claimed: false, kind: "failed" });
    expect(baseRow().status).toBe("APPROVED");
  });

  it("claims the member again on a conflict, then is busy with the base row put back", () => {
    const member = memberPlan();
    const out = { landed: false, kind: "conflict", files: [`${FOLDER}/index.json`], reason: "conflicts" };
    canned(member, "close", { exit: 1, out: JSON.stringify(out) });
    const r = plan(base, ["claim", FOLDER, "--member-branch", "trunk"]);
    expect(r.json).toMatchObject({ claimed: false, kind: "busy" });
    expect(r.json.reason).toMatch(/5 landings.*the base row reads APPROVED again/);
    expect(baseRow().status).toBe("APPROVED");
  });

  it("is pr with the member repo when the member lands through a pull request, the base row RUNNING", () => {
    const member = memberPlan();
    const branch = "vwf-claim-example-change";
    canned(member, "close", { exit: 1, out: JSON.stringify({ landed: false, kind: "pr", url: null, branch }) });
    const r = plan(base, ["claim", FOLDER, "--member-branch", "trunk"]);
    expect(r.status).toBe(1);
    expect(r.json).toMatchObject({ claimed: false, kind: "pr", url: null, branch, repo: member });
    expect(baseRow().status).toBe("RUNNING");
  });

  it("resolves the base from a sibling member through its repo.home", () => {
    const member = join(root, "example-api");
    local(member, "trunk", []);
    facts(member, { "repo.home": { folder: "../base", type: "sibling" } });
    local(base, "main", [row(ID)]);
    facts(base, { "repo.members": { "example-api": { folder: "../example-api", type: "sibling" } } });
    expect(plan(member, ["pick", "--branch", "main"]).json).toEqual({
      pick: { folder: FOLDER, kind: "change" },
    });
  });

  /** A submodule `example-api` of the base, with no .config/vwf.yaml of its own. */
  function submodule(): string {
    const src = join(root, "api-src");
    git(root, "init", "-q", "-b", "trunk", src);
    write(join(src, "readme.md"), "api\n");
    git(src, "add", "-A");
    git(src, "commit", "-q", "-m", "seed");
    git(base, "-c", "protocol.file.allow=always", "submodule", "add", "-q", src, "example-api");
    git(base, "commit", "-q", "-m", "the submodule");
    return join(base, "example-api");
  }

  it("resolves a submodule member with repo.home null to its superproject (D38)", () => {
    local(base, "main", [row(ID)]);
    const member = submodule();
    writeFileSync(join(member, ".bootstrap-stub.json"), JSON.stringify({ "repo.home": null }));
    expect(plan(member, ["pick", "--branch", "main"]).json).toEqual({
      pick: { folder: FOLDER, kind: "change" },
    });
  });

  it("resolves a submodule member whose bootstrap exits 2 to its superproject (D38)", () => {
    local(base, "main", [row(ID)]);
    const member = submodule();
    expect(plan(member, ["pick", "--branch", "main"]).json).toEqual({
      pick: { folder: FOLDER, kind: "change" },
    });
  });
});
