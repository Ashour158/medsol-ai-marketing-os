export const emailWords={
 en:{
  email:"Email address",password:"Password",use:"Sign in with email",register:"Register or sign in with email",
  link:"Send a secure link",login:"Sign in with password",back:"Use an email link",help:"Use a link to sign in, accept an invitation or reset your password.",
  signup:"New here? Verify your email first, then name your company. If invited, use your company’s workspace link.",
  sent:"Check your inbox. If eligible, you’ll receive a private link valid for 15 minutes. Only the latest invitation or recovery link works.",
  error:"We couldn’t sign you in. Check your details or request a new link. If your company requires MFA, use SSO.",
  busy:"Too many attempts. Wait a few minutes before trying again.",offline:"Email access is unavailable. Try again later or use SSO.",
  name:"Company name",create:"Create my company",confirm:"Continue to workspace",change:"Set or reset password (optional, 15–256 characters)",
  note:"Only continue if you requested this email. Setting a password signs you out on other devices.",
  wait:"Please wait…",home:"Back to sign in",share:"Workspace sign-in link for invited colleagues",save:"Set password and sign out",
  fresh:"Sign in again with SSO before setting a password.",invalid:"This link is invalid. Request a new one."
 },
 ar:{
  email:"البريد الإلكتروني",password:"كلمة المرور",use:"الدخول بالبريد الإلكتروني",register:"التسجيل أو الدخول بالبريد الإلكتروني",
  link:"إرسال رابط آمن",login:"الدخول بكلمة المرور",back:"استخدام رابط البريد الإلكتروني",help:"استخدم الرابط للدخول أو قبول دعوة أو إعادة تعيين كلمة المرور.",
  signup:"هل أنت مستخدم جديد؟ أكّد بريدك الإلكتروني ثم أدخل اسم شركتك. إذا تلقيت دعوة فاستخدم رابط مساحة عمل شركتك.",
  sent:"تحقق من بريدك. إذا كنت مؤهلاً فستتلقى رابطاً خاصاً صالحاً لمدة ١٥ دقيقة. استخدم أحدث رابط للدعوة أو الاسترداد.",
  error:"تعذّر الدخول. راجع بياناتك أو اطلب رابطاً جديداً. إذا كانت شركتك تتطلب تحققاً متعدد العوامل فاستخدم الدخول الموحّد.",
  busy:"محاولات كثيرة. انتظر بضع دقائق ثم حاول مجدداً.",offline:"الدخول بالبريد غير متاح. حاول لاحقاً أو استخدم الدخول الموحّد.",
  name:"اسم الشركة",create:"إنشاء شركتي",confirm:"متابعة إلى مساحة العمل",change:"تعيين كلمة المرور أو تغييرها (اختياري، من ١٥ إلى ٢٥٦ حرفاً)",
  note:"تابع فقط إذا طلبت هذا البريد بنفسك. تعيين كلمة المرور ينهي جلساتك على الأجهزة الأخرى.",
  wait:"يرجى الانتظار…",home:"العودة إلى تسجيل الدخول",share:"رابط تسجيل الدخول لزملائك المدعوين",save:"تعيين كلمة المرور وتسجيل الخروج",
  fresh:"أعد تسجيل الدخول عبر المزوّد الموحّد قبل تعيين كلمة المرور.",invalid:"الرابط غير صالح. اطلب رابطاً جديداً."
 }
};
export function emailFragment(hash:string){
 const m=/^#(register|verify|workspace)=([\w-]{1,1800}\.[\w-]{43})$/.exec(hash);
 return m?{kind:m[1]!,value:m[2]!}:null;
}
