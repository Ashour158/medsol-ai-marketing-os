import {describe,expect,it} from "vitest";
import {localIsoDate,localQuarter} from "./local-date";

describe("local calendar defaults",()=>{
 it("uses local date components, not UTC",()=>{
  // Local constructor: 31 Dec 2026 23:30 local stays 31 Dec / Q4 whatever the offset.
  const lateLocal=new Date(2026,11,31,23,30);
  expect(localIsoDate(lateLocal)).toBe("2026-12-31");
  expect(localQuarter(lateLocal)).toBe("2026-Q4");
  const earlyLocal=new Date(2027,0,1,0,15);
  expect(localIsoDate(earlyLocal)).toBe("2027-01-01");
  expect(localQuarter(earlyLocal)).toBe("2027-Q1");
 });
 it("pads months and days and maps every month to its quarter",()=>{
  expect(localIsoDate(new Date(2026,2,5,12))).toBe("2026-03-05");
  expect([0,1,2,3,4,5,6,7,8,9,10,11].map(m=>localQuarter(new Date(2026,m,15)))).toEqual(
   ["2026-Q1","2026-Q1","2026-Q1","2026-Q2","2026-Q2","2026-Q2","2026-Q3","2026-Q3","2026-Q3","2026-Q4","2026-Q4","2026-Q4"]);
 });
});
