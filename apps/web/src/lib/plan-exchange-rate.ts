export type ConversionPreview={
 target:string;asOf:string;complete:boolean;totalMinor:number|null;
 rows:{currency:string;minor:number;convertedMinor:number|null;rateSource:string|null;rateDate?:string}[];
};

export function parseConversionRows(text:string){
 const input:unknown=JSON.parse(text);
 if(!Array.isArray(input)||input.length===0||input.length>500)throw new Error('Enter one to 500 amounts');
 return input.map(row=>{
  if(!row||typeof row!=='object'||Object.keys(row).length!==2||typeof row.currency!=='string'||
     !/^[A-Z]{3}$/.test(row.currency)||!Number.isSafeInteger(row.minor)||row.minor<0||row.minor>2_000_000_000)
   throw new Error('Each amount needs a three-letter currency and a whole number of minor units');
  return {currency:row.currency as string,minor:row.minor as number};
 });
}
