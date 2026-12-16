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
// Workflow ids run to three digits from Part XVII (WF100, WF101), so the identifier accepts two or three.
const identifier=/(?<![A-Za-z0-9-])(?:(?:E|WF|S|B)\d{2,3}|AG-[A-Z]+)(?![A-Za-z0-9-])/g;

describe('Blueprint source traceability',()=>{
 it.each([
  ['WF92','apps/api/src/ads-launch.service.ts','apps/web/src/features/ads/AdsLaunch.tsx'],
  ['WF93','apps/api/src/social-inbox.service.ts','apps/web/src/features/social-inbox/SocialInbox.tsx'],
  ['WF94','apps/api/src/tracking-links.service.ts','apps/api/src/lead-capture.service.ts','apps/web/src/features/growth/LeadForm.tsx'],
  ['WF95','apps/api/src/revenue-brief.service.ts','apps/web/src/features/growth/RevenueBriefCard.tsx'],
  ['WF96','apps/api/src/copilot.service.ts','apps/api/src/campaign-context.ts','apps/web/src/features/copilot/CopilotPanel.tsx'],
  ['WF97','apps/api/src/cmo-dashboard.service.ts','apps/api/src/production-pipeline.service.ts','apps/web/src/features/cmo/CmoDashboard.tsx'],
 ])('links %s to its primary API and workspace owners',(id,...paths)=>{
  for(const path of paths){
   const header=readFileSync(join(root,path),'utf8').split('\n',1)[0];
   expect(header.startsWith('// Blueprint: '),path).toBe(true);
   expect(header.match(identifier),path).toContain(id);
  }
 });
 it('traces delivered identifiers directly and Part XVIII targets through their existing implementation owners',()=>{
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
  // Part XVIII registers targets before their feature tranches. Trace only these initial
  // states to existing code. A promotion requires a direct implementation reference.
  const foundations={E54:['E38','E06'],E55:['E02','E01'],WF110:['E02','WF50']};
  for(const item of expected){
   if(referenced.has(item.id))continue;
   if(item.state==='PARTIAL'&&Object.hasOwn(foundations,item.id)){
    for(const id of foundations[item.id])expect(referenced.has(id),item.id+' depends on '+id).toBe(true);
    continue;
   }
   if(item.state==='NOT_IMPLEMENTED'&&/^WF1(?:1[1-9]|2[01])$/.test(item.id)){
    const ownerId=item.goal?.match(/^E[0-9]{2}/)?.[0];
    const engine=registry.engines.find(row=>row.id===ownerId);
    expect(engine?.owner,item.id).toBe(item.owner);
    expect(referenced.has(ownerId),item.id+' requires an existing implementation owner').toBe(true);
    continue;
   }
   expect.fail('Missing implementation reference for '+item.id);
  }
  expect(registry.engines.find(({id})=>id==='E26')?.blocker).toContain('Round 7d checks registry identifiers');
 });
});
