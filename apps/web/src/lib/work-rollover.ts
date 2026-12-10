export type RollableTask={
 id:string;title:string;version:number;status:string;rollover?:{week:string;automatic:boolean};
};

export function rolloverOptions(tasks:readonly RollableTask[]){
 return tasks.filter(task=>['TODO','IN_PROGRESS','BLOCKED'].includes(task.status));
}

export function rolloverBody(version:number,form:FormData){
 return {expectedVersion:version,rollover:{
  week:String(form.get('week')??''),automatic:form.has('automatic'),reason:String(form.get('reason')??'').trim(),
 }};
}
