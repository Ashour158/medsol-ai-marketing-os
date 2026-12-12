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

/** A value that is data, not a sentence: an enum member, an ISO timestamp, a currency list, a slug or
 * fixture id, an internal reference, or a separator plus an acronym. Wrapping one of those in tr()
 * does not translate it. It asks the catalogue for a sentence that must not exist, falls back to the
 * same value, and makes the diff read as translation work when it is data. The coverage gate above
 * cannot see this on its own: it only notices that the catalogue has no entry, which is also what an
 * untranslated sentence looks like. */
const DATA_SHAPED:readonly (readonly [RegExp,string])[]=[
 [/^\d{4}-\d{2}-\d{2}T/,"an ISO timestamp"],
 [/^[A-Z]{2,3}(?:, ?[A-Z]{2,3})+(?:, \.\.\.)?$/,"a currency or region list"],
 [/^internal:/,"an internal reference"],
 [/^[a-z0-9]+(?:-[a-z0-9]+)*-\d+$/,"a fixture id"],
 [/^[a-z]+(?:-[a-z]+){2,}$/,"a slug"],
 [/^(?:YYYY|MM|DD|HH|mm|ss)[-T:.]/,"a date or time format pattern"],
];
/** Values that look like data and are really copy. Keep this empty unless something here is wrong. */
const DATA_SHAPED_BUT_COPY:ReadonlySet<string>=new Set<string>([]);

describe("tr() is for copy, not for data",()=>{
 it("flags the shapes it is meant to flag",()=>{
  const flagged=(key:string)=>DATA_SHAPED.filter(([pattern])=>pattern.test(key)).map(([,why])=>why);
  expect(flagged("2026-11-26T12:00:00.000Z")).toEqual(["an ISO timestamp"]);
  expect(flagged("USD, EGP, EUR")).toEqual(["a currency or region list"]);
  expect(flagged("fixture-experiment-001")).toEqual(["a fixture id"]);
  expect(flagged("internal:approved-analytics-export")).toEqual(["an internal reference"]);
  // Real copy must not be flagged, or the rule gets switched off the first time it is inconvenient.
  for(const copy of ["Save","Sign in","No workflow drafts yet.","Retry “","Move to rev ","Added steps: ","13-agent review trace","2. Portfolio and operational overview","Step 3 of 5"])
   expect(flagged(copy),copy).toEqual([]);
 });
 it("never wraps a value that is data",()=>{
  const wrong:string[]=[];
  for(const file of sources(root))for(const key of literalTrKeys(readFileSync(file,"utf8"))){
   if(DATA_SHAPED_BUT_COPY.has(key))continue;
   const why=DATA_SHAPED.find(([pattern])=>pattern.test(key));
   if(why)wrong.push(file.slice(root.length)+": "+key+" ("+why[1]+")");
  }
  expect(wrong).toEqual([]);
 });
});
