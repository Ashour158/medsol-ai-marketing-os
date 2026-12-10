import {describe,expect,it} from 'vitest';
import {NotificationService} from './notification.service.js';
describe('notification sweep tenant paging',()=>{
 it('visits every tenant past the first page, in id order',async()=>{
  const ids=Array.from({length:1203},(_,i)=>'org-'+String(i).padStart(5,'0'));
  const db={organization:{findMany:async({where,take}:{where:{id?:{gt:string}};take:number})=>ids.filter(id=>!where.id||id>where.id.gt).slice(0,take).map(id=>({id}))}};
  const seen:string[]=[];
  for await(const t of new NotificationService(db as never).tenants(500))seen.push(t.id);
  expect(seen).toEqual(ids);
 });
});
