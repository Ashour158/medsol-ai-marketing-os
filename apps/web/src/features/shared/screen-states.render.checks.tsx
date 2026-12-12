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
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {DataTable,type DataTableColumn} from "../../components/sanctuary/DataTable";
import {Feedback} from "./WorkspaceFields";
import {StudioLoading} from "../studio/StudioParts";
import {LoadingState} from "../../components/sanctuary/FeedbackStates";
import {LoadingList} from "./WorkspaceFields";
import {ACCESS_DENIED_TEXT,ApiError} from "../../lib/access-denied";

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
  const html=table({status:"refused",what:"Tracking links"});
  expect(html).toContain("have access to this information. Ask your organization administrator");
  expect(html).toContain("Tracking links");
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
