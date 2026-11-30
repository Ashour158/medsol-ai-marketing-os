import type {PermissionId} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {evaluateKpi,metricById,type KpiDefinitionInput} from './custom-kpi.js';
import {json} from './x1-work-planning-domain.js';

export function canReceiveKpi(
 kpi:{definition:unknown;recipientIds:readonly string[]},userId:string,permissions:readonly PermissionId[],
){
 const metric=metricById((kpi.definition as KpiDefinitionInput).metricId);
 return !!metric&&permissions.includes('reports:view')&&permissions.includes(metric.permission)&&
  (!kpi.recipientIds.length||kpi.recipientIds.includes(userId));
}

export async function recordDueKpiSnapshots(db:PrismaService,organizationId:string,now=new Date()){
 const day=now.toISOString().slice(0,10);
 const candidates=await withMarketingTenant(db,organizationId,tx=>tx.customKpiDefinition.findMany({
  where:{organizationId,status:'APPROVED',snapshots:{none:{day}}},
  orderBy:[{updatedAt:'asc'},{id:'asc'}],take:200,select:{id:true},
 }));
 for(const {id} of candidates)await withMarketingTenant(db,organizationId,async tx=>{
  const kpi=await tx.customKpiDefinition.findFirst({where:{
   organizationId,id,status:'APPROVED',snapshots:{none:{day}},
  }});
  if(!kpi)return;
  const definition=kpi.definition as KpiDefinitionInput;
  if(!metricById(definition.metricId))return;
  const result=await evaluateKpi(tx,organizationId,definition,now);
  const recorded=await tx.customKpiSnapshot.createManyAndReturn({
   data:[{organizationId,kpiId:id,definitionVersion:kpi.version,day,result:json(result)}],
   skipDuplicates:true,select:{id:true},
  });
  if(recorded.length)await tx.auditEvent.create({data:{
   organizationId,actorType:'SYSTEM',actorId:'kpi-cadence',action:'CUSTOM_KPI_SNAPSHOT',
   objectType:'CustomKpiDefinition',objectId:id,correlationId:recorded[0]!.id,
   after:{day,definitionVersion:kpi.version,status:result.status,externalEffectsAuthorized:false},
  }});
 });
}
