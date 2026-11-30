import {ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {createHash,randomUUID} from 'node:crypto';
import {promisify} from 'node:util';
import {gzip} from 'node:zlib';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {audit,authorize,exact,identifier,json,offline} from './x1-work-planning-domain.js';
import {discardUncommittedArtifact} from './encrypted-file-store.js';
import {load,store} from './y6-rendering.service.js';
import {loadVaultBytes} from './y2-admin-operations.js';
import {OMITTED_PORTABLE_DATA,PORTABLE_TENANT_DATA,PORTABLE_TENANT_OPTIONAL_DATA,PORTABLE_TENANT_OPTIONAL_FIELDS} from './tenant-export-schema.js';

const mime='application/gzip';
const maxRows=10000;
const maxSourceBytes=40_000_000;
const maxArchiveBytes=15_000_000;
const maxFileRows=500;
const zip=promisify(gzip);
const checksum=(bytes:Buffer|string)=>'sha256:'+createHash('sha256').update(bytes).digest('hex');

type FileSource={organizationId:string;id:string;name:string;mime:string;storageKey:string;digest:string;size:number};
type PortableFile=FileSource&{dataset:string;vault?:boolean};

const metadata={
 id:true,name:true,mime:true,size:true,digest:true,manifest:true,createdAt:true,createdBy:true,
} satisfies Prisma.TenantPortableArchiveSelect;

function quoteIdentifier(value:string){
 if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(value))throw new Error('Invalid export schema identifier');
 return Prisma.raw('"'+value+'"');
}

export class TenantPortableExport{
 constructor(private readonly db:PrismaService){}

 async list(identity:VerifiedIdentity,query:unknown){
  exact(query,[]);
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   await authorize(tx,identity,'settings:manage');
   const archives=await tx.tenantPortableArchive.findMany({
    where:{organizationId:identity.organizationId},select:metadata,orderBy:{createdAt:'desc'},take:50,
   });
   return {archives,deletionExecuted:false,...offline};
  });
 }

 async create(identity:VerifiedIdentity,raw:unknown){
  exact(raw,[]);
  const organizationId=identity.organizationId;
  const id=randomUUID();
  const exportedAt=new Date().toISOString();
  const snapshot=await withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,identity,'settings:manage');
   let sourceBytes=0;
   const datasets:{name:string;count:number;digest:string;records:string}[]=[];
   const columnsPresent=await tx.$queryRaw<{table_name:string;column_name:string}[]>`
    SELECT table_name::text AS table_name,column_name::text AS column_name
    FROM information_schema.columns WHERE table_schema='public'
   `;
   const tables=new Map<string,Set<string>>();
   for(const {table_name,column_name} of columnsPresent){
    const columns=tables.get(table_name)??new Set<string>();
    columns.add(column_name);
    tables.set(table_name,columns);
   }
   const optional=Object.entries(PORTABLE_TENANT_OPTIONAL_DATA).filter(([name])=>tables.has(name));
   for(const [name,fields] of [...Object.entries(PORTABLE_TENANT_DATA),...optional]){
    const key=name==='Organization'?'id':'organizationId';
    const order=name==='ModelBudget'?'organizationId':'id';
    const additional=(PORTABLE_TENANT_OPTIONAL_FIELDS[name]??[]).filter(field=>tables.get(name)?.has(field));
    const columns=Prisma.join([...fields,...additional].map(quoteIdentifier));
    const rows=await tx.$queryRaw<{row:string}[]>(Prisma.sql`
     SELECT to_jsonb(selected)::text AS row FROM (
      SELECT ${columns} FROM ${quoteIdentifier(name)} WHERE ${quoteIdentifier(key)}=${organizationId}
      ORDER BY ${quoteIdentifier(order)} LIMIT ${maxRows+1}
     ) AS selected
    `);
    if(rows.length>maxRows)throw new ConflictException('Portable archive row limit exceeded for '+name);
    const records='['+rows.map(row=>row.row).join(',')+']';
    sourceBytes+=Buffer.byteLength(records);
    if(sourceBytes>maxSourceBytes)throw new ConflictException('Portable archive source size exceeds its limit');
    datasets.push({name,count:rows.length,digest:checksum(records),records});
   }
   const files=await this.files(tx,organizationId);
   if(files.reduce((size,file)=>size+file.size,sourceBytes)>maxSourceBytes)
    throw new ConflictException('Portable archive file size exceeds its limit');
   return {datasets,files};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});

  const files=[];
  for(const source of snapshot.files){
   const contents=source.vault?await loadVaultBytes(source):await load(source);
   const {dataset,id:sourceId,name,mime:mediaType,digest,size}=source;
   files.push({dataset,sourceId,name,mediaType,digest,size,base64:contents.toString('base64')});
  }
  const manifest={
   format:'medsol-tenant-portability',version:1,exportedAt,
   datasets:snapshot.datasets.map(({name,count,digest})=>({name,count,digest})),
   files:files.map(({base64:_,...entry})=>entry),
   omittedDatasets:OMITTED_PORTABLE_DATA,
   omittedFiles:['Withdrawn vault files','Files held by external providers'],
   deletionExecuted:false,
  };
  const datasets=snapshot.datasets.map(({name,records})=>JSON.stringify(name)+':'+records).join(',');
  const archive=await zip('{"manifest":'+JSON.stringify(manifest)+',"datasets":{'+datasets+'},"files":'+JSON.stringify(files)+'}');
  if(archive.length>maxArchiveBytes)throw new ConflictException('Portable archive exceeds the downloadable size limit');
  const digest=checksum(archive);
  const storageKey=await store(organizationId,id,mime,archive);
  try{
   return await withMarketingTenant(this.db,organizationId,async tx=>{
    await authorize(tx,identity,'settings:manage');
    const saved=await tx.tenantPortableArchive.create({
     data:{id,organizationId,mime,storageKey,name:'tenant-export-'+exportedAt.slice(0,10)+'-'+id.slice(0,8)+'.json.gz',
      manifest:json(manifest),size:archive.length,digest,createdBy:identity.userId},
     select:metadata,
    });
    await audit(tx,identity,'TENANT_PORTABLE_EXPORT','TenantPortableArchive',id,{
     digest,archiveSize:archive.length,datasetCount:snapshot.datasets.length,fileCount:files.length,deletionExecuted:false,
    });
    return {...saved,deletionExecuted:false,...offline};
   });
  }catch(error){
   await discardUncommittedArtifact(storageKey).catch(()=>undefined);
   throw error;
  }
 }

 async download(identity:VerifiedIdentity,idInput:unknown,query:unknown){
  exact(query,[]);
  const id=identifier(idInput),organizationId=identity.organizationId;
  const archive=await withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,identity,'settings:manage');
   const found=await tx.tenantPortableArchive.findFirst({where:{organizationId,id}});
   if(!found)throw new NotFoundException('Tenant archive not found');
   return found;
  });
  const bytes=await load(archive);
  await withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,identity,'settings:manage');
   await audit(tx,identity,'TENANT_PORTABLE_DOWNLOAD','TenantPortableArchive',id,{digest:archive.digest,deletionExecuted:false});
  });
  return {id,name:archive.name,mime:archive.mime,digest:archive.digest,base64:bytes.toString('base64'),deletionExecuted:false,...offline};
 }

 private async files(tx:Prisma.TransactionClient,organizationId:string):Promise<PortableFile[]>{
  const select={id:true,organizationId:true,name:true,mime:true,digest:true,storageKey:true,size:true};
  const [rendered,vault,tracks,intake]=await Promise.all([
   tx.renderedArtifact.findMany({where:{organizationId},select,orderBy:{id:'asc'},take:maxFileRows+1}),
   tx.knowledgeVaultFile.findMany({where:{organizationId,status:{not:'REVOKED'}},select,orderBy:{id:'asc'},take:maxFileRows+1}),
   tx.motionAudioTrack.findMany({where:{organizationId},select,orderBy:{id:'asc'},take:maxFileRows+1}),
   tx.workRequestAttachment.findMany({where:{organizationId},select,orderBy:{id:'asc'},take:maxFileRows+1}),
  ]);
  if(rendered.length+vault.length+tracks.length+intake.length>maxFileRows)
   throw new ConflictException('Portable archive file count exceeds its limit');
  return [
   ...rendered.map(row=>({...row,dataset:'RenderedArtifact'})),
   ...vault.map(row=>({...row,dataset:'KnowledgeVaultFile',vault:true})),
   ...tracks.map(row=>({...row,dataset:'MotionAudioTrack'})),
   ...intake.map(row=>({...row,dataset:'WorkRequestAttachment'})),
  ];
 }
}
