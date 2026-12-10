import {describe,expect,it} from 'vitest';
import {OBSERVANCE_CATALOG} from './observance-catalog.js';
import {searchObservances,westernEaster,orthodoxEaster,observancesToIcs,validateCustomObservance} from './observance-calendar.js';
import {INDUSTRY_IDS,INDUSTRY_PACKS,requiredClaimsReview} from './industry-packs.js';

const d=(t:number)=>new Date(t).toISOString().slice(0,10);
const year2026=(extra:Partial<Parameters<typeof searchObservances>[0]>={})=>searchObservances({from:'2026-01-01',to:'2026-12-31',...extra});
const start=(id:string,r=year2026())=>r.occurrences.filter(o=>o.observanceId===id).map(o=>o.startDate);

describe('observance catalog integrity',()=>{
 it('has unique ids, valid industries and valid country codes',()=>{
  const ids=OBSERVANCE_CATALOG.map(o=>o.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(OBSERVANCE_CATALOG.length).toBeGreaterThan(200);
  for(const o of OBSERVANCE_CATALOG){
   expect(o.industries.length).toBeGreaterThan(0);
   for(const i of o.industries)expect(i==='ALL'||(INDUSTRY_IDS as readonly string[]).includes(i)).toBe(true);
   if(o.countries!=='GLOBAL')for(const c of o.countries)expect(c).toMatch(/^[A-Z]{2}$/);
  }
 });
 it('covers every industry pack with at least three relevant moments',()=>{
  for(const id of INDUSTRY_IDS)
   expect(year2026({industries:[id]}).occurrences.filter(o=>o.industries.includes(id)).length,id).toBeGreaterThanOrEqual(3);
 });
});

describe('date rules',()=>{
 it('computes Western and Orthodox Easter',()=>{
  expect(d(westernEaster(2026))).toBe('2026-04-05');
  expect(d(westernEaster(2027))).toBe('2027-03-28');
  expect(d(orthodoxEaster(2026))).toBe('2026-04-12');
  expect(d(orthodoxEaster(2027))).toBe('2027-05-02');
  expect(start('sham-el-nessim')).toEqual(['2026-04-13']);
  expect(start('good-friday')).toEqual(['2026-04-03']);
 });
 it('computes nth-weekday and relative commercial days',()=>{
  expect(start('us-thanksgiving')).toEqual(['2026-11-26']);
  expect(start('black-friday')).toEqual(['2026-11-27']);
  expect(start('cyber-monday')).toEqual(['2026-11-30']);
  expect(start('giving-tuesday')).toEqual(['2026-12-01']);
  expect(start('us-memorial')).toEqual(['2026-05-25']);
  expect(start('mothers-day-may')).toEqual(['2026-05-10']);
  expect(start('world-kidney-day')).toEqual(['2026-03-12']);
  expect(start('ca-victoria')).toEqual(['2026-05-18']);
 });
 it('handles month-long observances and leap years',()=>{
  const bc=year2026().occurrences.find(o=>o.observanceId==='breast-cancer-month')!;
  expect([bc.startDate,bc.endDate,bc.durationDays]).toEqual(['2026-10-01','2026-10-31',31]);
  expect(start('rare-disease-day',searchObservances({from:'2028-01-01',to:'2028-12-31'}))).toEqual(['2028-02-29']);
 });
 it('computes lunar feasts and marks moon-sighting dates as estimated',()=>{
  const r=year2026();
  expect(start('ramadan',r)).toEqual(['2026-02-18']);
  const ramadan=r.occurrences.find(o=>o.observanceId==='ramadan')!;
  expect(ramadan.endDate).toBe('2026-03-19');
  expect(ramadan.dateCertainty).toBe('ESTIMATED');
  expect(start('eid-al-fitr',r)).toEqual(['2026-03-20']);
  expect(start('eid-al-adha',r)).toEqual(['2026-05-27']);
  expect(start('lunar-new-year',r)).toEqual(['2026-02-17']);
  expect(start('mid-autumn',r)).toEqual(['2026-09-25']);
  expect(start('rosh-hashanah',r)).toEqual(['2026-09-12']);
  expect(start('passover',r)).toEqual(['2026-04-02']);
  expect(start('hanukkah',r)).toEqual(['2026-12-05']);
 });
 it('includes multi-day observances that started before the window',()=>{
  const r=searchObservances({from:'2025-01-01',to:'2025-01-05'});
  expect(start('hanukkah',r)).toEqual(['2024-12-26']);
 });
 it('never guesses almanac-dependent feasts',()=>{
  const r=year2026({countries:['IN']});
  expect(start('diwali',r)).toEqual([]);
  expect(r.undated.map(u=>u.observanceId)).toContain('diwali');
 });
});

describe('search and filtering',()=>{
 it('filters by country and keeps global observances unless excluded',()=>{
  const eg=year2026({countries:['eg']});
  expect(eg.occurrences.some(o=>o.observanceId==='eg-july23')).toBe(true);
  expect(eg.occurrences.some(o=>o.observanceId==='sa-national')).toBe(false);
  expect(eg.occurrences.some(o=>o.observanceId==='world-health-day')).toBe(true);
  expect(year2026({countries:['EG'],includeGlobal:false}).occurrences.every(o=>o.countries!=='GLOBAL')).toBe(true);
 });
 it('finds industry-specific days by free-text search',()=>{
  expect(start('national-dna-day',year2026({query:'dna'}))).toEqual(['2026-04-25']);
  expect(year2026({query:'breast cancer'}).occurrences.map(o=>o.observanceId)).toContain('breast-cancer-month');
  expect(year2026({query:'عيد'}).occurrences.length).toBeGreaterThan(0);
 });
 it('ranks industry and country matches above generic ones',()=>{
  const r=searchObservances({from:'2026-04-25',to:'2026-04-25',industries:['LIFE_SCIENCES'],countries:['US']});
  const dna=r.occurrences.find(o=>o.observanceId==='national-dna-day')!,labour=r.occurrences.find(o=>o.observanceId==='eg-sinai');
  expect(dna.relevance).toBeGreaterThan(1);
  expect(labour).toBeUndefined();
 });
 it('can hide somber days from promotional planning and always attaches guidance',()=>{
  expect(year2026({excludeSomber:true}).occurrences.some(o=>o.sensitivity==='SOMBER')).toBe(false);
  const yk=year2026().occurrences.find(o=>o.observanceId==='yom-kippur')!;
  expect(yk.guidance).toMatch(/no promotions/i);
 });
 it('rejects unbounded or malformed input and never creates schedules',()=>{
  expect(()=>searchObservances({from:'2026-01-01',to:'2027-06-01'})).toThrow('400 days');
  expect(()=>searchObservances({from:'2026-02-30',to:'2026-03-01'})).toThrow();
  expect(()=>year2026({countries:['EGY']})).toThrow('ISO');
  expect(()=>year2026({industries:['CRYPTO']})).toThrow('industry');
  expect(()=>year2026({query:'x'.repeat(101)})).toThrow('too long');
  const r=year2026();
  expect(r.schedulesCreated).toBe(false);
  expect(r.externalEffectsAuthorized).toBe(false);
 });
 it('accepts validated tenant observances and rejects unsafe ones',()=>{
  const custom={id:'brand-anniversary',name:'Brand anniversary',category:'COMMERCIAL',countries:['EG'],industries:['RETAIL_ECOMMERCE'],
   rule:{kind:'FIXED',month:6,day:15},sensitivity:'CELEBRATORY',authority:'Tenant'} as const;
  const r=year2026({custom:[custom]});
  expect(r.occurrences.find(o=>o.observanceId==='brand-anniversary')?.source).toBe('TENANT_CUSTOM');
  expect(()=>validateCustomObservance({...custom,rule:{kind:'LUNAR',calendar:'hebrew',month:'Nisan',day:1}})).toThrow();
  expect(()=>validateCustomObservance({...custom,industries:['UNKNOWN']})).toThrow();
 });
 it('exports RFC 5545 all-day events with exclusive end dates',()=>{
  const r=year2026({query:'breast cancer'});
  const ics=observancesToIcs(r.occurrences);
  expect(ics).toContain('BEGIN:VCALENDAR');
  expect(ics).toContain('DTSTART;VALUE=DATE:20261001');
  expect(ics).toContain('DTEND;VALUE=DATE:20261101');
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
 });
});

describe('industry packs',()=>{
 it('defines one pack per industry and only ever escalates claims review',()=>{
  expect(INDUSTRY_PACKS.map(p=>p.id).sort()).toEqual([...INDUSTRY_IDS].sort());
  expect(requiredClaimsReview(['FASHION_APPAREL']).level).toBe('STANDARD');
  expect(requiredClaimsReview(['FASHION_APPAREL','FINANCIAL_SERVICES']).level).toBe('REGULATED');
  expect(requiredClaimsReview(['RETAIL_ECOMMERCE','FOOD_BEVERAGE']).reviewerRoles.length).toBe(2);
 });
});
