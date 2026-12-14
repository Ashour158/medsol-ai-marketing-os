import {legacyRoleTemplate} from "@medsol/contracts";
import {ApiError} from "./access-denied";
import {apiJson,can,type WorkspaceSession} from "./workspace-session";
import type {ShellLanguage} from "./workspace-language";

export function canAddObjective(session:WorkspaceSession){
 return !session.brandScoped&&can(session,"campaign:edit")&&["org-admin","marketing-director","marketing-manager"].includes(legacyRoleTemplate(session.role).key);
}

export function objectiveError(error:unknown){
 if(error instanceof ApiError){
  if(error.status===403)return "Ask a marketing manager, director or administrator to create the objective.";
  if(error.status===400)return "Use 3–160 characters for the objective name and 1–4,000 for its description.";
 }
 return "Could not confirm the new objective. Check the objective list before trying again.";
}

type PersonalSettings={organizationId:string;scope:string;scopeRef:string;version:number;values:Record<string,unknown>};
export async function saveLanguage(session:WorkspaceSession,language:ShellLanguage){
 const ref=session.userId;
 const own=(doc:PersonalSettings)=>doc.organizationId===session.organizationId&&doc.scope==="USER"&&doc.scopeRef===ref;
 const doc=await apiJson<PersonalSettings>("admin/settings?scope=USER&ref="+encodeURIComponent(ref));
 if(!own(doc)||!Number.isSafeInteger(doc.version)||doc.version<0)throw Error();
 const saved=await apiJson<PersonalSettings>("admin/settings/update",{method:"POST",body:{
  scope:"USER",ref,expectedVersion:doc.version,patch:{"user.locale":language}
 }});
 if(!own(saved)||saved.values["user.locale"]!==language)throw Error();
}
