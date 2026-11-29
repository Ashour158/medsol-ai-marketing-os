import {describe,expect,it} from "vitest";
import {cleanSections,compliancePath,guessSelector,outcomeLabel,verdictLabel} from "./collateral-compliance";

describe("regulated collateral check helpers",()=>{
 it("builds the API path with an encoded id and the selector as query",()=>{
  expect(compliancePath("doc 1",{jurisdiction:"US",productType:"RX_DRUG",audience:"PROFESSIONAL"}))
   .toBe("collateral/doc%201/compliance?jurisdiction=US&productType=RX_DRUG&audience=PROFESSIONAL");
 });
 it("explains verdicts and outcomes in plain language",()=>{
  expect(verdictLabel("CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED")).toContain("must still sign off");
  expect(verdictLabel("NO_APPROVED_RULEBOOK")).toContain("No approved rulebook");
  expect(outcomeLabel({outcome:"FAIL",severity:"BLOCKER"})).toBe("Fails (blocks approval)");
  expect(outcomeLabel({outcome:"NEEDS_HUMAN",severity:"BLOCKER"})).toBe("Reviewer to confirm");
 });
 it("keeps only known, non-empty sections",()=>{
  expect(cleanSections({indication:" For adults ",disclaimer:"  ",bogus:"x"})).toEqual({indication:"For adults"});
 });
 it("pre-selects the rulebook the server would derive",()=>{
  expect(guessSelector({market:"eg",audience:"Hospital physicians"})).toEqual({jurisdiction:"EG",productType:"GENERAL",audience:"PROFESSIONAL"});
  expect(guessSelector({market:"Gulf",audience:"everyone"})).toEqual({jurisdiction:"GLOBAL",productType:"GENERAL",audience:"GENERAL"});
 });
});
