// What people paste into the PGN box -> games that chess.js can read. The text is not always a clean PGN: several games
// at once, a caption above the moves, figurines or Russian letters for the pieces, long dashes (Word), no-break spaces
// (web pages), or only the address of a game. Comments and tags stay as they are, and a clean PGN comes out exactly as
// it went in: the key of a stored review is worked out from the text.
import { Chess } from "./vendor/chess.js";

// An error the page can say in the visitor's language: I18N[lang].err[code] in app.js.
export const fail = (code, ...args) => Object.assign(new Error([code, ...args].join(": ")), { code, args });

const KEPT = /(\{[^}]*\}|;[^\n]*|\[\s*[A-Za-z]+\s+"[^"]*"\s*\])/; // comments and tags
const RU = { Кр: "K", Ф: "Q", Л: "R", С: "B", К: "N" };
const tidy = s => s
  .replace(/[\u2654-\u265f]\ufe0e?/g, c => "KQRBN"[(c.charCodeAt(0) - 0x2654) % 6] || "") // ♔…♟; a pawn has no letter
  .replace(/Кр(?=[a-hx])|[ФЛСК](?=[a-hx1-8])/g, p => RU[p])
  .replace(/([18]=?)([ФЛСК])(?![а-яё])/g, (m, to, p) => to + RU[p]) // what a pawn becomes
  .replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\u2026/g, "...")
  .replace(/½\s?-\s?½/g, "1/2-1/2")
  .replace(/[\u200b-\u200d\u2060]/g, "").replace(/[^\S \t\r\n]/g, " ");

// a move, with its number or without: "Nf3", "12.exd8=Q+", "1...O-O"
const MOVE = /^(?:\d+\.*)?(?:[KQRBN]?[a-h]?[1-8]?[x-]?[a-h][1-8](?:=?[QRBN])?|[O0]-[O0](?:-[O0])?)[+#!?]*$/i;
const END = /^(?:1-0|0-1|1\/2-1\/2|\*)$/;

// Every game of the text as a PGN of its own. A new one starts at a tag after moves, or at anything after a result.
// Words before the first move (a caption) and after the last result belong to no game.
function split(text) {
  const games = [];
  let cur = "", begun = false, moves = false, over = false, depth = 0;
  const close = () => { if (moves) games.push(cur.trim()); cur = ""; begun = moves = over = false; depth = 0; };
  text.split(KEPT).forEach((part, i) => {
    if (i % 2) { // a comment or a tag
      if (part[0] === "[" && (moves || over)) close();
      if (!over) cur += part;
      return;
    }
    for (const w of part.split(/(\s+|[()])/)) {
      const word = !!w.trim(), move = MOVE.test(w), end = !depth && END.test(w);
      if (over && word) close();
      if (move || /^\d+\.+$/.test(w)) begun = true;
      if (word && !begun && !end) continue;
      if (w === "(") depth++; else if (w === ")") depth--;
      if (move) moves = true;
      if (end) over = true;
      cur += w;
    }
  });
  close();
  return games;
}

const LICHESS = /\blichess\.org\/(?:game\/(?:export\/)?)?(\w{8})(?:\w{4})?(?![\w-])/i; // 12 signs: the same game as one of its players sees it

// -> {games: [pgn, …]}, or {lichess: id} when the text is only a link to a game there
export function read(text) {
  const games = split(text.split(KEPT).map((part, i) => i % 2 ? part : tidy(part)).join(""));
  if (games.length) return { games };
  const link = LICHESS.exec(text);
  if (link) return { lichess: link[1] };
  throw fail(/\bchess\.com\//i.test(text) ? "chesscom" : "pgnNone");
}

// The game played through on a board. Reviews read their PGN here too, so what passes can be analysed.
export function play(pgn) {
  const g = new Chess();
  try { g.loadPgn(pgn); } catch (e) {
    const kind = /\[\s*Variant\s+"(?!Standard|From Position)([^"]+)"/i.exec(pgn), move = /^Invalid move in PGN: (.+)/.exec(e.message);
    if (kind) throw fail("variant", kind[1]);
    if (move) throw fail("pgnMove", `${g.moveNumber()}${g.turn() === "w" ? "." : "…"} ${move[1]}`);
    if (/FEN/.test(e.message)) throw fail("pgnFen");
    const rest = pgn.slice(e.location ? e.location.start.offset : 0).trim().split("\n")[0] || pgn.slice(-24);
    throw fail("pgnText", rest.length > 30 ? rest.slice(0, 30) + "…" : rest);
  }
  return g;
}
