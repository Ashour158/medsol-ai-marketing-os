import {BadRequestException} from '@nestjs/common';
import {exact,integer,list,offline,str} from './x1-work-planning-domain.js';

const SCALE=100_000_000n;

export function exchangeDate(raw:unknown,now=new Date()):Date{
 const value=str(raw,10);
 const parsed=new Date(value+'T00:00:00.000Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==value||parsed>now)
  throw new BadRequestException('Use a current or past calendar date');
 return parsed;
}

export function exchangeNumerator(raw:unknown):bigint{
 if(typeof raw!=='string'||!/^\d{1,7}(?:\.\d{1,8})?$/.test(raw))
  throw new BadRequestException('Enter a positive rate with up to eight decimal places');
 const [whole,fraction='']=raw.split('.');
 const numerator=BigInt(whole!)*SCALE+BigInt(fraction.padEnd(8,'0'));
 if(numerator<1n||numerator>1_000_000n*SCALE)throw new BadRequestException('Rate is out of bounds');
 return numerator;
}

export function exchangeRateText(numerator:bigint):string{
 const fraction=(numerator%SCALE).toString().padStart(8,'0').replace(/0+$/,'');
 return (numerator/SCALE).toString()+(fraction?'.'+fraction:'');
}

export function approvedCurrencyRows(raw:unknown){
 return list(raw,entry=>{
  const input=exact(entry,['currency','minor']);
  const currency=str(input.currency,3);
  if(!/^[A-Z]{3}$/.test(currency))throw new BadRequestException('Invalid currency');
  return {currency,minor:integer(input.minor)};
 },500,1);
}

export type ApprovedExchangeRate={id:string;fromCurrency:string;effectiveOn:Date;rateNumerator:bigint;sourceReference:string};

export function convertAtApprovedRate(amount:bigint,rateNumerator:bigint){
 return (amount*rateNumerator+SCALE/2n)/SCALE;
}

export function approvedConversion(rows:ReturnType<typeof approvedCurrencyRows>,target:string,rates:readonly ApprovedExchangeRate[]){
 const byCurrency=new Map(rates.map(rate=>[rate.fromCurrency,rate]));
 const converted=rows.map(row=>{
  if(row.currency===target)return {...row,convertedMinor:row.minor,rateSource:'Same currency'};
  const rate=byCurrency.get(row.currency);
  if(!rate)return {...row,convertedMinor:null,rateSource:null};
  const rounded=convertAtApprovedRate(BigInt(row.minor),rate.rateNumerator);
  return {...row,convertedMinor:Number(rounded),rateSource:rate.sourceReference,rateId:rate.id,rate:exchangeRateText(rate.rateNumerator),
   rateDate:rate.effectiveOn.toISOString().slice(0,10)};
 });
 const complete=converted.every(row=>row.convertedMinor!==null);
 const total=converted.reduce((sum,row)=>sum+(row.convertedMinor??0),0);
 if(!Number.isSafeInteger(total))throw new BadRequestException('Total is out of bounds');
 return {target,rows:converted,totalMinor:complete?total:null,complete,authority:'APPROVED_MANUAL',...offline};
}
