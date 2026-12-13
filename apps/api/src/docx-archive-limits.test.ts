import {describe,expect,it} from 'vitest';
import {DOCX_LIMITS,DOCX_MIME,docxArchiveIssues,extractDocumentText} from './media-render.js';

/** A one-part stored ZIP whose central directory declares whatever sizes the test wants. */
function zipDeclaring(declaredUncompressed:number,parts=1){
 const name=Buffer.from('word/document.xml'),body=Buffer.from('<w:t>hello</w:t>');
 const locals:Buffer[]=[],centrals:Buffer[]=[];let offset=0;
 for(let i=0;i<parts;i++){
  const local=Buffer.alloc(30+name.length+body.length);
  local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt32LE(body.length,18);local.writeUInt32LE(body.length,22);
  local.writeUInt16LE(name.length,26);name.copy(local,30);body.copy(local,30+name.length);
  const central=Buffer.alloc(46+name.length);
  central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);
  central.writeUInt32LE(body.length,20);central.writeUInt32LE(declaredUncompressed,24);central.writeUInt16LE(name.length,28);
  central.writeUInt32LE(offset,42);name.copy(central,46);
  locals.push(local);centrals.push(central);offset+=local.length;
 }
 const dir=Buffer.concat(centrals),end=Buffer.alloc(22);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(parts,8);end.writeUInt16LE(parts,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...locals,dir,end]);
}

describe('DOCX archive pre-scan (review F-03)',()=>{
 it('accepts an ordinary archive',()=>{
  expect(docxArchiveIssues(zipDeclaring(16))).toEqual([]);
 });
 it('refuses a part that declares it expands past the per-part limit',()=>{
  expect(docxArchiveIssues(zipDeclaring(DOCX_LIMITS.entryUncompressedBytes+1))[0]).toContain('expands to more than 30 MB');
 });
 it('refuses many parts whose declared sizes add up past the total limit',()=>{
  const each=20*1024*1024;
  expect(docxArchiveIssues(zipDeclaring(each,3))[0]).toContain('expands to more than 50 MB');
 });
 it('refuses too many parts, a missing directory and a damaged one',()=>{
  expect(docxArchiveIssues(zipDeclaring(1,DOCX_LIMITS.entries+1))[0]).toContain('more than 1000 parts');
  expect(docxArchiveIssues(Buffer.from('not a zip at all, just bytes'))[0]).toContain('not a valid archive');
  const damaged=zipDeclaring(16);damaged.writeUInt32LE(0xdeadbeef,damaged.length-22+16);
  expect(docxArchiveIssues(damaged)[0]).toContain('damaged');
 });
 it('refuses ZIP64 markers instead of trusting them',()=>{
  const z=zipDeclaring(16);z.writeUInt16LE(0xffff,z.length-22+10);
  expect(docxArchiveIssues(z)[0]).toContain('ZIP64');
 });
 it('stops the extractor before it decompresses a declared bomb',async()=>{
  await expect(extractDocumentText(zipDeclaring(700*1024*1024),DOCX_MIME)).rejects.toThrow('expands to more than');
 });
});
