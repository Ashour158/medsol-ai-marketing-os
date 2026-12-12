import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
 CAMEL_KEYWORD_RULES,CAMEL_PROPERTY_RULES,CSS_KEYWORD_RULES,CSS_PROPERTY_RULES,
 addedLinesFromDiff,compareBaseline,formatViolation,scanSource,sourceFiles,
} from '../../scripts/direction-scan.mjs';
import type {Baseline,Violation} from '../../scripts/direction-scan.mjs';

// The Arabic surface is real: the shell renders dir="rtl" for Arabic operators. A style that
// positions by physical side (marginLeft, text-align:right, left:-10000px) does not flip with it,
// so the screen breaks in Arabic and nothing catches it until a reviewer reads the RTL page.
// This test is the rule: apps/web/src may not gain a new physical directional declaration.
// The rule itself lives in apps/web/scripts/direction-scan.mjs, the same module the CLI
// (apps/web/scripts/direction-check.mjs) runs, so the test and the gate cannot disagree.
// The convention a new screen follows: apps/web/scripts/README-direction.md.

const libDir=fileURLToPath(new URL('.',import.meta.url));
const webRoot=resolve(libDir,'../..');
const repoRoot=resolve(webRoot,'../..');
const toRepoPath=(abs:string)=>relative(repoRoot,abs).split(sep).join('/');
const baseline=JSON.parse(readFileSync(resolve(webRoot,'scripts/direction-baseline.json'),'utf8')) as Baseline;
const scanned=sourceFiles(resolve(webRoot,'src'));
const violations:Violation[]=scanned.flatMap((file)=>scanSource(toRepoPath(file),readFileSync(file,'utf8')));

describe('direction rule: no new physical directional declaration',()=>{
 it('states the baseline it enforces, so the gate is not invisible',()=>{
  const recorded=Object.values(baseline.files).reduce(
   (sum,tokens)=>sum+Object.values(tokens).reduce((a,b)=>a+b,0),0);
  const files=new Set(violations.map((v)=>v.file));
  console.log('direction baseline: '+recorded+' physical declaration(s) accepted across '+
   Object.keys(baseline.files).length+' file(s); apps/web/src now holds '+violations.length+
   ' across '+files.size+' file(s)');
  // A walk that found nothing would make every check below vacuous.
  expect(scanned.length).toBeGreaterThan(200);
  expect(recorded).toBe(baseline.total);
 });
 it('adds no physical directional declaration beyond the baseline',()=>{
  const {added}=compareBaseline(violations,baseline);
  expect(added.map((a)=>a.file+' '+a.token+': baseline '+a.budget+', found '+a.count)).toEqual([]);
 });
 it('names the logical property to use instead for every violation it reports',()=>{
  expect(violations.filter((v)=>!v.logical||v.logical===v.token).map(formatViolation)).toEqual([]);
 });
 it('reports file, line and column',()=>{
  expect(violations.filter((v)=>!v.file||v.line<1||v.column<1).map((v)=>JSON.stringify(v))).toEqual([]);
 });
});

describe('direction rule: the detector is not vacuous',()=>{
 it('flags physical keys and values in a style object',()=>{
  const source=[
   'const style={',
   '  marginLeft:4,',
   '  paddingRight:2,',
   '  textAlign:"right",',
   '  left:0,',
   '};',
  ].join('\n');
  expect(scanSource('apps/web/src/x.tsx',source).map((v)=>v.line+' '+v.token+' -> '+v.logical)).toEqual([
   '2 marginLeft -> marginInlineStart',
   '3 paddingRight -> paddingInlineEnd',
   '4 textAlign:"right" -> textAlign:"end"',
   '5 left -> insetInlineStart',
  ]);
 });
 it('leaves logical properties, data keys, comments and copy alone',()=>{
  const source=[
   'const style={marginInlineStart:4,textAlign:"end",direction:"rtl"};',
   'const data={left:"a",right:"b"};',
   '// marginLeft:4 in a comment',
   '/* paddingRight:2 */',
   'const copy="marginLeft: 4";',
   'const el=<p>Don\'t move the marginLeft here</p>;',
  ].join('\n');
  expect(scanSource('apps/web/src/x.tsx',source).map(formatViolation)).toEqual([]);
 });
 it('flags physical declarations in a stylesheet, including values',()=>{
  const source='.a{padding-left:8px;text-align:right;margin-inline-start:4px;background-position:right 11px center}';
  expect(scanSource('apps/web/src/x.css',source).map((v)=>v.token+' -> '+v.logical)).toEqual([
   'padding-left -> padding-inline-start',
   'text-align:right -> end',
  ]);
 });
 it('maps every physical property it knows to a distinct logical one',()=>{
  const logicalStylesheet=/^(margin|padding|border)-(inline|start|end)|^inset-inline/;
  const logicalStyleObject=/(Inline|Start|End)/;
  for(const [physical,replacement] of CSS_PROPERTY_RULES){
   expect(replacement).not.toBe(physical);
   expect(replacement).toMatch(logicalStylesheet);
  }
  for(const [physical,replacement] of CAMEL_PROPERTY_RULES){
   expect(replacement).not.toBe(physical);
   expect(replacement).toMatch(logicalStyleObject);
  }
  for(const rules of [CSS_KEYWORD_RULES,CAMEL_KEYWORD_RULES])
   for(const [property,values] of rules){
    expect(property+' '+values.left).toMatch(/\S/);
    expect(property+' '+values.right).toMatch(/\S/);
    expect(values.left).not.toBe(values.right);
   }
 });
 it('reads only added lines from a diff, so an untouched violation is not charged to the author',()=>{
  const diff=[
   'diff --git a/apps/web/src/a.tsx b/apps/web/src/a.tsx',
   '--- a/apps/web/src/a.tsx',
   '+++ b/apps/web/src/a.tsx',
   '@@ -10,0 +11,2 @@',
   '+  marginLeft:4,',
   '+  marginTop:4,',
   'diff --git a/apps/web/src/b.css b/apps/web/src/b.css',
   '--- a/apps/web/src/b.css',
   '+++ /dev/null',
  ].join('\n');
  expect([...addedLinesFromDiff(diff)]).toEqual([['apps/web/src/a.tsx',new Set([11,12])]]);
 });
});
