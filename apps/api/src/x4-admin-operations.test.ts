import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {X4_AGENT_HOOKS} from './admin-config-agent-hooks.js';
import {describe,it,expect} from 'vitest';
import {kitCatalog,fieldDefinition,validateCustomValue,supportDiagnostics,supportTransition,importPreview} from './x4-admin-operations.js';
describe('X4 bounded administrative operations',()=>{
 it('derives all 22 industry starter kits and ten functional kits',()=>{const k=kitCatalog();expect(k.filter(x=>x.kind==='INDUSTRY')).toHaveLength(22);expect(k.filter(x=>x.kind==='FUNCTIONAL')).toHaveLength(10);expect(new Set(k.map(x=>x.id)).size).toBe(32);expect(k.every(x=>!Object.hasOwn(x.suggestedSettings,'features.killSwitchExternalEffects'))).toBe(true);});
 it('validates custom fields without arbitrary code',()=>{const f=fieldDefinition({objectType:'TASK',key:'region',label:'Region',fieldType:'ENUM',required:true,options:['EG','UAE']});expect(validateCustomValue(f,'EG')).toBe('EG');expect(()=>validateCustomValue(f,'US')).toThrow();expect(()=>validateCustomValue(f,null)).toThrow();expect(()=>fieldDefinition({...f,key:'status'})).toThrow();expect(()=>fieldDefinition({...f,regex:'(a+)+'})).toThrow();});
 it('protects diagnostic fields and ticket states',()=>{expect(supportDiagnostics({appVersion:'1.0.0',tab:'settings',errorCode:'ERR_403'})).toMatchObject({errorCode:'ERR_403'});expect(()=>supportDiagnostics({appVersion:'1',tab:'support',errorCode:'Bearer token'})).toThrow();expect(()=>supportDiagnostics({appVersion:'1',tab:'support',errorCode:'ERR',secret:'bad'})).toThrow();expect(supportTransition('RESOLVED','ACKNOWLEDGE')).toBe('CLOSED');expect(()=>supportTransition('OPEN','RESOLVE')).toThrow();});
 it('normalizes imports and never infers consent',()=>{const p=importPreview({key:'email',rows:[{email:'A@EXAMPLE.TEST'},{email:'a@example.test',consent:true},{email:'b@example.test',consent:true,consentEvidence:'Reviewed consent evidence'}]});expect(p.rows[0]?.consentAllowed).toBe(false);expect(p.rows[1]?.errors).toContain('Duplicate key');expect(p.rows[2]?.consentAllowed).toBe(true);expect(p.committed).toBe(false);});
});

it('validates X4 advisory hook coverage',()=>{expect(validateAgentHooks(X4_AGENT_HOOKS,isPermissionId)).toHaveLength(5);expect([...new Set(X4_AGENT_HOOKS.flatMap(h=>h.blueprintIds))].sort()).toEqual(['S12','WF12','WF70','WF72','WF73','WF74','WF76']);});
