import EmailAccess from "./EmailAccess";
import {headers} from "next/headers";
export default async function EmailPage(){
 const language=(await headers()).get("accept-language")?.startsWith("ar")?"ar":"en";
 return <main className="alpha-card email-card">
  <h1>MedSol Marketing OS</h1>
  <EmailAccess language={language} standalone/>
 </main>;
}
