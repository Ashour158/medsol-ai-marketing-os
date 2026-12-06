import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe,expect,it} from 'vitest';
import {getBlueprintV2Inventory} from './blueprint-v2.js';

const root=fileURLToPath(new URL('../../../',import.meta.url));

// The registry, generated reports and tests cannot satisfy an implementation reference.
const implementationRoots=[
 'apps/api/src','apps/web/src','packages/agent-runtime/src','packages/domain/src','packages/policy/src',
];
const identifier=/(?<![A-Za-z0-9-])(?:(?:E|WF|S|B)\d{2}|AG-[A-Z]+)(?![A-Za-z0-9-])/g;

describe('Blueprint source traceability',()=>{
 it('references every registry identifier in application or runtime implementation source',()=>{
  const registry=getBlueprintV2Inventory();
  const expected=[...registry.engines,...registry.workflows,...registry.studios,...registry.brains,...registry.personas];
  const referenced=new Set();
  for(const folder of implementationRoots){
   for(const entry of readdirSync(join(root,folder),{recursive:true,withFileTypes:true})){
    if(!entry.isFile()||!/(?<!\.test)(?<!\.spec)\.tsx?$/.test(entry.name)||entry.name.includes('.test-'))continue;
    const source=readFileSync(join(entry.parentPath,entry.name),'utf8');
    for(const id of source.match(identifier)??[])referenced.add(id);
   }
  }
  expect(expected.filter(({id})=>!referenced.has(id)).map(({id})=>id)).toEqual([]);
  expect(registry.engines.find(({id})=>id==='E26')?.blocker).toContain('Round 7d checks registry identifiers');
 });
});
