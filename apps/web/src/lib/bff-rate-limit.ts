import {TokenBuckets} from "@medsol/contracts";
import {isIP} from "node:net";

const buckets=new TokenBuckets(20_000);

export function clientAddress(headers:Headers, trustedHeader:string|undefined){
 // The deployment proxy owns this single-valued header and must overwrite inbound values.
 const ip=trustedHeader==="x-real-ip"?headers.get("x-real-ip")?.trim():undefined;
 return ip&&isIP(ip)?ip.toLowerCase():"unknown";
}

export function takeBffRate(headers:Headers,env:Readonly<Record<string,string|undefined>>=process.env){
 const count=Number(env.MARKETING_BFF_RATE_LIMIT_IP_PER_MINUTE??600);
 if(!Number.isSafeInteger(count)||count<1||count>1_000_000)throw new Error("Invalid BFF address limit");
 return buckets.take([[clientAddress(headers,env.MARKETING_TRUSTED_CLIENT_IP_HEADER),{capacity:count,perMinute:count}]]);
}
