// Checks web/stats.js: time controls, time use of a game, the tables and the moving average.
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
const S = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "web", "stats.js")).href);
let ok = 0, all = 0;
const eq = (name, a, b) => { all++; if (JSON.stringify(a) === JSON.stringify(b)) ok++; else console.log("XATO", name, JSON.stringify(a), "!=", JSON.stringify(b)); };

for (const [tag, cls] of [["60", "bullet"], ["120+1", "bullet"], ["180", "blitz"], ["180+2", "blitz"], ["300+5", "blitz"], ["600", "rapid"], ["900+10", "rapid"], ["1/86400", "daily"], ["-", "other"], [undefined, "other"]])
  eq("tc " + tag, S.timeControl(tag).cls, cls);

// White: 100 s on the clock; spends 10, 2 (hasty mistake), 80 -> 8 s left, then a blunder in time trouble
const mv = (color, clock, cls = "good", phase = "middlegame") => ({ color, clock, cls, phase });
const r = (extra = {}) => ({
  headers: { TimeControl: "100", White: "me", Black: "opp", Result: "0-1", Date: "2026.12.01", Termination: "opp won on time", ...extra.headers },
  moves: [mv("w", 100, "book", "opening"), mv("b", 99, "book", "opening"), mv("w", 90), mv("b", 90), mv("w", 88, "mistake"), mv("b", 80), mv("w", 8), mv("b", 70), mv("w", 7, "blunder", "endgame"), mv("b", 60)],
});
const u = S.timeUse(r()).w;
eq("n", u.n, 4); eq("sum", u.sum, 93); eq("ph", u.ph, { opening: [0, 0], middlegame: [3, 92], endgame: [1, 1] });
eq("big", [u.big, u.hasty, u.low], [2, 1, 1]);
eq("increment", S.timeUse(r({ headers: { TimeControl: "100+5" } })).w.sum, 93 + 4 * 5);
eq("daily", S.timeUse(r({ headers: { TimeControl: "1/86400" } })), { w: null, b: null });
eq("no clocks", S.timeUse({ headers: {}, moves: [mv("w", null), mv("b", null), mv("w", null)] }), { w: null, b: null });

const counts = n => ({ mistake: n, miss: 0, blunder: 1 }), item = (id, depth, day, acc, c, res, tc = "100") => ({
  key: `live_${id}_d${depth}`, depth, c, headers: { White: c === "w" ? "me" : "x", Black: c === "b" ? "me" : "x", Result: res, Date: `2026.12.${day}`, TimeControl: tc, Termination: id === 1 ? "x won on time" : "x won by resignation" },
  summary: { accuracy: { w: acc, b: acc }, counts: { w: counts(1), b: counts(1) }, phases: { w: {}, b: {} } }, opening: null, time: id === 1 ? S.timeUse(r()) : null,
});
const b = S.build([item(2, 16, "03", 80, "b", "0-1", "600"), item(1, 12, "02", 10, "w", "0-1"), item(1, 16, "02", 60, "w", "0-1"), item(3, 16, "01", 70, "w", "1/2-1/2")]);
eq("deepest, oldest first", b.games.map(g => [g.key, g.acc]), [["live_3_d16", 70], ["live_1_d16", 60], ["live_2_d16", 80]]);
eq("all", b.all, { n: 3, acc: 70, score: .5, errs: 2 });
eq("colour", b.byColor.map(x => [x.k, x.n, x.score]), [["w", 2, .25], ["b", 1, 1]]);
eq("tc", b.byTc.map(x => [x.k, x.n]), [["bullet", 2], ["rapid", 1]]);
eq("time", [b.time.games, b.time.avg, b.time.big, b.time.hasty, b.time.low, b.time.flagged], [1, 23.25, 2, 1, 1, 1]);
eq("no trend line under 5 games", b.trend.map(x => x.avg), [null, null, null]);
const t = S.build([1, 2, 3, 4, 5, 6].map(i => item(10 + i, 16, "0" + i, i * 10, "w", "1-0"))).trend.map(x => x.avg);
eq("moving average", t, [null, null, null, null, 30, 40]);
eq("empty", S.build([]).all, { n: 0, acc: null, score: null, errs: null });
console.log(`stats_check: ${ok}/${all} ${ok === all ? "ok" : "XATO"}`);
process.exitCode = ok === all ? 0 : 1;
