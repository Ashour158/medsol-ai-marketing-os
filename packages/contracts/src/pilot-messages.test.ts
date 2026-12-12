import {describe,expect,it} from "vitest";
// Vite inlines the module source as text; this package carries no @types/node and no ?raw declaration.
// The path goes through ../src so the compiled copy of this test in dist/ reads the same file.
// @ts-expect-error - no type declaration for ?raw imports in this package
import pilotSource from "../src/pilot-messages.ts?raw";
import {pilotHelpGuide,pilotMessage} from "./pilot-messages.js";

/** The source text, typed here because the ?raw import itself has no declaration. */
const catalogueSource:string=pilotSource;

describe("Pilot workspace messages",()=>{
 it("retains English source and falls back for missing Arabic messages",()=>{
  expect(pilotMessage("en","Company setup")).toBe("Company setup");
  expect(pilotMessage("ar","Company setup")).toBe("إعداد الشركة");
  expect(pilotMessage("ar","Customer-owned title")).toBe("Customer-owned title");
  expect(pilotMessage("ar","constructor")).toBe("constructor");
  expect(pilotMessage("ar","Review due")).toBe("حان موعد المراجعة");
  expect(pilotMessage("ar","Today")).toBe("اليوم");
  expect(pilotMessage("ar","Simulated publications")).toBe("المنشورات المحاكية");
 });
 it("supplies bilingual task guides for each pilot tab",()=>{
  for(const tab of ["home","company","campaigns","strategy","approvals","calendar","dashboards","inbox"]){
   expect(pilotHelpGuide(tab,"en")?.steps).toHaveLength(2);
   expect(pilotHelpGuide(tab,"ar")?.title).toMatch(/[\u0600-\u06ff]/);
  }
  expect(pilotHelpGuide("unknown","ar")).toBeUndefined();
 });
});

/** An Arabic letter (U+0600-U+06FF). A value in the Arabic catalogue must contain at least one,
 * otherwise the "translation" is English text stored under the Arabic language. */
const ARABIC_LETTER=/[\u0600-\u06ff]/;
/** The only two catalogue entries that hold no Arabic letter on purpose: the English article plus
 * the {role} placeholder, which the caller fills at render time ("a {role}" renders "{role}").
 * Named one by one, never matched by a pattern, so a third untranslated entry cannot inherit the exemption. */
const NO_LETTER_BY_DESIGN:readonly string[]=["a {role}","an {role}"];
/** The catalogue is read out of the TypeScript source, so a key or value containing a quote arrives with its
 * escape still on it (\"reviewer must check\") and would never match the runtime key, which holds a real quote.
 * Unescape the captured text the way the string literal does, or the two quoted entries fall back to English. */
const unescaped=(raw:string):string=>JSON.parse('"'+raw+'"') as string;
/** The catalogue as reviewed: 2947 messages. Adding or removing a message is a deliberate change:
 * update this count and the fingerprint below with it, so a deleted message cannot pass as green.
 * 2169 + 778: the five lane JSONs folded in by #283 hold 784 entries; four keys appear in two lanes each
 * (780 unique); two are placeholder-only keys whose Arabic is identical to the English, which the fold
 * skips on purpose. 780 - 2 = the 778 added here. The fingerprint is over the unescaped keys, so it
 * changed when the two quoted entries started arriving with a real quote instead of a backslash. */
const CATALOGUE_SIZE=4271;
const CATALOGUE_FINGERPRINT="ab69571f";

type CatalogueEntry={key:string;value:string};

/** The AR catalogue is a module-local const, so read the entries out of the source text the build compiles.
 * Comment lines are skipped and every other line that is not one `"key":"value"` entry is reported,
 * so a formatting change fails loudly instead of quietly shrinking the set under test. */
function arabicCatalogue():{entries:CatalogueEntry[];unread:string[]}{
 const lines=catalogueSource.split("\n");
 const open=lines.findIndex(line=>line.startsWith("const AR:"));
 const close=lines.findIndex((line,index)=>index>open&&line==="};");
 expect(open,"the AR catalogue opening line").toBeGreaterThan(-1);
 expect(close,"the AR catalogue closing line").toBeGreaterThan(open);
 const entries:CatalogueEntry[]=[];const unread:string[]=[];
 for(const line of lines.slice(open+1,close)){
  const trimmed=line.trim();
  if(trimmed===""||trimmed.startsWith("//")||trimmed.startsWith("/*"))continue;
  const match=/^\s*"((?:[^"\\]|\\.)*)":\s*"((?:[^"\\]|\\.)*)",?$/.exec(line);
  if(match)entries.push({key:unescaped(match[1]!),value:unescaped(match[2]!)});
  else unread.push(trimmed);
 }
 return {entries,unread};
}

/** FNV-1a over the sorted keys: any message added, removed or renamed changes it. */
function keyFingerprint(keys:readonly string[]):string{
 let hash=0x811c9dc5;
 for(const key of keys)for(let index=0;index<key.length;index++){
  hash^=key.charCodeAt(index);
  hash=Math.imul(hash,0x01000193)>>>0;
 }
 return hash.toString(16).padStart(8,"0");
}

describe("Pilot Arabic catalogue",()=>{
 it("reads every entry, so the gate below covers the whole catalogue and not a fragment",()=>{
  const {entries,unread}=arabicCatalogue();
  expect(unread).toEqual([]);
  expect(entries,"catalogue size: update CATALOGUE_SIZE when a message is added or removed on purpose").toHaveLength(CATALOGUE_SIZE);
  const keys=entries.map(entry=>entry.key).sort();
  expect(new Set(keys).size,"duplicate keys").toBe(entries.length);
  expect(keyFingerprint(keys),"key list fingerprint: put the received value in CATALOGUE_FINGERPRINT when the change is intended").toBe(CATALOGUE_FINGERPRINT);
 });
 it("writes every Arabic value in Arabic letters, except the two article fragments",()=>{
  const {entries}=arabicCatalogue();
  const noArabicLetter=entries.filter(entry=>!ARABIC_LETTER.test(entry.value)).map(entry=>entry.key).sort();
  expect(noArabicLetter).toEqual([...NO_LETTER_BY_DESIGN].sort());
  for(const key of NO_LETTER_BY_DESIGN)expect(pilotMessage("ar",key),key).toBe("{role}");
 });
 it("serves exactly the values this test inspected",()=>{
  for(const entry of arabicCatalogue().entries)expect(pilotMessage("ar",entry.key),entry.key).toBe(entry.value);
 });
});
