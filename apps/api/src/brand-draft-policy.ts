import {BadRequestException} from '@nestjs/common';

export type BrandDraftPin={brandName:string;masterVersion:number;voiceVersion:number;voiceProfileId:string};

export function draftBrandId(raw:unknown):string|null{
 if(!raw||typeof raw!=='object')return null;
 if(Object.hasOwn(raw,'organizationId'))throw new BadRequestException('Unexpected organizationId field');
 const brandId=(raw as {brandId?:unknown}).brandId;
 if(brandId===undefined||brandId===null)return null;
 if(typeof brandId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(brandId))throw new BadRequestException('Invalid drafting brand');
 return brandId;
}

export function sameBrandDraftPin(previous:unknown,current:BrandDraftPin):boolean{
 if(!previous||typeof previous!=='object'||Array.isArray(previous))return false;
 const pin=previous as Partial<BrandDraftPin>;
 return pin.brandName===current.brandName&&pin.masterVersion===current.masterVersion&&
  pin.voiceVersion===current.voiceVersion&&pin.voiceProfileId===current.voiceProfileId;
}
