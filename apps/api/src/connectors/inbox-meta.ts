// Blueprint: WF93
import {BadRequestException} from '@nestjs/common';
import {metaGraphBase} from './social-meta.js';
import {obj} from './social-common.js';
import {handleOf,inboxRead,list,providerId,textOf,timeOf,type InboxItem,type InboxReadOptions} from './inbox-common.js';

/**
 * inbox.meta (WF93/E17/E18): READ-ONLY. Reads Facebook Page comments, Messenger and
 * Instagram conversations (Graph `/{page}/conversations`) and Instagram media comments.
 * Every request goes through connectorRequest (five-condition gate); nothing is written.
 */
export async function readMetaInbox(pageId:string,igUserId:string|null,opts:InboxReadOptions,limit=25):Promise<InboxItem[]>{
 if(!/^[0-9]{4,32}$/.test(pageId)||(igUserId!==null&&!/^[0-9]{4,32}$/.test(igUserId)))throw new BadRequestException('Invalid Meta page or Instagram account id');
 const n=Math.max(1,Math.min(50,Math.trunc(limit))),G=metaGraphBase(opts.ctx.env);
 const msgFields=`messages.limit(${n}){id,message,from{username,name},created_time}`;
 const reads=[
  inboxRead(opts,'inbox.meta',`${G}/${pageId}/feed?fields=id,comments.limit(${n}){id,message,from{name},created_time}&limit=${n}`),
  inboxRead(opts,'inbox.meta',`${G}/${pageId}/conversations?platform=messenger&fields=id,${msgFields}&limit=${n}`),
  inboxRead(opts,'inbox.meta',`${G}/${pageId}/conversations?platform=instagram&fields=id,${msgFields}&limit=${n}`),
  ...(igUserId?[inboxRead(opts,'inbox.meta',`${G}/${igUserId}/media?fields=id,comments.limit(${n}){id,text,username,timestamp}&limit=${n}`)]:[])
 ];
 const [feed,fbDm,igDm,igMedia]=await Promise.all(reads);
 const out:InboxItem[]=[];
 const push=(i:Omit<InboxItem,'text'|'sentAt'|'providerMessageId'|'providerThreadId'>&{thread:unknown;message:unknown;text:unknown;at:unknown})=>{
  const providerThreadId=providerId(i.thread),providerMessageId=providerId(i.message),text=textOf(i.text),sentAt=timeOf(i.at);
  if(providerThreadId&&providerMessageId&&text&&sentAt)out.push({channel:i.channel,kind:i.kind,providerThreadId,providerMessageId,authorHandle:i.authorHandle,text,sentAt});
 };
 for(const post of list(feed!.data))for(const c of list(obj(post.comments)?.data))
  push({channel:'FACEBOOK',kind:'COMMENT',thread:c.id,message:c.id,authorHandle:handleOf(obj(c.from)?.name),text:c.message,at:c.created_time});
 for(const [channel,src] of [['FACEBOOK',fbDm],['INSTAGRAM',igDm]] as const)
  for(const conv of list(src!.data))for(const m of list(obj(conv.messages)?.data))
   push({channel,kind:'DM',thread:conv.id,message:m.id,authorHandle:handleOf(obj(m.from)?.username??obj(m.from)?.name),text:m.message,at:m.created_time});
 if(igMedia)for(const media of list(igMedia.data))for(const c of list(obj(media.comments)?.data))
  push({channel:'INSTAGRAM',kind:'COMMENT',thread:c.id,message:c.id,authorHandle:handleOf(c.username),text:c.text,at:c.timestamp});
 return out;
}
