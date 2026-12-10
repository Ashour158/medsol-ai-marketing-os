export type SourceField={line:number;field:string;value:unknown;source:string};
export function selectedLines(fields:SourceField[],selected:readonly number[]){
 return fields.filter(f=>selected.includes(f.line)).map(f=>f.line);
}
export function metricValue(v:string|null){return v===null?'Missing data':v;}
export function sampleValue(v:number|null){return v===null?'Insufficient history':v.toFixed(2);}
export function splitLines(v:string){return v.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);}
export function downloadText(text:string,name:string,type:string){
 const url=URL.createObjectURL(new Blob([text],{type}));
 const a=document.createElement('a');
 a.href=url;
 a.download=name;
 a.click();
 URL.revokeObjectURL(url);
}
