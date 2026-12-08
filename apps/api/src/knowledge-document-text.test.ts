import {describe,expect,it} from 'vitest';
import {extractKnowledgeText} from './knowledge-document-text.js';

describe('WF71 knowledge formats',()=>{
 it('normalizes Markdown headings, line endings and links',()=>{
  expect(extractKnowledgeText('\uFEFF# Guide ##\r\n[Manual](https://example.invalid/manual)','text/markdown'))
   .toBe('Guide\nManual (https://example.invalid/manual)');
 });
 it('keeps a CSV header and handles quotes and embedded newlines',()=>{
  expect(extractKnowledgeText(' Name ,Region\r\n"North, Ltd","East\nCampus"','text/csv'))
   .toBe('Name,Region\n"North, Ltd","East\nCampus"');
 });
 it('rejects inconsistent CSV rows and files above the row cap',()=>{
  expect(()=>extractKnowledgeText('Name,Region\nNorth','text/csv')).toThrow('Inconsistent CSV column count');
  expect(()=>extractKnowledgeText('Name\n'+'North\n'.repeat(501),'text/csv')).toThrow('CSV row limit');
 });
 it('extracts HTML text, preserves inline words and drops script and style bodies',()=>{
  const html='<h1>Care &amp; access</h1><p title="x > y">Patient <b>guide</b> &#x2014; &#65;</p><style>div{}</style><script>alert(1)</script>';
  expect(extractKnowledgeText(html,'text/html')).toBe('Care & access\nPatient guide — A');
  expect(extractKnowledgeText('<p>Guide</p><script>unfinished','text/html')).toBe('Guide');
 });
});
