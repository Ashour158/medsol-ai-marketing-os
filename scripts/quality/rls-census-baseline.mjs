/**
 * Single rule for every gate that consumes the R3-N FORCE RLS census.
 * The 187-table count is a FLOOR (tables may be added by new tranches, never
 * silently dropped), and every tenant-owned table must remain FORCE RLS with
 * zero uncovered tables. Exact-count pinning broke CI on every new table.
 */
export const RLS_BASELINE_TENANT_TABLES=187;
export function isFullyForcedCensus(inv){
 const n=inv?.tenantTableCount;
 return Number.isInteger(n)&&n>=RLS_BASELINE_TENANT_TABLES&&
  inv.forceRlsTenantTableCount===n&&inv.uncoveredTenantTableCount===0;
}
export function isForcedTableCount(n){return Number.isInteger(n)&&n>=RLS_BASELINE_TENANT_TABLES;}
