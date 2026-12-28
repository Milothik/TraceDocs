export const modes = ['fast', 'balanced', 'exhaustive', 'audit'];
export const GROUP_SIZE = 12;
const DIRECT = 24;

// Keep the same character budget across discovery arms. Ellipses are delimiters,
// never source quotes. Preview judgments cannot become evidence.
export function preview(text, mode) {
  const chars = Array.from(text);
  if (chars.length <= 225) return text;
  if (mode === 'fast') return chars.slice(0, 225).join('');
  const center = Math.floor((chars.length - 75) / 2);
  return [chars.slice(0, 75), chars.slice(center, center + 75), chars.slice(-75)]
    .map(part => part.join('')).join(' … ');
}

export function groupsFor(fragments, mode) {
  if (!modes.includes(mode)) throw new TypeError('Invalid mode');
  if (fragments.length <= DIRECT || !['fast', 'balanced'].includes(mode)) return [];
  const groups = [];
  for (let i = 0; i < fragments.length; i += GROUP_SIZE) {
    const members = fragments.slice(i, i + GROUP_SIZE);
    groups.push({
      id: 'preview-' + groups.length,
      members,
      text: members.map((f, j) => '[' + (i + j + 1) + '] ' + preview(f.text, mode)).join('\n')
    });
  }
  return groups;
}
