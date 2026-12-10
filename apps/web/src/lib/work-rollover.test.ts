import {expect,it} from 'vitest';
import {rolloverBody,rolloverOptions} from './work-rollover';

it('offers only tasks that can be moved and sends the current version',()=>{
 const task={id:'one',title:'Example',status:'TODO',version:3};
 expect(rolloverOptions([task,{...task,id:'review',status:'IN_REVIEW'}])).toEqual([task]);
 const form=new FormData();
 form.set('week','2026-01-05');
 form.set('reason',' Carry open work ');
 form.set('automatic','on');
 expect(rolloverBody(task.version,form)).toEqual({
  expectedVersion:3,rollover:{week:'2026-01-05',automatic:true,reason:'Carry open work'},
 });
});
