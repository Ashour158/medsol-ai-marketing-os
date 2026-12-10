import {BadRequestException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {searchObservances} from '@medsol/contracts';
import {GovernedProfileService} from './k6-profiles.service.js';
import type {BusinessCalendar} from './wf69-sla-clock.js';

export type MarketCalendar=BusinessCalendar&{market?:string;includeMarketObservances?:boolean};
const day=86_400_000;
const iso=(dayMs:number)=>new Date(dayMs).toISOString().slice(0,10);

export function marketCode(value:unknown):string{
 if(typeof value!=='string'||!/^[A-Z]{2}$/.test(value))throw new BadRequestException('Use a two-letter market code in uppercase');
 return value;
}

export function pinCalendarObservances(calendar:MarketCalendar,now:Date):BusinessCalendar{
 if(!calendar.market||!calendar.includeMarketObservances)return calendar;
 const occurrences=searchObservances({
  from:iso(now.getTime()-day),to:iso(now.getTime()+91*day),countries:[calendar.market],includeGlobal:false,
  categories:['NATIONAL'],limit:366,
 }).occurrences;
 const dates=new Set(calendar.holidays);
 for(const occurrence of occurrences){
  if(occurrence.dateCertainty!=='EXACT')continue;
  const last=Date.parse(occurrence.endDate);
  for(let at=Date.parse(occurrence.startDate);at<=last;at+=day)dates.add(iso(at));
 }
 return {...calendar,holidays:[...dates].sort()};
}

export async function selectMarketCalendar(tx:Prisma.TransactionClient,org:string,market:string|null,now:Date){
 let selectedMarket=market;
 if(!selectedMarket){
  const profile=await GovernedProfileService.approvedIn(tx,org,'MARKETING_CONTEXT','org');
  const countries=(profile?.content as {countries?:unknown}|undefined)?.countries;
  if(Array.isArray(countries)&&countries.length===1&&typeof countries[0]==='string'&&/^[A-Z]{2}$/.test(countries[0]))
   selectedMarket=countries[0];
 }
 const [row]=await tx.$queryRaw<{calendar:MarketCalendar}[]>`
  SELECT "calendar" FROM "SlaCalendarRevision"
  WHERE "organizationId"=${org} AND ("calendar"->>'market'=${selectedMarket} OR "calendar"->>'market' IS NULL)
  ORDER BY ("calendar"->>'market' IS NOT NULL) DESC,"version" DESC
  LIMIT 1
 `;
 return {market:selectedMarket,calendar:row?pinCalendarObservances(row.calendar,now):null};
}
