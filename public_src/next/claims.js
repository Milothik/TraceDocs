import { check, limits, stringField } from './source.js';

const reference = /\[([A-Za-z0-9_:./-]{1,120})\]/g;
const subjective = /^(?:i (?:think|feel|prefer|believe)|in my opinion|creo que|pienso que|en mi opinión|please|por favor|imagine|imaginemos)\b/iu;
const quote = /^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)[.!]?$/u;
export const compound = /\s+(?:and|y)\s+(?=(?:the |el |la |los |las |[A-ZÁÉÍÓÚÑ])[^.;!?]{1,90}\s(?:is|are|has|was|were|must|can|will|es|son|tiene|debe|puede|está|será)\b)/gu;

// Split only explicit propositions. Avoid pretending a conjunction of names,
// dependent clause or decimal value has a recoverable subject of its own.
export function sentences(text) {
  const ranges = [];
  let start = 0;
  for (const match of text.matchAll(/[\n\r;]+|[.!?。！？]+["”»]?(?=\s|$)/gu)) {
    const delimiter = match[0];
    let end = match.index + delimiter.length;
    if (match.index < start) continue;
    if (delimiter === '.' && /(?:\b(?:mr|mrs|ms|dr|prof|sr|sra|art|e\.g|i\.e|vs|etc)|\b[A-Z])$/u.test(text.slice(Math.max(start, end - 9), end - 1))) continue;
    if (/^[.!?]/.test(delimiter)) {
      const after = text.slice(end, end + 4096).match(/^(?:[ \t]*\[[\w:./-]{1,120}\])+/u);
      if (after) end += after[0].length;
    }
    ranges.push([start, /^[\n\r;]/.test(delimiter) ? match.index : end]);
    start = end;
  }
  if (start < text.length) ranges.push([start, text.length]);
  return ranges;
}

function readClaim(input, position) {
  const raw = stringField(input?.text, limits.claimLength, 'claim');
  const citations = input.citations ?? [];
  check(Array.isArray(citations) && citations.length <= 32, 'Invalid citations');
  const references = new Set(citations.map(r => stringField(r, 120, 'citation')));
  const clean = raw.replace(reference, (_, ref) => { references.add(ref); return ''; })
    .replace(/\s+([.!?])/gu, '$1').trim();
  check(references.size <= 32, 'Too many citations');
  stringField(clean, limits.claimLength, 'claim');
  const quoted = clean.match(quote);
  const kind = input.kind ?? (quoted ? 'quote' : 'paraphrase');
  check(['quote', 'paraphrase', 'summary'].includes(kind), 'Invalid citation kind');
  const text = quoted ? quoted.slice(1).find(Boolean) : clean;
  const parts = kind === 'quote' ? [text] : text.split(compound).map(p => p.trim().replace(/,$/u, ''));
  const verifiable = !/[?？]$/u.test(clean) && !subjective.test(clean) && /[\p{L}\d]/u.test(clean);
  return { text, kind, parts, citations: [...references], verifiable, ...position };
}

export function parseClaims({ answer, claims }) {
  check((answer === undefined) !== (claims === undefined), 'Supply either answer or claims');
  const items = [];
  if (claims !== undefined) {
    check(Array.isArray(claims) && claims.length > 0 && claims.length <= limits.claims, 'Invalid claim count');
    for (const item of claims) items.push(readClaim(item, { start: null, end: null }));
  } else {
    stringField(answer, limits.answer, 'answer');
    for (const [begin, end] of sentences(answer)) {
      let start = begin;
      const part = answer.slice(begin, end);
      const splits = [...part.matchAll(compound)].map(match => [begin + match.index, match[0].length]);
      for (const [stop, offset] of [...splits, [end, 0]]) {
        const raw = answer.slice(start, stop);
        const text = raw.trim().replace(/^(?:[-*•]|\d+\.)\s+/u, '').replace(/,$/u, '');
        if (text) {
          const left = start + raw.indexOf(text);
          // A citation written after the sentence can belong to that sentence.
          if (/^(?:\[[\w:./-]+\]\s*)+[.]?$/.test(text) && items.length) {
            const previous = items.at(-1);
            previous.citations = [...new Set([...previous.citations, ...Array.from(text.matchAll(reference), m => m[1])])];
            check(previous.citations.length <= 32, 'Too many citations');
            previous.end = left + text.length;
          } else {
            items.push(readClaim({ text }, { start: left, end: left + text.length }));
          }
        }
        start = stop + offset;
      }
    }
  }
  check(items.length > 0 && items.length <= limits.claims, 'Invalid claim count');
  return items.map((item, i) => ({ id: 'c' + (i + 1), ...item }));
}
