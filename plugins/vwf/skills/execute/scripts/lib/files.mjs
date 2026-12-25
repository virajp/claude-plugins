// The two files that the sessions of one repo share, below
// <root>/<repo>/, both always of the base repo:
//
//   all.json      the run file of /vwf:execute all (all.mjs)
//   landing.lock  the landing lock of every /vwf:execute run
//
// A file is written whole beside its path, then moved there in one step. A
// change of an existing file is made under a guard, a short lock file
// <file>.lock beside it, so that two processes never change it at one time.
// The landing lock itself is made by a link, which fails when the file exists.

import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  linkSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import {
  basename,
  dirname,
  join,
} from "node:path";
import {
  claudePid,
  pidExists,
  sleep,
  startedAt,
} from "./sessions.mjs";

export const ROOT = process.env.VWF_LOG_ROOT || join(homedir(), "Library", "Caches", "vwf");
export const SESSION = process.env.CLAUDE_CODE_SESSION_ID || "nosession";

const GUARD_WAIT = 15_000;
/** A lock with no pid is dead after this time. */
const NO_PID_LIFE = 60 * 60 * 1000;
const POLL = 1000;

/** The cache folder of the repo at `dir`, by the name that log.mjs derives. */
export function cacheDir(dir) {
  const r = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], {
    cwd: dir,
    encoding: "utf8",
  });
  return join(ROOT, r.status === 0 ? basename(dirname(r.stdout.trim())) : basename(dir));
}

/** The text of a file, or null when it does not exist. */
export function readText(file) {
  try {
    return readFileSync(file, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") {
      return null;
    }
    throw e;
  }
}

function parse(text) {
  try {
    const v = JSON.parse(text);
    return v !== null && typeof v === "object" && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

/** Write `value` beside `file`, then `place(temporary)` moves or links it. */
function put(file, value, place) {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, { flag: "wx" });
    return place(tmp);
  } finally {
    rmSync(tmp, { force: true });
  }
}

/** Replace `file` in one step. */
export function writeJson(file, value) {
  put(file, value, (tmp) => renameSync(tmp, file));
}

/** Make `file` in one step; false when it exists. */
function create(file, value) {
  return put(file, value, (tmp) => {
    try {
      linkSync(tmp, file);
      return true;
    } catch (e) {
      if (e.code === "EEXIST") {
        return false;
      }
      throw e;
    }
  });
}

/** Whether the process of a record is gone, or its pid belongs to a later one. */
function processGone({ pid, pid_started: started }) {
  if (!pidExists(pid)) {
    return true;
  }
  const now = typeof started === "string" ? startedAt(pid) : null;
  return now !== null && now !== started;
}

/**
 * Remove a guard whose process is gone. Only the process that makes the one
 * file named by the id of that guard can remove it, so a guard that another
 * process made in the meantime is never removed.
 */
function breakGuard(guard, text) {
  const id = parse(text)?.id;
  const mark = `${guard}.${/^[0-9a-f-]+$/.test(id ?? "") ? id : "unknown"}`;
  if (!create(mark, {})) {
    return;
  }
  try {
    if (readText(guard) === text) {
      rmSync(guard, { force: true });
    }
  } finally {
    rmSync(mark, { force: true });
  }
}

/** Run `fn` as the only process that changes `file`. */
export function guarded(file, fn) {
  const guard = `${file}.lock`;
  const mine = { id: randomUUID(), pid: process.pid, pid_started: startedAt(process.pid) };
  const end = Date.now() + GUARD_WAIT;
  while (!create(guard, mine)) {
    const text = readText(guard);
    if (text !== null && processGone(parse(text) ?? {})) {
      breakGuard(guard, text);
      continue;
    }
    if (Date.now() > end) {
      throw new Error(`${guard} is held by another process; when none of all.mjs or start.mjs runs, remove it`);
    }
    sleep(25);
  }
  try {
    return fn();
  } finally {
    rmSync(guard, { force: true });
  }
}

// --- the landing lock ----------------------------------------------------------

export const lockFile = (base) => join(cacheDir(base), "landing.lock");

/** Whether the lock has no owner any more. A lock with a live owner is never dead. */
function isDead(lock) {
  return Number.isInteger(lock.pid)
    ? processGone(lock)
    : !(Date.now() - Date.parse(lock.at) < NO_PID_LIFE);
}

/** Whether this session holds the lock; with no session id, the pid decides too. */
function isMine(lock, pid) {
  return lock.session === SESSION && (SESSION !== "nosession" || lock.pid === pid);
}

/**
 * Take the landing lock of `base` for `plan`:
 *
 *   { locked: true[, held: true | replaced: { plan, session }] }
 *   { locked: false, holder[, dead: true, reason] }
 *
 * held says that this session had it already: a holder that takes it again and
 * reads no held lost it in between (unlock --force).
 * It waits `wait` seconds at most while the holder is live, and calls
 * `onWait(holder)` at the start of each minute. A dead lock is replaced, except
 * one of another root, or one for which `look(holder)` gives a reason: that
 * result comes at once, with dead true.
 */
export function takeLock({ base, plan, wait = 0, look = () => null, onWait = () => {} }) {
  const file = lockFile(base);
  const pid = claudePid();
  const started = pid === null ? null : startedAt(pid);
  const record = () => ({
    root: base,
    session: SESSION,
    plan,
    pid,
    pid_started: started,
    at: new Date().toISOString(),
  });
  /** Replace the lock that reads `text`; false when it changed. */
  const replace = (text) =>
    guarded(file, () => {
      if (readText(file) !== text) {
        return false;
      }
      writeJson(file, record());
      return true;
    });
  const begin = Date.now();
  let said = -1;
  for (;;) {
    const text = readText(file);
    if (text === null) {
      if (create(file, record())) {
        return { locked: true };
      }
      continue;
    }
    const holder = parse(text);
    if (holder === null) {
      throw new Error(`${file} is not a lock file; examine it, then remove it`);
    }
    if (isDead(holder)) {
      const reason = holder.root === base
        ? look(holder)
        : `the dead lock of ${holder.plan} belongs to another checkout, ${holder.root}`;
      if (reason !== null) {
        return { locked: false, holder, dead: true, reason };
      }
      if (replace(text)) {
        return { locked: true, replaced: { plan: holder.plan, session: holder.session } };
      }
      continue;
    }
    if (isMine(holder, pid)) {
      if (replace(text)) {
        return { locked: true, held: true };
      }
      continue;
    }
    const waited = Date.now() - begin;
    if (waited >= wait * 1000) {
      return { locked: false, holder };
    }
    if (Math.floor(waited / 60_000) > said) {
      said = Math.floor(waited / 60_000);
      onWait(holder);
    }
    sleep(Math.min(POLL, wait * 1000 - waited));
  }
}

/**
 * Remove the lock of `plan`, for the session that holds it only; `force`
 * removes it for the user, also from another session:
 * { unlocked: true } | { unlocked: false, holder }. No lock counts as unlocked.
 */
export function releaseLock({ base, plan, force = false }) {
  const file = lockFile(base);
  if (readText(file) === null) {
    return { unlocked: true };
  }
  const pid = claudePid();
  return guarded(file, () => {
    const text = readText(file);
    if (text === null) {
      return { unlocked: true };
    }
    const holder = parse(text);
    if (holder === null || holder.plan !== plan || !(force || isMine(holder, pid))) {
      return { unlocked: false, holder };
    }
    rmSync(file);
    return { unlocked: true };
  });
}
