"use client";

import {usePilotMessages} from "../../lib/pilot-messages";
import {createContext,useCallback,useContext,useEffect,useId,useRef,useState,type FormEvent,type ReactNode} from "react";

type Fields={reason:string;date:string};
type Options={title:string;confirmLabel?:string|undefined;reason?:string|undefined;minLength?:number|undefined;date?:"required"|"optional"|undefined};
type Request={options:Options;resolve:(value:Fields|null)=>void};
const DialogContext=createContext<((options:Options)=>Promise<Fields|null>)|null>(null);

export function ConfirmDialogProvider({children}:{children:ReactNode}){
 const [active,setActive]=useState<Request|null>(null);
 const pending=useRef<Request|null>(null);
 const ask=useCallback((options:Options)=>new Promise<Fields|null>(resolve=>{
  if(pending.current){resolve(null);return;}
  const request={options,resolve};
  pending.current=request;
  setActive(request);
 }),[]);
 useEffect(()=>()=>{pending.current?.resolve(null);pending.current=null;},[]);
 function finish(value:Fields|null){
  const request=pending.current;
  pending.current=null;
  setActive(null);
  request?.resolve(value);
 }
 return <DialogContext.Provider value={ask}>
  {children}
  {active&&<ConfirmDialog options={active.options} finish={finish}/>}
 </DialogContext.Provider>;
}

export function useConfirmDialog(){
 const ask=useContext(DialogContext);
 if(!ask)throw new Error("Confirmation dialog provider required");
 return {
  confirm:async(title:string)=>Boolean(await ask({title})),
  askReason:async(reason:string,minLength=1)=>(await ask({title:"Confirm change",reason,minLength}))?.reason??null,
  ask,
 };
}

function ConfirmDialog({options,finish}:{options:Options;finish:(value:Fields|null)=>void}){
 const element=useRef<HTMLDialogElement>(null);
 const titleId=useId();
 const [error,setError]=useState("");
 const tr=usePilotMessages();
 useEffect(()=>{
  const dialog=element.current!;
  const opener=document.activeElement;
  dialog.showModal();
  return ()=>{
   dialog.close();
   if(opener instanceof HTMLElement&&opener.isConnected)opener.focus();
  };
 },[]);
 function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  const reason=String(fields.get("reason")??"").trim();
  const date=String(fields.get("date")??"");
  if(options.reason&&reason.length<(options.minLength??1)){
   setError(tr("Enter a reason before confirming."));
   return;
  }
  finish({reason,date});
 }
 return <dialog ref={element} className="ui-confirm-dialog" aria-labelledby={titleId}
  onCancel={event=>{event.preventDefault();finish(null);}}>
  <form onSubmit={submit} className="ui-form-stack">
   <h2 id={titleId}>{tr(options.title)}</h2>
   {options.reason&&<label>{tr(options.reason)}<textarea name="reason" autoFocus required maxLength={2000}/></label>}
   {options.date&&<label>{tr("Response deadline")} {options.date==="optional"?tr("(optional)"):""}
    <input name="date" type="date" required={options.date==="required"}/></label>}
   {error&&<p className="ui-feedback ui-feedback-error" role="alert">{error}</p>}
   <div className="ui-form-end">
    <button type="button" className="ui-btn ui-btn-ghost" autoFocus={!options.reason} onClick={()=>finish(null)}>{tr("Cancel")}</button>
    <button type="submit" className="ui-btn ui-btn-primary">{tr(options.confirmLabel??"Confirm")}</button>
   </div>
  </form>
 </dialog>;
}
