// Blueprint: E14
import {afterEach,describe,expect,it} from 'vitest';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {
 VIDEO_BYTES_DIR_ENV,byteIdentical,digestOfText,persistVideoBytes,readDurableVideoBytes,
 readPersistedVideo,readPersistedVideoBytes,sha256Hex
} from './video-byte-readback.js';

/** A known file on disk: EBML header with DocType webm, the Segment id at the header end, then a
 * deterministic payload. Container-header fixture only, deliberately not a decoded video. */
function knownWebmFile(bytes=4120):Buffer{
 const header=Buffer.from('1a45dfa38b428681014282847765626d18538067','hex');
 const body=Buffer.alloc(bytes-header.length);
 for(let i=0;i<body.length;i++)body[i]=(i*37+11)&0xff;
 return Buffer.concat([header,body]);
}
const dirs:string[]=[];
function scratch(){
 const dir=mkdtempSync(join(tmpdir(),'e14-video-readback-'));dirs.push(dir);return dir;
}
const originalDir=process.env[VIDEO_BYTES_DIR_ENV];
afterEach(()=>{
 if(originalDir===undefined)delete process.env[VIDEO_BYTES_DIR_ENV];
 else process.env[VIDEO_BYTES_DIR_ENV]=originalDir;
 for(const dir of dirs.splice(0))rmSync(dir,{recursive:true,force:true});
});

describe('E14 persistent video byte readback',()=>{
 it('reads the persisted bytes back byte-identically and matches an independent sha256sum of a known file',()=>{
  const dir=scratch(),path=join(dir,'known.webm'),known=knownWebmFile();
  writeFileSync(path,known,{mode:0o600});
  // Independent tool: the checksum of the known file comes from sha256sum, not from this code.
  const external=execFileSync('sha256sum',[path],{encoding:'utf8'}).trim().split(/\s+/)[0]!;
  expect(external).toMatch(/^[a-f0-9]{64}$/);
  const expected='sha256:'+external;
  const persisted=readFileSync(path).toString('base64');
  const readBack=readPersistedVideo(persisted,{digest:expected});
  expect(readBack.digest).toBe(expected);
  expect(readBack.sizeBytes).toBe(known.length);
  expect(byteIdentical(readBack.bytes,known)).toBe(true);
  expect(Buffer.compare(readBack.bytes,readFileSync(path))).toBe(0);
  expect(readBack.storedDigest).toBe(digestOfText(persisted));
  expect(readBack.readbackSource).toBe('DB_BASE64');
  expect(readBack.objectVersion).toBe('offline-db-video-v1');
 });

 it('refuses a single changed byte, a truncated store, a non-canonical encoding and a mismatched digest',()=>{
  const known=knownWebmFile(),expected='sha256:'+sha256Hex(known),persisted=known.toString('base64');
  expect(readPersistedVideo(persisted,{digest:expected}).digest).toBe(expected);
  const changed=Buffer.from(known);changed[200]=(changed[200]!+1)&0xff;
  expect(()=>readPersistedVideo(changed.toString('base64'),{digest:expected}))
   .toThrow('Readback SHA-256 differs from the recorded rendition digest');
  expect(()=>readPersistedVideo(known.subarray(0,99).toString('base64'),{digest:expected}))
   .toThrow('Persisted video byte size outside acceptance range');
  expect(()=>readPersistedVideo(persisted+'\n',{digest:expected}))
   .toThrow('Persisted video bytes are not canonical base64');
  expect(()=>readPersistedVideo(persisted,{digest:'sha256:'+'0'.repeat(64)}))
   .toThrow('Readback SHA-256 differs from the recorded rendition digest');
  const notWebm=Buffer.from(known);notWebm[0]=0x00;
  expect(()=>readPersistedVideo(notWebm.toString('base64'),{digest:'sha256:'+sha256Hex(notWebm)}))
   .toThrow('Persisted video container no longer verifies');
 });

 it('persists durable bytes content-addressed and reads them back from disk, not from the database copy',async()=>{
  const dir=scratch();process.env[VIDEO_BYTES_DIR_ENV]=dir;
  const known=knownWebmFile(),hex=sha256Hex(known);
  expect(await persistVideoBytes(known)).toBe(hex);
  expect(readFileSync(join(dir,hex)).subarray(0,4).toString('hex')).toBe('1a45dfa3');
  expect(byteIdentical(await readDurableVideoBytes(hex),known)).toBe(true);
  expect(await persistVideoBytes(known)).toBe(hex); // idempotent: the same bytes are one file
  const readBack=await readPersistedVideoBytes(known.toString('base64'),{digest:'sha256:'+hex});
  expect(readBack).toMatchObject({readbackSource:'DURABLE_BYTES',objectVersion:'offline-durable-bytes-v1',sizeBytes:known.length});
  expect(byteIdentical(readBack.bytes,known)).toBe(true);
 });

 it('refuses durable bytes that no longer match their checksum, are missing, or sit in a relative directory',async()=>{
  const dir=scratch();process.env[VIDEO_BYTES_DIR_ENV]=dir;
  const known=knownWebmFile(),hex=sha256Hex(known),persisted=known.toString('base64');
  await persistVideoBytes(known);
  const tampered=Buffer.from(known);tampered[300]=(tampered[300]!+7)&0xff;
  writeFileSync(join(dir,hex),tampered,{mode:0o600});
  await expect(readPersistedVideoBytes(persisted,{digest:'sha256:'+hex}))
   .rejects.toThrow('Durable media bytes do not match their checksum');
  rmSync(join(dir,hex));
  await expect(readPersistedVideoBytes(persisted,{digest:'sha256:'+hex}))
   .rejects.toThrow('Durable media bytes missing for this revision');
  process.env[VIDEO_BYTES_DIR_ENV]='relative/media';
  expect(()=>readPersistedVideo(persisted,{digest:'sha256:'+hex})).not.toThrow();
  await expect(readPersistedVideoBytes(persisted,{digest:'sha256:'+hex}))
   .rejects.toThrow(VIDEO_BYTES_DIR_ENV+' must be an absolute path');
 });

 it('falls back to the database copy and says so when no durable store is configured',async()=>{
  delete process.env[VIDEO_BYTES_DIR_ENV];
  const known=knownWebmFile(),expected='sha256:'+sha256Hex(known);
  expect(await persistVideoBytes(known)).toBeNull();
  const readBack=await readPersistedVideoBytes(known.toString('base64'),{digest:expected});
  expect(readBack).toMatchObject({readbackSource:'DB_BASE64',objectVersion:'offline-db-video-v1'});
 });
});
