// Every language of the site has the same keys, of the same kind, and functions that take the same number of values.
// Also: every t("key") used in app.js and every data-i18n key of index.html exists.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const W = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "web") + path.sep;
const read = f => fs.readFileSync(W + f, "utf8").replace(/\r\n/g, "\n");
const app = read("app.js"), box = { window: {} };
vm.createContext(box);
vm.runInContext(read("i18n-ru.js"), box);
const { uz, en } = vm.runInContext("(" + app.slice(app.indexOf("const I18N = {") + 13, app.indexOf("\n};\n", app.indexOf("const I18N = {")) + 2) + ")", box);
const L = { uz, en, ru: box.window.I18N_RU };
const bad = [];
const kind = v => Array.isArray(v) ? "array" + v.length : typeof v === "function" ? "function" + v.length : typeof v;
function same(a, b, at) {
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!(k in a) || !(k in b)) { bad.push(`${at}.${k}: ${k in a ? "yo'q" : "ortiqcha"}`); continue; }
    if (kind(a[k]) !== kind(b[k])) bad.push(`${at}.${k}: ${kind(a[k])} / ${kind(b[k])}`);
    else if (kind(a[k]) === "object") same(a[k], b[k], `${at}.${k}`);
  }
}
same(uz, en, "en"); same(uz, L.ru, "ru");
const used = new Set([...app.matchAll(/\bt\("(\w+)"/g), ...read("index.html").matchAll(/data-i18n(?:-title)?="(\w+)"/g)].map(m => m[1]));
for (const k of used) if (k !== "vDraw_" && !(k in uz)) bad.push("ishlatilgan, lekin yo'q: " + k);
console.log(`i18n_check: ${Object.keys(uz).length} kalit, ${used.size} tasi to'g'ridan-to'g'ri ishlatilgan, ${bad.length ? "XATO\n" + bad.join("\n") : "ok"}`);
process.exitCode = bad.length ? 1 : 0;
