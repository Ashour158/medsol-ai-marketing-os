import {describe,expect,it} from "vitest";
import {readdirSync,readFileSync,statSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));

function sources(dir:string):string[]{
 return readdirSync(dir).flatMap(name=>{
  const path=join(dir,name);
  if(statSync(path).isDirectory())return name==="node_modules"?[]:sources(path);
  return /\.tsx?$/.test(name)&&!/\.test\.tsx?$/.test(name)?[path]:[];
 });
}

const HOOK=/\b(use[A-Z][A-Za-z0-9_]*)\s*\(/g;
const FUNCTION_START=/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*[<(]/;
const ARROW_START=/^\s*(?:export\s+)?const\s+([A-Za-z0-9_$]+)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z0-9_$]+)\s*=>/;

/**
 * Hook calls that sit inside a plain function rather than a component.
 *
 * A hook called from anything but a component or another hook throws "Invalid hook call" the first
 * time that function runs. The caller's catch turns that into an error state and the panel simply
 * never loads, which reads exactly like a slow network: it cost a copy branch a 100-second e2e
 * timeout, with the buttons on screen disabled and no crash anywhere in the log. The three sites
 * that did it were `const tr=usePilotMessages()` pasted into module-level helpers by a copy pass.
 *
 * The rule: at file scope, a function whose name starts with a lowercase letter (and is not itself a
 * hook, `useX`) may not call a hook. A component is capitalised; a helper is not.
 */
function hookCallsInPlainFunctions(source:string):string[]{
 const lines=source.split("\n");
 const found:string[]=[];
 let depth=0;
 let owner:string|null=null;
 let ownerDepth=0;
 for(const line of lines){
  const stripped=line.replace(/\/\/.*$/,"");
  const start=FUNCTION_START.exec(stripped)??ARROW_START.exec(stripped);
  if(depth===0&&start){
   owner=start[1]??null;
   ownerDepth=depth;
  }
  if(owner!==null&&owner.charAt(0)===owner.charAt(0).toLowerCase()&&!owner.startsWith("use")){
   for(const match of stripped.matchAll(HOOK)){
    // The declaration of a hook is not a call from a plain function.
    if(match[1]===owner)continue;
    found.push(owner+" calls "+match[1]);
   }
  }
  for(const char of stripped){
   if(char==="{")depth++;
   else if(char==="}")depth--;
  }
  if(owner&&depth<=ownerDepth&&stripped.includes("}")){
   if(depth===0)owner=null;
  }
 }
 return found;
}

describe("hooks are called from components, not from helpers",()=>{
 it("flags a hook inside a lowercase function and allows one inside a component",()=>{
  const bad=`async function get(path:string){const tr=usePilotMessages();return path;}`;
  expect(hookCallsInPlainFunctions(bad)).toEqual(["get calls usePilotMessages"]);
  const good=`export default function Panel(){const tr=usePilotMessages();return null;}`;
  expect(hookCallsInPlainFunctions(good)).toEqual([]);
  const hookDef=`export function useThing(){return useContext(Ctx);}`;
  expect(hookCallsInPlainFunctions(hookDef)).toEqual([]);
 });
 it("no hook is called from a plain function anywhere in apps/web/src",()=>{
  const wrong:string[]=[];
  for(const file of sources(root))for(const hit of hookCallsInPlainFunctions(readFileSync(file,"utf8")))
   wrong.push(file.slice(root.length)+": "+hit);
  expect(wrong).toEqual([]);
 });
});
