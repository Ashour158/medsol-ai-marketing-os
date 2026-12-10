// Blueprint: WF94
import {headers} from "next/headers";
import {notFound,redirect} from "next/navigation";
import {pilotMessage} from "@medsol/contracts";
import {isTrackingCode} from "../../../lib/tracking-links";
import LeadForm from "../../../features/growth/LeadForm";

/** v2.7 Part XIII WF94 public first-party tracking link: /l/<code> counts a visit and redirects to the approved
 * destination with UTM tags; /l/<code>?form=1 shows the hosted lead form. Session-less; tenant comes from the code. */
export const dynamic="force-dynamic";
const apiBase=process.env.MARKETING_API_INTERNAL_URL??"http://localhost:3001";
type Form={available:boolean;companyName:string;consentText:string|null;consentDigest:string|null};
export default async function TrackingLinkPage({params,searchParams}:{params:Promise<{code:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const {code}=await params,sp=await searchParams,h=await headers();
 if(!isTrackingCode(code))notFound();
 const lang=(h.get("accept-language")??"").toLowerCase().startsWith("ar")?"ar":"en";
 const tr=(s:string)=>pilotMessage(lang,s);
 if(sp.form!=="1"){
  const res=await fetch(new URL("/public/links/"+code+"/visit",apiBase),{method:"POST",cache:"no-store",headers:{"x-lead-user-agent":(h.get("user-agent")??"").slice(0,300)}});
  if(!res.ok)notFound();
  const {redirectUrl}=await res.json() as {redirectUrl:string};
  if(!/^https:\/\//.test(redirectUrl))notFound();
  redirect(redirectUrl);
 }
 const res=await fetch(new URL("/public/links/"+code+"/form",apiBase),{cache:"no-store"});
 if(!res.ok)notFound();
 const form=await res.json() as Form;
 return <main className="lead-page" dir={lang==="ar"?"rtl":"ltr"} lang={lang} style={{maxWidth:480,margin:"0 auto",padding:"24px 16px"}}>
  <h1>{form.companyName||tr("Request a call back")}</h1>
  {form.available&&form.consentText&&form.consentDigest
   ?<LeadForm code={code} consentText={form.consentText} consentDigest={form.consentDigest} language={lang}/>
   :<p role="status">{tr("This form is not accepting submissions yet.")}</p>}
 </main>;
}
