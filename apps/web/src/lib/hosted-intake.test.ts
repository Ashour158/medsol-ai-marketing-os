import {describe,it,expect} from "vitest";
import {hostedPagePath,intakePayload,pageLanguage,refusalFor} from "./hosted-intake";

const consentDigest="sha256:"+"1".repeat(64),formDigest="sha256:"+"2".repeat(64);
describe("WF32 hosted intake web helpers",()=>{
 it("chooses the page language from the browser and keeps the code in the path",()=>{
  expect(pageLanguage("ar-EG,ar;q=0.9,en;q=0.8")).toBe("ar");
  expect(pageLanguage("en-GB,en;q=0.9")).toBe("en");
  expect(pageLanguage(null)).toBe("en");
  expect(hostedPagePath("AbCdEf123456")).toBe("/l/AbCdEf123456/register");
 });
 it("sends only the form fields, omitting an empty email and never a tenant",()=>{
  expect(intakePayload({name:"Nour",phone:"+201005550123",email:"  ",consent:true,website:"",consentDigest,formDigest}))
   .toEqual({name:"Nour",phone:"+201005550123",consent:true,website:"",consentDigest,formDigest});
  expect(intakePayload({name:"Nour",phone:"+201005550123",email:"n@example.com",consent:true,website:"x",consentDigest,formDigest}))
   .toMatchObject({email:"n@example.com",website:"x"});
 });
 it("names each refusal instead of collapsing them into one failure",()=>{
  expect(refusalFor(429,"Too many submissions. Try again shortly.", "en"))
   .toEqual({kind:"RATE_LIMITED",message:"Too many submissions. Try again shortly.",reload:false});
  expect(refusalFor(409,"The consent text has changed. Reload the page and review it again.","en"))
   .toEqual({kind:"CONSENT_TEXT_CHANGED",message:"The consent text has changed. Reload the page and review it again.",reload:true});
  expect(refusalFor(409,"This form has changed. Reload the page and review it again.","en"))
   .toEqual({kind:"FORM_CHANGED",message:"This form has changed. Reload the page and review it again.",reload:true});
  expect(refusalFor(409,"This form is not accepting submissions yet","en").kind).toBe("UNAVAILABLE");
  expect(refusalFor(404,"Link not found","en").kind).toBe("UNAVAILABLE");
  expect(refusalFor(400,"Consent is required to submit this form","en").kind).toBe("CONSENT_REQUIRED");
  expect(refusalFor(500,undefined,"en")).toEqual({kind:"OTHER",message:"Something went wrong. Try again.",reload:false});
 });
 it("answers in Arabic for an Arabic visitor, including the refusal states",()=>{
  expect(refusalFor(429,"", "ar").message).toBe("عدد كبير جدًا من الطلبات. حاول مرة أخرى بعد قليل.");
  expect(refusalFor(409,"The consent text has changed.","ar").message).toBe("تغيّر نص الموافقة. أعد تحميل الصفحة وراجعه مرة أخرى.");
  expect(refusalFor(409,"This form has changed.","ar").message).toBe("تغيّر هذا النموذج. أعد تحميل الصفحة وراجعه مرة أخرى.");
  expect(refusalFor(400,"Consent is required to submit this form","ar").message).toBe("الموافقة مطلوبة لإرسال هذا النموذج.");
 });
});
