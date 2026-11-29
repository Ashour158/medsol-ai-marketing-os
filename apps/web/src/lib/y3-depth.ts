export const y3Label=(s:string)=>s.toLowerCase().replaceAll('_',' ');
export function utcValue(value:string){return new Date(value).toISOString();}
export function scenarioRows(text:string){
 return JSON.parse(text) as {planLineId:string;expectedVersion:number;amountMinor:number}[];
}
export const moneyLabel=(minor:number,currency:string)=>minor.toLocaleString()+' '+currency+' minor units';
