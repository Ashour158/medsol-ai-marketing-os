import {describe,expect,it} from 'vitest';
import {bidiClass,bidiLevels,bidiSegments,isolateLatinQuantities,reorderVisual,visualOrder} from './unicode-bidi.js';
const strip=(s:string)=>s.replace(/[‪-‮⁦-⁩]/g,'');
describe('Close-out round 2 E41 Unicode bidi algorithm (UAX #9)',()=>{
 it('classifies characters',()=>{
  expect(['a','א','س','5','٥','+','$',',',' ','ّ','‫','⁧','(','‍'].map(c=>bidiClass(c.codePointAt(0)!)))
   .toEqual(['L','R','AL','EN','AN','ES','ET','CS','WS','NSM','RLE','RLI','ON','BN']);
 });
 it('detects the paragraph direction from the first strong character, skipping isolates (P2-P3)',()=>{
  expect(bidiLevels('hello').paragraphLevel).toBe(0);
  expect(bidiLevels('123 שלום').paragraphLevel).toBe(1);
  expect(bidiLevels('⁧שלום⁩ hello').paragraphLevel).toBe(0);
 });
 it('orders mixed lines like a conforming renderer',()=>{
  expect(reorderVisual('car is בית.',0)).toBe('car is תיב.');
  expect(reorderVisual('בית car',1)).toBe('car תיב');
  expect(reorderVisual('سعر 25%',1)).toBe('%25 رعس');           // W2: digits after Arabic letters are Arabic numbers
  expect(reorderVisual('בית 25% off',1)).toBe('off 25% תיב');     // W5: % joins the European number
  expect(reorderVisual('price: 1,234.50',0)).toBe('price: 1,234.50');// W4: separators inside numbers
 });
 it('applies explicit embeddings, overrides and isolates (X1-X10)',()=>{
  expect(strip(reorderVisual('a‮bc‬d',0))).toBe('acbd');                    // RLO override
  expect(strip(reorderVisual('a‭בג‬d',0))).toBe('aבגd');                    // LRO keeps Hebrew left to right
  expect(strip(reorderVisual('a ⁧ב c⁩ d',0))).toBe('a c ב d');               // RLI isolate
  expect(strip(reorderVisual('⁨שלום world⁩!',0))).toBe('world םולש!');        // FSI picks RTL from content
  const deep='‫'.repeat(130)+'x';expect(Math.max(...bidiLevels(deep,0).levels)).toBeLessThanOrEqual(126); // explicit depth stops at 125; implicit rules may add one
 });
 it('pairs brackets and mirrors them in right-to-left runs (N0, L4)',()=>{
  expect(reorderVisual('א(ב)',1)).toBe('(ב)א');
  expect(reorderVisual('a (בג) d',0)).toBe('a (גב) d');
  expect(reorderVisual('אב (cd) גד',1)).toBe('דג (cd) בא');
 });
 it('puts trailing whitespace at the paragraph level (L1) and reverses runs from the top level (L2)',()=>{
  expect(bidiLevels('שלום  ',0).levels.slice(-2)).toEqual([0,0]);
  expect(visualOrder([0,1,1,2,2,1,0])).toEqual([0,5,3,4,2,1,6]);
 });
 it('gives drawable segments in visual order; Arabic keeps logical text for the shaper',()=>{
  const segs=bidiSegments('خصم 25% على Cardio-X 10 mg للبالغين.',true);
  const visual=segs.map(s=>s.text).join('');
  expect(visual.indexOf('Cardio-X 10 mg')).toBeGreaterThanOrEqual(0);
  expect(segs.find(s=>s.text==='25')).toMatchObject({level:2,arabic:false}); // Arabic-context digits are numbers (W2) at level 2
  expect(segs.findIndex(s=>s.text==='%')).toBeLessThan(segs.findIndex(s=>s.text==='25'));          // and % reads to their left
  expect(segs[0]!.text).toBe('.');                                                    // sentence end is at the visual left of an RTL line
  expect(segs.find(s=>s.text==='خصم')).toMatchObject({level:1,arabic:true});
  expect(segs.findIndex(s=>s.text==='للبالغين')).toBeLessThan(segs.findIndex(s=>s.text==='خصم'));
 });
 it('keeps Latin dosages left to right in Arabic lines (HL5) and never draws the controls',()=>{
  expect(isolateLatinQuantities('جرعة (10 mg) و 5 ml/kg')).toBe('جرعة (\u206610 mg\u2069) و \u20665 ml/kg\u2069');
  expect(isolateLatinQuantities('خصم 25%')).toBe('خصم 25%');
  const segs=bidiSegments('جرعة واحدة (10 mg) يوميًا',true);
  const line=segs.map(s=>s.text).join('');
  expect(line).toContain('(10 mg)');
  expect(/[\u2066-\u2069]/.test(line)).toBe(false);
 });
});
