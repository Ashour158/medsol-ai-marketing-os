import {BadRequestException,ConflictException} from '@nestjs/common';
import {choice,date,exact,finite,integer,list,str} from './x1-work-planning-domain.js';

export type Frequency='DAILY'|'WEEKLY'|'MONTHLY';
export function occurrenceDates(first:Date,end:Date,frequency:Frequency,now:Date){
 if(end<first||end.getTime()-first.getTime()>366*86400000)throw new BadRequestException('Invalid recurrence interval');
 const output:string[]=[];
 for(let i=0;i<367;i++){
  let d:Date;
  if(frequency==='MONTHLY'){
   d=new Date(first);
   const day=first.getUTCDate();
   d.setUTCDate(1);
   d.setUTCMonth(first.getUTCMonth()+i);
   const month=d.getUTCMonth();
   const last=new Date(d);
   last.setUTCMonth(month+1,0);
   d.setUTCDate(Math.min(day,last.getUTCDate()));
  }else d=new Date(first.getTime()+i*(frequency==='WEEKLY'?7:1)*86400000);
  if(d>end||d>now)break;
  output.push(d.toISOString());
 }
 return output;
}
export function recurrenceInput(raw:unknown){
 const b=exact(raw,['title','frequency','firstAt','endAt','task','expectedVersion']);
 const firstAt=date(b.firstAt),endAt=date(b.endAt);
 const frequency=choice(b.frequency,['DAILY','WEEKLY','MONTHLY'] as const);
 occurrenceDates(firstAt,endAt,frequency,endAt);
 return {title:str(b.title,160),frequency,firstAt,endAt,task:b.task,expectedVersion:integer(b.expectedVersion)};
}
export function reconcilePurchase(committedMinor:number,entries:readonly {kind:string;amountMinor:number}[]){
 const total=(kind:string)=>entries.filter(x=>x.kind===kind).reduce((n,x)=>n+x.amountMinor,0);
 const delivered=total('DELIVERY'),invoiced=total('INVOICE'),credits=total('CREDIT'),net=invoiced-credits;
 if(credits>invoiced||net<0||delivered>committedMinor||net>committedMinor)
  throw new ConflictException('Reconciliation exceeds approved commitment or credits exceed invoices');
 return {orderedMinor:committedMinor,deliveredMinor:delivered,invoicedMinor:invoiced,creditMinor:credits,
  netInvoiceMinor:net,deliveryVarianceMinor:committedMinor-delivered,invoiceVarianceMinor:delivered-net,
  matched:delivered===committedMinor&&net===delivered,manualEvidence:true,externalEffectsAuthorized:false as const};
}
export function conversionTotal(raw:unknown,target:string){
 if(!/^[A-Z]{3}$/.test(target))throw new BadRequestException('Currency required');
 const rows=list(raw,x=>{
  const b=exact(x,['currency','minor'],['rate','rateSource','rateDate']);
  const currency=str(b.currency,3),minor=integer(b.minor);
  if(!/^[A-Z]{3}$/.test(currency))throw new BadRequestException('Invalid currency');
  if(currency===target)return {currency,minor,convertedMinor:minor,rateSource:'same currency'};
  if(b.rate===undefined||b.rateSource===undefined||b.rateDate===undefined)
   return {currency,minor,convertedMinor:null,rateSource:null};
  const rate=finite(b.rate);
  if(rate<=0||rate>1e6)throw new BadRequestException('Invalid recorded minor-unit conversion ratio');
  const rateDate=date(b.rateDate);
  if(rateDate>new Date())throw new BadRequestException('Future rate evidence');
  const convertedMinor=Math.round(minor*rate);
  if(!Number.isSafeInteger(convertedMinor))throw new BadRequestException('Conversion out of bounds');
  return {currency,minor,convertedMinor,rateSource:str(b.rateSource,300,3),rateDate:rateDate.toISOString()};
 },500);
 const complete=rows.every(x=>x.convertedMinor!==null);
 const total=rows.reduce((s,x)=>s+(x.convertedMinor??0),0);
 if(!Number.isSafeInteger(total))throw new BadRequestException('Total out of bounds');
 return {target,rows,totalMinor:complete?total:null,complete,externalEffectsAuthorized:false as const};
}
export function rollup(values:readonly (number|null)[],aggregation:'SUM'|'MEAN'){
 const present=values.filter((v):v is number=>v!==null);
 const sum=present.reduce((a,b)=>a+b,0);
 return {value:present.length?(aggregation==='SUM'?sum:sum/present.length):null,
  known:present.length,missing:values.length-present.length,complete:present.length===values.length};
}
export function readinessAge(verifiedAt:Date,now:Date,days:number){
 return now.getTime()-verifiedAt.getTime()>integer(days,1,365)*86400000;
}
