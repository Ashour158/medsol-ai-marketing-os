// Blueprint: WF66 (Part XV) daily figure checks.
import {describe,expect,it} from 'vitest';
import {dataQualityFindings,figureFindings,type FigureRow} from './k6-quality.js';

const row=(id:string,day:string,o:Partial<FigureRow>={}):FigureRow=>({id,campaignId:'c1',sourceSystem:'meta',sourceRecordId:id,metricKey:'spend_micros',currency:'EGP',observedAt:new Date(day+'T10:00:00Z'),...o});
describe('WF66 figure checks',()=>{
 it('flags missing days, double imports and currency mismatches, and nothing on clean data',()=>{
  const f=figureFindings([row('a','2026-12-01'),row('b','2026-12-02'),row('b2','2026-12-02'),row('d','2026-12-05'),row('e','2026-12-05',{metricKey:'clicks',currency:null}),row('u','2026-12-05',{currency:'USD'})],new Map([['c1','EGP']]));
  const t=f.map(x=>x.title);
  expect(t).toContain('Missing days in spend_micros');
  expect(f.find(x=>x.title.startsWith('Missing'))!.description).toContain('2026-12-03, 2026-12-04');
  expect(f.find(x=>x.title.startsWith('Possible double import'))).toMatchObject({severity:'HIGH',sourceRef:'Figures:duplicate:c1:spend_micros:meta|2026-12-02'});
  expect(f.find(x=>x.title.startsWith('Currency mismatch'))!.description).toContain('approved plan is in EGP');
  expect(t.filter(x=>x.endsWith('clicks'))).toEqual([]);
  expect(figureFindings([row('a','2026-12-01'),row('b','2026-12-02')],new Map([['c1','EGP']]))).toEqual([]);
 });
 it('without a plan currency, flags only mixed currencies; and joins the existing data-quality findings',()=>{
  expect(figureFindings([row('a','2026-12-01',{currency:'USD'})])).toEqual([]);
  expect(figureFindings([row('a','2026-12-01',{currency:'USD'}),row('b','2026-12-01',{currency:'EGP',sourceSystem:'google'})])[0]!.title).toBe('Currency mismatch in spend_micros');
  const all=dataQualityFindings({staleReservations:[],oldPendingApprovals:[],expiredActiveClaimRefs:[],expiredApprovedMaterials:[],futureObservations:[],figures:[row('a','2026-12-01'),row('b','2026-12-03')]});
  expect(all.map(x=>x.title)).toEqual(['Missing days in spend_micros']);
 });
});
