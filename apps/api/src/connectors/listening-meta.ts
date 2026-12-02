import {BadRequestException} from '@nestjs/common';
import {triageSocialDiscussion} from '@medsol/agent-runtime';
import {META_GRAPH_VERSION} from './social-meta.js';
import {obj,readJson,str,type SocialAdapterOptions} from './social-common.js';

/**
 * listening.meta (E17/WF36): READ-ONLY. Reads a Page's post comments and the
 * posts that tag (mention) the Page, and runs each through the existing
 * social discussion triage (triageSocialDiscussion). Nothing is written to the
 * provider; nothing is persisted here; off unless liveConnectorDecision allows
 * listening.meta (connectorRequest enforces it before any network call).
 */
export type ListenedDiscussion={
 discussionId:string;source:'PAGE_COMMENT'|'PAGE_MENTION';observedAt:string|null;
 triage:ReturnType<typeof triageSocialDiscussion>;
 readOnly:true;externalEffectsAuthorized:false;
};
const G=`https://graph.facebook.com/${META_GRAPH_VERSION}`;
const safeId=(prefix:string,raw:unknown)=>{const v=str(raw,100);return v&&/^[0-9_]+$/.test(v)?`${prefix}-${v}`:null;};
export async function readMetaPageDiscussions(organizationId:string,pageId:string,
 opts:Omit<SocialAdapterOptions,'accountRefFor'>,limit=25):Promise<ListenedDiscussion[]>{
 if(!/^[0-9]{4,32}$/.test(pageId))throw new BadRequestException('Invalid Meta page id');
 const n=Math.max(1,Math.min(50,Math.trunc(limit)));
 const [feed,tagged]=await Promise.all([
  readJson(opts,'listening.meta',`${G}/${pageId}/feed?fields=id,comments.limit(${n}){id,message,created_time}&limit=${n}`),
  readJson(opts,'listening.meta',`${G}/${pageId}/tagged?fields=id,message,created_time&limit=${n}`)
 ]);
 const raw:{id:string|null;text:unknown;at:unknown;source:ListenedDiscussion['source']}[]=[];
 for(const post of (Array.isArray(feed.data)?feed.data:[]).map(obj))
  for(const c of (Array.isArray(obj(post?.comments)?.data)?(obj(post?.comments)!.data as unknown[]):[]).map(obj))
   raw.push({id:safeId('meta-comment',c?.id),text:c?.message,at:c?.created_time,source:'PAGE_COMMENT'});
 for(const t of (Array.isArray(tagged.data)?tagged.data:[]).map(obj))
  raw.push({id:safeId('meta-mention',t?.id),text:t?.message,at:t?.created_time,source:'PAGE_MENTION'});
 const out:ListenedDiscussion[]=[];
 for(const r of raw){
  if(!r.id||typeof r.text!=='string'||!r.text.trim())continue;
  try{
   out.push({discussionId:r.id,source:r.source,observedAt:str(r.at,40),
    triage:triageSocialDiscussion(organizationId,{discussionId:r.id,text:r.text.slice(0,4000),status:'OPEN'}),
    readOnly:true,externalEffectsAuthorized:false});
  }catch{/* malformed item skipped; raw text never logged */}
 }
 return out;
}
