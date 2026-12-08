import type {MarketingHttpRequest} from '../marketing-http.js';
import {BadRequestException,Body,Controller,ForbiddenException,Get,Param,Post,Query,Req} from '@nestjs/common';
import {ConfigReportingService} from '../config-reporting.service.js';
// Close-out Z5b
import {exact} from '../x1-work-planning-domain.js';
import {holdsFine} from '../effective-permissions.js';

function noQuery(q:Record<string,unknown>){
 if(Object.keys(q??{}).length)throw new BadRequestException('Unexpected query fields');
}

/** Close-out K10: staged configuration release, custom field values and custom KPIs. */
@Controller()
export class K10Controller{
 constructor(private readonly svc:ConfigReportingService){}
 @Get('marketing/admin/releases/:id')
 history(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string){noQuery(q);return this.svc.releaseHistory(r.identity,id);}
 @Post('marketing/admin/releases/:id/apply')
 apply(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.releaseApply(r.identity,id,b);}
 @Post('marketing/admin/releases/:id/rollback')
 rollback(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.releaseRollback(r.identity,id,b);}
 @Get('marketing/custom-fields/:objectType')
 // Close-out Z5b
 fields(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('objectType') t:string){
  const query=exact(q??{},[],['objectId']);
  return this.svc.customFields(r.identity,t,query.objectId);
 }
 @Post('marketing/custom-fields/:objectType/:objectId')
 saveFields(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('objectType') t:string,@Param('objectId') id:string,@Body() b:unknown){
  noQuery(q);return this.svc.saveCustomFields(r.identity,t,id,b);
 }
 @Get('marketing/kpis/custom')
 kpis(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>){noQuery(q);return this.svc.kpis(r.identity);}
 @Post('marketing/kpis/custom')
 saveKpi(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Body() b:unknown){noQuery(q);return this.svc.saveKpi(r.identity,b);}
 @Post('marketing/kpis/custom/:id/submit')
 submit(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.kpiAction(r.identity,id,'submit',b);}
 @Post('marketing/kpis/custom/:id/decide')
 decide(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.kpiAction(r.identity,id,'decide',b);}
 @Post('marketing/kpis/custom/:id/retire')
 retire(@Req() r:MarketingHttpRequest,@Query() q:Record<string,unknown>,@Param('id') id:string,@Body() b:unknown){noQuery(q);return this.svc.kpiAction(r.identity,id,'retire',b);}
 /** Dashboard source for the C2 dashboards: same shape as DashboardService.read. */
 @Get('marketing/dashboards/custom-kpis')
 async dashboard(@Req() r:MarketingHttpRequest){
  if(!holdsFine(r.identity,'dashboard:view'))throw new ForbiddenException('Marketing permission denied: dashboard:view');
  const values=await this.svc.approvedValues(r.identity);
  const rows=values.map(v=>{const res=v.result as {value?:number|null;status:string;period?:{from:string;to:string}}|null;
   return{KPI:v.name,Value:res?.value??null,Status:res?.status??'NO_DATA',Window:res?.period?res.period.from+' to '+res.period.to:'',
    Source:v.metric?v.metric.source+(v.metric.simulated?' (synthetic)':''):''};});
  return{organizationId:r.identity.organizationId,asOf:new Date().toISOString(),source:'custom-kpis',
   widgets:{kpis:{source:'CustomKpiService',value:rows,scope:'Approved custom KPIs you are permitted to see'},
    ...Object.fromEntries(values.map((v,i)=>['kpi-'+v.id,{
     source:'CustomKpiService',value:{Value:rows[i]!.Value,Status:rows[i]!.Status,Window:rows[i]!.Window},
     simulated:(v.result as {lineage?:{simulatedSource:boolean}}|null)?.lineage?.simulatedSource??v.metric?.simulated??false,
    }]))}};
 }
}
