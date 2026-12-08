"use client";
import type {ReactNode} from "react";

export interface FilterBarProps{
 search?:{
  value:string;
  onChange:(value:string)=>void;
  placeholder:string;
  ariaLabel?:string|undefined;
 }|undefined;
 children?:ReactNode|undefined;
 end?:ReactNode|undefined;
}

export function FilterBar({search,children,end}:FilterBarProps){
 return <div className="sanc-filter-bar">
  <div className="sanc-filter-fields">
   {search&&<input
    type="search"
    className="ui-search"
    value={search.value}
    onChange={e=>search.onChange(e.target.value)}
    placeholder={search.placeholder}
    aria-label={search.ariaLabel??search.placeholder}
   />}
   {children}
  </div>
  {end&&<div className="sanc-filter-end">{end}</div>}
 </div>;
}
