// Blueprint: WF32
import {headers} from "next/headers";
import {notFound} from "next/navigation";
import {pilotMessage} from "@medsol/contracts";
import {isTrackingCode} from "../../../../lib/tracking-links";
import {pageLanguage,type HostedFormPage} from "../../../../lib/hosted-intake";
import HostedIntakeForm from "../../../../features/growth/HostedIntakeForm";

/** WF32 public hosted intake: /l/<code>/register renders the approved conversion form for the campaign behind the
 * unguessable link code and posts to the consent-gated intake. Session-less; the tenant comes only from the code. */
export const dynamic="force-dynamic";
const apiBase=process.env.MARKETING_API_INTERNAL_URL??"http://localhost:3001";
export default async function HostedIntakePage({params}:{params:Promise<{code:string}>}){
 const {code}=await params,h=await headers();
 if(!isTrackingCode(code))notFound();
 const lang=pageLanguage(h.get("accept-language")),tr=(s:string)=>pilotMessage(lang,s);
 const res=await fetch(new URL("/public/links/"+code+"/form-page",apiBase),{cache:"no-store"});
 if(!res.ok)notFound();
 const form=await res.json() as HostedFormPage;
 const ready=form.available&&!!form.consentText&&!!form.consentDigest&&!!form.formDigest;
 return <main className="lead-page" dir={lang==="ar"?"rtl":"ltr"} lang={lang} style={{maxWidth:480,margin:"0 auto",padding:"24px 16px"}}>
  <section className="alpha-card">
   <h1>{form.headline||form.companyName||tr("Request a call back")}</h1>
   {ready
    ?<HostedIntakeForm code={code} cta={form.cta} formDigest={form.formDigest}
      consentText={form.consentText!} consentDigest={form.consentDigest!} language={lang}/>
    :<p role="status">{tr("This form is not accepting submissions yet.")}</p>}
  </section>
 </main>;
}
