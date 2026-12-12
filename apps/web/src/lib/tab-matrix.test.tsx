// @vitest-environment jsdom
/**
 * Tab matrix — every workspace tab the registry declares, rendered for real.
 *
 * WORKSPACE_TABS is the one list of product workspaces. Each row carries the permission it needs,
 * its Arabic label and its maturity, and the shell decides what to show from those rows. This file
 * turns that list into a table of checks so a tab can never quietly lose its screen:
 *
 *  - granted: with the tab's permission held and a layout that enables every tab, the shell's own
 *    content switch (TabContent) renders that tab's feature — never the `Unavailable.` fall-through,
 *    which is the dead end a user sees when a registry row has no screen behind it;
 *  - refused: with that permission withheld, the real shell renders a refusal card (`role="alert"`)
 *    that names the tab and the exact permission in a `<code>` element, and mounts no feature at all.
 *
 * The rows come from the registry, so adding a tab adds its checks; nothing here lists tab ids by hand.
 *
 * TOOLCHAIN: this file has never run in the repo. @medsol/web has no jsdom and no vitest config, and
 * its tsconfig sets `jsx: "preserve"`, which vitest cannot execute. It needs `jsdom` in
 * apps/web/devDependencies and a vitest config that keeps the docblock above and transforms JSX
 * (esbuild `jsx: "automatic"`). The command that will run it once that lands is in the PR note.
 */
import {act,type ReactNode} from "react";
import {createRoot,type Root} from "react-dom/client";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {
 WORKSPACE_TABS,visibleTabs,type PermissionId,type TabLayout,type WorkspaceTab,
} from "@medsol/contracts";
import WorkspaceShell from "../app/app/workspace-shell";
import TabContent from "../app/app/tab-content";
import {FEATURE_TABS} from "../app/app/feature-tabs";
import {ConfirmDialogProvider} from "../features/shared/ConfirmDialog";
import {hubForSection} from "./workspace-hubs";
import {buildSession,tabAccess,type Me} from "./workspace-shell";

// The shell's only two Next.js touch points on this path: HubSections navigates, CampaignPhase links.
vi.mock("next/navigation",()=>({
 useRouter:()=>({push:vi.fn(),replace:vi.fn(),prefetch:vi.fn(),back:vi.fn(),refresh:vi.fn()}),
 usePathname:()=>"/app/home",
 useSearchParams:()=>new URLSearchParams(),
}));
vi.mock("next/link",()=>({
 default:({href,children}:{href:string;children?:ReactNode})=><a href={href}>{children}</a>,
}));

const TAB_ROWS=[...WORKSPACE_TABS];

const ME:Me={userId:"user-tab-matrix",organizationId:"org-tab-matrix",email:"owner@example.com",role:"ADMIN"};

/** Every permission any tab requires, taken from the registry so a new tab widens the set by itself. */
const ALL_PERMISSIONS=[...new Set(WORKSPACE_TABS.map(tab=>tab.requiredPermission))];

/** An organization layout that enables all tabs, including the ones that ship disabled (acceptance). */
const EVERY_TAB_ENABLED:TabLayout={
 version:1,
 entries:WORKSPACE_TABS.map(tab=>({tabId:tab.id,enabled:true,order:tab.defaultOrder})),
};

const FULL_SESSION=buildSession(ME,{
 userId:ME.userId,organizationId:ME.organizationId,permissions:[...ALL_PERMISSIONS],
});

/** Features render inside the app root layout (apps/web/src/app/layout.tsx), which owns this provider. */
const withAppLayout=(node:ReactNode)=>renderToStaticMarkup(<ConfirmDialogProvider>{node}</ConfirmDialogProvider>);

/** The dead end TabContent falls through to when a registry row has no screen behind it. */
const fallThroughMarkup=(tab:WorkspaceTab)=>
 renderToStaticMarkup(<section className="ui-card"><h2>{tab.label}</h2><p className="ui-empty">Unavailable.</p></section>);

describe("workspace tab registry",()=>{
 it("is the 56-tab launch list, and every row carries the fields the shell renders from",()=>{
  expect(WORKSPACE_TABS).toHaveLength(56);
  for(const tab of TAB_ROWS){
   expect(tab.requiredPermission,tab.id).toMatch(/^[a-z]+:[a-z]+$/);
   expect(tab.label.trim().length,tab.id).toBeGreaterThan(0);
   expect(tab.labelAr.trim().length,tab.id).toBeGreaterThan(0);
   expect(tab.labelAr,tab.id).toMatch(/[\u0600-\u06FF]/);
   expect(["LIVE","BETA","SIMULATION","INTERNAL"],tab.id).toContain(tab.maturity);
   expect(tab.path,tab.id).toBe("/app/"+tab.id);
  }
 });
});

describe.each(TAB_ROWS)("granted · $id · $requiredPermission",(tab)=>{
 it("renders this tab's own feature, not the dead end",()=>{
  expect(tabAccess(tab.id,FULL_SESSION,EVERY_TAB_ENABLED).state,tab.id).toBe("OK");
  const visible=visibleTabs(FULL_SESSION.permissions,EVERY_TAB_ENABLED).find(candidate=>candidate.id===tab.id);
  if(!visible)throw new Error(`${tab.id} is not visible with ${tab.requiredPermission} granted`);

  const markup=withAppLayout(
   <TabContent tab={visible} session={FULL_SESSION} layout={EVERY_TAB_ENABLED} layoutVersion={1} onLayoutSaved={()=>{}}/>,
  );

  expect(markup.trim().length,`${tab.id} rendered nothing`).toBeGreaterThan(0);
  expect(markup,`${tab.id} fell through to the "Unavailable." dead end`).not.toBe(fallThroughMarkup(tab));

  const Feature=FEATURE_TABS[tab.id];
  if(Feature){
   // Proves the switch actually dispatched to this tab's feature rather than to some other screen.
   expect(markup,`${tab.id} did not render its registered feature`)
    .toBe(withAppLayout(<Feature session={FULL_SESSION}/>));
  }
 });
});

// ── Refused: the real shell, mounted, with the tab's permission withheld ──
type StubResponse={ok:boolean;status:number;headers:{get:(name:string)=>string|null};json:()=>Promise<unknown>;text:()=>Promise<string>};
function jsonResponse(body:unknown,status=200):StubResponse{
 const text=JSON.stringify(body);
 return{ok:status>=200&&status<300,status,headers:{get:()=>null},json:async()=>JSON.parse(text),text:async()=>text};
}
function stubShellFetch(permissions:readonly PermissionId[]){
 const calls:string[]=[];
 const stub=vi.fn(async(input:RequestInfo|URL)=>{
  const url=typeof input==="string"?input:input instanceof URL?input.href:String(input);
  calls.push(url);
  if(url.endsWith("/api/marketing/me"))return jsonResponse(ME);
  if(url.endsWith("/api/marketing/me/permissions")){
   return jsonResponse({userId:ME.userId,organizationId:ME.organizationId,permissions:[...permissions]});
  }
  if(url.endsWith("/api/marketing/workspace/preferences")){
   return jsonResponse({locale:"en",helpEnabled:true,usageEnabled:false});
  }
  if(url.endsWith("/api/marketing/workspace/layout")){
   return jsonResponse({organizationId:ME.organizationId,grantsPermissions:false,version:1,layout:EVERY_TAB_ENABLED});
  }
  if(url.endsWith("/api/marketing/notifications/unread-count")){
   return jsonResponse({organizationId:ME.organizationId,unreadCount:0});
  }
  return jsonResponse({message:"not stubbed"},404);
 });
 vi.stubGlobal("fetch",stub);
 return calls;
}

let container:HTMLDivElement|null=null;
let root:Root|null=null;

beforeEach(()=>{
 (globalThis as {IS_REACT_ACT_ENVIRONMENT?:boolean}).IS_REACT_ACT_ENVIRONMENT=true;
 container=document.createElement("div");
 document.body.appendChild(container);
 vi.stubGlobal("matchMedia",()=>({matches:false,media:"",onchange:null,
  addListener:vi.fn(),removeListener:vi.fn(),addEventListener:vi.fn(),removeEventListener:vi.fn(),dispatchEvent:vi.fn()}));
});

afterEach(async()=>{
 if(root){const mounted=root;root=null;await act(async()=>{mounted.unmount();});}
 vi.unstubAllGlobals();
 document.body.innerHTML="";
 container=null;
});

async function mountShell(section:string){
 const hub=hubForSection(section);
 if(!hub)throw new Error("no hub owns section "+section);
 const host=container!;
 root=createRoot(host);
 await act(async()=>{root!.render(<WorkspaceShell hub={hub} section={section}/>);});
 for(let attempt=0;attempt<200;attempt++){
  if(host.querySelector("#workspace-content"))return host;
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,5));});
 }
 throw new Error("the shell never reached a resolved session for "+section);
}

describe.each(TAB_ROWS)("refused · $id · $requiredPermission",(tab)=>{
 it("shows a refusal card that names the tab and the exact permission, and mounts no feature",async()=>{
  const permissions=ALL_PERMISSIONS.filter(permission=>permission!==tab.requiredPermission);
  const calls=stubShellFetch(permissions);
  const host=await mountShell(tab.id);
  const content=host.querySelector("#workspace-content");
  if(!content)throw new Error(`${tab.id}: the shell rendered no content area`);

  // The refusal must come from the server's permission answer, not from a guessed role template.
  expect(calls).toContain("/api/marketing/me/permissions");

  const card=content.querySelector('section[role="alert"]');
  if(!card){
   throw new Error(`${tab.id}: the shell showed no refusal card for a withheld ${tab.requiredPermission} — that is the dead-end refusal screen`);
  }
  expect(card.textContent).toContain("You don't have access to this workspace.");
  expect(card.textContent).toContain("Requires");
  expect(card.querySelector("h2")?.textContent,`${tab.id}: the refusal card does not name the tab`).toBe(tab.label);
  expect(card.querySelector("code")?.textContent,`${tab.id}: the refusal card does not name ${tab.requiredPermission}`)
   .toBe(tab.requiredPermission);
  // A refused tab must not render its feature behind the card.
  expect(content.querySelector('[role="tabpanel"]'),`${tab.id}: a feature mounted under a refused tab`).toBeNull();
 });
});
