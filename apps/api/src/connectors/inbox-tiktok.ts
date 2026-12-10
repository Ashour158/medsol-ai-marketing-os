// Blueprint: WF93
import {BadRequestException} from '@nestjs/common';
import {handleOf,inboxRead,list,providerId,textOf,timeOf,type InboxItem,type InboxReadOptions} from './inbox-common.js';

/**
 * inbox.tiktok (WF93/E17): READ-ONLY. Reads comments on the business account's videos
 * (TikTok Business API `business/comment/list`). Gated by connectorRequest; nothing is written.
 * TikTok reads its token from the `Access-Token` header; the value comes from server env only.
 */
export const TIKTOK_BUSINESS_BASE='https://business-api.tiktok.com/open_api/v1.3';
export async function readTikTokComments(businessId:string,videoIds:readonly string[],opts:InboxReadOptions,limit=25):Promise<InboxItem[]>{
 if(!/^[A-Za-z0-9_-]{4,64}$/.test(businessId)||!videoIds.length||videoIds.length>10||videoIds.some(v=>!/^[0-9]{4,32}$/.test(v)))
  throw new BadRequestException('Invalid TikTok business or video id');
 const n=Math.max(1,Math.min(50,Math.trunc(limit)));
 const env=opts.ctx.env??process.env,token=env.MARKETING_CONNECTOR_TIKTOK_TOKEN;
 const pages=await Promise.all(videoIds.map(v=>inboxRead(opts,'inbox.tiktok',
  `${TIKTOK_BUSINESS_BASE}/business/comment/list/?business_id=${encodeURIComponent(businessId)}&video_id=${v}&max_count=${n}`,token?{'access-token':token}:undefined)));
 const out:InboxItem[]=[];
 for(const page of pages){
  const data=page.data&&typeof page.data==='object'?(page.data as Record<string,unknown>).comments:undefined;
  for(const c of list(data)){
   const id=providerId(c.comment_id),text=textOf(c.text),sentAt=timeOf(c.create_time);
   if(id&&text&&sentAt)out.push({channel:'TIKTOK',kind:'COMMENT',providerThreadId:id,providerMessageId:id,authorHandle:handleOf(c.username),text,sentAt});
  }
 }
 return out;
}
