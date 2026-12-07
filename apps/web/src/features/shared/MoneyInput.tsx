"use client";
import {useState} from "react";
import {currencyPrecision,moneyInputValue,parseMoneyToMinor} from "../../lib/ui-format";

type Props={
 label:string; currency:string; name?:string;
 defaultMinor?:number; minMinor?:number; maxMinor?:number;
 precision?:number; required?:boolean; disabled?:boolean;
 onMinorChange?:(minor:number|null)=>void;
};

export default function MoneyInput({
 label,currency,name,defaultMinor,minMinor=0,maxMinor=Number.MAX_SAFE_INTEGER,
 precision=currencyPrecision(currency),required=true,disabled=false,onMinorChange,
}:Props){
 const [value,setValue]=useState(()=>defaultMinor===undefined?"":moneyInputValue(defaultMinor,currency,precision));
 function parse(text:string){
  const amount=parseMoneyToMinor(text,currency,precision);
  return amount!==null&&amount>=minMinor&&amount<=maxMinor?amount:null;
 }
 const minor=parse(value);
 const message=value.trim()&&minor===null
  ?`Enter an amount in ${currency} within the allowed range, with up to ${precision} decimal places.`:"";
 return <label>{label} <span className="alpha-subtle">({currency||"select a currency"})</span>
  <input type="text" inputMode={precision?"decimal":"numeric"} autoComplete="off" required={required}
   disabled={disabled} value={value} maxLength={30} aria-invalid={!!message}
   ref={input=>{input?.setCustomValidity(message);}}
   onChange={event=>{const next=event.target.value;setValue(next);onMinorChange?.(parse(next));}}/>
  {name&&<input type="hidden" name={name} value={minor??""} disabled={disabled}/>}
 </label>;
}
