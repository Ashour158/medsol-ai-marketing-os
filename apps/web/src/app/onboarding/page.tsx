import {cookies} from "next/headers";
import {TENANT_ONBOARDING_COOKIE,unseal,type PendingOnboarding} from "../../lib/marketing-auth";

export default async function Onboarding({searchParams}:{searchParams:Promise<{error?:string}>}){
 const pending=await unseal<PendingOnboarding>((await cookies()).get(TENANT_ONBOARDING_COOKIE)?.value);
 const {error}=await searchParams;
 return <main className="ui-page">
  <section className="alpha-card">
   <h1>Create your company workspace</h1>
   {pending&&pending.expiresAt>Date.now()?<>
    <p>Your organization sign-in identifies the company you can set up. This creates your first administrator account and opens Company Setup.</p>
    {error&&<p role="alert">{error==="exists"?"This company already has a workspace. Ask its administrator to invite you.":"Workspace creation was refused. Check your organization provisioning access."}</p>}
    <form className="ui-form-stack" method="POST" action="/api/auth/onboarding">
     <label>Company name<input name="companyName" minLength={2} maxLength={120} required autoComplete="organization"/></label>
     <button className="ui-btn ui-btn-primary" type="submit">Create workspace</button>
    </form>
   </>:<p>Sign in with your organization to begin. <a href="/api/auth/login">Sign in</a></p>}
  </section>
 </main>;
}
