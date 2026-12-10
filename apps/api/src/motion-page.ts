import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {FORMATS,FPS,type CompiledStoryboard,type FormatId,type Shot,type Storyboard} from './motion-storyboard.js';

/**
 * Close-out M1: builds the self-contained render page for one format. All markup, styles and
 * the animation runtime below are original to this product. The page has no network access
 * (images and fonts are inline data URLs) and is fully deterministic: `__seek(frame)` sets every
 * element from the frame number alone, so any frame can be rendered in any order.
 */
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const FONT_DIR=()=>resolve(process.env.MARKETING_FONT_DIR??join(process.cwd(),'assets','fonts'));
const fontCache=new Map<string,string>();
function font(file:string){
 if(!fontCache.has(file))fontCache.set(file,readFileSync(join(FONT_DIR(),file)).toString('base64'));
 return fontCache.get(file)!;
}
const rtl=(locale:string)=>/^(ar|he|fa|ur)(-|$)/.test(locale);

/** One animated element: kind|delaySeconds|durationSeconds (plus kind-specific data attributes). */
const a=(kind:string,delay:number,dur:number)=>`data-a="${kind}|${delay}|${dur}"`;

function shotMarkup(s:Shot,images:Record<string,string>):string{
 const f=s.fields as Record<string,any>;
 const img=(ref:string|undefined,cls:string,anim:string)=>ref&&images[ref]?`<img class="${cls}" ${anim} src="${images[ref]}" alt="">`:'';
 switch(s.template){
  case 'TITLE':return `<div class="center col"><div class="bar" ${a('wipe',0,0.6)}></div>
   <h1 class="h1" ${a('rise',0.1,0.8)}>${esc(f.title)}</h1>${f.subtitle?`<p class="lead" ${a('rise',0.45,0.8)}>${esc(f.subtitle)}</p>`:''}</div>`;
  case 'KINETIC_TYPE':return `<div class="center col tight">${(f.lines as string[]).map((l,i)=>`<div class="kinetic${i%2?' accent':''}" ${a('rise',i*0.45,0.6)}>${esc(l)}</div>`).join('')}</div>`;
  case 'PRODUCT_HERO':return `<div class="layer glow" ${a('drift',0,0)} data-z="-2"></div><div class="layer orb" ${a('drift',0,0)} data-z="3"></div>
   <div class="hero"><div class="frame" ${a('pop',0,0.9)}>${img(f.image,'product',a('push',0,0))}</div>
   <div class="copy"><h2 class="h2" ${a('rise',0.35,0.7)}>${esc(f.headline)}</h2>${f.caption?`<p class="lead" ${a('rise',0.65,0.7)}>${esc(f.caption)}</p>`:''}</div></div>`;
  case 'PRODUCT_TURN':return `<div class="stage3d"><div class="card3d" ${a('turn',0,0)}>${img(f.image,'product',a('none',0,0))}</div>
   <div class="card3d mirror" ${a('turn',0,0)}>${img(f.image,'product',a('none',0,0))}</div></div>
   <h2 class="h2 caption3d" ${a('rise',0.4,0.7)}>${esc(f.headline)}</h2>`;
  case 'FEATURE_LIST':return `<div class="center col left"><h2 class="h2" ${a('rise',0,0.6)}>${esc(f.heading)}</h2><ul class="list">
   ${(f.items as string[]).map((t,i)=>`<li ${a('rise',0.45+i*0.35,0.55)}><span class="dot"></span>${esc(t)}</li>`).join('')}</ul></div>`;
  case 'STAT':return `<div class="center col"><div class="stat" ${a('count',0.1,1.4)} data-to="${Number(f.value)}" data-pre="${esc(f.prefix??'')}"
   data-suf="${esc(f.suffix??'')}">0</div><div class="bar" ${a('wipe',0.9,0.5)}></div><p class="lead" ${a('rise',1.0,0.6)}>${esc(f.label)}</p></div>`;
  case 'QUOTE':return `<div class="center col"><div class="qmark" ${a('pop',0,0.6)}>“</div><blockquote class="quote" ${a('rise',0.25,0.8)}>${esc(f.quote)}</blockquote>
   <p class="who" ${a('rise',0.8,0.6)}>— ${esc(f.attribution)}</p></div>`;
  case 'END_CARD':return `<div class="center col">${img(f.logo,'logo',a('pop',0,0.6))}<h2 class="h2" ${a('rise',0.25,0.7)}>${esc(f.cta)}</h2>
   <div class="button" ${a('wipe',0.6,0.5)}></div>${f.url?`<p class="lead" ${a('rise',0.75,0.6)}>${esc(f.url)}</p>`:''}</div>`;
 }
 throw new Error('Unknown template '+s.template);
}

/** The animation runtime (original). Pure function of the frame number; no timers, no randomness. */
const RUNTIME=`
const FPS=${FPS};
const cl=x=>Math.max(0,Math.min(1,x));
const out=t=>1-Math.pow(1-t,3);
const io=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const shots=[...document.querySelectorAll('.shot')];
const fmt=n=>Math.round(n).toLocaleString(document.documentElement.lang);
function apply(el,t,len){
 const [kind,d,dur]=el.dataset.a.split('|');const p=out(cl((t-(+d))/Math.max(0.0001,+dur)));
 switch(kind){
  case 'rise':el.style.opacity=p;el.style.transform='translateY('+((1-p)*4)+'vmin)';break;
  case 'pop':el.style.opacity=p;el.style.transform='scale('+(0.9+0.1*p)+')';break;
  case 'wipe':el.style.clipPath='inset(0 '+((1-p)*100)+'% 0 0)';break;
  case 'count':el.textContent=el.dataset.pre+fmt((+el.dataset.to)*p)+el.dataset.suf;break;
  case 'push':el.style.transform='scale('+(1+0.06*io(cl(t/len)))+')';break;
  case 'drift':{const z=+el.dataset.z;el.style.transform='translate('+((cl(t/len)-0.5)*z*1.6)+'vmin,'+((cl(t/len)-0.5)*z*-0.8)+'vmin)';break;}
  case 'turn':{const r=-32+64*io(cl(t/len));el.style.transform=(el.classList.contains('mirror')?'translateY(104%) scaleY(-1) ':'')+'rotateY('+r+'deg)';break;}
 }
}
window.__seek=function(f){
 for(const s of shots){
  const st=+s.dataset.s,en=+s.dataset.e;
  if(f<st||f>=en){s.style.display='none';continue;}
  s.style.display='';
  const tin=out(cl((f-st)/12)),tr=s.dataset.t;
  s.style.opacity=tr==='FADE'?tin:1;
  s.style.transform=tr==='SLIDE'?'translateX('+((1-tin)*(document.documentElement.dir==='rtl'?-100:100))+'%)':'';
  const t=(f-st)/FPS,len=(en-st)/FPS;
  for(const el of s.querySelectorAll('[data-a]'))apply(el,t,len);
 }
 return f;
};
/* Close-out Z1: text-fit probe. Each shot is shown at its last frame; any text box wider than its container
   (an unbreakable run) or reaching outside the frame is reported (QA fails the render instead of shipping clipped text). */
window.__fit=function(){
 const bad=[];const W=innerWidth,H=innerHeight;
 for(const s of shots){
  window.__seek(+s.dataset.e-1);
  for(const el of s.querySelectorAll('.h1,.h2,.lead,.kinetic,.list li,.stat,.quote,.who,.cap')){
   const r=el.getBoundingClientRect();
   if(el.scrollWidth>el.clientWidth+2||r.left<-1||r.right>W+1||r.top<-1||r.bottom>H+1)
    bad.push({shot:s.dataset.id,text:(el.textContent||'').slice(0,40)});
  }
 }
 window.__seek(0);
 return bad;
};
window.__seek(0);
`;

export function buildMotionPage(sb:Storyboard,compiled:CompiledStoryboard,format:FormatId,images:Record<string,string>,opts:{proof:boolean}):string{
 const {width,height}=FORMATS[format];
 const isRtl=rtl(sb.locale);
 const family=isRtl?'NotoSansArabic':'NotoSans';
 const faces=['Regular','Bold'].map((w,i)=>`@font-face{font-family:Brand;font-weight:${i?700:400};src:url(data:font/ttf;base64,${font(family+'-'+w+'.ttf')}) format('truetype');}`).join('');
 const st=sb.style,portrait=format==='PORTRAIT';
 const css=`${faces}
 *{box-sizing:border-box;margin:0;padding:0}html,body{width:${width}px;height:${height}px;overflow:hidden;background:${st.background}}
 body{font-family:Brand,sans-serif;color:${st.text};-webkit-font-smoothing:antialiased}
 .shot{position:absolute;inset:0;overflow:hidden;background:${st.background};display:flex;align-items:center;justify-content:center;padding:${portrait?9:7}vmin}
 .center{width:100%;height:100%;display:flex;align-items:center;justify-content:center;text-align:center}
 .col{flex-direction:column;gap:3vmin}.tight{gap:1.5vmin}.left{align-items:flex-start;text-align:start}
 .h1{font-weight:700;font-size:${portrait?10:9}vmin;line-height:1.05;letter-spacing:-0.02em;max-width:90%}
 .h2{font-weight:700;font-size:${portrait?7.4:6.4}vmin;line-height:1.1;letter-spacing:-0.01em}
 .lead{font-size:${portrait?4.4:3.6}vmin;line-height:1.35;opacity:.9;max-width:85%}
 .kinetic{font-weight:700;font-size:${portrait?11:9.5}vmin;line-height:1.02;letter-spacing:-0.02em}.accent{color:${st.accent}}
 .bar{width:14vmin;height:1.2vmin;border-radius:1vmin;background:${st.accent}}
 .button{width:30vmin;height:1.4vmin;border-radius:1vmin;background:${st.accent}}
 .layer{position:absolute;pointer-events:none}.glow{inset:-20%;background:radial-gradient(circle at 30% 40%,${st.accent}55,transparent 55%)}
 .orb{width:22vmin;height:22vmin;border-radius:50%;right:8%;top:12%;background:${st.accent};opacity:.25;filter:blur(1vmin)}
 .hero{position:relative;display:flex;flex-direction:${portrait?'column':'row'};align-items:center;gap:6vmin;width:100%}
 .frame{flex:0 0 auto;width:${portrait?70:44}vmin;aspect-ratio:1;border-radius:3vmin;overflow:hidden;background:${st.surface};box-shadow:0 4vmin 9vmin #0006}
 .product{width:100%;height:100%;object-fit:cover;display:block}.copy{flex:1;text-align:start}
 .stage3d{position:relative;width:${portrait?64:46}vmin;aspect-ratio:1;perspective:140vmin;margin-bottom:${portrait?24:14}vmin}
 .card3d{position:absolute;inset:0;border-radius:3vmin;overflow:hidden;background:${st.surface};transform-style:preserve-3d;box-shadow:0 3vmin 8vmin #0007}
 .mirror{opacity:.22;-webkit-mask-image:linear-gradient(to top,#000 0%,transparent 45%)}
 .caption3d{position:absolute;bottom:${portrait?12:8}vmin;width:100%;text-align:center}
 .list{list-style:none;display:flex;flex-direction:column;gap:2.4vmin;font-size:${portrait?5:4.2}vmin}
 .list li{display:flex;align-items:center;gap:2.4vmin}.dot{flex:0 0 auto;width:2vmin;height:2vmin;border-radius:50%;background:${st.accent}}
 .stat{font-weight:700;font-size:${portrait?22:19}vmin;line-height:1;color:${st.accent};font-variant-numeric:tabular-nums}
 .qmark{font-size:24vmin;line-height:.6;color:${st.accent};font-weight:700}
 .quote{font-size:${portrait?6:5}vmin;line-height:1.3;max-width:88%}.who{font-size:3.4vmin;opacity:.8}
 .logo{max-width:40vmin;max-height:18vmin;object-fit:contain}
 .capbox{position:absolute;left:0;right:0;bottom:${portrait?9:6}vmin;display:flex;justify-content:center;z-index:50}
 .cap{max-width:86%;padding:1.2vmin 2.4vmin;border-radius:1.2vmin;
  background:#000000b8;color:#fff;font-size:${portrait?4:3.2}vmin;line-height:1.3;text-align:center}
 .h1,.h2,.lead,.kinetic,.list li,.quote,.who,.cap{unicode-bidi:plaintext;overflow-wrap:anywhere}
 .proof{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:99}
 .proof span{transform:rotate(-24deg);font-weight:700;font-size:8vmin;color:#d01010;opacity:.22;letter-spacing:.06em;white-space:nowrap}`;
 const sections=sb.shots.map((s,i)=>{const t=compiled.timeline[i]!;
  const cap=s.caption?`<div class="capbox"><div class="cap" ${a('rise',0.2,0.4)}>${esc(s.caption)}</div></div>`:'';
  return `<section class="shot" data-id="${esc(s.id)}" data-s="${t.start}" data-e="${t.end}" data-t="${t.transitionIn}" style="z-index:${i+1}">${shotMarkup(s,images)}${cap}</section>`;}).join('\n');
 return `<!doctype html><html lang="${esc(sb.locale)}" dir="${isRtl?'rtl':'ltr'}"><head><meta charset="utf-8"><style>${css}</style></head><body>
${sections}${opts.proof?'<div class="proof"><span>PROOF – NOT APPROVED</span></div>':''}<script>${RUNTIME}</script></body></html>`;
}
