import {
  expect,
  test,
} from "claude-code/testing";

import {
  expandHome,
  folderIn,
  FRESH_MS,
  gapCounts,
  homeOf,
  indexRows,
  joinPath,
  layout,
  memberPaths,
  openerOf,
  phaseOf,
  planSession,
  readFolder,
  readRunFile,
  replay,
  replayOf,
  resolveBase,
  resumeOf,
  reviewName,
  roleOf,
  rowFromFolder,
  runCounts,
  runningRows,
  runPlans,
  sessionLine,
  sessionOf,
  shortName,
  stateOf,
  time,
  unitForAgent,
} from "./plan";

test("finds folders and wave-review names", async () => {
  expect(folderIn("/vwf:execute docs/plans/2026-10-18-retire-tool-config"))
    .toBe("2026-10-18-retire-tool-config");
  expect(folderIn("next")).toBe(undefined);
  expect(reviewName("R2")).toBe("R2");
  expect(reviewName("R-late")).toBe("R-late");
  expect(reviewName("run-1")).toBe(undefined);
  expect(reviewName(undefined, "R2 wave review")).toBe("R2");
  expect(reviewName(undefined, "R2-late wave review")).toBe("R2-late");
  expect(reviewName(undefined, "R-late contract review")).toBe("R-late");
  expect(reviewName(undefined, "run-1 the plan")).toBe(undefined);
  expect(reviewName(undefined, "Review R2")).toBe(undefined);
});

test("ties an unnamed agent by the start of its description", async () => {
  const units = [{ id: "U2", file: "02-pane.md" }];
  expect(unitForAgent("general-purpose", undefined, units, "U2 The pane"))
    .toBe("U2");
  expect(unitForAgent("general-purpose", undefined, units, "U2-late1 fix"))
    .toBe("U2");
  expect(unitForAgent("general-purpose", undefined, units, "find U2 things"))
    .toBe(undefined);
  expect(unitForAgent("general-purpose", undefined, units, "U9 no such unit"))
    .toBe(undefined);
});

test("a teammate woken by a message is live again, from its first start", async () => {
  reset();
  const lines = [
    line("run.start", { mode: "fresh" }),
    line("tool.start", {
      tool: "Agent",
      tool_use_id: "t1",
      summary: "general-purpose :: U2 :: The pane",
    }),
    line("tool.end", { tool: "Agent", tool_use_id: "t1", child: "a1" }),
    line("agent.start", { agent: "a1", agent_type: "U2" }),
    line("agent.end", { agent: "a1", agent_type: "U2" }),
  ];
  const idle = replay(lines, folder());
  expect(idle.units[1]!.agent!.live).toBe(false);
  const first = idle.units[1]!.agent!.startedAt;
  lines.push(line("agent.start", { agent: "a1", agent_type: "U2" }));
  const woken = replay(lines, folder());
  expect(woken.units[1]!.agent!.live).toBe(true);
  expect(woken.units[1]!.agent!.startedAt).toBe(first);
});

test("maps a reviewer by its row, and a coder by its unit file", async () => {
  const units = [
    { id: "U1", file: "01-checker-accepts.md" },
    { id: "U2", file: "02-packs.md" },
    { id: "U3", file: "03-review.md" },
  ];
  expect(
    unitForAgent(
      "vwf:execute-code-reviewer",
      undefined,
      units,
      "loop U3-late1, round 1: 01-checker-accepts.md",
    ),
  )
    .toBe("U3");
  const prompt = "Decisions: | 1 | Matching | … | U1 |\nDepends on U1.\nUnit file: docs/plans/x/03-review.md";
  expect(unitForAgent("vwf:execute-coder", undefined, units, prompt))
    .toBe("U3");
  expect(
    unitForAgent("vwf:execute-security-reviewer", undefined, units, prompt),
  )
    .toBe("U1");
  expect(unitForAgent("general-purpose", "U2", units)).toBe("U2");
  expect(unitForAgent("general-purpose", "U9", units)).toBe(undefined);
});

test("reads members and the home, and resolves the base repo", async () => {
  expect(
    memberPaths(`product_name = "product"
topology = "multi-repo"

[members.api]
folder = "../api" # the API
type = "sibling"
url = "git@example.com:o/api.git"

[members."app"]
type = 'submodule'
folder = 'app'

[members.web]
type = "submodule"

[members.lib]
folder = "packages/lib"
type = "folder"

[deploy.production]
api = "https://api.example.com"
folder = "nope"
`),
  )
    .toEqual(["../api", "app", "web"]);
  expect(memberPaths("")).toEqual([]);
  expect(homeOf(`topology = "single"

[home]
folder = ".."
type = "submodule"
`))
    .toBe("..");
  expect(homeOf("[members.api]\nfolder = \"../api\"\ntype = \"sibling\"\n"))
    .toBe(undefined);
  expect(joinPath("/w/api", "../product")).toBe("/w/product");
  // A worktree of a member: its main checkout, then the home.
  const files: Record<string, string> = {
    "/w/api/.config/bootstrap/repo.toml": "[home]\nfolder = \"../product\"\ntype = \"sibling\"\n",
    "/w/product/.config/vwf.yaml": "config_format: 27\n",
  };
  const base = await resolveBase("/w/api/.worktrees/x", {
    read: async (path) => files[path],
    git: async (cwd, args) =>
      args.includes("--show-toplevel")
        ? `${cwd}\n`
        : cwd.startsWith("/w/api")
        ? "/w/api/.git\n"
        : undefined,
  });
  expect(base).toBe("/w/product");
});

// The JSON plan format and the action log.

const T0 = "2026-10-25T09:30:00.000Z";
const T1 = "2026-10-25T09:40:00.000Z";
const T2 = "2026-10-25T09:50:00.000Z";

const PLANS = (statuses: string[]) =>
  JSON.stringify({
    format: 1,
    plans: statuses.map((status, i) => ({
      id: `P${i + 1}`,
      folder: `docs/plans/2026-10-2${i}-plan-${i}`,
      kind: "change",
      title: `Plan ${i}`,
      target_repo: null,
      status,
      gaps: null,
      requires: [],
      backlog: [],
      backlog_pieces: [],
      started: status === "RUNNING" ? T0 : "",
      ended: "",
    })),
  });

test("reads the RUNNING rows of docs/plans/index.json", async () => {
  expect(runningRows(PLANS(["APPROVED", "COMPLETE"])).rows).toEqual([]);
  const one = runningRows(PLANS(["RUNNING", "APPROVED"]));
  expect(one.rows.map((row) => row.folder)).toEqual([
    "docs/plans/2026-10-20-plan-0",
  ]);
  expect(one.rows[0]!.target_repo).toBe(null);
  expect(one.rows[0]!.status).toBe("RUNNING");
  expect(one.rows[0]!.started).toBe(T0);
  expect(one.rows[0]!.ended).toBe("");
  expect(one.problem).toBe(undefined);
  expect(runningRows(PLANS(["RUNNING", "RUNNING"])).rows.length).toBe(2);
  // A row from before the times: both read "".
  const old = runningRows(
    JSON.stringify({
      plans: [{ folder: "docs/plans/x", status: "RUNNING", started: 5 }],
    }),
  );
  expect(old.rows[0]!.started).toBe("");
  expect(old.rows[0]!.ended).toBe("");
  const bad = runningRows("{ not json");
  expect(bad.rows).toEqual([]);
  expect(typeof bad.problem).toBe("string");
});

test("strips control characters from a malformed JSON's problem", async () => {
  const bad = "{\"title\": \u001b]0;pwned\u0007\u001b[31m}";
  // eslint-disable-next-line no-control-regex
  const control = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/;
  const plan = runningRows(bad).problem ?? "";
  const folder = readFolder(bad).problem ?? "";
  expect(plan).not.toBe("");
  expect(folder).not.toBe("");
  expect(control.test(plan)).toBe(false);
  expect(control.test(folder)).toBe(false);
});

test("a row made from a folder", async () => {
  const folder = readFolder(JSON.stringify({
    title: "T",
    status: { state: "COMPLETE", detail: "" },
    units: [
      { id: "U1", started: "2026-01-02T00:00:00.000Z", ended: "2026-01-03T00:00:00.000Z" },
      { id: "U2", started: "2026-01-01T00:00:00.000Z", ended: "2026-01-02T00:00:00.000Z" },
    ],
  }))
    .folder;
  const made = rowFromFolder("docs/plans/archived/x", folder!);
  expect(made).toMatchObject({
    status: "COMPLETE",
    title: "T",
    started: "2026-01-01T00:00:00.000Z",
    ended: "2026-01-03T00:00:00.000Z",
  });
});

test("a row that reads APPROVED did not run", async () => {
  expect(phaseOf({ state: "APPROVED", rowStatus: "APPROVED", hasLiveAgent: false, now: 0 }))
    .toBe("not-run");
  expect(phaseOf({ state: "ARCHIVED", rowStatus: "ARCHIVED", hasLiveAgent: false, now: 0 }))
    .toBe("ended");
});

test("the replay keeps the log's last tool call", async () => {
  const folder = readFolder(JSON.stringify({ title: "T", units: [] })).folder!;
  const state = replay([
    JSON.stringify({ ts: "2026-01-01T00:00:00.000Z", event: "tool.start", tool: "Read", summary: "a" }),
    JSON.stringify({ ts: "2026-01-01T00:01:00.000Z", event: "tool.start", tool: "Bash", summary: "b" }),
    JSON.stringify({ ts: "2026-01-01T00:02:00.000Z", event: "tool.end", tool: "Bash" }),
  ], folder);
  expect(state.lastTool).toEqual({
    tool: "Bash",
    summary: "b",
    at: Date.parse("2026-01-01T00:01:00.000Z"),
  });
});

test("expands a leading ~/ only", async () => {
  expect(expandHome("~/Library/Caches/vwf/r/p.jsonl", "/Users/me")).toBe(
    "/Users/me/Library/Caches/vwf/r/p.jsonl",
  );
  expect(expandHome("/tmp/~/x", "/Users/me")).toBe("/tmp/~/x");
});

const FOLDER_JSON = JSON.stringify({
  format: 1,
  title: "The \u001b[31mpane",
  status: { state: "RUNNING", detail: "wave \u001b[2" },
  units: [
    {
      id: "U1",
      title: "The core",
      wave: 1,
      file: "01-core.md",
      kind: "edit",
      status: "green",
      commit: "abc1234",
      rounds: 1,
      started: T0,
      ended: T1,
    },
    {
      id: "U2",
      title: "The pane",
      wave: 2,
      file: "02-pane.md",
      kind: "edit",
      status: "running",
      commit: "",
      rounds: 0,
      // Re-run: the first start stays, the end is cleared (T4).
      started: T0,
      ended: "",
    },
    {
      id: "U3",
      title: "Review",
      wave: 3,
      file: "03-review.md",
      kind: "review",
      status: "pending",
      commit: "",
      rounds: 0,
      range: { from: "", to: "" },
      started: "",
      ended: "",
    },
  ],
  waves: [
    { id: "W1", status: "green", started: T0, ended: T1 },
    { id: "W2", status: "running", started: T1, ended: "" },
    { id: "W3", status: "pending", started: "", ended: "" },
  ],
  stages: {
    renders: { state: "skipped", detail: "no covers", started: "", ended: T2 },
    acceptance: { state: "running", detail: "", started: T2, ended: "" },
  },
  gaps: [
    { id: "G1", unit: "U2", stage: "", text: "open one", state: "open" },
    { id: "G2", unit: "U1", stage: "", text: "closed one", state: "closed" },
  ],
  run: { worktree: ".worktrees/pane", log: "~/Library/Caches/vwf/r/p.jsonl" },
});

const folder = () => readFolder(FOLDER_JSON).folder!;

test("reads a folder's index.json, its units, waves and stages with their times", async () => {
  const read = readFolder(FOLDER_JSON);
  expect(read.problem).toBe(undefined);
  const f = read.folder!;
  expect(f.title).toBe("The [31mpane");
  expect(f.state).toBe("RUNNING");
  expect(f.detail).toBe("wave [2");
  expect(f.units.map((u) => `${u.id}:${u.title}:${u.status}`))
    .toEqual(["U1:The core:green", "U2:The pane:running", "U3:Review:pending"]);
  expect(f.units.map((u) => [u.started, u.ended])).toEqual([
    [T0, T1],
    [T0, ""],
    ["", ""],
  ]);
  expect(f.units[2]!.range).toEqual({ from: "", to: "" });
  expect(f.waves).toEqual([
    { id: "W1", status: "green", started: T0, ended: T1 },
    { id: "W2", status: "running", started: T1, ended: "" },
    { id: "W3", status: "pending", started: "", ended: "" },
  ]);
  expect(f.stages).toEqual([
    { name: "renders", state: "skipped", started: "", ended: T2 },
    { name: "acceptance", state: "running", started: T2, ended: "" },
  ]);
  expect(f.run.log).toBe("~/Library/Caches/vwf/r/p.jsonl");
  expect(readFolder(JSON.stringify({ title: "x", run: {} })).folder!.run)
    .toEqual({});
  expect(typeof readFolder("nope").problem).toBe("string");
});

test("a folder lacking the time keys and the waves list still reads", async () => {
  const old = readFolder(JSON.stringify({
    title: "Old",
    status: { state: "RUNNING" },
    units: [{ id: "U1", title: "x", wave: 1, status: "green", started: 7 }],
    stages: { ux: { state: "skipped" } },
    gaps: [],
    run: {},
  }))
    .folder!;
  expect(old.detail).toBe("");
  expect(old.units[0]!.started).toBe("");
  expect(old.units[0]!.ended).toBe("");
  expect(old.waves).toEqual([]);
  expect(old.stages).toEqual([
    { name: "ux", state: "skipped", started: "", ended: "" },
  ]);
});

test("reads a time string; \"\" and junk read as none", async () => {
  expect(time(T0)).toBe(Date.parse(T0));
  expect(time("")).toBe(undefined);
  expect(time("soon")).toBe(undefined);
  expect(time(5)).toBe(undefined);
});

test("T8: live, paused or stopped, ended", async () => {
  const now = Date.parse("2026-10-25T10:00:00Z");
  const base = { state: "RUNNING", rowStatus: "RUNNING", now };
  // A live agent keeps it live, however old the log.
  expect(phaseOf({ ...base, hasLiveAgent: true, lastAt: now - FRESH_MS * 3 }))
    .toBe("live");
  // A last line under FRESH_MS old keeps it live.
  expect(phaseOf({ ...base, hasLiveAgent: false, lastAt: now - FRESH_MS + 1 }))
    .toBe("live");
  expect(phaseOf({ ...base, hasLiveAgent: false, lastAt: now - FRESH_MS }))
    .toBe("paused");
  // No log line yet: the row's start stands in.
  expect(phaseOf({ ...base, hasLiveAgent: false, rowStarted: now - 1000 }))
    .toBe("live");
  expect(phaseOf({ ...base, hasLiveAgent: false })).toBe("paused");
  // BLOCKED or COMPLETE (folder), COMPLETE (row): ended, live agent or not.
  expect(phaseOf({ ...base, state: "BLOCKED", hasLiveAgent: true }))
    .toBe("ended");
  expect(phaseOf({ ...base, state: "COMPLETE", hasLiveAgent: false }))
    .toBe("ended");
  expect(phaseOf({ ...base, rowStatus: "COMPLETE", hasLiveAgent: true }))
    .toBe("ended");
});

const SESSION = "aaaaaaaa-1111";
let clock = Date.parse("2026-10-25T10:00:00Z");
const line = (event: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    ts: new Date(clock += 1000).toISOString(),
    run: "20261025-100000-aaaaaaaa",
    session: SESSION,
    agent: null,
    event,
    ...extra,
  });
const at = (n: number) => Date.parse("2026-10-25T10:00:00Z") + n * 1000;
const reset = () => {
  clock = Date.parse("2026-10-25T10:00:00Z");
};

test("replays the agents, the session and the last line's ts; the times are the folder's", async () => {
  reset();
  const lines = [
    line("run.start", { mode: "fresh" }), // 1
    line("plan.snapshot", { units: [] }), // 2
    line("tool.start", {
      tool: "Agent",
      tool_use_id: "t1",
      summary: "general-purpose :: U1 :: The core [bg]",
    }), // 3
    line("tool.end", { tool: "Agent", tool_use_id: "t1", child: "a1" }), // 4
    line("agent.start", { agent: "a1", agent_type: "general-purpose" }), // 5
    line("row", { unit: "U1", wave: 1, status: "running" }), // 6
    line("agent.end", { agent: "a1", agent_type: "general-purpose" }), // 7
    line("row", { unit: "U1", wave: 1, status: "green", commit: "abc" }), // 8
    line("run.end", { outcome: "complete" }), // 9
  ];
  const state = replay(lines, folder());
  expect(state.noData).toBe(false);
  expect(state.session).toBe(SESSION);
  expect(state.lastAt).toBe(at(9));
  expect(state.live).toEqual([]);
  const u1 = state.units[0]!;
  expect([u1.started, u1.ended]).toEqual([T0, T1]);
  expect(u1.agent!.id).toBe("a1");
  expect(u1.agent!.name).toBe("U1");
  expect(u1.agent!.live).toBe(false);
  expect(state.units[1]!.started).toBe(T0);
  expect(state.units[1]!.ended).toBe("");
  expect(state.waves.map((wave) => wave.status)).toEqual([
    "green",
    "running",
    "pending",
  ]);
  expect(state.stages.map((stage) => stage.name)).toEqual([
    "renders",
    "acceptance",
  ]);
  expect(state.detail).toBe("wave [2");
  expect(state.title).toBe("The [31mpane");
});

test("the session is the last run.start's, else the last line's", async () => {
  reset();
  const resumed = [
    line("run.start", { mode: "fresh" }),
    line("stop", { reason: "blocked" }),
    line("run.start", { mode: "resume", session: "bbbbbbbb-2222" }),
    line("tool.start", { tool: "Bash", tool_use_id: "b1", summary: "ls" }),
  ];
  expect(replay(resumed, folder()).session).toBe("bbbbbbbb-2222");
  const tail = [
    line("tool.start", {
      tool: "Bash",
      tool_use_id: "b1",
      summary: "ls",
      session: "cccccccc-3333",
    }),
  ];
  const state = replay(tail, folder(), { partial: true });
  expect(state.partial).toBe(true);
  expect(state.session).toBe("cccccccc-3333");
});

test("takes status and gaps from the folder, never from row or gap events", async () => {
  reset();
  const lines = [
    line("run.start", { mode: "fresh" }),
    line("gap", {
      id: "L1",
      unit: "U3",
      stage: "",
      text: "log gap",
      state: "open",
    }),
    line("gap", {
      id: "G1",
      unit: "U2",
      stage: "",
      text: "open one",
      state: "closed",
    }),
    line("row", { unit: "U3", wave: 3, status: "green" }),
  ];
  const state = replay(lines, folder());
  expect(state.units.map((u) => u.status)).toEqual([
    "green",
    "running",
    "pending",
  ]);
  expect(state.units[2]!.started).toBe("");
  expect(state.gaps.map((gap) => gap.id)).toEqual(["G1"]);
});

test("ties a foreground agent before tool.end, and a reviewer by its row", async () => {
  reset();
  const lines = [
    line("run.start", { mode: "fresh" }),
    line("tool.start", {
      tool: "Agent",
      tool_use_id: "t2",
      summary: "vwf:execute-coder :: U2 :: The pane",
    }),
    line("agent.start", { agent: "a2", agent_type: "vwf:execute-coder" }),
    line("tool.start", {
      tool: "Agent",
      tool_use_id: "t3",
      summary: "vwf:execute-security-reviewer :: review U3 over 01-core.md",
    }),
    line("tool.start", {
      tool: "Agent",
      tool_use_id: "t4",
      summary: "general-purpose :: R1 :: wave review",
    }),
    line("tool.start", {
      tool: "Agent",
      tool_use_id: "t5",
      summary: "Explore :: find U1 things",
    }),
    line("tool.end", { tool: "Agent", tool_use_id: "t3", child: "a3" }),
    line("tool.end", { tool: "Agent", tool_use_id: "t4", child: "a4" }),
    line("tool.end", { tool: "Agent", tool_use_id: "t5", child: "a5" }),
    line("agent.start", {
      agent: "a3",
      agent_type: "vwf:execute-security-reviewer",
    }),
    line("agent.start", { agent: "a4", agent_type: "general-purpose" }),
  ];
  const state = replay(lines, folder());
  expect(state.units[1]!.agent!.id).toBe("a2");
  expect(state.units[1]!.agent!.live).toBe(true);
  expect(state.units[1]!.agent!.startedAt).toBe(at(3));
  expect(state.units[2]!.agent!.id).toBe("a3");
  expect(state.units[2]!.agent!.name).toBe(undefined);
  expect(state.reviews["R1"]!.id).toBe("a4");
  expect(state.units[0]!.agent).toBe(undefined);
  expect(state.live.sort()).toEqual(["a2", "a3", "a4"]);
  expect(unitForAgent("general-purpose", "U2-late1-2", folder().units)).toBe(
    "U2",
  );
  expect(unitForAgent("Explore", undefined, folder().units, "02-pane.md"))
    .toBe(undefined);
});

test("a unit with several agents shows the latest", async () => {
  reset();
  const lines = [
    line("run.start", { mode: "fresh" }),
    line("tool.start", {
      tool: "Agent",
      tool_use_id: "t1",
      summary: "general-purpose :: U2 :: one",
    }),
    line("tool.end", { tool: "Agent", tool_use_id: "t1", child: "old" }),
    line("agent.start", { agent: "old" }),
    line("agent.end", { agent: "old" }),
    line("tool.start", {
      tool: "Agent",
      tool_use_id: "t2",
      summary: "general-purpose :: U2-late1 :: two",
    }),
    line("tool.end", { tool: "Agent", tool_use_id: "t2", child: "new" }),
    line("agent.start", { agent: "new" }),
  ];
  const u2 = replay(lines, folder()).units[1]!;
  expect(u2.agent!.id).toBe("new");
  expect(u2.agent!.live).toBe(true);
});

test("skips a bad line, and says no run data with no lines", async () => {
  reset();
  const state = replay([
    line("run.start", { mode: "fresh" }),
    "{ broken",
    "",
    "[1]",
  ], folder());
  expect(state.skipped).toBe(2);
  expect(state.noData).toBe(false);
  expect(state.lastAt).toBe(at(1));
  const empty = replay([], folder());
  expect(empty.noData).toBe(true);
  expect(empty.lastAt).toBe(undefined);
  expect(empty.session).toBe(undefined);
  // D23: no log yet, the plan still shows from index.json, times included.
  expect(empty.units.map((u) => `${u.title}:${u.started}`)).toEqual([
    `The core:${T0}`,
    `The pane:${T0}`,
    "Review:",
  ]);
  expect(empty.waves.length).toBe(3);
});

test("an agent whose agent.start is not in the tail has no start, and is not live", async () => {
  reset();
  const tail = [
    line("tool.start", {
      tool: "Agent",
      tool_use_id: "t1",
      summary: "general-purpose :: U3 :: review [bg]",
    }),
    line("tool.end", { tool: "Agent", tool_use_id: "t1", child: "a3" }),
  ];
  const u3 = replay(tail, folder(), { partial: true }).units[2]!;
  expect(u3.agent!.id).toBe("a3");
  expect(u3.agent!.startedAt).toBe(undefined);
  expect(u3.agent!.live).toBe(false);
});

test("D10, D41: an open question of the run still going gives the phase question", async () => {
  reset();
  const asked = [
    line("run.start", { mode: "fresh" }),
    line("question", { id: "Q1", unit: "U2", text: "Which colour?", options: "a | b", why: "02-pane.md" }),
  ];
  const state = replay(asked, folder());
  expect(state.questions).toEqual([
    { id: "Q1", unit: "U2", text: "Which colour?", at: at(2), isWaiting: true },
  ]);
  const now = (state.lastAt ?? 0) + FRESH_MS * 3;
  const facts = { state: "RUNNING", rowStatus: "RUNNING", hasLiveAgent: false, now };
  const isAsking = (one: typeof state) => one.questions?.some((q) => q.isWaiting) === true;
  // However old the last line is, it waits for the answer, not paused.
  expect(phaseOf({ ...facts, lastAt: state.lastAt, isAsking: isAsking(state) }))
    .toBe("question");
  // An ended run stays ended.
  expect(phaseOf({ ...facts, state: "COMPLETE", isAsking: true })).toBe("ended");
  expect(phaseOf({ ...facts, rowStatus: "COMPLETE", isAsking: true })).toBe("ended");

  // Answered: the phase it gave before.
  const answered = replay(
    [...asked, line("answer", { id: "Q1", decision: "D45" })],
    folder(),
  );
  expect(answered.questions).toBe(undefined);
  expect(phaseOf({ ...facts, lastAt: answered.lastAt, isAsking: isAsking(answered) }))
    .toBe("paused");

  // Asked twice under one id, then answered once: closed.
  reset();
  const twice = replay(
    [
      line("run.start", { mode: "fresh" }),
      line("question", { id: "Q1", unit: "W2", text: "Which order?" }),
      line("run.end", { outcome: "paused" }),
      line("run.start", { mode: "resume" }),
      line("question", { id: "Q1", unit: "W2", text: "Which order?" }),
      line("answer", { id: "Q1", decision: "D45" }),
    ],
    folder(),
  );
  expect(twice.questions).toBe(undefined);
});

test("D41: a run.end after an open question keeps today's phase, the question asked at the resume", async () => {
  reset();
  const state = replay(
    [
      line("run.start", { mode: "fresh" }),
      line("question", { id: "Q3", unit: "setup", text: "Which host?" }),
      line("run.end", { outcome: "paused" }),
    ],
    folder(),
  );
  expect(state.questions).toEqual([
    { id: "Q3", unit: "setup", text: "Which host?", at: at(2), isWaiting: false },
  ]);
  const now = (state.lastAt ?? 0) + FRESH_MS * 3;
  expect(phaseOf({
    state: "RUNNING",
    rowStatus: "RUNNING",
    hasLiveAgent: false,
    lastAt: state.lastAt,
    isAsking: state.questions?.some((q) => q.isWaiting) === true,
    now,
  }))
    .toBe("paused");
  // Asked again at the resume: waiting once more.
  reset();
  const resumed = replay(
    [
      line("run.start", { mode: "fresh" }),
      line("question", { id: "Q3", unit: "setup", text: "Which host?" }),
      line("run.end", { outcome: "paused" }),
      line("run.start", { mode: "resume" }),
      line("question", { id: "Q3", unit: "setup", text: "Which host?" }),
    ],
    folder(),
  );
  expect(resumed.questions?.[0]?.isWaiting).toBe(true);
});

// The run file, the roles, the counts and the graph.

const RUN = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: 1,
    root: "/w/product",
    started: T0,
    ended: "",
    parent: { session: "parent-1", ref: "local_1", name: "The parent", host: "desktop" },
    watch: null,
    after: [],
    sessions: [
      {
        plan: "2026-10-20-a",
        session: "s-a",
        ref: "0123abcd",
        name: "vwf a \u001b[31m12ab",
        host: "cli",
        state: "running",
        detail: "",
        started: T1,
        ended: "",
        reported: [],
      },
    ],
    notes: [],
    ...extra,
  });
const run = (extra?: Record<string, unknown>) => readRunFile(RUN(extra), "/w/product").run!;

test("reads all.json; another root or no JSON is a missing file, another format a problem", async () => {
  const value = run();
  expect(value.parent.session).toBe("parent-1");
  expect(value.ended).toBe("");
  expect(value.sessions.map((one) => `${one.plan}:${one.state}:${one.name}`))
    .toEqual(["2026-10-20-a:running:vwf a [31m12ab"]);
  expect(readRunFile(RUN(), "/w/product/").run?.root).toBe("/w/product");
  expect(readRunFile(RUN(), "/w/other")).toEqual({});
  expect(readRunFile("{ not json", "/w/product")).toEqual({});
  expect(readRunFile("[]", "/w/product")).toEqual({});
  expect(readRunFile(RUN({ sessions: null }), "/w/product")).toEqual({});
  expect(readRunFile(RUN({ format: 2 }), "/w/product"))
    .toEqual({ problem: "all.json: unknown format 2" });
  expect(readRunFile(RUN({ format: 2 }), "/w/other")).toEqual({});
});

test("D1: the role of a session", async () => {
  const plan = (name: string, status: string, ...starts: [string, number][]) => ({
    folder: `docs/plans/${name}`,
    status,
    starts: starts.map(([session, at]) => ({ session, at })),
  });
  const a = plan("a", "RUNNING", ["s-a", 5]);
  expect(roleOf("parent-1", run(), [a])).toEqual({ kind: "parent" });
  expect(roleOf("s-a", run(), [a])).toEqual({ kind: "plan", folder: "docs/plans/a" });
  expect(roleOf("s-x", run(), [a])).toEqual({ kind: "none" });
  expect(roleOf(undefined, run(), [a])).toEqual({ kind: "none" });
  expect(roleOf("s-a", undefined, [])).toEqual({ kind: "none" });
  // Both: the parent until the run ends, and the plan after it.
  const both = plan("b", "RUNNING", ["parent-1", 5]);
  expect(roleOf("parent-1", run(), [both]).kind).toBe("parent");
  expect(roleOf("parent-1", run({ ended: T2 }), [both]))
    .toEqual({ kind: "plan", folder: "docs/plans/b" });
  expect(roleOf("parent-1", run({ ended: T2 }), [])).toEqual({ kind: "none" });
  // The last run.start decides, and of several plans the latest.
  expect(roleOf("s-a", undefined, [plan("a", "RUNNING", ["s-a", 5], ["s-b", 6])]).kind).toBe("none");
  expect(roleOf("s-a", undefined, [a, plan("c", "COMPLETE", ["s-a", 9])]))
    .toEqual({ kind: "plan", folder: "docs/plans/c" });
  expect(roleOf("s-a", undefined, [plan("archived/c", "COMPLETE", ["s-a", 9])]).kind).toBe("none");
  expect(roleOf("s-a", undefined, [plan("c", "APPROVED", ["s-a", 9])]).kind).toBe("none");
  // No run.start in the part that was read.
  reset();
  const tail = replay([line("stop", { reason: "blocked" })], folder(), { partial: true });
  expect(tail.session).toBe(SESSION);
  expect(tail.starts).toEqual([]);
  expect(roleOf(SESSION, undefined, [{ ...a, starts: tail.starts }]).kind).toBe("none");
});

test("D5: the gaps for each category", async () => {
  const gap = (state: string, severity?: string) => ({ id: "G", unit: "", stage: "", text: "", state, severity });
  const read = readFolder(JSON.stringify({
    gaps: [
      gap("open", "critical"),
      gap("open"),
      gap("open", "odd"),
      gap("open", "small"),
      gap("closed", "high"),
      gap("accepted", "high"),
    ],
  }))
    .folder!;
  const counts = { critical: 1, high: 0, medium: 2, small: 1, accepted: 1 };
  const rowOf = (gaps: unknown) => indexRows(JSON.stringify({ plans: [{ folder: "docs/plans/x", gaps }] })).rows[0]!;
  expect(gapCounts(rowOf(null), read.gaps)).toEqual(counts);
  // The replay keeps what the counts need.
  const state = replay([], read);
  expect(gapCounts(undefined, [...state.gaps, ...state.accepted])).toEqual(counts);
  // From the row: with its counts, with none, and before the landing.
  expect(gapCounts(rowOf({ open: 3, critical: 0, high: 1, medium: 0, small: 2, moved_to: [] })))
    .toEqual({ critical: 0, high: 1, medium: 0, small: 2, accepted: 0 });
  expect(gapCounts(rowOf({ open: 3, moved_to: [] })))
    .toEqual({ critical: 0, high: 0, medium: 3, small: 0, accepted: 0 });
  expect(gapCounts(rowOf(null))).toEqual({ critical: 0, high: 0, medium: 0, small: 0, accepted: 0 });
  // Moved to a later plan: the row holds.
  const moved = { open: 0, critical: 0, high: 0, medium: 0, small: 0, moved_to: ["y"] };
  expect(gapCounts(rowOf(moved), read.gaps))
    .toEqual({ critical: 0, high: 0, medium: 0, small: 0, accepted: 1 });
});

test("D4: the session of a plan, and its processes in claude agents", async () => {
  const id = "2026-10-20-a";
  const later = { session: "s-b", at: Date.parse(T2) };
  expect(planSession(run(), id, [])?.entry?.ref).toBe("0123abcd");
  expect(planSession(run(), id, [{ session: "s-b", at: Date.parse(T0) }])?.id).toBe("s-a");
  // Another session started the plan after the entry, also when the first came back.
  expect(planSession(run(), id, [later])).toEqual({ id: "s-b" });
  expect(planSession(run(), id, [later, { session: "s-a", at: later.at + 1 }])).toEqual({ id: "s-a" });
  expect(planSession(undefined, id, [])).toBe(undefined);

  // Before its HELLO an entry has no session id: only a start after it can be its own.
  const entry = (extra: Record<string, unknown>) =>
    run({ sessions: [{ plan: id, session: "", name: "vwf a", state: "starting", started: T1, ...extra }] });
  const earlier = { session: "s-old", at: Date.parse(T0) };
  const desktop = entry({ ref: "local_7", host: "desktop" });
  expect(planSession(desktop, id, [earlier])).toMatchObject({ id: "", entry: { name: "vwf a" } });
  expect(planSession(desktop, id, [earlier, later])).toMatchObject({ id: "s-b", entry: { name: "vwf a" } });
  // Of two later sessions, one is another one.
  expect(planSession(desktop, id, [later, { session: "s-c", at: later.at + 1 }])).toEqual({ id: "s-c" });
  // The ref of a terminal session is the start of its id.
  const cli = entry({ ref: "0123abcd", host: "cli" });
  expect(planSession(cli, id, [earlier])).toMatchObject({ id: "", entry: { ref: "0123abcd" } });
  const own = { session: "0123abcd-1", at: later.at };
  expect(planSession(cli, id, [own])).toMatchObject({ id: "0123abcd-1", entry: { ref: "0123abcd" } });
  expect(planSession(cli, id, [later])).toEqual({ id: "s-b" });
  // A refused start has no session.
  const refused = entry({ ref: "", state: "failed" });
  expect(planSession(refused, id, [later])).toEqual({ id: "s-b" });
  expect(planSession(refused, id, [earlier])).toEqual({ id: "s-old" });
  expect(planSession(refused, id, [])).toBe(undefined);

  const text = JSON.stringify([
    { sessionId: "s-a", name: "one" },
    { sessionId: "s-a", name: "one", pid: 12 },
    { sessionId: "s-b", name: "two", pid: 13 },
    null,
  ]);
  expect(sessionOf(text, { session: "s-a" })).toEqual({ pids: [12] });
  expect(sessionOf(text, { session: "", name: "two" })).toEqual({ pids: [13] });
  expect(sessionOf(text, { session: "" })).toEqual({ pids: [] });
  expect(sessionOf(text, { session: "s-x", name: "two" })).toEqual({ pids: [] });
  expect(sessionOf("error: no", { session: "s-a" })).toBe(undefined);
});

const planRow = (id: string, status: string, requires: string[] = [], extra = {}) => ({
  id,
  folder: `docs/plans/${id}`,
  kind: "change",
  title: id,
  status,
  started: "",
  ended: "",
  target_repo: null,
  requires,
  gaps: null,
  ...extra,
});

test("D6: the state of a plan is the first that fits", async () => {
  const id = "2026-10-20-a";
  const node = (status: string, openParents: string[] = [], isComplete = false) => ({
    id,
    isComplete,
    openParents,
    row: planRow(id, status),
  });
  const said = (state: string, extra = {}) =>
    run({ sessions: [{ plan: id, session: "s-a", state, started: T1 }], ...extra });
  expect(stateOf(node("COMPLETE", [], true), { run: said("question"), isAsking: true })).toBe("done");
  expect(stateOf(node("RUNNING"), { run: said("question") })).toBe("needs-you");
  expect(stateOf(node("RUNNING"), { isAsking: true, folderState: "BLOCKED" })).toBe("needs-you");
  expect(stateOf(node("RUNNING"), { folderState: "BLOCKED", phase: "ended" })).toBe("failed");
  expect(stateOf(node("APPROVED"), { run: said("failed") })).toBe("failed");
  expect(stateOf(node("RUNNING"), { run: said("stopped"), phase: "live" })).toBe("paused");
  expect(stateOf(node("RUNNING"), { phase: "paused" })).toBe("paused");
  expect(stateOf(node("RUNNING"), { phase: "live" })).toBe("running");
  expect(stateOf(node("APPROVED"), { run: said("running") })).toBe("running");
  expect(stateOf(node("APPROVED"), { run: said("starting") })).toBe("starting");
  expect(stateOf(node("APPROVED"), { run: said("waiting") })).toBe("ready");
  expect(stateOf(node("APPROVED"), { run: said("stopped") })).toBe("ready");
  expect(stateOf(node("APPROVED", ["x"]))).toBe("waits");
  // An ended run, and an entry that another session took over, give no state.
  expect(stateOf(node("APPROVED"), { run: said("failed", { ended: T2 }) })).toBe("ready");
  expect(stateOf(node("RUNNING"), {
    run: said("stopped"),
    starts: [{ session: "s-b", at: Date.parse(T2) }],
  }))
    .toBe("running");
  // A refused start holds until a person starts the plan by hand.
  const refused = run({ sessions: [{ plan: id, session: "", ref: "", state: "failed", started: T1 }] });
  expect(stateOf(node("APPROVED"), { run: refused, starts: [{ session: "s-b", at: Date.parse(T0) }] }))
    .toBe("failed");
  expect(stateOf(node("RUNNING"), { run: refused, starts: [{ session: "s-b", at: Date.parse(T2) }] }))
    .toBe("running");
});

const A = "2026-01-01-a";
const B = "2026-01-02-b";
const C = "2026-01-03-c";
const D = "2026-01-04-d";
const boxes = (graph: ReturnType<typeof layout>) =>
  graph.columns.map((slots) => slots.map((slot) => slot.kind === "plan" ? slot.id : `| ${slot.from}`));
const drawn = (graph: ReturnType<typeof layout>) => graph.edges.map((edge) => `${edge.from} > ${edge.to}`);

test("D6: no plan, one plan, and the order in a column", async () => {
  expect(layout([])).toEqual({ columns: [], nodes: [], edges: [], more: [] });
  const one = layout([planRow("2026-01-01-0930-a", "APPROVED", [], { target_repo: "api" })]);
  expect(boxes(one)).toEqual([["2026-01-01-0930-a"]]);
  expect(one.nodes[0]).toMatchObject({ name: "a", member: "api", column: 0, place: 0, openParents: [] });
  expect(boxes(layout([planRow(B, "APPROVED"), planRow("2026-01-02-a", "APPROVED"), planRow(A, "APPROVED")])))
    .toEqual([[A, "2026-01-02-a", B]]);
  expect(shortName("notes")).toBe("notes");
});

test("D6: a diamond, and a line that another path covers", async () => {
  const diamond = [
    planRow(A, "RUNNING"),
    planRow(B, "APPROVED", [A]),
    planRow(C, "APPROVED", [A]),
    planRow(D, "APPROVED", [B, C]),
  ];
  const graph = layout(diamond);
  expect(boxes(graph)).toEqual([[A], [B, C], [D]]);
  expect(drawn(graph)).toEqual([`${A} > ${B}`, `${A} > ${C}`, `${B} > ${D}`, `${C} > ${D}`]);
  expect(graph.edges[3]!.places).toEqual([1, 0]);
  const covered = layout([...diamond.slice(0, 3), planRow(D, "APPROVED", [A, B, C])]);
  expect(covered.edges).toEqual(graph.edges);
  expect(covered.nodes[3]!.openParents).toEqual([A, B, C]);
});

test("D6: a path through a plan that is not in the graph covers a line", async () => {
  // C is archived and not shown: D requires A and B, B requires C, C requires A.
  const graph = layout([
    planRow(A, "COMPLETE"),
    planRow(B, "COMPLETE", [C]),
    planRow(C, "COMPLETE", [A]),
    planRow(D, "APPROVED", [A, B]),
  ], { archived: [{ id: C }] });
  expect(graph.more).toEqual([C]);
  expect(boxes(graph)).toEqual([[A, B], [D]]);
  expect(drawn(graph)).toEqual([`${B} > ${D}`]);
});

test("D6: a line that passes a column has an empty place in it", async () => {
  const E = "2026-01-05-e";
  const graph = layout([
    planRow(A, "APPROVED"),
    planRow(B, "APPROVED"),
    planRow(C, "APPROVED", [B]),
    planRow(D, "APPROVED", [A, C]),
    planRow(E, "APPROVED", [A, D]),
    planRow("2026-01-06-f", "APPROVED", [B, D]),
    planRow("2026-01-07-g", "APPROVED", [A, C]),
  ]);
  expect(boxes(graph)).toEqual([[A, B], [C, `| ${A}`], [D, "2026-01-07-g"], [E, "2026-01-06-f"]]);
  // One lane for both lines of A.
  expect(graph.columns[1]![1]).toEqual({ kind: "lane", from: A, to: [D, "2026-01-07-g"] });
  expect(graph.edges.find((edge) => edge.from === A && edge.to === "2026-01-07-g")!.places).toEqual([0, 1, 1]);
});

test("D9: a member folder name has no control character in a node", async () => {
  const id = "2025-01-01-old";
  const graph = layout([planRow(A, "APPROVED", [id])], { archived: [{ id, member: "api\u001b[31m\u009b" }] });
  expect(graph.nodes[0]).toMatchObject({ id, member: "api[31m" });
});

test("D6: archived plans show as a parent or as a plan of the run, else in the list; others always show", async () => {
  const rows = [
    planRow(A, "COMPLETE"),
    planRow(B, "COMPLETE", [A, "2020-01-01-swept"]),
    planRow(C, "APPROVED", [B, "2025-01-01-old"]),
    planRow(D, "COMPLETE"),
  ];
  const archived = [{ id: "2025-01-01-old", member: "api" }, { id: "2025-01-02-older" }, { id: A }, { id: D }];
  const graph = layout(rows, { archived });
  expect(boxes(graph)).toEqual([["2025-01-01-old", B], [C]]);
  expect(graph.nodes[0]).toMatchObject({
    isComplete: true,
    member: "api",
    folder: "docs/plans/archived/2025-01-01-old",
  });
  expect(graph.nodes[1]!.problem).toBe(undefined);
  expect(graph.nodes[2]!.openParents).toEqual([]);
  expect(graph.more).toEqual([D, A, "2025-01-02-older"]);
  expect(boxes(layout(rows, { archived, inRun: [D] }))).toEqual([["2025-01-01-old", B, D], [C]]);
  // Complete and not archived, with nothing that needs it.
  expect(boxes(layout([planRow(A, "COMPLETE")]))).toEqual([[A]]);
});

test("D6: a loop, an unknown parent and what waits for them are in the last column", async () => {
  const loop = layout([
    planRow(A, "APPROVED", [B]),
    planRow(B, "APPROVED", [A]),
    planRow(C, "APPROVED", [B]),
    planRow(D, "APPROVED"),
  ]);
  expect(boxes(loop)).toEqual([[D], [A, B, C]]);
  expect(loop.nodes.map((node) => node.problem)).toEqual([
    undefined,
    `loop: ${A}, ${B}`,
    `loop: ${B}, ${A}`,
    undefined,
  ]);
  expect(loop.edges).toEqual([]);
  expect(boxes(layout([planRow(A, "APPROVED", [A])]))).toEqual([[A]]);

  const unknown = layout([
    planRow(A, "APPROVED"),
    planRow(B, "APPROVED", [A]),
    planRow(C, "APPROVED", ["2026-01-09-x", A]),
  ]);
  expect(boxes(unknown)).toEqual([[A], [B, `| ${A}`], [C]]);
  expect(unknown.nodes[2]!.problem).toBe("unknown parent: 2026-01-09-x");
  expect(unknown.nodes[2]!.openParents).toEqual(["2026-01-09-x", A]);
});

test("D6: 60 plans in one chain", async () => {
  const id = (i: number) => `2026-01-01-p${String(i).padStart(2, "0")}`;
  const rows = Array.from(
    { length: 60 },
    (_, i) => planRow(id(i), "APPROVED", Array.from({ length: i }, (_, j) => id(j))),
  );
  const graph = layout(rows.reverse());
  expect(graph.columns.map((slots) => slots.length)).toEqual(Array.from({ length: 60 }, () => 1));
  expect(graph.edges.length).toBe(59);
});

test("D2: the plans of a run, and their counts", async () => {
  const row = (id: string, status: string, requires: string[] = []) => ({
    id,
    folder: `docs/plans/${id}`,
    kind: "",
    title: id,
    status,
    started: "",
    ended: "",
    target_repo: null,
    requires,
    gaps: null,
  });
  const entry = (plan: string) => ({
    plan,
    session: "",
    ref: "",
    name: "",
    host: "cli",
    state: "running",
    detail: "",
    started: "",
    ended: "",
  });
  const run = {
    root: "/r",
    started: "",
    ended: "",
    parent: { session: "p", ref: "", name: "", host: "cli" },
    sessions: [entry("a"), entry("f")],
  };
  const rows = [
    row("done", "COMPLETE"),
    row("a", "RUNNING", ["done"]),
    row("b", "APPROVED", ["a"]),
    row("c", "APPROVED", ["b"]),
    row("f", "RUNNING"),
    row("after-failed", "APPROVED", ["f"]),
    row("then", "APPROVED", ["after-failed"]),
    row("by-hand", "RUNNING"),
    row("after-hand", "APPROVED", ["by-hand"]),
    row("unknown", "APPROVED", ["nothing"]),
    row("loop-1", "APPROVED", ["loop-2"]),
    row("loop-2", "APPROVED", ["loop-1"]),
  ];
  const facts = { complete: new Set(["done"]), failed: new Set(["f"]) };
  expect(runPlans(rows, run, { ...facts, isClosed: false })).toEqual(["a", "f", "b", "c"]);
  expect(runPlans(rows, run, { ...facts, isClosed: true })).toEqual(["a", "f"]);
  // A chain that is longer than a call stack stops nothing.
  const chain = Array.from({ length: 300 }, (_, i) => row(`n${i}`, "APPROVED", i === 0 ? [] : [`n${i - 1}`])).reverse();
  expect(runPlans(chain, run, { complete: new Set(), failed: new Set(), isClosed: false }).length).toBe(302);
  expect(runCounts(["running", "paused", "starting", "ready", "waits", "done", "failed", "needs-you"]))
    .toEqual({ running: 3, waiting: 2, done: 1, failed: 1, needYou: 1 });
});

test("D7: only an id of a known form gets into a copied text", async () => {
  const entry = (host: string, ref: string) => ({
    plan: "a",
    session: "",
    ref,
    name: "x",
    host,
    state: "",
    detail: "",
    started: "",
    ended: "",
  });
  const app = "local_0775f602-d71d-4fff-9f43-fe44ea8e76c1";
  expect(openerOf(entry("cli", "0a1b2c3d"))).toBe("claude attach 0a1b2c3d");
  expect(openerOf(entry("desktop", app))).toBe(`claude://claude.ai/epitaxy/${app}`);
  for (const ref of ["", "0a1b2c3", "0a1b2c3d; rm -rf ~", "0a1b2c3d\n", "$(id)abcd", app]) {
    expect(openerOf(entry("cli", ref))).toBe(undefined);
  }
  for (const ref of ["0a1b2c3d", `${app}/..`, `${app}\n`, "local_x"]) {
    expect(openerOf(entry("desktop", ref))).toBe(undefined);
  }
  expect(openerOf(entry("other", "0a1b2c3d"))).toBe(undefined);
  expect(resumeOf("docs/plans/2026-01-01-a")).toBe("/vwf:execute docs/plans/2026-01-01-a");
  expect(resumeOf("docs/plans/a\n/clear")).toBe(undefined);
  expect(resumeOf("docs/plans/../../x")).toBe(undefined);
});

test("D4: the line for a plan of another session", async () => {
  expect(sessionLine("a", { session: "0a1b2c3d-4", name: "vwf a" })).toBe("a runs in the session vwf a");
  expect(sessionLine("a", { session: "0a1b2c3d-4" })).toBe("a runs in the session 0a1b2c3d");
  expect(sessionLine("a", undefined)).toBe("a runs in a session with no known name");
  expect(sessionLine("a", { session: "0a1b2c3d-4" }, false)).toContain("could not test");
});

test("a log is replayed again only when its lines or its folder were read again", () => {
  const text = JSON.stringify({ title: "A plan", status: { state: "RUNNING", detail: "" }, units: [], gaps: [] });
  const folder = readFolder(text).folder!;
  const log = { lines: [JSON.stringify({ session: "s", event: "run.start" })], partial: true };
  const made = replayOf(log, folder);
  expect(made).toEqual(replay(log.lines, folder, { partial: true }));
  expect(replayOf(log, folder)).toBe(made);
  expect(replayOf(log, readFolder(text).folder!)).not.toBe(made);
  expect(replayOf({ ...log, lines: [...log.lines] }, folder)).not.toBe(made);
});
