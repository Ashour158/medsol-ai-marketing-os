import {describe,expect,it} from 'vitest';
import {compileSegment,compileValidatedSegment,containsClearContact,ERASURE_STORES,erasureCertificateDigest,
 erasureCertificatePayload,parseCustomerEvent,validateErasureCertificate,validateSegment,
 type ErasureCertificate,ErasureHash} from './customer-plane.js';

/** A stand-in hash: the digest shape is what this package checks, the API supplies the real sha256. */
const fakeHash:ErasureHash=(payload)=>'sha256:'+payload.length.toString(16).padStart(64,'0');

const validEvent={
 idempotencyKey:'evt-2026-0001-abcd',
 type:'lead.captured',
 occurredAt:'2026-12-10T09:00:00Z',
 retentionClass:'STANDARD',
 subject:'p_abcd1234efgh',
 payload:{source:'LINK:fixture-link',score:12,trial:true},
};

const certificate=():Omit<ErasureCertificate,'digest'>=>({
 certificateId:'cert-0001',organizationId:'org-1',personRef:'p_abcd1234efgh',
 requestedAt:'2026-12-10T09:00:00Z',completedAt:'2026-12-10T09:00:05Z',
 stores:ERASURE_STORES.map(store=>({store,rowsRemoved:store==='PROFILE'?1:0})),
});

describe('E51 event envelope',()=>{
 it('accepts a well formed event and pins the schema version',()=>{
  const parsed=parseCustomerEvent(validEvent);
  expect(parsed.ok).toBe(true);
  if(parsed.ok)expect(parsed.value.schemaVersion).toBe(1);
 });
 it('refuses a payload that carries a clear email or phone',()=>{
  const email=parseCustomerEvent({...validEvent,payload:{email:'someone@example.com'}});
  expect(email.ok).toBe(false);
  if(!email.ok)expect(email.errors.join(' ')).toContain('clear contact value at payload.email');
  const phone=parseCustomerEvent({...validEvent,payload:{note:'call +20 100 132 2512 tomorrow'}});
  expect(phone.ok).toBe(false);
 });
 it('refuses a clear contact value used as a subject',()=>{
  const parsed=parseCustomerEvent({...validEvent,subject:'someone@example.com'});
  expect(parsed.ok).toBe(false);
 });
 it('refuses a bad idempotency key, a bad type, a bad timestamp, an unknown retention class and a wrong schema version',()=>{
  expect(parseCustomerEvent({...validEvent,idempotencyKey:'short'}).ok).toBe(false);
  expect(parseCustomerEvent({...validEvent,type:'Lead Captured'}).ok).toBe(false);
  expect(parseCustomerEvent({...validEvent,occurredAt:'2026-12-10 09:00'}).ok).toBe(false);
  expect(parseCustomerEvent({...validEvent,retentionClass:'FOREVER'}).ok).toBe(false);
  expect(parseCustomerEvent({...validEvent,schemaVersion:2}).ok).toBe(false);
 });
 it('treats a phone-shaped run of digits as a clear contact value and a plain number as safe',()=>{
  expect(containsClearContact('01001322512')).toBe(true);
  expect(containsClearContact('someone@example.com')).toBe(true);
  expect(containsClearContact('lead.captured')).toBe(false);
 });
});

describe('E51 segment grammar',()=>{
 const segment={all:[
  {trait:{key:'country',op:'eq',value:'EG'}},
  {any:[{event:{type:'lead.captured',withinDays:30,minCount:1}},
        {trait:{key:'score',op:'gt',value:10}}]},
 ]};
 it('accepts a bounded nested segment',()=>{
  const parsed=validateSegment(segment);
  expect(parsed.ok).toBe(true);
 });
 it('refuses an unknown operator, an unknown condition and a clear contact value',()=>{
  expect(validateSegment({trait:{key:'country',op:'matches',value:'EG'}}).ok).toBe(false);
  expect(validateSegment({person:{id:'x'}}).ok).toBe(false);
  expect(validateSegment({trait:{key:'email',op:'eq',value:'someone@example.com'}}).ok).toBe(false);
 });
 it('refuses a segment deeper than four levels or wider than the node budget',()=>{
  let deep:unknown={trait:{key:'country',op:'eq',value:'EG'}};
  for(let i=0;i<5;i++)deep={all:[deep]};
  expect(validateSegment(deep).ok).toBe(false);
  const wide={all:Array.from({length:21},()=>({trait:{key:'country',op:'eq',value:'EG'}}))};
  expect(validateSegment(wide).ok).toBe(false);
 });
 it('compiles to parameterised SQL and never interpolates a value',()=>{
  const compiled=compileValidatedSegment(segment);
  expect(compiled.ok).toBe(true);
  if(!compiled.ok)return;
  expect(compiled.value.sql).not.toContain('EG');
  expect(compiled.value.sql).not.toContain('lead.captured');
  expect(compiled.value.sql).toContain('"ProfileTrait"');
  expect(compiled.value.sql).toContain('make_interval(days =>');
  expect(compiled.value.params).toContain('EG');
  expect(compiled.value.params).toContain('lead.captured');
 });
 it('binds an in-list as one parameter per value',()=>{
  const compiled=compileSegment({trait:{key:'country',op:'in',value:['EG','SA','AE']}});
  expect(compiled.params).toEqual(['country','EG','SA','AE']);
  expect(compiled.sql).toContain('IN ($2, $3, $4)');
 });
});

describe('E51 erasure certificate',()=>{
 it('accepts a certificate that names every store and derives its digest',()=>{
  const parsed=validateErasureCertificate(certificate(),fakeHash);
  expect(parsed.ok).toBe(true);
  if(parsed.ok)expect(parsed.value.digest).toBe(fakeHash(erasureCertificatePayload(certificate())));
 });
 it('refuses a certificate that skips a store, repeats one, or carries a wrong digest',()=>{
  const missing={...certificate(),stores:ERASURE_STORES.slice(1).map(store=>({store,rowsRemoved:0}))};
  const missingParsed=validateErasureCertificate(missing,fakeHash);
  expect(missingParsed.ok).toBe(false);
  if(!missingParsed.ok)expect(missingParsed.errors.join(' ')).toContain('missing store PROFILE');
  const repeated={...certificate(),stores:[...certificate().stores,{store:'PROFILE' as const,rowsRemoved:0}]};
  expect(validateErasureCertificate(repeated,fakeHash).ok).toBe(false);
  const wrongDigest=validateErasureCertificate({...certificate(),digest:'sha256:'+'0'.repeat(64)},fakeHash);
  expect(wrongDigest.ok).toBe(false);
 });
 it('derives the same digest whatever order the stores arrive in',()=>{
  const base=certificate();
  const reversed={...base,stores:[...base.stores].reverse()};
  expect(erasureCertificateDigest(base,fakeHash)).toBe(erasureCertificateDigest(reversed,fakeHash));
 });
 it('refuses a completion time before the request',()=>{
  expect(validateErasureCertificate({...certificate(),completedAt:'2026-12-10T08:00:00Z'},fakeHash).ok).toBe(false);
 });
});
