// Experimental second pass on one pair of extracted texts. Never downgrade an alert.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {replayImpact} from '../../public_src/next/impact.js';

function lineAt(source,q){
  if(source.slice(q.start,q.end)!==q.quote||!q.quote)throw Error('Source mismatch');
  const end=source.indexOf('\n',q.end);
  return source.slice(source.lastIndexOf('\n',q.start-1)+1,end<0?undefined:end);
}
export function lineGuard(input,report){
  const flags=[];
  for(const item of report.items){
    if(item.category!=='UNCHANGED')continue;
    const support=side=>item[side].evidence.filter(e=>e.relation==='SUPPORTS');
    const current=new Set(support('after').map(q=>lineAt(input.after.text,q)));
    const previous=support('before');
    const missing=previous.filter(q=>!current.has(lineAt(input.before.text,q)));
    if(missing.length||!previous.length||!current.size)flags.push({
      id:item.id,reason:previous.length&&current.size?'SUPPORT_LINE_CHANGED':'CHECK_SOURCE',
      earlier:missing.map(q=>({line:q.line,version:q.version})),
      current:support('after').map(q=>({line:q.line,version:q.version}))
    });
  }
  return {reviewId:report.reviewId,automaticApproval:false,flags};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const {input,report}=JSON.parse(await readFile(process.argv[2],'utf8'));
  if((await replayImpact(input,report)).status!=='MATCH')throw Error('Replay mismatch');
  console.log(JSON.stringify(lineGuard(input,report),null,2));
}
