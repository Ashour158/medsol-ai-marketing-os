import {NextResponse,type NextRequest} from "next/server";
import {documentPolicy} from "./lib/document-policy";

export function middleware(request:NextRequest){
 const nonce=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
 const policy=documentPolicy(nonce);
 // Next reads the request CSP while rendering its framework and bootstrap scripts.
 const headers=new Headers(request.headers);
 headers.set("Content-Security-Policy",policy);
 headers.set("x-nonce",nonce);
 const response=NextResponse.next({request:{headers}});
 response.headers.set("Content-Security-Policy",policy);
 return response;
}
