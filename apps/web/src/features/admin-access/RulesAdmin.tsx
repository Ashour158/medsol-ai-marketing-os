"use client";
import {useState,useEffect,useCallback} from 'react';
import {APPROVAL_OBJECT_TYPES,PERMISSION_CATALOG,requiredApprovalSteps,type ApprovalContext} from '@medsol/contracts';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import MoneyInput from '../shared/MoneyInput';
import {useOrganizationCurrency} from '../../lib/use-organization-currency';
import {blankRule,ruleForm,rulePayload,type RuleForm,type RuleRecord} from '../../lib/admin-access';
export default function RulesAdmin({session}:{session:WorkspaceSession}){
 const currency=useOrganizationCurrency();
 const [rules,setRules]=useState<RuleRecord[]>([]),[form,setForm]=useState<RuleForm>(blankRule),[editing,setEditing]=useState<RuleRecord|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const manage=can(session,'rules:manage'),view=manage||can(session,'approvals:view');
 const refresh=useCallback(async()=>{if(!view)return;try{setRules(await apiJson<RuleRecord[]>('admin/rules'));}catch(e){setError(String(e));}},[view]);useEffect(()=>{void refresh();},[refresh]);
 const set=<K extends keyof RuleForm>(key:K,value:RuleForm[K])=>setForm(old=>({...old,[key]:value}));
 let preview:ReturnType<typeof requiredApprovalSteps>=[];try{const payload=rulePayload({...form,name:form.name||'Preview rule'}),w=payload.when;const context:ApprovalContext={objectType:payload.objectType,risk:w.minRisk??'R2',...(w.budgetAboveMinor!==undefined?{budgetMinor:w.budgetAboveMinor+1}:{}),...(w.channels?.[0]?{channel:w.channels[0]}:{}),...(w.countries?.[0]?{country:w.countries[0]}:{}),...(w.regulatedClaims!==undefined?{regulatedClaims:w.regulatedClaims}:{})};preview=requiredApprovalSteps([...rules.filter(r=>r.id!==editing?.id).map(r=>({...r,id:r.ruleId})),{...payload,id:editing?.ruleId??'preview'}],context);}catch{}
 async function save(){setBusy(true);setError('');try{const body=rulePayload(form);await apiJson(editing?'admin/rules/'+encodeURIComponent(editing.id)+'/update':'admin/rules',{method:'POST',body:editing?{...body,expectedVersion:editing.version}:body});setEditing(null);setForm(blankRule);await refresh();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 if(!view)return <p>Approval rules permission required.</p>;
 return <section><h2>Approval rules</h2>{error&&<p role="alert">{error}</p>}<ul>{rules.map(r=><li key={r.id}>{r.name} · {r.objectType} · {r.enabled?'Enabled':'Disabled'} · {r.require.approvals} × {r.require.permission}{manage&&<button onClick={()=>{setEditing(r);setForm(ruleForm(r));}}>Edit</button>}</li>)}</ul>
 {manage&&<form onSubmit={e=>{e.preventDefault();void save();}}><h3>{editing?'Edit rule':'New rule'}</h3><label>Name<input value={form.name} required onChange={e=>set('name',e.target.value)}/></label>
 <label>Object type<select value={form.objectType} onChange={e=>set('objectType',e.target.value as RuleForm['objectType'])}>{APPROVAL_OBJECT_TYPES.map(t=><option key={t}>{t}</option>)}</select></label>
 <label>Minimum risk<select value={form.minRisk} onChange={e=>set('minRisk',e.target.value as RuleForm['minRisk'])}><option value="">Any</option>{['R0','R1','R2','R3','R4'].map(x=><option key={x}>{x}</option>)}</select></label>
 <MoneyInput key={currency+"|"+(form.name||"new")} label="Budget above" currency={currency} required={false} {...(form.budget.trim()?{defaultMinor:Number(form.budget)}:{})} onMinorChange={m=>set('budget',m===null?'':String(m))}/>
 <label>Channels (comma separated)<input value={form.channels} onChange={e=>set('channels',e.target.value)}/></label><label>Countries (ISO codes)<input value={form.countries} onChange={e=>set('countries',e.target.value)}/></label>
 <label>Regulated claims<select value={form.claims} onChange={e=>set('claims',e.target.value as RuleForm['claims'])}><option value="">Any</option><option value="true">Yes</option><option value="false">No</option></select></label>
 <label>Required permission<select value={form.permission} onChange={e=>set('permission',e.target.value)}>{PERMISSION_CATALOG.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
 <label>Required distinct approvers<input type="number" min="1" max="5" value={form.approvals} onChange={e=>set('approvals',e.target.value)}/></label><label>Role keys (optional)<input value={form.roleKeys} onChange={e=>set('roleKeys',e.target.value)}/></label><label><input type="checkbox" checked={form.enabled} onChange={e=>set('enabled',e.target.checked)}/>Enabled</label>
 <h4>Live matching-scenario preview</h4><ol>{preview.map(p=><li key={p.ruleId}>{p.name}: {p.approvals} × {p.permission}</li>)}</ol><p>Platform floors and independent reviewers cannot be bypassed. Campaign and creative requests are wired in C1; other object types are definitions only.</p><button disabled={busy}>Save rule</button><button type="button" onClick={()=>{setEditing(null);setForm(blankRule);}}>Reset</button></form>}</section>;
}
