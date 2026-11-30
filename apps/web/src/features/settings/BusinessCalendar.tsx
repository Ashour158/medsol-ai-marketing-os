"use client";
import {useState} from 'react';
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback,Submit,Field,Area} from '../work/X1Fields';
export default function BusinessCalendar({session}:{session:WorkspaceSession}){
 const view=can(session,'settings:view'),manage=can(session,'settings:manage');
 const x=useX1<{calendar:{version:number;calendar:object}|null}>('admin/sla/calendar',view);
 const [error,setError]=useState('');
 if(!view)return <p role="alert">You need settings viewing permission.</p>;
 return <section className="alpha-card"><h3>Business SLA calendar</h3><Feedback {...x}/>
 <p>Historical ticket deadlines retain their original calendar. No calendar configured means elapsed time.</p>
 {error&&<p role="alert">{error}</p>}<pre>{JSON.stringify(x.data?.calendar??null,null,2)}</pre>
 {manage&&<Submit busy={x.busy} button="Save new calendar revision" onSubmit={f=>{
  try{void x.post('admin/sla/calendar',{expectedVersion:x.data?.calendar?.version??0,calendar:{
   timeZone:f.get('timezone'),windows:JSON.parse(String(f.get('windows'))),
   holidays:String(f.get('holidays')).split(/[,\n]/).map(s=>s.trim()).filter(Boolean),
   ...(String(f.get('market')??'').trim()?{market:String(f.get('market')).trim().toUpperCase()}:{}),
   includeMarketObservances:f.has('includeMarketObservances'),
  }});}
  catch(e){setError(String(e));}
 }}><Field name="timezone" label="IANA time zone"/><Area name="windows" label="Weekly windows (JSON array of weekday, startMinute, endMinute)"/>
 <Area name="holidays" label="Selected holiday dates (YYYY-MM-DD)" required={false}/>
 <Field name="market" label="Market code (optional)" required={false}/>
 <label><input name="includeMarketObservances" type="checkbox"/> Use exact national observances for this market</label></Submit>}</section>;
}
