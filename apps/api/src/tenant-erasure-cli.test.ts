import {describe,expect,it} from 'vitest';
import {parseErasureArgs} from './tenant-erasure-cli.js';
describe('tenant erasure command',()=>{
 it('is a dry run unless --execute is given and needs org, request and operator',()=>{
  expect(parseErasureArgs(['--org','t1','--request','r1','--operator','Ops On-call'])).toEqual({organizationId:'t1',requestId:'r1',operator:'Ops On-call',execute:false,exportAcknowledged:false});
  expect(parseErasureArgs(['--org','t1','--request','r1','--operator','x y z','--execute','--export-acknowledged'])).toMatchObject({execute:true,exportAcknowledged:true});
  expect(()=>parseErasureArgs(['--org','t1'])).toThrow(/Usage/);
 });
});

import {purgeTenantMedia} from './s3-versioned-media-store.js';
describe('R5c S3 media purge on offboarding',()=>{
 it('deletes every version under the tenant prefix only, and reports versions still under object lock',async()=>{
  const sent:{name:string;input:Record<string,unknown>}[]=[];
  const s3={send:async(cmd:{constructor:{name:string};input:Record<string,unknown>})=>{
   sent.push({name:cmd.constructor.name,input:cmd.input});
   if(cmd.constructor.name==='ListObjectVersionsCommand')return cmd.input.KeyMarker?{Versions:[{Key:'tenants/org-a/creative-source/c',VersionId:'v3'}],IsTruncated:false}:
    {Versions:[{Key:'tenants/org-a/creative-source/a',VersionId:'v1'},{Key:'tenants/org-a/creative-source/b',VersionId:'v2'},{Key:'tenants/org-b/x',VersionId:'z'}],IsTruncated:true,NextKeyMarker:'k',NextVersionIdMarker:'m'};
   if(cmd.input.VersionId==='v2')throw new Error('AccessDenied: object is WORM protected by Object Lock retention');
   if(cmd.input.VersionId==='v3')throw new Error('socket hang up');
   return{};
  }};
  const r=await purgeTenantMedia(s3 as never,'bucket','org-a');
  expect(r).toEqual({prefix:'tenants/org-a/',deleted:1,retained:[{key:'tenants/org-a/creative-source/b',versionId:'v2'}],failed:[{key:'tenants/org-a/creative-source/c',versionId:'v3',error:'Error socket hang up'}],complete:false});
  expect(sent.filter(c=>c.name==='DeleteObjectCommand').map(c=>c.input.Key)).not.toContain('tenants/org-b/x');
  await expect(purgeTenantMedia(s3 as never,'bucket','../org')).rejects.toThrow();
 });
});
