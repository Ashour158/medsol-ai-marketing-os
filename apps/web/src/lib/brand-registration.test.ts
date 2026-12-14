import {describe,expect,it} from "vitest";
import {BRAND_SLUG,brandRegistrationProblem,brandSlug,canRegisterBrand} from "./brand-registration";

describe("brand registration helpers",()=>{
 it("builds a web-safe slug the API accepts",()=>{
  expect(brandSlug("Medsol")).toBe("medsol");
  expect(brandSlug("  Medsol  Pharma & Co.  ")).toBe("medsol-pharma-co");
  expect(brandSlug("Café Müller")).toBe("cafe-muller");
  for(const name of ["Medsol","A","x y z","Brand 2027"])expect(BRAND_SLUG.test(brandSlug(name))).toBe(true);
 });
 it("caps the slug at 80 characters without a trailing hyphen",()=>{
  const slug=brandSlug("a".repeat(79)+" b");
  expect(slug.length).toBeLessThanOrEqual(80);
  expect(slug.endsWith("-")).toBe(false);
  expect(BRAND_SLUG.test(slug)).toBe(true);
 });
 it("gives no slug when the name has nothing to build one from",()=>{
  expect(brandSlug("")).toBe("");
  expect(brandSlug("!!!")).toBe("");
  expect(brandSlug("ميدسول")).toBe("");
 });
 it("explains why a name cannot be registered",()=>{
  expect(brandRegistrationProblem("Medsol")).toBeNull();
  expect(brandRegistrationProblem("   ")).toBe("Enter a brand name.");
  expect(brandRegistrationProblem("x".repeat(151))).toBe("Brand names can have up to 150 characters.");
  expect(brandRegistrationProblem("ميدسول")).toMatch(/Latin letter or digit/);
 });
 it("shows the form to administrators only",()=>{
  expect(canRegisterBrand("ADMIN")).toBe(true);
  expect(canRegisterBrand("super_admin")).toBe(true);
  expect(canRegisterBrand("CMO")).toBe(false);
  expect(canRegisterBrand("VIEWER")).toBe(false);
  expect(canRegisterBrand(undefined)).toBe(false);
 });
});
