import {parseArgs} from 'node:util';
import {serveStdio} from '@modelcontextprotocol/server/stdio';
import {registerFactory} from './mcp.mjs';
import {storeAt,errorCode} from './store.mjs';
try{
  const {values}=parseArgs({options:{file:{type:'string'},'allow-add':{type:'boolean',default:false}}});
  const store=storeAt(values.file);
  await store.read();
  const server=serveStdio(registerFactory(store,{allowAdd:values['allow-add']}),{onerror:()=>{}});
  process.stdin.once('end',()=>void server.close());
}catch(error){
  console.error(errorCode(error)+' · Provide one existing private TraceDocs register with --file');
  process.exitCode=2;
}
