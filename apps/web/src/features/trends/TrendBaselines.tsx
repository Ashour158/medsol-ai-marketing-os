"use client";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2} from "../../lib/x2-events-field";
import {Feedback} from "../events/X2Fields";
import {sampleValue} from "../../lib/y5-intelligence";
type Baseline={subject:string;metric:string;source:string;sampleCount:number;latest:number|null;mean:number|null;sd:number|null;
 z:number|null;rising:boolean;seasonality:string;seasonalMean:number|null};
export default function TrendBaselines({session}:{session:WorkspaceSession}){
 const allowed=can(session,"trends:view"),w=useX2<{baselines:Baseline[]}>("trends/baselines",allowed);
 if(!allowed)return <p role="alert">Trend baselines require trends:view.</p>;
 return <section className="alpha-card"><h3>Rolling trend baselines</h3><p>Estimates from stored observations; not verified market data.</p><Feedback {...w}/>
 {w.data?.baselines.length===0&&<p className="ui-empty">No observations. Record historical observations first.</p>}
 {w.data?.baselines.map(b=><article key={JSON.stringify([b.subject,b.metric,b.source])}><h4>{b.subject} · {b.metric}</h4>
 <p>{b.source} · {b.sampleCount} baseline samples · {b.rising?"Rising signal":"No qualified rising signal"}</p>
 <p>Latest {sampleValue(b.latest)} · Mean {sampleValue(b.mean)} · Standard deviation {sampleValue(b.sd)} · Z-score {sampleValue(b.z)}</p>
 <p>{b.seasonality}: {sampleValue(b.seasonalMean)}</p></article>)}</section>;
}
