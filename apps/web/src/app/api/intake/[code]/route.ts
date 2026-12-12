// Blueprint: WF32
import {NextRequest,NextResponse} from "next/server";
import {sameOrigin} from "../../../../lib/marketing-auth";
import {clientKey,isTrackingCode} from "../../../../lib/tracking-links";

/** WF32 hosted intake submit. Session-less: forwards only the form fields to the public API route
 * POST /public/links/:code/form-submissions. The tenant is derived server-side from the code; no cookie,
 * token or tenant id is sent, and the API's refusal status and Retry-After are passed through unchanged
 * so the page can say what actually happened. */
const apiBase=process.env.MARKETING_API_INTERNAL_URL??"http://localhost:3001";
export async function POST(request:NextRequest,{params}:{params:Promise<{code:string}>}){
 const {code}=await params;
 if(!isTrackingCode(code))return NextResponse.json({message:"Link not found"},{status:404});
 if(!sameOrigin(request))return NextResponse.json({message:"Cross-origin form submission refused"},{status:403});
 const text=await request.text();
 if(text.length>4000)return NextResponse.json({message:"Form too large"},{status:413});
 let body:unknown;try{body=JSON.parse(text);}catch{return NextResponse.json({message:"Invalid form"},{status:400});}
 const res=await fetch(new URL("/public/links/"+code+"/form-submissions",apiBase),{method:"POST",cache:"no-store",
  headers:{"content-type":"application/json","x-lead-client":clientKey(request.headers.get("x-forwarded-for"),request.headers.get("x-real-ip"))},
  body:JSON.stringify(body)});
 const out=await res.text();
 const headers:Record<string,string>={"content-type":"application/json"};
 const retry=res.headers.get("retry-after");if(retry)headers["retry-after"]=retry;
 return new NextResponse(out||"{}",{status:res.status,headers});
}
