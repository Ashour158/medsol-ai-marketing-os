export type ReconciliationCriteria={
 campaignId:string;metric:string;currency:string|null;leftSource:string;rightSource:string;tolerance:number;
};

export function reconciliationScheduleBody(form:FormData){
 const text=(key:string)=>String(form.get(key)??'').trim();
 return {title:text('title'),enabled:true,expectedVersion:0,criteria:{
  campaignId:text('campaign'),metric:text('metric'),currency:text('currency')||null,
  leftSource:text('left'),rightSource:text('right'),tolerance:Number(text('tolerance')),
 }};
}
