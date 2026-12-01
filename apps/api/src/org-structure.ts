/**
 * R5b (WF01, WF22, E25): pure rules over the organization structure. Who is a person's line manager, no cycles in units
 * or reporting lines, and who may currently act for whom (time-boxed approval delegation). The approval engine uses these;
 * it stays the only approval engine.
 */
export type OrgPerson={id:string;managerUserId:string|null;orgUnitId:string|null;disabledAt:Date|null};
export type OrgUnitNode={id:string;parentId:string|null;managerUserId:string|null;status:string};
export type DelegationRow={delegatorUserId:string;delegateUserId:string;startsAt:Date;endsAt:Date;status:string};
export const ORG_UNIT_KINDS=['DEPARTMENT','TEAM','BRANCH','REGION'] as const;

/** Direct manager if set and active; otherwise the nearest active unit head above the person (never the person). */
export function lineManagerOf(userId:string,people:ReadonlyMap<string,OrgPerson>,units:ReadonlyMap<string,OrgUnitNode>):string|null{
 const person=people.get(userId);if(!person)return null;
 const active=(id:string|null|undefined):id is string=>!!id&&id!==userId&&!!people.get(id)&&!people.get(id)!.disabledAt;
 if(active(person.managerUserId))return person.managerUserId;
 const seen=new Set<string>();
 for(let unitId=person.orgUnitId;unitId&&!seen.has(unitId);){
  seen.add(unitId);
  const unit=units.get(unitId);if(!unit)break;
  if(unit.status==='ACTIVE'&&active(unit.managerUserId))return unit.managerUserId;
  unitId=unit.parentId;
 }
 return null;
}
/**
 * R6a (E25): the nearest manager up the reporting chain who can actually approve (canApprove), so a line-manager step is
 * never pinned to someone who could not vote (for example a team lead without approval authority). Null when nobody can.
 */
export function approvingManagerOf(userId:string,people:ReadonlyMap<string,OrgPerson>,units:ReadonlyMap<string,OrgUnitNode>,canApprove:(id:string)=>boolean):string|null{
 const seen=new Set<string>([userId]);
 for(let current=userId;;){
  const next=lineManagerOf(current,people,units);
  if(!next||seen.has(next))return null;
  if(canApprove(next))return next;
  seen.add(next);current=next;
 }
}
/** Moving `unitId` under `parentId` must not make a unit its own ancestor. */
export function wouldCreateUnitCycle(units:ReadonlyMap<string,OrgUnitNode>,unitId:string,parentId:string|null){
 const seen=new Set<string>();
 for(let id=parentId;id;id=units.get(id)?.parentId??null){if(id===unitId||seen.has(id))return true;seen.add(id);}
 return false;
}
/** Giving `userId` the manager `managerId` must not make anyone report (indirectly) to themselves. */
export function wouldCreateReportingCycle(people:ReadonlyMap<string,OrgPerson>,userId:string,managerId:string|null){
 const seen=new Set<string>();
 for(let id=managerId;id;id=people.get(id)?.managerUserId??null){if(id===userId||seen.has(id))return true;seen.add(id);}
 return false;
}
/** People the delegate may act for right now (active, inside the window). */
export function actingFor(delegations:readonly DelegationRow[],delegateUserId:string,now=new Date()){
 return [...new Set(delegations.filter(d=>d.status==='ACTIVE'&&d.delegateUserId===delegateUserId&&d.startsAt<=now&&now<d.endsAt).map(d=>d.delegatorUserId))];
}
