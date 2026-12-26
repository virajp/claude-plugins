/**
 * The backlog of the base repo, as the monitor shows it: the read of its GitHub
 * Project with `gh`, and the copy of it that all sessions share in $.store.
 * It only reads the project. The rules of the project and of an unplanned item
 * are those of `skills/backlog/references/github.md`. This file imports types
 * only, so node can load it alone.
 */

import type {
  Backlog,
  BacklogCopy,
  BacklogCounts,
  BacklogItem,
} from "../../types";

/** A repo of github.com, its two parts tested by `isName`. */
export type Repo = { owner: string; name: string };

/** What asks for a read: the timer, the opening of the list, or its Refresh button. */
export type Asker = "timer" | "open" | "refresh";

/** What a program gave, as $.process.run resolves with it. */
export type RunOutput = {
  exitCode: number;
  stdout: string;
  stderr: string;
  isStdoutTruncated: boolean;
};

/** What `readBacklog` needs from the engine. */
export type BacklogIo = {
  /** $.process.run. */
  run: (
    argv: readonly string[],
    init: { env: Record<string, string>; timeoutMs: number },
  ) => Promise<RunOutput>;
  /** $.store, with a version at each call. */
  store: {
    get: (key: string) => Promise<{ value?: unknown; version: number }>;
    set: (key: string, value: BacklogCopy, ifVersion: number) => Promise<{ isSet: boolean; version: number }>;
    delete: (key: string, ifVersion: number) => Promise<unknown>;
    keys: () => Promise<string[]>;
  };
  /** $.clock.now. */
  now: () => number | Promise<number>;
  /** The user's home folder, for the shim of mise. */
  home?: string;
};

/** The last copy that this session saw of each repo, by its key. */
export type Seen = Map<string, BacklogCopy>;

/** The items and the numbers of one output of `gh project item-list`. */
export type ItemList = Pick<BacklogCopy, "items" | "read" | "total">;

type Json = Record<string, unknown>;

/** A copy with another number counts as missing. */
export const FORMAT = 1;
const KEY_PREFIX = "backlog:";
const MAX_REPOS = 8;
// The copy of one repo is at most 400 KB of JSON. The rest is for the sentence of a later problem.
const MAX_COPY_BYTES = 399_000;
const MAX_TEXT = 10_000;
/** The list cuts a title and a group after so many characters, and draws so many items. */
export const MAX_TITLE = 100;
export const MAX_GROUP = 30;
export const MAX_DRAWN = 200;

const RUN_MS = 20_000;
const READ_MS = 90_000;
/** How old the last try is before another one: at that age for the timer, above it for the others. */
const DUE_MS: Record<Asker, number> = { timer: 600_000, open: 60_000, refresh: 10_000 };

const NOT_INSTALLED = "gh is not installed.";
const NOT_LOGGED_IN = "gh is not logged in to github.com. Run gh auth login.";
const NO_SCOPE = "gh cannot read projects. Run gh auth refresh -s read:project.";
const RATE_LIMIT = "The GitHub rate limit is reached.";
const TIMEOUT = "GitHub did not answer in time.";
const UNREADABLE = "The backlog could not be read.";

const TEXT_CUT = "The rest is on GitHub.";
const TEXT_GONE = "The text is on GitHub.";

/** The groups of the list, in its order. */
export const SECTIONS = ["P0", "P1", "P2", "No priority"] as const;
export type Section = (typeof SECTIONS)[number];

// Each way to end a line that is not a line feed.
const LINE_ENDS = /\r\n?|[\u0085\u2028\u2029]/g;
// The control characters but the line feed, and each character that shows nothing (D15): one could hide
// an instruction in the command that a button copies.
// eslint-disable-next-line no-control-regex
const UNSEEN = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\p{Cf}\p{Default_Ignorable_Code_Point}]/gu;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** A text with its line breaks and no control or invisible character; a tab becomes a space. */
export function plainText(text: string): string {
  return text.replace(LINE_ENDS, "\n").replace(/\t/g, " ").replace(UNSEEN, "");
}

/** The same on one line. */
export function oneLine(text: string): string {
  return plainText(text).replace(/\n+/g, " ").trim();
}

/** The first `max` characters, never half of a pair, then `end`; a shorter text as it is. */
function cutAt(text: string, max: number, end: string): string {
  return text.length <= max ? text : text.slice(0, max).replace(/[\ud800-\udbff]$/, "") + end;
}

/** A title or a group as the list shows it: `…` after its last character when it was cut. */
export function shorten(text: string, max: number): string {
  return cutAt(text, max, "…");
}

// --- The repo -----------------------------------------------------------------

/** Whether a text can be an owner or a name in a command: no option and no path. */
export function isName(text: unknown): text is string {
  return typeof text === "string" && /^[A-Za-z0-9._][A-Za-z0-9._-]*$/.test(text);
}

/** The repo of a remote URL; undefined for each host that is not github.com, and for another form. */
export function repoOf(url: string | undefined): Repo | undefined {
  const text = (url ?? "").trim();
  const long = /^(https|ssh):\/\/(?:[^/@]*@)?([^/@:]+)(?::(\d+))?\/(.+)$/i.exec(text);
  const short = /^git@([^/@:]+):(.+)$/.exec(text);
  const host = long?.[2] ?? short?.[1];
  const port = long?.[3];
  if (host?.toLowerCase() !== "github.com") {
    return undefined;
  }
  if (port !== undefined && port !== (long![1]!.toLowerCase() === "https" ? "443" : "22")) {
    return undefined;
  }
  const path = (long?.[4] ?? short![2]!).replace(/\/$/, "").replace(/\.git$/, "");
  const [owner, name, ...rest] = path.split("/");

  return rest.length === 0 && isName(owner) && isName(name) ? { owner, name } : undefined;
}

/** The key of the copy in $.store. */
export function keyOf(repo: Repo): string {
  return `${KEY_PREFIX}${repo.owner}/${repo.name}`.toLowerCase();
}

// --- The outputs of gh ----------------------------------------------------------

/** The repo as GitHub names it now, from `gh repo view`; undefined for a wrong output. */
export function readRepo(stdout: string): Repo | undefined {
  const json = parse(stdout);
  const owner = isObject(json) && isObject(json.owner) ? json.owner.login : undefined;
  const name = isObject(json) ? json.name : undefined;

  return isName(owner) && isName(name) ? { owner, name } : undefined;
}

/** The number of the open project with the name of the repo, from `gh project list`; null for none. */
export function readProject(
  stdout: string,
  name: string,
): { number: number | null } | { problem: string } {
  const json = parse(stdout);
  if (!isObject(json) || !Array.isArray(json.projects)) {
    return { problem: UNREADABLE };
  }
  const found = json.projects.filter((one) => isObject(one) && one.title === name && one.closed === false);
  if (found.length > 1) {
    return { problem: `Two open projects have the name ${name}.` };
  }
  if (found.length === 0) {
    return { number: null };
  }
  const number: unknown = found[0].number;

  return typeof number === "number" && Number.isSafeInteger(number) && number > 0
    ? { number }
    : { problem: UNREADABLE };
}

/** The items that are not Done and not Closed, from `gh project item-list`; undefined for a wrong output. */
export function readItems(stdout: string): ItemList | undefined {
  const json = parse(stdout);
  if (!isObject(json) || !Array.isArray(json.items) || typeof json.totalCount !== "number") {
    return undefined;
  }
  const items: BacklogItem[] = [];
  for (const one of json.items as unknown[]) {
    if (!isObject(one) || typeof one.id !== "string") {
      return undefined;
    }
    const status = oneLine(stringOf(one.status));
    if (status !== "Done" && status !== "Closed") {
      items.push(itemOf(one, one.id, status));
    }
  }
  items.sort(byList);

  return { items, read: json.items.length, total: json.totalCount };
}

function itemOf(one: Json, id: string, status: string): BacklogItem {
  const content = isObject(one.content) ? one.content : {};
  const title = oneLine(stringOf(one.title) || stringOf(content.title));
  const body = plainText(stringOf(content.body));
  const ref = /^(B\d{2,}) — /.exec(title)?.[1] ?? "";

  return {
    id,
    ref,
    title: ref === "" ? title : title.slice(ref.length + 3).trim(),
    priority: oneLine(stringOf(one.priority)),
    status,
    group: shorten(oneLine(stringOf(one.group)), MAX_GROUP),
    isCounted: status === "Backlog" || (status === "Partially done" && !/^Planned in:/m.test(body)),
    text: cutAt(body, MAX_TEXT, `\n${TEXT_CUT}`),
  };
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * The sentence for a run of gh that failed. It never has the text that gh
 * printed. The lines of the mise shim do not count: mise has a rate limit too.
 */
export function problemOf(out: Pick<RunOutput, "exitCode" | "stderr">): string {
  const text = out.stderr.replace(/^mise .*/gm, "").toLowerCase();
  if (text.includes("missing required scopes")) {
    return NO_SCOPE;
  }
  if (text.includes("rate limit")) {
    return RATE_LIMIT;
  }
  if (out.exitCode === 4 || text.includes("http 401") || text.includes("gh auth login")) {
    return NOT_LOGGED_IN;
  }

  return UNREADABLE;
}

// --- What the views show ----------------------------------------------------------

/** The group of the list that an item is in. */
export function sectionOf(item: Pick<BacklogItem, "priority">): Section {
  return SECTIONS.find((one) => one === item.priority) ?? "No priority";
}

function byList(a: BacklogItem, b: BacklogItem): number {
  const number = (item: BacklogItem) => item.ref === "" ? Number.MAX_VALUE : Number(item.ref.slice(1));

  return SECTIONS.indexOf(sectionOf(a)) - SECTIONS.indexOf(sectionOf(b)) || number(a) - number(b);
}

/** The items under the heading of each group; a group with no item is left out. */
export function groupsOf<T extends Pick<BacklogItem, "priority">>(items: T[]): { section: Section; items: T[] }[] {
  return SECTIONS
    .map((section) => ({ section, items: items.filter((one) => sectionOf(one) === section) }))
    .filter((group) => group.items.length > 0);
}

/** The word of an item in the list; "" for one in Backlog. */
export function wordOf(item: Pick<BacklogItem, "status" | "isCounted">): string {
  switch (item.status) {
    case "Backlog":
      return "";
    case "":
      return "no status";
    case "In progress":
      return "planned";
    case "Partially done":
      return item.isCounted ? "partially done" : "partially done, planned";
    default:
      return item.status;
  }
}

/** The command that the button under a text copies; undefined for an item that has no such button. */
export function commandOf(item: Pick<BacklogItem, "ref" | "title" | "isCounted">): string | undefined {
  return item.isCounted && item.ref !== "" ? `/vwf:change-plan ${item.ref} ${item.title}`.trimEnd() : undefined;
}

/** How many items wait for a plan, of all the items that were read. */
export function countsOf(list: ItemList): BacklogCounts {
  const counts: BacklogCounts = { P0: 0, P1: 0, P2: 0, none: 0, hasMore: list.total > list.read };
  for (const item of list.items) {
    if (item.isCounted) {
      const section = sectionOf(item);
      counts[section === "No priority" ? "none" : section]++;
    }
  }

  return counts;
}

/** The value of the atom `monitorBacklog` for a copy: null for the state none and with no copy. */
export function backlogOf(repo: Repo, copy: BacklogCopy | undefined, now: number): Backlog | null {
  if (copy === undefined || copy.isNone) {
    return null;
  }
  const left = copy.items.length - MAX_DRAWN;

  return {
    repo: keyOf(repo).slice(KEY_PREFIX.length),
    isReading: isReading(copy, now),
    readAt: copy.readAt,
    // A claim with no result in its time is a try that failed.
    problem: copy.isClaim ? (isReading(copy, now) ? null : UNREADABLE) : copy.problem,
    counts: copy.readAt === null ? null : countsOf(copy),
    items: copy.items.slice(0, MAX_DRAWN).map(({ text: _, ...item }) => item),
    last: copy.total > copy.read
      ? "More items are on GitHub."
      : left > 0
      ? `${left} more items are on GitHub.`
      : null,
  };
}

/** The text of an item that the list draws; undefined for one that is not in the list any more. */
export function textOf(copy: BacklogCopy | undefined, id: string): string | undefined {
  return copy?.items.slice(0, MAX_DRAWN).find((one) => one.id === id)?.text;
}

// --- The copy -------------------------------------------------------------------

/** Whether a read goes on: from its claim until its result, for 90 seconds at most. */
export function isReading(copy: BacklogCopy, now: number): boolean {
  return copy.isClaim && now >= copy.triedAt && now - copy.triedAt < READ_MS;
}

/** Whether a read starts now. None starts while another one goes on. */
export function isDue(copy: BacklogCopy | undefined, now: number, asker: Asker): boolean {
  if (copy === undefined || now < copy.triedAt) {
    return true;
  }
  if (isReading(copy, now)) {
    return false;
  }
  const age = now - copy.triedAt;

  return asker === "timer" ? age >= DUE_MS.timer : age > DUE_MS[asker];
}

/** A value of the store as a copy; undefined for a missing one, a wrong one, or one of another format. */
export function copyOf(value: unknown): BacklogCopy | undefined {
  const isRight = isObject(value)
    && value.format === FORMAT
    && typeof value.triedAt === "number"
    && typeof value.isClaim === "boolean"
    && (value.readAt === null || typeof value.readAt === "number")
    && (value.problem === null || typeof value.problem === "string")
    && typeof value.isNone === "boolean"
    && typeof value.read === "number"
    && typeof value.total === "number"
    && Array.isArray(value.items)
    && value.items.every((one) =>
      isObject(one)
      && typeof one.isCounted === "boolean"
      && ["id", "ref", "title", "priority", "status", "group", "text"].every((key) => typeof one[key] === "string")
    );

  return isRight ? value as BacklogCopy : undefined;
}

/** The bytes of a value as JSON in UTF-8. */
function sizeOf(value: unknown): number {
  const json = JSON.stringify(value);
  let size = 0;
  for (let i = 0; i < json.length; i++) {
    const code = json.charCodeAt(i);
    // Half of a pair is 2 of the 4 bytes of its character.
    size += code < 0x80 ? 1 : code < 0x800 || (code >= 0xd800 && code < 0xe000) ? 2 : 3;
  }

  return size;
}

/**
 * The copy in at most 400 KB: the texts go, from the last item back to the
 * first, until it fits. Only when that is not enough, the long titles are cut
 * in the same order.
 */
export function fit(copy: BacklogCopy): BacklogCopy {
  let size = sizeOf(copy);
  const items = [...copy.items];
  const cut = (key: "text" | "title", short: (value: string) => string) => {
    for (let i = items.length - 1; i >= 0 && size > MAX_COPY_BYTES; i--) {
      const item = items[i]!;
      const value = short(item[key]);
      const saved = sizeOf(item[key]) - sizeOf(value);
      if (saved > 0) {
        items[i] = { ...item, [key]: value };
        size -= saved;
      }
    }
  };
  // An empty text, and one shorter than the line, stay: they save nothing.
  cut("text", () => TEXT_GONE);
  cut("title", (title) => shorten(title, MAX_TITLE));

  return { ...copy, items };
}

/** The copy to use: the one of the store, else the one that this session keeps when that one is newer. */
function newer(stored: BacklogCopy | undefined, kept: BacklogCopy | undefined, now: number): BacklogCopy | undefined {
  if (stored === undefined || kept === undefined) {
    return stored ?? kept;
  }
  if (stored.triedAt > now || kept.triedAt > now) {
    return stored;
  }
  // The same try: its result, when the store did not take it.
  const isKept = kept.triedAt === stored.triedAt ? stored.isClaim && !kept.isClaim : kept.triedAt > stored.triedAt;

  return isKept ? kept : stored;
}

/** Runs one call of the store; undefined when the store fails. */
async function tried<T>(call: () => Promise<T>): Promise<T | undefined> {
  try {
    return await call();
  } catch {
    return undefined;
  }
}

/**
 * Looks at the copy of a repo, and reads the project again when that is due and
 * no other session does it (D7). It gives back the copy to show, and keeps it
 * in `seen`, which the session gives at each call. `onClaim` gets the copy at
 * the start of a read, to show that it goes on. It never rejects.
 *
 * Calls of one session can overlap: the newest copy is always the one in `seen`.
 */
export async function readBacklog(
  repo: Repo,
  asker: Asker,
  seen: Seen,
  io: BacklogIo,
  onClaim?: (copy: BacklogCopy) => void,
): Promise<BacklogCopy | undefined> {
  const key = keyOf(repo);
  const keep = (copy: BacklogCopy | undefined, now: number) => {
    const best = newer(copy, seen.get(key), now);
    if (best !== undefined) {
      seen.set(key, best);
    }

    return best;
  };

  const held = await tried(() => io.store.get(key));
  // After the look at the store: a claim that another session wrote before it is never in the future.
  const now = await io.now();
  const last = keep(copyOf(held?.value), now);
  if (!isDue(last, now, asker)) {
    return last;
  }

  const claim: BacklogCopy = {
    format: FORMAT,
    triedAt: now,
    isClaim: true,
    readAt: last?.readAt ?? null,
    problem: null,
    isNone: last?.isNone ?? false,
    items: last?.items ?? [],
    read: last?.read ?? 0,
    total: last?.total ?? 0,
  };
  const claimed = held === undefined ? undefined : await tried(() => io.store.set(key, claim, held.version));
  if (claimed?.isSet === false) {
    // Another session was first: its result is for this one too.
    const other = await tried(() => io.store.get(key));

    return keep(copyOf(other?.value), await io.now());
  }
  const mine = seen.get(key);
  if (claimed === undefined && mine !== undefined && mine !== last && isReading(mine, now)) {
    // With no store, another call of this session was first.
    return mine;
  }
  seen.set(key, claim);
  onClaim?.(claim);
  if (claimed !== undefined) {
    await tried(() => dropOldest(io, key));
  }

  const found = await fetchBacklog(repo, io).catch(() => ({ problem: UNREADABLE }));
  const end = await io.now();
  const result: BacklogCopy = "problem" in found
    ? { ...claim, isClaim: false, problem: found.problem }
    : fit({ ...claim, isClaim: false, readAt: end, ...found });
  const written = claimed === undefined
    ? undefined
    : await tried(() => io.store.set(key, result, claimed.version));
  if (written?.isSet === false) {
    // A newer claim stands: this result does not replace it.
    const other = await tried(() => io.store.get(key));
    keep(copyOf(other?.value), end);
  }

  return keep(result, await io.now());
}

/** Deletes the copies with the oldest try, until 8 repos are left. */
async function dropOldest(io: BacklogIo, own: string): Promise<void> {
  const keys = (await io.store.keys()).filter((key) => key.startsWith(KEY_PREFIX));
  if (keys.length <= MAX_REPOS) {
    return;
  }
  const others: { key: string; version: number; at: number }[] = [];
  for (const key of keys) {
    if (key !== own) {
      const { value, version } = await io.store.get(key);
      others.push({ key, version, at: isObject(value) && typeof value.triedAt === "number" ? value.triedAt : 0 });
    }
  }
  others.sort((a, b) => a.at - b.at);
  for (const { key, version } of others.slice(0, keys.length - MAX_REPOS)) {
    await io.store.delete(key, version);
  }
}

// --- The read ------------------------------------------------------------------

type Found = (ItemList & { isNone: boolean }) | { problem: string };

/** Reads the project of a repo with three commands of gh. */
async function fetchBacklog(repo: Repo, io: BacklogIo): Promise<Found> {
  const first = await firstRun(["repo", "view", `${repo.owner}/${repo.name}`, "--json", "owner,name"], io);
  if ("problem" in first) {
    return first;
  }
  const { gh } = first;
  // The names that GitHub has now, when the repo was renamed or moved.
  const real = readRepo(first.stdout);
  if (real === undefined) {
    return { problem: UNREADABLE };
  }

  const list = outputOf(
    await runGh(gh, ["project", "list", "--owner", real.owner, "--format", "json", "--limit", "100"], io),
  );
  if ("problem" in list) {
    return list;
  }
  const project = readProject(list.stdout, real.name);
  if ("problem" in project) {
    return project;
  }
  if (project.number === null) {
    return { isNone: true, items: [], read: 0, total: 0 };
  }

  const args = ["project", "item-list", String(project.number), "--owner", real.owner];
  const output = outputOf(await runGh(gh, [...args, "--format", "json", "--limit", "500"], io));
  if ("problem" in output) {
    return output;
  }
  const items = readItems(output.stdout);

  return items === undefined ? { problem: UNREADABLE } : { isNone: false, ...items };
}

/**
 * The first command, with the first gh that works: the others use the same one.
 * A mise shim can print a warning before gh itself runs and fails. The next
 * program gets its try then too, and the known problem of that gh is the
 * answer when none works (D16).
 */
async function firstRun(
  args: string[],
  io: BacklogIo,
): Promise<{ gh: string; stdout: string } | { problem: string }> {
  const shim = io.home ? [`${io.home}/.local/share/mise/shims/gh`] : [];
  let known: string | undefined;
  for (const gh of ["gh", "/opt/homebrew/bin/gh", "/usr/local/bin/gh", ...shim]) {
    const out = await runGh(gh, args, io);
    if (out === "not started") {
      continue;
    }
    if (out !== "timeout" && out.exitCode !== 0 && out.stderr.startsWith("mise ")) {
      // After an error of mise itself, gh did not run.
      const problem = /^mise ERROR/m.test(out.stderr) ? UNREADABLE : problemOf(out);
      known = problem === UNREADABLE ? known : problem;
      continue;
    }
    const output = outputOf(out);
    if ("problem" in output) {
      return output.problem === UNREADABLE ? { problem: known ?? UNREADABLE } : output;
    }

    return { gh, ...output };
  }

  return { problem: known ?? NOT_INSTALLED };
}

async function runGh(gh: string, args: string[], io: BacklogIo): Promise<RunOutput | "not started" | "timeout"> {
  const start = await io.now();
  try {
    return await io.run([gh, ...args], { env: { GH_HOST: "github.com" }, timeoutMs: RUN_MS });
  } catch {
    // A call rejects for both: only its time tells which one it was.
    return (await io.now()) - start < RUN_MS ? "not started" : "timeout";
  }
}

function outputOf(out: RunOutput | "not started" | "timeout"): { stdout: string } | { problem: string } {
  if (out === "timeout") {
    return { problem: TIMEOUT };
  }
  if (out === "not started") {
    return { problem: UNREADABLE };
  }
  if (out.exitCode !== 0) {
    return { problem: problemOf(out) };
  }

  return out.isStdoutTruncated ? { problem: UNREADABLE } : { stdout: out.stdout };
}
