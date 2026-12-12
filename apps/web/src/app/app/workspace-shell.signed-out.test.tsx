// @vitest-environment jsdom
/**
 * The shell's own signed-out state, rendered for real.
 *
 * The defect this covers: the OIDC callback redirected to `/?auth_error=<code>`, the root page
 * forwarded it to `/app/home`, and nothing read it. A person whose sign-in failed landed on a bare
 * "Sign in" card with no explanation, while an end-to-end test asserted the parameter had survived
 * the redirect, which it had, for exactly as long as nothing used it.
 *
 * Before the dom project landed this assertion could not run: no test in apps/web could import a
 * .tsx component. It runs now, so it is executed rather than carried as a caveat.
 */
import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,screen} from "@testing-library/react";
import {render} from "@testing-library/react";
import {WORKSPACE_HUBS} from "@medsol/contracts";
import WorkspaceShell from "./workspace-shell";
import {SHELL_MESSAGES,SIGN_IN_REASONS} from "../../lib/workspace-language";

const hub=WORKSPACE_HUBS[0];
/** The shell asks for /me first; 401 is what a failed sign-in looks like from here. A 429 is retried
 * three times before the busy card appears (busy-retry.ts:7-10), so the busy case pins Retry-After
 * to its one-second floor to keep the test short without pretending the retries do not happen. */
function answering(status:number){
 const headers:Record<string,string>={"content-type":"application/json"};
 if(status===429)headers["retry-after"]="1";
 return vi.fn(async()=>new Response(status===200?"{}":null,{status,headers}));
}
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe("the shell explains a failed sign-in",()=>{
 it("shows the reason the auth callback carried",async()=>{
  vi.stubGlobal("fetch",answering(401));
  render(<WorkspaceShell hub={hub} authError="invalid_callback"/>);
  expect(await screen.findByText(SIGN_IN_REASONS.en.invalid_callback!)).toBeTruthy();
 });
 it("shows the other callback reason differently",async()=>{
  vi.stubGlobal("fetch",answering(401));
  render(<WorkspaceShell hub={hub} authError="authentication_failed"/>);
  expect(await screen.findByText(SIGN_IN_REASONS.en.authentication_failed!)).toBeTruthy();
  expect(screen.queryByText(SIGN_IN_REASONS.en.invalid_callback!)).toBeNull();
 });
 it("says something for a code it has never seen, and never prints the code",async()=>{
  vi.stubGlobal("fetch",answering(401));
  render(<WorkspaceShell hub={hub} authError="some_future_reason"/>);
  expect(await screen.findByText(SIGN_IN_REASONS.en.unknown!)).toBeTruthy();
  expect(screen.queryByText(/some_future_reason/)).toBeNull();
 });
 it("shows no failure sentence when there was no failure",async()=>{
  vi.stubGlobal("fetch",answering(401));
  render(<WorkspaceShell hub={hub}/>);
  expect(await screen.findByText(SHELL_MESSAGES.en.signIn)).toBeTruthy();
  expect(screen.queryByText(SIGN_IN_REASONS.en.invalid_callback!)).toBeNull();
  expect(screen.queryByText(SIGN_IN_REASONS.en.unknown!)).toBeNull();
 });
});

describe("the shell's own states come from its message map",()=>{
 it("renders the busy state from SHELL_MESSAGES",async()=>{
  vi.stubGlobal("fetch",answering(429));
  render(<WorkspaceShell hub={hub}/>);
  expect(await screen.findByText(SHELL_MESSAGES.en.busyTitle,{}, {timeout:6000})).toBeTruthy();
  expect(screen.getByText(SHELL_MESSAGES.en.retry)).toBeTruthy();
 });
 it("keeps the sign-in card's own copy in the map",async()=>{
  vi.stubGlobal("fetch",answering(401));
  render(<WorkspaceShell hub={hub}/>);
  expect(await screen.findByText(SHELL_MESSAGES.en.signIn)).toBeTruthy();
  expect(screen.getByText(SHELL_MESSAGES.en.signInSso)).toBeTruthy();
 });
});
