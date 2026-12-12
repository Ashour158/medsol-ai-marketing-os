import {describe,expect,it} from "vitest";
import {WORKSPACE_TABS} from "@medsol/contracts";
import {shellPreferences,SHELL_MESSAGES,SIGN_IN_REASONS,signInReason,type ShellLanguage} from "./workspace-language";
/** An Arabic letter (U+0600-U+06FF). A string filed under "ar" without one is English text
 * wearing an Arabic key, which reads as a translation and is not one. */
const ARABIC_LETTER=/[\u0600-\u06ff]/;
describe("workspace language",()=>{
 it("selects Arabic from the verified preference and keeps English as the fallback",()=>{
  expect(shellPreferences({locale:"ar",helpEnabled:false,usageEnabled:true})).toEqual({language:"ar",helpEnabled:false,usageEnabled:true});
  expect(shellPreferences({locale:"fr"}).language).toBe("en");
  expect(SHELL_MESSAGES.ar.menu).toBe("القائمة");
 });
 it("provides Arabic labels and context-specific help for every tab",()=>{
  expect(WORKSPACE_TABS.filter(tab=>!ARABIC_LETTER.test(tab.labelAr)).map(tab=>tab.id+" labelAr="+tab.labelAr)).toEqual([]);
  expect(WORKSPACE_TABS.every(tab=>tab.labelAr.length>0&&tab.helpHref.endsWith("from="+tab.id))).toBe(true);
 });
 it("gives every shell state a label in both languages",()=>{
  const en=Object.keys(SHELL_MESSAGES.en).sort(),ar=Object.keys(SHELL_MESSAGES.ar).sort();
  expect(ar).toEqual(en);
  for(const language of ["en","ar"] as const)
   for(const [key,value] of Object.entries(SHELL_MESSAGES[language]))
    expect(value.trim(),key+" is empty in "+language).not.toBe("");
  for(const key of ["busyTitle","busyBody","retry","signIn","signInSso","sessionUnverified","serviceUnavailable","signInAgain","forbiddenBody","requires","disabledBody","notFound","backHome"] as const)
   expect(SHELL_MESSAGES.en[key]).toBeTruthy();
 });
 it("writes the Arabic shell copy in Arabic letters",()=>{
  const arabic=[...Object.entries(SHELL_MESSAGES.ar),...Object.entries(SIGN_IN_REASONS.ar)];
  expect(arabic.filter(([,value])=>!ARABIC_LETTER.test(value)).map(([key])=>key)).toEqual([]);
 });
 it("turns a sign-in failure code into a sentence, in the reader's language",()=>{
  expect(signInReason("invalid_callback","en")).toMatch(/expired|incomplete/i);
  expect(signInReason("authentication_failed","en")).toMatch(/could not be completed/i);
  expect(signInReason("invalid_callback","ar")).toBe(SIGN_IN_REASONS.ar.invalid_callback);
  expect(signInReason("authentication_failed","ar")).toBe(SIGN_IN_REASONS.ar.authentication_failed);
  expect(signInReason("invalid_callback","ar")).not.toBe(signInReason("invalid_callback","en"));
 });
 it("still says something for an unknown code and nothing for no code",()=>{
  expect(signInReason("some_future_code","en")).toBe(SIGN_IN_REASONS.en.unknown);
  expect(signInReason("some_future_code","ar")).toBe(SIGN_IN_REASONS.ar.unknown);
  expect(signInReason(null,"en")).toBeNull();
  expect(signInReason(undefined,"en")).toBeNull();
  expect(signInReason("","en")).toBeNull();
 });
 it("never returns a raw code or an empty sentence",()=>{
  const languages:ShellLanguage[]=["en","ar"];
  for(const language of languages)
   for(const code of ["invalid_callback","authentication_failed","unknown_future_reason"]){
    const sentence=signInReason(code,language)!;
    expect(sentence).not.toContain(code);
    expect(sentence.trim().length).toBeGreaterThan(10);
   }
 });
});
