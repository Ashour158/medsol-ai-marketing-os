export const STEP_UP_HEADER="x-marketing-step-up-required";
export const STEP_UP_EVENT="marketing-step-up-required";

export function isStepUpDenial(status:number,body:string){
 if(status!==403)return false;
 try{
  const value=JSON.parse(body) as {message?:unknown}|null;
  return typeof value?.message==="string"&&value.message.startsWith("Re-authentication required");
 }catch{return false;}
}

export function workspaceReturnPath(value:unknown){
 return typeof value==="string"&&/^\/app(?:\/[a-z][a-z0-9-]{0,40}(?:\?section=[a-z][a-z0-9-]{0,40}(?:&view=[a-z][a-z0-9-]{0,40})?)?)?$|^\/app\/settings\?panel=[a-z][a-z0-9-]{0,40}$/.test(value)?value:null;
}
