import {BadRequestException,ForbiddenException} from '@nestjs/common';
/**
 * Close-out round 2 (WF80): evaluator uncertainty at a workflow review gate.
 * A reviewer who cannot decide records what they are unsure about instead of guessing. The gate stays open; a different
 * reviewer must decide it, and an approval must say how the doubt was resolved. Rejecting is always allowed.
 */
export const OVERALL='Overall outcome';
export type Uncertainty={reviewerId:string;unsure:string[];note:string;at:string};
export function parseUncertainty(raw:unknown,acceptance:readonly string[]){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Request body must be an object');
 const b=raw as Record<string,unknown>;
 if(Object.keys(b).some(k=>!['unsure','note'].includes(k)))throw new BadRequestException('Only unsure and note are accepted');
 const allowed=acceptance.length?acceptance:[OVERALL];
 const unsure=Array.isArray(b.unsure)?[...new Set(b.unsure)]:[];
 if(!unsure.length||unsure.length>10||unsure.some(u=>typeof u!=='string'||!allowed.includes(u)))
  throw new BadRequestException('unsure must list 1-10 of this step\'s acceptance criteria: '+allowed.join('; '));
 const note=typeof b.note==='string'?b.note.trim():'';
 if(note.length<10||note.length>1000)throw new BadRequestException('note required (10-1000 characters): say what you need to decide');
 return{unsure:unsure as string[],note};
}
export const uncertaintiesOf=(scope:unknown):Uncertainty[]=>{
 const u=(scope as {uncertainty?:unknown}|null)?.uncertainty;return Array.isArray(u)?u as Uncertainty[]:[];};
/** The rule an approval must pass when the gate carries recorded uncertainty. */
export function assertUncertaintyResolved(scope:unknown,approverUserId:string,decision:string,resolution:string|undefined){
 const list=uncertaintiesOf(scope);
 if(!list.length||decision==='REJECTED')return null;
 if(list.some(u=>u.reviewerId===approverUserId))
  throw new ForbiddenException('You recorded uncertainty on this step; a different reviewer must decide it (reassign the gate if it is pinned to you), or reject it');
 const r=(resolution??'').trim();
 if(r.length<10)throw new BadRequestException('Say how the recorded uncertainty was resolved (uncertaintyResolution, at least 10 characters)');
 return{resolvedUncertainty:list.flatMap(u=>u.unsure),uncertaintyResolution:r.slice(0,1000)};
}
