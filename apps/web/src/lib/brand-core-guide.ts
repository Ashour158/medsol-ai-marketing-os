// Blueprint: E55 Brand Core, WF110 guided brand building (Part XVIII). Pure view logic over the existing owners.
import {brandCoreReadiness,type BrandCoreSources,type BrandReadinessItem} from '@medsol/contracts';
type Profile<T>={approved:{content:T}|null;working:{content:T;status?:string}|null}|null;
type Company=NonNullable<BrandCoreSources['company']>;
type Voice=NonNullable<BrandCoreSources['voice']>;
export interface BrandGuide{items:BrandReadinessItem[];done:number;total:number;next:BrandReadinessItem|null;pendingReview:boolean;known:boolean}
/** Shows work in progress (draft first, else approved). `pendingReview` says some of it is not approved yet. */
export function brandGuide(company:Profile<Company>,voice:Profile<Voice>):BrandGuide{
 const c=company?(company.working??company.approved)?.content??null:null,v=voice?(voice.working??voice.approved)?.content??null:null;
 // Claims live in the Brand Master, which this screen cannot read, so it is left out rather than shown as missing.
 const items=brandCoreReadiness({company:c,voice:v,master:null}).filter(i=>i.key!=='claims');
 const open=(i:BrandReadinessItem)=>i.state==='MISSING'&&i.key!=='logo';
 return{items,done:items.filter(i=>i.state==='DONE').length,total:items.length,next:items.find(open)??items.find(i=>i.state==='WARN')??null,
  pendingReview:!!(company?.working&&company.working.status!=='APPROVED')||!!(voice?.working&&voice.working.status!=='APPROVED'),known:company!==null||voice!==null};
}
