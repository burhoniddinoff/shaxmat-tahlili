// What people paste into the PGN box (web/pgn.js): clean games come out untouched, untidy ones become readable, and what
// cannot be read gets a code the page has words for.   node tests/pgn_check.mjs [games.json]      games.json: a list of PGNs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { pathToFileURL, fileURLToPath } from "node:url";
const W = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "web");
const P = await import(pathToFileURL(path.join(W, "pgn.js")).href);
let bad = 0, n = 0;
function ok(name, cond, got) { n++; if (!cond) { bad++; console.log("FAIL", name, got === undefined ? "" : JSON.stringify(got)); } }
const sans = pgn => P.play(pgn).history().join(" ");
const read = text => { try { const r = P.read(text); return r.games ? { ...r, sans: r.games.map(sans) } : r; } catch (e) { return { code: e.code, args: e.args, message: e.message }; } };

// ---------------------------------------------------------------- a clean PGN is not touched: its review is stored under the text
const CLOCK = '[Event "Live Chess"]\n[Site "Chess.com"]\n[White "ali"]\n[Black "vali"]\n[Result "1-0"]\n[Link "https://www.chess.com/game/live/1"]\n\n1. e4 {[%clk 0:09:58]} 1... e5 {[%clk 0:09:55]} 2. Nf3 {[%clk 0:09:50]} 2... Nc6 {[%clk 0:09:40]} 1-0';
const clean = [CLOCK, "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6", "e4 e5 Nf3 Nc6", "1.e4 e5 2.Nf3 Nc6 *", "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. 0-0 Nf6 1/2-1/2",
  '[Event "x"]\n\n1. e4 $1 e5 (1... c5 2. Nf3 (2. c3 d5) d6) 2. Nf3 {yaxshi; [juda] (zo\'r) 1-0} Nc6 $6 3. Bc4! Bc5?! *', "1. e4 ; izoh 1-0\ne5 2. Nf3",
  '[SetUp "1"]\n[FEN "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1"]\n\n1... O-O 2. O-O-O Rae8 3. Kb1', "1. e4 a6 2. e5 d5 3. exd6 Nf6 4. dxc7 Nbd7 5. cxd8=N e5 6. Nxb7 1-0",
  '[White "Крамник ♘ ½–½"]\n[Black "{a; b}"]\n\n1. d4 {Кf3 ♞ – ½–½} d5 0-1'];
const file = process.argv[2];
if (file) clean.push(...JSON.parse(fs.readFileSync(file, "utf8")));
for (const pgn of clean) { const r = read(pgn); ok("clean PGN comes out as it went in", r.games && r.games.length === 1 && r.games[0] === pgn.trim(), { pgn: pgn.slice(0, 60), got: r.code || (r.games || []).map(x => x.slice(0, 60)) }); }

// ---------------------------------------------------------------- untidy texts of one game
const one = (name, text, want) => { const r = read(text); ok(name, r.sans && r.sans.length === 1 && r.sans[0] === want, r.sans || r); };
one("figurines", "1. e4 e5 2. ♘f3 ♞c6 3. ♗b5 ♟a6 4. ♗xc6 dxc6 5. ♕e2 ♛d4 6. ♔f1 ♚d7", "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 Qe2 Qd4 Kf1 Kd7");
one("figurines as text signs", "1. e4 e5 2. ♘\ufe0ef3 ♞\ufe0ec6", "e4 e5 Nf3 Nc6");
one("Russian letters", "1. e4 e5 2. Кf3 Кc6 3. Сc4 Сc5 4. Крf1 Фe7 5. Фe2 Крf8", "e4 e5 Nf3 Nc6 Bc4 Bc5 Kf1 Qe7 Qe2 Kf8");
one("Russian promotion and rook", '[FEN "4k3/P7/8/8/8/8/8/R3K3 w Q - 0 1"]\n\n1. a8Ф+ Крd7 2. Лa7+ Крe6', "a8=Q+ Kd7 Ra7+ Ke6");
one("long dashes", "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O–O Nf6 1–0", "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6");
one("half signs", "1. e4 e5 ½–½", "e4 e5"); one("half signs, spaces", "1. e4 e5 ½ - ½", "e4 e5");
one("one sign for three dots", "1. e4 1… e5 2. Nf3", "e4 e5 Nf3");
one("no-break and zero-width spaces", "\ufeff1.\u00a0e4\u2009e5\u200b 2.\u202fNf3", "e4 e5 Nf3");
one("a caption with a result above", "Ali (1500) – Vali (1480), 30.12.2026, 1–0\n1. e4 e5 2. Nf3 1-0", "e4 e5 Nf3");
one("words after the result", "1. e4 e5 1-0 zo'r o'yin bo'ldi!", "e4 e5"); one("a note after the result", "1. e4 e5 1-0 {White won}", "e4 e5");
one("tags without quotes are left out", "[White Ali]\n[Black Vali]\n1. e4 e5", "e4 e5");
one("lower-case castling zeros", "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. 0–0", "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O");
ok("names keep their letters", P.play(P.read('[White "Крамник – ♘"]\n\n1. e4 ♞c6').games[0]).getHeaders().White === "Крамник – ♘");

// ---------------------------------------------------------------- several games at once
const many = (name, text, want) => { const r = read(text); ok(name, r.sans && r.sans.join("|") === want, r.sans || r); };
const A = '[White "a"]\n[Black "b"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0', B = '[White "c"]\n[Black "d"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1';
many("two games with tags", A + "\n\n" + B, "e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#|f3 e5 g4 Qh4#");
many("two games, no results", A.replace(" 1-0", "").replace('"1-0"', '"*"') + "\n" + B, "e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#|f3 e5 g4 Qh4#");
many("two games without tags", "1. e4 e5 1-0 1. d4 d5 0-1", "e4 e5|d4 d5"); many("with captions between", "Birinchi: 1. e4 e5 1-0\nIkkinchi: 1. d4 d5 *", "e4 e5|d4 d5");
many("a tag block with no moves is no game", '[White "x"]\n[Result "*"]\n\n*\n\n' + B, "f3 e5 g4 Qh4#");
{ const t = [A, B, A].join("\n\n"), r = P.read(t); ok("the rest can be pasted again", r.games.length === 3 && P.read(r.games.slice(1).join("\n\n")).games.join("\n\n") === [B, A].join("\n\n")); }

// ---------------------------------------------------------------- links, and what is no game at all
const link = (text, id) => ok("link " + text, read(text).lichess === id, read(text));
link("https://lichess.org/q7ZvsdUF", "q7ZvsdUF"); link("lichess.org/q7ZvsdUF/black#12", "q7ZvsdUF"); link("https://lichess.org/q7ZvsdUFabcd", "q7ZvsdUF"); link("Qara: https://lichess.org/game/q7ZvsdUF zo'r", "q7ZvsdUF");
const err = (name, text, code, arg) => { const r = read(text); ok(name, r.code === code && (arg === undefined || r.args[0] === arg), r); };
err("chess.com link", "https://www.chess.com/game/live/123456789012", "chesscom"); err("chess.com link in a sentence", "Check this: https://www.chess.com/live/game/1", "chesscom");
err("a word", "salom", "pgnNone"); err("tags only", '[White "a"]\n[Black "b"]', "pgnNone"); err("a result only", "*", "pgnNone"); err("another page of lichess", "https://lichess.org/study/abcd", "pgnNone");
err("a move that is not possible", "1. e4 e5 2. Ke3 Nc6", "pgnMove", "2. Ke3"); err("the same for Black", "1. e4 Ke6", "pgnMove", "1… Ke6");
err("a broken place", "1. e4 e5 2. Nf3 ??? Nc6 @@@ 3. Bb5", "pgnText"); err("a note with no end", "1. e4 {salom e5", "pgnText", "{salom e5");
err("a broken start position", '[FEN "salom"]\n\n1. e4', "pgnFen");
err("another kind of chess", '[Variant "Crazyhouse"]\n\n1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. P@d4', "variant", "Crazyhouse");
one("a game of Chess960 that reads as an ordinary one", '[Variant "Chess960"]\n[SetUp "1"]\n[FEN "bqnrkbrn/pppppppp/8/8/8/8/PPPPPPPP/BQNRKBRN w - - 0 1"]\n\n1. e4 e5', "e4 e5");
err("a wrong move in ordinary chess with the tag", '[Variant "Standard"]\n\n1. e5', "pgnMove", "1. e5");
{ const r = read("1. e4 e5 2. @ " + "bu juda uzun va tushunarsiz bir gap ".repeat(3)); ok("a long broken place is shortened", r.code === "pgnText" && r.args[0].length <= 31 && r.args[0].endsWith("…"), r); }

// ---------------------------------------------------------------- the page has words for every code
const src = f => fs.readFileSync(path.join(W, f), "utf8").replace(/\r\n/g, "\n"), app = src("app.js"), box = { window: {} };
vm.createContext(box); vm.runInContext(src("i18n-ru.js"), box);
const { uz, en } = vm.runInContext("(" + app.slice(app.indexOf("const I18N = {") + 13, app.indexOf("\n};\n", app.indexOf("const I18N = {")) + 2) + ")", box);
const js = src("pgn.js") + src("local-api.js"); // the codes: words in quotes after "fail(", and what fetchSite says of a missing page
const codes = new Set([...[...js.matchAll(/\bfail\((.*)$/gm)].flatMap(m => [...m[1].matchAll(/"(\w{3,})"/g)].map(x => x[1])), "nick", "gone"]);
ok("the source and the texts have the same codes", [...codes].sort().join() === Object.keys(uz.err).sort().join(), [...codes]);
for (const [l, x] of Object.entries({ uz, en, ru: box.window.I18N_RU })) for (const c of codes) ok(`${l}: words for ${c}`, x.err[c] !== undefined);

console.log(`pgn_check: ${n - bad}/${n} ok${file ? ` (${clean.length} clean games)` : ""}`);
process.exitCode = bad ? 1 : 0;
