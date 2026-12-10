import {BadRequestException,ConflictException} from '@nestjs/common';
import {choice,integer} from './x1-work-planning-domain.js';
export const sourceKinds=['EVENT','PLACEMENT','STOCK','TRADE','ENGAGEMENT','CREATOR','COFUND','COMMUNICATION'] as const;
export type SourceKind=typeof sourceKinds[number];
export const handoffTemplates=[
 {id:'BOOTH',kind:'EVENT',tasks:[['Confirm exhibition logistics',-14],['Check booth readiness',-2],['Review consented follow-up',2]]},
 {id:'WEBINAR',kind:'EVENT',tasks:[['Prepare approved agenda',-7],['Run technical rehearsal',-1],['Review attendee follow-up',2]]},
 {id:'SYMPOSIUM',kind:'EVENT',tasks:[['Review agenda and faculty',-14],['Check approved materials',-2],['Review outcomes',3]]},
 {id:'SAMPLING',kind:'STOCK',tasks:[['Confirm stock and approval',-2],['Review distribution evidence',2]]},
 {id:'MERCHANDISING',kind:'PLACEMENT',tasks:[['Check placement readiness',-2],['Review observed results',2]]},
 {id:'TRADE_PROMO',kind:'TRADE',tasks:[['Review trade evidence',1],['Review performance',7]]},
 {id:'ADVISORY_BOARD',kind:'ENGAGEMENT',tasks:[['Check fair market value evidence',-7],['Review attendance and outcomes',2]]},
 {id:'SPEAKER',kind:'ENGAGEMENT',tasks:[['Check speaker and approved materials',-7],['Review delivery evidence',2]]},
 {id:'CREATOR_SEEDING',kind:'CREATOR',tasks:[['Review disclosure and licensed rights',-2],['Review delivered reference',2]]},
 {id:'COFUND_RECONCILE',kind:'COFUND',tasks:[['Reconcile eligible delivery evidence',0],['Review settlement reference',5]]},
 {id:'TOWNHALL',kind:'COMMUNICATION',tasks:[['Check classified audience',-2],['Review approved draft and feedback',2]]}
] as const;
export function checklist(kind:SourceKind,templateId:unknown,regulated:boolean){
 const template=handoffTemplates.find(x=>x.id===templateId&&x.kind===kind);
 if(!template)throw new BadRequestException('Template does not match source type');
 return [...template.tasks.map(([title,offsetDays])=>({title,offsetDays})),
  ...(regulated?[{title:'Independent claims and disclosure readiness review',offsetDays:-1}]:[])];
}
export function relativeDue(anchor:Date,days:number){
 return new Date(anchor.getTime()+integer(days+30,0,60)*86400000-30*86400000).toISOString();
}
export function acceptanceStatus(raw:unknown,openTasks:number,deviations:number){
 const status=choice(raw,['DELIVERED','DEVIATION','CANCELLED'] as const);
 if(status==='DELIVERED'&&(openTasks||deviations))throw new ConflictException('Complete all tasks and resolve deviations before accepting delivery');
 if(status==='DEVIATION'&&!deviations)throw new BadRequestException('Record at least one deviation');
 return status;
}
export function mayConvert(registration:{consent:boolean;consentAt:Date|null;status:string}){
 return registration.consent&&registration.consentAt!==null&&registration.status==='CHECKED_IN';
}
export function sourcePermission(kind:SourceKind){
 return kind==='ENGAGEMENT'?'engagements':(['PLACEMENT','STOCK','TRADE','COFUND'] as SourceKind[]).includes(kind)?'field':'events';
}
