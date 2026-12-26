// Havola kartasining rasmi (og:image): doska, o'yinchilar, aniqlik, natija. 1000×524 PNG, 8 bitli palitra.
// Kutubxonasiz: Cloudflare bepul tarifida bitta so'rovga ~10 ms protsessor vaqti beriladi.
import { TILE, INDEX, DATA } from "./card-atlas.js";

export const W = 1000, H = 524;
const WORDS = {
  uz: { name: "Shaxmat tahlili", white: "Oq", black: "Qora", acc: "aniqlik", moves: n => `${n} yurish`, at: n => `${n}-yurish` },
  ru: { name: "Анализ шахматных партий", white: "Белые", black: "Чёрные", acc: "точность", at: n => `${n}-й ход`,
    moves: n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "ход" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? "хода" : "ходов"}` },
  en: { name: "Chess Review", white: "White", black: "Black", acc: "accuracy", moves: n => `${n} move${n === 1 ? "" : "s"}`, at: n => `move ${n}` },
};
export const words = l => WORDS[l] || WORDS.uz;
export const resultText = r => ({ "1-0": "1-0", "0-1": "0-1", "1/2-1/2": "½-½" })[r] || "";

// ---------------------------------------------------------------- palitra: har "ramp" 16 pog'ona, fondan rangga
const PAL = [];
const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
function ramp(from, to) { const at = PAL.length; for (let i = 0; i < 16; i++) PAL.push(mix(from, to, i / 15)); return at; }
const BLACK = rgb("#000000"), WHITE = rgb("#ffffff"), BG = rgb("#262421"), PANEL = rgb("#33302d"), TEXT = rgb("#ffffff"), MUTED = rgb("#aaa6a0"), GREEN = rgb("#81b64c");
const LIGHT = rgb("#e9edcc"), DARK = rgb("#779954"), MARK = [255, 235, 90];
const SQUARE = [LIGHT, DARK, mix(LIGHT, MARK, .45), mix(DARK, MARK, .45), GREEN].map(c => ramp(c, BLACK)), GREY = ramp(BLACK, WHITE);
const BG_PANEL = ramp(BG, PANEL), BG_GREEN = ramp(BG, GREEN), BG_TEXT = ramp(BG, TEXT), BG_MUTED = ramp(BG, MUTED);
const PN_TEXT = ramp(PANEL, TEXT), PN_MUTED = ramp(PANEL, MUTED), PN_GREEN = ramp(PANEL, mix(GREEN, WHITE, .25)), DISC_IN = ramp(MUTED, rgb("#141312"));

const through = (bytes, stream) => new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then(b => new Uint8Array(b));
let shapes = null;
const load = () => shapes || (shapes = through(Uint8Array.from(atob(DATA), c => c.charCodeAt(0)), new DecompressionStream("gzip")));

// ---------------------------------------------------------------- chizish. px: har qator boshida PNG filtri uchun bitta 0
function painter(S) {
  const px = new Uint8Array((W + 1) * H), at = (x, y) => y * (W + 1) + 1 + x;
  const rect = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) px.fill(c, at(x, j), at(x + w, j)); };
  function round(x, y, w, h, r, ramp) { // burchaklari silliq to'rtburchak; r = w / 2 bo'lsa doira
    rect(x, y + r, w, h - 2 * r, ramp + 15);
    for (let j = 0; j < r; j++) {
      for (let i = 0; i < w; i++) {
        const dx = i < r ? r - i - .5 : i >= w - r ? i - w + r + .5 : 0, k = Math.round(15 * Math.min(1, Math.max(0, r + .5 - Math.hypot(dx, r - j - .5))));
        if (k) px[at(x + i, y + j)] = px[at(x + i, y + h - 1 - j)] = ramp + k;
      }
    }
  }
  function piece(p, x, y, square) {
    for (let o = INDEX.pieces[p], j = 0; j < TILE; j++) {
      for (let i = 0, d = at(x, y + j); i < TILE; i++, o++, d++) { const c = S[o]; if (c) px[d] = c < 16 ? square + c : GREY + c - 16; }
    }
  }
  const chars = (s, f) => [...String(s)].map(c => INDEX.fonts[f][c] ? c : INDEX.fonts[f][c.normalize("NFD")[0]] ? c.normalize("NFD")[0] : ({ "Қ": "К", "қ": "к", "Ғ": "Г", "ғ": "г", "Ҳ": "Х", "ҳ": "х", "’": "'", "‘": "'", "ʻ": "'", "ʼ": "'" })[c] || "?");
  const width = (s, f) => chars(s, f).reduce((n, c) => n + INDEX.fonts[f][c][5], 0);
  function text(s, x, y, f, ramp, side) { // y = asos chizig'i; side: 1 — x o'ng cheti, .5 — o'rtasi
    x = Math.round(x - width(s, f) * (side || 0));
    for (const c of chars(s, f)) {
      const [o, w, h, gx, gy, adv] = INDEX.fonts[f][c];
      for (let j = 0, q = o; j < h; j++) for (let i = 0, d = at(x + gx, y + gy + j); i < w; i++, q++, d++) if (S[q]) px[d] = ramp + S[q];
      x += adv;
    }
  }
  function fit(s, max) { // sig'adigan [matn, shrift]: katta, kichik, keyin qisqartirib
    if (width(s, 0) <= max) return [s, 0];
    if (width(s, 1) <= max) return [s, 1];
    let c = [...s];
    while (c.length > 1 && width(c.join("") + "…", 1) > max) c.pop();
    return [c.join("").trimEnd() + "…", 1];
  }
  return { px, rect, round, piece, text, width, fit };
}

// ---------------------------------------------------------------- PNG
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
function chunk(type, body) {
  const out = new Uint8Array(body.length + 12), v = new DataView(out.buffer);
  v.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  let c = 0xffffffff;
  for (let i = 4; i < body.length + 8; i++) c = CRC[(c ^ out[i]) & 255] ^ c >>> 8;
  v.setUint32(body.length + 8, ~c >>> 0);
  return out;
}
async function png(px) {
  const head = new Uint8Array(13), v = new DataView(head.buffer);
  v.setUint32(0, W); v.setUint32(4, H); head[8] = 8; head[9] = 3;
  for (let i = px.length - 1; i > W; i--) px[i] -= px[i - W - 1]; // har qator — yuqoridagisidan farqi ("Up" filtri): siqish ancha tezlashadi
  for (let i = 0; i < px.length; i += W + 1) px[i] = 2;
  return new Blob([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", head), chunk("PLTE", Uint8Array.from(PAL.flat())),
    chunk("IDAT", await through(px, new CompressionStream("deflate"))), chunk("IEND", new Uint8Array(0))]);
}

// {b, last} — lib/game.js boardAt; black — doska qora tomondan; white/black: {name, elo, acc}; result, line — tayyor matn
export async function card({ b, last, flipped, players, result, line, lang }) {
  const P = painter(await load()), T = words(lang), X = 22, Y = 22, R = X + 8 * TILE + 28, RW = W - 22 - R;
  P.rect(0, 0, W, H, BG_PANEL);
  for (let i = 0; i < 64; i++) {
    const f = i % 8, r = i >> 3, x = X + (flipped ? 7 - f : f) * TILE, y = Y + (flipped ? r : 7 - r) * TILE;
    const sq = SQUARE[((f + r) % 2 ? 0 : 1) + (last && last.includes(i) ? 2 : 0)];
    P.rect(x, y, TILE, TILE, sq);
    if (b[i]) P.piece(b[i], x, y, sq);
  }
  [flipped ? "w" : "b", flipped ? "b" : "w"].forEach((side, i) => { // yuqoridagi va pastdagi o'yinchi, doskadagi tomoni yonida
    const p = players[side], y = i ? Y + 8 * TILE - 114 : Y, [name, f] = P.fit(p.name || T[side === "w" ? "white" : "black"], RW - 78);
    P.round(R, y, RW, 114, 12, BG_PANEL);
    if (side === "w") P.round(R + 20, y + 22, 24, 24, 12, PN_TEXT);
    else { P.round(R + 20, y + 22, 24, 24, 12, PN_MUTED); P.round(R + 22, y + 24, 20, 20, 10, DISC_IN); }
    P.text(name, R + 58, y + (f ? 42 : 44), f, PN_TEXT);
    if (p.elo) P.text(p.elo, R + 58, y + 88, 1, PN_MUTED);
    if (p.acc != null) {
      const num = p.acc.toFixed(1), w = P.width(num, 2);
      P.text(num, R + RW - 20, y + 97, 2, PN_GREEN, 1);
      P.text(T.acc, R + RW - 33 - w, y + 88, 1, PN_MUTED, 1);
    }
  });
  const mid = R + RW / 2;
  if (result) P.text(result, mid, 218, 2, BG_TEXT, .5);
  if (line) P.text(line, mid, result ? 260 : 226, 1, BG_MUTED, .5);
  const [brand, bf] = P.fit(T.name, RW - 80), bw = P.width(brand, bf) + TILE + 14, bx = Math.round(mid - bw / 2);
  P.round(bx, 306, TILE, TILE, 12, BG_GREEN);
  P.piece("N", bx, 306, SQUARE[4]);
  P.text(brand, bx + TILE + 14, 346, bf, BG_TEXT);
  return png(P.px);
}
