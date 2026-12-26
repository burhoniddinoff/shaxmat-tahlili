// web/data/shapes.json ni yaratadi: chess.com va lichess dona to'plamlarining kichik (20x20) shakllari (web/recognize.js uchun).
// Brauzer konsolida ishlaydi: lokal saytni oching (python serve_web.py), shu faylni konsolga joylang, so'ng copy(await shapes()).
// Yangi to'plam: nomini quyidagi ro'yxatga qo'shing. Rasmlar faqat shu sahifa xotirasida ochiladi, saqlanmaydi.
const CC = "neo 8_bit alpha bases classic club condal dash game_room glass gothic icy_sea light marble maya metal nature neo_wood newspaper ocean space tournament vintage wood";
const LI = "cburnett alpha caliente california cardinal chessnut companion fresca gioco governor icpieces kosal leipzig maestro merida pirouetti staunty tatiana";
async function shapes() {
  const src = await (await fetch("/recognize.js", { cache: "no-store" })).text(); // ichki funksiyalari ham kerak
  const R = (0, eval)("(" + src.slice(src.indexOf("(() =>")).replace("return { recognize,", "return { pixels, cell, distance, recognize,").trim().replace(/;$/, "") + ")");
  const TYPES = [["R", 0, 7], ["N", 1, 6], ["B", 2, 5], ["Q", 3, 3], ["K", 4, 4], ["P", 2, 3]], G = 48, out = {}; // [dona, ikkita ustun: och va to'q katak]
  const images = async url => Object.fromEntries(await Promise.all(["w", "b"].flatMap(c => TYPES.map(async ([t]) => {
    const blob = await (await fetch(url(c, t))).blob(), im = new Image();
    im.src = URL.createObjectURL(blob.type.includes("svg") ? new Blob([await blob.text()], { type: "image/svg+xml" }) : blob);
    await im.decode();
    return [c + t, im];
  }))));
  const board = (pics, q, colours) => { // boshlang'ich holat
    const cv = document.createElement("canvas"), g = cv.getContext("2d");
    cv.width = cv.height = 8 * q; g.imageSmoothingQuality = "high";
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      g.fillStyle = colours[(r + f) % 2]; g.fillRect(f * q, r * q, q, q);
      const p = { 0: "b" + "RNBQKBNR"[f], 1: "bP", 6: "wP", 7: "w" + "RNBQKBNR"[f] }[r];
      if (p) g.drawImage(pics[p], f * q, r * q, q, q);
    }
    return cv;
  };
  const read = (pics, colours, sizes, any, both) => {
    const list = []; let worst = 0;
    for (const q of sizes) {
      const P = R.pixels(board(pics, q, colours), { x: 0, y: 0, w: 8 * q, h: 8 * q }, 8 * G, 8 * G);
      for (const c of ["b", "w"]) for (const [t, f1, f2] of TYPES) {
        const r = t === "P" ? (c === "b" ? 1 : 6) : (c === "b" ? 0 : 7), k = [f1, f2].map(f => R.cell(P, r, f, any));
        if (k.some(x => !x.feat || x.feat.n < 0.06)) return null;
        for (const x of both && f1 !== f2 ? k : [k[0]]) { const e = R.exportTemplate(x.feat, c + t); list.push([e.p, e.m, e.h, e.w, e.f, +x.light.toFixed(2)]); }
        worst = Math.max(worst, R.distance(k[0].feat, k[1].feat));
      }
    }
    return { list, worst };
  };
  for (const [site, names, colours, url] of [
    ["cc", CC, ["#ebecd0", "#739552"], n => (c, t) => `https://images.chesscomfiles.com/chess-themes/pieces/${n}/150/${c}${t.toLowerCase()}.png`],
    ["li", LI, ["#f0d9b5", "#b58863"], n => (c, t) => `https://lichess1.org/assets/piece/${n}/${c}${t}.svg`],
  ]) for (const n of names.split(" ")) {
    const pics = await images(url(n));
    if (n === "neo" || n === "cburnett") { out[`${site}_${n}`] = [0, ...read(pics, colours, [90, 36], false, true).list]; continue; } // saytlarning odatdagi donalari
    const a = read(pics, colours, [62], false), b = read(pics, colours, [62], true);
    out[`${site}_${n}`] = a && (a.worst < 0.12 || a.worst <= b.worst) ? [0, ...a.list] : [1, ...b.list]; // 1: donalar rangli
  }
  return "{\n" + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ":" + JSON.stringify(v)).join(",\n") + "\n}\n";
}
