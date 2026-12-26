// Short links (/g/<id>): the packed game, the board after any move, the card image and, when dev_stats.bat is running, the server.
//   node tests/share_check.mjs [games.json]      games.json: a list of PGNs (as for port_check); without it — the sample game
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";
import { pathToFileURL, fileURLToPath } from "node:url";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = f => import(pathToFileURL(path.join(ROOT, f)).href);
const { decode, boardAt, TAGS } = await load("lib/game.js"), { card, words, resultText, W, H } = await load("lib/card.js"), { Chess } = await load("web/vendor/chess.js");
let bad = 0, n = 0;
function ok(name, cond, got) { n++; if (!cond) { bad++; console.log("FAIL", name, got === undefined ? "" : JSON.stringify(got)); } }

// ---------------------------------------------------------------- the site's own packing code (web/app.js) against lib/game.js
const app = fs.readFileSync(path.join(ROOT, "web/app.js"), "utf8").replace(/\r\n/g, "\n");
const cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a)));
const box = { btoa, atob, TextEncoder, TextDecoder, Uint8Array, location: { origin: "https://x", pathname: "/" }, S: {} };
vm.createContext(box);
vm.runInContext(cut("const b64 = bytes", "async function shortUrl") + "\nthis.shareUrl = shareUrl;", box);
const pack = (headers, ucis, key, ply = 0, flip = false) => { box.S = { res: { headers, moves: ucis.map(uci => ({ uci })), key }, ply, flip }; return box.shareUrl(); };
const g0 = u => /#g=1\.([\w.-]+)/.exec(u)[1];

const file = process.argv[2];
const pgns = file ? JSON.parse(fs.readFileSync(file, "utf8")) : [JSON.parse(fs.readFileSync(path.join(ROOT, "web/data/sample.json"), "utf8"))]
  .map(s => s.moves.map((m, i) => (i % 2 ? "" : `${i / 2 + 1}. `) + m.san).join(" "));
pgns.push("1. e4 a6 2. e5 d5 3. exd6 Nf6 4. dxc7 Nbd7 5. cxd8=N e5 6. Nf3 e4 7. Be2 e3 8. O-O exf2+ 9. Kh1 b5 10. a4 bxa4 11. b4 axb3 12. c4 b2 13. c5 bxa1=Q"); // en passant twice, promotion to a knight and to a queen
pgns.push('[SetUp "1"]\n[FEN "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1"]\n\n1... O-O 2. O-O-O Rae8 3. Kb1');
let plies = 0, worst = 0;
for (const pgn of pgns) {
  const c = new Chess();
  c.loadPgn(pgn);
  const hist = c.history({ verbose: true }), H0 = c.getHeaders ? c.getHeaders() : c.header();
  const url = pack(H0, hist.map(m => m.lan), "live_123_d16", 3, true), game = decode(g0(url));
  worst = Math.max(worst, g0(url).length);
  ok("the server reads what the site packs", game && game.moves.length === hist.length && url.endsWith("&p=3&s=b"), url.slice(0, 80));
  if (!game) continue;
  for (let p = 0; p <= hist.length; p++) {
    const want = (p ? hist[p - 1].after : hist.length ? hist[0].before : c.fen()).split(" ")[0], { b, last } = boardAt(game, p);
    let fen = "";
    for (let r = 7; r >= 0; r--) { let e = 0; for (let f = 0; f < 8; f++) { const x = b[r * 8 + f]; if (!x) { e++; continue; } fen += (e || "") + x; e = 0; } fen += (e || "") + (r ? "/" : ""); }
    if (fen !== want) { ok(`board after ply ${p}`, false, [fen, want]); break; }
    if (p && last.map(s => "abcdefgh"[s % 8] + ((s >> 3) + 1)).join("") !== hist[p - 1].lan.slice(0, 4)) { ok("last move", false, [p, last]); break; }
    plies++;
  }
}
ok("boards compared", plies > 30, plies);

// ---------------------------------------------------------------- damaged and hostile input
const e4 = g0(pack({ White: "a", Black: "b" }, ["e2e4", "e7e5"])), enc = o => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url"), mv = e4.split(".")[1];
ok("a normal small game", decode(e4).moves.length === 2);
for (const [name, g] of Object.entries({
  "not a string": 5, empty: "", "no moves part": enc([0]), "not JSON": enc("{oops") + "." + mv, "not a list": enc({ a: 1 }) + "." + mv, "tag is an object": enc([{}]) + "." + mv,
  "tag too long": enc(["x".repeat(201)]) + "." + mv, "too many tags": enc(Array(11).fill(0)) + "." + mv, "odd bytes": enc([0]) + "." + Buffer.from([12, 7, 1]).toString("base64url"),
  "white moves twice": enc([0]) + "." + g0(pack({}, ["e2e4", "d2d4"])).split(".")[1], "empty square": enc([0]) + "." + g0(pack({}, ["e4e5"])).split(".")[1],
  "takes its own piece": enc([0]) + "." + g0(pack({}, ["a1a2"])).split(".")[1], "bad FEN": enc([0, 0, 0, 0, 0, 0, 0, 0, "9/8/8/8/8/8/8/8 w"]) + "." + mv,
  "characters outside base64url": e4 + "<script>", "too long": enc([0]) + "." + "A".repeat(5000),
})) ok("rejected: " + name, decode(g) === null, g);

// ---------------------------------------------------------------- the image
function readPng(buf) {
  const parts = {};
  if (buf.readUInt32BE(0) !== 0x89504e47) return null;
  for (let p = 8; p < buf.length;) {
    const len = buf.readUInt32BE(p), type = buf.toString("latin1", p + 4, p + 8), body = buf.subarray(p + 8, p + 8 + len);
    if (zlib.crc32(buf.subarray(p + 4, p + 8 + len)) !== buf.readUInt32BE(p + 8 + len)) return null;
    parts[type] = body; p += 12 + len;
  }
  const w = parts.IHDR.readUInt32BE(0), h = parts.IHDR.readUInt32BE(4), raw = zlib.inflateSync(parts.IDAT), px = Buffer.alloc(w * h);
  if (raw.length !== (w + 1) * h) return null;
  for (let y = 0; y < h; y++) { if (raw[y * (w + 1)] !== 2) return null; for (let x = 0; x < w; x++) px[y * w + x] = raw[y * (w + 1) + 1 + x] + (y ? px[(y - 1) * w + x] : 0); }
  return { w, h, colours: parts.PLTE.length / 3, max: px.reduce((a, b) => Math.max(a, b), 0), at: (x, y) => [...parts.PLTE.subarray(px[y * w + x] * 3, px[y * w + x] * 3 + 3)].join() };
}
const start = boardAt(decode(e4), 1), draw = async o => readPng(Buffer.from(await (await card({ ...start, players: { w: {}, b: {} }, lang: "uz", ...o })).arrayBuffer()));
let p = await draw({ result: "½-½", line: "1 yurish" });
ok("PNG is whole", p && p.w === W && p.h === H && p.colours <= 256 && p.max < p.colours, p && [p.w, p.h, p.colours, p.max]);
ok("squares: a8 light, a1 dark, e2 and e4 marked", [p.at(24, 24), p.at(24, 500), p.at(22 + 4 * 60 + 2, 22 + 6 * 60 + 2), p.at(22 + 4 * 60 + 2, 22 + 4 * 60 + 2)].join(" ") === "233,237,204 119,153,84 243,236,153 243,236,153",
  [p.at(24, 24), p.at(24, 500), p.at(22 + 4 * 60 + 2, 22 + 6 * 60 + 2), p.at(22 + 4 * 60 + 2, 22 + 4 * 60 + 2)]);
p = await draw({ flipped: true });
ok("seen from Black: h1 top left is light, e4 is on the other side", p.at(24, 24) === "233,237,204" && p.at(22 + 3 * 60 + 2, 22 + 3 * 60 + 2) === "243,236,153", p.at(22 + 3 * 60 + 2, 22 + 3 * 60 + 2));
for (const name of ["", "Ж".repeat(60), "漢字 name", "Ўткир Қосимов", "a".repeat(200), "é ñ ő", "👑"]) ok("name: " + name.slice(0, 12), await draw({ players: { w: { name, elo: "3000", acc: 100 }, b: { name, acc: 0 } }, lang: "ru" }));
ok("words", [words("ru").moves(1), words("ru").moves(3), words("ru").moves(11), words("ru").moves(22), words("en").moves(1), words("xx").moves(5), resultText("1/2-1/2"), resultText("*")].join() === "1 ход,3 хода,11 ходов,22 хода,1 move,5 yurish,½-½,");

// ---------------------------------------------------------------- the server
const B = "http://localhost:8790", up = await fetch(B + "/g/zzzzzzz").then(r => r.status === 404, () => false);
if (up) {
  const post = (b, h = {}) => fetch(B + "/api/share", { method: "POST", headers: { "content-type": "application/json", ...h }, body: typeof b === "string" ? b : JSON.stringify(b) }).then(async r => [r.status, await r.json().catch(() => null)]);
  const get = async p => { const r = await fetch(B + p, { redirect: "manual" }); return { s: r.status, type: r.headers.get("content-type"), cache: r.headers.get("cache-control"), buf: Buffer.from(await r.arrayBuffer()) }; };
  const g = g0(pack({ White: `Sinov <b>"A"`, Black: "Sinov & B", WhiteElo: "900", Result: "0-1" }, ["e2e4", "e7e5", "g1f3"]));
  const [s1, j1] = await post({ g, s: "b", l: "ru", a: [91.26, 40] }), [, j2] = await post({ g, s: "b", l: "ru" }), [, j3] = await post({ g, s: "", l: "ru" });
  ok("a short address", s1 === 200 && /^[0-9A-Za-z]{7}$/.test(j1.id), [s1, j1]);
  ok("the same game has the same address, the other side another", j2.id === j1.id && j3.id !== j1.id, [j1, j2, j3]);
  const h = await get(`/g/${j1.id}/2`), t = h.buf.toString();
  ok("card page", h.s === 200 && /html/.test(h.type) && t.includes('og:title" content="Sinov &#60;b&#62;&#34;A&#34; (900) – Sinov &#38; B · 0-1"') && t.includes('content="1-й ход · точность 91.3 – 40.0. ') && t.includes(`og:image" content="${B}/g/${j1.id}/2.png"`), t.slice(0, 900));
  ok("nothing from the names runs as HTML", !/<b>/.test(t));
  ok("people go to the site itself", t.includes(`location.replace("/#g=1.${g}&p=2&s=b")`));
  for (const q of ["", "/2", "/999"]) { const i = await get(`/g/${j1.id}${q}.png`), r = readPng(i.buf); ok("image " + q, i.s === 200 && i.type === "image/png" && r && r.w === W, [i.s, i.type]); }
  const lost = await get("/g/zzzzzzz"), odd = await get("/g/a/b/c"), li = await get("/g/zzzzzzz.png");
  ok("unknown address: the site opens and says so", lost.s === 404 && odd.s === 404 && li.s === 404 && lost.buf.includes('location.replace("/#g=0")') && lost.cache === "no-store", [lost.s, odd.s, li.s]);
  ok("refused", [(await post("{")), (await post({})), (await post({ g: "AA.AA" })), (await post({ g: enc([0]) + "." })), (await post("x".repeat(6000))), (await post({ g }, { origin: "https://evil.example" }))].map(x => x[0]).join() === "400,400,400,400,413,403");
  ok("strange side, language and accuracy are ignored", (await post({ g, s: "x", l: "ru", a: [500, "1"] }))[1].id === j3.id);
  const miss = await get("/data/yoq.json"), home = await get("/"), data = await get("/data/sample.json");
  ok("a missing file is 404, not the home page", miss.s === 404 && home.s === 200 && data.s === 200 && /json/.test(data.type), [miss.s, home.s, data.s]);
  ok("data files are checked for a new version", !/86400/.test(data.cache || "") && !/86400/.test(miss.cache || ""), [data.cache, miss.cache]);
}
console.log(`share_check: ${n - bad}/${n} ok, ${plies} ta doska, eng uzun o'yin ${worst} belgi${up ? "" : " (server o'chiq: faqat hisob-kitob qismi)"}`);
process.exitCode = bad ? 1 : 0;
