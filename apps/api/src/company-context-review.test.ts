import {describe,expect,it} from 'vitest';
import {CONTEXT_REVIEW_HISTORY_LIMIT,contextReviewHistory} from './company-context-review.js';

const initial={companyName:'Example',description:'Example company',countries:['EG'],languages:['en']};
const first=new Date('2025-01-01T00:00:00Z');
const second=new Date('2025-10-01T00:00:00Z');
const now=new Date('2025-11-01T00:00:00Z');

describe('company context section review history',()=>{
 it('keeps earlier section dates when a newer approved revision changes a different section',()=>{
  const result=contextReviewHistory([
   {version:3,content:{...initial,countries:['AE']},decidedAt:second},
   {version:1,content:initial,decidedAt:first},
  ],now);
  expect(result.sections.find(section=>section.id==='company')).toMatchObject({
   complete:true,stale:true,lastReviewedAt:first.toISOString(),reviewHistory:[{version:1,reviewedAt:first.toISOString()}],
  });
  expect(result.sections.find(section=>section.id==='markets')).toMatchObject({
   complete:true,stale:false,lastReviewedAt:second.toISOString(),
   reviewHistory:[{version:3,reviewedAt:second.toISOString()},{version:1,reviewedAt:first.toISOString()}],
  });
 });

 it('reports a missing current review when the section is incomplete or its last change predates the loaded history',()=>{
  const rows=Array.from({length:CONTEXT_REVIEW_HISTORY_LIMIT+1},(_,index)=>({
   version:CONTEXT_REVIEW_HISTORY_LIMIT+1-index,content:initial,decidedAt:second,
  }));
  const result=contextReviewHistory(rows,now);
  expect(result.historyTruncated).toBe(true);
  expect(result.sections.find(section=>section.id==='company')).toMatchObject({complete:true,lastReviewedAt:null});
  expect(result.sections.find(section=>section.id==='audiences')).toMatchObject({complete:false,lastReviewedAt:null});
 });
});
