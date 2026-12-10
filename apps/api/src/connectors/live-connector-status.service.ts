import {Injectable} from '@nestjs/common';
import {LIVE_CONNECTORS,liveConnectorDecision,CONNECTOR_BLOCK_TEXT,type ConnectorBlock} from '@medsol/contracts';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService,withMarketingTenant} from '../prisma.service.js';
import {effectiveSettingsInTransaction} from '../settings.service.js';
import {authorize} from '../x1-work-planning-domain.js';
import {providerVersionStatuses,type ProviderApiKey} from './provider-api-versions.js';

/** E16: read-only status of every live connector. Never returns a credential or its value; only whether one is configured. */
export interface LiveConnectorStatus{id:string;name:string;family:string;effect:'READ'|'WRITE';serves:string[];allowed:boolean;
 blocks:{code:ConnectorBlock;text:string}[];credentialConfigured:boolean;
 /** Pinned provider API version (null for providers whose path is not versioned here, e.g. email). */
 apiVersion:{version:string;envVar:string;source:'env'|'default';reviewBy:string;reviewNeeded:boolean;text:string|null}|null}
const VERSION_KEY:Readonly<Record<string,ProviderApiKey>>={'social.meta':'meta.graph','listening.meta':'meta.graph','ads.meta':'meta.graph',
 'social.linkedin':'linkedin.rest','ads.google':'google.ads','analytics.ga4':'google.analytics.data','crm.hubspot':'hubspot.crm'};
export function liveConnectorStatuses(env:Readonly<Record<string,string|undefined>>,companySettings:Readonly<Record<string,unknown>>):LiveConnectorStatus[]{
 const versions=providerVersionStatuses(env);
 return LIVE_CONNECTORS.map(c=>{
  const d=liveConnectorDecision(c.id,env,companySettings);
  const v=VERSION_KEY[c.id]?versions.find(x=>x.key===VERSION_KEY[c.id]):undefined;
  return{id:c.id,name:c.name,family:c.family,effect:c.effect,serves:[...c.serves],allowed:d.allowed,
   blocks:d.blocks.map(code=>({code,text:CONNECTOR_BLOCK_TEXT[code]})),credentialConfigured:!d.blocks.includes('CREDENTIAL_MISSING'),
   apiVersion:v?{version:v.version,envVar:v.envVar,source:v.source,reviewBy:v.reviewBy,reviewNeeded:v.reviewNeeded,
    text:v.invalidOverride?'Version review needed: '+v.envVar+' is not a valid version; using default '+v.version+'.':
     v.reviewNeeded?'Version review needed: provider API version '+v.version+' was due for review on '+v.reviewBy+'.':null}:null};
 });
}
@Injectable()
export class LiveConnectorStatusService{
 constructor(private readonly db:PrismaService){}
 async list(actor:VerifiedIdentity,env:Readonly<Record<string,string|undefined>>=process.env){
  return withMarketingTenant(this.db,actor.organizationId,async tx=>{
   await authorize(tx,actor,'integrations:view');
   const settings=await effectiveSettingsInTransaction(tx,actor.organizationId);
   const connectors=liveConnectorStatuses(env,settings);
   return{organizationId:actor.organizationId,connectors,
    versionReviewNeeded:connectors.some(c=>c.apiVersion?.reviewNeeded===true),
    externalEffectsAuthorized:connectors.some(c=>c.allowed),
    note:'Live connectors are off unless all five conditions hold. Simulated features stay labelled as simulation.'};
  });
 }
}
