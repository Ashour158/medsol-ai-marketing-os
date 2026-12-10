import {expect,it} from "vitest";
import {formatRuntimeMoney} from "./workforce-runtime";

it("preserves ledger precision and separates missing amounts from a recorded zero",()=>{
 expect(formatRuntimeMoney(null)).toBe("Unavailable");
 expect(formatRuntimeMoney("0")).toBe("USD 0.00");
 expect(formatRuntimeMoney("9007199254740993")).toBe("USD 9,007,199,254.740993");
 expect(formatRuntimeMoney("430000")).toBe("USD 0.43");
});
