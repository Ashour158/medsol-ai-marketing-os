import type { IndustryId } from './industry-packs.js';

/**
 * Curated marketing-moments catalog: national days, religious feasts, cultural
 * and commercial moments, and industry awareness days/weeks/months.
 *
 * Every entry is a DATE RULE, never a hand-typed per-year date. Lunar/lunisolar
 * feasts are computed with the ICU calendars in the JS runtime and labelled
 * ESTIMATED where local moon sighting or authority announcements decide the
 * actual day. Feasts that need a regional almanac (e.g. Diwali, Holi, Vesak)
 * are SOURCE_REQUIRED and are listed without a date rather than guessed.
 *
 * The catalog is reference data: it creates no campaign, schedule or post.
 */
export type ObservanceCategory='NATIONAL'|'RELIGIOUS'|'CULTURAL'|'COMMERCIAL'|'AWARENESS'|'PROFESSIONAL';
export type ObservanceSensitivity=
 /** promotional tone acceptable */ 'CELEBRATORY'|
 /** educational / cause tone, avoid hard selling */ 'AWARENESS'|
 /** respectful greeting only, never trivialise the religious or national meaning */ 'RESPECTFUL'|
 /** remembrance / grief: no promotions, review any post */ 'SOMBER';
export type LunarCalendar='islamic-umalqura'|'hebrew'|'chinese'|'persian';
export type ObservanceRule=
 |{kind:'FIXED';month:number;day:number}
 |{kind:'NTH_WEEKDAY';month:number;weekday:number;nth:number;offsetDays?:number} // nth -1 = last; weekday 0=Sunday
 |{kind:'WEEKDAY_ON_OR_BEFORE';month:number;day:number;weekday:number}
 |{kind:'LAST_DAY_OF_MONTH';month:number}
 |{kind:'WHOLE_MONTH';month:number}
 |{kind:'EASTER';tradition:'WESTERN'|'ORTHODOX';offsetDays:number}
 |{kind:'LUNAR';calendar:LunarCalendar;month:string;day:number}
 |{kind:'SOURCE_REQUIRED';reason:string};
export type Industry=IndustryId|'ALL';
export interface Observance{
 id:string;name:string;category:ObservanceCategory;
 /** ISO 3166-1 alpha-2 codes, or GLOBAL for international observances. */
 countries:'GLOBAL'|readonly string[];
 industries:readonly Industry[];
 rule:ObservanceRule;
 durationDays?:number;
 /** Multi-day observance ending the day before this rule's next occurrence (e.g. Ramadan). */
 endsBefore?:ObservanceRule;
 sensitivity:ObservanceSensitivity;
 /** Who designates it (UN, WHO, government, tradition, industry body, commercial). */
 authority:string;
 leadDays?:number;
 aliases?:readonly string[];
 note?:string;
}

const fx=(month:number,day:number):ObservanceRule=>({kind:'FIXED',month,day});
const nth=(month:number,weekday:number,n:number,offsetDays?:number):ObservanceRule=>({kind:'NTH_WEEKDAY',month,weekday,nth:n,...(offsetDays?{offsetDays}:{})});
const easter=(offsetDays:number,tradition:'WESTERN'|'ORTHODOX'='WESTERN'):ObservanceRule=>({kind:'EASTER',tradition,offsetDays});
const hijri=(month:number,day:number):ObservanceRule=>({kind:'LUNAR',calendar:'islamic-umalqura',month:String(month),day});
const hebrew=(month:string,day:number):ObservanceRule=>({kind:'LUNAR',calendar:'hebrew',month,day});
const chinese=(month:number,day:number):ObservanceRule=>({kind:'LUNAR',calendar:'chinese',month:String(month),day});
const wholeMonth=(month:number):ObservanceRule=>({kind:'WHOLE_MONTH',month});
const almanac=(reason:string):ObservanceRule=>({kind:'SOURCE_REQUIRED',reason});
const SUN=0,MON=1,TUE=2,WED=3,THU=4,FRI=5,SAT=6;
const HEALTH:Industry[]=['HEALTHCARE','LIFE_SCIENCES'];
const ARAB_WORLD=['EG','SA','AE','QA','KW','BH','OM','JO','LB','IQ','SY','PS','YE','LY','TN','DZ','MA','SD'];
const MUSLIM_MAJORITY=[...ARAB_WORLD,'TR','PK','BD','ID','MY','IR','AF','SN','NG','KZ','UZ','AZ','BN','MV'];
const LUNAR_NY=['CN','HK','TW','SG','MY','ID','VN','KR'];
const WESTERN_CHRISTIAN='GLOBAL' as const;
const ORTHODOX=['EG','ET','ER','RU','RS','GE','GR','CY','RO','BG','MK','ME','BY','MD'];
const UK_IE_CA_AU=['GB','IE','CA','AU','NZ'];

export const OBSERVANCE_CATALOG:readonly Observance[]=[
 // ── Global cultural & commercial moments ─────────────────────────────
 {id:'new-years-day',name:"New Year's Day",category:'CULTURAL',countries:'GLOBAL',industries:['ALL'],rule:fx(1,1),sensitivity:'CELEBRATORY',authority:'Gregorian calendar'},
 {id:'new-years-eve',name:"New Year's Eve",category:'CULTURAL',countries:'GLOBAL',industries:['RETAIL_ECOMMERCE','HOSPITALITY_TRAVEL','FOOD_BEVERAGE','ENTERTAINMENT_GAMING','FASHION_APPAREL'],rule:fx(12,31),sensitivity:'CELEBRATORY',authority:'Gregorian calendar'},
 {id:'valentines-day',name:"Valentine's Day",category:'COMMERCIAL',countries:'GLOBAL',industries:['RETAIL_ECOMMERCE','HOSPITALITY_TRAVEL','FOOD_BEVERAGE','BEAUTY_PERSONAL_CARE','FASHION_APPAREL'],rule:fx(2,14),sensitivity:'CELEBRATORY',authority:'Commercial / cultural',leadDays:30,note:'Not celebrated, or culturally sensitive, in some markets; check local norms.'},
 {id:'international-womens-day',name:"International Women's Day",category:'AWARENESS',countries:'GLOBAL',industries:['ALL'],rule:fx(3,8),sensitivity:'AWARENESS',authority:'United Nations',aliases:['IWD','women day']},
 {id:'black-friday',name:'Black Friday',category:'COMMERCIAL',countries:'GLOBAL',industries:['RETAIL_ECOMMERCE','FASHION_APPAREL','BEAUTY_PERSONAL_CARE','TECHNOLOGY_SAAS','TELECOM_MEDIA','HOSPITALITY_TRAVEL'],rule:nth(11,THU,4,1),sensitivity:'CELEBRATORY',authority:'Commercial (day after US Thanksgiving)',leadDays:60,aliases:['white friday','BFCM'],note:'Called "White Friday" in parts of the Gulf; some markets run it on a different date.'},
 {id:'cyber-monday',name:'Cyber Monday',category:'COMMERCIAL',countries:'GLOBAL',industries:['RETAIL_ECOMMERCE','TECHNOLOGY_SAAS','TELECOM_MEDIA'],rule:nth(11,THU,4,4),sensitivity:'CELEBRATORY',authority:'Commercial',leadDays:60,aliases:['BFCM']},
 {id:'giving-tuesday',name:'GivingTuesday',category:'AWARENESS',countries:'GLOBAL',industries:['NONPROFIT_PUBLIC','ALL'],rule:nth(11,THU,4,5),sensitivity:'AWARENESS',authority:'GivingTuesday movement',leadDays:45},
 {id:'singles-day',name:"Singles' Day (11.11)",category:'COMMERCIAL',countries:['CN','SG','MY','ID','TH','VN','PH'],industries:['RETAIL_ECOMMERCE','FASHION_APPAREL','BEAUTY_PERSONAL_CARE','TECHNOLOGY_SAAS'],rule:fx(11,11),sensitivity:'CELEBRATORY',authority:'Commercial',leadDays:45,aliases:['double 11','11.11']},
 {id:'halloween',name:'Halloween',category:'CULTURAL',countries:['US','CA','GB','IE','AU','NZ'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE','ENTERTAINMENT_GAMING','FASHION_APPAREL'],rule:fx(10,31),sensitivity:'CELEBRATORY',authority:'Cultural'},
 {id:'social-media-day',name:'World Social Media Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['ALL'],rule:fx(6,30),sensitivity:'CELEBRATORY',authority:'Industry (Mashable)'},
 {id:'customer-service-week',name:'Customer Service Week',category:'PROFESSIONAL',countries:'GLOBAL',industries:['ALL'],rule:nth(10,MON,1),durationDays:5,sensitivity:'CELEBRATORY',authority:'Industry'},
 {id:'world-kindness-day',name:'World Kindness Day',category:'AWARENESS',countries:'GLOBAL',industries:['ALL'],rule:fx(11,13),sensitivity:'AWARENESS',authority:'World Kindness Movement'},
 {id:'pride-month',name:'Pride Month',category:'CULTURAL',countries:['US','CA','GB','IE','DE','FR','ES','NL','AU','NZ','BR'],industries:['ALL'],rule:wholeMonth(6),sensitivity:'AWARENESS',authority:'Cultural',note:'Legal and cultural context differs strongly by market; brand review required.'},
 {id:'mothers-day-may',name:"Mother's Day",category:'CULTURAL',countries:['US','CA','AU','NZ','DE','IT','JP','CN','IN','BR','ZA','NL','BE','CH','AT','TR','SG','PH'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE','HOSPITALITY_TRAVEL','BEAUTY_PERSONAL_CARE','FASHION_APPAREL'],rule:nth(5,SUN,2),sensitivity:'CELEBRATORY',authority:'Cultural',leadDays:30},
 {id:'mothers-day-arab',name:"Mother's Day (Arab world)",category:'CULTURAL',countries:['EG','AE','JO','LB','QA','KW','BH','OM','IQ','SY','PS','SD'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE','HOSPITALITY_TRAVEL','BEAUTY_PERSONAL_CARE','FASHION_APPAREL'],rule:fx(3,21),sensitivity:'CELEBRATORY',authority:'Cultural',leadDays:30,aliases:['eid al umm','عيد الأم']},
 {id:'mothering-sunday',name:'Mothering Sunday',category:'CULTURAL',countries:['GB','IE'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE','HOSPITALITY_TRAVEL','BEAUTY_PERSONAL_CARE'],rule:easter(-21),sensitivity:'CELEBRATORY',authority:'Cultural',leadDays:30,aliases:["mother's day uk"]},
 {id:'mothers-day-mexico',name:'Día de las Madres',category:'CULTURAL',countries:['MX','GT','SV'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE','BEAUTY_PERSONAL_CARE'],rule:fx(5,10),sensitivity:'CELEBRATORY',authority:'Cultural',leadDays:30},
 {id:'fathers-day-june',name:"Father's Day",category:'CULTURAL',countries:['US','CA','GB','IE','IN','JP','ZA','FR','NL','SG','PH','MX','TR','CN'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE','HOSPITALITY_TRAVEL','FASHION_APPAREL','AUTOMOTIVE','SPORTS_FITNESS'],rule:nth(6,SUN,3),sensitivity:'CELEBRATORY',authority:'Cultural',leadDays:30},
 {id:'fathers-day-arab',name:"Father's Day (Arab world)",category:'CULTURAL',countries:['EG','AE','JO','LB','QA','SY','SD'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE','FASHION_APPAREL'],rule:fx(6,21),sensitivity:'CELEBRATORY',authority:'Cultural',leadDays:21},

 // ── Religious feasts (computed) ─────────────────────────────────────
 {id:'christmas',name:'Christmas Day',category:'RELIGIOUS',countries:WESTERN_CHRISTIAN,industries:['ALL'],rule:fx(12,25),sensitivity:'RESPECTFUL',authority:'Christian tradition (Western)',leadDays:60,aliases:['xmas','holiday season']},
 {id:'christmas-eve',name:'Christmas Eve',category:'RELIGIOUS',countries:WESTERN_CHRISTIAN,industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE','HOSPITALITY_TRAVEL'],rule:fx(12,24),sensitivity:'RESPECTFUL',authority:'Christian tradition (Western)'},
 {id:'orthodox-christmas',name:'Orthodox & Coptic Christmas',category:'RELIGIOUS',countries:ORTHODOX,industries:['ALL'],rule:fx(1,7),sensitivity:'RESPECTFUL',authority:'Orthodox / Coptic tradition',aliases:['coptic christmas','eastern christmas']},
 {id:'epiphany',name:'Epiphany',category:'RELIGIOUS',countries:['ES','IT','DE','AT','PL','MX','GR','FR'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE'],rule:fx(1,6),sensitivity:'RESPECTFUL',authority:'Christian tradition',aliases:['three kings day','dia de reyes']},
 {id:'good-friday',name:'Good Friday',category:'RELIGIOUS',countries:WESTERN_CHRISTIAN,industries:['ALL'],rule:easter(-2),sensitivity:'SOMBER',authority:'Christian tradition (Western)'},
 {id:'easter',name:'Easter Sunday',category:'RELIGIOUS',countries:WESTERN_CHRISTIAN,industries:['ALL'],rule:easter(0),sensitivity:'RESPECTFUL',authority:'Christian tradition (Western)',leadDays:30},
 {id:'ash-wednesday',name:'Ash Wednesday (start of Lent)',category:'RELIGIOUS',countries:WESTERN_CHRISTIAN,industries:['FOOD_BEVERAGE'],rule:easter(-46),sensitivity:'RESPECTFUL',authority:'Christian tradition (Western)'},
 {id:'carnival',name:'Carnival (Monday–Tuesday)',category:'CULTURAL',countries:['BR','DE','IT','ES','PT','TT','CO','BO','UY','AR'],industries:['RETAIL_ECOMMERCE','HOSPITALITY_TRAVEL','FOOD_BEVERAGE','ENTERTAINMENT_GAMING','FASHION_APPAREL'],rule:easter(-48),durationDays:2,sensitivity:'CELEBRATORY',authority:'Cultural',leadDays:45,aliases:['carnaval','mardi gras']},
 {id:'orthodox-easter',name:'Orthodox & Coptic Easter',category:'RELIGIOUS',countries:ORTHODOX,industries:['ALL'],rule:easter(0,'ORTHODOX'),sensitivity:'RESPECTFUL',authority:'Orthodox / Coptic tradition',aliases:['coptic easter','pascha']},
 {id:'sham-el-nessim',name:'Sham El-Nessim',category:'NATIONAL',countries:['EG'],industries:['ALL'],rule:easter(1,'ORTHODOX'),sensitivity:'CELEBRATORY',authority:'Egypt (spring festival)',leadDays:21,aliases:['شم النسيم','spring festival egypt']},
 {id:'ramadan',name:'Ramadan',category:'RELIGIOUS',countries:MUSLIM_MAJORITY,industries:['ALL'],rule:hijri(9,1),endsBefore:hijri(10,1),sensitivity:'RESPECTFUL',authority:'Islamic (Hijri) calendar',leadDays:45,aliases:['ramazan','رمضان'],
  note:'Start and end are confirmed locally by moon sighting and may differ by ±1 day from this Umm al-Qura estimate. Adjust posting times around iftar/suhoor.'},
 {id:'eid-al-fitr',name:'Eid al-Fitr',category:'RELIGIOUS',countries:MUSLIM_MAJORITY,industries:['ALL'],rule:hijri(10,1),durationDays:3,sensitivity:'RESPECTFUL',authority:'Islamic (Hijri) calendar',leadDays:30,aliases:['eid','عيد الفطر','ramadan bayram']},
 {id:'arafat-day',name:'Day of Arafah',category:'RELIGIOUS',countries:MUSLIM_MAJORITY,industries:['ALL'],rule:hijri(12,9),sensitivity:'RESPECTFUL',authority:'Islamic (Hijri) calendar',aliases:['يوم عرفة']},
 {id:'eid-al-adha',name:'Eid al-Adha',category:'RELIGIOUS',countries:MUSLIM_MAJORITY,industries:['ALL'],rule:hijri(12,10),durationDays:4,sensitivity:'RESPECTFUL',authority:'Islamic (Hijri) calendar',leadDays:30,aliases:['eid','عيد الأضحى','kurban bayram','big eid']},
 {id:'islamic-new-year',name:'Islamic New Year (1 Muharram)',category:'RELIGIOUS',countries:MUSLIM_MAJORITY,industries:['ALL'],rule:hijri(1,1),sensitivity:'RESPECTFUL',authority:'Islamic (Hijri) calendar',aliases:['hijri new year','رأس السنة الهجرية']},
 {id:'ashura',name:'Ashura',category:'RELIGIOUS',countries:MUSLIM_MAJORITY,industries:['ALL'],rule:hijri(1,10),sensitivity:'SOMBER',authority:'Islamic (Hijri) calendar',note:'Commemorated as a day of mourning by many Shia communities; avoid celebratory content.'},
 {id:'mawlid',name:'Prophet’s Birthday (Mawlid)',category:'RELIGIOUS',countries:['EG','JO','LB','IQ','SY','MA','DZ','TN','LY','SD','YE','PK','BD','ID','MY','TR','AE','OM','KW','BH'],industries:['ALL'],rule:hijri(3,12),sensitivity:'RESPECTFUL',authority:'Islamic (Hijri) calendar',aliases:['mawlid al nabi','المولد النبوي'],note:'Not officially observed in every Muslim-majority country.'},
 {id:'isra-miraj',name:'Isra and Mi’raj',category:'RELIGIOUS',countries:['EG','JO','LB','IQ','SY','ID','MY','PK','BN','TR','KW','OM'],industries:['ALL'],rule:hijri(7,27),sensitivity:'RESPECTFUL',authority:'Islamic (Hijri) calendar',aliases:['الإسراء والمعراج']},
 {id:'rosh-hashanah',name:'Rosh Hashanah',category:'RELIGIOUS',countries:['IL','US','CA','GB','FR','AR','AU'],industries:['ALL'],rule:hebrew('Tishri',1),durationDays:2,sensitivity:'RESPECTFUL',authority:'Hebrew calendar',note:'Jewish holidays begin at sundown the previous evening.'},
 {id:'yom-kippur',name:'Yom Kippur',category:'RELIGIOUS',countries:['IL','US','CA','GB','FR','AR','AU'],industries:['ALL'],rule:hebrew('Tishri',10),sensitivity:'SOMBER',authority:'Hebrew calendar',note:'Day of atonement and fasting: no promotional content. Begins at sundown the previous evening.'},
 {id:'sukkot',name:'Sukkot',category:'RELIGIOUS',countries:['IL'],industries:['ALL'],rule:hebrew('Tishri',15),durationDays:7,sensitivity:'RESPECTFUL',authority:'Hebrew calendar'},
 {id:'hanukkah',name:'Hanukkah',category:'RELIGIOUS',countries:['IL','US','CA','GB','FR','AR','AU'],industries:['ALL'],rule:hebrew('Kislev',25),durationDays:8,sensitivity:'RESPECTFUL',authority:'Hebrew calendar',aliases:['chanukah'],note:'Begins at sundown the previous evening.'},
 {id:'passover',name:'Passover',category:'RELIGIOUS',countries:['IL','US','CA','GB','FR','AR','AU'],industries:['ALL'],rule:hebrew('Nisan',15),durationDays:8,sensitivity:'RESPECTFUL',authority:'Hebrew calendar',aliases:['pesach'],note:'Seven days in Israel, eight in much of the diaspora; begins at sundown the previous evening.'},
 {id:'lunar-new-year',name:'Lunar New Year',category:'CULTURAL',countries:LUNAR_NY,industries:['ALL'],rule:chinese(1,1),durationDays:3,sensitivity:'CELEBRATORY',authority:'Chinese lunisolar calendar',leadDays:45,aliases:['chinese new year','spring festival','tet','seollal','春节'],note:'Vietnamese (Tết) and Korean (Seollal) calendars can occasionally differ by a day.'},
 {id:'lantern-festival',name:'Lantern Festival',category:'CULTURAL',countries:['CN','HK','TW','SG','MY'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE','HOSPITALITY_TRAVEL'],rule:chinese(1,15),sensitivity:'CELEBRATORY',authority:'Chinese lunisolar calendar'},
 {id:'dragon-boat',name:'Dragon Boat Festival',category:'CULTURAL',countries:['CN','HK','TW','SG','MY'],industries:['FOOD_BEVERAGE','RETAIL_ECOMMERCE','SPORTS_FITNESS'],rule:chinese(5,5),sensitivity:'CELEBRATORY',authority:'Chinese lunisolar calendar',aliases:['duanwu']},
 {id:'qixi',name:'Qixi (Chinese Valentine’s Day)',category:'COMMERCIAL',countries:['CN','HK','TW'],industries:['RETAIL_ECOMMERCE','BEAUTY_PERSONAL_CARE','FASHION_APPAREL','FOOD_BEVERAGE'],rule:chinese(7,7),sensitivity:'CELEBRATORY',authority:'Chinese lunisolar calendar',leadDays:30},
 {id:'mid-autumn',name:'Mid-Autumn Festival',category:'CULTURAL',countries:['CN','HK','TW','SG','MY','VN','KR'],industries:['FOOD_BEVERAGE','RETAIL_ECOMMERCE','HOSPITALITY_TRAVEL'],rule:chinese(8,15),sensitivity:'CELEBRATORY',authority:'Chinese lunisolar calendar',leadDays:30,aliases:['mooncake festival','chuseok']},
 {id:'nowruz',name:'Nowruz (Persian New Year)',category:'CULTURAL',countries:['IR','AF','AZ','TJ','UZ','KZ','KG','TM','IQ'],industries:['ALL'],rule:{kind:'LUNAR',calendar:'persian',month:'1',day:1},durationDays:4,sensitivity:'CELEBRATORY',authority:'Solar Hijri calendar',aliases:['norooz','navruz']},
 {id:'diwali',name:'Diwali',category:'RELIGIOUS',countries:['IN','NP','SG','MY','LK','MU','FJ','TT','GB','US','CA','AE'],industries:['ALL'],rule:almanac('Hindu lunisolar date (Kartika Amavasya) varies by region; confirm with a regional panchang/government holiday list.'),durationDays:5,sensitivity:'RESPECTFUL',authority:'Hindu tradition',leadDays:45,aliases:['deepavali','festival of lights']},
 {id:'holi',name:'Holi',category:'RELIGIOUS',countries:['IN','NP','GB','US'],industries:['ALL'],rule:almanac('Hindu lunisolar date (Phalguna Purnima); confirm with a regional panchang.'),sensitivity:'CELEBRATORY',authority:'Hindu tradition',aliases:['festival of colours']},
 {id:'vesak',name:'Vesak',category:'RELIGIOUS',countries:['LK','TH','SG','MY','ID','MM','KH','LA','NP','VN'],industries:['ALL'],rule:almanac('Buddhist lunar date differs by country; confirm with national authority.'),sensitivity:'RESPECTFUL',authority:'Buddhist tradition',aliases:['buddha day','wesak']},

 // ── National days ────────────────────────────────────────────────────
 {id:'eg-jan25',name:'Egypt: January 25 Revolution & Police Day',category:'NATIONAL',countries:['EG'],industries:['ALL'],rule:fx(1,25),sensitivity:'RESPECTFUL',authority:'Government of Egypt'},
 {id:'eg-sinai',name:'Egypt: Sinai Liberation Day',category:'NATIONAL',countries:['EG'],industries:['ALL'],rule:fx(4,25),sensitivity:'CELEBRATORY',authority:'Government of Egypt'},
 {id:'eg-june30',name:'Egypt: June 30 Revolution',category:'NATIONAL',countries:['EG'],industries:['ALL'],rule:fx(6,30),sensitivity:'RESPECTFUL',authority:'Government of Egypt'},
 {id:'eg-july23',name:'Egypt: Revolution Day (July 23)',category:'NATIONAL',countries:['EG'],industries:['ALL'],rule:fx(7,23),sensitivity:'CELEBRATORY',authority:'Government of Egypt',aliases:['egypt national day']},
 {id:'eg-oct6',name:'Egypt: Armed Forces Day (October 6)',category:'NATIONAL',countries:['EG'],industries:['ALL'],rule:fx(10,6),sensitivity:'CELEBRATORY',authority:'Government of Egypt'},
 {id:'sa-founding',name:'Saudi Founding Day',category:'NATIONAL',countries:['SA'],industries:['ALL'],rule:fx(2,22),sensitivity:'CELEBRATORY',authority:'Government of Saudi Arabia',leadDays:30,aliases:['يوم التأسيس']},
 {id:'sa-flag',name:'Saudi Flag Day',category:'NATIONAL',countries:['SA'],industries:['ALL'],rule:fx(3,11),sensitivity:'RESPECTFUL',authority:'Government of Saudi Arabia'},
 {id:'sa-national',name:'Saudi National Day',category:'NATIONAL',countries:['SA'],industries:['ALL'],rule:fx(9,23),sensitivity:'CELEBRATORY',authority:'Government of Saudi Arabia',leadDays:30,aliases:['اليوم الوطني السعودي','ksa national day']},
 {id:'ae-flag',name:'UAE Flag Day',category:'NATIONAL',countries:['AE'],industries:['ALL'],rule:fx(11,3),sensitivity:'RESPECTFUL',authority:'Government of the UAE'},
 {id:'ae-commemoration',name:'UAE Commemoration Day',category:'NATIONAL',countries:['AE'],industries:['ALL'],rule:fx(11,30),sensitivity:'SOMBER',authority:'Government of the UAE',aliases:['martyrs day uae']},
 {id:'ae-national',name:'UAE National Day (Eid Al Etihad)',category:'NATIONAL',countries:['AE'],industries:['ALL'],rule:fx(12,2),durationDays:2,sensitivity:'CELEBRATORY',authority:'Government of the UAE',leadDays:30,aliases:['eid al etihad','عيد الاتحاد']},
 {id:'qa-national',name:'Qatar National Day',category:'NATIONAL',countries:['QA'],industries:['ALL'],rule:fx(12,18),sensitivity:'CELEBRATORY',authority:'Government of Qatar',leadDays:30},
 {id:'qa-sport',name:'Qatar National Sport Day',category:'NATIONAL',countries:['QA'],industries:['SPORTS_FITNESS','HEALTHCARE','ALL'],rule:nth(2,TUE,2),sensitivity:'CELEBRATORY',authority:'Government of Qatar'},
 {id:'kw-national',name:'Kuwait National & Liberation Days',category:'NATIONAL',countries:['KW'],industries:['ALL'],rule:fx(2,25),durationDays:2,sensitivity:'CELEBRATORY',authority:'Government of Kuwait',leadDays:30},
 {id:'bh-national',name:'Bahrain National Day',category:'NATIONAL',countries:['BH'],industries:['ALL'],rule:fx(12,16),durationDays:2,sensitivity:'CELEBRATORY',authority:'Government of Bahrain'},
 {id:'jo-independence',name:'Jordan Independence Day',category:'NATIONAL',countries:['JO'],industries:['ALL'],rule:fx(5,25),sensitivity:'CELEBRATORY',authority:'Government of Jordan'},
 {id:'lb-independence',name:'Lebanon Independence Day',category:'NATIONAL',countries:['LB'],industries:['ALL'],rule:fx(11,22),sensitivity:'CELEBRATORY',authority:'Government of Lebanon'},
 {id:'iq-national',name:'Iraq National Day',category:'NATIONAL',countries:['IQ'],industries:['ALL'],rule:fx(10,3),sensitivity:'CELEBRATORY',authority:'Government of Iraq'},
 {id:'ma-throne',name:'Morocco Throne Day',category:'NATIONAL',countries:['MA'],industries:['ALL'],rule:fx(7,30),sensitivity:'CELEBRATORY',authority:'Kingdom of Morocco'},
 {id:'ma-independence',name:'Morocco Independence Day',category:'NATIONAL',countries:['MA'],industries:['ALL'],rule:fx(11,18),sensitivity:'CELEBRATORY',authority:'Kingdom of Morocco'},
 {id:'dz-independence',name:'Algeria Independence Day',category:'NATIONAL',countries:['DZ'],industries:['ALL'],rule:fx(7,5),sensitivity:'CELEBRATORY',authority:'Government of Algeria'},
 {id:'dz-revolution',name:'Algeria Revolution Day',category:'NATIONAL',countries:['DZ'],industries:['ALL'],rule:fx(11,1),sensitivity:'CELEBRATORY',authority:'Government of Algeria'},
 {id:'tn-independence',name:'Tunisia Independence Day',category:'NATIONAL',countries:['TN'],industries:['ALL'],rule:fx(3,20),sensitivity:'CELEBRATORY',authority:'Government of Tunisia'},
 {id:'tr-republic',name:'Türkiye Republic Day',category:'NATIONAL',countries:['TR'],industries:['ALL'],rule:fx(10,29),sensitivity:'CELEBRATORY',authority:'Government of Türkiye'},
 {id:'tr-children',name:'Türkiye National Sovereignty and Children’s Day',category:'NATIONAL',countries:['TR'],industries:['EDUCATION','RETAIL_ECOMMERCE','ALL'],rule:fx(4,23),sensitivity:'CELEBRATORY',authority:'Government of Türkiye'},
 {id:'us-mlk',name:'US: Martin Luther King Jr. Day',category:'NATIONAL',countries:['US'],industries:['ALL'],rule:nth(1,MON,3),sensitivity:'AWARENESS',authority:'US federal holiday'},
 {id:'us-presidents',name:"US: Presidents' Day",category:'NATIONAL',countries:['US'],industries:['RETAIL_ECOMMERCE','AUTOMOTIVE'],rule:nth(2,MON,3),sensitivity:'CELEBRATORY',authority:'US federal holiday'},
 {id:'us-memorial',name:'US: Memorial Day',category:'NATIONAL',countries:['US'],industries:['ALL'],rule:nth(5,MON,-1),sensitivity:'SOMBER',authority:'US federal holiday',note:'Remembrance of fallen service members; retail sales are common but tone must stay respectful.'},
 {id:'us-juneteenth',name:'US: Juneteenth',category:'NATIONAL',countries:['US'],industries:['ALL'],rule:fx(6,19),sensitivity:'AWARENESS',authority:'US federal holiday'},
 {id:'us-independence',name:'US: Independence Day',category:'NATIONAL',countries:['US'],industries:['ALL'],rule:fx(7,4),sensitivity:'CELEBRATORY',authority:'US federal holiday',aliases:['fourth of july','4th of july']},
 {id:'us-labor',name:'US: Labor Day',category:'NATIONAL',countries:['US'],industries:['ALL'],rule:nth(9,MON,1),sensitivity:'CELEBRATORY',authority:'US federal holiday'},
 {id:'us-indigenous',name:"US: Columbus Day / Indigenous Peoples' Day",category:'NATIONAL',countries:['US'],industries:['ALL'],rule:nth(10,MON,2),sensitivity:'AWARENESS',authority:'US federal holiday'},
 {id:'us-veterans',name:'US: Veterans Day',category:'NATIONAL',countries:['US'],industries:['ALL'],rule:fx(11,11),sensitivity:'RESPECTFUL',authority:'US federal holiday'},
 {id:'us-thanksgiving',name:'US: Thanksgiving',category:'NATIONAL',countries:['US'],industries:['ALL'],rule:nth(11,THU,4),sensitivity:'CELEBRATORY',authority:'US federal holiday',leadDays:45},
 {id:'us-small-business-saturday',name:'US: Small Business Saturday',category:'COMMERCIAL',countries:['US'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE','PROFESSIONAL_SERVICES'],rule:nth(11,THU,4,2),sensitivity:'CELEBRATORY',authority:'Commercial'},
 {id:'ca-day',name:'Canada Day',category:'NATIONAL',countries:['CA'],industries:['ALL'],rule:fx(7,1),sensitivity:'CELEBRATORY',authority:'Government of Canada'},
 {id:'ca-victoria',name:'Canada: Victoria Day',category:'NATIONAL',countries:['CA'],industries:['ALL'],rule:{kind:'WEEKDAY_ON_OR_BEFORE',month:5,day:24,weekday:MON},sensitivity:'CELEBRATORY',authority:'Government of Canada'},
 {id:'ca-thanksgiving',name:'Canada: Thanksgiving',category:'NATIONAL',countries:['CA'],industries:['ALL'],rule:nth(10,MON,2),sensitivity:'CELEBRATORY',authority:'Government of Canada'},
 {id:'boxing-day',name:'Boxing Day',category:'COMMERCIAL',countries:UK_IE_CA_AU,industries:['RETAIL_ECOMMERCE','FASHION_APPAREL','TECHNOLOGY_SAAS'],rule:fx(12,26),sensitivity:'CELEBRATORY',authority:'Public holiday / commercial',leadDays:45},
 {id:'gb-remembrance-sunday',name:'UK: Remembrance Sunday',category:'NATIONAL',countries:['GB'],industries:['ALL'],rule:nth(11,SUN,2),sensitivity:'SOMBER',authority:'United Kingdom'},
 {id:'gb-bonfire-night',name:'UK: Bonfire Night',category:'CULTURAL',countries:['GB'],industries:['RETAIL_ECOMMERCE','FOOD_BEVERAGE'],rule:fx(11,5),sensitivity:'CELEBRATORY',authority:'Cultural'},
 {id:'st-patricks',name:"St Patrick's Day",category:'CULTURAL',countries:['IE','GB','US','CA','AU'],industries:['FOOD_BEVERAGE','HOSPITALITY_TRAVEL','RETAIL_ECOMMERCE'],rule:fx(3,17),sensitivity:'CELEBRATORY',authority:'Ireland / cultural'},
 {id:'au-day',name:'Australia Day',category:'NATIONAL',countries:['AU'],industries:['ALL'],rule:fx(1,26),sensitivity:'AWARENESS',authority:'Government of Australia',note:'Contested date for many First Nations people; brand review recommended.'},
 {id:'au-anzac',name:'Anzac Day',category:'NATIONAL',countries:['AU','NZ'],industries:['ALL'],rule:fx(4,25),sensitivity:'SOMBER',authority:'Australia / New Zealand',note:'Commercial use of the word "Anzac" is legally restricted in Australia.'},
 {id:'nz-waitangi',name:'Waitangi Day',category:'NATIONAL',countries:['NZ'],industries:['ALL'],rule:fx(2,6),sensitivity:'AWARENESS',authority:'Government of New Zealand'},
 {id:'in-republic',name:'India Republic Day',category:'NATIONAL',countries:['IN'],industries:['ALL'],rule:fx(1,26),sensitivity:'CELEBRATORY',authority:'Government of India'},
 {id:'in-independence',name:'India Independence Day',category:'NATIONAL',countries:['IN'],industries:['ALL'],rule:fx(8,15),sensitivity:'CELEBRATORY',authority:'Government of India',leadDays:30},
 {id:'in-gandhi',name:'Gandhi Jayanti',category:'NATIONAL',countries:['IN'],industries:['ALL'],rule:fx(10,2),sensitivity:'RESPECTFUL',authority:'Government of India'},
 {id:'pk-pakistan-day',name:'Pakistan Day',category:'NATIONAL',countries:['PK'],industries:['ALL'],rule:fx(3,23),sensitivity:'CELEBRATORY',authority:'Government of Pakistan'},
 {id:'pk-independence',name:'Pakistan Independence Day',category:'NATIONAL',countries:['PK'],industries:['ALL'],rule:fx(8,14),sensitivity:'CELEBRATORY',authority:'Government of Pakistan'},
 {id:'bd-independence',name:'Bangladesh Independence Day',category:'NATIONAL',countries:['BD'],industries:['ALL'],rule:fx(3,26),sensitivity:'CELEBRATORY',authority:'Government of Bangladesh'},
 {id:'bd-victory',name:'Bangladesh Victory Day',category:'NATIONAL',countries:['BD'],industries:['ALL'],rule:fx(12,16),sensitivity:'CELEBRATORY',authority:'Government of Bangladesh'},
 {id:'cn-national',name:'China National Day (Golden Week)',category:'NATIONAL',countries:['CN'],industries:['ALL'],rule:fx(10,1),durationDays:7,sensitivity:'CELEBRATORY',authority:'Government of China',leadDays:30,aliases:['golden week']},
 {id:'jp-foundation',name:'Japan National Foundation Day',category:'NATIONAL',countries:['JP'],industries:['ALL'],rule:fx(2,11),sensitivity:'CELEBRATORY',authority:'Government of Japan'},
 {id:'jp-golden-week',name:'Japan Golden Week',category:'NATIONAL',countries:['JP'],industries:['HOSPITALITY_TRAVEL','RETAIL_ECOMMERCE','ENTERTAINMENT_GAMING'],rule:fx(4,29),durationDays:7,sensitivity:'CELEBRATORY',authority:'Japan public holidays'},
 {id:'de-unity',name:'German Unity Day',category:'NATIONAL',countries:['DE'],industries:['ALL'],rule:fx(10,3),sensitivity:'CELEBRATORY',authority:'Government of Germany'},
 {id:'fr-bastille',name:'France: Bastille Day',category:'NATIONAL',countries:['FR'],industries:['ALL'],rule:fx(7,14),sensitivity:'CELEBRATORY',authority:'Government of France',aliases:['fete nationale','14 juillet']},
 {id:'es-national',name:'Spain National Day (Fiesta Nacional)',category:'NATIONAL',countries:['ES'],industries:['ALL'],rule:fx(10,12),sensitivity:'CELEBRATORY',authority:'Government of Spain'},
 {id:'it-republic',name:'Italy Republic Day',category:'NATIONAL',countries:['IT'],industries:['ALL'],rule:fx(6,2),sensitivity:'CELEBRATORY',authority:'Government of Italy'},
 {id:'nl-kings',name:"Netherlands: King's Day",category:'NATIONAL',countries:['NL'],industries:['ALL'],rule:fx(4,27),sensitivity:'CELEBRATORY',authority:'Kingdom of the Netherlands',note:'Moved to 26 April when 27 April falls on a Sunday.'},
 {id:'br-independence',name:'Brazil Independence Day',category:'NATIONAL',countries:['BR'],industries:['ALL'],rule:fx(9,7),sensitivity:'CELEBRATORY',authority:'Government of Brazil'},
 {id:'mx-independence',name:'Mexico Independence Day',category:'NATIONAL',countries:['MX'],industries:['ALL'],rule:fx(9,16),sensitivity:'CELEBRATORY',authority:'Government of Mexico'},
 {id:'mx-dia-de-muertos',name:'Día de Muertos',category:'CULTURAL',countries:['MX'],industries:['ALL'],rule:fx(11,1),durationDays:2,sensitivity:'RESPECTFUL',authority:'Cultural (UNESCO intangible heritage)',aliases:['day of the dead']},
 {id:'za-freedom',name:'South Africa Freedom Day',category:'NATIONAL',countries:['ZA'],industries:['ALL'],rule:fx(4,27),sensitivity:'CELEBRATORY',authority:'Government of South Africa'},
 {id:'za-heritage',name:'South Africa Heritage Day',category:'NATIONAL',countries:['ZA'],industries:['ALL'],rule:fx(9,24),sensitivity:'CELEBRATORY',authority:'Government of South Africa'},
 {id:'ng-independence',name:'Nigeria Independence Day',category:'NATIONAL',countries:['NG'],industries:['ALL'],rule:fx(10,1),sensitivity:'CELEBRATORY',authority:'Government of Nigeria'},
 {id:'ke-jamhuri',name:'Kenya Jamhuri Day',category:'NATIONAL',countries:['KE'],industries:['ALL'],rule:fx(12,12),sensitivity:'CELEBRATORY',authority:'Government of Kenya'},
 {id:'gh-independence',name:'Ghana Independence Day',category:'NATIONAL',countries:['GH'],industries:['ALL'],rule:fx(3,6),sensitivity:'CELEBRATORY',authority:'Government of Ghana'},
 {id:'id-independence',name:'Indonesia Independence Day',category:'NATIONAL',countries:['ID'],industries:['ALL'],rule:fx(8,17),sensitivity:'CELEBRATORY',authority:'Government of Indonesia'},
 {id:'sg-national',name:'Singapore National Day',category:'NATIONAL',countries:['SG'],industries:['ALL'],rule:fx(8,9),sensitivity:'CELEBRATORY',authority:'Government of Singapore'},
 {id:'my-merdeka',name:'Malaysia National Day (Merdeka)',category:'NATIONAL',countries:['MY'],industries:['ALL'],rule:fx(8,31),sensitivity:'CELEBRATORY',authority:'Government of Malaysia'},
 {id:'ph-independence',name:'Philippines Independence Day',category:'NATIONAL',countries:['PH'],industries:['ALL'],rule:fx(6,12),sensitivity:'CELEBRATORY',authority:'Government of the Philippines'},
 {id:'th-songkran',name:'Songkran (Thai New Year)',category:'CULTURAL',countries:['TH','LA','KH','MM'],industries:['ALL'],rule:fx(4,13),durationDays:3,sensitivity:'CELEBRATORY',authority:'Thailand'},
 {id:'ru-russia-day',name:'Russia Day',category:'NATIONAL',countries:['RU'],industries:['ALL'],rule:fx(6,12),sensitivity:'CELEBRATORY',authority:'Government of Russia'},
 {id:'pl-independence',name:'Poland Independence Day',category:'NATIONAL',countries:['PL'],industries:['ALL'],rule:fx(11,11),sensitivity:'CELEBRATORY',authority:'Government of Poland'},

 // ── Health & life-sciences awareness (WHO / UN / recognised bodies) ──
 {id:'world-cancer-day',name:'World Cancer Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'NONPROFIT_PUBLIC'],rule:fx(2,4),sensitivity:'AWARENESS',authority:'UICC'},
 {id:'rare-disease-day',name:'Rare Disease Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'NONPROFIT_PUBLIC'],rule:{kind:'LAST_DAY_OF_MONTH',month:2},sensitivity:'AWARENESS',authority:'EURORDIS'},
 {id:'world-hearing-day',name:'World Hearing Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(3,3),sensitivity:'AWARENESS',authority:'WHO'},
 {id:'world-obesity-day',name:'World Obesity Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'FOOD_BEVERAGE','SPORTS_FITNESS'],rule:fx(3,4),sensitivity:'AWARENESS',authority:'World Obesity Federation'},
 {id:'world-kidney-day',name:'World Kidney Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:nth(3,THU,2),sensitivity:'AWARENESS',authority:'ISN / IFKF'},
 {id:'world-oral-health-day',name:'World Oral Health Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'BEAUTY_PERSONAL_CARE'],rule:fx(3,20),sensitivity:'AWARENESS',authority:'FDI World Dental Federation'},
 {id:'world-down-syndrome-day',name:'World Down Syndrome Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'NONPROFIT_PUBLIC','EDUCATION'],rule:fx(3,21),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'world-tb-day',name:'World Tuberculosis Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(3,24),sensitivity:'AWARENESS',authority:'WHO'},
 {id:'us-doctors-day',name:'US: National Doctors’ Day',category:'PROFESSIONAL',countries:['US'],industries:HEALTH,rule:fx(3,30),sensitivity:'CELEBRATORY',authority:'United States'},
 {id:'world-autism-day',name:'World Autism Awareness Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'EDUCATION','NONPROFIT_PUBLIC'],rule:fx(4,2),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'world-health-day',name:'World Health Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'SPORTS_FITNESS','FOOD_BEVERAGE','ALL'],rule:fx(4,7),sensitivity:'AWARENESS',authority:'WHO',leadDays:30},
 {id:'world-parkinsons-day',name:'World Parkinson’s Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(4,11),sensitivity:'AWARENESS',authority:'European Parkinson’s Disease Association'},
 {id:'world-hemophilia-day',name:'World Hemophilia Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(4,17),sensitivity:'AWARENESS',authority:'World Federation of Hemophilia'},
 {id:'world-immunization-week',name:'World Immunization Week',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(4,24),durationDays:7,sensitivity:'AWARENESS',authority:'WHO'},
 {id:'world-malaria-day',name:'World Malaria Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(4,25),sensitivity:'AWARENESS',authority:'WHO'},
 {id:'national-dna-day',name:'National DNA Day',category:'AWARENESS',countries:['US'],industries:[...HEALTH,'EDUCATION','TECHNOLOGY_SAAS'],rule:fx(4,25),sensitivity:'AWARENESS',authority:'US National Human Genome Research Institute',aliases:['dna day','genetics','genomics']},
 {id:'world-asthma-day',name:'World Asthma Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:nth(5,TUE,1),sensitivity:'AWARENESS',authority:'Global Initiative for Asthma'},
 {id:'hand-hygiene-day',name:'World Hand Hygiene Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'FOOD_BEVERAGE','HOSPITALITY_TRAVEL'],rule:fx(5,5),sensitivity:'AWARENESS',authority:'WHO'},
 {id:'international-day-midwife',name:'International Day of the Midwife',category:'PROFESSIONAL',countries:'GLOBAL',industries:HEALTH,rule:fx(5,5),sensitivity:'CELEBRATORY',authority:'International Confederation of Midwives'},
 {id:'red-cross-day',name:'World Red Cross and Red Crescent Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'NONPROFIT_PUBLIC'],rule:fx(5,8),sensitivity:'AWARENESS',authority:'IFRC'},
 {id:'international-nurses-day',name:'International Nurses Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:HEALTH,rule:fx(5,12),sensitivity:'CELEBRATORY',authority:'International Council of Nurses'},
 {id:'world-hypertension-day',name:'World Hypertension Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(5,17),sensitivity:'AWARENESS',authority:'World Hypertension League'},
 {id:'world-no-tobacco-day',name:'World No Tobacco Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(5,31),sensitivity:'AWARENESS',authority:'WHO'},
 {id:'world-blood-donor-day',name:'World Blood Donor Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'NONPROFIT_PUBLIC'],rule:fx(6,14),sensitivity:'AWARENESS',authority:'WHO'},
 {id:'world-zoonoses-day',name:'World Zoonoses Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'PETS','AGRICULTURE'],rule:fx(7,6),sensitivity:'AWARENESS',authority:'Global health community'},
 {id:'world-hepatitis-day',name:'World Hepatitis Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(7,28),sensitivity:'AWARENESS',authority:'WHO'},
 {id:'world-breastfeeding-week',name:'World Breastfeeding Week',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'FOOD_BEVERAGE'],rule:fx(8,1),durationDays:7,sensitivity:'AWARENESS',authority:'WABA / WHO / UNICEF',note:'Breast-milk substitute marketing is restricted in many markets.'},
 {id:'world-suicide-prevention-day',name:'World Suicide Prevention Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'NONPROFIT_PUBLIC','EDUCATION'],rule:fx(9,10),sensitivity:'SOMBER',authority:'IASP / WHO',note:'Follow safe-messaging guidelines; include support resources; no promotions.'},
 {id:'world-sepsis-day',name:'World Sepsis Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(9,13),sensitivity:'AWARENESS',authority:'Global Sepsis Alliance'},
 {id:'world-patient-safety-day',name:'World Patient Safety Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(9,17),sensitivity:'AWARENESS',authority:'WHO'},
 {id:'world-alzheimers-day',name:'World Alzheimer’s Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(9,21),sensitivity:'AWARENESS',authority:'Alzheimer’s Disease International'},
 {id:'world-pharmacists-day',name:'World Pharmacists Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:HEALTH,rule:fx(9,25),sensitivity:'CELEBRATORY',authority:'International Pharmaceutical Federation'},
 {id:'world-lung-day',name:'World Lung Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(9,25),sensitivity:'AWARENESS',authority:'Forum of International Respiratory Societies'},
 {id:'world-heart-day',name:'World Heart Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'SPORTS_FITNESS','FOOD_BEVERAGE'],rule:fx(9,29),sensitivity:'AWARENESS',authority:'World Heart Federation'},
 {id:'childhood-cancer-month',name:'Childhood Cancer Awareness Month',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'NONPROFIT_PUBLIC'],rule:wholeMonth(9),sensitivity:'AWARENESS',authority:'Childhood cancer organisations'},
 {id:'breast-cancer-month',name:'Breast Cancer Awareness Month',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'NONPROFIT_PUBLIC','BEAUTY_PERSONAL_CARE','FASHION_APPAREL','ALL'],rule:wholeMonth(10),sensitivity:'AWARENESS',authority:'Global breast cancer organisations',leadDays:45,aliases:['pink october','pinktober']},
 {id:'world-sight-day',name:'World Sight Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:nth(10,THU,2),sensitivity:'AWARENESS',authority:'IAPB'},
 {id:'world-mental-health-day',name:'World Mental Health Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'ALL'],rule:fx(10,10),sensitivity:'AWARENESS',authority:'World Federation for Mental Health / WHO'},
 {id:'world-arthritis-day',name:'World Arthritis Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(10,12),sensitivity:'AWARENESS',authority:'EULAR'},
 {id:'world-thrombosis-day',name:'World Thrombosis Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(10,13),sensitivity:'AWARENESS',authority:'ISTH'},
 {id:'global-handwashing-day',name:'Global Handwashing Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'EDUCATION','FOOD_BEVERAGE'],rule:fx(10,15),sensitivity:'AWARENESS',authority:'Global Handwashing Partnership'},
 {id:'world-osteoporosis-day',name:'World Osteoporosis Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(10,20),sensitivity:'AWARENESS',authority:'International Osteoporosis Foundation'},
 {id:'world-polio-day',name:'World Polio Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(10,24),sensitivity:'AWARENESS',authority:'Rotary International'},
 {id:'world-stroke-day',name:'World Stroke Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(10,29),sensitivity:'AWARENESS',authority:'World Stroke Organization'},
 {id:'movember',name:'Movember (men’s health month)',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'BEAUTY_PERSONAL_CARE','SPORTS_FITNESS','ALL'],rule:wholeMonth(11),sensitivity:'AWARENESS',authority:'Movember Foundation',aliases:['no shave november','mens health']},
 {id:'diabetes-awareness-month',name:'Diabetes Awareness Month',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'FOOD_BEVERAGE'],rule:wholeMonth(11),sensitivity:'AWARENESS',authority:'Diabetes organisations'},
 {id:'world-radiography-day',name:'World Radiography Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:HEALTH,rule:fx(11,8),sensitivity:'CELEBRATORY',authority:'ISRRT',aliases:['international day of radiology']},
 {id:'world-pneumonia-day',name:'World Pneumonia Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(11,12),sensitivity:'AWARENESS',authority:'Stop Pneumonia coalition'},
 {id:'world-diabetes-day',name:'World Diabetes Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'FOOD_BEVERAGE','SPORTS_FITNESS'],rule:fx(11,14),sensitivity:'AWARENESS',authority:'International Diabetes Federation / WHO',leadDays:30},
 {id:'world-prematurity-day',name:'World Prematurity Day',category:'AWARENESS',countries:'GLOBAL',industries:HEALTH,rule:fx(11,17),sensitivity:'AWARENESS',authority:'EFCNI'},
 {id:'antimicrobial-awareness-week',name:'World AMR Awareness Week',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'AGRICULTURE','PETS'],rule:fx(11,18),durationDays:7,sensitivity:'AWARENESS',authority:'WHO / FAO / WOAH / UNEP'},
 {id:'world-aids-day',name:'World AIDS Day',category:'AWARENESS',countries:'GLOBAL',industries:[...HEALTH,'NONPROFIT_PUBLIC'],rule:fx(12,1),sensitivity:'AWARENESS',authority:'UNAIDS / WHO'},

 // ── Cross-industry awareness & professional days ────────────────────
 {id:'world-braille-day',name:'World Braille Day',category:'AWARENESS',countries:'GLOBAL',industries:['EDUCATION','NONPROFIT_PUBLIC','HEALTHCARE'],rule:fx(1,4),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'international-education-day',name:'International Day of Education',category:'AWARENESS',countries:'GLOBAL',industries:['EDUCATION','TECHNOLOGY_SAAS','NONPROFIT_PUBLIC'],rule:fx(1,24),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'holocaust-remembrance',name:'International Holocaust Remembrance Day',category:'AWARENESS',countries:'GLOBAL',industries:['ALL'],rule:fx(1,27),sensitivity:'SOMBER',authority:'United Nations'},
 {id:'data-privacy-day',name:'Data Privacy Day',category:'AWARENESS',countries:'GLOBAL',industries:['TECHNOLOGY_SAAS','FINANCIAL_SERVICES','TELECOM_MEDIA','PROFESSIONAL_SERVICES','HEALTHCARE'],rule:fx(1,28),sensitivity:'AWARENESS',authority:'Council of Europe (Data Protection Day)',aliases:['data protection day']},
 {id:'safer-internet-day',name:'Safer Internet Day',category:'AWARENESS',countries:'GLOBAL',industries:['TECHNOLOGY_SAAS','TELECOM_MEDIA','EDUCATION','ENTERTAINMENT_GAMING'],rule:nth(2,TUE,2),sensitivity:'AWARENESS',authority:'Insafe / INHOPE'},
 {id:'women-in-science-day',name:'International Day of Women and Girls in Science',category:'AWARENESS',countries:'GLOBAL',industries:['EDUCATION','TECHNOLOGY_SAAS','LIFE_SCIENCES','HEALTHCARE','MANUFACTURING_INDUSTRIAL'],rule:fx(2,11),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'world-radio-day',name:'World Radio Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['TELECOM_MEDIA'],rule:fx(2,13),sensitivity:'CELEBRATORY',authority:'UNESCO'},
 {id:'world-wildlife-day',name:'World Wildlife Day',category:'AWARENESS',countries:'GLOBAL',industries:['NONPROFIT_PUBLIC','HOSPITALITY_TRAVEL','PETS'],rule:fx(3,3),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'world-engineering-day',name:'World Engineering Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['MANUFACTURING_INDUSTRIAL','ENERGY_UTILITIES','REAL_ESTATE_CONSTRUCTION','AUTOMOTIVE','TECHNOLOGY_SAAS'],rule:fx(3,4),sensitivity:'CELEBRATORY',authority:'UNESCO'},
 {id:'pi-day',name:'Pi Day',category:'CULTURAL',countries:'GLOBAL',industries:['EDUCATION','TECHNOLOGY_SAAS','FOOD_BEVERAGE'],rule:fx(3,14),sensitivity:'CELEBRATORY',authority:'Cultural'},
 {id:'consumer-rights-day',name:'World Consumer Rights Day',category:'AWARENESS',countries:'GLOBAL',industries:['RETAIL_ECOMMERCE','FINANCIAL_SERVICES','TELECOM_MEDIA','ENERGY_UTILITIES'],rule:fx(3,15),sensitivity:'AWARENESS',authority:'Consumers International'},
 {id:'international-happiness-day',name:'International Day of Happiness',category:'AWARENESS',countries:'GLOBAL',industries:['ALL'],rule:fx(3,20),sensitivity:'CELEBRATORY',authority:'United Nations'},
 {id:'world-water-day',name:'World Water Day',category:'AWARENESS',countries:'GLOBAL',industries:['ENERGY_UTILITIES','FOOD_BEVERAGE','AGRICULTURE','MANUFACTURING_INDUSTRIAL','NONPROFIT_PUBLIC'],rule:fx(3,22),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'world-backup-day',name:'World Backup Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['TECHNOLOGY_SAAS','TELECOM_MEDIA'],rule:fx(3,31),sensitivity:'CELEBRATORY',authority:'Industry'},
 {id:'creativity-innovation-day',name:'World Creativity and Innovation Day',category:'AWARENESS',countries:'GLOBAL',industries:['ALL'],rule:fx(4,21),sensitivity:'CELEBRATORY',authority:'United Nations'},
 {id:'earth-day',name:'Earth Day',category:'AWARENESS',countries:'GLOBAL',industries:['ALL'],rule:fx(4,22),sensitivity:'AWARENESS',authority:'EARTHDAY.ORG',leadDays:30,note:'Environmental claims must be specific and substantiated (greenwashing rules).'},
 {id:'world-book-day',name:'World Book and Copyright Day',category:'AWARENESS',countries:'GLOBAL',industries:['EDUCATION','TELECOM_MEDIA','RETAIL_ECOMMERCE'],rule:fx(4,23),sensitivity:'CELEBRATORY',authority:'UNESCO'},
 {id:'world-ip-day',name:'World Intellectual Property Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['TECHNOLOGY_SAAS','PROFESSIONAL_SERVICES','LIFE_SCIENCES','TELECOM_MEDIA'],rule:fx(4,26),sensitivity:'AWARENESS',authority:'WIPO'},
 {id:'safety-at-work-day',name:'World Day for Safety and Health at Work',category:'AWARENESS',countries:'GLOBAL',industries:['MANUFACTURING_INDUSTRIAL','REAL_ESTATE_CONSTRUCTION','ENERGY_UTILITIES','LOGISTICS_TRANSPORT','HEALTHCARE'],rule:fx(4,28),sensitivity:'AWARENESS',authority:'ILO'},
 {id:'labour-day',name:'International Workers’ Day / Labour Day',category:'NATIONAL',countries:'GLOBAL',industries:['ALL'],rule:fx(5,1),sensitivity:'CELEBRATORY',authority:'Public holiday in many countries',note:'The US and Canada observe Labor Day in September instead.'},
 {id:'press-freedom-day',name:'World Press Freedom Day',category:'AWARENESS',countries:'GLOBAL',industries:['TELECOM_MEDIA'],rule:fx(5,3),sensitivity:'AWARENESS',authority:'UNESCO'},
 {id:'world-password-day',name:'World Password Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['TECHNOLOGY_SAAS','FINANCIAL_SERVICES','TELECOM_MEDIA'],rule:nth(5,THU,1),sensitivity:'AWARENESS',authority:'Industry'},
 {id:'international-family-day',name:'International Day of Families',category:'AWARENESS',countries:'GLOBAL',industries:['ALL'],rule:fx(5,15),sensitivity:'CELEBRATORY',authority:'United Nations'},
 {id:'world-telecom-day',name:'World Telecommunication & Information Society Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['TELECOM_MEDIA','TECHNOLOGY_SAAS'],rule:fx(5,17),sensitivity:'CELEBRATORY',authority:'ITU'},
 {id:'accessibility-awareness-day',name:'Global Accessibility Awareness Day',category:'AWARENESS',countries:'GLOBAL',industries:['TECHNOLOGY_SAAS','RETAIL_ECOMMERCE','TELECOM_MEDIA','EDUCATION','FINANCIAL_SERVICES'],rule:nth(5,THU,3),sensitivity:'AWARENESS',authority:'GAAD Foundation',aliases:['GAAD','a11y']},
 {id:'world-bee-day',name:'World Bee Day',category:'AWARENESS',countries:'GLOBAL',industries:['AGRICULTURE','FOOD_BEVERAGE'],rule:fx(5,20),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'international-tea-day',name:'International Tea Day',category:'CULTURAL',countries:'GLOBAL',industries:['FOOD_BEVERAGE','AGRICULTURE','HOSPITALITY_TRAVEL'],rule:fx(5,21),sensitivity:'CELEBRATORY',authority:'United Nations / FAO'},
 {id:'world-milk-day',name:'World Milk Day',category:'CULTURAL',countries:'GLOBAL',industries:['FOOD_BEVERAGE','AGRICULTURE'],rule:fx(6,1),sensitivity:'CELEBRATORY',authority:'FAO'},
 {id:'global-running-day',name:'Global Running Day',category:'CULTURAL',countries:'GLOBAL',industries:['SPORTS_FITNESS','FASHION_APPAREL','HEALTHCARE'],rule:nth(6,WED,1),sensitivity:'CELEBRATORY',authority:'Industry'},
 {id:'world-bicycle-day',name:'World Bicycle Day',category:'AWARENESS',countries:'GLOBAL',industries:['SPORTS_FITNESS','LOGISTICS_TRANSPORT','AUTOMOTIVE'],rule:fx(6,3),sensitivity:'CELEBRATORY',authority:'United Nations'},
 {id:'world-environment-day',name:'World Environment Day',category:'AWARENESS',countries:'GLOBAL',industries:['ALL'],rule:fx(6,5),sensitivity:'AWARENESS',authority:'UNEP',note:'Environmental claims must be specific and substantiated.'},
 {id:'food-safety-day',name:'World Food Safety Day',category:'AWARENESS',countries:'GLOBAL',industries:['FOOD_BEVERAGE','HOSPITALITY_TRAVEL','AGRICULTURE','HEALTHCARE'],rule:fx(6,7),sensitivity:'AWARENESS',authority:'WHO / FAO'},
 {id:'world-oceans-day',name:'World Oceans Day',category:'AWARENESS',countries:'GLOBAL',industries:['HOSPITALITY_TRAVEL','NONPROFIT_PUBLIC','FOOD_BEVERAGE','LOGISTICS_TRANSPORT'],rule:fx(6,8),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'yoga-day',name:'International Day of Yoga',category:'CULTURAL',countries:'GLOBAL',industries:['SPORTS_FITNESS','HEALTHCARE','FASHION_APPAREL','HOSPITALITY_TRAVEL'],rule:fx(6,21),sensitivity:'CELEBRATORY',authority:'United Nations'},
 {id:'olympic-day',name:'Olympic Day',category:'CULTURAL',countries:'GLOBAL',industries:['SPORTS_FITNESS','EDUCATION'],rule:fx(6,23),sensitivity:'CELEBRATORY',authority:'International Olympic Committee',note:'Olympic marks are protected; do not imply affiliation.'},
 {id:'women-in-engineering-day',name:'International Women in Engineering Day',category:'AWARENESS',countries:'GLOBAL',industries:['MANUFACTURING_INDUSTRIAL','ENERGY_UTILITIES','TECHNOLOGY_SAAS','AUTOMOTIVE','REAL_ESTATE_CONSTRUCTION'],rule:fx(6,23),sensitivity:'AWARENESS',authority:'Women’s Engineering Society'},
 {id:'msme-day',name:'Micro-, Small and Medium-sized Enterprises Day',category:'AWARENESS',countries:'GLOBAL',industries:['FINANCIAL_SERVICES','TECHNOLOGY_SAAS','PROFESSIONAL_SERVICES','RETAIL_ECOMMERCE'],rule:fx(6,27),sensitivity:'CELEBRATORY',authority:'United Nations',aliases:['small business day']},
 {id:'world-chocolate-day',name:'World Chocolate Day',category:'CULTURAL',countries:'GLOBAL',industries:['FOOD_BEVERAGE','RETAIL_ECOMMERCE'],rule:fx(7,7),sensitivity:'CELEBRATORY',authority:'Commercial'},
 {id:'world-population-day',name:'World Population Day',category:'AWARENESS',countries:'GLOBAL',industries:['NONPROFIT_PUBLIC','HEALTHCARE','EDUCATION'],rule:fx(7,11),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'world-emoji-day',name:'World Emoji Day',category:'CULTURAL',countries:'GLOBAL',industries:['TELECOM_MEDIA','TECHNOLOGY_SAAS','ENTERTAINMENT_GAMING','RETAIL_ECOMMERCE'],rule:fx(7,17),sensitivity:'CELEBRATORY',authority:'Cultural'},
 {id:'friendship-day',name:'International Day of Friendship',category:'CULTURAL',countries:'GLOBAL',industries:['ALL'],rule:fx(7,30),sensitivity:'CELEBRATORY',authority:'United Nations'},
 {id:'international-beer-day',name:'International Beer Day',category:'COMMERCIAL',countries:'GLOBAL',industries:['FOOD_BEVERAGE','HOSPITALITY_TRAVEL'],rule:nth(8,FRI,1),sensitivity:'CELEBRATORY',authority:'Commercial',note:'Alcohol advertising is age-restricted and prohibited in some markets.'},
 {id:'international-cat-day',name:'International Cat Day',category:'CULTURAL',countries:'GLOBAL',industries:['PETS','RETAIL_ECOMMERCE'],rule:fx(8,8),sensitivity:'CELEBRATORY',authority:'IFAW (originally)'},
 {id:'youth-day',name:'International Youth Day',category:'AWARENESS',countries:'GLOBAL',industries:['EDUCATION','NONPROFIT_PUBLIC','ENTERTAINMENT_GAMING','SPORTS_FITNESS'],rule:fx(8,12),sensitivity:'CELEBRATORY',authority:'United Nations'},
 {id:'world-photography-day',name:'World Photography Day',category:'CULTURAL',countries:'GLOBAL',industries:['TELECOM_MEDIA','TECHNOLOGY_SAAS','HOSPITALITY_TRAVEL','RETAIL_ECOMMERCE'],rule:fx(8,19),sensitivity:'CELEBRATORY',authority:'Cultural'},
 {id:'humanitarian-day',name:'World Humanitarian Day',category:'AWARENESS',countries:'GLOBAL',industries:['NONPROFIT_PUBLIC','HEALTHCARE'],rule:fx(8,19),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'international-dog-day',name:'International Dog Day',category:'CULTURAL',countries:'GLOBAL',industries:['PETS','RETAIL_ECOMMERCE'],rule:fx(8,26),sensitivity:'CELEBRATORY',authority:'Cultural'},
 {id:'charity-day',name:'International Day of Charity',category:'AWARENESS',countries:'GLOBAL',industries:['NONPROFIT_PUBLIC','ALL'],rule:fx(9,5),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'literacy-day',name:'International Literacy Day',category:'AWARENESS',countries:'GLOBAL',industries:['EDUCATION','TELECOM_MEDIA','NONPROFIT_PUBLIC'],rule:fx(9,8),sensitivity:'AWARENESS',authority:'UNESCO'},
 {id:'beauty-day',name:'International Day of Beauty',category:'PROFESSIONAL',countries:'GLOBAL',industries:['BEAUTY_PERSONAL_CARE'],rule:fx(9,9),sensitivity:'CELEBRATORY',authority:'CIDESCO'},
 {id:'peace-day',name:'International Day of Peace',category:'AWARENESS',countries:'GLOBAL',industries:['ALL'],rule:fx(9,21),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'car-free-day',name:'World Car Free Day',category:'AWARENESS',countries:'GLOBAL',industries:['LOGISTICS_TRANSPORT','ENERGY_UTILITIES','SPORTS_FITNESS'],rule:fx(9,22),sensitivity:'AWARENESS',authority:'Cultural'},
 {id:'world-tourism-day',name:'World Tourism Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['HOSPITALITY_TRAVEL','FOOD_BEVERAGE','LOGISTICS_TRANSPORT'],rule:fx(9,27),sensitivity:'CELEBRATORY',authority:'UN Tourism',leadDays:30},
 {id:'world-coffee-day',name:'International Coffee Day',category:'CULTURAL',countries:'GLOBAL',industries:['FOOD_BEVERAGE','HOSPITALITY_TRAVEL','RETAIL_ECOMMERCE','AGRICULTURE'],rule:fx(10,1),sensitivity:'CELEBRATORY',authority:'International Coffee Organization'},
 {id:'older-persons-day',name:'International Day of Older Persons',category:'AWARENESS',countries:'GLOBAL',industries:['HEALTHCARE','FINANCIAL_SERVICES','NONPROFIT_PUBLIC'],rule:fx(10,1),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'world-habitat-day',name:'World Habitat Day / World Architecture Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['REAL_ESTATE_CONSTRUCTION','ENERGY_UTILITIES'],rule:nth(10,MON,1),sensitivity:'AWARENESS',authority:'UN-Habitat / UIA'},
 {id:'world-teachers-day',name:'World Teachers’ Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['EDUCATION'],rule:fx(10,5),sensitivity:'CELEBRATORY',authority:'UNESCO'},
 {id:'world-standards-day',name:'World Standards Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['MANUFACTURING_INDUSTRIAL','TECHNOLOGY_SAAS','ENERGY_UTILITIES'],rule:fx(10,14),sensitivity:'CELEBRATORY',authority:'IEC / ISO / ITU'},
 {id:'world-food-day',name:'World Food Day',category:'AWARENESS',countries:'GLOBAL',industries:['FOOD_BEVERAGE','AGRICULTURE','HOSPITALITY_TRAVEL','NONPROFIT_PUBLIC','RETAIL_ECOMMERCE'],rule:fx(10,16),sensitivity:'AWARENESS',authority:'FAO',leadDays:30},
 {id:'international-chefs-day',name:'International Chefs Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['FOOD_BEVERAGE','HOSPITALITY_TRAVEL'],rule:fx(10,20),sensitivity:'CELEBRATORY',authority:'Worldchefs'},
 {id:'un-day',name:'United Nations Day',category:'AWARENESS',countries:'GLOBAL',industries:['NONPROFIT_PUBLIC'],rule:fx(10,24),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'world-savings-day',name:'World Savings Day',category:'AWARENESS',countries:'GLOBAL',industries:['FINANCIAL_SERVICES'],rule:fx(10,31),sensitivity:'AWARENESS',authority:'World Savings Banks Institute'},
 {id:'world-cities-day',name:'World Cities Day',category:'AWARENESS',countries:'GLOBAL',industries:['REAL_ESTATE_CONSTRUCTION','LOGISTICS_TRANSPORT','ENERGY_UTILITIES','HOSPITALITY_TRAVEL'],rule:fx(10,31),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'world-vegan-day',name:'World Vegan Day',category:'CULTURAL',countries:'GLOBAL',industries:['FOOD_BEVERAGE','BEAUTY_PERSONAL_CARE','HOSPITALITY_TRAVEL'],rule:fx(11,1),sensitivity:'CELEBRATORY',authority:'The Vegan Society'},
 {id:'international-accounting-day',name:'International Accounting Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['FINANCIAL_SERVICES','PROFESSIONAL_SERVICES'],rule:fx(11,10),sensitivity:'CELEBRATORY',authority:'Professional'},
 {id:'mens-day',name:'International Men’s Day',category:'AWARENESS',countries:'GLOBAL',industries:['HEALTHCARE','BEAUTY_PERSONAL_CARE','FASHION_APPAREL','ALL'],rule:fx(11,19),sensitivity:'AWARENESS',authority:'International Men’s Day initiative'},
 {id:'world-childrens-day',name:'World Children’s Day',category:'AWARENESS',countries:'GLOBAL',industries:['EDUCATION','HEALTHCARE','NONPROFIT_PUBLIC','RETAIL_ECOMMERCE','ENTERTAINMENT_GAMING'],rule:fx(11,20),sensitivity:'AWARENESS',authority:'UNICEF',note:'Advertising directed at children has extra legal restrictions.'},
 {id:'world-television-day',name:'World Television Day',category:'PROFESSIONAL',countries:'GLOBAL',industries:['TELECOM_MEDIA','ENTERTAINMENT_GAMING'],rule:fx(11,21),sensitivity:'CELEBRATORY',authority:'United Nations'},
 {id:'end-violence-women-day',name:'International Day for the Elimination of Violence against Women',category:'AWARENESS',countries:'GLOBAL',industries:['NONPROFIT_PUBLIC','HEALTHCARE','ALL'],rule:fx(11,25),sensitivity:'SOMBER',authority:'United Nations'},
 {id:'disabilities-day',name:'International Day of Persons with Disabilities',category:'AWARENESS',countries:'GLOBAL',industries:['ALL'],rule:fx(12,3),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'volunteer-day',name:'International Volunteer Day',category:'AWARENESS',countries:'GLOBAL',industries:['NONPROFIT_PUBLIC','ALL'],rule:fx(12,5),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'human-rights-day',name:'Human Rights Day',category:'AWARENESS',countries:'GLOBAL',industries:['NONPROFIT_PUBLIC','PROFESSIONAL_SERVICES'],rule:fx(12,10),sensitivity:'AWARENESS',authority:'United Nations'},
 {id:'arabic-language-day',name:'World Arabic Language Day',category:'CULTURAL',countries:ARAB_WORLD,industries:['EDUCATION','TELECOM_MEDIA','ALL'],rule:fx(12,18),sensitivity:'CELEBRATORY',authority:'UNESCO',aliases:['اليوم العالمي للغة العربية']},
 {id:'migrants-day',name:'International Migrants Day',category:'AWARENESS',countries:'GLOBAL',industries:['NONPROFIT_PUBLIC','FINANCIAL_SERVICES','TELECOM_MEDIA'],rule:fx(12,18),sensitivity:'AWARENESS',authority:'United Nations',note:'Remittance and telecom brands often use this moment.'}
];
