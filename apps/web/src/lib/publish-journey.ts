/** E06 publishing journey: plain-language preflight and journey step, simulation only. */
export type PreflightGate={internalReady:boolean;reasons:string[];
 integrationEvidence?:{destinationRegistered:boolean;mediaBytesReadbackVerified:boolean}};
export const JOURNEY_STEPS=["Draft copy","Approve","Prepare publication","Simulate schedule","Receipts (simulated)"] as const;

export function plainReason(code:string){
 const text=code.replaceAll("_"," ").toLowerCase();
 return text.charAt(0).toUpperCase()+text.slice(1)+".";
}
export function preflightSummary(gate:PreflightGate){
 const lines:string[]=[];
 lines.push(gate.internalReady?"Ready for a simulated run: the approved copy and creative are bound and checks passed."
  :"Not ready yet: fix the items below, then select Revalidate exact scope.");
 for(const reason of gate.reasons)lines.push(plainReason(reason));
 if(!gate.integrationEvidence?.destinationRegistered)lines.push("No destination account is registered, so provider scenarios stay unavailable.");
 lines.push("Live posting is switched off. Nothing will be sent to any social platform.");
 return lines;
}
/** Index of the current step in JOURNEY_STEPS for a publication status. */
export function journeyStep(status:string|undefined,attempts=0){
 if(!status)return 2;
 if(attempts>0||status==="SIMULATED")return 4;
 if(status==="PREPARED"||status==="AWAITING_AUTHORIZATION")return 3;
 return 2;
}
export function localTimeZone(){
 try{return Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";}catch{return "UTC";}
}
export function formatWithZone(iso:string,zone=localTimeZone()){
 const d=new Date(iso);
 if(Number.isNaN(d.getTime()))return "—";
 return d.toLocaleString(undefined,{timeZone:zone})+" ("+zone+")";
}

/** Motion studio steps: storyboard → check → review → render. Returns the index of the current step. */
export const MOTION_STEPS=["Storyboard","Check","Review","Render final video"] as const;
export function motionStep(status:string|undefined,checked:boolean){
 if(status==="APPROVED")return 3;
 if(status==="IN_REVIEW")return 2;
 return status&&checked?1:0;
}
/** Turns an error into a sentence that says what failed. */
export function actionError(action:string,e:unknown){
 const detail=e instanceof Error&&e.message&&!/^[A-Z0-9_:.-]+$/.test(e.message)?" "+e.message:"";
 return "Could not "+action+"."+detail;
}
