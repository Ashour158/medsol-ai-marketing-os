import {describe,expect,it} from 'vitest';
import {effectiveSettingsWithCompanyCurrency} from './settings.service.js';

const tx=(doc:unknown,profile:unknown)=>({settingsDocument:{findUnique:async()=>doc},governedProfile:{findFirst:async()=>profile}}) as never;
const setup=(currency:string)=>({content:{annualBudget:{amountMinor:100,currency}}});

describe('G1-005 reporting currency default',()=>{
 it('follows the approved company setup until an administrator chooses one',async()=>{
  expect((await effectiveSettingsWithCompanyCurrency(tx(null,setup('EGP')),'o'))['org.currency']).toBe('EGP');
  expect((await effectiveSettingsWithCompanyCurrency(tx({values:{'org.timezone':'Africa/Cairo'}},setup('SAR')),'o'))['org.currency']).toBe('SAR');
 });
 it('keeps an explicit reporting currency over the company setup',async()=>{
  expect((await effectiveSettingsWithCompanyCurrency(tx({values:{'org.currency':'USD'}},setup('EGP')),'o'))['org.currency']).toBe('USD');
 });
 it('falls back to the schema default with no company setup or an unusable currency',async()=>{
  expect((await effectiveSettingsWithCompanyCurrency(tx(null,null),'o'))['org.currency']).toBe('USD');
  expect((await effectiveSettingsWithCompanyCurrency(tx(null,setup('egp')),'o'))['org.currency']).toBe('USD');
 });
});
