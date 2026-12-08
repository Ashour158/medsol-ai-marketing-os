import {describe,it,expect} from "vitest";
import {clientKey,isTrackingCode,leadFormPayload,linkRequest,shareUrl,sourceLabel} from "./tracking-links";
describe("tracking links web helpers",()=>{
 it("builds link requests without tenant ids",()=>{
  expect(linkRequest({campaignId:" c1 ",channel:"Instagram",target:"ad",targetId:"AD1",variant:"",destinationUrl:"https://example.com"}))
   .toEqual({campaignId:"c1",channel:"instagram",destinationUrl:"https://example.com",adRef:"AD1"});
  expect(linkRequest({campaignId:"c1",channel:"fb",target:"publication",targetId:"P1",variant:"B",destinationUrl:"https://e.com"})).toMatchObject({publicationId:"P1",variant:"B"});
 });
 it("formats sources, share URLs and client keys",()=>{
  expect(sourceLabel({linkId:"l",campaignId:"c",channel:"facebook",publicationId:null,adRef:"AD1",variant:"A"})).toBe("facebook · ad AD1 · variant A");
  expect(shareUrl("https://app.example.com/","/l/AbCdEf123456")).toBe("https://app.example.com/l/AbCdEf123456");
  expect(clientKey("1.2.3.4, 10.0.0.1",null)).toBe("1.2.3.4");expect(clientKey(null,"5.6.7.8")).toBe("5.6.7.8");
  expect(isTrackingCode("AbCdEf123456")).toBe(true);expect(isTrackingCode("../x")).toBe(false);
 });
 it("omits empty email from the lead payload",()=>{
  expect(leadFormPayload({name:"A B",phone:"123",email:" ",consent:true,website:"",consentDigest:"d"})).toEqual({name:"A B",phone:"123",consent:true,website:"",consentDigest:"d"});
 });
});
