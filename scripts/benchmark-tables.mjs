import { readFileSync, writeFileSync } from 'node:fs';
const directory = new URL('../benchmark/results/v1/',import.meta.url);
const lines = ['# TraceDocs v1 benchmark protocol · observed results','',
  'Protocol version only. The application remains in development. See [definitions](../../README.md) and [limitations](../../../BENCHMARK_RESULTS.md).',
  'P, R and F1 use evidence IDs. CP, CR and CF1 use source ranges and correct relations. Status is exact accuracy. FSR is false support rate. Cov is pair coverage. Latencies are milliseconds. A dash means unmeasured or undefined.',''];
for(const name of ['development','calibration','test','external']){
  const r=JSON.parse(readFileSync(new URL(name+'.json',directory),'utf8'));
  lines.push('## '+name+' · '+r.cases+' cases in '+r.groups+' groups','',
    '[Full metrics and intervals]('+name+'.json) · Node '+r.host.node+' · sampled RSS '+(r.host.sampledMax.rss/1048576).toFixed(1)+' MiB in Node and '+(r.onnx.sampledRssBytes/1048576).toFixed(1)+' MiB in the model process.','',
    '| Method | P | R | F1 | CP | CR | CF1 | Status | FSR | Cov | Calls¹ | p50 | p95 |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for(const [method,arm] of Object.entries(r.arms)){
    const rates=['evidencePrecision','evidenceRecall','evidenceF1','citationPrecision','citationRecall','citationF1','statusAccuracy','falseSupportRate','coverage']
      .map(k=>arm.metrics[k]?.toFixed(3)??'—');
    lines.push('| '+[method,...rates,arm.counts.calls,arm.resources.p50ms.toFixed(2),arm.resources.p95ms.toFixed(2)].join(' | ')+' |');
  }
  lines.push('','¹ Local pair decisions, discovery calls or simulated legacy transports. Remote provider attempts were zero. Full model input counts are in the JSON file.','');
}
const result=lines.join('\n');
const output=new URL('README.md',directory);
if (process.argv.includes('--check')) {
  if (readFileSync(output,'utf8')!==result) throw Error('Benchmark tables have drifted');
} else writeFileSync(output,result);
