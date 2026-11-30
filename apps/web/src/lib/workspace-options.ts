import {useEffect,useState} from "react";
import {apiJson} from "./workspace-session";

export type Choice={id:string;name:string};
export function useWorkspaceOptions(path:string,enabled:boolean,key?:string){
 const requestKey=JSON.stringify([path,key]);
 const [state,setState]=useState<{requestKey:string;data:Choice[]|null;error:string}>({requestKey:"",data:null,error:""});
 useEffect(()=>{
  if(!enabled)return;
  let active=true;
  void apiJson<unknown>(path).then(value=>{
   const rows=key&&value&&typeof value==="object"?(value as Record<string,unknown>)[key]:value;
   if(!Array.isArray(rows))throw new Error("Unexpected choices response");
   const choices=rows.flatMap(row=>{
    if(!row||typeof row.id!=="string")return [];
    const name=row.name??row.title??row.email;
    return typeof name==="string"?[{id:row.id,name}]:[];
   });
   if(active)setState({requestKey,data:choices,error:""});
  }).catch(error=>{if(active)setState({requestKey,data:null,error:error instanceof Error?error.message:"Could not load choices"});});
  return()=>{active=false;};
 },[path,enabled,key,requestKey]);
 return enabled&&state.requestKey===requestKey?state:{data:null,error:""};
}
