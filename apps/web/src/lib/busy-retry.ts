/** Requests refused for load (429) or a briefly unavailable API (503) are retried after the server's Retry-After, a few times. */
export const isBusy=(status:number)=>status===429||status===503;
export function retryAfterMs(header:string|null,fallbackSeconds=2,maxSeconds=10){
 const s=header!==null&&/^\d+$/.test(header.trim())?Number(header):fallbackSeconds;
 return Math.min(maxSeconds,Math.max(1,s))*1000;
}
export async function withBusyRetry(fetcher:()=>Promise<Response>,sleep:(ms:number)=>Promise<void>=ms=>new Promise(r=>setTimeout(r,ms)),tries=3){
 let res=await fetcher();
 for(let i=0;i<tries&&isBusy(res.status);i++){await sleep(retryAfterMs(res.headers.get("retry-after")));res=await fetcher();}
 return res;
}
