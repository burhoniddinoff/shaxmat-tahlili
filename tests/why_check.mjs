// "Why was it a mistake?" — explainMove() on hand-made positions:  node tests/why_check.mjs
// Each case: the position (FEN, or SAN moves from the start), the move played, the engine's reply line,
// the better line, the stored eval after the move, and the reasons that must come out.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const W = path.join(HERE, "..", "web") + path.sep;
globalThis.fetch = async url => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(W + url, "utf8")) });
const { Chess } = await import(pathToFileURL(W + "vendor/chess.js").href);
const R = await import(pathToFileURL(W + "review.js").href);

const after = sans => { const b = new Chess(); for (const s of sans.split(" ")) b.move(s); return b.fen(); };

const CASES = [
  { name: "mate in one",
    fen: after("f3 e5"), uci: "g2g4", reply: ["Qh4#"], best: ["e4", "Nc6"], evalAfter: "-M1",
    want: [{ code: "mate", n: 1, san: "Qh4#" }] },
  { name: "mate in three, black to move",
    fen: after("e4"), uci: "a7a6", reply: ["d4", "b5", "Nf3"], best: ["e5", "Nf3"], evalAfter: "M3",
    want: [{ code: "mate", n: 3, san: "d4" }] },
  { name: "mate known from the eval alone (an older review's last move has no reply line)",
    fen: after("e4 e5 Qh5"), uci: "e8e7", reply: [], best: ["Nc6", "Bc4"], evalAfter: "M1",
    want: [{ code: "mate", n: 1, san: null }] },
  { name: "the piece that moved is taken for free",
    fen: after("e4 d5"), uci: "f1a6", reply: ["bxa6", "exd5", "Qxd5"], best: ["exd5", "Qxd5", "Nc3"], evalAfter: "-3.0",
    want: [{ code: "takes", how: "moved", piece: "b", san: "bxa6", free: true }] },
  { name: "a losing trade: knight for a pawn",
    fen: after("e4 e5 Nf3 Nc6"), uci: "f3e5", reply: ["Nxe5", "d4", "Nc6"], best: ["Bb5", "a6"], evalAfter: "-2.5",
    want: [{ code: "badTrade", gave: "n", got: "p", san: "Nxe5" }] },
  { name: "an attacked piece is left where it stands",
    fen: after("e4 Nf6 e5"), uci: "a7a6", reply: ["exf6", "exf6"], best: ["Nd5", "d4"], evalAfter: "+2.0",
    want: [{ code: "takes", how: "left", piece: "n", san: "exf6", free: false, for: "p" }] },
  { name: "the defender walks away",
    fen: after("e4 e5 Nc3 Nf6 Nf3 Nc6"), uci: "c3d5", reply: ["Nxe4", "d3", "Nf6"], best: ["Bb5", "Bb4"], evalAfter: "-0.8",
    want: [{ code: "takes", how: "loose", piece: "p", san: "Nxe4", free: true }] },
  { name: "a fork wins the queen; the knight could simply have been taken",
    fen: "6k1/8/8/8/3n4/8/3Q1P1P/6K1 w - - 0 1", uci: "h2h3", reply: ["Nf3+", "Kg2", "Nxd2"], best: ["Qxd4", "Kf7"], evalAfter: "-5.0",
    want: [{ code: "wins", piece: "q", san: "Nf3+" }, { code: "couldTake", piece: "n", san: "Qxd4", free: true }] },
  { name: "a missed fork; the knight is left hanging instead",
    fen: "6k1/3q1p1p/8/3N4/8/8/8/6K1 w - - 0 1", uci: "g1f1", reply: ["Qxd5"], best: ["Nf6+", "Kg7", "Nxd7"], evalAfter: "-9.0",
    want: [{ code: "couldWin", piece: "q", san: "Nf6+" }, { code: "takes", how: "left", piece: "n", san: "Qxd5", free: true }] },
  { name: "en passant takes the pawn that just moved",
    fen: "4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1", uci: "d7d5", reply: ["exd6"], best: ["Ke7", "Kd2"], evalAfter: "+3.0",
    want: [{ code: "takes", how: "moved", piece: "p", san: "exd6", free: true }] },
  { name: "a king cannot take back a defended piece",
    fen: "6k1/R6p/8/8/8/3B4/8/6K1 w - - 0 1", uci: "g1f1", reply: ["h5"], best: ["Rxh7"], evalAfter: "+5.0",
    want: [{ code: "couldTake", piece: "p", san: "Rxh7", free: true }] },
  { name: "a promotion with capture",
    fen: "r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1", uci: "e1d2", reply: ["Rb8"], best: ["bxa8=Q+"], evalAfter: "-4.0",
    want: [{ code: "couldTake", piece: "r", san: "bxa8=Q+", free: true }] },
  { name: "a pawn goes first, and much more after it",
    fen: after("e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5"), uci: "e5f7", reply: ["Qxg2", "Nc3", "Qxh1+", "Bf1", "Nf3+", "Qxf3", "Qxf3", "Nxh8"],
    best: ["Bxf7+", "Kd8", "O-O", "Qxe5"], evalAfter: "-5.7",
    want: [{ code: "takes", how: "left", piece: "p", san: "Qxg2", free: true, more: true }] },
  { name: "a queen could have been won for a pawn",
    fen: "4k3/8/8/3q4/4P3/5B2/8/4K3 w - - 0 1", uci: "e1e2", reply: ["Qb5+", "Kf2"], best: ["exd5", "Kd7"], evalAfter: "-5.0",
    want: [{ code: "couldTake", piece: "q", san: "exd5", free: true }] },
  { name: "... or for a bishop, when the queen is defended",
    fen: "4k3/8/4p3/3q4/8/5B2/8/4K3 w - - 0 1", uci: "e1e2", reply: ["Qb5+", "Kf2"], best: ["Bxd5", "exd5"], evalAfter: "-5.0",
    want: [{ code: "couldTake", piece: "q", san: "Bxd5", free: false, for: "b" }] },
  { name: "an even trade is not a reason",
    fen: after("e4 e5 Nf3 Nc6 Bb5 a6"), uci: "b5c6", reply: ["dxc6", "O-O", "f6"], best: ["Ba4", "Nf6"], evalAfter: "+0.1",
    want: [] },
  { name: "a quiet inaccuracy has no reason",
    fen: after("e4 e5"), uci: "a2a3", reply: ["Nf6", "Nc3"], best: ["Nf3", "Nc6"], evalAfter: "+0.0",
    want: [] },
  { name: "a missed mate is left to the review's own line",
    fen: "6k1/3q1p1p/8/3N4/8/8/8/6K1 w - - 0 1", uci: "g1f1", reply: ["Kg7"], best: ["Nf6+", "Kg7", "Nxd7"], evalAfter: "+0.0", missedMate: true,
    want: [] },
];

let bad = 0;
for (const c of CASES) {
  const got = R.explainMove(c);
  const ok = JSON.stringify(got.reasons) === JSON.stringify(c.want) && got.reply.length === c.reply.length && got.best.length === c.best.length;
  if (!ok) { bad++; console.log("FAIL", c.name, "\n  got ", JSON.stringify(got.reasons), "\n  want", JSON.stringify(c.want), "| lines", got.reply.length, got.best.length); }
}
// a line that stops fitting is cut there, and every step carries its position
const cut = R.explainMove({ fen: after("e4 e5"), uci: "g1f3", reply: ["Nc6", "Qh5", "Nf6"], best: ["Nf3"] });
if (cut.reply.length !== 1 || cut.best.length !== 1 || cut.best[0].uci !== "g1f3" || !/ b /.test(cut.best[0].fen)) { bad++; console.log("FAIL cut line", JSON.stringify(cut)); }
if (R.explainMove({ fen: after("e4 e5"), uci: "e1e5" }).reasons.length) { bad++; console.log("FAIL illegal move"); }
console.log(`why_check: ${CASES.length + 2 - bad}/${CASES.length + 2} ok`);
process.exit(bad ? 1 : 0);
