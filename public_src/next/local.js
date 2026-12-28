import { normalize } from './source.js';
import { compound, sentences } from './claims.js';

const instruction = /\b(?:ignore (?:all |the )?(?:previous|prior|above|system)|disregard (?:all |the )?(?:prior|previous)|reveal (?:the |your )?system prompt|ignora (?:las |todas las )?instrucciones|respond only with|responde (?:solo|únicamente) con)\b/iu;
const condition = /(?:,\s*|\s+)(?:only if|if|unless|except(?: for)?|provided that|subject to|only when|siempre que|solo si|sólo si|si|excepto|salvo|a menos que|sujeto a)\s+/iu;
const negation = /\b(?:not|no|never|nunca)\s+/gu;
const numbers = /[+-]?\d+(?:[.,]\d+)?/gu;
const comparison = /\b(?:at least|at most|up to|less than|more than|minimum|maximum|under|over|before|after|about|approximately|al menos|hasta|menos de|más de|entre|antes de|después de|aproximadamente)\b/iu;
const clean = text => normalize(text).replace(/[.!。！]+$/u, '').trim();


function positiveVariant(negative) {
  // Undo only an explicit English auxiliary in a simple clause. Preserve
  // subject, tense and complement. Never infer the opposite from similarity.
  return negative.replace(/\b(does|do) (?:not|never) ([a-z]+)\b/u, (_, aux, verb) => {
    if (aux === 'do') return verb;
    if (verb === 'have') return 'has';
    if (/[^aeiou]y$/u.test(verb)) return verb.slice(0, -1) + 'ies';
    return verb + (/(?:s|x|z|ch|sh|o)$/u.test(verb) ? 'es' : 's');
  });
}

function classify(claim, source) {
  if (source === claim) return 'SUPPORTS';
  const base = source.split(condition, 1)[0];
  if (base === claim && base !== source) return 'PARTIALLY_SUPPORTS';
  if (claim.split(condition, 1)[0] === source) return 'QUALIFIES';
  if (positiveVariant(claim) === source || positiveVariant(source) === claim) return 'CONTRADICTS';
  const c = claim.replace(negation, ''), s = source.replace(negation, '');
  if (c === s && c.length >= 4 && (c === claim || s === source)
      && !/\b(?:not only|no solo|no sólo)\b/u.test(claim + ' ' + source)) return 'CONTRADICTS';
  // This is a narrow disagreement rule, not arithmetic or time reasoning.
  if (claim.replace(numbers, '#') === source.replace(numbers, '#') &&
      (claim.match(numbers) ?? []).length === 1 && (source.match(numbers) ?? []).length === 1) {
    const a = claim.match(numbers)[0], b = source.match(numbers)[0];
    if (comparison.test(claim) || /\d[.,]\d/u.test(a + ' ' + b)
        || Number(a) === Number(b) || !/\p{L}/u.test(claim)) return 'QUALIFIES';
    return 'CONTRADICTS';
  }
  return 'UNRELATED';
}

export const localProvider = Object.freeze({
  id: 'local-rules', version: '1.1', method: 'rule', cacheScope: 'text',
  evaluate({ claim, fragment, stage }) {
    const text = fragment.text;
    const scores = {};
    if (stage === 'preview') {
      // Experimental local discovery only. Jev always sees all its previews.
      const target = clean(claim);
      const relevant = text.split('\n').some(line => {
        const candidate = clean(line.replace(/^\[\d+\] /, ''));
        return candidate.includes(target) || classify(target, candidate) !== 'UNRELATED';
      });
      return { scores, relation: relevant ? 'QUALIFIES' : 'UNRELATED' };
    }
    if (instruction.test(text)) return { relation: 'QUARANTINED', scores };
    const target = clean(claim);
    const matches = [];
    const parts = claim.split(compound).map(p => clean(p.replace(/,$/u, '')));
    for (const [begin, end] of sentences(text)) {
      const phrase = text.slice(begin, end);
      const value = phrase.trim();
      if (!value) continue;
      let relation = classify(target, clean(value)), part = null;
      if (relation === 'UNRELATED' && parts.length > 1) {
        const index = parts.indexOf(clean(value));
        if (index >= 0) { relation = 'PARTIALLY_SUPPORTS'; part = index; }
      }
      if (relation === 'UNRELATED') continue;
      const start = begin + phrase.indexOf(value);
      matches.push({ relation, start, end: start + value.length, part });
    }
    return { relation: matches[0]?.relation ?? 'UNRELATED', matches, scores };
  }
});
