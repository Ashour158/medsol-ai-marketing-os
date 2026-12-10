import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import sharp from 'sharp';
import {X1WorkOperations} from './x1-work-operations.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const b64=(b:Buffer|string)=>Buffer.from(b).toString('base64');

/** Close-out round 2 (E32): briefs arrive as documents, text and images; labelled lines pre-fill the service's fields. */
describe.skipIf(!enabled)('Close-out round 2 E32 PostgreSQL: multimodal brief intake',()=>{
 const db=new PrismaClient(),org='e32-'+randomUUID(),other='e32-other-'+randomUUID();
 const dir=mkdtempSync(join(tmpdir(),'e32-store-'));
 const prev={dir:process.env.MARKETING_DOC_STORAGE_DIR,key:process.env.MARKETING_DOC_STORAGE_KEY};
 beforeAll(()=>{process.env.MARKETING_DOC_STORAGE_DIR=dir;process.env.MARKETING_DOC_STORAGE_KEY=randomBytes(32).toString('base64');});
 afterAll(async()=>{process.env.MARKETING_DOC_STORAGE_DIR=prev.dir;process.env.MARKETING_DOC_STORAGE_KEY=prev.key;rmSync(dir,{recursive:true,force:true});await db.$disconnect();});
 it('stages files, extracts text and image facts, proposes fields with sources, and links files to the raised request',async()=>{
  await db.organization.createMany({data:[{id:org,name:'E32'},{id:other,name:'E32 other'}]});
  const actor=async(o:string)=>{const u=await withMarketingTenant(db,o,tx=>tx.user.create({data:{organizationId:o,email:randomUUID()+'@example.invalid',name:'u',role:'ADMIN',oidcSubject:randomUUID()}}));
   const i={organizationId:o,userId:u.id,subject:u.oidcSubject!,email:u.email,role:u.role};await hydrateIdentityForTest(db,i);return i;};
  const maker=await actor(org),requester=await actor(org),foreign=await actor(other);
  const w=new X1WorkOperations(integrationRuntime);
  const service=await w.catalog(maker,{name:'Creative brief',policy:{id:'elapsed',version:1,mode:'ELAPSED',targetMinutes:60,warningMinutes:15,calendar:null,pauseReasons:[]},
   requiredFields:['objective','audience','deadline'],defaultAssigneeRole:'ADMIN',enabled:true,expectedVersion:0});
  const pdf=await PDFDocument.create(),page=pdf.addPage([400,300]),font=await pdf.embedFont(StandardFonts.Helvetica);
  page.drawText('Objective: Grow physio bookings by 20%',{x:20,y:250,size:12,font});
  page.drawText('Deadline: 2027-03-01',{x:20,y:230,size:12,font});
  const pdfBytes=Buffer.from(await pdf.save());
  const png=await sharp({create:{width:40,height:20,channels:3,background:{r:18,g:77,b:131}}}).png().toBuffer();
  await expect(w.intake(requester,{serviceId:service.id,files:[{name:'fake.pdf',mime:'application/pdf',dataBase64:b64('hello')}]})).rejects.toThrow('does not match');
  await expect(w.intake(foreign,{serviceId:service.id,files:[{name:'n.txt',mime:'text/plain',dataBase64:b64('Audience: x')}]})).rejects.toThrow('Service not found');
  const r=await w.intake(requester,{serviceId:service.id,text:'Audience: Busy adults in Cairo',files:[
   {name:'brief.pdf',mime:'application/pdf',dataBase64:b64(pdfBytes)},{name:'moodboard.png',mime:'image/png',dataBase64:b64(png)}]});
  expect(r.proposals.objective).toMatchObject({value:'Grow physio bookings by 20%',source:'brief.pdf'});
  expect(r.proposals.deadline).toMatchObject({value:'2027-03-01',source:'brief.pdf'});
  expect(r.proposals.audience).toMatchObject({value:'Busy adults in Cairo',source:'Typed brief'});
  expect(r).toMatchObject({missing:[],ocrUsed:false,modelUsed:false,externalEffectsAuthorized:false});
  const image=r.attachments.find(a=>a.kind==='IMAGE')!;
  expect(image.imageMeta).toMatchObject({width:40,height:20,format:'png',palette:['#204080'],ocr:false});
  expect(r.attachments.find(a=>a.kind==='DOCUMENT')!.textChars).toBeGreaterThan(20);
  // Stored encrypted: the file on disk is not the original bytes.
  const row=await withMarketingTenant(db,org,tx=>tx.workRequestAttachment.findFirstOrThrow({where:{organizationId:org,id:image.id}}));
  expect(row.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  const ids=r.attachments.map(a=>a.id);
  const details=Object.fromEntries(Object.entries(r.proposals).map(([k,v])=>[k,v.value]));
  await expect(w.request(maker,{serviceId:service.id,title:'Not my files',details,attachmentIds:ids})).rejects.toThrow('your own files');
  const req=await w.request(requester,{serviceId:service.id,title:'Spring physio push',details,attachmentIds:ids});
  expect(req).toMatchObject({attachments:2});
  expect(await withMarketingTenant(db,org,tx=>tx.workRequestAttachment.count({where:{organizationId:org,requestId:req.id}}))).toBe(2);
  await expect(w.request(requester,{serviceId:service.id,title:'Reuse the files',details,attachmentIds:ids})).rejects.toThrow('once');
  expect(await withMarketingTenant(db,other,tx=>tx.workRequestAttachment.count({where:{organizationId:other}}))).toBe(0);
 },60_000);
});
