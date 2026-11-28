import {legacyRoleTemplate,permissionDefinition,type PermissionId} from '@medsol/contracts';
import {hasMarketingPermission} from './marketing-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';

/**
 * Launch fallback for fine-grained permissions until C1's resolver (custom tenant
 * roles) is merged: the identity's legacy role template, intersected with the
 * coarse permissions the identity already holds, so it is never looser than today.
 */
export function fallbackFinePermissions(identity:Pick<VerifiedIdentity,'role'>):PermissionId[]{
 return legacyRoleTemplate(identity.role).permissions.filter(p=>hasMarketingPermission(identity as VerifiedIdentity,permissionDefinition(p).legacy));
}
export function holdsFine(identity:Pick<VerifiedIdentity,'role'>,permission:PermissionId):boolean{
 return fallbackFinePermissions(identity).includes(permission);
}
