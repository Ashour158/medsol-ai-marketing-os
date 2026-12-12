import {describe,expect,it} from "vitest";
import {readdirSync,readFileSync,statSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));

function sources(dir:string):string[]{
 return readdirSync(dir).flatMap(name=>{
  const path=join(dir,name);
  if(statSync(path).isDirectory())return name==="node_modules"?[]:sources(path);
  return /\.tsx$/.test(name)&&!/\.test\.tsx$/.test(name)?[path]:[];
 });
}

const GLUE=/tr\((?:[^()]|\([^()]*\))*\)\}\{/;

/**
 * A translated fragment glued straight to the next expression container.
 *
 * The split deletes the space the sentence needs, so a button reads
 * "Exportcreative evidence CSV". That is visible damage, not only a screen-reader one, and it cost a
 * Chromium case a hundred-second timeout on a button that was enabled the whole time, because the
 * locator asked for the name with the space in it.
 *
 * The rule is the shape, not the intent: a tr() fragment whose closing brace is immediately followed
 * by another container. Containers with {" "} between them are already separated, and an element
 * sibling is not a text join, so neither is flagged.
 */
export function gluedTranslatedFragment(line:string):boolean{
 const trimmed=line.trim();
 if(trimmed.startsWith("//")||trimmed.startsWith("*")||trimmed.startsWith("/*"))return false;
 if(!GLUE.test(line))return false;
 const after=/tr\((?:[^()]|\([^()]*\))*\)\}\{(.{0,12})/.exec(line);
 return !(after&&/^\s*["']\s+["']/.test(after[1] ?? ""));
}

/**
 * Every site that was glued when this test was written, as `file :: trimmed line`.
 *
 * It may only shrink: deleting an entry means the sentence was fixed, and an entry that no longer
 * appears fails the build so the list cannot go stale. Stored base64 because a source line can
 * contain any character, and a list of raw source lines as string literals is the kind of file that
 * breaks its own parser.
 */
const BASELINE:readonly string[]=[
  "YXBwL2FnZW50LXJlbGVhc2Utc3R1ZGlvLnRzeCA6OiA8c3Ryb25nPntyb3cubWFuaWZlc3QubmFtZX08L3N0cm9uZz4gIHt0cigiwrcgdiIpfXtyb3cucmV2aXNpb259IMK3IHtyb3cuc3RhdHVzfQ==",
  "YXBwL2FnZW50LXJlbGVhc2Utc3R1ZGlvLnRzeCA6OiA8c3Ryb25nPnt0cigiQWN0aXZlIHRlbmFudCByZWxlYXNlOiB2Iil9e2Jhc2VsaW5lLmFjdGl2ZVZlcnNpb259PC9zdHJvbmc+",
  "YXBwL2JsdWVwcmludC12aXJ0dWFsLXN0dWRpby50c3ggOjoge3RyKCJWaXJ0dWFsIGFnZW50IHRhc2tzOiIpfXtyZXN1bHQucHJldmlldy52aXJ0dWFsQWdlbnRUYXNrc30ge3RyKCLCtyBIdW1hbiBnYXRlczoiKX17cmVzdWx0LnByZXZpZXcuaHVtYW5EZWNpc2lvbk5vZGVzfSB7dHIoIsK3IFNjaGVkdWxlZC9ldmVudCB3YWl0czoiKX17cmVzdWx0LnByZXZpZXcudmlydHVhbFdhaXROb2Rlc30ge3RyKCLCtyBSZWFsIG1vZGVsLCBNQ1AsIEEyQSBhbmQgcHJvdmlkZXIgY2FsbHM6Iil9eyIgIn08c3Ryb25nPjA8L3N0cm9uZz57dHIoIi4gRXh0ZXJuYWwgZWZmZWN0IHBlcm1pc3Npb246Iil9eyIgIn08c3Ryb25nPnt0cigiREVOSUVEIil9PC9zdHJvbmc+Lg==",
  "YXBwL2NhbXBhaWduLXJlYWRpbmVzcy1ib2FyZC50c3ggOjoge3RyKCJDYW1wYWlnbjoiKX17cm93Lml0ZW0uY2FtcGFpZ25TdGF0dXN9ICB7dHIoIsK3IFdvcmtmbG93OiIpfSB7cm93Lml0ZW0ud29ya2Zsb3dTdGF0dXN9",
  "YXBwL2NhbXBhaWduLXJlYWRpbmVzcy1ib2FyZC50c3ggOjoge3RyKCJJbnNwZWN0ZWQgcGFnZSIpfXtwYWdlKzF9ICB7dHIoIm9mIil9IHtNYXRoLm1heCgxLE1hdGguY2VpbChjb3VudC8yNSkpfTo=",
  "YXBwL2NhbXBhaWduLXJlYWRpbmVzcy1ib2FyZC50c3ggOjoge3RyKCJVTktOT1dOOiIpfXtyb3cucmVhc29ufTwvc3Bhbj4=",
  "YXBwL2NyZWF0aXZlLWdvdmVybmFuY2Utc3R1ZGlvLnRzeCA6OiA8cCBzdHlsZT17e2ZvbnRTaXplOjEzfX0+e3RyKCJDdXJyZW50IHZlcnNpb246Iil9IDxzdHJvbmc+e3RyKCJ2Iil9e2RldGFpbC52ZXJzaW9ufTwvc3Ryb25nPiAge3RyKCLCtyBCcmFuZDoiKX0ge2RldGFpbC5icmFuZElkfTwvcD4=",
  "YXBwL2NyZWF0aXZlLWdvdmVybmFuY2Utc3R1ZGlvLnRzeCA6OiB7YXNzZXRzLm1hcChhPT48b3B0aW9uIGtleT17YS5pZH0gdmFsdWU9e2EuaWR9PnthLnRpdGxlfSAge3RyKCLCtyB2Iil9e2EudmVyc2lvbn08L29wdGlvbj4pfQ==",
  "YXBwL2NyZWF0aXZlLWdvdmVybmFuY2Utc3R1ZGlvLnRzeCA6OiB7dHIoIk1lZGlhIGhhc2giKX17Y2hvc2VuLnJlbmRpdGlvbkRpZ2VzdH0gIHt0cigiwrcgUmlnaHRzIGV4cGlyZSIpfSB7bmV3IERhdGUoY2hvc2VuLnJpZ2h0c0V4cGlyZXNBdCkudG9Mb2NhbGVTdHJpbmcoKX0=",
  "YXBwL2NyZWF0aXZlLWdvdmVybmFuY2Utc3R1ZGlvLnRzeCA6OiB7dHIoInYiKX17ci52ZXJzaW9ufSDCtyB7ci5zb3VyY2VLaW5kfSDCtyB7ci5yaWdodHNSZXZpZXdlZEF0P3RyKCJSaWdodHMgcmV2aWV3ZWQiKTp0cigiUmlnaHRzIHBlbmRpbmciKX0=",
  "YXBwL2VkaXRvcmlhbC1jYWxlbmRhci1zdHVkaW8udHN4IDo6IDxwPntlLmFzc2V0TmFtZT8/dHIoIkFwcHJvdmVkIGNyZWF0aXZlIil9e2UuY2FtcGFpZ25OYW1lJiYiIMK3ICIrZS5jYW1wYWlnbk5hbWV9IMK3IHtlLnB1YmxpY2F0aW9uU3RhdHVzPz90cigiTm8gcHVibGljYXRpb24gaW50ZW50Iil9IMK3IHtlLmN1cnJlbnQ/dHIoIkN1cnJlbnQgc2NvcGUiKTp0cigiU3RhbGUgc2NvcGUiKX08L3A+",
  "YXBwL2dvdmVybmVkLXRvb2wtcmVnaXN0cnktc3R1ZGlvLnRzeCA6OiA8cCBzdHlsZT17e2ZvbnRTaXplOjEyfX0+e3RyKCJEZWNsYXJlZCB0b29sczoiKX0ge3Jvdy5tYW5pZmVzdC50b29sS2V5cy5qb2luKCIsICIpfSB7dHIoIsK3IHNjb3BlczoiKX17cm93Lm1hbmlmZXN0LmRlY2xhcmVkU2NvcGVzLmpvaW4oIiwgIil9PC9wPg==",
  "YXBwL2dvdmVybmVkLXRvb2wtcmVnaXN0cnktc3R1ZGlvLnRzeCA6OiB7dHIoIk1hbmlmZXN0OiIpfXtyb3cubWFuaWZlc3REaWdlc3R9PC9wPg==",
  "YXBwL21hcmtldC1pbnRlbGxpZ2VuY2Utc3R1ZGlvLnRzeCA6OiB7dHIoIkV2aWRlbmNlIHRyaWFnZToiKX17dmlzaWJsZS50b3BpY3MuZmlsdGVyKHg9PnguZnJlc2huZXNzPT09IlNUQUxFIikubGVuZ3RofSB7dHIoInN0YWxlIHRvcGljKHMpIMK3Iil9e3Zpc2libGUudG9waWNzLmZpbHRlcih4PT54LnByaW9yaXR5PT09IlJFU0VBUkNIX1BSSU9SSVRZIikubGVuZ3RofQ==",
  "YXBwL21hcmtldC1pbnRlbGxpZ2VuY2Utc3R1ZGlvLnRzeCA6OiB7dmlzaWJsZS5wcm9jZXNzZWR9IHt0cigicmV2aWV3ZWQgc2lnbmFsIHJlY29yZHMgaW5zcGVjdGVkICh1cCB0byAyMDApIMK3Iil9e3Zpc2libGUudG9waWNzLmxlbmd0aH0gIHt0cigiZ3JvdXBlZCB0b3BpY3Mgwrcgc291cmNlIHNuYXBzaG90Iil9IHt2aXNpYmxlLmFzT2Z9e3RyKCIuIEluZGVwZW5kZW50IHZlcmlmaWNhdGlvbjoiKX17IiAifTxzdHJvbmc+e3RyKCJub3QgcGVyZm9ybWVkIil9PC9zdHJvbmc+Lg==",
  "YXBwL21hcmtldC1pbnRlbGxpZ2VuY2Utc3R1ZGlvLnRzeCA6OiB7eC5ldmlkZW5jZUNvdW50fSAge3RyKCJyZXZpZXdlZCByZWNvcmRzIMK3Iil9IHt4LnJlY2VudFNpZ25hbHM5MERheXN9IHt0cigib2JzZXJ2ZWQgd2l0aGluIDkwIGRheXMgwrciKX17eC5kaXN0aW5jdFNvdXJjZUhvc3RzfSB7dHIoImRpc3RpbmN0IEhUVFBTIHNvdXJjZSBob3N0cyDCtyIpfXt4LmZyZXNobmVzcz09PSJTVEFMRSI/dHIoIlN0YWxlIGV2aWRlbmNlIik6dHIoIlJlY2VudCBvYnNlcnZhdGlvbnMiKX0u",
  "YXBwL29mZmxpbmUtZGFnLWdyYXBoLWVkaXRvci50c3ggOjoge3RyKCJDYW5ub3Qgb3BlbiB0aGlzIGRyYWZ0IHZpc3VhbGx5OiIpfXtwYXJzZWQuZXJyb3J9e3RyKCIuIEFkdmFuY2VkIEpTT04gcmVtYWlucyB1bmNoYW5nZWQuIil9PC9wPn0=",
  "YXBwL29mZmxpbmUtZGFnLXJ1bi1pbnNwZWN0b3IudHN4IDo6IDxsZWdlbmQ+e3RyKCJBY2NlcHRhbmNlIGNyaXRlcmlhIil9e2dhdGU/LmNvbnRyYWN0Py5sYWJlbD8iIOKAlCAiK2dhdGUuY29udHJhY3QubGFiZWw6IiJ9ICB7dHIoIih0aWNrIGVhY2ggb25lIHlvdSBjaGVja2VkKSIpfTwvbGVnZW5kPg==",
  "YXBwL3BlcmZvcm1hbmNlLWNvbnNvbGUudHN4IDo6IDxwPnt0cigiTWF0Y2hlZCBDVFI6Iil9IHtzdW1tYXJ5LnNvdXJjZVJlY29yZFJlY29uY2lsaWF0aW9uLnJhdGVzLmN0clBlcmNlbnQ/PyJOL0EifSB7dHIoIsK3IGNsaWNrLXRvLWxlYWQ6Iil9e3N1bW1hcnkuc291cmNlUmVjb3JkUmVjb25jaWxpYXRpb24ucmF0ZXMuY2xpY2tUb0xlYWRQZXJjZW50Pz8iTi9BIn0ge3RyKCLCtyBxdWFsaWZpY2F0aW9uOiIpfXtzdW1tYXJ5LnNvdXJjZVJlY29yZFJlY29uY2lsaWF0aW9uLnJhdGVzLmxlYWRRdWFsaWZpY2F0aW9uUGVyY2VudD8/Ik4vQSJ9ICglKTwvcD4=",
  "YXBwL3BlcmZvcm1hbmNlLWNvbnNvbGUudHN4IDo6IDxwPnt0cigiTWF0Y2hlZCBncm91cHM6Iil9IHtzdW1tYXJ5LnNvdXJjZVJlY29yZFJlY29uY2lsaWF0aW9uLm1hdGNoZWRHcm91cHN9IHt0cigiwrcgSW5jb21wbGV0ZToiKX17c3VtbWFyeS5zb3VyY2VSZWNvcmRSZWNvbmNpbGlhdGlvbi5pbmNvbXBsZXRlR3JvdXBzfSB7dHIoIsK3IENvbnRyYWRpY3Rvcnk6Iil9e3N1bW1hcnkuc291cmNlUmVjb3JkUmVjb25jaWxpYXRpb24uaW5jb25zaXN0ZW50R3JvdXBzfTwvcD4=",
  "YXBwL3BlcmZvcm1hbmNlLWNvbnNvbGUudHN4IDo6IDxwPnt0cigiTWF0Y2hlZCBpbXByZXNzaW9uczoiKX0ge3N1bW1hcnkuc291cmNlUmVjb3JkUmVjb25jaWxpYXRpb24ubWF0Y2hlZFRvdGFscy5pbXByZXNzaW9uc30ge3RyKCLCtyBjbGlja3M6Iil9e3N1bW1hcnkuc291cmNlUmVjb3JkUmVjb25jaWxpYXRpb24ubWF0Y2hlZFRvdGFscy5jbGlja3N9IHt0cigiwrcgbGVhZHM6Iil9e3N1bW1hcnkuc291cmNlUmVjb3JkUmVjb25jaWxpYXRpb24ubWF0Y2hlZFRvdGFscy5sZWFkc30ge3RyKCLCtyBxdWFsaWZpZWQ6Iil9e3N1bW1hcnkuc291cmNlUmVjb3JkUmVjb25jaWxpYXRpb24ubWF0Y2hlZFRvdGFscy5xdWFsaWZpZWRMZWFkc308L3A+",
  "YXBwL3Byb3ZpZGVyLWNvbnRyYWN0LXRyaWFsLXN0dWRpby50c3ggOjogPHAgc3R5bGU9e3tmb250U2l6ZToxM319Pnt0cigiQWN0dWFsIG5ldHdvcmsgcmVxdWVzdHM6Iil9IHtyZXN1bHQuYWN0dWFsUHJvdmlkZXJSZXF1ZXN0c30ge3RyKCLCtyBwb3N0czoiKX17cmVzdWx0LmFjdHVhbFBvc3RzUHVibGlzaGVkfSAge3RyKCLCtyBlbWFpbHM6Iil9IHtyZXN1bHQuYWN0dWFsRW1haWxzU2VudH0ge3RyKCLCtyBBSSBjYWxsczoiKX17cmVzdWx0LmFjdHVhbE1vZGVsQ2FsbHN9ICB7IsK3IE1DUC9BMkE6In0ge3Jlc3VsdC5hY3R1YWxNY3BDYWxscytyZXN1bHQuYWN0dWFsQTJhQ2FsbHN9IHt0cigiwrcgdmVyaWZpZWQgcmVtb3RlIHJlY2VpcHRzOiIpfXtyZXN1bHQudmVyaWZpZWRSZW1vdGVSZWNlaXB0c308L3A+",
  "YXBwL3Byb3ZpZGVyLWNvbnRyYWN0LXRyaWFsLXN0dWRpby50c3ggOjogPHAgc3R5bGU9e3tmb250U2l6ZToxM319Pnt0cigiRml4dHVyZSBIVFRQIGV4Y2hhbmdlczoiKX0ge3Jlc3VsdC5tb2NrSHR0cEV4Y2hhbmdlc30ge3RyKCLCtyBmaXh0dXJlIHJlYWRiYWNrIG1hdGNoZWQ6Iil9e1N0cmluZyhyZXN1bHQuZml4dHVyZVJlYWRiYWNrTWF0Y2hlcyl9IHt0cigiwrcgY2FsbGJhY2tzOiIpfXtyZXN1bHQubW9ja0NhbGxiYWNrc30gIHt0cigiKGRlZHVwbGljYXRlZDoiKX0ge3Jlc3VsdC5tb2NrRGVkdXBsaWNhdGVkQ2FsbGJhY2tzfSk8L3A+",
  "YXBwL3N5bnRoZXRpYy1jb252ZXJzaW9uLWxhYi50c3ggOjogPHA+e3RyKCJWaXJ0dWFsIGNsaWNrIHJhdGU6Iil9IHtzbmFwc2hvdC5yZXN1bHQucmF0ZXMuY2xpY2tUaHJvdWdoUGVyY2VudD8/Ik4vQSJ9e3RyKCIlIMK3IFZpcnR1YWwgZm9ybSBjb21wbGV0aW9uOiIpfXtzbmFwc2hvdC5yZXN1bHQucmF0ZXMuZm9ybUNvbXBsZXRpb25QZXJjZW50Pz8iTi9BIn17dHIoIiUgwrcgVmlydHVhbCBxdWFsaWZpZWQgc2hhcmU6Iil9e3NuYXBzaG90LnJlc3VsdC5yYXRlcy5xdWFsaWZpZWRQZXJjZW50Pz8iTi9BIn17dHIoIiUgwrcgVmlydHVhbCB2aXNpdC10by1xdWFsaWZpZWQ6Iil9e3NuYXBzaG90LnJlc3VsdC5yYXRlcy52aXNpdFRvUXVhbGlmaWVkUGVyY2VudD8/Ik4vQSJ9JTwvcD4=",
  "YXBwL3N5bnRoZXRpYy1lbWFpbC1zdHVkaW8udHN4IDo6IDxwPjxzdHJvbmc+e3Jlc3VsdC5zdGF0dXN9PC9zdHJvbmc+ICB7dHIoIsK3IEF1ZGllbmNlOiIpfSB7cmVzdWx0LnJlc3VsdHMuc3ludGhldGljUmVjaXBpZW50c30ge3RyKCLCtyBTeW50aGV0aWMgZWxpZ2libGU6Iil9e3Jlc3VsdC5yZXN1bHRzLnN5bnRoZXRpY0VsaWdpYmxlfTwvcD4=",
  "YXBwL3N5bnRoZXRpYy1lbWFpbC1zdHVkaW8udHN4IDo6IDxwPnt0cigiV2l0aGRyYXduOiIpfSB7cmVzdWx0LnJlc3VsdHMud2l0aGRyYXdufSB7dHIoIsK3IENvbXBsYWludC1zdXBwcmVzc2VkOiIpfXtyZXN1bHQucmVzdWx0cy5jb21wbGFpbnRTdXBwcmVzc2VkfSB7dHIoIsK3IEhhcmQtYm91bmNlIHN1cHByZXNzZWQ6Iil9e3Jlc3VsdC5yZXN1bHRzLmhhcmRCb3VuY2VTdXBwcmVzc2VkPz8wfSB7dHIoIsK3IE1pc3Npbmcgb3B0LWluOiIpfXtyZXN1bHQucmVzdWx0cy5taXNzaW5nQ29uc2VudH08L3A+",
  "ZmVhdHVyZXMvYWRtaW4tYWNjZXNzL1J1bGVzQWRtaW4udHN4IDo6IDxoND57dHIoIlRoaXMgcnVsZSByZWFkcyIpfTwvaDQ+PHAgcm9sZT0ic3RhdHVzIiBjbGFzc05hbWU9InVpLWZlZWRiYWNrIj57ZHJhZnR8fHRyKCJDb21wbGV0ZSB0aGUgZmllbGRzIGFib3ZlIHRvIHNlZSB0aGUgcnVsZSBhcyBhIHNlbnRlbmNlLiIpfTwvcD48aDQ+e3RyKCJMaXZlIG1hdGNoaW5nLXNjZW5hcmlvIHByZXZpZXciKX08L2g0PjxvbD57cHJldmlldy5tYXAocD0+PGxpIGtleT17cC5ydWxlSWR9Pnt0cignU3RlcCB7bn0nKS5yZXBsYWNlKCd7bn0nLFN0cmluZyhwLmxldmVsPz8xKSl9IMK3IHtwLm5hbWV9OiB7cC5hcHByb3ZhbHN9IMOXIHt0cihwZXJtaXNzaW9uRGVmaW5pdGlvbihwLnBlcm1pc3Npb24pLmxhYmVsKX17cC5hcHByb3Zlcj09PSdMSU5FX01BTkFHRVInPycgJyt0cignKGxpbmUgbWFuYWdlciknKTonJ308L2xpPil9PC9vbD48cCBjbGFzc05hbWU9InVpLWhpbnQiPnt0cigiU3RlcHMgcnVuIGluIG9yZGVyOiBzdGVwIDIgb3BlbnMgd2hlbiBzdGVwIDEgaXMgY29tcGxldGUuIEEgbGluZS1tYW5hZ2VyIHN0ZXAgZ29lcyB0byB0aGUgcmVxdWVzdGVyJ3MgbWFuYWdlcjsgd2l0aCBubyBtYW5hZ2VyIHNldCwgYW55b25lIHdpdGggdGhlIHBlcm1pc3Npb24gbWF5IGFwcHJvdmUgaXQuIFBsYXRmb3JtIHNhZmV0eSBjaGVja3MgYW5kIGluZGVwZW5kZW50IHJldmlld2VycyBjYW5ub3QgYmUgYnlwYXNzZWQuIil9PC9wPjxkaXYgY2xhc3NOYW1lPSJ1aS1hY3Rpb25zIj48YnV0dG9uIHR5cGU9InN1Ym1pdCIgY2xhc3NOYW1lPSJ1aS1idG4gdWktYnRuLXByaW1hcnkiIGRpc2FibGVkPXtidXN5fT57YnVzeT90cigiU2F2aW5n4oCmIik6dHIoIlNhdmUgcnVsZSIpfTwvYnV0dG9uPjxidXR0b24gdHlwZT0iYnV0dG9uIiBjbGFzc05hbWU9InVpLWJ0biIgZGlzYWJsZWQ9e2J1c3l9IG9uQ2xpY2s9eygpPT57c2V0RWRpdGluZyhudWxsKTtzZXRGb3JtKGJsYW5rUnVsZSk7fX0+e3RyKCJSZXNldCIpfTwvYnV0dG9uPjwvZGl2PjwvZm9ybT59PC9zZWN0aW9uPjs=",
  "ZmVhdHVyZXMvYnJhbmQvQnJhbmRWb2ljZS50c3ggOjogPGJ1dHRvbiB0eXBlPSJidXR0b24iIGRpc2FibGVkPXtidXN5fSBvbkNsaWNrPXsoKT0+dm9pZCBhY3QoKCk9PmFwaUpzb24oImJyYW5kLXZvaWNlLyIrd29ya2luZy5pZCsiL2RlY2lkZSIse21ldGhvZDoiUE9TVCIsYm9keTp7ZGVjaXNpb246IkFQUFJPVkVEIn19KSwiQXBwcm92ZWQuIil9Pnt0cigiQXBwcm92ZSB2b2ljZSB2Iil9e3dvcmtpbmcudmVyc2lvbn08L2J1dHRvbj4=",
  "ZmVhdHVyZXMvY2FtcGFpZ25zL0NhbXBhaWduUGhhc2UudHN4IDo6IDxzcGFuIGFyaWEtaGlkZGVuPSJ0cnVlIj57Zy5vaz8i4pyTIjpnLmJsb2NraW5nPyLil4siOiIhIn08L3NwYW4+IHt0cihnLmxhYmVsKX17IWcub2smJjw+IMK3IDxMaW5rIGhyZWY9eyIvYXBwLyIrZy50YWJ9IGFyaWEtbGFiZWw9e3RyKCJGaXg6IikrIiAiK3RyKGcubGFiZWwpfT57dHIoIkZpeCB0aGlzIil9PC9MaW5rPjwvPn17IWcub2smJiFnLmJsb2NraW5nJiY8c3BhbiBjbGFzc05hbWU9InVpLW11dGVkIj4ge3RyKCIocmVjb21tZW5kZWQpIil9PC9zcGFuPn08L2xpPil9PC91bD59",
  "ZmVhdHVyZXMvY29tcGFueS9Db21wYW55U2V0dXAudHN4IDo6IDxwIGNsYXNzTmFtZT0iYWxwaGEtc3VidGxlIj57c3RhdGUuY29tcGxldGVuZXNzLnBlcmNlbnR9e3RyKCIlIGNvbXBsZXRlIil9e3N0YXRlLmNvbXBsZXRlbmVzcy5zZWN0aW9ucy5zb21lKHM9PiFzLmNvbXBsZXRlKT8iIMK3ICIrdHIoIlN0aWxsIGVtcHR5OiIpKyIgIitzdGF0ZS5jb21wbGV0ZW5lc3Muc2VjdGlvbnMuZmlsdGVyKHM9PiFzLmNvbXBsZXRlKS5tYXAocz0+dHIocy5sYWJlbCkpLmpvaW4oIiwgIik6IiJ9PC9wPg==",
  "ZmVhdHVyZXMvbm90aWZpY2F0aW9ucy9Ob3RpZmljYXRpb25zSW5ib3gudHN4IDo6IG9uQ2hhbmdlPXt4PT5zZXREcmFmdChkPT50b2dnbGVJbkFwcChkLGUudHlwZSx4LnRhcmdldC5jaGVja2VkLGUubXV0YWJsZSxlLmRlZmF1bHRDaGFubmVscykpfS8+IHt0cihlLmxhYmVsKX17IWUubXV0YWJsZSYmPHNwYW4gY2xhc3NOYW1lPSJ1aS1tdXRlZCI+IHt0cigiKGNyaXRpY2FsLCBhbHdheXMgb24pIil9PC9zcGFuPn08L2xhYmVsPil9",
  "ZmVhdHVyZXMvcGxhbm5pbmcvUmVzdWx0c1Byb3Bvc2FsLnRzeCA6OiByZXR1cm4gPGRldGFpbHMgb3Blbj48c3VtbWFyeT57dHIoIldoYXQgdGhlIHJlc3VsdHMgc3VnZ2VzdCIpfXtwPyIgwrcgIit0cihSRVNVTFRTX1NUQVRVU19MQUJFTFNbcC5zdGF0dXNdKToiIn08L3N1bW1hcnk+",
  "ZmVhdHVyZXMvcmVwb3J0cy9SZXBvcnRUZW1wbGF0ZXMudHN4IDo6IDx1bCBjbGFzc05hbWU9ImFscGhhLXN0YXR1cy1saXN0Ij57dGVtcGxhdGVzLm1hcCh0PT48bGkga2V5PXt0LmlkfT48c3Bhbj57dC5uYW1lfSDCtyB7dC5zb3VyY2VSZXBvcnRJZH0gwrcge3RyKHQuc3RhdHVzKX17dC5yZXZpZXdOb3RlPyIgwrcgIit0LnJldmlld05vdGU6IiJ9PC9zcGFuPg==",
  "ZmVhdHVyZXMvc2V0dGluZ3MvU2V0dGluZ3NDZW50ZXIudHN4IDo6IHtkZWZzLm1hcChkPT57Y29uc3Qgdj12YWx1ZXNbZC5rZXldLGRpc2FibGVkPWJ1c3l8fCFjYW4oc2Vzc2lvbixkLmVkaXRQZXJtaXNzaW9uKSxoZWxwPWQua2V5KyctaGVscCcscGxhaW49U0VDVVJJVFlfRVhQTEFOQVRJT05TW2Qua2V5XTtyZXR1cm4gPGRpdiBrZXk9e2Qua2V5fT48bGFiZWw+e3RyKGQubGFiZWwpfXtkLnR5cGU9PT0nYm9vbGVhbic/PGlucHV0IHR5cGU9ImNoZWNrYm94IiBhcmlhLWRlc2NyaWJlZGJ5PXtoZWxwfSBjaGVja2VkPXt2PT09dHJ1ZX0gZGlzYWJsZWQ9e2Rpc2FibGVkfSBvbkNoYW5nZT17ZT0+Y2hhbmdlKGQua2V5LGUudGFyZ2V0LmNoZWNrZWQpfS8+OmQudHlwZT09PSdlbnVtJz88c2VsZWN0IGFyaWEtZGVzY3JpYmVkYnk9e2hlbHB9IHZhbHVlPXtTdHJpbmcodj8/JycpfSBkaXNhYmxlZD17ZGlzYWJsZWR9IG9uQ2hhbmdlPXtlPT5jaGFuZ2UoZC5rZXksZS50YXJnZXQudmFsdWUpfT57ZC5vcHRpb25zPy5tYXAobz0+PG9wdGlvbiBrZXk9e299IHZhbHVlPXtvfT57dHIobyl9PC9vcHRpb24+KX08L3NlbGVjdD46ZC50eXBlPT09J2luZHVzdHJ5W10nPzxzZWxlY3QgYXJpYS1kZXNjcmliZWRieT17aGVscH0gbXVsdGlwbGUgdmFsdWU9e0FycmF5LmlzQXJyYXkodik/di5tYXAoU3RyaW5nKTpbXX0gZGlzYWJsZWQ9e2Rpc2FibGVkfSBvbkNoYW5nZT17ZT0+Y2hhbmdlKGQua2V5LEFycmF5LmZyb20oZS50YXJnZXQuc2VsZWN0ZWRPcHRpb25zLG89Pm8udmFsdWUpKX0+e0lORFVTVFJZX1BBQ0tTLm1hcChwPT48b3B0aW9uIGtleT17cC5pZH0gdmFsdWU9e3AuaWR9PntwLmlkfTwvb3B0aW9uPil9PC9zZWxlY3Q+OjxpbnB1dCBhcmlhLWRlc2NyaWJlZGJ5PXtoZWxwfSB0eXBlPXtkLnR5cGU9PT0naW50ZWdlcic/J251bWJlcic6J3RleHQnfSBtaW49e2QubWlufSBtYXg9e2QubWF4fSBkaXNhYmxlZD17ZGlzYWJsZWR9IHZhbHVlPXtBcnJheS5pc0FycmF5KHYpP3Yuam9pbignLCAnKTpTdHJpbmcodj8/JycpfSBvbkNoYW5nZT17ZT0+Y2hhbmdlKGQua2V5LGQudHlwZT09PSdpbnRlZ2VyJz9OdW1iZXIoZS50YXJnZXQudmFsdWUpOmQudHlwZS5lbmRzV2l0aCgnW10nKT9saXN0SW5wdXQoZS50YXJnZXQudmFsdWUpOmUudGFyZ2V0LnZhbHVlKX0vPn08L2xhYmVsPg==",
  "ZmVhdHVyZXMvc2V0dXAvU2V0dXBDaGVja2xpc3QudHN4IDo6IDxwPnt0cihzLmRldGFpbCl9e3Muc3RhdHVzPT09IklOX1JFVklFVyI/IiAiK3RyKCJXYWl0aW5nIGZvciBhIHNlY29uZCBwZXJzb24gdG8gcmV2aWV3LiIpOiIifXtzLnN0YXR1cz09PSJVTktOT1dOIj8iICIrdHIoIllvdSBjYW5ub3Qgc2VlIHRoaXMgYXJlYS4iKToiIn08L3A+PC9kaXY+",
  "ZmVhdHVyZXMvc29jaWFsL1NvY2lhbFB1Ymxpc2hpbmcudHN4IDo6IHtpKzF9LiB7dHIoc3RlcCl9e2k8Y3VycmVudD8iIOKckyI6IiJ9PC9saT47fSl9PC9vbD4=",
  "ZmVhdHVyZXMvc3R1ZGlvL1dvcmtmbG93U3R1ZGlvLnRzeCA6OiA6PHA+e3RyKCJObyB3b3JrZmxvdyBkcmFmdHMgeWV0LiIpfXttYW5hZ2U/dHIoIiBTdGFydCBvbmUgYmVsb3cuIik6IiJ9PC9wPn0=",
  "ZmVhdHVyZXMvc3R1ZGlvL1dvcmtmbG93U3R1ZGlvLnRzeCA6OiA8YnV0dG9uIHR5cGU9ImJ1dHRvbiIgZGlzYWJsZWQ9eyhyZWFzb25bci5pZF0/PyIiKS50cmltKCkubGVuZ3RoPDV9IG9uQ2xpY2s9eygpPT52b2lkIHN0ZXBBY3QociwiUkVUUlkiKX0+e3RyKCJSZXRyeSDigJwiKX17ci5jdXJyZW50U3RlcH3igJ08L2J1dHRvbj4=",
  "ZmVhdHVyZXMvc3R1ZGlvL1dvcmtmbG93U3R1ZGlvLnRzeCA6OiBvbkNsaWNrPXsoKT0+dm9pZCBtaWdyYXRlKHIseC5pZCl9Pnt0cigiTW92ZSB0byByZXYgIil9e3gucmV2aXNpb259PC9idXR0b24+KX08L2Rpdj59",
].map(entry=>Buffer.from(entry,"base64").toString("utf8"));

const COLON_ELEMENT=/tr\("[^"]*:"\)\}<[a-zA-Z]/;

/**
 * A colon-terminated translated label glued to an element sibling.
 *
 * Separate from the rule above because the join is different: here the space belongs between a label
 * and the element that carries its value, and JSX does not supply it. `{tr("Status:")}<strong>{x}</strong>`
 * renders "Status:BLOCKED", so the accessible text an e2e locator asks for does not exist.
 *
 * A label with no trailing colon is not flagged: `{tr("Provider")}<select>` is a form label followed by
 * its control, which is a correct and common shape. Only the colon says the sentence continues.
 */
export function gluedColonLabel(line:string):boolean{
 const trimmed=line.trim();
 if(trimmed.startsWith("//")||trimmed.startsWith("*")||trimmed.startsWith("/*"))return false;
 return COLON_ELEMENT.test(line);
}

function gluedSites():string[]{
 const found:string[]=[];
 for(const file of sources(root)){
  const rel=file.slice(root.length);
  for(const line of readFileSync(file,"utf8").split("\n"))if(gluedTranslatedFragment(line))found.push(rel+" :: "+line.trim());
 }
 return found.sort();
}

describe("a translated fragment is not glued to the next container",()=>{
 it("flags the glued shape and leaves separated ones alone",()=>{
  expect(gluedTranslatedFragment('<button>{tr("Export")}{pillar} {tr("evidence CSV")}</button>')).toBe(true);
  expect(gluedTranslatedFragment('<span>{tr("Status:")}{row.status}</span>')).toBe(true);
  expect(gluedTranslatedFragment('<span>{tr("Filter operator state")}{" "}{row.reason}</span>')).toBe(false);
  expect(gluedTranslatedFragment('<div>{tr("Export")} {pillar}</div>')).toBe(false);
  expect(gluedTranslatedFragment('// {tr("a")}{b}')).toBe(false);
  expect(gluedColonLabel('<p>{tr("Status:")}<strong>{run.status}</strong></p>')).toBe(true);
  expect(gluedColonLabel('<p>{tr("Status:")}{" "}<strong>{run.status}</strong></p>')).toBe(false);
  expect(gluedColonLabel('<label>{tr("Provider")}<select/></label>')).toBe(false);
  expect(gluedColonLabel('// {tr("Status:")}<strong>')).toBe(false);
 });
 it("adds no new glued sentence",()=>{
  const known=new Set(BASELINE);
  expect(gluedSites().filter(site=>!known.has(site))).toEqual([]);
 });
 it("does not glue a colon-terminated label to an element sibling",()=>{
  const sites:string[]=[];
  for(const file of sources(root)){
   const rel=file.slice(root.length);
   for(const line of readFileSync(file,"utf8").split("\n"))if(gluedColonLabel(line))sites.push(rel+" :: "+line.trim());
  }
  expect(sites,"a label ending in a colon needs the space before the element that carries its value").toEqual([]);
 });
 it("keeps the baseline honest: every entry is still a real site",()=>{
  const present=new Set(gluedSites());
  expect(BASELINE.filter(site=>!present.has(site)),"entries that no longer exist: delete them, they were fixed").toEqual([]);
 });
});
