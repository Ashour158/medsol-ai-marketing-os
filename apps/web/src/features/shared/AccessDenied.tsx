"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {ACCESS_DENIED_TEXT} from "../../lib/access-denied";

/** Standard panel when the server refuses a tab's main data. */
export function AccessDeniedPanel({title}:{title:string}){
 const tr=usePilotMessages();
 return <section className="ui-card"><h2>{tr(title)}</h2><p role="note">{tr(ACCESS_DENIED_TEXT)}</p></section>;
}
/** One quiet sentence when the server refuses a secondary panel's data. */
export function AccessDeniedNote({what}:{what:string}){
 const tr=usePilotMessages();
 return <p className="ui-hint" role="note">{tr(what)} {tr("You don't have access to this. Ask your organization administrator if you need it.")}</p>;
}
