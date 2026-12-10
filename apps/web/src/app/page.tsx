import {redirect} from "next/navigation";

/** Part XVI (WF98): the product entry point is the workspace. The legacy offline lab lives at /lab.
 *  A sign-in failure reason from the OIDC callback is carried along, never dropped. */
export default async function Root({searchParams}:{searchParams:Promise<{auth_error?:string|string[]}>}){
 const e=(await searchParams).auth_error;
 const reason=typeof e==="string"&&/^[a-z_]{1,40}$/.test(e)?e:null;
 redirect(reason?"/app/home?auth_error="+reason:"/app/home");
}
