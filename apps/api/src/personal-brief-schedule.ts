import {BadRequestException} from '@nestjs/common';

export function parseBriefHour(value:unknown):number|null|undefined{
 if(value===undefined||value===null)return value;
 if(typeof value!=='number'||!Number.isInteger(value)||value<0||value>23)
  throw new BadRequestException('Daily brief hour must be an integer from 0 to 23 UTC');
 return value;
}

export function dueBriefDay(hour:number|null,now:Date):string|null{
 return hour!==null&&now.getUTCHours()>=hour?now.toISOString().slice(0,10):null;
}
