import {execFileSync} from 'node:child_process';
import {existsSync,readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe,expect,it} from 'vitest';
import {hasPilotArabic} from './pilot-messages.js';

/**
 * Every key a copy lane wrote must be in the one catalogue, or the lane's branch is red on arrival and stays red.
 * The fold step is packages/contracts/scripts/fold-arabic-keys.mjs; this test is the same check the script runs with
 * --check, so CI fails on an unfolded lane file rather than on the symptom.
 */
/** Walk up from the runner's cwd until the repository root is found, so the check does not depend on which package
 * vitest starts in. */
const repo=(()=>{let dir=process.cwd();for(let i=0;i<5;i++){if(existsSync(join(dir,'prisma','schema.prisma')))return dir;dir=join(dir,'..');}return process.cwd();})();
const lanesDir=join(repo,'apps','web','src','lib','arabic-keys');
const ARABIC=/[\u0600-\u06FF]/;
const placeholders=(text:string)=>[...new Set(text.match(/\{[a-zA-Z0-9_]+\}/g)??[])].sort().join(',');

const laneFiles=existsSync(lanesDir)?readdirSync(lanesDir).filter(n=>n.endsWith('.json')).sort():[];
const laneEntries:{file:string;english:string;arabic:string}[]=laneFiles.flatMap(file=>{
 const parsed=JSON.parse(readFileSync(join(lanesDir,file),'utf8')) as Record<string,string>;
 return Object.entries(parsed).map(([english,arabic])=>({file,english,arabic:arabic as string}));
});

describe('copy-lane Arabic keys are folded into the catalogue',()=>{
 it('has no lane file that is not folded yet',()=>{
  // A key with no Latin letters outside its placeholders and an identical value needs no entry: the English fallback
  // renders it the same, so the fold skips it on purpose rather than adding a non-Arabic value.
  const needsNoEntry=(e:{english:string;arabic:string})=>e.arabic===e.english&&!(e.english.replace(/\{[a-zA-Z0-9_]+\}/g,'').match(/[A-Za-z]/g)??[]).length;
  const unfolded=laneEntries.filter(e=>!needsNoEntry(e)&&!hasPilotArabic(e.english)).map(e=>e.file+': '+e.english);
  expect(unfolded).toEqual([]);
 });

 it('gives every lane key a non-empty Arabic value with Arabic letters',()=>{
  // A key with no Latin letters outside its placeholders is a format template rather than prose, so an identical
  // value is correct there. A key with real English words and no Arabic letters is an untranslated string.
  const bad=laneEntries.filter(e=>{
   if(typeof e.arabic!=='string'||!e.arabic.trim())return true;
   if(ARABIC.test(e.arabic))return false;
   return (e.english.replace(/\{[a-zA-Z0-9_]+\}/g,'').match(/[A-Za-z]/g)??[]).length>0;
  }).map(e=>e.file+': '+e.english);
  expect(bad).toEqual([]);
 });

 it('keeps the placeholder convention: the same placeholders in English and Arabic',()=>{
  const bad=laneEntries.filter(e=>placeholders(e.english)!==placeholders(e.arabic))
   .map(e=>e.file+': '+e.english+' ['+placeholders(e.english)+'] vs ['+placeholders(e.arabic)+']');
  expect(bad).toEqual([]);
 });

 it('never lets two lanes give one English key two different Arabic values',()=>{
  const byKey=new Map<string,Set<string>>();
  for(const e of laneEntries){
   const seen=byKey.get(e.english)??new Set<string>();
   seen.add(e.arabic);
   byKey.set(e.english,seen);
  }
  expect([...byKey].filter(([,values]:[string,Set<string>])=>values.size>1).map(([key]:[string,Set<string>])=>key)).toEqual([]);
 });

 it('runs the fold script in check mode and expects it to agree',()=>{
  const script=join(repo,'packages','contracts','scripts','fold-arabic-keys.mjs');
  expect(existsSync(script)).toBe(true);
  const run=()=>{try{execFileSync(process.execPath,[script,'--check'],{encoding:'utf8'});return 0;}catch(error){return (error as {status?:number}).status??1;}};
  expect(run()).toBe(0);
 });
});
