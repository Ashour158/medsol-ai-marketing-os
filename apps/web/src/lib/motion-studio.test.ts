import {describe,expect,it} from "vitest";
import {audioMime,audioUploadProblem,cleanStoryboard,setTranslation,translatedValue,translationTargets,issueSummary,jobActive,jobStatusLabel,linesToList,moveShot,newShot,newStoryboard,retemplate,totalSeconds,
 type TemplateDef} from "./motion-studio";

const T:TemplateDef[]=[
 {id:"TITLE",label:"Title",description:"",minSeconds:2,fields:{title:{kind:"text",min:2,max:60},subtitle:{kind:"text",max:90,optional:true}}},
 {id:"FEATURE_LIST",label:"Feature list",description:"",minSeconds:3,fields:{heading:{kind:"text",min:2,max:50},items:{kind:"list",min:2,max:5,itemMax:50}}},
 {id:"PRODUCT_TURN",label:"Turn",description:"",minSeconds:3,fields:{image:{kind:"image"},headline:{kind:"text",min:2,max:50}}},
];

describe("Close-out M1 motion studio helpers",()=>{
 it("starts with a title and end card and adds shots with unique ids",()=>{
  const sb=newStoryboard("Spring launch");
  expect(sb.shots.map(s=>s.template)).toEqual(["TITLE","END_CARD"]);
  expect(totalSeconds(sb)).toBe(6);
  const s=newShot(T[1]!,sb.shots);
  expect(s).toMatchObject({id:"shot-3",template:"FEATURE_LIST",seconds:3,transition:"FADE",fields:{heading:"Your heading here",items:["Point 1","Point 2"]}});
  expect(newShot(T[0]!,[]).transition).toBe("CUT");
 });
 it("moves shots within bounds and keeps fields when changing template",()=>{
  const sb=newStoryboard();
  expect(moveShot(sb.shots,0,1).map(s=>s.id)).toEqual(["shot-2","shot-1"]);
  expect(moveShot(sb.shots,0,-1).map(s=>s.id)).toEqual(["shot-1","shot-2"]);
  const changed=retemplate({...sb.shots[0]!,seconds:2},T[2]!,sb.shots);
  expect(changed).toMatchObject({id:"shot-1",template:"PRODUCT_TURN",seconds:3,fields:{image:"",headline:"Your headline here"}});
 });
 it("drops empty optional and stale fields before saving",()=>{
  const sb=newStoryboard();
  sb.shots[0]!.fields={title:"Hello",subtitle:"",stale:"x"};
  expect(cleanStoryboard(sb,T).shots[0]!.fields).toEqual({title:"Hello"});
  expect(linesToList(" a \n\n b ")).toEqual(["a","b"]);
 });
 it("labels jobs, projects and compile results in plain words",()=>{
  expect(jobStatusLabel({status:"DONE",proof:true})).toBe("Proof ready");
  expect(jobStatusLabel({status:"FAILED",proof:false,error:"QA failed"})).toBe("Final failed: QA failed");
  expect(jobActive({status:"RENDERING"})).toBe(true);expect(jobActive({status:"DONE"})).toBe(false);
  expect(issueSummary([])).toBe("Ready to submit");
  expect(issueSummary([{code:"A",severity:"ERROR",detail:""},{code:"B",severity:"WARNING",detail:""}])).toBe("1 problem to fix, 1 suggestion");
  expect(issueSummary([{code:"B",severity:"WARNING",detail:""}])).toBe("Ready · 1 suggestion");
 });
 it("checks music uploads before sending",()=>{
  expect(audioUploadProblem("song.mp3",1000)).toBeNull();
  expect(audioUploadProblem("song.exe",1000)).toContain("MP3");
  expect(audioUploadProblem("song.wav",11_000_000)).toContain("10 MB");
  expect(audioMime("Track.M4A")).toBe("audio/mp4");
 });
 it("lists what to translate, stores translations and drops empty ones before saving",()=>{
  let sb=newStoryboard("Spring");sb.shots[0]!.caption="Meet it";
  expect(translationTargets(sb,T).map(t=>t.shotId+"."+t.key)).toEqual(["shot-1.title","shot-1.caption"]);
  sb=setTranslation(sb,"ar-EG","shot-1","title","ربيع");sb=setTranslation(sb,"ar-EG","shot-1","caption"," ");
  expect(translatedValue(sb,"ar-EG","shot-1","title")).toBe("ربيع");
  const clean=cleanStoryboard(sb,T);
  expect(clean.translations).toEqual({"ar-EG":{"shot-1":{fields:{title:"ربيع"}}}});
  expect(clean.shots[0]!.caption).toBe("Meet it");
  expect(cleanStoryboard(newStoryboard(),T).translations).toBeUndefined();
 });
});
