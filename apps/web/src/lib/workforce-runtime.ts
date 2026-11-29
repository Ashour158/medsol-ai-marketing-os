export type RuntimeTelemetry={
 days:number;
 canReadCost:boolean;
 agents:{
  agentId:string;name:string;recorded:number;completed:number;blocked:number;failed:number;running:number;other:number;
  cost:{settledRequests:number;estimatedMicros:string|null;verifiedMicros:string|null}|null;
 }[];
};

export function formatRuntimeMoney(micros:string|null):string{
 if(micros===null||!/^\d+$/.test(micros))return "Unavailable";
 const units=BigInt(micros);
 const whole=units/1_000_000n;
 const fractional=(units%1_000_000n).toString().padStart(6,"0").replace(/0{1,4}$/,"");
 return "USD "+whole.toLocaleString("en-US")+"."+fractional;
}
