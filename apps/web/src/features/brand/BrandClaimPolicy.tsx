"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useState} from 'react';
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Area,Feedback,Field,Select,Submit} from '../work/X1Fields';

type Rules={voice:string;primaryColor:string;prohibitedClaims:string[];requiredDisclaimers:string[]};
type Revision={id:string;version:number;status:string;submittedBy:string;content:{sourceReference:string;rules:Rules}};
type Claim={id:string;version:number;status:string;createdBy:string;claimText:string;priorClaimId:string|null};
type Snapshot={
 brands:{id:string;name:string}[];claims:Claim[];sources:{id:string;title:string}[];
 profile:{approved:Revision|null;working:Revision|null;history:{version:number}[]}|null;
};
const base='brand/policies';
const values=(entry:FormDataEntryValue|null)=>String(entry??'').split('\n').map(row=>row.trim()).filter(Boolean);

export default function BrandClaimPolicy({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const allowed=can(session,'brand:view'),manage=can(session,'brand:manage'),decide=can(session,'approvals:decide');
 const [brand,setBrand]=useState('');
 const w=useX1<Snapshot>(base+(brand?'?brandId='+encodeURIComponent(brand):''),allowed);
 const current=w.data?.profile;
 const working=current?.working;
 const active=current?.approved;
 const suggested=working?.content??active?.content;
 const version=Math.max(0,...(current?.history.map(row=>row.version)??[]));
 const choices=[{id:'APPROVED',name:'Approve'},{id:'REJECTED',name:'Reject'}];
 if(!allowed)return <p role="alert">{tr("Brand viewing permission required.")}</p>;
 return <section className="alpha-card">
  <h3>{tr("Brand policies and claim lineage")}</h3><Feedback {...w}/>
  {w.data?.brands.length===0&&<p className="ui-empty">{tr("No active tenant brands.")}</p>}
  {!!w.data?.brands.length&&<label>{tr("Brand")}
   <select value={brand} onChange={event=>setBrand(event.target.value)}>
    <option value="">{tr("Choose a brand")}</option>
    {w.data.brands.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
   </select>
  </label>}
  {brand&&current&&<>
   <p>{active?'Approved policy version '+active.version:'No approved brand policy'}</p>
   {manage&&<Submit key={brand+'-'+version} busy={w.busy} button={tr("Save brand policy draft")} onSubmit={form=>void w.post(
    base+'/'+brand,{
     expectedVersion:version,policy:{sourceReference:form.get('source'),rules:{
      voice:form.get('voice'),primaryColor:form.get('color'),
      prohibitedClaims:values(form.get('prohibited')),requiredDisclaimers:values(form.get('disclaimers')),
     }},
    },
   )}>
    <Field name="source" label={tr("Internal source reference")} value={suggested?.sourceReference??'internal:brand/'}/>
    <Area name="voice" label={tr("Brand voice")} value={suggested?.rules.voice??''}/>
    <Field name="color" label={tr("Primary colour hex value")} value={suggested?.rules.primaryColor??'#075985'}/>
    <Area name="prohibited" label={tr("Prohibited claims, one per line")} value={suggested?.rules.prohibitedClaims.join('\n')??''} required={false}/>
    <Area name="disclaimers" label={tr("Required disclaimers, one per line")} value={suggested?.rules.requiredDisclaimers.join('\n')??''} required={false}/>
   </Submit>}
   {working?.status==='DRAFT'&&manage&&<button disabled={w.busy} onClick={()=>void w.post(base+'/'+working.id+'/review',{
    action:'SUBMIT',expectedVersion:working.version,
   })}>{tr("Submit for independent review")}</button>}
   {working?.status==='IN_REVIEW'&&manage&&decide&&working.submittedBy!==session.userId&&
    <Submit busy={w.busy} button={tr("Decide brand policy")} onSubmit={form=>void w.post(base+'/'+working.id+'/review',{
     action:'DECIDE',expectedVersion:working.version,decision:form.get('decision'),rationale:form.get('reason'),
    })}><Select name="decision" label={tr("Decision")} options={choices}/><Area name="reason" label={tr("Decision rationale")}/></Submit>}
   {active&&can(session,'compliance:manage')&&!!w.data?.sources.length&&<Submit busy={w.busy} button={tr("Submit branded claim")} onSubmit={form=>{
    const prior=w.data?.claims.find(row=>row.id===form.get('prior'));
    void w.post('compliance/branded-claims/'+brand,{
     expectedVersion:prior?.version??0,...(prior?{priorClaimId:prior.id}:{}),
     claimText:form.get('claim'),referenceType:form.get('type'),citation:form.get('citation'),evidenceDocumentId:form.get('evidence'),
    });
   }}>
    <Area name="claim" label={tr("Exact claim wording")}/>
    <Select name="type" label={tr("Reference type")} options={['LABEL','STUDY','APPROVED_CLAIM','GUIDELINE','OTHER'].map(id=>({id,name:id.toLowerCase().replaceAll('_',' ')}))}/>
    <Field name="citation" label={tr("Citation or evidence locator")}/>
    <Select name="evidence" label={tr("Reviewed source document")} options={w.data.sources.map(row=>({id:row.id,name:row.title}))}/>
    <Select name="prior" label={tr("Predecessor claim")} optional options={w.data.claims.filter(row=>row.status==='ACTIVE').map(row=>({id:row.id,name:row.claimText}))}/>
   </Submit>}
   {w.data?.claims.map(row=><article key={row.id}>
    <p>{row.claimText} · {row.status.toLowerCase().replaceAll('_',' ')}</p>
    {row.status==='IN_REVIEW'&&row.createdBy!==session.userId&&decide&&can(session,'claims:review')&&
     <Submit busy={w.busy} button={tr("Decide branded claim")} onSubmit={form=>void w.post('compliance/branded-claims/'+row.id+'/review',{
      expectedVersion:row.version,decision:form.get('decision'),rationale:form.get('reason'),
     })}><Select name="decision" label={tr("Decision")} options={choices}/><Area name="reason" label={tr("Decision rationale")}/></Submit>}
   </article>)}
  </>}
 </section>;
}
