"use strict";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
};
const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

// ------------------------------------------------------------------ i18n
const I18N = {
  uz: {
    title: "Shaxmat tahlili", load: "O'yinlarni yuklash", depth: "Chuqurlik",
    footNote: "Tahlil sizning qurilmangizda (brauzerda) bajariladi. chess.com va lichess bilan bog'liq emas.",
    privNote: "«Havola» tugmasi bosilsa, o'sha o'yin (yurishlar, ismlar, natija) serverda saqlanadi.",
    dFast: "Tez (12)", dMed: "O'rta (16)", dDeep: "Chuqur (20)",
    tabGames: "O'yinlar", tabReview: "Tahlil", tabStats: "Statistika",
    analyseAll: "Oydagi hammasini tahlil qilish", gamesHint: "Yuqorida saytni tanlang, nikingizni yozing va «O'yinlarni yuklash» ni bosing.",
    helloTitle: "O'yinlaringizdagi xatolarni ko'ring", sampleBtn: "♞ Namuna o'yinni ko'rish", noGamesAtAll: "O'yin topilmadi.",
    gamesCapped: "oxirgi 200 tasi", install: "O'rnatish", installIos: "Safari'da «Ulashish» tugmasini, keyin «Bosh ekranga qo'shish» ni bosing.",
    share: "Havola", linkCopied: "Havola nusxalandi ✓", linkBad: "Havola buzilgan: o'yin o'qilmadi.",
    progress: "O'sish: o'yinma-o'yin aniqlik", trendDot: "bitta o'yin", trendLine: "5 o'yinlik o'rtacha",
    byColor: "Rang bo'yicha", thColor: "Rang", byTc: "Vaqt nazorati bo'yicha", thTc: "Tur",
    tcName: { bullet: "Bullet", blitz: "Blitz", rapid: "Rapid", daily: "Kunlik", other: "Boshqa" },
    timeTitle: "Vaqt sarfi", thPhase: "Bosqich", thSec: "s / yurish", timeAll: "O'rtacha",
    timeErrs: (n, h, l) => `Vaqti ma'lum ${n} ta katta xatodan <b>${h}</b> tasi shoshilib (o'rtacha vaqtingizning yarmidan tez), <b>${l}</b> tasi vaqt tanqisligida (soatda 10% dan kam) qilingan.`,
    timeFlag: n => `Vaqt tugab yutqazilgan o'yinlar: <b>${n}</b>.`,
    orPgn: "Yoki PGN joylang", pgnGo: "PGN ni tahlil qilish", pgnSaved: "Saqlangan PGN tahlillari",
    err: {
      nick: s => `${s}'da bunday nik topilmadi. Yozilishini tekshiring.`,
      closed: s => `${s}'da bu profil yopilgan.`,
      net: s => `${s} bilan aloqa yo'q. Internetni tekshirib, qayta urinib ko'ring.`,
      busy: s => `${s} hozir band. 1 daqiqadan keyin qayta urinib ko'ring.`,
      site: (s, code) => `${s} javob bermadi (${code}). Birozdan keyin qayta urinib ko'ring.`,
      gone: "Bu havolada tugagan o'yin topilmadi.",
      chesscom: "chess.com o'yinni havola orqali bermaydi. Tepada nikingizni yozib, o'yinni ro'yxatdan oching yoki PGN matnini joylang.",
      pgnNone: "Bu matnda o'yin topilmadi. chess.com yoki lichess'dan o'yinning PGN matnini nusxalab joylang.",
      pgnMove: mv => `${mv} yurishi xato: bu pozitsiyada bunday yurib bo'lmaydi. Matnni tekshiring.`,
      pgnText: s => `Matnning shu joyini o'qib bo'lmadi: «${s}».`,
      variant: s => `Bu o'yin oddiy shaxmat emas (${s}). Sayt faqat oddiy shaxmat o'yinlarini tahlil qiladi.`,
      pgnFen: "O'yin boshidagi pozitsiya (FEN) noto'g'ri yozilgan.",
    },
    pgnMany: n => `Matnda ${n} ta o'yin bor: birinchisi ochildi, qolgani maydonda turibdi. Keyingisi uchun tugmani yana bosing.`,
    reviewEmpty: "O'yinlar ro'yxatidan o'yin tanlang.",
    statsEmpty: "Tahlil qilingan o'yinlar bo'yicha umumiy statistika shu yerda chiqadi.",
    tFirst: "Boshiga (Home)", tPrev: "Orqaga (←)", tNext: "Oldinga (→)", tLast: "Oxiriga (End)", tFlip: "Doskani aylantirish (F)",
    loading: "Yuklanmoqda…", nGames: (n, m) => `${n} ta o'yin (${m})`, error: "Xato",
    noGamesMonth: "Bu oyda o'yin yo'q.", notAnalysed: "tahlil qilinmagan", clean: "xatosiz",
    win: "G'alaba", loss: "Mag'lubiyat", draw: "Durang",
    youAs: (c, r) => `siz ${c} ${r}`, colW: "oq", colB: "qora",
    starting: "Tahlil boshlanmoqda…", reviewing: "Tahlil qilinmoqda…", queued: n => `Navbatda: ${n}`, positions: (a, b) => `${a}/${b} pozitsiya`,
    eta: s => `≈ ${s} s qoldi`, cancel: "Bekor qilish",
    allDone: "Hammasi tahlil qilingan.", allProgress: (a, b) => `${a}/${b} tayyor`, allQueued: n => `0/${n} navbatga qo'yildi`,
    allStop: "To'xtatish", allStopped: (a, b) => `To'xtatildi: ${a}/${b} tayyor`,
    accuracy: "Aniqlik", acpl: "O'rt. yo'qotish (ACPL)", acplTip: "O'rtacha centipawn yo'qotish — qancha kam bo'lsa, shuncha yaxshi",
    rating: "O'yin reytingi ≈", ratingTip: "Bitta o'yindagi o'rtacha yo'qotishdan juda taxminiy hisob: haqiqiy reytingdan o'rtacha 600 ballga farq qiladi. chess.com dagi Game Rating bilan bir xil emas",
    depthInfo: d => `Stockfish chuqurlik ${d}`, deeper: "Chuqurroq qayta tahlil (20)",
    yourErrors: "Sizning xatolaringiz", errors: "Xatolar", noErrList: "Noaniqlik yoki xato yo'q 👌",
    drill: n => `🎯 Xatolarni mashq qilish (${n})`, chance: "imkon",
    start: "Boshlang'ich pozitsiya",
    startHint: "→ tugmasi yoki ← → bilan yurishlarni ko'ring. Xatolar ro'yxatidan bosib to'g'ridan-to'g'ri o'tishingiz mumkin. Xato yurishda unga eng kuchli javob qizil strelka bilan ko'rsatiladi; izohdagi variant yurishlarini bossangiz, ular doskada ochiladi. Doskada o'zingiz ham yura olasiz — o'sha variant «Pozitsiya» tabida tahlil qilinadi.",
    backToGame: n => `← O'yinga qaytish (${n}-yurish)`,
    you: "Siz", white: "Oq", black: "Qora",
    cBook: op => `Nazariy yurish${op ? " — " + op : ""}.`, cBest: "Eng yaxshi yurish.",
    cBrilliant: "Ajoyib qurbonlik — dvigatel ham shu yurishni tanlaydi.",
    cGreat: "Zo'r! Bu yagona kuchli yurish edi — boshqa yurishlar ancha yomonroq.",
    cOkay: b => `Yomon emas, lekin eng yaxshisi <b>${b}</b> edi.`,
    cMiss: (w, b, ev) => `${w} imkoniyatni boy berdi. <b>${b}</b> (${ev}) bilan ustunlikni oshirish mumkin edi.`,
    cErr: (b, ev) => `Eng yaxshisi <b>${b}</b> (${ev}) edi.`,
    winChance: "G'alaba imkoni", mateMissed: ev => `Majburiy mat bor edi: ${ev}`, bestLine: "Eng yaxshi davom",
    whyTitle: { inaccuracy: "Nega noaniqlik?", mistake: "Nega xato?", blunder: "Nega qo'pol xato?", miss: "Nima boy berildi?" },
    whyReply: "Eng kuchli javob", whyBetter: "Yaxshiroq edi",
    lineBack: mv => `← ${mv} ga qaytish`, lineKeys: "← → bilan variant bo'ylab yuring",
    pieceName: { p: "piyoda", n: "ot", b: "fil", r: "rux", q: "farzin", k: "shoh" },
    why: {
      mate: (n, san) => n === 1 ? `Endi bir yurishda mat bor${san ? `: <b>${san}</b>` : ""}.` : `Endi ${n} yurishda majburiy mat bor${san ? ` — <b>${san}</b> bilan boshlanadi` : ""}.`,
      // how: the piece that is taken; out: what taking it costs (free / for a lesser piece / more involved)
      out: (san, free, forP) => free ? `<b>${san}</b> bilan tekinga olinadi` : forP ? `<b>${san}</b> bilan ${forP} evaziga olinadi` : `<b>${san}</b> dan keyin material yo'qotiladi`,
      moved: (p, out) => `Bu katakda ${p} hujum ostida: ${out}.`,
      left: (p, out) => `${p[0].toUpperCase() + p.slice(1)} avvaldan hujum ostida edi: ${out}.`,
      loose: (p, out, free) => free ? `Bu yurishdan keyin ${p} himoyasiz qoldi: ${out}.` : `Bu yurishdan keyin ${p}ni urish foydali bo'lib qoldi: ${out}.`,
      more: "Bu hali boshlanishi: davomda yana material yo'qotiladi.",
      badTrade: (gave, got, san) => `Zararli almashuv: <b>${san}</b> bilan ${gave} olinadi, evaziga esa faqat ${got} olingan edi.`,
      wins: (p, san) => p ? `<b>${san}</b> dan keyin ${p} yo'qotiladi.` : `<b>${san}</b> dan keyin material yo'qotiladi.`,
      couldTake: (p, san, free, forP) => free ? `<b>${san}</b> bilan ${p}ni tekinga olish mumkin edi.`
        : forP ? `<b>${san}</b> bilan ${p}ni ${forP} evaziga olish mumkin edi.` : `<b>${san}</b> bilan material yutish mumkin edi.`,
      couldWin: (p, san) => p ? `<b>${san}</b> bilan boshlab ${p}ni yutish mumkin edi.` : `<b>${san}</b> bilan boshlab material yutish mumkin edi.`,
    },
    timeSpent: (s, left) => `⏱ shu yurishga ${s} s sarflangan · qolgan vaqt ${left}`,
    tryIt: "🎯 O'zim topay", trainTitle: (no, side) => `🎯 ${no} — ${side} yuradi`,
    trainTask: (san, cls) => `O'yinda ${san} o'ynalgan (${cls}). Eng yaxshi yurishni toping: donani, keyin katakni bosing.`,
    correct: (san, tries) => `✓ To'g'ri! ${san} — ${tries ? tries + 1 + "-urinishda" : "birinchi urinishda"}.`,
    answer: san => `Javob: ${san}`, cont: "Davomi", wrongPlayed: "Bu o'yinda qilingan xato yurish.", wrong: "Bu emas.",
    tryAgain: "Yana urinib ko'ring.", reveal: "Javobni ko'rsat", nextErr: "Keyingi xato →", quit: "Chiqish",
    statsNone: u => `${u} uchun hali tahlil qilingan o'yin yo'q. «Oydagi hammasini tahlil qilish» ni bosing.`,
    kGames: "O'yinlar", kAcc: "O'rtacha aniqlik", kScore: "Natija", perGame: "Bir o'yinga o'rtacha",
    byPhase: "Bosqichlar bo'yicha aniqlik", weakest: ph => `Eng zaif joyingiz: <b>${ph}</b> — mashqni shundan boshlang.`,
    openings: "Debyutlar", thOpening: "Debyut", thGames: "O'yin", thScore: "Natija", thAcc: "Aniqlik", thErr: "Xato/o'yin",
    unknownOp: "Noma'lum", asW: " (oq)", asB: " (qora)", meTag: "siz", badReply: "javob o'qilmadi",
    tabPos: "Pozitsiya", dropHint: "📷 O'yin rasmini shu yerga tashlang yoki Ctrl+V bilan joylang", pickImg: "Rasm tanlash",
    recogBusy: "Rasm o'qilmoqda…", recogOk: n => `Rasmdan ${n} ta dona tanildi. Xato bo'lsa «✏️ Tahrirlash» bilan to'g'rilang.`,
    recogFail: "Rasmda doska topilmadi. Rasmni faqat doska qoladigan qilib kesib ko'ring yoki pozitsiyani qo'lda tering.",
    recogConfirm: "✓ To'g'ri tanildi", recogRotate: "↻ Rasm teskari",
    recogUnsure: n => `${n} ta katakka ishonch past (to'q sariq ramka). Tekshiring — kerak bo'lsa bosib almashtiring:`,
    learnedMsg: n => `Rahmat — ${n} ta dona shakli eslab qolindi, keyingi rasmlar aniqroq taniladi.`,
    edit: "✏️ Tahrirlash", done: "✓ Tayyor — tahlil qil", startPos: "Boshlang'ich", clear: "Tozalash", undo: "↶ Orqaga",
    wToMove: "Oq yuradi", bToMove: "Qora yuradi", apply: "Qo'llash", analysing: "Stockfish o'ylayapti…",
    topMoves: "Eng yaxshi yurishlar", editing: "Tahrirlash rejimi — tugatgach «✓ Tayyor» ni bosing.",
    editHint: "Donani tanlab katakni bosing (o'sha dona turgan katakni yana bossangiz — o'chadi). Doskadagi donani sudrab boshqa katakka o'tkazing yoki doskadan tashqariga tashlab o'chiring.",
    playHint: "Donani sudrab yuring yoki donani, keyin katakni bosing — yurish qilinadi va qayta tahlil qilinadi. Pastdagi variantni bosish ham mumkin.",
    vsStart: "🤖 Kompyuterga qarshi o'ynash", vsStop: "⏹ To'xtatish", vsMeW: "Men — oq", vsMeB: "Men — qora",
    vsLevels: ["0 — eng oson", "1 — boshlovchi", "2 — oson", "3 — o'rta", "4 — kuchli", "5 — maksimal"], vsShow: "Maslahatni ko'rsatish",
    vsNew: "♻ Yangi o'yin", vsYour: "Sizning navbatingiz — yuring.", vsThinking: "Kompyuter o'ylayapti…",
    vsWin: "🎉 Siz yutdingiz!", vsLose: "Kompyuter yutdi. «↶ Orqaga» bilan qaytib, boshqacha o'ynab ko'ring.", vsDraw: "Durang.",
    vsHidden: "O'yin davomida baho va eng yaxshi yurishlar yashirin («Maslahatni ko'rsatish» bilan ochiladi).",
    vsIntro: "Shu pozitsiyadan kompyuterga qarshi o'ynang: siz yurasiz, u javob beradi.", computer: "Kompyuter",
    fromHere: "🔍 Shu pozitsiyani tahlil qilish", toMoveTag: "yuradi", illegal: "Bu yurish qoidaga zid.",
    winSplit: (w, b) => `G'alaba imkoni: oq ${w}% · qora ${b}%`,
    vEqual: "Pozitsiya taxminan teng", vSlight: s => `${s} biroz yaxshiroq`, vBetter: s => `${s} ustun`,
    vWinning: s => `${s} yutayapti`, vMate: (s, n) => `${s} ${n} yurishda mat qiladi`, vMate0: s => `Mat! ${s} yutdi`,
    vDraw_stalemate: "Pat — durang", vDraw_insufficient: "Mat qilishga material yetmaydi — durang",
    posErr: {
      no_white_king: "Oq shoh yo'q.", no_black_king: "Qora shoh yo'q.", too_many_kings: "Shohlar soni noto'g'ri.",
      pawns_on_backrank: "1- yoki 8-qatorda piyoda turibdi.", empty: "Doska bo'sh.",
      opposite_check: "Navbat noto'g'ri: yurmayotgan tomonning shohi shoh ostida — «kim yuradi» ni almashtiring.",
      too_many_checkers: "Imkonsiz shoh holati.", impossible_check: "Imkonsiz shoh holati.",
      invalid: "Pozitsiya noto'g'ri (donalar soni ortiqchami?).",
    },
    livePending: "Bu yurish hali baholanmoqda…", liveErrs: "Xatolar tahlil davomida shu yerga chiqib boradi…",
    sideAsk: "Bu o'yinda siz kim edingiz?", sideNone: "Hech biri",
    cls: {
      brilliant: "Ajoyib (!!)", great: "Zo'r yurish", book: "Nazariya", best: "Eng yaxshi", excellent: "A'lo",
      good: "Yaxshi", inaccuracy: "Noaniqlik", mistake: "Xato", miss: "Boy berilgan imkon", blunder: "Qo'pol xato",
    },
    phase: { opening: "Debyut", middlegame: "O'rta o'yin", endgame: "Endshpil" },
    reason: {
      checkmated: "mat", resigned: "taslim", timeout: "vaqt tugadi", abandoned: "tark etildi", agreed: "kelishuv",
      repetition: "takror", stalemate: "pat", insufficient: "material yetmaydi", timevsinsufficient: "vaqt / material",
      "50move": "50 yurish", draw: "durang", other: "tugadi",
    },
  },
  en: {
    title: "Chess Review", load: "Load games", depth: "Depth",
    footNote: "Analysis runs on your own device (in the browser). Not affiliated with chess.com or lichess.",
    privNote: "When you press “Link”, that game (moves, names, result) is stored on the server.",
    dFast: "Fast (12)", dMed: "Medium (16)", dDeep: "Deep (20)",
    tabGames: "Games", tabReview: "Review", tabStats: "Stats",
    analyseAll: "Analyze all games this month", gamesHint: "Pick the site above, enter your username and click “Load games”.",
    helloTitle: "See the mistakes in your games", sampleBtn: "♞ Show a sample game", noGamesAtAll: "No games found.",
    gamesCapped: "the latest 200", install: "Install", installIos: "In Safari tap Share, then “Add to Home Screen”.",
    share: "Link", linkCopied: "Link copied ✓", linkBad: "The link is damaged: the game could not be read.",
    progress: "Progress: accuracy game by game", trendDot: "one game", trendLine: "average of 5 games",
    byColor: "By colour", thColor: "Colour", byTc: "By time control", thTc: "Type",
    tcName: { bullet: "Bullet", blitz: "Blitz", rapid: "Rapid", daily: "Daily", other: "Other" },
    timeTitle: "Time use", thPhase: "Phase", thSec: "s / move", timeAll: "Average",
    timeErrs: (n, h, l) => `Of ${n} big mistakes with a known time, <b>${h}</b> were played hastily (faster than half your average) and <b>${l}</b> in time trouble (under 10% left on the clock).`,
    timeFlag: n => `Games lost on time: <b>${n}</b>.`,
    orPgn: "Or paste a PGN", pgnGo: "Analyze PGN", pgnSaved: "Saved PGN reviews",
    err: {
      nick: s => `There is no such player on ${s}. Check the spelling.`,
      closed: s => `This ${s} account is closed.`,
      net: s => `No connection to ${s}. Check the internet and try again.`,
      busy: s => `${s} is busy. Try again in a minute.`,
      site: (s, code) => `${s} did not answer (${code}). Try again a little later.`,
      gone: "There is no finished game at this link.",
      chesscom: "chess.com does not give games by link. Enter your username at the top and open the game from the list, or paste its PGN.",
      pgnNone: "No game was found in this text. Copy the PGN of a game from chess.com or lichess and paste it here.",
      pgnMove: mv => `The move ${mv} is wrong: it is not possible in this position. Check the text.`,
      pgnText: s => `This part of the text could not be read: “${s}”.`,
      variant: s => `This is not a game of standard chess (${s}). Only standard chess can be analysed here.`,
      pgnFen: "The starting position of the game (FEN) is written incorrectly.",
    },
    pgnMany: n => `The text has ${n} games: the first one is open, the rest are still in the box. Press the button again for the next one.`,
    reviewEmpty: "Pick a game from the Games list.",
    statsEmpty: "Overall statistics for your analysed games will appear here.",
    tFirst: "First (Home)", tPrev: "Back (←)", tNext: "Forward (→)", tLast: "Last (End)", tFlip: "Flip board (F)",
    loading: "Loading…", nGames: (n, m) => `${n} game${n === 1 ? "" : "s"} (${m})`, error: "Error",
    noGamesMonth: "No games this month.", notAnalysed: "not analysed", clean: "no errors",
    win: "Win", loss: "Loss", draw: "Draw",
    youAs: (c, r) => `you: ${c} ${r}`, colW: "white", colB: "black",
    starting: "Starting analysis…", reviewing: "Analysing…", queued: n => `In queue: ${n}`, positions: (a, b) => `${a}/${b} positions`,
    eta: s => `≈ ${s} s left`, cancel: "Cancel",
    allDone: "All games are analysed.", allProgress: (a, b) => `${a}/${b} done`, allQueued: n => `0/${n} queued`,
    allStop: "Stop", allStopped: (a, b) => `Stopped: ${a}/${b} done`,
    accuracy: "Accuracy", acpl: "Avg. loss (ACPL)", acplTip: "Average centipawn loss — lower is better",
    rating: "Game rating ≈", ratingTip: "A very rough estimate from the average loss in one game: about 600 points off the real rating on average. Not the same as chess.com's Game Rating",
    depthInfo: d => `Stockfish depth ${d}`, deeper: "Re-analyse deeper (20)",
    yourErrors: "Your mistakes", errors: "Mistakes", noErrList: "No inaccuracies or mistakes 👌",
    drill: n => `🎯 Practice mistakes (${n})`, chance: "win",
    start: "Starting position",
    startHint: "Use the → button or the ← → keys to step through moves. Click an item in the mistakes list to jump straight to it. On a mistake the strongest reply to it is shown as a red arrow; click the moves of a line in the comment to see them on the board. You can also make your own moves on the board — that line is analysed in the Position tab.",
    backToGame: n => `← Back to the game (move ${n})`,
    you: "You", white: "White", black: "Black",
    cBook: op => `Book move${op ? " — " + op : ""}.`, cBest: "Best move.",
    cBrilliant: "Brilliant sacrifice — the engine picks this move too.",
    cGreat: "Great! This was the only strong move — everything else was much worse.",
    cOkay: b => `Not bad, but the best move was <b>${b}</b>.`,
    cMiss: (w, b, ev) => `${w} missed a chance. <b>${b}</b> (${ev}) would have increased the advantage.`,
    cErr: (b, ev) => `The best move was <b>${b}</b> (${ev}).`,
    winChance: "Win chance", mateMissed: ev => `There was a forced mate: ${ev}`, bestLine: "Best line",
    whyTitle: { inaccuracy: "Why an inaccuracy?", mistake: "Why a mistake?", blunder: "Why a blunder?", miss: "What was missed?" },
    whyReply: "Strongest reply", whyBetter: "Better was",
    lineBack: mv => `← Back to ${mv}`, lineKeys: "Use ← → to walk the line",
    pieceName: { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" },
    why: {
      mate: (n, san) => n === 1 ? `Now there is mate in one${san ? `: <b>${san}</b>` : ""}.` : `Now there is a forced mate in ${n}${san ? `, starting with <b>${san}</b>` : ""}.`,
      out: (san, free, forP) => free ? `<b>${san}</b> wins it for free` : forP ? `<b>${san}</b> wins it for a ${forP}` : `<b>${san}</b> wins material`,
      moved: (p, out) => `The ${p} is under attack on this square: ${out}.`,
      left: (p, out) => `The ${p} was already under attack: ${out}.`,
      loose: (p, out, free) => free ? `This move leaves the ${p} undefended: ${out}.` : `After this move taking the ${p} pays off: ${out}.`,
      more: "And that is only the start: more material is lost after it.",
      badTrade: (gave, got, san) => `A losing trade: <b>${san}</b> takes the ${gave}, and only a ${got} was won for it.`,
      wins: (p, san) => p ? `After <b>${san}</b> the ${p} is lost.` : `After <b>${san}</b> material is lost.`,
      couldTake: (p, san, free, forP) => free ? `<b>${san}</b> would have won the ${p} for free.`
        : forP ? `<b>${san}</b> would have won the ${p} for a ${forP}.` : `<b>${san}</b> would have won material.`,
      couldWin: (p, san) => p ? `Starting with <b>${san}</b>, the ${p} could have been won.` : `<b>${san}</b> would have won material.`,
    },
    timeSpent: (s, left) => `⏱ ${s} s spent on this move · ${left} left on the clock`,
    tryIt: "🎯 Let me find it", trainTitle: (no, side) => `🎯 ${no} — ${side} to move`,
    trainTask: (san, cls) => `In the game ${san} was played (${cls}). Find the best move: click a piece, then a square.`,
    correct: (san, tries) => `✓ Correct! ${san} — ${tries ? "on try " + (tries + 1) : "first try"}.`,
    answer: san => `Answer: ${san}`, cont: "Continuation", wrongPlayed: "That's the mistake played in the game.", wrong: "Not this one.",
    tryAgain: "Try again.", reveal: "Show answer", nextErr: "Next mistake →", quit: "Exit",
    statsNone: u => `No analysed games for ${u} yet. Click “Analyze all games this month”.`,
    kGames: "Games", kAcc: "Average accuracy", kScore: "Score", perGame: "Average per game",
    byPhase: "Accuracy by phase", weakest: ph => `Your weakest phase: <b>${ph}</b> — start practising there.`,
    openings: "Openings", thOpening: "Opening", thGames: "Games", thScore: "Score", thAcc: "Accuracy", thErr: "Errors/game",
    unknownOp: "Unknown", asW: " (white)", asB: " (black)", meTag: "you", badReply: "could not read the reply",
    tabPos: "Position", dropHint: "📷 Drop a game screenshot here or paste it with Ctrl+V", pickImg: "Choose image",
    recogBusy: "Reading the image…", recogOk: n => `Recognised ${n} pieces. If something is wrong, fix it with “✏️ Edit”.`,
    recogFail: "No board found in the image. Crop it so only the board is left, or set the position up by hand.",
    recogConfirm: "✓ Recognised correctly", recogRotate: "↻ Image is upside down",
    recogUnsure: n => `Low confidence on ${n} square${n === 1 ? "" : "s"} (orange frame). Please check — click to swap if needed:`,
    learnedMsg: n => `Thanks — learned ${n} piece shapes, the next screenshots will be read more accurately.`,
    edit: "✏️ Edit", done: "✓ Done — analyse", startPos: "Start position", clear: "Clear", undo: "↶ Back",
    wToMove: "White to move", bToMove: "Black to move", apply: "Apply", analysing: "Stockfish is thinking…",
    topMoves: "Best moves", editing: "Edit mode — click “✓ Done” when finished.",
    editHint: "Pick a piece and click a square (clicking a square holding that same piece removes it). Drag a piece on the board to move it, or drop it off the board to remove it.",
    playHint: "Drag a piece — or click it, then a square — to play a move and re-analyse. You can also click a line below.",
    vsStart: "🤖 Play vs computer", vsStop: "⏹ Stop", vsMeW: "I play white", vsMeB: "I play black",
    vsLevels: ["0 — easiest", "1 — beginner", "2 — easy", "3 — medium", "4 — strong", "5 — maximum"], vsShow: "Show hints",
    vsNew: "♻ New game", vsYour: "Your move.", vsThinking: "The computer is thinking…",
    vsWin: "🎉 You won!", vsLose: "The computer won. Use “↶ Back” to go back and try something else.", vsDraw: "Draw.",
    vsHidden: "During the game the evaluation and best moves are hidden (turn on “Show hints” to see them).",
    vsIntro: "Play this position out against the computer: you move, it replies.", computer: "Computer",
    fromHere: "🔍 Analyse this position", toMoveTag: "to move", illegal: "That move is illegal.",
    winSplit: (w, b) => `Win chance: white ${w}% · black ${b}%`,
    vEqual: "The position is about equal", vSlight: s => `${s} is slightly better`, vBetter: s => `${s} is better`,
    vWinning: s => `${s} is winning`, vMate: (s, n) => `${s} mates in ${n}`, vMate0: s => `Checkmate — ${s} wins`,
    vDraw_stalemate: "Stalemate — draw", vDraw_insufficient: "Insufficient material — draw",
    posErr: {
      no_white_king: "There is no white king.", no_black_king: "There is no black king.", too_many_kings: "Wrong number of kings.",
      pawns_on_backrank: "A pawn is standing on the 1st or 8th rank.", empty: "The board is empty.",
      opposite_check: "Wrong side to move: the side not to move is in check — switch “to move”.",
      too_many_checkers: "Impossible check.", impossible_check: "Impossible check.",
      invalid: "Invalid position (too many pieces?).",
    },
    livePending: "This move is still being evaluated…", liveErrs: "Mistakes will appear here as the analysis goes on…",
    sideAsk: "Which side were you?", sideNone: "Neither",
    cls: {
      brilliant: "Brilliant (!!)", great: "Great move", book: "Book", best: "Best", excellent: "Excellent",
      good: "Good", inaccuracy: "Inaccuracy", mistake: "Mistake", miss: "Miss", blunder: "Blunder",
    },
    phase: { opening: "Opening", middlegame: "Middlegame", endgame: "Endgame" },
    reason: {
      checkmated: "checkmate", resigned: "resignation", timeout: "timeout", abandoned: "abandoned", agreed: "agreement",
      repetition: "repetition", stalemate: "stalemate", insufficient: "insufficient material",
      timevsinsufficient: "timeout vs insufficient material", "50move": "50-move rule", draw: "draw", other: "finished",
    },
  },
};
if (window.I18N_RU) I18N.ru = window.I18N_RU; // i18n-ru.js
let LANG = store.get("lang", "uz");
if (!I18N[LANG]) LANG = "uz";
function t(k, ...a) {
  const v = I18N[LANG][k] ?? I18N.uz[k] ?? k;
  return typeof v === "function" ? v(...a) : v;
}
const clsName = k => I18N[LANG].cls[k];
const phaseName = k => I18N[LANG].phase[k];

function applyStatic() {
  document.documentElement.lang = LANG;
  document.title = t("title");
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-title]").forEach(el => { el.title = t(el.dataset.i18nTitle); });
}

// ------------------------------------------------------------------ classes
const BOOK_SVG = '<svg viewBox="0 0 16 16"><path d="M1 3.2C2.8 2.4 5.4 2.3 7.4 3.6V14c-2-1.2-4.5-1.2-6.4-.4zM8.6 3.6c2-1.3 4.6-1.2 6.4-.4v10.4c-1.9-.8-4.4-.8-6.4.4z"/></svg>';
const THUMB_SVG = '<svg viewBox="0 0 16 16"><path d="M1.5 7h2.6v7.5H1.5zM5.3 14.5V7.2L8.6 1.6c1.2-.1 2 .9 1.7 2.1L9.7 6h3.6c1 0 1.7.9 1.5 1.8l-1.3 5.6c-.2.7-.8 1.1-1.5 1.1z"/></svg>';
const CLS = {
  brilliant: { c: "#1baca6", t: "!!" },
  great: { c: "#5c8bb0", t: "!" },
  book: { c: "#a88865", t: BOOK_SVG },
  best: { c: "#81b64c", t: "★" },
  excellent: { c: "#96bc4b", t: THUMB_SVG },
  good: { c: "#7d9a6a", t: "✓" },
  inaccuracy: { c: "#f0b429", t: "?!" },
  mistake: { c: "#ff9640", t: "?" },
  miss: { c: "#ff6b5e", t: "✕" },
  blunder: { c: "#e8382b", t: "??" },
};
const ORDER = ["brilliant", "great", "book", "best", "excellent", "good", "inaccuracy", "mistake", "miss", "blunder"];
const ERR = ["inaccuracy", "mistake", "miss", "blunder"];
const BIG_ERR = ["mistake", "miss", "blunder"];
const PHASES = ["opening", "middlegame", "endgame"];
const icon = cls => `<span class="icon" style="background:${CLS[cls].c}" title="${esc(clsName(cls))}">${CLS[cls].t}</span>`;

const S = {
  site: store.get("site", "") === "lichess" ? "lichess" : "chesscom", user: "", depth: store.get("depth", 16), month: null, games: [],
  res: null, game: null, shown: null, live: null, ply: 0, flip: false, me: null, train: null, poll: null, busy: false, tab: "games",
  line: null, // a move of an engine line shown on the review board: {ply, kind: "reply" | "best", i}
  why: {},    // ply -> {d, p}: lines and reasons for that move (see whyOf)
  pos: {
    fen: START_FEN, an: null, sel: null, hist: [], edit: false, piece: "wP", img: null, recog: null, msg: "", busy: false, req: 0, last: null,
    vs: { on: false, me: "w", level: store.get("vsLevel", 2), show: false }, thinking: false,
  },
};
const ARROW_COL = ["#81b64c", "#5c8bb0", "#c9a227"];

// ------------------------------------------------------------------ api
// Everything runs in the browser: local-api.js answers the same /api/* routes the Python server had.
async function api(path, body) {
  const L = await window.localApiReady;
  return L.call(path, body ? JSON.parse(JSON.stringify(body)) : undefined);
}
// An error in the visitor's words when the site knows it (a code of local-api.js), otherwise as it came.
function errText(e) {
  const v = e.code && I18N[LANG].err[e.code];
  return !v ? `${t("error")}: ${e.message || e.error}` : typeof v === "function" ? v(...e.args) : v;
}
let statusNow = null, pgnNow = null; // [words, look] of the two messages: said again when the language changes
function status(words, bad) { // the line next to the nick; words: a function, so the text follows the language
  statusNow = words ? [words, bad] : null;
  $("#status").textContent = words ? words() : "";
  $("#status").classList.toggle("bad", !!bad);
}
function pgnSay(words, look) { // the note under the PGN box
  pgnNow = words ? [words, look] : null;
  $("#pgnMsg").innerHTML = words ? `<div class="msg ${look}">${esc(words())}</div>` : "";
}

// ------------------------------------------------------------------ board
function parseFen(fen) {
  const [pos, turn] = fen.split(" ");
  const b = {};
  pos.split("/").forEach((row, ri) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += +ch;
      else { b["abcdefgh"[f] + (8 - ri)] = (ch === ch.toUpperCase() ? "w" : "b") + ch.toUpperCase(); f++; }
    }
  });
  return { b, turn };
}
function sqXY(sq) { // display coords (0..7) of a square
  const f = "abcdefgh".indexOf(sq[0]), r = +sq[1];
  return flipped() ? { x: 7 - f, y: r - 1 } : { x: f, y: 8 - r };
}
function arrowSvg(uci, color) {
  const a = sqXY(uci.slice(0, 2)), b = sqXY(uci.slice(2, 4));
  const x1 = a.x + .5, y1 = a.y + .5, x2 = b.x + .5, y2 = b.y + .5;
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, px = -uy, py = ux;
  const sw = .1, hw = .25, hl = .42, sx = x1 + ux * .18, sy = y1 + uy * .18, bx = x2 - ux * hl, by = y2 - uy * hl;
  const P = [[sx + px * sw, sy + py * sw], [bx + px * sw, by + py * sw], [bx + px * hw, by + py * hw], [x2, y2],
  [bx - px * hw, by - py * hw], [bx - px * sw, by - py * sw], [sx - px * sw, sy - py * sw]];
  return `<polygon points="${P.map(p => p.map(v => v.toFixed(3)).join(",")).join(" ")}" fill="${color}" opacity=".85"/>`;
}

function view() { // what to draw for the current state
  if (S.tab === "pos") {
    const P = S.pos, a = P.an, hide = P.vs.on && !P.vs.show && !(a && a.over);
    const arrows = a && !P.edit && !hide && a.fen === P.fen ? a.lines.slice(0, 3).map((l, i) => [l.uci, ARROW_COL[i]]).filter(x => x[0]).reverse() : [];
    const ok = a && !a.errors.length && !hide;
    return { fen: P.fen, last: P.last, badge: null, arrows, win: ok ? a.white_win : 50, ev: ok ? a.eval : "" };
  }
  if (S.train) {
    const tr = S.train, m = S.res.moves[tr.ply - 1];
    const prevM = tr.ply > 1 ? S.res.moves[tr.ply - 2] : null;
    const arrows = [];
    if (tr.wrong) arrows.push([tr.wrong, "#e8382b"]);
    if (tr.solved || tr.revealed) arrows.push([m.best_uci, "#81b64c"]);
    return {
      fen: prevM ? prevM.fen : S.res.start_fen, last: prevM ? prevM.uci : null, badge: null, arrows,
      win: whiteWin(tr.ply - 1), ev: prevM ? prevM.eval : "",
    };
  }
  if (!S.res) return { fen: START_FEN, arrows: [], win: 50, ev: "" };
  if (S.line) { // a move of the reply / better line: the bar keeps that line's evaluation
    const L = S.line, lm = S.res.moves[L.ply - 1], st = S.why[L.ply].d[L.kind][L.i], best = L.kind === "best";
    return { fen: st.fen, last: st.uci, badge: null, arrows: [], win: whiteWin(best ? L.ply - 1 : L.ply), ev: best ? lm.best_eval : lm.eval };
  }
  const m = S.ply ? S.res.moves[S.ply - 1] : null;
  if (!m) return { fen: S.res.start_fen, arrows: [], win: whiteWin(0), ev: "" };
  if (!m.cls) return { fen: m.fen, last: m.uci, badge: null, arrows: [], win: whiteWin(S.ply), ev: m.eval }; // not judged yet
  const arrows = [];
  if (ERR.includes(m.cls) && replyOf(m).uci) arrows.push([replyOf(m).uci, "#e8382b"]); // how the mistake is answered
  if (m.best_uci && m.best_uci !== m.uci && !["book", "best", "brilliant", "great"].includes(m.cls)) arrows.push([m.best_uci, "#81b64c"]);
  return { fen: m.fen, last: m.uci, badge: [m.uci.slice(2, 4), m.cls], arrows, win: whiteWin(S.ply), ev: m.eval };
}

// A pawn reaches the last rank: which piece? -> "q" | "r" | "b" | "n", or null when the choice is dropped.
let promo = null; // the open choice: { el, from, pos, close }
const promoPos = from => [boardMode(), flipped(), canPick(from), ...view().fen.split(" ", 2)].join(); // what it was asked on
function askPromo(from, to) {
  if (promo) promo.close(null);
  const color = parseFen(view().fen).b[from][0], p = sqXY(to), el = document.createElement("div");
  el.className = "promo";
  el.innerHTML = `<div class="opts${p.y ? " up" : ""}" style="left:${p.x * 12.5}%">${["Q", "N", "R", "B"].map(k =>
    `<button data-k="${k.toLowerCase()}" title="${I18N[LANG].pieceName[k.toLowerCase()]}"><i class="pc ${color + k}"></i></button>`).join("")}</div>`;
  $("#board").appendChild(el);
  return new Promise(res => {
    let own = false; // a tap that opens the choice ends with a click on the piece that came up under the finger: not an answer
    promo = { el, from, pos: promoPos(from), close: k => { promo = null; el.remove(); res(k); } };
    el.addEventListener("pointerdown", e => { // the board under it must not take the press for a move
      e.stopPropagation(); e.preventDefault();
      own = true;
      if (!e.target.closest("button") && promo) promo.close(null);
    });
    el.addEventListener("click", e => { const b = e.target.closest("button"); if (b && promo && (own || !e.detail)) promo.close(b.dataset.k); }); // detail 0: the keyboard
  });
}
function boardShown() { // on a phone the board takes room only when there is a position to look at (class used by the one-column layout)
  const none = S.tab === "games" || S.tab === "stats" || (S.tab === "review" && !S.res);
  document.body.classList.toggle("noboard", none);
}
function renderBoard() {
  if (promo && promo.pos !== promoPos(promo.from)) promo.close(null);
  boardShown();
  const v = view(), { b } = parseFen(v.fen), flip = flipped();
  const last = v.last ? [v.last.slice(0, 2), v.last.slice(2, 4)] : [];
  const posMode = S.tab === "pos";
  const sel = getSel();
  const lifted = S.drag && S.drag.moved ? S.drag.from : null;
  const tgts = posMode && sel && S.pos.an ? S.pos.an.legal.filter(u => u.startsWith(sel)).map(u => u.slice(2, 4)) : [];
  const unsure = posMode && S.pos.recog && !S.pos.recog.learned && !S.pos.hist.length ? (S.pos.unsure || []).map(u => u.sq) : [];
  let h = "";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const f = flip ? 7 - x : x, r = flip ? y + 1 : 8 - y, sq = "abcdefgh"[f] + r;
    const cls = ["sq", (f + r) % 2 ? "d" : "l"];
    if (last.includes(sq)) cls.push("last");
    if (sel === sq) cls.push("sel");
    if (tgts.includes(sq)) cls.push("tgt");
    if (unsure.includes(sq)) cls.push("unsure");
    h += `<div class="${cls.join(" ")}" data-sq="${sq}">`;
    if (x === 0) h += `<span class="co r">${r}</span>`;
    if (y === 7) h += `<span class="co f">${"abcdefgh"[f]}</span>`;
    if (b[sq]) h += `<div class="pc ${b[sq]}${lifted === sq ? " lift" : ""}"></div>`;
    if (v.badge && v.badge[0] === sq) h += `<div class="badge">${icon(v.badge[1])}</div>`;
    h += "</div>";
  }
  h += `<svg class="arrows" viewBox="0 0 8 8">${v.arrows.map(a => arrowSvg(a[0], a[1])).join("")}</svg>`;
  const el = $("#board");
  if (promo) { // the same position again, its analysis is ready: the choice stays, even with a button of it pressed right now
    while (el.firstChild !== promo.el) el.firstChild.remove();
    promo.el.insertAdjacentHTML("beforebegin", h);
  } else el.innerHTML = h;
  const mode = boardMode();
  el.classList.toggle("train", !!mode);
  el.classList.toggle("pan", !mode || mode === "review"); // a finger may scroll the page from here (see initBoardInput)
  // eval bar
  const bar = $("#evalbar");
  bar.classList.toggle("flip", flip);
  bar.querySelector(".fill").style.height = v.win + "%";
  const sp = bar.querySelector("span");
  sp.textContent = (v.ev || "").replace("+", "");
  const whiteAhead = v.win >= 50;
  sp.className = (whiteAhead === flip) ? "top" : "";
  sp.style.color = whiteAhead ? "#333" : "#eee";
  renderPlayers();
  renderLineBar();
}
function renderLineBar() { // one-column layout: which line the board is showing, and the way back
  const el = $("#linebar"), L = S.tab !== "pos" && !S.train && S.res ? S.line : null;
  el.hidden = !L;
  if (!L) return;
  const m = S.res.moves[L.ply - 1], steps = S.why[L.ply].d[L.kind];
  el.innerHTML = `<button class="small" id="lineBack2">${t("lineBack", moveNo(m) + esc(m.san))}</button>
    <span class="pv">${esc(numberedPv(steps.slice(0, L.i + 1).map(s => s.san), L.kind === "best" ? fenBefore(m) : m.fen))}</span>`;
  $("#lineBack2").onclick = () => { S.line = null; update(); };
}

function fmtClock(s) {
  if (s == null) return "";
  const m = Math.floor(s / 60), sec = s - m * 60;
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:${String(Math.floor(sec)).padStart(2, "0")}`
    : `${m}:${sec < 10 ? "0" : ""}${sec.toFixed(sec < 20 && m === 0 ? 1 : 0)}`;
}
function clockAt(color) {
  if (!S.res) return null;
  const upto = S.train ? S.train.ply - 1 : S.ply;
  for (let i = upto - 1; i >= 0; i--) if (S.res.moves[i].color === color && S.res.moves[i].clock != null) return S.res.moves[i].clock;
  return null;
}
function renderPlayers() {
  if (S.tab === "pos") {
    const turn = S.pos.fen.split(" ")[1];
    const vs = S.pos.vs;
    const who = c => vs.on ? (c === vs.me ? t("you") : "🤖 " + t("computer")) : t(c === "w" ? "white" : "black");
    const lab = c => `<span>${c === "w" ? "⚪" : "⚫"} ${who(c)}${turn === c ? ` <span class="meTag">${t("toMoveTag")}</span>` : ""}</span><span></span>`;
    $("#ptop").innerHTML = lab(S.flip ? "w" : "b");
    $("#pbot").innerHTML = lab(S.flip ? "b" : "w");
    return;
  }
  const H = S.res ? S.res.headers : {};
  const pl = c => {
    if (!S.res) return "";
    const name = c === "w" ? H.White : H.Black, elo = c === "w" ? H.WhiteElo : H.BlackElo;
    return `<span>${c === "w" ? "⚪" : "⚫"} ${esc(name || t(c === "w" ? "white" : "black"))} <span class="muted">${elo ? "(" + esc(elo) + ")" : ""}</span>${S.me === c ? `<span class="meTag">${t("meTag")}</span>` : ""}</span><span class="clock">${fmtClock(clockAt(c))}</span>`;
  };
  $("#ptop").innerHTML = pl(S.flip ? "w" : "b");
  $("#pbot").innerHTML = pl(S.flip ? "b" : "w");
}

// ------------------------------------------------------------------ games tab
// What was typed as a nick: the nick, "@nick", or the address of a profile, which also tells the site.
function profileOf(text) {
  const s = text.trim(), c = /\bchess\.com\/(?:\w\w\/)?(?:members?(?:\/view)?|games\/archive)\/([\w-]+)/i.exec(s), l = /\blichess\.org\/@\/([\w-]+)/i.exec(s);
  return c ? { site: "chesscom", nick: c[1] } : l ? { site: "lichess", nick: l[1] } : { nick: s.replace(/^@+/, "") };
}
async function loadGames(month) {
  const who = profileOf($("#user").value), user = who.nick, site = S.site;
  if (!user) return;
  if (who.site && who.site !== site) return setSite(who.site, user);
  const req = S.gamesReq = (S.gamesReq || 0) + 1;
  $("#user").value = S.user = user;
  status(() => t("loading"));
  try {
    const r = await api(gamesUrl(month));
    if (req !== S.gamesReq) return; // the site or the nick was changed meanwhile
    store.set(userKey(), user); // only now: a misspelt nick is not remembered
    S.games = r.games; S.month = r.month; S.owner = user.toLowerCase();
    $("#month").hidden = !r.months.length;
    $("#month").innerHTML = r.months.map(m => `<option ${m === r.month ? "selected" : ""}>${m}</option>`).join("");
    renderGames();
    S.capped = !!r.capped;
    status(gamesStatus);
    renderStats();
  } catch (e) {
    if (req === S.gamesReq) {
      if (S.owner !== user.toLowerCase()) clearGames(); // the games of the nick before must not stand under this one
      else if (S.month) $("#month").value = S.month;
      if (e.code === "nick") S.user = "";
      status(() => errText(e), true);
    }
  }
}
const userKey = () => S.site === "lichess" ? "userLi" : "user"; // one remembered nick per site
const gamesUrl = (month, cached) => `/api/games?site=${S.site}&user=${encodeURIComponent(S.user)}${month ? "&month=" + encodeURIComponent(month) : ""}${cached ? "&cached=1" : ""}`;
const gamesStatus = () => S.month ? t("nGames", S.games.length, S.month) + (S.capped ? " · " + t("gamesCapped") : "") : t("noGamesAtAll");
function clearGames() {
  S.games = []; S.month = null; S.capped = false; S.owner = "";
  $("#month").innerHTML = ""; $("#month").hidden = true;
  renderGames();
}
function setSite(site, nick) {
  S.site = site; store.set("site", site);
  S.gamesReq = (S.gamesReq || 0) + 1;
  S.user = nick || store.get(userKey(), "");
  $("#site").value = site;
  $("#user").value = S.user; $("#user").placeholder = siteName() + " username";
  status(); clearGames();
  if (S.user) loadGames(); else $("#user").focus();
}
const siteName = () => S.site === "lichess" ? "lichess" : "chess.com";

function renderGames() {
  const el = $("#glist");
  $("#analyseAll").hidden = !S.games.length;
  if (!S.month) {
    el.innerHTML = `<div class="card hello"><b>${t("helloTitle")}</b><p class="muted">${t("gamesHint")}</p><button id="sample">${t("sampleBtn")}</button></div>`;
    $("#sample").onclick = openSample;
    return;
  }
  if (!S.games.length) { el.innerHTML = `<p class="muted">${t("noGamesMonth")}</p>`; return; }
  const R = I18N[LANG].reason;
  el.innerHTML = S.games.map((g, i) => {
    const opp = g.me === "w" ? g.black : g.white, mine = g.me === "w" ? g.white : g.black;
    const d = new Date((g.end_time || 0) * 1000);
    const a = g.analysed;
    let right = `<span class="muted small">${t("notAnalysed")}</span>`;
    if (a) {
      const c = a.counts[g.me];
      right = `<div class="acc">${a.accuracy[g.me] ?? "–"}%</div><div class="err">${BIG_ERR.map(k => c[k] ? `${c[k]}${CLS[k].t}` : "").filter(Boolean).join(" ") || t("clean")}</div>`;
    }
    const why = g.outcome === "win" ? g.opp_result : g.end_reason;
    return `<div class="g ${g.outcome}" data-i="${i}"><div class="strip"></div>
      <div><div><span class="opp">${esc(opp.name)}</span> <span class="muted">(${opp.rating})</span> <span class="small muted">· ${t("youAs", t(g.me === "w" ? "colW" : "colB"), mine.rating)}</span></div>
      <div class="small muted"><span class="tc">${esc(g.time_class)}</span> · ${t(g.outcome)}${why === "draw" || why === "other" ? "" : ` (${esc(R[why] || why)})`} · ${d.toLocaleDateString("ru-RU")} ${d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}</div></div>
      <div>${right}</div></div>`;
  }).join("");
  el.querySelectorAll(".g").forEach(n => n.onclick = () => openGame(S.games[+n.dataset.i]));
}

// Reviews of pasted PGNs: they belong to no month, so they get a list of their own under the PGN box.
async function renderPgns() {
  const el = $("#pgnList");
  let items;
  try { items = (await api("/api/history")).items; } catch (e) { return; }
  const best = {}; // the deepest review of each game
  for (const it of items) {
    const gid = it.key.replace(/_d\d+$/, "");
    if (gid.startsWith("pgn_") && (!best[gid] || it.depth > best[gid].depth)) best[gid] = { ...it, gid };
  }
  const list = Object.values(best).sort((a, b) => (b.analysed_at || 0) - (a.analysed_at || 0));
  const val = v => v && !/^[?.\s]*$/.test(v) ? v : ""; // PGN writes unknown tags as "?" or "????.??.??"
  el.innerHTML = !list.length ? "" : `<h4>${t("pgnSaved")}</h4><div class="glist">` + list.map((it, i) => {
    const H = it.headers, acc = it.summary.accuracy;
    const info = [val(H.Result) === "*" ? "" : val(H.Result), val(H.Event), val(H.Date).replace(/\.\?+/g, "") || new Date((it.analysed_at || 0) * 1000).toLocaleDateString("ru-RU")].filter(Boolean);
    return `<div class="g" data-i="${i}"><div class="strip"></div>
      <div><div class="opp">${esc(val(H.White) || t("white"))} – ${esc(val(H.Black) || t("black"))}</div><div class="small muted">${info.map(esc).join(" · ")}</div></div>
      <div class="acc">${acc.w ?? "–"} / ${acc.b ?? "–"}</div></div>`;
  }).join("") + "</div>";
  el.querySelectorAll(".g").forEach(n => n.onclick = () => {
    const it = list[+n.dataset.i];
    S.game = it.pgn ? { pgn: it.pgn, gid: it.gid } : null; // older reviews were stored without their PGN: no deeper analysis
    startAnalysis({ pgn: it.pgn || "-", gid: it.gid, depth: it.depth }, null); // stored, so it shows at once
  });
}

// A short famous game, analysed beforehand: shows what a review looks like without a nick or a wait. It is not stored.
async function openSample() {
  let res;
  try { res = await (await fetch("data/sample.json", { cache: "no-cache" })).json(); } catch (e) { status(() => t("error"), true); return; }
  clearInterval(S.poll); S.req = (S.req || 0) + 1; S.busy = false; S.live = null;
  S.game = null; S.shown = null;
  switchTab("review");
  showResult(res, null);
}

// The PGN box: a game, several games, or the address of one (web/pgn.js). What cannot be read is explained under the
// box, where the text can be put right; the review that is open stays as it is.
async function openPgn() {
  const box = $("#pgn"), btn = $("#pgnGo"), text = box.value.trim(), who = /\s/.test(text) ? {} : profileOf(text), req = S.req;
  if (!text) return;
  if (who.site) { pgnSay(); box.value = ""; scrollTo(0, 0); return setSite(who.site, who.nick); } // a profile: its games
  btn.disabled = true;
  pgnSay(() => t("loading"), "wait"); // seen only while lichess is asked for the game
  try {
    const r = await api("/api/pgn", { text });
    pgnSay();
    if (req !== S.req) return; // another game was opened meanwhile
    if (r.rest) {
      box.value = r.rest;
      pgnSay(() => t("pgnMany", r.games), "wait");
      toast(t("pgnMany", r.games), 6000);
    }
    S.game = { pgn: r.pgn, gid: null };
    startAnalysis({ pgn: r.pgn, depth: +$("#depth").value }, null);
  } catch (e) {
    pgnSay(() => errText(e), "no");
  } finally { btn.disabled = false; }
}

function openGame(g) {
  S.game = g;
  const depth = g.analysed ? g.analysed.depth : +$("#depth").value;
  startAnalysis({ pgn: g.pgn, gid: g.gid, depth }, g.me);
}

async function startAnalysis(body, me, force) {
  clearInterval(S.poll);
  const req = S.req = (S.req || 0) + 1; // a tick of an earlier game that is still under way must not draw over this one
  S.train = null;
  S.line = null;
  S.live = null;
  S.busy = true;
  const game = S.game, back = S.shown; // `back`: the review to return to if this one is cancelled
  switchTab("review");
  $("#tab-review").innerHTML = liveHtml();
  try {
    const r = await api("/api/analyze", { ...body, force: !!force, front: true });
    let finished = false;
    const stop = () => { finished = true; S.busy = false; clearInterval(S.poll); };
    const failed = () => { S.live = null; S.res = null; S.train = null; S.line = null; S.ply = 0; renderBoard(); };
    const cancelled = () => {
      stop();
      S.live = null;
      if (back) { S.game = back.game; startAnalysis(back.body, back.me); return; } // cached, so it shows at once
      S.game = null; S.res = null; S.ply = 0; S.me = null; S.flip = false;
      $("#tab-review").innerHTML = `<p class="muted">${t("reviewEmpty")}</p>`;
      switchTab("games");
      renderBoard();
    };
    const tick = async () => {
      try {
        const j = await api(`/api/job?id=${encodeURIComponent(r.id)}&live=1`);
        if (finished || req !== S.req) return;
        if (j.status === "done") {
          stop(); S.shown = { body, me, game }; if (S.live) liveDone(j.result); else showResult(j.result, me); refreshAnalysedFlag();
          return;
        }
        if (j.status === "error") { stop(); failed(); $("#tab-review").innerHTML = `<div class="card msg no">${esc(errText(j))}</div>`; return; }
        if (j.status === "cancelled") { cancelled(); return; }
        if (j.partial) { // the game is on the board at once, the evaluations fill in as they come
          if (!S.live) { S.live = { rev: -1, cancel }; showResult({ ...j.partial, key: r.id }, me); }
          liveUpdate(j.partial);
        }
        const p = j.total ? j.progress / j.total * 100 : 0;
        const bar = $("#tab-review .prog div"); if (bar) bar.style.width = p + "%";
        const title = $("#ptitle"); if (title) title.textContent = t(j.status === "running" ? "reviewing" : "starting");
        let msg = j.status === "queued" ? t("queued", j.queue_pos || "") : j.total ? t("positions", j.progress, j.total) : "";
        if (j.status === "running" && j.progress >= 4 && j.progress < j.total) msg += " · " + t("eta", Math.max(1, Math.round(j.elapsed * (j.total - j.progress) / j.progress)));
        const pm = $("#pmsg"); if (pm) pm.textContent = msg;
      } catch (e) { }
    };
    const cancel = async () => {
      const cb = $("#pcancel"); if (cb) cb.disabled = true;
      try { await api("/api/cancel", { id: r.id }); } catch (e) { }
      if (!finished) cancelled();
    };
    await tick();
    if (finished || req !== S.req) return;
    if (!S.live) failed(); // the board must not keep showing the previous game while this one is analysed
    S.poll = setInterval(tick, 250);
  } catch (e) { S.busy = false; $("#tab-review").innerHTML = `<div class="card msg no">${esc(errText(e))}</div>`; }
}

async function refreshAnalysedFlag() {
  if (!S.user || !S.month) return;
  try {
    const req = S.gamesReq, r = await api(gamesUrl(S.month, true));
    if (req !== S.gamesReq) return;
    S.games = r.games; renderGames();
  } catch (e) { }
}

async function analyseAll() {
  const todo = S.games.filter(g => !g.analysed);
  if (!todo.length) { $("#allStatus").textContent = t("allDone"); return; }
  const depth = +$("#depth").value;
  const ids = [];
  for (const g of todo) { try { ids.push((await api("/api/analyze", { pgn: g.pgn, gid: g.gid, depth })).id); } catch (e) { } }
  const stopBtn = $("#allStop");
  let shown = 0, over = false;
  const count = async () => { // analysed so far / no longer waiting
    let ok = 0, ended = 0;
    for (const id of ids) {
      try { const j = await api(`/api/job?id=${encodeURIComponent(id)}`); if (j.status === "done") ok++; if (j.status !== "queued" && j.status !== "running") ended++; }
      catch (e) { ended++; }
    }
    return { ok, ended };
  };
  const finish = () => { over = true; clearInterval(iv); stopBtn.hidden = true; refreshAnalysedFlag(); renderStats(); };
  const iv = setInterval(async () => {
    const c = await count();
    if (over) return;
    $("#allStatus").textContent = t("allProgress", c.ok, ids.length);
    if (c.ended >= ids.length) { finish(); }
    else if (c.ok !== shown) { shown = c.ok; refreshAnalysedFlag(); } // the list fills in as games get done
  }, 3000);
  stopBtn.hidden = false;
  stopBtn.onclick = async () => {
    try { await api("/api/cancel", { ids }); } catch (e) { }
    const c = await count();
    finish();
    $("#allStatus").textContent = t("allStopped", c.ok, ids.length);
  };
  $("#allStatus").textContent = t("allQueued", ids.length);
}

// ------------------------------------------------------------------ review tab
function showResult(res, me) {
  S.res = res;
  S.me = me || sideOf(res.headers, res.side);
  S.flip = S.me === "b";
  S.ply = 0;
  S.train = null;
  S.line = null;
  S.why = {};
  renderReview();
  renderPgns();
}

// While the engine works: the progress card on top, then the same review, filling in.
const liveHtml = () => `<div class="card" id="live"><b id="ptitle">${t("starting")}</b><div class="prog"><div></div></div>
    <div class="row" style="justify-content:space-between"><span class="muted small" id="pmsg"></span><button id="pcancel" class="small"${S.live ? "" : " hidden"}>${t("cancel")}</button></div></div>`;
const liveKey = () => { const m = S.ply && S.res.moves[S.ply - 1], nx = S.res.moves[S.ply]; return m ? [m.cls, m.eval, nx && nx.best_uci].join() : String(S.res.start_white_win); };
function liveUpdate(part) { // new evaluations came in: only what they change is drawn again
  const L = S.live;
  if (!L || part.rev === L.rev) return;
  L.rev = part.rev;
  Object.assign(S.res, { start_white_win: part.start_white_win, end_uci: part.end_uci, end_pv: part.end_pv }); // the moves are shared
  document.querySelectorAll("#moves .mv.wait").forEach(n => {
    const m = S.res.moves[n.dataset.ply - 1];
    if (m.cls) { n.classList.remove("wait"); n.innerHTML = mvHtml(m); }
  });
  const errs = myErrors().length;
  if (errs !== L.errs) { L.errs = errs; renderErrs(); }
  renderGraph();
  const key = liveKey();
  if (key !== L.key) { L.key = key; if (!S.train && !S.line && S.tab !== "pos") { renderBoard(); renderComment(); } }
}
function liveDone(res) { // the finished review takes over; the place in the game, the drill and the open line stay
  S.live = null;
  S.res = res;
  renderReview();
  renderPgns();
}

function renderReview() {
  const res = S.res, H = res.headers, s = res.summary;
  if (!s) {
    $("#tab-review").innerHTML = `${liveHtml()}
      <div class="card cmt" id="cmt"></div><div class="graph" id="graph"></div>${sideHtml()}
      ${res.opening ? `<div class="small muted" style="margin-bottom:8px">${esc(res.opening[0])} · ${esc(res.opening[1])}</div>` : ""}
      <div class="card moves" id="moves"></div><div class="card errs" id="errs"></div>`;
    $("#pcancel").onclick = () => S.live && S.live.cancel();
    S.live.key = null; S.live.errs = myErrors().length;
    bindSide(); renderErrs(); renderMoves(); update();
    return;
  }
  const accCell = c => `<span class="accbox ${S.me && S.me !== c ? "dim" : ""}">${s.accuracy[c] ?? "–"}</span>`;
  const rows = ORDER.map(k => `<tr><td>${clsName(k)}</td><td class="n" style="color:${CLS[k].c}">${s.counts.w[k]}</td><td class="i">${icon(k)}</td><td class="n" style="color:${CLS[k].c}">${s.counts.b[k]}</td></tr>`).join("");
  const ph = PHASES.map(p => `<tr><td>${phaseName(p)}</td><td class="n">${s.phases.w[p] ?? "–"}</td><td></td><td class="n">${s.phases.b[p] ?? "–"}</td></tr>`).join("");
  const op = res.opening ? `<div class="small muted" style="margin-bottom:8px">${esc(res.opening[0])} · ${esc(res.opening[1])}</div>` : "";
  $("#tab-review").innerHTML = `
    <div class="card cmt" id="cmt"></div>
    <div class="graph" id="graph"></div>${sideHtml()}
    ${op}
    <div class="card moves" id="moves"></div>
    <div class="card errs" id="errs"></div>
    <div class="card">
      <table class="st">
        <tr class="head"><td></td><td class="n"><span class="pname">${esc(H.White)}</span></td><td></td><td class="n"><span class="pname">${esc(H.Black)}</span></td></tr>
        <tr><td><b>${t("accuracy")}</b></td><td class="n">${accCell("w")}</td><td></td><td class="n">${accCell("b")}</td></tr>
        <tr class="sep"><td colspan="4"></td></tr>
        ${rows}
        <tr class="sep"><td colspan="4"></td></tr>
        ${ph}
        <tr><td title="${esc(t("acplTip"))}">${t("acpl")}</td><td class="n">${s.acpl.w ?? "–"}</td><td></td><td class="n">${s.acpl.b ?? "–"}</td></tr>
        <tr><td title="${esc(t("ratingTip"))}">${t("rating")}</td><td class="n">${s.rating.w ?? "–"}</td><td></td><td class="n">${s.rating.b ?? "–"}</td></tr>
      </table>
      <div class="row small muted" style="margin-top:8px;justify-content:space-between">
        <span>${t("depthInfo", res.depth)}</span>
        <span class="row"><button id="share" class="small">🔗 ${t("share")}</button>${S.game ? `<button id="deeper" class="small">${t("deeper")}</button>` : ""}</span>
      </div>
    </div>`;
  $("#share").onclick = shareGame;
  const dp = $("#deeper");
  if (dp) dp.onclick = () => { if (S.game) startAnalysis({ pgn: S.game.pgn, gid: S.game.gid, depth: 20 }, S.me); };
  bindSide();
  renderErrs();
  renderMoves();
  update();
}

// Whose game is it? By the nick; a pasted game with other names in it asks, and the answer is kept with the review.
const nicks = () => [store.get("user", ""), store.get("userLi", ""), S.user].map(x => String(x || "").trim().toLowerCase()).filter(Boolean);
function sideOf(H, side) {
  const mine = nicks(), is = x => mine.includes(String(x || "").toLowerCase());
  return is(H.Black) && !is(H.White) ? "b" : is(H.White) ? "w" : side || null;
}
const canPickSide = () => !!S.res && /^pgn_/.test(S.res.key || "") && !sideOf(S.res.headers, null);
function sideHtml() {
  if (!canPickSide()) return "";
  const b = (c, txt) => `<button class="small${S.me === c ? " primary" : ""}" data-side="${c || ""}">${txt}</button>`;
  return `<div class="card row sidepick"><span class="small muted">${t("sideAsk")}</span>${b("w", "⚪ " + t("white"))}${b("b", "⚫ " + t("black"))}${S.me ? b(null, t("sideNone")) : ""}</div>`;
}
function bindSide() {
  document.querySelectorAll(".sidepick button").forEach(n => n.onclick = async () => {
    const res = S.res, side = n.dataset.side || null;
    try { await api("/api/side", { id: res.key, side }); } catch (e) { }
    if (S.res && S.res.key !== res.key) return;
    S.res.side = S.me = side; S.flip = side === "b";
    if (S.shown) S.shown.me = side;
    renderReview();
    renderPgns();
  });
}

// ------------------------------------------------------------------ a link to a game
// The whole game travels in the address (after #, which is not sent to any server): #g=1.<tags>.<moves>, both
// base64url; tags = JSON, moves = 2 bytes each (from, to, promotion). p = the move on the board, s = b: seen from Black.
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const SHARE_TAGS = ["White", "Black", "WhiteElo", "BlackElo", "Result", "Date", "Event", "TimeControl", "FEN"], PROMO = ["", "n", "b", "r", "q"];
function shareUrl() {
  const { headers: H, moves, key } = S.res, gid = String(key || "").replace(/_d\d+$/, ""), sq = u => "abcdefgh".indexOf(u[0]) + 8 * (u[1] - 1);
  const tags = SHARE_TAGS.map(k => H[k] && !/^[?.\s]*$/.test(H[k]) ? H[k] : 0);
  if (/^(live|daily|li)_/.test(gid)) tags.push(gid);
  const bytes = moves.flatMap(m => { const v = sq(m.uci) | sq(m.uci.slice(2)) << 6 | PROMO.indexOf(m.uci[4] || "") << 12; return [v & 255, v >> 8]; });
  return `${location.origin}${location.pathname}#g=1.${b64(new TextEncoder().encode(JSON.stringify(tags)))}.${b64(bytes)}${S.ply ? "&p=" + S.ply : ""}${S.flip ? "&s=b" : ""}`;
}
async function shortUrl() { // /g/<id>: the server keeps the game, and messengers show its board, names and result
  const long = shareUrl(), a = S.res.summary && S.res.summary.accuracy, ply = S.ply;
  let id = null;
  try {
    const r = await fetch("/api/share", { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(4000),
      body: JSON.stringify({ g: /#g=1\.([\w.-]+)/.exec(long)[1], s: S.flip ? "b" : "", l: LANG, a: a ? [a.w, a.b] : null }) });
    id = (await r.json()).id;
  } catch (e) { }
  const ok = /^\w{7,12}$/.test(id || "");
  return ok ? `${location.origin}/g/${id}${ply ? "/" + ply : ""}` : long; // the long link has the whole game in it and needs no server
}
async function shareGame() {
  const H = S.res.headers, btn = $("#share"), url = shortUrl();
  btn.disabled = true;
  url.then(() => { btn.disabled = false; });
  if (navigator.share && matchMedia("(pointer:coarse)").matches) {
    try { await navigator.share({ title: `${H.White || t("white")} – ${H.Black || t("black")}`, url: await url }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  try { // Safari lets a page copy only inside the click itself, so the clipboard is given the promise of the address
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": url.then(u => new Blob([u], { type: "text/plain" })) })]);
    toast(t("linkCopied"));
  } catch (e) {
    try { await navigator.clipboard.writeText(await url); toast(t("linkCopied")); } catch (e) { prompt(t("share"), await url); }
  }
}
function parseShared(hash) { // -> {headers, ucis, gid, ply, black}, null when the address has no game in it; throws when it is damaged
  const m = /[#&]g=1\.([\w-]+)\.([\w-]*)/.exec(hash);
  if (!m) return null;
  const tags = JSON.parse(new TextDecoder().decode(unb64(m[1]))), b = unb64(m[2]), headers = {}, ucis = [];
  SHARE_TAGS.forEach((k, i) => { if (typeof tags[i] === "string") headers[k] = tags[i]; });
  const sq = n => "abcdefgh"[n & 7] + ((n >> 3) + 1);
  for (let i = 0; i + 1 < b.length; i += 2) { const v = b[i] | b[i + 1] << 8; ucis.push(sq(v & 63) + sq(v >> 6 & 63) + (PROMO[v >> 12 & 7] || "")); }
  return { headers, ucis, gid: typeof tags[SHARE_TAGS.length] === "string" ? tags[SHARE_TAGS.length] : null, ply: +(/[&]p=(\d+)/.exec(hash) || [])[1] || 0, black: /[&]s=b\b/.test(hash) };
}
async function openShared() { // the page was opened with a link to a game
  if (!/[#&]g=/.test(location.hash)) return false;
  let g = null, r = null;
  try { g = parseShared(location.hash); r = await api("/api/shared", { headers: g.headers, ucis: g.ucis, gid: g.gid }); } catch (e) { }
  try { history.replaceState(history.state, "", location.pathname + location.search); } catch (e) { }
  if (!r) { toast(t("linkBad")); return false; }
  S.game = r.gid ? null : { pgn: r.pgn, gid: null };
  await startAnalysis({ pgn: r.pgn, gid: r.gid, depth: r.depth || +$("#depth").value }, null);
  if (!S.res) return true;
  if (!S.me && g.black) S.flip = true;
  go(g.ply);
  return true;
}
let toastTimer = null;
function toast(txt, ms = 3000) {
  const el = $("#toast");
  el.textContent = txt; el.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), ms);
}

function myErrors() {
  if (!S.res) return [];
  return S.res.moves.filter(m => ERR.includes(m.cls) && (!S.me || m.color === S.me));
}

function renderErrs() {
  const list = myErrors();
  const el = $("#errs");
  const head = S.me ? t("yourErrors") : t("errors");
  if (!list.length) { el.innerHTML = `<b>${head}</b><p class="muted">${t(S.live ? "liveErrs" : "noErrList")}</p>`; return; }
  const big = list.filter(m => BIG_ERR.includes(m.cls));
  el.innerHTML = `<div class="row" style="justify-content:space-between"><b>${head} (${list.length})</b>
      ${big.length ? `<button class="primary" id="drill">${t("drill", big.length)}</button>` : ""}</div>` +
    list.map(m => `<div class="e" data-ply="${m.ply}">${icon(m.cls)} <b>${moveNo(m)}${esc(m.san)}</b>
       <span class="muted small ans">→ ${esc(m.best_san || "")} · ${t("chance")} ${winFor(m.ply - 1, m.color)}% → ${winFor(m.ply, m.color)}%</span></div>`).join("");
  el.querySelectorAll(".e").forEach(n => n.onclick = () => pickRow(n));
  const d = $("#drill"); if (d) d.onclick = () => { startTrain(big[0].ply); boardIntoView(); };
}

const moveNo = m => `${Math.ceil(m.ply / 2)}${m.color === "w" ? "." : "…"}`;
function winFor(ply, color) { // win% for `color` after `ply` plies
  const w = whiteWin(ply);
  return Math.round(color === "w" ? w : 100 - w);
}

const mvHtml = m => `${m.cls && !["best", "excellent", "good"].includes(m.cls) ? icon(m.cls) : ""}<span style="${ERR.includes(m.cls) ? "color:" + CLS[m.cls].c : ""}">${esc(m.san)}</span>`;
function renderMoves() {
  const ms = S.res.moves;
  let h = "";
  for (let i = 0; i < ms.length; i += 2) {
    h += `<div class="full"><span class="num">${i / 2 + 1}.</span>`;
    for (const m of [ms[i], ms[i + 1]]) {
      if (!m) continue;
      h += `<div class="mv${m.cls ? "" : " wait"}" data-ply="${m.ply}">${mvHtml(m)}</div>`;
    }
    h += "</div>";
  }
  const el = $("#moves");
  el.innerHTML = h;
  el.querySelectorAll(".mv").forEach(n => n.onclick = () => pickRow(n));
}
function pickRow(n) { // a move clicked in the list of moves or mistakes
  S.row = { n, until: performance.now() + 1500 }; // the reasons in the comment come a moment later and make it taller
  go(+n.dataset.ply);
  boardIntoView();
}

function renderGraph() {
  const el = $("#graph");
  if (!el || !S.res) return;
  const ms = S.res.moves, N = ms.length, W = el.clientWidth, Hh = el.clientHeight;
  if (!N || !W) return;
  const xs = i => i / N * W, ys = w => Hh - w / 100 * Hh;
  let pts = [S.res.start_white_win, ...ms.map(m => m.white_win)];
  const gap = pts.indexOf(null);
  if (gap >= 0) pts = pts.slice(0, gap); // still being analysed: as far as it is known without holes
  const d = pts.length ? `M0,${Hh} ` + pts.map((w, i) => `L${xs(i).toFixed(1)},${ys(w).toFixed(1)}`).join(" ") + ` L${xs(pts.length - 1).toFixed(1)},${Hh} Z` : "";
  const dots = ms.filter(m => BIG_ERR.includes(m.cls) || m.cls === "brilliant" || m.cls === "great")
    .map(m => `<circle cx="${xs(m.ply).toFixed(1)}" cy="${ys(m.white_win).toFixed(1)}" r="${S.me && m.color === S.me ? 4.5 : 3}" fill="${CLS[m.cls].c}" stroke="#222" stroke-width="1"/>`).join("");
  const cx = xs(S.train ? S.train.ply - 1 : S.ply);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}"><path d="${d}" fill="#f2f2f2"/><line x1="0" x2="${W}" y1="${Hh / 2}" y2="${Hh / 2}" stroke="#888" stroke-dasharray="3 3"/>
    <line x1="${cx}" x2="${cx}" y1="0" y2="${Hh}" stroke="#81b64c" stroke-width="2"/>${dots}</svg>`;
  el.onclick = e => { const r = el.getBoundingClientRect(); go(Math.round((e.clientX - r.left) / r.width * N)); };
}

function spent(m) { // seconds spent on move m
  const ms = S.res.moves, i = m.ply - 1;
  if (m.clock == null || i < 2) return null;
  const prev = ms[i - 2].clock;
  if (prev == null) return null;
  const inc = +((S.res.headers.TimeControl || "").split("+")[1] || 0);
  return Math.max(0, prev - m.clock + inc);
}

function renderComment() {
  const el = $("#cmt");
  if (!el) return;
  const tab = el.parentElement, next = el.nextElementSibling, top = n => n.getBoundingClientRect().top, y = top(next);
  drawComment(el);
  const ply = String(S.train ? S.train.ply : S.ply);
  if (el.dataset.ply !== ply) { el.dataset.ply = ply; el.scrollTop = 0; } // a long comment starts from its first line
  // Two columns: the comment stays on top of the scrolled panel (index.html) and changes its height with every move.
  // The rows under it keep their place, and the row just clicked does not end up behind the comment.
  if (!tab.scrollTop || !matchMedia("(min-width:901px)").matches) return;
  tab.scrollTop += top(next) - y;
  const k = S.row;
  if (!k || !k.n.isConnected || performance.now() > k.until) return;
  const hidden = el.getBoundingClientRect().bottom + 8 - top(k.n);
  if (hidden > 0) tab.scrollTop -= hidden;
}
function drawComment(el) {
  if (S.train) return renderTrain(el);
  if (!S.ply) {
    el.innerHTML = `<h3>${t("start")}</h3><p class="muted">${t("startHint")}</p>`;
    return;
  }
  const m = S.res.moves[S.ply - 1];
  if (!m.cls) {
    el.innerHTML = `<h3>${moveNo(m)}${esc(m.san)}${m.eval ? `<span class="ev">${esc(m.eval)}</span>` : ""}</h3><p class="muted">${t("livePending")}</p>`;
    return;
  }
  const who = m.color === S.me ? t("you") : t(m.color === "w" ? "white" : "black");
  const best = esc(m.best_san), ev = esc(m.best_eval);
  let body;
  switch (m.cls) {
    case "book": body = t("cBook", S.res.opening ? esc(S.res.opening[1]) : ""); break;
    case "best": body = t("cBest"); break;
    case "brilliant": body = t("cBrilliant"); break;
    case "great": body = t("cGreat"); break;
    case "excellent": case "good": body = t("cOkay", best); break;
    case "miss": body = t("cMiss", who, best, ev); break;
    default: body = t("cErr", best, ev);
  }
  const wb = winFor(m.ply - 1, m.color), wa = winFor(m.ply, m.color);
  let extra = "";
  if (ERR.includes(m.cls)) extra += `<p>${t("winChance")}: <b>${wb}%</b> → <b style="color:${CLS[m.cls].c}">${wa}%</b></p>`;
  if (m.missed_mate) extra += `<p style="color:#ff9d93">${t("mateMissed", ev)}</p>`;
  extra += linesHtml(m);
  const sp = spent(m);
  if (sp != null) extra += `<p class="small muted">${t("timeSpent", sp < 10 ? sp.toFixed(1) : Math.round(sp), fmtClock(m.clock))}</p>`;
  const canTrain = ERR.includes(m.cls) && m.best_uci;
  el.innerHTML = `<h3>${icon(m.cls)} ${moveNo(m)}${esc(m.san)} <span class="muted" style="font-weight:500">— ${clsName(m.cls)}</span><span class="ev">${esc(m.eval)}</span></h3>
    <p>${body}</p>${extra}<div class="row">${canTrain ? `<button id="tryit">${t("tryIt")}</button>` : ""}<button id="fromHere">${t("fromHere")}</button></div>`;
  const b = $("#tryit"); if (b) b.onclick = () => startTrain(m.ply);
  $("#fromHere").onclick = () => { const v = view(); openPosition(v.fen, v.last, { ply: S.ply }); }; // a shown line move, if any
  el.querySelectorAll(".pvm .s").forEach(n => n.onclick = () => showLine(m, n.dataset.k, +n.dataset.i));
  const lb = $("#lineBack"); if (lb) lb.onclick = () => { S.line = null; update(); };
}

// ------------------------------------------------------------------ why was it a mistake?
// A review stores the engine's line from every position, so the answer to move m is the next move's
// "best" line (the last move's is res.end_pv; reviews made before that field have none).
function whiteWin(ply) { // white's win% after `ply` plies; while it is not known yet, that of the last position that is
  for (let i = ply; i > 0; i--) if (S.res.moves[i - 1].white_win != null) return S.res.moves[i - 1].white_win;
  return S.res.start_white_win ?? 50;
}
const fenBefore = m => m.ply > 1 ? S.res.moves[m.ply - 2].fen : S.res.start_fen;
function replyOf(m) {
  const nx = S.res.moves[m.ply];
  return nx ? { uci: nx.best_uci, pv: nx.best_pv || [] } : { uci: S.res.end_uci || null, pv: S.res.end_pv || [] };
}
// Lines as board positions + the reasons for move m, worked out locally from the stored lines (no engine).
// null until it is there, a moment later; the comment is then drawn again.
function whyOf(m) {
  const res = S.res;
  let ent = S.why[m.ply];
  if (!ent) {
    ent = S.why[m.ply] = { d: null, p: null };
    ent.p = api("/api/why", { fen: fenBefore(m), uci: m.uci, best: m.best_pv || [], reply: replyOf(m).pv, eval: m.eval, missed_mate: !!m.missed_mate })
      .catch(() => ({ failed: true, best: [], reply: [], reasons: [] }))
      .then(d => { ent.d = d; if (S.res === res && S.ply === m.ply && !S.train) renderComment(); return d; });
  }
  return ent.d;
}
function reasonText(r) {
  const W = I18N[LANG].why, P = I18N[LANG].pieceName, san = r.san ? esc(r.san) : null;
  switch (r.code) {
    case "mate": return W.mate(r.n, san);
    case "takes": return W[r.how](P[r.piece], W.out(san, r.free, r.for && P[r.for]), r.free) + (r.more ? " " + W.more : "");
    case "badTrade": return W.badTrade(P[r.gave], P[r.got], san);
    case "wins": return W.wins(r.piece ? P[r.piece] : null, san);
    case "couldTake": return W.couldTake(P[r.piece], san, r.free, r.for && P[r.for]);
    case "couldWin": return W.couldWin(r.piece ? P[r.piece] : null, san);
  }
  return "";
}
function pvHtml(sans, fen, kind, cur = S.line && S.line.kind === kind ? S.line.i : -1) { // numbered line, every move clickable
  const parts = fen.split(" ");
  let n = +parts[5] || 1, white = parts[1] === "w";
  return sans.map((s, i) => {
    const pre = white ? `${n}.` : (i === 0 ? `${n}…` : "");
    if (!white) n++;
    white = !white;
    return `${pre ? `<span class="no">${pre}</span>` : ""}<span class="s${i === cur ? " cur" : ""}" data-k="${kind}" data-i="${i}">${esc(s)}</span>`;
  }).join(" ");
}
function linesHtml(m) { // the reply to a mistake and the better line; for a merely imprecise move just the better line
  if (["book", "best", "brilliant", "great"].includes(m.cls)) return "";
  const err = ERR.includes(m.cls), d = whyOf(m), w = d && !d.failed ? d : null;
  const row = (kind, label, color, sans, fen) => !sans.length ? "" :
    `<div class="ln ${kind}"><div class="lab"><i style="background:${color}"></i>${label}</div><div class="pvm">${pvHtml(sans, fen, kind)}</div></div>`;
  const best = row("best", t(err ? "whyBetter" : "bestLine"), "#81b64c", w ? w.best.map(s => s.san) : m.best_pv || [], fenBefore(m));
  const back = S.line ? `<div class="row back"><button class="small" id="lineBack">${t("lineBack", moveNo(m) + esc(m.san))}</button><span class="muted small">${t("lineKeys")}</span></div>` : "";
  if (!err) return `<div class="lines">${best}${back}</div>`;
  const reply = row("reply", t("whyReply"), "#e8382b", w ? w.reply.map(s => s.san) : replyOf(m).pv, m.fen);
  const reasons = w ? w.reasons.map(r => `<p>${reasonText(r)}</p>`).join("") : "";
  return `<div class="lines why"><h4>${I18N[LANG].whyTitle[m.cls]}</h4>${reasons}${m.cls === "miss" ? best + reply : reply + best}${back}</div>`;
}
async function showLine(m, kind, i) { // put a move of the reply / better line on the board
  const res = S.res, ent = S.why[m.ply];
  if (!ent) return;
  const d = ent.d || await ent.p;
  if (S.res !== res || S.ply !== m.ply || S.train || !d[kind] || !d[kind][i]) return;
  S.line = { ply: m.ply, kind, i };
  update();
  boardIntoView();
}
function boardIntoView() { // one-column layout: bring the board back into view
  if (!matchMedia("(max-width:900px)").matches) return;
  const col = $(".boardcol"), r = col.getBoundingClientRect(), bar = $(".tabs").offsetHeight; // the tabs stay on top
  if (r.top < bar - 4 || r.bottom > innerHeight) col.scrollIntoView({ block: "start", behavior: "smooth" });
}
function lineStep(dir) { // ← / → inside a shown line; stepping back from its first move returns to the game
  const L = S.line, steps = S.why[L.ply].d[L.kind], i = L.i + dir;
  if (i < 0) S.line = null; else if (i < steps.length) L.i = i; else return;
  update();
}

// ------------------------------------------------------------------ training
function startTrain(ply) {
  S.line = null; S.train = { ply, sel: null, wrong: null, solved: false, revealed: false, tries: 0 };
  update();
}
function renderTrain(el) {
  const tr = S.train, m = S.res.moves[tr.ply - 1];
  const side = t(m.color === "w" ? "white" : "black");
  const pv = esc((m.best_pv || []).join(" "));
  let msg = "";
  if (tr.solved) msg = `<div class="msg ok">${t("correct", esc(m.best_san), tr.tries)}</div><p class="pv">${t("cont")}: ${pv}</p>`;
  else if (tr.revealed) msg = `<div class="msg no">${t("answer", esc(m.best_san))}</div><p class="pv">${t("cont")}: ${pv}</p>`;
  else if (tr.wrong) msg = `<div class="msg no">✗ ${tr.wrongPlayed ? t("wrongPlayed") : t("wrong")} ${t("tryAgain")}</div>`;
  const big = myErrors().filter(x => BIG_ERR.includes(x.cls));
  const nextE = big.find(x => x.ply > tr.ply);
  el.innerHTML = `<h3>${t("trainTitle", moveNo(m), side)}</h3>
    <p>${t("trainTask", `<b style="color:${CLS[m.cls].c}">${esc(m.san)}</b>`, clsName(m.cls))}</p>${msg}
    <div class="row">${!tr.solved && !tr.revealed ? `<button id="reveal">${t("reveal")}</button>` : ""}
    ${nextE ? `<button id="nextE" class="primary">${t("nextErr")}</button>` : ""}<button id="quit">${t("quit")}</button></div>`;
  const r = $("#reveal"); if (r) r.onclick = () => { tr.revealed = true; tr.wrong = null; update(); };
  const n = $("#nextE"); if (n) n.onclick = () => startTrain(nextE.ply);
  $("#quit").onclick = () => { S.ply = tr.ply; S.train = null; update(); };
}
function trainMove(uci) {
  const tr = S.train, m = S.res.moves[tr.ply - 1];
  if (uci === m.best_uci) { tr.solved = true; tr.wrong = null; }
  else { tr.tries++; tr.wrong = uci; tr.wrongPlayed = uci === m.uci; }
  update();
}

// ------------------------------------------------------------------ which side is at the bottom
const flipped = () => S.flip;
function flipBoard() {
  S.flip = !S.flip;
  if (S.tab === "pos") renderBoard(); else update();
}

// ------------------------------------------------------------------ board input: click-click or drag & drop
function boardMode() {
  if (S.tab === "pos") return S.pos.edit ? "edit" : "pos";
  if (S.train) return S.train.solved || S.train.revealed ? null : "train";
  if (S.res) return "review";
  return null;
}
function getSel() { return S.tab === "pos" ? S.pos.sel : S.train ? S.train.sel : S.revSel; }
function setSel(sq) {
  if (S.tab === "pos") S.pos.sel = sq;
  else if (S.train) { S.train.sel = sq; if (sq) S.train.wrong = null; }
  else S.revSel = sq;
}
function canPick(sq) {
  const mode = boardMode(), { b, turn } = parseFen(view().fen), p = b[sq];
  if (!mode || !p) return false;
  if (mode === "edit") return true;
  if (mode === "train") return p[0] === S.res.moves[S.train.ply - 1].color;
  if (mode === "pos" && S.pos.vs.on && (turn !== S.pos.vs.me || S.pos.thinking)) return false;
  return p[0] === turn;
}
function tryMove(from, to) {
  const mode = boardMode();
  setSel(null);
  if (mode === "edit") {
    const P = S.pos, b = posBoard();
    if (to) b[to] = b[from];
    delete b[from];                       // dropped off the board -> removed
    P.unsure = (P.unsure || []).filter(u => u.sq !== from && u.sq !== to);
    P.fen = boardToFen(b, posTurn());
    renderBoard();
    fenEdited();
    return;
  }
  if (!to || to === from) { renderBoard(); return; }
  const p = parseFen(view().fen).b[from], play = { pos: playPos, train: trainMove, review: reviewMove }[mode];
  if (!play) return;
  const last = p && p[1] === "P" && from[1] === (p[0] === "w" ? "7" : "2") && to[1] === (p[0] === "w" ? "8" : "1") && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) < 2;
  if (!last) return play(from + to);
  renderBoard();
  askPromo(from, to).then(k => { if (k && boardMode() === mode) play(from + to + k); });
}
async function reviewMove(uci) { // a move on the review board opens that line in the Position tab
  const v = view();
  try {
    const r = await api("/api/move", { fen: v.fen, uci });
    Object.assign(S.pos, {
      fen: r.fen, last: r.uci, hist: [{ fen: v.fen, last: v.last || null }], an: null, sel: null, edit: false,
      recog: null, img: null, msg: "", unsure: [], game: { ply: S.ply }, thinking: false,
    });
    S.pos.vs.on = false;
    switchTab("pos");
    analysePos();
  } catch (e) { renderBoard(); }
}
function sqAt(x, y) {
  const el = document.elementFromPoint(x, y), sq = el && el.closest && el.closest("#board .sq");
  return sq ? sq.dataset.sq : null;
}
// Touch: a sideways swipe over the board or the comment steps through the moves. On the review board a piece is
// dragged after holding it for a moment, so that the swipe can start on a piece too; up and down scrolls the page.
const HOLD_MS = 180;
function initSwipe() {
  let s = null;
  const inside = e => e.target.closest(".boardcol .bwrap, .boardcol .player, #cmt");
  const canSwipe = () => S.tab === "review" && S.res && !S.train;
  document.addEventListener("pointerdown", e => {
    s = e.pointerType === "touch" && e.isPrimary && inside(e) && canSwipe() ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
  }, true);
  document.addEventListener("pointerup", e => {
    if (!s || S.drag) { s = null; return; }
    const dx = e.clientX - s.x, dy = e.clientY - s.y, quick = e.timeStamp - s.t < 700;
    s = null;
    if (quick && Math.abs(dx) > 35 && Math.abs(dx) > 1.5 * Math.abs(dy)) { setSel(null); navStep(dx < 0 ? 1 : -1); }
  });
  document.addEventListener("pointercancel", () => { s = null; });
}
function initBoardInput() {
  const board = $("#board");
  let hold = null; // a finger on a piece of the review board, not held long enough yet
  const drop = () => { if (hold) { clearTimeout(hold.timer); hold = null; } };
  board.addEventListener("touchmove", e => { if (S.drag && e.cancelable) e.preventDefault(); }, { passive: false }); // a held piece is dragged, the page stays
  board.addEventListener("contextmenu", e => { if (S.drag) e.preventDefault(); });
  document.addEventListener("pointermove", e => { if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 8) drop(); });
  document.addEventListener("pointerup", () => { // a tap: click-click
    if (!hold) return;
    const { sq } = hold, wasSel = getSel() === sq;
    drop(); setSel(wasSel ? null : sq); renderBoard();
  });
  document.addEventListener("pointercancel", drop);
  board.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    const el = e.target.closest(".sq");
    const mode = boardMode();
    if (!el || !mode) return;
    if (mode === "review" && e.pointerType === "touch" && canPick(el.dataset.sq)) {
      const sq = el.dataset.sq, x = e.clientX, y = e.clientY;
      drop();
      hold = { sq, x, y, timer: setTimeout(() => { hold = null; const wasSel = getSel() === sq; setSel(sq); renderBoard(); S.drag = { from: sq, x, y, moved: false, wasSel }; }, HOLD_MS) };
      return;
    }
    e.preventDefault();
    if (S.tab === "pos") document.activeElement.blur(); // preventDefault keeps the focus on the panel: a FEN left unfinished there is given up
    const sq = el.dataset.sq, sel = getSel();
    if (mode === "edit") {
      if (canPick(sq)) S.drag = { from: sq, x: e.clientX, y: e.clientY, moved: false, edit: true };
      else posClick(sq);
      return;
    }
    if (sel && sel !== sq && !canPick(sq)) { tryMove(sel, sq); return; }   // second click of click-click
    if (canPick(sq)) {
      const wasSel = sel === sq;
      setSel(sq);
      renderBoard();
      S.drag = { from: sq, x: e.clientX, y: e.clientY, moved: false, wasSel };
    } else if (sel) { setSel(null); renderBoard(); }
  });
  document.addEventListener("pointermove", e => {
    const d = S.drag;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    if (!d.moved) {
      d.moved = true;
      const size = board.clientWidth / 8, p = parseFen(view().fen).b[d.from];
      d.ghost = document.createElement("div");
      d.ghost.className = "pc ghost " + p;
      d.ghost.style.width = d.ghost.style.height = size + "px";
      document.body.appendChild(d.ghost);
      const src = board.querySelector(`.sq[data-sq="${d.from}"] .pc`); if (src) src.classList.add("lift");
    }
    const s = d.ghost.offsetWidth / 2;
    d.ghost.style.transform = `translate(${e.clientX - s}px, ${e.clientY - s}px)`;
  });
  const end = e => {
    const d = S.drag;
    if (!d) return;
    S.drag = null;
    if (d.ghost) d.ghost.remove();
    const to = d.moved ? sqAt(e.clientX, e.clientY) : d.from;
    if (d.edit) {
      if (!d.moved) posClick(d.from);           // plain click in the editor: palette behaviour
      else if (to !== d.from) tryMove(d.from, to);
      else renderBoard();
      return;
    }
    if (d.moved && to && to !== d.from) tryMove(d.from, to);
    else if (!d.moved && d.wasSel) { setSel(null); renderBoard(); }  // click on the selected piece again: deselect
    else renderBoard();
  };
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
}

// ------------------------------------------------------------------ stats tab
// The numbers come from web/stats.js behind /api/stats.
async function renderStats() {
  const el = $("#tab-stats"), req = S.statsReq = (S.statsReq || 0) + 1;
  let D;
  try { D = await api("/api/stats?user=" + encodeURIComponent(nicks().join())); } catch (e) { return; }
  if (req !== S.statsReq) return;
  const G = D.games;
  if (!G.length) { el.innerHTML = `<p class="muted">${S.user ? esc(t("statsNone", S.user)) : t("statsEmpty")}</p>`; return; }
  const avg = xs => { xs = xs.filter(x => x != null); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; };
  const f1 = x => x == null ? "–" : x.toFixed(1), pct = x => x == null ? "–" : Math.round(x * 100) + "%";
  const phaseAcc = PHASES.map(p => [p, avg(G.map(g => g.phases[p]))]);
  const worstPh = phaseAcc.filter(x => x[1] != null).sort((a, b) => a[1] - b[1])[0];
  const ops = {};
  for (const g of G) {
    const k = (g.opening ? g.opening[1].split(":")[0] : t("unknownOp")) + (g.c === "w" ? t("asW") : t("asB"));
    (ops[k] = ops[k] || []).push(g);
  }
  const cells = r => `<td class="r">${r.n}</td><td class="r">${pct(r.score)}</td><td class="r">${f1(r.acc)}</td><td class="r">${f1(r.errs)}</td>`;
  const head = name => `<tr><th>${name}</th><th class="r">${t("thGames")}</th><th class="r">${t("thScore")}</th><th class="r">${t("thAcc")}</th><th class="r">${t("thErr")}</th></tr>`;
  const opRows = Object.entries(ops).sort((a, b) => b[1].length - a[1].length).slice(0, 15).map(([k, gs]) =>
    `<tr><td>${esc(k)}</td>${cells({ n: gs.length, score: avg(gs.map(g => g.score)), acc: avg(gs.map(g => g.acc)), errs: avg(gs.map(g => g.errs)) })}</tr>`).join("");
  const T = D.time;
  el.innerHTML = `
    <div class="kpis">
      <div class="kpi"><span class="muted small">${t("kGames")}</span><b>${D.all.n}</b></div>
      <div class="kpi"><span class="muted small">${t("kAcc")}</span><b>${f1(D.all.acc)}</b></div>
      <div class="kpi"><span class="muted small">${t("kScore")}</span><b>${pct(D.all.score)}</b></div>
    </div>
    ${D.trend.length >= 3 ? `<h4>${t("progress")}</h4><div class="trend" id="trend"></div>
      <div class="legend small muted"><span><i class="dot"></i>${t("trendDot")}</span>${D.trend.length >= 5 ? `<span><i class="ln2"></i>${t("trendLine")}</span>` : ""}</div>` : ""}
    <h4>${t("byColor")}</h4>
    <table class="agg">${head(t("thColor"))}${D.byColor.map(r => `<tr><td>${r.k === "w" ? "⚪ " + t("white") : "⚫ " + t("black")}</td>${cells(r)}</tr>`).join("")}</table>
    <h4>${t("byTc")}</h4>
    <table class="agg">${head(t("thTc"))}${D.byTc.map(r => `<tr><td>${t("tcName")[r.k]}</td>${cells(r)}</tr>`).join("")}</table>
    ${T ? `<h4>${t("timeTitle")}</h4>
    <table class="agg"><tr><th>${t("thPhase")}</th><th class="r">${t("thSec")}</th></tr>${PHASES.map(p => `<tr><td>${phaseName(p)}</td><td class="r">${f1(T.ph[p])}</td></tr>`).join("")}
      <tr><td><b>${t("timeAll")}</b></td><td class="r"><b>${f1(T.avg)}</b></td></tr></table>
    ${T.big ? `<p class="small">${t("timeErrs", T.big, T.hasty, T.low)}</p>` : ""}${T.flagged ? `<p class="small">${t("timeFlag", T.flagged)}</p>` : ""}` : ""}
    <h4>${t("perGame")}</h4>
    <table class="agg">${ERR.map(k => `<tr><td>${icon(k)} ${clsName(k)}</td><td class="r">${f1(avg(G.map(g => g.counts[k])))}</td></tr>`).join("")}</table>
    <h4>${t("byPhase")}</h4>
    <table class="agg">${phaseAcc.map(([p, x]) => `<tr><td>${phaseName(p)}</td><td class="r">${f1(x)}</td></tr>`).join("")}</table>
    ${worstPh ? `<p class="small">${t("weakest", phaseName(worstPh[0]))}</p>` : ""}
    <h4>${t("openings")}</h4>
    <table class="agg">${head(t("thOpening"))}${opRows}</table>`;
  S.trend = D.trend;
  drawTrend();
}
const TREND_MAX = 100; // the last so many games
function drawTrend() { // accuracy game by game, and the average of the last five
  const el = $("#trend");
  if (!el || !S.trend) return;
  const P = S.trend.slice(-TREND_MAX), W = el.clientWidth || 380, H = 170, L = 28, R = 10, T0 = 8, B = 20;
  const lo = Math.min(90, Math.floor(Math.min(...P.map(g => g.acc)) / 10) * 10), n = P.length;
  const x = i => L + (n > 1 ? i / (n - 1) : .5) * (W - L - R), y = v => T0 + (100 - v) / (100 - lo) * (H - T0 - B);
  const step = 100 - lo > 50 ? 20 : 10, day = g => new Date(g.when).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" });
  let s = "";
  for (let v = 100; v >= lo; v -= step) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#45413c"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  s += `<text x="${L}" y="${H - 4}">${day(P[0])}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${day(P[n - 1])}</text>`;
  s += P.map((g, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(g.acc).toFixed(1)}" r="${n > 50 ? 3 : 4}" fill="#8f8b85" stroke="#302e2b" stroke-width="1.5"/>`).join("");
  const line = P.map((g, i) => g.avg == null ? null : `${x(i).toFixed(1)},${y(g.avg).toFixed(1)}`).filter(Boolean);
  if (line.length > 1) s += `<polyline points="${line.join(" ")}" fill="none" stroke="#81b64c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(t("progress"))}">${s}<line id="trX" y1="${T0}" y2="${H - B}" stroke="#a29e98" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const tip = el.querySelector(".tip"), cross = el.querySelector("#trX");
  const show = e => {
    const r = el.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left - L) / (W - L - R) * (n - 1)))), g = P[i];
    cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
    tip.innerHTML = `<b>${g.acc.toFixed(1)}%</b> · ${g.score === 1 ? t("win") : g.score === 0 ? t("loss") : g.score === .5 ? t("draw") : "–"}<br>${esc(g.opp)} · ${new Date(g.when).toLocaleDateString("ru-RU")}${g.avg != null ? `<br>${t("trendLine")}: ${g.avg.toFixed(1)}%` : ""}`;
    tip.hidden = false;
    tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x(i) - tip.offsetWidth / 2)) + "px";
  };
  el.onpointermove = show; el.onpointerdown = show;
  el.onpointerleave = () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); };
}

// ------------------------------------------------------------------ nav
function update() {
  S.revSel = null;
  if (S.line && (S.train || S.line.ply !== S.ply)) S.line = null;
  renderBoard();
  renderComment();
  if ($("#graph")) renderGraph();
  $("#tab-review").classList.toggle("train", !!S.train);
  document.querySelectorAll("#moves .mv").forEach(n => n.classList.toggle("cur", +n.dataset.ply === S.ply && !S.train));
}
function go(p) {
  if (!S.res) return;
  S.train = null;
  S.line = null;
  S.ply = Math.max(0, Math.min(S.res.moves.length, p));
  update();
}
function navStep(dir) { // ◀ ▶ and ← →: inside a shown line, else through the game
  if (S.line) lineStep(dir); else go(S.ply + dir);
}
function switchTab(tab) {
  if (tab !== S.tab) wayTo(tab);
  showTab(tab);
}
function showTab(tab, top) { // top: how far down the page to start (Back returns to the same place)
  const was = S.tab;
  if (was !== tab) tops[was] = scrollY;
  if (tab === "pos" && was !== "pos") resumeVs();
  S.tab = tab;
  document.body.dataset.tab = tab;
  boardShown();
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("on", b.id === "tab-" + tab));
  if (tab === "stats") renderStats();
  if (tab === "review" && $("#graph")) renderGraph(); // it has no width while hidden
  if (was !== tab && matchMedia("(max-width:900px)").matches) scrollTo(0, top || 0);
  if (tab === "pos") renderPos();
  if (tab === "pos" || was === "pos") renderBoard(); // the Position tab has its own board
  if (tab === "pos" && !S.pos.an && !S.pos.busy && !S.pos.edit) analysePos();
}

// ------------------------------------------------------------------ the Back button
// Sections opened one from another are steps of the browser's history, each section at most once: Back (a button on
// every phone) returns to the section before and leaves the site only from the one it was opened with. A step holds the
// whole way to it, so after a reload it is still known which steps are behind.
const stepWay = () => (history.state && history.state.way) || null;
let way = stepWay() || [], moving = false, touched = false;
const tops = {}; // section -> how far down its page was when it was left
function wayTo(tab) { // a section opens, and not because of Back
  const i = way.indexOf(tab); // before the first touch the page is only choosing where to start: no new step
  way = i < 0 ? [...(touched ? way : way.slice(0, -1)), tab] : way.slice(0, i + 1);
  syncWay();
}
function syncWay() { // the steps of the browser follow `way`
  if (moving) return; // the popstate of the move under way calls again
  const at = stepWay(), n = at ? at.length : 0;
  try {
    if (n > way.length) { moving = true; history.go(way.length - n); return; }
    if (!n || n === way.length) history.replaceState({ way }, "");
    else for (let k = n + 1; k <= way.length; k++) history.pushState({ way: way.slice(0, k) }, "");
  } catch (e) { } // Safari allows only so many steps in a short time
}
function initBack() {
  try { history.scrollRestoration = "manual"; } catch (e) { }
  for (const ev of ["pointerdown", "keydown", "click"]) window.addEventListener(ev, () => { touched = true; }, { capture: true, once: true });
  window.addEventListener("popstate", () => {
    if (moving) { moving = false; return syncWay(); }
    const at = stepWay();
    if (!at) return; // a link to a game was put into the address: openShared
    const tab = at[at.length - 1];
    if (tab === S.tab || (tab === "review" && !S.res && !S.busy)) { // nothing to see there
      if (at.length < way.length) history.back(); else syncWay();
      return;
    }
    way = at;
    showTab(tab, tops[tab]);
  });
}

// ------------------------------------------------------------------ position tab
const posBoard = () => parseFen(S.pos.fen).b;
const posTurn = () => S.pos.fen.split(" ")[1];
function boardToFen(b, turn) {
  const rows = [];
  for (let r = 8; r >= 1; r--) {
    let s = "", e = 0;
    for (let f = 0; f < 8; f++) {
      const p = b["abcdefgh"[f] + r];
      if (!p) { e++; continue; }
      if (e) { s += e; e = 0; }
      s += p[0] === "w" ? p[1] : p[1].toLowerCase();
    }
    rows.push(s + (e || ""));
  }
  let c = "";
  if (b.e1 === "wK") { if (b.h1 === "wR") c += "K"; if (b.a1 === "wR") c += "Q"; }
  if (b.e8 === "bK") { if (b.h8 === "bR") c += "k"; if (b.a8 === "bR") c += "q"; }
  return `${rows.join("/")} ${turn} ${c || "-"} - 0 1`;
}

function openPosition(fen, last, game) {
  Object.assign(S.pos, { fen, last: last || null, hist: [], an: null, sel: null, edit: false, recog: null, img: null, msg: "", unsure: [], game: game || null, thinking: false });
  S.pos.vs.on = false;
  switchTab("pos");
  analysePos();
}

async function analysePos() {
  const P = S.pos, id = ++P.req;
  // Against the computer a full analysis is for the player's hints, on the player's turn. The computer moves only after
  // this one, and depth 12 (0.1 s as a rule) takes seconds in a few positions: a second is the most it may wait.
  const quick = P.vs.on && (!P.vs.show || posTurn() !== P.vs.me);
  P.busy = true;
  renderPos(); renderBoard();
  try {
    const a = await api("/api/position", quick ? { fen: P.fen, depth: 12, maxTime: 1 } : { fen: P.fen, depth: 18 });
    if (id !== P.req) return;
    P.an = a;
    if (!a.errors.length) P.fen = a.fen;
    if (P.vs.on && a.over) P.vs.endFen = a.fen; // a game that is over is not brought back (resumeVs)
  } catch (e) {
    if (id !== P.req) return;
    P.an = { errors: [], lines: [], legal: [], err: e.message };
  }
  P.busy = false;
  renderPos(); renderBoard();
  maybeEngineMove();
}

async function maybeEngineMove() {
  const P = S.pos, a = P.an;
  if (!P.vs.on || P.edit || P.thinking || !a || a.err || a.errors.length || a.over || a.fen !== P.fen) return;
  if (posTurn() === P.vs.me) return;
  const id = P.req, mine = P.thinking = {}; // an object of its own: a late answer for a game that was stopped is told apart
  renderPos();
  try {
    const [r] = await Promise.all([api("/api/engine_move", { fen: P.fen, level: P.vs.level }), new Promise(res => setTimeout(res, 350))]);
    if (P.thinking !== mine) return;
    P.thinking = false;
    if (id === P.req && P.vs.on && posTurn() !== P.vs.me) await playPos(r.uci);
    else { renderPos(); maybeEngineMove(); } // the position was analysed anew meanwhile (the hints were turned on)
  } catch (e) { if (P.thinking === mine) { P.thinking = false; renderPos(); } }
}

// A game against the computer outlives the page: a phone reloads a page that was put aside, and the game used to be gone.
let vsKept = store.get("vsGame", null), vsStored = false;
function keepVs() { // from renderPos, which draws whatever changes in the game
  const P = S.pos, V = P.vs;
  if (V.on && P.edit) return; // the position is only half set up
  if (V.on) store.set("vsGame", { fen: P.fen, last: P.last, hist: P.hist, me: V.me, show: V.show, end: V.endFen });
  else if (vsStored) store.set("vsGame", null);
  vsStored = V.on;
}
function resumeVs() { // when the section is opened for the first time
  const g = vsKept, P = S.pos;
  vsKept = null;
  if (!g || P.req || P.game || P.img) return; // another position is on the board already
  if (g.end && g.end === g.fen && touched) return store.set("vsGame", null); // it was over: only a reload shows it again
  const pos = x => !!x && typeof x.fen === "string" && (x.last == null || typeof x.last === "string");
  if (!pos(g) || !Array.isArray(g.hist) || !g.hist.every(pos)) return;
  Object.assign(P, { fen: g.fen, last: g.last || null, hist: g.hist });
  Object.assign(P.vs, { on: true, me: g.me === "b" ? "b" : "w", show: !!g.show, endFen: g.end });
  S.flip = P.vs.me === "b";
}

function verdict(a) {
  const W = t("white"), B = t("black");
  if (a.over === "checkmate") return t("vMate0", a.turn === "w" ? B : W);
  if (a.over) return t("vDraw_" + a.over);
  const l = a.lines[0];
  if (!l) return "";
  if (l.mate != null) return t("vMate", l.mate > 0 ? W : B, Math.abs(l.mate));
  const side = l.cp > 0 ? W : B, x = Math.abs(l.cp);
  return x <= 40 ? t("vEqual") : x <= 120 ? t("vSlight", side) : x <= 300 ? t("vBetter", side) : t("vWinning", side);
}

function numberedPv(sans, fen) {
  const parts = fen.split(" ");
  let n = +parts[5] || 1, white = parts[1] === "w";
  return sans.map((s, i) => {
    const pre = white ? `${n}.` : (i === 0 ? `${n}…` : "");
    if (!white) n++;
    white = !white;
    return pre + s;
  }).join(" ");
}

function posEvalHtml() {
  const P = S.pos, a = P.an;
  if (P.edit) return `<p class="muted">${t("editing")}</p>`;
  if (!a) return P.busy ? `<p class="muted">${t("analysing")}</p>` : "";
  if (a.err) return `<div class="msg no">${esc(a.err)}</div>`;
  if (a.errors.length) return `<div class="msg no">${a.errors.map(e => esc(I18N[LANG].posErr[e] || e)).join("<br>")}</div>`;
  if (P.vs.on && a.over) {
    const winner = a.over === "checkmate" ? (a.turn === "w" ? "b" : "w") : null;
    const txt = !winner ? t("vsDraw") : winner === P.vs.me ? t("vsWin") : t("vsLose");
    return `<div class="msg ${winner === P.vs.me ? "ok" : "no"}">${txt}</div><h3 class="verdict">${esc(verdict(a))}</h3>`;
  }
  if (P.vs.on && !P.vs.show) return `<p class="small muted">${t("vsHidden")}</p>`;
  let h = `<h3 class="verdict">${esc(verdict(a))}<span class="ev">${esc(a.eval)}</span></h3>`;
  if (!a.over) h += `<div class="winbar"><div style="width:${a.white_win}%"></div></div><p class="small muted">${t("winSplit", Math.round(a.white_win), 100 - Math.round(a.white_win))}</p>`;
  if (a.lines.length) {
    h += `<h4>${t("topMoves")}${P.busy ? " · " + t("analysing") : ""}</h4>`;
    h += a.lines.map((l, i) => `<div class="line" data-i="${i}"><span class="lnum" style="background:${ARROW_COL[i]}">${i + 1}</span><b>${esc(l.san)}</b><span class="ev">${esc(l.eval)}</span><div class="pv">${esc(numberedPv(l.pv_san, a.fen))}</div></div>`).join("");
  }
  return h;
}

let posHtml = ""; // the panel as it was last built, without the parts that follow the engine
function fenEdited() { // a piece was put or taken off in the editor: only the FEN on the panel is new
  const f = $("#pFen");
  if (f) f.value = f.defaultValue = S.pos.fen;
  posHtml = "";
}
function renderPos() {
  const el = $("#tab-pos");
  if (!el) return;
  const P = S.pos, turn = posTurn();
  keepVs();
  let h = P.game && S.res ? `<div class="row" style="margin-bottom:10px"><button id="backGame">${t("backToGame", Math.ceil(P.game.ply / 2) || 1)}</button></div>` : "";
  h += `<div class="drop" id="drop">${t("dropHint")}<div style="margin-top:8px"><button id="pickImg">${t("pickImg")}</button></div><input type="file" id="imgFile" accept="image/*" hidden></div>`;
  const fresh = P.recog && !P.recog.learned && !P.hist.length;
  const uns = fresh ? (P.unsure || []) : [];
  if (P.img) h += `<div class="card recog"><img src="${P.img}" class="thumb" alt=""><div>${esc(P.msg)}
    ${uns.length ? `<p class="small" style="color:#ffb27a;margin:6px 0 4px">${t("recogUnsure", uns.length)}</p><div class="row">${uns.map((u, i) =>
      `<button class="chip" data-u="${i}">${u.sq}: <span class="mini pc ${u.piece}"></span>→<span class="mini pc ${u.alt}"></span></button>`).join("")}</div>` : ""}
    ${fresh ? `<div class="row" style="margin-top:6px"><button id="rcOk">${t("recogConfirm")}</button><button id="rcRot">${t("recogRotate")}</button></div>` : ""}</div></div>`;
  const V = P.vs;
  h += `<div class="card vs"><div class="row"><button id="vsToggle" class="${V.on ? "" : "primary"}">${V.on ? t("vsStop") : t("vsStart")}</button>
      ${V.on ? `<select id="vsMe"><option value="w" ${V.me === "w" ? "selected" : ""}>${t("vsMeW")}</option><option value="b" ${V.me === "b" ? "selected" : ""}>${t("vsMeB")}</option></select>
      <select id="vsLevel">${t("vsLevels").map((l, i) => `<option value="${i}" ${V.level === i ? "selected" : ""}>${l}</option>`).join("")}</select>
      <button id="vsNew">${t("vsNew")}</button>` : ""}</div>
      ${V.on ? `<div class="row" style="margin-top:6px"><label class="small"><input type="checkbox" id="vsShow" ${V.show ? "checked" : ""}> ${t("vsShow")}</label>
        <span class="small" id="vsSay" style="margin-left:auto"></span></div>`
      : `<p class="small muted" style="margin:6px 0 0">${t("vsIntro")}</p>`}</div>`;
  h += `<div class="card"><div class="row">
      <button id="pEdit" class="${P.edit ? "primary" : ""}">${P.edit ? t("done") : t("edit")}</button>
      <button id="pUndo" ${P.hist.length && !P.edit ? "" : "disabled"}>${t("undo")}</button>
      <select id="pTurn"><option value="w" ${turn === "w" ? "selected" : ""}>${t("wToMove")}</option><option value="b" ${turn === "b" ? "selected" : ""}>${t("bToMove")}</option></select>
      <button id="pFlip" title="${esc(t("tFlip"))}">⇅</button></div>`;
  if (P.edit) {
    h += `<div class="palette">${["wK", "wQ", "wR", "wB", "wN", "wP", "x", "bK", "bQ", "bR", "bB", "bN", "bP"].map(p =>
      `<div class="pp ${P.piece === p ? "on" : ""}" data-p="${p}">${p === "x" ? "✕" : `<div class="pc ${p}"></div>`}</div>`).join("")}</div>
      <div class="row"><button id="pStart">${t("startPos")}</button><button id="pClear">${t("clear")}</button></div>
      <p class="small muted">${t("editHint")}</p>`;
  } else h += `<p class="small muted">${t("playHint")}</p>`;
  h += `<div class="row"><input id="pFen" value="${esc(P.fen)}" spellcheck="false" enterkeyhint="go" style="flex:1;min-width:0;font-family:Consolas,monospace;font-size:12px"><button id="pFenGo">${t("apply")}</button></div></div>
    <div class="card" id="pEval"></div>`;
  // Only the engine has news: the panel stays as it is, with the FEN being typed, the list being open, the button being pressed.
  if (h === posHtml) return posFollow();
  const old = $("#pFen"), typed = old && old === document.activeElement && old.value !== old.defaultValue && [old.value, old.selectionStart, old.selectionEnd];
  el.innerHTML = posHtml = h;
  if (typed) { // the computer moved while a FEN was being typed
    const f = $("#pFen");
    f.value = typed[0];
    f.focus({ preventScroll: true });
    f.setSelectionRange(typed[1], typed[2]);
  }
  posFollow();

  const bg = $("#backGame");
  if (bg) bg.onclick = () => { S.ply = P.game.ply; P.game = null; switchTab("review"); update(); };
  const file = $("#imgFile");
  $("#pickImg").onclick = () => file.click();
  file.onchange = () => { if (file.files[0]) loadImageFile(file.files[0]); };
  const drop = $("#drop");
  drop.ondragover = e => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) loadImageFile(f); };
  const ok = $("#rcOk"); if (ok) ok.onclick = () => learnFromRecog();
  el.querySelectorAll(".chip").forEach(n => n.onclick = () => {
    const u = P.unsure[+n.dataset.u], b = posBoard();
    b[u.sq] = u.alt;
    P.unsure = P.unsure.filter(x => x !== u);
    P.fen = boardToFen(b, posTurn());
    analysePos();
  });
  const rot = $("#rcRot"); if (rot) rot.onclick = rotateRecog;
  $("#pEdit").onclick = () => {
    P.edit = !P.edit; P.sel = null;
    if (!P.edit) { if (P.recog && !P.recog.learned && !P.hist.length) learnFromRecog(); analysePos(); }
    else { P.an = null; renderPos(); renderBoard(); }
  };
  $("#pUndo").onclick = undoPos;
  $("#vsToggle").onclick = () => {
    V.on = !V.on; V.show = false; P.thinking = false; P.edit = false; P.sel = null;
    if (V.on) { V.me = posTurn(); S.flip = V.me === "b"; }
    P.req++;
    analysePos();
  };
  const vsMe = $("#vsMe"); if (vsMe) vsMe.onchange = () => { V.me = vsMe.value; S.flip = V.me === "b"; renderPos(); renderBoard(); maybeEngineMove(); };
  const vsLv = $("#vsLevel"); if (vsLv) vsLv.onchange = () => { V.level = +vsLv.value; store.set("vsLevel", V.level); };
  const vsSh = $("#vsShow"); if (vsSh) vsSh.onchange = () => { V.show = vsSh.checked; renderPos(); renderBoard(); if (V.show) analysePos(); };
  const vsNw = $("#vsNew"); if (vsNw) vsNw.onclick = () => { P.req++; P.thinking = false; Object.assign(P, { fen: START_FEN, hist: [], last: null, an: null, sel: null }); analysePos(); };
  $("#pTurn").onchange = () => { const b = posBoard(); P.fen = boardToFen(b, $("#pTurn").value); P.hist = []; P.last = null; if (!P.edit) analysePos(); else { renderPos(); renderBoard(); } };
  $("#pFlip").onclick = () => { S.flip = !S.flip; renderBoard(); };
  $("#pFenGo").onclick = () => { const i = $("#pFen"), f = i.value.trim(); i.blur(); if (f) { P.fen = f.split(" ").length >= 2 ? f : f + " w - - 0 1"; P.hist = []; P.last = null; P.edit = false; analysePos(); } };
  $("#pFen").onkeydown = e => { if (e.key === "Enter") $("#pFenGo").click(); };
  el.querySelectorAll(".pp").forEach(n => n.onclick = () => { P.piece = n.dataset.p; renderPos(); });
  const st = $("#pStart"); if (st) st.onclick = () => { P.fen = START_FEN; P.last = null; renderPos(); renderBoard(); };
  const cl = $("#pClear"); if (cl) cl.onclick = () => { P.fen = "8/8/8/8/8/8/8/8 w - - 0 1"; P.last = null; renderPos(); renderBoard(); };
}
function posFollow() { // the parts of the panel that follow the engine
  const P = S.pos, say = $("#vsSay"), ev = $("#pEval");
  if (say) {
    say.textContent = P.an && P.an.over ? "" : P.thinking ? t("vsThinking") : posTurn() === P.vs.me ? t("vsYour") : "";
    say.style.color = P.thinking ? "var(--muted)" : "var(--accent)";
  }
  ev.innerHTML = posEvalHtml();
  ev.querySelectorAll(".line").forEach(n => n.onclick = () => { const l = P.an.lines[+n.dataset.i]; if (l && l.uci) playPos(l.uci); });
}

function posClick(sq) {
  const P = S.pos, b = posBoard();
  if (P.edit) {
    if (P.piece === "x" || b[sq] === P.piece) delete b[sq]; else b[sq] = P.piece;
    P.unsure = (P.unsure || []).filter(u => u.sq !== sq);
    P.fen = boardToFen(b, posTurn());
    renderBoard();
    fenEdited();
  }
}

async function playPos(uci) {
  const P = S.pos;
  try {
    const r = await api("/api/move", { fen: P.fen, uci });
    P.hist.push({ fen: P.fen, last: P.last });
    P.fen = r.fen; P.last = r.uci; P.an = null;
    analysePos();
  } catch (e) { renderBoard(); const ev = $("#pEval"); if (ev) ev.insertAdjacentHTML("afterbegin", `<div class="msg no">${t("illegal")}</div>`); }
}
function undoPos() {
  const P = S.pos;
  if (P.thinking) return;
  let h = P.hist.pop();
  if (!h) return;
  if (P.vs.on && h.fen.split(" ")[1] !== P.vs.me && P.hist.length) h = P.hist.pop();  // skip back over the computer's move
  P.fen = h.fen; P.last = h.last; P.an = null; P.sel = null;
  analysePos();
}

async function loadImageFile(file) {
  if (!file || !/^image\//.test(file.type)) return;
  const url = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(file); });
  return recognizeUrl(url);
}
async function recognizeUrl(url) {
  const P = S.pos;
  P.img = url;
  switchTab("pos");
  Object.assign(P, { img: url, msg: t("recogBusy"), recog: null, hist: [], last: null, sel: null, an: null, game: null, thinking: false });
  P.vs.on = false;
  renderPos();
  let r;
  try {
    const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    r = await RECOG.recognize(img);
  } catch (e) { r = { ok: false }; }
  if (!r.ok) { P.msg = t("recogFail"); P.edit = true; renderPos(); renderBoard(); return; }
  const b = {};
  r.cells.forEach(c => { if (c.piece) b[c.sq] = c.piece; });
  P.recog = { ...r, learned: false };
  P.unsure = r.cells.filter(c => c.unsure && c.alt).map(c => ({ sq: c.sq, piece: c.piece, alt: c.piece[0] + c.alt }));
  S.flip = r.flipped;
  P.fen = boardToFen(b, r.toMove);
  P.msg = t("recogOk", Object.keys(b).length);
  P.edit = false;
  analysePos();
}
function rotateRecog() {
  const P = S.pos, r = P.recog;
  if (!r) return;
  const rot = sq => "abcdefgh"[7 - "abcdefgh".indexOf(sq[0])] + (9 - +sq[1]);
  r.cells.forEach(c => { c.sq = rot(c.sq); });
  r.flipped = !r.flipped;
  S.flip = r.flipped;
  const b = {}, old = posBoard();
  for (const sq in old) b[rot(sq)] = old[sq];
  P.fen = boardToFen(b, posTurn());
  analysePos();
}
async function learnFromRecog() {
  const P = S.pos, r = P.recog;
  if (!r || r.learned || P.hist.length) return;
  r.learned = true;
  if (r.known) return renderPos(); // the shapes of this piece set are in data/shapes.json already
  const b = posBoard();
  const tpl = r.cells.filter(c => c.feat && c.feat.n > 0.04 && b[c.sq]).map(c => RECOG.exportTemplate(c.feat, b[c.sq]));
  try {
    await api("/api/templates", { templates: tpl });
    RECOG.setLearned((await api("/api/templates")).templates);
    P.msg = t("learnedMsg", tpl.length);
  } catch (e) { }
  renderPos();
}

function setLang(l) {
  LANG = I18N[l] ? l : "uz";
  store.set("lang", LANG);
  $("#lang").value = LANG;
  applyStatic();
  renderGames();
  renderPgns();
  if (statusNow) status(...statusNow);
  if (pgnNow) pgnSay(...pgnNow);
  if (S.res) renderReview(); // the progress card follows on its next tick
  if (S.pos.recog && S.pos.msg) S.pos.msg = S.pos.recog.learned ? S.pos.msg : t("recogOk", Object.keys(posBoard()).length);
  renderPos();
  renderStats();
  renderPlayers();
}

// ------------------------------------------------------------------ install on the phone / computer, work offline
let installEv = null;
function initInstall() {
  const b = $("#install"), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEv = e; b.hidden = false; });
  window.addEventListener("appinstalled", () => { b.hidden = true; });
  if (ios && !standalone) b.hidden = false; // Safari has no install prompt: it is told how
  b.onclick = async () => {
    if (!installEv) { toast(t("installIos")); return; }
    const e = installEv; installEv = null; b.hidden = true;
    e.prompt();
  };
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { }); // sw.js: opens without a connection
}

function init() {
  const start = way[way.length - 1] === "pos" && vsKept ? "pos" : S.tab; // after a reload the game against the computer goes on
  initInstall();
  initBack();
  $("#tab-review").addEventListener("scroll", e => e.currentTarget.classList.toggle("scrolled", e.currentTarget.scrollTop > 2), { passive: true });
  S.user = store.get(userKey(), "");
  $("#user").value = S.user; $("#user").placeholder = siteName() + " username";
  $("#site").value = S.site;
  $("#site").onchange = () => setSite($("#site").value);
  document.body.dataset.tab = S.tab;
  $("#depth").value = String(S.depth);
  $("#lang").value = LANG;
  applyStatic();
  $("#lang").onchange = () => setLang($("#lang").value);
  $("#depth").onchange = () => store.set("depth", +$("#depth").value);
  $("#load").onclick = () => loadGames();
  $("#user").onkeydown = e => { if (e.key === "Enter") loadGames(); };
  $("#month").onchange = () => loadGames($("#month").value);
  $("#analyseAll").onclick = analyseAll;
  $("#pgnGo").onclick = openPgn;
  document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => switchTab(b.dataset.tab));
  $("#first").onclick = () => go(0);
  $("#prev").onclick = () => { if (S.tab === "pos") undoPos(); else navStep(-1); };
  $("#next").onclick = () => { if (S.tab === "pos") go(S.ply + 1); else navStep(1); };
  $("#last").onclick = () => go(S.res ? S.res.moves.length : 0);
  $("#flipb").onclick = flipBoard;
  initSwipe(); // before the board input: at the end of a touch it has to see whether a piece was being dragged
  initBoardInput();
  document.addEventListener("paste", e => {
    const it = [...((e.clipboardData && e.clipboardData.items) || [])].find(i => /^image\//.test(i.type));
    if (it) { e.preventDefault(); loadImageFile(it.getAsFile()); }
  });
  api("/api/templates").then(r => RECOG.setLearned(r.templates)).catch(() => { });
  renderPos();
  renderGames();
  renderPgns();
  document.addEventListener("keydown", e => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return; // browser shortcuts: Ctrl+F must not flip the board
    if (S.tab === "pos") {
      if (e.key === "ArrowLeft") { undoPos(); e.preventDefault(); }
      else if (e.key === "f" || e.key === "F") flipBoard();
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { navStep(e.key === "ArrowLeft" ? -1 : 1); e.preventDefault(); }
    else if (e.key === "Escape" && S.line) { S.line = null; update(); }
    else if (S.res && (e.key === "Home" || e.key === "End")) { go(e.key === "Home" ? 0 : S.res.moves.length); e.preventDefault(); } // else the page scrolls
    else if (e.key === "f" || e.key === "F") flipBoard();
  });
  window.addEventListener("resize", () => { renderGraph(); if (S.tab === "stats") drawTrend(); });
  renderBoard();
  wayTo(start);
  if (start !== S.tab) showTab(start);
  openShared();
  window.addEventListener("hashchange", openShared);
  if (S.user) loadGames();
}
init();
