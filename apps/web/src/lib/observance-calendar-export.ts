import type {ObservanceOccurrence} from "@medsol/contracts";

/** CSV export of marketing moments; neutralises spreadsheet formula injection. */
const csvCell=(v:unknown)=>{const s=String(v??"");return /^[=+\-@\t\r]/.test(s)?"'"+s:s;};
export function occurrencesCsv(rows:readonly ObservanceOccurrence[]){
 const head=["start","end","name","category","countries","industries","sensitivity","date_certainty","prep_from","authority"];
 const lines=rows.map(o=>[o.startDate,o.endDate,o.name,o.category,o.countries==="GLOBAL"?"GLOBAL":o.countries.join(" "),
  o.industries.join(" "),o.sensitivity,o.dateCertainty,o.prepStartDate,o.authority].map(v=>'"'+csvCell(v).replace(/"/g,'""')+'"').join(","));
 return [head.join(","),...lines].join("\n")+"\n";
}
