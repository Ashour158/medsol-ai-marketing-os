"use client";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Review} from "../events/X2Fields";
type Reward={id:string;name:string;points:number;status:string;version:number;createdBy:string};
type Ledger={debits:number;credits:number;outstandingPoints:number;rewards:Reward[]};
export default function LoyaltyLedger({session}:{session:WorkspaceSession}){
 const manage=can(session,"email:manage"),finance=can(session,"budget:manage"),w=useX2<Ledger>("loyalty/ledger",manage);
 if(!manage)return <p role="alert">Synthetic loyalty requires email:manage.</p>;
 return <section className="alpha-card"><h3>Synthetic loyalty ledger</h3><p>Fictional points only. No financial liability or real customer data.</p><Feedback {...w}/>
 {w.data&&<p>Debits {w.data.debits} · Credits {w.data.credits} · Outstanding points {w.data.outstandingPoints}</p>}
 <Form busy={w.busy} button="Propose reward" onSubmit={f=>void w.post("loyalty/rewards",
 {name:val(f,"name"),points:num(f,"points"),description:val(f,"description")})}><Field name="name" title="Reward name"/>
 <Field name="points" title="Points" type="number" min={1} max={100000}/><Area name="description" title="Description"/></Form>
 {w.data?.rewards.length===0&&<p className="ui-empty">No synthetic rewards. Submit one for review.</p>}
 {w.data?.rewards.map(r=><article key={r.id}><h4>{r.name}</h4><p>{r.points} points · {label(r.status)}</p>
 {finance&&r.createdBy!==session.userId&&<Review row={r} path={"loyalty/rewards/"+r.id} busy={w.busy} post={(p,b)=>void w.post(p,b)}/>}</article>)}</section>;
}
