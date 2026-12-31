import { block, el, icon, txt } from './ui.js';
import { tr } from './locale.js';

const styles = {
  SUPPORTED: ['support', 'check'],
  SUPPORTS: ['support', 'check'],
  VALID: ['support', 'check'],
  CONTRADICTED: ['conflict', 'close'],
  CONTRADICTS: ['conflict', 'close'],
  PARTIALLY_SUPPORTED: ['partial', 'partial'],
  PARTIALLY_SUPPORTS: ['partial', 'partial'],
  QUALIFIES: ['partial', 'partial'],
  AMBIGUOUS: ['partial', 'question'],
  EVALUATION_INCOMPLETE: ['partial', 'alert'],
  INSUFFICIENT_EVIDENCE: ['uncertain', 'question'],
  NOT_VERIFIABLE: ['uncertain', 'partial'],
};

export const tone = status => styles[status]?.[0] || 'uncertain';

export function verdict(status, css = '') {
  return el('span', { class: 'status ' + tone(status) + ' ' + css },
    el('span', { class: 'symbol' }, icon(styles[status]?.[1] || 'question', 14)),
    txt(tr(status)));
}

export function records(entries) {
  return el('dl', { class: 'records' }, entries
    .filter(([, value]) => value != null && value !== '')
    .map(([key, value]) => block('datum', el('dt', {}, key), el('dd', { dir: 'auto' }, value))));
}

export function location(fragment) {
  if (!fragment) return '';
  const coordinates = [];
  if (fragment.page != null) coordinates.push(tr('page') + ' ' + fragment.page);
  if (fragment.line != null) coordinates.push(tr('line') + ' ' + fragment.line);
  else if (fragment.paragraph != null) coordinates.push(tr('paragraph') + ' ' + fragment.paragraph);
  return coordinates.join(' · ') || fragment.id;
}
