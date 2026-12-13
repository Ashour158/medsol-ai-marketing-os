import {it,expect} from "vitest";
import {documentPolicy} from "./document-policy";
it("limits script exceptions to the current nonce and preserves the other directives",()=>{
 const policy=documentPolicy("first");
 expect(policy.split("; ")).toEqual(["default-src 'self'","base-uri 'self'","object-src 'none'","frame-ancestors 'none'","form-action 'self'","img-src 'self' data:","script-src 'self' 'nonce-first'","style-src 'self' 'unsafe-inline'","connect-src 'self'","upgrade-insecure-requests"]);
 expect(documentPolicy("second")).not.toContain("nonce-first");
});
