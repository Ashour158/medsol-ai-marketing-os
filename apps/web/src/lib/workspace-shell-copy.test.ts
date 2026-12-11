import {readFileSync} from "node:fs";
import {describe,expect,it} from "vitest";
/** Guards the defect this branch fixes: the shell rendered its own states as English literals,
 * so SHELL_MESSAGES could grow a key and no screen would read it. The check reads the source
 * because the failure is a string that compiles, renders and is simply never translated. */
const shell=readFileSync(new URL("../app/app/workspace-shell.tsx",import.meta.url),"utf8");
const page=readFileSync(new URL("../app/app/[hub]/page.tsx",import.meta.url),"utf8");
describe("workspace shell copy",()=>{
 it("takes its own state copy from the message map, not from literals",()=>{
  for(const literal of ["Workspace busy","Too many requests at once.","Sign in with SSO",
   "Workspace service unavailable.","Session could not be verified.","Sign in again to continue",
   "You don&#39;t have access to this workspace.","Disabled by administrator."])
   expect(shell,`hardcoded shell copy: ${literal}`).not.toContain(literal);
  expect(shell).toContain("words.busyTitle");
  expect(shell).toContain("words.signInSso");
  expect(shell).toContain("words.forbiddenBody");
  expect(shell).toContain("words.disabledBody");
 });
 it("reads the sign-in failure reason the auth callback carries",()=>{
  expect(shell).toContain("signInReason(");
  expect(shell).toMatch(/authError/);
  expect(page).toMatch(/auth_error/);
  expect(page).toMatch(/authError=\{/);
 });
});
