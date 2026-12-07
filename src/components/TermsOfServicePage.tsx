import React, { useState } from 'react';
import { ScrollText, ArrowRight, Shield, Users, AlertTriangle, Trash2, Mail, CheckCircle2, Lock, Flame } from 'lucide-react';

export const TermsOfServicePage: React.FC = () => {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');

  const contactEmail = 'xuongthit643@gmail.com';
  const effectiveDate = '27 أكتوبر 2026 / October 27, 2026';

  return (
    <div className="min-h-screen bg-[#0D0805] text-slate-100 py-8 px-4 sm:px-6 lg:px-8 font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Background Moroccan Ambient Glow */}
      <div className="fixed inset-0 pointer-events-none opacity-20 bg-[radial-gradient(circle_at_50%_0%,#d97706_0%,transparent_60%)]" />

      <div className="max-w-4xl mx-auto relative z-10">
        {/* Top Bar with Language Toggle & Navigation Links */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-amber-900/60">
          <a
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold text-sm transition-all shadow hover:shadow-amber-500/10 active:scale-95"
          >
            <ArrowRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
            <span>{lang === 'ar' ? 'العودة إلى طاولة البارشيسي' : 'Back to Game Table'}</span>
          </a>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/privacy-policy"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-slate-300 border border-stone-700 text-xs font-bold transition-colors"
            >
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              <span>{lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}</span>
            </a>

            <a
              href="/delete-my-data"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'حذف بياناتي' : 'Delete Data'}</span>
            </a>

            <div className="flex items-center bg-stone-900 border border-amber-900/50 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLang('ar')}
                className={`px-3 py-1 rounded-md font-bold transition-all ${
                  lang === 'ar' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                العربية 🇲🇦
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1 rounded-md font-bold transition-all ${
                  lang === 'en' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                English 🇬🇧
              </button>
            </div>
          </div>
        </div>

        {/* Header Hero Card */}
        <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-b from-[#1E120A] to-[#140D08] border-2 border-amber-600/50 shadow-2xl mb-8">
          <div className="flex items-center gap-3 text-amber-400 mb-2">
            <ScrollText className="w-8 h-8" />
            <span className="text-xs font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 px-3 py-1 rounded-full border border-amber-500/40">
              {lang === 'ar' ? 'شروط الاستخدام الرسمية' : 'Official Terms of Service'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-amber-400 font-display mt-2">
            {lang === 'ar' ? 'شروط وأحكام الخدمة (Terms of Service)' : 'Terms of Service'}
          </h1>
          <p className="text-sm text-amber-200/70 mt-1">
            {lang === 'ar'
              ? 'بارشيسي شمالي أونلاين (PARCHISI CHAMALI Online)'
              : 'PARCHISI CHAMALI Online Web Game'}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-400 pt-4 border-t border-amber-900/40">
            <span>
              <strong>{lang === 'ar' ? 'تاريخ السريان:' : 'Effective Date:'}</strong> {effectiveDate}
            </span>
            <span>•</span>
            <span>
              <strong>{lang === 'ar' ? 'الدعم والاستفسارات:' : 'Support Email:'}</strong> {contactEmail}
            </span>
          </div>
        </div>

        {/* Main Content Sections */}
        {lang === 'ar' ? (
          <div className="space-y-6 text-sm text-slate-300 leading-relaxed" dir="rtl">
            {/* 1. مقدمة وقبول الشروط */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">1</span>
                مقدمة وقبول الشروط (Acceptance of Terms)
              </h2>
              <p>
                مرحباً بك في <strong>بارشيسي شمالي أونلاين (PARCHISI CHAMALI)</strong>. بدخولك إلى الموقع أو استخدام أي من ميزات اللعبة (سواء كلاعب ضيف أو عبر ربط حساب فيسبوك)، فإنك توافق على الالتزام الكامل بشروط الخدمة هذه وبـ <a href="/privacy-policy" className="text-amber-400 underline hover:text-amber-300">سياسة الخصوصية</a> الخاصة بنا. إذا كنت لا توافق على هذه الشروط، يرجى التوقف عن استخدام الخدمة.
              </p>
            </section>

            {/* 2. الوصول كضيف وحسابات فيسبوك */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">2</span>
                الوصول كضيف وحسابات اللاعبين (Guest Access & Accounts)
              </h2>
              <div className="space-y-2 text-xs">
                <p>
                  <strong>اللعب الفوري كضيف (Guest Mode):</strong> تتيح اللعبة اللعب الفوري المجاني دون الحاجة لإنشاء حساب أو تقديم أي بيانات شخصية، حيث يُخصص لك معرّف مؤقت محلي في متصفحك.
                </p>
                <p>
                  <strong>ربط حساب فيسبوك (Facebook Login):</strong> يمكنك اختيارياً ربط حساب فيسبوك لتسهيل دعوة الأصدقاء وحفظ اسمك وصورتك الرمزية عبر الجلسات. أنت مسؤول عن الحفاظ على أمان جهازك وحسابك.
                </p>
                <p>
                  <strong>السن المسموح:</strong> اللعبة موجهة لجميع الأعمار للأغراض الترفيهية والتراثية المغربية، ولا تتطلب أي معاملات مالية حقيقية.
                </p>
              </div>
            </section>

            {/* 3. قواعد اللعب النظيف ونزاهة الجولات */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">3</span>
                قواعد اللعب النظيف ونزاهة النرد (Fair Gameplay & Anti-Cheat)
              </h2>
              <p className="mb-2">
                تعتمد اللعبة على القواعد المغربية الأصيلة لمنطقة طنجة (قواعد الستطويلة 12 خطوة، الخروج برقم 5، كولان الأسر +20 خطوة، وعقوبات عدم احترام القواعد):
              </p>
              <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pr-2">
                <li>
                  <strong>نرد الخادم المعتمد (Authoritative Dice):</strong> تُولد رميات النرد وحركات البيادق حصرياً على خادم اللعبة بشكل عشوائي ونزيه لمنع أي تلاعب أو غش.
                </li>
                <li>
                  <strong>حظر البرمجيات الآلية (No Bots or Exploits):</strong> يُحظر تماماً استخدام برامج الروبوت التلقائية (Bots) أو تعديل حزم الشبكة (Packet Modification) للتأثير على نتيجة النرد أو حركة البيادق.
                </li>
                <li>
                  <strong>منع التعطيل المتعمد (No Intentional Stalling):</strong> تحتوي اللعبة على عداد تنازلي لكل دور لضمان سلاسة المباراة ومنع إضاعة الوقت عمداً على الخصوم.
                </li>
              </ul>
            </section>

            {/* 4. شروط الاستخدام المقبول والسلوك */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">4</span>
                الاستخدام المقبول وميثاق المجتمع (Acceptable Use & Conduct)
              </h2>
              <p className="mb-2 text-xs">
                حرصاً على بيئة ترفيهية أخوية تعكس التراث المغربي، يلتزم كل لاعب بما يلي:
              </p>
              <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pr-2">
                <li>عدم استخدام أسماء مستعارة مسيئة أو بذيئة أو تتضمن تشهيراً أو كراهية.</li>
                <li>استخدام ميزة الدردشة النصية والتفاعلات التعبيرية بالاحترام المتبادل وتجنب الإساءة أو إزعاج المتنافسين.</li>
                <li>الدردشة الصوتية المباشرة (Voice Chat) مخصصة للتواصل الودي أثناء اللعب، ويحق لأي لاعب كتم الصوت أو مغادرة الغرفة في أي وقت.</li>
                <li>عدم انتحال شخصية لاعبين آخرين أو الإساءة لرموز اللعبة.</li>
              </ul>
            </section>

            {/* 5. اللعب المتعدد أونلاين والغرف */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                5. اللعب الجماعي أونلاين وغرف الطاولات (Multiplayer Rooms)
              </h2>
              <div className="space-y-2 text-xs">
                <p>
                  <strong>رموز الطاولات وروابط الدعوة:</strong> يتم إنشاء غرف اللعب بواسطة مضيف الطاولة ومشاركتها مع الأصدقاء برمز من 6 أحرف أو عبر روابط مباشرة.
                </p>
                <p>
                  <strong>الجلسات المؤقتة:</strong> غرف اللعب مؤقتة ولا تُحفظ كأرشيف دائم؛ وعند مغادرة جميع اللاعبين أو انتهاء المباراة تُغلق الغرفة تلقائياً وتُحرر الموارد.
                </p>
              </div>
            </section>

            {/* 6. توفر الخدمة وإخلاء المسؤولية */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                6. توفر الخدمة وإخلاء المسؤولية (Availability & Disclaimer)
              </h2>
              <div className="space-y-2 text-xs">
                <p>
                  <strong>طبيعة الخدمة الترفيهية:</strong> تُقدم اللعبة "كما هي" (As-Is) لأغراض التسلية والترفيه المجاني. لا تتضمن اللعبة أي شكل من أشكال المراهنات المالية أو القمار، وأي نقاط أو مكافآت داخل اللعبة هي عناصر افتراضية بحتة لا قيمة نقدية لها.
                </p>
                <p>
                  <strong>الصيانة والتحديثات:</strong> نبذل قصارى جهدنا لضمان استقرار الخادم وسرعة الاتصال، ومع ذلك قد تخضع الخدمة لفترات صيانة دورية أو انقطاعات عارضة دون إشعار مسبق.
                </p>
              </div>
            </section>

            {/* 7. إنهاء الحساب وحذف البيانات */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#1E120A] border-2 border-rose-500/40">
              <h2 className="text-lg font-black text-rose-300 mb-3 flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-400" />
                7. إنهاء الحساب وحذف البيانات (Account & Data Deletion)
              </h2>
              <p className="text-xs mb-3">
                يحق لأي لاعب التوقف عن استخدام اللعبة ومسح كافة بياناته الشخصية وبيانات فيسبوك المسجلة نهائياً في أي وقت بضغطة زر واحدة عبر بوابتنا المباشرة لحذف البيانات:
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="/delete-my-data"
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-transform active:scale-95"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>صفحة حذف البيانات فوراً (/delete-my-data)</span>
                </a>
                <span className="text-xs text-slate-400">
                  كما يحق لإدارة اللعبة حظر أي مستخدم يكرر انتهاك قواعد النزاهة أو السلوك المقبول.
                </span>
              </div>
            </section>

            {/* 8. تعديل الشروط والتواصل */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <Mail className="w-5 h-5 text-amber-400" />
                8. التعديلات والتواصل (Modifications & Contact)
              </h2>
              <p className="text-xs mb-3">
                قد نقوم بتحديث شروط الخدمة هذه من حين لآخر لتواكب التحسينات التقنية. يسري أي تعديل بمجرد نشره على هذه الصفحة. لأي استفسارات أو ملاحظات:
              </p>
              <div className="p-3 rounded-lg bg-stone-900 border border-amber-900/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-slate-400">البريد الإلكتروني المباشر:</span>{' '}
                  <a href={`mailto:${contactEmail}`} className="text-amber-400 font-bold hover:underline">
                    {contactEmail}
                  </a>
                </div>
                <span className="text-[11px] text-slate-400 bg-stone-800 px-2.5 py-1 rounded-md">
                  الرد خلال أقل من 48 ساعة
                </span>
              </div>
            </section>
          </div>
        ) : (
          <div className="space-y-6 text-sm text-slate-300 leading-relaxed" dir="ltr">
            {/* 1. Acceptance of Terms */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">1</span>
                Acceptance of Terms
              </h2>
              <p>
                Welcome to <strong>PARCHISI CHAMALI Online</strong>. By accessing this web application or participating in matches (as a guest or via Facebook Login), you agree to be bound by these Terms of Service and our <a href="/privacy-policy" className="text-amber-400 underline hover:text-amber-300">Privacy Policy</a>. If you do not agree, please do not use the service.
              </p>
            </section>

            {/* 2. Guest Access & Accounts */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">2</span>
                Guest Access & Facebook Accounts
              </h2>
              <div className="space-y-2 text-xs">
                <p>
                  <strong>Instant Guest Access:</strong> You may play free matches without registration. A random temporary session identifier is generated in your browser for the duration of your game.
                </p>
                <p>
                  <strong>Facebook Login:</strong> You may optionally connect your Facebook profile to enable friend invites and synchronize your display name and avatar across devices.
                </p>
                <p>
                  <strong>Eligibility:</strong> The game is open to players of all ages for casual entertainment and celebration of authentic Moroccan board game heritage.
                </p>
              </div>
            </section>

            {/* 3. Fair Gameplay & Anti-Cheat */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">3</span>
                Fair Gameplay & Anti-Cheat Integrity
              </h2>
              <p className="mb-2">
                The game faithfully implements traditional Moroccan Tangier Parchisi rules (long-six 12 steps, 5 opening, capture +20 steps bonus, and rule penalty enforcement):
              </p>
              <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pl-2">
                <li>
                  <strong>Authoritative Server Engine:</strong> All dice rolls and valid moves are validated authoritatively on the server to prevent cheating or arbitrary client manipulation.
                </li>
                <li>
                  <strong>Prohibition of Exploits:</strong> Use of automated scripts, bot engines, packet injection, or client alteration is strictly prohibited.
                </li>
                <li>
                  <strong>Turn Timer & Stalling:</strong> A turn countdown timer prevents intentional delays and guarantees a smooth gameplay experience for all table participants.
                </li>
              </ul>
            </section>

            {/* 4. Acceptable Use & Conduct */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">4</span>
                Acceptable Use & Community Conduct
              </h2>
              <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pl-2">
                <li>Players must choose respectful nicknames and refrain from vulgarity, harassment, or hate speech.</li>
                <li>In-game text messaging and emoji reactions must be used respectfully.</li>
                <li>Real-time peer-to-peer voice chat is provided for friendly social banter; players have the full ability to mute participants or exit the room at will.</li>
                <li>Impersonation of developers or other players is prohibited.</li>
              </ul>
            </section>

            {/* 5. Multiplayer Rooms */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                5. Multiplayer Rooms & Invitations
              </h2>
              <p className="text-xs">
                Game tables are created with unique 6-character room codes and can be shared via direct link or WhatsApp. Room state is transient; when all players disconnect or a match concludes, the room session is automatically cleaned up.
              </p>
            </section>

            {/* 6. Availability & Disclaimer */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                6. Service Availability & Disclaimer
              </h2>
              <div className="space-y-2 text-xs">
                <p>
                  <strong>Entertainment Only:</strong> This service is provided on an "as-is" and "as-available" basis for free social entertainment. It does NOT offer real-money gambling or wagering. In-game badges, points, or virtual tokens have zero monetary value.
                </p>
                <p>
                  <strong>Maintenance:</strong> We strive to maintain continuous uptime, but brief maintenance windows or service updates may occur without prior notice.
                </p>
              </div>
            </section>

            {/* 7. Account & Data Deletion */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#1E120A] border-2 border-rose-500/40">
              <h2 className="text-lg font-black text-rose-300 mb-3 flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-400" />
                7. Account Termination & Data Deletion
              </h2>
              <p className="text-xs mb-3">
                You retain complete control over your personal data. You may permanently delete your account, session records, and Facebook data at any time via our self-service portal:
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="/delete-my-data"
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-transform active:scale-95"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Go to Data Deletion Page (/delete-my-data)</span>
                </a>
              </div>
            </section>

            {/* 8. Modifications & Contact */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <Mail className="w-5 h-5 text-amber-400" />
                8. Modifications & Contact
              </h2>
              <p className="text-xs mb-3">
                We may revise these Terms of Service periodically to reflect application enhancements. Continued use indicates acceptance of revised terms. For questions, contact:
              </p>
              <div className="p-3 rounded-lg bg-stone-900 border border-amber-900/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-slate-400">Support Email:</span>{' '}
                  <a href={`mailto:${contactEmail}`} className="text-amber-400 font-bold hover:underline">
                    {contactEmail}
                  </a>
                </div>
                <span className="text-[11px] text-slate-400 bg-stone-800 px-2.5 py-1 rounded-md">
                  Response within 48 hours
                </span>
              </div>
            </section>
          </div>
        )}

        {/* Footer */}
        <div className="mt-12 pt-6 border-t border-amber-900/40 text-center text-xs text-slate-500">
          <p>© 2026 PARCHISI CHAMALI Online. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
};
