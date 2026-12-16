/** Registering a tenant brand (POST tenancy/brands needs a name and a web-safe slug). Pure so it can be unit tested. */
export const BRAND_SLUG=/^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

/** The same rule the API enforces on the slug; returns "" when the name has no Latin letter or digit to build one from. */
export function brandSlug(name:string):string{
 const slug=name.normalize("NFKD").replace(/\p{M}+/gu,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80).replace(/-+$/,"");
 return BRAND_SLUG.test(slug)?slug:"";
}

export function brandRegistrationProblem(name:string):string|null{
 const clean=name.trim();
 if(!clean)return "Enter a brand name.";
 if(clean.length>150)return "Brand names can have up to 150 characters.";
 if(!brandSlug(clean))return "Use at least one Latin letter or digit in the brand name so it can be given a web ID.";
 return null;
}

/** Only organization administrators may register brands (the API enforces it; this only decides what to show). */
export function canRegisterBrand(role:string|null|undefined):boolean{
 return ["ADMIN","SUPER_ADMIN"].includes((role??"").toUpperCase());
}
