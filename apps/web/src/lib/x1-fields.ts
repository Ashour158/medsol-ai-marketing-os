/** Stable ids linking an X1 form control to its hint and inline error (aria-describedby). */
export function fieldIds(name:string,hint?:string,error?:string){
 const base="x1-"+name.replace(/[^A-Za-z0-9_-]/g,"-");
 const ids=[hint?base+"-hint":"",error?base+"-error":""].filter(Boolean);
 return {hint:base+"-hint",error:base+"-error",describedBy:ids.length?ids.join(" "):undefined};
}
