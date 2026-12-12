import {cookies,headers} from "next/headers";
import {pilotMessage} from "@medsol/contracts";
import {TENANT_ONBOARDING_COOKIE,unseal,type PendingOnboarding} from "../../lib/marketing-auth";

export default async function Onboarding({searchParams}:{searchParams:Promise<{error?:string}>}){
 const pending=await unseal<PendingOnboarding>((await cookies()).get(TENANT_ONBOARDING_COOKIE)?.value);
 const {error}=await searchParams;
 const lang=(await headers()).get("accept-language")?.toLowerCase().startsWith("ar")?"ar":"en";
 const tr=(s:string)=>pilotMessage(lang,s);
 return <main className="ui-page" lang={lang} dir={lang==="ar"?"rtl":"ltr"} style={{maxInlineSize:640,margin:"8vh auto",padding:"0 16px"}}>
  <section className="alpha-card">
   <div className="alpha-kicker">{tr("MedSol Marketing OS")}</div>
   <h1 className="sanc-display">{tr("Create your workspace")}</h1>
   {pending&&pending.expiresAt>Date.now()?<>
    {error&&<p role="alert">{error==="exists"?tr("Workspace already exists. Ask an administrator for an invite."):tr("Workspace creation refused.")}</p>}
    <ol className="ui-steps" aria-label={tr("What happens next")}>
     <li><div><strong>{tr("Name your workspace")}</strong><p>{tr("Creates your first administrator account.")}</p></div></li>
     <li><div><strong>{tr("Company setup")}</strong><p>{tr("Add company context and send for review.")}</p></div></li>
     <li><div><strong>{tr("Invite team & launch")}</strong><p>{tr("Add reviewers in Users & roles.")}</p></div></li>
    </ol>
    <form className="ui-form-stack" method="POST" action="/api/auth/onboarding" style={{marginTop:16}}>
     <label>{tr("Company name")}<input name="companyName" minLength={2} maxLength={120} required autoComplete="organization"/></label>
     <button className="ui-btn ui-btn-primary" type="submit">{tr("Create workspace")}</button>
    </form>
   </>:<><p>{tr("Sign in with your organization to begin. Your sign-in link has expired or has not been started yet.")}</p><a className="ui-btn ui-btn-primary" href="/api/auth/login">{tr("Sign in")}</a></>}
  </section>
 </main>;
}
