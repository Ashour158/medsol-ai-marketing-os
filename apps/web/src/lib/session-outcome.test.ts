import {describe,expect,it} from "vitest";
import {sessionOutcome} from "./session-outcome";
describe("G1-007 session outcome",()=>{
 it("asks for sign-in only when the session is refused",()=>{
  expect(sessionOutcome(401)).toBe("SIGN_IN");expect(sessionOutcome(403)).toBe("SIGN_IN");
 });
 it("treats overload as busy and any other server error as an outage",()=>{
  expect(sessionOutcome(429)).toBe("BUSY");expect(sessionOutcome(503)).toBe("BUSY");
  expect(sessionOutcome(500)).toBe("UNAVAILABLE");expect(sessionOutcome(502)).toBe("UNAVAILABLE");expect(sessionOutcome(504)).toBe("UNAVAILABLE");
 });
 it("reads the body for a normal answer",()=>{expect(sessionOutcome(200)).toBe("CHECK_BODY");expect(sessionOutcome(404)).toBe("CHECK_BODY");});
});
