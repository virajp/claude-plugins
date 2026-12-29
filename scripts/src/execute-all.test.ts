/**
 * vwf's all.mjs, run for real: the run file of /vwf:execute all, its watch, and
 * the landing lock of every run. Each test has a temporary HOME and log root,
 * and a fake `claude` on PATH that answers `agents --json --all` from a file.
 * Every fixture name is invented.
 */
import {
  spawn,
  spawnSync,
} from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  utimesSync,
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

const SCRIPTS = join(import.meta.dirname, "..", "..", "plugins", "vwf", "skills", "execute", "scripts");
const ALL = join(SCRIPTS, "all.mjs");
const A = "2026-11-01-alpha";
const B = "2026-11-02-beta";
const PARENT = "aaaaaaaa-0000-0000-0000-000000000001";
const ONE = "bbbbbbbb-0000-0000-0000-000000000001";
const TWO = "cccccccc-0000-0000-0000-000000000001";
const MINUTE = 60_000;
/** A pid that no process has: above the highest pid of macOS and of Linux. */
const GONE = 2 ** 30;

/** A parsed JSON value. */
type Json = any;

let root: string;
let base: string;
let logs: string;
let env: NodeJS.ProcessEnv;
let running: ReturnType<typeof spawn>[];

/** `claude agents --json --all` from $FAKE_AGENTS; any other call, or no file, fails. */
const CLAUDE = `#!/bin/sh
echo "$*" >> "$FAKE_AGENTS.calls"
[ "$*" = "agents --json --all" ] || exit 9
exec cat "$FAKE_AGENTS"
`;

const BOOTSTRAP = `#!/bin/sh
echo '{"contract":1,"command":"config get","ok":true,"code":0,"data":{"key":"repo.home","value":null,"source":"file"},"errors":[],"warnings":[]}'
`;

/** A repo with a .config/vwf.yaml: the base of a product. */
function repo(dir: string) {
  mkdirSync(join(dir, ".config"), { recursive: true });
  writeFileSync(join(dir, ".config", "vwf.yaml"), "after_landing: []\n");
  spawnSync("git", ["init", "-q", dir]);
  return dir;
}

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), "vwf-all-")));
  base = repo(join(root, "one", "harbor"));
  logs = join(root, "logs");
  running = [];
  const bin = join(root, "bin");
  mkdirSync(bin);
  mkdirSync(join(root, "home"));
  for (const [name, text] of [["claude", CLAUDE], ["bootstrap", BOOTSTRAP]] as const) {
    writeFileSync(join(bin, name), text);
    chmodSync(join(bin, name), 0o755);
  }
  env = {
    ...process.env,
    HOME: join(root, "home"),
    PATH: `${bin}:${process.env.PATH}`,
    VWF_LOG_ROOT: logs,
    VWF_WATCH_INTERVAL_MS: "20",
    CLAUDE_CODE_SESSION_ID: PARENT,
    FAKE_AGENTS: join(root, "agents.json"),
  };
  agents([]);
});

afterEach(() => {
  running.forEach((p) => p.kill());
  rmSync(root, { recursive: true, force: true });
});

function agents(rows: Json[] | null) {
  const file = join(root, "agents.json");
  if (rows === null) {
    rmSync(file, { force: true });
  } else {
    writeFileSync(file, JSON.stringify(rows));
  }
}

/** A row of a session whose process lives: this test. */
const live = (sessionId: string, over: Json = {}): Json => ({
  sessionId,
  name: `name of ${sessionId.slice(0, 2)}`,
  pid: process.pid,
  status: "busy",
  ...over,
});

function answer(r: { status: number | null; stdout: string; stderr: string }) {
  return { status: r.status, json: r.stdout === "" ? null : JSON.parse(r.stdout) as Json, stderr: r.stderr };
}

function all(args: string[], extra: NodeJS.ProcessEnv = {}, cwd = base) {
  return answer(
    spawnSync("node", [ALL, ...args], { cwd, env: { ...env, ...extra }, encoding: "utf8", timeout: 20_000 }),
  );
}

/** The same call with no wait for its end. */
function later(args: string[], extra: NodeJS.ProcessEnv = {}) {
  const p = spawn("node", [ALL, ...args], { cwd: base, env: { ...env, ...extra } });
  running.push(p);
  let stdout = "";
  let stderr = "";
  p.stdout.on("data", (d) => stdout += d);
  p.stderr.on("data", (d) => stderr += d);
  return new Promise<ReturnType<typeof answer>>((done) =>
    p.on("close", (status) => done(answer({ status, stdout, stderr })))
  );
}

async function until(test: () => boolean) {
  for (let i = 0; !test(); i++) {
    if (i > 400) {
      throw new Error("the condition did not come");
    }
    await new Promise((r) => setTimeout(r, 25));
  }
}

const file = () => join(logs, "harbor", "all.json");
const run = (): Json => JSON.parse(readFileSync(file(), "utf8"));
const entry = (plan = A): Json => run().sessions.find((s: Json) => s.plan === plan);
const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE).toISOString();

function edit(fn: (run: Json) => void) {
  const doc = run();
  fn(doc);
  writeFileSync(file(), JSON.stringify(doc));
}

const open = (session = PARENT, extra: NodeJS.ProcessEnv = {}, cwd = base) =>
  all(["open", "--session", session, "--host", "desktop", "--ref", "local_1"], extra, cwd);

/** An open run with a session of plan A, after its HELLO. */
function started(state = "running") {
  expect(open().status).toBe(0);
  expect(all(["add", A, "--name", "vwf alpha 0001", "--host", "cli", "--ref", "b1"]).status).toBe(0);
  expect(all(["hello", A, ONE]).status).toBe(0);
  expect(all(["set", A, state]).status).toBe(0);
}

describe("the run file", () => {
  it("shows null with no run, and writes nothing", () => {
    expect(all(["show"])).toMatchObject({ status: 0, json: { run: null } });
    expect(existsSync(logs)).toBe(false);
  });

  it("opens a run in the folder of the base repo, also from a worktree", () => {
    agents([live(PARENT, { name: "harbor: all" })]);
    const git = (...args: string[]) =>
      spawnSync("git", ["-c", "user.name=E", "-c", "user.email=e@example.com", ...args], { cwd: base });
    git("add", "-A");
    git("commit", "-q", "-m", "seed");
    const wt = join(base, ".worktrees", "x");
    git("worktree", "add", "-q", wt);
    const r = open(PARENT, {}, wt);
    expect(r.json).toMatchObject({ opened: true, kept: false });
    expect(run()).toEqual({
      format: 1,
      root: base,
      started: expect.any(String),
      ended: "",
      parent: { session: PARENT, ref: "local_1", name: "harbor: all", host: "desktop" },
      watch: null,
      after: [],
      sessions: [],
      notes: [],
    });
    expect(readdirSync(join(logs, "harbor"))).toEqual(["all.json"]);
  });

  it("names a session: vwf, the plan name and 4 hex characters, 59 at most", () => {
    const first = all(["name", A]).json.name;
    expect(first).toMatch(/^vwf alpha [0-9a-f]{4}$/);
    const long = all(["name", `2026-11-01-${"x".repeat(90)}`]).json.name;
    expect(long).toHaveLength(59);
    expect(long).toMatch(/^vwf x+ [0-9a-f]{4}$/);
    expect(all(["name", "a; rm b"]).status).toBe(2);
  });

  it("adds, greets and sets a session", () => {
    open();
    all(["add", A, "--name", "vwf alpha 0001", "--host", "cli", "--ref", "b1"]);
    expect(entry()).toEqual({
      plan: A,
      session: "",
      ref: "b1",
      name: "vwf alpha 0001",
      host: "cli",
      state: "starting",
      detail: "",
      started: expect.any(String),
      ended: "",
      reported: [],
    });
    expect(all(["hello", A, ONE]).json.session).toMatchObject({ session: ONE, state: "starting" });
    all(["set", A, "question", "Q1"]);
    expect(entry()).toMatchObject({ state: "question", detail: "Q1", ended: "" });
    all(["set", A, "landed"]);
    expect(entry()).toMatchObject({ state: "landed", detail: "", ended: expect.stringMatching(/^\d{4}/) });
    expect(all(["set", A, "done"]).status).toBe(2);
    expect(all(["set", B, "running"]).status).toBe(2);
  });

  it("reads a session with no ref as a refused start", () => {
    open();
    expect(all(["add", A, "--name", "n", "--host", "desktop"]).json.session).toMatchObject({
      ref: "",
      state: "failed",
    });
  });

  it("replaces the entry of a plan and keeps its notes", () => {
    started("stopped");
    all(["note", A, B, "--the store is a file"]);
    all(["add", A, "--name", "vwf alpha 0002", "--host", "cli", "--ref", "b2"]);
    expect(run().sessions).toHaveLength(1);
    expect(entry()).toMatchObject({ session: "", ref: "b2", state: "starting" });
    expect(run().notes).toEqual([{ to: A, from: B, text: "--the store is a file" }]);
  });

  it("keeps the after-landing steps of the landed plans, a repeated one once", () => {
    started("landed");
    all(["add", B, "--name", "vwf beta 0001", "--host", "cli", "--ref", "b2"]);
    const before = run();
    expect(all(["after", A, "mise run stage -- --all"])).toMatchObject({
      status: 0,
      json: { after: ["mise run stage -- --all"] },
    });
    all(["after", A, "--odd 'step'"]);
    expect(all(["after", B, "mise run stage -- --all"]).status).toBe(0);
    expect(run()).toEqual({ ...before, after: ["mise run stage -- --all", "--odd 'step'"] });
  });

  it("takes no after-landing step of an unknown plan, with no command, or with no open run", () => {
    expect(all(["after", A, "x"])).toMatchObject({ status: 1, json: null });
    started("landed");
    for (const args of [[B, "x"], [A], [A, " "], [A, "x", "y"]]) {
      expect(all(["after", ...args])).toMatchObject({ status: 2, json: null });
    }
    expect(run().after).toEqual([]);
  });

  it("loses no change of many processes at the same time", async () => {
    open();
    const plans = Array.from({ length: 8 }, (_, i) => `2026-11-01-p${i}`);
    await Promise.all(plans.map((p) => later(["add", p, "--name", p, "--host", "cli", "--ref", "r"])));
    expect(run().sessions.map((s: Json) => s.plan).sort()).toEqual(plans);
  });

  it("goes on after a process that ended with the guard", () => {
    open();
    writeFileSync(`${file()}.lock`, JSON.stringify({ id: "0-0", pid: GONE, pid_started: null }));
    expect(all(["note", A, B, "t"]).status).toBe(0);
    expect(readdirSync(join(logs, "harbor"))).toEqual(["all.json"]);
  });

  it("ends with the names of both files at a dead guard with a leftover marker", () => {
    open();
    const before = readFileSync(file(), "utf8");
    const guard = `${file()}.lock`;
    writeFileSync(guard, JSON.stringify({ id: "0-0", pid: GONE, pid_started: null }));
    writeFileSync(`${guard}.0-0`, "{}\n");
    const r = all(["note", A, B, "t"], { VWF_GUARD_WAIT_MS: "200" });
    expect(r).toMatchObject({ status: 2, json: null });
    expect(r.stderr).toContain(`remove ${guard} and ${guard}.0-0`);
    expect(readFileSync(file(), "utf8")).toBe(before);
    rmSync(`${guard}.0-0`);
    expect(all(["note", A, B, "t"]).status).toBe(0);
  });

  it("refuses a --ref that is no id, and a --name with a control character or a backslash", () => {
    for (const ref of ["b1; id", "$(id)", "a b", "b1\n", "-b1"]) {
      expect(all(["open", "--session", PARENT, "--host", "cli", "--ref", ref])).toMatchObject({
        status: 2,
        json: null,
      });
    }
    expect(existsSync(file())).toBe(false);
    open();
    const add = (name: string, ref: string) => all(["add", A, "--name", name, "--host", "cli", "--ref", ref]);
    for (
      const [name, ref] of [
        ["n", "b1; id"],
        ["n", "$(id)"],
        ["a\nb", "b1"],
        ["a\u001b[2J", "b1"],
        ["n", "-b1"],
        ["a\\b", "b1"],
      ] as const
    ) {
      expect(add(name, ref)).toMatchObject({ status: 2, json: null });
    }
    expect(run().sessions).toEqual([]);
    expect(add("vwf it's alpha é", "local_1-a").json.session).toMatchObject({
      name: "vwf it's alpha é",
      ref: "local_1-a",
    });
  });

  it("refuses a session id that starts with -", () => {
    expect(all(["open", "--session", "-x", "--host", "cli"])).toMatchObject({ status: 2, json: null });
    expect(existsSync(file())).toBe(false);
    started();
    for (const args of [["hello", A, "-x"], ["address", "-x"]]) {
      const r = all(args);
      expect(r).toMatchObject({ status: 2, json: null });
      expect(r.stderr).toContain("must not start with -");
    }
    expect(entry().session).toBe(ONE);
  });

  it("closes the run, and changes no ended run", () => {
    open();
    expect(all(["close"]).json.run.ended).not.toBe("");
    expect(all(["note", A, B, "t"])).toMatchObject({ status: 1, json: null });
  });

  it("exits 2 on a usage error", () => {
    for (
      const args of [[], ["nothing"], ["open"], ["open", "--session", "x", "--host", "web"], ["add", A], ["show", "x"]]
    ) {
      expect(all(args)).toMatchObject({ status: 2, json: null });
    }
  });
});

describe("open beside another run", () => {
  it("refuses while another parent is live, and names it", () => {
    open();
    agents([live(PARENT)]);
    const r = open(TWO);
    expect(r).toMatchObject({ status: 1, json: { opened: false, parent: { session: PARENT }, root: base } });
    expect(run().parent.session).toBe(PARENT);
  });

  it("takes over the run of a parent that ended, with its sessions", () => {
    started();
    agents([live(ONE), { sessionId: PARENT, name: "ended" }]);
    const r = open(TWO);
    expect(r.json).toMatchObject({ opened: true, kept: true, run: { sessions: [{ plan: A, live: true }] } });
    expect(run().parent.session).toBe(TWO);
  });

  describe("from a session that has an entry in it", () => {
    const refused = () => ({
      status: 1,
      json: {
        opened: false,
        reason: `this session has the plan ${A} of the run in ${base}: type /vwf:execute all there, in a new session`,
        parent: { session: PARENT },
      },
    });
    /** An open run, its parent ended, with an entry of plan A that has no HELLO. */
    function added(host: string, ref: string) {
      open();
      all(["add", A, "--name", "vwf alpha 0001", "--host", host, "--ref", ref]);
    }

    it("refuses its full id, in any state, also when claude fails", () => {
      started();
      for (const state of ["running", "landed"]) {
        all(["set", A, state]);
        const before = readFileSync(file(), "utf8");
        for (const rows of [[live(ONE)], null]) {
          agents(rows);
          expect(open(ONE)).toMatchObject(refused());
        }
        expect(readFileSync(file(), "utf8")).toBe(before);
      }
    });

    it("refuses a cli entry whose ref starts its id, with no HELLO", () => {
      added("cli", ONE.slice(0, 8));
      expect(all(["open", "--session", ONE, "--host", "cli"])).toMatchObject(refused());
      expect(open(TWO).json).toMatchObject({ opened: true, kept: true });
    });

    it("refuses a desktop entry with its ref, with no HELLO", () => {
      added("desktop", "local_2");
      const from = (ref: string) => all(["open", "--session", ONE, "--host", "desktop", "--ref", ref]);
      expect(from("local_2")).toMatchObject(refused());
      expect(from("local_22").json).toMatchObject({ opened: true, kept: true });
    });

    it("does not count a refused start, or a run that ended", () => {
      open();
      all(["add", A, "--name", "vwf alpha 0001", "--host", "cli"]);
      expect(all(["open", "--session", ONE, "--host", "cli"]).json).toMatchObject({ opened: true, kept: true });
      all(["hello", A, TWO]);
      all(["close"]);
      expect(open(TWO).json).toMatchObject({ opened: true, kept: false, run: { sessions: [] } });
    });
  });

  it("goes on with a warning when claude fails", () => {
    started();
    agents(null);
    expect(open(TWO).json).toMatchObject({
      opened: true,
      kept: true,
      warning: expect.stringMatching(/claude agents failed/),
    });
  });

  it("replaces an ended run, also while its parent is live", () => {
    started();
    all(["close"]);
    agents([live(PARENT)]);
    expect(open(TWO).json).toMatchObject({ opened: true, kept: false, run: { sessions: [], ended: "" } });
  });

  it("replaces the run of another root only when no session of it is live", () => {
    started();
    const twin = repo(join(root, "two", "harbor"));
    agents([live(PARENT)]);
    expect(open(TWO, {}, twin).json).toMatchObject({ opened: false, root: base });
    agents([live(ONE)]);
    expect(open(TWO, {}, twin).json).toMatchObject({
      opened: false,
      reason: expect.stringMatching(/session .* is live/),
    });
    agents([]);
    expect(open(TWO, {}, twin).json).toMatchObject({ opened: true, kept: false });
    expect(run()).toMatchObject({ root: twin, sessions: [] });
  });
});

describe("live", () => {
  it("is true with a process, false without, and null when claude fails", () => {
    started();
    const shown = () => all(["show"]).json.run;
    agents([{ sessionId: ONE, name: "old row" }, live(ONE), live(PARENT, { pid: GONE })]);
    expect(shown()).toMatchObject({ parent: { live: false }, sessions: [{ live: true }] });
    agents(null);
    expect(shown()).toMatchObject({ parent: { live: null }, sessions: [{ live: null }] });
    expect(run().parent).not.toHaveProperty("live");
  });

  it("goes by the name before HELLO", () => {
    open();
    all(["add", A, "--name", "vwf alpha 0001", "--host", "cli", "--ref", "b1"]);
    agents([live(ONE, { name: "vwf alpha 0001" })]);
    expect(all(["show"]).json.run.sessions[0].live).toBe(true);
  });

  it("gives the present name of a session, the live row first", () => {
    agents([{ sessionId: ONE, name: "old" }, live(ONE, { name: "new" })]);
    expect(all(["address", ONE])).toMatchObject({ status: 0, json: { name: "new" } });
    expect(all(["address", TWO])).toMatchObject({ status: 1, json: { name: null } });
    agents(null);
    expect(all(["address", ONE])).toMatchObject({ status: 1, json: { name: null } });
  });

  it("calls claude for the list of the agents only", () => {
    started();
    all(["show"]);
    const calls = readFileSync(join(root, "agents.json.calls"), "utf8").trim().split("\n");
    expect(new Set(calls)).toEqual(new Set(["agents --json --all"]));
  });
});

describe("sender", () => {
  const THREE = "dddddddd-0000-0000-0000-000000000001";
  const LOCAL = "local_2";
  const socket = (pid: number, dir = "/tmp/cc-socks") => `uds:${dir}/${pid}.sock`;
  const nobody = { status: 1, json: { member: null, plan: null, host: "", session: "", ref: "" } };
  let pids: Record<"one" | "two" | "three" | "parent", number>;

  /** The pid of a claude process, or of another program, that lives until the end of the test. */
  function alive(argv0 = "/opt/fake/bin/claude") {
    const p = spawn(process.execPath, ["-e", "setTimeout(() => {}, 60_000)"], { argv0 });
    running.push(p);
    return p.pid as number;
  }

  const row = (sessionId: string, pid: number, over: Json = {}) =>
    live(sessionId, { pid, id: sessionId.slice(0, 8), ...over });

  /** The rows of this Mac: the parent, the sessions of A and B, and one that is in no run. */
  const rows = (): Json[] => [
    row(PARENT, pids.parent),
    row(ONE, pids.one),
    row(TWO, pids.two),
    row(THREE, pids.three),
  ];

  /** A terminal parent, a terminal entry of A with no HELLO, and a desktop entry of B. */
  beforeEach(() => {
    pids = { one: alive(), two: alive(), three: alive(), parent: alive() };
    all(["open", "--session", PARENT, "--host", "cli"]);
    all(["add", A, "--name", "vwf alpha 0001", "--host", "cli", "--ref", ONE.slice(0, 8)]);
    all(["add", B, "--name", "vwf beta 0001", "--host", "desktop", "--ref", LOCAL]);
    agents(rows());
  });

  const alpha = { member: "plan", plan: A, host: "cli", session: ONE, ref: ONE.slice(0, 8) };
  const parent = { member: "parent", plan: null, host: "cli", session: PARENT, ref: PARENT.slice(0, 8) };

  it("finds the entry of a socket, before and after its HELLO", () => {
    expect(all(["sender", socket(pids.one)])).toMatchObject({ status: 0, json: alpha });
    all(["hello", A, ONE]);
    for (const dir of ["/tmp/cc-socks", "/private/tmp/cc-socks", "/tmp/cc-socks-502"]) {
      expect(all(["sender", socket(pids.one, dir)])).toMatchObject({ status: 0, json: alpha });
    }
  });

  it("finds the parent of a socket, and writes nothing", () => {
    const before = readFileSync(file(), "utf8");
    expect(all(["sender", socket(pids.parent)])).toMatchObject({ status: 0, json: parent });
    expect(readFileSync(file(), "utf8")).toBe(before);
  });

  it("reads the socket of another session of the Mac as no member, also with the name of an entry", () => {
    agents([...rows().slice(0, 3), row(THREE, pids.three, { name: "vwf alpha 0001" })]);
    expect(all(["sender", socket(pids.three)])).toMatchObject({
      status: 1,
      json: { member: "other", plan: null, host: "cli", session: THREE, ref: THREE.slice(0, 8) },
    });
  });

  it("gives no socket path as a ref: the short id also of a row with no id, or a bad one", () => {
    for (const id of [undefined, "$(id)", "eeeeeeee"]) {
      agents([row(THREE, pids.three, { id })]);
      expect(all(["sender", socket(pids.three)]).json.ref).toBe(THREE.slice(0, 8));
    }
  });

  it("refuses a malformed socket path, and an empty value", () => {
    const one = pids.one;
    for (
      const value of [
        "",
        " ",
        "uds:",
        `/tmp/cc-socks/${one}.sock`,
        `uds:/tmp/cc-socks/${one}`,
        `uds:/tmp/cc-socks/${one}.sock\n`,
        `uds:/tmp/cc-socks/${one}.sock; id`,
        ` uds:/tmp/cc-socks/${one}.sock`,
        `uds:/tmp/cc-socks/0${one}.sock`,
        `uds:/tmp/cc-socks/../cc-socks/${one}.sock`,
        `uds:/tmp/other/${one}.sock`,
        `uds:/home/x/tmp/cc-socks/${one}.sock`,
        "uds:/tmp/cc-socks/0.sock",
        "uds:/tmp/cc-socks/-1.sock",
        "vwf alpha 0001",
        "-x",
        "$(id)",
      ]
    ) {
      expect(all(["sender", value]), value).toMatchObject(nobody);
    }
    expect(all(["sender"])).toMatchObject({ status: 2, json: null });
  });

  it("refuses a socket whose pid has two sessions, a bad id, or no process, as one of no live session", () => {
    const lost = {
      ...nobody,
      json: { ...nobody.json, reason: "the pid of the socket is not that of one live session" },
    };
    agents([...rows(), row(THREE, pids.one)]);
    expect(all(["sender", socket(pids.one)])).toMatchObject(lost);
    for (const list of [[row(ONE, GONE)], []]) {
      agents(list);
      expect(all(["sender", socket(GONE)])).toMatchObject(lost);
    }
    agents([row("$(id)", pids.one)]);
    expect(all(["sender", socket(pids.one)])).toMatchObject(lost);
  });

  it("gives a reason of its own for a live pid that claude does not list yet", () => {
    agents(rows().filter((r) => r.pid !== pids.one));
    const r = all(["sender", socket(pids.one)]);
    expect(r).toMatchObject(nobody);
    expect(r.json.reason).toBe("the session is not listed yet");
    agents(rows());
    expect(all(["sender", socket(pids.one)])).toMatchObject({ status: 0, json: alpha });
  });

  it("does not wait for a pid that another program has now", () => {
    expect(all(["sender", socket(alive("other"))])).toMatchObject({
      ...nobody,
      json: { ...nobody.json, reason: "the pid of the socket is not that of one live session" },
    });
  });

  it("refuses an id that is of two members", () => {
    edit((doc) => doc.sessions[1] = { ...doc.sessions[0], plan: B });
    expect(all(["sender", socket(pids.one)])).toMatchObject(nobody);
    expect(all(["sender", ONE.slice(0, 8)])).toMatchObject(nobody);
  });

  it("does not take a pid that another session has now for the known session of the entry", () => {
    all(["hello", A, ONE]);
    const twin = `${ONE.slice(0, -1)}2`;
    agents([row(twin, pids.one)]);
    expect(all(["sender", socket(pids.one)])).toMatchObject(nobody);
    agents([row(THREE, pids.one)]);
    expect(all(["sender", socket(pids.one)]).json).toMatchObject({ member: "other", session: THREE });
  });

  it("says that nothing is known of a socket when claude fails", () => {
    agents(null);
    const r = all(["sender", socket(pids.one)]);
    expect(r).toMatchObject(nobody);
    expect(r.json.reason).toBe("claude agents failed");
  });

  it("takes a local id as it is, also when claude fails", () => {
    agents(null);
    const beta = { member: "plan", plan: B, host: "desktop", session: "", ref: LOCAL };
    expect(all(["sender", LOCAL])).toMatchObject({ status: 0, json: beta });
    all(["hello", B, TWO]);
    expect(all(["sender", LOCAL])).toMatchObject({ status: 0, json: { ...beta, session: TWO } });
    expect(all(["sender", "local_"])).toMatchObject(nobody);
    expect(all(["sender", "local_3"])).toMatchObject({
      status: 1,
      json: { member: "other", host: "desktop", session: "", ref: "local_3" },
    });
    all(["close"]);
    open();
    expect(all(["sender", "local_1"])).toMatchObject({
      status: 0,
      json: { member: "parent", host: "desktop", session: PARENT, ref: "local_1" },
    });
  });

  it("takes a full and a short session id as they are", () => {
    all(["hello", A, ONE]);
    for (const value of [ONE, ONE.slice(0, 8)]) {
      expect(all(["sender", value])).toMatchObject({ status: 0, json: alpha });
    }
    for (const value of [PARENT, PARENT.slice(0, 8)]) {
      expect(all(["sender", value])).toMatchObject({ status: 0, json: parent });
    }
    for (const value of [THREE, THREE.slice(0, 8)]) {
      expect(all(["sender", value])).toMatchObject({ status: 1, json: { member: "other", session: THREE } });
    }
    expect(all(["sender", "ffffffff"])).toMatchObject(nobody);
    agents([...rows(), row(`${ONE.slice(0, -1)}2`, pids.three)]);
    expect(all(["sender", ONE.slice(0, 8)])).toMatchObject(nobody);
  });

  it("takes only a full id when claude fails", () => {
    all(["hello", A, ONE]);
    agents(null);
    expect(all(["sender", ONE])).toMatchObject({ status: 0, json: alpha });
    expect(all(["sender", PARENT])).toMatchObject({ status: 0, json: parent });
    for (const session of [ONE, PARENT, THREE]) {
      const r = all(["sender", session.slice(0, 8)]);
      expect(r).toMatchObject(nobody);
      expect(r.json.reason).toBe("claude agents failed");
    }
  });

  it("refuses the start of an id that is not 8 characters long", () => {
    all(["hello", A, ONE]);
    for (const session of [ONE, PARENT, THREE]) {
      for (const length of [1, 7, 9, 35]) {
        expect(all(["sender", session.slice(0, length)]), `${length}`).toMatchObject(nobody);
      }
    }
  });

  it("takes a recorded ref of another length, as it is only", () => {
    all(["add", A, "--name", "vwf alpha 0001", "--host", "cli", "--ref", ONE.slice(0, 6)]);
    expect(all(["sender", ONE.slice(0, 6)])).toMatchObject({ status: 0, json: { member: "plan", plan: A } });
    expect(all(["sender", ONE.slice(0, 5)])).toMatchObject(nobody);
  });

  it("does not take another session with the same short id for the known one", () => {
    all(["hello", A, ONE]);
    agents([row(`${ONE.slice(0, -1)}2`, pids.three)]);
    expect(all(["sender", ONE.slice(0, 8)])).toMatchObject(nobody);
  });

  it("knows nobody with no run", () => {
    rmSync(file());
    expect(all(["sender", socket(pids.one)])).toMatchObject(nobody);
  });
});

describe("watch", () => {
  const reason = (r: Json) => r.json?.reason;

  /** The action log of the session, `minutes` old, found by its marker. */
  function log(minutes: number) {
    const path = join(logs, "member", `${A}.jsonl`);
    for (const f of [path, join(logs, "active", ONE)]) {
      mkdirSync(dirname(f), { recursive: true });
    }
    writeFileSync(path, "{}\n");
    writeFileSync(join(logs, "active", ONE), `${path}\nrun\n`);
    const at = new Date(Date.now() - minutes * MINUTE);
    utimesSync(path, at, at);
    return path;
  }

  it("ends at a session with no STATE that is not live, and says it once", async () => {
    started();
    expect(all(["watch"])).toMatchObject({ status: 0, json: { reason: "not-live", plan: A, session: ONE } });
    expect(entry().reported).toEqual(["not-live"]);
    const next = later(["watch"]);
    await until(() => run().watch !== null && run().watch !== undefined);
    agents([live(ONE)]);
    await until(() => entry().reported.length === 0);
    agents([]);
    expect(reason(await next)).toBe("not-live");
  });

  it("leaves a session with a STATE alone", async () => {
    started("landed");
    const watching = later(["watch"]);
    await until(() => run().watch !== null);
    await new Promise((r) => setTimeout(r, 200));
    all(["close"]);
    await watching;
    expect(entry().reported).toEqual([]);
  });

  it("ends at a session that waits at a prompt", () => {
    started();
    agents([live(ONE, { waitingFor: "permission" })]);
    expect(reason(all(["watch"]))).toBe("prompt");
  });

  it("ends at a session with no HELLO in five minutes", () => {
    open();
    all(["add", A, "--name", "vwf alpha 0001", "--host", "cli", "--ref", "b1"]);
    agents([live(ONE, { name: "vwf alpha 0001" })]);
    edit((r) => r.sessions[0].started = ago(6));
    expect(all(["watch"]).json).toEqual({ reason: "no-hello", plan: A, session: "" });
  });

  it("ends at a running session that is idle, its log 30 minutes old", () => {
    started();
    log(31);
    agents([live(ONE, { status: "idle" })]);
    expect(reason(all(["watch"]))).toBe("quiet");
  });

  /** The PING record in the reported list of a plan. */
  const ping = (plan = A) => entry(plan).reported.find((r: Json) => typeof r === "object");

  /** Move the PING of a plan `minutes` back. */
  function pingedAgo(minutes: number, plan = A) {
    edit((r) => {
      const { reported } = r.sessions.find((s: Json) => s.plan === plan);
      reported.find((x: Json) => typeof x === "object").ping = ago(minutes);
    });
  }

  /** A watch that starts, and that a wake of the parent then ends. */
  async function interrupted(...plans: string[]) {
    const before = run().watch;
    const watching = later(["watch", ...plans.flatMap((p) => ["--pong", p])]);
    await until(() => run().watch !== before);
    process.kill(run().watch);
    await watching;
  }

  /** An idle session that got its PING after quiet. */
  function quiet() {
    started();
    agents([live(ONE, { status: "idle" })]);
    edit((r) => r.sessions[0].reported = ["quiet"]);
    return log(31);
  }

  it("goes on counting the five minutes of a PING at a restart, and gives no-pong once", async () => {
    quiet();
    await interrupted(A);
    pingedAgo(4);
    const first = ping();
    await interrupted(A);
    expect(ping()).toEqual(first);
    pingedAgo(6);
    expect(reason(all(["watch", "--pong", A]))).toBe("no-pong");
    expect(entry().reported).toEqual(["quiet", "no-pong"]);
  });

  it("clears the PING when the log changed, also between two watches", async () => {
    const path = quiet();
    await interrupted(A);
    pingedAgo(6);
    utimesSync(path, new Date(), new Date());
    await interrupted(A);
    expect(ping()).toBeUndefined();

    log(31);
    // The watch before can have dropped quiet, as the log was new; a new quiet would end this one.
    edit((r) => r.sessions[0].reported = ["quiet"]);
    const watching = later(["watch", "--pong", A]);
    await until(() => ping() !== undefined);
    utimesSync(path, new Date(), new Date());
    await until(() => ping() === undefined);
    all(["close"]);
    await watching;
  });

  it("drops the PING at a watch with no --pong for its plan", async () => {
    quiet();
    await interrupted(A);
    pingedAgo(6);
    await interrupted();
    expect(ping()).toBeUndefined();
  });

  it("counts for each --pong plan by itself", async () => {
    quiet();
    all(["add", B, "--name", "vwf beta 0001", "--host", "cli", "--ref", "b2"]);
    all(["hello", B, TWO]);
    all(["set", B, "running"]);
    const path = join(logs, "harbor", `${B}.jsonl`);
    writeFileSync(path, "{}\n");
    utimesSync(path, new Date(ago(40)), new Date(ago(40)));
    agents([live(ONE, { status: "idle" }), live(TWO, { status: "idle" })]);
    edit((r) => r.sessions[1].reported = ["quiet"]);
    await interrupted(A, B);
    expect(ping(A)).toBeDefined();
    pingedAgo(6, B);
    expect(all(["watch", "--pong", A, "--pong", B]).json).toMatchObject({ reason: "no-pong", plan: B });
    expect(ping(A)).toBeDefined();
    pingedAgo(6, A);
    expect(all(["watch", "--pong", A, "--pong", B]).json).toMatchObject({ reason: "no-pong", plan: A });
    expect(all(["watch", "--pong", "2026-01-01-ghost"]).status).toBe(2);
  });

  it("does nothing while claude fails, and ends after five tries with no reason", () => {
    started();
    agents(null);
    const r = all(["watch"]);
    expect(r).toMatchObject({ status: 1, json: { reason: null, message: expect.stringMatching(/failed 5 times/) } });
    expect(entry().reported).toEqual([]);
  });

  it("stops the watch before it", async () => {
    started();
    agents([live(ONE)]);
    const first = later(["watch"]);
    await until(() => run().watch !== null);
    const pid = run().watch;
    const second = later(["watch"]);
    await first;
    await until(() => run().watch !== pid);
    agents([]);
    expect(reason(await second)).toBe("not-live");
  });

  it("does not stop a process that is not a watch", () => {
    started();
    edit((r) => r.watch = process.pid);
    expect(reason(all(["watch"]))).toBe("not-live");
  });

  it("--parent ends when the parent is not live, and writes nothing", async () => {
    started();
    agents([live(PARENT), live(ONE)]);
    const before = readFileSync(file(), "utf8");
    const watching = later(["watch", "--parent"], { CLAUDE_CODE_SESSION_ID: ONE });
    await new Promise((r) => setTimeout(r, 300));
    agents([live(ONE)]);
    expect((await watching).json).toEqual({ reason: "not-live", plan: null, session: PARENT });
    expect(readFileSync(file(), "utf8")).toBe(before);
  });

  it("--parent does not take a failure of claude for an end", () => {
    started();
    agents(null);
    expect(all(["watch", "--parent"])).toMatchObject({ status: 1, json: { reason: null } });
  });
});

/** Node 26 names its main thread node-MainThread, and ps on Linux gives that name, not the symlink's. */
const AS_CLAUDE = process.platform === "linux" ? `process.title = "claude"; ` : "";

describe("the landing lock", () => {
  const lockFile = () => join(logs, "harbor", "landing.lock");
  const holder = (): Json => JSON.parse(readFileSync(lockFile(), "utf8"));
  const as = (session: string) => ({ CLAUDE_CODE_SESSION_ID: session });

  function held(over: Json = {}) {
    mkdirSync(dirname(lockFile()), { recursive: true });
    const lock = { root: base, session: ONE, plan: A, pid: process.pid, pid_started: null, at: ago(0), ...over };
    writeFileSync(lockFile(), JSON.stringify(lock));
  }

  it("is taken, taken again by its session, and refused to another", () => {
    expect(all(["lock", A], as(ONE))).toMatchObject({ status: 0, json: { locked: true } });
    expect(holder()).toMatchObject({ root: base, session: ONE, plan: A });
    expect(all(["lock", A], as(ONE)).json).toEqual({ locked: true, held: true });
    expect(all(["lock", B], as(TWO))).toMatchObject({
      status: 1,
      json: { locked: false, holder: { session: ONE, plan: A } },
    });
    expect(readdirSync(join(logs, "harbor"))).toEqual(["landing.lock"]);
  });

  it("goes to one of two processes at the same time", async () => {
    for (let i = 0; i < 5; i++) {
      const both = await Promise.all([later(["lock", A], as(ONE)), later(["lock", B], as(TWO))]);
      expect(both.map((r) => r.json.locked).sort()).toEqual([false, true]);
      rmSync(lockFile());
    }
  });

  it("goes to one of two processes that find a dead lock at the same time", async () => {
    for (let i = 0; i < 5; i++) {
      held({ pid: GONE, session: PARENT });
      const both = await Promise.all([later(["lock", A], as(ONE)), later(["lock", B], as(TWO))]);
      const won = both.filter((r) => r.json.locked);
      expect(won).toHaveLength(1);
      expect(won[0]!.json.replaced).toEqual({ plan: A, session: PARENT });
      rmSync(lockFile());
    }
  });

  it("waits with --wait until the lock is free, or until the time ends", async () => {
    held();
    expect(all(["lock", B, "--wait", "1"], as(TWO)).json).toMatchObject({ locked: false });
    const waiting = later(["lock", B, "--wait", "15"], as(TWO));
    await new Promise((r) => setTimeout(r, 500));
    expect(all(["unlock", A], as(ONE)).json).toEqual({ unlocked: true });
    expect((await waiting).json).toEqual({ locked: true });
  });

  it("replaces a lock whose pid is gone, or belongs to a later process", () => {
    for (const over of [{ pid: GONE }, { pid_started: "Mon Jan 1 00:00:00 2001" }]) {
      held(over);
      expect(all(["lock", B], as(TWO)).json).toEqual({ locked: true, replaced: { plan: A, session: ONE } });
    }
  });

  it("replaces a lock with no pid after 60 minutes only", () => {
    held({ pid: null, at: ago(59) });
    expect(all(["lock", B], as(TWO)).json).toMatchObject({ locked: false });
    held({ pid: null, at: ago(61) });
    expect(all(["lock", B], as(TWO)).json).toMatchObject({ locked: true, replaced: { plan: A } });
  });

  it("does not replace a dead lock of another root, and does not wait for it", () => {
    held({ pid: GONE, root: "/elsewhere/harbor" });
    expect(all(["lock", B, "--wait", "60"], as(TWO))).toMatchObject({
      status: 1,
      json: { locked: false, dead: true, reason: expect.stringContaining("/elsewhere/harbor") },
    });
    expect(holder().root).toBe("/elsewhere/harbor");
  });

  it("is removed by its holder only, or by the user with --force and the plan", () => {
    held();
    expect(all(["unlock", A], as(TWO))).toMatchObject({
      status: 1,
      json: { unlocked: false, holder: { session: ONE } },
    });
    expect(all(["unlock", B], as(ONE)).status).toBe(1);
    expect(all(["unlock", B, "--force"], as(TWO)).status).toBe(1);
    expect(all(["unlock", A, "--force"], as(TWO))).toMatchObject({ status: 0, json: { unlocked: true } });
    expect(existsSync(lockFile())).toBe(false);
    expect(all(["unlock", A], as(ONE))).toMatchObject({ status: 0, json: { unlocked: true } });
  });

  describe("with no session id", () => {
    const none = { CLAUDE_CODE_SESSION_ID: "" };

    /** The answer of each call of all.mjs, all from one process with the name claude. */
    function fromClaude(...calls: string[][]) {
      const host = join(root, "host");
      mkdirSync(host, { recursive: true });
      rmSync(join(host, "claude"), { force: true });
      symlinkSync(process.execPath, join(host, "claude"));
      const code = `${AS_CLAUDE}const { spawnSync } = require("node:child_process");`
        + `for (const a of ${JSON.stringify(calls)}) process.stdout.write(`
        + `spawnSync(${JSON.stringify(process.execPath)}, [${
          JSON.stringify(ALL)
        }, ...a], { encoding: "utf8" }).stdout);`;
      const r = spawnSync(join(host, "claude"), ["-e", code], {
        cwd: base,
        env: { ...env, ...none },
        encoding: "utf8",
      });
      return r.stdout.trim().split("\n").map((l) => JSON.parse(l) as Json);
    }

    it("gives the lock to neither of two processes when ps fails", async () => {
      const ps = join(root, "bin", "ps");
      writeFileSync(ps, "#!/bin/sh\nexit 1\n");
      chmodSync(ps, 0o755);
      const both = await Promise.all([later(["lock", A], none), later(["lock", B], none)]);
      for (const r of both) {
        expect(r).toMatchObject({ status: 2, json: null, stderr: expect.stringMatching(/nothing identifies/) });
      }
      expect(existsSync(lockFile())).toBe(false);

      held({ session: "nosession", pid: null });
      expect(all(["unlock", A], none)).toMatchObject({ status: 1, json: { unlocked: false } });
    });

    it("knows its own lock by the claude process and its start", () => {
      expect(fromClaude(["lock", A], ["lock", A], ["unlock", A])).toEqual([
        { locked: true },
        { locked: true, held: true },
        { unlocked: true },
      ]);
    });

    it("does not take the lock of another process for its own", () => {
      held({ session: "nosession", pid: process.pid });
      expect(fromClaude(["lock", A], ["unlock", A])).toMatchObject([{ locked: false }, { unlocked: false }]);
    });
  });

  it("records the nearest ancestor with the name claude, and its start", () => {
    const host = join(root, "host");
    mkdirSync(host);
    symlinkSync(process.execPath, join(host, "claude"));
    const code = `${AS_CLAUDE}const r = require("node:child_process").spawnSync(${JSON.stringify(process.execPath)}, `
      + `${JSON.stringify([ALL, "lock", A])}, { encoding: "utf8" }); process.stdout.write(String(process.pid));`;
    const r = spawnSync(join(host, "claude"), ["-e", code], { cwd: base, env, encoding: "utf8" });
    expect(holder()).toMatchObject({ pid: Number(r.stdout), pid_started: expect.stringMatching(/\d{4}$/) });
    expect(all(["lock", B], as(TWO)).json).toMatchObject({ locked: true, replaced: { plan: A } });
  });
});
