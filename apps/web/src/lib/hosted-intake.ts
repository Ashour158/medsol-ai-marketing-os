// Blueprint: WF32
import {pilotMessage,type PilotLanguage} from "@medsol/contracts";

/** WF32 public hosted conversion page: the payload the API serves for an approved form revision,
 * the request body the page sends, and the refusal states it has to show honestly. */
export interface HostedFormPage{
 available:boolean;companyName:string;formId:string;headline:string;cta:string;formDigest:string;
 consentText:string|null;consentDigest:string|null;publicFormHosted:true;consentRequired:true;
 realConsentVerified:false;consentVerifiedExternally:false;syntheticOnly:false;externalEffectsAuthorized:false;
}
export interface IntakeRefusal{kind:"RATE_LIMITED"|"CONSENT_TEXT_CHANGED"|"FORM_CHANGED"|"CONSENT_REQUIRED"|"UNAVAILABLE"|"OTHER";
 message:string;reload:boolean}

export const hostedPagePath=(code:string)=>"\/l\/"+encodeURIComponent(code)+"\/register";
export function pageLanguage(acceptLanguage:string|null):PilotLanguage{
 return (acceptLanguage??"").toLowerCase().startsWith("ar")?"ar":"en";
}
/** Body sent to the intake proxy. Empty optional fields are omitted; the honeypot is sent as typed. */
export function intakePayload(form:{name:string;phone:string;email:string;consent:boolean;website:string;consentDigest:string;formDigest:string}){
 return {name:form.name,phone:form.phone,...(form.email.trim()?{email:form.email.trim()}:{}),
  consent:form.consent,website:form.website,consentDigest:form.consentDigest,formDigest:form.formDigest};
}
/** A refusal says what happened, not "something went wrong": stale revision, changed consent text and
 * rate limiting each get their own message and, where the visitor has to act, a reload instruction. */
export function refusalFor(status:number,serverMessage:string|undefined,language:PilotLanguage):IntakeRefusal{
 const tr=(s:string)=>pilotMessage(language,s);
 const text=typeof serverMessage==="string"?serverMessage.slice(0,200):"";
 if(status===429)return{kind:"RATE_LIMITED",message:tr("Too many submissions. Try again shortly."),reload:false};
 if(status===409&&/consent text has changed/i.test(text))
  return{kind:"CONSENT_TEXT_CHANGED",message:tr("The consent text has changed. Reload the page and review it again."),reload:true};
 if(status===409&&/form has changed/i.test(text))
  return{kind:"FORM_CHANGED",message:tr("This form has changed. Reload the page and review it again."),reload:true};
 if(status===409||status===404)return{kind:"UNAVAILABLE",message:tr("This form is not accepting submissions yet."),reload:false};
 if(status===400&&/consent is required/i.test(text))
  return{kind:"CONSENT_REQUIRED",message:tr("Consent is required to submit this form."),reload:false};
 return{kind:"OTHER",message:text||tr("Something went wrong. Try again."),reload:false};
}
