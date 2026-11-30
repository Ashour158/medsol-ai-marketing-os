import {describe,it,expect} from "vitest";
import {money,label,split} from "./x1-work-planning";
describe("X1 presentation",()=>{it("formats exact minor units and friendly statuses",()=>{expect(money(12345,"EGP")).toContain("123.45");expect(money(-1,"USD")).toContain("-0.01");expect(money(25,"JPY")).toContain("25");expect(label("IN_REVIEW")).toBe("In review");expect(split("a,b\nc")).toEqual(["a","b","c"]);});});
