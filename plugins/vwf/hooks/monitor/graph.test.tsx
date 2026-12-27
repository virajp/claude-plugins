import type { On } from "claude-code";
import type { TestBody } from "claude-code/testing";
import {
  expect,
  mock,
  test,
} from "claude-code/testing";

import type { Run } from "../../types";
import { stripRows } from "./view";

type Engine = Parameters<TestBody>[0];

const MAIN = "/repo";
const HOME = "/home/me";
const CACHE = `${HOME}/Library/Caches/vwf/repo`;
const ME = "aaaaaaaa-1111";
const OTHER = "bbbbbbbb-2222";
const PARENT = "cccccccc-3333";
const NOW = Date.parse("2026-10-25T10:00:00Z");
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
const APP = "local_0775f602-d71d-4fff-9f43-fe44ea8e76c1";
// done ← alpha, beta ← gamma
const DONE = "2026-10-20-done";
const ALPHA = "2026-10-21-alpha";
const BETA = "2026-10-22-beta";
const GAMMA = "2026-10-23-gamma";
const OLD = "2026-10-01-old";

type Row = { id: string; status: string; requires?: string[]; gaps?: unknown };
const index = (rows: Row[]) =>
  JSON.stringify({
    format: 1,
    plans: rows.map(({ id, status, requires = [], gaps = null }) => ({
      id,
      folder: `docs/plans/${id}`,
      kind: "change",
      title: `Title of ${id}`,
      target_repo: null,
      status,
      gaps,
      requires,
      started: status === "APPROVED" ? "" : at(-30),
      ended: status === "COMPLETE" ? at(-20) : "",
    })),
  });
const folder = (id: string, state: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    title: `Title of ${id}`,
    status: { state, detail: "" },
    units: ["green", "running", "pending"].map((status, i) => ({
      id: `U${i + 1}`,
      title: `Secret unit ${i + 1}`,
      wave: i + 1,
      status,
      started: "",
      ended: "",
    })),
    waves: ["green", "running", "pending"].map((status, i) => ({ id: `W${i + 1}`, status, started: "", ended: "" })),
    stages: {},
    gaps: [
      { id: "G1", unit: "U1", stage: "", text: "secret gap", state: "open", severity: "high" },
      { id: "G2", unit: "U1", stage: "", text: "taken", state: "accepted", severity: "small" },
    ],
    run: { log: `${CACHE}/${id}.jsonl` },
    ...extra,
  });
const start = (session: string, minutes = -5) =>
  JSON.stringify({ ts: at(minutes), session, event: "run.start", mode: "fresh" }) + "\n";
const entry = (plan: string, session: string, state: string, extra: Record<string, unknown> = {}) => ({
  plan,
  session,
  ref: session.slice(0, 8),
  name: `vwf ${plan.slice(11)} 0a1b`,
  host: "cli",
  state,
  detail: "",
  started: at(-10),
  ended: "",
  reported: [],
  ...extra,
});
const runFile = (parent: string, sessions: unknown[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: 1,
    root: MAIN,
    started: at(-12),
    ended: "",
    parent: { session: parent, ref: parent.slice(0, 8), name: "the parent", host: "cli" },
    watch: null,
    after: [],
    sessions,
    notes: [],
    ...extra,
  });

/** Two plans that run, one that waits for them, and one that is complete before them. */
const files = (extra: Record<string, string> = {}): Record<string, string> => ({
  [`${MAIN}/.git/HEAD`]: "ref: refs/heads/main\n",
  [`${MAIN}/docs/plans/index.json`]: index([
    { id: DONE, status: "COMPLETE" },
    { id: ALPHA, status: "RUNNING", requires: [DONE] },
    { id: BETA, status: "RUNNING", requires: [DONE] },
    { id: GAMMA, status: "APPROVED", requires: [ALPHA, BETA] },
  ]),
  [`${MAIN}/docs/plans/${DONE}/index.json`]: folder(DONE, "COMPLETE"),
  [`${MAIN}/docs/plans/${ALPHA}/index.json`]: folder(ALPHA, "RUNNING"),
  [`${MAIN}/docs/plans/${BETA}/index.json`]: folder(BETA, "RUNNING"),
  [`${MAIN}/docs/plans/${GAMMA}/index.json`]: folder(GAMMA, "APPROVED", { gaps: [], run: {} }),
  [`${MAIN}/docs/plans/archived/${OLD}/index.json`]: folder(OLD, "COMPLETE", { run: {} }),
  [`${CACHE}/${ALPHA}.jsonl`]: start(OTHER),
  [`${CACHE}/${BETA}.jsonl`]: start("dddddddd-4444"),
  ...extra,
});
const RUN = [entry(ALPHA, OTHER, "running"), entry(BETA, "dddddddd-4444", "question", { host: "desktop", ref: APP })];

type World = {
  files: Record<string, string>;
  cwd: string;
  /** The rows of `claude agents`; undefined when the command fails. */
  agents?: { sessionId: string; name?: string; pid?: number }[];
  /** `claude agents` gives its answer when this settles. */
  gate?: Promise<unknown>;
  /** Each pane opens when the first of these settles, which goes. */
  openings?: Promise<unknown>[];
  /** The processes that exist. */
  pids: number[];
  ran: string[][];
  reads: string[];
  copies: string[];
  closed: string[];
  /** How many times a pane opened. */
  opened: number;
  /** What the status line shows. */
  status?: string;
  /** The person answers a question when this settles. */
  answer?: Promise<unknown>;
  /** The list of the agents comes when this settles: it holds a read. */
  list?: Promise<unknown>;
  /** The end of a turn comes through when this settles. */
  turn?: Promise<unknown>;
};

function world(on: On, init: Partial<World> = {}): World {
  const w: World = {
    files: files(),
    cwd: MAIN,
    agents: [],
    pids: [],
    ran: [],
    reads: [],
    copies: [],
    closed: [],
    opened: 0,
    ...init,
  };
  const ok = (stdout: string, exitCode = 0) => ({
    value: { exitCode, stdout, stderr: "", isStdoutTruncated: false, isStderrTruncated: false },
  });
  mock.env(on, { HOME });
  on("session.cwd", () => ({ value: w.cwd }));
  on("session.id", () => ({ value: ME }));
  on("process.run", async (_, e) => {
    if (e.argv[0] !== "git") {
      w.ran.push([...e.argv]);
    }
    if (e.argv.includes("agents")) {
      await w.gate;
      return w.agents === undefined ? ok("", 1) : ok(JSON.stringify(w.agents));
    }
    if (e.argv[0] === "ps") {
      return ok("", w.pids.includes(Number(e.argv[2])) ? 0 : 1);
    }
    if (e.argv.includes("--show-toplevel")) {
      return ok(`${e.init?.cwd ?? ""}\n`);
    }
    return e.argv.includes("--git-common-dir") ? ok(`${MAIN}/.git\n`) : ok("", 128);
  });
  on("fs.stat", (_, e) => {
    if (Object.keys(w.files).some((one) => one.startsWith(`${e.path}/`))) {
      return { value: { kind: "dir", size: 0, mtimeMs: 0, isLink: false } };
    }
    const text = w.files[e.path];
    if (text === undefined) {
      throw new Error("ENOENT");
    }
    // A change of the same length has another time too.
    const mtimeMs = [...text].reduce((sum, one) => (sum * 31 + one.charCodeAt(0)) % 1e9, 1);
    return { value: { kind: "file", size: text.length, mtimeMs, isLink: false } };
  });
  on("fs.read", (_, e) => {
    const text = w.files[e.path];
    if (text === undefined) {
      throw new Error("ENOENT");
    }
    w.reads.push(e.path);
    return { value: text };
  });
  on("fs.list", (_, e) => {
    const names = Object
      .keys(w.files)
      .filter((one) => one.startsWith(`${e.path}/`))
      .map((one) => one.slice(e.path.length + 1).split("/")[0]!);
    return { value: [...new Set(names)].map((name) => ({ name, kind: "dir" as const })) } as never;
  });
  on("agent.list", async () => {
    await w.list;
    return { value: [] };
  });
  on("ui.open", async () => {
    w.opened++;
    await w.openings?.shift();
    return { value: { isPlaced: true } };
  });
  on("ui.close", (_, e) => {
    w.closed.push(e.id);
    return { value: undefined as never };
  });
  on("ui.copy", (_, e) => {
    w.copies.push(e.text);
    return { value: { isCopied: true } };
  });
  on("ui.toast", () => ({ value: undefined as never }));
  on("ui.status", (_, e) => {
    w.status = e.text;
    return { value: undefined as never };
  });
  on("command.register", () => ({ value: undefined as never }));
  on("session.start", () => ({ cwd: MAIN }));
  on("session.end", () => ({ sessionId: ME }));
  on("prompt.submit", (_, e) => e);
  on("turn.complete", async () => {
    await w.turn;
    return { text: "" };
  });

  return w;
}

const pane = ($: Engine, surface: "terminal" | "desktop" = "terminal", bodyColumns = 140) =>
  $.ui.mount(
    {
      plugin: "vwf",
      surface,
      component: "Pane",
      requestId: "vwf-monitor",
      props: {
        title: "vwf:execute",
        isFocused: false,
        bodyColumns,
        placement: "dock",
        scroll: { offset: 0, bodyRows: 40 },
        view: {},
      },
    } as Parameters<typeof $.ui.mount>[0],
  );
const band = ($: Engine, surface: "terminal" | "desktop" = "desktop") =>
  $.ui.mount(
    {
      plugin: "vwf",
      surface,
      component: "AbovePrompt",
      props: {
        hasSurvey: false,
        isWorking: false,
        maxRows: 10,
        bodyColumns: 100,
        scroll: { offset: 0, bodyRows: 10 },
      },
    } as unknown as Parameters<typeof $.ui.mount>[0],
  );
const execute = ($: Engine, args: string) =>
  $.prompt.submit({
    text: `/vwf:execute ${args}`,
    command: { name: "vwf:execute", args },
    wait: false,
    origin: { kind: "composer" },
  });
const monitor = ($: Engine, args = "") =>
  $.command.run(
    { command: "vwf-monitor", args, presentation: { isFullscreen: false, columns: 100 } } as Parameters<
      typeof $.command.run
    >[0],
  );
const drawn = async (ui: Awaited<ReturnType<typeof pane>>) => JSON.stringify(await ui.drawn());

test("D1, D2: the row of a parent counts the plans of its run, and goes at the end of the run", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { files: files({ [`${CACHE}/all.json`]: runFile(ME, RUN) }) });
  await $.session.start({ cwd: MAIN, surface: "desktop", isInteractive: true });
  const ui = await band($);
  expect(await ui.find({ type: "Text", text: /^1 running · 1 waiting · 0 done · 1 need you$/ })).toBeDefined();
  expect((await ui.find({ type: "Text", text: /^1 need you$/ }))?.props?.color).toBe("#9b6dd6");
  expect(await ui.find({ key: "vwf-chip" })).toBeDefined();
  // alpha fails: gamma waits for it, so it is no plan of the run.
  w.files[`${CACHE}/all.json`] = runFile(ME, [entry(ALPHA, OTHER, "failed"), RUN[1]]);
  await clock.advance(5500);
  expect(await ui.find({ type: "Text", text: /^0 running · 0 waiting · 0 done · 1 failed · 1 need you$/ }))
    .toBeDefined();
  w.files[`${CACHE}/all.json`] = runFile(ME, RUN, { ended: at(0) });
  await clock.advance(5500);
  expect(await ui.find({ type: "Text", text: /running/ })).toBe(undefined);
  expect(await ui.find({ key: "vwf-chip" })).toBeDefined();
  await ui.unmount();
});

test("D2: after a plan that ends the run, only the plans of all.json count", async ($, on) => {
  mock.clock(on, { now: NOW });
  world(on, {
    files: files({
      [`${MAIN}/docs/plans/${DONE}/index.json`]: folder(DONE, "COMPLETE", { consent: { end_all_run: true } }),
      [`${CACHE}/all.json`]: runFile(ME, [entry(DONE, "eeeeeeee-5555", "landed"), ...RUN]),
    }),
  });
  await $.session.start({ cwd: MAIN, surface: "desktop", isInteractive: true });
  const ui = await band($);
  expect(await ui.find({ type: "Text", text: /^1 running · 0 waiting · 1 done · 1 need you$/ })).toBeDefined();
  await ui.unmount();
});

test("D6, D7: the parent sees the columns, the lines and a summary, on the terminal", async ($, on) => {
  mock.clock(on, { now: NOW });
  const w = world(on, { files: files({ [`${CACHE}/all.json`]: runFile(ME, RUN) }) });
  await execute($, "all");
  const ui = await pane($);
  expect(await ui.find({ key: `box-${ALPHA}`, text: /alpha/ })).toBeDefined();
  expect(await ui.find({ key: `box-${ALPHA}`, text: /running · wave 2 of 3/ })).toBeDefined();
  expect(await ui.find({ key: `box-${ALPHA}`, text: /1\/3 units/ })).toBeDefined();
  expect(await ui.find({ key: `box-${ALPHA}`, text: /gaps: 1 high/ })).toBeDefined();
  expect(await ui.find({ key: `box-${BETA}`, text: /needs you/ })).toBeDefined();
  expect(await ui.find({ key: `box-${GAMMA}`, text: /waits for 2/ })).toBeDefined();
  expect(await ui.find({ key: `box-${DONE}`, text: /done/ })).toBeDefined();
  expect(await drawn(ui)).toContain("┬");
  // A press opens the summary, with the open gaps and no unit; a second one closes it.
  expect(await ui.find({ key: "summary" })).toBe(undefined);
  await ui.press({ key: `plan-${ALPHA}` });
  for (const text of [/Title of 2026-10-21-alpha/, /Parents: done/, /Wave 2 of 3/, /1 of 3 units/, /1 accepted/]) {
    expect(await ui.find({ key: "summary", text })).toBeDefined();
  }
  expect(await ui.find({ key: "summary", text: /Session vwf alpha 0a1b · cli/ })).toBeDefined();
  expect(await ui.find({ key: "summary", text: /high.*- G1 · U1 · secret gap/ })).toBeDefined();
  expect(await ui.find({ key: "summary", text: /taken/ })).toBe(undefined);
  await ui.press({ key: "copy-opener" });
  await ui.press({ key: `plan-${ALPHA}` });
  expect(await ui.find({ key: "summary" })).toBe(undefined);
  await ui.press({ key: `plan-${BETA}` });
  await ui.press({ key: "copy-opener" });
  expect(w.copies).toEqual(["claude attach bbbbbbbb", `claude://claude.ai/epitaxy/${APP}`]);
  // The archived plans are one line, that opens their names; a name opens its details.
  expect((await ui.find({ key: "more" }))?.props).toMatchObject({ label: "▸ 1 archived plan" });
  await ui.press({ key: "more" });
  await ui.press({ key: `more-${OLD}` });
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await ui.press({ key: "home" });
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  await ui.unmount();
});

test("D8: the desktop has boxes and drawn lines; a narrow pane and more than six columns are a list", async ($, on) => {
  mock.clock(on, { now: NOW });
  const w = world(on, { files: files({ [`${CACHE}/all.json`]: runFile(ME, RUN) }) });
  await execute($, "all");
  const ui = await pane($, "desktop");
  expect((await ui.find({ key: `plan-${ALPHA}` }))?.props).toMatchObject({ label: "▶ alpha" });
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  expect(await drawn(ui)).toContain("<path d=");
  await ui.unmount();
  for (const surface of ["terminal", "desktop"] as const) {
    const narrow = await pane($, surface, 60);
    expect(await narrow.find({ key: `box-${ALPHA}` })).toBe(undefined);
    expect(await narrow.find({ key: `item-${GAMMA}`, text: /after alpha, beta/ })).toBeDefined();
    expect((await narrow.find({ key: `item-${GAMMA}` }))?.props).toMatchObject({ paddingLeft: 4 });
    await narrow.unmount();
  }
  // Eight plans in a chain: the indent stops at 12.
  const ids = Array.from({ length: 8 }, (_, i) => `2026-10-2${i}-p${i}`);
  w.files = {
    [`${MAIN}/docs/plans/index.json`]: index(
      ids.map((id, i) => ({ id, status: "APPROVED", requires: i === 0 ? [] : [ids[i - 1]!] })),
    ),
  };
  await execute($, "all");
  const wide = await pane($, "desktop", 400);
  expect((await wide.find({ key: `item-${ids[7]}` }))?.props).toMatchObject({ paddingLeft: 12 });
  await wide.unmount();
  const terminal = await pane($, "terminal", 400);
  expect(await terminal.find({ key: `box-${ids[7]}` })).toBeDefined();
  await terminal.unmount();
});

test("D8: the lines of a strip, with a place that they pass", async () => {
  const rows = stripRows([{ from: "a", at: 0, to: 0 }, { from: "a", at: 0, to: 1 }], 2);
  expect(rows.length).toBe(12);
  expect(rows[2]).toBe("─┬─");
  expect(rows[5]).toBe(" │ ");
  expect(rows[8]).toBe(" └─");
  expect(stripRows([{ from: "a", at: 0, to: 0 }, { from: "b", at: 1, to: 0 }], 2)[2]).toBe("─┬─");
});

/**
 * The places that a line leads to, from its place on the left: to the right,
 * up and down, as a reader follows it. A cell that is not open to the left is
 * a break, and the line goes on behind it.
 */
function reached(rows: string[], place: number): number[] {
  const arms = " │││─┘┐┤─└┌├─┴┬┼";
  const bitsOf = (row: number, x: number) => {
    const one = rows[row]?.[x] ?? " ";

    return one === "│" ? 3 : one === "─" ? 12 : Math.max(0, arms.indexOf(one));
  };
  const width = rows[0]!.length;
  const out = new Set<number>();
  const seen = new Set<string>();
  const go = (row: number, x: number, by: "right" | "up" | "down") => {
    if (x === width) {
      out.add((row - 2) / 6);
      return;
    }
    if (seen.has(`${row} ${x} ${by}`)) {
      return;
    }
    seen.add(`${row} ${x} ${by}`);
    const bits = bitsOf(row, x);
    if (by === "right" && (bits & 4) === 0) {
      // Only a line up or down can be in front of it.
      expect(bits & 3).not.toBe(0);
      go(row, x + 1, "right");
      return;
    }
    if ((bits & 8) !== 0) {
      go(row, x + 1, "right");
    }
    if ((bits & 1) !== 0 && by !== "down") {
      go(row - 1, x, "up");
    }
    if ((bits & 2) !== 0 && by !== "up") {
      go(row + 1, x, "down");
    }
  };
  go(place * 6 + 2, 0, "right");

  return [...out].sort((a, b) => a - b);
}

test("D8: two parents whose lines change places have no piece of a line in common", async () => {
  const rows = stripRows([{ from: "p", at: 0, to: 1 }, { from: "q", at: 1, to: 0 }], 2);
  expect(rows[2]).toBe("─┐┌──");
  expect(rows[5]).toBe(" └│┐ ");
  expect(rows[8]).toBe("──┘└─");
  // Two lines that only cross: the horizontal one has the break.
  const crossed = stripRows([{ from: "p", at: 0, to: 2 }, { from: "q", at: 1, to: 1 }], 3);
  expect(crossed[2]).toBe("─┐ ");
  expect(crossed[8]).toBe("─│─");
  expect(crossed[14]).toBe(" └─");
});

test("D8: each line of a strip leads to the plans of its parent and to no other", async () => {
  let seed = 7;
  const random = (below: number) => {
    seed = (seed * 48271) % 2147483647;

    return seed % below;
  };
  for (let i = 0; i < 4000; i++) {
    const places = 2 + random(7);
    const share = 2 + random(6);
    const legs = Array
      .from({ length: places * places }, (_, one) => ({
        from: `p${Math.floor(one / places)}`,
        at: Math.floor(one / places),
        to: one % places,
      }))
      .filter(() => random(share) === 0);
    const rows = stripRows(legs, places);
    const wanted = Array.from({ length: places }, (_, at) => legs.filter((leg) => leg.at === at).map((leg) => leg.to));
    const got = wanted.map((some, at) => some.length === 0 ? [] : reached(rows, at));
    expect({ legs, got }).toEqual({ legs, got: wanted });
  }
});

test("D4: a plan of another live session gives one line, in each role and on each surface", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { agents: [{ sessionId: OTHER, pid: 71 }], pids: [71] });
  await $.session.start({ cwd: MAIN, surface: "desktop", isInteractive: true });
  for (const [parent, name] of [["", "bbbbbbbb"], [ME, "vwf alpha 0a1b"]] as const) {
    if (parent !== "") {
      w.files[`${CACHE}/all.json`] = runFile(parent, RUN);
    }
    for (const open of [() => monitor($, "alpha"), () => execute($, `docs/plans/${ALPHA}`)]) {
      await open();
      for (const surface of ["terminal", "desktop"] as const) {
        const ui = await pane($, surface);
        expect(await ui.find({ type: "Text", text: new RegExp(`^${ALPHA} runs in the session ${name}$`) }))
          .toBeDefined();
        const text = await drawn(ui);
        expect(text).not.toContain("ecret");
        expect(text).not.toContain("Title of");
        await ui.unmount();
      }
    }
  }
  // Each opening reads claude agents once, and no refresh does.
  expect(w.ran.filter((argv) => argv.includes("agents")).length).toBe(4);
  // The line stays, also when the plan landed.
  w.files[`${MAIN}/docs/plans/index.json`] = index([{ id: ALPHA, status: "COMPLETE" }]);
  await clock.advance(7000);
  const ui = await pane($);
  expect(await ui.find({ type: "Text", text: /runs in the session/ })).toBeDefined();
  await ui.unmount();
});

test("D4: the details open when the session is not live; no list is no proof of that", async ($, on) => {
  mock.clock(on, { now: NOW });
  // The process of the row is gone.
  const w = world(on, { agents: [{ sessionId: OTHER, pid: 71 }] });
  await monitor($, ALPHA);
  let ui = await pane($);
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await ui.unmount();
  delete w.agents;
  w.ran = [];
  await monitor($, ALPHA);
  ui = await pane($);
  expect(await ui.find({ type: "Text", text: /runs in the session bbbbbbbb, but .* could not test/ })).toBeDefined();
  expect(w.ran.map((argv) => argv[0])).toEqual(["claude", "/opt/homebrew/bin/claude", `${HOME}/.local/bin/claude`]);
  await ui.unmount();
  // A RUNNING plan with no known session counts as live.
  w.agents = [];
  delete w.files[`${CACHE}/${ALPHA}.jsonl`];
  await monitor($, ALPHA);
  ui = await pane($);
  expect(await ui.find({ type: "Text", text: /runs in a session with no known name/ })).toBeDefined();
  await ui.unmount();
});

test(
  "with no name, the graph shows with the summary of what runs, also while another parent lives",
  async ($, on) => {
    const clock = mock.clock(on, { now: NOW });
    const w = world(on, {
      files: files({ [`${CACHE}/all.json`]: runFile(PARENT, RUN) }),
      agents: [{ sessionId: PARENT, pid: 72 }],
      pids: [72],
    });
    await monitor($);
    const ui = await pane($);
    await ui.press({ key: `plan-${ALPHA}` });
    expect(await ui.find({ key: "summary", text: /Session vwf alpha 0a1b/ })).toBeDefined();
    expect(await ui.find({ key: "summary", text: /1 of 3 units/ })).toBeDefined();
    expect(await ui.find({ key: "copy-opener" })).toBeDefined();
    await ui.press({ key: `plan-${GAMMA}` });
    expect(await ui.find({ key: "summary", text: /Parents: alpha, beta/ })).toBeDefined();
    // A named plan has a button back to the graph.
    await monitor($, GAMMA);
    expect(await ui.find({ type: "Text", text: /not run/ })).toBeDefined();
    await ui.press({ key: "home" });
    expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
    // Another parent starts: the graph stays, with no call.
    w.ran = [];
    w.files[`${CACHE}/all.json`] = runFile("ffffffff-6666", RUN);
    await clock.advance(3500);
    expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
    expect(w.ran).toEqual([]);
    await ui.unmount();
  },
);

test("D4: open details change to the line when another session starts the plan", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await monitor($, GAMMA);
  const ui = await pane($);
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  w.files[`${MAIN}/docs/plans/index.json`] = index([{ id: GAMMA, status: "RUNNING" }]);
  w.files[`${MAIN}/docs/plans/${GAMMA}/index.json`] = folder(GAMMA, "RUNNING");
  w.files[`${CACHE}/${GAMMA}.jsonl`] = start(OTHER, 0);
  w.ran = [];
  await clock.advance(3500);
  expect(await ui.find({ type: "Text", text: new RegExp(`^${GAMMA} runs in the session bbbbbbbb$`) })).toBeDefined();
  expect(await ui.find({ key: "unit-U1" })).toBe(undefined);
  expect(w.ran).toEqual([]);
  await ui.unmount();
});

test("D3: all that is refused names the live parent; all that opens no run file keeps the graph", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, {
    files: files({ [`${CACHE}/all.json`]: runFile(PARENT, RUN) }),
    agents: [{ sessionId: PARENT, pid: 72 }],
    pids: [72],
  });
  await execute($, "all");
  const ui = await pane($);
  expect(await ui.find({ type: "Text", text: /^\/vwf:execute all runs in the session the parent$/ })).toBeDefined();
  delete w.files[`${CACHE}/all.json`];
  await execute($, "all");
  expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
  await clock.advance(11 * 60_000);
  expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
  await ui.unmount();
});

test("D11: at the end of a run the graph keeps its last state, reads nothing, and goes at a /clear", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { files: files({ [`${CACHE}/all.json`]: runFile(ME, RUN) }) });
  await execute($, "all");
  const ui = await pane($);
  w.files[`${CACHE}/all.json`] = runFile(ME, [entry(ALPHA, OTHER, "failed"), RUN[1]], { ended: at(0) });
  await clock.advance(3500);
  expect(await ui.find({ key: `box-${ALPHA}`, text: /failed/ })).toBeDefined();
  w.reads = [];
  w.files[`${MAIN}/docs/plans/${ALPHA}/index.json`] = folder(ALPHA, "COMPLETE");
  await clock.advance(20_000);
  expect(w.reads).toEqual([]);
  expect(await ui.find({ key: `box-${ALPHA}`, text: /failed/ })).toBeDefined();
  expect(w.closed).toEqual([]);
  await $.session.end({ reason: "clear", sessionId: ME } as Parameters<typeof $.session.end>[0]);
  expect(w.closed).toEqual(["vwf-monitor"]);
  await ui.unmount();
});

test("D1: a parent that lost its run to a new one shows the line that names it", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { files: files({ [`${CACHE}/all.json`]: runFile(ME, RUN) }) });
  await execute($, "all");
  const ui = await pane($);
  w.files[`${CACHE}/all.json`] = runFile(PARENT, RUN);
  await clock.advance(3500);
  expect(await ui.find({ type: "Text", text: /^\/vwf:execute all runs in the session the parent$/ })).toBeDefined();
  await ui.unmount();
});

test(
  "D9: an unknown format gives a line; a loop and a damaged file do not stop the graph or the row",
  async ($, on) => {
    const clock = mock.clock(on, { now: NOW });
    const w = world(on, {
      files: files({
        [`${CACHE}/all.json`]: JSON.stringify({ format: 9, root: MAIN }),
        [`${MAIN}/docs/plans/index.json`]: index([
          { id: ALPHA, status: "APPROVED", requires: [BETA] },
          { id: BETA, status: "APPROVED", requires: [ALPHA, "nothing"] },
          { id: GAMMA, status: "RUNNING" },
        ]),
        [`${MAIN}/docs/plans/${GAMMA}/index.json`]: "{",
      }),
    });
    await $.session.start({ cwd: MAIN, surface: "desktop", isInteractive: true });
    await monitor($);
    const ui = await pane($);
    expect(await ui.find({ type: "Text", text: /^all\.json: unknown format 9/ })).toBeDefined();
    expect(await ui.find({ key: `box-${BETA}`, text: /unknown parent/ })).toBeDefined();
    expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
    await ui.unmount();
    for (const text of ["{", "[]", JSON.stringify({ plans: [null, 7, { folder: 5 }] })]) {
      w.files[`${MAIN}/docs/plans/index.json`] = text;
      w.files[`${CACHE}/all.json`] = text;
      await clock.advance(5500);
      const row = await band($);
      expect(await row.find({ type: "Text", text: /^repo$/ })).toBeDefined();
      await row.unmount();
    }
  },
);

test(
  "D10: in the role none the timer reads only the index, all.json, and the folder and log of what runs",
  async ($, on) => {
    const clock = mock.clock(on, { now: NOW });
    const w = world(on, {
      files: files({
        [`${CACHE}/all.json`]: runFile(PARENT, RUN),
        [`${MAIN}/docs/plans/${ALPHA}/index.json`]: folder(ALPHA, "RUNNING", {
          run: { worktree: ".worktrees/x", log: `${CACHE}/${ALPHA}.jsonl` },
        }),
        [`${MAIN}/.worktrees/x/docs/plans/${ALPHA}/index.json`]: folder(ALPHA, "RUNNING"),
      }),
    });
    await $.session.start({ cwd: MAIN, surface: "desktop", isInteractive: true });
    const plans = () => w.reads.filter((path) => path.includes("/docs/plans/") || path.startsWith(CACHE)).sort();
    const once = [
      `${CACHE}/${ALPHA}.jsonl`,
      `${CACHE}/${BETA}.jsonl`,
      `${CACHE}/all.json`,
      `${MAIN}/docs/plans/${ALPHA}/index.json`,
      `${MAIN}/docs/plans/${BETA}/index.json`,
      // A complete plan once in a session: its log is not there.
      `${MAIN}/docs/plans/${DONE}/index.json`,
      `${MAIN}/docs/plans/index.json`,
    ];
    expect(plans()).toEqual(once.sort());
    await clock.advance(11_000);
    expect(plans()).toEqual(once);
    expect(w.ran).toEqual([]);
    const ui = await band($);
    expect(await ui.find({ key: "vwf-chip" })).toBeDefined();
    await ui.unmount();
  },
);

test("D9: a session in a worktree reads the plan index and all.json of the main checkout", async ($, on) => {
  mock.clock(on, { now: NOW });
  const tree = `${MAIN}/.worktrees/x`;
  world(on, {
    cwd: tree,
    files: files({
      [`${CACHE}/all.json`]: runFile(ME, RUN),
      [`${tree}/.config/vwf.yaml`]: "config_format: 27\n",
      [`${tree}/docs/plans/index.json`]: index([]),
    }),
  });
  await execute($, "all");
  const ui = await pane($);
  expect(await ui.find({ key: `box-${ALPHA}`, text: /running/ })).toBeDefined();
  await ui.unmount();
});

test("D4: a bare /vwf-monitor starts over from the line of a plan that a typed command named", async ($, on) => {
  mock.clock(on, { now: NOW });
  const w = world(on, { agents: [{ sessionId: OTHER, pid: 71 }], pids: [71] });
  await execute($, `docs/plans/${ALPHA}`);
  const ui = await pane($);
  expect(await ui.find({ type: "Text", text: new RegExp(`^${ALPHA} runs in the session`) })).toBeDefined();
  await monitor($);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  // The same with a live parent.
  w.files[`${CACHE}/all.json`] = runFile(PARENT, RUN);
  w.agents = [{ sessionId: OTHER, pid: 71 }, { sessionId: PARENT, pid: 72 }];
  w.pids = [71, 72];
  await execute($, `docs/plans/${ALPHA}`);
  await monitor($);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  // And from a line with a problem.
  delete w.files[`${CACHE}/all.json`];
  await execute($, "docs/plans/2026-10-24-nothing");
  expect(await ui.find({ type: "Text", text: /^No plan named/ })).toBeDefined();
  await monitor($);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  await ui.unmount();
});

test("D4: a bare /vwf-monitor in the parent opens the graph", async ($, on) => {
  mock.clock(on, { now: NOW });
  world(on, {
    files: files({ [`${CACHE}/all.json`]: runFile(ME, RUN) }),
    agents: [{ sessionId: OTHER, pid: 71 }],
    pids: [71],
  });
  await monitor($);
  const ui = await pane($);
  expect(await ui.find({ key: `box-${ALPHA}`, text: /running/ })).toBeDefined();
  await ui.press({ key: `plan-${ALPHA}` });
  expect(await ui.find({ key: "summary", text: /Wave 2 of 3/ })).toBeDefined();
  // The parent too gets only the line for a plan of another session, with the button back.
  await monitor($, ALPHA);
  expect(await ui.find({ type: "Text", text: /runs in the session vwf alpha 0a1b/ })).toBeDefined();
  await ui.press({ key: "home" });
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  await ui.unmount();
});

test("the line always has the Home button, also the one that names another parent", async ($, on) => {
  mock.clock(on, { now: NOW });
  const w = world(on, { agents: [{ sessionId: OTHER, pid: 71 }, { sessionId: PARENT, pid: 72 }], pids: [71, 72] });
  const ui = await pane($);
  for (const name of [ALPHA, "nothing"]) {
    await monitor($, name);
    expect(await ui.find({ type: "Text", text: /runs in the session|No plan named/ })).toBeDefined();
    await ui.press({ key: "home" });
    expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  }
  w.files[`${CACHE}/all.json`] = runFile(PARENT, RUN);
  await execute($, "all");
  expect(await ui.find({ type: "Text", text: /^\/vwf:execute all runs in the session the parent$/ })).toBeDefined();
  await ui.press({ key: "home" });
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  await ui.unmount();
});

test("many gaps of a plan show as letters where the words have no room", async ($, on) => {
  mock.clock(on, { now: NOW });
  const severities = ["critical", "high", "medium", "small"];
  const gaps = severities.map((severity, i) => ({
    id: `G${i}`,
    unit: "U1",
    stage: "",
    text: `text ${i}`,
    state: "open",
    severity,
  }));
  world(on, { files: files({ [`${MAIN}/docs/plans/${DONE}/index.json`]: folder(DONE, "COMPLETE", { gaps }) }) });
  await monitor($);
  const ui = await pane($);
  expect(await ui.find({ key: `box-${DONE}`, text: /gaps: C 1 · H 1 · M 1 · S 1/ })).toBeDefined();
  await ui.press({ key: `plan-${DONE}` });
  for (const [i, one] of severities.entries()) {
    expect(await ui.find({ key: "summary", text: new RegExp(`${one}.*- G${i} · U1 · text ${i}`) })).toBeDefined();
  }
  await ui.unmount();
});

test("D4: next and a bare /vwf-monitor keep the button back to the graph", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await monitor($);
  const ui = await pane($);
  expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
  await execute($, "next");
  expect(await ui.find({ type: "Text", text: /^Waiting for the claim$/ })).toBeDefined();
  expect(await ui.find({ key: "home" })).toBeDefined();
  w.files[`${MAIN}/docs/plans/${GAMMA}/index.json`] = folder(GAMMA, "RUNNING");
  w.files[`${CACHE}/${GAMMA}.jsonl`] = start(ME, 0);
  w.files[`${MAIN}/docs/plans/index.json`] = index([
    { id: ALPHA, status: "RUNNING" },
    { id: GAMMA, status: "RUNNING" },
  ]);
  await clock.advance(3500);
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await ui.press({ key: "home" });
  expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
  await monitor($);
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await ui.press({ key: "home" });
  expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
  await ui.unmount();
});

test("D7: the summary of a refused start has its reason, its name and its host, and no button", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const refused = entry(GAMMA, "", "failed", { detail: "the start was refused", ended: at(-10) });
  const w = world(on, { files: files({ [`${CACHE}/all.json`]: runFile(ME, [...RUN, refused]) }) });
  await execute($, "all");
  const ui = await pane($);
  await ui.press({ key: `plan-${GAMMA}` });
  expect(await ui.find({ key: "summary", text: /failed — the start was refused/ })).toBeDefined();
  expect(await ui.find({ key: "summary", text: /Session vwf gamma 0a1b · cli/ })).toBeDefined();
  expect(await ui.find({ key: "copy-opener" })).toBe(undefined);
  // A later start by hand is of another session: the entry says nothing any more.
  w.files[`${MAIN}/docs/plans/${GAMMA}/index.json`] = folder(GAMMA, "RUNNING");
  w.files[`${CACHE}/${GAMMA}.jsonl`] = start(OTHER, -1);
  await clock.advance(3500);
  expect(await ui.find({ key: "summary", text: /started by hand · session bbbbbbbb/ })).toBeDefined();
  expect(await ui.find({ key: "summary", text: /refused|vwf gamma/ })).toBe(undefined);
  await ui.unmount();
});

test("D11: the last state comes back after the details of another plan, until the pane closes", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { files: files({ [`${CACHE}/all.json`]: runFile(ME, RUN) }) });
  await execute($, "all");
  const ui = await pane($);
  w.files[`${CACHE}/all.json`] = runFile(ME, [entry(ALPHA, OTHER, "failed"), RUN[1]], { ended: at(0) });
  await clock.advance(3500);
  await ui.press({ key: `plan-${ALPHA}` });
  await ui.press({ key: "more" });
  const isLast = async () => {
    expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBeDefined();
    expect(await ui.find({ key: `box-${ALPHA}`, text: /failed/ })).toBeDefined();
  };
  const back = async () => {
    w.reads = [];
    await ui.press({ key: "home" });
    await isLast();
    expect(await ui.find({ key: "summary", text: /Wave 2 of 3/ })).toBeDefined();
    await clock.advance(10_000);
    expect(w.reads).toEqual([]);
    await isLast();
  };
  await ui.press({ key: `more-${OLD}` });
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await back();
  await monitor($, OLD);
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await back();
  await monitor($);
  await isLast();
  // After a close, the command reads the graph again.
  await monitor($, "close");
  await monitor($);
  expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBe(undefined);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  await ui.unmount();
});

test("D11: a run that ends while its parent shows a plan leaves its last state on the graph", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { files: files({ [`${CACHE}/all.json`]: runFile(ME, RUN) }) });
  await execute($, "all");
  const ui = await pane($);
  await monitor($, OLD);
  w.files[`${CACHE}/all.json`] = runFile(ME, [entry(ALPHA, OTHER, "failed"), RUN[1]], { ended: at(0) });
  await clock.advance(3500);
  await ui.press({ key: "home" });
  expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBeDefined();
  expect(await ui.find({ key: `box-${ALPHA}`, text: /failed/ })).toBeDefined();
  // A /clear drops it, also from behind the details.
  await monitor($, OLD);
  await $.session.end({ reason: "clear", sessionId: ME } as Parameters<typeof $.session.end>[0]);
  await ui.press({ key: "home" });
  expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBe(undefined);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  await ui.unmount();
});

test("a parent that opened the graph by /vwf-monitor keeps it when it lost its run", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, {
    files: files({ [`${CACHE}/all.json`]: runFile(ME, [RUN[1]]), [`${CACHE}/${ALPHA}.jsonl`]: start(ME) }),
  });
  await monitor($);
  const ui = await pane($);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  w.files[`${CACHE}/all.json`] = runFile(PARENT, [RUN[1]]);
  await clock.advance(3500);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  await ui.unmount();
});

test("D6, D8: a plan with a problem shows its state too, in a box of the same height", async ($, on) => {
  mock.clock(on, { now: NOW });
  world(on, {
    files: files({
      [`${MAIN}/docs/plans/index.json`]: index([
        { id: ALPHA, status: "RUNNING", requires: ["nothing"] },
        { id: BETA, status: "RUNNING" },
      ]),
    }),
  });
  await monitor($);
  for (const [surface, width] of [["terminal", 140], ["desktop", 140], ["terminal", 40]] as const) {
    const ui = await pane($, surface, width);
    const key = width === 40 ? `item-${ALPHA}` : `box-${ALPHA}`;
    for (const text of [/running · wave 2 of 3/, /1\/3 units/, /unknown parent: nothing/]) {
      expect(await ui.find({ key, text })).toBeDefined();
    }
    expect((await ui.find({ type: "Text", text: /^unknown parent: nothing$/ }))?.props?.color).toBe("#d9534f");
    if (width !== 40) {
      const lines = async (id: string) => (await ui.find({ key: `box-${id}` }))?.children?.length;
      expect(await lines(ALPHA)).toBe(4);
      expect(await lines(BETA)).toBe(4);
    }
    await ui.unmount();
  }
});

/** The model runs the skill, with no typed command. */
const skill = ($: Engine, args: string) =>
  $.tool.call({ tool: "Skill", skill: "vwf:execute", args } as unknown as Parameters<typeof $.tool.call>[0]);

/** A run of this session that ended with alpha failed, and its last state on the graph. */
async function ended($: Engine, on: On) {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { files: files({ [`${CACHE}/all.json`]: runFile(ME, RUN) }) });
  on("tool.call", () => ({ result: "ok" }) as never);
  await $.session.start({ cwd: MAIN, surface: "terminal", isInteractive: true });
  await execute($, "all");
  const ui = await pane($);
  const end = async (state: string) => {
    w.files[`${CACHE}/all.json`] = runFile(ME, [entry(ALPHA, OTHER, state), RUN[1]], { ended: at(0) });
    await clock.advance(5500);
  };
  const again = async () => {
    w.files[`${CACHE}/all.json`] = runFile(ME, RUN);
    await clock.advance(5500);
  };
  await end("failed");
  expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBeDefined();
  const isLiveGraph = async () => {
    expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBe(undefined);
    expect(await ui.find({ key: `box-${ALPHA}`, text: /running/ })).toBeDefined();
  };
  /** The second run ends with no failed plan: its own last state shows, not the one of the first. */
  const isNewEnd = async () => {
    await end("stopped");
    expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBeDefined();
    expect(await ui.find({ key: `box-${ALPHA}`, text: /paused/ })).toBeDefined();
    expect(await ui.find({ key: `box-${ALPHA}`, text: /failed/ })).toBe(undefined);
  };

  return { ui, w, clock, end, again, isLiveGraph, isNewEnd };
}

test("D3, D11: the skill all opens the live graph over the details of a plan of the old run", async ($, on) => {
  const { ui, again, isLiveGraph, isNewEnd } = await ended($, on);
  await ui.press({ key: "more" });
  await ui.press({ key: `more-${OLD}` });
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await skill($, "all");
  await again();
  await isLiveGraph();
  await isNewEnd();
  await ui.unmount();
});

test("D3, D11: the skill all opens the live graph when the old run ended behind the details", async ($, on) => {
  const { ui, end, again, isLiveGraph, isNewEnd } = await ended($, on);
  await skill($, "all");
  await again();
  await ui.press({ key: "more" });
  await ui.press({ key: `more-${OLD}` });
  await end("failed");
  await skill($, "all");
  await again();
  await isLiveGraph();
  await isNewEnd();
  await ui.unmount();
});

test("D11: Monitor shows the live graph of a new run, and drops the last state of the old one", async ($, on) => {
  const { ui, again, isLiveGraph, isNewEnd } = await ended($, on);
  const row = await band($, "terminal");
  await again();
  // From the last state itself.
  await row.press({ key: "vwf-chip" });
  await isLiveGraph();
  await isNewEnd();
  // From the details of a plan.
  await ui.press({ key: "more" });
  await ui.press({ key: `more-${OLD}` });
  await again();
  await row.press({ key: "vwf-chip" });
  await isLiveGraph();
  await isNewEnd();
  await row.unmount();
  await ui.unmount();
});

test("D11: the button back gives the live graph of a new run, not the last state of the old one", async ($, on) => {
  const { ui, again, isLiveGraph, isNewEnd } = await ended($, on);
  await ui.press({ key: "more" });
  await ui.press({ key: `more-${OLD}` });
  await again();
  await ui.press({ key: "home" });
  await isLiveGraph();
  await isNewEnd();
  await ui.unmount();
});

/** A promise that the test settles. */
function gated() {
  let open = () => {};
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });

  return { gate, open };
}

test("D4: a slow `claude agents` holds no prompt and no skill, and no detail shows meanwhile", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { agents: [{ sessionId: OTHER, pid: 71 }] });
  on("tool.call", () => ({ result: "ok" }) as never);
  for (const run of [execute, skill]) {
    const { gate, open } = gated();
    w.gate = gate;
    w.ran = [];
    // With the gate closed, a hook that waits for the test never ends.
    await run($, `docs/plans/${ALPHA}`);
    const ui = await pane($);
    const isLine = async () => {
      expect(await ui.find({ type: "Text", text: new RegExp(`^${ALPHA} runs in the session bbbbbbbb$`) }))
        .toBeDefined();
      expect(await drawn(ui)).not.toContain("ecret");
    };
    await isLine();
    await clock.advance(7000);
    await isLine();
    // The process of that session is gone: the details open.
    open();
    await gate;
    await clock.advance(100);
    expect(await ui.find({ key: "unit-U1" })).toBeDefined();
    expect(w.ran.filter((argv) => argv.includes("agents")).length).toBe(1);
    await ui.unmount();
    await monitor($, "close");
    await monitor($);
  }
});

test("D4: the answer for an earlier opening changes nothing", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { agents: [{ sessionId: OTHER, pid: 71 }] });
  const first = gated();
  w.gate = first.gate;
  await execute($, `docs/plans/${ALPHA}`);
  const second = gated();
  w.gate = second.gate;
  await execute($, `docs/plans/${ALPHA}`);
  const ui = await pane($);
  first.open();
  await clock.advance(100);
  expect(await ui.find({ type: "Text", text: /runs in the session bbbbbbbb$/ })).toBeDefined();
  second.open();
  await clock.advance(100);
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await ui.unmount();
});

test("D3: all opens the graph when the answer says that the old parent ended, over a complete plan", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, {
    files: files({
      [`${CACHE}/all.json`]: runFile(PARENT, RUN),
      // This session ran a plan before: it is complete, and not archived.
      [`${CACHE}/${DONE}.jsonl`]: start(ME, -25),
    }),
  });
  const { gate, open } = gated();
  w.gate = gate;
  await execute($, "all");
  const ui = await pane($);
  expect(await ui.find({ type: "Text", text: /^\/vwf:execute all runs in the session the parent$/ })).toBeDefined();
  // The process of that session is gone.
  w.agents = [{ sessionId: PARENT, pid: 72 }];
  open();
  await clock.advance(100);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  expect(await ui.find({ key: "unit-U1" })).toBe(undefined);
  // This session becomes the parent: the graph stays.
  w.files[`${CACHE}/all.json`] = runFile(ME, RUN);
  await clock.advance(3500);
  expect(await ui.find({ key: `box-${ALPHA}`, text: /running/ })).toBeDefined();
  await ui.unmount();
});

test("D3: a press on Graph gives the graph at once, before the test of the parent ends", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, {
    files: files({ [`${CACHE}/${DONE}.jsonl`]: start(ME, -25) }),
    agents: [{ sessionId: PARENT, pid: 72 }],
  });
  await execute($, "all");
  const ui = await pane($);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  w.files[`${CACHE}/all.json`] = runFile(PARENT, RUN);
  const { gate, open } = gated();
  w.gate = gate;
  await monitor($, OLD);
  await ui.press({ key: "home" });
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  open();
  await clock.advance(100);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  expect(await ui.find({ key: "unit-U1" })).toBe(undefined);
  await ui.unmount();
});

test("D4: a refresh while the pane opens does not lose the test of the session", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { agents: [{ sessionId: OTHER, pid: 71 }] });
  const { gate, open } = gated();
  w.openings = [gate];
  const command = execute($, `docs/plans/${ALPHA}`);
  // The timer reads the plan and writes the line; it runs no program.
  await clock.advance(3500);
  const ui = await pane($);
  expect(await ui.find({ type: "Text", text: /runs in the session bbbbbbbb$/ })).toBeDefined();
  expect(w.ran).toEqual([]);
  open();
  await command;
  await clock.advance(100);
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  expect(w.ran.filter((argv) => argv.includes("agents")).length).toBe(1);
  await ui.unmount();
});

test("D4: of two openings close together, the second one has its session tested", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const LAST = "dddddddd-4444";
  const w = world(on, { agents: [{ sessionId: OTHER, pid: 71 }, { sessionId: LAST, pid: 74 }] });
  const opened = [gated(), gated()];
  w.openings = opened.map(({ gate }) => gate);
  const first = execute($, `docs/plans/${ALPHA}`);
  await clock.advance(100);
  const second = execute($, `docs/plans/${BETA}`);
  await clock.advance(100);
  opened.forEach(({ open }) => open());
  await Promise.all([first, second]);
  await clock.advance(100);
  const ui = await pane($);
  expect(await ui.find({ type: "Text", text: new RegExp(`Title of ${BETA}`) })).toBeDefined();
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  expect(w.ran.filter((argv) => argv.includes("agents")).length).toBe(1);
  await ui.unmount();
});

const API = "2026-10-02-api";
const API_TWO = "2026-10-03-api-two";
/** Two archived plans of a member, with no row. */
const member = () =>
  files({
    [`${MAIN}/.config/vwf.yaml`]: "config_format: 27\n",
    [`${MAIN}/.config/bootstrap/repo.toml`]:
      "topology = \"multi-repo\"\n\n[members.api]\nfolder = \"../api\"\ntype = \"sibling\"\n",
    [`/api/docs/plans/archived/${API}/index.json`]: folder(API, "COMPLETE", { run: {} }),
    [`/api/docs/plans/archived/${API_TWO}/index.json`]: folder(API_TWO, "COMPLETE", { run: {} }),
  });

test("D6: the name of an archived plan of a member opens its details", async ($, on) => {
  mock.clock(on, { now: NOW });
  world(on, { files: member() });
  await monitor($);
  const ui = await pane($);
  await ui.press({ key: "more" });
  await ui.press({ key: `more-${API}` });
  expect(await ui.find({ type: "Text", text: new RegExp(`Title of ${API}`) })).toBeDefined();
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await ui.unmount();
});

test("the next plan opens with no unit and no gap of the last one expanded", async ($, on) => {
  mock.clock(on, { now: NOW });
  world(on, { files: member() });
  await monitor($);
  const ui = await pane($, "desktop");
  await ui.press({ key: "more" });
  await ui.press({ key: `more-${API}` });
  await ui.press({ key: "unit-U1" });
  await ui.press({ key: "gap-toggle-G1" });
  expect(await ui.find({ key: "details-U1" })).toBeDefined();
  expect((await ui.find({ key: "gap-toggle-G1" }))?.props).toMatchObject({ label: "▾ G1" });
  await ui.press({ key: "home" });
  await ui.press({ key: `more-${API_TWO}` });
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  expect(await ui.find({ key: "details-U1" })).toBe(undefined);
  expect((await ui.find({ key: "gap-toggle-G1" }))?.props).toMatchObject({ label: "▸ G1" });
  await ui.unmount();
});

test(
  "D3: a second next through the skill waits for its claim, and the skill of a typed one does not",
  async ($, on) => {
    const clock = mock.clock(on, { now: NOW });
    const w = world(on);
    on("tool.call", () => ({ result: "ok" }) as never);
    await $.session.start({ cwd: MAIN, surface: "terminal", isInteractive: true });
    await skill($, "next");
    const ui = await pane($);
    const waits = () => ui.find({ type: "Text", text: /^Waiting for the claim$/ });
    expect(await waits()).toBeDefined();
    const claim = async (status: string) => {
      w.files[`${MAIN}/docs/plans/index.json`] = index([{ id: GAMMA, status }]);
      w.files[`${MAIN}/docs/plans/${GAMMA}/index.json`] = folder(GAMMA, status);
      await clock.advance(3500);
    };
    w.files[`${CACHE}/${GAMMA}.jsonl`] = start(ME, 0);
    await claim("RUNNING");
    expect(await ui.find({ key: "unit-U1" })).toBeDefined();
    // The same run: nothing starts over.
    await skill($, "next");
    expect(await ui.find({ key: "unit-U1" })).toBeDefined();
    await claim("COMPLETE");
    expect(await ui.find({ key: "unit-U1" })).toBeDefined();
    await skill($, "next");
    expect(await waits()).toBeDefined();
    await ui.unmount();
  },
);

test("D3: the skill next again keeps the view while the claimed plan runs, whatever the pane shows", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  on("tool.call", () => ({ result: "ok" }) as never);
  await $.session.start({ cwd: MAIN, surface: "terminal", isInteractive: true });
  await monitor($);
  await execute($, "next");
  const ui = await pane($);
  const claim = async (status: string) => {
    w.files[`${MAIN}/docs/plans/index.json`] = index([{ id: GAMMA, status }]);
    w.files[`${MAIN}/docs/plans/${GAMMA}/index.json`] = folder(GAMMA, status);
    await clock.advance(3500);
  };
  w.files[`${CACHE}/${GAMMA}.jsonl`] = start(ME, 0);
  await claim("RUNNING");
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await ui.press({ key: "home" });
  await clock.advance(3500);
  await skill($, "next");
  expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
  // The same from the details of another plan.
  await ui.press({ key: "more" });
  await ui.press({ key: `more-${OLD}` });
  await skill($, "next");
  expect(await ui.find({ type: "Text", text: new RegExp(`Title of ${OLD}`) })).toBeDefined();
  // The plan ended: a next is a new wait, also from the graph.
  await ui.press({ key: "home" });
  await claim("COMPLETE");
  await skill($, "next");
  expect(await ui.find({ type: "Text", text: /^Waiting for the claim$/ })).toBeDefined();
  await ui.unmount();
});

/** A session that started a plan, with what moves that plan and claims the next one. */
async function claims($: Engine, on: On) {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  on("tool.call", async (_, e) => {
    if (e.tool === "AskUserQuestion") {
      await w.answer;
    }

    return { result: "ok" } as never;
  });
  await $.session.start({ cwd: MAIN, surface: "terminal", isInteractive: true });
  const log = async (id: string, text: string) => {
    w.files[`${CACHE}/${id}.jsonl`] = text;
    await clock.advance(3500);
  };
  const claim = async (minutes: number) => {
    w.files[`${MAIN}/docs/plans/index.json`] = index([ALPHA, GAMMA].map((id) => ({ id, status: "RUNNING" })));
    w.files[`${MAIN}/docs/plans/${GAMMA}/index.json`] = folder(GAMMA, "RUNNING");
    await log(GAMMA, start(ME, minutes));
  };
  const shows = async (ui: Awaited<ReturnType<typeof pane>>, id: string) => {
    expect(await ui.find({ type: "Text", text: new RegExp(`Title of ${id}`) })).toBeDefined();
    expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  };
  const waits = async (ui: Awaited<ReturnType<typeof pane>>) =>
    expect(await ui.find({ type: "Text", text: /^Waiting for the claim$/ })).toBeDefined();

  return { w, clock, log, claim, shows, waits };
}
const runEnd = (minutes: number) => JSON.stringify({ ts: at(minutes), session: ME, event: "run.end" }) + "\n";

test("D3: the skill next after a pause of a plan that its folder started waits for the new claim", async ($, on) => {
  const { log, claim, shows, waits } = await claims($, on);
  await execute($, `docs/plans/${ALPHA}`);
  await log(ALPHA, start(ME, 0));
  const ui = await pane($);
  await shows(ui, ALPHA);
  await log(ALPHA, start(ME, 0) + runEnd(0));
  await skill($, "next");
  await waits(ui);
  await claim(1);
  await shows(ui, GAMMA);
  await ui.unmount();
});

test("D3: the skill next waits also when the plan that a folder started still runs", async ($, on) => {
  const { log, claim, shows, waits } = await claims($, on);
  await execute($, `docs/plans/${ALPHA}`);
  await log(ALPHA, start(ME, 0));
  await skill($, "next");
  const ui = await pane($);
  await waits(ui);
  await claim(1);
  await shows(ui, GAMMA);
  await ui.unmount();
});

test("D3: the skill next after a pause of the claimed plan is a new wait", async ($, on) => {
  const { clock, log, claim, shows, waits } = await claims($, on);
  const ui = await pane($);
  // With a run.end, right after it; with none, after the ten minutes of a pause.
  for (const isEnd of [true, false]) {
    await execute($, "next");
    const minutes = (await clock.now() - NOW) / 60_000;
    await claim(minutes);
    await shows(ui, GAMMA);
    await skill($, "next");
    await shows(ui, GAMMA);
    if (isEnd) {
      await log(GAMMA, start(ME, minutes) + runEnd(minutes));
    } else {
      await clock.advance(11 * 60_000);
    }
    await skill($, "next");
    await waits(ui);
  }
  await ui.unmount();
});

const line = (minutes: number, event: string, extra: Record<string, unknown>) =>
  JSON.stringify({ ts: at(minutes), session: ME, event, ...extra }) + "\n";

test("Home shows what each running plan does, the one with a question first, and folds it", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const question = { id: "Q1", unit: "U2", text: "Which name?" };
  const w = world(on, {
    files: files({
      [`${CACHE}/all.json`]: runFile(ME, RUN),
      [`${CACHE}/${ALPHA}.jsonl`]: start(OTHER)
        + line(-2, "tool.start", { tool: "Agent", tool_use_id: "a", summary: "vwf:execute-coder :: U2 :: U2 the unit" })
        + line(-2, "tool.end", { tool: "Agent", tool_use_id: "a", child: "a1" })
        + line(-2, "agent.start", { agent: "a1", agent_type: "vwf:execute-coder" })
        + line(-1, "tool.start", { tool: "Bash", tool_use_id: "x", summary: "mise run test" }),
      [`${CACHE}/${BETA}.jsonl`]: start("dddddddd-4444") + line(-2, "question", question),
    }),
  });
  await execute($, "all");
  for (const surface of ["terminal", "desktop"] as const) {
    const ui = await pane($, surface);
    expect(await ui.find({ type: "Text", text: /Running · 2 plans/ })).toBeDefined();
    const text = await drawn(ui);
    expect(text.indexOf(`"run-${BETA}"`)).toBeLessThan(text.indexOf(`"run-${ALPHA}"`));
    expect(await ui.find({ key: `run-${BETA}`, text: /Q1 U2 — Which name\?/ })).toBeDefined();
    for (const one of [
      /U2 Secret unit 2 · vwf:execute-coder/,
      /Last call: Bash — mise run test · 1m ago/,
      /Session vwf alpha 0a1b/,
      /1\/3 units/,
    ]) {
      expect(await ui.find({ key: `run-${ALPHA}`, text: one })).toBeDefined();
    }
    // Its head stays when it is collapsed, and a read of the files keeps it so.
    await ui.press({ key: `fold-run-${ALPHA}` });
    await clock.advance(3500);
    expect(await ui.find({ key: `run-${ALPHA}`, text: /Last call/ })).toBe(undefined);
    expect(await ui.find({ key: `run-${ALPHA}`, text: /1\/3 units/ })).toBeDefined();
    expect(await ui.find({ key: `run-${BETA}`, text: /Which name/ })).toBeDefined();
    await ui.press({ key: `fold-run-${ALPHA}` });
    expect(await ui.find({ key: `run-${ALPHA}`, text: /Last call/ })).toBeDefined();
    await ui.unmount();
  }
  // With nothing that runs, the part is not there.
  w.files = files({ [`${MAIN}/docs/plans/index.json`]: index([{ id: GAMMA, status: "APPROVED" }]) });
  await monitor($);
  const ui = await pane($);
  expect(await ui.find({ type: "Text", text: /^Running · / })).toBe(undefined);
  await ui.unmount();
});

test("the list of the plans is a tree: [-] hides the plans under one and [+] shows them", async ($, on) => {
  mock.clock(on, { now: NOW });
  world(on, { files: files({ [`${CACHE}/all.json`]: runFile(ME, RUN) }) });
  await execute($, "all");
  for (const surface of ["terminal", "desktop"] as const) {
    const ui = await pane($, surface, 60);
    // Gamma waits for alpha and beta: it is under the last one, and has nothing below it.
    expect((await ui.find({ key: `item-${GAMMA}` }))?.props).toMatchObject({ paddingLeft: 4 });
    expect(await ui.find({ key: `fold-tree-${GAMMA}` })).toBe(undefined);
    expect(await ui.find({ key: `fold-tree-${ALPHA}` })).toBe(undefined);
    expect((await ui.find({ key: `fold-tree-${DONE}` }))?.props).toMatchObject({ label: "[-]" });
    await ui.press({ key: `fold-tree-${DONE}` });
    expect((await ui.find({ key: `fold-tree-${DONE}` }))?.props).toMatchObject({ label: "[+]" });
    expect(await ui.find({ key: `item-${DONE}`, text: /\+3 hidden/ })).toBeDefined();
    for (const id of [ALPHA, BETA, GAMMA]) {
      expect(await ui.find({ key: `item-${id}` })).toBe(undefined);
    }
    await ui.press({ key: `fold-tree-${DONE}` });
    await ui.press({ key: `fold-tree-${BETA}` });
    expect(await ui.find({ key: `item-${ALPHA}` })).toBeDefined();
    expect(await ui.find({ key: `item-${GAMMA}` })).toBe(undefined);
    await ui.press({ key: `fold-tree-${BETA}` });
    await ui.unmount();
  }
});

test("D3: the skill next after an interrupted run with an open agent waits for the new claim", async ($, on) => {
  const { clock, log, claim, shows, waits } = await claims($, on);
  await execute($, "next");
  // Esc: no agent.end and no run.end comes, and the session lists no agent.
  await log(
    ALPHA,
    start(ME, 0)
      + line(0, "tool.start", { tool: "Agent", tool_use_id: "x", summary: "U2 the unit" })
      + line(0, "agent.start", { agent: "a1", agent_type: "vwf:execute-coder" }),
  );
  const ui = await pane($);
  await shows(ui, ALPHA);
  await clock.advance(11 * 60_000);
  await skill($, "next");
  await waits(ui);
  await claim(12);
  await shows(ui, GAMMA);
  await ui.unmount();
});

test("D3: the skill next after an interrupted run with fresh log lines shows the new claim", async ($, on) => {
  const { log, claim, shows } = await claims($, on);
  const ui = await pane($);
  await execute($, "next");
  // The marker of the session stays, so its later tool calls go to the same log.
  await log(ALPHA, start(ME, 0) + line(0, "tool.start", { tool: "Bash", tool_use_id: "x", summary: "ls" }));
  await shows(ui, ALPHA);
  await ui.press({ key: "unit-U1" });
  await skill($, "next");
  await shows(ui, ALPHA);
  await claim(1);
  await shows(ui, GAMMA);
  expect(await ui.find({ key: "details-U1" })).toBe(undefined);
  // The same call again is a plain repeat of the new claim.
  await skill($, "next");
  await shows(ui, GAMMA);
  await ui.unmount();
});

test("D3: the skill next again right after the new claim does not lose it", async ($, on) => {
  const { w, clock, log, shows } = await claims($, on);
  const ui = await pane($);
  await execute($, "next");
  await log(ALPHA, start(ME, 0));
  await clock.advance(60_000);
  await skill($, "next");
  // The claim comes, and the skill runs again before the next read.
  w.files[`${MAIN}/docs/plans/index.json`] = index([ALPHA, GAMMA].map((id) => ({ id, status: "RUNNING" })));
  w.files[`${MAIN}/docs/plans/${GAMMA}/index.json`] = folder(GAMMA, "RUNNING");
  w.files[`${CACHE}/${GAMMA}.jsonl`] = start(ME, 2);
  await skill($, "next");
  await clock.advance(3500);
  await shows(ui, GAMMA);
  await ui.unmount();
});

test("D3: a repeated skill next keeps a view that the person picked since, also at a new claim", async ($, on) => {
  const { log, claim, shows } = await claims($, on);
  const ui = await pane($);
  await monitor($);
  await execute($, "next");
  await log(ALPHA, start(ME, 0));
  await skill($, "next");
  await shows(ui, ALPHA);
  await ui.press({ key: "home" });
  await claim(1);
  expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
  await ui.unmount();
});

test("D3: a closed pane opens again at the new claim of a next that read as a repeat", async ($, on) => {
  const { w, log, claim, shows } = await claims($, on);
  await execute($, "next");
  await log(ALPHA, start(ME, 0));
  await monitor($, "close");
  w.opened = 0;
  await skill($, "next");
  expect(w.opened).toBe(0);
  await claim(1);
  expect(w.opened).toBe(1);
  const ui = await pane($);
  await shows(ui, GAMMA);
  await ui.unmount();
});

test("D3: the skill with a folder that has no date keeps the view while its plan runs", async ($, on) => {
  const { log, shows } = await claims($, on);
  const ui = await pane($);
  await skill($, "docs/plans/alpha");
  await log(ALPHA, start(ME, 0));
  await shows(ui, ALPHA);
  await skill($, "docs/plans/alpha");
  await shows(ui, ALPHA);
  await ui.unmount();
});

test("D3: a press or /vwf-monitor before the claim does not lose which plan next claimed", async ($, on) => {
  const { claim, shows } = await claims($, on);
  await monitor($);
  await execute($, "next");
  const ui = await pane($);
  await ui.press({ key: "home" });
  await claim(0);
  await skill($, "next");
  expect(await ui.find({ key: `box-${GAMMA}` })).toBeDefined();
  await monitor($, OLD);
  await skill($, "next");
  await shows(ui, OLD);
  await ui.unmount();
});

test("D3, D11: the last state of an old run does not lose which plan next claimed", async ($, on) => {
  const { ui, w, clock } = await ended($, on);
  const now = (await clock.now() - NOW) / 60_000;
  await execute($, "next");
  w.files[`${MAIN}/docs/plans/index.json`] = index([{ id: GAMMA, status: "RUNNING" }]);
  w.files[`${MAIN}/docs/plans/${GAMMA}/index.json`] = folder(GAMMA, "RUNNING");
  w.files[`${CACHE}/${GAMMA}.jsonl`] = start(ME, now);
  await clock.advance(3500);
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await ui.press({ key: "home" });
  expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBeDefined();
  await skill($, "next");
  expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBeDefined();
  // That call was a new next: its claim takes the pane, and the last state stays behind it.
  w.files[`${MAIN}/docs/plans/index.json`] = index([ALPHA, GAMMA].map((id) => ({ id, status: "RUNNING" })));
  w.files[`${CACHE}/${ALPHA}.jsonl`] = start(ME, now + 1);
  await clock.advance(3500);
  await $.tool.call({ tool: "Bash", command: "ls" } as never);
  await clock.advance(100);
  expect(await ui.find({ type: "Text", text: new RegExp(`Title of ${ALPHA}`) })).toBeDefined();
  await ui.press({ key: "home" });
  expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBeDefined();
  // That plan goes, and the one before it still asks: a next is a new wait, also from the last state.
  w.files[`${MAIN}/docs/plans/index.json`] = index([{ id: GAMMA, status: "RUNNING" }]);
  w.files[`${CACHE}/${GAMMA}.jsonl`] = start(ME, now) + asked(now);
  await skill($, "next");
  expect(await ui.find({ type: "Text", text: /^Waiting for the claim$/ })).toBeDefined();
  await ui.unmount();
});

const asked = (minutes: number) => line(minutes, "question", { id: "Q1", unit: "U2", text: "Which one?" });
const ask = ($: Engine) => $.tool.call({ tool: "AskUserQuestion" } as never);

test("the status line of a plan goes at the new claim, at a new wait and at a press on another view", async ($, on) => {
  const { w, clock, log, claim, shows, waits } = await claims($, on);
  const ui = await pane($);
  const asks = async (minutes: number) => {
    await log(ALPHA, start(ME, minutes));
    await shows(ui, ALPHA);
    await log(ALPHA, start(ME, minutes) + asked(minutes));
    expect(w.status).toContain("alpha");
  };
  await monitor($);
  await execute($, "next");
  await asks(0);
  await skill($, "next");
  await claim(1);
  await shows(ui, GAMMA);
  expect(w.status).toBe(undefined);
  // A new command starts over.
  await clock.advance(5 * 60_000);
  await execute($, "next");
  await asks((await clock.now() - NOW) / 60_000);
  await execute($, "next");
  await waits(ui);
  expect(w.status).toBe(undefined);
  await asks((await clock.now() - NOW) / 60_000);
  await ui.press({ key: "home" });
  expect(w.status).toBe(undefined);
  await ui.unmount();
});

test("the status line stays while the pane shows its plan, and comes back with it", async ($, on) => {
  const { w, clock, log, shows } = await claims($, on);
  const ui = await pane($);
  await monitor($);
  await execute($, ALPHA);
  await log(ALPHA, start(ME, 0));
  await shows(ui, ALPHA);
  const inTurn = async (text: RegExp) => {
    const isKept = async () => {
      await shows(ui, ALPHA);
      expect(w.status).toMatch(text);
    };
    await isKept();
    await monitor($);
    await isKept();
    await monitor($, ALPHA);
    await isKept();
    await ui.press({ key: "home" });
    expect(w.status).toBe(undefined);
    await monitor($);
    await isKept();
    await monitor($, OLD);
    expect(w.status).toBe(undefined);
    await monitor($, ALPHA);
    await isKept();
  };
  await log(ALPHA, start(ME, 0) + asked(0));
  await inTurn(/alpha · waiting for your answer/i);
  await log(ALPHA, start(ME, 0));
  expect(w.status).toBe(undefined);
  await clock.advance(11 * 60_000);
  await inTurn(/alpha · paused or stopped/);
  w.files[`${MAIN}/docs/plans/${ALPHA}/index.json`] = folder(ALPHA, "BLOCKED");
  await clock.advance(3500);
  await inTurn(/alpha · BLOCKED/);
  // The run goes on.
  w.files[`${MAIN}/docs/plans/${ALPHA}/index.json`] = folder(ALPHA, "RUNNING");
  await log(ALPHA, start(ME, (await clock.now() - NOW) / 60_000));
  expect(w.status).toBe(undefined);
  await log(ALPHA, start(ME, (await clock.now() - NOW) / 60_000) + asked(0));
  expect(w.status).toContain("alpha");
  // A close by the person ends it.
  await monitor($, "close");
  expect(w.status).toBe(undefined);
  await monitor($);
  await shows(ui, ALPHA);
  expect(w.status).toBe(undefined);
  await ui.unmount();
});

test("the status line goes at once when the last state of an ended run shows", async ($, on) => {
  const { ui, w, clock } = await ended($, on);
  const now = (await clock.now() - NOW) / 60_000;
  w.files[`${CACHE}/${ALPHA}.jsonl`] = start(ME, now);
  await monitor($, ALPHA);
  w.files[`${CACHE}/${ALPHA}.jsonl`] = start(ME, now) + asked(now);
  await clock.advance(3500);
  expect(w.status).toContain("alpha");
  await ui.press({ key: "home" });
  expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBeDefined();
  expect(w.status).toBe(undefined);
  await ui.unmount();
});

test("D3: a pane that the person closed after a repeated next stays closed at the new claim", async ($, on) => {
  const { w, clock, log, claim, shows } = await claims($, on);
  const row = await band($);
  await execute($, "next");
  await log(ALPHA, start(ME, 0));
  await monitor($, "close");
  await skill($, "next");
  // Monitor opens it with no new view; the person closes it again.
  await row.press({ key: "vwf-chip" });
  await monitor($, "close");
  // Also while the read of the claim is in progress.
  const { gate, open } = gated();
  await skill($, "next");
  w.opened = 0;
  w.list = gate;
  await claim(1);
  await monitor($, "close");
  open();
  await clock.advance(100);
  await clock.advance(3500);
  expect(w.opened).toBe(0);
  const ui = await pane($);
  await shows(ui, GAMMA);
  await ui.unmount();
  await row.unmount();
});

test("D3: a press on Monitor in the wait for a named plan shows the plan of the row", async ($, on) => {
  const { log, shows } = await claims($, on);
  const ui = await pane($);
  const row = await band($);
  await execute($, ALPHA);
  await log(ALPHA, start(ME, 0));
  await execute($, GAMMA);
  expect(await ui.find({ type: "Text", text: new RegExp(`Title of ${GAMMA}`) })).toBeDefined();
  await row.press({ key: "vwf-chip" });
  await shows(ui, ALPHA);
  await row.unmount();
  await ui.unmount();
});

test("D3: a press on Monitor in the wait for a named plan keeps its claim", async ($, on) => {
  const { clock, log, claim, shows, waits } = await claims($, on);
  const ui = await pane($);
  const row = await band($);
  await execute($, ALPHA);
  await log(ALPHA, start(ME, 0));
  await clock.advance(60_000);
  await execute($, GAMMA);
  await row.press({ key: "vwf-chip" });
  await shows(ui, ALPHA);
  await clock.advance(3500);
  await shows(ui, ALPHA);
  await claim(2);
  await shows(ui, GAMMA);
  // A folder started it: a next is a new wait.
  await clock.advance(2 * 60_000);
  await skill($, "next");
  await waits(ui);
  await row.unmount();
  await ui.unmount();
});

test("D3: a plan picked after that press on Monitor stays at the claim, which is none of next", async ($, on) => {
  const { clock, log, claim, shows, waits } = await claims($, on);
  const ui = await pane($);
  const row = await band($);
  await execute($, ALPHA);
  await log(ALPHA, start(ME, 0));
  await clock.advance(60_000);
  await execute($, GAMMA);
  await row.press({ key: "vwf-chip" });
  await monitor($, OLD);
  await claim(2);
  await shows(ui, OLD);
  await clock.advance(2 * 60_000);
  await skill($, "next");
  await waits(ui);
  await row.unmount();
  await ui.unmount();
});

/** A session that waits for a named plan behind the view of its first one, which then completes. */
async function waitsBehind($: Engine, on: On) {
  const { w, clock, log, shows } = await claims($, on);
  const ui = await pane($);
  const row = await band($);
  const ends = (rows: Row[]) => {
    w.files[`${MAIN}/docs/plans/index.json`] = index([{ id: ALPHA, status: "COMPLETE" }, ...rows]);
  };
  await execute($, ALPHA);
  await log(ALPHA, start(ME, 0));
  await clock.advance(6000);
  await execute($, GAMMA);
  await row.press({ key: "vwf-chip" });
  await shows(ui, ALPHA);
  ends([{ id: GAMMA, status: "APPROVED" }]);
  w.files[`${MAIN}/docs/plans/${ALPHA}/index.json`] = folder(ALPHA, "COMPLETE");
  await clock.advance(6000);
  await shows(ui, ALPHA);
  // Only the timer reads the claim.
  const claimAfter = async (minutes: number) => {
    await clock.advance(minutes * 60_000);
    await shows(ui, ALPHA);
    ends([{ id: GAMMA, status: "RUNNING" }]);
    w.files[`${MAIN}/docs/plans/${GAMMA}/index.json`] = folder(GAMMA, "RUNNING");
    await log(GAMMA, start(ME, (await clock.now() - NOW) / 60_000));
  };

  return { ui, row, shows, claimAfter };
}

test("D3: after a press on Monitor the timer alone shows the claim, also over a complete plan", async ($, on) => {
  const { ui, row, shows, claimAfter } = await waitsBehind($, on);
  await claimAfter(9);
  await shows(ui, GAMMA);
  await row.unmount();
  await ui.unmount();
});

test("D3: the timer stops ten minutes after the command when no claim came", async ($, on) => {
  const { ui, row, shows, claimAfter } = await waitsBehind($, on);
  await claimAfter(11);
  await shows(ui, ALPHA);
  await row.unmount();
  await ui.unmount();
});

/** Gives the module the state that a reload keeps; the map has each later value too. `hold` can delay a read. */
function stored(on: On, state: Record<string, unknown> = {}, hold?: (key: string) => Promise<void> | undefined) {
  const kept = new Map(Object.entries(state));
  on("state.set", (_, e, next) => {
    kept.set(e.key, e.value);

    return next(e);
  });
  on("state.get", async (_, e, next) => {
    const got = await next(e);
    if (!kept.has(e.key)) {
      return got;
    }
    const { value } = got as { value: object };
    const held = kept.get(e.key);
    await hold?.(e.key);

    return { value: { ...value, value: held } } as never;
  });

  return kept;
}

test("an old plan that is BLOCKED has no status line, also after a reload", async ($, on) => {
  const kept = stored(on);
  on("ui.panes", () => ({ value: [{ id: "vwf-monitor" }] }) as never);
  const { w, clock, shows } = await claims($, on);
  w.files[`${MAIN}/docs/plans/archived/${OLD}/index.json`] = folder(OLD, "BLOCKED", { run: {} });
  await monitor($, OLD);
  const ui = await pane($);
  await shows(ui, OLD);
  expect(w.status).toBe(undefined);
  // A reload would read this.
  expect(kept.get("monitorNoted") ?? null).toBe(null);
  await $.session.start({ cwd: MAIN, surface: "terminal", isInteractive: true });
  await clock.advance(3500);
  expect(w.status).toBe(undefined);
  await shows(ui, OLD);
  await ui.unmount();
});

test("the status line of a run that asks stays after a reload with no pane open", async ($, on) => {
  const waiting: Run = {
    mode: ALPHA,
    cwd: MAIN,
    startedAt: NOW,
    named: ALPHA,
    waiting: "claim",
    waitStartedAt: NOW,
  };
  const kept = stored(on, { monitorRun: waiting, monitorNoted: `docs/plans/${ALPHA}` });
  const { w, log } = await claims($, on);
  await log(ALPHA, start(ME, 0) + asked(0));
  expect(w.status).toContain("alpha");
  // The run goes on.
  await log(ALPHA, start(ME, 0));
  expect(w.status).toBe(undefined);
  expect(kept.get("monitorNoted")).toBe(null);
  // The next question stores the plan for a reload.
  await log(ALPHA, start(ME, 0) + asked(0));
  expect(kept.get("monitorNoted")).toBe(`docs/plans/${ALPHA}`);
});

test("a close by the person during the read of a reload ends the status line", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  const { gate, open } = gated();
  let isReached = false;
  stored(on, { monitorNoted: `docs/plans/${ALPHA}` }, (key) => {
    if (key !== "monitorNoted") {
      return undefined;
    }
    isReached = true;

    return gate;
  });
  const starting = $.session.start({ cwd: MAIN, surface: "terminal", isInteractive: true });
  await clock.advance(100);
  expect(isReached).toBe(true);
  await monitor($, "close");
  open();
  await starting;
  w.files[`${CACHE}/${ALPHA}.jsonl`] = start(ME, 0) + asked(0);
  await monitor($, ALPHA);
  expect(w.status).toBe(undefined);
});

test("the end of a turn drops no question that a later turn asked meanwhile", async ($, on) => {
  const { w, clock, log } = await claims($, on);
  await execute($, "next");
  await log(ALPHA, start(ME, 0));
  const turn = gated();
  const answer = gated();
  w.turn = turn.gate;
  w.answer = answer.gate;
  w.opened = 0;
  const over = $.turn.complete(
    { answer: "", durationMs: 1, isAborted: false, turnId: "t1", reason: "answer" } as never,
  );
  await clock.advance(100);
  const question = ask($);
  await clock.advance(100);
  turn.open();
  await over;
  await clock.advance(100);
  expect(w.opened).toBe(0);
  answer.open();
  await question;
  await clock.advance(100);
  expect(w.opened).toBe(1);
});

test("D11: a read in progress does not bring the last state back after the pane closed", async ($, on) => {
  const { ui, w, clock } = await ended($, on);
  await execute($, "next");
  const { gate, open } = gated();
  w.list = gate;
  await clock.advance(3500);
  await monitor($, "close");
  const opened = monitor($);
  await clock.advance(100);
  open();
  await opened;
  await clock.advance(100);
  await ui.press({ key: "home" });
  expect(await ui.find({ type: "Text", text: /^The run ended/ })).toBe(undefined);
  expect(await ui.find({ key: `box-${ALPHA}` })).toBeDefined();
  await ui.unmount();
});

test("D3: a question that never settles does not stop the opening at a later claim", async ($, on) => {
  const { w, clock, log, claim } = await claims($, on);
  w.answer = new Promise(() => {});
  const over = [
    () => $.turn.complete({ answer: "", durationMs: 1, isAborted: true, turnId: "t1", reason: "answer" } as never),
    () => $.session.end({ reason: "clear", sessionId: ME } as Parameters<typeof $.session.end>[0]),
  ];
  for (const end of over) {
    const minutes = (await clock.now() - NOW) / 60_000;
    delete w.files[`${CACHE}/${GAMMA}.jsonl`];
    await execute($, "next");
    await log(ALPHA, start(ME, minutes));
    w.opened = 0;
    void ask($);
    await clock.advance(100);
    await end();
    await clock.advance(100);
    // The pane that stepped aside is back.
    expect(w.opened).toBe(1);
    await monitor($, "close");
    await skill($, "next");
    await claim(minutes + 1);
    await clock.advance(3500);
    expect(w.opened).toBe(2);
    await clock.advance(5 * 60_000);
  }
});

test("D3: a bare /vwf-monitor after a repeated next keeps its claim", async ($, on) => {
  const { log, claim, shows } = await claims($, on);
  const ui = await pane($);
  await execute($, "next");
  await log(ALPHA, start(ME, 0));
  await skill($, "next");
  await monitor($);
  await shows(ui, ALPHA);
  await claim(1);
  await shows(ui, GAMMA);
  await ui.unmount();
});

test("D3: a press on Monitor after a repeated next, or in the wait for a claim, keeps the claim", async ($, on) => {
  const { clock, log, claim, shows, waits } = await claims($, on);
  const ui = await pane($);
  const row = await band($);
  await execute($, "next");
  await log(ALPHA, start(ME, 0));
  await claim(-1);
  await shows(ui, ALPHA);
  await skill($, "next");
  // The details of another plan would stay at the claim; Monitor gives the pane back to it.
  await monitor($, OLD);
  await shows(ui, OLD);
  await row.press({ key: "vwf-chip" });
  await shows(ui, ALPHA);
  await claim(1);
  await shows(ui, GAMMA);
  await clock.advance(2 * 60_000);
  await execute($, "next");
  await waits(ui);
  await row.press({ key: "vwf-chip" });
  await waits(ui);
  await row.unmount();
  await ui.unmount();
});

test("D3: /vwf-monitor with a plan after a repeated next keeps that plan at the new claim", async ($, on) => {
  const { log, claim, shows } = await claims($, on);
  const ui = await pane($);
  await execute($, "next");
  await log(ALPHA, start(ME, 0));
  await skill($, "next");
  await monitor($, OLD);
  await claim(1);
  await shows(ui, OLD);
  await ui.unmount();
});

test("D3: the new claim does not open the pane on a question, but after its answer", async ($, on) => {
  const { w, clock, log, claim, shows } = await claims($, on);
  await execute($, "next");
  await log(ALPHA, start(ME, 0));
  await monitor($, "close");
  await skill($, "next");
  w.opened = 0;
  const { gate, open: answer } = gated();
  w.answer = gate;
  const question = ask($);
  await claim(1);
  expect(w.opened).toBe(0);
  answer();
  await question;
  await clock.advance(100);
  expect(w.opened).toBe(1);
  const ui = await pane($);
  await shows(ui, GAMMA);
  // With the pane closed and no new claim, an answer opens nothing.
  await monitor($, "close");
  await ask($);
  await clock.advance(100);
  expect(w.opened).toBe(1);
  await ui.unmount();
});

test("D3: the skill with another plan by a folder that has no date waits for its claim", async ($, on) => {
  const { w, clock, log, claim, shows, waits } = await claims($, on);
  await execute($, "next");
  await log(ALPHA, start(ME, 0));
  await monitor($, "close");
  w.opened = 0;
  await skill($, "docs/plans/gamma");
  expect(w.opened).toBe(1);
  const ui = await pane($);
  await waits(ui);
  await claim(1);
  await shows(ui, GAMMA);
  // A folder started it: a next is a new wait.
  await clock.advance(2 * 60_000);
  await skill($, "next");
  await waits(ui);
  await ui.unmount();
});

test(
  "D3: the skill next after the end of a followed claim does not read as a repeat of the older one",
  async ($, on) => {
    const { w, clock, log, claim, shows, waits } = await claims($, on);
    const ui = await pane($);
    await monitor($);
    for (const isKept of [false, true]) {
      const minutes = (await clock.now() - NOW) / 60_000;
      const alpha = start(ME, minutes) + asked(minutes);
      delete w.files[`${CACHE}/${GAMMA}.jsonl`];
      delete w.files[`${MAIN}/docs/plans/archived/${GAMMA}/index.json`];
      await execute($, "next");
      await log(ALPHA, alpha);
      await shows(ui, ALPHA);
      await clock.advance(60_000);
      await skill($, "next");
      if (isKept) {
        await ui.press({ key: "home" });
      }
      await claim(minutes + 2);
      if (!isKept) {
        await shows(ui, GAMMA);
      }
      // It completes and goes to the archive: the plan of this session is alpha again.
      w.files[`${MAIN}/docs/plans/index.json`] = index([{ id: ALPHA, status: "RUNNING" }]);
      w.files[`${MAIN}/docs/plans/archived/${GAMMA}/index.json`] = folder(GAMMA, "COMPLETE");
      delete w.files[`${MAIN}/docs/plans/${GAMMA}/index.json`];
      await clock.advance(3500);
      await skill($, "next");
      await waits(ui);
    }
    await ui.unmount();
  },
);

test("D9: no escape byte of a folder name or a typed name is drawn", async ($, on) => {
  mock.clock(on, { now: NOW });
  const odd = "2026-10-04-odd\u001b[31m";
  const w = world(on, {
    files: files({
      [`${MAIN}/.config/vwf.yaml`]: "config_format: 27\n",
      [`${MAIN}/.config/bootstrap/repo.toml`]: "[members.api]\nfolder = \"../api\u001b[31m\"\ntype = \"sibling\"\n",
      [`/api\u001b[31m/docs/plans/archived/${API}/index.json`]: folder(API, "COMPLETE", { run: {} }),
      [`${MAIN}/docs/plans/archived/${odd}/index.json`]: folder(odd, "COMPLETE", { title: "", run: {} }),
      // The archived plan of the member is a parent, so its box has the member.
      [`${MAIN}/docs/plans/index.json`]: index([{ id: GAMMA, status: "APPROVED", requires: [API] }]),
    }),
  });
  for (const surface of ["terminal", "desktop"] as const) {
    const ui = await pane($, surface);
    const isClean = async (text: string) => {
      const all = await drawn(ui);
      expect(all).toContain(text);
      expect(all).not.toContain("\\u001b");
    };
    await monitor($);
    await ui.press({ key: "more" });
    await isClean("api[31m");
    await isClean("2026-10-04-odd[31m");
    // The folder is found by its raw name, and the pane draws it with no escape.
    await monitor($, "odd\u001b[31m");
    expect(await ui.find({ key: "unit-U1" })).toBeDefined();
    await isClean("2026-10-04-odd[31m");
    await monitor($, "no\u001b[31m-such");
    await isClean("No plan named no[31m-such.");
    await ui.unmount();
  }
  expect(w.ran).toEqual([]);
});

test("a run that an older version stored is dropped, and draws nothing before that", async ($, on) => {
  mock.clock(on, { now: NOW });
  world(on);
  let isOld = false;
  const dropped: unknown[] = [];
  on("state.get", async (_, e, next) => {
    const got = await next(e);
    const { value } = got as { value: { value: Run | null } };
    if (e.key !== "monitorRun" || !isOld || !value.value?.plan) {
      return got;
    }
    const { accepted: _accepted, starts: _starts, ...replay } = value.value.plan.replay;
    const plan = { ...value.value.plan, replay };

    return { value: { ...value, value: { ...value.value, plan } } } as never;
  });
  on("state.set", (_, e, next) => {
    if (isOld && e.key === "monitorRun") {
      dropped.push(e.value);
    }

    return next(e);
  });
  await monitor($, OLD);
  isOld = true;
  for (const surface of ["terminal", "desktop"] as const) {
    const ui = await pane($, surface);
    expect(await ui.find({ type: "Text", text: /^No plan is open/ })).toBeDefined();
    await ui.unmount();
  }
  await $.session.start({ cwd: MAIN, surface: "desktop", isInteractive: true });
  expect(dropped).toEqual([null]);
});
