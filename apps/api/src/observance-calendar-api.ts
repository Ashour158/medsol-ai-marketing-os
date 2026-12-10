import { BadRequestException } from '@nestjs/common';
import { INDUSTRY_PACKS, observancesToIcs, searchObservances, type ObservanceSearchResult } from '@medsol/contracts';

/** Query-string adapter for the marketing-moments calendar. Read-only reference
 * data: tenant scope comes from the verified identity and is echoed only. */
const list=(v:unknown,max:number)=>{
 if(v===undefined||v==='')return[];
 if(typeof v!=='string'||v.length>max)throw new BadRequestException('Invalid calendar filter');
 return v.split(',').map(s=>s.trim()).filter(Boolean);
};
const flag=(v:unknown)=>v==='true'||v==='1';
export function observanceSearchFromQuery(organizationId:string,q:Record<string,unknown>|undefined,settings:Record<string,unknown>={}):ObservanceSearchResult&{organizationId:string}{
 const query=q??{};
 const today=new Date().toISOString().slice(0,10);
 const plusDays=(n:number)=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
 try{
  const result=searchObservances({
   from:typeof query.from==='string'&&query.from?query.from:today,
   to:typeof query.to==='string'&&query.to?query.to:plusDays(90),
   countries:query.countries===undefined&&Array.isArray(settings['org.countries'])?settings['org.countries'].filter((v):v is string=>typeof v==='string'):list(query.countries,400),industries:query.industries===undefined&&Array.isArray(settings['org.industryPacks'])?settings['org.industryPacks'].filter((v):v is string=>typeof v==='string'):list(query.industries,800),categories:list(query.categories,200),
   query:typeof query.q==='string'?query.q:'',includeGlobal:query.includeGlobal===undefined?true:flag(query.includeGlobal),
   excludeSomber:flag(query.excludeSomber)
  });
  return{organizationId,...result};
 }catch(error){
  if(error instanceof BadRequestException)throw error;
  throw new BadRequestException(error instanceof Error?error.message:'Invalid calendar search');
 }
}
export function observanceIcsFromQuery(organizationId:string,q:Record<string,unknown>|undefined,settings:Record<string,unknown>={}){
 const result=observanceSearchFromQuery(organizationId,q,settings);
 return{organizationId,filename:'marketing-moments-'+result.from+'-to-'+result.to+'.ics',contentType:'text/calendar',
  events:result.occurrences.length,ics:observancesToIcs(result.occurrences),externalEffectsAuthorized:false as const};
}
export function industryPackList(){
 return{packs:INDUSTRY_PACKS,grantsPermissions:false as const,relaxesPlatformControls:false as const};
}
