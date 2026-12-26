// Havoladagi o'yin. web/app.js (shareUrl) uni "<teglar>.<yurishlar>" qilib joylaydi:
//   teglar = base64url(JSON massiv, TAGS tartibida, oxirida o'yin belgisi; yo'g'i 0)
//   yurishlar = base64url, har yurish 2 bayt: qayerdan | qayerga << 6 | aylanish << 12 (a1 = 0, h8 = 63)
export const TAGS = ["White", "Black", "WhiteElo", "BlackElo", "Result", "Date", "Event", "TimeControl", "FEN"];
const PROMO = ["", "n", "b", "r", "q"];
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w";

const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const goodFen = f => /^([pnbrqk1-8]+\/){7}[pnbrqk1-8]+ [wb]( |$)/i.test(f)
  && f.split(" ")[0].split("/").every(r => [...r].reduce((n, c) => n + (+c || 1), 0) === 8);

export function decode(g) { // -> {H, moves: [[qayerdan, qayerga, aylanish]], fen}; buzuq yoki juda katta bo'lsa null
  if (typeof g !== "string" || g.length > 4000 || !/^[\w-]{2,1600}\.[\w-]*$/.test(g)) return null;
  try {
    const [t, m] = g.split("."), tags = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(unb64(t))), b = unb64(m);
    if (!Array.isArray(tags) || tags.length > TAGS.length + 1 || b.length % 2) return null;
    if (tags.some(x => x !== 0 && (typeof x !== "string" || x.length > 200))) return null;
    const H = {}, moves = [];
    TAGS.forEach((k, i) => { if (tags[i]) H[k] = tags[i]; });
    for (let i = 0; i < b.length; i += 2) {
      const v = b[i] | b[i + 1] << 8;
      if (v >> 12 > 4) return null;
      moves.push([v & 63, v >> 6 & 63, PROMO[v >> 12]]);
    }
    const game = { H, moves, fen: H.FEN || START };
    return goodFen(game.fen) && boardAt(game, moves.length) ? game : null;
  } catch (e) { return null; }
}

export function boardAt({ fen, moves }, ply) { // shu yurishdan keyingi doska: {b: 64 katak, last: [qayerdan, qayerga]}; yurib bo'lmasa null
  const [rows, turn] = fen.split(" "), b = Array(64).fill("");
  rows.split("/").forEach((r, i) => { let f = 0; for (const c of r) { if (+c) f += +c; else b[(7 - i) * 8 + f++] = c; } });
  let white = turn !== "b", last = null;
  for (const [from, to, promo] of moves.slice(0, ply)) {
    const p = b[from], kind = p.toLowerCase(), step = to - from;
    if (!p || (p < "a") !== white || (b[to] && (b[to] < "a") === white)) return null;
    if (kind === "p" && step % 8 && !b[to]) b[from + to % 8 - from % 8] = ""; // yo'l-yo'lakay olingan piyoda
    if (kind === "k" && Math.abs(step) === 2) { const rook = step > 0 ? from + 3 : from - 4; b[from + step / 2] = b[rook]; b[rook] = ""; } // rokirovka
    b[to] = promo ? white ? promo.toUpperCase() : promo : p;
    b[from] = "";
    last = [from, to];
    white = !white;
  }
  return { b, last };
}
