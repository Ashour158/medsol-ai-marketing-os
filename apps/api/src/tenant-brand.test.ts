import {describe,expect,it,vi} from 'vitest';
import {TenantBrandService} from './tenant-brand.service.js';
import {ForbiddenException} from '@nestjs/common';
import {permissionForMarketingRoute,hasMarketingPermission} from './marketing-permissions.js';
const future=()=>new Date(Date.now()+7*86400_000).toISOString();
function setup(){
 const tx:any={
  $queryRaw:vi.fn().mockResolvedValue([{x:true}]),
  brand:{create:vi.fn().mockImplementation(async({data}:any)=>data),
   findFirst:vi.fn().mockResolvedValue({id:'brand-1'})},
    agencyGrant:{findUnique:vi.fn().mockResolvedValue(null),
   create:vi.fn().mockImplementation(async({data}:any)=>data),
   findFirst:vi.fn().mockResolvedValue({id:'grant-1',clientOrganizationId:'tenant-a',
    status:'ACTIVE',version:1}),
   updateMany:vi.fn().mockResolvedValue({count:1})},
  auditEvent:{create:vi.fn().mockResolvedValue({})}
 };
 const db:any={...tx,user:{findFirst:vi.fn().mockResolvedValue({role:'ADMIN'})},
  $transaction:vi.fn(async(cb:any)=>cb(tx))};
 const roles:any={assertActorPermission:vi.fn().mockResolvedValue(undefined)};
 return{tx,db,roles,service:new TenantBrandService(db,roles)};
}
describe('R1 authoritative brand and revocable agency scope',()=>{
 it('creates a brand only within trusted tenant scope and records its audit',async()=>{
  const {tx,service}=setup();
  const r=await service.createBrand('tenant-a','operator-1',{slug:'Research-Labs',name:'Research Labs'});
  expect(r).toMatchObject({organizationId:'tenant-a',slug:'research-labs',status:'ACTIVE',
   externalEffectsAuthorized:false});
  expect(tx.brand.create).toHaveBeenCalledWith({data:expect.objectContaining({
   organizationId:'tenant-a',createdBy:'operator-1'})});
  expect(tx.auditEvent.create).toHaveBeenCalledWith({data:expect.objectContaining({
   action:'BRAND_REGISTERED',organizationId:'tenant-a'})});
  await expect(service.createBrand('tenant-a','operator-1',{slug:'../../bad',name:'x'}))
   .rejects.toThrow('Brand slug');
 });
 it('limits agency rights to non-external, non-publishable actions with finite expiry',async()=>{
  const {tx,service}=setup();
  const r=await service.grantAgency('tenant-a','operator-1',{
   agencyOrganizationId:'agency-b',brandId:'brand-1',
   actions:['CAMPAIGN_READ','REVIEW_COMMENT'],expiresAt:future()});
  expect(r).toMatchObject({brandId:'brand-1',agencyOrganizationId:'agency-b',
   status:'ACTIVE',externalEffectsAuthorized:false});
  expect(tx.agencyGrant.create).toHaveBeenCalledWith({data:expect.objectContaining({
   clientOrganizationId:'tenant-a',agencyOrganizationId:'agency-b',brandId:'brand-1'})});
  await expect(service.grantAgency('tenant-a','operator-1',{agencyOrganizationId:'tenant-a',
   brandId:'brand-1',actions:['CAMPAIGN_READ'],expiresAt:future()}))
   .rejects.toThrow('separate tenants');
  await expect(service.grantAgency('tenant-a','operator-1',{agencyOrganizationId:'agency-b',
   brandId:'brand-1',actions:['PUBLISH_SOCIAL'],expiresAt:future()}))
   .rejects.toThrow('Only non-publishing');
 });
 it('rejects unknown agency or foreign brand without creating a permission',async()=>{
  const {tx,service}=setup();
  tx.brand.findFirst.mockResolvedValueOnce(null);
  await expect(service.grantAgency('tenant-a','operator-1',{agencyOrganizationId:'agency-b',
   brandId:'foreign-brand',actions:['CAMPAIGN_READ'],expiresAt:future()}))
   .rejects.toThrow('not found');
  expect(tx.agencyGrant.create).not.toHaveBeenCalled();
 });
 it('refuses a second active grant for the same agency and brand, but renews after revocation without reactivating history',async()=>{
  const {tx,service}=setup();
  const body={agencyOrganizationId:'agency-b',brandId:'brand-1',actions:['CAMPAIGN_READ'],expiresAt:future()};
  tx.agencyGrant.findFirst.mockResolvedValueOnce({id:'grant-live',status:'ACTIVE',version:1,expiresAt:new Date(Date.now()+86400000)});
  await expect(service.grantAgency('tenant-a','operator-1',body)).rejects.toThrow('already covers');
  expect(tx.agencyGrant.create).not.toHaveBeenCalled();
  // Revoked history: no active row; the new grant is a separate record and is audited as a renewal.
  tx.agencyGrant.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({id:'grant-old'});
  await service.grantAgency('tenant-a','operator-1',body);
  expect(tx.agencyGrant.create).toHaveBeenCalledTimes(1);
  expect(tx.auditEvent.create).toHaveBeenLastCalledWith(expect.objectContaining({data:expect.objectContaining({action:'AGENCY_GRANT_RENEWED'})}));
 });
 it('writes a CAS-fenced audited revocation and treats replay as no-op',async()=>{
  const {tx,service}=setup();
  const result=await service.revokeAgency('tenant-a','operator-1','grant-1',
   'Agency engagement ended by approved commercial decision');
  expect(result).toEqual({grantId:'grant-1',revoked:true,replay:false,authorityChanged:true});
  expect(tx.agencyGrant.updateMany).toHaveBeenCalledWith(expect.objectContaining({
   where:expect.objectContaining({clientOrganizationId:'tenant-a',status:'ACTIVE',version:1})}));
  tx.agencyGrant.findFirst.mockResolvedValueOnce({id:'grant-1',
   clientOrganizationId:'tenant-a',status:'REVOKED',version:2});
  expect(await service.revokeAgency('tenant-a','operator-1','grant-1',
   'Agency engagement ended by approved commercial decision')).toMatchObject({replay:true});
  expect(tx.auditEvent.create).toHaveBeenCalledTimes(1);
 });
 it('resolves narrow read-only agency scope only for an active member, approved role and live client brand',async()=>{
  const {db,service,tx,roles}=setup();
  tx.agencyGrant.findFirst=vi.fn().mockResolvedValue({id:'grant-id',version:1,actions:['CAMPAIGN_READ'],
   expiresAt:new Date(Date.now()+86400_000)});
  tx.brand.findFirst=vi.fn().mockResolvedValue({id:'brand-1'});
  const actor={organizationId:'agency-b',userId:'agency-user',
   subject:'oidc-agency-user',role:'ADMIN',email:'agency@example.invalid'};
  expect(await service.resolveAgencyReadScope(actor,'tenant-a','brand-1','CAMPAIGN_READ')).toMatchObject({authorized:true,
    brandId:'brand-1',externalEffectsAuthorized:false});
  expect(await service.resolveAgencyReadScope(actor,'tenant-a','brand-1','PUBLISH_SOCIAL')).toEqual({authorized:false});
  roles.assertActorPermission.mockRejectedValueOnce(
   new ForbiddenException('Marketing permission denied'));
  expect(await service.resolveAgencyReadScope(actor,'tenant-a','brand-1',
   'CAMPAIGN_READ')).toEqual({authorized:false});
  roles.assertActorPermission.mockRejectedValueOnce(
   new ForbiddenException('OIDC user disabled'));
  expect(await service.resolveAgencyReadScope(actor,'tenant-a','brand-1',
   'CAMPAIGN_READ')).toEqual({authorized:false});
  expect(await service.resolveAgencyReadScope(
   {...actor,organizationId:'tenant-a'},'tenant-a','brand-1','CAMPAIGN_READ'))
   .toEqual({authorized:false});
  expect(tx.agencyGrant.findFirst).toHaveBeenCalledWith(expect.objectContaining({
   where:expect.objectContaining({agencyOrganizationId:'agency-b',
    clientOrganizationId:'tenant-a',brandId:'brand-1',status:'ACTIVE'})}));
 });
 it('lets any portfolio reader list brands (the controller narrows it to their grants) but keeps grants admin-only',()=>{
  expect(permissionForMarketingRoute('GET','/marketing/tenancy/brands')).toBe('READ_PORTFOLIO');
  expect(permissionForMarketingRoute('GET','/marketing/tenancy/agency-grants')).toBe('READ_TENANCY');
 });
 it('permits only tenant admins to manage tenant/agency scopes',()=>{
  expect(permissionForMarketingRoute('POST','/marketing/tenancy/brands')).toBe('MANAGE_TENANT');
  expect(permissionForMarketingRoute('POST','/marketing/tenancy/agency-grants/grant-1/revoke'))
   .toBe('MANAGE_TENANT');
  expect(permissionForMarketingRoute('GET','/marketing/tenancy/agency-grants'))
   .toBe('READ_TENANCY');
  expect(hasMarketingPermission({role:'ADMIN'} as any,'MANAGE_TENANT')).toBe(true);
  expect(hasMarketingPermission({role:'MARKETING_DIRECTOR'} as any,'MANAGE_TENANT')).toBe(false);
  expect(hasMarketingPermission({role:'VIEWER'} as any,'READ_TENANCY')).toBe(false);
  expect(()=>permissionForMarketingRoute('DELETE','/marketing/tenancy/agency-grants/grant-1'))
   .toThrow('not in the permission registry');
 });
});
