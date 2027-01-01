# GamesApp

A collection of games that runs in your phone's browser and installs to your
home screen like a regular app. It works offline once loaded. No app store or
build step needed: it's plain HTML, CSS and JavaScript.

## Home, stats and settings

- **Home**: today's daily puzzles with streaks, games you haven't finished,
  then every game by category. ★ Yours has your favourites, then what you
  played last. Hold a game for favourites and stats.
- **Stats**: every game's record in one place.
- **Settings**: light or dark theme, high contrast, symbols as well as colours,
  sound (off to start with) and vibration.
- **Backup**: saves live only on your phone. Settings can save them all to one
  file and restore them, and a restore can be undone.

## Games

See [GAMES.md](GAMES.md) for the list of game ideas and the planned build order.

- **Bananagrams** (solo): build a connected crossword grid with every tile,
  peel to draw more, dump tiles you can't use, and call Bananas! when the
  bunch runs out. Quick (60 tiles) and Classic (144 tiles) modes, live
  highlighting of invalid words, best times, and auto-saved progress.
  Words are checked against the public-domain ENABLE word list.
- **Word of the Day**: guess the five-letter word in six tries. A new daily
  word for everyone (about 900 days of words) plus unlimited practice,
  streaks, guess stats and an emoji result you can share.
- **Spelling Hive**: make words from seven letters, always using the centre
  one. A new daily hive plus practice puzzles, ranks from Beginner to
  Queen Bee, pangrams, and ★ bonus words for real words off the list.
- **Solitaire** (Klondike): tap a card to send it to the best spot or drag
  whole runs, Draw 1 or Draw 3, hints, unlimited undo, restart the same
  deal, safe cards go up by themselves, one-tap auto-finish, and win records.
- **FreeCell**: all cards face up, four free cells, multi-card moves when
  there's room, safe cards go home by themselves. Uses the classic deal
  numbers, so you can replay or share a deal (#1 is the famous one).
- **Spider**: two decks in ten columns with 1, 2 or 4 suits. Same-suit runs
  move together, finished King-to-Ace runs clear away, five deals from the
  stock, hints, undo and win records per suit count.
- **Pyramid**: remove pairs adding to 13 (Kings alone) from uncovered cards
  and the deck, three passes through the deck, tap or drag pairs, hints
  and undo.
- **Golf**: play column cards one higher or lower onto the pile; low score
  wins. Kings and Aces connect by default (switch off for traditional rules). Streak counter, hints that light up playable cards, undo, best and
  average scores.
- **Blackjack**: you against the dealer with pretend chips: six-deck shoe,
  dealer stands on soft 17, blackjack pays 3 to 2, double, split. A
  strategy coach shows the textbook move and tracks how often you play it.
- **Crazy Eights**: match the top card's suit or number, eights are wild
  and choose the suit. Play 1 to 3 computer players, draw up to three when
  stuck, and score the cards left in other hands.
- **Sudoku**: endless generated puzzles with exactly one solution, in
  Easy, Medium, Hard and Expert. Notes that tidy themselves up, highlights
  for the selected row, column and number, mistake checking you can turn
  off, hints, undo and best times.
- **Connect Four**: play the computer (Easy, Medium or Hard; it looks up
  to 8 moves ahead) or a friend on the same phone. Falling-disc animation,
  the winning four light up, undo, a running scoreboard and players take
  turns going first.
- **Snake**: swipe to steer, eat apples to grow and speed up. Walls-on or
  no-walls mode, tap to pause, keeps your game if you switch apps, and best
  scores per mode.
- **Word Ladder**: change one letter at a time to climb from one word to
  another. A daily ladder plus practice (1,200 puzzles with 4- and 5-letter
  words), par scores, hints that suggest everyday words, streaks and a
  shareable result.
- **Falling Blocks**: a Tetris-style game. Tap to rotate, drag to move,
  flick down to drop and up to hold, or use the buttons (which repeat when
  held). Ghost piece, hold, three-piece preview, levels that speed up,
  pause and resume, and best score.
- **2048**: swipe to slide and merge tiles. Smooth animations, undo, best
  score, and arrow keys on a computer.
- **Minesweeper**: tap to dig, long-press (or Flag mode) to flag, tap a
  number to clear around it. Easy, Medium and Hard boards sized for a phone
  held upright; the first tap is always safe. Best times per level.
- **Mastermind**: crack a hidden colour code from the clues after each guess.
  Easy, Classic and Hard, a shape on every colour, and your fewest guesses
  per level.
- **Lights Out**: tap to flip a light and its neighbours until all are off.
  Every puzzle can be solved. Three levels with a par to aim for, undo,
  restart and best results.
- **Nonograms**: fill squares from the row and column numbers to reveal a
  picture. Small and big hand-drawn pictures plus random puzzles, none of
  which need guessing. Drag to paint, undo and best times.
- **Sliding Puzzle**: slide tiles into order on 3×3, 4×4 or 5×5, with plain
  numbers or your own photo. Every shuffle can be solved. Best moves and
  times per size.
- **Colour Flood**: turn the whole board one colour from the top-left corner.
  Three sizes, every board winnable within its move limit, and your fewest
  moves per size.
- **Five Dice**: thirteen turns of up to three rolls. Hold the dice you want,
  fill your scorecard and beat your best total.
- **Reversi**: trap the other colour to flip it, against three levels of
  computer or a friend on the same phone. Undo and auto-save.
- **Word Search**: swipe to find hidden words. Six themes, three sizes and best
  times.
- **Math Cages**: a number grid where each outlined cage must add, subtract,
  multiply or divide to its total. 4×4 to 6×6, one answer each, with notes,
  undo and best times.
- **Checkers**: against three levels of computer or a friend, with forced
  jumps, kings, undo and auto-save.
- **Dot Pipes**: drag to join matching dots without crossing, filling every
  square. Three sizes and best times.
- **Word Grid**: three minutes to swipe as many words as you can from a 4×4
  or 5×5 grid of letters, then see what you missed.
- **Hearts**: the trick-taking classic against three computer players, with
  passing, shooting the moon and auto-save.

## Put it on your phone

1. On GitHub, open **Settings → Pages**, set **Source** to *Deploy from a
   branch*, pick `main` and `/ (root)`, and save. After a minute the site is
   live at `https://<your-username>.github.io/GamesApp/`.
2. Open that link on your phone.
   - **iPhone (Safari):** tap Share → *Add to Home Screen*.
   - **Android (Chrome):** tap ⋮ → *Add to Home screen* / *Install app*.
3. Launch it from the home screen icon. It opens full screen and works offline.
   When a new version has downloaded, an **Update ready** bar offers to reload.

## Run locally

```sh
npm start          # serves the app at http://localhost:3000
npm test           # runs the game logic tests
```

To try it on your phone while developing, run the server and open
`http://<your-computer's-LAN-IP>:3000` on a phone on the same Wi-Fi.

## Project layout

```
index.html, home.js        Home screen
stats/, settings/          Stats page; settings and backup page
hub.css                    Styles for those three pages
manifest.webmanifest       Makes the site installable
sw.js                      Offline cache (bump VERSION when files change)
icons/                     App icons
games/bananagrams/
  logic.js                 Rules: tiles, words, peel, dump (no DOM)
  app.js                   Touch UI: drag & drop, zoom, timer, saving
  index.html, style.css
  words.txt                Dictionary
games/<each game>/
                           Same layout: logic.js (rules) + app.js (UI)
shared/games.js            The list of games: names, categories, and how to read
                           each one's progress and stats from its saves
shared/shell.js            Page start-up, menus, clock, daily tabs
shared/theme.js, .css      Theme, contrast and symbol settings; all colours
shared/feedback.js         Sound and vibration
shared/stats.js            Counts, streaks and undo rules
shared/backup.js           Backup and restore
shared/cards.js, *.css     Card drawing, dragging and tables
shared/keyboard.js         On-screen keyboard for the word games
tools/build-word-data.mjs  Regenerates the word game puzzle files
tools/data/                Common-word lists from SCOWL (see SCOWL-LICENSE.txt)
tests/                     node:test tests, run on every pull request by
                           .github/workflows/test.yml
```

## Word data

Word of the Day answers, Spelling Hive puzzles and Word Ladder puzzles are generated from the
ENABLE dictionary plus common-word lists from
[SCOWL](http://wordlist.aspell.net/) (`tools/data/`, licence in
`SCOWL-LICENSE.txt`). Words in `tools/data/blocklist.txt` are never used as
answers. To regenerate after changing the lists:

```sh
node tools/build-word-data.mjs
```

## Saves

Each game saves to `localStorage` under its own prefix, with a version on the
end (`golf.save.v1`). Don't rename a key or change its shape without migrating
the old one: people's streaks are in there. App-wide keys start with `app.`.

## Adding a game

1. Create `games/<name>/` with `logic.js` (rules, no DOM), `app.js` and
   `index.html`. Copy the `<head>` from another game, call
   `startPage('<name>')` first, and put a `<dialog id="menu">` in the page:
   `shared/shell.js` adds the stats, back and close buttons.
2. Add an entry to `shared/games.js`. That puts it on the home and stats pages
   and in backups.
3. List its files in `sw.js` and bump `VERSION`. `npm test` fails if one is
   missing.
4. Use `feedback()` for sound and vibration, the colours in
   `shared/theme.css`, and real `<button>`s so it works with a screen reader.
   Never let colour be the only clue.
5. Mark it ✅ in [GAMES.md](GAMES.md).
