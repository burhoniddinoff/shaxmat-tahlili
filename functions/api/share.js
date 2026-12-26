// POST /api/share {g, s, l, a} → {id} — qisqa havola /g/<id> (functions/g/[[path]].js) ortidagi o'yin.
//   g = "<teglar>.<yurishlar>" (lib/game.js), s = "b" — qora tomondan, l = til, a = [oq, qora] aniqlik
// Faqat odam «Havola» tugmasini bosganda keladi. Saqlanadi: o'yinning o'zi, til, aniqlik. Kim yuborgani yozilmaydi.
// Bir xil o'yin har doim bir xil manzil oladi. Javob bo'lmasa, sayt o'yinni manzilning ichiga joylaydi (uzun havola).
import { ensure, json } from "../../lib/db.js";
import { decode } from "../../lib/game.js";

const PER_IP = 60, PER_DAY = 3000, DAY = 86400000; // 10 daqiqada bitta IP dan; bir kunda hammasi
const ABC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

const hits = new Map(); // IP → [son, boshlangan vaqt]; faqat shu worker xotirasida, hech qayerga yozilmaydi
function limited(ip) {
  const now = Date.now(), h = hits.get(ip);
  if (h && now - h[1] < 600000) return ++h[0] > PER_IP;
  if (hits.size > 5000) hits.clear();
  hits.set(ip, [1, now]);
  return false;
}

async function nameOf(s) { // matndan 12 belgili nom; manzilga boshidagi 7 tasi yetadi
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  let n = 0n, out = "";
  for (const x of d.subarray(0, 12)) n = n << 8n | BigInt(x);
  while (out.length < 12) { out += ABC[Number(n % 62n)]; n /= 62n; }
  return out;
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: "baza yo'q" }, 503);
  const from = request.headers.get("origin");
  if (from && from !== new URL(request.url).origin) return json({ error: "begona sayt" }, 403);
  if (limited(request.headers.get("cf-connecting-ip") || "")) return json({ error: "juda ko'p" }, 429);
  const body = await request.text();
  if (body.length > 5000) return json({ error: "juda katta" }, 413);
  let q;
  try { q = JSON.parse(body); } catch (e) { return json({ error: "JSON emas" }, 400); }
  const game = q && decode(q.g);
  if (!game || !game.moves.length) return json({ error: "o'yin o'qilmadi" }, 400);
  const s = q.s === "b" ? "b" : "", l = ["uz", "ru", "en"].includes(q.l) ? q.l : "uz";
  const pct = v => typeof v === "number" && v >= 0 && v <= 100;
  const a = Array.isArray(q.a) && q.a.length === 2 && q.a.every(pct) ? q.a.map(v => v.toFixed(1)).join("/") : null;

  await ensure(env.DB);
  const now = Date.now(), today = await env.DB.prepare("SELECT COUNT(*) AS n FROM links WHERE ts > ?").bind(now - DAY).first("n");
  if (today >= PER_DAY) return json({ error: "bugunga yetadi" }, 429);
  const name = await nameOf([q.g, s, l].join("|"));
  for (let n = 7; n <= 12; n++) { // 7 belgi boshqa o'yinda band bo'lsa — uzunrog'i
    const id = name.slice(0, n);
    const row = await env.DB.prepare(`INSERT INTO links (id, ts, g, s, l, a) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET a = COALESCE(a, excluded.a) WHERE g = excluded.g AND s = excluded.s AND l = excluded.l
      RETURNING id`).bind(id, now, q.g, s, l, a).first();
    if (row) return json({ id });
  }
  return json({ error: "joy yo'q" }, 503);
}
