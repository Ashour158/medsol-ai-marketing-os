import type {ApprovedSocialProvider,OfficialSocialPublishingAdapter} from '../official-social-publishing.port.js';
import {LinkedInSocialAdapter} from './social-linkedin.js';
import {MetaGraphSocialAdapter} from './social-meta.js';
import type {SocialAdapterOptions} from './social-common.js';

export {SOCIAL_CONNECTOR_FOR_PROVIDER} from './social-common.js';
export function socialAdapterFor(provider:ApprovedSocialProvider,opts:SocialAdapterOptions):OfficialSocialPublishingAdapter{
 return provider==='META_GRAPH'?new MetaGraphSocialAdapter(opts):new LinkedInSocialAdapter(opts);
}
export const isApprovedSocialProvider=(v:unknown):v is ApprovedSocialProvider=>v==='META_GRAPH'||v==='LINKEDIN';
