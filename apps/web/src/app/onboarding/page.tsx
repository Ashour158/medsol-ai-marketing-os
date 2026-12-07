import {cookies} from "next/headers";
import {TENANT_ONBOARDING_COOKIE,unseal,type PendingOnboarding} from "../../lib/marketing-auth";

export default async function Onboarding({searchParams}:{searchParams:Promise<{error?:string}>}){
 const pending=await unseal<PendingOnboarding>((await cookies()).get(TENANT_ONBOARDING_COOKIE)?.value);
 const {error}=await searchParams;
 return <main className="ui-page" style={{maxInlineSize:640,margin:"8vh auto",padding:"0 16px"}}>
  <section className="alpha-card">
   <div className="alpha-kicker">MedSol Marketing OS</div>
   <h1 className="sanc-display">Create your workspace</h1>
   {pending&&pending.expiresAt>Date.now()?<>
    {error&&<p role="alert">{error==="exists"?"Workspace already exists. Ask an administrator for an invite.":"Workspace creation refused."}</p>}
    <ol className="ui-steps" aria-label="What happens next">
     <li><div><strong>Name your workspace</strong><p>Creates your first administrator account.</p></div></li>
     <li><div><strong>Company setup</strong><p>Add company context and send for review.</p></div></li>
     <li><div><strong>Invite team &amp; launch</strong><p>Add reviewers in Users &amp; roles.</p></div></li>
    </ol>
    <form className="ui-form-stack" method="POST" action="/api/auth/onboarding" style={{marginTop:16}}>
     <label>Company name<input name="companyName" minLength={2} maxLength={120} required autoComplete="organization"/></label>
     <button className="ui-btn ui-btn-primary" type="submit">Create workspace</button>
    </form>
   </>:<><p>Sign in with your organization to begin. Your sign-in link has expired or has not been started yet.</p><a className="ui-btn ui-btn-primary" href="/api/auth/login">Sign in</a></>}
  </section>
 </main>;
}
