"use client";
import StructuredJson from "../shared/StructuredJson";
import {minutesFromClock,minutesOnClock} from "../../lib/structured-form";
import {useState} from 'react';
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback,Submit,Field,Area} from '../work/X1Fields';
import {loadErrorMessage} from "../../lib/access-denied";
export default function BusinessCalendar({session}:{session:WorkspaceSession}){
 const view=can(session,'settings:view'),manage=can(session,'settings:manage');
 const x=useX1<{calendar:{version:number;calendar:{timeZone:string;windows:{weekday:number;startMinute:number;endMinute:number}[];holidays:string[];market?:string;includeMarketObservances?:boolean}}|null}>('admin/sla/calendar',view);
 const [error,setError]=useState('');
 if(!view)return <p role="alert">You need settings viewing permission.</p>;
 return <section className="alpha-card"><h3>Business SLA calendar</h3><Feedback {...x}/>
 <p>Historical ticket deadlines retain their original calendar. No calendar configured means elapsed time.</p>
 {error&&<p role="alert">{error}</p>}
 {x.data?.calendar?<ul>{x.data.calendar.calendar.windows.map((window,index)=><li key={index}>
  {weekdays[window.weekday]?.name} {minutesOnClock(window.startMinute)}–{minutesOnClock(window.endMinute)}
 </li>)}</ul>:!x.loading&&<p className="ui-empty">No weekly calendar configured.</p>}
 {manage&&<Submit busy={x.busy} button="Save new calendar revision" onSubmit={f=>{
  try{void x.post('admin/sla/calendar',{expectedVersion:x.data?.calendar?.version??0,calendar:{
   timeZone:f.get('timezone'),windows:clockWindows(String(f.get('windows'))),
   holidays:String(f.get('holidays')).split(/[,\n]/).map(s=>s.trim()).filter(Boolean),
   ...(String(f.get('market')??'').trim()?{market:String(f.get('market')).trim().toUpperCase()}:{}),
   includeMarketObservances:f.has('includeMarketObservances'),
  }});}
  catch(e){setError(loadErrorMessage(e));}
 }}><Field name="timezone" label="IANA time zone" value={x.data?.calendar?.calendar.timeZone??"Africa/Cairo"}/>
 <StructuredJson name="windows" label="Weekly availability" key={x.data?.calendar?.version??0}
  initial={x.data?.calendar?.calendar.windows.map(window=>({
   weekday:window.weekday,start:minutesOnClock(window.startMinute),end:minutesOnClock(window.endMinute),
  }))??[]} schema={{item:{sample:{weekday:1,start:"09:00",end:"17:00"},fields:{
   weekday:{type:"number",options:weekdays},start:{label:"Start time"},end:{label:"End time"},
  }}}}/>
 <Area name="holidays" label="Selected holiday dates (YYYY-MM-DD)" required={false}/>
 <Field name="market" label="Market code (optional)" required={false}/>
 <label><input name="includeMarketObservances" type="checkbox"/> Use exact national observances for this market</label></Submit>}</section>;
}

const weekdays=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].map((name,id)=>({id:String(id),name}));
function clockWindows(source:string){
 const windows=JSON.parse(source) as {weekday:number;start?:string;end?:string;startMinute?:number;endMinute?:number}[];
 if(!Array.isArray(windows))throw new Error("Enter a list of weekly windows.");
 return windows.map(window=>{
  const startMinute=window.startMinute??minutesFromClock(window.start??"");
  const endMinute=window.endMinute??minutesFromClock(window.end??"");
  if(startMinute===null||endMinute===null)throw new Error("Enter times in HH:MM format.");
  return {weekday:window.weekday,startMinute,endMinute};
 });
}
