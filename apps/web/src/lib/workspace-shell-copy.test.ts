import {readFileSync} from "node:fs";
import {describe,expect,it} from "vitest";
/**
 * Guards the defect this file's subject kept producing: the shell rendering its own copy as inline
 * bilingual literals, so SHELL_MESSAGES could grow a key and no screen would read it.
 *
 * The first version of this test asserted a list of literals that must not appear. That catches what
 * was removed and not what was added: #278 reintroduced the pattern one commit later with different
 * strings and walked straight past it. So the check is about the mechanism, not about a list of words.
 *
 * Limit: it reads source, so it proves the shape of the file, not that the rendered copy is right.
 * The rendered half lives in workspace-shell.signed-out.test.tsx.
 */
const shell=readFileSync(new URL("../app/app/workspace-shell.tsx",import.meta.url),"utf8");
const page=readFileSync(new URL("../app/app/[hub]/page.tsx",import.meta.url),"utf8");
describe("workspace shell copy",()=>{
 it("carries no inline bilingual ternary, whatever strings it holds",()=>{
  // `ar ? "…" : "…"` and its backtick form. A label chosen from the registry (`ar?tab.labelAr:tab.label`)
  // is not copy and is not matched, because there is no literal after the question mark.
  expect(shell).not.toMatch(/\bar\s*\?\s*["'`]/);
 });
 it("takes every state it renders about itself from the message map",()=>{
  for(const key of ["words.busyTitle","words.busyBody","words.retry","words.signIn","words.signInSso",
   "words.forbiddenBody","words.requires","words.disabledBody","words.notFound","words.backHome"])
   expect(shell,`state copy not read from the map: ${key}`).toContain(key);
  expect(shell).toContain("unverifiedWrongSubjectTitle");
  expect(shell).toContain("unverifiedNoAnswerBody");
 });
 it("reads the sign-in failure reason the auth callback carries",()=>{
  expect(shell).toContain("signInReason(");
  expect(shell).toMatch(/authError/);
  expect(page).toMatch(/auth_error/);
  expect(page).toMatch(/authError=\{/);
 });
});
