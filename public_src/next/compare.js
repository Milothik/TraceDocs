import { limits, stringField } from './source.js';

// Short changed regions use a longest common subsequence. For large changes,
// retain shared prefix and suffix and emit a reversible, non-minimal replacement.
export function compareDocuments(before, after) {
  const lines = doc => stringField(doc?.text, limits.characters, 'source').split(/\r\n?|\n/u);
  const a = lines(before), b = lines(after), out = [];
  if (a.length + b.length > limits.fragments * 2) throw new RangeError('Too many lines');
  let i = 0, j = 0;
  function same() { out.push({ type: 'unchanged', text: a[i++], line: ++j, beforeLine: i }); }
  function remove() { out.push({ type: 'removed', text: a[i++], line: i, beforeLine: i }); }
  function add() { out.push({ type: 'added', text: b[j++], line: j, beforeLine: null }); }
  while (i < a.length && j < b.length && a[i] === b[j]) same();
  let endA = a.length, endB = b.length;
  while (endA > i && endB > j && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  const left = i, right = j, width = endB - j + 1, height = endA - i + 1;
  if (width * height <= 500000) {
    const table = new Uint32Array(width * height);
    for (let x = endA - 1; x >= left; x--) {
      for (let y = endB - 1; y >= right; y--) {
        const at = (x - left) * width + y - right;
        table[at] = a[x] === b[y] ? table[at + width + 1] + 1 : Math.max(table[at + width], table[at + 1]);
      }
    }
    while (i < endA && j < endB) {
      const at = (i - left) * width + j - right;
      if (a[i] === b[j]) same();
      else if (table[at + width] >= table[at + 1]) remove();
      else add();
    }
  }
  while (i < endA) remove();
  while (j < endB) add();
  while (i < a.length) same();
  return out;
}
