import {reviewPolicyChange,currentRule,previousRule} from '../../public_src/next/impact.js';
import {lineGuard} from './guard.mjs';
import assert from 'node:assert/strict';

const claim='Couriers can collect orders.';
const before={text:claim};
const examples=[
  ['appended block','\nThe pickup desk cannot issue passes.',true],
  ['appended sentence',' The pickup desk cannot issue passes.',true],
  ['editorial addition',' This section was typeset in July.',false],
  ['unchanged','',false]
];
for(const [name,addition,mandatory] of examples){
  const input={before,after:{text:claim+addition},claims:[claim]};
  const report=await reviewPolicyChange(input,{rule:previousRule});
  const candidate=await reviewPolicyChange(input,{rule:currentRule});
  const added=lineGuard(input,report).flags.length;
  const review=report.items[0].category!=='UNCHANGED'||added>0;
  const newReview=candidate.items[0].category!=='UNCHANGED';
  console.log(name,{mandatory,review,added,newReview});
  assert.equal(newReview,mandatory);
  assert.equal(report.automaticApproval,false);
  if(name==='appended sentence')assert(review);
  if(!addition)assert(!review);
}
