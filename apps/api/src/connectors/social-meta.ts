import {BadRequestException,ConflictException} from '@nestjs/common';
import type {OfficialSocialPublishingAdapter,ProviderPublishPayload,ProviderReadbackObservation,ProviderTransportObservation} from '../official-social-publishing.port.js';
import {connectorRequest} from './live-connector-transport.js';
import {providerApiVersion} from './provider-api-versions.js';
import {obj,readJson,rethrowBlocked,str,thrownOutcome,transportOutcome,type SocialAdapterOptions} from './social-common.js';

/**
 * social.meta — Facebook Page / Instagram Graph API (graph.facebook.com only).
 * Facebook: POST /{page-id}/feed. Instagram: POST /{ig-user-id}/media then
 * /{ig-user-id}/media_publish (needs a public mediaUrl). Readback: GET /{post-id}.
 * Every call goes through connectorRequest, so it is blocked unless the deployment,
 * operator, credential and company all allow social.meta.
 */
/** Default Graph version; the live value comes from MARKETING_META_GRAPH_API_VERSION (see provider-api-versions.ts). */
export const META_GRAPH_VERSION=providerApiVersion('meta.graph',{});
export const metaGraphBase=(env?:Readonly<Record<string,string|undefined>>)=>`https://graph.facebook.com/${providerApiVersion('meta.graph',env??process.env)}`;
const ID=/^[0-9]{4,32}(_[0-9]{4,32})?$/;
const id=(v:string,label:string)=>{if(!ID.test(v))throw new BadRequestException('Invalid Meta '+label);return v;};
const CAPABILITY:Readonly<Record<string,string>>={pages_manage_posts:'PUBLISH_PAGE_POST',pages_read_engagement:'READ_PAGE_ENGAGEMENT',instagram_content_publish:'PUBLISH_IG_MEDIA',instagram_basic:'READ_IG_MEDIA'};
export class MetaGraphSocialAdapter implements OfficialSocialPublishingAdapter{
 readonly providerKey='META_GRAPH' as const;
 readonly capabilityManifestVersion='social.meta@2026.12';
 constructor(private readonly opts:SocialAdapterOptions){}
 private get G(){return metaGraphBase(this.opts.ctx.env);}
 async inspectAccountCapability(connectionId:string){
  id(this.opts.accountRefFor(connectionId),'account');
  const json=await readJson(this.opts,'social.meta',`${this.G}/me/permissions`);
  const granted=(Array.isArray(json.data)?json.data:[]).map(obj)
   .filter(p=>p&&p.status==='granted').map(p=>str(p!.permission,80)).filter((p):p is string=>!!p);
  return{providerKey:this.providerKey,readbackObservedAt:new Date(),officialScopes:granted,
   officialCapabilities:granted.map(p=>CAPABILITY[p]).filter((c):c is string=>!!c)};
 }
 async publish(input:ProviderPublishPayload):Promise<ProviderTransportObservation>{
  const account=id(input.expectedProviderAccountRef,'account');
  if(account!==this.opts.accountRefFor(input.connectionId))throw new ConflictException('Meta account does not match the observed connection account');
  const message=(input.message??'').trim();
  if(!message||message.length>5000)throw new BadRequestException('Approved post text (1–5000 characters) required for Meta');
  const base={providerKey:this.providerKey,providerRequestId:input.providerRequestId,remoteDeliveryVerified:false as const};
  const post=(path:string,body:Record<string,string>)=>connectorRequest({...this.opts.ctx,connectorId:'social.meta'},`${this.G}/${account}/${path}`,
   {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),idempotencyKey:input.providerRequestId});
  try{
   let res;
   if(input.target==='INSTAGRAM'){
    if(!input.mediaUrl||!input.mediaUrl.startsWith('https://'))throw new BadRequestException('Instagram requires a public HTTPS media URL');
    const container=await post('media',{image_url:input.mediaUrl,caption:message});
    const creation=str(obj(container.json)?.id,64);
    if(!container.ok||!creation)return{...base,transportOutcome:transportOutcome(container),...(container.requestId?{providerTraceRef:container.requestId}:{})};
    res=await post('media_publish',{creation_id:creation});
   }else res=await post('feed',{message});
   const remote=str(obj(res.json)?.id,80);
   return{...base,transportOutcome:transportOutcome(res),
    ...(res.ok&&remote&&ID.test(remote)?{remotePostRef:remote}:{}),
    ...(res.requestId?{providerTraceRef:res.requestId}:{})};
  }catch(error){
   rethrowBlocked(error);if(error instanceof BadRequestException)throw error;
   return{...base,transportOutcome:thrownOutcome(error)};
  }
 }
 async inspectRemotePost(input:{connectionId:string;remotePostRef:string;target?:'FACEBOOK_PAGE'|'INSTAGRAM'|'LINKEDIN_ORGANIZATION'}):Promise<ProviderReadbackObservation>{
  const ref=id(input.remotePostRef,'post');
  // Facebook Page posts are '<page>_<post>' and expose from/created_time; Instagram media ids are plain
  // digits and expose owner/timestamp. Requesting a field the node type lacks makes Graph return an error.
  const target=input.target??(ref.includes('_')?'FACEBOOK_PAGE':'INSTAGRAM');
  const fields=target==='INSTAGRAM'?'id,owner,timestamp':'id,from,created_time';
  const json=await readJson(this.opts,'social.meta',`${this.G}/${ref}?fields=${fields}`);
  const account=target==='INSTAGRAM'?str(obj(json.owner)?.id,64):str(obj(json.from)?.id,64);
  const remote=str(json.id,80);
  if(!account||!remote)throw new ConflictException('Meta readback did not return the post owner');
  return{providerKey:this.providerKey,providerRequestId:'readback:'+remote,verifiedCustomerAccountRef:account,
   remotePostRef:remote,observedAt:new Date(),observedMediaDigest:'provider:not-observable'};
 }
}
