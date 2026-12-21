// Name and shape for each colour in shared/pegs.css, so that colour is never
// the only clue.
export const COLOURS = [
  ['Red', '●'], ['Blue', '▲'], ['Green', '■'], ['Yellow', '★'],
  ['Purple', '◆'], ['Orange', '✚'], ['Cyan', '♥'], ['Brown', '☾'],
];

// The shape to draw, or nothing if symbols are switched off in Settings.
export const shapeOf = (colour) => (document.documentElement.dataset.symbols === 'on' ? COLOURS[colour][1] : '');
