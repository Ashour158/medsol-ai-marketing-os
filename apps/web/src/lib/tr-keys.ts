const STR=String.raw`(?:"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)')`;
const unescape=(raw:string)=>raw.replace(/\\(["'\\])/g,"$1");
/** Extracts literal translation keys passed to tr(): a plain string literal, or both
 * string branches of a simple ternary (condition ? literal : literal).
 * Template literals and computed keys are not literal keys and are skipped. */
export function literalTrKeys(source:string):string[]{
 const keys:string[]=[];
 for(const m of source.matchAll(new RegExp(String.raw`(?<![A-Za-z0-9_$.])tr\(\s*`+STR+String.raw`\s*[,)]`,"g")))
  keys.push(unescape(m[1]??m[2]??""));
 for(const m of source.matchAll(new RegExp(String.raw`(?<![A-Za-z0-9_$.])tr\([^()"'\x60?\n]{1,120}\?\s*`+STR+String.raw`\s*:\s*`+STR+String.raw`\s*\)`,"g")))
  keys.push(unescape(m[1]??m[2]??""),unescape(m[3]??m[4]??""));
 return keys;
}
