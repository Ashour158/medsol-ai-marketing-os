import {Injectable} from '@nestjs/common';
import {LIVE_CONNECTORS,liveConnectorDecision,CONNECTOR_BLOCK_TEXT,type ConnectorBlock} from '@medsol/contracts';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService,withMarketingTenant} from '../prisma.service.js';
import {effectiveSettingsInTransaction} from '../settings.service.js';
import {authorize} from '../x1-work-planning-domain.js';

/** E16: read-only status of every live connector. Never returns a credential or its value; only whether one is configured. */
export interface LiveConnectorStatus{id:string;name:string;family:string;effect:'READ'|'WRITE';serves:string[];allowed:boolean;
 blocks:{code:ConnectorBlock;text:string}[];credentialConfigured:boolean}
export function liveConnectorStatuses(env:Readonly<Record<string,string|undefined>>,companySettings:Readonly<Record<string,unknown>>):LiveConnectorStatus[]{
 return LIVE_CONNECTORS.map(c=>{
  const d=liveConnectorDecision(c.id,env,companySettings);
  return{id:c.id,name:c.name,family:c.family,effect:c.effect,serves:[...c.serves],allowed:d.allowed,
   blocks:d.blocks.map(code=>({code,text:CONNECTOR_BLOCK_TEXT[code]})),credentialConfigured:!d.blocks.includes('CREDENTIAL_MISSING')};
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
    externalEffectsAuthorized:connectors.some(c=>c.allowed),
    note:'Live connectors are off unless all five conditions hold. Simulated features stay labelled as simulation.'};
  });
 }
}
