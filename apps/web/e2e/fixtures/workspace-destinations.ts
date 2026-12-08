import {expect,type Page} from "@playwright/test";

export async function workspaceDestinations(page:Page,locale:"en"|"ar"="en"){
 const nav=page.getByRole("navigation",{name:locale==="ar"?"مساحات العمل":"Workspaces",exact:true});
 await expect(nav).toBeVisible();
 const paths=await nav.locator('a[href^="/app/"]').evaluateAll(links=>links.map(link=>link.getAttribute("href")!));
 const settings=nav.locator(".ws-settings-entry");
 if(await settings.count()){
  const entry=await settings.getAttribute("href");
  await page.goto(entry!);
  const toggle=page.getByRole("button",{name:locale==="ar"?"أقسام الإعدادات":"Settings sections",exact:true});
  if((page.viewportSize()?.width??1280)<=680)await toggle.click();
  const sections=page.getByRole("navigation",{name:locale==="ar"?"أقسام الإعدادات":"Settings sections",exact:true});
  await expect(sections).toBeVisible();
  paths.push(...await sections.locator('a[href^="/app/"]').evaluateAll(links=>links.map(link=>link.getAttribute("href")!)));
 }
 return [...new Set(paths.filter(path=>path!=="/app/settings?panel=automation").map(path=>path.replace("/app/settings?panel=","/app/")))];
}
