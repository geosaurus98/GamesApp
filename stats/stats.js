import { backToGames } from '../shared/back.js';
import { CATEGORIES, allStats } from '../shared/games.js';
import { STATS_KEY, setUpStats } from '../shared/stats.js';
import { dayNumber, load } from '../shared/util.js';

backToGames();

const $ = (id) => document.getElementById(id);
const get = (key) => load(key, null);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// The number on the right, and the line under the name.
function summary(r) {
  const count = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
  const won = `Won ${r.won.toLocaleString()} of ${r.played.toLocaleString()}`;
  if (r.maxStreak != null) return [`🔥 ${r.streak}`, [won, r.note, `Best streak ${r.maxStreak}`]];
  if (r.scoreOnly) return [r.played ? count(r.played, 'game') : '', [r.note]];
  if (r.solveOnly) return [r.won ? count(r.won, 'win') : '', [r.note]];
  return [r.played ? won : '', [r.note]];
}

function render() {
  const { rows, played, won, bestStreak } = allStats(get, dayNumber());
  $('played').textContent = played.toLocaleString();
  $('won').textContent = won.toLocaleString();
  $('best-streak').textContent = bestStreak;

  $('categories').replaceChildren(...CATEGORIES.flatMap((category) => {
    const mine = rows.filter((r) => r.game.category === category);
    if (!mine.length) return [];
    return [
      el('h2', { textContent: category }),
      el('div', { className: 'panel' }, ...mine.map((r) => {
        const [value, notes] = summary(r);
        const icon = el('span', { className: 'emoji', textContent: r.game.emoji });
        icon.setAttribute('aria-hidden', 'true');
        return el(
          'div',
          { className: 'row', id: r.game.id },
          icon,
          el(
            'span',
            { className: 'what' },
            el('b', { textContent: r.game.name }),
            el('small', { textContent: notes.filter(Boolean).join(' · ') }),
          ),
          el('b', { className: 'value', textContent: value }),
        );
      })),
    ];
  }));

  const since = get(STATS_KEY)?.since;
  const date = since ? new Date(since).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : 'today';
  $('since').textContent = rows.length
    ? `Bananagrams, Sudoku, Minesweeper, 2048, Falling Blocks and Snake have been counting games since ${date}. Their best scores go back further.`
    : 'Finish a game and it will show up here.';
}

setUpStats();
render();
document.getElementById(location.hash.slice(1))?.classList.add('found');
document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'center' });
window.addEventListener('pageshow', (e) => e.persisted && render());
if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
