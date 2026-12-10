"use client";
import {useState} from 'react';
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Area,Feedback,Field,Select,Submit} from '../work/X1Fields';

type Source={id:string;version:number;name:string};
type Entry={id:string;sourceLocale:string;targetLocale:string;sourcePhrase:string;targetPhrase:string;market:string};

export default function TranslationMemory({session,sources}:{session:WorkspaceSession;sources:Source[]}){
 const [search,setSearch]=useState('');
 const base='localization/memory';
 const w=useX1<{entries:Entry[]}>(base+(search?'?phrase='+encodeURIComponent(search):''),can(session,'creative:view'));
 const manage=can(session,'creative:approve');
 return <section className="alpha-card">
  <h3>Approved translation memory</h3><Feedback {...w}/>
  <form onSubmit={event=>{event.preventDefault();setSearch(String(new FormData(event.currentTarget).get('phrase')??'').trim());}}>
   <Field name="phrase" label="Search source phrases" required={false}/><button type="submit" className="ui-btn">Search</button>
  </form>
  {w.data?.entries.length===0&&<p className="ui-empty">No current translation pairs.</p>}
  {w.data?.entries.map(row=><article key={row.id}>
   <p>{row.sourceLocale} · {row.sourcePhrase}</p>
   <p>{row.targetLocale} · {row.targetPhrase} · {row.market}</p>
  </article>)}
  {manage&&sources.length>0&&<Submit busy={w.busy} button="Record approved phrase pair" onSubmit={form=>{
   const source=sources.find(row=>row.id===form.get('source'));
   if(source)void w.post(base+'/'+source.id,{
    expectedVersion:source.version,sourceLocale:form.get('locale'),sourcePhrase:form.get('original'),targetPhrase:form.get('translated'),
   });
  }}>
   <Select name="source" label="Approved localization" options={sources}/>
   <Field name="locale" label="Source language or locale"/>
   <Area name="original" label="Exact source phrase"/><Area name="translated" label="Exact translated phrase"/>
  </Submit>}
 </section>;
}
