"use client";
import {useState} from 'react';
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {fieldValues,groupOwnerFields,ownerFieldPermissions,type FieldDefinition,type OwnerFieldType} from '../../lib/config-reporting';
import {Feedback,Submit,Field,Select} from '../work/X1Fields';

type Data={
 definitions:FieldDefinition[];
 objects:{id:string;version:number;values:Record<string,unknown>}[];
 canEdit:boolean;
};

export default function OwnerRecordFields({session,objectType,objectId}:{
 session:WorkspaceSession;objectType:OwnerFieldType;objectId:string;
}){
 const [open,setOpen]=useState(false);
 const allowed=can(session,ownerFieldPermissions[objectType]);
 const action='custom-fields/'+objectType+'/'+encodeURIComponent(objectId);
 const read=useX1<Data>('custom-fields/'+objectType+'?objectId='+encodeURIComponent(objectId),allowed&&open);
 const data=read.data;
 const row=data?.objects.find(item=>item.id===objectId);
 if(!allowed)return null;
 return <details onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary>Additional fields</summary>
  {open&&<><Feedback {...read}/>
   {data&&!data.definitions.length&&<p className="ui-empty">No additional fields configured.</p>}
   {row&&data&&!!data.definitions.length&&(data.canEdit?
    <Submit key={row.version} busy={read.busy} button="Save additional fields" onSubmit={form=>void read.post(action,{
     expectedVersion:row.version,
     values:fieldValues(data.definitions,Object.fromEntries([...form.entries()].map(([key,value])=>[key,String(value)]))),
    })}>
     {groupOwnerFields(data.definitions).map(([name,fields])=><fieldset className="ui-fieldset" key={name}><legend>{name}</legend>
      {fields.map(definition=>{
       const value=String(row.values[definition.key]??'');
       const common={name:definition.key,label:definition.label,value};
       if(definition.fieldType==='ENUM'||definition.fieldType==='BOOLEAN'){
        const options=definition.fieldType==='BOOLEAN'
         ?[{id:'true',name:'Yes'},{id:'false',name:'No'}]:definition.options.map(id=>({id,name:id}));
        return <Select key={definition.key} {...common} options={options} optional={!definition.required}/>;
       }
       const type=definition.fieldType==='NUMBER'?'number':definition.fieldType==='DATE'?'date':'text';
       return <Field key={definition.key} {...common} type={type} {...(type==='number'?{step:'any'}:{})} required={definition.required}/>;
      })}
     </fieldset>)}
    </Submit>:
    groupOwnerFields(data.definitions).map(([name,fields])=><section key={name}><h4>{name}</h4><dl>
     {fields.map(field=><div key={field.key}><dt>{field.label}</dt><dd>{String(row.values[field.key]??'No value')}</dd></div>)}
    </dl></section>))}
  </>}
 </details>;
}
