/** Pure helpers for Sanctuary section tabs (one composite workspace split into calm sub-views). */
export interface SectionSpec{readonly id:string;readonly label:string;readonly visible?:boolean|undefined}

/** Sections the user may see, in declared order. */
export function visibleSections<T extends SectionSpec>(sections:readonly T[]):T[]{
 return sections.filter(s=>s.visible!==false);
}

/** The active section id: the requested one when visible, else the first visible section, else "". */
export function resolveActiveSection(sections:readonly SectionSpec[],requested:string|undefined):string{
 const shown=visibleSections(sections);
 if(requested&&shown.some(s=>s.id===requested))return requested;
 return shown[0]?.id??"";
}

/** Adds the newly active section to the set of sections already opened (kept mounted to preserve state). */
export function markVisited(visited:readonly string[],id:string):string[]{
 return id===""||visited.includes(id)?[...visited]:[...visited,id];
}

/** Move focus in visual order without activating a new workspace route. */
export function tabFocusIndex(key:string,index:number,count:number,rtl:boolean){
 if(count<1||index<0||index>=count)return null;
 if(key==="Home")return 0;
 if(key==="End")return count-1;
 if(key!=="ArrowLeft"&&key!=="ArrowRight")return null;
 const direction=(key==="ArrowLeft")===rtl?1:-1;
 return (index+direction+count)%count;
}
