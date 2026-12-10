import {BadRequestException,ConflictException} from '@nestjs/common';
import type {ApprovedSocialProvider,ProviderTransportObservation} from '../official-social-publishing.port.js';
import {ConnectorBlockedError,connectorRequest,type ConnectorCallContext,type ConnectorResponse} from './live-connector-transport.js';

/** Shared helpers for the E16 social adapters. Never logs provider bodies. */
export type SocialConnectorId='social.meta'|'social.linkedin';
export const SOCIAL_CONNECTOR_FOR_PROVIDER:Readonly<Record<ApprovedSocialProvider,SocialConnectorId>>={META_GRAPH:'social.meta',LINKEDIN:'social.linkedin'};
export type SocialAdapterOptions={
 ctx:Omit<ConnectorCallContext,'connectorId'>;
 /** Provider-observed account ref for a tenant connection (page id / IG user id / organization id). */
 accountRefFor:(connectionId:string)=>string;
};
export const obj=(v:unknown):Record<string,unknown>|null=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null;
export const str=(v:unknown,max=256)=>typeof v==='string'&&v.length>0&&v.length<=max?v:null;
/** Map a transport result to the port's unverified observation. A 2xx is never delivery proof. */
export function transportOutcome(res:ConnectorResponse):ProviderTransportObservation['transportOutcome']{
 if(res.ok)return'HTTP_ACCEPTED_UNVERIFIED';
 if(res.status>=500)return'SERVER_ERROR';
 if(res.status>=400)return'HTTP_REJECTED_UNVERIFIED';
 return'UNKNOWN';
}
export function thrownOutcome(error:unknown):ProviderTransportObservation['transportOutcome']{
 const name=(error as {name?:string})?.name;
 if(name==='TimeoutError'||name==='AbortError')return'TIMEOUT';
 if((error as {code?:string})?.code==='ECONNRESET')return'CONNECTION_RESET';
 return'UNKNOWN';
}
/** Readbacks are GET-only and must succeed; errors become clear API exceptions. */
export async function readJson(opts:Pick<SocialAdapterOptions,'ctx'>,connectorId:SocialConnectorId|'listening.meta',url:string,headers?:Record<string,string>){
 const res=await connectorRequest({...opts.ctx,connectorId},url,{method:'GET',...(headers?{headers}:{})});
 if(res.status===401||res.status===403)throw new ConflictException(`${connectorId}: provider refused the credential or scope (HTTP ${res.status})`);
 if(res.status===404)throw new ConflictException(`${connectorId}: provider object not found`);
 if(res.status===429)throw new ConflictException(`${connectorId}: provider rate limit reached; retry later`);
 if(!res.ok)throw new ConflictException(`${connectorId}: provider read failed (HTTP ${res.status})`);
 const json=obj(res.json);
 if(!json)throw new BadRequestException(`${connectorId}: provider returned an unreadable response`);
 return json;
}
export function rethrowBlocked(error:unknown){if(error instanceof ConnectorBlockedError)throw error;}
