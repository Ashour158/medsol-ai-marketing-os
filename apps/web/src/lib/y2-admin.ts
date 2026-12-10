export const fileToBase64=async(file:File)=>{
 if(file.size>10_000_000)throw Error('Document exceeds 10 MB');
 const bytes=new Uint8Array(await file.arrayBuffer());
 let result='';
 for(let i=0;i<bytes.length;i+=8192)result+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(result);
};
export function saveDownload(name:string,mime:string,base64:string){
 const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
 const url=URL.createObjectURL(new Blob([bytes],{type:mime}));
 const a=document.createElement('a');
 a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
}
export function parseObject(value:string){
 const obj:unknown=JSON.parse(value);
 if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('JSON object required');
 return obj;
}
export const batchCount=(rows:number)=>Math.ceil(rows/100);

// Close-out Z5b
export function offboardingLabel(status:string){
 const label:Record<string,string>={
  IN_REVIEW:'Awaiting independent approval',
  SCHEDULED:'Scheduled for readiness review',
  READY_FOR_HANDOFF:'Ready for internal handoff',
  REJECTED:'Rejected',
  CANCELLED:'Cancelled',
 };
 return label[status]??status;
}

export function importPreviewPath(id:string,batch:number){
 return 'admin/imports/'+encodeURIComponent(id)+'/preview?batch='+batch;
}
