import {startRegister,openRegister,appendRegister,parseRegister} from '../next/registry.js';
import {registerExample} from '../next/registry-demo.js';
import {parseSession} from './session.js';
import {reviewForId} from '../next/impact.js';

async function run(data){
  const options={onProgress:progress=>self.postMessage({progress})};
  switch(data.action){
    case 'demo':return registerExample(data.locale,options);
    case 'read':return openRegister(parseRegister(data.text),options);
    case 'history':return openRegister(data.journal,{at:data.at,...options});
    case 'start':return startRegister(data.payload,options);
    case 'append':return appendRegister(data.journal,data.payload,{expectedHead:data.head,...options});
    case 'workspace':{
      const {input,reviewId}=data.review??await parseSession(data.text);
      if(!input.beforeDate||!input.afterDate)throw new Error('Dated workspace required');
      await reviewForId(input,reviewId,options);
      const source=side=>({name:'Policy',...input[side],id:'policy'});
      const entries=input.claims.map((statement,i)=>({id:'E'+(i+1),kind:'answer',statement}));
      const {journal}=await startRegister({op:'start',name:data.name,asOf:input.beforeDate,
        documents:[source('before')],entries},options);
      return appendRegister(journal,{op:'revise',asOf:input.afterDate,documents:[source('after')]},
        {expectedHead:journal.head,...options});
    }
    default:throw new Error('Invalid request');
  }
}
self.onmessage=async({data})=>{
  try{self.postMessage({state:await run(data)});}
  catch(error){
    const message=error?.message??'';
    const code=/limit|too large|too many/iu.test(message)?'limit':
      /circular|watch|duplicate ID/iu.test(message)?'link':
      /Cannot retain/u.test(message)?'blocked':data.action==='read'?'file':
      data.action==='workspace'?'workspace':'input';
    self.postMessage({error:code});
  }
};
