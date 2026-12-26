// Statistics over the stored reviews: what one review says about each side's time use, and the tables and the
// progress line made of many reviews. Pure logic: local-api.js feeds it, app.js draws it.

export function gameTime(r) { // when the game was played (ms); the analysis time when the PGN does not say
  const H = r.headers, d = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(H.UTCDate || H.Date || "");
  if (!d) return (r.analysed_at || 0) * 1000;
  const t = /^(\d{2}):(\d{2}):(\d{2})$/.exec(H.UTCTime || "") || [0, 0, 0, 0];
  return Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2], +t[3]);
}

const BIG = new Set(["mistake", "miss", "blunder"]);
export const TCS = ["bullet", "blitz", "rapid", "daily", "other"];
export const LOW = 0.1;   // less than this part of the starting time left: time trouble
export const HASTY = 0.5; // less than this part of one's own average time per move: a hasty move
const WINDOW = 5;         // games in the moving average

export function timeControl(tag) { // -> {base, inc, cls}; seconds; the classes are chess.com's
  const s = String(tag || "");
  if (/^\d+\/\d+$/.test(s)) return { base: null, inc: 0, cls: "daily" };
  const m = /^(\d+)(?:\+(\d+(?:\.\d+)?))?$/.exec(s);
  if (!m) return { base: null, inc: 0, cls: "other" };
  const base = +m[1], inc = +(m[2] || 0), est = base + 40 * inc;
  return { base, inc, cls: est < 180 ? "bullet" : est < 600 ? "blitz" : "rapid" };
}

// -> {w, b}, each null when the game has no clock:
//   n, sum: moves with a known time, seconds spent on them · ph: the same per phase {opening: [n, sum], ...}
//   big: big mistakes with a known time · hasty: how many of them were played hastily · low: how many in time trouble
export function timeUse(r) {
  const { base, inc, cls } = timeControl((r.headers || {}).TimeControl), out = { w: null, b: null };
  if (cls === "daily" || !Array.isArray(r.moves)) return out;
  for (const color of ["w", "b"]) {
    const ms = r.moves.filter(m => m.color === color), rows = [];
    for (let i = 1; i < ms.length; i++) {
      if (ms[i].clock == null || ms[i - 1].clock == null) continue;
      rows.push({ m: ms[i], s: Math.max(0, ms[i - 1].clock - ms[i].clock + inc), before: ms[i - 1].clock });
    }
    if (!rows.length) continue;
    const u = out[color] = { n: rows.length, sum: 0, ph: { opening: [0, 0], middlegame: [0, 0], endgame: [0, 0] }, big: 0, hasty: 0, low: 0 };
    for (const x of rows) { u.sum += x.s; u.ph[x.m.phase][0]++; u.ph[x.m.phase][1] += x.s; }
    const avg = u.sum / u.n;
    for (const x of rows) if (BIG.has(x.m.cls)) {
      u.big++;
      const low = base && x.before < LOW * base;
      if (low) u.low++; else if (x.s < HASTY * avg) u.hasty++; // in time trouble every move is quick
    }
  }
  return out;
}

const mean = xs => { xs = xs.filter(x => x != null); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; };
const scoreOf = (H, c) => H.Result === "1/2-1/2" ? .5 : H.Result === "1-0" ? +(c === "w") : H.Result === "0-1" ? +(c === "b") : null;
const errsOf = c => c.mistake + c.miss + c.blunder;

// items: /api/history entries with the side of the user (c); one game may be there at several depths.
// -> {games: oldest first, all, byColor, byTc, time, trend}
export function build(items) {
  const deepest = new Map();
  for (const it of items) {
    const g = String(it.key).replace(/_d\d+$/, ""), had = deepest.get(g);
    if (!had || (it.depth || 0) > (had.depth || 0)) deepest.set(g, it);
  }
  const games = [...deepest.values()].map(it => {
    const H = it.headers, c = it.c;
    return {
      key: it.key, c, when: gameTime(it), opp: (c === "w" ? H.Black : H.White) || "?", tc: timeControl(H.TimeControl).cls,
      acc: it.summary.accuracy[c], score: scoreOf(H, c), errs: errsOf(it.summary.counts[c]), counts: it.summary.counts[c],
      phases: it.summary.phases[c], opening: it.opening, time: it.time ? it.time[c] : null,
      flagged: scoreOf(H, c) === 0 && /on time|time forfeit/i.test(H.Termination || ""),
    };
  }).sort((a, b) => a.when - b.when || (a.key < b.key ? -1 : 1));
  const row = gs => ({ n: gs.length, acc: mean(gs.map(g => g.acc)), score: mean(gs.map(g => g.score)), errs: mean(gs.map(g => g.errs)) });
  const split = (keys, f) => keys.map(k => [k, games.filter(g => f(g) === k)]).filter(x => x[1].length).map(([k, gs]) => ({ k, ...row(gs) }));
  const T = games.map(g => g.time).filter(Boolean);
  const add = f => T.reduce((a, u) => a + f(u), 0);
  const time = !T.length ? null : {
    games: T.length, avg: add(u => u.sum) / add(u => u.n),
    ph: Object.fromEntries(["opening", "middlegame", "endgame"].map(p => { const n = add(u => u.ph[p][0]); return [p, n ? add(u => u.ph[p][1]) / n : null]; })),
    big: add(u => u.big), hasty: add(u => u.hasty), low: add(u => u.low), flagged: games.filter(g => g.flagged).length,
  };
  const known = games.filter(g => g.acc != null);
  const trend = known.map((g, i) => ({ ...g, avg: i >= WINDOW - 1 ? mean(known.slice(i - WINDOW + 1, i + 1).map(x => x.acc)) : null }));
  return { games, all: row(games), byColor: split(["w", "b"], g => g.c), byTc: split(TCS, g => g.tc), time, trend };
}
