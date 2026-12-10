import {describe,expect,it} from 'vitest';
import {annotationTransition,isSubmissionOverdue,roundSummary,submissionTransition,validateAnnotation,validateSubmission} from './mlr-rounds.js';

describe('Close-out round 2 E40 MLR rules',()=>{
 it('validates review comments',()=>{
  expect(validateAnnotation({anchor:' headline ',comment:'Too strong',reviewRole:'LEGAL',severity:'MUST_FIX'})).toEqual({anchor:'headline',comment:'Too strong',reviewRole:'LEGAL',severity:'MUST_FIX'});
  expect(()=>validateAnnotation({anchor:'h',comment:'ok ok',reviewRole:'SALES',severity:'MUST_FIX'})).toThrow('reviewRole');
  expect(()=>validateAnnotation({anchor:'h',comment:'x',reviewRole:'LEGAL',severity:'MUST_FIX'})).toThrow('comment');
 });
 it('never waives a must-fix and keeps waiving and reopening for reviewers',()=>{
  const open={status:'OPEN',severity:'MUST_FIX'};
  expect(annotationTransition(open,'RESOLVE',false,true)).toBe('RESOLVED');
  expect(()=>annotationTransition(open,'RESOLVE',false,false)).toThrow('collateral:edit');
  expect(()=>annotationTransition(open,'WONT_FIX',true,false)).toThrow('cannot be waived');
  expect(annotationTransition({status:'OPEN',severity:'SUGGESTION'},'WONT_FIX',true,false)).toBe('WONT_FIX');
  expect(()=>annotationTransition({status:'OPEN',severity:'SUGGESTION'},'WONT_FIX',false,true)).toThrow('reviewer');
  expect(annotationTransition({status:'RESOLVED',severity:'MUST_FIX'},'REOPEN',true,false)).toBe('OPEN');
  expect(()=>annotationTransition(open,'REOPEN',true,false)).toThrow('already open');
 });
 it('summarises rounds and approvability',()=>{
  expect(roundSummary([])).toMatchObject({rounds:0,open:0,approvable:true});
  expect(roundSummary([{status:'OPEN',severity:'MUST_FIX',reviewRole:'MEDICAL',round:2},{status:'RESOLVED',severity:'MUST_FIX',reviewRole:'LEGAL',round:1}]))
   .toEqual({rounds:2,open:1,openMustFix:1,openByRole:{MEDICAL:1,LEGAL:0,REGULATORY:0},approvable:false});
 });
 it('tracks regulator submissions through a fixed flow',()=>{
  const now=new Date('2026-12-01T00:00:00Z');
  expect(()=>validateSubmission({authority:'EDA',submittedAt:'2026-12-03'},now)).toThrow('future');
  expect(()=>validateSubmission({authority:'EDA',submittedAt:'2026-11-30',dueAt:'2026-11-29'},now)).toThrow('after');
  expect(validateSubmission({authority:'EDA'},now)).toMatchObject({submissionType:'NOTIFICATION',reference:null,submittedAt:now,dueAt:null});
  expect(()=>submissionTransition('SUBMITTED','QUERIED',{note:'asked'})).toThrow('deadline');
  expect(submissionTransition('QUERIED','SUBMITTED',{note:'answered'}).status).toBe('SUBMITTED');
  expect(()=>submissionTransition('QUERIED','CLEARED',{note:'skip'})).toThrow('cannot become');
  expect(submissionTransition('ACKNOWLEDGED','CLEARED',{note:'done',dueAt:'2027-01-01'}).dueAt).toBeNull();
  expect(()=>submissionTransition('CLEARED','QUERIED',{note:'late',dueAt:'2027-01-01'})).toThrow('cannot become');
  expect(isSubmissionOverdue({status:'QUERIED',dueAt:new Date('2026-11-01')},now)).toBe(true);
  expect(isSubmissionOverdue({status:'CLEARED',dueAt:new Date('2026-11-01')},now)).toBe(false);
 });
});
