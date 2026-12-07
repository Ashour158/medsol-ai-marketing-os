import {describe,expect,it} from 'vitest';
import {classifyBuyerIntent} from './social-inbox-classifier.js';
import {simulationFeed,suggestReply,retentionDays,autoReplyEnabled,INBOX_DEFAULT_RETENTION_DAYS} from './social-inbox.service.js';
import {sendMetaReply} from './connectors/inbox-reply-meta.js';
import {readMetaInbox} from './connectors/inbox-meta.js';
import {readTikTokComments} from './connectors/inbox-tiktok.js';
import {ConnectorBlockedError} from './connectors/live-connector-transport.js';

const liveEnv={MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:'inbox.meta,inbox.tiktok,reply.meta',MARKETING_CONNECTOR_META_TOKEN:'fake-token-0123456789',MARKETING_CONNECTOR_TIKTOK_TOKEN:'fake-token-0123456789'};
const noNetwork=async()=>{throw new Error('network must not be touched');};

describe('WF93 buyer-intent classifier',()=>{
 it.each(['How much is it?','What is the price','cost please','Can I book Saturday?','Is it available?','I want to buy'])('EN buyer: %s',t=>expect(classifyBuyerIntent(t).tag).toBe('BUYER_INTENT'));
 it.each(['بكم؟','كم السعر','ما هي التكلفة','أريد حجز موعد','هل المنتج متوفر','السِّعْرُ لو سمحت'])('AR buyer: %s',t=>expect(classifyBuyerIntent(t).tag).toBe('BUYER_INTENT'));
 it.each(['Lovely photos!','رائع جدا','thank you','booklet design is nice'])('general: %s',t=>expect(classifyBuyerIntent(t).tag).toBe('GENERAL'));
 it('is advisory and lists signals',()=>expect(classifyBuyerIntent('price and book?')).toEqual({tag:'BUYER_INTENT',signals:['book','price'],advisory:true,method:'DETERMINISTIC_KEYWORDS'}));
});
describe('WF93 helpers',()=>{
 it('simulation feed is synthetic and stable',()=>{const a=simulationFeed('meta',new Date(0)),b=simulationFeed('meta',new Date(0));expect(a).toEqual(b);expect(a.every(i=>i.providerThreadId.startsWith('sim-'))).toBe(true);expect(simulationFeed('tiktok',new Date()).every(i=>i.channel==='TIKTOK')).toBe(true);});
 it('suggests approved templates first, else built-in text in the thread language',()=>{
  expect(suggestReply('BUYER_INTENT',[{id:'t1',body:'Hi {{leadLink}}',intent:'BUYER_INTENT',status:'APPROVED'}],false)).toMatchObject({templateId:'t1',source:'APPROVED_TEMPLATE'});
  expect(suggestReply('BUYER_INTENT',[{id:'t2',body:'x',intent:'BUYER_INTENT',status:'DRAFT'}],true)).toMatchObject({templateId:null,source:'BUILT_IN_SUGGESTION'});
 });
 it('settings default safely',()=>{expect(retentionDays({})).toBe(INBOX_DEFAULT_RETENTION_DAYS);expect(retentionDays({'inbox.retentionDays':30})).toBe(30);expect(autoReplyEnabled({})).toBe(false);expect(autoReplyEnabled({'inbox.autoReplyTemplates':'true'})).toBe(false);expect(autoReplyEnabled({'inbox.autoReplyTemplates':true})).toBe(true);});
});
describe('WF93 connectors (fake transports only)',()=>{
 it('blocked gate: reads throw before any network, replies record SIMULATED',async()=>{
  await expect(readMetaInbox('123456',null,{ctx:{companySettings:{},env:{},transport:noNetwork}})).rejects.toBeInstanceOf(ConnectorBlockedError);
  await expect(readTikTokComments('biz1',['12345'],{ctx:{companySettings:{},env:{},transport:noNetwork}})).rejects.toBeInstanceOf(ConnectorBlockedError);
  const r=await sendMetaReply({channel:'FACEBOOK',kind:'COMMENT',providerThreadId:'1_2',pageId:null,recipientId:null,simulated:false},'hi',{companySettings:{},env:{},transport:noNetwork},'k');
  expect(r.outcome).toBe('SIMULATED');expect(r.blocks).toContain('DEPLOYMENT_EFFECTS_OFF');
 });
 it('simulation threads never call the provider even when allowed',async()=>{
  const r=await sendMetaReply({channel:'INSTAGRAM',kind:'COMMENT',providerThreadId:'sim-ig-c1',pageId:null,recipientId:null,simulated:true},'hi',{companySettings:{'integrations.liveConnectors':'reply.meta','features.killSwitchExternalEffects':false},env:liveEnv,transport:noNetwork},'k');
  expect(r.outcome).toBe('SIMULATED');
 });
 it('maps Meta inbox payloads to minimal items when allowed',async()=>{
  const urls:string[]=[];
  const transport=async(u:URL)=>{urls.push(u.pathname+u.search);const p=u.pathname;
   const body=p.endsWith('/feed')?{data:[{id:'p',comments:{data:[{id:'1_2',message:'price?',from:{name:'A'},created_time:'2026-12-01T10:00:00+0000'}]}}]}
    :p.endsWith('/conversations')?{data:[{id:'t_1',messages:{data:[{id:'m_1',message:'hello',from:{username:'b',email:'x@y'},created_time:'2026-12-01T11:00:00+0000'}]}}]}:{data:[]};
   return new Response(JSON.stringify(body),{status:200});};
  const settings={'integrations.liveConnectors':'inbox.meta','features.killSwitchExternalEffects':false};
  const items=await readMetaInbox('123456',null,{ctx:{companySettings:settings,env:liveEnv,transport}});
  expect(items.find(i=>i.kind==='COMMENT')).toMatchObject({channel:'FACEBOOK',providerThreadId:'1_2',text:'price?'});
  expect(JSON.stringify(items)).not.toContain('x@y');
  expect(urls.every(u=>u.startsWith('/v'))).toBe(true);
 });
});
