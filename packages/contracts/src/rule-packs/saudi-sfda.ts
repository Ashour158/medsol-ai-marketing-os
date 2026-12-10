import type {RulePack} from '../rule-packs.js';

/**
 * Saudi Arabia — SFDA approval for advertising medical devices (MDS-REQ 8).
 *
 * Sources were located on the SFDA site and are recorded with the retrieval date. The rule wording is this platform's
 * control over the governing document and is signed off by the pack's named owner before a customer relies on it. The
 * file ships unsigned: `validateRulePack` rejects an unsigned pack, and the release environment signs it.
 */
export const SAUDI_SFDA_PACK:Omit<RulePack,'signature'>={
 formatVersion:1,
 id:'sa.sfda.device-advertising',
 version:'1.0.0',
 jurisdiction:'SA',
 industry:'LIFE_SCIENCES',
 effective_from:'2026-12-10',
 effective_to:null,
 owner:'Ahmed Zayed',
 channels:['EMAIL','SOCIAL','WEB','PAID','PRINT','IN_PERSON'],
 rules:[
  {id:'SA-AD-APPROVAL',severity:'BLOCKER',
   applies_to:{assetTypes:['COPY','CREATIVE','VIDEO','LANDING_PAGE','EMAIL','PRESENTATION','COLLATERAL'],channels:['EMAIL','SOCIAL','WEB','PAID','PRINT','IN_PERSON'],claimTopics:['device-advertising']},
   check:{kind:'HUMAN_CHECK',params:{role:'regulatory_reviewer',requires:'SFDA advertisement approval reference'}},
   required_evidence:['SFDA advertisement approval reference','reviewer identity and date'],
   required_reviewer_role:'regulatory_reviewer',
   remediation:'Record the SFDA advertisement approval reference, then resubmit for regulatory review.'},
  {id:'SA-DEVICE-CLEARANCE',severity:'BLOCKER',
   applies_to:{assetTypes:['COPY','CREATIVE','VIDEO','LANDING_PAGE','PRESENTATION'],channels:['WEB','PAID','PRINT','SOCIAL'],claimTopics:['device-advertising']},
   check:{kind:'REQUIRE_CLAIM_REFERENCES',params:{requireApprovedReference:'true',referenceType:'marketing-authorization'}},
   required_evidence:['device marketing authorization reference'],
   required_reviewer_role:'regulatory_reviewer',
   remediation:'Attach the device marketing authorization reference, or remove the device claim.'},
  {id:'SA-FORBID-OUTCOME-PROMISE',severity:'BLOCKER',
   applies_to:{assetTypes:['COPY','CREATIVE','VIDEO','LANDING_PAGE','EMAIL'],channels:['EMAIL','SOCIAL','WEB','PAID','PRINT'],claimTopics:['efficacy']},
   check:{kind:'FORBID_TERMS',params:{terms:['guaranteed cure','no side effects','instant cure']}},
   required_evidence:['term scan result'],
   required_reviewer_role:'medical_reviewer',
   remediation:'Remove the prohibited phrase and state the approved indication instead.'},
 ],
 vocabulary:[{term:'device advertising',definition:'Promotion of a medical device to professionals or the public.',sourceRef:'sfda-mds-req-8'}],
 kpi_defaults:[{key:'approved_assets',label:'Assets with a recorded approval reference',unit:'%',target:100}],
 disclaimers:[{id:'SA-ADV-NOTICE',text:'Advertising of medical devices requires SFDA approval.',requiredOn:['COPY','CREATIVE','LANDING_PAGE']}],
 sources:[
  {title:'Requirements for obtaining SFDA approval for advertisement and launching awareness and charitable campaigns for medical devices (MDS-REQ 8)',publisher:'Saudi Food and Drug Authority',
   url:'https://www.sfda.gov.sa/sites/default/files/2026-07/MDS-REQ%208_En_V4.pdf',retrievedOn:'2026-12-10',reference:'MDS-REQ 8 (V4)'},
  {title:'MDS-REQ 8 regulation page',publisher:'Saudi Food and Drug Authority',
   url:'https://www.sfda.gov.sa/en/regulations/19180',retrievedOn:'2026-12-10',reference:'MDS-REQ 8'},
 ],
};
