import {BadRequestException} from '@nestjs/common';
import {isPermissionId,type ApprovalRule,type ApprovalObjectType} from '@medsol/contracts';
const types:readonly ApprovalObjectType[]=['CAMPAIGN','CREATIVE','PUBLICATION','EMAIL_SEND','BUDGET','PRICE_OFFER','CUSTOM_MOMENT'];
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).every(k=>keys.includes(k));
const invalid=(field:string):never=>{throw new BadRequestException('Invalid approval rule: '+field);};
const list=(v:unknown,pattern:RegExp):v is string[]=>Array.isArray(v)&&v.length<=50&&v.every(x=>typeof x==='string'&&pattern.test(x))&&new Set(v).size===v.length;
export function validateApprovalRuleInput(id:string,raw:unknown):ApprovalRule{
 if(!object(raw)||!exact(raw,['name','objectType','enabled','when','require'])||typeof raw.name!=='string'||raw.name.trim().length<3||raw.name.length>120||!types.includes(raw.objectType as ApprovalObjectType)||typeof raw.enabled!=='boolean')return invalid('name, objectType and enabled required');
 const w=raw.when,r=raw.require;
 if(!object(w)||!exact(w,['minRisk','budgetAboveMinor','channels','countries','regulatedClaims'])||!object(r)||!exact(r,['permission','approvals','roleKeys']))return invalid('conditions or required step');
 const when:ApprovalRule['when']={};
 if(Object.hasOwn(w,'minRisk')){if(w.minRisk!=='R0'&&w.minRisk!=='R1'&&w.minRisk!=='R2'&&w.minRisk!=='R3'&&w.minRisk!=='R4')return invalid('minRisk');when.minRisk=w.minRisk;}
 if(Object.hasOwn(w,'budgetAboveMinor')){if(typeof w.budgetAboveMinor!=='number'||!Number.isSafeInteger(w.budgetAboveMinor)||w.budgetAboveMinor<0)return invalid('budgetAboveMinor');when.budgetAboveMinor=w.budgetAboveMinor;}
 if(Object.hasOwn(w,'channels')){if(!list(w.channels,/^[A-Za-z0-9_-]{1,60}$/))return invalid('channels');when.channels=w.channels;}
 if(Object.hasOwn(w,'countries')){if(!list(w.countries,/^[A-Z]{2}$/))return invalid('countries');when.countries=w.countries;}
 if(Object.hasOwn(w,'regulatedClaims')){if(typeof w.regulatedClaims!=='boolean')return invalid('regulatedClaims');when.regulatedClaims=w.regulatedClaims;}
 if(!isPermissionId(r.permission)||typeof r.approvals!=='number'||!Number.isInteger(r.approvals)||r.approvals<1||r.approvals>5)return invalid('permission or approvals (1–5)');
 const require:ApprovalRule['require']={permission:r.permission,approvals:r.approvals};
 if(Object.hasOwn(r,'roleKeys')){if(!list(r.roleKeys,/^[a-z][a-z0-9_-]{2,71}$/))return invalid('roleKeys');require.roleKeys=r.roleKeys;}
 return{id,name:raw.name.trim(),objectType:raw.objectType as ApprovalObjectType,enabled:raw.enabled,when,require};
}
