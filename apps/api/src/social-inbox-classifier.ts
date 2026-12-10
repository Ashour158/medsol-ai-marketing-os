// Blueprint: WF93
/**
 * WF93: deterministic, advisory buyer-intent classifier (English and Arabic).
 * Pure: no I/O, no model call. A person can always override the tag.
 * Model-assisted tagging (when ai.draftingEnabled) is not wired in this tranche;
 * the deterministic result is the only source and is labelled advisory.
 */
export type BuyerTag='BUYER_INTENT'|'GENERAL';
export interface BuyerIntentResult{tag:BuyerTag;signals:string[];advisory:true;method:'DETERMINISTIC_KEYWORDS'}

const EN:readonly [string,RegExp][]=[
 ['price',/\bprices?\b|\bpricing\b/],
 ['how much',/\bhow much\b|\bhow mu?ch\b/],
 ['cost',/\bcosts?\b/],
 ['book',/\bbook(ing|ed)?\b|\bappointment\b|\breserve\b/],
 ['available',/\bavailab(le|ility)\b|\bin stock\b/],
 ['buy',/\b(buy|purchase|order)\b/],
];
/** Arabic stems, matched after normalisation (no diacritics, unified alef/yaa/taa marbuta). */
const AR:readonly [string,RegExp][]=[
 ['price',/سعر|اسعار|الاسعار/],
 ['how much',/بكم|كم السعر|كم سعر|كم ثمن|كم التكلفه/],
 ['cost',/تكلفه|التكلفه|ثمن/],
 ['book',/حجز|احجز|موعد|ميعاد/],
 ['available',/متوفر|متاح|موجود عندكم/],
 ['buy',/شراء|اشتري|اطلب|طلب/],
];
export function normaliseArabic(s:string){
 return s.replace(/[ً-ٰٟـ]/g,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
}
export function classifyBuyerIntent(text:string):BuyerIntentResult{
 const en=text.toLowerCase(),ar=normaliseArabic(text);
 const signals=new Set<string>();
 for(const [k,re] of EN)if(re.test(en))signals.add(k);
 for(const [k,re] of AR)if(re.test(ar))signals.add(k);
 return{tag:signals.size?'BUYER_INTENT':'GENERAL',signals:[...signals].sort(),advisory:true,method:'DETERMINISTIC_KEYWORDS'};
}
