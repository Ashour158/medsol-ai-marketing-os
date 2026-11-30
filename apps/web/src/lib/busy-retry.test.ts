import {describe,expect,it} from "vitest";
import {isBusy,retryAfterMs,withBusyRetry} from "./busy-retry";
const res=(status:number,retry?:string)=>new Response("{}",{status,headers:retry?{"retry-after":retry}:{}});
describe("busy retry",()=>{
 it("waits the server's Retry-After within bounds",()=>{
  expect(retryAfterMs("4")).toBe(4000);expect(retryAfterMs("600")).toBe(10000);expect(retryAfterMs(null)).toBe(2000);expect(retryAfterMs("soon")).toBe(2000);
  expect(isBusy(429)).toBe(true);expect(isBusy(503)).toBe(true);expect(isBusy(401)).toBe(false);
 });
 it("retries busy answers and stops at the first real answer or after the last try",async()=>{
  const waits:number[]=[];const sleep=async(ms:number)=>{waits.push(ms);};
  let n=0;const ok=await withBusyRetry(async()=>++n<3?res(429,"1"):res(200),sleep);
  expect(ok.status).toBe(200);expect(waits).toEqual([1000,1000]);
  let m=0;const busy=await withBusyRetry(async()=>{m++;return res(429);},sleep,2);
  expect(busy.status).toBe(429);expect(m).toBe(3);
  let k=0;expect((await withBusyRetry(async()=>{k++;return res(401);},sleep)).status).toBe(401);expect(k).toBe(1);
 });
});
