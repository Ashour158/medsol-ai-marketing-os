import {cookies} from "next/headers";
import {TENANT_ONBOARDING_COOKIE,unseal,type PendingOnboarding} from "../../lib/marketing-auth";

export default async function Onboarding({searchParams}:{searchParams:Promise<{error?:string}>}){
 const pending=await unseal<PendingOnboarding>((await cookies()).get(TENANT_ONBOARDING_COOKIE)?.value);
 const {error}=await searchParams;
 return <main className="ui-page" style={{maxInlineSize:640,margin:"8vh auto",padding:"0 16px"}}>
  <section className="alpha-card">
   <div className="alpha-kicker">MedSol Marketing OS</div>
   <h1>Create your company workspace</h1>
   {pending&&pending.expiresAt>Date.now()?<>
    <p>Your organization sign-in identifies the company you can set up. This creates your first administrator account and opens Company Setup.</p>
    {error&&<p role="alert">{error==="exists"?"This company already has a workspace. Ask its administrator to invite you.":"Workspace creation was refused. Check your organization provisioning access."}</p>}
    <ol className="ui-steps" aria-label="What happens next">
     <li><div><strong>Create the workspace</strong><p>Enter your company name below. You become its first administrator.</p></div></li>
     <li><div><strong>Complete Company setup</strong><p>Describe your company and send it for approval by a second person.</p></div></li>
     <li><div><strong>Invite your team, then start your first campaign</strong><p>Add reviewers and approvers in Users &amp; roles.</p></div></li>
    </ol>
    <form className="ui-form-stack" method="POST" action="/api/auth/onboarding" style={{marginTop:16}}>
     <label>Company name<input name="companyName" minLength={2} maxLength={120} required autoComplete="organization" aria-describedby="company-name-hint"/></label>
     <p id="company-name-hint" className="ui-hint">The name your team will see. You can change it later in Company setup.</p>
     <button className="ui-btn ui-btn-primary" type="submit">Create workspace</button>
    </form>
   </>:<><p>Sign in with your organization to begin. Your sign-in link has expired or has not been started yet.</p><a className="ui-btn ui-btn-primary" href="/api/auth/login">Sign in</a></>}
  </section>
 </main>;
}
