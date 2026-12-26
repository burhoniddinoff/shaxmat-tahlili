// Stockfish 19 (lite NNUE, WebAssembly) in Web Workers, driven over UCI.
//
// A pool of engines with one search thread each. A search is one position on one worker, so a
// game review spreads its positions over the pool instead of running one multi-threaded search at
// a time: at review depths Lazy SMP adds almost nothing, while whole positions scale with the cores
// (measured on a 6-core PC, 88 positions at depth 16: 100 s on one 8-thread engine, 12-14 s on six workers).
//
// - Workers start on demand: the first one alone (so the engine file is downloaded once), the
//   others when it is up. All but the first are shut down once the pool has been idle a while.
// - `priority` searches (Position tab, engine moves) go ahead of queued review positions.
// - `fresh` searches start from a cleared hash table, so the result does not depend on what that
//   worker searched before, nor on the pool size (only a search cut short by `maxTime` can differ).
// - `signal` (AbortSignal) cancels a queued or running search.

export const MATE = 10000;

const SINGLE = "sf/stockfish-19-lite-single.js";
// Needs SharedArrayBuffer (a cross-origin isolated page). With its one search thread it does the
// same search as SINGLE, node for node, about 15% faster; but every instance reserves 2 GB of
// address space, so phones and tablets stay on SINGLE.
const THREADED = "sf/stockfish-19-lite.js";
const BOOT_MS = 60000;  // the first worker may take this long to come up: it downloads the engine
const JOIN_MS = 20000;  // the others find it in the browser's cache
const IDLE_MS = 30000;  // extra workers are shut down after this long without work
const HUNG_MS = 10000;  // a worker that stays silent this long past its deadline is dead

const abortError = () => { const e = new Error("aborted"); e.name = "AbortError"; return e; };

// Half of the logical cores: past the physical cores there is little left to gain, and the page
// (and the rest of the computer) stays responsive. Phones and low-memory devices get fewer,
// smaller engines. localStorage "workers" overrides the count (for testing).
function poolConfig() {
  const nav = typeof navigator !== "undefined" ? navigator : {};
  const ua = nav.userAgent || "";
  const cores = nav.hardwareConcurrency || 2;
  const mem = nav.deviceMemory || 0; // GB; Chromium only, reported as at most 8
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1); // the latter is an iPad
  let size = Math.max(1, Math.min(mobile ? 4 : 6, Math.floor(cores / 2)));
  if (mem && mem <= 2) size = Math.min(size, 2);
  else if (mem && mem <= 4) size = Math.min(size, 3);
  try {
    const forced = parseInt(localStorage.getItem("workers"), 10);
    if (forced > 0) size = Math.min(16, forced);
  } catch (e) { }
  const shared = typeof self !== "undefined" && self.crossOriginIsolated === true && typeof SharedArrayBuffer !== "undefined";
  return { size, hash: mobile || (mem && mem <= 4) ? 16 : 32, file: shared && !mobile ? THREADED : SINGLE };
}

// One Stockfish worker; runs one search at a time.
class Sf {
  constructor(file, hash, patience) {
    this.file = file;
    this.hash = hash;
    this.patience = patience; // ms it may take to start
    this.w = null;
    this.ready = null;
    this.booted = false;
    this.dead = false;
    this.onLine = null;  // current search's line handler
    this.onFail = null;  // current search's failure handler
    this.abort = null;   // ends the current search early
    this.multipv = 0;
    this.task = null;    // owned by the pool: what this worker is busy with
  }

  send(cmd) { if (this.w) this.w.postMessage(cmd); }

  start() {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve, reject) => {
      let w, timer = null;
      try { w = new Worker(this.file); } catch (e) { this.dead = true; reject(e); return; }
      this.w = w;
      w.onmessage = ev => {
        const line = typeof ev.data === "string" ? ev.data : String(ev.data);
        if (!this.booted) {
          if (line === "uciok") {
            if (this.file === THREADED) this.send("setoption name Threads value 1");
            this.send(`setoption name Hash value ${this.hash}`);
            this.send("isready");
          } else if (line === "readyok") { clearTimeout(timer); this.booted = true; resolve(); }
          return;
        }
        if (this.onLine) this.onLine(line);
      };
      const fail = err => {
        clearTimeout(timer);
        const e = new Error("Stockfish: " + ((err && (err.message || err.type)) || "engine error"));
        const onFail = this.onFail;
        this.kill();
        if (!this.booted) reject(e); else if (onFail) onFail(e);
      };
      w.onerror = e => { if (e.preventDefault) e.preventDefault(); fail(e); };
      w.onmessageerror = fail;
      // a worker that cannot get its memory may die without an error event
      timer = setTimeout(() => fail({ message: "did not start" }), this.patience);
      this.send("uci");
    });
    return this.ready;
  }

  kill() {
    this.dead = true;
    try { if (this.w) this.w.terminate(); } catch (e) { }
    this.w = null;
    this.onLine = this.onFail = this.abort = null;
  }

  // -> Promise<{cp:number, mate:(number|null), pv:string[]}[]>, best line first, scores relative to the side to move
  // cancelled(): asked once the worker is up, so a search given up meanwhile is not run at all
  search({ fen, moves, depth, multipv, maxTime, fresh }, cancelled) {
    if (this.dead) return Promise.reject(new Error("Stockfish: worker is gone"));
    return this.start().then(() => new Promise((resolve, reject) => {
      if (cancelled && cancelled()) { resolve([]); return; }
      const lines = new Map();
      let going = false, aborted = false, timer = null;
      const finish = () => { clearTimeout(timer); this.onLine = this.onFail = this.abort = null; };
      const hung = () => { const f = this.onFail; this.kill(); if (f) f(new Error("Stockfish: no answer")); };
      this.onFail = err => { finish(); reject(err); };
      this.abort = () => { aborted = true; if (going) this.send("stop"); };
      const go = () => {
        going = true;
        const ms = Math.round(maxTime * 1000);
        clearTimeout(timer);
        // safety net: "movetime" should end the search by itself
        timer = setTimeout(() => { this.send("stop"); timer = setTimeout(hung, HUNG_MS); }, ms + 4000);
        this.send(`position fen ${fen}` + (moves.length ? " moves " + moves.join(" ") : ""));
        this.send(`go depth ${depth} movetime ${ms}`);
      };
      this.onLine = line => {
        if (!going) {
          if (line !== "readyok") return;
          if (aborted) { finish(); resolve([]); } else go();
          return;
        }
        if (line.startsWith("bestmove")) {
          finish();
          const out = [...lines.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
          if (!out.length) {
            const bm = line.split(/\s+/)[1];
            out.push({ cp: 0, mate: null, pv: bm && bm !== "(none)" ? [bm] : [] });
          }
          resolve(out);
          return;
        }
        if (!line.startsWith("info ") || line.indexOf(" pv ") < 0 || line.indexOf(" score ") < 0) return;
        const tok = line.split(/\s+/);
        let k = 1, cp = null, mate = null, bound = false, pv = [];
        for (let i = 1; i < tok.length; i++) {
          const t = tok[i];
          if (t === "multipv") k = +tok[++i];
          else if (t === "score") {
            const kind = tok[++i], v = +tok[++i];
            if (kind === "cp") cp = v; else if (kind === "mate") mate = v;
            if (tok[i + 1] === "lowerbound" || tok[i + 1] === "upperbound") { bound = true; i++; }
          } else if (t === "pv") { pv = tok.slice(i + 1); break; }
        }
        if (bound && lines.has(k)) return;
        if (mate !== null) cp = mate > 0 ? MATE - mate : -MATE - mate;
        if (cp === null) return;
        lines.set(k, { cp, mate, pv });
      };
      timer = setTimeout(hung, HUNG_MS);
      if (this.multipv !== multipv) { this.send(`setoption name MultiPV value ${multipv}`); this.multipv = multipv; }
      if (fresh) this.send("ucinewgame");
      this.send("isready"); // answered once the options / cleared hash are in place
    }));
  }
}

export class Engine {
  constructor() {
    const { size, hash, file } = poolConfig();
    this.size = size;   // most workers to run at once
    this.hash = hash;   // MB per worker
    this.file = file;   // engine build the workers run
    this.pool = [];
    this.queue = [];
    this.idle = null;
  }

  get label() { return `Stockfish 19 lite · ${this.size} ${this.size > 1 ? "workers" : "worker"}`; }

  /**
   * Search one position.
   * @param {string} fen     root position (FEN)
   * @param {string[]} moves moves (UCI) played from fen, so the engine sees repetitions
   * @returns {Promise<{cp:number, mate:(number|null), pv:string[]}[]>} relative to side to move, best first
   */
  analyse({ fen, moves = [], depth = 16, multipv = 2, maxTime = 3.0, priority = false, fresh = false, signal = null } = {}) {
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) { reject(abortError()); return; }
      const task = { args: { fen, moves, depth, multipv, maxTime, fresh }, priority, resolve, reject, sf: null, tries: 0, done: false, cancelled: false, off: null };
      if (signal) {
        const onAbort = () => this._cancel(task);
        signal.addEventListener("abort", onAbort, { once: true });
        task.off = () => signal.removeEventListener("abort", onAbort);
      }
      this._enqueue(task);
      this._pump();
    });
  }

  _enqueue(task, first = false) {
    if (first) { this.queue.unshift(task); return; }
    if (!task.priority) { this.queue.push(task); return; }
    let i = 0;
    while (i < this.queue.length && this.queue[i].priority) i++;
    this.queue.splice(i, 0, task);
  }

  _settle(task, err, lines) {
    if (task.done) return;
    task.done = true;
    if (task.off) task.off();
    if (err) task.reject(err); else task.resolve(lines);
  }

  _cancel(task) {
    if (task.done) return;
    task.cancelled = true;
    const i = this.queue.indexOf(task);
    if (i >= 0) this.queue.splice(i, 1);
    else if (task.sf && task.sf.abort) task.sf.abort(); // the worker is free again once it answers
    this._settle(task, abortError());
  }

  _pump() {
    clearTimeout(this.idle);
    this.idle = null;
    this.pool = this.pool.filter(sf => !sf.dead);
    while (this.queue.length) {
      let sf = this.pool.find(s => !s.task); // lowest free worker: lone requests keep landing on the same hash table
      if (!sf) {
        if (this.pool.length >= this.size) break;
        if (this.pool.length && !this.pool.some(s => s.booted)) break; // the first worker is still starting
        sf = new Sf(this.file, this.hash, this.pool.length ? JOIN_MS : BOOT_MS);
        this.pool.push(sf);
        if (this.pool.length === 1) sf.start().then(() => this._pump(), () => { }); // now the others may start
      }
      this._run(sf, this.queue.shift());
    }
    if (this.pool.length > 1 && !this.queue.length && this.pool.every(sf => !sf.task)) this.idle = setTimeout(() => this._trim(), IDLE_MS);
  }

  _run(sf, task) {
    sf.task = task;
    task.sf = sf;
    sf.search(task.args, () => task.cancelled).then(lines => {
      sf.task = task.sf = null;
      this._settle(task, null, lines);
      this._pump();
    }, err => {
      // the worker died or never came up: drop it, and give the search one more go on another one
      sf.task = task.sf = null;
      const booted = sf.booted;
      sf.kill();
      this.pool = this.pool.filter(s => s !== sf);
      if (!booted && this.pool.length) this.size = this.pool.length; // no room for more workers
      else if (!booted && this.file !== SINGLE) { this.file = SINGLE; task.tries = 0; } // the threaded build does not start here
      else task.tries++;
      if (!task.done) {
        if (task.tries < 2) this._enqueue(task, true);
        else this._settle(task, err);
      }
      this._pump();
    });
  }

  _trim() {
    this.idle = null;
    if (this.queue.length || this.pool.some(sf => sf.task)) return;
    for (const sf of this.pool.splice(1)) sf.kill();
  }
}
