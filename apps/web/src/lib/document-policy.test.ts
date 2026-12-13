import {it,expect} from "vitest";
import {documentPolicy} from "./document-policy";
// The reverse proxy no longer sets a policy of its own for the web route, so these media, font and worker sources are the
// ones it used to grant (plus data: media, which stored video previews use). Blocking them would break previews.
it("limits script exceptions to the current nonce and preserves the other directives",()=>{
 const policy=documentPolicy("first");
 expect(policy.split("; ")).toEqual(["default-src 'self'","base-uri 'self'","object-src 'none'","frame-ancestors 'none'","form-action 'self'","img-src 'self' data: blob:","font-src 'self' data:","media-src 'self' data: blob:","worker-src 'self' blob:","script-src 'self' 'nonce-first'","style-src 'self' 'unsafe-inline'","connect-src 'self'","upgrade-insecure-requests"]);
 expect(documentPolicy("second")).not.toContain("nonce-first");
});
