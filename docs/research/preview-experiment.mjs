/**
 * Deterministic exposure diagnostic, no model, no network, no dependencies.
 * Compare the text component of previews given identical Next fragments.
 * The RC1 reference is taken from the body slice in structuralGroups at
 * 32f5837b4464cfc49443e3c5d14f82db1de09387, worker/runtime.js.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { groupsFor, preview } from '../../public_src/next/plan.js';
import { inspectCollection } from '../../public_src/next/source.js';

const BUDGET = 225;
const previews = {
  rc1Body: text => Array.from(text).slice(0, BUDGET).join(''),
  fast: text => preview(text, 'fast'),
  balanced: text => preview(text, 'balanced'),
  leadTail: text => {
    const chars = Array.from(text);
    return chars.length <= BUDGET ? text :
      chars.slice(0, 150).join('') + ' … ' + chars.slice(-75).join('');
  },
  full: text => text
};

// Decode visible coordinate runs without searching for answer strings. This
// matters if the exact same wording occurs at a different source location.
function windowsFor(length, strategy) {
  const artificial = Array.from({ length }, (_, i) => String.fromCodePoint(0x10000 + i)).join('');
  const runs = strategy(artificial).split(' … ').map(part => {
    const chars = Array.from(part);
    const start = chars[0].codePointAt(0) - 0x10000;
    assert(chars.every((c, i) => c.codePointAt(0) - 0x10000 === start + i));
    return [start, start + chars.length];
  });
  const expected = strategy === previews.full ? length : Math.min(BUDGET, length);
  assert.equal(runs.reduce((n, [start, end]) => n + end - start, 0), expected);
  return runs;
}

function visible(runs, start, end) {
  return runs.some(([left, right]) => left <= start && end <= right);
}

function synthetic() {
  const fragments = Array.from({ length: 25 }, (_, i) => ({ id: 's:' + i, text: '·'.repeat(900) }));
  for (const [mode, raw] of [['fast', previews.fast], ['balanced', previews.balanced]]) {
    const groups = groupsFor(fragments, mode);
    assert.deepEqual(groups.map(g => g.members.length), [12, 12, 1]);
    assert(groups.every(g => g.text.includes(raw(g.members[0].text))));
    const [a, b] = ['SUPPORTS', 'DISPUTES'].map(value => {
      const updated = fragments.slice();
      updated[11] = { id: 's:11', text: '·'.repeat(310) + value + '·'.repeat(582) };
      return groupsFor(updated, mode)[0].text;
    });
    // The full-block polarity can change while the preview is identical.
    assert.equal(a, b);
  }

  const rows = [];
  for (const length of [225, 226, 900, 1200]) {
    const runs = Object.fromEntries(Object.entries(previews).map(([k, v]) => [k, windowsFor(length, v)]));
    for (const width of [1, 16, 40, 75, 76, 120, 225]) {
      const total = length - width + 1;
      const row = { length, width, total };
      for (const [name, windows] of Object.entries(runs)) {
        let n = 0;
        for (let start = 0; start < total; start++) n += Number(visible(windows, start, start + width));
        const analytical = windows.reduce((s, [a, b]) => s + Math.max(0, b - a - width + 1), 0);
        assert.equal(n, analytical);
        row[name] = n;
      }
      assert.equal(row.fast, row.rc1Body);
      assert.equal(row.full, total);
      if (length > BUDGET) assert.equal(row.balanced, 3 * Math.max(0, 76 - width));
      rows.push(row);
    }
  }
  return rows;
}

const digests = {
  en: 'e4c57d1c9143aaa1c5d265ba5987a65f4e69528d2a98f29d6e75019b10344f29',
  es: 'dcbae93ec3a9f4b9e78fd834a171d6f96c1a875e10e15b7530b7e4ef4971e37e'
};

function pairedInterval(rows, arm) {
  const byArticle = new Map();
  for (const row of rows) {
    const bin = byArticle.get(row.article) ?? { size: 0, delta: 0 };
    bin.size++;
    bin.delta += Number(row[arm]) - Number(row.rc1Body);
    byArticle.set(row.article, bin);
  }
  const strata = Array.from(byArticle.values());
  let seed = 20261228;
  const samples = [];
  for (let b = 0; b < 5000; b++) {
    let count = 0, change = 0;
    for (let i = 0; i < strata.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const s = strata[Math.floor(seed / 4294967296 * strata.length)];
      count += s.size;
      change += s.delta;
    }
    samples.push(change * 100 / count);
  }
  samples.sort((a, b) => a - b);
  return [samples[124], samples[4874]].map(n => +n.toFixed(2));
}

const yes = (rows, key) => rows.filter(r => r[key]).length;
function summary(rows) {
  return Object.fromEntries([...Object.keys(previews), 'fullPlusBridges'].map(arm => [arm, {
    exposed: yes(rows, arm),
    percent: +(100 * yes(rows, arm) / rows.length).toFixed(2),
    added: rows.filter(r => r[arm] && !r.rc1Body).length,
    lost: rows.filter(r => !r[arm] && r.rc1Body).length,
    deltaPP: +(100 * (yes(rows, arm) - yes(rows, 'rc1Body')) / rows.length).toFixed(2),
    pairedArticleIntervalPP: pairedInterval(rows, arm),
    byThird: [0, 1, 2].map(n => yes(rows.filter(r => r.third === n), arm))
  }]));
}

async function corpus(directory, language) {
  const raw = await readFile(join(directory, 'xquad.' + language + '.json'));
  assert.equal(createHash('sha256').update(raw).digest('hex'), digests[language]);
  const articles = JSON.parse(raw).data;
  assert.equal(articles.length, 48);
  const items = [];
  let text = '', paragraphs = 0;
  for (const article of articles) {
    for (const p of article.paragraphs) {
      // The pinned EN/ES data happen to contain no surrogate pairs, so
      // XQuAD code points and these JS string offsets agree for all rows.
      assert.equal(Array.from(p.context).length, p.context.length);
      paragraphs++;
      const base = text.length;
      text += p.context + '\n\n';
      for (const question of p.qas) {
        assert.equal(question.answers.length, 1);
        const [{ answer_start: start, text: answer }] = question.answers;
        assert(answer.length > 0);
        const end = start + answer.length;
        assert.equal(p.context.slice(start, end), answer);
        items.push({ article: article.title, id: question.id, start: base + start, end: base + end,
          third: Math.floor(3 * start / p.context.length), left: base, right: base + p.context.length });
      }
    }
  }
  assert.equal(paragraphs, 240);
  assert.equal(items.length, 1190);
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
  const { fragments } = await inspectCollection([{ id: language, name: language + '.txt', text }]);
  assert(fragments.length > 24);
  const runsByArm = {};
  const characters = {};
  for (const [name, strategy] of Object.entries(previews)) {
    runsByArm[name] = fragments.flatMap(f => {
      const windows = windowsFor(f.text.length, strategy);
      assert.equal(strategy(f.text), windows.map(([a, b]) => f.text.slice(a, b)).join(' … '));
      return windows.map(([a, b]) => [a + f.start, b + f.start]);
    });
    characters[name] = runsByArm[name].reduce((n, [a,b]) => n + b - a, 0);
  }
  assert.deepEqual(runsByArm.rc1Body, runsByArm.fast);
  // Post hoc test after observing a missed ES span. Exact neighbors only.
  const bridges = [];
  for (let i = 1; i < fragments.length; i++) {
    const earlier = fragments[i - 1], later = fragments[i];
    if (earlier.end !== later.start || earlier.line !== later.line) continue;
    bridges.push([Math.max(earlier.start, earlier.end - 80), Math.min(later.end, later.start + 80)]);
  }
  runsByArm.fullPlusBridges = [...runsByArm.full, ...bridges];
  characters.fullPlusBridges = characters.full + bridges.reduce((n, [l, r]) => n + r - l, 0);
  const tables = {};
  for (const margin of [0, 30]) {
    const rows = items.map(({ article, start, end, third, left, right }) => {
      const row = { article, third };
      for (const [name, runs] of Object.entries(runsByArm)) {
        row[name] = visible(runs, Math.max(left, start - margin), Math.min(right, end + margin));
      }
      return row;
    });
    tables['margin' + margin] = summary(rows);
  }
  return { ids: items.map(r => [r.id, r.article]).sort(), results: {
    articles: articles.length, paragraphs, answers: items.length, fragments: fragments.length, bridges: bridges.length,
    thirdSizes: [0, 1, 2].map(n => items.filter(r => r.third === n).length),
    characters, ...tables
  } };
}

const report = { synthetic: synthetic() };
const directory = process.argv[2];
if (directory) {
  const en = await corpus(directory, 'en'), es = await corpus(directory, 'es');
  assert.deepEqual(en.ids, es.ids);
  report.xquad = { en: en.results, es: es.results };
}
console.log(JSON.stringify(report, null, 2));
