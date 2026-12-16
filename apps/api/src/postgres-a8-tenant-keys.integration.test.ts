import {expect,it} from 'vitest';
import {integrationRuntime} from './integration-runtime.test-helper.js';

// A8. ModelBudget uses organizationId itself as the primary key. AgencyGrant
// has two tenant columns. Neither has the pair that composite references use.
it.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('every public tenant record with an id has a usable tenant-first unique key',async()=>{
 const records=await integrationRuntime.$queryRaw<{name:string,qualified:boolean}[]>`
  SELECT c.relname::text AS name, EXISTS (
   SELECT 1 FROM pg_index i WHERE i.indrelid=c.oid AND i.indisunique AND i.indisvalid
   AND i.indimmediate AND i.indpred IS NULL AND i.indnkeyatts=2
   AND i.indkey[0]=org.attnum AND i.indkey[1]=id.attnum
  ) AS qualified
  FROM pg_class c
  JOIN pg_namespace n ON n.oid=c.relnamespace
  JOIN pg_attribute org ON org.attrelid=c.oid AND org.attname='organizationId' AND NOT org.attisdropped
  JOIN pg_attribute id ON id.attrelid=c.oid AND id.attname='id' AND NOT id.attisdropped
  WHERE n.nspname='public' AND c.relkind='r' ORDER BY name`;
 expect(records.length).toBeGreaterThanOrEqual(185);
 expect(records.filter(row=>!row.qualified).map(row=>row.name)).toEqual([]);
});
