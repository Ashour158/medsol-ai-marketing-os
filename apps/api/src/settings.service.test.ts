import {describe,it,expect} from 'vitest';
import {settingsScope,validateSettingsPatch,externalEffectsDenied} from './settings.service.js';
import {auditFilters} from './app-management.service.js';
import {defaultSettings,requiredClaimsReview,requiredApprovalSteps,validateSetting} from '@medsol/contracts';
import {reportCsv,type ReportResult} from './report-catalog.js';
const actor={organizationId:'tenant',userId:'user',email:'u@example.invalid',role:'ANALYST',subject:'oidc'};
describe('C3 settings and audit boundary',()=>{
 it('validates all field types and per-key authorization',()=>{
 const patch={'org.displayName':'Medsol','org.countries':['EG'],'org.industryPacks':['LIFE_SCIENCES'],'org.locale':'en','ai.monthlyBudgetUsd':100,'ai.draftingEnabled':false,'org.timezone':'Africa/Cairo'};
 expect(validateSettingsPatch('ORGANIZATION',patch,['settings:manage'])).toEqual(patch);
 for(const p of [{'org.countries':['Egypt']},{'org.industryPacks':['UNKNOWN']},{'org.locale':'xx'},{'ai.monthlyBudgetUsd':-1},{'ai.draftingEnabled':'true'},{'org.timezone':'unknown'},{'api.key':'secret'},{'org.displayName':'https://example.invalid/webhook'}])expect(()=>validateSettingsPatch('ORGANIZATION',p,['settings:manage'])).toThrow();
 expect(()=>validateSettingsPatch('ORGANIZATION',{'ai.provider':'openai'},['notifications:view'])).toThrow('Marketing permission denied');
 expect(validateSetting('brand.defaultChannels',['social']).ok).toBe(true);
 });
 it('restricts personal settings to the caller and enforces scope',()=>{expect(settingsScope(actor,'USER','')).toEqual({scope:'USER',scopeRef:'user'});expect(()=>settingsScope(actor,'USER','other')).toThrow();expect(()=>settingsScope(actor,'BRAND','../b')).toThrow();expect(()=>validateSettingsPatch('USER',{'ai.provider':'openai'},['settings:manage'])).toThrow();});
 it('kill switch only adds denial and regulated industry adds claims floor',()=>{
 expect(externalEffectsDenied(defaultSettings('ORGANIZATION'),false)).toBe(true);expect(externalEffectsDenied({'features.killSwitchExternalEffects':false},true)).toBe(true);expect(externalEffectsDenied({'features.killSwitchExternalEffects':false},false)).toBe(false);
 const regulated=requiredClaimsReview(['LIFE_SCIENCES']).level==='REGULATED';
 expect(requiredApprovalSteps([],{objectType:'CAMPAIGN',risk:'R2',regulatedClaims:regulated}).map(s=>s.permission)).toContain('claims:review');
 });
 it('bounds audit windows and cursors and escapes CSV formulas',()=>{expect(auditFilters({from:'2026-01-01',to:'2026-03-01',limit:'100'}).limit).toBe(100);for(const q of [{limit:'101'},{from:'2026-01-01',to:'2026-05-01'},{cursor:'../foreign'},{from:'2026-02-30'}])expect(()=>auditFilters(q)).toThrow();const csv=reportCsv({columns:[{key:'x',label:'X'}],rows:['=1','+1','-1','@x'].map(x=>({x}))} as ReportResult);for(const v of ['=1','+1','-1','@x'])expect(csv).toContain('"\''+v+'"');});
});
