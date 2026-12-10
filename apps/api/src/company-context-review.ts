import type {Prisma} from '@prisma/client';
import {CONTEXT_SECTIONS,digestOf,validateMarketingContext,type MarketingContext} from './k6-context.js';
import {contextAge} from './y5-intelligence-domain.js';

const fieldsBySection={
 company:['companyName','description'],industry:['industries'],markets:['countries','languages'],products:['products'],
 audiences:['audiences'],competitors:['competitors'],goals:['goals'],budget:['annualBudget'],channels:['channels'],
 regulation:['regulatoryRegimes'],team:['team'],brand:['brandSummary'],
} as const satisfies Record<typeof CONTEXT_SECTIONS[number]['id'],readonly (keyof MarketingContext)[]>;

export const CONTEXT_REVIEW_HISTORY_LIMIT=100;
type ReviewedRevision={version:number;content:unknown;decidedAt:Date|null};

export function contextReviewHistory(rows:readonly ReviewedRevision[],now=new Date()){
 const historyTruncated=rows.length>CONTEXT_REVIEW_HISTORY_LIMIT;
 const approved=rows.map(row=>({...row,content:validateMarketingContext(row.content)}));
 const latest=approved[0];
 const sections=CONTEXT_SECTIONS.map(section=>{
  const fields=fieldsBySection[section.id];
  const digest=(content:MarketingContext)=>digestOf(fields.map(key=>content[key]));
  const reviewHistory=approved.slice(0,CONTEXT_REVIEW_HISTORY_LIMIT).flatMap((row,index)=>{
   const previous=approved[index+1];
   if(!row.decidedAt||!section.test(row.content)||previous&&digest(previous.content)===digest(row.content))return [];
   return [{version:row.version,reviewedAt:row.decidedAt.toISOString()}];
  });
  const complete=latest!==undefined&&section.test(latest.content);
  const newest=reviewHistory[0];
  const lastReviewedAt=complete&&newest?new Date(newest.reviewedAt):null;
  return {id:section.id,label:section.label,complete,...contextAge(lastReviewedAt,now),reviewHistory};
 });
 return {sections,historyTruncated};
}

// Close-out Z5b
export async function readCompanyReviewHistory(tx:Prisma.TransactionClient,organizationId:string,now=new Date()){
 const rows=await tx.governedProfile.findMany({
  where:{organizationId,kind:'MARKETING_CONTEXT',scopeKey:'org',status:{in:['APPROVED','SUPERSEDED']},decidedAt:{not:null}},
  orderBy:{version:'desc'},take:CONTEXT_REVIEW_HISTORY_LIMIT+1,select:{version:true,content:true,decidedAt:true},
 });
 return contextReviewHistory(rows,now);
}

export function companyReviewWeek(now:Date){
 const monday=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
 monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
 return monday.toISOString().slice(0,10);
}
