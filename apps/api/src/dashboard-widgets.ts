import {BadRequestException} from '@nestjs/common';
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
export type DashboardWidget={id:string;type:string;source:DashboardSource;field:string;title:string};
export function validateWidgets(raw:unknown):DashboardWidget[]{
 if(!Array.isArray(raw)||raw.length>24)throw new BadRequestException('At most 24 dashboard widgets');
 const seen=new Set<string>();
 return raw.map(v=>{
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join(',')!=='field,id,source,title,type'||typeof v.id!=='string'||! /^[A-Za-z0-9_-]{1,64}$/.test(v.id)||seen.has(v.id)||typeof v.title!=='string'||!v.title.trim()||v.title.length>100||!WIDGET_CATALOG.some(w=>w.source===v.source&&w.field===v.field&&w.type===v.type))throw new BadRequestException('Invalid or duplicate dashboard widget');
  seen.add(v.id);return{id:v.id,type:v.type,source:v.source,field:v.field,title:v.title.trim()};
 });
}
export function parseLayout(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Layout object required');
 const v=raw as Record<string,unknown>;
 if(Object.keys(v).sort().join(',')!=='dashboardId,expectedVersion,widgets'||!DASHBOARD_SOURCES.includes(v.dashboardId as DashboardSource)||typeof v.expectedVersion!=='number'||!Number.isSafeInteger(v.expectedVersion)||v.expectedVersion<0)throw new BadRequestException('Dashboard ID and expectedVersion required');
 return{dashboardId:v.dashboardId as DashboardSource,expectedVersion:v.expectedVersion,widgets:validateWidgets(v.widgets)};
}
