// Blueprint: E36 (Part XV earned media). Pure helpers for the earned-media panel.
export type Coverage={id:string;version:number;status:"SUBMITTED"|"REVIEWED"|"REJECTED";subject:"OWN"|"COMPETITOR";competitorName:string|null;
 outlet:string;headline:string;url:string|null;publishedAt:string;tone:"POSITIVE"|"NEUTRAL"|"NEGATIVE";reach:number|null;sourceReference:string;submittedBy:string;reviewNote:string|null};
export type Voice={name:string;own:boolean;items:number;share:number;reach:number;positive:number;neutral:number;negative:number};
export type EarnedMedia={coverage:Coverage[];shareOfVoice:{total:number;voices:Voice[];ownNegativeShare:number;unreviewed:number;caveat:string};noScraping:true;externalEffectsAuthorized:false};

const text=(f:FormData,k:string)=>String(f.get(k)??"").trim();
/** Builds the record payload; optional fields are left out when empty. Local dates become UTC midnight. */
export function coveragePayload(f:FormData):Record<string,unknown>{
 const subject=text(f,"subject")==="COMPETITOR"?"COMPETITOR":"OWN",reach=text(f,"reach"),url=text(f,"url"),day=text(f,"publishedOn");
 return{subject,outlet:text(f,"outlet"),headline:text(f,"headline"),publishedAt:/^\d{4}-\d{2}-\d{2}$/.test(day)?day+"T00:00:00.000Z":day,
  tone:text(f,"tone"),sourceReference:text(f,"source"),
  ...(subject==="COMPETITOR"?{competitorName:text(f,"competitor")}:{}),...(url?{url}:{}),...(reach?{reach:Number(reach)}:{})};
}
export const percent=(share:number)=>Math.round(share*100)+"%";
/** Only someone other than the person who recorded it can review an item. */
export const canReview=(c:Coverage,userId:string)=>c.status==="SUBMITTED"&&c.submittedBy!==userId;
