import {describe,expect,it} from 'vitest';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {comparePackVersions,packCanonicalPayload,packFloorViolations,packInForce,packReviewerRoles,
 REGIONAL_PACKS,rulesForAsset,validateRulePack,type RulePack} from './index.js';

const signed=(pack:Omit<RulePack,'signature'>):RulePack=>({...pack,
 signature:{alg:'ed25519',keyId:'release-key-2026',value:'A'.repeat(64)}});

const basePack=():Omit<RulePack,'signature'>=>({
 formatVersion:1,id:'eg.test.pack',version:'1.0.0',jurisdiction:'EG',industry:'LIFE_SCIENCES',
 effective_from:'2026-12-10',effective_to:null,owner:'Ahmed Zayed',channels:['EMAIL','WEB'],
 rules:[{id:'T-1',severity:'BLOCKER',
  applies_to:{assetTypes:['COPY'],channels:['EMAIL'],claimTopics:['promotion']},
  check:{kind:'REQUIRE_SECTION',params:{section:'disclaimer'}},
  required_evidence:['disclaimer text'],required_reviewer_role:'regulatory_reviewer',
  remediation:'Add the disclaimer before review.'}],
 vocabulary:[],kpi_defaults:[],disclaimers:[],
 sources:[{title:'A regulation',publisher:'A regulator',url:'https://example.invalid/a.pdf',retrievedOn:'2026-12-10'}],
});

describe('E53 pack schema',()=>{
 it('accepts a signed pack and refuses an unsigned one before anything else',()=>{
  expect(validateRulePack(signed(basePack())).ok).toBe(true);
  const unsigned=validateRulePack(basePack());
  expect(unsigned.ok).toBe(false);
  if(!unsigned.ok)expect(unsigned.errors.join(' ')).toContain('signature is required');
 });
 it('names the field for a bad version, date, channel, rule field or source',()=>{
  const bad=validateRulePack(signed({...basePack(),version:'1.0',channels:['PIGEON'] as never,
   sources:[{title:'x',publisher:'y',url:'http://insecure.example',retrievedOn:'10/12/2026'}]}));
  expect(bad.ok).toBe(false);
  if(!bad.ok){
   const text=bad.errors.join(' ');
   for(const expected of ['version must be major.minor.patch','unknown channel PIGEON','url must be an https address',
    'retrievedOn must be a YYYY-MM-DD date'])expect(text).toContain(expected);
  }
  const rule=basePack();
  const broken=validateRulePack(signed({...rule,rules:[{...rule.rules[0]!,severity:'INFO' as never}]}));
  expect(broken.ok).toBe(false);
 });
 it('refuses a duplicate rule id and an effect other than ADD',()=>{
  const pack=basePack();
  const duplicated=validateRulePack(signed({...pack,rules:[pack.rules[0]!,pack.rules[0]!]}));
  expect(duplicated.ok).toBe(false);
  if(!duplicated.ok)expect(duplicated.errors.join(' ')).toContain('is used twice');
  const removing=validateRulePack(signed({...pack,rules:[{...pack.rules[0]!,effect:'REMOVE' as never}]}));
  expect(removing.ok).toBe(false);
 });
});

describe('E53 platform floors',()=>{
 it('rejects a pack that waives each of the four floors, naming the floor',()=>{
  for(const floor of ['CONSENT','EXACT_APPROVAL','TENANT_SCOPE','MAKER_NOT_CHECKER'] as const){
   const pack=signed({...basePack(),rules:[{...basePack().rules[0]!,waives:[floor]}]});
   const violations=packFloorViolations(pack);
   expect(violations.join(' '),floor).toContain(floor);
  }
 });
 it('rejects a waiver in disguise and an audience allow',()=>{
  const disguised=signed({...basePack(),rules:[{...basePack().rules[0]!,check:{kind:'HUMAN_CHECK',params:{waive:'CONSENT'}}}]});
  expect(packFloorViolations(disguised).join(' ')).toContain('waive parameter');
  const allow=signed({...basePack(),rules:[{...basePack().rules[0]!,check:{kind:'BLOCK_AUDIENCE',params:{allow:true as unknown as string}}}]});
  expect(packFloorViolations(allow).join(' ')).toContain('would allow an audience');
 });
 it('passes a pack that only adds review',()=>{
  expect(packFloorViolations(signed(basePack()))).toEqual([]);
 });
});

describe('E53 pack helpers',()=>{
 it('compares versions and decides whether a pack is in force',()=>{
  expect(comparePackVersions('1.0.0','1.0.1')).toBeLessThan(0);
  expect(comparePackVersions('2.0.0','1.9.9')).toBeGreaterThan(0);
  expect(comparePackVersions('1.2.3','1.2.3')).toBe(0);
  expect(packInForce({effective_from:'2026-01-01',effective_to:'2026-12-31'},'2026-12-31')).toBe(true);
  expect(packInForce({effective_from:'2026-01-01',effective_to:'2026-12-31'},'2027-01-01')).toBe(false);
 });
 it('produces the same canonical payload whatever order the keys arrive in',()=>{
  const a=signed(basePack());
  const b=JSON.parse(JSON.stringify({signature:a.signature,rules:a.rules,sources:a.sources,owner:a.owner,
   channels:a.channels,effective_to:a.effective_to,effective_from:a.effective_from,industry:a.industry,
   jurisdiction:a.jurisdiction,version:a.version,id:a.id,formatVersion:a.formatVersion,
   vocabulary:a.vocabulary,kpi_defaults:a.kpi_defaults,disclaimers:a.disclaimers})) as RulePack;
  expect(packCanonicalPayload(a)).toBe(packCanonicalPayload(b));
  expect(packCanonicalPayload(a)).not.toContain('signature');
 });
 it('lists the reviewer roles a pack adds and the rules that apply to one asset',()=>{
  const pack=signed({...basePack(),rules:[{...basePack().rules[0]!,required_reviewer_role:'medical_reviewer'},
   {...basePack().rules[0]!,id:'T-2'}]});
  expect(packReviewerRoles(pack)).toEqual(['medical_reviewer','regulatory_reviewer']);
  expect(rulesForAsset(pack,{type:'COPY',channel:'EMAIL',claimTopics:['promotion']})).toHaveLength(2);
  expect(rulesForAsset(pack,{type:'VIDEO',channel:'EMAIL',claimTopics:['promotion']})).toHaveLength(0);
 });
});

describe('E53 the three regional packs',()=>{
 it.each(REGIONAL_PACKS.map(p=>[p.id,p] as const))('%s validates once signed and carries dated sources',(id,pack)=>{
  const parsed=validateRulePack(signed(pack));
  expect(parsed.ok,parsed.ok?'':parsed.errors.join('; ')).toBe(true);
  expect(pack.owner).toBe('Ahmed Zayed');
  expect(pack.sources.length).toBeGreaterThan(0);
  for(const source of pack.sources){
   expect(source.url.startsWith('https://')).toBe(true);
   expect(source.retrievedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  }
  expect(packFloorViolations(signed(pack))).toEqual([]);
  expect(id).toBe(pack.id);
 });
 it('ships unsigned, so an unsigned file cannot be activated by accident',()=>{
  for(const pack of REGIONAL_PACKS)expect(validateRulePack(pack).ok).toBe(false);
 });
});

describe('E53 validation CLI (criterion 5)',()=>{
 const run=(pack:unknown)=>{
  const dir=mkdtempSync(join(tmpdir(),'pack-'));
  const file=join(dir,'pack.json');
  writeFileSync(file,JSON.stringify(pack));
  try{
   return{code:0,out:execFileSync(process.execPath,['scripts/validate-pack.mjs',file],{encoding:'utf8'})};
  }catch(error){
   const e=error as {status?:number;stderr?:string;stdout?:string};
   return{code:e.status??1,out:(e.stdout??'')+(e.stderr??'')};
  }
 };
 it('validates a third-party pack without reading platform source, and rejects an unsigned one',()=>{
  const good=run(signed(basePack()));
  expect(good.code).toBe(0);
  expect(good.out).toContain('VALID eg.test.pack@1.0.0');
  const unsigned=run(basePack());
  expect(unsigned.code).toBe(1);
  expect(unsigned.out).toContain('INVALID');
  expect(unsigned.out).toContain('signature is required');
 });
 it('rejects a floor waiver from the command line too',()=>{
  const waiver=run(signed({...basePack(),rules:[{...basePack().rules[0]!,waives:['CONSENT']}]}));
  expect(waiver.code).toBe(1);
  expect(waiver.out).toContain('platform floor');
  expect(waiver.out).toContain('CONSENT');
 });
});
