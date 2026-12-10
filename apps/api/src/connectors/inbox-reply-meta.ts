// Blueprint: WF93
import {metaGraphBase} from './social-meta.js';
import {connectorRequest,ConnectorBlockedError,type ConnectorCallContext} from './live-connector-transport.js';
import {transportOutcome} from './social-common.js';
import type {InboxChannel,InboxKind} from './inbox-common.js';

/**
 * reply.meta (WF93/E18): the only write path for inbox replies. Comment replies post to
 * `/{comment-id}/comments` (Facebook) or `/{comment-id}/replies` (Instagram); DMs post to
 * `/{page-id}/messages`. When the five-condition gate blocks, NO request is made and the
 * outcome is SIMULATED (a recorded intent only). A 2xx is never proof of delivery.
 */
export type ReplyOutcome='SIMULATED'|'HTTP_ACCEPTED_UNVERIFIED'|'HTTP_REJECTED_UNVERIFIED'|'SERVER_ERROR'|'TIMEOUT'|'CONNECTION_RESET'|'UNKNOWN';
export interface ReplyTarget{channel:InboxChannel;kind:InboxKind;providerThreadId:string;pageId:string|null;recipientId:string|null;simulated:boolean}
export async function sendMetaReply(target:ReplyTarget,text:string,ctx:Omit<ConnectorCallContext,'connectorId'>,idempotencyKey:string):Promise<{outcome:ReplyOutcome;blocks:string[]}>{
 if(target.simulated||target.channel==='TIKTOK')return{outcome:'SIMULATED',blocks:target.simulated?['SIMULATION_THREAD']:['NO_TIKTOK_REPLY_CONNECTOR']};
 const G=metaGraphBase(ctx.env);
 let url:string,body:Record<string,unknown>;
 if(target.kind==='COMMENT'){url=`${G}/${target.providerThreadId}/${target.channel==='INSTAGRAM'?'replies':'comments'}`;body={message:text};}
 else{
  if(!target.pageId||!target.recipientId)return{outcome:'SIMULATED',blocks:['DM_RECIPIENT_UNKNOWN']};
  url=`${G}/${target.pageId}/messages`;body={recipient:{id:target.recipientId},messaging_type:'RESPONSE',message:{text}};
 }
 try{
  const res=await connectorRequest({...ctx,connectorId:'reply.meta'},url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),idempotencyKey});
  return{outcome:transportOutcome(res),blocks:[]};
 }catch(e){
  if(e instanceof ConnectorBlockedError)return{outcome:'SIMULATED',blocks:e.blocks};
  throw e;
 }
}
