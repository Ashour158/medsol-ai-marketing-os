#!/usr/bin/env node
// Part XVII XVII.7 pack validation CLI. A third party authors a pack with this and the published schema, without
// reading platform source. Usage: node scripts/validate-pack.mjs path/to/pack.json
import {readFileSync} from 'node:fs';
import {packCanonicalPayload,packFloorViolations,validateRulePack} from '../dist/rule-packs.js';

const [, , file] = process.argv;
if(!file){
 console.error('usage: validate-pack <pack.json>');
 process.exit(2);
}
let raw;
try{
 raw=JSON.parse(readFileSync(file,'utf8'));
}catch(error){
 console.error('cannot read '+file+': '+(error instanceof Error?error.message:String(error)));
 process.exit(2);
}
const parsed=validateRulePack(raw);
if(!parsed.ok){
 console.error('INVALID '+file);
 for(const error of parsed.errors)console.error('  - '+error);
 process.exit(1);
}
const floors=packFloorViolations(parsed.value);
if(floors.length){
 console.error('REJECTED '+file+' (platform floor)');
 for(const violation of floors)console.error('  - '+violation);
 process.exit(1);
}
const payload=packCanonicalPayload(parsed.value);
console.log('VALID '+parsed.value.id+'@'+parsed.value.version+' ('+parsed.value.rules.length+' rules, '+
 parsed.value.sources.length+' sources, canonical payload '+payload.length+' bytes)');
console.log('signature key id: '+parsed.value.signature.keyId);
process.exit(0);
