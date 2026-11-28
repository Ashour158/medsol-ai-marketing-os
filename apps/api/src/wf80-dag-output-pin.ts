import {createHash} from 'node:crypto';

type Step={id:string;stepKey:string;status:string;input:unknown;output:unknown};
type Gate={organizationId:string;workflowExecutionId:string;gateStepId:string;releaseDigest:string};
type OutputPin={schema:'medsol.wf80-dag-output-pin.v1';digest:string;completedCount:number};
function canonical(value:unknown):string{
 if(value===null||typeof value==='string'||typeof value==='boolean'||(typeof value==='number'&&Number.isFinite(value)))return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value&&typeof value==='object'&&Object.getPrototypeOf(value)===Object.prototype){
  const record=value as Record<string,unknown>;
  return '{'+Object.keys(record).sort().map(k=>JSON.stringify(k)+':'+canonical(record[k])).join(',')+'}';
 }
 throw new Error('Non-JSON step acceptance evidence');
}
export function createDagOutputPin(gate:Gate,steps:readonly Step[]):OutputPin{
 if(!gate.organizationId||!gate.workflowExecutionId||!gate.gateStepId||!gate.releaseDigest||
    steps.length>32||new Set(steps.map(s=>s.id)).size!==steps.length||
    new Set(steps.map(s=>s.stepKey)).size!==steps.length)throw new Error('Invalid bounded DAG evidence');
 const completed=steps.filter(s=>s.status==='COMPLETED');
 if(completed.some(s=>!s.id||!s.stepKey||s.id===gate.gateStepId||s.input==null||s.output==null))throw new Error('Completed DAG step missing exact evidence');
 const evidence=completed.map(s=>({id:s.id,stepKey:s.stepKey,input:s.input,output:s.output}))
  .sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const schema='medsol.wf80-dag-output-pin.v1' as const;
 return{schema,digest:'sha256:'+createHash('sha256').update(canonical({schema,gate,evidence})).digest('hex'),completedCount:evidence.length};
}
function field(value:unknown,key:string):unknown{
 return value&&typeof value==='object'&&!Array.isArray(value)?(value as Record<string,unknown>)[key]:undefined;
}
export function dagOutputPinMatches(gate:Gate,steps:readonly Step[],scope:unknown,waitingOutput:unknown,required=false):boolean{
 const a=field(scope,'outputPin'),b=field(waitingOutput,'outputPin');
 // Historical gates created before WF80 retain their existing release-only
 // approval semantics. A one-sided or malformed pin never becomes legacy.
 if(a===undefined&&b===undefined)return !required;
 try{
  const expected=createDagOutputPin(gate,steps);
  return canonical(a)===canonical(expected)&&canonical(b)===canonical(expected);
 }catch{return false;}
}
