import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {parseRecurrence,recurrenceWindows,sealSeries,readSeries,seriesIdFor,occurrenceKey,occurrenceControl,matchesOccurrence,ownerSubjectDigest} from './wf54-recurring-dag.js';
const org='tenant-a',blueprintId='review-blueprint',ownerId='maker-a';
const recurrence={firstAt:'2026-11-30T08:00:00.000Z',intervalDays:2,count:3,windowMinutes:120};
const grant=()=>sealSeries(org,{schema:'medsol.wf54-recurring.v1',seriesId:seriesIdFor(org,blueprintId,'request-a'),ownerId,ownerSubjectDigest:ownerSubjectDigest(org,'subject-a'),blueprintId,deploymentId:'release-a',releaseDigest:'sha256:'+'a'.repeat(64),revision:1,objective:'Review evidence',market:'Egypt',knowledgeMode:'DISABLED',agentPins:{'MKT-SCI-001':1,'MKT-CMO-001':2},recurrence,workControl:{schema:'medsol.wf54-work-control.v1',startWindow:null,deadlines:[{stepKey:'review',dueMinutes:60}],assignments:[{stepKey:'review',reviewerUserId:'checker-a'}]}});
describe('WF54 bounded recurring workflow contract',()=>{
 it('calculates finite UTC windows with no overlapping execution windows',()=>{
  expect(parseRecurrence(recurrence)).toEqual(recurrence);
  expect(recurrenceWindows(recurrence,new Date('2026-11-29T08:00:00.000Z'))).toEqual([
   {notBefore:'2026-11-30T08:00:00.000Z',expiresAt:'2026-11-30T10:00:00.000Z'},
   {notBefore:'2026-12-02T08:00:00.000Z',expiresAt:'2026-12-02T10:00:00.000Z'},
   {notBefore:'2026-12-04T08:00:00.000Z',expiresAt:'2026-12-04T10:00:00.000Z'}]);
  expect(()=>recurrenceWindows(recurrence,new Date('2026-12-01T00:00:00.000Z'))).toThrow('future');
  expect(()=>recurrenceWindows({...recurrence,count:7,intervalDays:7},new Date('2026-11-29T00:00:00.000Z'))).toThrow('30 days');
 });
 it('rejects invalid cadence, count, dates, excess fields and ambiguous input',()=>{
  for(const bad of [{...recurrence,count:8},{...recurrence,intervalDays:0},{...recurrence,windowMinutes:721},{...recurrence,firstAt:'2026-02-30T08:00:00.000Z'},{...recurrence,firstAt:'2026-11-30T10:00:00+02:00'},{...recurrence,extra:true},null])expect(()=>parseRecurrence(bad)).toThrow();
 });
 it('pins tenant, creator binding, release, work controls and agent revisions across JSON storage',()=>{
  const g=grant(),stored=JSON.parse(JSON.stringify(g));
  expect(readSeries(org,stored,g.seriesId)).toEqual(g);
  expect(readSeries(org,{...stored,agentPins:{'MKT-CMO-001':2,'MKT-SCI-001':1}},g.seriesId).digest).toBe(g.digest);
  expect(()=>readSeries('other',stored,g.seriesId)).toThrow();
  expect(()=>readSeries(org,{...stored,ownerSubjectDigest:ownerSubjectDigest(org,'other')},g.seriesId)).toThrow();
  expect(()=>readSeries(org,{...stored,releaseDigest:'sha256:'+'b'.repeat(64)},g.seriesId)).toThrow();
  expect(()=>readSeries(org,{...stored,agentPins:{'MKT-SCI-001':2}},g.seriesId)).toThrow();
 });
 it('accepts only the exact scheduled occurrence, rejects tampering and cross-series replay',()=>{
  const g=grant(),index=1,key=occurrenceKey(g.seriesId,index);
  const correlationId='r3g-'+createHash('sha256').update(JSON.stringify(['medsol-r3g-run-v1',org,blueprintId,key])).digest('hex');
  const input={blueprintId,requestedBy:ownerId,requestKey:key,deploymentId:g.deploymentId,releaseDigest:g.releaseDigest,revision:g.revision,objective:g.objective,market:g.market,agentPins:g.agentPins,knowledgeMode:g.knowledgeMode,workControl:occurrenceControl(g,index),recurrence:{schema:g.schema,seriesId:g.seriesId,digest:g.digest,index},offlineOnly:true,externalEffectsAuthorized:false,outputPinRequired:true};
  expect(matchesOccurrence(org,g,input,correlationId,g.seriesId)).toBe(true);
  expect(matchesOccurrence(org,g,{...input,objective:'different'},correlationId,g.seriesId)).toBe(false);
  expect(matchesOccurrence(org,g,{...input,workControl:occurrenceControl(g,0)},correlationId,g.seriesId)).toBe(false);
  expect(matchesOccurrence(org,g,{...input,recurrence:{...input.recurrence,index:0}},correlationId,g.seriesId)).toBe(false);
  expect(matchesOccurrence(org,g,input,correlationId,'other')).toBe(false);
  expect(matchesOccurrence(org,g,input,'other',g.seriesId)).toBe(false);
  expect(matchesOccurrence(org,g,{...input,externalEffectsAuthorized:true},correlationId,g.seriesId)).toBe(false);
 });
});
