// Picture recognition (web/recognize.js) without a browser: boards are drawn from the card's own pieces (lib/card-atlas.js,
// the lichess set) and read back. A small stand-in for the canvas does the scaling.   node tests/recog_check.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import zlib from "node:zlib";
import { pathToFileURL, fileURLToPath } from "node:url";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = f => import(pathToFileURL(path.join(ROOT, f)).href);
const { TILE, INDEX, DATA } = await load("lib/card-atlas.js"), atlas = zlib.gunzipSync(Buffer.from(DATA, "base64"));
const { Chess } = await load("web/vendor/chess.js");
let bad = 0, n = 0;
function ok(name, cond, got) { n++; if (!cond) { bad++; console.log("FAIL", name, got === undefined ? "" : JSON.stringify(got)); } }

// ---- canvas: pictures are {width, height, d: RGBA}
function scale(im, sx, sy, sw, sh, w, h) { // area average when smaller, linear when larger
  const d = new Uint8ClampedArray(w * h * 4), axis = (s0, len, n, max) => Array.from({ length: n }, (_, i) => {
    const k = len / n, a = s0 + i * k, out = [];
    if (k <= 1) { const c = a + k / 2 - 0.5, f = Math.floor(c); out.push([f, 1 - (c - f)], [f + 1, c - f]); }
    else for (let p = Math.floor(a); p < a + k; p++) out.push([p, Math.min(p + 1, a + k) - Math.max(p, a)]);
    const sum = out.reduce((t, x) => t + x[1], 0);
    return out.map(([p, v]) => [Math.max(0, Math.min(max - 1, p)), v / sum]);
  });
  const X = axis(sx, sw, w, im.width), Y = axis(sy, sh, h, im.height);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) {
    let v = 0;
    for (const [py, wy] of Y[y]) for (const [px, wx] of X[x]) v += im.d[(py * im.width + px) * 4 + c] * wy * wx;
    d[(y * w + x) * 4 + c] = v;
  }
  return { width: w, height: h, d };
}
const canvas = () => { let out; const c = { getContext: () => ({ drawImage: (im, sx, sy, sw, sh, dx, dy, w, h) => { out = scale(im, sx, sy, sw, sh, w, h); }, getImageData: () => ({ data: out.d }) }) }; return c; };
const box = { document: { createElement: canvas }, fetch: async f => ({ json: async () => JSON.parse(fs.readFileSync(path.join(ROOT, "web", f), "utf8")) }), Math, Uint8Array, Float32Array, Int32Array };
vm.createContext(box);
vm.runInContext(fs.readFileSync(path.join(ROOT, "web/recognize.js"), "utf8") + "\nthis.RECOG = RECOG;", box);

// ---- drawing a board
const BROWN = [[240, 217, 181], [181, 136, 99]], mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function board({ fen, last = [], flip, W, H, x = 0, y = 0, colours = BROWN, ui, dots = [], arrow }) {
  const w = W || 8 * TILE, h = H || 8 * TILE, d = new Uint8ClampedArray(w * h * 4).fill(255), im = { width: w, height: h, d };
  const set = (px, py, c) => { if (px >= 0 && py >= 0 && px < w && py < h) for (let i = 0; i < 3; i++) d[(py * w + px) * 4 + i] = c[i]; };
  const get = (px, py) => [...d.subarray((py * w + px) * 4, (py * w + px) * 4 + 3)];
  const rect = (X, Y, ww, hh, c) => { for (let j = Y; j < Y + hh; j++) for (let i = X; i < X + ww; i++) set(i, j, c); };
  rect(0, 0, w, h, [22, 21, 18]);
  if (ui) ui(rect);
  const rows = fen.split(" ")[0].split("/").map(r => r.replace(/\d/g, k => ".".repeat(+k)));
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const R = flip ? 7 - r : r, F = flip ? 7 - f : f, sq = "abcdefgh"[F] + (8 - R), z = rows[R][F];
    let bg = colours[(r + f) % 2];
    if (last.includes(sq)) bg = mix(bg, [155, 199, 0], 0.41);
    for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
      const code = z === "." ? 0 : atlas[INDEX.pieces[z] + j * TILE + i];
      let c = code < 16 ? mix(bg, [0, 0, 0], code / 15) : Array(3).fill((code - 16) * 17);
      if (z === "." && dots.includes(sq) && Math.hypot(i - TILE / 2, j - TILE / 2) < TILE * 0.17) c = mix(bg, [0, 0, 0], 0.14);
      set(x + f * TILE + i, y + r * TILE + j, c);
    }
  }
  if (arrow) for (let j = 0; j < 4 * TILE; j++) for (let i = -6; i < 6; i++) { const X = x + arrow * TILE + TILE / 2 + i, Y = y + 2.5 * TILE + j; set(X, Y, mix(get(X, Y), [255, 170, 0], 0.8)); }
  return im;
}
async function read(name, o, im) {
  const r = await box.RECOG.recognize(im || board(o));
  if (!r.ok) return ok(name, false, "no board");
  const c = new Chess(o.fen, { skipValidation: true }), wrong = [];
  for (const x of r.cells) { const p = c.get(x.sq), want = p ? p.color + p.type.toUpperCase() : null; if (want !== x.piece) wrong.push(`${x.sq} ${want} ${x.piece}`); }
  ok(name, !wrong.length && r.known && r.flipped === !!o.flip, wrong.slice(0, 5));
  if (o.last) ok(name + ": who moves", r.toMove === o.fen.split(" ")[1], r.toMove);
}
const s = JSON.parse(fs.readFileSync(path.join(ROOT, "web/data/sample.json"), "utf8")), c = new Chess(), pos = [];
for (const m of s.moves) { const v = c.move(m.san); pos.push({ fen: c.fen(), last: [v.from, v.to] }); }
const P = [pos[7], pos[18], pos[25], { fen: "r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 9" }, { fen: "8/5pk1/6p1/3R3p/7P/5PP1/r4K2/8 b - - 0 40" }];
const panel = (X, Y) => rect => { rect(X, Y, 330, 480, [38, 36, 33]); for (let i = 0; i < 14; i++) for (let k = 0; k < 20; k++) rect(X + 15 + k * 14, Y + 20 + i * 32, 7, 12, [186, 186, 186]); };
for (const [i, p] of P.entries()) for (const flip of [false, true]) {
  const o = { ...p, flip }, at = `position ${i + 1}${flip ? " from Black" : ""}`;
  await read(at + ", the board alone", o);
  await read(at + ", a computer screen", { ...o, W: 1500, H: 850, x: 300, y: 130, ui: panel(810, 130) });
  await read(at + ", a phone screen", { ...o, W: 480, H: 1060, y: 250, ui: rect => { rect(0, 190, 480, 60, [38, 36, 33]); rect(0, 730, 480, 60, [38, 36, 33]); } });
  const big = board({ ...o, W: 560, H: 540, x: 37, y: 21 });
  await read(at + ", squares of 34 pixels", o, scale(big, 0, 0, 560, 540, 317, 306));
}
await read("a green board", { ...P[1], colours: [[235, 236, 208], [115, 149, 82]] });
await read("a grey board", { ...P[1], colours: [[220, 220, 220], [171, 171, 171]] });
const empty = ["d4", "e5", "h5", "c1", "d8"].filter(q => !new Chess(P[3].fen).get(q));
await read("dots of legal moves", { ...P[3], dots: empty, colours: [[235, 236, 208], [115, 149, 82]] });
{ // an arrow over the d file: what it covers may be read wrongly, but nothing appears on the empty squares
  const o = { ...P[3], arrow: 3, colours: [[235, 236, 208], [115, 149, 82]] }, r = await box.RECOG.recognize(board(o)), cc = new Chess(o.fen);
  ok("an arrow is not a piece", r.ok && r.cells.every(x => cc.get(x.sq) || !x.piece), r.ok && r.cells.filter(x => !cc.get(x.sq) && x.piece).map(x => x.sq + x.piece));
}
const noise = { width: 600, height: 500, d: new Uint8ClampedArray(600 * 500 * 4).map((_, i) => (i * 7919 % 251)) };
ok("a picture without a board", !(await box.RECOG.recognize(noise)).ok);
const shapes = JSON.parse(fs.readFileSync(path.join(ROOT, "web/data/shapes.json"), "utf8"));
ok("every set has all twelve pieces", Object.values(shapes).every(([, ...l]) => new Set(l.map(t => t[0])).size === 12 && l.every(t => /^[0-9a-f]{100}$/.test(t[1]))), Object.keys(shapes).length);
console.log(`recog_check: ${n - bad}/${n} ok, ${Object.keys(shapes).length} ta dona to'plami`);
process.exitCode = bad ? 1 : 0;
