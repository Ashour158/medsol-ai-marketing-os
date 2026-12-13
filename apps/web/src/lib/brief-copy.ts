import {approvalKind,humanize} from "./ui-format";
export function briefCopy(value:string,tr:(k:string)=>string){
 const waiting=/^Waiting (\d+) (h|days)( · expires within 24 h)?$/.exec(value);
 if(waiting){
  const age=tr(waiting[2]==="h"?"Waiting {count} hours":"Waiting {count} days").replace("{count}",waiting[1]!);
  return waiting[3]?age+" · "+tr("Expires within 24 hours"):age;
 }
 const count=/^(\d+) (campaigns?|pending)$/.exec(value);
 if(count)return tr(count[2]==="pending"?"{count} pending":"{count} campaigns").replace("{count}",count[1]!);
 const approval=/^([A-Za-z:]+) · (R[0-4])$/.exec(value);
 if(approval)return tr(approvalKind(approval[1]!).label)+" · "+tr("Risk")+" "+approval[2];
 if(/^(draft|proposed|live|approved|optimizing|approval pending|completed|assessment|archived)$/.test(value))return tr(humanize(value));
 return tr(value);
}
