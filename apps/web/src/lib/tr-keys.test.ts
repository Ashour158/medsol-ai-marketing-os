import {describe,expect,it} from "vitest";
import {readdirSync,readFileSync,statSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {hasPilotArabic} from "@medsol/contracts";
import {literalTrKeys} from "./tr-keys";

const root=fileURLToPath(new URL("../",import.meta.url));
function sources(dir:string):string[]{
 return readdirSync(dir).flatMap(name=>{
  const path=join(dir,name);
  if(statSync(path).isDirectory())return name==="node_modules"?[]:sources(path);
  return /\.tsx?$/.test(name)&&!/\.test\.tsx?$/.test(name)?[path]:[];
 });
}
/** Literal keys deliberately left untranslated (interpolated templates only). Keep this list small. */
const EXEMPT:ReadonlySet<string>=new Set<string>([]);

describe("Arabic coverage for literal tr() keys",()=>{
 it("extracts only literal keys",()=>{
  expect(literalTrKeys(`tr("Save") tr('It\\'s') tr(\`x\${y}\`) str("no") tr("a"+b) x.tr("no") tr( "Spaced" , 1)`))
   .toEqual(["Save","It's","Spaced"]);
  expect(literalTrKeys(`tr(n===1?"One day":'Many days') tr(a?b:"x")`)).toEqual(["One day","Many days"]);
 });
 it("every literal tr() key in apps/web/src has an Arabic entry",()=>{
  const missing=new Map<string,string>();
  for(const file of sources(root))for(const key of literalTrKeys(readFileSync(file,"utf8")))
   if(!EXEMPT.has(key)&&!hasPilotArabic(key)&&!missing.has(key))missing.set(key,file.slice(root.length));
  expect([...missing].map(([k,f])=>f+": "+k)).toEqual([]);
 });
});
