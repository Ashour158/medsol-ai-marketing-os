import {readFileSync} from "node:fs";
import {it,expect} from "vitest";
const css=readFileSync(new URL("../app/design-system.css",import.meta.url),"utf8");
function luminance(hex:string){
 const values=hex.match(/../g)!.map(s=>parseInt(s,16)/255).map(v=>v<=0.04045?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*values[0]!+.7152*values[1]!+.0722*values[2]!;
}
it("keeps normal and hovered primary controls legible in light, dark and system dark",()=>{
 const palettes=css.match(/--loop-action:#[^}]+/g)!;
 expect(palettes).toHaveLength(3);
 for(const rule of palettes){
  const light=(token:string)=>luminance(new RegExp("--loop-"+token+":#([0-9a-f]{6})","i").exec(rule)![1]!);
  for(const key of ["action","hover"]){
   const a=light(key),b=light("on-action");
   expect((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toBeGreaterThanOrEqual(4.5);
  }
 }
});
