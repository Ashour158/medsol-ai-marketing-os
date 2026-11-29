/** Close-out Y6: pure helpers for exports, media renders and rights usage. */
export type Render={id:string;kind:string;sourceType:string;sourceId:string;sourceVersion:number;outputRevisionId:string|null;name:string;mime:string;size:number;
 digest:string;proof:boolean;createdAt:string};
export function renderKindLabel(k:string){
 return({COLLATERAL_PDF:"PDF",COLLATERAL_PPTX:"PowerPoint deck",IMAGE:"Edited image",VIDEO:"Trimmed video"} as Record<string,string>)[k]??k;
}
export function fileSize(bytes:number){
 return bytes<1024?bytes+" B":bytes<1048576?(bytes/1024).toFixed(1)+" KB":(bytes/1048576).toFixed(1)+" MB";
}
/** A download link for a base64 payload (data URL), named safely. */
export function dataUrl(mime:string,base64:string){
 if(!/^[a-z]+\/[a-z0-9.+-]+$/i.test(mime)||!/^[A-Za-z0-9+/]*={0,2}$/.test(base64))throw Error("Invalid file payload");
 return "data:"+mime+";base64,"+base64;
}
export function recipeSummary(r:{kind:string;preset?:string;rotation?:string;text?:string;trimStartMs?:number;trimEndMs?:number}){
 if(r.kind==="VIDEO")return "Trim "+((r.trimStartMs??0)/1000).toFixed(1)+"s–"+((r.trimEndMs??0)/1000).toFixed(1)+"s · "+(r.preset??"").toLowerCase();
 return [(r.preset??"").toLowerCase(),r.rotation&&r.rotation!=="0"?"rotate "+r.rotation+"°":"",r.text?"caption “"+r.text+"”":""].filter(Boolean).join(" · ");
}
export function attachmentStatusLabel(s:string){
 return({ACTIVE:"In use",REVIEW_REQUIRED:"Rights expired — review this use",DETACHED:"Removed"} as Record<string,string>)[s]??s;
}
