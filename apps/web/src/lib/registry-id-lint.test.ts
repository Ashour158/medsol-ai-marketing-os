import {describe,expect,it} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';

// Part XVII (XVII.1, criterion 5): no user-facing string names an engine, workflow, studio, brain or persona ID.
// Comments are stripped first, because the repository's own convention puts the ID in a "// Blueprint: WF96" header
// and that is documentation for us, not copy for a customer.
const ROOTS=['src/features','src/app/app'];
const REGISTRY_ID=/(?<![A-Za-z0-9-])(?:(?:E|WF|S|B)\d{2}|AG-[A-Z]+)(?![A-Za-z0-9-])/g;
// One allowlist entry, and only one: the Core architecture register exists to show the register to auditors.
const ALLOWLIST=[/architecture/i];

const files=(dir:string,out:string[]=[]):string[]=>{
 for(const entry of readdirSync(dir,{withFileTypes:true})){
  const full=resolve(dir,entry.name);
  if(entry.isDirectory())files(full,out);
  else if(/\.(ts|tsx)$/.test(entry.name)&&!entry.name.includes('.test.'))out.push(full);
 }
 return out;
};
const stripComments=(src:string)=>src.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:])\/\/.*$/gm,'$1');

describe('Part XVII XVII.1 no registry IDs in user copy',()=>{
 it('no user-facing copy names a registry ID outside the architecture register',()=>{
  const offenders:string[]=[];
  for(const root of ROOTS)for(const file of files(resolve(process.cwd(),root))){
   if(ALLOWLIST.some(a=>a.test(file)))continue;
   stripComments(readFileSync(file,'utf8')).split('\n').forEach((line,i)=>{
    for(const match of line.matchAll(REGISTRY_ID))offenders.push(file.replace(process.cwd()+'/','')+':'+(i+1)+' '+match[0]);
   });
  }
  expect(offenders).toEqual([]);
 });
 it('keeps the allowlist to the one architecture register',()=>{
  expect(ALLOWLIST).toHaveLength(1);
  expect(ALLOWLIST[0]!.source).toBe('architecture');
 });
});
