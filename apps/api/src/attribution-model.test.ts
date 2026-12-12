import {describe,expect,it} from 'vitest';
import {
 CANNOT_CLAIM,MICRO,attributeConversions,attributionReport,auditRevenueRow,figure,ledgerAttributionReadout,measureLift,parseFigure,sumFigures,
 type CausalDesign,type Conversion,
} from './attribution-model.js';

const evidence=['internal:reviewed-observation-ledger'];
const design=(over:Partial<CausalDesign>={}):CausalDesign=>({
 kind:'RANDOMIZED',designRef:'experiment:holdout-2026-11',exposedPopulation:1000,controlPopulation:1000,
 exposedConversions:50,controlConversions:30,intervalLowBasisPoints:28,intervalHighBasisPoints:371,...over,
});
const conversion=(id:string,touches:Conversion['touches']):Conversion=>({id,touches});
const touch=(touchId:string,at:string,joinKey:string|null='click-1')=>({touchId,at,joinKey});

describe('WF11 a lead count is not an attributed conversion',()=>{
 it('labels each number with the kind it is and derives the claim from that kind',()=>{
  const leads=figure({metric:'LEADS',numberKind:'LEAD_COUNT',value:'420',subject:'CAMPAIGN:cmp-1',evidence});
  const allocation=figure({metric:'CONVERSIONS',numberKind:'CREDIT_ALLOCATION',value:'333334',subject:'TOUCH:linkedin',
   modelId:'LINEAR',windowDays:30,evidence});
  expect(leads).toMatchObject({claim:'OBSERVED',fractional:false,scale:'COUNT',modelId:null});
  expect(allocation).toMatchObject({claim:'ALLOCATION',fractional:true,scale:'MICRO_CREDIT',supportsAttribution:false});
  const report=attributionReport([leads,allocation]);
  expect(report.leadCount).toBe('420');
  expect(report.conversionCount).toBeNull();
  expect(report.allocationMicroCredits).toBe('333334');
  expect(report.attributionValidated).toBe(false);
  expect(report.countsAreNotAttribution).toBe(true);
  expect(report.status).toBe('ALLOCATION_ONLY');
 });

 it('splits one recorded conversion into exact micro-credits that sum to one',()=>{
  const result=attributeConversions({rule:'LINEAR',windowDays:30,evidence,conversions:[conversion('c1',[
   touch('a','2026-11-01T10:00:00Z'),touch('b','2026-11-03T10:00:00Z'),touch('c','2026-11-05T10:00:00Z')])]});
  expect(result.observed).toMatchObject({numberKind:'CONVERSION_COUNT',value:'1',claim:'OBSERVED'});
  expect(result.allocations.map(a=>[a.subject,a.value,a.numberKind])).toEqual([
   ['TOUCH:a','333334','CREDIT_ALLOCATION'],['TOUCH:b','333333','CREDIT_ALLOCATION'],['TOUCH:c','333333','CREDIT_ALLOCATION']]);
  expect(result.allocatedMicroCredits).toBe(MICRO.toString());
  expect(result.unjoined).toBe(0);
  const report=attributionReport([result.observed,...result.allocations],{subjectsAreDisjoint:true});
  expect(report.conversionCount).toBe('1');
  expect(report.allocationMicroCredits).toBe('1000000');
  expect(report.attributionValidated).toBe(false);
  // Without the caller stating that the touches partition one set of conversions, no scalar.
  const unscoped=attributionReport([result.observed,...result.allocations]);
  expect(unscoped.allocationMicroCredits).toBeNull();
  expect(unscoped.ambiguousTotals).toEqual(['CONVERSIONS']);
 });

 it('never allocates a conversion with no verified join, and drops touches older than the window',()=>{
  const result=attributeConversions({rule:'LAST_TOUCH',windowDays:30,evidence,conversions:[
   conversion('unjoined',[touch('a','2026-11-01T10:00:00Z',null),touch('b','2026-11-02T10:00:00Z','')]),
   conversion('windowed',[touch('old','2026-08-01T10:00:00Z'),touch('new','2026-11-05T10:00:00Z')]),
  ]});
  expect(result.unjoined).toBe(1);
  expect(result.observed.value).toBe('1');
  expect(result.allocations.map(a=>[a.subject,a.value])).toEqual([['TOUCH:new','1000000']]);
 });

 it('refuses a conversion id twice, a non-integer credit and an unknown rule',()=>{
  expect(()=>attributeConversions({rule:'LINEAR',windowDays:30,evidence,conversions:[
   conversion('c1',[touch('a','2026-11-01T10:00:00Z')]),conversion('c1',[touch('b','2026-11-01T10:00:00Z')])]})).toThrow('Duplicate');
  expect(()=>figure({metric:'CONVERSIONS',numberKind:'CREDIT_ALLOCATION',value:'1.5',subject:'TOUCH:a',
   modelId:'LINEAR',windowDays:30,evidence})).toThrow('integer');
  expect(()=>attributeConversions({rule:'MIDDLE_TOUCH' as never,windowDays:30,evidence,conversions:[]})).toThrow('Unknown attribution rule');
  expect(()=>figure({metric:'CONVERSIONS',numberKind:'CREDIT_ALLOCATION',value:'1000000',subject:'TOUCH:a',
   modelId:'LINEAR',windowDays:null,evidence})).toThrow('rule and its window');
 });

 it('refuses to total a count and an allocation under the same metric',()=>{
  const counted=figure({metric:'CONVERSIONS',numberKind:'CONVERSION_COUNT',value:'3',subject:'PORTFOLIO',evidence});
  const allocated=figure({metric:'CONVERSIONS',numberKind:'CREDIT_ALLOCATION',value:'2000000',subject:'TOUCH:a',
   modelId:'LAST_TOUCH',windowDays:30,evidence});
  const {lines,mixedMetrics}=sumFigures([counted,allocated]);
  expect(mixedMetrics).toEqual(['CONVERSIONS']);
  expect(lines.map(l=>[l.numberKind,l.value])).toEqual([['CONVERSION_COUNT','3'],['CREDIT_ALLOCATION','2000000']]);
 });
});

describe('WF11 attribution needs a controlled design, not a rule',()=>{
 it('refuses an attributed conversion without a design and refuses a zero-crossing interval',()=>{
  expect(()=>figure({metric:'CONVERSIONS',numberKind:'ATTRIBUTED_CONVERSION',value:'1000000',subject:'TOUCH:linkedin',
   windowDays:30,evidence})).toThrow('controlled design');
  expect(()=>figure({metric:'CONVERSIONS',numberKind:'ATTRIBUTED_CONVERSION',value:'1000000',subject:'TOUCH:linkedin',
   windowDays:30,evidence,design:design({intervalLowBasisPoints:0})})).toThrow('above zero');
  const attributed=figure({metric:'CONVERSIONS',numberKind:'ATTRIBUTED_CONVERSION',value:'1000000',subject:'TOUCH:linkedin',
   windowDays:30,evidence,design:design()});
  expect(attributed).toMatchObject({claim:'CAUSAL',supportsAttribution:true,scale:'MICRO_CONVERSION'});
 });

 it('measures a lift against a control and refuses attribution when the interval includes zero',()=>{
  const strong=measureLift({exposed:{population:1000,conversions:50},control:{population:1000,conversions:30},
   design:{kind:'RANDOMIZED',designRef:'experiment:holdout-2026-11'},subject:'TOUCH:linkedin',windowDays:30,evidence});
  expect(strong.absoluteBasisPoints).toBe(200);
  expect(strong.relativeBasisPoints).toBe(6667);
  expect(strong.lift.design).toMatchObject({intervalLowBasisPoints:28,intervalHighBasisPoints:372});
  expect(strong.supportsAttribution).toBe(true);
  expect(strong.reliable).toBe(true);

  const flat=measureLift({exposed:{population:100,conversions:6},control:{population:100,conversions:5},
   design:{kind:'HOLDOUT',designRef:'experiment:holdout-2026-12'},subject:'TOUCH:search',windowDays:30,evidence});
  expect(flat.lift.design!.intervalLowBasisPoints).toBe(0);
  expect(flat.supportsAttribution).toBe(false);
  expect(flat.note).toContain('includes zero');
  const report=attributionReport([flat.lift]);
  expect(report.status).toBe('COUNTS_ONLY');
  expect(report.attributionValidated).toBe(false);

  expect(()=>measureLift({exposed:{population:0,conversions:0},control:{population:100,conversions:5},
   design:{kind:'HOLDOUT',designRef:'experiment:x'},subject:'TOUCH:search',windowDays:30,evidence})).toThrow('above zero');
 });

 it('keeps reported revenue separate from verified revenue',()=>{
  const reported=figure({metric:'REVENUE',numberKind:'REPORTED_REVENUE',value:'4500000000',subject:'CAMPAIGN:cmp-1',
   currency:'EGP',revenueBasis:'REPORTED',evidence});
  const verified=figure({metric:'REVENUE',numberKind:'REPORTED_REVENUE',value:'4500000000',subject:'CAMPAIGN:cmp-1',
   currency:'EGP',revenueBasis:'CONNECTOR_VERIFIED',evidence});
  expect(reported.claim).toBe('REPORTED');
  expect(verified.claim).toBe('OBSERVED');
  expect(attributionReport([reported]).revenueVerified).toBe(false);
  expect(attributionReport([verified]).revenueVerified).toBe(true);
  expect(attributionReport([reported]).cannotClaim[0]).toContain('reported, not connector-verified');
  expect(()=>figure({metric:'REVENUE',numberKind:'REPORTED_REVENUE',value:'1',subject:'x',currency:null,
   revenueBasis:'REPORTED',evidence})).toThrow('ISO 4217');
  expect(()=>figure({metric:'LEADS',numberKind:'LEAD_COUNT',value:'1',subject:'x',currency:'EGP',evidence}))
   .toThrow('Only reported revenue');
 });

 it('carries the statements the model refuses to make',()=>{
  const report=attributionReport([figure({metric:'LEADS',numberKind:'LEAD_COUNT',value:'7',subject:'PORTFOLIO',evidence})]);
  expect(report.cannotClaim).toEqual(expect.arrayContaining([...CANNOT_CLAIM]));
  expect(report.cannotClaim.join(' ')).toContain('association, not causation');
  expect(report.status).toBe('COUNTS_ONLY');
 });
});

describe('WF11 a stored number cannot relabel itself',()=>{
 it('recomputes the claim and refuses a stored causal claim on an allocation',()=>{
  const stored=figure({metric:'CONVERSIONS',numberKind:'CREDIT_ALLOCATION',value:'1000000',subject:'TOUCH:a',
   modelId:'FIRST_TOUCH',windowDays:30,evidence});
  expect(parseFigure(stored)).toMatchObject({claim:'ALLOCATION',value:'1000000'});
  expect(()=>parseFigure({...stored,claim:'CAUSAL'})).toThrow('may not carry its own claim');
  expect(()=>parseFigure({...stored,scale:'COUNT'})).toThrow('may not carry its own scale');
  expect(()=>parseFigure({...stored,supportsAttribution:true})).toThrow('may not assert attribution support');
  expect(()=>parseFigure({...stored,evidence:[]})).toThrow('evidence');
 });

 it('flags the existing performance row shape when a credit split is shown as leads',()=>{
  const mislabelled=auditRevenueRow({key:'cmp-1|LINKEDIN',leads:2.5,qualified:0.5,customers:0.25,
   labels:['ATTRIBUTION_LAST_TOUCH']});
  expect(mislabelled.violations.filter(v=>v.severity==='ERROR').map(v=>v.code)).toEqual([
   'FRACTIONAL_COUNT_LABELLED_AS_COUNT','ATTRIBUTION_LABEL_ON_ALLOCATION',
   'FRACTIONAL_COUNT_LABELLED_AS_COUNT','ATTRIBUTION_LABEL_ON_ALLOCATION',
   'FRACTIONAL_COUNT_LABELLED_AS_COUNT','ATTRIBUTION_LABEL_ON_ALLOCATION']);
  expect(mislabelled.classification).toEqual([
   {field:'leads',numberKind:'CREDIT_ALLOCATION'},{field:'qualified',numberKind:'CREDIT_ALLOCATION'},
   {field:'customers',numberKind:'CREDIT_ALLOCATION'}]);
  const counted=auditRevenueRow({key:'cmp-1|LINKEDIN',leads:5,qualified:2,customers:1,labels:['ATTRIBUTION_LAST_TOUCH']});
  expect(counted.violations.every(v=>v.severity==='WARNING')).toBe(true);
  expect(counted.violations[0]!.detail).toContain('observed, not attributed');
 });
});

describe('WF11 the reviewed ledger reads as counts and reported money',()=>{
 it('never turns a reviewed lead total into an attributed conversion',()=>{
  const readout=ledgerAttributionReadout('cmp-1',[
   {metricKey:'leads',value:12n,currency:null,sourceReference:'internal:export-1'},
   {metricKey:'qualified_leads',value:4n,currency:null,sourceReference:'internal:export-1'},
   {metricKey:'reported_revenue_micros',value:900n,currency:'EGP',sourceReference:'internal:export-1'},
   {metricKey:'reported_revenue_micros',value:100n,currency:'USD',sourceReference:'internal:export-2'},
  ]);
  expect(readout).toMatchObject({status:'COUNTS_ONLY',leadCount:'12',conversionCount:null,
   allocationMicroCredits:null,attributedConversionsMicro:null,attributionValidated:false,revenueVerified:false,bounded:true});
  expect(readout.revenue).toEqual([{currency:'EGP',value:'900',claim:'REPORTED'},{currency:'USD',value:'100',claim:'REPORTED'}]);
  expect(readout.lines.filter(l=>l.numberKind==='LEAD_COUNT')).toHaveLength(1);
  expect(readout.note).toContain('Lead totals are counts');
  const overLimit=ledgerAttributionReadout('cmp-1',Array.from({length:1001},()=>({metricKey:'leads',value:1n,currency:null,sourceReference:'x'})),1000);
  expect(overLimit).toMatchObject({bounded:false,status:'NO_FIGURES'});
  expect(overLimit.note).toContain('bounded read limit');
 });

 it('refuses to add two different subjects into one scalar',()=>{
  const a=figure({metric:'LEADS',numberKind:'LEAD_COUNT',value:'10',subject:'CAMPAIGN:a',evidence});
  const b=figure({metric:'LEADS',numberKind:'LEAD_COUNT',value:'7',subject:'CAMPAIGN:b',evidence});
  const report=attributionReport([a,b]);
  expect(report.leadCount).toBeNull();
  expect(report.ambiguousTotals).toEqual(['LEADS']);
  expect(report.lines[0]!.subjects).toEqual(['CAMPAIGN:a','CAMPAIGN:b']);
 });
});
