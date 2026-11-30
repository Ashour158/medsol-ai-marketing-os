import {describe,expect,it} from 'vitest';
import {extractBriefFields,labelsFor,paletteOf,parseBriefFiles,sniffBriefFile} from './brief-intake.js';
const b64=(s:string|Buffer)=>Buffer.from(s).toString('base64');
describe('Close-out round 2 E32 brief intake rules',()=>{
 it('checks real file signatures, not names',()=>{
  expect(sniffBriefFile(Buffer.from('%PDF-1.7 ...'),'application/pdf')).toBe('DOCUMENT');
  expect(()=>sniffBriefFile(Buffer.from('not a pdf'),'application/pdf')).toThrow('does not match');
  expect(sniffBriefFile(Buffer.from('Objective: grow'),'text/plain')).toBe('TEXT');
  expect(()=>sniffBriefFile(Buffer.from([0x41,0,0x42]),'text/plain')).toThrow('does not match');
  expect(()=>sniffBriefFile(Buffer.from('x'),'application/zip')).toThrow('Unsupported');
  expect(()=>parseBriefFiles([])).toThrow('1 to 5');
  expect(()=>parseBriefFiles([{name:'a.txt',mime:'text/plain',dataBase64:b64('hi'),extra:1}])).toThrow();
  expect(parseBriefFiles([{name:'../etc/passwd',mime:'text/plain',dataBase64:b64('Audience: adults')}])[0]!.name).toBe('.._etc_passwd');
 });
 it('fills required fields from labelled lines, with their source, and reports the rest as missing',()=>{
  expect(labelsFor('targetAudience')).toContain('target audience');
  expect(labelsFor('deadline')).toContain('due date');
  const r=extractBriefFields([{source:'Typed brief',text:'Title: Spring push'},{source:'brief.pdf',text:'Intro\n- Goal: Grow bookings by 20%\n  in Cairo and Giza\nDue date - 2027-03-01\nBudget: EGP 50,000'}],
   ['objective','deadline','budget','audience']);
  expect(r.proposals.objective).toEqual({value:'Grow bookings by 20% in Cairo and Giza',source:'brief.pdf',line:2,label:'Goal'});
  expect(r.proposals.deadline!.value).toBe('2027-03-01');
  expect(r.proposals.budget!.value).toBe('EGP 50,000');
  expect(r.missing).toEqual(['audience']);
  expect(r.modelUsed).toBe(false);
 });
 it('derives a stable palette from pixels',()=>{
  const px=new Uint8Array([255,0,0, 250,5,5, 0,0,255]);
  expect(paletteOf(px,3)).toEqual(['#ff0000','#0000ff']);
 });
});
