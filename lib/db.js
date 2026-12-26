// Cloudflare D1 (Pages loyihasida binding nomi `DB`): qisqa havolalar. Jadval birinchi so'rovda yaratiladi, alohida migratsiya kerak emas.
const SCHEMA = [
  // qisqa havolalar (/g/<id>): g = o'yin (lib/game.js), s = "b" qora tomondan, l = til, a = "oq/qora" aniqlik
  `CREATE TABLE IF NOT EXISTS links (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, g TEXT NOT NULL, s TEXT NOT NULL, l TEXT NOT NULL, a TEXT)`,
  `CREATE INDEX IF NOT EXISTS links_ts ON links(ts)`,
];

let ready = null;
export function ensure(db) {
  if (!ready) ready = db.batch(SCHEMA.map(s => db.prepare(s))).catch(e => { ready = null; throw e; });
  return ready;
}

export const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});
