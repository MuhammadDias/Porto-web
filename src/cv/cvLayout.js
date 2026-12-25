/**
 * Line packing for the PDF contact row. Widths use Helvetica's metrics (units per
 * 1000 em), which is the built-in font of the PDF, so the estimate is close.
 */

const WIDTHS = {
  ' ': 278, '!': 278, '"': 355, '#': 556, $: 556, '%': 889, '&': 667, "'": 191, '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278,
  ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556, '@': 1015, '[': 278, '\\': 278, ']': 278, '^': 469, _: 556, '`': 333, '{': 334, '|': 260, '}': 334, '~': 584,
  A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611,
  U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
  a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278,
  u: 556, v: 500, w: 722, x: 500, y: 500, z: 500,
};

export const textWidth = (text, fontSize) =>
  [...String(text)].reduce((sum, ch) => sum + (WIDTHS[ch] ?? (/\d/.test(ch) ? 556 : 600)), 0) * (fontSize / 1000);

// A4 width (595pt) minus 2 x 42pt page padding, with a small safety margin.
const LINE_WIDTH = (595 - 84) * 0.96;
const SEPARATOR = '  |  ';

/** Greedy packing: [[item, item], [item]]. An item is never split across lines. */
export const packContactLines = (items, { fontSize = 9, width = LINE_WIDTH } = {}) => {
  const lines = [];
  let current = [];
  let used = 0;
  items.forEach((item) => {
    const w = textWidth(item.text, fontSize);
    const extra = current.length ? textWidth(SEPARATOR, fontSize) + w : w;
    if (current.length && used + extra > width) {
      lines.push(current);
      current = [item];
      used = w;
    } else {
      current.push(item);
      used += extra;
    }
  });
  if (current.length) lines.push(current);
  return lines;
};
