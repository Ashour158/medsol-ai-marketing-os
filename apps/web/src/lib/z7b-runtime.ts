import type {Versioned} from "./x2-events-field";

export type RuntimeRoster={id:string;name:string;capabilities:string[]};
export type DispatchPolicy={id:string;agentId:string;version:number;active:boolean;capabilities:string[]};
export type SkillRollout=Versioned&{agentId:string;skillKey:string;canaryPercent:number;createdBy:string};
export type SkillProposal={id:string;agentId:string;skillKey:string;version:number};
export type TeachingRetention=Versioned&{profileId:string;label:string;split:string;retentionState:string;retentionUntil:string|null};
export type RuntimeEvaluation={id:string;agentId:string;executionId:string;rolloutId:string|null;recordedAt:string;score:number;status:string;
 evidence?:{teachingCoverage:string;teaching:{passed:boolean}[]}};
export type RuntimeStudioData={
 roster:RuntimeRoster[];policies:DispatchPolicy[];rollouts:SkillRollout[];evaluations:RuntimeEvaluation[];
 skills:SkillProposal[]|null;teaching:TeachingRetention[]|null;profiles:{id:string;displayName:string;agentId:string}[]|null;
};

export function rolloutActions(row:SkillRollout,userId:string,canDecide:boolean){
 if(!canDecide)return [];
 const actions:("DECIDE"|"PROMOTE"|"ROLLBACK")[]=[];
 if(row.createdBy!==userId&&row.status==="IN_REVIEW")actions.push("DECIDE");
 if(row.createdBy!==userId&&row.status==="CANARY")actions.push("PROMOTE");
 if(row.status==="CANARY"||row.status==="ACTIVE")actions.push("ROLLBACK");
 return actions;
}

export function teachingRetentionLabel(row:TeachingRetention,now=Date.now()){
 if(row.retentionState==="RETIRED")return "Retired";
 if(!row.retentionUntil)return "Retained";
 return Date.parse(row.retentionUntil)<=now?"Expired":"Retained until "+row.retentionUntil.slice(0,10);
}

export function decodeSignedKit(text:string):{manifest:object;signature:string;signerKeyId:string}{
 let value:unknown;
 try{value=JSON.parse(text);}catch{throw new Error("Enter valid signed package JSON.");}
 if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Enter a signed package object.");
 const {manifest,signature,signerKeyId}=value as Record<string,unknown>;
 if(!manifest||typeof manifest!=="object"||Array.isArray(manifest)||typeof signature!=="string"||
  !signature.trim()||typeof signerKeyId!=="string"||!signerKeyId.trim())
  throw new Error("Include the manifest, signature and signerKeyId.");
 return {manifest,signature,signerKeyId};
}
