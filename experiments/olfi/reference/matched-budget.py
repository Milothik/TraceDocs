"""Recompute paired equal-candidate budgets from case-results JSONL.
Requires numpy. Bootstrap over claims (not individual evidence units)."""
import json,numpy as np
from pathlib import Path
p=Path(__file__).parent
for split in ('train','dev'):
 rows=[json.loads(l) for l in (p/f'case-results-{split}.jsonl').open()];out={}
 for k in (3,5,8):
  for mode in ('lexical','bm25'):
   gold_n=a=b=0;paired=[]
   for r in rows:
    gold=set(r['gold_ids'])
    if not gold:continue
    a_rank=r['methods'][mode]['ranked'];b_rank=r['methods']['hybrid']['ranked']
    cap=min(k,len(a_rank),len(b_rank))
    ahit=len(gold&{x['id'] for x in a_rank[:cap]}); bhit=len(gold&{x['id'] for x in b_rank[:cap]})
    gold_n+=len(gold);a+=ahit;b+=bhit
    paired.append((len(gold),ahit,bhit))
   rng=np.random.default_rng(20261228);pa=np.array(paired);boot=pa[rng.integers(0,len(pa),(10000,len(pa)))].sum(axis=1)
   diffs=100*(boot[:,2]-boot[:,1])/boot[:,0]
   out[f'{mode}:{k}']={'gold':gold_n,'baseline_hits':a,'hybrid_hits':b,'baseline_pct':round(100*a/gold_n,2),'hybrid_pct':round(100*b/gold_n,2),'delta_pp':round(100*(b-a)/gold_n,2),'bootstrap95_pp':[float(np.round(x,2)) for x in np.quantile(diffs,[.025,.975])]}
 (p/f'matched-budget-{split}.json').write_text(json.dumps(out,indent=2)+'\n')
