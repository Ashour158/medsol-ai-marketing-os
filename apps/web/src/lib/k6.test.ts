import {describe,expect,it} from "vitest";
import {friendlyError,label,moneyLabel,OUTCOME_STYLE,outcomeTone,splitList,statusLabel,AUDIENCE_LABELS} from "./k6";
describe("K6 web helpers",()=>{
 it("shows human labels, never raw codes",()=>{
  expect(statusLabel("CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED")).toBe("Checks passed human signoff required");
  expect(statusLabel("READY_FOR_REVIEW")).toBe("Ready for review");
  expect(label(AUDIENCE_LABELS,"PATIENT_CONSUMER")).toBe("Patients and consumers");
 });
 it("names the missing permission in errors and cleans list input",()=>{
  expect(friendlyError(new Error("Marketing permission denied: compliance:manage"))).toBe("You need the compliance:manage permission for this. Ask your administrator.");
  expect(splitList("a, b\nb,, c")).toEqual(["a","b","c"]);
  expect(moneyLabel(500000,"USD")).toMatch(/5,000/);
 });
 it("maps regulated outcomes to dark-safe CSS tokens and semantic tones",()=>{
  for(const style of Object.values(OUTCOME_STYLE)){
   expect(style.bg).toMatch(/^var\(--/);
   expect(style.fg).toMatch(/^var\(--/);
  }
  expect(outcomeTone("PASS")).toBe("ok");
  expect(outcomeTone("NEEDS_HUMAN")).toBe("warn");
  expect(outcomeTone("FAIL")).toBe("danger");
  expect(outcomeTone("UNKNOWN")).toBe("danger");
 });
});
