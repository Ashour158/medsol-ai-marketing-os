import type {RulePack} from '../rule-packs.js';

/**
 * Egypt — EDA (Egyptian Drug Authority) advertising and promotion.
 *
 * The sources below were located on the authority's own site and are recorded with the date they were retrieved. Their
 * rule text has not been read line by line into these rules: each rule states a control this platform can enforce and
 * points at the document that governs it, and the pack's named owner signs off the wording before any customer relies on
 * it. Signature is filled at release time by the environment that holds the signing key; this file ships unsigned and
 * `validateRulePack` rejects it until it is signed.
 */
export const EGYPT_EDA_PACK:Omit<RulePack,'signature'>={
 formatVersion:1,
 id:'eg.eda.health-advertising',
 version:'1.0.0',
 jurisdiction:'EG',
 industry:'LIFE_SCIENCES',
 effective_from:'2026-12-10',
 effective_to:null,
 owner:'Ahmed Zayed',
 channels:['EMAIL','SOCIAL','WEB','PAID','PRINT','IN_PERSON'],
 rules:[
  {id:'EG-PROMO-APPROVAL',severity:'BLOCKER',
   applies_to:{assetTypes:['COPY','CREATIVE','VIDEO','LANDING_PAGE','EMAIL','PRESENTATION','COLLATERAL'],channels:['EMAIL','SOCIAL','WEB','PAID','PRINT','IN_PERSON'],claimTopics:['promotion']},
   check:{kind:'HUMAN_CHECK',params:{role:'regulatory_reviewer',requires:'permit reference recorded before release'}},
   required_evidence:['EDA advertising permit reference','reviewer identity and date'],
   required_reviewer_role:'regulatory_reviewer',
   remediation:'Record the EDA permit reference on the asset, then route it to the regulatory reviewer again.'},
  {id:'EG-RX-PUBLIC',severity:'BLOCKER',
   applies_to:{assetTypes:['COPY','CREATIVE','VIDEO','LANDING_PAGE','EMAIL'],channels:['SOCIAL','WEB','PAID','PRINT'],claimTopics:['prescription']},
   check:{kind:'BLOCK_AUDIENCE',params:{audience:'PUBLIC',productClass:'PRESCRIPTION_ONLY'}},
   required_evidence:['product class on the approved brand record'],
   required_reviewer_role:'regulatory_reviewer',
   remediation:'Restrict this asset to professional audiences, or replace the product with a non-prescription one.'},
  {id:'EG-CLAIM-EVIDENCE',severity:'BLOCKER',
   applies_to:{assetTypes:['COPY','CREATIVE','VIDEO','LANDING_PAGE','PRESENTATION'],channels:['EMAIL','SOCIAL','WEB','PAID','PRINT'],claimTopics:['efficacy','safety','superiority']},
   check:{kind:'REQUIRE_CLAIM_REFERENCES',params:{requireApprovedReference:'true'}},
   required_evidence:['approved claim reference per claim'],
   required_reviewer_role:'medical_reviewer',
   remediation:'Attach an approved claim reference to each claim, or remove the claim.'},
  {id:'EG-DISCLAIMER',severity:'WARNING',
   applies_to:{assetTypes:['COPY','CREATIVE','LANDING_PAGE','EMAIL','COLLATERAL'],channels:['WEB','EMAIL','PRINT','SOCIAL'],claimTopics:['promotion']},
   check:{kind:'REQUIRE_SECTION',params:{section:'disclaimer'}},
   required_evidence:['disclaimer text present'],
   required_reviewer_role:'regulatory_reviewer',
   remediation:'Add the pack disclaimer to the asset before it goes to review.'},
 ],
 vocabulary:[{term:'promotional material',definition:'Any material that promotes a medicine to the public or to professionals.',sourceRef:'eda-non-rx-guidelines'}],
 kpi_defaults:[{key:'claims_with_evidence',label:'Claims with an approved reference',unit:'%',target:100}],
 disclaimers:[{id:'EG-ADV-NOTICE',text:'Promotional material for medicines is subject to approval by the Egyptian Drug Authority.',requiredOn:['COPY','CREATIVE','LANDING_PAGE','EMAIL']}],
 sources:[
  {title:'Guidelines regulating advertising and promotion of non-prescription medicines in Egypt',publisher:'Egyptian Drug Authority',
   url:'https://edaegypt.gov.eg/media/ybhevubo/guidelines-regulating-advertising-and-promotion-of-non-prescription-medicines-in-egypt.pdf',retrievedOn:'2026-12-10',reference:'eda-non-rx-guidelines'},
  {title:'Rules for advertising materials for prescription medicines (EDREx-GL-CAP-CARE-003)',publisher:'Egyptian Drug Authority',
   url:'https://www.edaegypt.gov.eg/media/jijbc3lf/edrex-gl-cap-care-003-prescription-medicine-promotion-guidelines-2020_1.pdf',retrievedOn:'2026-12-10',publishedOn:'2020-01-01',reference:'EDREx-GL-CAP-CARE-003'},
 ],
};
