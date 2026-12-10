import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe,expect,it} from 'vitest';
import {TARGET_BLUEPRINT_VERSION,TARGET_COUNTS,getBlueprintV2Inventory} from './blueprint-v2.js';

// Guards the blueprint document against drifting from the typed registry (Part XVII phase 0).
const root=fileURLToPath(new URL('../../../',import.meta.url));
const read=(p)=>readFileSync(join(root,p),'utf8');
const MB='docs/blueprint-v2/MASTER_BLUEPRINT.md';
const doc=read(MB);
const lines=doc.split('\n');
const lineOf=(re)=>lines.findIndex(l=>re.test(l))+1;
const V=TARGET_BLUEPRINT_VERSION;
const fail=(file,line,want,got)=>`${file}:${line} expected ${want} but found ${got}`;

const ROMAN=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX'];
const rank=(l)=>ROMAN.indexOf(l);
/** Expand a part-table first column ("I–V", "VI, VI-B", "XVII") into the heading labels it covers. */
function rowLabels(cell){
 const out=[];
 for(const piece of cell.split(',').map(s=>s.trim()).filter(Boolean)){
  const range=piece.match(/^([IVX]+)[–-]([IVX]+)$/);
  if(range&&rank(range[1])>=0&&rank(range[2])>=0){for(let i=rank(range[1]);i<=rank(range[2]);i++)out.push(ROMAN[i]);}
  else out.push(piece.toUpperCase());
 }
 return out;
}

describe('blueprint document matches the registry',()=>{
 it('title names the registry version',()=>{
  const n=lineOf(/^## Enterprise Master Blueprint v/);
  expect(lines[n-1],fail(MB,n,`v${V} in the H2 title`,lines[n-1]??'')).toContain(`v${V}`);
 });
 it('version line starts with the registry version',()=>{
  const n=lineOf(/^\*\*Version:\*\*/);
  expect(lines[n-1].startsWith(`**Version:** ${V}`),fail(MB,n,`**Version:** ${V}`,lines[n-1].slice(0,40))).toBe(true);
 });
 it('README heading and link text name the same version',()=>{
  const rl=read('README.md').split('\n');
  const h=rl.findIndex(l=>/^## Blueprint v/.test(l));
  expect(rl[h],fail('README.md',h+1,`Blueprint v${V}`,rl[h]??'')).toContain(`Blueprint v${V}`);
  const k=rl.findIndex(l=>/\[Master Blueprint v/.test(l));
  expect(rl[k],fail('README.md',k+1,`Master Blueprint v${V}`,rl[k]??'')).toContain(`[Master Blueprint v${V}`);
  const c=rl.findIndex(l=>/logical engines/.test(l));
  expect(rl[c],fail('README.md',c+1,`${TARGET_COUNTS.engines} engines and ${TARGET_COUNTS.workflows} workflows`,rl[c]??'')).toContain(`**${TARGET_COUNTS.engines} logical engines**, **${TARGET_COUNTS.workflows} workflow families**`);
 });
 it('"How to read it" counts match TARGET_COUNTS and the highest workflow',()=>{
  const n=lineOf(/^\*\*How to read it:\*\*/);
  const l=lines[n-1];
  const top=Math.max(...getBlueprintV2Inventory().workflows.map(w=>Number(w.id.slice(2))));
  // Part XVII registers ids past a contiguous run (WF100, WF101), so the highest id is a floor, not the count.
  expect(top).toBeGreaterThanOrEqual(TARGET_COUNTS.workflows);
  const want=`**${TARGET_COUNTS.engines} engines, ${TARGET_COUNTS.workflows} workflow families (WF01–WF${String(top).padStart(2,'0')}),`;
  expect(l.includes(want),fail(MB,n,want,l.slice(l.indexOf('**50')>=0?l.indexOf('**50'):0,(l.indexOf('**50')>=0?l.indexOf('**50'):0)+90))).toBe(true);
 });
 it('part table covers every Part heading, both ways',()=>{
  const headings=lines.map((l,i)=>({l,n:i+1})).filter(x=>/^# part /i.test(x.l))
   .map(x=>({label:x.l.match(/^# part ([IVX]+(?:-[A-Z])?)\b/i)[1].toUpperCase(),n:x.n}));
  expect(headings.length).toBeGreaterThan(10);
  const rows=lines.map((l,i)=>({l,n:i+1})).filter(x=>/^\| [IVX][IVX,\s–-]*(?:-B)?[IVX,\s–-]* \|/.test(x.l)&&x.n<40);
  const rowOf=new Map();
  for(const r of rows)for(const lab of rowLabels(r.l.split('|')[1].trim()))rowOf.set(lab,[...(rowOf.get(lab)??[]),r.n]);
  for(const h of headings){
   const hit=rowOf.get(h.label)??[];
   expect(hit.length,fail(MB,h.n,`Part ${h.label} in exactly one part-table row`,`${hit.length} rows`)).toBe(1);
  }
  const have=new Set(headings.map(h=>h.label));
  for(const [lab,at] of rowOf)expect(have.has(lab),fail(MB,at[0],`a "# Part ${lab}" heading`,'none in the document')).toBe(true);
 });
});
