// Only the process owner selects the register file. A tool call never supplies
// a path. This store targets local filesystems with exclusive creation and rename.
import {constants} from 'node:fs';
import {open,link,rename,unlink,lstat} from 'node:fs/promises';
import {dirname,basename,resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {appendRegister,openRegister,parseRegister,registerLimits} from '../../public_src/next/registry.js';

export class RegisterError extends Error{}
const reject=code=>{throw new RegisterError(code);};
export function errorCode(error){
  if(error instanceof RegisterError)return error.message;
  if(error?.name==='AbortError')return 'CANCELLED';
  if(error?.code==='ENOENT')return 'FILE_NOT_FOUND';
  if(error?.code==='EACCES'||error?.code==='EPERM')return 'ACCESS_DENIED';
  if(error?.message==='Cannot retain an unresolved dependency')return 'REVIEW_BLOCKED';
  if(error?.message==='Register head changed')return 'HEAD_CHANGED';
  return 'REGISTER_INVALID';
}
async function remove(file){
  await unlink(file).catch(e=>{if(e.code!=='ENOENT')throw e;});
}

async function readFile(file){
  const before=await lstat(file);
  if(!before.isFile())reject('UNSAFE_FILE');
  const handle=await open(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
  try{
    const stat=await handle.stat();
    if(!stat.isFile()||stat.dev!==before.dev||stat.ino!==before.ino||stat.nlink!==1)reject('UNSAFE_FILE');
    if(process.platform!=='win32'&&((stat.mode&0o077)!==0||stat.uid!==process.getuid()))reject('PRIVATE_FILE_REQUIRED');
    if(!stat.size||stat.size>registerLimits.bytes)reject('FILE_SIZE');
    const data=Buffer.alloc(stat.size+1);
    let at=0;
    while(at<data.length){
      const {bytesRead}=await handle.read(data,at,data.length-at,at);
      if(!bytesRead)break;
      at+=bytesRead;
    }
    if(at!==stat.size)reject('FILE_CHANGED');
    return new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,at));
  }finally{await handle.close();}
}

async function writeAtomic(file,journal,original,signal){
  const tmp=join(dirname(file),'.'+basename(file)+'.'+randomUUID()+'.tmp');
  const data=Buffer.from(JSON.stringify(journal));
  if(data.length>registerLimits.bytes)reject('FILE_SIZE');
  const handle=await open(tmp,'wx',0o600);
  try{
    try{await handle.writeFile(data);await handle.sync();}finally{await handle.close();}
    signal?.throwIfAborted();
    if(original===null){
      // A hard link publishes a fully written file without replacing a path.
      await link(tmp,file).catch(e=>{if(e.code==='EEXIST')reject('FILE_EXISTS');throw e;});
    }else{
      if(await readFile(file)!==original)reject('FILE_CHANGED');
      signal?.throwIfAborted();
      await rename(tmp,file);
    }
  }finally{await remove(tmp);}
  if(process.platform!=='win32'){
    const dir=await open(dirname(file),'r');
    try{await dir.sync();}finally{await dir.close();}
  }
}
async function exclusive(file,fn){
  const lock=file+'.lock';
  const handle=await open(lock,'wx',0o600).catch(e=>{if(e.code==='EEXIST')reject('FILE_BUSY');throw e;});
  try{return await fn();}
  finally{
    await handle.close();
    await remove(lock);
  }
}

export function storeAt(path){
  if(!path||typeof path!=='string')reject('SELECT_FILE');
  const file=resolve(path);
  return Object.freeze({
    async read({signal,at,expectedHead}={}){
      signal?.throwIfAborted();
      const raw=await readFile(file);
      const journal=parseRegister(raw);
      if(expectedHead!==undefined&&expectedHead!==journal.head)reject('HEAD_CHANGED');
      return openRegister(journal,{signal,at});
    },
    create(journal,{signal}={}){
      return exclusive(file,async()=>{
        const verified=await openRegister(journal,{signal});
        await writeAtomic(file,verified.journal,null,signal);
        return verified;
      });
    },
    append(payload,{expectedHead,signal,addOnly=false}={}){
      return exclusive(file,async()=>{
        signal?.throwIfAborted();
        const raw=await readFile(file);
        const journal=parseRegister(raw);
        if(expectedHead!==journal.head)reject('HEAD_CHANGED');
        let event=payload;
        if(addOnly){
          const {view}=await openRegister(journal,{signal});
          if(view.entries.has(payload.id))reject('DUPLICATE_ID');
          event={op:'revise',asOf:view.asOf,entries:[payload]};
        }
        const updated=await appendRegister(journal,event,{expectedHead,signal});
        await writeAtomic(file,updated.journal,raw,signal);
        return updated;
      });
    }
  });
}
