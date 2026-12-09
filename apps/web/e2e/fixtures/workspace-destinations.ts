import {WORKSPACE_HUBS} from "@medsol/contracts";
import {expect,type Page} from "@playwright/test";

export async function workspaceDestinations(page:Page,locale:"en"|"ar"="en"){
 const ar=locale==="ar";
 const nav=page.getByRole("navigation",{name:ar?"مساحات العمل":"Workspaces",exact:true});
 await expect(nav).toBeVisible();
 const hubs=await nav.locator('a[href^="/app/"]').evaluateAll(links=>links.map(link=>link.getAttribute("href")!.slice(5)));
 const paths:string[]=[];
 for(const hub of WORKSPACE_HUBS.filter(item=>hubs.includes(item.id))){
  await page.goto("/app/"+hub.id);
  const label=ar?"أقسام "+hub.labelAr:hub.label+" sections";
  const sections=page.getByRole("navigation",{name:label,exact:true});
  await expect(sections).toBeVisible();
  if((page.viewportSize()?.width??1280)<=680)await sections.getByRole("button",{name:label,exact:true}).click();
  const tabs=await sections.getByRole("tab").evaluateAll(items=>
   items.map(item=>item.id.replace(/^workspace-hub-panel-tab-/,"")),
  );
  paths.push(...hub.sections.filter(section=>tabs.includes(section)).map(section=>"/app/"+section));
 }
 return paths;
}
