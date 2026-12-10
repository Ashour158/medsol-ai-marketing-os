"use client";
import type {FormEvent,ReactNode} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import type {JourneyTone} from "../../lib/workspace-journey";

export interface ActionDrawerProps{
 open:boolean;
 onClose:()=>void;
 title:string;
 tone?:JourneyTone|undefined;
 children:ReactNode;
}

export function ActionDrawer({open,onClose,title,tone,children}:ActionDrawerProps){
 const tr=usePilotMessages();
 if(!open)return null;
 return <section className="sanc-drawer" data-tone={tone} aria-label={title}>
  <div className="sanc-drawer-head">
   <h3 className="sanc-drawer-title">{title}</h3>
   <button type="button" className="ui-btn ui-btn-ghost" onClick={onClose} aria-label={tr("Close")}>{tr("Close")}</button>
  </div>
  {children}
 </section>;
}

export interface CompactFormProps{
 onSubmit:(event:FormEvent<HTMLFormElement>)=>void;
 submitLabel:string;
 busy?:boolean|undefined;
 disabled?:boolean|undefined;
 cancelLabel?:string|undefined;
 onCancel?:(()=>void)|undefined;
 children:ReactNode;
}

export function CompactForm({onSubmit,submitLabel,busy,disabled,cancelLabel,onCancel,children}:CompactFormProps){
 const tr=usePilotMessages();
 return <form className="ui-form-stack sanc-compact-form" onSubmit={onSubmit} aria-busy={busy}>
  <div className="ui-form-grid">{children}</div>
  <div className="ui-form-end">
   {onCancel&&<button type="button" className="ui-btn ui-btn-ghost" disabled={busy} onClick={onCancel}>{cancelLabel??tr("Cancel")}</button>}
   <button type="submit" className="ui-btn ui-btn-primary" disabled={busy||disabled}>{submitLabel}</button>
  </div>
 </form>;
}

export interface ConfirmBarProps{
 summary:string;
 confirmLabel:string;
 cancelLabel?:string|undefined;
 onConfirm:()=>void;
 onCancel:()=>void;
 busy?:boolean|undefined;
 danger?:boolean|undefined;
}

export function ConfirmBar({summary,confirmLabel,cancelLabel,onConfirm,onCancel,busy,danger}:ConfirmBarProps){
 const tr=usePilotMessages();
 return <div role="alert" className={"sanc-confirm-bar"+(danger?" sanc-confirm-bar-danger":"")}>
  <span>{summary}</span>
  <div className="sanc-confirm-actions">
   <button type="button" className="ui-btn ui-btn-ghost" disabled={busy} onClick={onCancel}>{cancelLabel??tr("Cancel")}</button>
   <button type="button" className={danger?"ui-btn ui-btn-danger":"ui-btn ui-btn-primary"} disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
  </div>
 </div>;
}
