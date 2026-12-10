"use client";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback} from '../work/X1Fields';

type Studio={
 reviewQueue:number;
 corpus:{id:string;title:string;agentScope:string[];expiresAt:string|null}[];
 teachingExamples:{id:string;profileId:string;label:string;split:string;version:number}[]|null;
 profiles:{id:string;displayName:string;agentId:string;status:string;version:number;instructions?:string}[]|null;
 skills:{id:string;agentId:string;skillKey:string;status:string;version:number}[]|null;
 conflictHolds:number|null;
 windowCapped:boolean;
};

export default function KnowledgeStudio({session}:{session:WorkspaceSession}){
 const allowed=can(session,'knowledge:view');
 const view=useX1<Studio>('knowledge/studio',allowed);
 const data=view.data;
 if(!allowed)return <p role="alert">You need knowledge viewing permission.</p>;
 return <section className="alpha-card">
  <h3>Knowledge & learning library</h3>
  <button type="button" disabled={view.loading} onClick={()=>void view.refresh()}>Refresh library</button>
  <Feedback {...view}/>
  {data&&<>
   <p>{data.reviewQueue} awaiting document review{data.conflictHolds!==null?' · '+data.conflictHolds+' conflict holds':''}</p>
   <h4>Reviewed agent sources</h4>
   {data.corpus.length?<ul>{data.corpus.map(item=><li key={item.id}>
    {item.title} · {item.agentScope.join(', ')}{item.expiresAt?' · Expires '+item.expiresAt.slice(0,10):''}
   </li>)}</ul>:<p className="ui-empty">No live reviewed agent sources.</p>}
   {data.teachingExamples&&<>
    <h4>Approved teaching examples</h4>
    <p>{data.teachingExamples.length} examples · <a href="/app/workforce">Open AI Workforce</a> to manage reviews.</p>
    {data.profiles?.map(profile=><p key={profile.id}>
     {profile.displayName} · {data.teachingExamples?.filter(example=>example.profileId===profile.id).length} approved examples
    </p>)}
   </>}
   {data.profiles&&data.skills&&<details>
    <summary>Prompt and skill library</summary>
    {!data.profiles.length&&!data.skills.length&&<p className="ui-empty">No tenant prompt or skill records.</p>}
    <ul>{data.profiles.map(profile=><li key={profile.id}>
     {profile.displayName} · Version {profile.version} · {profile.status.toLowerCase()}
     {profile.instructions&&<details><summary>Profile instructions</summary><p>{profile.instructions}</p></details>}
    </li>)}
    {data.skills.map(skill=><li key={skill.id}>
     {skill.skillKey} · {skill.agentId} · Version {skill.version} · {skill.status.toLowerCase()}
    </li>)}</ul>
   </details>}
   {data.windowCapped&&<p>Each list shows up to 100 recent records.</p>}
  </>}
 </section>;
}
