import {expect,it} from "vitest";
import {pilotMessage} from "@medsol/contracts";
import {actionLabel,reviewHint} from "./loop-access";
import {stages} from "./daily-loop";
it("uses server grants to distinguish viewing from taking action",()=>{
 expect(actionLabel(stages[1],["campaign:view"])).toBe("View campaigns");
 expect(actionLabel(stages[2],["creative:approve"])).toBe("View campaign copy");
 expect(actionLabel(stages[4],["social:view"])).toBe("View simulated schedules");
 expect(actionLabel(stages[2],["creative:edit"])).toBe("Write campaign copy");
 expect(actionLabel(stages[4],["campaign:edit"])).toBe("Prepare simulated schedule");
});
it("explains the independent review boundary without exposing permission IDs",()=>{
 expect(reviewHint(["approvals:view"])).toContain("other than the submitter");
 expect(reviewHint(["creative:approve"])).toContain("ask the submitter");
 for(const key of [...stages.map(step=>actionLabel(step,[])),reviewHint([]),reviewHint(["campaign:approve"])])
  expect(pilotMessage("ar",key)).toMatch(/[\u0600-\u06ff]/);
});
