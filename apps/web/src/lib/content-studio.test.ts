import {describe,expect,it} from "vitest";
import {draftToText,sortFlags,planFromSearch,planLink,hashtagsFromText} from "./content-studio";
describe("K3 content studio logic",()=>{
 it("exports drafts as plain text for every kind",()=>{
  expect(draftToText({kind:"SOCIAL_POST",content:{headline:"H",body:"B",cta:"",hashtags:["#x"]}})).toBe("H\n\nB\n\n#x");
  expect(draftToText({kind:"EMAIL",content:{subject:"S",preheader:"P",body:"Body",cta:"Go"}})).toContain("Subject: S");
  expect(draftToText({kind:"AD_COPY",content:{headlines:["a"],descriptions:["b"]}})).toBe("Headlines:\n- a\nDescriptions:\n- b");
  const plan=draftToText({kind:"MOMENT_PLAN",content:{moment:{id:"m",name:"Eid",startDate:"2026-03-20",endDate:"2026-03-22",sensitivity:"RESPECTFUL",dateCertainty:"ESTIMATED"},
   guidance:"g",timeline:[{date:"2026-03-01",task:"t"}],posts:[{channel:"X",headline:"h",body:"b",cta:"",hashtags:[]}]}});
  expect(plan).toContain("[X]");expect(plan).toContain("- 2026-03-01: t");
 });
 it("orders blockers first and parses plan links defensively",()=>{
  expect(sortFlags([{code:"a",severity:"INFO",message:""},{code:"b",severity:"BLOCKER",message:""}])[0]!.code).toBe("b");
  expect(planFromSearch(planLink("eid-al-fitr","2026-03-20").split("?")[1]!)).toEqual({observanceId:"eid-al-fitr",observanceDate:"2026-03-20"});
  expect(planFromSearch("?plan=../x&date=2026-03-20")).toBeNull();
  expect(hashtagsFromText("eid, #mubarak  family")).toEqual(["#eid","#mubarak","#family"]);
 });
});
