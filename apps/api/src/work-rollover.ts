import {BadRequestException} from '@nestjs/common';

const dayMs=86_400_000;
const weekMs=7*dayMs;
export const rolloverTaskStates=['TODO','IN_PROGRESS','BLOCKED'];

export function workWeek(instant:Date):string{
 const midnight=Date.UTC(instant.getUTCFullYear(),instant.getUTCMonth(),instant.getUTCDate());
 const offset=(instant.getUTCDay()+6)%7;
 return new Date(midnight-offset*dayMs).toISOString().slice(0,10);
}

export function planningWeek(raw:unknown,now:Date):string{
 if(typeof raw!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(raw))throw new BadRequestException('Choose a Monday for the planning week');
 const instant=new Date(raw+'T00:00:00.000Z');
 if(!Number.isFinite(instant.getTime())||workWeek(instant)!==raw)throw new BadRequestException('Choose a Monday for the planning week');
 const earliest=Date.parse(workWeek(now));
 if(instant.getTime()<earliest||instant.getTime()>earliest+12*weekMs)
  throw new BadRequestException('Choose the current planning week or a week in the next 12 weeks');
 return raw;
}
