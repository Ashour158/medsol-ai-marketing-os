import {useEffect,useState} from "react";
import {apiJson} from "./workspace-session";
/** The organization's reporting currency (setting org.currency), or USD until it loads or when settings are not visible. */
export function useOrganizationCurrency(){
 const [currency,setCurrency]=useState("USD");
 useEffect(()=>{let live=true;
  apiJson<{values?:Record<string,unknown>}>("admin/settings?scope=ORGANIZATION&ref=")
   .then(d=>{const c=d.values?.["org.currency"];if(live&&typeof c==="string"&&/^[A-Z]{3}$/.test(c))setCurrency(c);}).catch(()=>{});
  return()=>{live=false;};},[]);
 return currency;
}
