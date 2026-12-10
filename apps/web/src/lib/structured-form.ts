export type JsonValue=null|boolean|number|string|JsonValue[]|{[key:string]:JsonValue};
export type FormSchema={label?:string;options?:readonly {id:string;name:string}[];type?:"text"|"number"|"date"|"time"|"boolean";
 fields?:Record<string,FormSchema>;item?:FormSchema;sample?:JsonValue};
export function readJsonValue(raw:string,fallback:JsonValue):JsonValue{
 try{return JSON.parse(raw) as JsonValue;}catch{return fallback;}
}
export function recordValue(value:JsonValue):Record<string,JsonValue>{
 return value&&typeof value==="object"&&!Array.isArray(value)?value:{};
}
export function rowValue(value:JsonValue):JsonValue[]{return Array.isArray(value)?value:[];}
export function previewLabel(key:string){
 const text=key.replace(/([a-z])([A-Z])/g,"$1 $2").replace(/[._-]+/g," ").toLowerCase();
 return text.replace(/^./,c=>c.toUpperCase());
}
export function minutesOnClock(value:number):string{
 return String(Math.floor(value/60)).padStart(2,"0")+":"+String(value%60).padStart(2,"0");
}
export function minutesFromClock(value:string):number|null{
 if(value==="24:00")return 1440;
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return null;
 return Number(value.slice(0,2))*60+Number(value.slice(3));
}

export function retrievalCaseRows(value:JsonValue){
 return rowValue(value).map((entry,index)=>{
  const row=recordValue(entry);
  return {...row,id:row.id??"case-"+String(index+1).padStart(4,"0")};
 });
}
