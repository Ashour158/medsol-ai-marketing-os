import type {RulePack} from '../rule-packs.js';

/**
 * United Arab Emirates — health advertisement licence.
 *
 * Sources were located on the Ministry of Health and Prevention and Emirates Drug Establishment sites and are recorded
 * with the retrieval date. The rules below are this platform's controls over those documents; the pack's named owner
 * signs off the wording, and the release environment signs the file.
 */
export const UAE_LICENCE_PACK:Omit<RulePack,'signature'>={
 formatVersion:1,
 id:'ae.health-advertisement-licence',
 version:'1.0.0',
 jurisdiction:'AE',
 industry:'LIFE_SCIENCES',
 effective_from:'2026-12-10',
 effective_to:null,
 owner:'Ahmed Zayed',
 channels:['EMAIL','SOCIAL','WEB','PAID','PRINT','IN_PERSON'],
 rules:[
  {id:'AE-LICENCE-REF',severity:'BLOCKER',
   applies_to:{assetTypes:['COPY','CREATIVE','VIDEO','LANDING_PAGE','EMAIL','PRESENTATION','COLLATERAL'],channels:['EMAIL','SOCIAL','WEB','PAID','PRINT','IN_PERSON'],claimTopics:['health-advertisement']},
   check:{kind:'HUMAN_CHECK',params:{role:'regulatory_reviewer',requires:'health advertisement licence number'}},
   required_evidence:['health advertisement licence number','reviewer identity and date'],
   required_reviewer_role:'regulatory_reviewer',
   remediation:'Record the health advertisement licence number, then resubmit for regulatory review.'},
  {id:'AE-PRODUCT-REGISTRATION',severity:'BLOCKER',
   applies_to:{assetTypes:['COPY','CREATIVE','VIDEO','LANDING_PAGE','PRESENTATION'],channels:['WEB','PAID','PRINT','SOCIAL'],claimTopics:['health-advertisement']},
   check:{kind:'REQUIRE_CLAIM_REFERENCES',params:{requireApprovedReference:'true',referenceType:'product-registration'}},
   required_evidence:['product registration reference'],
   required_reviewer_role:'regulatory_reviewer',
   remediation:'Attach the product registration reference, or remove the product claim.'},
  {id:'AE-AUDIENCE-CHECK',severity:'BLOCKER',
   applies_to:{assetTypes:['COPY','CREATIVE','VIDEO','LANDING_PAGE'],channels:['SOCIAL','WEB','PAID'],claimTopics:['prescription']},
   check:{kind:'BLOCK_AUDIENCE',params:{audience:'PUBLIC',productClass:'PRESCRIPTION_ONLY'}},
   required_evidence:['product class on the approved brand record'],
   required_reviewer_role:'regulatory_reviewer',
   remediation:'Restrict the asset to professional audiences.'},
 ],
 vocabulary:[{term:'health advertisement',definition:'Any advertisement of a health product or service, licensed by the competent authority.',sourceRef:'uae-health-advertisement-regulations'}],
 kpi_defaults:[{key:'licensed_assets',label:'Assets with a recorded licence number',unit:'%',target:100}],
 disclaimers:[{id:'AE-ADV-NOTICE',text:'Health advertisements require a licence from the competent UAE authority.',requiredOn:['COPY','CREATIVE','LANDING_PAGE']}],
 sources:[
  {title:'Issue or renew a licence for a health advertisement',publisher:'Ministry of Health and Prevention, United Arab Emirates',
   url:'https://mohap.gov.ae/en/w/issue-license-/-renew-license-for-a-health-advertisement',retrievedOn:'2026-12-10',reference:'uae-health-advertisement-licence'},
  {title:'Licensing an advertisement for a medical product',publisher:'Emirates Drug Establishment',
   url:'https://www.ede.gov.ae/en/w/licensing-an-advertisement-for-a-medical-product',retrievedOn:'2026-12-10',reference:'ede-medical-product-advertisement'},
  {title:'Cabinet Resolution No. (7) of 2007 concerning the Health Advertisement Regulations',publisher:'UAE Legislation',
   url:'https://www.uaelegislation.gov.ae/en/legislations/2354/download',retrievedOn:'2026-12-10',publishedOn:'2007-01-01',reference:'Cabinet Resolution 7/2007'},
 ],
};
