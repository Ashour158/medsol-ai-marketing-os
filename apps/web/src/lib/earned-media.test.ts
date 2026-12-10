import {describe,expect,it} from "vitest";
import {canReview,coveragePayload,percent,type Coverage} from "./earned-media";
const form=(o:Record<string,string>)=>{const f=new FormData();for(const [k,v] of Object.entries(o))f.set(k,v);return f;};
describe("earned media helpers",()=>{
 it("builds own and competitor payloads without empty optional fields",()=>{
  expect(coveragePayload(form({subject:"OWN",outlet:"Daily",headline:"Opens",publishedOn:"2026-12-01",tone:"POSITIVE",source:"Clip",competitor:"ignored",url:"",reach:""})))
   .toEqual({subject:"OWN",outlet:"Daily",headline:"Opens",publishedAt:"2026-12-01T00:00:00.000Z",tone:"POSITIVE",sourceReference:"Clip"});
  expect(coveragePayload(form({subject:"COMPETITOR",competitor:"Rival",outlet:"City",headline:"Grows",publishedOn:"2026-12-02",tone:"NEUTRAL",source:"Clip",url:"https://x.example",reach:"1200"})))
   .toMatchObject({competitorName:"Rival",url:"https://x.example",reach:1200});
 });
 it("formats shares and keeps review with a second person",()=>{
  expect(percent(0.333)).toBe("33%");
  const c={status:"SUBMITTED",submittedBy:"u1"} as Coverage;
  expect(canReview(c,"u1")).toBe(false);expect(canReview(c,"u2")).toBe(true);expect(canReview({...c,status:"REVIEWED"},"u2")).toBe(false);
 });
});
