import { reviewPolicyChange,reviewForId } from '../next/impact.js';
import { compareDocuments } from '../next/compare.js';
import { inspectCollection } from '../next/source.js';
import { markEdits,parseSession } from './session.js';

self.onmessage=async({data})=>{
  try{
    const restored=data.session?await parseSession(data.session):null;
    const input=restored?.input??data.input;
    let last=0;
    const options={onProgress:({completed,total})=>{
      const now=performance.now();
      if(now-last>80 || completed===total){
        last=now;
        self.postMessage({progress:{completed,total}});
      }
    }};
    const report=await (restored?reviewForId(input,restored.reviewId,options):reviewPolicyChange(input,options));
    const edits=markEdits(compareDocuments(input.before,input.after),report);
    const citations={before:{},after:{}};
    for(const side of ['before','after']){
      const references=new Set(report.items.flatMap(row=>row[side].citations.map(c=>c.reference)));
      if(!references.size)continue;
      const {fragments}=await inspectCollection([{name:'Source',...input[side],id:'policy'}]);
      for(const f of fragments){
        if(!references.has(f.id))continue;
        const {id:fragmentId,start,end,line,page,section,paragraph,version}=f;
        citations[side][fragmentId]={fragmentId,start,end,line,page,section,paragraph,version};
      }
    }
    self.postMessage({result:{report,edits,citations,restored}});
  }catch(error){
    const limit=/limit|Too many|too large/i.test(error?.message);
    self.postMessage({failed:data.session?'restore':limit?'limit':'check'});
  }
};
