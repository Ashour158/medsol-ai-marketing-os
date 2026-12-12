import {describe,expect,it} from "vitest";
import {TARGET_STUDIOS} from "./blueprint-v2.js";
import {WORKSPACE_TABS} from "./workspace-tabs.js";
import {
 STUDIO_BY_TAB,STUDIO_DEFINITIONS,STUDIO_MATURITY_ORDER,STUDIO_REGISTRY,assertStudioRegistryComplete,
 maturityOfTabs,studioForTab,studioRegistryProblemList,studioRegistryProblems,tabsForStudio,
} from "./studio-registry.js";

const noProblems={unowned:[],duplicated:[],unknownTabs:[],emptyStudios:[],missingStudios:[],unknownStudios:[]};

describe("studio registry",()=>{
 it("registers the thirteen blueprint studios in blueprint order, with bilingual labels",()=>{
  expect(STUDIO_REGISTRY).toHaveLength(13);
  expect(STUDIO_REGISTRY.map(studio=>studio.id)).toEqual(TARGET_STUDIOS.map(studio=>studio.id));
  for(const studio of STUDIO_REGISTRY){
   const blueprint=TARGET_STUDIOS.find(target=>target.id===studio.id);
   expect(studio.label,studio.id).toBe(blueprint?.name);
   expect(studio.labelAr,studio.id).toMatch(/[\u0600-\u06FF]/);
   expect(studio.tabs.length,studio.id).toBeGreaterThan(0);
  }
 });

 it("gives every registered tab exactly one studio home",()=>{
  expect(studioRegistryProblemList()).toEqual(noProblems);
  expect(studioRegistryProblems()).toEqual([]);
  expect(()=>assertStudioRegistryComplete()).not.toThrow();
  expect([...STUDIO_BY_TAB.keys()].sort()).toEqual(WORKSPACE_TABS.map(tab=>tab.id).sort());
  expect(STUDIO_BY_TAB.size).toBe(WORKSPACE_TABS.length);
  for(const tab of WORKSPACE_TABS)expect(studioForTab(tab.id)?.id,tab.id).toBeTruthy();
 });

 it("reads each studio's maturity from its tabs instead of restating it",()=>{
  for(const studio of STUDIO_REGISTRY){
   expect(studio.maturity,studio.id).toBe(maturityOfTabs(studio.tabs));
   const ranks=studio.tabs.map(id=>STUDIO_MATURITY_ORDER.indexOf(WORKSPACE_TABS.find(tab=>tab.id===id)!.maturity));
   expect(STUDIO_MATURITY_ORDER.indexOf(studio.maturity),studio.id).toBe(Math.min(...ranks));
  }
  // The studio that owns the synthetic email surface cannot be more mature than that surface.
  expect(studioForTab("email")?.maturity).toBe("SIMULATION");
  expect(studioForTab("knowledge")?.maturity).toBe("LIVE");
 });

 it("looks up the owning studio for a tab and the tabs for a studio",()=>{
  expect(studioForTab("email")?.id).toBe("S06");
  expect(studioForTab("no-such-tab")).toBeUndefined();
  expect(tabsForStudio("S03").map(tab=>tab.id)).toEqual(STUDIO_REGISTRY.find(studio=>studio.id==="S03")?.tabs);
  expect(tabsForStudio("S03").every(tab=>tab.path.startsWith("/app/"))).toBe(true);
  expect(tabsForStudio("S99" as never)).toEqual([]);
 });

 it("fails on a tab that no studio owns",()=>{
  const orphaned=STUDIO_DEFINITIONS.map(def=>def.id==="S06"?{...def,tabs:[]}:def);
  expect(studioRegistryProblemList(orphaned).unowned).toEqual(["email"]);
  expect(studioRegistryProblemList(orphaned).emptyStudios).toEqual(["S06"]);
  expect(()=>assertStudioRegistryComplete(orphaned)).toThrow(/unowned tab: email/);
 });

 it("fails on a tab that two studios own",()=>{
  const twice=STUDIO_DEFINITIONS.map(def=>def.id==="S06"?{...def,tabs:["email","knowledge"]}:def);
  expect(studioRegistryProblemList(twice).duplicated).toEqual(["knowledge:S06+S11"]);
  expect(()=>assertStudioRegistryComplete(twice)).toThrow(/tab owned twice: knowledge/);
 });

 it("fails on an unknown tab id, an empty studio and a studio the blueprint does not name",()=>{
  const broken=[
   ...STUDIO_DEFINITIONS.filter(def=>def.id!=="S13"),
   {id:"S13" as const,label:"Operations & Reliability",labelAr:"العمليات والموثوقية",tabs:["no-such-tab"]},
   {id:"S14" as never,label:"Invented",labelAr:"مُختلق",tabs:["operations"]},
  ];
  const problems=studioRegistryProblemList(broken);
  expect(problems.unknownTabs).toEqual(["S13:no-such-tab"]);
  expect(problems.emptyStudios).toEqual(["S13"]);
  expect(problems.unknownStudios).toEqual(["S14"]);
  expect(problems.unowned).toEqual(["quality","acceptance"]);
 });
});
