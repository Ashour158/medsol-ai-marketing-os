import {describe,expect,it} from "vitest";
import {safeAppLink,groupByDay,toggleInApp,inAppEnabled,reportQueryFromSearch,reportApiPath,type InboxItem} from "./notifications-reports";
const item=(id:string,createdAt:string):InboxItem=>({id,type:"mention",severity:"INFO",title:id,body:"",link:null,readAt:null,createdAt});
describe("K2 web notifications and reports logic",()=>{
 it("only follows in-app links",()=>{
  expect(safeAppLink("/app/approvals")).toBe("/app/approvals");
  expect(safeAppLink("/app/reports?report=ai-usage&from=2026-11-01")).toBe("/app/reports?report=ai-usage&from=2026-11-01");
  for(const bad of ["https://evil.example","//evil.example/app","/api/auth/logout","javascript:alert(1)","/app/x\"onload"])expect(safeAppLink(bad)).toBeNull();
 });
 it("groups by day",()=>{
  const now=new Date("2026-11-28T12:00:00Z");
  expect(groupByDay([item("a","2026-11-28T09:00:00Z"),item("b","2026-11-27T09:00:00Z"),item("c","2026-11-20T09:00:00Z")],now).map(g=>g.label)).toEqual(["Today","Yesterday","2026-11-20"]);
 });
 it("never lets critical events lose in-app delivery",()=>{
  expect(toggleInApp({},"incident.opened",false,false,["IN_APP","EMAIL"])).toEqual({});
  const p=toggleInApp({},"mention",false,true,["IN_APP"]);
  expect(inAppEnabled(p,"mention",["IN_APP"])).toBe(false);
  expect(inAppEnabled(toggleInApp(p,"mention",true,true,["IN_APP"]),"mention",["IN_APP"])).toBe(true);
 });
 it("parses report links defensively and builds API paths",()=>{
  const d={from:"2026-11-01",to:"2026-11-28"};
  const q=reportQueryFromSearch("?report=marketing-moments&from=2026-12-01&to=bad&countries=EG,AE&status=<x>",d)!;
  expect(q).toEqual({report:"marketing-moments",from:"2026-12-01",to:"2026-11-28",countries:"EG,AE",industries:"",status:""});
  expect(reportApiPath(q,true)).toBe("reports/marketing-moments/csv?from=2026-12-01&to=2026-11-28&countries=EG%2CAE");
  expect(reportQueryFromSearch("?report=../x",d)).toBeNull();
 });
});
