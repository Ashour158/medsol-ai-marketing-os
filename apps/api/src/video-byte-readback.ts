// Blueprint: E14
import {BadRequestException,ConflictException} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {mkdir,open} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {isOfflineWebm} from './offline-webm.js';

/** E14 persistent video byte-readback.
 *
 * The persisted video representation is the exact canonical base64 text stored on the
 * creative revision. Readback has to prove four separate things before any evidence is
 * written: the stored text is the canonical encoding (so nothing was trimmed, padded or
 * re-encoded), the bytes are still inside the accepted bounds, the container header still
 * verifies, and SHA-256 over the read-back bytes equals the recorded rendition digest.
 *
 * When a durable byte store is configured, the same bytes are also written once at save
 * time as a content-addressed file and read back from disk, so readback proves byte
 * identity against durable bytes rather than only against the database copy.
 */
export const VIDEO_READBACK_MIN_BYTES=100;
export const VIDEO_READBACK_MAX_BYTES=1_048_576;
export const VIDEO_BYTES_DIR_ENV='MARKETING_MEDIA_BYTES_DIR';

export const sha256Hex=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
export const sha256Digest=(bytes:Uint8Array)=>'sha256:'+sha256Hex(bytes);
export const digestOfText=(text:string)=>'sha256:'+createHash('sha256').update(text,'utf8').digest('hex');

export type VideoReadbackSource='DB_BASE64'|'DURABLE_BYTES';
export interface VideoReadback{
 bytes:Buffer;digest:string;sizeBytes:number;
 /** SHA-256 of the persisted text itself, so the stored representation is checkable too. */
 storedDigest:string;
 readbackSource:VideoReadbackSource;objectVersion:string;
}

/** Constant-time-in-shape byte comparison: no early exit on the first differing byte. */
export function byteIdentical(left:Uint8Array,right:Uint8Array){
 if(left.byteLength!==right.byteLength)return false;
 let difference=0;
 for(let i=0;i<left.byteLength;i++)difference|=(left[i]!^right[i]!);
 return difference===0;
}

/** Byte-identical readback of the persisted representation. Never trusts a caller digest. */
export function readPersistedVideo(storedBase64:unknown,expected:{digest:string}):VideoReadback{
 if(typeof storedBase64!=='string'||!storedBase64)
  throw new BadRequestException('Persisted video bytes required');
 if(!/^[A-Za-z0-9+/]+={0,2}$/.test(storedBase64))
  throw new BadRequestException('Persisted video bytes are not canonical base64');
 const bytes=Buffer.from(storedBase64,'base64');
 if(bytes.toString('base64')!==storedBase64)
  throw new BadRequestException('Persisted video bytes are not canonical base64');
 if(bytes.length<VIDEO_READBACK_MIN_BYTES||bytes.length>VIDEO_READBACK_MAX_BYTES)
  throw new BadRequestException('Persisted video byte size outside acceptance range');
 if(!isOfflineWebm(bytes))
  throw new BadRequestException('Persisted video container no longer verifies');
 const digest=sha256Digest(bytes);
 if(digest!==expected.digest)
  throw new ConflictException('Readback SHA-256 differs from the recorded rendition digest');
 return{bytes,digest,sizeBytes:bytes.length,storedDigest:digestOfText(storedBase64),
  readbackSource:'DB_BASE64',objectVersion:'offline-db-video-v1'};
}

/** Deployment-configured durable byte directory. Absent means the database copy is the only store. */
export function videoBytesDir():string|null{
 const configured=process.env[VIDEO_BYTES_DIR_ENV];
 if(!configured)return null;
 if(!configured.startsWith('/'))
  throw new ConflictException(VIDEO_BYTES_DIR_ENV+' must be an absolute path');
 return resolve(configured);
}

/** Writes bytes once, content-addressed by their SHA-256, then reads them back and compares them. */
export async function persistVideoBytes(bytes:Uint8Array):Promise<string|null>{
 const dir=videoBytesDir();
 if(!dir)return null;
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<VIDEO_READBACK_MIN_BYTES)
  throw new BadRequestException('Persisted video bytes required');
 const hex=sha256Hex(bytes),target=join(dir,hex);
 await mkdir(dir,{recursive:true,mode:0o700});
 try{
  const file=await open(target,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
  try{await file.writeFile(bytes);await file.sync();}finally{await file.close();}
 }catch(e){
  // Content-addressed: an existing identical file is the expected state, anything else is a store fault.
  if((e as NodeJS.ErrnoException).code!=='EEXIST')
   throw new ConflictException('Durable media byte store unavailable');
 }
 const readBack=await readDurableVideoBytes(hex);
 if(!byteIdentical(readBack,bytes))
  throw new ConflictException('Durable media byte store returned different bytes');
 return hex;
}

/** Reads durable bytes by checksum and refuses anything that does not hash to its own name. */
export async function readDurableVideoBytes(hexDigest:unknown):Promise<Buffer>{
 const dir=videoBytesDir();
 if(!dir)throw new ConflictException('Durable media byte store is not configured');
 if(typeof hexDigest!=='string'||!/^[a-f0-9]{64}$/.test(hexDigest))
  throw new BadRequestException('Invalid media byte reference');
 const file=await open(join(dir,hexDigest),constants.O_RDONLY|constants.O_NOFOLLOW).catch(()=>{
  throw new ConflictException('Durable media bytes missing for this revision');});
 try{
  const bytes=await file.readFile();
  if(sha256Hex(bytes)!==hexDigest)
   throw new ConflictException('Durable media bytes do not match their checksum');
  return bytes;
 }finally{await file.close();}
}

/** Full readback: canonical persisted text, then byte identity against the durable copy when configured. */
export async function readPersistedVideoBytes(storedBase64:unknown,expected:{digest:string}):Promise<VideoReadback>{
 const readBack=readPersistedVideo(storedBase64,expected);
 const dir=videoBytesDir();
 if(!dir)return readBack;
 const durable=await readDurableVideoBytes(expected.digest.replace(/^sha256:/,''));
 if(!byteIdentical(durable,readBack.bytes))
  throw new ConflictException('Durable media bytes differ from the persisted revision bytes');
 return{...readBack,readbackSource:'DURABLE_BYTES',objectVersion:'offline-durable-bytes-v1'};
}
