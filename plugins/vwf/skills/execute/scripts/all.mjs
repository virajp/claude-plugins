#!/usr/bin/env node
// The run file of /vwf:execute all, and the landing lock of every run.
//
//   <root>/<repo>/all.json      the run: its parent and its plan sessions
//   <root>/<repo>/landing.lock  who claims, merges or runs after-landing steps
//
// <root> is $VWF_LOG_ROOT, default ~/Library/Caches/vwf. <repo> is the name of
// the base repo as log.mjs derives it, also from a member or a worktree.
//
//   node all.mjs open --session <id> --host desktop|cli [--ref <ref>]
//   node all.mjs name <plan>
//   node all.mjs add <plan> --name <name> --host desktop|cli [--ref <ref>]
//   node all.mjs hello <plan> <session id>
//   node all.mjs set <plan> <state> [<detail>]
//   node all.mjs note <to> <from> <text>
//   node all.mjs after <plan> <command>
//   node all.mjs show
//   node all.mjs close
//   node all.mjs address <session id>
//   node all.mjs sender <value>
//   node all.mjs watch [--pong <plan>]…
//   node all.mjs watch --parent
//   node all.mjs lock <plan> [--wait <seconds>]
//   node all.mjs unlock <plan> [--force]
//
// The run file is {format: 1, root, started, ended, parent: {session, ref,
// name, host}, watch, after: [<command>], sessions: [{plan, session, ref, name,
// host, state, detail, started, ended, reported}], notes: [{to, from, text}]}.
// host is desktop or cli. session is the full id, empty before hello; ref is
// what opens the session. Both have letters, digits, _ and - only, with no - at
// the start; a name has no control character and no backslash. state is starting,
// waiting, running, question, landed, failed or stopped. Only the parent calls
// open, add, hello, set, note, after, close and watch without --parent; each
// session can call the others.
//
// open    → {opened: true, kept, run[, warning]}, or {opened: false, reason,
//           parent, root} while another parent is live, or when this session
//           has an entry in the open run, whatever its state: the run then needs
//           a new session. An entry is this session by its session id, by an
//           equal ref, or, with the host cli, by a ref that starts the session
//           id. kept is true when it took over the run of a parent that ended.
// name    → {name}: vwf <plan name> <4 hex characters>, 59 characters at most
// add     → {session}: the new entry; one with no --ref is a refused start,
//           its state failed. It replaces the entry of the plan; notes stay.
// hello, set → {session}: the changed entry
// note    → {note}
// after   → {after}: the whole list, with the after-landing step of the landed
//           plan at its end; one call for each step, a repeated one is kept once
// show    → {run}, null with no run; live is added to the parent and to each
//           session: true, false, or null when `claude agents` fails, which is
//           no proof of an end.
// close   → {run}, with ended
// address → {name}: the present name of a session, or null
// sender  → {member, plan, host, session, ref[, reason]}: who sent a message, by
//           the from-session or the from of its tag, as it is. member is plan
//           (plan names the entry), parent, other (a session that is not in the
//           run), or null: nobody, and reason says why. session is the full id,
//           "" when only a desktop ref is known; ref is what add takes, the
//           local_ id or the short id, never a socket path. The value is a
//           local_ id, a full session id, a short one of 8 hex characters, a
//           ref of the run file, or uds:/tmp/cc-socks/<pid>.sock, whose pid
//           must be live and in the rows of one session of `claude agents`: a
//           live pid of a claude process with no row has the reason "the
//           session is not listed yet", and the caller tries again. When
//           `claude agents` fails, only a local_ id and a full id are known.
//           The path is not opened. A
//           new process can have the pid of an old one, so a pid is never kept,
//           and the session of its row must be the session of the entry; with
//           none known yet, the ref of a cli entry must start it.
// watch   → {reason, plan, session} at the first new reason, read each 20
//           seconds: not-live, prompt (it waits at a prompt), no-hello (none in
//           five minutes), quiet (running, idle, and its action log is 30
//           minutes old), or no-pong (with --pong, one flag for each session
//           that got a PING: that log did not change in five minutes). A reason
//           that was given is in the reported list of the session, and comes
//           again only after its condition ended. The first watch with --pong
//           for a plan puts {ping, log} into that list, its own time and the
//           time of the log, so a later watch with --pong goes on counting. It
//           goes when the log changed, when no-pong was given, and at a watch
//           with no --pong for that plan. With
//           --parent it reads the parent alone and writes nothing: not-live
//           when the parent is not live, or its run ended. reason is null when
//           `claude agents` failed five times in a row, or when there is
//           nothing to watch; message says which.
// lock    → {locked: true[, held: true][, replaced: {plan, session}]} or
//           {locked: false, holder[, dead: true, reason]}. held says that this
//           session had it already; replaced names the owner of a dead lock.
//           A dead lock of another root is not replaced. With no session id
//           and no claude process with a known start, nothing identifies the
//           session: exit 2, with the reason on stderr and no JSON.
// unlock  → {unlocked: true}, also with no lock, or {unlocked: false, holder}.
//           --force is for the user: it removes the lock of another session.
//
// It prints one JSON object on stdout; warnings go to stderr. Exit 0; 1 when
// the answer is no (opened, locked or unlocked false, a null name or reason, a
// sender that is no member, no open run to change); 2 on a usage or internal
// error, with nothing on stdout.

import { randomBytes } from "node:crypto";
import {
  readFileSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import {
  planName,
  resolveBase,
} from "../../plan-management/scripts/lib/queue.mjs";
import { ID_RE } from "../../plan-management/scripts/lib/schema.mjs";
import {
  cacheDir,
  guarded,
  readText,
  releaseLock,
  ROOT,
  takeLock,
  writeJson,
} from "./lib/files.mjs";
import {
  agents,
  commandOf,
  isLive,
  liveRows,
  pidExists,
  sleep,
} from "./lib/sessions.mjs";

const USAGE = `usage:
  all.mjs open --session <id> --host desktop|cli [--ref <ref>]
  all.mjs name <plan>
  all.mjs add <plan> --name <name> --host desktop|cli [--ref <ref>]
  all.mjs hello <plan> <session id>
  all.mjs set <plan> <state> [<detail>]
  all.mjs note <to> <from> <text>
  all.mjs after <plan> <command>
  all.mjs show
  all.mjs close
  all.mjs address <session id>
  all.mjs sender <value>
  all.mjs watch [--pong <plan>… | --parent]
  all.mjs lock <plan> [--wait <seconds>]
  all.mjs unlock <plan> [--force]`;

const HOSTS = ["desktop", "cli"];
const FINAL = ["landed", "failed", "stopped"];
const STATES = ["starting", "waiting", "running", "question", ...FINAL];
const NAME_MAX = 59;

const LOCAL_RE = /^local_[A-Za-z0-9_-]+$/;
const FULL_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const SHORT_RE = /^[0-9a-f]{8}$/;
/** The socket of a session in a terminal, as Claude Code names it: its pid is the name of the file. */
const SOCKET_RE = /^uds:(?:\/private)?\/tmp\/cc-socks(?:-(?:0|[1-9]\d*))?\/([1-9]\d{0,9})\.sock$/;

const MINUTE = 60_000;
/** The time between two looks of watch; a test shortens it. */
const INTERVAL = Number(process.env.VWF_WATCH_INTERVAL_MS) || 20_000;
/** The time that a session has to answer a PING. */
const PONG_WAIT = 5 * MINUTE;
/** The age of an action log at which its session is silent. */
const SILENT = 30 * MINUTE;
const TRIES = 5;
/** `claude agents` can list a session later than its start. */
const LISTED = MINUTE;

class UsageError extends Error {}

const now = () => new Date().toISOString();
const age = (time) => Date.now() - Date.parse(time);

function warn(msg) {
  process.stderr.write(`all.mjs: ${msg}\n`);
}

/** The positional values and the flags of a verb; a flag of `spec` takes a value when it is true, and each of its values when it is "many". */
function parse(args, count, spec = {}) {
  const values = args.slice(0, count);
  const flags = {};
  if (values.length < count) {
    throw new UsageError(USAGE);
  }
  for (let i = count; i < args.length; i++) {
    const key = args[i].slice(2);
    if (!args[i].startsWith("--") || !Object.hasOwn(spec, key) || (Object.hasOwn(flags, key) && spec[key] !== "many")) {
      throw new UsageError(USAGE);
    }
    if (spec[key]) {
      const v = args[++i];
      if (v === undefined || v === "" || v.startsWith("--")) {
        throw new UsageError(USAGE);
      }
      flags[key] = spec[key] === "many" ? [...flags[key] ?? [], v] : v;
    } else {
      flags[key] = true;
    }
  }
  return { values, flags };
}

function safe(what, value) {
  if (typeof value !== "string" || !ID_RE.test(value)) {
    throw new UsageError(`${what} must match ${ID_RE}`);
  }
  return value;
}

/** A session id or a ref: an id that a command cannot read as an option. */
function safeSession(what, value) {
  if (safe(what, value).startsWith("-")) {
    throw new UsageError(`${what} must not start with -`);
  }
  return value;
}

function hostOf(value) {
  if (!HOSTS.includes(value)) {
    throw new UsageError(`--host is ${HOSTS.join(" or ")}`);
  }
  return value;
}

/** The value of --ref, "" with none. A person types it in a command later, so it is an id only. */
const refOf = (value) => value === undefined ? "" : safeSession("--ref", value);

// --- the run file --------------------------------------------------------------

const base = () => resolveBase(process.cwd());
const runFile = (dir) => join(cacheDir(dir), "all.json");

function parseRun(file, text) {
  if (text === null) {
    return null;
  }
  let run;
  try {
    run = JSON.parse(text);
  } catch {
    throw new Error(`${file} is not valid JSON`);
  }
  if (run?.format !== 1 || !Array.isArray(run.sessions) || !Array.isArray(run.notes)) {
    throw new Error(`${file} is not a run file of format 1`);
  }
  return run;
}

const readRun = (file) => parseRun(file, readText(file));
const isOpen = (run) => run !== null && !run.ended;

class NoRun extends Error {}

/** Change the open run under the guard, and return what `edit` returns. */
function change(file, edit) {
  return guarded(file, () => {
    const run = readRun(file);
    if (!isOpen(run)) {
      throw new NoRun("no run is open: call open first");
    }
    const out = edit(run);
    writeJson(file, run);
    return out;
  });
}

function entryOf(run, plan) {
  const entry = run.sessions.find((s) => s.plan === plan);
  if (!entry) {
    throw new UsageError(`${plan} has no session in the run`);
  }
  return entry;
}

// --- the verbs -----------------------------------------------------------------

/** Whether an entry is the session with this full id and ref. A cli ref is the start of the id. */
const isSession = (entry, session, ref) =>
  entry.session === session
  || (entry.ref !== "" && (entry.ref === ref || (entry.host === "cli" && session.startsWith(entry.ref))));

/** Each verb returns [exit code, value]. */
function open(args) {
  const { flags } = parse(args, 0, { session: true, host: true, ref: true });
  const session = safeSession("--session", flags.session);
  const host = hostOf(flags.host);
  const ref = refOf(flags.ref);
  const root = base();
  const file = runFile(root);
  for (;;) {
    const text = readText(file);
    const old = parseRun(file, text);
    const rows = agents();
    const refuse = (reason) => [1, { opened: false, reason, parent: old.parent, root: old.root }];
    let warning;
    if (isOpen(old) && old.parent.session !== session) {
      const live = isLive(rows, old.parent);
      if (live) {
        return refuse(`the session ${old.parent.name || old.parent.session} already runs all in ${old.root}`);
      }
      if (live === null) {
        warning = `claude agents failed, so nothing shows whether the parent ${old.parent.session} still runs`;
      }
    }
    const own = isOpen(old) ? old.sessions.find((s) => isSession(s, session, ref)) : undefined;
    if (own) {
      return refuse(
        `this session has the plan ${own.plan} of the run in ${old.root}: type /vwf:execute all there, in a new session`,
      );
    }
    const kept = isOpen(old) && old.root === root;
    if (isOpen(old) && !kept && old.sessions.some((s) => isLive(rows, s))) {
      return refuse(`a plan session of the run in ${old.root} is live`);
    }
    const name = rows === null ? "" : liveRows(rows, { session })[0]?.name ?? "";
    const parent = { session, ref, name, host };
    const run = kept
      ? { ...old, parent }
      : { format: 1, root, started: now(), ended: "", parent, watch: null, after: [], sessions: [], notes: [] };
    const written = guarded(file, () => {
      if (readText(file) !== text) {
        return false;
      }
      writeJson(file, run);
      return true;
    });
    if (written) {
      return [0, { opened: true, kept, run: withLive(run, rows), ...(warning ? { warning } : {}) }];
    }
  }
}

function name(args) {
  const { values: [plan] } = parse(args, 1);
  const tail = ` ${randomBytes(2).toString("hex")}`;
  const head = `vwf ${planName(safe("the plan", plan))}`;
  return [0, { name: head.slice(0, NAME_MAX - tail.length) + tail }];
}

function add(args) {
  const { values: [plan], flags } = parse(args, 1, { name: true, host: true, ref: true });
  safe("the plan", plan);
  const host = hostOf(flags.host);
  if (flags.name === undefined) {
    throw new UsageError(USAGE);
  }
  if (/[\p{Cc}\\]/u.test(flags.name)) {
    throw new UsageError("--name must have no control character and no backslash");
  }
  const ref = refOf(flags.ref);
  const started = now();
  const refused = ref === "";
  const entry = {
    plan,
    session: "",
    ref,
    name: flags.name,
    host,
    state: refused ? "failed" : "starting",
    detail: refused ? "the start was refused" : "",
    started,
    ended: refused ? started : "",
    reported: [],
  };
  change(runFile(base()), (run) => {
    const at = run.sessions.findIndex((s) => s.plan === plan);
    run.sessions.splice(at < 0 ? run.sessions.length : at, 1, entry);
  });
  return [0, { session: entry }];
}

function hello(args) {
  const { values: [plan, session] } = parse(args, 2);
  safeSession("the session id", session);
  return [
    0,
    change(runFile(base()), (run) => {
      const entry = entryOf(run, plan);
      entry.session = session;
      return { session: entry };
    }),
  ];
}

function set(args) {
  const [plan, state, detail = "", ...rest] = args;
  if (plan === undefined || rest.length > 0) {
    throw new UsageError(USAGE);
  }
  if (!STATES.includes(state)) {
    throw new UsageError(`the state is one of ${STATES.join(", ")}`);
  }
  return [
    0,
    change(runFile(base()), (run) => {
      const entry = entryOf(run, plan);
      Object.assign(entry, { state, detail, ended: FINAL.includes(state) ? entry.ended || now() : "" });
      return { session: entry };
    }),
  ];
}

function note(args) {
  const { values: [to, from, text] } = parse(args, 3);
  const entry = { to: safe("<to>", to), from: safe("<from>", from), text };
  change(runFile(base()), (run) => {
    run.notes.push(entry);
  });
  return [0, { note: entry }];
}

function after(args) {
  const { values: [plan, command] } = parse(args, 2);
  if (command.trim() === "") {
    throw new UsageError(USAGE);
  }
  return [
    0,
    change(runFile(base()), (run) => {
      entryOf(run, plan);
      if (!run.after.includes(command)) {
        run.after.push(command);
      }
      return { after: run.after };
    }),
  ];
}

function withLive(run, rows) {
  const mark = (who) => ({ ...who, live: isLive(rows, who) });
  return { ...run, parent: mark(run.parent), sessions: run.sessions.map(mark) };
}

function show(args) {
  parse(args, 0);
  const run = readRun(runFile(base()));
  return [0, { run: run === null ? null : withLive(run, agents()) }];
}

function close(args) {
  parse(args, 0);
  return [
    0,
    change(runFile(base()), (run) => {
      stopWatch(run.watch);
      Object.assign(run, { ended: now(), watch: null });
      return { run };
    }),
  ];
}

function address(args) {
  const { values: [session] } = parse(args, 1);
  const rows = agents();
  if (rows === null) {
    warn("claude agents failed");
  }
  const who = { session: safeSession("the session id", session) };
  const row = liveRows(rows ?? [], who)[0] ?? rows?.find((r) => r.sessionId === session);
  const found = typeof row?.name === "string" && row.name !== "" ? row.name : null;
  return [found === null ? 1 : 0, { name: found }];
}

const isSafe = (id) => typeof id === "string" && ID_RE.test(id) && !id.startsWith("-");

/** The full id of the one session that `rows` are of, or null. */
function onlySession(rows) {
  const ids = new Set(rows.map((r) => r.sessionId));
  const [id] = ids;
  return ids.size === 1 && isSafe(id) ? id : null;
}

/** The short id of a session: that of its row, else the start of the full id. */
function shortId(session, rows) {
  const id = rows?.find((r) => r.sessionId === session)?.id;
  return isSafe(id) && session.startsWith(id) ? id : session.slice(0, 8);
}

/** Whether a member of the run is the session with this full id. Its own session id decides when it is known. */
const hasId = (who, session) =>
  who.session ? who.session === session : who.host === "cli" && who.ref !== "" && session.startsWith(who.ref);

function sender(args) {
  const { values: [value] } = parse(args, 1);
  const nobody = (reason) => [1, { member: null, plan: null, host: "", session: "", ref: "", reason }];
  const pid = Number(value.match(SOCKET_RE)?.[1] ?? 0);
  const local = LOCAL_RE.test(value);
  if (pid === 0 && !local && (!isSafe(value) || value.startsWith("local_"))) {
    return nobody("the value is no session id and no socket path of a session");
  }
  const run = readRun(runFile(base()));
  if (run === null) {
    return nobody("there is no run");
  }
  const everyone = [{ ...run.parent, plan: null }, ...run.sessions];
  const full = FULL_RE.test(value);
  if (pid === 0 && !local && !full && !SHORT_RE.test(value) && !everyone.some((who) => who.ref === value)) {
    return nobody("the value is no session id and no ref of the run");
  }
  const rows = local ? null : agents();
  if (rows === null && !local && !full) {
    return nobody("claude agents failed");
  }
  let session = "";
  if (pid !== 0) {
    const mine = rows.filter((r) => r.pid === pid);
    // With no command from ps, nothing shows that another program has the pid.
    if (mine.length === 0 && pidExists(pid) && /claude|^$/i.test(commandOf(pid))) {
      return nobody("the session is not listed yet");
    }
    session = pidExists(pid) ? onlySession(mine) : null;
    if (session === null) {
      return nobody("the pid of the socket is not that of one live session");
    }
  } else if (full) {
    session = value;
  } else if (!local) {
    const started = rows.filter((r) => typeof r.sessionId === "string" && r.sessionId.startsWith(value));
    session = onlySession(started) ?? "";
    if (started.length > 0 && session === "") {
      return nobody("more than one session has an id that starts with the value");
    }
  }
  // With no row, a short id is only the ref or the start of the id of a member.
  const found = everyone.filter((who) =>
    session !== ""
      ? hasId(who, session)
      : who.ref === value || (!local && who.host === "cli" && who.session.startsWith(value))
  );
  if (found.length > 1) {
    return nobody("the value is the id of more than one member of the run");
  }
  if (found.length === 1) {
    const [who] = found;
    const id = who.session || session;
    return [0, {
      member: who.plan === null ? "parent" : "plan",
      plan: who.plan,
      host: who.host,
      session: id,
      ref: who.ref || (who.host === "cli" ? shortId(id, rows) : ""),
    }];
  }
  if (!local && session === "") {
    return nobody("no session has this id");
  }
  if (everyone.some((who) => who.host === "cli" && who.ref !== "" && session.startsWith(who.ref))) {
    return nobody("the id starts with the ref of a member of the run that is another session");
  }
  return [1, {
    member: "other",
    plan: null,
    host: local ? "desktop" : "cli",
    session,
    ref: local ? value : shortId(session, rows),
  }];
}

// --- watch ---------------------------------------------------------------------

/** Stop an earlier watch; a pid that another program has now is left alone. */
function stopWatch(pid) {
  if (!Number.isInteger(pid) || pid === process.pid || !/all\.mjs watch\b/.test(commandOf(pid))) {
    return;
  }
  try {
    process.kill(pid);
  } catch {
    // It ended by itself.
  }
}

/** The time of the last line of a session's action log, or null with no log. */
function logTime(dir, entry) {
  let file = join(dir, `${entry.plan}.jsonl`);
  try {
    // The marker of log.mjs: a plan of a member has its log below the member's name.
    file = readFileSync(join(ROOT, "active", entry.session || "none"), "utf8").split("\n")[0].trim() || file;
  } catch {
    // No marker: the log of the base repo.
  }
  try {
    return statSync(file).mtimeMs;
  } catch {
    return null;
  }
}

/** The reasons that hold for a session now, in the order of the usage text. */
function reasonsOf(entry, rows, dir) {
  const mine = liveRows(rows, entry);
  const out = [];
  if (mine.length === 0 && (entry.session !== "" || age(entry.started) > LISTED)) {
    out.push("not-live");
  }
  if (mine.some((r) => r.waitingFor)) {
    out.push("prompt");
  }
  if (entry.session === "" && age(entry.started) >= 5 * MINUTE) {
    out.push("no-hello");
  }
  const time = logTime(dir, entry);
  if (
    entry.state === "running"
    && time !== null
    && Date.now() - time >= SILENT
    && mine.some((r) => r.status === "idle")
  ) {
    out.push("quiet");
  }
  return out;
}

/** The record of a PING in a reported list: {ping, log}. */
const isPing = (r) => typeof r === "object" && r !== null;

/**
 * At the start of a watch: go on with the count of a PING, start one, or drop
 * it. A log that is not silent answers the PING, so it starts no count.
 */
function countPing(entry, pinged, time) {
  const old = entry.reported.find(isPing);
  if (old && (!pinged || old.log !== time)) {
    entry.reported = entry.reported.filter((r) => !isPing(r));
  } else if (!old && pinged && time !== null && Date.now() - time >= SILENT) {
    entry.reported.push({ ping: now(), log: time });
  }
}

const NOTHING = { reason: null, plan: null, session: null };

/** Look until `look(rows)` gives a result; five failed reads in a row end it. */
function looking(look) {
  let failed = 0;
  for (;;) {
    const rows = agents();
    failed = rows === null ? failed + 1 : 0;
    if (failed === TRIES) {
      return [1, { ...NOTHING, message: `claude agents failed ${TRIES} times in a row` }];
    }
    const out = rows === null ? null : look(rows);
    if (out !== null) {
      return out;
    }
    sleep(INTERVAL);
  }
}

function watchParent(file) {
  return looking((rows) => {
    const run = readRun(file);
    return isOpen(run) && isLive(rows, run.parent)
      ? null
      : [0, { reason: "not-live", plan: null, session: run?.parent.session ?? null }];
  });
}

function watch(args) {
  const { flags } = parse(args, 0, { parent: false, pong: "many" });
  if (flags.parent && flags.pong) {
    throw new UsageError(USAGE);
  }
  const file = runFile(base());
  if (flags.parent) {
    return watchParent(file);
  }
  const dir = cacheDir(base());
  const pinged = flags.pong ?? [];
  change(file, (run) => {
    pinged.forEach((plan) => entryOf(run, plan));
    stopWatch(run.watch);
    run.watch = process.pid;
    for (const entry of run.sessions) {
      countPing(entry, pinged.includes(entry.plan), logTime(dir, entry));
    }
  });
  return looking((rows) => {
    const run = readRun(file);
    if (!isOpen(run) || run.watch !== process.pid) {
      return [1, { ...NOTHING, message: "the run ended, or another watch took over" }];
    }
    return change(file, (run) => {
      let found = null;
      for (const entry of run.sessions) {
        if (FINAL.includes(entry.state)) {
          continue;
        }
        const reasons = reasonsOf(entry, rows, dir);
        const time = logTime(dir, entry);
        entry.reported = entry.reported.filter((r) => !isPing(r) || r.log === time);
        const count = entry.reported.find(isPing);
        if (count && age(count.ping) >= PONG_WAIT) {
          reasons.push("no-pong");
        }
        // no-pong ends with the silence that it is about.
        const over = (r) => r === "no-pong" ? !reasons.includes("quiet") : !reasons.includes(r);
        entry.reported = entry.reported.filter((r) => isPing(r) || !over(r));
        const reason = found === null ? reasons.find((r) => !entry.reported.includes(r)) : undefined;
        if (reason !== undefined) {
          if (reason === "no-pong") {
            entry.reported = entry.reported.filter((r) => !isPing(r));
          }
          entry.reported.push(reason);
          found = [0, { reason, plan: entry.plan, session: entry.session }];
        }
      }
      return found;
    });
  });
}

// --- the landing lock ------------------------------------------------------------

function lock(args) {
  const { values: [plan], flags } = parse(args, 1, { wait: true });
  if (flags.wait !== undefined && !/^\d+$/.test(flags.wait)) {
    throw new UsageError("--wait takes a number of seconds");
  }
  const out = takeLock({ base: base(), plan: safe("the plan", plan), wait: Number(flags.wait ?? 0) });
  return [out.locked ? 0 : 1, out];
}

function unlock(args) {
  const { values: [plan], flags } = parse(args, 1, { force: false });
  const out = releaseLock({ base: base(), plan: safe("the plan", plan), force: flags.force });
  return [out.unlocked ? 0 : 1, out];
}

const VERBS = { open, name, add, hello, set, note, after, show, close, address, sender, watch, lock, unlock };

const [verb, ...rest] = process.argv.slice(2);
try {
  if (!Object.hasOwn(VERBS, verb ?? "")) {
    throw new UsageError(USAGE);
  }
  const [code, value] = VERBS[verb](rest);
  process.stdout.write(`${JSON.stringify(value)}\n`);
  process.exitCode = code;
} catch (e) {
  warn(e.message);
  process.exitCode = e instanceof NoRun ? 1 : 2;
}
