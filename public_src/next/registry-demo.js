import {startRegister,appendRegister} from './registry.js';
import {chain} from './registry-fixture.js';

export async function registerExample(lang='en',options={}){
  const {start,decision,revise}=chain(lang);
  let state=await startRegister(start,options);
  for(const event of [decision,revise]){
    state=await appendRegister(state.journal,event,{...options,expectedHead:state.journal.head});
  }
  return state;
}
