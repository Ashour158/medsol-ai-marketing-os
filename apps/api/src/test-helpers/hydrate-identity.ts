import type {PrismaClient} from '@prisma/client';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {withMarketingTenant} from '../prisma.service.js';
import {resolveEffectivePermissions} from '../effective-permissions.js';

/** Direct integration service callers exercise the same DB resolver as HTTP.
 * Production authorization does not import this helper. */
export function hydrateIdentityForTest(db:PrismaClient,identity:VerifiedIdentity){
 return withMarketingTenant(db,identity.organizationId,tx=>resolveEffectivePermissions(tx,identity));
}
