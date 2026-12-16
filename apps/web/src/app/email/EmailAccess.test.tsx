import {afterEach,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import EmailAccess from "./EmailAccess";
import {emailWords} from "../../lib/email-access";
afterEach(()=>{cleanup();history.replaceState(null,"","/");vi.unstubAllGlobals();});
it("starts with email alone and supports the password alternative",async()=>{
 const f=vi.fn().mockResolvedValueOnce(Response.json({enabled:true,registration:true})).mockResolvedValueOnce(Response.json({sent:true}));
 vi.stubGlobal("fetch",f);
 render(<EmailAccess language="en"/>);
 const email=await screen.findByLabelText(emailWords.en.email);
 expect(screen.queryByLabelText(emailWords.en.password)).toBeNull();
 fireEvent.change(email,{target:{value:"member@example.org"}});
 fireEvent.click(screen.getByText(emailWords.en.link));
 expect(await screen.findByRole("status")).toBeTruthy();
 expect(JSON.parse(f.mock.calls[1]![1].body)).toEqual({action:"request",email:"member@example.org",language:"en"});
 fireEvent.click(screen.getByText(emailWords.en.login));
 expect(screen.getByLabelText(emailWords.en.password)).toBeTruthy();
});
it("clears the registration fragment and waits for confirmation in Arabic",async()=>{
 history.replaceState(null,"","/email#register=payload."+"a".repeat(43));
 const f=vi.fn().mockResolvedValueOnce(Response.json({enabled:true,registration:true}));
 vi.stubGlobal("fetch",f);
 render(<EmailAccess language="ar" standalone/>);
 const field=await screen.findByLabelText(emailWords.ar.name);
 expect(field.closest("form")?.dir).toBe("rtl");
 expect(screen.getByLabelText(emailWords.ar.change).hasAttribute("required")).toBe(false);
 await waitFor(()=>expect(location.hash).toBe(""));
 expect(f).toHaveBeenCalledTimes(1);
});
