import {isSettingsTab} from "../src/lib/workspace-experience";
import {workspaceDestinations} from "./fixtures/workspace-destinations";
import {expect,test,type Page} from '@playwright/test';
import {dirname} from 'node:path';
import {WORKSPACE_TABS,type TabLayout} from '@medsol/contracts';
import {mkdir,writeFile} from 'node:fs/promises';
import {org,signIn} from './fixtures/k5-signed-session';

const userId='r3y-stage-admin';
const origin='https://127.0.0.1:3443';
async function setLanguage(page:Page,locale:'en'|'ar'){
 const requestPath='/api/marketing/admin/settings';
 const response=await page.request.get(requestPath+'?scope=USER&ref='+userId);
 expect(response.ok()).toBe(true);
 const current=await response.json();
 expect(current.organizationId).toBe(org);
 if(current.values['user.locale']===locale)return;
 const saved=await page.request.post(requestPath+'/update',{
  headers:{origin},
  data:{scope:'USER',ref:userId,expectedVersion:current.version,patch:{'user.locale':locale}},
 });
 expect(saved.ok(),await saved.text()).toBe(true);
}

async function enableAllTabs(page:Page){
 const path='/api/marketing/workspace/layout';
 const response=await page.request.get(path);
 expect(response.ok()).toBe(true);
 const current=await response.json() as {organizationId:string;layout:TabLayout;version:number};
 expect(current.organizationId).toBe(org);
 if(current.layout.entries.every(entry=>entry.enabled))return async()=>{};
 const update=(layout:TabLayout,expectedVersion:number)=>page.request.post(path,{headers:{origin},data:{layout,expectedVersion}});
 const layout={...current.layout,entries:current.layout.entries.map(entry=>({...entry,enabled:true}))};
 const saved=await update(layout,current.version);
 expect(saved.ok(),await saved.text()).toBe(true);
 const {version}=await saved.json() as {version:number};
 return async()=>{
  const restored=await update(current.layout,version);
  expect(restored.ok(),await restored.text()).toBe(true);
 };
}

async function legacyFormContrast(page:Page){
 return page.locator('.ws-form :is(input:not([type]),input[type="text"],select,textarea):visible:enabled')
  .evaluateAll(controls=>controls.map(control=>{
   const style=getComputedStyle(control);
   const luminance=(color:string)=>{
    const rgb=color.match(/^rgb\((\d+), (\d+), (\d+)\)$/)?.slice(1).map(Number);
    if(!rgb)return null;
    return rgb.reduce((luminance,value,index)=>{
     const channel=value/255;
     return luminance+(channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4)*[.2126,.7152,.0722][index]!;
    },0);
   };
   const fg=luminance(style.color),bg=luminance(style.backgroundColor);
   return fg===null||bg===null?null:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
  }));
}

for(const width of [390,1280])for(const locale of ['en','ar'] as const)for(const colorScheme of ['light','dark'] as const){
 test(`R7e ${width}px ${locale} ${colorScheme} accessibility matrix`,async({page,request},info)=>{
  test.setTimeout(180000);
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({colorScheme});
  await signIn(page,request,'admin');
  const restoreLayout=await enableAllTabs(page);
  try{
   await setLanguage(page,locale);
   await page.goto('/app/home');
   const nav=page.getByRole('navigation',{name:locale==='ar'?'مساحات العمل':'Workspaces'});
   const shell=page.locator('html');
   const content=page.locator('#workspace-content');
   await expect(shell).toHaveAttribute('lang',locale);
   if(width===390)await page.locator('.ws-menu-button').click();
   await expect(nav).toBeVisible();
   const paths=await workspaceDestinations(page,locale);
   expect([...paths].sort()).toEqual(WORKSPACE_TABS.map(tab=>tab.path).sort());
   const snapshots:Record<string,string>={};
   const overflow:{path:string;pixels:number}[]=[];
   const errors:string[]=[];
   page.on('pageerror',error=>errors.push(error.message));
   page.on('response',response=>{
    if(new URL(response.url()).pathname.startsWith('/api/')&&response.status()>=500)
     errors.push(`${response.status()} ${new URL(response.url()).pathname}`);
   });
   for(const path of [...paths,"/app/settings?panel=automation"]){
    await page.goto(path);
    await expect(shell).toHaveAttribute('lang',locale);
    await expect(shell).toHaveAttribute('dir',locale==='ar'?'rtl':'ltr');
    await expect(page.locator('.alpha-shell > .alpha-header h1')).toBeVisible();
    const tab=path.split('?')[0]!.split('/').at(-1)!;
    const panel=isSettingsTab(tab)?content.locator('.ws-settings-main'):content;
    await expect(panel.locator(':is(h2,h3):visible').first()).toBeVisible();
    if(path.endsWith("panel=automation")){
     await expect(content.getByRole("heading",{name:locale==="ar"?"القواعد والجداول":"Rules and schedules",exact:true})).toBeVisible();
    }
    snapshots[path]=await content.ariaSnapshot();
    if(['/app/company','/app/brand'].includes(path)){
     const ratios=await legacyFormContrast(page);
     for(const ratio of ratios)if(ratio!==null)expect(ratio,path+' input contrast').toBeGreaterThanOrEqual(4.5);
    }
    const pixels=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    if(pixels>1)overflow.push({path,pixels});
    if(['/app/home','/app/company','/app/brand','/app/agents','/app/operations','/app/settings'].includes(path)){
     const screenshot=info.outputPath(`${path.split('/').at(-1)}.png`);
     await page.screenshot({path:screenshot,animations:'disabled'});
     await info.attach(path,{path:screenshot,contentType:'image/png'});
    }
   }
   await page.goto('/app/home');
   await expect(content).toBeVisible();
   await page.keyboard.press('Tab');
   await expect(page.locator('.ui-skip-link')).toBeFocused();
   await page.keyboard.press('Enter');
   await expect(content).toBeFocused();
   const report=info.outputPath('accessibility-snapshots.json');
   await mkdir(dirname(report),{recursive:true});
   await writeFile(report,JSON.stringify({width,locale,colorScheme,snapshots,overflow,errors},null,2)+'\n');
   await info.attach('Workspace snapshot and overflow report',{path:report,contentType:'application/json'});
   expect(errors).toEqual([]);
   expect(overflow).toEqual([]);
  }finally{
   await restoreLayout();
   await setLanguage(page,'en');
  }
 });
}

for(const width of [390,1280])for(const locale of ['en','ar'] as const){
 test(`Workspace console ${width}px ${locale}`,async({page,request},info)=>{
  await page.setViewportSize({width,height:900});
  await signIn(page,request,'admin');
  try{
   await setLanguage(page,locale);
   await page.goto('/app/settings?panel=automation');
   await expect(page.locator('html')).toHaveAttribute('dir',locale==='ar'?'rtl':'ltr');
   const sections=page.getByRole('navigation',{name:locale==='ar'?'أقسام الإعدادات':'Settings sections',exact:true});
   const rules=locale==='ar'?'القواعد والجداول':'Rules and schedules';
   await expect(page.getByRole('heading',{name:rules,exact:true})).toBeVisible();
   const screenshot=info.outputPath('automation-settings.png');
   await page.screenshot({path:screenshot});
   await info.attach('Automation settings',{path:screenshot,contentType:'image/png'});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
   const toggle=page.getByRole('button',{name:locale==='ar'?'أقسام الإعدادات':'Settings sections',exact:true});
   if(width===390)await toggle.click();
   await expect(sections.getByRole('link',{name:rules,exact:true})).toHaveAttribute('aria-current','page');
   const company=locale==='ar'?'إعداد الشركة':'Company setup';
   await sections.getByRole('link',{name:company,exact:true}).focus();
   await page.keyboard.press('Enter');
   await expect(page).toHaveURL(/\/app\/settings\?panel=company$/);
   if(width===390)await toggle.click();
   await expect(sections.getByRole('link',{name:company,exact:true})).toHaveAttribute('aria-current','page');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }finally{
   await setLanguage(page,'en');
  }
 });
}
