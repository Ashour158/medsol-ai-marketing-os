// Blueprint: WF93
import {BadRequestException,ConflictException} from '@nestjs/common';
import {connectorRequest,type ConnectorCallContext} from './live-connector-transport.js';
import {obj} from './social-common.js';

/** WF93 shared types for read-only inbox connectors. Never logs provider bodies. */
export type InboxConnectorId='inbox.meta'|'inbox.tiktok'|'reply.meta';
export type InboxChannel='INSTAGRAM'|'FACEBOOK'|'TIKTOK';
export type InboxKind='COMMENT'|'DM';
/** Minimal personal data: provider ids, a public handle, the text and the time. No names, emails, avatars or profile ids are kept. */
export interface InboxItem{channel:InboxChannel;kind:InboxKind;providerThreadId:string;providerMessageId:string;authorHandle:string;text:string;sentAt:string}
export type InboxReadOptions={ctx:Omit<ConnectorCallContext,'connectorId'>};
export const providerId=(v:unknown)=>typeof v==='string'&&/^[A-Za-z0-9_.:-]{1,120}$/.test(v)?v:null;
export const handleOf=(v:unknown)=>typeof v==='string'&&v.trim()?v.trim().slice(0,80):'unknown';
export const textOf=(v:unknown)=>typeof v==='string'&&v.trim()?v.trim().slice(0,4000):null;
export const timeOf=(v:unknown)=>{const d=typeof v==='string'||typeof v==='number'?new Date(typeof v==='number'&&v<1e12?v*1000:v):null;return d&&!Number.isNaN(d.getTime())?d.toISOString():null;};
export async function inboxRead(opts:InboxReadOptions,connectorId:InboxConnectorId,url:string,headers?:Record<string,string>){
 const res=await connectorRequest({...opts.ctx,connectorId},url,{method:'GET',...(headers?{headers}:{})});
 if(res.status===401||res.status===403)throw new ConflictException(`${connectorId}: provider refused the credential or scope (HTTP ${res.status})`);
 if(res.status===429)throw new ConflictException(`${connectorId}: provider rate limit reached; retry later`);
 if(!res.ok)throw new ConflictException(`${connectorId}: provider read failed (HTTP ${res.status})`);
 const json=obj(res.json);
 if(!json)throw new BadRequestException(`${connectorId}: provider returned an unreadable response`);
 return json;
}
export const list=(v:unknown)=>(Array.isArray(v)?v:[]).map(obj).filter((x):x is Record<string,unknown>=>!!x);
