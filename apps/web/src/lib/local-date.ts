/** Calendar defaults from the user's local clock (not UTC), so evenings/early mornings near a
 * day or quarter boundary default to the date the user actually sees. */
const pad=(n:number)=>String(n).padStart(2,"0");
/** Local calendar date as YYYY-MM-DD. */
export function localIsoDate(now:Date=new Date()):string{return `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;}
/** Local calendar quarter as YYYY-Qn. */
export function localQuarter(now:Date=new Date()):string{return `${now.getFullYear()}-Q${Math.floor(now.getMonth()/3)+1}`;}
