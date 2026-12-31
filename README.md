# Shaxmat tahlili

Chess game review in the browser with no daily limit. Enter a chess.com or lichess nickname, or paste a PGN or the link of a lichess game: every move gets a grade, and a mistake is explained on the board.

**[Open the site](https://shaxmat-tahlili.pages.dev)** (Uzbek, Russian and English)

<img src="docs/rasm/tahlil.png" width="860" alt="Game review: the board, the evaluation bar, accuracy of both sides and a grade for every move">

## What it does

- **Review.** Accuracy and an estimated rating for both sides, ten move grades from brilliant to blunder. The game opens at once and the grades fill in while the engine works.
- **Why was it wrong?** The strongest answer to a mistake is drawn with a red arrow and explained in one sentence: a mate, a free piece, a losing exchange. The answer and the better line can both be stepped through.
- **Find it yourself.** The board stops before a mistake and waits for the right move.
- **Position from a picture.** A screenshot of a board becomes a position with the three best moves.
- **Statistics.** Progress, colour, time control, game phase and opening.
- **Sharing.** A short link that shows the board, the names and the result in Telegram.

<img src="docs/rasm/partiya.gif" width="760" alt="A game played move by move with the grade of each move and a point on the graph">

*The pictures show Paul Morphy's Opera Game of 1858.*

## How it works

There is no analysis server. Stockfish 19 (the lite WebAssembly build) runs in a pool of workers inside the page, so positions are analysed in parallel on the visitor's own device: up to six workers on a computer and four on a phone. Finished reviews are kept in IndexedDB.

| Part | What it is |
|---|---|
| `web/engine.js` | pool of single-threaded engines |
| `web/review.js` | grades, accuracy and the reason for each mistake |
| `web/recognize.js` | reads the board from a screenshot |
| `web/pgn.js` | reads a pasted text: several games at once, figurines, the link of a game |
| `functions/` | short links and the preview picture, on Cloudflare Pages Functions with D1 |
| `lib/card.js` | draws that preview picture without any library, within the 10 ms limit of the free plan |

## This repository and the site

The site runs this code plus a visit counter: which sections were opened, the nickname entered, country, city and device type. The counter is not in this repository, and neither are parts that are not released yet.

The shapes used to read a board from a picture are here for one piece set, cburnett. `tools/shapes.js` makes the other sets in a browser console.

## Run it

```bash
python serve_web.py        # http://127.0.0.1:8778
```

No build step and no dependencies to install.

## Tests

```bash
node tests/why_check.mjs      # reasons for mistakes, on hand-made positions
node tests/stats_check.mjs    # statistics
node tests/i18n_check.mjs     # all texts exist in three languages
node tests/pgn_check.mjs      # pasted games, tidy and untidy
node tests/recog_check.mjs    # boards read from pictures
node tests/share_check.mjs    # links to a game and the preview picture
```

## Licence

GPL-3.0, because the engine is GPL. Included work of others: Stockfish 19 (GPL-3.0), chess.js (BSD-2-Clause), cburnett pieces (CC BY-SA 3.0), lichess chess-openings (CC0), Droid Sans Fallback (Apache 2.0).
