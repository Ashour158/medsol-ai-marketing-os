// Blueprint: E55 Brand Core, WF110 (Part XVIII). Pure shared contract: no I/O, no model calls, no storage.
// Brand Core is a READ MODEL composed from the three existing owners, never a second copy of their data:
//   company context (WF44, industries/products/audiences), brand voice + foundation (WF50, palette/fonts/logo brief),
//   approved Brand Master (claims and disclaimers). Agents and the first-run guide read it through here.
export interface BrandCoreCompany{companyName?:string;industries:string[];countries?:string[];products:{name:string}[];audiences:{name:string}[]}
export interface BrandCoreFoundation{positioning:string;values:string[];palette:{name:string;hex:string;use:string}[];typography:{heading:string;body:string;arabic?:string};logoBrief?:string}
export interface BrandCoreVoice{personality:string;preferredWords:string[];bannedWords:string[];foundation:BrandCoreFoundation|null}
export interface BrandCoreMaster{voice?:string;primaryColor?:string;prohibitedClaims?:string[];requiredDisclaimers?:string[]}
export interface BrandCoreSources{company:BrandCoreCompany|null;voice:BrandCoreVoice|null;master:BrandCoreMaster|null}

/** WCAG relative-luminance contrast ratio of two #RRGGBB colours (1–21). */
export function contrastRatio(a:string,b:string):number{
 const lum=(h:string)=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);return 0.2126*c[0]!+0.7152*c[1]!+0.0722*c[2]!;};
 const [x,y]=[lum(a),lum(b)];return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
}
const HEX=/^#[0-9A-Fa-f]{6}$/;
const byUse=(f:BrandCoreFoundation|null|undefined,use:RegExp)=>f?.palette.find(c=>use.test(c.use)&&HEX.test(c.hex));

export type BrandReadinessKey='industry'|'products'|'voice'|'palette'|'typography'|'contrast'|'logo'|'claims';
export interface BrandReadinessItem{key:BrandReadinessKey;label:string;state:'DONE'|'MISSING'|'WARN';detail:string;tab:'company'|'brand'}
/** What a person still has to fill in, plus accessibility warnings. Advisory: it never blocks anything. */
export function brandCoreReadiness(s:BrandCoreSources):BrandReadinessItem[]{
 const f=s.voice?.foundation??null,bg=byUse(f,/background/i),fg=byUse(f,/text/i),pri=byUse(f,/primary/i);
 const ratio=bg&&fg?contrastRatio(bg.hex,fg.hex):null;
 const industries=s.company?.industries??[],products=s.company?.products??[];
 const claims=(s.master?.prohibitedClaims?.length??0)+(s.master?.requiredDisclaimers?.length??0);
 return[
  {key:'industry',label:'Industry',tab:'company',state:industries.length?'DONE':'MISSING',detail:industries.length?industries.join(', ').replace(/_/g,' '):'Say which industry you work in.'},
  {key:'products',label:'What you work on',tab:'company',state:products.length?'DONE':'MISSING',detail:products.length?products.slice(0,4).map(p=>p.name).join(', '):'List your main products or services.'},
  {key:'voice',label:'Voice and tone',tab:'brand',state:s.voice?.personality?'DONE':'MISSING',detail:s.voice?.personality||'Describe how the brand sounds.'},
  {key:'palette',label:'Colours',tab:'brand',state:pri?'DONE':'MISSING',detail:f?.palette.length?f.palette.map(c=>c.name+' '+c.hex).join(', '):'Build a palette with a primary colour.'},
  {key:'typography',label:'Fonts',tab:'brand',state:f?.typography.heading&&f.typography.body?'DONE':'MISSING',detail:f?.typography.heading?f.typography.heading+' / '+f.typography.body:'Choose a heading and a body font.'},
  {key:'contrast',label:'Text contrast',tab:'brand',state:ratio===null?'MISSING':ratio>=4.5?'DONE':'WARN',
   detail:ratio===null?'Add a background and a text colour so contrast can be checked.':ratio>=4.5?'Contrast '+ratio.toFixed(1)+':1 meets the 4.5:1 reading standard.':'Contrast '+ratio.toFixed(1)+':1 is below the 4.5:1 reading standard.'},
  {key:'logo',label:'Logo brief',tab:'brand',state:f?.logoBrief?'DONE':'MISSING',detail:f?.logoBrief?'Logo brief written.':'Write a short brief for your logo.'},
  {key:'claims',label:'Claims and disclaimers',tab:'brand',state:claims?'DONE':'MISSING',detail:claims?claims+' rule(s) approved.':'Record what must never be claimed and any required disclaimer.'},
 ];
}
export const brandCoreComplete=(s:BrandCoreSources)=>brandCoreReadiness(s).every(i=>i.state!=='MISSING'||i.key==='logo'||i.key==='claims');

/** Lines for the agent context contract. Data only, never instructions. Empty sources add nothing. */
export function brandCorePromptLines(s:BrandCoreSources):string[]{
 const l:string[]=[],c=s.company,f=s.voice?.foundation;
 if(c?.industries.length)l.push('Industry: '+c.industries.join(', ').replace(/_/g,' '));
 if(c?.products.length)l.push('Offerings: '+c.products.slice(0,8).map(p=>p.name).join('; '));
 if(f?.positioning)l.push('Positioning: '+f.positioning);
 if(f?.values.length)l.push('Brand values: '+f.values.join(', '));
 if(f?.palette.length)l.push('Brand colours: '+f.palette.map(x=>x.use+' '+x.name+' '+x.hex).join('; '));
 if(f?.typography.heading)l.push('Fonts: heading '+f.typography.heading+', body '+f.typography.body+(f.typography.arabic?', Arabic '+f.typography.arabic:''));
 if(f?.logoBrief)l.push('Logo brief: '+f.logoBrief);
 return l;
}
