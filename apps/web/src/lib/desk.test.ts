import {expect,it} from "vitest";
import {byDeadline,deadline,personalCopies,loopError,type Copy} from "./desk";
it("orders deadlines with unknown last and distinguishes expiration",()=>{
 const now=Date.parse("2026-01-01Z");
 expect(byDeadline([{scopeExpiresAt:null},{scopeExpiresAt:"2026-01-02Z"}])[0]?.scopeExpiresAt).toBe("2026-01-02Z");
 expect(deadline(null,now)).toBe("No deadline");
 expect(deadline("2026-01-01Z",now)).toBe("Expired");
 expect(deadline("2026-01-02Z",now)).toBe("Due within 24 hours");
});
it("only projects my work and keeps policy payloads out of errors",()=>{
 const row={createdBy:"me",status:"REJECTED"} as Copy;
 expect(personalCopies([row,{...row,createdBy:"other"},{...row,status:"APPROVED"}],"me")).toEqual({drafts:[],returned:[row]});
 expect(loopError('{"id":"MANAGE_OBJECTIVE"}')).not.toContain("MANAGE");
});
