import {describe,expect,it} from 'vitest';
import {collateralMaterialContent,collateralSelector,gateRefusal} from './regulated-release-gate.js';

describe('Close-out K8 regulated collateral gate (E40 ↔ X3)',()=>{
 it('derives the rulebook selector from market and audience, falling back to GLOBAL / GENERAL',()=>{
  expect(collateralSelector({market:'eg',audience:'Hospital physicians'})).toEqual({jurisdiction:'EG',productType:'GENERAL',audience:'PROFESSIONAL'});
  expect(collateralSelector({market:'Gulf',audience:'Patients and caregivers'})).toEqual({jurisdiction:'GLOBAL',productType:'GENERAL',audience:'PATIENT_CONSUMER'});
  expect(collateralSelector({market:'US',audience:'everyone'})).toEqual({jurisdiction:'US',productType:'GENERAL',audience:'GENERAL'});
 });
 it('accepts only a complete, valid explicit selector',()=>{
  expect(collateralSelector({market:'US',audience:'x'},{jurisdiction:'SA',productType:'RX_DRUG',audience:'PROFESSIONAL'}))
   .toEqual({jurisdiction:'SA',productType:'RX_DRUG',audience:'PROFESSIONAL'});
  expect(()=>collateralSelector({market:'US',audience:'x'},{jurisdiction:'MARS',productType:'RX_DRUG',audience:'PROFESSIONAL'})).toThrow('regulatory.jurisdiction');
  expect(()=>collateralSelector({market:'US',audience:'x'},{jurisdiction:'US',productType:'RX_DRUG',audience:'PROFESSIONAL',organizationId:'o'})).toThrow('Unknown regulatory field');
  expect(()=>collateralSelector({market:'US',audience:'x'},'US')).toThrow('regulatory must be an object');
 });
 it('maps collateral content to material content: bullets into the body, footer as disclaimer, references kept',()=>{
  expect(collateralMaterialContent({headline:'H',body:'B',bullets:['one','two'],footer:'Prescribing information available',references:['Ref 1','Ref 2']}))
   .toEqual({headline:'H',body:'B\n• one\n• two',claims:[],sections:{disclaimer:'Prescribing information available',references:'Ref 1\nRef 2'}});
  expect(collateralMaterialContent({headline:'H',body:'',bullets:[],footer:'',references:[]})).toEqual({headline:'H',body:'',claims:[],sections:{}});
  expect(collateralMaterialContent({headline:'H',body:'B',bullets:[],footer:'F',references:['R'],sections:{indication:'I',disclaimer:'D',bogus:'x'}}))
   .toEqual({headline:'H',body:'B',claims:[],sections:{indication:'I',disclaimer:'D',references:'R'}});
 });
 it('names the blocking checks in the refusal',()=>{
  expect(gateRefusal({verdict:'BLOCKED',results:[{label:'Safety information present',severity:'BLOCKER',outcome:'FAIL'},{label:'Tone',severity:'WARNING',outcome:'FAIL'}]}))
   .toBe('Regulated review blocked (blocked): Safety information present');
  expect(gateRefusal({verdict:'NO_APPROVED_RULEBOOK',results:[]})).toBe('Regulated review blocked (no approved rulebook): no approved rulebook');
 });
});
