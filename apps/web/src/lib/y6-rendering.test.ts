import {describe,expect,it} from "vitest";
import {attachmentStatusLabel,dataUrl,fileSize,recipeSummary,renderKindLabel} from "./y6-rendering";

describe("Y6 rendering helpers",()=>{
 it("labels renders and sizes",()=>{
  expect(renderKindLabel("COLLATERAL_PPTX")).toBe("PowerPoint deck");
  expect(fileSize(2048)).toBe("2.0 KB");expect(fileSize(3*1048576)).toBe("3.0 MB");
 });
 it("builds a safe data URL and refuses odd payloads",()=>{
  expect(dataUrl("application/pdf","JVBERi0=")).toBe("data:application/pdf;base64,JVBERi0=");
  expect(()=>dataUrl("text/html;x","AA==")).toThrow();
  expect(()=>dataUrl("application/pdf","<script>")).toThrow();
 });
 it("summarises recipes and rights uses in plain words",()=>{
  expect(recipeSummary({kind:"PHOTO",preset:"SQUARE",rotation:"90",text:"Launch"})).toBe("square · rotate 90° · caption “Launch”");
  expect(recipeSummary({kind:"VIDEO",preset:"LANDSCAPE",trimStartMs:1000,trimEndMs:3500})).toBe("Trim 1.0s–3.5s · landscape");
  expect(attachmentStatusLabel("REVIEW_REQUIRED")).toBe("Rights expired — review this use");
 });
});
