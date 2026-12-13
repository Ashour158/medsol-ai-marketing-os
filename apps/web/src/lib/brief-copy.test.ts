import {it,expect} from "vitest";
import {pilotMessage} from "@medsol/contracts";
import {briefCopy} from "./brief-copy";
it("localizes brief counts and preserves the expiry warning and user data",()=>{
 const ar=(s:string)=>pilotMessage("ar",s);
 expect(briefCopy("Waiting 2 h · expires within 24 h",ar)).toContain("تنتهي");
 expect(briefCopy("3 campaigns",ar)).toContain("3");
 expect(briefCopy("Clinic X",ar)).toBe("Clinic X");
});
