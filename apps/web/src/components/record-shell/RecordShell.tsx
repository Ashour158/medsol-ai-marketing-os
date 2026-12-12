"use client";
import {useEffect,useRef,useState} from "react";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {localizeDigits} from "../../lib/ui-format";
import {
 headerShowsStatus,
 offersRetry,
 railBeforeMain,
 railPlacement,
 resolveState,
 showsWaitingRail,
 RAIL_INLINE_MIN_WIDTH,
 stateRole,
 type RecordInput,
 type RecordState,
} from "./index";
import {RecordHeader} from "./RecordHeader";
import {DetailsRegion} from "./DetailsRegion";
import {ActionsRegion} from "./ActionsRegion";
import {RelatedRegion} from "./RelatedRegion";
import {ActivityRegion} from "./ActivityRegion";
import {WaitingRail} from "./WaitingRail";
import styles from "./record-shell.module.css";

export interface RecordShellProps extends RecordInput {
  onRetry?: (() => void) | undefined;
  onAction?: ((id: string) => void) | undefined;
  /** Fixed clock for tests and stories; the live shell uses the current time. */
  now?: Date | undefined;
}

type NonReadyState=Extract<RecordState,{name:"failed"|"refused"|"no-access"|"deleted"}>;

/**
 * Four regions in a fixed order on every record type: Details, Actions, Related,
 * Activity. The Waiting on rail is rendered only when something is waiting. It
 * sits beside the record on a wide container and directly under the header on a
 * narrow one, and at that width it is first in the DOM too, so the reading order
 * matches what the eye sees.
 *
 * Width is measured on this component's own container, not on window.innerWidth:
 * the record sits inside a shell with padding, so the two disagree by that
 * padding and the rail would stay beside the record while the record was squeezed.
 */
export function RecordShell(props: RecordShellProps){
 const tr=usePilotMessages();
 const language=usePilotLanguage();
 const state=resolveState(props);
 const view=props.view??null;
 const shellRef=useRef<HTMLDivElement|null>(null);
 const [underHeader,setUnderHeader]=useState(false);

 useEffect(()=>{
  const node=shellRef.current;
  if(!node)return;
  const measure=()=>setUnderHeader(railPlacement(node.getBoundingClientRect().width)==="under-header");
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(node);
  return ()=>observer.disconnect();
 },[]);

 const rail=showsWaitingRail(view)?<div className={styles.rail!} data-placement={underHeader?"under-header":"beside"}>{view&&<WaitingRail waiting={view.waiting} now={props.now}/>}</div>:null;
 const gridClass=rail?styles.grid:styles.gridNoRail;
 const railFirst=railBeforeMain(underHeader?"under-header":"beside");
 const header=view?<RecordHeader identity={view.identity} showStatus={headerShowsStatus(state)}/>:null;

 if(state.name==="loading"){
  return <div className={styles.shell!} ref={shellRef}>
   {header}
   {/* The words are in the DOM, not only in an aria-label: with the stylesheet
       gone this region must still say what it is. */}
   <div className={styles.state!} role="status">
    <p className="sr-only">{tr("Loading record")}</p>
    <div className={styles.skeleton!}>{[0,1,2].map(i=><div className={styles.skeletonRow!} key={i} aria-hidden="true"/>)}</div>
   </div>
  </div>;
 }

 if(state.name==="failed"||state.name==="refused"||state.name==="no-access"||state.name==="deleted"){
  return <div className={styles.shell!} ref={shellRef}>
   {header}
   <StateCard state={state} onRetry={props.onRetry} language={language}/>
  </div>;
 }

 const main=<div className={styles.main!}>
  <DetailsRegion rows={view?.details??[]}/>
  <ActionsRegion actions={view?.actions??[]} onAction={props.onAction}/>
  <RelatedRegion groups={view?.related??[]}/>
  <ActivityRegion events={view?.activity??[]} now={props.now}/>
 </div>;

 return <div className={styles.shell!} ref={shellRef}>
  {header}
  <div className={gridClass}>
   {railFirst?rail:null}
   {main}
   {railFirst?null:rail}
  </div>
 </div>;
}

function StateCard({state,onRetry,language}:{state:NonReadyState;onRetry:(()=>void)|undefined;language:"en"|"ar"}){
 const tr=usePilotMessages();
 // A failure is an alarm; a refusal, a missing permission and a deletion are
 // notes. Only the failure is red, and only the failure offers a retry.
 const surface=state.name==="failed"?styles.stateFailed:state.name==="deleted"?styles.stateGone:state.name==="no-access"?styles.stateRestricted:"";
 return <section className={(styles.state!)+" "+(surface??"")} role={stateRole(state)}>
  {state.name==="failed"&&<>
   <h2 className={styles.stateTitle!}>{tr("Could not load this record")}</h2>
   <p className={styles.stateBody!}>{state.message||tr("The record did not load. Nothing is missing from the record itself.")}</p>
   {offersRetry(state)&&<div className={styles.stateActions!}><button type="button" className={"ui-btn "+(styles.dangerInline!)} onClick={()=>onRetry?.()}>{tr("Try again")}</button></div>}
  </>}
  {state.name==="refused"&&<>
   <h2 className={styles.stateTitle!}>{tr("You cannot read this record")}</h2>
   <p className={styles.stateBody!}>{state.message||tr("This record is not shared with your role.")}</p>
   <p className={styles.refusalNote!}>{tr("Requires")} <code>{state.permission}</code></p>
  </>}
  {state.name==="no-access"&&<>
   <h2 className={styles.stateTitle!}>{tr("No access to this record")}</h2>
   <p className={styles.stateBody!}>{state.message||tr("This record type is not open to your role.")}</p>
  </>}
  {state.name==="deleted"&&<>
   <h2 className={styles.stateTitle!}>{tr("This record no longer exists")}</h2>
   <p className={styles.stateBody!}>{tr("It was deleted on")} {localizeDigits(new Date(state.deletedAt).toLocaleDateString(language==="ar"?"ar":"en-GB",{day:"numeric",month:"long",year:"numeric"}))}.</p>
  </>}
 </section>;
}
