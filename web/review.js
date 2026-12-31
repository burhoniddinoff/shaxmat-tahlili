// Game review: Stockfish analysis + chess.com-style move classification.
//
// Classification follows chess.com's published "expected points" thresholds:
//   best (engine move), excellent <=0.02, good <=0.05, inaccuracy <=0.10,
//   mistake <=0.20, blunder >0.20 lost expected points.
// Brilliant / great / miss / book are heuristics on top of that.
// Accuracy uses the open lichess formula (win% based).
import { Chess } from "./vendor/chess.js";
import { MATE } from "./engine.js";

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const CLASSES = ["brilliant", "great", "book", "best", "excellent", "good", "inaccuracy", "mistake", "miss", "blunder"];

// ---------------------------------------------------------------- opening book
let _book = null;
export function loadBook() {
  if (!_book) _book = fetch("data/book.json").then(r => { if (!r.ok) throw new Error("book.json " + r.status); return r.json(); })
    .catch(e => { _book = null; throw e; });
  return _book;
}
const epdOf = fen => fen.split(" ").slice(0, 4).join(" ");

// ---------------------------------------------------------------- math helpers
const r1 = x => Math.round(x * 10) / 10;

export function winPct(cp) {
  cp = Math.max(-MATE, Math.min(MATE, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

function moveAccuracy(wb, wa) {
  if (wa >= wb) return 100;
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * (wb - wa)) - 3.166924740191411 + 1;
  return Math.max(0, Math.min(100, raw));
}

function std(xs) {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length);
}

// lichess gameAccuracy: volatility-weighted mean + harmonic mean, per color.
function gameAccuracy(whiteWins, accs, colors) {
  const n = accs.length;
  if (!n) return { w: null, b: null };
  const win = Math.max(2, Math.min(8, Math.floor(n / 10)));
  const vals = whiteWins;
  const windows = [];
  const first = vals.slice(0, win);
  for (let k = 0; k < Math.max(0, Math.min(win, vals.length) - 2); k++) windows.push(first);
  for (let i = 0; i <= vals.length - win; i++) windows.push(vals.slice(i, i + win));
  const weights = windows.map(w => Math.max(0.5, Math.min(12, std(w))));
  const res = {};
  for (const color of ["w", "b"]) {
    const items = [];
    for (let i = 0; i < n; i++) if (colors[i] === color) items.push([accs[i], i < weights.length ? weights[i] : 1]);
    if (!items.length) { res[color] = null; continue; }
    const wsum = items.reduce((a, it) => a + it[1], 0);
    const weighted = items.reduce((a, it) => a + it[0] * it[1], 0) / wsum;
    const harmonic = items.length / items.reduce((a, it) => a + 1 / Math.max(1, it[0]), 0);
    res[color] = r1((weighted + harmonic) / 2);
  }
  return res;
}

// Fitted on 142 random rated chess.com games (rapid and blitz, 284 players rated 100-3000, depth 12; Dec 2026).
// One game says little about strength: the estimate is off by about 600 points on average.
export function ratingEstimate(acpl) {
  if (acpl === null || acpl === undefined) return null;
  const r = 3750 - 630 * Math.log(Math.max(5, acpl));
  return Math.max(100, Math.min(3200, Math.round(r / 50) * 50));
}

// ---------------------------------------------------------------- board helpers
const opp = c => (c === "w" ? "b" : "w");
const board = fen => new Chess(fen, { skipValidation: true });

// Largest material the opponent can win right now by taking one of `color`'s pieces
// (cheap SEE: undefended -> full value, defended but attacked by cheaper piece -> difference).
function hangingLoss(b, color) {
  let worst = 0;
  const legal = b.turn() !== color ? b.moves({ verbose: true }) : null;
  for (const row of b.board()) for (const pc of row) {
    if (!pc || pc.color !== color || pc.type === "k" || pc.type === "p") continue;
    let att = b.attackers(pc.square, opp(color));
    if (legal) att = att.filter(a => legal.some(m => m.from === a && m.to === pc.square));
    if (!att.length) continue;
    const cheapest = Math.min(...att.map(a => VAL[b.get(a).type] || 100));
    const loss = b.attackers(pc.square, color).length ? VAL[pc.type] - cheapest : VAL[pc.type];
    worst = Math.max(worst, loss);
  }
  return worst;
}

function isEndgame(b) {
  let mat = 0, queens = 0;
  for (const row of b.board()) for (const pc of row) {
    if (!pc) continue;
    if (pc.type === "q") queens++;
    if (pc.type !== "p" && pc.type !== "k") mat += VAL[pc.type];
  }
  return queens === 0 ? mat <= 26 : mat <= 20;
}

function fmtEval(cpWhite, mateWhite) {
  if (mateWhite !== null && mateWhite !== undefined) {
    if (mateWhite === 0) return "#";
    return (mateWhite > 0 ? "M" : "-M") + Math.abs(mateWhite);
  }
  // same as Python "%+.1f" % (cp / 100): both round the exact binary value; only exact ties
  // (cp = ..25 / ..75, the only x.x5 values a double holds exactly) differ: Python goes half to even
  const a = Math.abs(cpWhite);
  let s = (a / 100).toFixed(1);
  if (a % 50 === 25) { const t = Math.floor(a / 10); s = ((t % 2 === 0 ? t : t + 1) / 10).toFixed(1); }
  return (cpWhite < 0 ? "-" : "+") + s;
}

// Applies UCI moves to a copy; returns SAN list (stops at the first illegal move).
function pvToSan(fen, pv, max) {
  const b = board(fen), san = [];
  for (const u of pv.slice(0, max)) {
    let m;
    try { m = b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { break; }
    if (!m) break;
    san.push(m.san);
  }
  return san;
}

function positionCounts(fens) {
  const seen = new Map();
  return fens.map(f => { const k = epdOf(f); const c = (seen.get(k) || 0) + 1; seen.set(k, c); return c; });
}

// Terminal positions are scored without the engine.
// `fresh`: each position is searched from a cleared hash table, so its result does not depend on
// which positions the same worker happened to search before (reviews are reproducible).
async function analyseAt(engine, startFen, ucis, i, fen, reps, depth, multipv, maxTime, signal) {
  const b = board(fen);
  if (b.isCheckmate()) return [{ cp: -MATE, mate: 0, pv: [] }];
  if (b.isStalemate() || b.isInsufficientMaterial() || reps >= 5) return [{ cp: 0, mate: null, pv: [] }];
  return engine.analyse({ fen: startFen, moves: ucis.slice(0, i), depth, multipv, maxTime, fresh: true, signal });
}

// ---------------------------------------------------------------- classification
function classifyMove(c) {
  if (c.book) return "book";
  const loss = c.loss;
  if (c.sac && loss <= 2 && c.wa >= 50 && c.wb < 97) return "brilliant";
  if (c.isBest) return c.great ? "great" : "best";
  if (loss < 0.5 && c.cpDrop <= 30) return "best";
  if (loss <= 2) return "excellent";
  if (c.punishFail && c.wa >= 35) return "miss"; // opponent just erred and this move hands most of it back
  if (loss <= 5) return "good";
  if (loss <= 10) return "inaccuracy";
  if (c.wb >= 60 && c.wa >= 35) return "miss";
  if (c.missedMate && c.wa >= 50) return "miss";
  if (loss <= 20) return "mistake";
  return "blunder";
}

function parseClocks(pgn, n) {
  const body = pgn.replace(/^\s*(\[[^\]]*\]\s*)*/, "");
  const out = [];
  for (const m of body.matchAll(/\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/g)) out.push(+m[1] * 3600 + +m[2] * 60 + +m[3]);
  return out.length === n ? out : new Array(n).fill(null);
}

// ---------------------------------------------------------------- main analysis
// The part of a review that needs no engine: the moves themselves. `res` is the review as it grows (partial: true):
// each move gets its evaluation, the engine's choice and its class (cls, null until then) as soon as the searches
// they rest on are in, so the game can be looked at while it is analysed. `rev` counts the changes.
export async function outline(pgnText, depth = 16) {
  const g = new Chess();
  try { g.loadPgn(pgnText); } catch (e) { throw new Error("PGN o'qilmadi: " + e.message); }
  const headers = g.getHeaders();
  const useBook = !("FEN" in headers);
  const book = useBook ? await loadBook() : {};

  const hist = g.history({ verbose: true });
  const n = hist.length;
  const startFen = n ? hist[0].before : g.fen();
  const fens = [startFen, ...hist.map(m => m.after)];
  const clocks = parseClocks(pgnText, n);
  const boards = fens.map(board);

  let inBook = useBook, opening = null;
  const isBook = hist.map((m, i) => {
    const name = inBook ? book[epdOf(fens[i + 1])] : undefined;
    if (name) opening = name;
    return inBook = name !== undefined;
  });
  const moves = hist.map((mv, i) => {
    const end = isEndgame(boards[i + 1]);
    return {
      ply: i + 1, color: mv.color, san: mv.san, uci: mv.lan, fen: fens[i + 1], cls: null,
      best_uci: null, best_san: null, best_pv: [], best_eval: "", eval: "", white_win: null, loss: null, acc: null,
      clock: clocks[i], phase: i < 20 && !end ? "opening" : end ? "endgame" : "middlegame", missed_mate: false,
    };
  });
  return {
    n, hist, startFen, fens, boards, isBook, ucis: hist.map(m => m.lan), reps: positionCounts(fens),
    evals: new Array(n + 1), wins: new Array(n + 1), accs: new Array(n), drops: new Array(n),
    res: { headers, start_fen: startFen, start_white_win: null, opening, depth, moves, partial: true, rev: 0 },
  };
}

// The search of position i is in: fills in whatever it settles.
function settle(o, i, lines) {
  const { evals, wins, boards, fens, hist, res, n } = o, white = boards[i].turn() === "w", top = lines[0];
  evals[i] = lines;
  wins[i] = winPct(white ? top.cp : -top.cp);
  if (i === 0) res.start_white_win = r1(wins[0]);
  else {
    const m = top.mate;
    Object.assign(res.moves[i - 1], {
      eval: fmtEval(white ? top.cp : -top.cp, m === null || m === undefined ? null : m === 0 ? 0 : white ? m : -m),
      white_win: r1(wins[i]),
    });
  }
  if (i < n) {
    const pvSan = pvToSan(fens[i], top.pv, 8), bm = top.mate === null || top.mate === undefined ? null : top.mate;
    Object.assign(res.moves[i], {
      best_uci: top.pv.length ? top.pv[0] : null, best_san: pvSan.length ? pvSan[0] : null, best_pv: pvSan,
      best_eval: fmtEval(hist[i].color === "w" ? top.cp : -top.cp, hist[i].color === "w" ? bm : (bm ? -bm : bm)),
    });
  }
  else { // the engine's line from the final position: what answers the last move (each earlier move has it as the next move's best line)
    res.end_uci = top.pv.length ? top.pv[0] : null;
    res.end_pv = pvToSan(fens[n], top.pv, 8);
  }
  // a move is judged by the positions before and after it, and by how well the opponent's last move was answered
  for (let k = Math.max(0, i - 1); k <= Math.min(n - 1, i + 1); k++)
    if (res.moves[k].cls === null && evals[k] && evals[k + 1] && (!k || evals[k - 1])) judge(o, k);
  res.rev++;
}

const capCp = cp => Math.max(-1000, Math.min(1000, cp));
function afterMove(o, i) { // the mover's score after move i
  const top = o.evals[i][0];
  return top.pv[0] === o.hist[i].lan ? top.cp : -o.evals[i + 1][0].cp; // engine's own move: any difference is search noise
}
const cpDropOf = (o, i) => Math.max(0, capCp(o.evals[i][0].cp) - capCp(afterMove(o, i)));

function judge(o, i) {
  const { hist, boards, evals, isBook } = o, mv = hist[i], before = boards[i], after = boards[i + 1], mover = mv.color;
  const bestLine = evals[i][0], isBest = bestLine.pv[0] === mv.lan;
  const wb = winPct(bestLine.cp), wa = winPct(afterMove(o, i));
  const loss = Math.max(0, wb - wa);

  // great: only good move
  let great = false;
  if (isBest && evals[i].length > 1) {
    const secondW = winPct(evals[i][1].cp);
    let recapture = false;
    if (i > 0) { const prev = hist[i - 1]; recapture = !!mv.captured && prev.to === mv.to && !!prev.captured; }
    great = wb - secondW >= 15 && wb >= 15 && wb <= 95 && !recapture;
  }

  // sacrifice (for brilliant)
  const captured = mv.captured ? VAL[mv.captured] : 0;
  const preHang = hangingLoss(before, mover);
  const postHang = hangingLoss(after, mover);
  const sac = postHang - captured >= 2 && postHang > preHang && !after.isCheckmate();

  const nextMate = evals[i + 1][0].mate;
  const missedMate = bestLine.mate !== null && bestLine.mate !== undefined && bestLine.mate > 0 &&
    !(nextMate !== null && nextMate !== undefined && nextMate < 0);

  const cpDrop = o.drops[i] = cpDropOf(o, i), prevDrop = i ? cpDropOf(o, i - 1) : 0;
  const punishFail = prevDrop >= 150 && cpDrop >= 150 && cpDrop >= 0.6 * prevDrop;
  const cls = classifyMove({ book: isBook[i], loss, isBest, great, sac, wb, wa, cpDrop, missedMate, punishFail });
  const acc = o.accs[i] = ["book", "best", "brilliant", "great"].includes(cls) ? 100 : moveAccuracy(wb, wa);
  Object.assign(o.res.moves[i], {
    cls, loss: r1(loss), acc: r1(acc),
    missed_mate: !!(missedMate && ["miss", "mistake", "blunder", "inaccuracy"].includes(cls)),
  });
}

// `signal` (AbortSignal) cancels the review; `progress(done, total)` counts finished positions.
// `game`: the outline of this PGN when it is already there; its `res` fills in while the engine works.
// `watched`: somebody is looking at it, so it fills in from the start of the game.
export async function analysePgn(pgnText, { depth = 16, engine, progress, signal, game, watched } = {}) {
  const o = game || await outline(pgnText, depth), { fens } = o;

  // All positions are handed to the engine at once: it runs as many side by side as it has workers.
  // Nobody watching: last position first. The slow searches sit in the middlegame and the ending, so they
  // start early and the quick opening ones fill the end, instead of the workers idling while one long search
  // finishes (3-8% off the whole review). Each search starts fresh, so the order changes no result.
  // If one fails (or the review is cancelled), the ones still waiting are dropped.
  const stop = new AbortController();
  if (signal) {
    if (signal.aborted) stop.abort();
    else signal.addEventListener("abort", () => stop.abort(), { once: true });
  }
  let finished = 0;
  if (progress) progress(0, fens.length);
  const order = [...fens.keys()];
  if (!watched) order.reverse();
  try {
    await Promise.all(order.map(i => analyseAt(engine, o.startFen, o.ucis, i, fens[i], o.reps[i], depth, 2, 3.0, stop.signal).then(lines => {
      settle(o, i, lines);
      finished++;
      if (progress) progress(finished, fens.length);
    })));
  } catch (e) {
    stop.abort();
    throw e;
  }

  const { moves, headers, start_fen, start_white_win, opening } = o.res;
  const cpl = { w: [], b: [] };
  moves.forEach((m, i) => { if (!o.isBook[i]) cpl[m.color].push(o.drops[i]); });
  const ga = gameAccuracy(o.wins, o.accs, moves.map(m => m.color));
  const counts = {};
  for (const color of ["w", "b"]) {
    counts[color] = Object.fromEntries(CLASSES.map(k => [k, 0]));
    for (const m of moves) if (m.color === color) counts[color][m.cls]++;
  }
  const phases = {};
  for (const color of ["w", "b"]) {
    phases[color] = {};
    for (const ph of ["opening", "middlegame", "endgame"]) {
      const xs = moves.filter(m => m.color === color && m.phase === ph).map(m => m.acc);
      phases[color][ph] = xs.length ? r1(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
    }
  }
  const acpl = {};
  for (const c of ["w", "b"]) acpl[c] = cpl[c].length ? Math.round(cpl[c].reduce((a, b) => a + b, 0) / cpl[c].length) : null;

  return {
    headers,
    start_fen,
    start_white_win,
    opening,
    depth,
    moves,
    end_uci: o.res.end_uci,
    end_pv: o.res.end_pv,
    summary: {
      accuracy: ga,
      counts,
      acpl,
      rating: { w: ratingEstimate(acpl.w), b: ratingEstimate(acpl.b) },
      phases,
    },
  };
}

// ---------------------------------------------------------------- why was it a mistake?
// Works on what a review already stores — the played move, the engine's line after it (the reply)
// and the engine's line instead of it (the better move) — so it needs no engine and also explains
// reviews made before this existed. Reasons are only given where the lines show them plainly:
// a forced mate, a piece that can simply be taken, a losing trade, material won or lost.
const SEE_ORDER = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

function material(b, color) { // balance in pawns, from `color`'s side
  let s = 0;
  for (const row of b.board()) for (const pc of row) if (pc) s += pc.color === color ? VAL[pc.type] : -VAL[pc.type];
  return s;
}

// SAN line -> its moves with the position after each one; stops where a move does not fit.
function lineSteps(fen, sans) {
  const b = board(fen), out = [];
  for (const s of sans || []) {
    let m = null;
    try { m = b.move(s); } catch (e) { }
    if (!m) break;
    out.push({ san: m.san, uci: m.lan, fen: b.fen(), color: m.color, from: m.from, to: m.to, piece: m.piece, captured: m.captured || null, promotion: m.promotion || null, ep: m.flags.includes("e") });
  }
  return out;
}

// Static exchange evaluation of the capture from -> to, in pawns for the capturing side.
// Both sides keep taking with their cheapest piece while it pays; pins are ignored.
function see(fen, from, to) {
  const b = board(fen);
  let piece = b.get(from);
  const victim = b.get(to);
  if (!piece || !victim) return 0;
  const gain = [VAL[victim.type]];
  let side = piece.color, d = 0;
  b.remove(from); b.remove(to); b.put(piece, to);
  for (;;) {
    side = opp(side);
    let a = null;
    for (const sq of b.attackers(to, side)) { const p = b.get(sq); if (!a || SEE_ORDER[p.type] < SEE_ORDER[a.p.type]) a = { sq, p }; }
    if (!a || (a.p.type === "k" && b.attackers(to, opp(side)).length)) break; // a king cannot take a defended piece
    d++;
    gain[d] = VAL[piece.type] - gain[d - 1];
    piece = a.p;
    b.remove(a.sq); b.remove(to); b.put(piece, to);
  }
  for (; d > 0; d--) gain[d - 1] = -Math.max(-gain[d - 1], gain[d]);
  return gain[0];
}

// What `side` wins by taking on `sq` with its cheapest attacker (null: nothing to take, or it cannot).
function seeOn(fen, sq, side) {
  const b = board(fen), target = b.get(sq);
  if (!target || target.color === side) return null;
  let a = null;
  for (const s of b.attackers(sq, side)) { const p = b.get(s); if (!a || SEE_ORDER[p.type] < SEE_ORDER[a.p.type]) a = { s, p }; }
  if (!a || (a.p.type === "k" && b.attackers(sq, opp(side)).length)) return null;
  return see(fen, a.s, sq);
}

// What the capture `step` (already played in its line) brings once the exchange on that square is over:
// g in pawns; free: the piece goes for nothing; for: the capturing piece is all that is given for it.
function captureGain(step) {
  const now = VAL[step.captured] + (step.promotion ? VAL[step.promotion] - 1 : 0);
  const back = seeOn(step.fen, step.to, opp(step.color));
  const g = now - Math.max(0, back === null ? 0 : back), free = g >= VAL[step.captured];
  return { g, free, ...(!free && g === VAL[step.captured] - VAL[step.piece] ? { for: step.piece } : {}) };
}

// Material balance for `color` after the line; a capture still hanging on its last square is played out.
function lineMaterial(startFen, steps, color) {
  if (!steps.length) return material(board(startFen), color);
  const last = steps[steps.length - 1], b = board(last.fen);
  let m = material(b, color);
  if (last.captured) {
    const g = seeOn(last.fen, last.to, b.turn());
    if (g !== null && g > 0) m += b.turn() === color ? g : -g;
  }
  return m;
}

function sideEval(s, color) { // "+1.5" / "-M3" / "#" (white's view, as stored) -> {cp, mate} for `color`
  const sign = color === "w" ? 1 : -1;
  const m = /^(-?)M(\d+)$/.exec(s || "");
  if (m) return { cp: null, mate: sign * (m[1] ? -1 : 1) * +m[2] };
  if (s === "#") return { cp: null, mate: 0 };
  const x = parseFloat(s);
  return { cp: Number.isFinite(x) ? Math.round(x * 100) * sign : null, mate: null };
}

// fen: position before the move; uci: the move played; best: SAN line the engine preferred (from fen);
// reply: SAN line the engine answers with (from the position after the move); evalAfter: stored eval
// after the move. -> {best, reply: [{san, uci, fen}], reasons: [{code, ...}]}
//   mate {n, san|null} · takes {how: moved|left|loose, piece, san, free, for?, more?} · badTrade {gave, got, san}
//   wins {piece|null, san} · couldTake {piece, san, free, for?} · couldWin {piece|null, san}
// The bigger of the two (what the reply takes, what the better move would have won) comes first.
export function explainMove({ fen, uci, best = [], reply = [], evalAfter = "", missedMate = false }) {
  const out = { best: [], reply: [], reasons: [] };
  const b = board(fen), me = b.turn(), them = opp(me);
  const base = material(b, me);
  let mv = null;
  try { mv = b.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch (e) { }
  if (!mv) return out;
  const afterFen = b.fen();
  const B = lineSteps(fen, best), R = lineSteps(afterFen, reply);
  const pub = s => ({ san: s.san, uci: s.uci, fen: s.fen });
  out.best = B.map(pub);
  out.reply = R.map(pub);
  const netB = lineMaterial(fen, B, me) - base;       // material after the better line, against now
  const netR = lineMaterial(afterFen, R, me) - base;  // ... after the played move and the engine's reply
  const taken = (line, mine) => line.filter((s, k) => (k % 2 === 0) === mine && s.captured);
  const gotNow = (mv.captured ? VAL[mv.captured] : 0) + (mv.promotion ? VAL[mv.promotion] - 1 : 0); // won by the move itself

  // what the reply does
  let punish = null, missed = null;
  const ea = sideEval(evalAfter, me);
  if (ea.mate !== null && ea.mate < 0) punish = { code: "mate", n: -ea.mate, san: R.length ? R[0].san : null }; // the eval alone says so
  else if (R.length) {
    const r0 = R[0];
    if (netR <= -1 && netB - netR >= 1) {            // material goes, and the better line would have kept it
      const c = r0.captured ? captureGain(r0) : { g: 0 };
      const sq = r0.ep ? r0.to[0] + r0.from[1] : r0.to; // where the taken piece stood
      // `more`: the piece goes for nothing and the line loses clearly more than that piece
      const takes = how => ({ code: "takes", how, piece: r0.captured, san: r0.san, free: c.free, ...(c.for ? { for: c.for } : {}),
        ...(c.free && gotNow - netR - c.g >= 2 ? { more: true } : {}) });
      if (c.g >= 1 && sq === mv.to) {                // the piece that has just moved is taken
        if (!mv.captured) punish = takes("moved");
        else if (VAL[r0.captured] > VAL[mv.captured]) punish = { code: "badTrade", gave: r0.captured, got: mv.captured, san: r0.san };
      } else if (c.g >= 1) {                         // another piece: was it hanging already, or is it this move's doing?
        const was = seeOn(fen, sq, them);
        punish = takes(was !== null && was >= c.g ? "left" : "loose");
      }
      if (!punish && netR <= -2 && netB - netR >= 2) { // no simple capture, but the line ends a piece or the exchange down
        const theirs = taken(R, true);
        punish = { code: "wins", piece: theirs.length === 1 && !taken(R, false).length && !mv.captured ? theirs[0].captured : null, san: r0.san };
      }
    }
  }
  // what the better move would have won (a missed mate is reported by the review itself)
  if (B.length && !missedMate && netB >= 1 && netB - netR >= 1) {
    const b0 = B[0], c = b0.captured ? captureGain(b0) : { g: 0 };
    if (c.g >= 1) missed = { code: "couldTake", piece: b0.captured, san: b0.san, free: c.free, ...(c.for ? { for: c.for } : {}) };
    else if (netB >= 2 && netB - netR >= 2) {
      const mine = taken(B, true);
      missed = { code: "couldWin", piece: mine.length === 1 && !taken(B, false).length ? mine[0].captured : null, san: b0.san };
    }
  }
  const missedFirst = missed && punish && punish.code !== "mate" && netB > -netR;
  out.reasons = (missedFirst ? [missed, punish] : [punish, missed]).filter(Boolean);
  return out;
}

// ---------------------------------------------------------------- positions (Position tab)
// -> {b: Chess, errors: string[]}. Castling / en-passant flags that don't fit the board are dropped.
export function checkPosition(fen) {
  const tok = String(fen || "").trim().split(/\s+/);
  const rows = (tok[0] || "").split("/");
  const bad = { b: null, errors: ["invalid"] };
  if (rows.length !== 8) return bad;
  const grid = [];
  for (const row of rows) {
    const r = [];
    for (const ch of row) {
      if (/[1-8]/.test(ch)) for (let k = 0; k < +ch; k++) r.push(null);
      else if (/[pnbrqkPNBRQK]/.test(ch)) r.push(ch);
      else return bad;
    }
    if (r.length !== 8) return bad;
    grid.push(r);
  }
  const turn = tok[1] === "b" ? "b" : "w";
  const count = ch => grid.flat().filter(x => x === ch).length;
  const errors = [];
  if (!count("K")) errors.push("no_white_king");
  if (!count("k")) errors.push("no_black_king");
  if (count("K") > 1 || count("k") > 1) errors.push("too_many_kings");
  if (grid[0].concat(grid[7]).some(x => x === "p" || x === "P")) errors.push("pawns_on_backrank");
  if (errors.length) return { b: null, errors };
  for (const [P, N, B, R, Q] of [["P", "N", "B", "R", "Q"], ["p", "n", "b", "r", "q"]]) {
    const pieces = grid.flat().filter(x => x && (x === x.toUpperCase()) === (P === "P")).length;
    const extra = Math.max(0, count(Q) - 1) + Math.max(0, count(R) - 2) + Math.max(0, count(B) - 2) + Math.max(0, count(N) - 2);
    // Stockfish refuses (and dies on) piece sets that promotions can't explain, e.g. 8 pawns + 3 rooks
    if (pieces > 16 || count(P) > 8 || count(P) + extra > 8) return { b: null, errors: ["invalid"] };
  }
  const at = sq => grid[8 - +sq[1]]["abcdefgh".indexOf(sq[0])];
  let castling = "";
  for (const [f, k, r] of [["K", "e1", "h1"], ["Q", "e1", "a1"], ["k", "e8", "h8"], ["q", "e8", "a8"]]) {
    const white = f === f.toUpperCase();
    if ((tok[2] || "").includes(f) && at(k) === (white ? "K" : "k") && at(r) === (white ? "R" : "r")) castling += f;
  }
  let ep = tok[3] || "-";
  if (!/^[a-h][36]$/.test(ep) || (turn === "w" ? ep[1] !== "6" : ep[1] !== "3")) ep = "-";
  const half = /^\d+$/.test(tok[4] || "") ? tok[4] : "0";
  const full = /^[1-9]\d*$/.test(tok[5] || "") ? tok[5] : "1";
  let b;
  try { b = new Chess([tok[0], turn, castling || "-", ep, half, full].join(" "), { skipValidation: true }); }
  catch (e) { return { b: null, errors: ["invalid"] }; }
  // the side that just moved must not be in check; at most two checkers
  const kingSq = c => { for (const row of b.board()) for (const pc of row) if (pc && pc.type === "k" && pc.color === c) return pc.square; };
  if (b.isAttacked(kingSq(opp(turn)), turn)) return { b: null, errors: ["opposite_check"] };
  if (b.attackers(kingSq(turn), opp(turn)).length > 2) return { b: null, errors: ["too_many_checkers"] };
  b = new Chess(b.fen(), { skipValidation: true }); // b.fen() keeps the ep square only when the capture is legal
  return { b, errors: [] };
}

export async function analysePosition(fen, engine, { depth = 18, multipv = 3, maxTime = 6.0 } = {}) {
  const { b, errors } = checkPosition(fen);
  const out = { fen: b ? b.fen() : fen, turn: b ? b.turn() : "w", errors, lines: [], legal: [], over: null, white_win: 50.0, eval: "0.0" };
  if (errors.length) return out;
  out.legal = b.moves({ verbose: true }).map(m => m.lan);
  if (b.isCheckmate()) {
    out.over = "checkmate";
    out.white_win = b.turn() === "w" ? 0.0 : 100.0;
    out.eval = "#";
    return out;
  }
  if (b.isStalemate() || b.isInsufficientMaterial()) {
    out.over = b.isStalemate() ? "stalemate" : "insufficient";
    return out;
  }
  const sign = b.turn() === "w" ? 1 : -1;
  const lines = await engine.analyse({ fen: b.fen(), depth, multipv: Math.min(multipv, out.legal.length), maxTime, priority: true });
  for (const ln of lines) {
    const cpw = ln.cp * sign;
    const matew = ln.mate === null || ln.mate === undefined ? null : ln.mate * sign;
    const san = pvToSan(b.fen(), ln.pv, 10);
    out.lines.push({
      uci: ln.pv.length ? ln.pv[0] : null, san: san.length ? san[0] : null,
      cp: cpw, mate: matew, eval: fmtEval(cpw, matew), white_win: r1(winPct(cpw)),
      pv_san: san, pv_uci: ln.pv.slice(0, 10),
    });
  }
  if (out.lines.length) { out.white_win = out.lines[0].white_win; out.eval = out.lines[0].eval; }
  return out;
}

// level -> [depth, candidate moves, softmax temperature in cp, slip]. Weaker levels look shallower and
// sometimes pick a worse candidate; level 5 always plays the engine's best move.
// slip: how often a move is any of the candidates, played without looking. That is how a beginner errs: a sound move,
// then a piece left hanging. (A hotter softmax alone is as weak, but hardly ever takes a piece back.)
// Measured with this engine: level 0 scored 3% against level 1 (36 games) and 100% against random moves;
// level 1 scored 29% against Stockfish limited to 1320 Elo (60 games).
const LEVELS = { 0: [2, 12, 60, 0.5], 1: [5, 6, 260], 2: [8, 5, 140], 3: [10, 4, 70], 4: [13, 3, 30], 5: [18, 1, 0] };

export async function engineMove(fen, engine, level = 3) {
  const { b, errors } = checkPosition(fen);
  if (errors.length) throw new Error(errors.join(","));
  if (b.isGameOver()) throw new Error("game_over");
  const [depth, k, temp, slip = 0] = LEVELS[+level] || LEVELS[3];
  const legal = b.moves({ verbose: true });
  const lines = (await engine.analyse({ fen: b.fen(), depth, multipv: Math.min(k, legal.length), maxTime: 3.0, priority: true, fresh: slip > 0 })).filter(l => l.pv.length);
  let uci;
  if (!lines.length) uci = legal[0].lan;
  else if (temp === 0 || lines.length === 1) uci = lines[0].pv[0];
  else if (Math.random() < slip) uci = lines[Math.floor(Math.random() * lines.length)].pv[0];
  else {
    const best = lines[0].cp;
    const weights = lines.map(l => Math.exp(Math.max(-50, (l.cp - best) / temp)));
    let r = Math.random() * weights.reduce((a, x) => a + x, 0);
    uci = lines[lines.length - 1].pv[0];
    for (let i = 0; i < lines.length; i++) { r -= weights[i]; if (r <= 0) { uci = lines[i].pv[0]; break; } }
  }
  const san = pvToSan(b.fen(), [uci], 1)[0];
  return { uci, san };
}

// A PGN out of tags and moves (UCI). Throws when a move is illegal.
export function pgnOf(headers, ucis) {
  const g = new Chess(headers.FEN || undefined);
  for (const [k, v] of Object.entries(headers)) if (k !== "FEN" && k !== "SetUp") g.setHeader(k, String(v).replace(/["\\[\]{}\r\n]/g, "").slice(0, 80));
  for (const u of ucis) g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  return g.pgn();
}

export function applyMove(fen, uci) {
  const { b, errors } = checkPosition(fen);
  if (errors.length) throw new Error(errors.join(","));
  const tryMove = u => { try { return b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { return null; } };
  let m = tryMove(uci);
  if (!m && uci.length === 4) m = tryMove(uci + "q"); // auto-queen
  if (!m) throw new Error("illegal");
  return { fen: b.fen(), san: m.san, uci: m.lan };
}
