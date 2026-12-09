export type ShellLanguage="en"|"ar";
export type WorkspacePreferences={locale?:unknown;helpEnabled?:unknown;usageEnabled?:unknown;hubOrder?:unknown;pinnedSections?:unknown};
const stringList=(value:unknown)=>Array.isArray(value)?value.filter((item):item is string=>typeof item==="string"):[];
export function shellPreferences(value:WorkspacePreferences|null){
 return {language:value?.locale==="ar"?"ar" as const:"en" as const,
  helpEnabled:value?.helpEnabled!==false,usageEnabled:value?.usageEnabled===true,
  hubOrder:stringList(value?.hubOrder),pinnedSections:stringList(value?.pinnedSections)};
}
export const SHELL_MESSAGES={
 en:{workspace:"Workspace",menu:"Menu",inbox:"Inbox",signOut:"Sign out",find:"Find a workspace",
  help:"Get help",loading:"Loading your workspace…",simulation:"Simulation",internal:"Internal data",beta:"Beta",
  Home:"Home",Plan:"Plan",Create:"Create",Publish:"Publish",Measure:"Measure",Intelligence:"Intelligence",
  Admin:"Administration",Operate:"Operations",Pinned:"Pinned"},
 ar:{workspace:"مساحة العمل",menu:"القائمة",inbox:"البريد الوارد",signOut:"تسجيل الخروج",find:"ابحث عن مساحة عمل",
  help:"المساعدة",loading:"جارٍ تحميل مساحة العمل…",simulation:"محاكاة",internal:"بيانات داخلية",beta:"تجريبي",
  Home:"الرئيسية",Plan:"التخطيط",Create:"الإنشاء",Publish:"النشر",Measure:"القياس",Intelligence:"الذكاء",
  Admin:"الإدارة",Operate:"التشغيل",Pinned:"المثبتة"},
} as const;
