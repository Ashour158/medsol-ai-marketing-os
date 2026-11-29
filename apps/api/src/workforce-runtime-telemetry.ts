import {BadRequestException} from '@nestjs/common';

const DAY=86_400_000;
type Agent={id:string;name:string};
type ExecutionGroup={agentId:string;status:string;_count:{_all:number}};
type LedgerGroup={
 agentId:string;billingStatus:string;_count:{_all:number};
 _sum:{actualMicros:bigint|null;verifiedBilledMicros:bigint|null};
};

export function telemetryWindow(raw:Record<string,unknown>,now:Date){
 if(Object.keys(raw).some(key=>key!=='days'))throw new BadRequestException('Unexpected telemetry query field');
 const value=raw.days??'30';
 if(value!=='7'&&value!=='30'&&value!=='90')throw new BadRequestException('Use a 7, 30, or 90 day telemetry window');
 const days=Number(value);
 return {days,from:new Date(now.getTime()-days*DAY),to:now};
}

export function workforceTelemetry(agents:readonly Agent[],runs:readonly ExecutionGroup[],ledger:readonly LedgerGroup[]|null){
 return agents.flatMap(agent=>{
  const executions=runs.filter(run=>run.agentId===agent.id);
  const costs=ledger?.filter(row=>row.agentId===agent.id)??[];
  if(executions.length===0&&costs.length===0)return [];
  const count=(status:string)=>executions.find(run=>run.status===status)?._count._all??0;
  const recorded=executions.reduce((total,group)=>total+group._count._all,0);
  const completed=count('COMPLETED');
  const failed=count('FAILED');
  const blocked=count('BLOCKED');
  const running=count('RUNNING');
  const cost=ledger===null?null:{
   settledRequests:costs.reduce((total,group)=>total+group._count._all,0),
   estimatedMicros:moneySum(costs.map(row=>row._sum.actualMicros)),
   verifiedMicros:moneySum(costs.filter(row=>row.billingStatus==='VERIFIED').map(row=>row._sum.verifiedBilledMicros)),
  };
  return [{
   agentId:agent.id,name:agent.name,recorded,completed,failed,blocked,running,
   other:recorded-completed-failed-blocked-running,cost,
  }];
 });
}

function moneySum(values:readonly (bigint|null)[]){
 const recorded=values.filter((value):value is bigint=>value!==null);
 return recorded.length?recorded.reduce((total,value)=>total+value,0n).toString():null;
}
