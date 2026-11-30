/**
 * Close-out round 2 (E41): the Unicode Bidirectional Algorithm (UAX #9), in-house, for one paragraph (a rendered line).
 * Implements P2-P3, explicit embeddings, overrides and isolates (X1-X10, depth 125), weak types (W1-W7), bracket pairs
 * (N0), neutrals (N1-N2), implicit levels (I1-I2), line rules L1-L2 and mirroring (L4). Bidi classes come from a compact
 * table of the scripts and symbols we render (Latin, Arabic, Hebrew, Syriac, Thaana, digits, punctuation, controls);
 * other characters default to L, as the standard does for unassigned left-to-right blocks.
 */
export type BidiClass='L'|'R'|'AL'|'EN'|'ES'|'ET'|'AN'|'CS'|'NSM'|'BN'|'B'|'S'|'WS'|'ON'|'LRE'|'LRO'|'RLE'|'RLO'|'PDF'|'LRI'|'RLI'|'FSI'|'PDI';
type Range=[number,number,BidiClass];
const r=(a:number,b:number,c:BidiClass):Range=>[a,b,c],s=(a:number,c:BidiClass):Range=>[a,a,c];
/** First match wins: specific code points and marks before the broad script blocks. */
const TABLE:readonly Range[]=[
 s(0x202A,'LRE'),s(0x202B,'RLE'),s(0x202C,'PDF'),s(0x202D,'LRO'),s(0x202E,'RLO'),s(0x2066,'LRI'),s(0x2067,'RLI'),s(0x2068,'FSI'),s(0x2069,'PDI'),
 s(0x200E,'L'),s(0x200F,'R'),s(0x061C,'AL'),
 s(0x0A,'B'),s(0x0D,'B'),r(0x1C,0x1E,'B'),s(0x85,'B'),s(0x2029,'B'),
 s(0x09,'S'),s(0x0B,'S'),s(0x1F,'S'),
 s(0x0C,'WS'),s(0x20,'WS'),s(0x1680,'WS'),r(0x2000,0x200A,'WS'),s(0x2028,'WS'),s(0x205F,'WS'),s(0x3000,'WS'),
 r(0x00,0x08,'BN'),r(0x0E,0x1B,'BN'),r(0x7F,0x84,'BN'),r(0x86,0x9F,'BN'),s(0xAD,'BN'),s(0x180E,'BN'),r(0x200B,0x200D,'BN'),r(0x2060,0x2064,'BN'),s(0xFEFF,'BN'),
 r(0x30,0x39,'EN'),s(0xB2,'EN'),s(0xB3,'EN'),s(0xB9,'EN'),r(0x06F0,0x06F9,'EN'),s(0x2070,'EN'),r(0x2074,0x2079,'EN'),r(0x2080,0x2089,'EN'),r(0xFF10,0xFF19,'EN'),
 s(0x2B,'ES'),s(0x2D,'ES'),s(0x207A,'ES'),s(0x207B,'ES'),s(0x208A,'ES'),s(0x208B,'ES'),s(0x2212,'ES'),s(0xFB29,'ES'),s(0xFE62,'ES'),s(0xFE63,'ES'),s(0xFF0B,'ES'),s(0xFF0D,'ES'),
 r(0x23,0x25,'ET'),r(0xA2,0xA5,'ET'),s(0xB0,'ET'),s(0xB1,'ET'),s(0x058F,'ET'),s(0x0609,'ET'),s(0x060A,'ET'),s(0x066A,'ET'),r(0x2030,0x2034,'ET'),r(0x20A0,0x20CF,'ET'),
 s(0x212E,'ET'),s(0x2213,'ET'),s(0xFE5F,'ET'),s(0xFE69,'ET'),s(0xFE6A,'ET'),r(0xFF03,0xFF05,'ET'),s(0xFFE0,'ET'),s(0xFFE1,'ET'),s(0xFFE5,'ET'),s(0xFFE6,'ET'),
 r(0x0600,0x0605,'AN'),r(0x0660,0x0669,'AN'),s(0x066B,'AN'),s(0x066C,'AN'),s(0x06DD,'AN'),s(0x08E2,'AN'),
 s(0x2C,'CS'),s(0x2E,'CS'),s(0x2F,'CS'),s(0x3A,'CS'),s(0xA0,'CS'),s(0x060C,'CS'),s(0x202F,'CS'),s(0x2044,'CS'),s(0xFE50,'CS'),s(0xFE52,'CS'),s(0xFE55,'CS'),
 s(0xFF0C,'CS'),s(0xFF0E,'CS'),s(0xFF0F,'CS'),s(0xFF1A,'CS'),
 r(0x0300,0x036F,'NSM'),r(0x0483,0x0489,'NSM'),r(0x0591,0x05BD,'NSM'),s(0x05BF,'NSM'),s(0x05C1,'NSM'),s(0x05C2,'NSM'),s(0x05C4,'NSM'),s(0x05C5,'NSM'),s(0x05C7,'NSM'),
 r(0x0610,0x061A,'NSM'),r(0x064B,0x065F,'NSM'),s(0x0670,'NSM'),r(0x06D6,0x06DC,'NSM'),r(0x06DF,0x06E4,'NSM'),s(0x06E7,'NSM'),s(0x06E8,'NSM'),r(0x06EA,0x06ED,'NSM'),
 s(0x0711,'NSM'),r(0x0730,0x074A,'NSM'),r(0x07A6,0x07B0,'NSM'),r(0x08D3,0x08E1,'NSM'),r(0x08E3,0x08FF,'NSM'),r(0x20D0,0x20F0,'NSM'),r(0xFE00,0xFE0F,'NSM'),r(0xFE20,0xFE2F,'NSM'),
 r(0x0590,0x05FF,'R'),r(0x07C0,0x085F,'R'),r(0xFB1D,0xFB4F,'R'),r(0x10800,0x10FFF,'R'),
 r(0x0600,0x06FF,'AL'),r(0x0700,0x074F,'AL'),r(0x0750,0x077F,'AL'),r(0x0780,0x07BF,'AL'),r(0x0860,0x08FF,'AL'),r(0xFB50,0xFDCF,'AL'),r(0xFDF0,0xFDFF,'AL'),r(0xFE70,0xFEFE,'AL'),
 r(0x1EE00,0x1EEFF,'AL'),
 r(0x21,0x22,'ON'),r(0x26,0x2A,'ON'),r(0x3B,0x40,'ON'),r(0x5B,0x60,'ON'),r(0x7B,0x7E,'ON'),s(0xA1,'ON'),r(0xA6,0xA9,'ON'),r(0xAB,0xAC,'ON'),r(0xAE,0xAF,'ON'),s(0xB4,'ON'),
 r(0xB6,0xB8,'ON'),r(0xBB,0xBF,'ON'),s(0xD7,'ON'),s(0xF7,'ON'),r(0x2010,0x2027,'ON'),r(0x2035,0x2043,'ON'),r(0x2045,0x205E,'ON'),r(0x2190,0x2BFF,'ON'),r(0x3001,0x3003,'ON'),
 s(0xFD3E,'ON'),s(0xFD3F,'ON'),r(0xFE10,0xFE19,'ON'),r(0xFE30,0xFE4F,'ON'),s(0xFE51,'ON'),s(0xFE54,'ON'),r(0xFE56,0xFE5E,'ON'),s(0xFE60,'ON'),s(0xFE61,'ON'),
 r(0xFE64,0xFE66,'ON'),s(0xFE68,'ON'),s(0xFE6B,'ON'),s(0xFF01,'ON'),s(0xFF02,'ON'),r(0xFF06,0xFF0A,'ON'),r(0xFF1B,0xFF20,'ON'),r(0xFF3B,0xFF40,'ON'),r(0xFF5B,0xFF65,'ON'),
];
export function bidiClass(cp:number):BidiClass{for(const [a,b,c] of TABLE)if(cp>=a&&cp<=b)return c;return 'L';}
const MIRROR:Record<string,string>={'(':')',')':'(','[':']',']':'[','{':'}','}':'{','<':'>','>':'<','«':'»','»':'«','‹':'›','›':'‹'};
const OPEN:Record<string,string>={'(':')','[':']','{':'}'};
const ISOLATE_INIT=new Set<BidiClass>(['LRI','RLI','FSI']);
const NI=new Set<BidiClass>(['B','S','WS','ON','LRI','RLI','FSI','PDI']);
const REMOVED=new Set<BidiClass>(['LRE','RLE','LRO','RLO','PDF','BN']);

/** P2/P3: direction of the first strong character, skipping isolated content; null when none. */
function firstStrong(types:readonly BidiClass[],from=0,to=types.length):0|1|null{
 let depth=0;
 for(let i=from;i<to;i++){const t=types[i]!;
  if(ISOLATE_INIT.has(t)){depth++;continue;}
  if(t==='PDI'){if(depth>0)depth--;else if(to!==types.length)return null;continue;}
  if(depth===0&&(t==='L'))return 0;if(depth===0&&(t==='R'||t==='AL'))return 1;
 }
 return null;
}
/** Resolved embedding level per character (code point) of one paragraph. */
export function bidiLevels(text:string,base?:0|1){
 const chars=[...text],orig=chars.map(c=>bidiClass(c.codePointAt(0)!)),n=chars.length;
 // BD9: matching PDI of each isolate initiator.
 const matchPDI=new Array<number>(n).fill(-1),matched=new Array<boolean>(n).fill(false);
 {const st:number[]=[];for(let i=0;i<n;i++){if(ISOLATE_INIT.has(orig[i]!))st.push(i);else if(orig[i]==='PDI'&&st.length){const o=st.pop()!;matchPDI[o]=i;matched[i]=true;}else if(orig[i]==='B')st.length=0;}}
 const para:0|1=base??firstStrong(orig)??0;
 // X1-X8
 const levels=new Array<number>(n).fill(para),types=orig.slice();
 const stack:{level:number;override:'L'|'R'|null;isolate:boolean}[]=[{level:para,override:null,isolate:false}];
 let overflowIsolate=0,overflowEmbed=0,validIsolate=0;
 const top=()=>stack[stack.length-1]!;
 const nextOdd=(l:number)=>l%2?l+2:l+1,nextEven=(l:number)=>l%2?l+1:l+2;
 for(let i=0;i<n;i++){
  const t=orig[i]!;
  if(t==='RLE'||t==='LRE'||t==='RLO'||t==='LRO'){
   levels[i]=top().level;types[i]='BN';
   const nl=t==='RLE'||t==='RLO'?nextOdd(top().level):nextEven(top().level);
   if(nl<=125&&overflowIsolate===0&&overflowEmbed===0)stack.push({level:nl,override:t==='RLO'?'R':t==='LRO'?'L':null,isolate:false});
   else if(overflowIsolate===0)overflowEmbed++;
  }else if(ISOLATE_INIT.has(t)){
   levels[i]=top().level;if(top().override)types[i]=top().override!;
   let rtl=t==='RLI';
   if(t==='FSI')rtl=firstStrong(orig,i+1,matchPDI[i]!>=0?matchPDI[i]!:n)===1;
   const nl=rtl?nextOdd(top().level):nextEven(top().level);
   if(nl<=125&&overflowIsolate===0&&overflowEmbed===0){validIsolate++;stack.push({level:nl,override:null,isolate:true});}
   else overflowIsolate++;
  }else if(t==='PDI'){
   if(overflowIsolate>0)overflowIsolate--;
   else if(validIsolate>0){overflowEmbed=0;while(!top().isolate)stack.pop();stack.pop();validIsolate--;}
   levels[i]=top().level;if(top().override)types[i]=top().override!;
  }else if(t==='PDF'){
   levels[i]=top().level;types[i]='BN';
   if(overflowIsolate>0){}else if(overflowEmbed>0)overflowEmbed--;else if(!top().isolate&&stack.length>=2)stack.pop();
  }else if(t==='B'){levels[i]=para;}
  else if(t==='BN'){levels[i]=top().level;}
  else{levels[i]=top().level;if(top().override)types[i]=top().override!;}
 }
 // X10: isolating run sequences over the characters not removed by X9.
 const kept=[...Array(n).keys()].filter(i=>!REMOVED.has(orig[i]!));
 const runs:number[][]=[];
 for(const i of kept){const last=runs[runs.length-1];if(last&&levels[last[last.length-1]!]===levels[i])last.push(i);else runs.push([i]);}
 const runOf=new Map<number,number[]>();for(const run of runs)runOf.set(run[0]!,run);
 const sequences:number[][]=[];
 for(const run of runs){
  if(orig[run[0]!]==='PDI'&&matched[run[0]!])continue;
  const seq=[...run];
  for(;;){const lastIdx=seq[seq.length-1]!;
   if(!ISOLATE_INIT.has(orig[lastIdx]!)||matchPDI[lastIdx]!<0)break;
   const next=runOf.get(matchPDI[lastIdx]!);if(!next)break;seq.push(...next);}
  sequences.push(seq);
 }
 const prevKept=(i:number)=>{for(let j=i-1;j>=0;j--)if(!REMOVED.has(orig[j]!))return j;return -1;};
 const nextKept=(i:number)=>{for(let j=i+1;j<n;j++)if(!REMOVED.has(orig[j]!))return j;return -1;};
 for(const seq of sequences){
  const lvl=levels[seq[0]!]!;
  const p=prevKept(seq[0]!),last=seq[seq.length-1]!;
  const before=p<0?para:levels[p]!;
  const q=ISOLATE_INIT.has(orig[last]!)?-1:nextKept(last);
  const after=q<0?para:levels[q]!;
  const sos:BidiClass=Math.max(lvl,before)%2?'R':'L',eos:BidiClass=Math.max(lvl,after)%2?'R':'L';
  const T=seq.map(i=>types[i]!);
  // W1
  for(let k=0;k<T.length;k++)if(T[k]==='NSM')T[k]=k===0?sos:(ISOLATE_INIT.has(T[k-1]!)||T[k-1]==='PDI')?'ON':T[k-1]!;
  // W2, W3
  for(let k=0;k<T.length;k++)if(T[k]==='EN'){for(let j=k-1;j>=-1;j--){const t=j<0?sos:T[j]!;if(t==='L'||t==='R'||t==='AL'){if(t==='AL')T[k]='AN';break;}}}
  for(let k=0;k<T.length;k++)if(T[k]==='AL')T[k]='R';
  // W4
  for(let k=1;k<T.length-1;k++){
   if(T[k]==='ES'&&T[k-1]==='EN'&&T[k+1]==='EN')T[k]='EN';
   else if(T[k]==='CS'&&T[k-1]==='EN'&&T[k+1]==='EN')T[k]='EN';
   else if(T[k]==='CS'&&T[k-1]==='AN'&&T[k+1]==='AN')T[k]='AN';
  }
  // W5
  for(let k=0;k<T.length;k++)if(T[k]==='ET'){let e=k;while(e<T.length&&T[e]==='ET')e++;
   const touch=(k>0&&T[k-1]==='EN')||(e<T.length&&T[e]==='EN');if(touch)for(let j=k;j<e;j++)T[j]='EN';k=e-1;}
  // W6
  for(let k=0;k<T.length;k++)if(T[k]==='ES'||T[k]==='ET'||T[k]==='CS')T[k]='ON';
  // W7
  for(let k=0;k<T.length;k++)if(T[k]==='EN'){for(let j=k-1;j>=-1;j--){const t=j<0?sos:T[j]!;if(t==='L'||t==='R'){if(t==='L')T[k]='L';break;}}}
  // N0: bracket pairs (BD16), in order of their opening bracket.
  const e:BidiClass=lvl%2?'R':'L';
  const strong=(t:BidiClass)=>t==='L'?'L':(t==='R'||t==='EN'||t==='AN')?'R':null;
  const pairs:[number,number][]=[];
  {const st:{ch:string;k:number}[]=[];
   for(let k=0;k<T.length;k++){if(T[k]!=='ON')continue;const ch=chars[seq[k]!]!;
    if(OPEN[ch]){if(st.length>=63)break;st.push({ch,k});}
    else{for(let j=st.length-1;j>=0;j--)if(OPEN[st[j]!.ch]===ch){pairs.push([st[j]!.k,k]);st.length=j;break;}}}
   pairs.sort((a,b)=>a[0]-b[0]);}
  for(const [o,c] of pairs){
   let found:BidiClass|null=null,opposite=false;
   for(let k=o+1;k<c;k++){const sd=strong(T[k]!);if(sd===e){found=e;break;}if(sd)opposite=true;}
   let set:BidiClass|null=found;
   if(!set&&opposite){let ctx:BidiClass=sos;for(let k=o-1;k>=0;k--){const sd=strong(T[k]!);if(sd){ctx=sd;break;}}set=ctx!==e?ctx:e;}
   if(set){T[o]=set;T[c]=set;
    for(const b of [o,c])for(let k=b+1;k<T.length&&orig[seq[k]!]==='NSM';k++)T[k]=set;}
  }
  // N1, N2
  for(let k=0;k<T.length;k++)if(NI.has(T[k]!)){
   let end=k;while(end<T.length&&NI.has(T[end]!))end++;
   const lead=k===0?sos:strong(T[k-1]!)??sos,trail=end>=T.length?eos:strong(T[end]!)??eos;
   const v:BidiClass=lead===trail?lead:e;
   for(let j=k;j<end;j++)T[j]=v;k=end-1;
  }
  // I1, I2
  seq.forEach((i,k)=>{const t=T[k]!;
   if(lvl%2===0){if(t==='R')levels[i]=lvl+1;else if(t==='AN'||t==='EN')levels[i]=lvl+2;}
   else if(t==='L'||t==='EN'||t==='AN')levels[i]=lvl+1;});
 }
 // Removed characters take the level of the character before them.
 for(let i=0;i<n;i++)if(REMOVED.has(orig[i]!))levels[i]=i>0?levels[i-1]!:para;
 // L1: separators, and whitespace/isolate controls before them or at the end of the line, go to the paragraph level.
 for(let i=n-1,trailing=true;i>=0;i--){const t=orig[i]!;
  if(t==='S'||t==='B'){levels[i]=para;trailing=true;continue;}
  if(trailing&&(t==='WS'||ISOLATE_INIT.has(t)||t==='PDI'||REMOVED.has(t))){levels[i]=para;continue;}
  trailing=false;}
 return{chars,levels,paragraphLevel:para};
}
/** L2: visual order of items with the given levels (reverse runs from the highest level down to the lowest odd level). */
export function visualOrder(levels:readonly number[]):number[]{
 const idx=levels.map((_,i)=>i);if(!levels.length)return idx;
 const max=Math.max(...levels),minOdd=Math.min(...levels.filter(l=>l%2===1),max+1);
 for(let lvl=max;lvl>=minOdd&&lvl>0;lvl--){
  for(let i=0;i<idx.length;){if(levels[idx[i]!]!<lvl){i++;continue;}let j=i;while(j<idx.length&&levels[idx[j]!]!>=lvl)j++;
   const part=idx.slice(i,j).reverse();idx.splice(i,j-i,...part);i=j;}
 }
 return idx;
}
/** The whole line in visual order, with mirrored brackets in right-to-left runs (L4). */
export function reorderVisual(text:string,base?:0|1){
 const {chars,levels}=bidiLevels(text,base);
 return visualOrder(levels).map(i=>levels[i]!%2&&MIRROR[chars[i]!]?MIRROR[chars[i]!]!:chars[i]!).join('');
}

const ARABIC_SCRIPT=/[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
export type BidiSegment={text:string;level:number;arabic:boolean;space:boolean};
/**
 * Pieces of one line in visual (left-to-right drawing) order. A segment is a stretch of one level and one kind (Arabic
 * script, whitespace, or other). Arabic segments keep their logical text: the font shaper lays them out right to left.
 * Other text at an odd (right-to-left) level is reversed here, with brackets mirrored.
 */
export function bidiSegments(text:string,rtl:boolean):BidiSegment[]{
 const {chars,levels}=bidiLevels(rtl?isolateLatinQuantities(text):text,rtl?1:0);
 const kindOf=(c:string)=>/\s/.test(c)?'S':ARABIC_SCRIPT.test(c)?'A':'O';
 const segs:{chars:string[];level:number;kind:string}[]=[];
 chars.forEach((c,i)=>{const k=kindOf(c),last=segs[segs.length-1];
  if(last&&last.level===levels[i]&&last.kind===k)last.chars.push(c);else segs.push({chars:[c],level:levels[i]!,kind:k});});
 return visualOrder(segs.map(x=>x.level)).map(i=>{const x=segs[i]!;
  const odd=x.level%2===1&&x.kind==='O';
  const visible=x.chars.filter(c=>!CONTROLS.test(c));
  return{text:odd?[...visible].reverse().map(c=>MIRROR[c]??c).join(''):visible.join(''),level:x.level,arabic:x.kind==='A',space:x.kind==='S'};})
  .filter(g=>g.text.length>0);
}
/** Invisible bidi controls: they steer the algorithm but are never drawn (fonts may have no glyph for them). */
const CONTROLS=/[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/;
/**
 * Higher-level protocol (UAX #9 HL5) for right-to-left lines: a Latin quantity (a number with a Latin unit such as
 * "10 mg", "5 ml", "2 x 10 IU") is kept left to right as an isolate, so a dosage never reads "mg 10". Text already
 * inside explicit controls is left alone.
 */
export function isolateLatinQuantities(text:string):string{
 if(/[\u202A-\u202E\u2066-\u2069]/.test(text))return text;
 return text.replace(/\d[\d.,]*(?:\s?[x×]\s?\d[\d.,]*)?\s?(?:mg|mcg|µg|ug|ml|mL|g|kg|l|L|IU|mmol|mmHg|cm|mm|m|km|kcal|h|min|s)\b(?:\/(?:mL|ml|kg|day|d|h))?/g,(m,at:number)=>
  // After a Latin word ("Cardio-X 10 mg") the quantity already belongs to that left-to-right phrase.
  /[A-Za-z][^\s]*\s*$/.test(text.slice(Math.max(0,at-40),at))?m:'\u2066'+m+'\u2069');
}
