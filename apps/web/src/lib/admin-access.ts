import {PERMISSION_CATALOG,isPermissionId,validateRolePermissions,APPROVAL_OBJECT_TYPES,type ApprovalObjectType,type ApprovalRule,type ApprovalContext} from '@medsol/contracts';
export type RoleRecord={id:string;key:string;name:string;permissions:string[];status:string;version:number};
export type UserRecord={id:string;email:string;role:string;roleKey:string|null;disabled:boolean;pending:boolean;lastSeen:string|null;brandScope:'ALL'|string[];brandNames?:string[];invitedAt?:string|null;invitationExpired?:boolean};
export type RuleRecord=Omit<ApprovalRule,'id'>&{id:string;ruleId:string;version:number};
export const permissionGroups=()=>Object.entries(PERMISSION_CATALOG.reduce<Record<string,typeof PERMISSION_CATALOG[number][]>>((groups,p)=>{(groups[p.module]??=[]).push(p);return groups;},{}));
export function invitePayload(email:string,roleKey:string,brandText:string){
 const clean=email.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)||!roleKey)throw Error('Valid email and role required');
 const brandIds=brandText.split(',').map(x=>x.trim()).filter(Boolean);if(new Set(brandIds).size!==brandIds.length)throw Error('Duplicate brand IDs');
 return{email:clean,roleKey,...(brandIds.length?{brandIds}:{})};
}
export function rolePayload(key:string,name:string,permissions:readonly string[]){
 const check=validateRolePermissions(permissions);if(!check.ok)throw Error(check.errors.join('; '));
 if(!/^[a-z][a-z0-9_-]{2,71}$/.test(key)||name.trim().length<3)throw Error('Valid role key and name required');
 return{key,name:name.trim(),permissions:[...permissions]};
}
export type RuleForm={name:string;objectType:ApprovalObjectType;enabled:boolean;minRisk:''|ApprovalContext['risk'];budget:string;channels:string;countries:string;claims:''|'true'|'false';permission:string;approvals:string;roleKeys:string;level:string;approver:'PERMISSION'|'LINE_MANAGER'};
export const blankRule:RuleForm={name:'',objectType:'CAMPAIGN',enabled:true,minRisk:'R2',budget:'',channels:'',countries:'',claims:'',permission:'campaign:approve',approvals:'1',roleKeys:'',level:'1',approver:'PERMISSION'};
const split=(text:string)=>[...new Set(text.split(',').map(x=>x.trim()).filter(Boolean))];
/** Approval level 1–5: all steps of a level must finish before the next level opens. */
export function ruleLevel(v:string){const n=Number(v||'1');if(!Number.isInteger(n)||n<1||n>5)throw new Error('Approval level must be 1–5');return n;}
export function rulePayload(f:RuleForm,currency?:string):Omit<ApprovalRule,'id'>{
 const approvals=Number(f.approvals),budget=f.budget.trim()?Number(f.budget):undefined;
 if(!APPROVAL_OBJECT_TYPES.includes(f.objectType)||f.name.trim().length<3||!isPermissionId(f.permission)||!Number.isInteger(approvals)||approvals<1||approvals>5||budget!==undefined&&(!Number.isSafeInteger(budget)||budget<0))throw Error('Valid rule name, permission, count (1–5) and budget required');
 const channels=split(f.channels),countries=split(f.countries).map(x=>x.toUpperCase()),roleKeys=split(f.roleKeys);
 if(countries.some(x=>! /^[A-Z]{2}$/.test(x)))throw Error('Countries must be ISO two-letter codes');
 return{name:f.name.trim(),objectType:f.objectType,enabled:f.enabled,when:{...(f.minRisk?{minRisk:f.minRisk}:{}),...(budget!==undefined?{budgetAboveMinor:budget,...(currency&&/^[A-Z]{3}$/.test(currency)?{budgetCurrency:currency}:{})}:{}),...(channels.length?{channels}:{}),...(countries.length?{countries}:{}),...(f.claims?{regulatedClaims:f.claims==='true'}:{})},require:{permission:f.permission,approvals,...(roleKeys.length?{roleKeys}:{}),...(ruleLevel(f.level)>1?{level:ruleLevel(f.level)}:{}),...(f.approver==='LINE_MANAGER'?{approver:'LINE_MANAGER' as const}:{})}};
}
export function ruleForm(r:RuleRecord):RuleForm{return{name:r.name,objectType:r.objectType,enabled:r.enabled,minRisk:r.when.minRisk??'',budget:r.when.budgetAboveMinor?.toString()??'',channels:r.when.channels?.join(', ')??'',countries:r.when.countries?.join(', ')??'',claims:r.when.regulatedClaims===undefined?'':r.when.regulatedClaims?'true':'false',permission:r.require.permission,approvals:String(r.require.approvals),roleKeys:r.require.roleKeys?.join(', ')??'',level:String(r.require.level??1),approver:r.require.approver??'PERMISSION'};}
