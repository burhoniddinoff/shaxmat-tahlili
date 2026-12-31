// The /api/* routes of the page, answered inside the browser.
// chess.com public API is called straight from the browser (it sends CORS *),
// reviews are kept in IndexedDB, analysis runs in Stockfish WASM.
import { Engine } from "./engine.js";
import * as R from "./review.js";
import * as Stats from "./stats.js";
import * as Pgn from "./pgn.js";

const { fail } = Pgn; // an error with a code: the page says it in the visitor's language

const engine = new Engine();
window.ENGINE_INFO = () => engine.label;

// ---------------------------------------------------------------- storage (IndexedDB)
const DB_NAME = "shaxmat-tahlili", STORE = "reviews";
let _db = null;
function db() {
  if (_db) return _db;
  _db = new Promise((resolve, reject) => {
    const rq = indexedDB.open(DB_NAME, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, { keyPath: "key" });
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => { _db = null; reject(rq.error); };
  });
  return _db;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode), st = t.objectStore(STORE);
    const rq = fn(st);
    t.oncomplete = () => resolve(rq && rq.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error("IndexedDB abort"));
  });
}
const dbGet = key => tx("readonly", st => st.get(key));
const dbPut = val => tx("readwrite", st => st.put(val));
const dbKeys = () => tx("readonly", st => st.getAllKeys());
const dbAll = () => tx("readonly", st => st.getAll());

// Asks the browser not to clear the saved reviews when the disk runs low. Once: Firefox asks the user.
function keepStorage() {
  try {
    if (!navigator.storage || !navigator.storage.persist || localStorage.getItem("persistAsked")) return;
    localStorage.setItem("persistAsked", "1");
    navigator.storage.persist().catch(() => { });
  } catch (e) { }
}

// ---------------------------------------------------------------- chess.com
async function fetchSite(url, accept, missing = "nick") { // missing: what it means when the site has no such page
  const site = new URL(url).hostname.replace(/^api\./, "");
  let r;
  try { r = await fetch(url, { headers: { Accept: accept } }); } catch (e) { throw fail("net", site); }
  if (!r.ok) throw r.status === 404 ? fail(missing, site) : r.status === 429 ? fail("busy", site) : fail("site", site, r.status);
  return r;
}
const httpCache = new Map();
async function fetchJson(url, ttl = 600, lines = false) { // lines: one JSON object per line (lichess)
  const hit = httpCache.get(url);
  if (hit && Date.now() - hit[0] < ttl * 1000) return hit[1];
  const r = await fetchSite(url, lines ? "application/x-ndjson" : "application/json");
  const data = lines ? (await r.text()).split("\n").filter(x => x.trim()).map(x => JSON.parse(x)) : await r.json();
  httpCache.set(url, [Date.now(), data]);
  return data;
}

function gameId(url) {
  const m = /\/game\/(\w+)\/(\d+)/.exec(url || "");
  return m ? `${m[1]}_${m[2]}` : null;
}

const DEPTHS = [20, 18, 16, 14, 12];
async function cachedSummary(gid, keys) {
  if (!gid) return null;
  for (const d of DEPTHS) {
    const k = `${gid}_d${d}`;
    if (keys && !keys.has(k)) continue;
    const r = await dbGet(k).catch(() => null);
    if (r) return { depth: d, accuracy: r.summary.accuracy, counts: r.summary.counts };
  }
  return null;
}

const DRAWS = new Set(["agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"]);
// `cached`: the list as it was fetched last, however old: only the "analysed" marks are wanted anew
async function listGames(user, month, cached) {
  user = user.trim().toLowerCase();
  const arch = (await fetchJson(`https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/archives`)).archives || [];
  const months = arch.map(a => a.split("/games/")[1]);
  if (!months.length) return { months: [], month: null, games: [] };
  month = months.includes(month) ? month : months[months.length - 1];
  const isCurrent = month === months[months.length - 1];
  const data = await fetchJson(`https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/${month}`, cached ? Infinity : isCurrent ? 60 : 86400);
  const keys = new Set(await dbKeys().catch(() => []));
  const games = [];
  for (const g of data.games || []) {
    if (g.rules !== "chess" || !g.pgn) continue;
    const w = g.white, b = g.black;
    const me = w.username.toLowerCase() === user ? "w" : "b";
    const res = (me === "w" ? w : b).result;
    const outcome = res === "win" ? "win" : DRAWS.has(res) ? "draw" : "loss";
    const gid = gameId(g.url);
    games.push({
      gid, url: g.url, end_time: g.end_time,
      time_class: g.time_class, time_control: g.time_control, rated: g.rated,
      white: { name: w.username, rating: w.rating, result: w.result },
      black: { name: b.username, rating: b.rating, result: b.result },
      me, outcome, end_reason: res, opp_result: (me === "w" ? b : w).result,
      pgn: g.pgn, cc_accuracy: g.accuracies,
      analysed: await cachedSummary(gid, keys),
    });
  }
  games.sort((x, y) => (y.end_time || 0) - (x.end_time || 0));
  return { months: months.slice().reverse(), month, games };
}

// ---------------------------------------------------------------- lichess.org
const LI_MAX = 200; // games of one month at most: lichess sends about 20 a second
const LI_END = { mate: "checkmated", resign: "resigned", outoftime: "timeout", timeout: "abandoned", stalemate: "stalemate", draw: "draw" };
const monthOf = ms => { const d = new Date(ms); return `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
async function listLichess(user, month, cached) {
  user = user.trim().toLowerCase();
  const id = encodeURIComponent(user), keep = cached ? Infinity : 60;
  const me = await fetchJson(`https://lichess.org/api/user/${id}`, 600);
  if (me.disabled || !me.createdAt) throw fail("closed", "lichess.org");
  const base = `https://lichess.org/api/games/user/${id}?pgnInJson=true&clocks=true&opening=true`;
  const newest = (await fetchJson(base + "&max=1", cached ? Infinity : 600, true))[0];
  if (!newest) return { months: [], month: null, games: [] };
  const months = [];
  for (let d = new Date(newest.createdAt), first = monthOf(me.createdAt); ; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1))) {
    months.push(monthOf(d));
    if (months[months.length - 1] <= first || months.length > 400) break;
  }
  if (!months.includes(month)) month = months[0];
  const [y, m] = month.split("/").map(Number), since = Date.UTC(y, m - 1, 1), until = Date.UTC(y, m, 1) - 1;
  const data = await fetchJson(`${base}&since=${since}&until=${until}&max=${LI_MAX}`, month === months[0] ? keep : cached ? Infinity : 86400, true);
  const keys = new Set(await dbKeys().catch(() => [])), games = [];
  for (const g of data) {
    if (g.variant !== "standard" || !g.pgn || !g.moves || ["aborted", "noStart"].includes(g.status)) continue;
    const pl = c => { const p = g.players[c] || {}; return { name: p.user ? p.user.name : p.aiLevel ? `Stockfish ${p.aiLevel}` : "Anonymous", rating: p.rating || "?", id: p.user ? p.user.id : "" }; };
    const white = pl("white"), black = pl("black"), mine = white.id === user ? "w" : "b";
    const end = LI_END[g.status] || "other", won = g.winner ? g.winner[0] === mine : null;
    const gid = "li_" + g.id;
    games.push({
      gid, url: `https://lichess.org/${g.id}`, end_time: Math.floor((g.lastMoveAt || g.createdAt) / 1000),
      time_class: g.speed, rated: g.rated, white, black, me: mine,
      outcome: won === null ? "draw" : won ? "win" : "loss",
      end_reason: end, opp_result: end, pgn: g.pgn, analysed: await cachedSummary(gid, keys),
    });
  }
  games.sort((x, z) => z.end_time - x.end_time);
  return { months, month, games, capped: data.length >= LI_MAX };
}

// ---------------------------------------------------------------- the PGN box
async function lichessGame(id) { // -> its PGN
  try { return (await (await fetchSite(`https://lichess.org/game/export/${id}?clocks=true&opening=true&evals=false`, "application/x-chess-pgn", "gone")).text()).trim(); }
  catch (e) {
    if (e.code !== "net") throw e;
    // The answer about a game it does not have is one that lichess lets no page read, and it looks like no connection. Is there one?
    await fetchSite("https://lichess.org/api/users/status?ids=lichess", "application/json");
    throw fail("gone");
  }
}
async function readPasted(text) { // -> {pgn, games, rest}: the first game of the text, how many there are, the others
  const { games = [], lichess } = Pgn.read(text);
  if (lichess) games.push(await lichessGame(lichess));
  const g = Pgn.play(games[0]);
  if (lichess && (g.getHeaders().Result === "*" || !g.history().length)) throw fail("gone"); // still being played, or never begun
  return { pgn: games[0], games: games.length, rest: games.slice(1).join("\n\n") };
}

// ---------------------------------------------------------------- analysis jobs
const jobs = new Map(); // key -> {status, progress, total, started, error, pgn, depth, watched, game}; status: queued | running | done | error | cancelled
const aborts = new Map(); // key -> AbortController of the running job
const pending = [];
let working = false;

function hash12(s) { // cyrb53 -> 12 hex chars
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0")).slice(0, 12);
}

function jobKey(pgn, gid, depth) {
  if (!gid) gid = "pgn_" + hash12(pgn.replace(/\{[^}]*\}|\[[^\]]*\]|\s+/g, " ").trim());
  return `${gid}_d${depth}`;
}

// The moves of a waiting or running job, without the engine: the page shows them at once and the evaluations fill in.
const outlineOf = job => job.game || (job.outlining ||= R.outline(job.pgn, job.depth).then(o => (job.game = o), e => { job.outlining = null; throw e; }));

async function worker() {
  if (working) return;
  working = true;
  try {
    while (pending.length) {
      const [key, pgn, depth] = pending.shift();
      const job = jobs.get(key);
      if (job.status !== "queued") continue;
      job.status = "running";
      job.started = performance.now();
      const ac = new AbortController();
      aborts.set(key, ac);
      try {
        job.game = await outlineOf(job);
        const res = await R.analysePgn(pgn, { depth, engine, signal: ac.signal, game: job.game, watched: job.watched, progress: (a, b) => { job.progress = a; job.total = b; } });
        res.key = key;
        res.analysed_at = Math.floor(Date.now() / 1000);
        res.engine = engine.label;
        if (key.startsWith("pgn_")) res.pgn = pgn; // a pasted game cannot be fetched again
        if (job.side) res.side = job.side;
        await dbPut(res);
        keepStorage();
        job.status = "done";
      } catch (e) {
        if (job.status !== "cancelled") { // the engine replaces a worker that died by itself
          console.error(e);
          job.status = "error";
          Object.assign(job, { error: e.message || String(e), code: e.code, args: e.args });
        }
      } finally { aborts.delete(key); job.game = job.outlining = null; }
    }
  } finally { working = false; }
}

// ---------------------------------------------------------------- templates (screenshot recognition)
// Only the shapes taught here by corrections; the known piece sets are in data/shapes.json (recognize.js).
const LEARNED = "learnedTemplates";
function templates() {
  try { return JSON.parse(localStorage.getItem(LEARNED) || "[]"); } catch (e) { return []; }
}
function trimTemplates(list) { // newest last; keep at most 40 per piece
  const keep = [], seen = {};
  for (const t of list.slice().reverse()) { seen[t.p] = (seen[t.p] || 0) + 1; if (seen[t.p] <= 40) keep.push(t); }
  return keep.reverse();
}

// ---------------------------------------------------------------- router
function bad(msg) { return new Error(msg); }

async function call(path, body) {
  const u = new URL(path, location.href);
  const q = Object.fromEntries(u.searchParams.entries());
  if (!body) {
    switch (u.pathname.replace(/^.*\/api\//, "/api/")) {
      case "/api/games":
        if (!q.user) throw bad("user kerak");
        return (q.site === "lichess" ? listLichess : listGames)(q.user, q.month, !!q.cached);
      case "/api/job": {
        const key = q.id || "";
        const done = await dbGet(key).catch(() => null);
        if (done) {
          const a = done.summary.acpl; // the estimate is worked out anew: older reviews were stored with another formula
          done.summary.rating = { w: R.ratingEstimate(a.w), b: R.ratingEstimate(a.b) };
          return { status: "done", result: done };
        }
        const job = jobs.get(key);
        if (!job) throw bad("unknown job");
        const { status, progress, total, error, code, args } = job, out = { status, progress, total, error, code, args };
        if (q.live && (status === "queued" || status === "running")) { // the review as far as it has come; the same object fills in further
          job.watched = true;
          try { out.partial = (await outlineOf(job)).res; } catch (e) { } // a PGN that cannot be read is reported by the worker
        }
        if (job.status === "queued") out.queue_pos = pending.findIndex(p => p[0] === key) + 1;
        if (job.status === "running") out.elapsed = (performance.now() - job.started) / 1000;
        return out;
      }
      case "/api/templates":
        return { templates: templates() };
      case "/api/history": {
        const all = await dbAll().catch(() => []);
        return { items: all.map(r => ({ key: r.key, headers: r.headers, summary: r.summary, opening: r.opening, analysed_at: r.analysed_at, depth: r.depth, pgn: r.pgn, side: r.side, time: Stats.timeUse(r) })) };
      }
      case "/api/stats": { // ?user=a,b: the numbers of the Statistics tab
        const { items } = await call("/api/history"), names = (q.user || "").split(",").filter(Boolean);
        const is = x => names.includes(String(x || "").toLowerCase());
        return Stats.build(items.map(it => ({ ...it, c: is(it.headers.White) ? "w" : is(it.headers.Black) ? "b" : it.side || null })).filter(it => it.c));
      }
    }
    throw bad("not found");
  }
  switch (u.pathname.replace(/^.*\/api\//, "/api/")) {
    case "/api/analyze": {
      const pgn = (body.pgn || "").trim();
      if (!pgn) throw bad("PGN bo'sh");
      const depth = Math.max(8, Math.min(24, parseInt(body.depth, 10) || 16));
      const key = jobKey(pgn, body.gid, depth);
      if (!body.force && await dbGet(key).catch(() => null)) return { id: key, status: "done" };
      const job = jobs.get(key);
      if (!job || job.status === "error" || job.status === "done" || job.status === "cancelled") {
        jobs.set(key, { status: "queued", progress: 0, total: 0, pgn, depth, watched: !!body.front });
        if (body.front) pending.unshift([key, pgn, depth]); else pending.push([key, pgn, depth]);
        worker();
      } else if (body.front && job.status === "queued") { // the game the user is looking at goes before the batch
        const i = pending.findIndex(p => p[0] === key);
        if (i > 0) pending.unshift(pending.splice(i, 1)[0]);
      }
      return { id: key, status: jobs.get(key).status };
    }
    case "/api/pgn": // {text}: what was put into the PGN box
      return readPasted(String(body.text || ""));
    case "/api/side": { // {id, side: "w" | "b" | null}: which side of a pasted game the user played
      const side = body.side === "w" || body.side === "b" ? body.side : null, gid = String(body.id || "").replace(/_d\d+$/, "");
      for (const [key, job] of jobs) if (key.replace(/_d\d+$/, "") === gid) job.side = side;
      for (const key of await dbKeys()) {
        if (key.replace(/_d\d+$/, "") !== gid) continue;
        const r = await dbGet(key);
        if (side) r.side = side; else delete r.side;
        await dbPut(r);
      }
      return { side };
    }
    case "/api/cancel": { // {id} or {ids: [...]}: stops a queued or running analysis
      let n = 0;
      for (const key of body.ids || [body.id]) {
        const job = jobs.get(key);
        if (!job || (job.status !== "queued" && job.status !== "running")) continue;
        const i = pending.findIndex(p => p[0] === key);
        if (i >= 0) pending.splice(i, 1);
        job.status = "cancelled";
        const ac = aborts.get(key);
        if (ac) ac.abort();
        n++;
      }
      return { cancelled: n };
    }
    case "/api/shared": { // {headers, ucis, gid}: a game that came with a link -> its PGN, or the stored review of the same game
      if (/^(live|daily|li)_\w+$/.test(body.gid || "")) for (const d of DEPTHS) {
        const r = await dbGet(`${body.gid}_d${d}`).catch(() => null);
        if (r && r.moves.map(m => m.uci).join() === body.ucis.join()) return { gid: body.gid, depth: d, pgn: "-" };
      }
      return { pgn: R.pgnOf(body.headers, body.ucis) };
    }
    case "/api/position": {
      // a worker that dies on the position is replaced by the engine itself, which then tries once more
      const depth = Math.max(8, Math.min(24, parseInt(body.depth, 10) || 18));
      return R.analysePosition(body.fen, engine, { depth, multipv: parseInt(body.multipv, 10) || 3, maxTime: +body.maxTime || undefined });
    }
    case "/api/engine_move":
      return R.engineMove(body.fen, engine, body.level ?? 3); // level 0 is a level too
    case "/api/move":
      return R.applyMove(body.fen, body.uci);
    case "/api/why": // why a move was a mistake: both engine lines as positions + reasons, from what the review stores
      return R.explainMove({ fen: body.fen, uci: body.uci, best: body.best, reply: body.reply, evalAfter: body.eval, missedMate: !!body.missed_mate });
    case "/api/templates": {
      const add = (body.templates || []).filter(t => t && typeof t === "object" && t.p);
      const mine = trimTemplates(templates().concat(add));
      try { localStorage.setItem(LEARNED, JSON.stringify(mine)); } catch (e) { }
      return { count: mine.length };
    }
  }
  throw bad("not found");
}

window.__setLocalApi({ call, engine });
