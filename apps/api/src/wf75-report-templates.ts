import {BadRequestException,ConflictException,ForbiddenException} from '@nestjs/common';
import {reportDefinition,type ReportResult} from './report-catalog.js';
import {choice,exact,identifier,str} from './x1-work-planning-domain.js';

/** Part XV C9c (WF75): user-authored report templates over one catalogued report plus approved custom KPIs.
 *  Templates only choose and order columns; the report owner still builds every figure and checks permissions. */
export const TEMPLATE_ACTIONS=['SUBMIT','APPROVE','REJECT','RETIRE'] as const;
export type TemplateAction=typeof TEMPLATE_ACTIONS[number];
export type TemplateStatus='DRAFT'|'IN_REVIEW'|'APPROVED'|'RETIRED';
export interface TemplateInput{name:string;sourceReportId:string;columns:string[];kpiIds:string[]}
const COLUMN=/^[A-Za-z][A-Za-z0-9_]{0,39}$/;
function unique(v:unknown,name:string,max:number,min:number,check:(x:unknown)=>string){
 if(!Array.isArray(v)||v.length<min||v.length>max)throw new BadRequestException(name+': '+min+'-'+max+' entries');
 const out=v.map(check);
 if(new Set(out).size!==out.length)throw new BadRequestException(name+': duplicates are not allowed');
 return out;
}
export function templateInput(raw:unknown):TemplateInput{
 const b=exact(raw,['name','sourceReportId','columns'],['kpiIds']);
 const name=str(b.name,120).trim();
 if(name.length<3)throw new BadRequestException('name: 3-120 characters');
 const sourceReportId=reportDefinition(str(b.sourceReportId,64)).id;
 const columns=unique(b.columns,'columns',30,1,x=>{if(typeof x!=='string'||!COLUMN.test(x))throw new BadRequestException('columns: invalid column key');return x;});
 const kpiIds=b.kpiIds===undefined?[]:unique(b.kpiIds,'kpiIds',20,0,identifier);
 return{name,sourceReportId,columns,kpiIds};
}
/** Column keys a template asks for that the source report does not produce. */
export const unknownColumns=(wanted:readonly string[],available:readonly {key:string}[])=>wanted.filter(k=>!available.some(c=>c.key===k));
export function templateTransition(t:{status:string;submittedBy:string|null},action:TemplateAction,actor:string):TemplateStatus{
 const need=(ok:boolean,msg:string)=>{if(!ok)throw new ConflictException(msg);};
 switch(action){
  case 'SUBMIT':need(t.status==='DRAFT','Only a draft can be submitted');return 'IN_REVIEW';
  case 'APPROVE':case 'REJECT':
   need(t.status==='IN_REVIEW','Only a template in review can be decided');
   if(t.submittedBy===actor)throw new ForbiddenException('A second person must review a template you submitted');
   return action==='APPROVE'?'APPROVED':'DRAFT';
  case 'RETIRE':need(t.status!=='RETIRED','Template already retired');return 'RETIRED';
 }
}
export const templateAction=(v:unknown)=>choice(v,TEMPLATE_ACTIONS);
export interface KpiFigure{kpiId:string;name:string;value:number|null;status:string;allowed:boolean}
/** Keeps the template's columns in its order and adds KPI figures to the summary. A KPI the viewer
 *  may not see is left out with a note; a KPI without data reads "No data", never zero. */
export function applyTemplate(r:ReportResult,t:{id:string;name:string;columns:readonly string[]},kpis:readonly KpiFigure[]):ReportResult&{templateId:string;templateName:string}{
 const missing=unknownColumns(t.columns,r.columns);
 const columns=t.columns.flatMap(k=>r.columns.filter(c=>c.key===k));
 const rows=r.rows.map(row=>Object.fromEntries(columns.map(c=>[c.key,row[c.key]??null])));
 const summary:Record<string,string|number>={...r.summary};
 for(const k of kpis)if(k.allowed)summary['KPI: '+k.name]=k.value===null?'No data':k.value;
 const notes=[...r.notes];
 if(missing.length)notes.push('The source report no longer provides: '+missing.join(', ')+'.');
 const hidden=kpis.filter(k=>!k.allowed).length;
 if(hidden)notes.push(hidden+' KPI(s) in this template are left out because you lack access to their source.');
 return{...r,title:t.name+' ('+r.title+')',columns,rows,summary,notes,templateId:t.id,templateName:t.name};
}
