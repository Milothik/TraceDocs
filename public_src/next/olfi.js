// Olfi candidate ranking v0.1, adapted to the immutable TraceDocs fragment index.
// Reference implementation and upstream fixtures are in experiments/olfi/.
// Scores are only for ordering passages that a human may wish to inspect.
const stop = new Set(('the a an of in on for by is are was were be been being to with from as at and or this that these those it its which who such has have had do does did el la los las un una unos unas de del en por para con y o es son era eran al se su sus que como este esta estos estas ha han').split(' '));
const wordsOf = s => (s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
  .match(/[\p{L}\p{N}]+(?:[.,][\p{N}]+)?/gu) ?? []).filter(t => !stop.has(t));
const bigrams = ts => ts.slice(1).map((w,i) => ts[i]+' '+w);
const unique = items => [...new Set(items)];
export const olfiLimits = Object.freeze({characters:150000, fragments:4000, grams:320000});

// Track postings once per passage. No concatenation of pages or documents.
function update(map, key) { map.set(key, (map.get(key) ?? 0)+1); }
function frequencies(tokens) {
  const values = new Map();
  for (const token of tokens) update(values, token);
  return values;
}
function characterTerms(tokens) {
  const grams = new Map();
  for (const token of tokens) {
    const chars = Array.from('^'+token+'$');
    for(let n=3;n<=5;n++) for(let i=0;i+n<=chars.length;i++)
      update(grams,chars.slice(i,i+n).join(''));
  }
  return grams;
}
function idf(df, n) {
  for (const [term, count] of df) df.set(term, Math.log1p((n-count+.5)/(count+.5)));
}
function coverage(keys, observed, df) {
  let total=0, matched=0;
  for (const key of keys) {
    const weight = df.get(key) ?? 1;
    total += weight;
    if (observed.has(key)) matched+=weight;
  }
  return total ? matched/total : 0;
}
function cosine(query, passage, df) {
  let product=0, left=0, right=0;
  for(const [key,value] of query) {
    const w=df.get(key)??1;
    left+=(value*w)**2;
    if(passage.has(key)) product+=value*passage.get(key)*w*w;
  }
  for(const [key,value] of passage) right+=(value*(df.get(key)??1))**2;
  return left && right ? product/Math.sqrt(left*right) : 0;
}

// A null return requests full BM25 fallback. A prefix of the corpus must
// never silently determine a shortlist when the larger feature set is costly.
export function olfiRank(claim, fragments) {
  if (fragments.length > olfiLimits.fragments ||
      fragments.reduce((n,f)=>n+f.text.length,0)>olfiLimits.characters) return null;
  const query = wordsOf(claim), keys = unique(query), pairs = unique(bigrams(query));
  const qChars = characterTerms(query);
  const words = new Map(), chars = new Map(), bi = new Map();
  const rows = [];
  let length=0, size=0;
  for (const f of fragments) {
    const tokens = wordsOf(f.text);
    for(const word of tokens) {
      size+=Math.max(1,Array.from(word).length*3-3);
      if (size>olfiLimits.grams) return null;
    }
    const row={ f, tokens, words:frequencies(tokens), phrases:new Set(bigrams(tokens)) };
    length+=tokens.length;
    for (const term of row.words.keys()) update(words,term);
    for (const term of row.phrases) update(bi,term);
    for (const term of characterTerms(tokens).keys()) update(chars,term);
    rows.push(row);
  }
  for (const df of [words,chars,bi]) idf(df, rows.length);
  const avg=length/rows.length||1;
  let max=1e-12;
  for (const row of rows) {
    const penalty=1.2*(1-.75+.75*row.tokens.length/avg);
    let value=0;
    for(const key of keys) {
      const tf=row.words.get(key)||0;
      if(tf) value+=(words.get(key)||0)*tf*2.2/(tf+penalty);
    }
    row.character=cosine(qChars,characterTerms(row.tokens),chars);
    row.lexical=value;
    max=Math.max(value,max);
    row.query=coverage(keys,row.words,words);
    row.pair=coverage(pairs,row.phrases,bi);
  }
  return rows.map((row,i)=>{
    const neighbors=[rows[i-1],rows[i+1]].filter(n=>n && n.f.documentId===row.f.documentId
      && Math.abs(n.f.position-row.f.position)===1);
    const features={
      bm25:row.lexical/max, character:row.character, terms:row.query, bigrams:row.pair,
      context:Math.max(row.query,...neighbors.map(n=>n.query*.75))
    };
    const score=.47*features.bm25+.30*features.character+.15*features.terms+
      .06*features.bigrams+.02*features.context;
    return {f:row.f,score,features};
  }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score ||
    (a.f.documentId<b.f.documentId?-1:a.f.documentId>b.f.documentId?1:a.f.start-b.f.start));
}
