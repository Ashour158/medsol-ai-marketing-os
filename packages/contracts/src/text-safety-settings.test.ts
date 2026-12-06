import {describe,expect,it} from 'vitest';
import {CreateCampaignCommandSchema,hasUnsafeTextCharacters,CAMPAIGN_NAME_MAX_LENGTH} from './commands.js';
import {validateSetting,SETTINGS_SCHEMA} from './launch-settings.js';

const base={commandId:'c',organizationId:'o',correlationId:'k',code:'SPRING-26',objectiveId:'obj'};
describe('campaign name and invite text safety',()=>{
 it('bounds the campaign name length',()=>{
  expect(CreateCampaignCommandSchema.parse({...base,name:'  Spring launch  '}).name).toBe('Spring launch');
  expect(CreateCampaignCommandSchema.safeParse({...base,name:'x'.repeat(CAMPAIGN_NAME_MAX_LENGTH)}).success).toBe(true);
  expect(CreateCampaignCommandSchema.safeParse({...base,name:'x'.repeat(CAMPAIGN_NAME_MAX_LENGTH+1)}).success).toBe(false);
 });
 it('rejects control and bidi override / isolate characters',()=>{
  for(const bad of ['Spring\u0000','Spr\ning','Tab\there','Ev‮il','Ev‪il','Is⁦o','Is⁩o','Del\u007F'])
   expect(CreateCampaignCommandSchema.safeParse({...base,name:bad}).success,JSON.stringify(bad)).toBe(false);
  expect(CreateCampaignCommandSchema.safeParse({...base,name:'إطلاق الربيع – Ümlaut'}).success).toBe(true);
  expect(hasUnsafeTextCharacters('a@b.co‮')).toBe(true);expect(hasUnsafeTextCharacters('a@b.co')).toBe(false);
 });
});
describe('integrations.measurementAccounts setting',()=>{
 it('is an operations-managed Safety setting with help text',()=>{
  expect(SETTINGS_SCHEMA.find(s=>s.key==='integrations.measurementAccounts')).toMatchObject({type:'string[]',default:[],editPermission:'operations:manage',section:'Safety',help:expect.stringContaining('analytics.ga4:')});
 });
 it('accepts only <measurement connector>:<account> entries',()=>{
  expect(validateSetting('integrations.measurementAccounts',['analytics.ga4:123456',' ads.google:1234567890 ','ads.meta:act_123','crm.hubspot:utm_campaign'])).toEqual({ok:true,value:['analytics.ga4:123456','ads.google:1234567890','ads.meta:act_123','crm.hubspot:utm_campaign']});
  for(const bad of [['social.meta:1'],['analytics.ga4:'],['analytics.ga4:../x'],'x',[1]])expect(validateSetting('integrations.measurementAccounts',bad).ok).toBe(false);
 });
});
