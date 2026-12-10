export const vaultCanExtract=(mime:string)=>mime.startsWith('text/')||[
 'application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
].includes(mime);

export function vaultReviewLabel(status:string){
 const labels:Record<string,string>={
  QUARANTINED:'Awaiting review',INGESTED:'Submitted for review',REVIEWED:'Reviewed',
  REJECTED:'Rejected',REVOKED:'Withdrawn',
 };
 return labels[status]??status.toLowerCase();
}

export function vaultIngestBody(version:number,form:FormData){
 const agentScope=form.getAll('agent').map(String);
 const expires=String(form.get('expires')??'');
 return {
  expectedVersion:version,
  ...(agentScope.length?{agentScope}:{}),
  ...(expires?{expiresAt:new Date(expires).toISOString()}:{}),
 };
}
