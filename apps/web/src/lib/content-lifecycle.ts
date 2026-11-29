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
