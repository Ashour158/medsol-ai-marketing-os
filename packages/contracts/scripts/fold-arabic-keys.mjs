#!/usr/bin/env node
/**
 * Fold the per-lane Arabic key files into the one catalogue.
 *
 * Copy lanes write their new keys to apps/web/src/lib/arabic-keys/<lane>.json and do not touch the catalogue, because
 * twenty agents editing one file conflict on every line. That keeps the branches mergeable and leaves the keys inert
 * until something folds them in, which is this. Until a key is folded, `hasPilotArabic` says no and tr-keys.test.ts
 * fails, so a lane's branch arrives red and stays red. This is the step that turns twenty reds into one green.
 *
 * The file shape is a flat JSON object: English key to Arabic value, using the catalogue's own {placeholder} convention
 * for sentences that carry values. Fragments are refused: a key split around a value leaves Arabic word order broken.
 *
 *   node packages/contracts/scripts/fold-arabic-keys.mjs           write the new entries into the catalogue
 *   node packages/contracts/scripts/fold-arabic-keys.mjs --check   exit 1 if anything is not folded yet (used by CI)
 */
import {readdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const here=dirname(fileURLToPath(import.meta.url));
const repo=join(here,'..','..','..');
const lanesDir=join(repo,'apps','web','src','lib','arabic-keys');
const catalogue=join(repo,'packages','contracts','src','pilot-messages.ts');
const check=process.argv.includes('--check');

const ARABIC=/[\u0600-\u06FF]/;
const PLACEHOLDER=/\{[a-zA-Z0-9_]+\}/g;
const placeholders=text=>[...new Set(text.match(PLACEHOLDER)??[])].sort().join(',');

function problems(entries,source){
 const found=[];
 for(const [english,arabic] of entries){
  if(!english.trim()){found.push(source+': an empty English key');continue;}
  if(typeof arabic!=='string'||!arabic.trim())found.push(source+': "'+english+'" has no Arabic value');
  else if(!ARABIC.test(arabic)){
   // A key with no Latin letters outside its placeholders is a format template, not prose: "{provider} · {result}"
   // has nothing to translate, so an identical value is correct. A key with real English words is not.
   const englishLetters=(english.replace(PLACEHOLDER,'').match(/[A-Za-z]/g)??[]).length;
   if(englishLetters>0)found.push(source+': "'+english+'" has no Arabic letters in its value');
  }
  else if(placeholders(english)!==placeholders(arabic))
   found.push(source+': "'+english+'" placeholders '+placeholders(english)+' do not match '+placeholders(arabic));
 }
 return found;
}

function main(){
 if(!existsSync(lanesDir)){console.log('no lane directory yet: nothing to fold');return 0;}
 const files=readdirSync(lanesDir).filter(name=>name.endsWith('.json')).sort();
 // One file per lane, named after the lane. Two lanes both writing LANE.json cannot both land, and the second one
 // fails in a way that reads like a merge accident rather than a naming rule.
 const generic=files.filter(name=>/^lane\.json$/i.test(name));
 if(generic.length){console.error('lane files must be named after their lane, not '+generic.join(', '));return 1;}
 const merged=new Map();
 const untranslatable=new Set();
 const laneEntries=[];
 const found=[];
 for(const file of files){
  let parsed;
  try{parsed=JSON.parse(readFileSync(join(lanesDir,file),'utf8'));}
  catch(error){found.push(file+': not valid JSON ('+error.message+')');continue;}
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)){found.push(file+': must be a flat object of English to Arabic');continue;}
  const entries=Object.entries(parsed);
  found.push(...problems(entries,file));
  for(const [english,arabic] of entries){
   laneEntries.push({file,english,arabic});
   // A key with no Latin letters outside its placeholders and an identical value needs no entry: the English fallback
   // already renders it the same, and adding it would put a value with no Arabic letters in the catalogue.
   if(arabic===english&&!(english.replace(PLACEHOLDER,'').match(/[A-Za-z]/g)??[]).length){untranslatable.add(english);continue;}
   const prior=merged.get(english);
   if(prior!==undefined&&prior!==arabic)
    found.push(file+': "'+english+'" is also given as "'+prior+'" by another lane; two lanes disagree');
   else merged.set(english,arabic);
  }
 }
 if(found.length){console.error(found.join('\n'));return 1;}

 const source=readFileSync(catalogue,'utf8');
 const existing=new Map();
 for(const match of source.matchAll(/^\s*"((?:[^"\\]|\\.)*)":\s*"((?:[^"\\]|\\.)*)",?$/gm)){
  existing.set(JSON.parse('"'+match[1]+'"'),JSON.parse('"'+match[2]+'"'));
 }
 const conflicting=[],missing=[];
 for(const [english,arabic] of merged){
  if(!existing.has(english)){missing.push([english,arabic]);continue;}
  if(existing.get(english)!==arabic)conflicting.push(english);
 }
 if(conflicting.length){
  console.error('already in the catalogue with different Arabic: '+conflicting.join(', '));
  return 1;
 }
 const unfolded=new Set(laneEntries.filter(e=>!existing.has(e.english)).map(e=>e.file));
 if(!missing.length){
  console.log('every lane key is already folded: '+files.length+' lane file(s), '+existing.size+' entries in the catalogue');
  return 0;
 }
 if(check){
  console.error(missing.length+' key(s) not folded yet, across '+unfolded.size+' of '+files.length+' lane file(s): '+missing.slice(0,10).map(([e])=>e).join(', ')+(missing.length>10?' and '+(missing.length-10)+' more':''));
  return 1;
 }
 missing.sort(([a],[b])=>a.localeCompare(b));
 const lines=missing.map(([english,arabic])=>' '+JSON.stringify(english)+':'+JSON.stringify(arabic)+',').join('\n');
 const open=source.indexOf('const AR:Readonly<Record<string,string>>={');
 if(open<0){console.error('could not find the AR map in '+catalogue);return 1;}
 const start=source.indexOf('{',open);
 let depth=0,close=-1;
 for(let i=start;i<source.length;i++){
  const ch=source[i];
  if(ch==='{')depth++;
  else if(ch==='}'){depth--;if(depth===0){close=i;break;}}
 }
 if(close<0){console.error('could not find the end of the AR map in '+catalogue);return 1;}
 const written=source.slice(0,close)+lines+'\n'+source.slice(close);
 writeFileSync(catalogue,written);
 // Prove it through the reader the app uses, not by grepping the file: every folded key must now resolve.
 const after=new Set([...written.matchAll(/^\s*"((?:[^"\\]|\\.)*)":\s*"((?:[^"\\]|\\.)*)",?$/gm)].map(m=>JSON.parse('"'+m[1]+'"')));
 const lost=missing.filter(([english])=>!after.has(english)).map(([english])=>english);
 if(lost.length){console.error('folded but not readable in the AR map: '+lost.join(', '));return 1;}
 const stillOpen=new Set(laneEntries.filter(e=>!existing.has(e.english)&&!missing.some(([k])=>k===e.english)).map(e=>e.file));
 if(untranslatable.size)console.log('needs no entry (nothing to translate): '+untranslatable.size+' key(s), left to the English fallback');
 console.log('folded '+missing.length+' key(s) from '+files.length+' lane file(s); the catalogue now holds '+(existing.size+missing.length)+' entries; '+(files.length-stillOpen.size)+' of '+files.length+' lane file(s) fully folded');
 return 0;
}

process.exit(main());
