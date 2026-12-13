import {expect,it} from "vitest";
import {guideHref} from "./loop-help";
import {stages} from "./daily-loop";
it("links every phase to its own local bilingual guide",()=>{
 expect(new Set(stages.map(([id])=>guideHref(id,"en"))).size).toBe(6);
 expect(guideHref("journey","ar")).toBe("/help/ar/plan");
 expect(guideHref("calendar","en")).toBe("/help/en/schedule");
 expect(guideHref("../../etc","en")).toBeUndefined();
});
