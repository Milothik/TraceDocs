import { openLedger } from '../../experiments/pilot/ledger.mjs';
import { parentPort,workerData } from 'node:worker_threads';
const {file,rules,actor,request,gate}=workerData;
const ledger=openLedger(file,rules);
const start=new Int32Array(gate);
parentPort.postMessage('ready');
Atomics.wait(start,0,0,15000);
try{
  const {ticket}=ledger.reserve(actor,request);
  parentPort.postMessage({ticket});
}catch(e){parentPort.postMessage({error:e.message});}
finally{ledger.close();}
