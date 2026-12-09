"use client";
import {useEffect,useState} from 'react';
import {INDUSTRY_PACKS,type SettingDefinition,type SettingScope} from '@medsol/contracts';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {usePilotLanguage,usePilotMessages} from '../../lib/pilot-messages';
import {riskyChanges,SECURITY_EXPLANATIONS} from '../../lib/admin-journeys';
import {useConfirmDialog} from '../shared/ConfirmDialog';
import {listInput,sectionGroups,settingPatch} from '../../lib/settings-center';
import HubOrderField from './HubOrderField';
type ClaimsReview={level:string;reviewerRoles:string[]};
type Document={values:Record<string,unknown>;version:number;updatedAt:string|null;updatedBy:string|null};
export default function SettingsCenter({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),language=usePilotLanguage(),{confirm}=useConfirmDialog(),[notice,setNotice]=useState('');
 const loadFailed=tr("Settings could not be loaded. Try Reload in a moment.");
 const [scope,setScope]=useState<SettingScope>(can(session,'settings:view')?'ORGANIZATION':'USER'),[brand,setBrand]=useState(''),[brands,setBrands]=useState<{id:string;name:string}[]>([]),[schema,setSchema]=useState<SettingDefinition[]>([]),[doc,setDoc]=useState<Document|null>(null),[values,setValues]=useState<Record<string,unknown>>({}),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
 const orgView=can(session,'settings:view'),userView=can(session,'notifications:view');
 useEffect(()=>{let live=true;setSchema([]);setBrands([]);setDoc(null);setValues({});if(orgView||userView)apiJson<{schema:SettingDefinition[]}>('admin/settings/schema').then(r=>{if(live)setSchema(r.schema);}).catch(()=>{if(live)setError(loadFailed);});if(orgView)apiJson<{id:string;name:string}[]>('tenancy/brands').then(r=>{if(live)setBrands(r);}).catch(()=>{if(live)setError(loadFailed);});return()=>{live=false;};},[session.organizationId,session.userId,orgView,userView]);
 const ref=scope==='BRAND'?brand:scope==='USER'?session.userId:'';
 useEffect(()=>{let live=true;setDoc(null);setValues({});if(scope==='BRAND'&&!brand||scope==='USER'&&!userView||scope!=='USER'&&!orgView)return;setBusy(true);setError('');apiJson<Document>('admin/settings?scope='+scope+'&ref='+encodeURIComponent(ref)).then(d=>{if(live){setDoc(d);setValues(d.values);}}).catch(()=>{if(live)setError(loadFailed);}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[session.organizationId,session.userId,scope,ref,brand,revision,orgView,userView]);
 const [claims,setClaims]=useState<ClaimsReview|null>(null),[claimsUnavailable,setClaimsUnavailable]=useState(false);
 useEffect(()=>{
  setClaims(null);setClaimsUnavailable(false);
  if(scope!=='ORGANIZATION'||!orgView||!doc)return;
  let current=true;
  apiJson<ClaimsReview>('admin/settings/claims-review').then(result=>{if(current)setClaims(result);})
   .catch(()=>{if(current)setClaimsUnavailable(true);});
  return()=>{current=false;};
 },[doc,scope,orgView,session.organizationId]);
 const fields=schema.filter(d=>d.scope===scope&&d.key!=='user.pinnedWorkspaceSections');
 const change=(key:string,value:unknown)=>{setValues(v=>({...v,[key]:value}));};
 async function save(){if(!doc)return;setError('');setNotice('');let patch:Record<string,unknown>;try{patch=settingPatch(fields,doc.values,values,session.permissions);}catch(e){setError(e instanceof Error&&e.message?e.message:tr("Check the highlighted values and try again."));return;}
 if(!Object.keys(patch).length){setNotice(tr("Nothing to save: no settings changed."));return;}
 const risky=riskyChanges(doc.values,patch,k=>fields.find(d=>d.key===k)?.section);
 if(risky.length&&!await confirm(tr("Confirm these protection changes: {list}. Turning off a safety setting never grants external execution authority.").replace('{list}',risky.map(k=>tr(fields.find(d=>d.key===k)?.label??k)).join(', '))))return;
 setBusy(true);try{const next=await apiJson<Document>('admin/settings/update',{method:'POST',body:{scope,ref,patch,expectedVersion:doc.version}});setDoc(next);setValues(next.values);setNotice(tr("Settings saved."));window.dispatchEvent(new Event("workspace-preferences-changed"));}catch(e){const m=e instanceof Error?e.message:'';setError(/409|conflict|version/i.test(m)?tr("Someone else changed these settings. Select Reload to see the latest values, then make your change again."):m||tr("Settings could not be saved."));}finally{setBusy(false);}}
 if(!orgView&&!userView)return <p className="ui-empty">{tr("Settings permission required.")}</p>;
 const SCOPE_LABEL={ORGANIZATION:'Company',BRAND:'Brand',USER:'My preferences'} as const;
 return <section className="ui-page"><header className="ui-page-head"><h2>{tr("Settings center")}</h2><p className="ui-hint">{tr("Company-wide defaults, brand overrides and your own preferences. Changes are versioned and audited.")}</p></header>
 <nav aria-label={tr("Settings scope")} className="ui-actions">{(['ORGANIZATION','BRAND','USER'] as const).filter(s=>s==='USER'?userView:orgView).map(s=><button type="button" className={'ui-btn'+(s===scope?' ui-btn-primary':'')} key={s} aria-pressed={s===scope} onClick={()=>setScope(s)}>{tr(SCOPE_LABEL[s])}</button>)}</nav>
 {scope==='BRAND'&&<label>{tr("Brand")}<select value={brand} onChange={e=>setBrand(e.target.value)}><option value="">{tr("Choose a brand")}</option>{brands.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
 {scope==='BRAND'&&!brand&&<p className="ui-empty">{brands.length?tr("Choose a brand to see its overrides."):tr("No brands yet. Add one in Company setup, then return here.")}</p>}
 {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}{notice&&<p role="status" className="ui-feedback">{notice}</p>}{busy&&<p role="status" className="ui-hint">{tr("Loading or saving settings…")}</p>}
 {doc&&<><p className="ui-hint">{tr("Version {v} · Last changed {when} by {who}").replace('{v}',String(doc.version)).replace('{when}',doc.updatedAt?new Date(doc.updatedAt).toLocaleString(language):tr('Never')).replace('{who}',doc.updatedBy??tr('Default policy'))}</p>
 {scope==='ORGANIZATION'&&<article className="ui-card">
  <h3>Required claims review</h3>
  {claims?<><p>{claims.level.toLowerCase()}</p>
   {claims.reviewerRoles.length>0&&<ul>{claims.reviewerRoles.map(reviewer=><li key={reviewer}>{reviewer}</li>)}</ul>}</>:
   <p role="status">{claimsUnavailable?"Claims review requirements could not be loaded.":"Loading claims review requirements…"}</p>}
 </article>}
 {sectionGroups(fields).map(([section,defs])=><article key={section} className="ui-card ui-form-stack"><h3>{tr(section)}</h3>{section==='Security'&&<p className="ui-hint">{tr("These settings protect every account. Weakening them asks for confirmation first.")}</p>}
 {defs.map(d=>{const v=values[d.key],disabled=busy||!can(session,d.editPermission),help=d.key+'-help',plain=SECURITY_EXPLANATIONS[d.key];if(d.key==='org.workspaceHubOrder')return <HubOrderField key={d.key} value={v} disabled={disabled} onChange={order=>change(d.key,order)}/>;return <div key={d.key}><label>{tr(d.label)}{d.type==='boolean'?<input type="checkbox" aria-describedby={help} checked={v===true} disabled={disabled} onChange={e=>change(d.key,e.target.checked)}/>:d.type==='enum'?<select aria-describedby={help} value={String(v??'')} disabled={disabled} onChange={e=>change(d.key,e.target.value)}>{d.options?.map(o=><option key={o} value={o}>{tr(o)}</option>)}</select>:d.type==='industry[]'?<select aria-describedby={help} multiple value={Array.isArray(v)?v.map(String):[]} disabled={disabled} onChange={e=>change(d.key,Array.from(e.target.selectedOptions,o=>o.value))}>{INDUSTRY_PACKS.map(p=><option key={p.id} value={p.id}>{p.id}</option>)}</select>:<input aria-describedby={help} type={d.type==='integer'?'number':'text'} min={d.min} max={d.max} disabled={disabled} value={Array.isArray(v)?v.join(', '):String(v??'')} onChange={e=>change(d.key,d.type==='integer'?Number(e.target.value):d.type.endsWith('[]')?listInput(e.target.value):e.target.value)}/>}</label>
 <p id={help} className="ui-hint">{plain?tr(plain.plain)+' '+tr(plain.safe):d.help?tr(d.help):''}{d.type==='integer'&&d.min!==undefined&&d.max!==undefined?' '+tr('Allowed: {min}–{max}.').replace('{min}',String(d.min)).replace('{max}',String(d.max)):''}{disabled&&!busy?' · '+tr('Read only'):''}</p></div>;})}</article>)}
 <div className="ui-actions"><button type="button" className="ui-btn ui-btn-primary" disabled={busy} onClick={()=>void save()}>{busy?tr("Saving…"):tr("Save changes")}</button><button type="button" className="ui-btn" disabled={busy} onClick={()=>setRevision(x=>x+1)}>{tr("Reload")}</button></div></>}</section>;
}
