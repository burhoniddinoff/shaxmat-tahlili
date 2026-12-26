"use strict";
// Board screenshot -> pieces. For flat 2D boards (chess.com, lichess...).
// 1) find the 8x8 grid from square edges, 2) per square: silhouette of
// whatever differs from the square colour, 3) piece colour from brightness, type from the nearest
// shape template (known piece sets + shapes learned from the user's corrections).
const RECOG = (() => {
  const G = 48;          // per-square sampling grid
  const N = 20;          // normalised template size
  const TYPES = ["P", "N", "B", "R", "Q", "K"];
  let sets = null;       // the piece sets of chess.com and lichess: {any, list of shapes}
  let learned = [];      // shapes from this user's own corrections

  const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const sat = c => { const mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); return mx ? (mx - mn) / mx : 0; };

  const sizeOf = img => [img.naturalWidth || img.width, img.naturalHeight || img.height];
  function pixels(img, box, w, h) { // a part of the picture (in its own pixels), drawn w x h
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, w, h);
    return { w, h, d: ctx.getImageData(0, 0, w, h).data };
  }
  const px = (P, x, y) => { const i = (y * P.w + x) * 4; return [P.d[i], P.d[i + 1], P.d[i + 2]]; };
  const median = (list, i) => list.map(p => p[i]).sort((a, b) => a - b)[list.length >> 1];

  // ---- grid from square edges (works for flat and textured boards)
  function edges(P) { // how strong the edge at each x and at each y is (index b: between pixels b - 1 and b)
    const W = P.w, H = P.h, L = new Float32Array(W * H), gx = new Float32Array(W + 1), gy = new Float32Array(H + 1);
    for (let i = 0; i < W * H; i++) L[i] = lum(P.d[i * 4], P.d[i * 4 + 1], P.d[i * 4 + 2]);
    for (let y = 0; y < H; y++) for (let x = 1; x < W; x++) gx[x] += Math.abs(L[y * W + x] - L[y * W + x - 1]);
    for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) gy[y] += Math.abs(L[y * W + x] - L[(y - 1) * W + x]);
    return [gx, gy];
  }
  function best1D(g, n, sMin, sMax) {
    const near = new Float32Array(n + 8); // the strongest edge within a pixel; near[i + 4] is for x = i
    for (let i = 0; i <= n; i++) near[i + 4] = Math.max(g[i - 1] || 0, g[i], g[i + 1] || 0);
    let best = { score: -1 };
    for (let s = sMax; s >= sMin; s -= 0.25) {
      for (let x0 = -2; x0 + 8 * s <= n + 2; x0 += 0.5) {
        let sc = 0, lo = Infinity;
        for (let k = 1; k <= 7; k++) { const v = near[Math.round(x0 + k * s) + 4]; if (v < lo) lo = v; }
        if (lo * 2.5 < best.score) continue;
        // every inner line must be an edge, not just a few strong ones (a panel's border can be many times stronger)
        for (let k = 1; k <= 7; k++) sc += Math.min(near[Math.round(x0 + k * s) + 4], lo * 1.5);
        sc = sc / 7 + lo;
        if (sc > best.score) best = { score: sc, x0, s };
      }
    }
    return best;
  }
  function fit(g, n, x0, s) { // the seven inner lines at their real places -> exact start and step
    let m = 0, sk = 0, sx = 0, skk = 0, skx = 0;
    for (let k = 1; k <= 7; k++) {
      const c = Math.round(x0 + k * s), r = Math.max(2, Math.round(s * 0.06));
      let w = 0, wx = 0, top = 0;
      for (let i = Math.max(1, c - r); i <= Math.min(n - 1, c + r); i++) if (g[i] > top) top = g[i];
      for (let i = Math.max(1, c - r); i <= Math.min(n - 1, c + r); i++) if (g[i] > top * 0.5) { w += g[i]; wx += g[i] * i; }
      if (!w) continue;
      m++; sk += k; sx += wx / w; skk += k * k; skx += k * wx / w;
    }
    const den = m * skk - sk * sk;
    if (m < 4 || !den) return { x0, s };
    const step = (m * skx - sk * sx) / den;
    return Math.abs(step - s) > s * 0.04 ? { x0, s } : { x0: (sx - step * sk) / m, s: step };
  }
  function checker(P, X, Y) { // of the 64 squares, how many have the colour their place on a checkerboard asks for
    const near = (v, n) => Math.max(0, Math.min(n - 1, Math.round(v))), bg = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const four = [[.1, .1], [.9, .1], [.1, .9], [.9, .9]].map(([a, b]) => px(P, near(X.x0 + (c + a) * X.s, P.w), near(Y.x0 + (r + b) * Y.s, P.h)));
      bg.push([0, 1, 2].map(i => (median(four, i) + four.map(p => p[i]).sort((a, b) => a - b)[1]) / 2));
    }
    const M = [0, 1].map(par => { const own = bg.filter((_, i) => ((i >> 3) + i) % 2 === par); return [0, 1, 2].map(i => median(own, i)); });
    const d = dist(M[0], M[1]);
    return d < 20 ? 0 : bg.filter((b, i) => dist(b, M[((i >> 3) + i) % 2]) < d * 0.45).length;
  }
  function findGrid(P) {
    const [gx, gy] = edges(P), side = Math.min(P.w, P.h) / 8, sMin = Math.max(10, side * 0.3);
    const bx = best1D(gx, P.w, sMin, side), by = best1D(gy, P.h, sMin, side), pairs = [[bx, by]];
    if (Math.abs(by.s - bx.s) / bx.s > 0.04)  // squares are square: one of the two is wrong
      pairs.push([bx, best1D(gy, P.h, bx.s * 0.99, bx.s * 1.01)], [best1D(gx, P.w, by.s * 0.99, by.s * 1.01), by]);
    let best = { n: -1 };
    for (const [a, b] of pairs) {
      if (!(a.score > 0 && b.score > 0) || Math.abs(a.s - b.s) / a.s > 0.08) continue;
      const X = fit(gx, P.w, a.x0, a.s), Y = fit(gy, P.h, b.x0, b.s);
      // the border of the board is an edge too, often a stronger one, so the grid may sit whole squares away
      const steps = (Z, n) => [0, -1, 1, -2, 2, -3, 3, -4, 4].filter(i => !i || (Z.x0 + i * Z.s > -Z.s * 0.1 && Z.x0 + (i + 8) * Z.s < n + Z.s * 0.1)).map(i => ({ x0: Z.x0 + i * Z.s, s: Z.s }));
      for (const x of steps(X, P.w)) for (const y of steps(Y, P.h)) { const n = checker(P, x, y); if (n > best.n) best = { n, x, y }; }
    }
    return best.n < 40 ? null : { x0: best.x.x0, y0: best.y.x0, w: best.x.s * 8, h: best.y.s * 8 };
  }

  function findBoard(img) { // -> where the board is, in the picture's own pixels, or null
    const [W, H] = sizeOf(img), s = Math.min(1, 800 / Math.max(W, H));
    const g = findGrid(pixels(img, { x: 0, y: 0, w: W, h: H }, Math.max(1, Math.round(W * s)), Math.max(1, Math.round(H * s))));
    if (!g || g.w < 64 || g.h < 64) return null;
    const box = { x: g.x0 / s, y: g.y0 / s, w: g.w / s, h: g.h / s };
    if (s === 1) return box;
    // a big screenshot was searched in a small copy: measure the lines again in the picture itself
    const m = 8 / s, x = Math.max(0, Math.floor(box.x - m)), y = Math.max(0, Math.floor(box.y - m));
    const w = Math.min(W, Math.ceil(box.x + box.w + m)) - x, h = Math.min(H, Math.ceil(box.y + box.h + m)) - y, k = Math.min(1, 1200 / Math.max(w, h));
    const P = pixels(img, { x, y, w, h }, Math.round(w * k), Math.round(h * k)), [gx, gy] = edges(P);
    const X = fit(gx, P.w, (box.x - x) * k, box.w / 8 * k), Y = fit(gy, P.h, (box.y - y) * k, box.h / 8 * k);
    return { x: x + X.x0 / k, y: y + Y.x0 / k, w: X.s * 8 / k, h: Y.s * 8 / k };
  }

  // ---- per-square silhouette
  function silhouette(fg) { // fill enclosed holes: flood the background from the border
    const seen = new Uint8Array(G * G), st = [];
    for (let i = 0; i < G; i++) for (const p of [i, (G - 1) * G + i, i * G, i * G + G - 1]) if (!fg[p] && !seen[p]) { seen[p] = 1; st.push(p); }
    while (st.length) {
      const p = st.pop(), x = p % G, y = (p / G) | 0;
      for (const q of [x > 0 ? p - 1 : -1, x < G - 1 ? p + 1 : -1, y > 0 ? p - G : -1, y < G - 1 ? p + G : -1])
        if (q >= 0 && !fg[q] && !seen[q]) { seen[q] = 1; st.push(q); }
    }
    const s = new Uint8Array(G * G);
    for (let p = 0; p < G * G; p++) s[p] = seen[p] ? 0 : 1;
    return s;
  }

  function close(fg) { // closes cracks of a pixel or two (thin lines inside a piece, JPEG noise)
    const grow = (a, v) => { // every pixel next to a v becomes v
      const o = a.slice();
      for (let y = 1; y < G - 1; y++) for (let x = 1; x < G - 1; x++) {
        const p = y * G + x;
        if (a[p] !== v && (a[p - 1] === v || a[p + 1] === v || a[p - G] === v || a[p + G] === v)) o[p] = v;
      }
      return o;
    };
    return grow(grow(fg, 1), 0);
  }

  function largest(sil, parts) { // the biggest 4-connected blob (drops texture specks); parts: also what a thin line cuts from it
    const lab = new Int32Array(G * G), size = [0], mid = [0];
    let bestN = 0, id = 0;
    for (let s = 0; s < G * G; s++) {
      if (!sil[s] || lab[s]) continue;
      id++;
      let n = 0, sx = 0;
      const st = [s];
      lab[s] = id;
      while (st.length) {
        const p = st.pop(), x = p % G, y = (p / G) | 0;
        n++; sx += x;
        for (const q of [x > 0 ? p - 1 : -1, x < G - 1 ? p + 1 : -1, y > 0 ? p - G : -1, y < G - 1 ? p + G : -1])
          if (q >= 0 && sil[q] && !lab[q]) { lab[q] = id; st.push(q); }
      }
      size.push(n); mid.push(Math.abs(sx / n - G / 2) < G / 4); // a square's number or letter stands at the side
      if (n > bestN) bestN = n;
    }
    const out = new Uint8Array(G * G);
    for (let p = 0; p < G * G; p++) if (lab[p] && (size[lab[p]] === bestN || (parts && mid[lab[p]] && size[lab[p]] >= bestN * 0.12))) out[p] = 1;
    return out;
  }

  function features(sil) { // -> {m (N*N), h, w, f} or null
    let x0 = G, y0 = G, x1 = -1, y1 = -1, n = 0;
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) if (sil[y * G + x]) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (!n) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, m = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++)
      m[j * N + i] = sil[(y0 + Math.floor((j + .5) * bh / N)) * G + x0 + Math.floor((i + .5) * bw / N)];
    return { m, h: bh / G, w: bw / G, f: n / (bw * bh), n: n / (G * G) };
  }

  function cornerMask() {
    const ok = new Uint8Array(G * G), R = G * 0.24, b = 2;
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      let good = x >= b && y >= b && x < G - b && y < G - b;
      for (const [cx, cy] of [[0, 0], [G, 0], [0, G], [G, G]]) if (Math.hypot(x + .5 - cx, y + .5 - cy) < R) good = false;
      ok[y * G + x] = good ? 1 : 0;
    }
    return ok;
  }
  const OK = cornerMask();

  function cell(P, r, c, any) { // P: the board alone, G pixels a square; any: the pieces may be of any colour and faint
    const at = (gx, gy) => px(P, c * G + gx, r * G + gy);
    // background = median of the four corner patches (pieces almost never reach the corners;
    // a badge or coordinate label can spoil one corner, the median ignores it)
    const ring = [];
    for (const [cx, cy] of [[0, 0], [G - 7, 0], [0, G - 7], [G - 7, G - 7]])
      for (let j = 2; j < 7; j++) for (let i = 2; i < 7; i++) ring.push(at(cx + i, cy + j));
    const bg = [0, 1, 2].map(k => median(ring, k));
    const rd = ring.map(p => dist(p, bg)).sort((a, b) => a - b);
    const noise = rd[rd.length >> 1], flat = noise < 8, thr = Math.max(any ? 14 : 30, Math.min(48, noise * 2.5 + 12));  // textured boards: stay above the square's own noise
    const bgL = lum(bg[0], bg[1], bg[2]), grey = flat ? Math.max(0.14, sat(bg) * 0.5) : 0.14;  // (JPEG smears the square's colour over the edges of a piece)
    const fg = new Uint8Array(G * G), lums = new Float32Array(G * G);
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      const p = y * G + x;
      if (!OK[p]) continue;
      const c3 = at(x, y), l = lum(c3[0], c3[1], c3[2]);
      lums[p] = l;
      // most pieces are neutral (white / grey / black)
      const s = sat(c3), neutral = any || s < grey || (l < 60 && s < 0.35);
      // a thin black outline on a small board is only a darker shade of the square itself
      const k = l / bgL, shade = flat && k < 0.72 && dist(c3, [bg[0] * k, bg[1] * k, bg[2] * k]) < 16;
      if ((neutral || shade) && dist(c3, bg) > thr) fg[p] = 1;
    }
    const sil = largest(silhouette(flat ? close(fg) : fg), flat);
    let sum = 0, n = 0;
    for (let p = 0; p < G * G; p++) if (sil[p]) { sum += lums[p]; n++; }
    return { bg, sil, feat: features(sil), light: n ? sum / n / 255 : 0 };
  }

  // ---- templates
  async function load() { // data/shapes.json: {set name: [any, [piece, shape, height, width, fill, light], ...]}
    if (!sets) setSets(await (await fetch("data/shapes.json")).json());
  }
  function setSets(j) {
    sets = Object.values(j).map(([any, ...list]) => ({ any: !!any, list: list.map(([p, m, h, w, f, l]) => ({ p, m: fromHex(m), h, w, f, l })) }));
  }
  const toHex = m => { let s = ""; for (let i = 0; i < m.length; i += 4) s += ((m[i] << 3) | (m[i + 1] << 2) | (m[i + 2] << 1) | m[i + 3]).toString(16); return s; };
  const fromHex = s => { const m = new Uint8Array(N * N); for (let i = 0; i < s.length; i++) { const v = parseInt(s[i], 16); for (let k = 0; k < 4; k++) m[i * 4 + k] = (v >> (3 - k)) & 1; } return m; };
  function setLearned(list) { learned = (list || []).filter(t => t.m && t.p).map(t => ({ ...t, m: fromHex(t.m), own: true })); }
  function exportTemplate(feat, piece) { return { p: piece, m: toHex(feat.m), h: +feat.h.toFixed(3), w: +feat.w.toFixed(3), f: +feat.f.toFixed(3) }; }

  function distance(a, t) {
    let inter = 0, uni = 0;
    for (let i = 0; i < N * N; i++) { const x = a.m[i], y = t.m[i]; inter += x & y; uni += x | y; }
    return (1 - inter / Math.max(1, uni)) + 1.2 * Math.abs(a.h - t.h) + 0.6 * Math.abs(a.w - t.w) + 0.5 * Math.abs(a.f - t.f);
  }
  function known(feats, any) { // the pieces of one picture are all from one set: which one? set: null — none of the known ones
    let best = { d: 0.12, set: null };
    for (const s of feats.length ? sets : []) {
      if (s.any && !any) continue;
      let d = 0; // the mean, but one covered piece must not decide
      for (const f of feats) d += Math.min(0.4, ...s.list.map(t => distance(f, t))) / feats.length;
      if (d < best.d) best = { d, set: s.list };
    }
    return best;
  }
  function classify(feat, white, set) {
    const col = white ? "w" : "b";
    const per = {};  // best distance per piece type
    for (const t of set || learned.concat(...sets.map(s => s.list))) {
      let d = distance(feat, t);
      if (t.p[0] !== col) d += 0.08;           // same shapes, but prefer same-colour templates
      if (t.own) d -= 0.05;                    // learned shapes come from the same piece style
      if (per[t.p[1]] === undefined || d < per[t.p[1]]) per[t.p[1]] = d;
    }
    const ranked = Object.entries(per).sort((a, b) => a[1] - b[1]);
    return { type: ranked[0][0], d: ranked[0][1], margin: ranked.length > 1 ? ranked[1][1] - ranked[0][1] : 1, alt: ranked[1] && ranked[1][0] };
  }

  // Outlined white pieces have a lot of black in them and black ones some white lines, so how light a piece
  // must be to be a white one depends on its type and set. Unknown set: the widest gap between this picture's pieces.
  function half(type, set, all) {
    if (set) {
      const mean = p => { const l = set.filter(t => t.p === p).map(t => t.l); return l.reduce((a, b) => a + b, 0) / l.length; };
      return (mean("w" + type) + mean("b" + type)) / 2;
    }
    let gap = 0.1, at = 0.45;
    const l = all.slice().sort((a, b) => a - b);
    for (let i = 1; i < l.length; i++) { const m = (l[i] + l[i - 1]) / 2; if (l[i] - l[i - 1] > gap && m > 0.2 && m < 0.8) { gap = l[i] - l[i - 1]; at = m; } }
    return at;
  }

  // ---- main
  async function recognize(img) {
    await load();
    const box = findBoard(img);
    if (!box) return { ok: false };
    const P = pixels(img, box, 8 * G, 8 * G), isPiece = k => k.feat && k.feat.n > 0.055 && k.feat.h > 0.4; // (a dot that shows a legal move is lower)
    const read = any => { const l = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) l.push({ r, c, k: cell(P, r, c, any) }); return l; };
    // Two looks at every square. The first sees only what is white, grey or black: most pieces are, while arrows and dots
    // on the board have colours. The second sees everything that is not the square itself: coloured pieces (wood, sea, ...)
    // and the ones a JPEG has tinted; what it finds must resemble a piece of the set.
    const looks = [false, true].map(any => { const raw = read(any); return { raw, ...known(raw.filter(x => isPiece(x.k)).map(x => x.k.feat), any) }; });
    const raw = looks[0].raw, set = looks[looks[1].d < looks[0].d ? 1 : 0].set, light = raw.filter(x => isPiece(x.k)).map(x => x.k.light);
    // the two square colours: per-parity median of the squares' backgrounds
    const med = par => { const bs = raw.filter(x => (x.r + x.c) % 2 === par).map(x => x.k.bg); return [0, 1, 2].map(i => median(bs, i)); };
    const M = [med(0), med(1)];
    if (dist(M[0], M[1]) < 20) return { ok: false };  // no checkerboard there
    const devs = raw.map(x => dist(x.k.bg, M[(x.r + x.c) % 2])).sort((a, b) => a - b);
    const hlThr = Math.max(22, devs[32] * 3);
    const grid = [];   // screen rows/cols
    raw.forEach(({ r, c, k: k0 }, i) => {
      let best = null;
      looks.forEach((look, second) => {
        const k = look.raw[i].k;
        if (!isPiece(k) || (second && !set)) return;
        const m = classify(k.feat, k.light > half("Q", set, light), set);
        if (!(second && m.d > 0.35) && (!best || m.d < best.d)) best = { ...m, k };
      });
      grid.push({ r, c, hl: dist(k0.bg, M[(r + c) % 2]) > hlThr, feat: best ? best.k.feat : k0.feat,
        piece: best && (best.k.light > half(best.type, set, light) ? "w" : "b") + best.type, alt: best && best.alt,
        // two types fit almost equally, or something (an arrow) covers the piece
        unsure: !!best && (best.margin < 0.03 || (!!set && best.d > 0.2)) });
    });
    if (grid.filter(g => g.piece).length < 2) return { ok: false };
    // orientation: white pieces on the upper half => board is shown from black's side
    const avg = col => { const xs = grid.filter(g => g.piece && g.piece[0] === col).map(g => g.piece[1] === "K" ? [g.r, g.r, g.r] : [g.r]).flat(); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; };
    const aw = avg("w"), ab = avg("b");
    const flipped = aw != null && ab != null ? aw < ab : false;
    // side to move: the piece standing on a highlighted (last-move) square has just moved
    let toMove = flipped ? "b" : "w";
    const hls = grid.filter(g => g.hl);
    const moved = hls.filter(g => g.piece);
    if (hls.length >= 1 && hls.length <= 3 && moved.length === 1) toMove = moved[0].piece[0] === "w" ? "b" : "w";
    // to board squares
    const cells = grid.map(g => {
      const file = flipped ? 7 - g.c : g.c, rank = flipped ? g.r + 1 : 8 - g.r;
      return { ...g, sq: "abcdefgh"[file] + rank };
    });
    return { ok: true, cells, flipped, toMove, known: !!set };
  }

  return { recognize, setLearned, exportTemplate };
})();
