import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {NotificationService} from './notification.service.js';
import {ReportingService} from './reporting.service.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import {withMarketingTenant} from './prisma.service.js';
const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('K2 PostgreSQL derived notifications and reporting',()=>{
 it('derives idempotent, permission-targeted notifications and tenant-scoped reports and schedules',async()=>{
  const db=new PrismaClient();
  const a='k2-a-'+randomUUID(),b='k2-b-'+randomUUID();
  const ids={admin:'admin-'+randomUUID(),maker:'maker-'+randomUUID(),viewer:'viewer-'+randomUUID(),other:'other-'+randomUUID()};
  const ident=(id:string,org:string,role:string)=>({userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id});
  const admin=ident(ids.admin,a,'ADMIN'),maker=ident(ids.maker,a,'MARKETING_MANAGER'),viewer=ident(ids.viewer,a,'VIEWER'),other=ident(ids.other,b,'ADMIN');
  try{
   await db.organization.createMany({data:[{id:a,name:'K2 tenant A'},{id:b,name:'K2 tenant B'}]});
   await db.user.createMany({data:[
    {id:ids.admin,organizationId:a,email:admin.email,name:'Admin',role:'ADMIN',oidcSubject:admin.subject},
    {id:ids.maker,organizationId:a,email:maker.email,name:'Maker',role:'MARKETING_MANAGER',oidcSubject:maker.subject},
    {id:ids.viewer,organizationId:a,email:viewer.email,name:'Viewer',role:'VIEWER',oidcSubject:viewer.subject},
    {id:ids.other,organizationId:b,email:other.email,name:'Other',role:'ADMIN',oidcSubject:other.subject}]});
   for(const actor of [admin,maker,viewer,other])await withMarketingTenant(db,actor.organizationId,tx=>resolveEffectivePermissions(tx,actor));
   const approval=await db.approval.create({data:{organizationId:a,objectType:'Campaign',objectId:'c-'+randomUUID(),requiredAuthority:'HUMAN_MARKETING_AUTHORITY',
    riskLevel:'R2',requestedBy:ids.maker,scopeExpiresAt:new Date(Date.now()+3600_000)}});
   await db.incidentResponse.create({data:{organizationId:a,kind:'OUTBOX_DEAD_LETTER',sourceId:'src-'+randomUUID(),occurrenceAt:new Date()}});
   const notes=new NotificationService(db as any),reports=new ReportingService(db as any);
   const first=await notes.sweep(a,new Date(),true);
   expect(first.created).toBeGreaterThanOrEqual(3);
   expect((await notes.sweep(a,new Date(),true)).created).toBe(0); // idempotent
   const adminInbox=await notes.list(admin,{});
   expect(adminInbox.items.map(i=>i.type)).toEqual(expect.arrayContaining(['approval.requested','approval.expiring','incident.opened']));
   expect(adminInbox.authorizesActions).toBe(false);
   // maker requested the approval: never asked to approve it; viewer cannot approve or see incidents
   expect((await notes.list(maker,{})).items.some(i=>i.type==='approval.requested')).toBe(false);
   expect((await notes.list(viewer,{})).items.filter(i=>!i.type.startsWith('moment.'))).toEqual([]);
   // tenant B only ever sees notifications derived from its own records (e.g. calendar moments), never tenant A's
   expect((await notes.list(other,{})).items.filter(i=>!i.type.startsWith('moment.'))).toEqual([]);
   // decided approval notifies only the requester
   await db.approval.update({where:{id:approval.id},data:{decision:'APPROVED',decidedBy:ids.admin,decidedAt:new Date(),rationale:'Independent review'}});
   await notes.sweep(a,new Date(),true);
   expect((await notes.list(maker,{})).items.map(i=>i.type)).toContain('approval.decided');
   // read state is per user and per tenant
   const one=adminInbox.items[0]!.id;
   expect((await notes.markRead(other,{ids:[one]})).updated).toBe(0);
   expect((await notes.markRead(admin,{ids:[one]})).updated).toBe(1);
   expect((await notes.markRead(admin,{all:true})).updated).toBeGreaterThan(0);
   expect((await notes.unreadCount(admin)).unreadCount).toBe(0);
   // critical events cannot be muted; preferences are versioned
   await expect(notes.savePreferences(admin,{preferences:{'incident.opened':[]},expectedVersion:0})).rejects.toThrow('cannot be muted');
   expect((await notes.savePreferences(admin,{preferences:{'approval.expiring':[]},expectedVersion:0})).version).toBe(1);
   await expect(notes.savePreferences(admin,{preferences:{},expectedVersion:0})).rejects.toThrow('changed');
   // reports are tenant-scoped and permission-checked
   const sla=await reports.run(admin,'approvals-sla',{});
   expect(sla.summary.requested).toBe(1);
   expect((await reports.run(other,'approvals-sla',{})).summary.requested).toBe(0);
   await expect(reports.run(viewer,'audit-activity',{})).rejects.toThrow('audit:view');
   expect((await reports.run(viewer,'marketing-moments',{from:'2026-12-01',to:'2026-12-31',countries:'AE'})).rows.some(r=>r.name==='UAE National Day (Eid Al Etihad)')).toBe(true);
   // schedules: recipients must be active users of the tenant; delivery re-checks permission
   await expect(reports.createSchedule(admin,{reportId:'approvals-sla',cadence:'DAILY',recipients:[ids.other]})).rejects.toThrow('Recipients');
   await expect(reports.createSchedule(viewer,{reportId:'approvals-sla',cadence:'DAILY'})).rejects.toThrow('reports:manage');
   await expect(reports.createSchedule(admin,{reportId:'approvals-sla',cadence:'DAILY',recipients:[ids.admin,ids.viewer]})).rejects.toThrow('cannot view this report');
   const s=await reports.createSchedule(admin,{reportId:'approvals-sla',cadence:'DAILY',recipients:[ids.admin]});
   await db.reportSchedule.update({where:{id:s.id},data:{nextRunAt:new Date(Date.now()-60_000)}});
   await notes.sweep(a,new Date(),true);
   expect((await notes.list(admin,{unread:'1'})).items.some(i=>i.type==='report.ready'&&i.link?.startsWith('/app/reports?report=approvals-sla'))).toBe(true);
   expect((await notes.list(viewer,{})).items.some(i=>i.type==='report.ready')).toBe(false);
   expect((await db.reportSchedule.findUnique({where:{id:s.id}}))!.nextRunAt.getTime()).toBeGreaterThan(Date.now());
   expect((await reports.disableSchedule(admin,s.id)).enabled).toBe(false);
   expect(await db.auditEvent.count({where:{organizationId:a,action:{in:['REPORT_SCHEDULE_CREATED','REPORT_SCHEDULE_DISABLED']}}})).toBe(2);
  }finally{
   await db.notification.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.notificationPreference.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.reportSchedule.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.incidentResponse.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.approval.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
   await db.auditEvent.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.user.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.organization.deleteMany({where:{id:{in:[a,b]}}}).catch(()=>undefined);
   await db.$disconnect();
  }
 },90000);
});
