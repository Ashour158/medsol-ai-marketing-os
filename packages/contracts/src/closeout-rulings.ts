import {TARGET_ENGINES,TARGET_STUDIOS,TARGET_WORKFLOWS} from './blueprint-v2.js';
import {CLOSEOUT_RULINGS,blockerHash,type CloseoutRulingRow} from './closeout-remaining.js';

/**
 * The linter for stored close-out rulings.
 *
 * The ruling itself is a person's judgement and cannot be computed: a keyword classifier over the same prose gave
 * 58, then 116, then 1 internal rows on one-line changes. What *can* be checked mechanically is whether the ruling
 * is still about the text it was made against, and whether it agrees with the one class that has a precise lexical
 * form, acceptance.
 */

const ACCEPT=/(?:(?:qualified|independent|operational|operator|pilot|usability|comparative|deployment|protocol)\s+)*acceptance/i;

/** The last sentence of a blocker that states outstanding work, whatever label it carries. */
export function lastRemainingClause(blocker:string):string|null{
 const labelled=blocker.match(/(?:Remaining|remains)\s*:?\s*[^.]*\./g);
 if(labelled&&labelled.length){
  const last=labelled[labelled.length-1]!;
  return last.replace(/^(?:Remaining|remains)\s*:?\s*/,'').replace(/\.$/,'').trim();
 }
 const next=blocker.match(/next step:\s*([^.]*)\./i);
 return next?next[1]!.trim():null;
}

/** True when the only outstanding item the blocker names is acceptance, whatever its label. */
export function acceptanceOnlyClause(blocker:string):boolean{
 const clause=lastRemainingClause(blocker);
 if(!clause)return false;
 const items=clause.split(/;\s*|,\s*(?:and\s+)?|\s+and\s+/).map(x=>x.trim()).filter(Boolean);
 return items.length>0&&items.every(item=>ACCEPT.test(item)&&ACCEPT.exec(item)![0].length===item.length);
}

const register=():readonly {id:string;state:string;blocker?:string}[]=>
 [...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS] as readonly {id:string;state:string;blocker?:string}[];

/** Rows the register holds that nobody has ruled yet. Not a defect: an unruled row is expected to make the gate
 * report DEGRADED rather than pass. */
export function unruledIds(rows:readonly CloseoutRulingRow[]=CLOSEOUT_RULINGS):string[]{
 const ruled=new Set(rows.map(r=>r.id));
 return register().map(r=>r.id).filter(id=>!ruled.has(id));
}

/** Every way a stored ruling has stopped describing the register. An empty array means every ruling is current,
 * carries a reason where it needs one, and agrees with the computed acceptance class. */
export function rulingProblems(rows:readonly CloseoutRulingRow[]=CLOSEOUT_RULINGS):string[]{
 const problems:string[]=[];
 const byId=new Map(register().map(r=>[r.id,r]));
 for(const row of rows){
  const item=byId.get(row.id);
  if(!item){problems.push('ruling for '+row.id+' which the register does not hold');continue;}
  if(row.blockerHash!==blockerHash(item.blocker??''))problems.push('stale ruling on '+row.id+': the blocker changed since it was read');
  if(row.ruling!=='ACCEPTANCE'&&row.ruling!=='UNRULED'&&row.reason.trim().length<8)problems.push('ruling on '+row.id+' carries no reason');
  if(row.ruling==='ACCEPTANCE'&&!acceptanceOnlyClause(item.blocker??''))problems.push(row.id+' is ruled ACCEPTANCE but its blocker names other work');
  if(row.ruling==='ACCEPTANCE'&&item.state!=='BUILT_AWAITING_ACCEPTANCE')problems.push(row.id+' is ruled ACCEPTANCE but its state is '+item.state);
 }
 return problems;
}
