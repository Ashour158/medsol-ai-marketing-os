/**
 * Render proofs for the shared screen states (DataTable, Feedback).
 *
 * Run: pnpm --filter @medsol/web exec vitest run --config vitest.screen-states.config.mts
 *
 * The plain `vitest run` cannot import a .tsx module here: apps/web/tsconfig.json sets jsx:"preserve", so JSX is
 * left untransformed. The config beside this file turns the automatic JSX runtime on for these checks only.
 * Each case below is the defect it pins: put the defect back and the case goes red.
 */
import {describe,expect,it} from "vitest";
import {readdirSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {DataTable,type DataTableColumn} from "../../components/sanctuary/DataTable";
import {Feedback} from "./WorkspaceFields";
import {StudioLoading} from "../studio/StudioParts";
import {LoadingState} from "../../components/sanctuary/FeedbackStates";
import {LoadingList} from "./WorkspaceFields";
import {ACCESS_DENIED_TEXT,ApiError} from "../../lib/access-denied";
import {PilotMessageProvider} from "../../lib/pilot-messages";

type Row={id:string;name:string};
const columns:readonly DataTableColumn<Row>[]=[{key:"name",header:"Name",render:r=>r.name}];
const rows:readonly Row[]=[{id:"1",name:"Alpha"}];
const rowKey=(row:Row)=>row.id;
const table=(props:Record<string,unknown>)=>renderToStaticMarkup(createElement(DataTable<Row> as never,{columns,rowKey,...props} as never));
const studio=(props:Record<string,unknown>)=>renderToStaticMarkup(createElement(StudioLoading as never,{loading:false,error:null,retry:async()=>{},...props} as never));
const feedback=(props:Record<string,unknown>)=>renderToStaticMarkup(createElement(Feedback as never,{loading:false,error:"",notice:"",retry:async()=>{},...props} as never));

describe("DataTable",()=>{
 it("a failed load is an error, not an absence of records",()=>{
  const html=table({status:"failed",error:new TypeError("fetch failed")});
  expect(html).toContain("Something went wrong");
  expect(html).not.toContain("No records yet");
  expect(html).not.toContain("fetch failed");
 });
 it("an ApiError keeps the message the API wrote",()=>{
  const html=table({status:"failed",error:new ApiError("Maker cannot approve their own submission",409)});
  expect(html).toContain("Maker cannot approve their own submission");
  expect(html).not.toContain("No records yet");
 });
 it("a refusal is a refusal, with no reload that cannot succeed",()=>{
  const html=table({status:"refused"});
  expect(html).toContain("have access to this information. Ask your organization administrator");
  expect(html).not.toContain("Reload");
  expect(html).not.toContain("No records yet");
 });
 it("a loading table is a loading table",()=>{
  const html=table({status:"loading"});
  expect(html).toContain("sanc-skeleton-table");
  expect(html).toContain('role="status"');
  expect(html).not.toContain("No records yet");
 });
 it("an empty result is the only state that says there are no records",()=>{
  expect(table({status:"ready",rows:[]})).toContain("No records yet");
 });
 it("a ready table still renders its rows",()=>{
  const html=table({status:"ready",rows});
  expect(html).toContain("Alpha");
  expect(html).not.toContain("No records yet");
 });
 it("a caller that does not state the fetch cannot compile",()=>{
  // @ts-expect-error status is required: an unstated state is how a failed load became "No records yet"
  const props:Parameters<typeof DataTable<Row>>[0]={columns,rowKey,rows};
  expect(props).toBeTruthy();
 });
});

describe("Feedback",()=>{
 it("never paints a skeleton over an alert",()=>{
  const html=feedback({loading:true,error:"Maker cannot approve their own submission"});
  expect(html).toContain("ui-feedback-error");
  expect(html).toContain("Maker cannot approve their own submission");
  expect(html).not.toContain("ui-skeleton-list");
 });
 it("shows the skeleton when loading is all there is",()=>{
  const html=feedback({loading:true});
  expect(html).toContain("ui-skeleton-list");
  expect(html).not.toContain("ui-feedback-error");
 });
 it("says something honest when there is nothing to report",()=>{
  const html=feedback({});
  expect(html).toContain("Nothing here");
  expect(html).not.toContain("ui-skeleton-list");
 });
 it("keeps a notice a notice",()=>{
  const html=feedback({notice:"Draft saved"});
  expect(html).toContain("Draft saved");
  expect(html).not.toContain("ui-skeleton-list");
  expect(html).not.toContain("ui-feedback-error");
 });
 it("takes the caller's empty sentence when one is given",()=>{
  expect(feedback({emptyText:"No archives yet."})).toContain("No archives yet.");
 });
});

describe("StudioLoading",()=>{
 it("a permission refusal is the access panel, not an alert behind a reload that cannot succeed",()=>{
  const html=studio({error:new ApiError("Marketing permission denied: workflow:view",403)});
  expect(html).toContain("have access to this information. Ask your organization administrator");
  expect(html).not.toContain("Reload");
  expect(html).not.toContain("ui-feedback-error");
 });
 it("a refusal that reaches the surface as the standard sentence is still a refusal",()=>{
  const html=studio({error:ACCESS_DENIED_TEXT});
  expect(html).not.toContain("Reload");
  expect(html).not.toContain("ui-feedback-error");
 });
 it("never prints an exception that is not an ApiError",()=>{
  const html=studio({error:new TypeError("fetch failed")});
  expect(html).toContain("Something went wrong");
  expect(html).not.toContain("fetch failed");
  expect(html).not.toContain("TypeError");
  expect(html).toContain("ui-feedback-error");
 });
 it("keeps the message an ApiError carries",()=>{
  expect(studio({error:new ApiError("Blueprint revision 4 is superseded",409)})).toContain("Blueprint revision 4 is superseded");
 });
 it("shows the skeleton only while loading",()=>{
  const html=studio({loading:true});
  expect(html).toContain("ui-skeleton-list");
  expect(html).not.toContain("ui-feedback-error");
 });
 it("says so when there is no workspace data and no failure",()=>{
  expect(studio({})).toContain("There is no workspace data to show.");
 });
});

/** The words a reader without the stylesheet sees: the markup with every tag removed. Attributes are not text. */
const textOf=(html:string)=>html.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();

describe("loading surfaces carry words, not just a label",()=>{
 it("LoadingState states its label as text in the markup",()=>{
  const html=renderToStaticMarkup(createElement(LoadingState,{}));
  expect(textOf(html)).toContain("Loading\u2026");
  expect(html).not.toContain("aria-label");
 });
 it("LoadingState keeps its bars decorative and its words real",()=>{
  const html=renderToStaticMarkup(createElement(LoadingState,{count:3,variant:"table"}));
  expect(html).toContain('role="status"');
  expect(html).toContain('class="sr-only"');
  expect(html.match(/aria-hidden="true"/g)?.length).toBe(3);
  expect(html).not.toContain("aria-label");
 });
 it("LoadingList states its label as text in the markup",()=>{
  const html=renderToStaticMarkup(createElement(LoadingList,{label:"Loading Studio"}));
  expect(textOf(html)).toContain("Loading Studio");
  expect(html).not.toContain("aria-label");
 });
 it("LoadingList has a default sentence of its own",()=>{
  expect(textOf(renderToStaticMarkup(createElement(LoadingList,{})))).toContain("Loading workspace");
 });
});

/** Render the same element inside the Arabic pilot provider, the way an Arabic page does. */
const arabic=(el:unknown)=>renderToStaticMarkup(createElement(PilotMessageProvider as never,{language:"ar"},el as never));

describe("a refusal is not the failed surface with different words",()=>{
 it("Feedback: refused is a calm note, failed is an alert with a retry",()=>{
  const refused=feedback({error:"Marketing permission denied: workflow:view"});
  const failed=feedback({error:"Maker cannot approve their own submission"});
  expect(refused).toContain('role="status"');
  expect(refused).toContain("sanc-refused");
  expect(refused).not.toContain('role="alert"');
  expect(refused).not.toContain("ui-feedback-error");
  expect(refused).not.toContain("Reload");
  expect(failed).toContain('role="alert"');
  expect(failed).toContain("ui-feedback-error");
  expect(failed).toContain("Reload");
  expect(refused).not.toBe(failed);
 });
 it("DataTable: refused is a calm note, failed is an error banner",()=>{
  const refused=table({status:"refused"});
  const failed=table({status:"failed",error:new ApiError("Maker cannot approve their own submission",409),onRetry:()=>{}});
  expect(refused).toContain('role="status"');
  expect(refused).not.toContain('role="alert"');
  expect(refused).not.toContain("Try again");
  expect(failed).toContain('role="alert"');
  expect(failed).toContain("sanc-error-banner");
  expect(refused).not.toBe(failed);
 });
 it("DataTable: a refusal that arrives as a failed load is still a refusal",()=>{
  const html=table({status:"failed",error:new ApiError("Marketing permission denied: growth:view",403)});
  expect(html).toContain('role="status"');
  expect(html).not.toContain('role="alert"');
  expect(html).not.toContain("Try again");
  expect(textOf(html)).toContain("have access to this information");
 });
 it("a refusal and an empty result are not the same surface, even with the same subject",()=>{
  const refused=table({status:"refused"});
  const empty=table({status:"ready",rows:[],emptyTitle:"Results by channel"});
  expect(refused).toContain('class="sanc-refused"');
  expect(empty).toContain('class="sanc-empty"');
  expect(refused).not.toContain("sanc-empty");
  expect(empty).not.toContain("sanc-refused");
  expect(refused).toContain("Restricted");
  expect(empty).not.toContain("Restricted");
  expect(refused).not.toBe(empty);
 });
 it("DataTable: the subject and the refusal sentence are separate elements, in body text",()=>{
  const html=table({status:"refused"});
  expect(html).toMatch(/<div class="sanc-refused-state"><span class="sanc-refused-chip">Restricted<\/span><\/div>/);
  expect(html).toContain("<p>You don");
  expect(html).not.toContain("ui-hint");
  expect(html).not.toContain("<h3>");
 });
 it("DataTable: the loading region says what it is doing, not what it is",()=>{
  const html=table({status:"loading",caption:"Results by channel"});
  expect(textOf(html)).toContain("Loading results");
  expect(textOf(html)).not.toContain("Results by channel");
 });
});

describe("the words come from the catalogue, so Arabic mode gets Arabic",()=>{
 it("DataTable's refusal sentence",()=>{
  const html=arabic(createElement(DataTable as never,{columns,rowKey,status:"refused"} as never));
  expect(textOf(html)).toContain("ليست لديك صلاحية الوصول إلى هذه المعلومات");
  expect(textOf(html)).not.toContain("You don");
 });
 it("the refusal marker is a word from the catalogue",()=>{
  const html=arabic(createElement(DataTable as never,{columns,rowKey,status:"refused"} as never));
  expect(textOf(html)).toContain("مقيّد");
  expect(textOf(html)).not.toContain("Restricted");
 });
 it("DataTable's loading sentence",()=>{
  const html=arabic(createElement(DataTable as never,{columns,rowKey,status:"loading"} as never));
  expect(textOf(html)).toContain("جارٍ تحميل النتائج");
 });
 it("Feedback's refusal sentence",()=>{
  const html=arabic(createElement(Feedback as never,{loading:false,error:"Marketing permission denied: workflow:view",notice:"",retry:async()=>{}} as never));
  expect(textOf(html)).toContain("ليست لديك صلاحية الوصول إلى هذه المعلومات");
  expect(textOf(html)).not.toContain("You don");
 });
 it("StudioLoading's failure message and its button",()=>{
  const html=arabic(createElement(StudioLoading as never,{loading:false,error:new TypeError("fetch failed"),retry:async()=>{}} as never));
  expect(textOf(html)).toContain("حدث خطأ ما");
  expect(textOf(html)).toContain("إعادة التحميل");
  expect(textOf(html)).not.toContain("Something went wrong");
 });
});

describe("one surface owns the studio's error",()=>{
 it("WorkflowStudio does not print its own alert while StudioLoading is on screen",()=>{
  // A source check: the component fetches, so it cannot be rendered here. The defect it pins is a second
  // role="alert" printing the same error that StudioLoading already shows with the retry.
  const source=readFileSync(new URL("../studio/WorkflowStudio.tsx",import.meta.url),"utf8");
  expect(source).toContain("{studio.data&&studio.error?");
  expect(source).not.toMatch(/\{studio\.error\?<p role="alert"/);
 });
});

const srcRoot=fileURLToPath(new URL("../../",import.meta.url));
function walk(dir:string):string[]{
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  if(entry.name==="node_modules"||entry.name.startsWith("."))return [];
  const path=join(dir,entry.name);
  return entry.isDirectory()?walk(path):[path];
 });
}

describe("no screen writes a table's fetch state by hand",()=>{
 it("no DataTable call site in the product passes a status literal",()=>{
  const offenders=walk(srcRoot).filter(path=>/\.tsx$/.test(path)&&!/\.(checks|test)\./.test(path)&&/<DataTable(?:<[^>]*>)?[^>]*status=/.test(readFileSync(path,"utf8")));
  expect(offenders.map(path=>path.slice(srcRoot.length))).toEqual([]);
 });
 it("the three wired screens take their state from tableState",()=>{
  const screens=["features/growth/RevenueBriefCard.tsx","features/growth/GrowthWorkspace.tsx","features/cmo/CmoDashboard.tsx"];
  expect(screens.filter(path=>!readFileSync(srcRoot+path,"utf8").includes("tableState("))).toEqual([]);
 });
});
