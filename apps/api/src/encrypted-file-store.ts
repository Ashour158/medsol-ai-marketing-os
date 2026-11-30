import {ConflictException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {constants} from 'node:fs';
import {mkdir,open,unlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import {openFile,sealFile,storageKey} from './y2-admin-domain.js';

/** Encrypted file storage for rendered outputs, beside the Y2 document vault (same key, separate folder). */
const renderDir=()=>{const d=process.env.MARKETING_DOC_STORAGE_DIR;if(!d||!d.startsWith('/'))throw new ConflictException('Document storage directory not configured');return resolve(d,'rendered');};
const aad=(org:string,id:string,mime:string)=>JSON.stringify(['render',org,id,mime]);
export async function store(org:string,id:string,mime:string,bytes:Buffer){
 const dir=renderDir();await mkdir(dir,{recursive:true,mode:0o700});
 const key=randomUUID(),f=await open(resolve(dir,key),constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{await f.writeFile(sealFile(bytes,storageKey(),aad(org,id,mime)));await f.sync();}finally{await f.close();}
 return key;
}
export async function load(row:{organizationId:string;id:string;mime:string;storageKey:string;digest:string;size:number}){
 if(!/^[a-f0-9-]{36}$/.test(row.storageKey))throw new ConflictException('Invalid file reference');
 const f=await open(resolve(renderDir(),row.storageKey),constants.O_RDONLY|constants.O_NOFOLLOW);
 try{return openFile(await f.readFile(),storageKey(),aad(row.organizationId,row.id,row.mime),row.digest.replace(/^sha256:/,''),row.size);}
 finally{await f.close();}
}

// Close-out Z6b: remove an artifact whose metadata transaction never committed.
export async function discardUncommittedArtifact(key:string){
 if(!/^[a-f0-9-]{36}$/.test(key))throw new ConflictException('Invalid file reference');
 await unlink(resolve(renderDir(),key));
}
