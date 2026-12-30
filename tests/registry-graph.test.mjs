import assert from 'node:assert/strict';
import test from 'node:test';
import {registerExample} from '../public_src/next/registry-demo.js';
import {chain} from '../public_src/next/registry-fixture.js';
import {registerGraph,dependencyPath} from '../public_src/next/registry-graph.js';
import {startRegister,openRegister} from '../public_src/next/registry.js';

test('graph replays both editions and keeps declared dependencies separate from evidence',async()=>{
  const {journal,view}=await registerExample();
  const g=registerGraph(view);
  assert.deepEqual(registerGraph((await openRegister(journal)).view),g);
  assert.equal(g.head,journal.head);
  assert.equal(g.automaticApproval,false);
  assert.equal(g.authenticityChecked,false);
  assert.equal(g.truncated,false);
  assert.equal(new Set(g.nodes.map(n=>n.id)).size,g.nodes.length);
  assert.equal(new Set(g.edges.map(e=>e.id)).size,g.edges.length);
  const nodes=Object.fromEntries(g.nodes.map(n=>[n.id,n]));
  for(const {from,to} of g.edges)assert(nodes[from]&&nodes[to]);
  const decision=g.edges.find(e=>e.to==='entry:BOT-02'&&e.relation==='RECORDED_FOR');
  assert.equal(decision.stale,true);
  assert.equal(nodes[decision.from].sequence,2);
  assert.equal(nodes[decision.to].status,'SUPPORTED');
  const rel=g.edges.find(e=>e.relation==='REPLACES_SNAPSHOT');
  assert.equal(nodes[rel.from].version,view.report.after.documents[0].version);
  assert.equal(nodes[rel.to].version,view.report.before.documents[0].version);
  for(const [side,kind,count] of [['before','SUPPORTS','12'],['after','CONTRADICTS','20']]){
    const link=g.edges.find(e=>e.side===side&&e.relation===kind&&e.to==='entry:SPEC-17');
    assert.equal(link.origin,'rule');
    const frag=nodes[link.from];
    const source=(side==='after'?view.documents:view.beforeDocuments).get(frag.documentId);
    assert(source.text.slice(frag.start,frag.end).includes(count));
    assert.equal(frag.offsetUnit,'utf16');
    assert.equal(frag.page,null);
  }
  assert.deepEqual(g.edges.filter(e=>e.relation==='DEPENDS_ON').map(e=>e.origin),Array(3).fill('declared'));
  assert.doesNotMatch(JSON.stringify(g),/Simulated|Fictional|Incoming|parts per batch|Attach the|packet|warehouse files/);
  const before=registerGraph((await openRegister(journal,{at:2})).view);
  assert(!before.nodes.some(n=>n.id===rel.from));
  assert(!before.edges.find(e=>e.stale));
});

test('one visible path crosses the selected entry while a disconnected record stays isolated',async()=>{
  const {view}=await registerExample('es');
  const path=['SPEC-17','CL-04','DEC-08','BOT-02'];
  for(const id of path)assert.deepEqual(dependencyPath(view,id),path);
  assert.deepEqual(dependencyPath(view,'LOG-03'),['LOG-03']);
});

test('shared excerpts have only one extraction edge per side and a restriction cannot give support',async()=>{
  const {start}=chain();
  start.documents[0].text+='\n* Excluding containers with broken seals.';
  start.entries.push({...start.entries[0],id:'COPY',watch:['WH-03']});
  const {view}=await startRegister(start);
  const {edges}=registerGraph(view);
  const matches=edges.filter(e=>e.side==='after'&&e.relation==='SUPPORTS'&&e.from.startsWith('fragment:SOP-17:'));
  assert.equal(matches.length,2);
  const origins=edges.filter(e=>e.side==='after'&&e.from===matches[0].from&&e.relation==='EXTRACTED_FROM');
  assert.equal(origins.length,1);
  assert.equal(origins[0].origin,'extracted');
  assert(edges.some(e=>e.relation==='WATCHES'&&e.to==='document:WH-03'&&e.origin==='declared'));
  const restrictions=edges.filter(e=>e.side==='after'&&e.to==='entry:COPY'&&e.relation==='REQUIRES_CONTEXT');
  assert.equal(restrictions.length,1);
  assert.notEqual(restrictions[0].from,matches[0].from);
  assert.equal(restrictions[0].kind,'context');
});
