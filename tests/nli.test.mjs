import { createLocalNli, classify } from '../experiments/nli/adapter.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';

test('local experimental model admits competing judgments without interpreting scores as truth',()=>{
  assert.equal(classify([.81,.1,.09]).relation,'SUPPORTS');
  assert.equal(classify([.81,.1,.09],true).relation,'UNRELATED');
  assert.equal(classify([.01,.02,.97],true).relation,'CONTRADICTS');
  assert.throws(()=>classify([.5,.4,.7]));
  assert.throws(()=>classify([.5,.5,NaN]));
});

test('missing offline tooling fails closed without installing or fetching anything',async()=>{
  await assert.rejects(createLocalNli({assets:'.',python:'./missing-offline-python'}),/unavailable/);
});
