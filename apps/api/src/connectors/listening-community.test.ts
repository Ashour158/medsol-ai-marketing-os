import {describe,expect,it,vi} from 'vitest';
import {SocialCommunityCaseService,purgeCommunityListeningEvidence} from '../social-community-case.service.js';

function fixtures(){
 const audit=vi.fn(async()=>({}));
 const persist=vi.fn(async({data}: {data:Record<string,unknown>})=>data);
 const remove=vi.fn(async()=>({count:1}));
 const tx={
  $queryRaw:vi.fn(async()=>[]),
  user:{findFirst:vi.fn(async()=>({role:'ADMIN',tenantRoleDefinitionId:null,templateKey:null}))},
  brand:{findFirst:vi.fn(async()=>({id:'brand-a'}))},
  integrationConnection:{findFirst:vi.fn(async()=>({id:'connection-a'}))},
  providerAccountObservation:{findFirst:vi.fn(async()=>({providerAccountRef:'123456'}))},
  settingsDocument:{findUnique:vi.fn(async()=>({values:{
   'features.killSwitchExternalEffects':false,'integrations.liveConnectors':['listening.meta'],
   'community.listeningRetentionDays':3,
  }}))},
  socialCommunityCase:{findUnique:vi.fn(async()=>null),create:vi.fn(async({data})=>({
   ...data,status:'OPEN',reviewRound:null,slaEscalatedAt:null,closedAt:null,version:1,
  }))},
  socialCommunityListeningEvidence:{create:persist,findMany:vi.fn(async()=>[{id:'expired'}]),deleteMany:remove},
  auditEvent:{create:audit},
 };
 const db={$transaction:async(fn:(t:typeof tx)=>unknown)=>fn(tx)} as never;
 const service=new SocialCommunityCaseService(db);
 const transport=vi.fn(async (url:URL)=>Response.json(url.pathname.endsWith('/feed')?
  {data:[{comments:{data:[{id:'1234_5678',message:'Can you help? PRIVATE-DISCUSSION'}]}}]}:{data:[]}));
 service.connectorTransport=transport;
 return{service,tx,transport,persist,audit,remove,db};
}

const identity={organizationId:'org-a',userId:'actor-a',subject:'oidc-a',role:'ADMIN',email:'admin@example.test'};
const request={brandId:'brand-a',source:'META',connectionId:'connection-a',discussionId:'meta-comment-1234_5678'};
const enabled={MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:'listening.meta',MARKETING_CONNECTOR_META_TOKEN:'test-token-value-not-real'};

describe('R7c provider discussion retention',()=>{
 it('gates the read and keeps only bounded provider provenance until expiry',async()=>{
  const w=fixtures();
  w.service.connectorEnv={};
  await expect(w.service.create('org-a',identity,request)).rejects.toThrow('not allowed');
  expect(w.transport).not.toHaveBeenCalled();
  w.service.connectorEnv=enabled;
  await expect(w.service.create('org-a',identity,{...request,discussionId:'meta-comment-9999'})).rejects.toThrow('not observed');
  expect(w.persist).not.toHaveBeenCalled();

  const now=Date.now();
  const row=await w.service.create('org-a',identity,request);
  expect(row).toMatchObject({syntheticOnly:false,externalEffectsAuthorized:false,disposition:'HUMAN_REVIEW_REQUIRED'});
  expect(w.persist).toHaveBeenCalledWith({data:expect.objectContaining({
   organizationId:'org-a',caseId:row.caseId,providerDiscussionRef:request.discussionId,expiresAt:expect.any(Date),
  })});
  expect((w.persist.mock.calls[0]![0].data.expiresAt as Date).getTime()-now).toBeGreaterThanOrEqual(3*86400000);
  expect(JSON.stringify(w.audit.mock.calls)).not.toContain(request.discussionId);
  expect(JSON.stringify(w.tx.socialCommunityCase.create.mock.calls)).not.toContain('PRIVATE-DISCUSSION');
 });

 it('purges only expired references in the tenant and audits the count',async()=>{
  const w=fixtures(),now=new Date();
  expect(await purgeCommunityListeningEvidence(w.db,'org-a',now)).toBe(1);
  expect(w.remove).toHaveBeenCalledWith({where:{organizationId:'org-a',id:{in:['expired']},expiresAt:{lte:now}}});
  expect(w.audit).toHaveBeenCalledWith({data:expect.objectContaining({
   action:'COMMUNITY_LISTENING_EVIDENCE_PURGED',after:{count:1},
  })});
 });
});
