/** G1-007: how the shell reads the answer of GET /api/marketing/me. A server error is an outage, never a sign-in problem. */
export type SessionOutcome="SIGN_IN"|"BUSY"|"UNAVAILABLE"|"CHECK_BODY";
export function sessionOutcome(status:number):SessionOutcome{
 if(status===401||status===403)return "SIGN_IN";
 if(status===429||status===503)return "BUSY";
 if(status>=500)return "UNAVAILABLE";
 return "CHECK_BODY";
}
