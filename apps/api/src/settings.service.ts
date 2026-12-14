import {X4AdminOperations} from './x4-admin-operations.js';
import {BadRequestException,ConflictException,ForbiddenException,Injectable} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {SETTINGS_SCHEMA,defaultSettings,validateSetting,isIndustryId,requiredClaimsReview,type SettingScope} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
const scopes=['ORGANIZATION','BRAND','USER'] as const;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function settingsScope(actor:VerifiedIdentity,raw:unknown,ref:unknown){
 const scope=(raw??'ORGANIZATION') as SettingScope;
 if(!scopes.includes(scope))throw new BadRequestException('Invalid settings scope');
 if(scope==='ORGANIZATION'){if(ref!==undefined&&ref!=='')throw new BadRequestException('Organization reference must be empty');return{scope,scopeRef:''};}
 if(scope==='USER'){if(ref!==undefined&&ref!==''&&ref!==actor.userId)throw new ForbiddenException('Only your own user settings are accessible');return{scope,scopeRef:actor.userId};}
 if(typeof ref!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(ref))throw new BadRequestException('Brand reference required');
 return{scope,scopeRef:ref};
}
export function validateSettingsPatch(scope:SettingScope,raw:unknown,permissions:readonly string[]){
 if(!object(raw)||!Object.keys(raw).length||Object.keys(raw).length>SETTINGS_SCHEMA.length)throw new BadRequestException('Nonempty settings patch required');
 const patch:Record<string,unknown>={};
 for(const [key,value] of Object.entries(raw)){
  const def=SETTINGS_SCHEMA.find(d=>d.key===key&&d.scope===scope);
  if(!def)throw new BadRequestException('Unknown setting for scope: '+key);
  if(!permissions.includes(def.editPermission))throw new ForbiddenException('Marketing permission denied: '+def.editPermission);
  const checked=validateSetting(key,value);if(!checked.ok)throw new BadRequestException(checked.error);
  // Never accept common credential or webhook URL syntax in free-text settings.
  const strings=Array.isArray(checked.value)?checked.value:[checked.value];
  if(strings.some(x=>typeof x==='string'&&(/https?:\/\/|\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{12,}|Bearer\s+\S+|-----BEGIN .*PRIVATE KEY-----)/i.test(x))))throw new BadRequestException('Credentials and webhook URLs belong in the integration vault');
  patch[key]=checked.value;
 }
 return patch;
}
function mergeSettings(scope:SettingScope,raw:unknown){
 const values=defaultSettings(scope);
 if(object(raw))for(const d of SETTINGS_SCHEMA.filter(x=>x.scope===scope)){
  if(Object.hasOwn(raw,d.key)){const checked=validateSetting(d.key,raw[d.key]);if(!checked.ok)throw new ConflictException('Persisted setting is invalid: '+d.key);values[d.key]=checked.value;}
 }
 return values;
}
export async function effectiveSettingsInTransaction(tx:Prisma.TransactionClient,organizationId:string){
 const row=await tx.settingsDocument.findUnique({where:{organizationId_scope_scopeRef:{organizationId,scope:'ORGANIZATION',scopeRef:''}}});
 return mergeSettings('ORGANIZATION',row?.values);
}
// G1-005: until an administrator chooses a reporting currency, follow the approved company setup (annual budget currency)
// instead of the schema default, so an EGP company is not silently reported in USD. An explicit choice always wins.
// Kept apart from effectiveSettingsInTransaction so security and delivery paths do not read company setup.
export async function effectiveSettingsWithCompanyCurrency(tx:Prisma.TransactionClient,organizationId:string){
 const row=await tx.settingsDocument.findUnique({where:{organizationId_scope_scopeRef:{organizationId,scope:'ORGANIZATION',scopeRef:''}}});
 const values=mergeSettings('ORGANIZATION',row?.values);
 if(!(object(row?.values)&&Object.hasOwn(row.values,'org.currency'))){
  const profile=await tx.governedProfile.findFirst({where:{organizationId,kind:'MARKETING_CONTEXT',scopeKey:'org',status:'APPROVED'},orderBy:{version:'desc'},select:{content:true}});
  const budget=object(profile?.content)?(profile.content as Record<string,unknown>).annualBudget:null;
  const code=object(budget)?(budget as Record<string,unknown>).currency:null;
  if(typeof code==='string'&&/^[A-Z]{3}$/.test(code))values['org.currency']=code;
 }
 return values;
}
// WF87: an absent personal choice inherits the organization language, even after other preferences change.
function hasLocale(raw:unknown){
 return object(raw)&&typeof raw['user.locale']==='string'&&raw['user.locale']!=='';
}
async function displayedSettings(tx:Prisma.TransactionClient,org:string,scope:SettingScope,raw:unknown){
 const values=mergeSettings(scope,raw);
 if(scope==='USER'&&!hasLocale(raw))values['user.locale']=(await effectiveSettingsInTransaction(tx,org))['org.locale']??values['user.locale'];
 return values;
}
export function externalEffectsDenied(values:Record<string,unknown>,existingDenied:boolean){return existingDenied||values['features.killSwitchExternalEffects']!==false;}
@Injectable()
export class SettingsService{
 configurationOperations(){return new X4AdminOperations(this.db);}
 constructor(private readonly db:PrismaService){}
 async effectiveSettings(organizationId:string){return withMarketingTenant(this.db,organizationId,tx=>effectiveSettingsWithCompanyCurrency(tx,organizationId));}
 private async allowed(tx:Prisma.TransactionClient,actor:VerifiedIdentity,scope:SettingScope,ref:string,permission:string){
  const effective=await resolveEffectivePermissions(tx,actor);
  // Own preferences (language, notifications) are not brand data, so a brand-restricted person may change their own.
  if(!effective.permissions.includes(permission)||scope!=='USER'&&effective.brandScope!=='ALL')throw new ForbiddenException('Marketing permission denied: '+permission);
  if(scope==='BRAND'&&!await tx.brand.findFirst({where:{organizationId:actor.organizationId,id:ref,status:'ACTIVE'},select:{id:true}}))throw new BadRequestException('Unknown active tenant brand');
  return effective.permissions;
 }
 async get(actor:VerifiedIdentity,rawScope:unknown,rawRef:unknown){
  const {scope,scopeRef}=settingsScope(actor,rawScope,rawRef),organizationId=actor.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await this.allowed(tx,actor,scope,scopeRef,scope==='USER'?'notifications:view':'settings:view');
   const row=await tx.settingsDocument.findUnique({where:{organizationId_scope_scopeRef:{organizationId,scope,scopeRef}}});
   return{organizationId,scope,scopeRef,values:await displayedSettings(tx,organizationId,scope,row?.values),version:row?.version??0,updatedBy:row?.updatedBy??null,updatedAt:row?.updatedAt??null};
  });
 }
 async workspacePreferences(actor:VerifiedIdentity){
  const organizationId=actor.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await resolveEffectivePermissions(tx,actor);
   const user=await tx.settingsDocument.findUnique({
    where:{organizationId_scope_scopeRef:{organizationId,scope:'USER',scopeRef:actor.userId}},select:{values:true},
   });
   const organization=await effectiveSettingsInTransaction(tx,organizationId);
   // Review R12 (marketing F5): a person who never chose a language gets the organization default, not a hard-coded 'en'.
   const locale=hasLocale(user?.values)?mergeSettings('USER',user?.values)['user.locale']:organization['org.locale'];
   return {locale,
    helpEnabled:organization['features.contextualHelpEnabled']===true,
    usageEnabled:organization['features.usageAnalyticsEnabled']===true,externalEffectsAuthorized:false};
  });
 }
 async schema(actor:VerifiedIdentity){return withMarketingTenant(this.db,actor.organizationId,async tx=>{
  const p=(await resolveEffectivePermissions(tx,actor)).permissions;
  if(!p.includes('settings:view')&&!p.includes('notifications:view'))throw new ForbiddenException('Settings viewing permission required');
  return{organizationId:actor.organizationId,schema:SETTINGS_SCHEMA.filter(d=>d.scope==='USER'?p.includes('notifications:view'):p.includes('settings:view'))};
 });}
 async update(actor:VerifiedIdentity,raw:unknown){
  if(!object(raw)||Object.keys(raw).sort().join(',')!=='expectedVersion,patch,ref,scope'||typeof raw.expectedVersion!=='number'||!Number.isSafeInteger(raw.expectedVersion)||raw.expectedVersion<0)throw new BadRequestException('Exact settings scope, ref, patch and expectedVersion required');
  const {scope,scopeRef}=settingsScope(actor,raw.scope,raw.ref),organizationId=actor.organizationId;
  const update={patch:raw.patch,expectedVersion:raw.expectedVersion};
  return withMarketingTenant(this.db,organizationId,tx=>applySettingsIn(tx,actor,scope,scopeRef,update));
 }
 /**
  * In the caller's tenant transaction, through the same single write path (applySettingsIn).
  * Close-out K10 uses it so a governed configuration release applies or rolls back atomically.
  */
 async updateInTransaction(tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:unknown){
  if(!object(raw)||Object.keys(raw).sort().join(',')!=='expectedVersion,patch,ref,scope'||typeof raw.expectedVersion!=='number'||!Number.isSafeInteger(raw.expectedVersion)||raw.expectedVersion<0)throw new BadRequestException('Exact settings scope, ref, patch and expectedVersion required');
  const {scope,scopeRef}=settingsScope(actor,raw.scope,raw.ref);
  return applySettingsIn(tx,actor,scope,scopeRef,{patch:raw.patch,expectedVersion:raw.expectedVersion});
 }
 async claimsReview(actor:VerifiedIdentity){const result=await this.get(actor,'ORGANIZATION','');const raw=result.values['org.industryPacks'];const ids=Array.isArray(raw)?raw.filter(isIndustryId):[];return{organizationId:actor.organizationId,industries:ids,...requiredClaimsReview(ids),externalEffectsAuthorized:false};}
}

// Close-out Y2: shared settings mutation for atomic kit application.
export async function applySettingsIn(tx:Prisma.TransactionClient,actor:VerifiedIdentity,scope:SettingScope,scopeRef:string,raw:{patch:unknown;expectedVersion:unknown}){
 const organizationId=actor.organizationId;
 const permission=scope==='USER'?'notifications:view':'settings:view';
 const effective=await resolveEffectivePermissions(tx,actor);
 if(scope!=='USER'&&effective.brandScope!=='ALL'||!effective.permissions.includes(permission))
  throw new ForbiddenException('Marketing permission denied: '+permission);
 if(scope==='BRAND'&&!await tx.brand.findFirst({
  where:{organizationId,id:scopeRef,status:'ACTIVE'},select:{id:true}
 }))throw new BadRequestException('Unknown active tenant brand');
 const permissions=effective.permissions;
   const patch=validateSettingsPatch(scope,raw.patch,permissions);
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'settings:'+organizationId+':'+scope+':'+scopeRef}))::text`;
   const prior=await tx.settingsDocument.findUnique({where:{organizationId_scope_scopeRef:{organizationId,scope,scopeRef}}});
   if((prior?.version??0)!==raw.expectedVersion)throw new ConflictException('Settings version changed');
   const current=await displayedSettings(tx,organizationId,scope,prior?.values),before:Record<string,unknown>={},after:Record<string,unknown>={};
   const inherited=scope==='USER'&&!hasLocale(prior?.values);
   for(const [k,v] of Object.entries(patch)){
    const choosing=inherited&&k==='user.locale';
    if(choosing||JSON.stringify(current[k])!==JSON.stringify(v)){before[k]=choosing?null:current[k];after[k]=v;}
   }
   if(!Object.keys(after).length)return{organizationId,scope,scopeRef,values:current,version:prior?.version??0,updatedBy:prior?.updatedBy??null,updatedAt:prior?.updatedAt??null};
   const stored={...current,...after};
   if(inherited&&!Object.hasOwn(after,'user.locale'))delete stored['user.locale'];
   const values=stored as Prisma.InputJsonValue;
   const row=prior?await tx.settingsDocument.update({where:{id:prior.id},data:{values,version:{increment:1},updatedBy:actor.userId}}):await tx.settingsDocument.create({data:{organizationId,scope,scopeRef,values,updatedBy:actor.userId}});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:actor.userId,action:'SETTINGS_UPDATED',objectType:'SettingsDocument',objectId:row.id,correlationId:randomUUID(),before:before as Prisma.InputJsonValue,after:after as Prisma.InputJsonValue}});
   return{organizationId,scope,scopeRef,values:{...current,...after},version:row.version,updatedBy:row.updatedBy,updatedAt:row.updatedAt};
}
