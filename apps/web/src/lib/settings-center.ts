import {validateSetting,type SettingDefinition} from '@medsol/contracts';
export function settingPatch(schema:readonly SettingDefinition[],before:Record<string,unknown>,after:Record<string,unknown>,permissions:readonly string[]){
 const patch:Record<string,unknown>={};
 for(const d of schema){if(!permissions.includes(d.editPermission)||!Object.hasOwn(after,d.key)||JSON.stringify(before[d.key])===JSON.stringify(after[d.key]))continue;const v=validateSetting(d.key,after[d.key]);if(!v.ok)throw Error(v.error);patch[d.key]=v.value;}return patch;
}
export function listInput(value:string){return [...new Set(value.split(',').map(x=>x.trim()).filter(Boolean))];}
export function sectionGroups(schema:readonly SettingDefinition[]){return Object.entries(schema.reduce<Record<string,SettingDefinition[]>>((r,d)=>{(r[d.section]??=[]).push(d);return r;},{}));}
export function auditQuery(filters:{from:string;to:string;actor:string;type:string},cursor?:string){const params=new URLSearchParams();for(const [k,v] of Object.entries(filters))if(v)params.set(k,v);if(cursor)params.set('cursor',cursor);return params.size?'?'+params.toString():'';}
