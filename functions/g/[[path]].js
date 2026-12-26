// /g/<id>[/<yarim yurish>] — qisqa havola: Telegram va boshqalar uchun karta (og: teglari), odam uchun saytning o'zi.
// /g/<id>[/<yarim yurish>].png — shu kartaning rasmi (lib/card.js). O'yin bazadan olinadi (functions/api/share.js saqlagan).
import { ensure } from "../../lib/db.js";
import { decode, boardAt } from "../../lib/game.js";
import { card, words, resultText, W, H } from "../../lib/card.js";

const SEE = {
  uz: "Xatolar, sababi va eng yaxshi yurishlarni ko'ring.",
  ru: "Посмотрите ошибки, их причины и лучшие ходы.",
  en: "See the mistakes, why they were wrong and the best moves.",
};
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

function page(o, status = 200) { // {lang, title, text, image, url, go}
  const w = words(o.lang), meta = (k, v) => (v ? `<meta property="${k}" content="${esc(v)}">\n` : "");
  return new Response(`<!doctype html>
<html lang="${o.lang || "uz"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(o.title || w.name)}</title>
${meta("og:type", "website")}${meta("og:site_name", w.name)}${meta("og:title", o.title)}${meta("og:description", o.text)}${meta("og:url", o.url)}${meta("og:image", o.image)}${o.image ? `<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="${W}">
<meta property="og:image:height" content="${H}">
<meta name="twitter:card" content="summary_large_image">
` : ""}<style>html{background:#262421;color:#e8e6e3;font:16px/1.5 "Segoe UI",system-ui,sans-serif}body{padding:20px}a{color:#81b64c}</style>
<script>location.replace(${JSON.stringify(o.go)})</script>
</head>
<body><a href="${esc(o.go)}">${esc(o.title || w.name)}</a></body>
</html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": status === 200 ? "public, max-age=300" : "no-store", "x-content-type-options": "nosniff" } });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url), m = /^\/g\/(([0-9A-Za-z]{7,12})(?:\/(\d{1,4}))?)(\.png)?$/.exec(url.pathname);
  const lost = () => page({ go: "/#g=0" }, 404); // sayt ochiladi va havola buzuqligini aytadi
  let row = null, game = null;
  if (m && env.DB) {
    await ensure(env.DB);
    row = await env.DB.prepare("SELECT g, s, l, a FROM links WHERE id = ?").bind(m[2]).first();
    game = row && decode(row.g);
  }
  if (!game) return m && m[4] ? new Response(null, { status: 404 }) : lost();

  const { H: tag, moves } = game, ply = Math.min(+m[3] || 0, moves.length), T = words(row.l), result = resultText(tag.Result);
  const acc = row.a ? row.a.split("/").map(Number) : [null, null], full = Math.ceil(moves.length / 2);
  const players = { w: { name: tag.White, elo: tag.WhiteElo, acc: acc[0] }, b: { name: tag.Black, elo: tag.BlackElo, acc: acc[1] } };
  if (m[4]) {
    const line = ply ? `${T.at(Math.ceil(ply / 2))} / ${full}` : T.moves(full);
    const png = await card({ ...boardAt(game, ply || moves.length), flipped: row.s === "b", players, result, line, lang: row.l });
    return new Response(png, { headers: { "content-type": "image/png", "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" } });
  }
  const who = (p, other) => (p.name || other) + (p.elo ? ` (${p.elo})` : "");
  return page({
    lang: row.l,
    title: `${who(players.w, T.white)} – ${who(players.b, T.black)}${result ? " · " + result : ""}`,
    text: `${ply ? T.at(Math.ceil(ply / 2)) : T.moves(full)}${row.a ? ` · ${T.acc} ${acc[0].toFixed(1)} – ${acc[1].toFixed(1)}` : ""}. ${SEE[row.l]}`,
    url: url.origin + url.pathname,
    image: `${url.origin}/g/${m[1]}.png`,
    go: `/#g=1.${row.g}${ply ? "&p=" + ply : ""}${row.s ? "&s=b" : ""}`,
  });
}
