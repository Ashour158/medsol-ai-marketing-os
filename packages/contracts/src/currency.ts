/**
 * ISO 4217 minor-unit exponents: the single source of truth for every amount stored as integer minor units
 * ("cents"). Browsers' Intl tables disagree with ISO for some currencies (for example IQD, HUF), so money is
 * never scaled with Intl. Currencies not listed use two decimal places.
 */
const ZERO=['BIF','CLP','DJF','GNF','ISK','JPY','KMF','KRW','PYG','RWF','UGX','UYI','VND','VUV','XAF','XOF','XPF'] as const;
const THREE=['BHD','IQD','JOD','KWD','LYD','OMR','TND'] as const;
const FOUR=['CLF','UYW'] as const;
const EXPONENTS:Readonly<Record<string,number>>=Object.freeze(Object.fromEntries([
 ...ZERO.map(c=>[c,0]),...THREE.map(c=>[c,3]),...FOUR.map(c=>[c,4]),
]));
export const CURRENCY_CODE=/^[A-Z]{3}$/;
/** Decimal places of the currency's minor unit (JPY 0, EGP 2, KWD 3). */
export function currencyMinorDigits(currency:string):number{
 if(!CURRENCY_CODE.test(currency))throw new Error('Invalid currency code');
 return EXPONENTS[currency]??2;
}
/** Integer minor units as a decimal string in major units, without floating point (e.g. 12345 KWD → "12.345"). */
export function minorToMajorString(minor:number|bigint,currency:string):string{
 const digits=currencyMinorDigits(currency),n=BigInt(minor),neg=n<0n,abs=(neg?-n:n).toString().padStart(digits+1,'0');
 const s=digits?abs.slice(0,-digits)+'.'+abs.slice(-digits):abs;
 return neg?'-'+s:s;
}
