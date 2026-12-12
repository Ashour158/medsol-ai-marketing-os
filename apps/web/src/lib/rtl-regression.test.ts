import {readFileSync} from "node:fs";
import {describe,expect,it} from "vitest";
import {createElement as h} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {WORKSPACE_HUBS,WORKSPACE_TABS,type WorkspaceTab} from "@medsol/contracts";
import {SubTabPills} from "../components/sanctuary/SubTabPills";
import {hubForSection} from "./workspace-hubs";
import {shellPreferences} from "./workspace-language";

/**
 * RTL regression over every registered workspace tab.
 *
 * In the signed-in shell, direction lives on the document element and nowhere else: the shell
 * sets `document.documentElement.dir` from the reader's language (workspace-shell.tsx:89), and
 * design-system.css keys its right-to-left overrides on `html[dir="rtl"]`. A tab therefore reads
 * correctly in Arabic only while nothing inside it (a) hard-codes `dir="ltr"`, or (b) styles
 * itself with a physical-only property that no `html[dir=rtl]` rule can flip.
 *
 * Each tab is rendered the way the shell shows it inside its hub: as a pill in that hub's
 * section tablist (hub-sections.tsx:29), carrying `labelAr` from WORKSPACE_TABS. Fifty-six
 * cases come from the registry, so a tab added there is covered without a new case here.
 *
 * STATUS. Under the repo's own config this file does not run: Vite 8 reads `jsx: "preserve"`
 * from apps/web/tsconfig.json, and vite:import-analysis then refuses the .tsx import ("Failed to
 * parse source for import analysis ... make sure to not set jsx to preserve"), so
 * `pnpm --filter @medsol/web test` reports this one suite as failed until the Vitest toolchain
 * lands. The assertions were checked once under a temporary `oxc: {jsx: "automatic"}` override
 * outside the repo: 60 of 60 passed, and each guard was confirmed to fail on a deliberate break
 * (a Latin labelAr, an inline marginLeft, a dir="ltr" below the root). Delete this paragraph
 * once it runs in the repo's own config.
 */

const ARABIC_SCRIPT=/[\u0600-\u06FF]/;
const LATIN_LETTER=/[A-Za-z]/;
const PANEL_ID="workspace-hub-panel";
const shell=readFileSync(new URL("../app/app/workspace-shell.tsx",import.meta.url),"utf8");

/** The rule the shell writes onto the document element, reproduced so the harness can apply it.
 * The assertion below pins the rule to the shell's own source. */
const documentDir=(language:"en"|"ar")=>language==="ar"?"rtl":"ltr";
/** What a reader who chose Arabic gets: the shell reads the language from the verified preference. */
const READER_LANGUAGE=shellPreferences({locale:"ar"}).language;

/** Properties that place a box toward one physical side. `html[dir=rtl]` cannot flip them, so a
 * tab that uses one is wrong in Arabic however right the document direction is. */
function physicalOnly(property:string,value:string):boolean{
 const p=property.trim().toLowerCase(),v=value.trim().toLowerCase();
 if(/^(margin|padding|border)-(left|right)(-width|-style|-color)?$/.test(p))return true;
 if(/^border-(top|bottom)-(left|right)-radius$/.test(p))return true;
 if(/^(left|right|inset-left|inset-right)$/.test(p))return true;
 if((p==="float"||p==="clear")&&v!=="none")return true;
 if(p==="text-align"&&(v==="left"||v==="right"))return true;
 if(p==="background-position"&&/(^|\s)(left|right)(\s|$)/.test(v))return true;
 return false;
}

function tabsOfHub(sections:readonly string[]):WorkspaceTab[]{
 return sections.flatMap(id=>{
  const tab=WORKSPACE_TABS.find(t=>t.id===id);
  return tab?[tab]:[];
 });
}

/** The hub tablist the shell shows for the hub that owns this tab, rendered in Arabic. */
function arabicTablist(tab:WorkspaceTab):string{
 const hub=hubForSection(tab.id);
 if(!hub)throw new Error("tab "+tab.id+" is registered in WORKSPACE_TABS but belongs to no workspace hub");
 return renderToStaticMarkup(h("html",{dir:documentDir(READER_LANGUAGE),lang:READER_LANGUAGE},
  h(SubTabPills,{
   items:tabsOfHub(hub.sections).map(section=>({id:section.id,label:section.labelAr})),
   activeId:tab.id,
   onChange:()=>undefined,
   ariaLabel:"أقسام "+hub.labelAr,
   panelId:PANEL_ID,
  })));
}

/** One pill's markup, from the button that carries its id to that button's closing tag. */
function pillFor(html:string,tabId:string):string{
 const at=html.indexOf('id="'+PANEL_ID+'-tab-'+tabId+'"');
 if(at<0)return"";
 const open=html.lastIndexOf("<button",at),close=html.indexOf("</button>",at);
 return open<0||close<0?"":html.slice(open,close);
}

function textOf(fragment:string):string{
 return fragment.replace(/<[^>]*>/g,"")
  .replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&amp;/g,"&")
  .trim();
}

describe("Arabic direction reaches the tabs",()=>{
 it("gives the document Arabic direction from the reader's language",()=>{
  expect(READER_LANGUAGE).toBe("ar");
  expect(documentDir(READER_LANGUAGE)).toBe("rtl");
  expect(shell).toMatch(/document\.documentElement\.dir\s*=\s*language\s*===\s*"ar"\s*\?\s*"rtl"\s*:\s*"ltr"/);
  expect(shell).toMatch(/document\.documentElement\.lang\s*=\s*language/);
 });
 it("keys the right-to-left overrides on that document direction",()=>{
  const css=readFileSync(new URL("../app/design-system.css",import.meta.url),"utf8");
  expect(css.match(/html\[dir=["']?rtl["']?\]/g)??[],"no html[dir=rtl] rule, so document direction would change nothing").not.toHaveLength(0);
 });
 it("registers fifty-six tabs, each of them inside a hub the shell can show",()=>{
  expect(WORKSPACE_TABS).toHaveLength(56);
  expect(WORKSPACE_TABS.filter(tab=>!hubForSection(tab.id)).map(tab=>tab.id)).toEqual([]);
 });
 it("names every hub in Arabic script",()=>{
  for(const hub of WORKSPACE_HUBS){
   expect(hub.labelAr,hub.id+" hub label is not Arabic").toMatch(ARABIC_SCRIPT);
   expect(hub.labelAr,hub.id+" hub label still has Latin letters").not.toMatch(LATIN_LETTER);
  }
 });
});

describe("Arabic render of every registered tab",()=>{
 for(const tab of WORKSPACE_TABS){
  it(`${tab.id} (${tab.maturity}) is right-to-left with an Arabic label`,()=>{
   const html=arabicTablist(tab);
   const openTag=(html.match(/^<html[^>]*>/)??[""])[0]!;
   expect(openTag,tab.id+": the document element is not Arabic right-to-left").toContain('dir="rtl"');
   expect(openTag).toContain('lang="ar"');
   expect(html.match(/ dir="/g)??[],tab.id+": something below the document element sets its own direction").toHaveLength(1);
   expect(html,tab.id+": an element hard-codes left-to-right").not.toContain('dir="ltr"');
   expect(html,tab.id+": the tablist lost its tablist role").toContain('role="tablist"');

   const label=tab.labelAr;
   expect(label,tab.id+": labelAr is empty").not.toBe("");
   expect(label.trim(),tab.id+": labelAr has surrounding whitespace").toBe(label);
   expect(label,tab.id+": labelAr has no Arabic script").toMatch(ARABIC_SCRIPT);
   expect(label,tab.id+": labelAr still contains Latin letters").not.toMatch(LATIN_LETTER);

   const pill=pillFor(html,tab.id);
   expect(pill,tab.id+": the tab is missing from its hub tablist").not.toBe("");
   expect(pill).toContain('role="tab"');
   expect(pill).toContain('aria-selected="true"');
   expect(textOf(pill),tab.id+": the pill does not read its Arabic label").toBe(label);

   for(const style of html.matchAll(/\bstyle="([^"]*)"/g)){
    for(const declaration of (style[1]??"").split(";")){
     const at=declaration.indexOf(":");
     if(at<0)continue;
     const property=declaration.slice(0,at),value=declaration.slice(at+1);
     expect(physicalOnly(property,value),tab.id+": physical-only style "+property.trim()+":"+value.trim()+" in an Arabic tree").toBe(false);
    }
   }
  });
 }
});
