// Offline support: serve from cache, refresh the cache in the background.
// Bump VERSION when the file list changes. tests/offline.test.mjs fails if a
// file is missing from the list.
const VERSION = 'v24';
const CACHE = `gamesapp-${VERSION}`;
const ASSETS = [
  './',
  './index.html',
  './hub.css',
  './home.js',
  './stats/',
  './stats/index.html',
  './stats/stats.js',
  './settings/',
  './settings/index.html',
  './settings/settings.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './games/bananagrams/',
  './games/bananagrams/index.html',
  './games/bananagrams/style.css',
  './games/bananagrams/app.js',
  './games/bananagrams/logic.js',
  './games/bananagrams/words.txt',
  './shared/back.js',
  './shared/backup.js',
  './shared/cards.css',
  './shared/cards.js',
  './shared/feedback.js',
  './shared/flat-card.css',
  './shared/game.css',
  './shared/games.js',
  './shared/keyboard.js',
  './shared/settings.js',
  './shared/pegs.css',
  './shared/pegs.js',
  './shared/shell.js',
  './shared/stats.js',
  './shared/theme.css',
  './shared/theme.js',
  './shared/util.js',
  './shared/words.css',
  './games/2048/',
  './games/2048/index.html',
  './games/2048/style.css',
  './games/2048/app.js',
  './games/2048/logic.js',
  './games/lights-out/',
  './games/lights-out/index.html',
  './games/lights-out/style.css',
  './games/lights-out/app.js',
  './games/lights-out/logic.js',
  './games/mastermind/',
  './games/mastermind/index.html',
  './games/mastermind/style.css',
  './games/mastermind/app.js',
  './games/mastermind/logic.js',
  './games/minesweeper/',
  './games/minesweeper/index.html',
  './games/minesweeper/style.css',
  './games/minesweeper/app.js',
  './games/minesweeper/logic.js',
  './games/word-of-the-day/',
  './games/word-of-the-day/index.html',
  './games/word-of-the-day/style.css',
  './games/word-of-the-day/app.js',
  './games/word-of-the-day/logic.js',
  './games/word-of-the-day/answers.json',
  './games/word-of-the-day/allowed.txt',
  './games/spelling-hive/',
  './games/spelling-hive/index.html',
  './games/spelling-hive/style.css',
  './games/spelling-hive/app.js',
  './games/spelling-hive/logic.js',
  './games/spelling-hive/puzzles.json',
  './games/solitaire/',
  './games/solitaire/index.html',
  './games/solitaire/app.js',
  './games/solitaire/logic.js',
  './games/nonograms/',
  './games/nonograms/index.html',
  './games/nonograms/style.css',
  './games/nonograms/app.js',
  './games/nonograms/logic.js',
  './games/nonograms/pictures.js',
  './games/sliding-puzzle/',
  './games/sliding-puzzle/index.html',
  './games/sliding-puzzle/style.css',
  './games/sliding-puzzle/app.js',
  './games/sliding-puzzle/logic.js',
  './games/colour-flood/',
  './games/colour-flood/index.html',
  './games/colour-flood/style.css',
  './games/colour-flood/app.js',
  './games/colour-flood/logic.js',
  './games/five-dice/',
  './games/five-dice/index.html',
  './games/five-dice/style.css',
  './games/five-dice/app.js',
  './games/five-dice/logic.js',
  './games/reversi/',
  './games/reversi/index.html',
  './games/reversi/style.css',
  './games/reversi/app.js',
  './games/reversi/logic.js',
  './games/word-search/',
  './games/word-search/index.html',
  './games/word-search/style.css',
  './games/word-search/app.js',
  './games/word-search/logic.js',
  './games/word-search/themes.js',
  './games/sudoku/',
  './games/sudoku/index.html',
  './games/sudoku/style.css',
  './games/sudoku/app.js',
  './games/sudoku/logic.js',
  './games/connect-four/',
  './games/connect-four/index.html',
  './games/connect-four/style.css',
  './games/connect-four/app.js',
  './games/connect-four/logic.js',
  './games/snake/',
  './games/snake/index.html',
  './games/snake/style.css',
  './games/snake/app.js',
  './games/snake/logic.js',
  './games/freecell/',
  './games/freecell/index.html',
  './games/freecell/app.js',
  './games/freecell/logic.js',
  './games/spider/',
  './games/spider/index.html',
  './games/spider/app.js',
  './games/spider/logic.js',
  './games/word-ladder/',
  './games/word-ladder/index.html',
  './games/word-ladder/style.css',
  './games/word-ladder/app.js',
  './games/word-ladder/logic.js',
  './games/word-ladder/puzzles.json',
  './games/word-ladder/words.txt',
  './games/word-ladder/common.txt',
  './games/blocks/',
  './games/blocks/index.html',
  './games/blocks/style.css',
  './games/blocks/app.js',
  './games/blocks/logic.js',
  './games/pyramid/',
  './games/pyramid/index.html',
  './games/pyramid/app.js',
  './games/pyramid/logic.js',
  './games/golf/',
  './games/golf/index.html',
  './games/golf/app.js',
  './games/golf/logic.js',
  './games/blackjack/',
  './games/blackjack/index.html',
  './games/blackjack/style.css',
  './games/blackjack/app.js',
  './games/blackjack/logic.js',
  './games/crazy-eights/',
  './games/crazy-eights/index.html',
  './games/crazy-eights/style.css',
  './games/crazy-eights/app.js',
  './games/crazy-eights/logic.js',
];
// Skip the browser's own cache, so an update never mixes old and new files.
const FRESH = ASSETS.map((url) => new Request(url, { cache: 'reload' }));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FRESH)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gamesapp-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const network = fetch(request)
        .then((res) => {
          if (res.ok) cache.put(request, res.clone());
          return res;
        })
        .catch(() => cached);
      if (cached) {
        event.waitUntil(network);
        return cached;
      }
      return network;
    }),
  );
});
