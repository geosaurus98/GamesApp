import { backToGames } from '../shared/back.js';
import {
  BACKUP_KEY, UNDO_KEY, makeBackup, readBackup, restore, undoRestore,
} from '../shared/backup.js';
import { feedback } from '../shared/feedback.js';
import { readSettings, saveSettings } from '../shared/settings.js';
import { load, store } from '../shared/util.js';

backToGames();

const $ = (id) => document.getElementById(id);
const switches = document.querySelectorAll('[data-setting]');
const themes = document.querySelectorAll('[name="theme"]');

// ---------- settings ----------

function render() {
  const s = readSettings();
  for (const t of themes) t.checked = t.value === s.theme;
  for (const box of switches) box.checked = s[box.dataset.setting];

  const saved = load(BACKUP_KEY, null);
  const days = saved && Math.floor((Date.now() - saved) / 86400000);
  $('last-backup').textContent = `Last backup: ${saved == null ? 'never' : days < 1 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}`;

  const before = load(UNDO_KEY, null);
  $('undo-restore').hidden = !before;
  if (before) $('undo-restore').textContent = `Undo the restore (back to ${when(before.savedAt)})`;
}

for (const t of themes) t.addEventListener('change', () => saveSettings({ theme: t.value }));
for (const box of switches) {
  box.addEventListener('change', () => {
    saveSettings({ [box.dataset.setting]: box.checked });
    if (box.checked && ['sound', 'vibration'].includes(box.dataset.setting)) feedback('good');
  });
}

// ---------- backup ----------

const when = (iso) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const say = (text) => { $('message').textContent = text; };

$('save-backup').addEventListener('click', () => {
  const now = new Date();
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const file = new Blob([JSON.stringify(makeBackup(localStorage, now))], { type: 'application/json' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: `games-backup-${day}.json` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  store(BACKUP_KEY, now.getTime());
  render();
  say(`Saved ${link.download} to your downloads.`);
});

let pending = null;
$('choose-backup').addEventListener('click', () => $('backup-file').click());
$('backup-file').addEventListener('change', async () => {
  const [file] = $('backup-file').files;
  $('backup-file').value = ''; // so the same file can be chosen again
  if (!file) return;
  const result = readBackup(await file.text());
  if (!result.ok) {
    say(result.message);
    return;
  }
  pending = result.backup;
  $('preview-text').textContent = `Saved ${when(pending.savedAt)}. It has: ${result.games.join(', ') || 'settings only'}.`;
  $('preview').showModal();
});

$('restore').addEventListener('click', () => {
  $('preview').close();
  const worked = restore(localStorage, pending, Date.now());
  window.applyTheme();
  render();
  say(worked ? 'Restored. Your games are back.' : "There wasn't enough room to restore, so nothing was changed.");
});
$('cancel').addEventListener('click', () => $('preview').close());
$('undo-restore').addEventListener('click', () => {
  undoRestore(localStorage, Date.now());
  window.applyTheme();
  render();
  say('Undone. Everything is as it was before the restore.');
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
