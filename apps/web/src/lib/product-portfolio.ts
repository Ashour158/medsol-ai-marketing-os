export const stageOptions=['PIPELINE','LAUNCH','GROWTH','MATURE','DECLINE','RETIRED'];
export const tierOptions=['INVEST','MAINTAIN','REDUCE','NONE'];

export function marketPriority(raw:FormDataEntryValue|null){
 const markets=String(raw??'').trim().split(/[\s,]+/).filter(Boolean);
 return [...new Set(markets.map(value=>value.toUpperCase()))].map((market,index)=>({
  market,priority:index===0?'PRIMARY':'SECONDARY',
 }));
}
