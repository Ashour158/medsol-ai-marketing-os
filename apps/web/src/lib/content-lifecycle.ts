export const contentLabel=(value:string)=>value.replaceAll('_',' ').toLowerCase();
export const contentDirection=(locale:string)=>/^(ar|he|fa|ur)(-|$)/i.test(locale)?'rtl':'ltr';
export const fields=(s:string)=>s.split(/[,\n]/).map(x=>x.trim()).filter(Boolean);
export function parseClaims(text:string){
 return fields(text).map(line=>{
  const split=line.indexOf('|');
  return split<0?{text:line,claimRefId:null}:{text:line.slice(0,split).trim(),claimRefId:line.slice(split+1).trim()||null};
 });
}
export const availableRights=<T extends {sourceRef:string}>(rights:T[],sourceRef:string)=>rights.filter(r=>r.sourceRef===sourceRef);

export function lifecycleActions(input:{localization:boolean;status:string;sourceCurrent:boolean;maker:boolean;
 canEdit:boolean;canApprove:boolean;translationReviewerId?:string|null;actorId:string}){
 if(input.status==='RETIRED')return [];
 const {localization,status,sourceCurrent,maker,canEdit,canApprove,translationReviewerId,actorId}=input;
 const reviewed=!localization||!!translationReviewerId;
 const actions:string[]=[];
 if(canEdit&&maker){
  if(sourceCurrent&&reviewed&&['DRAFT','REVIEW_REQUIRED','REJECTED'].includes(status))actions.push('SUBMIT');
  actions.push('REFRESH');
 }
 if(canApprove){
  if(sourceCurrent&&localization&&status==='DRAFT'&&!maker)actions.push('TRANSLATION_REVIEW');
  if(sourceCurrent&&reviewed&&status==='IN_REVIEW'&&!maker&&translationReviewerId!==actorId)actions.push('DECIDE');
  if(sourceCurrent&&status==='APPROVED')actions.push('KEEP');
  actions.push('RETIRE');
 }
 return actions;
}
