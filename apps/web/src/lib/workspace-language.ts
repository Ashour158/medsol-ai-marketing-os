export type ShellLanguage="en"|"ar";
export type WorkspacePreferences={locale?:unknown;helpEnabled?:unknown;usageEnabled?:unknown};
export function shellPreferences(value:WorkspacePreferences|null){
 return {language:value?.locale==="ar"?"ar" as const:"en" as const,
  helpEnabled:value?.helpEnabled!==false,usageEnabled:value?.usageEnabled===true};
}
/** Every string the shell renders about itself. A state added here is a state the shell can render;
 * a state rendered without a key here is a state that can never be translated. */
export const SHELL_MESSAGES={
 en:{workspace:"Workspace",menu:"Menu",inbox:"Inbox",signOut:"Sign out",find:"Find a workspace",
  help:"Get help",loading:"Loading your workspace…",simulation:"Simulation",internal:"Internal data",beta:"Beta",
  Home:"Home",Plan:"Plan",Create:"Create",Publish:"Publish",Measure:"Measure",Intelligence:"Intelligence",
  Admin:"Administration",Operate:"Operations",Pinned:"Pinned",
  busyTitle:"Workspace busy",busyBody:"Too many requests at once.",retry:"Try again",
  signIn:"Sign in",signInSso:"Sign in with SSO",signInAgain:"Sign in again to continue",
  sessionUnverified:"Session could not be verified.",serviceUnavailable:"Workspace service unavailable.",
  forbiddenBody:"You don't have access to this workspace.",requires:"Requires",
  disabledBody:"Disabled by administrator.",notFound:"Not found",backHome:"Home",
  skipToContent:"Skip to content",jump:"Jump",toggleTheme:"Toggle daylight / dark theme",
  changeLanguage:"Change language in Settings",switchLanguage:"Switch language",workspaces:"Workspaces",next:"Next",
  searchPlaceholder:"Search workspaces or journeys…",noMatches:"No matching workspace",
  languageBadge:"EN",
  unverifiedWrongSubjectTitle:"The access check answered about a different account",
  unverifiedNoAnswerTitle:"We could not check your access just now",
  unverifiedWrongSubjectBody:"We stopped rather than show you another account's workspaces. Nothing changed on your account. Please tell your administrator: the sign-in and the access check disagreed about who you are.",
  unverifiedNoAnswerBody:"No workspaces are shown rather than guessed. This is not a restriction on your account."},
 ar:{workspace:"مساحة العمل",menu:"القائمة",inbox:"البريد الوارد",signOut:"تسجيل الخروج",find:"ابحث عن مساحة عمل",
  help:"المساعدة",loading:"جارٍ تحميل مساحة العمل…",simulation:"محاكاة",internal:"بيانات داخلية",beta:"تجريبي",
  Home:"الرئيسية",Plan:"التخطيط",Create:"الإنشاء",Publish:"النشر",Measure:"القياس",Intelligence:"الذكاء",
  Admin:"الإدارة",Operate:"التشغيل",Pinned:"المثبتة",
  busyTitle:"مساحة العمل مشغولة",busyBody:"طلبات كثيرة في وقت واحد.",retry:"أعد المحاولة",
  signIn:"تسجيل الدخول",signInSso:"تسجيل الدخول عبر المزوّد الموحّد",signInAgain:"سجّل الدخول مرة أخرى للمتابعة",
  sessionUnverified:"تعذّر التحقق من الجلسة.",serviceUnavailable:"خدمة مساحة العمل غير متاحة.",
  forbiddenBody:"ليست لديك صلاحية الوصول إلى مساحة العمل هذه.",requires:"يتطلب:",
  disabledBody:"معطّل من قِبل المسؤول.",notFound:"غير موجود",backHome:"الرئيسية",
  skipToContent:"تخطَّ إلى المحتوى",jump:"بحث",toggleTheme:"تبديل المظهر",
  changeLanguage:"تغيير اللغة في الإعدادات",switchLanguage:"تبديل اللغة",workspaces:"مساحات العمل",next:"التالي",
  searchPlaceholder:"ابحث عن مساحة عمل أو رحلة…",noMatches:"لا توجد نتائج",
  languageBadge:"ع",
  unverifiedWrongSubjectTitle:"تحقّقنا من الصلاحيات فجاءت عن حساب آخر",
  unverifiedNoAnswerTitle:"تعذّر علينا التحقق من صلاحياتك",
  unverifiedWrongSubjectBody:"توقفنا بدلًا من عرض مساحات عمل ليست لك، ولم يتغيّر شيء في حسابك. أبلغ المسؤول: تسجيل الدخول وفحص الصلاحيات اختلفا في هويتك.",
  unverifiedNoAnswerBody:"لا نعرض أي مساحة عمل بدلًا من تخمينها. هذه ليست قيودًا على حسابك."},
} as const;
/** The BCP-47 tag for the shell's own language. Not copy: it is the value of the `lang`
 * attribute and the locale a number is formatted with, so it must stay a tag ("ar", not
 * "العربية"). It lived in SHELL_MESSAGES, where every Arabic value is required to contain an
 * Arabic letter - a rule that is right for sentences and wrong for a tag, and the only way
 * to satisfy it there would have been to write a tag that is not a tag. */
export const LANGUAGE_TAG:Readonly<Record<ShellLanguage,string>>={en:"en",ar:"ar"};
/** A key of the shell message map: what a shell state stores instead of a sentence. */
export type ShellKey=keyof typeof SHELL_MESSAGES.en;
/** Why a sign-in did not finish, as a sentence. The callback produces a machine code
 * (`apps/web/src/app/api/auth/callback/route.ts`); the code never reaches the reader. */
export const SIGN_IN_REASONS:Record<ShellLanguage,Readonly<Record<string,string>>>={
 en:{
  invalid_callback:"Your sign-in link was incomplete or has expired. Start again.",
  authentication_failed:"Sign-in could not be completed. Try again, or ask your administrator if it keeps failing.",
  account_not_recognised:"Microsoft accepted your sign-in, but this workspace does not recognise the account. Ask your administrator to check that you were invited with this exact email address, and that your Microsoft account has that email set.",
  unknown:"Sign-in could not be completed. Try again.",
 },
 ar:{
  invalid_callback:"رابط تسجيل الدخول غير مكتمل أو منتهي الصلاحية. ابدأ من جديد.",
  authentication_failed:"تعذّر إكمال تسجيل الدخول. أعد المحاولة، أو تواصل مع المسؤول إذا تكرر ذلك.",
  account_not_recognised:"قبلت مايكروسوفت تسجيل دخولك، لكن مساحة العمل لا تتعرّف على هذا الحساب. اطلب من المسؤول التأكد من دعوتك بنفس عنوان البريد الإلكتروني ومن ضبط هذا البريد في حساب مايكروسوفت.",
  unknown:"تعذّر إكمال تسجيل الدخول. أعد المحاولة.",
 },
};
/** Null when there is no failure to explain, so the caller renders nothing rather than an empty line. */
export function signInReason(code:string|null|undefined,language:ShellLanguage):string|null{
 if(!code)return null;
 const table=SIGN_IN_REASONS[language];
 return Object.hasOwn(table,code)?table[code]!:table.unknown!;
}
