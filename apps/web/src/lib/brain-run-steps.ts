import {humanize} from "./ui-format";

export type RunStep={id?:string;name?:string;agentId?:string;stage?:string;status?:string};

/** A reviewer needs to know which agent did what: the API sends agentId and stage, not a name. */
export function stepLabel(step:RunStep,index:number,agentNames:Readonly<Record<string,string>>):string{
 if(step.name)return step.name;
 const agent=step.agentId?(agentNames[step.agentId]??step.agentId):"";
 const stage=humanize(step.stage);
 if(agent&&stage)return agent+" · "+stage;
 return agent||stage||"Step "+(index+1);
}
