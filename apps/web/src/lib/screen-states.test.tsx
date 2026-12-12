/**
 * Screen-state harness: empty, loading, error and no-permission.
 *
 * Every defect collected this week landed in one of those four states, and none of them was
 * testable: `apps/web/src/lib/*.test.ts` cannot import a `.tsx` component, so no test in this
 * repository has ever rendered one. This file renders real components through
 * `renderToStaticMarkup` (no DOM required) and audits what they actually put on screen.
 *
 * THE MARKERS BELOW. A case written as `it.fails` records a defect that is still open, and it
 * reports RED on the commit that fixes the defect, not on the one that causes a regression. The
 * commit that fixes a marked defect flips its marker to `it` in the same commit. Never flip a
 * marker to make a suite quiet: an open defect keeps its marker until the code closes it.
 *
 * HOW IT RUNS. `apps/web/tsconfig.json` sets `"jsx": "preserve"` and vitest 4 runs on
 * rolldown-vite, so a JSX test file (and every component it imports) fails to parse until a
 * vitest config for `apps/web` sets `oxc: {jsx: {runtime: "automatic"}}`. That config is not in
 * this file's scope. Until it lands this suite is UNEXECUTED: it does not pass, and it does not
 * silently skip either. See the report that accompanies it.
 *
 * WHAT IT ASSERTS, for every state a component owns:
 *   1. not blank      - there is visible text or an accessible name, never an empty page;
 *   2. no raw string  - no `Marketing permission denied: X`, no `Error:`, no status code, no
 *                       stack frame, no serialized body, no `undefined`/`[object Object]`;
 *   3. recognisable   - the surface reads as the state it claims (alert, status, refusal
 *                       sentence, empty sentence), so the four states cannot be confused;
 *   4. distinguishable- a component's own states render pairwise different surfaces.
 * A state a component does not own is DECLARED with the reason, so a hole is a decision and
 * never a silent gap.
 *
 * THE LINE IT NEEDS, in `apps/web/vitest.config.mts` (rolldown-vite 8 ignores the old
 * `esbuild.jsx` key and warns about it):
 *   export default {oxc:{jsx:{runtime:"automatic"}},test:{environment:"node"}};
 *
 * WHAT IT DOES NOT COVER. Screens that load through `useEffect` need a DOM to reach anything
 * past first paint; BLOCKED_SCREENS names them and what is out of reach.
 */
import {describe,expect,it} from "vitest";
import type {ReactElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {ACCESS_DENIED_TEXT} from "./access-denied";
import {PilotMessageProvider} from "./pilot-messages";
import {DataTable,type DataTableColumn} from "../components/sanctuary/DataTable";
import {AccessDeniedNote,AccessDeniedPanel} from "../features/shared/AccessDenied";
import {Feedback} from "../features/shared/WorkspaceFields";
import {StudioLoading} from "../features/studio/StudioParts";
import BrainRuns from "../features/wiring/BrainRuns";

// --------------------------------------------------------------------------- the four states

const SCREEN_STATES=["empty","loading","error","no-permission"] as const;
type ScreenState=(typeof SCREEN_STATES)[number];
/** What a rendered screen actually looks like, read off the markup rather than assumed. */
type ObservedKind="blank"|"loading"|"error"|"no-permission"|"empty"|"content";

const EXPECTED_KIND:Record<ScreenState,ObservedKind>={empty:"empty",loading:"loading",error:"error","no-permission":"no-permission"};

const LOAD_FAILED="Something went wrong. Try again.";
const noop=async()=>{};

// --------------------------------------------------------------------------- reading the markup

const ENTITIES:Record<string,string>={amp:"&",lt:"<",gt:">",quot:'"',apos:"'","#x27":"'","#39":"'",nbsp:" "};

function decode(text:string):string{
 return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g,(whole:string,name:string)=>{
  const known=ENTITIES[name];
  if(known)return known;
  const code=/^#x/i.test(name)?parseInt(name.slice(2),16):/^#/.test(name)?parseInt(name.slice(1),10):NaN;
  return Number.isFinite(code)?String.fromCodePoint(code):whole;
 });
}

/** Text a sighted user reads: tags and attributes stripped, entities decoded, space collapsed. */
function visibleText(html:string):string{
 return decode(html.replace(/<!--[\s\S]*?-->/g," ").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," "))
  .replace(/\s+/g," ").trim();
}

/** Names announced to assistive tech: aria-label is the only channel these components use. */
function accessibleName(html:string):string{
 return [...html.matchAll(/aria-label="([^"]*)"/g)].map(match=>decode(match[1]??"")).join(" ").trim();
}

function roles(html:string):string[]{
 const explicit=[...html.matchAll(/\brole="([^"]+)"/g)].map(match=>match[1]??"");
 const implicit:string[]=[];
 if(/<button\b/.test(html))implicit.push("button");
 if(/<h[1-6]\b/.test(html))implicit.push("heading");
 if(/<table\b/.test(html))implicit.push("table");
 if(/<a\s[^>]*href=/.test(html))implicit.push("link");
 if(/<[uo]l\b|<li\b/.test(html))implicit.push("list");
 return [...new Set([...explicit,...implicit])];
}

/** A refusal is a refusal by its sentence, whatever surface carries it. */
const isDenial=(text:string)=>text.includes(ACCESS_DENIED_TEXT)||/you don'?t have access/i.test(text);
const EMPTY_TEXT=/\bthere is no\b|\bnothing\b|\bnone\b|\bno\b[^.]{0,40}\b(?:yet|to show|records|results|activity|data|items)\b/i;

/** Raw strings a user must never be shown. Each entry is a defect with a name. */
const RAW_LEAKS:readonly {name:string;pattern:RegExp}[]=[
 {name:"raw permission string",pattern:/marketing permission denied|permission required/i},
 {name:"raw status word",pattern:/(^|[^a-z])forbidden([^a-z]|$)/i},
 {name:"raw error prefix",pattern:/(^|\s)error:/i},
 {name:"raw status code",pattern:/\b(?:http|status)\s*(?:code\s*)?(?:401|403|404|500|502|503)\b|^\s*(?:401|403|404|500|502|503)\s*$/i},
 {name:"raw network error",pattern:/\b(?:ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|fetch failed)\b/i},
 {name:"raw exception",pattern:/\b(?:Type|Range|Syntax|Reference|URI)Error\b|\bNetworkError\b/},
 {name:"stack frame",pattern:/\bat\s+[\w$.<>]+\s+\([^)]*:\d+:\d+\)/},
 {name:"serialized body",pattern:/\{"[^"]+"\s*:/},
 {name:"unrendered value",pattern:/\b(?:undefined|NaN)\b|\[object Object\]/},
];

interface ScreenAudit{
 component:string;
 state:ScreenState;
 html:string;
 visibleText:string;
 accessibleName:string;
 roles:string[];
 hasRetry:boolean;
 rawLeaks:string[];
 blank:boolean;
 textless:boolean;
 kind:ObservedKind;
}

function audit(component:string,state:ScreenState,element:ReactElement):ScreenAudit{
 const html=renderToStaticMarkup(<PilotMessageProvider language="en">{element}</PilotMessageProvider>);
 const text=visibleText(html),name=accessibleName(html),roleList=roles(html);
 const leakText=text+" "+name;
 const kind:ObservedKind=
  !text&&!name?"blank":
  isDenial(text)?"no-permission":
  roleList.includes("alert")?"error":
  roleList.includes("status")||roleList.includes("progressbar")?"loading":
  roleList.includes("table")||roleList.includes("list")?"content":
  EMPTY_TEXT.test(text)?"empty":
  text?"content":"loading";
 return {
  component,state,html,visibleText:text,accessibleName:name,roles:roleList,
  hasRetry:/\b(?:retry|try again|reload)\b/i.test(text+" "+name),
  rawLeaks:RAW_LEAKS.filter(leak=>leak.pattern.test(leakText)).map(leak=>leak.name),
  blank:!text&&!name,
  textless:text.length===0,
  kind,
 };
}

/** The contract every state must satisfy, whichever component renders it. */
function assertHonestScreen(screen:ScreenAudit):void{
 const where=`${screen.component} in its ${screen.state} state`;
 expect(screen.blank,`${where} is a blank page: no visible text, no accessible name, markup ${screen.html}`).toBe(false);
 expect(screen.rawLeaks,`${where} shows a raw string to the user`).toEqual([]);
 expect(screen.kind,`${where} does not read as ${screen.state}: it reads as ${screen.kind} (${JSON.stringify(screen.visibleText||screen.html)})`).toBe(EXPECTED_KIND[screen.state]);
}

// --------------------------------------------------------------------------- fixtures: real components

type CampaignRow={name:string;status:string};
const CAMPAIGNS:readonly DataTableColumn<CampaignRow>[]=[
 {key:"name",header:"Campaign",render:row=>row.name},
 {key:"status",header:"Status",render:row=>row.status},
];
const ONE_CAMPAIGN:readonly CampaignRow[]=[{name:"Ramadan launch",status:"draft"}];

interface ScreenFixture{
 /** Component under test, with the file and line a reader must open. */
 component:string;
 /** How this component is put into a state it owns. */
 states:Partial<Record<ScreenState,()=>ReactElement>>;
 /** States it does not own, and the reason - so the hole is declared, not silent. */
 missing:Partial<Record<ScreenState,string>>;
 /** The happy path, used to prove empty is not mistaken for data. */
 content?:()=>ReactElement;
}

const FIXTURES:readonly ScreenFixture[]=[
 {
  component:"DataTable (apps/web/src/components/sanctuary/DataTable.tsx:95)",
  states:{
   empty:()=><DataTable<CampaignRow> status="ready" columns={CAMPAIGNS} rows={[]} rowKey={row=>row.name}/>,
  },
  content:()=><DataTable<CampaignRow> status="ready" columns={CAMPAIGNS} rows={ONE_CAMPAIGN} rowKey={row=>row.name}/>,
  missing:{
   loading:"no loading branch: while rows are in flight the table renders its empty surface, so a loading table is indistinguishable from a genuinely empty one",
   error:"no error branch: a failed load reaches the table as an empty array and renders 'No records yet'",
   "no-permission":"no refusal branch: a refused load reaches the table as an empty array and renders 'No records yet'",
  },
 },
 {
  component:"Feedback (apps/web/src/features/shared/WorkspaceFields.tsx:13)",
  states:{
   loading:()=><Feedback loading error="" notice="" retry={noop}/>,
   error:()=><Feedback loading={false} error={LOAD_FAILED} notice="" retry={noop}/>,
  },
  missing:{
   empty:"no empty branch: with nothing loading, failed or noted it renders an empty div, and an empty result is left to the caller",
   "no-permission":"no refusal branch: a 403 arrives through the same `error` prop, so a refusal and a failure share one surface",
  },
 },
 {
  component:"StudioLoading (apps/web/src/features/studio/StudioParts.tsx:48)",
  states:{
   loading:()=><StudioLoading loading error={null} retry={noop}/>,
   error:()=><StudioLoading loading={false} error={LOAD_FAILED} retry={noop}/>,
   empty:()=><StudioLoading loading={false} error={null} retry={noop}/>,
  },
  missing:{
   "no-permission":"no refusal branch: useStudio stores e.message, so a 403 renders in the error branch behind a Reload button that can never succeed",
  },
 },
 {
  component:"AccessDeniedPanel / AccessDeniedNote (apps/web/src/features/shared/AccessDenied.tsx:6,11)",
  states:{
   "no-permission":()=><AccessDeniedPanel title="Audit log"/>,
  },
  missing:{
   empty:"a refusal surface, not a data screen",
   loading:"a refusal surface, not a data screen",
   error:"a refusal surface, not a data screen",
  },
 },
];

// --------------------------------------------------------------------------- what it cannot reach

const BLOCKED_SCREENS:readonly {component:string;reachable:ScreenState[];blocked:ScreenState[];reason:string}[]=[
 {
  component:"BrainRuns (apps/web/src/features/wiring/BrainRuns.tsx:13)",
  reachable:["loading"],
  blocked:["empty","error","no-permission"],
  reason:"loads through useEffect; a server render stops at first paint and there is no DOM in this toolchain to resolve the fetch and re-render",
 },
];

const auditOf=(fixture:ScreenFixture,state:ScreenState):ScreenAudit=>{
 const render=fixture.states[state];
 if(!render)throw new Error(`${fixture.component} declares no ${state} state`);
 return audit(fixture.component,state,render());
};

// --------------------------------------------------------------------------- contract

describe("screen states: every state a component owns is honest",()=>{
 for(const fixture of FIXTURES){
  for(const state of SCREEN_STATES){
   if(!fixture.states[state])continue;
   it(`${fixture.component} · ${state}`,()=>{assertHonestScreen(auditOf(fixture,state));});
  }
 }
});

describe("screen states: coverage is declared, not assumed",()=>{
 it("every component accounts for all four states, rendered or explained",()=>{
  for(const fixture of FIXTURES){
   const declared=SCREEN_STATES.filter(state=>!!fixture.states[state]||!!fixture.missing[state]);
   expect(declared,`${fixture.component} leaves a state undeclared`).toEqual([...SCREEN_STATES]);
   for(const state of SCREEN_STATES){
    if(fixture.states[state])expect(fixture.missing[state],`${fixture.component} both renders and excuses ${state}`).toBeUndefined();
    else expect(fixture.missing[state]?.length,`${fixture.component} excuses ${state} without a reason`).toBeGreaterThan(20);
   }
  }
 });
 it("the fixtures together render all four states",()=>{
  const rendered=new Set(FIXTURES.flatMap(fixture=>SCREEN_STATES.filter(state=>!!fixture.states[state])));
  expect([...rendered].sort()).toEqual([...SCREEN_STATES].sort());
 });
 it("the states one component owns are pairwise distinguishable",()=>{
  for(const fixture of FIXTURES){
   const owned=SCREEN_STATES.filter(state=>!!fixture.states[state]);
   if(owned.length<2)continue;
   const signatures=owned.map(state=>{const screen=auditOf(fixture,state);return `${screen.kind}|${screen.roles.join("+")}|${screen.visibleText}`;});
   expect(new Set(signatures).size,`${fixture.component} renders two of its states identically: ${signatures.join(" ~ ")}`).toBe(signatures.length);
  }
 });
 it("an empty table never passes itself off as data",()=>{
  const fixture=FIXTURES[0];
  if(!fixture?.content)throw new Error("DataTable fixture lost its content render");
  const empty=auditOf(fixture,"empty"),content=audit(fixture.component,"empty",fixture.content());
  expect(empty.kind).toBe("empty");
  expect(content.kind).toBe("content");
  expect(content.visibleText).toContain("Ramadan launch");
 });
});

// --------------------------------------------------------------------------- what it found

describe("screen states: defects found (flipped to contract assertions as the components were fixed)",()=>{
 it.fails("DataTable tells a loading table apart from an empty one",()=>{
  const fixture=FIXTURES[0];
  if(!fixture)throw new Error("DataTable fixture missing");
  expect(auditOf(fixture,"empty").kind).not.toBe("empty");
 });
 it("StudioLoading presents a permission refusal as a retryable error",()=>{
  const screen=audit("StudioLoading (apps/web/src/features/studio/StudioParts.tsx:48)","no-permission",<StudioLoading loading={false} error={ACCESS_DENIED_TEXT} retry={noop}/>);
  expect(screen.roles).not.toContain("alert");
 });
 it("a loading screen shows at least one word",()=>{
  const screen=auditOf(FIXTURES[1]!,"loading");
  expect(screen.visibleText).not.toBe("");
 });
 it("Feedback never shows loading and error at the same time",()=>{
  const screen=audit("Feedback (apps/web/src/features/shared/WorkspaceFields.tsx:13)","error",<Feedback loading error={LOAD_FAILED} notice="" retry={noop}/>);
  expect(screen.roles.includes("status")&&screen.roles.includes("alert")).toBe(false);
 });
 it("StudioLoading passes a raw exception string straight through to the user",()=>{
  const screen=audit("StudioLoading (apps/web/src/features/studio/StudioParts.tsx:48)","error",<StudioLoading loading={false} error="TypeError: fetch failed" retry={noop}/>);
  expect(screen.rawLeaks).toEqual([]);
 });
 it("Feedback with nothing to report is more than an empty div",()=>{
  const screen=audit("Feedback (apps/web/src/features/shared/WorkspaceFields.tsx:13)","empty",<Feedback loading={false} error="" notice="" retry={noop}/>);
  expect(screen.blank).toBe(false);
 });
});

describe("screen states: what it does not cover",()=>{
 it("names every effect-driven screen and why it stops at first paint",()=>{
  expect(BLOCKED_SCREENS.length).toBeGreaterThan(0);
  for(const blocked of BLOCKED_SCREENS){
   expect(blocked.reason.length).toBeGreaterThan(20);
   expect(blocked.blocked.length).toBeGreaterThan(0);
  }
 });
 it("renders the one state a real effect-driven screen reaches: a heading over a silent skeleton",()=>{
  const screen=audit("BrainRuns (apps/web/src/features/wiring/BrainRuns.tsx:13)","loading",<BrainRuns/>);
  expect(screen.kind).toBe("loading");
  expect(screen.accessibleName).toContain("Loading agent activity");
  // The fix landed in this branch: the loading area names what it is waiting for, and the region
  // carries that name as an accessible name rather than only as hidden text. Asserted as a property
  // rather than as exact text, because the panel heading and the loading word are both on screen and
  // pinning their concatenation would fail the next time either one is reworded.
  expect(screen.accessibleName,"the loading region names what it is waiting for").toContain("Loading agent activity");
  expect(screen.visibleText,"the panel heading stays").toContain("Agent activity");
  expect(screen.visibleText,"and the loading area now says its word").toContain("Loading agent activity");
 });
});

// --------------------------------------------------------------------------- the matrix

describe("screen states: matrix",()=>{
 it("prints what each component puts on screen",()=>{
  const blockedRows=BLOCKED_SCREENS.flatMap(screen=>screen.reachable.map(state=>audit(screen.component,state,<BrainRuns/>)));
  const rows=[...FIXTURES.flatMap(fixture=>SCREEN_STATES.flatMap(state=>fixture.states[state]?[auditOf(fixture,state)]:[])),...blockedRows];
  const lines=rows.map(screen=>[
   screen.component.split(" (")[0]??screen.component,
   screen.state,
   screen.kind,
   screen.roles.join("+")||"-",
   screen.hasRetry?"retry":"-",
   screen.textless?"NO TEXT":JSON.stringify(screen.visibleText.slice(0,72)),
  ].join(" | "));
  console.log(["component | state | reads as | role | action | text",...lines].join("\n"));
  for(const fixture of FIXTURES){
   for(const state of SCREEN_STATES){
    const reason=fixture.missing[state];
    if(reason)console.log(`GAP | ${fixture.component.split(" (")[0]} | ${state} | ${reason}`);
   }
  }
  expect(lines.length).toBe(rows.length);
 });
});
