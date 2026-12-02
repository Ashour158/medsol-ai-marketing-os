import {BadRequestException,ConflictException} from '@nestjs/common';
import type {OfficialSocialPublishingAdapter,ProviderPublishPayload,ProviderReadbackObservation,ProviderTransportObservation} from '../official-social-publishing.port.js';
import {connectorRequest} from './live-connector-transport.js';
import {obj,readJson,rethrowBlocked,str,thrownOutcome,transportOutcome,type SocialAdapterOptions} from './social-common.js';

/**
 * social.linkedin — LinkedIn Posts API (api.linkedin.com/rest, versioned).
 * Publish: POST /rest/posts as urn:li:organization:{id}. Capability: GET
 * /rest/organizationAcls. Readback: GET /rest/posts/{urn}.
 * The shared transport does not expose response headers, so the post URN
 * (x-restli-id) is taken from the body when present; otherwise readback must be
 * given the URN from the provider (limitation reported to the lead).
 */
export const LINKEDIN_VERSION='202411';
const API='https://api.linkedin.com/rest';
const HEADERS={'linkedin-version':LINKEDIN_VERSION,'x-restli-protocol-version':'2.0.0'};
const ORG=/^[0-9]{1,20}$/;
const POST_URN=/^urn:li:(share|ugcPost):[0-9]{1,30}$/;
const org=(v:string)=>{if(!ORG.test(v))throw new BadRequestException('Invalid LinkedIn organization');return v;};
export class LinkedInSocialAdapter implements OfficialSocialPublishingAdapter{
 readonly providerKey='LINKEDIN' as const;
 readonly capabilityManifestVersion='social.linkedin@2026.12';
 constructor(private readonly opts:SocialAdapterOptions){}
 async inspectAccountCapability(connectionId:string){
  const target='urn:li:organization:'+org(this.opts.accountRefFor(connectionId));
  const json=await readJson(this.opts,'social.linkedin',`${API}/organizationAcls?q=roleAssignee&state=APPROVED`,HEADERS);
  const roles=(Array.isArray(json.elements)?json.elements:[]).map(obj)
   .filter(e=>e&&e.organization===target&&e.state==='APPROVED').map(e=>str(e!.role,64)).filter((r):r is string=>!!r);
  const canPost=roles.some(r=>r==='ADMINISTRATOR'||r==='CONTENT_ADMINISTRATOR'||r==='DIRECT_SPONSORED_CONTENT_POSTER');
  return{providerKey:this.providerKey,readbackObservedAt:new Date(),officialScopes:roles.map(r=>'role:'+r),
   officialCapabilities:canPost?['PUBLISH_ORG_POST']:[]};
 }
 async publish(input:ProviderPublishPayload):Promise<ProviderTransportObservation>{
  const account=org(input.expectedProviderAccountRef);
  if(account!==this.opts.accountRefFor(input.connectionId))throw new ConflictException('LinkedIn organization does not match the observed connection account');
  const message=(input.message??'').trim();
  if(!message||message.length>3000)throw new BadRequestException('Approved post text (1–3000 characters) required for LinkedIn');
  const base={providerKey:this.providerKey,providerRequestId:input.providerRequestId,remoteDeliveryVerified:false as const};
  try{
   const res=await connectorRequest({...this.opts.ctx,connectorId:'social.linkedin'},`${API}/posts`,{method:'POST',
    headers:{...HEADERS,'content-type':'application/json'},idempotencyKey:input.providerRequestId,
    body:JSON.stringify({author:'urn:li:organization:'+account,commentary:message,visibility:'PUBLIC',
     distribution:{feedDistribution:'MAIN_FEED',targetEntities:[],thirdPartyDistributionChannels:[]},
     lifecycleState:'PUBLISHED',isReshareDisabledByAuthor:false})});
   const remote=str(obj(res.json)?.id,80)??(res.resourceId?decodeURIComponent(res.resourceId):undefined);
   return{...base,transportOutcome:transportOutcome(res),
    ...(res.ok&&remote&&POST_URN.test(remote)?{remotePostRef:remote}:{}),
    ...(res.requestId?{providerTraceRef:res.requestId}:{})};
  }catch(error){
   rethrowBlocked(error);if(error instanceof BadRequestException)throw error;
   return{...base,transportOutcome:thrownOutcome(error)};
  }
 }
 async inspectRemotePost(input:{connectionId:string;remotePostRef:string}):Promise<ProviderReadbackObservation>{
  if(!POST_URN.test(input.remotePostRef))throw new BadRequestException('Invalid LinkedIn post URN');
  const json=await readJson(this.opts,'social.linkedin',`${API}/posts/${encodeURIComponent(input.remotePostRef)}`,HEADERS);
  const author=str(json.author,80)?.match(/^urn:li:organization:([0-9]{1,20})$/)?.[1];
  const remote=str(json.id,80);
  if(!author||!remote)throw new ConflictException('LinkedIn readback did not return the post author');
  return{providerKey:this.providerKey,providerRequestId:'readback:'+remote,verifiedCustomerAccountRef:author,
   remotePostRef:remote,observedAt:new Date(),observedMediaDigest:'provider:not-observable'};
 }
}
