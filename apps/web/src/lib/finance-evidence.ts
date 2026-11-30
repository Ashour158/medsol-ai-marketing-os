export function recordedDay(value:FormDataEntryValue|null){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Choose the recorded calendar date');
 return value+'T00:00:00.000Z';
}

export function evidenceReview(row:{id:string;version:number},decision:FormDataEntryValue|null,reason:FormDataEntryValue|null){
 return {action:'DECIDE',expectedVersion:row.version,decision,reason};
}
