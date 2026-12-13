import {describe,expect,it} from 'vitest';
import {NotificationService} from './notification.service.js';
describe('notification sweep tenant paging',()=>{
 it('visits every tenant past the first page, in id order',async()=>{
  const ids=Array.from({length:1203},(_,i)=>'org-'+String(i).padStart(5,'0'));
  const db={$queryRaw:async(_s:unknown,after:string|null,take:number)=>ids.filter(id=>!after||id>after).slice(0,take).map(id=>({marketing_list_tenant_ids:id}))};
  const seen:string[]=[];
  for await(const t of new NotificationService(db as never).tenants(500))seen.push(t.id);
  expect(seen).toEqual(ids);
 });
});
