// Sound and vibration for game events, following the player's settings.
// Sounds are short synthesised notes, so there are no files to download.
import { readSettings } from './settings.js';

// vibrate: milliseconds (on, off, on...). notes: [pitch in Hz, seconds].
const KINDS = {
  tap: { vibrate: 8, notes: [[520, 0.04]] },
  place: { vibrate: 12, notes: [[392, 0.06]] },
  bad: { vibrate: [30, 40, 30], notes: [[196, 0.09], [165, 0.12]] },
  good: { vibrate: [30, 40, 60], notes: [[523, 0.07], [659, 0.1]] },
  win: { vibrate: [40, 60, 40, 60, 120], notes: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]] },
  lose: { vibrate: [80, 50, 120], notes: [[330, 0.14], [262, 0.14], [196, 0.28]] },
};

let audio = null;

function playNotes(notes) {
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return;
  audio ??= new Audio();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  let at = audio.currentTime;
  for (const [pitch, seconds] of notes) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.value = pitch;
    gain.gain.setValueAtTime(0.12, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + seconds);
    at += seconds;
  }
}

export function feedback(kind) {
  const settings = readSettings();
  if (settings.vibration) navigator.vibrate?.(KINDS[kind].vibrate);
  if (settings.sound) playNotes(KINDS[kind].notes);
}
