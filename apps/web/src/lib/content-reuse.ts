export function actionDate(input:FormDataEntryValue|null){
 const date=new Date(String(input??''));
 if(!Number.isFinite(date.getTime()))throw Error('Choose a valid date and time');
 return date.toISOString();
}

export const recordStatus=(status:string)=>status.toLowerCase().replaceAll('_',' ');
