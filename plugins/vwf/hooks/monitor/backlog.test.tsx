import type {
  On,
  PaneCloseInput,
} from "claude-code";
import type { TestBody } from "claude-code/testing";
import {
  expect,
  mock,
  test,
} from "claude-code/testing";

import { readBacklog } from "./backlog";
import { register } from "./register";

type Engine = Parameters<TestBody>[0];
type Surface = "terminal" | "desktop";

const SURFACES = ["terminal", "desktop"] as const;
const MAIN = "/repo";
const HOME = "/home/me";
const CACHE = `${HOME}/Library/Caches/vwf/repo`;
const ME = "aaaaaaaa-1111";
const PLAN = "2026-10-21-alpha";
const KEY = "backlog:acme/widget";
const NOW = Date.parse("2026-10-25T10:00:00Z");
const MINUTE = 60_000;
const at = (minutes: number) => new Date(NOW + minutes * MINUTE).toISOString();

const CONFIG = "[remote \"origin\"]\n\turl = git@github.com:Acme/Widget.git\n";
const index = (status: string) =>
  JSON.stringify({
    format: 1,
    plans: [{
      id: PLAN,
      folder: `docs/plans/${PLAN}`,
      kind: "change",
      title: "Alpha",
      target_repo: null,
      status,
      gaps: null,
      requires: [],
      started: status === "APPROVED" ? "" : at(-30),
      ended: "",
    }],
  });
const folder = JSON.stringify({
  title: "Alpha",
  status: { state: "RUNNING", detail: "" },
  units: [{ id: "U1", title: "One", wave: 1, status: "running", started: at(-5), ended: "" }],
  waves: [{ id: "W1", status: "running", started: at(-5), ended: "" }],
  stages: {},
  gaps: [],
  run: { log: `${CACHE}/${PLAN}.jsonl` },
});
const log = (minutes: number) =>
  JSON.stringify({ ts: at(minutes), session: ME, event: "run.start", mode: "fresh" }) + "\n";
const ALL = JSON.stringify({
  format: 1,
  root: MAIN,
  started: at(-12),
  ended: "",
  parent: { session: ME, ref: "aaaaaaaa", name: "the parent", host: "cli" },
  watch: null,
  after: [],
  sessions: [],
  notes: [],
});

/** The repo with a plan that this session did not start: the role none. */
const files = (extra: Record<string, string> = {}): Record<string, string> => ({
  [`${MAIN}/.git/HEAD`]: "ref: refs/heads/main\n",
  [`${MAIN}/.git/config`]: CONFIG,
  [`${MAIN}/docs/plans/index.json`]: index("APPROVED"),
  [`${MAIN}/docs/plans/${PLAN}/index.json`]: folder,
  ...extra,
});
const PLAN_ROLE = {
  [`${MAIN}/docs/plans/index.json`]: index("RUNNING"),
  [`${CACHE}/${PLAN}.jsonl`]: log(-1),
};
const PARENT_ROLE = { [`${CACHE}/all.json`]: ALL };
/** The old plan format: the pane shows a closing message. */
const OLD_FORMAT = { [`${MAIN}/docs/plans/index.md`]: "# old\n" };

type Entry = { id: string; title?: string; status?: string; priority?: string; group?: string; body?: string };
const ITEMS: Entry[] = [
  {
    id: "i2",
    title: "B02 — Second",
    status: "Backlog",
    priority: "P0",
    group: "CI",
    body: "First line\nSecond\u001b line",
  },
  { id: "i1", title: "B01 — First", status: "In progress", priority: "P0" },
  { id: "i3", title: "B03 — Third", status: "Partially done", priority: "P1", body: "x\nPlanned in: a" },
  { id: "i4", title: "No id here", status: "Backlog", priority: "P9" },
  { id: "i5", title: "B05 — Fifth", status: "Done", priority: "P2" },
];
const output = (items: Entry[], total = items.length) =>
  JSON.stringify({
    items: items.map(({ body = "", ...one }) => ({ ...one, content: { type: "DraftIssue", body } })),
    totalCount: total,
  });

type World = {
  files: Record<string, string>;
  /** The output of `gh project item-list`; undefined when gh is not logged in. */
  items?: string | undefined;
  hasProject: boolean;
  /** The commands of gh; the third one of a read is `item-list`. */
  gh: string[][];
  /** gh gives its answers when this settles. */
  gate?: Promise<unknown> | undefined;
  store: Map<string, { value: unknown; version: number }>;
  isStoreBroken: boolean;
  copies: string[];
  opened: number;
  closed: number;
  /** The folder of the session. */
  cwd: string;
  /** The git command that does not start, by a word of it, and the file whose read fails, by its path. */
  broken: string[];
  /** How often git gave the top level of a checkout. */
  toplevels: number;
  /** The next read of the atom of the list gives its answer when this settles. */
  listGate?: Promise<unknown> | undefined;
  /** The next write of the atom of the list goes on when this settles, and fails when it gives a text. */
  listWrite?: Promise<unknown> | undefined;
  /** The person answers a question when this settles. */
  answer?: Promise<unknown> | undefined;
};

function world(on: On, init: Partial<World> = {}): World {
  const w: World = {
    files: files(),
    items: output(ITEMS),
    hasProject: true,
    gh: [],
    store: new Map(),
    isStoreBroken: false,
    copies: [],
    opened: 0,
    closed: 0,
    cwd: MAIN,
    broken: [],
    toplevels: 0,
    ...init,
  };
  const out = (stdout: string, exitCode = 0) => ({
    value: { exitCode, stdout, stderr: "", isStdoutTruncated: false, isStderrTruncated: false },
  });
  let versions = 0;
  const held = (key: string) => {
    if (w.isStoreBroken) {
      throw new Error("the store is locked");
    }
    return w.store.get(key) ?? { value: undefined, version: 0 };
  };
  mock.env(on, { HOME });
  on("session.cwd", () => ({ value: w.cwd }));
  on("session.id", () => ({ value: ME }));
  on("process.run", async (_, e) => {
    if (e.argv[0] === "gh") {
      w.gh.push([...e.argv]);
      await w.gate;
      if (e.argv[1] === "repo") {
        return w.items === undefined ? out("", 4) : out(JSON.stringify({ name: "Widget", owner: { login: "Acme" } }));
      }
      return e.argv[2] === "list"
        ? out(JSON.stringify({ projects: w.hasProject ? [{ title: "Widget", closed: false, number: 7 }] : [] }))
        : out(w.items ?? "", w.items === undefined ? 4 : 0);
    }
    if (e.argv.some((one) => w.broken.includes(one))) {
      throw new Error("git timed out");
    }
    if (e.argv.includes("--show-toplevel")) {
      w.toplevels++;
      return out(`${w.cwd}\n`);
    }
    const root = (e.init?.cwd ?? w.cwd) === OTHER ? OTHER : MAIN;
    return e.argv.includes("--git-common-dir") ? out(`${root}/.git\n`) : out("", 1);
  });
  on("store.get", (_, e) => ({ value: held(e.key).value, version: held(e.key).version }) as never);
  on("store.set", (_, e) => {
    const { version } = held(e.key);
    if (e.ifVersion !== undefined && e.ifVersion !== version) {
      return { value: { isSet: false, version } };
    }
    w.store.set(e.key, { value: JSON.parse(JSON.stringify(e.value)), version: ++versions });
    return { value: { isSet: true, version: versions } };
  });
  on("store.keys", () => ({ value: [...w.store.keys()] }));
  on("fs.stat", (_, e) => {
    if (Object.keys(w.files).some((one) => one.startsWith(`${e.path}/`))) {
      return { value: { kind: "dir", size: 0, mtimeMs: 0, isLink: false } };
    }
    const text = w.files[e.path];
    if (text === undefined) {
      throw new Error("ENOENT");
    }
    const mtimeMs = [...text].reduce((sum, one) => (sum * 31 + one.charCodeAt(0)) % 1e9, 1);
    return { value: { kind: "file", size: text.length, mtimeMs, isLink: false } };
  });
  on("fs.read", (_, e) => {
    if (w.broken.includes(e.path)) {
      throw new Error("fs.read failed: EIO");
    }
    const text = w.files[e.path];
    if (text === undefined) {
      throw new Error("ENOENT");
    }
    return { value: text };
  });
  on("fs.exists", (_, e) => ({ value: w.files[e.path] !== undefined || w.broken.includes(e.path) }));
  on("fs.list", () => ({ value: [] }));
  on("agent.list", () => ({ value: [] }));
  on("ui.open", () => {
    w.opened++;
    return { value: { isPlaced: true } };
  });
  on("ui.close", () => {
    w.closed++;
    return { value: undefined as never };
  });
  on("ui.copy", (_, e) => {
    w.copies.push(e.text);
    return { value: { isCopied: true } };
  });
  on("ui.toast", () => ({ value: undefined as never }));
  on("ui.status", () => ({ value: undefined as never }));
  on("command.register", () => ({ value: undefined as never }));
  on("session.start", () => ({ cwd: MAIN }));
  on("session.end", () => ({ sessionId: ME }));
  on("prompt.submit", (_, e) => e);
  on("state.get", async (_, e, next) => {
    const gate = e.key === "monitorBacklogView" ? w.listGate : undefined;
    if (gate !== undefined) {
      w.listGate = undefined;
    }
    const held = await next(e);
    await gate;
    return held;
  });
  on("state.set", async (_, e, next) => {
    const gate = e.key === "monitorBacklogView" ? w.listWrite : undefined;
    if (gate !== undefined) {
      w.listWrite = undefined;
      const deny = await gate;
      if (typeof deny === "string") {
        return { deny } as never;
      }
    }
    return next(e);
  });
  on("tool.call", async (_, e) => {
    if (e.tool === "AskUserQuestion") {
      await w.answer;
    }
    return { result: "ok" } as never;
  });

  return w;
}

const begin = ($: Engine) => $.session.start({ cwd: MAIN, surface: "terminal", isInteractive: true });
const pane = ($: Engine, surface: Surface = "terminal") =>
  $.ui.mount(
    {
      plugin: "vwf",
      surface,
      component: "Pane",
      requestId: "vwf-monitor",
      props: {
        title: "vwf:execute",
        isFocused: false,
        bodyColumns: 140,
        placement: "dock",
        scroll: { offset: 0, bodyRows: 40 },
        view: {},
      },
    } as Parameters<typeof $.ui.mount>[0],
  );
type Pane = Awaited<ReturnType<typeof pane>>;
const band = ($: Engine, surface: Surface, bodyColumns: number) =>
  $.ui.mount(
    {
      plugin: "vwf",
      surface,
      component: "AbovePrompt",
      props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns, scroll: { offset: 0, bodyRows: 10 } },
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
const clear = ($: Engine) => $.session.end({ reason: "clear", sessionId: ME } as Parameters<typeof $.session.end>[0]);
const skill = ($: Engine, args: string) =>
  $.tool.call({ tool: "Skill", skill: "vwf:execute", args } as unknown as Parameters<typeof $.tool.call>[0]);
/**
 * What a close of the pane leaves of an open list. The test kit has no call
 * that closes a pane as the person does, so this runs the hook that the module
 * registers for a close, over a state of its own.
 */
const listAfterClose = async (kind: PaneCloseInput["origin"]["kind"]) => {
  type Hook = ($: unknown, e: PaneCloseInput, next: () => Promise<void>) => Promise<unknown>;
  const hooks: Hook[] = [];
  const collect = (event: string, ...rest: unknown[]) => {
    if (event === "ui.close") {
      hooks.push(rest.at(-1) as Hook);
    }
  };
  register(collect as unknown as On, {} as never);
  expect(hooks.length).toBe(1);
  const state = new Map<string, unknown>([["monitorBacklogView", {}]]);
  const engine = {
    state: {
      get: async ({ key }: { key: string }) => ({ value: state.get(key), version: 1 }),
      set: async ({ key }: { key: string }, value: unknown) => {
        state.set(key, value);
        return { isSet: true, version: 1 };
      },
    },
    ui: { status: () => undefined },
  };
  await hooks[0]!(engine, { id: "vwf-monitor", origin: { kind } }, async () => {});

  return state.get("monitorBacklogView");
};
const ask = ($: Engine) => $.tool.call({ tool: "AskUserQuestion" } as never);
const has = async (ui: Pane, text: string | RegExp) => (await ui.find({ type: "Text", text })) !== undefined;
/** The text of the open item: a Text of its box; undefined when no item is open. */
const openText = async (ui: Pane) => {
  const box = await ui.find({ key: "item-open" });

  return (box?.children[0] as { children: string[] } | undefined)?.children.join("");
};
const isListOpen = async (ui: Pane) => (await ui.find({ key: "backlog-list" })) !== undefined;
const COUNTS = /^Backlog P0 1 · P1 0 · P2 0 · none 1$/;

function gated() {
  let open = () => {};
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });

  return { gate, open };
}

test("D2: the row has the counts in each role, but not where it is narrow", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  const roles = [
    { extra: {}, width: 80, isAlone: true },
    { extra: PLAN_ROLE, width: 120, isAlone: false },
    { extra: PARENT_ROLE, width: 120, isAlone: false },
  ];
  for (const { extra, width, isAlone } of roles) {
    w.files = files(extra);
    await clock.advance(5500);
    for (const surface of SURFACES) {
      const wide = await band($, surface, width);
      expect(await wide.find({ key: "backlog", text: COUNTS })).toBeDefined();
      const look = async (text: RegExp) => (await wide.find({ type: "Text", text }))?.props;
      expect(await look(/^P0 1$/)).toMatchObject({ color: "#d9534f" });
      expect(await look(/^P1 0$/)).toMatchObject({ dimColor: true });
      expect(await look(/^none 1$/)).toMatchObject({ color: "#8a8f98" });
      expect(await wide.find({ key: "vwf-chip" })).toBeDefined();
      await wide.unmount();
      const narrow = await band($, surface, width - 1);
      expect(await narrow.find({ key: "backlog" })).toBe(undefined);
      expect(await narrow.find({ key: "vwf-chip" })).toBeDefined();
      expect((await narrow.find({ type: "Text", text: /running|Wave 1/ })) === undefined).toBe(isAlone);
      await narrow.unmount();
    }
  }
});

test(
  "D2: the button of the role none opens what /vwf-monitor opens, and `+` marks an incomplete read",
  async ($, on) => {
    const clock = mock.clock(on, { now: NOW });
    world(on, { items: output(ITEMS, 501) });
    await begin($);
    await clock.settle();
    const row = await band($, "desktop", 100);
    expect(await row.find({ key: "backlog", text: /^Backlog P0 1\+ · P1 0\+ · P2 0\+ · none 1\+$/ })).toBeDefined();
    await row.press({ key: "vwf-chip" });
    await row.unmount();
    const ui = await pane($);
    expect(await has(ui, /^Plans$/)).toBe(true);
    await ui.press({ key: "backlog" });
    expect(await has(ui, /^More items are on GitHub\.$/)).toBe(true);
    await ui.unmount();
  },
);

test("Home has the plans and the backlog items that wait, also with no plan index, on each surface", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  const id = ITEMS[0]!.id;
  for (const surface of SURFACES) {
    for (const hasIndex of [true, false]) {
      w.files = files();
      if (!hasIndex) {
        delete w.files[`${MAIN}/docs/plans/index.json`];
      }
      const row = await band($, surface, 200);
      await row.press({ key: "vwf-chip" });
      await row.unmount();
      const ui = await pane($, surface);
      expect(await has(ui, /^Plans$/)).toBe(true);
      expect(await has(ui, /^No plan is open\.$/)).toBe(!hasIndex);
      expect(await ui.find({ key: "backlog-inline" })).toBeDefined();
      // The planned items are not there; those below P1 are one line, that opens the whole list.
      const rows = (await ui.findAll({ type: "Box" })).filter((one) => one.key?.startsWith("row-"));
      expect(rows.map((one) => one.key)).toEqual(["row-i2"]);
      expect(await ui.find({ key: "backlog-rest", text: /1 more item: no priority/ })).toBeDefined();
      await ui.press({ key: "backlog-rest" });
      expect(await isListOpen(ui)).toBe(true);
      expect(await ui.find({ key: "row-i1" })).toBeDefined();
      await ui.press({ key: "backlog-back" });
      // An item opens in its place: the list does not go over the plans.
      await ui.press({ key: `item-${id}` });
      expect(await openText(ui)).toBeDefined();
      expect(await has(ui, /^Plans$/)).toBe(true);
      expect(await isListOpen(ui)).toBe(false);
      await ui.press({ key: `item-${id}` });
      expect(await openText(ui)).toBe(undefined);
      // The pane does not close by itself.
      w.closed = 0;
      await clock.advance(11_000);
      expect(w.closed).toBe(0);
      await monitor($, "close");
      await ui.unmount();
    }
  }
});

test("an open item of Home does not keep a closing message on screen", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  await monitor($);
  const ui = await pane($);
  await ui.press({ key: `item-${ITEMS[0]!.id}` });
  w.files = { ...files(), [`${MAIN}/docs/plans/index.md`]: "## Plans\n" };
  await clock.advance(3500);
  expect(await has(ui, /old plan format/)).toBe(true);
  await clock.advance(10_500);
  expect(w.closed).toBe(1);
  await ui.unmount();
});

test("D2, D3: with no good read the row has the button and no counts, and the pane says so", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const { gate, open } = gated();
  // session.start does not wait for GitHub.
  world(on, { items: undefined, gate });
  await begin($);
  await clock.settle();
  const row = await band($, "terminal", 200);
  const ui = await pane($);
  expect(await has(ui, /^Backlog: reading…$/)).toBe(true);
  expect(await ui.find({ key: "backlog" })).toBeDefined();
  await ui.press({ key: "backlog" });
  expect(await has(ui, /^reading…$/)).toBe(true);
  expect(await has(ui, /^Reading the backlog…$/)).toBe(true);
  open();
  await clock.settle();
  // A failure with no items: only its sentence.
  expect(await has(ui, /^not read yet$/)).toBe(true);
  expect(await has(ui, /^gh is not logged in to github\.com\. Run gh auth login\.$/)).toBe(true);
  for (const text of [/^These are/, /^Reading the backlog/, /^The backlog is empty/, /^Backlog /]) {
    expect(await has(ui, text)).toBe(false);
  }
  await ui.press({ key: "backlog-back" });
  expect(await has(ui, /^Backlog: not read$/)).toBe(true);
  expect(await row.find({ key: "backlog" })).toBe(undefined);
  expect(await row.find({ key: "vwf-chip" })).toBeDefined();
  await row.unmount();
  await ui.unmount();
});

test("D3, D5: a repo with no project, and one that is not on github.com, show only the button", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { hasProject: false });
  await begin($);
  await clock.settle();
  expect(w.gh.length).toBe(2);
  const ui = await pane($);
  const row = await band($, "terminal", 200);
  const isBare = async () => {
    expect(await ui.find({ key: "backlog-line" })).toBe(undefined);
    expect(await row.find({ key: "backlog" })).toBe(undefined);
    expect(await row.find({ key: "vwf-chip" })).toBeDefined();
  };
  await isBare();
  w.files[`${MAIN}/.git/config`] = CONFIG.replace("github.com", "gitlab.com");
  await clock.advance(11 * MINUTE);
  expect(w.gh.length).toBe(2);
  await isBare();
  await row.unmount();
  await ui.unmount();
});

test("D14: in the role none, Monitor keeps the wait for a named plan, as /vwf-monitor does", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  await execute($, `docs/plans/${PLAN}`);
  const ui = await pane($);
  const row = await band($, "terminal", 200);
  const waits = async () => {
    expect(await ui.find({ key: "unit-U1" })).toBeDefined();
    expect(await has(ui, /claim in progress/)).toBe(true);
    expect(await has(ui, /^Plans$/)).toBe(false);
  };
  await waits();
  const opens = [
    () => monitor($),
    () => row.press({ key: "vwf-chip" }),
    // Also over the list, and after the person closed the pane.
    async () => {
      await ui.press({ key: "backlog" });
      await row.press({ key: "vwf-chip" });
    },
    async () => {
      await monitor($, "close");
      await row.press({ key: "vwf-chip" });
    },
  ];
  for (const open of opens) {
    w.opened = 0;
    await open();
    expect(w.opened).toBe(1);
    await waits();
  }
  // The claim still comes.
  Object.assign(w.files, PLAN_ROLE, { [`${CACHE}/${PLAN}.jsonl`]: log((await clock.now() - NOW) / MINUTE) });
  await clock.advance(6000);
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  expect(await has(ui, /claim in progress/)).toBe(false);
  await row.unmount();
  await ui.unmount();
});

test("D3: the summary shows in each view of the pane, on each surface", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  for (const surface of SURFACES) {
    w.files = files();
    const ui = await pane($, surface);
    const shows = async (text: RegExp) => {
      expect(await has(ui, text)).toBe(true);
      expect(await has(ui, COUNTS)).toBe(true);
      expect(await ui.find({ key: "backlog-line" })).toBeDefined();
      expect((await ui.find({ key: "backlog" }))?.props.hotkey).toBe(surface === "terminal" ? "b" : undefined);
      await ui.press({ key: "backlog" });
      expect(await isListOpen(ui)).toBe(true);
      expect(await has(ui, text)).toBe(false);
      await ui.press({ key: "backlog-back" });
      expect(await has(ui, text)).toBe(true);
    };
    if (surface === "terminal") {
      await shows(/^No plan is open/);
    }
    await monitor($);
    await shows(/^Plans$/);
    await monitor($, PLAN);
    await shows(/^Alpha/);
    await monitor($, "no-such");
    await shows(/^No plan named no-such/);
    // The run of this parent ends: its graph is frozen.
    w.files = files(PARENT_ROLE);
    await execute($, "all");
    w.files = files({ [`${CACHE}/all.json`]: JSON.stringify({ ...JSON.parse(ALL), ended: at(0) }) });
    await clock.advance(5500);
    await shows(/^The run ended/);
    w.files = files(OLD_FORMAT);
    await monitor($);
    await shows(/^This repo is on the old plan format/);
    await ui.unmount();
  }
});

const FAR = `${MAIN}/.worktrees/a-very-long-name-of-a-branch-that-takes-most-of-the-row`;
const farFiles = (extra: Record<string, string> = {}) =>
  files({
    [`${MAIN}/.git/worktrees/far/HEAD`]: "ref: refs/heads/far\n",
    [`${MAIN}/.git/worktrees/far/commondir`]: "../..\n",
    [`${FAR}/.git`]: `gitdir: ${MAIN}/.git/worktrees/far\n`,
    ...extra,
  });

test("D2: the row leaves the counts out where they have no room beside the blocks", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { cwd: FAR, files: farFiles() });
  await begin($);
  await clock.settle();
  for (const { extra, from } of [
    { extra: {}, from: 80 },
    { extra: PLAN_ROLE, from: 120 },
    { extra: PARENT_ROLE, from: 120 },
  ]) {
    w.files = farFiles(extra);
    await clock.advance(5500);
    for (const surface of SURFACES) {
      let least = 0;
      for (let width = from; width <= 200 && least === 0; width++) {
        const row = await band($, surface, width);
        const shown = await row.find({ key: "backlog" });
        expect(await row.find({ key: "vwf-chip" })).toBeDefined();
        if (shown !== undefined) {
          least = width;
          expect(shown.text).toMatch(COUNTS);
          // The terminal has the exact cells; elsewhere a cut ends in an ellipsis.
          expect(shown.props.flexShrink).toBe(surface === "terminal" ? 0 : 1);
          expect((await row.find({ type: "Text", text: COUNTS }))?.props.wrap).toBe("truncate");
          const text = (await row.findAll({ type: "Box" }))[0]!.text;
          expect(width).toBeGreaterThan([...text].length);
          if (surface === "terminal" && from === 80) {
            // Two gaps, the brackets of the button, and the tree glyph that takes two cells.
            expect(width).toBe([...text].length + 2 + 4 + 1);
          }
        }
        await row.unmount();
      }
      expect(least).toBeGreaterThan(from);
    }
  }
});

test("D8: a git call or a read that fails keeps the counts, the summary and the open list", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  const ui = await pane($);
  const row = await band($, "terminal", 200);
  // An opening of the pane forgets the base repo, so that each call below is made again.
  for (const broken of ["--git-common-dir", "--show-toplevel", `${MAIN}/.git/config`, `${MAIN}/.config/vwf.yaml`]) {
    w.broken = [];
    await monitor($);
    await ui.press({ key: "backlog" });
    await ui.press({ key: "item-i2" });
    w.broken = [broken];
    await clock.advance(31_000);
    expect(await isListOpen(ui), broken).toBe(true);
    expect(await openText(ui), broken).toBe("First line\nSecond line");
    expect(await row.find({ key: "backlog", text: COUNTS }), broken).toBeDefined();
    await monitor($);
    await clock.advance(31_000);
    expect(await ui.find({ key: "backlog-line", text: /Backlog P0 1/ }), broken).toBeDefined();
    // The list opens during the failure too.
    await ui.press({ key: "backlog" });
    expect(await ui.find({ key: "row-i2" }), broken).toBeDefined();
  }
  // It is over: a real change of the repo counts again.
  w.broken = [];
  w.files[`${MAIN}/.git/config`] = "";
  await clock.advance(6000);
  expect(await isListOpen(ui)).toBe(false);
  expect(await row.find({ key: "backlog" })).toBe(undefined);
  await row.unmount();
  await ui.unmount();
});

const OTHER = "/other";
/** Another repo, with a config file that is there. */
const otherFiles = () =>
  files({
    [`${OTHER}/.git/config`]: CONFIG.replace("Widget", "Other"),
    [`${OTHER}/.config/vwf.yaml`]: "",
  });

test("D3: a config file that can never be read does not hold the counts back", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { broken: [`${MAIN}/.config/vwf.yaml`] });
  await begin($);
  await clock.settle();
  const row = await band($, "terminal", 200);
  expect(await row.find({ key: "backlog" })).toBe(undefined);
  await clock.advance(31_000);
  expect(await row.find({ key: "backlog", text: COUNTS })).toBeDefined();
  // The base is known now: the row runs no git for it again.
  const before = w.toplevels;
  await clock.advance(20_000);
  expect(w.toplevels).toBe(before);
  await row.unmount();
});

test(
  "D9: a move to a repo with a file that can never be read closes the list, a short failure does not",
  async ($, on) => {
    const clock = mock.clock(on, { now: NOW });
    const w = world(on, { files: otherFiles() });
    await begin($);
    await clock.settle();
    const ui = await pane($);
    await monitor($);
    await ui.press({ key: "backlog" });
    w.broken = [`${OTHER}/.config/vwf.yaml`];
    w.cwd = OTHER;
    await clock.advance(6000);
    expect(await isListOpen(ui)).toBe(true);
    // Back in the first repo, and here again: the looks count from the start.
    w.cwd = MAIN;
    await clock.advance(6000);
    w.cwd = OTHER;
    await clock.advance(6000);
    expect(await isListOpen(ui)).toBe(true);
    await clock.advance(15_000);
    expect(await isListOpen(ui)).toBe(false);
    await ui.unmount();
  },
);

const BASE_CONFIG = `${MAIN}/.config/vwf.yaml`;
/** A member with no backlog of its own, whose base repo has the backlog and the plan of the session. */
const memberFiles = () =>
  files({
    ...PLAN_ROLE,
    [BASE_CONFIG]: "",
    [`${OTHER}/.git/HEAD`]: "ref: refs/heads/main\n",
    [`${OTHER}/.git/config`]: "",
    [`${OTHER}/.config/bootstrap/repo.toml`]: "[home]\nfolder = \"../repo\"\n",
  });

test("D5, D8: a member gets its base repo back when the config file of that can be read again", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { cwd: OTHER, files: memberFiles() });
  await begin($);
  await clock.settle();
  const row = await band($, "terminal", 200);
  const hasBase = async () =>
    (await row.find({ key: "backlog", text: COUNTS })) !== undefined
    && (await row.find({ type: "Text", text: /^alpha$/i })) !== undefined;
  expect(await hasBase()).toBe(true);
  // A start looks again; then the file cannot be read for longer than the first looks and one expiry.
  // Each wait for the return ends before the timer of the backlog, which is slower.
  for (const { seconds, back } of [{ seconds: 35, back: 43 }, { seconds: 120, back: 27 }]) {
    w.broken = [BASE_CONFIG];
    await monitor($);
    await clock.advance(seconds * 1000);
    expect(await hasBase(), `${seconds}`).toBe(false);
    w.broken = [];
    await clock.advance(back * 1000);
    expect(await hasBase(), `${seconds}`).toBe(true);
    // A look with no failure holds: no git runs for the base again.
    const before = w.toplevels;
    await clock.advance(70_000);
    expect(w.toplevels, `${seconds}`).toBe(before);
  }
  await row.unmount();
});

test("D8: a start counts the failed reads of a config file from the beginning", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { cwd: OTHER, files: memberFiles() });
  await begin($);
  await clock.settle();
  const ui = await pane($);
  // The row looks often enough to give up on the file before the backlog looks again.
  w.broken = [BASE_CONFIG];
  await monitor($);
  await clock.advance(16_000);
  w.broken = [];
  await clock.settle();
  // One short failure after the next start is no file that can never be read.
  w.broken = [BASE_CONFIG];
  await monitor($);
  await ui.press({ key: "backlog" });
  await clock.settle();
  expect(await isListOpen(ui)).toBe(true);
  w.broken = [];
  await clock.advance(31_000);
  expect(await isListOpen(ui)).toBe(true);
  expect(await ui.find({ key: "backlog-head", text: /Backlog P0 1/ })).toBeDefined();
  await ui.unmount();
});

test("D9: a start gives a member its base repo back before the list opens", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { cwd: OTHER, files: memberFiles() });
  await begin($);
  await clock.settle();
  const ui = await pane($);
  w.broken = [BASE_CONFIG];
  await monitor($);
  await clock.advance(35_000);
  expect(await ui.find({ key: "backlog-line" })).toBe(undefined);
  w.broken = [];
  await monitor($);
  await clock.settle();
  await ui.press({ key: "backlog" });
  await clock.advance(31_000);
  expect(await isListOpen(ui)).toBe(true);
  await ui.unmount();
});

test("G2: a start while the config file cannot be read does not hold the base repo back after it", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { cwd: OTHER, files: memberFiles() });
  await begin($);
  await clock.settle();
  const row = await band($, "terminal", 200);
  w.broken = [BASE_CONFIG];
  await monitor($);
  await clock.advance(35_000);
  expect(await row.find({ key: "backlog", text: COUNTS })).toBe(undefined);
  // This start forgets the base that the failed looks gave, but the backlog is still of that one.
  await monitor($);
  await clock.advance(1000);
  w.broken = [];
  // The timer of the backlog is slower than this.
  await clock.advance(8000);
  expect(await row.find({ key: "backlog", text: COUNTS })).toBeDefined();
  await row.unmount();
});

test("D4: the list has its groups, its lines, and the text and the command of one open item", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  for (const surface of SURFACES) {
    const ui = await pane($, surface);
    await monitor($);
    await ui.press({ key: "backlog" });
    expect(await ui.find({ key: "backlog-head", text: /Backlog P0 1/ })).toBeDefined();
    expect(await has(ui, /^read 0m ago$/)).toBe(true);
    expect((await ui.findAll({ key: "section-P0" })).length).toBe(1);
    expect(await ui.find({ key: "section-P2" })).toBe(undefined);
    expect(await ui.find({ key: "section-No priority", text: /No id here/ })).toBeDefined();
    // By the number of the id, and with no Done item.
    const lines = (await ui.findAll({ type: "Box" })).filter((one) => one.key?.startsWith("row-"));
    expect(lines.map((one) => one.key)).toEqual(["row-i1", "row-i2", "row-i3", "row-i4"]);
    expect(lines[0]?.text).toMatch(/^▸ B01 First.*planned$/);
    expect(lines[1]?.text).toMatch(/^▸ B02 Second.*CI$/);
    expect(lines[2]?.text).toMatch(/partially done, planned$/);
    await ui.press({ key: "item-i2" });
    expect(await openText(ui)).toBe("First line\nSecond line");
    await ui.press({ key: "copy-command" });
    expect(w.copies.pop()).toBe("/vwf:change-plan B02 Second");
    // One item is open at a time. One that is planned, and one with no id, have no command.
    await ui.press({ key: "item-i1" });
    expect((await ui.findAll({ key: "item-open" })).length).toBe(1);
    expect(await openText(ui)).toBe("This item has no text.");
    expect(await ui.find({ key: "copy-command" })).toBe(undefined);
    await ui.press({ key: "item-i4" });
    expect(await ui.find({ key: "copy-command" })).toBe(undefined);
    await ui.press({ key: "item-i4" });
    expect(await openText(ui)).toBe(undefined);
    await ui.unmount();
  }
});

test("D4, D8: a new read keeps the open item, closes one that is gone, and can find no item", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  const ui = await pane($);
  await monitor($);
  await ui.press({ key: "backlog" });
  await ui.press({ key: "item-i2" });
  expect(w.gh.length).toBe(3);
  // A try is less than 10 seconds old: Refresh does nothing.
  await ui.press({ key: "backlog-refresh" });
  expect(w.gh.length).toBe(3);
  await clock.advance(11_000);
  w.items = output([{ ...ITEMS[0]!, title: "B02 — New title", body: "New text" }]);
  await ui.press({ key: "backlog-refresh" });
  expect(w.gh.length).toBe(6);
  expect(await ui.find({ key: "row-i2", text: /New title/ })).toBeDefined();
  expect(await openText(ui)).toBe("New text");
  await clock.advance(2 * MINUTE);
  expect(await has(ui, /^read 2m ago$/)).toBe(true);
  w.items = output([]);
  await ui.press({ key: "backlog-refresh" });
  expect(await openText(ui)).toBe(undefined);
  expect(await has(ui, /^The backlog is empty\.$/)).toBe(true);
  // The open of a list with an old try reads again, and shows the copy meanwhile.
  await ui.press({ key: "backlog-back" });
  await clock.advance(2 * MINUTE);
  w.items = output(ITEMS);
  const { gate, open } = gated();
  w.gate = gate;
  const opened = ui.press({ key: "backlog" });
  await clock.settle();
  expect(await has(ui, /^reading…$/)).toBe(true);
  expect(await has(ui, /^The backlog is empty/)).toBe(true);
  open();
  await opened;
  expect(await ui.find({ key: "row-i2" })).toBeDefined();
  await ui.unmount();
});

test("D8: a failure keeps the items, the counts and the time of the last good read", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  w.items = undefined;
  await clock.advance(11 * MINUTE);
  const row = await band($, "terminal", 200);
  expect(await row.find({ key: "backlog", text: COUNTS })).toBeDefined();
  await row.unmount();
  const ui = await pane($);
  await monitor($);
  await ui.press({ key: "backlog" });
  expect(await has(ui, /^read 11m ago$/)).toBe(true);
  expect(await has(ui, /^gh is not logged in/)).toBe(true);
  expect(await has(ui, /^These are the last items that were read\.$/)).toBe(true);
  expect(await ui.find({ key: "row-i2" })).toBeDefined();
  await ui.unmount();
});

test(
  "D9: Back, Close, a command, Monitor, a start and a /clear close the list; the view below does not",
  async ($, on) => {
    const clock = mock.clock(on, { now: NOW });
    const w = world(on);
    await begin($);
    await clock.settle();
    const ui = await pane($);
    const row = await band($, "terminal", 200);
    const ends: [string, () => unknown][] = [
      ["Back", () => ui.press({ key: "backlog-back" })],
      ["Close", () => ui.press({ key: "close" })],
      ["/vwf-monitor", () => monitor($)],
      ["/vwf-monitor with a plan", () => monitor($, PLAN)],
      ["/vwf-monitor close", () => monitor($, "close")],
      ["Monitor", () => row.press({ key: "vwf-chip" })],
      ["/vwf:execute", () => execute($, "all")],
      ["/clear", () => clear($)],
    ];
    for (const [name, end] of ends) {
      await monitor($);
      await ui.press({ key: "backlog" });
      expect(await isListOpen(ui), name).toBe(true);
      await end();
      expect(await isListOpen(ui), name).toBe(false);
    }
    // The claim of next changes the view below the list.
    await execute($, "next");
    await ui.press({ key: "backlog" });
    Object.assign(w.files, PLAN_ROLE, { [`${CACHE}/${PLAN}.jsonl`]: log((await clock.now() - NOW) / MINUTE) });
    await clock.advance(6000);
    expect(await isListOpen(ui)).toBe(true);
    await ui.press({ key: "backlog-back" });
    expect(await ui.find({ key: "unit-U1" })).toBeDefined();
    // Another repo, and then none.
    await ui.press({ key: "backlog" });
    w.files[`${MAIN}/.git/config`] = CONFIG.replace("Widget", "Other");
    await clock.advance(6000);
    expect(await isListOpen(ui)).toBe(false);
    await ui.press({ key: "backlog" });
    w.files[`${MAIN}/.git/config`] = "";
    await clock.advance(6000);
    expect(await isListOpen(ui)).toBe(false);
    expect(await ui.find({ key: "backlog-line" })).toBe(undefined);
    await row.unmount();
    await ui.unmount();
  },
);

test("D9: Esc closes the list, and a close that is not the person's keeps it", async () => {
  // Esc and the close mark raise ui.close with the origin person.
  expect(await listAfterClose("person")).toBe(null);
  expect(await listAfterClose("plugin")).toEqual({});
  expect(await listAfterClose("unload")).toEqual({});
});

test(
  "D9: the pane stays while the list is over a closing message, whose 10 seconds then start again",
  async ($, on) => {
    const clock = mock.clock(on, { now: NOW });
    const w = world(on, { files: files(OLD_FORMAT) });
    await begin($);
    await clock.settle();
    const ui = await pane($);
    await monitor($);
    await clock.advance(6000);
    await ui.press({ key: "backlog" });
    await clock.advance(20_000);
    expect(w.closed).toBe(0);
    await ui.press({ key: "backlog-back" });
    expect(await has(ui, /^This repo is on the old plan format/)).toBe(true);
    await clock.advance(9000);
    expect(w.closed).toBe(0);
    await clock.advance(1500);
    expect(w.closed).toBe(1);
    await ui.unmount();
  },
);

test("D9: the list that opens as the closing message ends keeps the pane", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { files: files(OLD_FORMAT) });
  await begin($);
  await clock.settle();
  const ui = await pane($);
  // The end of the 10 seconds is then not at a tick of the 5 seconds, which reads the list too.
  await clock.advance(1000);
  await monitor($);
  await clock.advance(9500);
  const { gate, open } = gated();
  w.listGate = gate;
  // The 10 seconds end, and the read of the list goes on while the person presses.
  await clock.advance(1000);
  expect(w.listGate).toBe(undefined);
  await ui.press({ key: "backlog" });
  open();
  await clock.settle();
  expect(w.closed).toBe(0);
  expect(await isListOpen(ui)).toBe(true);
  // Its 10 seconds start again.
  await ui.press({ key: "backlog-back" });
  await clock.advance(10_500);
  expect(w.closed).toBe(1);
  await ui.unmount();
});

test("D9: a closing message that ends during the write of the list keeps the pane", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { files: files(OLD_FORMAT) });
  await begin($);
  await clock.settle();
  const ui = await pane($);
  await clock.advance(1000);
  await monitor($);
  await clock.advance(9500);
  const { gate, open } = gated();
  w.listWrite = gate;
  const pressed = ui.press({ key: "backlog" });
  await clock.settle();
  expect(w.listWrite).toBe(undefined);
  await clock.advance(1000);
  expect(w.closed).toBe(0);
  open();
  await pressed;
  await clock.settle();
  expect(await isListOpen(ui)).toBe(true);
  await clock.advance(20_000);
  expect(w.closed).toBe(0);
  await ui.press({ key: "backlog-back" });
  await clock.advance(10_500);
  expect(w.closed).toBe(1);
  await ui.unmount();
});

test("D9: a list that cannot open leaves the closing message its 10 seconds", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on, { files: files(OLD_FORMAT) });
  await begin($);
  await clock.settle();
  const ui = await pane($);
  await monitor($);
  await clock.advance(5000);
  w.listWrite = Promise.resolve("the state is locked");
  await ui.press({ key: "backlog" }).catch(() => undefined);
  await clock.settle();
  expect(await isListOpen(ui)).toBe(false);
  await clock.advance(9000);
  expect(w.closed).toBe(0);
  await clock.advance(1500);
  expect(w.closed).toBe(1);
  await ui.unmount();
});

test("D9: a new start by the Skill tool closes the list, also when the earlier plan is claimed", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  const ui = await pane($);
  await execute($, "next");
  await ui.press({ key: "backlog" });
  // The same start, seen twice.
  await skill($, "next");
  expect(await isListOpen(ui)).toBe(true);
  // Its plan is claimed, so the next start is one of its own.
  Object.assign(w.files, PLAN_ROLE, { [`${CACHE}/${PLAN}.jsonl`]: log((await clock.now() - NOW) / MINUTE) });
  await clock.advance(6000);
  expect(await isListOpen(ui)).toBe(true);
  w.opened = 0;
  await skill($, "next");
  expect(await isListOpen(ui)).toBe(false);
  // The branch that waits for a new claim opens no pane now.
  expect(w.opened).toBe(0);
  expect(await ui.find({ key: "unit-U1" })).toBeDefined();
  await ui.unmount();
});

test("D9: a question closes the pane in each state, and the list is there after the answer", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  await begin($);
  await clock.settle();
  const states: (() => unknown)[] = [() => {}, () => monitor($), () => {
    w.files = files(OLD_FORMAT);
    return monitor($);
  }];
  for (const state of states) {
    const ui = await pane($);
    await state();
    await ui.press({ key: "backlog" });
    await ui.unmount();
    Object.assign(w, { opened: 0, closed: 0 });
    const { gate, open } = gated();
    w.answer = gate;
    const question = ask($);
    await clock.settle();
    expect([w.closed, w.opened]).toEqual([1, 0]);
    await clock.advance(15_000);
    open();
    await question;
    await clock.settle();
    expect([w.closed, w.opened]).toEqual([1, 1]);
    const again = await pane($);
    expect(await isListOpen(again)).toBe(true);
    await again.press({ key: "backlog-back" });
    await again.unmount();
  }
});

test("D7: two sessions with one store give one read, and the store can fail", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const w = world(on);
  const { gate, open } = gated();
  w.gate = gate;
  await begin($);
  await clock.settle();
  expect(w.gh.length).toBe(1);
  // The other session has the same store, and finds the claim of this one.
  let others = 0;
  const seen = new Map();
  const other = () =>
    readBacklog({ owner: "acme", name: "widget" }, "timer", seen, {
      run: async () => {
        others++;
        throw new Error("no gh");
      },
      store: {
        get: async (key) => w.store.get(key) ?? { value: undefined, version: 0 },
        set: async () => ({ isSet: false, version: 0 }),
        delete: async () => undefined,
        keys: async () => [...w.store.keys()],
      },
      now: () => clock.now(),
    });
  expect((await other())?.isClaim).toBe(true);
  open();
  await clock.settle();
  expect((await other())?.items.length).toBe(4);
  expect(others).toBe(0);
  expect([...w.store.keys()]).toEqual([KEY]);
  // This session looks each 30 seconds, and reads when the try is 10 minutes old.
  await clock.advance(9 * MINUTE);
  expect(w.gh.length).toBe(3);
  await clock.advance(MINUTE + 31_000);
  expect(w.gh.length).toBe(6);
  w.isStoreBroken = true;
  await clock.advance(9 * MINUTE);
  expect(w.gh.length).toBe(6);
  await clock.advance(2 * MINUTE);
  expect(w.gh.length).toBe(9);
  const row = await band($, "terminal", 200);
  expect(await row.find({ key: "backlog", text: COUNTS })).toBeDefined();
  await row.unmount();
});

test("D9: the longest list and the longest text fit in one tree, on each surface", async ($, on) => {
  const clock = mock.clock(on, { now: NOW });
  const items = Array.from({ length: 230 }, (_, i) => ({
    id: `PVTI_lADOB${String(i).padStart(24, "0")}`,
    title: `B${1000 + i} — ${"t".repeat(256)}`,
    status: "Partially done",
    priority: "P2",
    group: "g".repeat(60),
    body: `Planned in: x\n${"b".repeat(12_000)}`,
  }));
  world(on, { items: output(items) });
  await begin($);
  await clock.settle();
  for (const surface of SURFACES) {
    const ui = await pane($, surface);
    await monitor($);
    await ui.press({ key: "backlog" });
    await ui.press({ key: `item-${items[0]!.id}` });
    const text = (await openText(ui)) ?? "";
    expect(text.length).toBe(10_000 + "\nThe rest is on GitHub.".length);
    expect(text).toEndWith("b\nThe rest is on GitHub.");
    const rows = (await ui.findAll({ type: "Box" })).filter((one) => one.key?.startsWith("row-"));
    expect(rows.length).toBe(200);
    expect(rows[199]?.text).toContain(`▸ B1199 ${"t".repeat(94)}`);
    expect(rows[199]?.text).toMatch(/t…/);
    expect(rows[199]?.text).toMatch(/g{30}… · partially done, planned$/);
    expect(await has(ui, /^30 more items are on GitHub\.$/)).toBe(true);
    // What the engine counts: all the text of the tree.
    expect(((await ui.find({ key: "backlog-list" }))?.text ?? "").length).toBeLessThan(100_000);
    await ui.unmount();
  }
});
