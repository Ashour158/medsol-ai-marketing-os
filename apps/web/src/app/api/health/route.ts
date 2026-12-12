import {NextResponse} from 'next/server';

/** Build identity for release verification: a full commit SHA, or "unknown". */
function buildCommit(){
 const raw=(process.env.MARKETING_BUILD_SHA??'').trim().toLowerCase();
 return /^[0-9a-f]{7,40}$/.test(raw)?raw:'unknown';
}

/** Public infrastructure probe: no credentials, tenant data, or session cookies. */
export async function GET(){
 const commit=buildCommit();
 try{
  const api=new URL('/readyz',process.env.MARKETING_API_INTERNAL_URL??'http://localhost:3001');
  const response=await fetch(api,{cache:'no-store',signal:AbortSignal.timeout(3000)});
  if(!response.ok)throw Error('API not ready');
  return NextResponse.json({status:'ready',frontend:'reachable',api:'ready',
   independentAcceptanceVerified:false,productionCertified:false,commit},{
   status:200,headers:{'cache-control':'no-store'}
  });
 }catch{
  return NextResponse.json({status:'unready',frontend:'reachable',api:'unavailable',
   independentAcceptanceVerified:false,productionCertified:false,commit},{
   status:503,headers:{'cache-control':'no-store'}
  });
 }
}
