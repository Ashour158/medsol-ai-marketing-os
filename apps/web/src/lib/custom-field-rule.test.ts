import {expect,it} from "vitest";
import {optionalFieldRule} from "./custom-field-rule";

it("passes an optional rule to server-side validation",()=>{
 expect(optionalFieldRule("  ")).toBeNull();
 expect(optionalFieldRule('{"op":"not","arg":{"op":"eq","left":{"field":"area"},"right":{"literal":"EU"}}}'))
  .toMatchObject({op:"not"});
 expect(()=>optionalFieldRule("[]")).toThrow("JSON object");
 expect(()=>optionalFieldRule("{")).toThrow("valid JSON");
});
