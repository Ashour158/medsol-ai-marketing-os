/**
 * Industry packs: the platform is industry-neutral. A tenant/brand selects one
 * or more packs; a pack configures vocabulary, the claims-review route, default
 * KPIs and relevant marketing moments. A pack never grants permissions and
 * never relaxes a platform hard floor (consent, exact approval, tenant scope).
 */
export const INDUSTRY_IDS=[
 'HEALTHCARE','LIFE_SCIENCES','RETAIL_ECOMMERCE','FOOD_BEVERAGE','HOSPITALITY_TRAVEL',
 'TECHNOLOGY_SAAS','FINANCIAL_SERVICES','EDUCATION','REAL_ESTATE_CONSTRUCTION','AUTOMOTIVE',
 'BEAUTY_PERSONAL_CARE','FASHION_APPAREL','MANUFACTURING_INDUSTRIAL','ENERGY_UTILITIES',
 'TELECOM_MEDIA','PROFESSIONAL_SERVICES','NONPROFIT_PUBLIC','SPORTS_FITNESS','PETS',
 'AGRICULTURE','ENTERTAINMENT_GAMING','LOGISTICS_TRANSPORT'
] as const;
export type IndustryId=typeof INDUSTRY_IDS[number];

export type ClaimsReviewLevel='STANDARD'|'ELEVATED'|'REGULATED';
export interface IndustryPack{
 id:IndustryId;label:string;
 /** Minimum claims-review route the pack adds on top of brand review. */
 claimsReview:ClaimsReviewLevel;
 /** Human reviewer role label required for regulated claims (never an AI). */
 claimsReviewerRole:string;
 /** Categories of claims that always need evidence + qualified human review. */
 sensitiveClaimTopics:readonly string[];
 /** Default KPI tree leaves suggested for this industry; analytics owner computes them. */
 defaultKpis:readonly string[];
 /** Typical channels; availability still depends on verified connector capability. */
 typicalChannels:readonly string[];
 /** Short, non-legal compliance reminders surfaced in planning. Not legal advice. */
 complianceNotes:readonly string[];
}

const p=(id:IndustryId,label:string,claimsReview:ClaimsReviewLevel,claimsReviewerRole:string,
 sensitiveClaimTopics:string[],defaultKpis:string[],typicalChannels:string[],complianceNotes:string[]):IndustryPack=>
 ({id,label,claimsReview,claimsReviewerRole,sensitiveClaimTopics,defaultKpis,typicalChannels,complianceNotes});

export const INDUSTRY_PACKS:readonly IndustryPack[]=[
 p('HEALTHCARE','Healthcare & medical services','REGULATED','Medical / regulatory reviewer',
  ['clinical efficacy','safety','diagnosis','treatment outcomes','patient testimonials'],
  ['qualified enquiries','appointment requests','HCP engagement','event leads'],
  ['LinkedIn','email','events','website','YouTube'],
  ['Medical claims need cited evidence and qualified review','Patient data is sensitive personal data','Jurisdiction-specific promotion rules apply']),
 p('LIFE_SCIENCES','Pharma, biotech & medical devices','REGULATED','Medical, legal & regulatory (MLR) reviewer',
  ['indications','efficacy','comparative claims','off-label use','regulatory status'],
  ['HCP reach','scientific content engagement','qualified leads','congress leads'],
  ['LinkedIn','email','congresses','website'],
  ['Approved-label claims only','Fair balance and safety information','Regulatory status must come from the authoritative source']),
 p('RETAIL_ECOMMERCE','Retail & e-commerce','ELEVATED','Pricing / promotions approver',
  ['price','discount','availability','comparative price','free shipping'],
  ['revenue','conversion rate','average order value','repeat purchase rate','ROAS'],
  ['Instagram','TikTok','Facebook','email','SMS','marketplaces'],
  ['Reference prices and promotion periods must be truthful','Consumer-protection and price-transparency rules apply']),
 p('FOOD_BEVERAGE','Food & beverage','ELEVATED','Nutrition / health-claims reviewer',
  ['nutrition','health benefits','allergens','organic','origin'],
  ['store visits','orders','repeat purchase rate','reach'],
  ['Instagram','TikTok','Facebook','delivery apps','email'],
  ['Nutrition and health claims are regulated in many markets','Alcohol marketing has age and placement restrictions']),
 p('HOSPITALITY_TRAVEL','Hospitality & travel','ELEVATED','Offers / pricing approver',
  ['price','availability','inclusions','safety'],
  ['bookings','occupancy','RevPAR','direct booking share'],
  ['Instagram','Facebook','Google Business Profile','email','metasearch'],
  ['Displayed prices should include mandatory fees where required']),
 p('TECHNOLOGY_SAAS','Technology & SaaS','STANDARD','Product owner',
  ['security','compliance certifications','performance','AI capability','uptime'],
  ['MQLs','SQLs','pipeline','trial-to-paid conversion','CAC payback'],
  ['LinkedIn','X','email','webinars','G2/review sites','YouTube'],
  ['Certification and security claims must be verifiable','Privacy claims must match the actual data processing']),
 p('FINANCIAL_SERVICES','Banking, insurance & fintech','REGULATED','Financial promotions compliance officer',
  ['returns','rates','risk','guarantees','eligibility','fees'],
  ['qualified applications','funded accounts','cost per acquisition','retention'],
  ['LinkedIn','Facebook','email','website','app push'],
  ['Financial promotions must be fair, clear and not misleading','Risk warnings and representative examples may be mandatory']),
 p('EDUCATION','Education & training','ELEVATED','Academic / admissions reviewer',
  ['accreditation','job outcomes','rankings','scholarships'],
  ['enquiries','applications','enrolments','cost per enrolment'],
  ['Instagram','TikTok','YouTube','email','open days'],
  ['Outcome and accreditation claims need evidence','Marketing to minors has extra restrictions']),
 p('REAL_ESTATE_CONSTRUCTION','Real estate & construction','ELEVATED','Sales / legal approver',
  ['price','yield','completion date','permits','location claims'],
  ['qualified leads','site visits','reservations','cost per lead'],
  ['Facebook','Instagram','property portals','WhatsApp','YouTube'],
  ['Off-plan and yield statements may be regulated','Fair-housing / non-discrimination rules apply to targeting']),
 p('AUTOMOTIVE','Automotive & mobility','ELEVATED','Product / legal approver',
  ['fuel economy','emissions','range','safety ratings','finance offers'],
  ['test drives','leads','configurator completions','service bookings'],
  ['YouTube','Instagram','Facebook','dealer sites','email'],
  ['Emissions, range and finance claims need standard test references']),
 p('BEAUTY_PERSONAL_CARE','Beauty & personal care','ELEVATED','Cosmetic claims reviewer',
  ['efficacy','dermatologist tested','natural','before/after'],
  ['sales','repeat purchase','creator engagement','reviews'],
  ['Instagram','TikTok','YouTube','email','retail media'],
  ['Efficacy claims need substantiation','Influencer endorsements require disclosure']),
 p('FASHION_APPAREL','Fashion & apparel','STANDARD','Brand approver',
  ['sustainability','materials','origin'],
  ['sales','sell-through','return rate','engagement'],
  ['Instagram','TikTok','Pinterest','email'],
  ['Sustainability/green claims must be specific and substantiated']),
 p('MANUFACTURING_INDUSTRIAL','Manufacturing & industrial B2B','STANDARD','Technical product owner',
  ['specifications','certifications','safety','performance'],
  ['RFQs','distributor leads','trade-show leads','pipeline'],
  ['LinkedIn','email','trade shows','website','YouTube'],
  ['Technical specifications must come from the authoritative product source']),
 p('ENERGY_UTILITIES','Energy & utilities','ELEVATED','Regulatory / tariff approver',
  ['tariffs','savings','renewable share','emissions'],
  ['sign-ups','switching rate','retention','satisfaction'],
  ['Facebook','email','website','SMS'],
  ['Tariff and savings claims are often regulated','Green claims need certification evidence']),
 p('TELECOM_MEDIA','Telecom & media','ELEVATED','Offers / legal approver',
  ['speed','coverage','price','unlimited'],
  ['activations','ARPU','churn','subscriber growth'],
  ['all major social','email','SMS','app push','TV/OTT'],
  ['Speed/coverage claims need test methodology','Contract terms must be clear']),
 p('PROFESSIONAL_SERVICES','Professional & B2B services','STANDARD','Practice lead',
  ['results','credentials','client names'],
  ['qualified leads','proposals','win rate','pipeline'],
  ['LinkedIn','email','webinars','events'],
  ['Client names/testimonials need written permission','Some professions restrict advertising']),
 p('NONPROFIT_PUBLIC','Nonprofit & public sector','ELEVATED','Communications / legal approver',
  ['impact figures','use of funds','beneficiary stories'],
  ['donations','donors retained','volunteers','reach'],
  ['Facebook','Instagram','email','LinkedIn'],
  ['Beneficiary consent for stories and images','Fundraising rules vary by jurisdiction']),
 p('SPORTS_FITNESS','Sports & fitness','STANDARD','Brand approver',
  ['health outcomes','weight loss','performance'],
  ['memberships','class bookings','retention','engagement'],
  ['Instagram','TikTok','YouTube','email','WhatsApp'],
  ['Health and weight-loss claims need substantiation']),
 p('PETS','Pet products & services','STANDARD','Product / veterinary reviewer',
  ['veterinary health claims','nutrition'],
  ['sales','subscriptions','repeat purchase','engagement'],
  ['Instagram','TikTok','Facebook','email'],
  ['Veterinary health claims need qualified review']),
 p('AGRICULTURE','Agriculture & agritech','STANDARD','Technical / regulatory reviewer',
  ['yield','crop protection','safety','organic'],
  ['dealer leads','demo requests','pipeline'],
  ['Facebook','WhatsApp','events','email'],
  ['Crop-protection product claims are regulated']),
 p('ENTERTAINMENT_GAMING','Entertainment & gaming','ELEVATED','Age-rating / legal approver',
  ['age suitability','odds','prizes'],
  ['installs','tickets sold','DAU','retention'],
  ['TikTok','YouTube','Instagram','Discord','X'],
  ['Age-gating and loot-box/gambling rules vary by market']),
 p('LOGISTICS_TRANSPORT','Logistics & transport','STANDARD','Operations owner',
  ['delivery times','coverage','price'],
  ['quote requests','shipments','retention'],
  ['LinkedIn','email','website'],
  ['Delivery-time promises must match operational capability'])
];

export function industryPack(id:IndustryId):IndustryPack{
 const pack=INDUSTRY_PACKS.find(x=>x.id===id);
 if(!pack)throw Error('Unknown industry pack');
 return pack;
}
export function isIndustryId(value:unknown):value is IndustryId{
 return typeof value==='string'&&(INDUSTRY_IDS as readonly string[]).includes(value);
}
/** Strictest review level across selected packs; selecting more packs can only add review. */
export function requiredClaimsReview(ids:readonly IndustryId[]):{level:ClaimsReviewLevel;reviewerRoles:string[]}{
 const order:ClaimsReviewLevel[]=['STANDARD','ELEVATED','REGULATED'];
 const packs=[...new Set(ids)].map(industryPack);
 const level=packs.reduce<ClaimsReviewLevel>((acc,x)=>order.indexOf(x.claimsReview)>order.indexOf(acc)?x.claimsReview:acc,'STANDARD');
 return{level,reviewerRoles:[...new Set(packs.filter(x=>x.claimsReview!=='STANDARD').map(x=>x.claimsReviewerRole))]};
}
