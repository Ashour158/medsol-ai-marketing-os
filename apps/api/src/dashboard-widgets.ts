import type {PermissionId} from '@medsol/contracts';
import {BadRequestException} from '@nestjs/common';
// Close-out Z5b
import {exact,integer,str} from './x1-work-planning-domain.js';
export const DASHBOARD_SOURCES=['executive','campaigns','approvals','workload','ai-usage','custom-kpis'] as const;
export type DashboardSource=typeof DASHBOARD_SOURCES[number];
export const WIDGET_CATALOG=[
 {source:'executive',field:'campaigns',type:'bar',title:'Campaigns by status'},
 {source:'executive',field:'approvals',type:'kpi',title:'Pending and overdue approvals'},
 {source:'executive',field:'publications',type:'bar',title:'Simulated publications'},
 {source:'executive',field:'runs',type:'bar',title:'AI run status (7 days)'},
 {source:'executive',field:'cost',type:'kpi',title:'Monthly AI estimated and billed cost'},
 {source:'executive',field:'incidents',type:'kpi',title:'Open incidents'},
 {source:'executive',field:'notifications',type:'kpi',title:'My unread notifications'},
 {source:'executive',field:'moments',type:'list',title:'Upcoming marketing moments'},
 {source:'campaigns',field:'rows',type:'table',title:'Campaign readiness'},
 {source:'approvals',field:'byType',type:'bar',title:'Pending by object type'},
 {source:'approvals',field:'age',type:'bar',title:'Approval age'},
 {source:'approvals',field:'decision',type:'kpi',title:'Decision metrics'},
 {source:'approvals',field:'oldest',type:'table',title:'Oldest pending approvals'},
 {source:'workload',field:'rows',type:'table',title:'Workload by requester'},
 {source:'ai-usage',field:'runs',type:'table',title:'Agent runs by status'},
 {source:'ai-usage',field:'daily',type:'line',title:'Daily estimated cost'},
 {source:'ai-usage',field:'cost',type:'kpi',title:'Estimated vs verified billed'},
 // Close-out K10
 {source:'custom-kpis',field:'kpis',type:'table',title:'Custom KPIs'}
] as const;
const sourcePermissions:Record<string,PermissionId>={
 'campaigns':'campaign:view','approvals':'approvals:view','workload':'approvals:view',
 'ai-usage':'budget:view','custom-kpis':'reports:view',
};
const executivePermissions:Record<string,PermissionId>={
 campaigns:'campaign:view',approvals:'approvals:view',publications:'social:view',runs:'agents:view',
 cost:'budget:view',incidents:'operations:view',notifications:'notifications:view',moments:'calendar:view',
};
export const widgetPermission=(source:string,field:string):PermissionId=>
 (source==='executive'?executivePermissions[field]:sourcePermissions[source])??'dashboard:view';
export const CUSTOM_KPI_FIELD=/^kpi-[A-Za-z0-9_-]{1,128}$/;
export const WIDGET_SIZES=['standard','wide'] as const;
export type DashboardWidget={id:string;type:string;source:DashboardSource;field:string;title:string;size?:typeof WIDGET_SIZES[number]};
export function validateWidgets(raw:unknown):DashboardWidget[]{
 if(!Array.isArray(raw)||raw.length>24)throw new BadRequestException('At most 24 dashboard widgets');
 const seen=new Set<string>();
 return raw.map(value=>{
  const v=exact(value,['field','id','source','title','type'],['size']);
  const id=str(v.id,64),title=str(v.title,100),field=str(v.field,132),type=str(v.type,20);
  const dynamic=v.source==='custom-kpis'&&type==='kpi'&&CUSTOM_KPI_FIELD.test(field);
  if(!/^[A-Za-z0-9_-]+$/.test(id)||seen.has(id)||
     !dynamic&&!WIDGET_CATALOG.some(w=>w.source===v.source&&w.field===field&&w.type===type))
   throw new BadRequestException('Invalid or duplicate dashboard widget');
  if(v.size!==undefined&&v.size!=='standard'&&v.size!=='wide')throw new BadRequestException('Invalid dashboard widget size');
  seen.add(id);
  return {id,type,source:v.source as DashboardSource,field,title,...(v.size?{size:v.size}:{})};
 });
}
export function parseLayout(raw:unknown){
 const v=exact(raw,['dashboardId','expectedVersion','widgets'],['title']);
 const dashboardId=str(v.dashboardId,80);
 const custom=/^custom-[a-z0-9-]{8,64}$/.test(dashboardId);
 if(!custom&&!DASHBOARD_SOURCES.includes(dashboardId as DashboardSource))throw new BadRequestException('Unknown dashboard ID');
 if(!custom&&v.title!==undefined)throw new BadRequestException('Only custom dashboards have titles');
 return {dashboardId,expectedVersion:integer(v.expectedVersion),widgets:validateWidgets(v.widgets),
  custom,title:custom?str(v.title,100,3):null};
}
