import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {notFound} from "next/navigation";
import {pilotMessage} from "@medsol/contracts";
import {guides} from "../../../../lib/loop-help";
import {stages} from "../../../../lib/daily-loop";

// Build only public, fixed guide slugs. Never read a request-supplied file or render raw HTML.
export const dynamicParams=false;
export const dynamic="force-static";
export function generateStaticParams(){
 return ["en","ar"].flatMap(language=>guides.map(([slug])=>({language,slug})));
}
export default async function Guide({params}:{params:Promise<{language:string;slug:string}>}){
 const {language,slug}=await params;
 const index=guides.findIndex(([name])=>name===slug);
 const guide=guides[index];
 if(!guide||(language!=="en"&&language!=="ar"))notFound();
 const tr=(s:string)=>pilotMessage(language,s);
 const file=join(process.cwd(),"../../docs/help",language==="ar"?"ar":"",guide[0]+".md");
 const body=await readFile(file,"utf8").catch((err:NodeJS.ErrnoException)=>{
  if(err.code!=="ENOENT")throw err;
  return "";
 });
 return <main className="ui-card loop-guide" lang={language} dir={language==="ar"?"rtl":"ltr"}>
  <p className="alpha-kicker">{tr("Daily work guide")}</p>
  <h1>{tr(stages[index]![1])}</h1>
  {body.trim()?body.split(/\r?\n/).map((line,i)=>/^#+ /.test(line)?<h2 key={i}>{line.replace(/^#+ /,"")}</h2>:line.trim()?<p key={i}>{line}</p>:null):<p>{tr(guide[1])}</p>}
 </main>;
}
