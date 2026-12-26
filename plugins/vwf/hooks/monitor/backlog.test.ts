import {
  expect,
  test,
} from "claude-code/testing";

import type {
  Asker,
  BacklogIo,
  Repo,
  RunOutput,
  Seen,
} from "./backlog";
import {
  backlogOf,
  commandOf,
  copyOf,
  countsOf,
  fit,
  FORMAT,
  groupsOf,
  isDue,
  isReading,
  keyOf,
  oneLine,
  plainText,
  problemOf,
  readBacklog,
  readItems,
  readProject,
  readRepo,
  repoOf,
  shorten,
  textOf,
  wordOf,
} from "./backlog";

const REPO: Repo = { owner: "Acme", name: "Widget" };
const KEY = "backlog:acme/widget";
const START = 1_000_000_000;
const MINUTE = 60_000;
const UNREADABLE = "The backlog could not be read.";

type Entry = { id?: string; title?: string; status?: string; priority?: string; group?: string; body?: string };

/** One item as `gh project item-list` gives it. */
function entry({ id = "x", title = "B01 — one", body = "", ...rest }: Entry) {
  return { id, title, content: { type: "DraftIssue", title, body }, ...rest };
}

/** The output of `gh project item-list`. */
function output(entries: Entry[], total = entries.length): string {
  return JSON.stringify({ items: entries.map(entry), totalCount: total });
}

const itemsOf = (...entries: Entry[]) => readItems(output(entries))!.items;

type Answer = Partial<RunOutput> | "reject" | "timeout";

const REPO_VIEW = JSON.stringify({ name: "Widget", owner: { login: "Acme" } });
const PROJECTS = JSON.stringify({ projects: [{ title: "Widget", closed: false, number: 7 }] });

/** A GitHub, a store and a clock, for one or more sessions. */
function world(items = output([{ id: "a", status: "Backlog", priority: "P0" }])) {
  const values = new Map<string, { value: unknown; version: number }>();
  let versions = 0;
  const it = {
    at: START,
    calls: [] as string[][],
    inits: [] as unknown[],
    values,
    isStoreBroken: false,
    isSetBroken: false,
    /** The answer of a call; undefined for the usual one. */
    answer: (_: readonly string[]): Answer | undefined => undefined,
    /** Runs before each call of gh. */
    before: async () => {},
    put(key: string, value: unknown) {
      values.set(key, { value, version: ++versions });
    },
    copy: (key = KEY) => copyOf(values.get(key)?.value),
    io: undefined as unknown as BacklogIo,
  };
  const check = (isBroken = false) => {
    if (it.isStoreBroken || isBroken) {
      throw new Error("the store is locked");
    }
  };
  it.io = {
    home: "/home/me",
    now: () => it.at,
    run: async (argv, init) => {
      it.calls.push([...argv]);
      it.inits.push(init);
      await it.before();
      const answer = it.answer(argv);
      if (answer === "reject" || answer === "timeout") {
        it.at += answer === "timeout" ? 20_000 : 5;
        throw new Error(answer);
      }
      const usual = argv[1] === "repo" ? REPO_VIEW : argv[2] === "list" ? PROJECTS : items;

      return { exitCode: 0, stdout: usual, stderr: "", isStdoutTruncated: false, ...answer };
    },
    store: {
      get: async (key) => {
        check();
        const held = values.get(key);

        return { value: held?.value, version: held?.version ?? 0 };
      },
      set: async (key, value, ifVersion) => {
        check(it.isSetBroken);
        const version = values.get(key)?.version ?? 0;
        if (version !== ifVersion) {
          return { isSet: false, version };
        }
        it.put(key, JSON.parse(JSON.stringify(value)));

        return { isSet: true, version: versions };
      },
      delete: async (key, ifVersion) => {
        check();
        if (values.get(key)?.version === ifVersion) {
          values.delete(key);
        }
      },
      keys: async () => {
        check();

        return [...values.keys()];
      },
    },
  };

  return it;
}

type World = ReturnType<typeof world>;

const look = (on: World, asker: Asker = "timer", seen: Seen = new Map()) => readBacklog(REPO, asker, seen, on.io);
const reads = (on: World) => on.calls.filter((argv) => argv[1] === "repo").length;

// --- D1, D4 ---

test("an item counts by its status and by its line Planned in", () => {
  const counted = (one: Entry) => itemsOf(one)[0]!.isCounted;
  expect(counted({ status: "Backlog" })).toBe(true);
  expect(counted({ status: "Backlog", body: "Planned in: x" })).toBe(true);
  expect(counted({ status: "Partially done", body: "Landed: a in b" })).toBe(true);
  expect(counted({ status: "Partially done", body: "text\nPlanned in: docs/plans/x" })).toBe(false);
  expect(counted({ status: "Partially done", body: "text\r\nPlanned in:" })).toBe(false);
  expect(counted({ status: "Partially done", body: "It is Planned in: x" })).toBe(true);
  // A line after the cut of the text counts too.
  expect(counted({ status: "Partially done", body: `${"x".repeat(20_000)}\nPlanned in: x` })).toBe(false);
  expect(counted({ status: "In progress" })).toBe(false);
  expect(counted({ status: "Ready" })).toBe(false);
  expect(counted({})).toBe(false);
});

test("the counts are for each priority, with one for another priority or none", () => {
  const list = readItems(output([
    { status: "Backlog", priority: "P0" },
    { status: "Partially done", priority: "P0" },
    { status: "Backlog", priority: "P1" },
    { status: "In progress", priority: "P1" },
    { status: "Backlog", priority: "P3" },
    { status: "Backlog" },
    { status: "Done", priority: "P2" },
    { status: "Closed", priority: "P2" },
  ]))!;
  expect(countsOf(list)).toEqual({ P0: 2, P1: 1, P2: 0, none: 2, hasMore: false });
  expect(list).toMatchObject({ read: 8, total: 8 });
  expect(list.items.length).toBe(6);
  expect(countsOf({ ...list, total: 501 }).hasMore).toBe(true);
});

test("the list is in the order of the groups, then of the number of the id", () => {
  const items = itemsOf(
    { id: "1", title: "no id", status: "Backlog", priority: "P0" },
    { id: "2", title: "B100 — c", status: "Backlog", priority: "P0" },
    { id: "3", title: "B99 — b", status: "Ready", priority: "P0" },
    { id: "4", title: "B01 — a", status: "Backlog", priority: "Urgent" },
    { id: "5", title: "B50 — d", status: "Backlog", priority: "P2" },
    { id: "6", title: "B02 — e", status: "Backlog" },
  );
  expect(items.map((one) => one.id)).toEqual(["3", "2", "1", "5", "4", "6"]);
  expect(groupsOf(items).map((group) => [group.section, group.items.length])).toEqual([
    ["P0", 3],
    ["P2", 1],
    ["No priority", 2],
  ]);
});

test("an item has its id apart from its title, and its word", () => {
  const [one] = itemsOf({ title: "B07 — a title — with\n a dash", group: "g".repeat(31), status: "Backlog" });
  expect(one).toMatchObject({ ref: "B07", title: "a title — with  a dash", group: `${"g".repeat(30)}…` });
  expect(itemsOf({ title: "B7 — x" })[0]).toMatchObject({ ref: "", title: "B7 — x" });
  expect(itemsOf({ title: "b07 — x" })[0]!.ref).toBe("");

  const word = (status?: string, body?: string) =>
    wordOf(itemsOf({ ...(status === undefined ? {} : { status }), ...(body === undefined ? {} : { body }) })[0]!);
  expect(word("Backlog")).toBe("");
  expect(word("In progress")).toBe("planned");
  expect(word("Partially done")).toBe("partially done");
  expect(word("Partially done", "Planned in: x")).toBe("partially done, planned");
  expect(word()).toBe("no status");
  expect(word("Ready")).toBe("Ready");
});

test("the command has the whole title, for an item that counts and has an id", () => {
  const long = "t".repeat(150);
  const command = (one: Entry) => commandOf(itemsOf(one)[0]!);
  expect(command({ title: `B07 — ${long}`, status: "Backlog" })).toBe(`/vwf:change-plan B07 ${long}`);
  expect(command({ title: "B07 — a\u001b\nb\u202e", status: "Backlog" })).toBe("/vwf:change-plan B07 a b");
  expect(command({ title: "no id", status: "Backlog" })).toBe(undefined);
  expect(command({ title: "B07 — x", status: "In progress" })).toBe(undefined);
});

test("a text has its line breaks and no control character", () => {
  expect(plainText("a\r\nb\rc\td\u001b[31m\u0007\u009b\u2028e")).toBe("a\nb\nc d[31m\ne");
  expect(oneLine(" a\r\n\nb\u0000 ")).toBe("a b");
  expect(shorten("abc", 3)).toBe("abc");
  expect(shorten("abcd", 3)).toBe("abc…");
  // Never half of a pair.
  expect(shorten("ab\u{1f332}d", 3)).toBe("ab…");
  expect(itemsOf({ body: "x".repeat(10_000) })[0]!.text).toBe("x".repeat(10_000));
  expect(itemsOf({ body: "x".repeat(10_001) })[0]!.text).toBe(`${"x".repeat(10_000)}\nThe rest is on GitHub.`);
});

test("no text of an item has an invisible character, and each cut is after they are gone", () => {
  const unseen = "\u200b\u200d\u2060\ufeff\u00ad\u2062\u3164\ufe01\u{e0100}\u{e0041}";
  const mixed = (text: string) => unseen + [...text].join(unseen) + unseen;
  const [one] = itemsOf({
    title: mixed("B07 — a b"),
    body: mixed("a\nb"),
    status: mixed("Backlog"),
    priority: mixed("P0"),
    group: mixed("g".repeat(30)),
  });
  expect(one).toMatchObject({
    ref: "B07",
    title: "a b",
    text: "a\nb",
    status: "Backlog",
    priority: "P0",
    group: "g".repeat(30),
    isCounted: true,
  });
  expect(commandOf(one!)).toBe("/vwf:change-plan B07 a b");
  expect(itemsOf({ status: "Partially done", body: `x\n${mixed("Planned in: y")}` })[0]!.isCounted).toBe(false);
  expect(itemsOf({ body: mixed("x".repeat(10_000)) })[0]!.text).toBe("x".repeat(10_000));

  // A cut inside a pair takes the whole character away.
  const tree = "\u{1f332}";
  expect(itemsOf({ body: `${"x".repeat(9999)}${unseen}${tree}` })[0]!.text)
    .toBe(`${"x".repeat(9999)}\nThe rest is on GitHub.`);
  expect(itemsOf({ group: `${"g".repeat(29)}${unseen}${tree}` })[0]!.group).toBe(`${"g".repeat(29)}…`);
  expect(shorten(itemsOf({ title: `${"t".repeat(99)}${unseen}${tree}` })[0]!.title, 100)).toBe(`${"t".repeat(99)}…`);
});

test("the list draws 200 items, and its last line says that there are more", async () => {
  const entries = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ id: `i${i}`, title: `B${100 + i} — x`, status: "Backlog", body: "t" }));
  const shown = async (count: number, total = count) => {
    const on = world(output(entries(count), total));
    const copy = await look(on);

    return { copy, backlog: backlogOf(REPO, copy, on.at)! };
  };
  expect((await shown(200)).backlog.last).toBe(null);
  const { copy, backlog } = await shown(203);
  expect(backlog.last).toBe("3 more items are on GitHub.");
  expect(backlog.items.length).toBe(200);
  expect(backlog.counts).toMatchObject({ none: 203, hasMore: false });
  expect("text" in backlog.items[0]!).toBe(false);
  expect(textOf(copy, "i199")).toBe("t");
  expect(textOf(copy, "i200")).toBe(undefined);
  expect((await shown(3, 501)).backlog).toMatchObject({ last: "More items are on GitHub.", counts: { hasMore: true } });
});

// --- D5 ---

test("the repo of a remote is on github.com, with one owner and one name", () => {
  const right = { owner: "acme", name: "wid.get_1" };
  for (
    const url of [
      "https://github.com/acme/wid.get_1",
      "https://github.com/acme/wid.get_1.git",
      "https://github.com/acme/wid.get_1.git/",
      "https://user:token@GitHub.com/acme/wid.get_1",
      "https://github.com:443/acme/wid.get_1",
      "ssh://git@github.com/acme/wid.get_1.git",
      "ssh://git@github.com:22/acme/wid.get_1.git",
      "git@github.com:acme/wid.get_1.git",
      "git@github.com:acme/wid.get_1/",
    ]
  ) {
    expect(repoOf(url)).toEqual(right);
  }
  for (
    const url of [
      undefined,
      "",
      "https://github.com.example.org/acme/widget",
      "https://github.com@example.org/acme/widget",
      "https://example.org/github.com/acme/widget",
      "https://www.github.com/acme/widget",
      "https://github.com:8443/acme/widget",
      "git@gitlab.com:acme/widget.git",
      "git@github.com.example.org:acme/widget.git",
      "http://github.com/acme/widget",
      "git://github.com/acme/widget",
      "file:///github.com/acme/widget",
      "/srv/widget.git",
      "https://github.com/acme",
      "https://github.com/acme/",
      "https://github.com/acme/.git",
      "https://github.com/acme/widget/tree",
      "https://github.com/-acme/widget",
      "https://github.com/acme/--web",
      "https://github.com/ac me/widget",
      "https://github.com/acme/wid$get",
      "https://github.com/acme/widget?x=1",
      "git@github.com:acme/wid\nget",
    ]
  ) {
    expect(repoOf(url)).toBe(undefined);
  }
  expect(keyOf(REPO)).toBe(KEY);
});

test("the answer of GitHub gets the same test, and names one open project", () => {
  expect(readRepo(REPO_VIEW)).toEqual(REPO);
  expect(readRepo(JSON.stringify({ name: "-x", owner: { login: "Acme" } }))).toBe(undefined);
  expect(readRepo("{")).toBe(undefined);

  const project = (...projects: unknown[]) => readProject(JSON.stringify({ projects }), "Widget");
  const right = { title: "Widget", closed: false, number: 7 };
  expect(project(right, { ...right, closed: true }, { ...right, title: "widget" })).toEqual({ number: 7 });
  expect(project()).toEqual({ number: null });
  expect(project({ ...right, closed: true })).toEqual({ number: null });
  expect(project(right, right)).toEqual({ problem: "Two open projects have the name Widget." });
  for (const number of ["7", "--web", 0, -1, 1.5]) {
    expect(project({ ...right, number })).toEqual({ problem: UNREADABLE });
  }
  expect(readProject("[]", "Widget")).toEqual({ problem: UNREADABLE });
  expect(readItems("{\"items\":[]}")).toBe(undefined);
  expect(readItems("{\"items\":[{}],\"totalCount\":1}")).toBe(undefined);
});

// --- D6 ---

test("a failed run gives one of the sentences", () => {
  const sentence = (stderr: string, exitCode = 1) => problemOf({ exitCode, stderr });
  const login = "gh is not logged in to github.com. Run gh auth login.";
  expect(sentence("error: your token is Missing Required Scopes [read:project]\nrate limit"))
    .toBe("gh cannot read projects. Run gh auth refresh -s read:project.");
  expect(sentence("HTTP 401 API Rate Limit exceeded")).toBe("The GitHub rate limit is reached.");
  expect(sentence("", 4)).toBe(login);
  expect(sentence("HTTP 401: Bad credentials")).toBe(login);
  expect(sentence("To get started, run: gh auth login")).toBe(login);
  expect(sentence("a secret text")).toBe(UNREADABLE);
  // A line of the mise shim is not from gh.
  expect(sentence("mise WARN GitHub rate limit exceeded\nHTTP 401: Bad credentials")).toBe(login);
});

test("a read runs three commands with one gh, for github.com, and nothing that writes", async () => {
  const on = world();
  await look(on);
  expect(on.calls).toEqual([
    ["gh", "repo", "view", "Acme/Widget", "--json", "owner,name"],
    ["gh", "project", "list", "--owner", "Acme", "--format", "json", "--limit", "100"],
    ["gh", "project", "item-list", "7", "--owner", "Acme", "--format", "json", "--limit", "500"],
  ]);
  for (const init of on.inits) {
    expect(init).toEqual({ env: { GH_HOST: "github.com" }, timeoutMs: 20_000 });
  }
});

test("a renamed repo is read by its new name, under the key of its remote", async () => {
  const on = world();
  on.answer = (argv) =>
    argv[1] === "repo"
      ? { stdout: JSON.stringify({ name: "New", owner: { login: "Other" } }) }
      : argv[2] === "list"
      ? { stdout: JSON.stringify({ projects: [{ title: "New", closed: false, number: 9 }] }) }
      : undefined;
  await look(on);
  expect(on.calls[2]!.slice(3, 6)).toEqual(["9", "--owner", "Other"]);
  expect([...on.values.keys()]).toEqual([KEY]);
});

test("the next gh gets its try when one does not start, or is a shim with no version", async () => {
  const on = world();
  on.answer = ([gh]) =>
    gh === "gh"
      ? { exitCode: 1, stderr: "mise ERROR No version is set for shim: gh" }
      : gh === "/opt/homebrew/bin/gh"
      ? "reject"
      : undefined;
  expect((await look(on))?.problem).toBe(null);
  expect(on.calls.map(([gh]) => gh)).toEqual([
    "gh",
    "/opt/homebrew/bin/gh",
    "/usr/local/bin/gh",
    "/usr/local/bin/gh",
    "/usr/local/bin/gh",
  ]);
});

test("a warning of mise does not hide why gh failed, when no other gh works", async () => {
  const warning = "mise WARN a new version is available\n";
  const problem = async (shim: Answer, other: Answer = "reject") => {
    const on = world();
    on.answer = ([gh]) => gh === "gh" ? shim : gh === "/opt/homebrew/bin/gh" ? other : "reject";

    return (await look(on))?.problem;
  };
  const failed = (stderr: string, exitCode = 1) => ({ exitCode, stderr });
  const login = "gh is not logged in to github.com. Run gh auth login.";
  const noLogin = failed(`${warning}To get started, run: gh auth login`, 4);
  const noScope = failed(`${warning}error: your token is missing required scopes [read:project]`);
  const limit = "The GitHub rate limit is reached.";
  expect(await problem(noLogin)).toBe(login);
  expect(await problem(noScope)).toBe("gh cannot read projects. Run gh auth refresh -s read:project.");
  expect(await problem(failed(`${warning}API rate limit exceeded`))).toBe(limit);
  // The last known one, also when the last program failed with no known problem.
  expect(await problem(noLogin, failed(`${warning}API rate limit exceeded`))).toBe(limit);
  expect(await problem(noLogin, failed(`${warning}HTTP 500`))).toBe(login);
  expect(await problem(noLogin, failed("HTTP 500"))).toBe(login);
  expect(await problem(noLogin, "timeout")).toBe("GitHub did not answer in time.");
  // gh did not run, whatever mise says.
  expect(await problem(failed("mise ERROR No version is set for shim: gh"))).toBe("gh is not installed.");
  expect(await problem(failed(`${warning}mise ERROR HTTP 403\nrate limit exceeded`))).toBe("gh is not installed.");
  expect(await problem(noLogin, {})).toBe(null);
});

test("each failure of a read has its sentence", async () => {
  const failed = async (answer: World["answer"]) => {
    const on = world();
    on.answer = answer;
    const copy = await look(on);
    expect(copy).toMatchObject({ isClaim: false, readAt: null, items: [] });

    return [copy?.problem, on.calls.length];
  };
  expect(await failed(() => "reject")).toEqual(["gh is not installed.", 4]);
  expect(await failed(() => "timeout")).toEqual(["GitHub did not answer in time.", 1]);
  expect(await failed(() => ({ exitCode: 4 })))
    .toEqual(["gh is not logged in to github.com. Run gh auth login.", 1]);
  expect(await failed((argv) => argv[1] === "repo" ? undefined : "timeout"))
    .toEqual(["GitHub did not answer in time.", 2]);
  expect(await failed((argv) => argv[1] === "repo" ? undefined : "reject")).toEqual([UNREADABLE, 2]);
  expect(await failed((argv) => argv[2] === "item-list" ? { isStdoutTruncated: true } : undefined))
    .toEqual([UNREADABLE, 3]);
  expect(await failed((argv) => argv[2] === "item-list" ? { stdout: "no JSON" } : undefined))
    .toEqual([UNREADABLE, 3]);
  expect(await failed((argv) => argv[1] === "repo" ? { stdout: "{}" } : undefined)).toEqual([UNREADABLE, 1]);
});

test("a repo with no project is the state none, and no problem", async () => {
  const on = world();
  on.answer = (argv) => argv[2] === "list" ? { stdout: "{\"projects\":[]}" } : undefined;
  const copy = await look(on);
  expect(copy).toMatchObject({ isNone: true, problem: null, readAt: START });
  expect(backlogOf(REPO, copy, on.at)).toBe(null);
  expect(backlogOf(REPO, undefined, on.at)).toBe(null);
});

// --- D7, D8 ---

test("a try is due by its age and by what asks for it", async () => {
  const copy = (await look(world()))!;
  const due = (age: number, asker: Asker, more = {}) => isDue({ ...copy, ...more }, START + age, asker);
  expect(isDue(undefined, START, "timer")).toBe(true);
  expect(due(10 * MINUTE - 1, "timer")).toBe(false);
  expect(due(10 * MINUTE, "timer")).toBe(true);
  expect(due(-1, "timer")).toBe(true);
  expect(due(MINUTE, "open")).toBe(false);
  expect(due(MINUTE + 1, "open")).toBe(true);
  expect(due(10_000, "refresh")).toBe(false);
  expect(due(10_001, "refresh")).toBe(true);
  // None starts while another one goes on.
  const claim = { isClaim: true };
  expect(due(89_999, "refresh", claim)).toBe(false);
  expect(due(89_999, "open", claim)).toBe(false);
  expect(due(90_000, "refresh", claim)).toBe(true);
  expect(due(90_000, "timer", claim)).toBe(false);
  expect(isReading({ ...copy, isClaim: true }, START + 89_999)).toBe(true);
  expect(isReading({ ...copy, isClaim: true }, START + 90_000)).toBe(false);
  expect(isReading({ ...copy, isClaim: true }, START - 1)).toBe(false);
});

test("a read claims the copy first, then writes its result", async () => {
  const on = world();
  const claims: unknown[] = [];
  let during;
  on.before = async () => {
    during ??= on.copy();
  };
  const seen: Seen = new Map();
  const copy = await readBacklog(REPO, "timer", seen, on.io, (one) => claims.push(one));
  expect(during).toMatchObject({ isClaim: true, triedAt: START, readAt: null });
  expect(claims).toEqual([during]);
  expect(backlogOf(REPO, during, START)).toMatchObject({ isReading: true, counts: null, problem: null });
  expect(copy).toMatchObject({ format: FORMAT, isClaim: false, readAt: START, problem: null, read: 1, total: 1 });
  expect(on.copy()).toEqual(copy);
  expect(seen.get(KEY)).toEqual(copy);
  expect(backlogOf(REPO, copy, START)).toMatchObject({ repo: "acme/widget", isReading: false, counts: { P0: 1 } });
});

test("two sessions make one read, and the second one uses its result", async () => {
  const on = world();
  const [one, two] = await Promise.all([look(on), look(on)]);
  expect(reads(on)).toBe(1);
  expect([one?.isClaim, two?.isClaim].filter((isClaim) => isClaim === false).length).toBeGreaterThan(0);
  expect((await look(on))?.items.length).toBe(1);
  expect(reads(on)).toBe(1);
  on.at += 10 * MINUTE;
  await look(on);
  expect(reads(on)).toBe(2);
});

test("a claim with no result is a try that failed, and nothing is written for it", async () => {
  const on = world();
  const good = (await look(on))!;
  on.put(KEY, { ...good, isClaim: true });
  on.at += 90_000;
  const held = on.values.get(KEY);
  const copy = await look(on);
  expect(on.values.get(KEY)).toBe(held);
  expect(backlogOf(REPO, copy, on.at)).toMatchObject({ isReading: false, problem: UNREADABLE, counts: { P0: 1 } });
  expect(reads(on)).toBe(1);
  await look(on, "refresh");
  expect(reads(on)).toBe(2);
});

test("the result of an older read never replaces a newer one", async () => {
  const on = world();
  const newest = { ...(await look(on))!, triedAt: START + 5 * MINUTE, read: 42, total: 42 };
  on.values.clear();
  on.before = async () => {
    if (on.at === START) {
      on.at = newest.triedAt;
      on.put(KEY, newest);
    }
  };
  expect(await look(on)).toEqual(newest);
  expect(on.copy()).toEqual(newest);
});

test("a failure keeps the items and the time of the last good read", async () => {
  const on = world();
  const good = (await look(on))!;
  on.at += 10 * MINUTE;
  on.answer = () => ({ exitCode: 1, stderr: "rate limit" });
  const copy = await look(on);
  expect(copy).toEqual({ ...good, triedAt: on.at, problem: "The GitHub rate limit is reached." });
  expect(on.copy()).toEqual(copy);
});

test("a deleted key gives no extra read while the last copy is fresh", async () => {
  const on = world();
  const seen: Seen = new Map();
  const copy = await look(on, "timer", seen);
  on.values.clear();
  on.at += 10 * MINUTE - 1;
  expect(await look(on, "timer", seen)).toEqual(copy);
  expect(reads(on)).toBe(1);
  on.at += 1;
  await look(on, "timer", seen);
  expect(reads(on)).toBe(2);
  expect(on.copy()?.triedAt).toBe(on.at);
});

test("a copy of another format, or a wrong one, counts as missing", async () => {
  const on = world();
  const good = (await look(on))!;
  for (const wrong of [{ ...good, format: FORMAT + 1 }, { ...good, items: [{}] }, "text", null]) {
    expect(copyOf(wrong)).toBe(undefined);
    on.put(KEY, wrong);
    on.calls.length = 0;
    expect((await look(on))?.format).toBe(FORMAT);
    expect(reads(on)).toBe(1);
  }
});

test("at most 8 repos are kept: the one with the oldest try goes", async () => {
  const on = world();
  const good = (await look(on))!;
  on.values.clear();
  on.put("other", { triedAt: 0 });
  for (let i = 0; i < 8; i++) {
    on.put(`backlog:acme/r${i}`, { ...good, triedAt: START - (i === 3 ? 100 : i) });
  }
  await look(on);
  const keys = [...on.values.keys()];
  expect(keys.length).toBe(9);
  expect(keys.includes("backlog:acme/r3")).toBe(false);
  expect(keys.includes("other") && keys.includes(KEY)).toBe(true);
});

test("a copy is at most 400 KB: the texts go from the last item back", async () => {
  // 3 bytes for each character.
  const entries = Array.from({ length: 30 }, (_, i) => ({
    id: `i${i}`,
    title: `B${10 + i} — x`,
    status: "Backlog",
    body: i === 29 ? "" : "€".repeat(9000),
  }));
  const on = world(output(entries));
  const copy = (await look(on))!;
  expect(new TextEncoder().encode(JSON.stringify(copy)).length).toBeLessThanOrEqual(400_000);
  const texts = copy.items.map((one) => one.text);
  expect(texts[0]).toBe("€".repeat(9000));
  expect(texts[28]).toBe("The text is on GitHub.");
  expect(texts[29]).toBe("");
  // No more texts go than the size needs, and none before a kept one.
  const gone = texts.filter((one) => one === "The text is on GitHub.").length;
  expect(texts.indexOf("The text is on GitHub.")).toBe(29 - gone);
  expect(gone).toBe(15);

  const small = (await look(world()))!;
  expect(fit(small)).toEqual(small);
  const long = { ...small.items[0]!, title: "€".repeat(1000) };
  const many = fit({ ...small, items: Array.from({ length: 500 }, () => long) });
  expect(JSON.stringify(many).length).toBeLessThanOrEqual(400_000);
  expect(many.items[0]!.title.length).toBe(1000);
  expect(many.items[499]!.title.length).toBe(101);
});

test("with no store a session reads for itself, with the same 10 minutes", async () => {
  const on = world();
  on.isStoreBroken = true;
  const seen: Seen = new Map();
  const [copy] = await Promise.all([look(on, "timer", seen), look(on, "timer", seen)]);
  expect(copy).toMatchObject({ isClaim: false, readAt: START });
  expect(reads(on)).toBe(1);
  on.at += 10 * MINUTE - 1;
  await look(on, "timer", seen);
  expect(reads(on)).toBe(1);
  on.at += 1;
  await look(on, "timer", seen);
  expect(reads(on)).toBe(2);
});

test("a result that the store did not take stays in memory", async () => {
  const on = world();
  on.before = async () => {
    on.isSetBroken = true;
  };
  const seen: Seen = new Map();
  await look(on, "timer", seen);
  expect(on.copy()?.isClaim).toBe(true);
  on.at += MINUTE;
  expect(await look(on, "timer", seen)).toMatchObject({ isClaim: false, readAt: START });
  expect(reads(on)).toBe(1);
});
