"use client";

import {useId} from "react";

export default function ReconciliationSources({sources}:{sources:readonly string[]}){
 const listId=useId();
 return <>
  <label>First source<input name="left" list={listId} required maxLength={80}/></label>
  <label>Second source<input name="right" list={listId} required maxLength={80}/></label>
  <datalist id={listId}>{sources.map(source=><option key={source} value={source}/>)}</datalist>
 </>;
}
