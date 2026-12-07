import React, { useState } from 'react';
import { Shield, Lock, Trash2, ArrowRight, Mail, Facebook, UserCheck, AlertCircle, Database, Eye } from 'lucide-react';

export const PrivacyPolicyPage: React.FC = () => {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');

  const contactEmail = 'xuongthit643@gmail.com';
  const effectiveDate = '27 أكتوبر 2026 / October 27, 2026';

  return (
    <div className="min-h-screen bg-[#0D0805] text-slate-100 py-8 px-4 sm:px-6 lg:px-8 font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Background Moroccan Ambient Glow */}
      <div className="fixed inset-0 pointer-events-none opacity-20 bg-[radial-gradient(circle_at_50%_0%,#d97706_0%,transparent_60%)]" />

      <div className="max-w-4xl mx-auto relative z-10">
        {/* Top Bar with Language Toggle & Back to Game */}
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
              href="/terms"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-slate-300 border border-stone-700 text-xs font-bold transition-colors"
            >
              <span>{lang === 'ar' ? 'شروط الخدمة' : 'Terms of Service'}</span>
            </a>

            <a
              href="/delete-my-data"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'حذف بياناتي الشخصية' : 'Delete My Data'}</span>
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
            <Shield className="w-8 h-8" />
            <span className="text-xs font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 px-3 py-1 rounded-full border border-amber-500/40">
              {lang === 'ar' ? 'وثيقة قانونية رسمية' : 'Official Legal Document'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-amber-400 font-display mt-2">
            {lang === 'ar' ? 'سياسة الخصوصية وحماية البيانات' : 'Privacy Policy & Data Protection'}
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
              <strong>{lang === 'ar' ? 'مسؤول حماية البيانات:' : 'Data Protection:'}</strong> {contactEmail}
            </span>
          </div>
        </div>

        {/* Main Content Sections */}
        {lang === 'ar' ? (
          <div className="space-y-6 text-sm text-slate-300 leading-relaxed" dir="rtl">
            {/* 1. مقدمة */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">1</span>
                مقدمة والتزامنا بالخصوصية
              </h2>
              <p>
                نحن في لعبة <strong>بارشيسي شمالي أونلاين (PARCHISI CHAMALI)</strong> نلتزم التزاماً صارماً باحترام خصوصيتك وحماية بياناتك الشخصية. توضح هذه الوثيقة بوضوح وشفافية طبيعة المعلومات التي نجمعها فعلياً، وكيفية استخدامها وتخزينها، وطرق حذفها بالكامل، وفقاً لسياسات منصة Meta (Facebook Platform Terms) وقوانين حماية المعطيات ذات الطابع الشخصي (القانون المغربي رقم 09-08 واللائحة العامة الأوروبية لحماية البيانات GDPR).
              </p>
            </section>

            {/* 2. ما هي البيانات التي نجمعها فعلياً؟ */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">2</span>
                البيانات التي نجمعها فعلياً (What We Collect)
              </h2>
              <p className="mb-4">
                نحن نتبع مبدأ <strong>الحد الأدنى لجمع البيانات (Data Minimization)</strong>؛ حيث لا نطلب أو نجمع سوى البيانات الأساسية الضرورية لتشغيل اللعبة متعددة اللاعبين:
              </p>

              <div className="space-y-4">
                {/* Facebook Login */}
                <div className="p-4 rounded-lg bg-blue-950/20 border border-blue-500/30">
                  <h3 className="font-bold text-blue-300 flex items-center gap-2 mb-2 text-sm">
                    <Facebook className="w-4 h-4 text-blue-400" />
                    أ. عند استخدام تسجيل الدخول بـ Facebook (Facebook Login):
                  </h3>
                  <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pr-2">
                    <li>
                      <strong>معرّف فيسبوك الرقمي (Facebook User ID):</strong> لربط حسابك وتمكينك من استرجاع ملفك عبر الأجهزة المختلفة.
                    </li>
                    <li>
                      <strong>الاسم الظاهر (Public Display Name):</strong> اسمك الأول أو الاسم المسجل لعرضه فوق بيادقك في طاولة اللعب وقائمة الأصدقاء.
                    </li>
                    <li>
                      <strong>الصورة الشخصية (Profile Picture URL):</strong> صورة حسابك لعرضها كرمز للاعب في الطاولة ولوحة النتائج.
                    </li>
                    <li>
                      <strong>البريد الإلكتروني (Email Address):</strong> (إذا وافقت عليه في نافذة التحقق) للتعرف على الحساب وإرسال تأكيدات حذف البيانات عند الطلب.
                    </li>
                  </ul>
                  <div className="mt-3 p-2.5 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 font-medium">
                    ⚠️ <strong>ما لا نجمعه نهائياً:</strong> نحن لا نطلب أو نصل أو نخزن أي كلمة سر، أو قائمة أصدقائك الخاصة، أو منشوراتك، أو صورك الشخصية الأخرى، أو رسائلك الخاصة، أو أي بيانات مالية أو مصرفية.
                  </div>
                </div>

                {/* Guest Play */}
                <div className="p-4 rounded-lg bg-stone-900/50 border border-amber-900/30">
                  <h3 className="font-bold text-amber-300 flex items-center gap-2 mb-2 text-sm">
                    <UserCheck className="w-4 h-4 text-amber-400" />
                    ب. في وضع اللعب كضيف بدون حساب (Guest Mode):
                  </h3>
                  <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pr-2">
                    <li>
                      <strong>معرّف جلسة عشوائي (Anonymous ID):</strong> معرّف مؤقت مثل <code className="text-amber-300">mp-1729...</code> يُنشأ محلياً في متصفحك لتمييز دورك في الجولة فقط.
                    </li>
                    <li>
                      <strong>الاسم والرمز التعبيري المختار:</strong> يُحفظ محلياً في متصفحك (<code className="text-amber-300">localStorage</code>) لراحتك عند العودة.
                    </li>
                  </ul>
                </div>

                {/* Gameplay & Chat */}
                <div className="p-4 rounded-lg bg-stone-900/50 border border-amber-900/30">
                  <h3 className="font-bold text-amber-300 flex items-center gap-2 mb-2 text-sm">
                    <Database className="w-4 h-4 text-amber-400" />
                    ج. بيانات الجولة والدردشة أثناء اللعب (Gameplay & Communications):
                  </h3>
                  <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pr-2">
                    <li>
                      <strong>تحركات البيادق ورميات النرد:</strong> لضمان النزاهة وحساب قواعد طنجة المغربية الرسمية.
                    </li>
                    <li>
                      <strong>الرسائل النصية والتفاعلات التعبيرية:</strong> مؤقتة داخل الغرفة فقط، ولا تُحفظ في أي أرشيف دائم بعد انتهاء الجولة.
                    </li>
                    <li>
                      <strong>الدردشة الصوتية المباشرة (Voice Chat):</strong> اتصال صوتي مباشر بين الأجهزة (P2P WebRTC) عبر المتصفح. لا نقوم بتسجيل أو تخزين أي صوت نهائياً على خوادمنا.
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            {/* 3. كيف نستخدم هذه البيانات؟ */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">3</span>
                كيف نستخدم بياناتك؟ (How We Use Information)
              </h2>
              <p className="mb-2">تُستخدم المعلومات حصرياً للأغراض التشغيلية التالية:</p>
              <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pr-2">
                <li>إدارة جلسات اللعب المتعدد ومزامنة حالة الطاولة بين المتنافسين.</li>
                <li>عرض اسمك وصورتك الرمزية لتمييز بيادقك ودورك في اللعبة.</li>
                <li>تمكين أصدقائك من إرسال دعوات الغرفة لك وقبولها مباشرة في اللعبة.</li>
                <li>تأكيد نزاهة اللعبة ومنع التلاعب عبر خادم اللعبة المعتمد.</li>
              </ul>
              <p className="mt-3 text-xs text-emerald-400 font-bold">
                ✓ نحن لا نبيع بياناتك لأي طرف ثالث، ولا نستخدمها في الإعلانات الموجهة أو التتبع التجاري إطلاقاً.
              </p>
            </section>

            {/* 4. التخزين والأمان */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">4</span>
                مكان التخزين، الأمان وفترة الاحتفاظ
              </h2>
              <div className="space-y-2 text-xs">
                <p>
                  <strong>التخزين المشفر:</strong> يتم تبادل رموز التحقق الخاصة بـ Facebook حصرياً على مستوى الخادم الموثق (Server-Side) عبر بروتوكول HTTPS المشفر، ولا يتم كشف مفتاح التطبيق السري للعميل أبداً.
                </p>
                <p>
                  <strong>ملفات تعريف الارتباط (Cookies):</strong> نستخدم ملف تعريف ارتباط مؤمن ومشفر بالخاصية (<code className="text-amber-300">HttpOnly; SameSite=None; Secure</code>) للحفاظ على تسجيل دخولك الآمن.
                </p>
                <p>
                  <strong>فترة الاحتفاظ:</strong> يتم الاحتفاظ بملف المستخدم طالما أن الحساب نشط. في حال عدم استخدام اللعبة أو عند طلب الحذف، يتم محو البيانات نهائياً من خوادمنا.
                </p>
              </div>
            </section>

            {/* 5. حذف البيانات وحقوقك */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#1E120A] border-2 border-rose-500/40">
              <h2 className="text-lg font-black text-rose-300 mb-3 flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-400" />
                5. حقوقك وحذف حسابك وبياناتك (Data Deletion)
              </h2>
              <p className="text-xs mb-3">
                لديك الحق الكامل في طلب حذف حسابك ومعلوماتك الشخصية نهائياً من اللعبة في أي وقت وبدون أي شروط. لقد وفرنا نظام حذف مباشر وشفاف:
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="/delete-my-data"
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-transform active:scale-95"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>الانتقال إلى صفحة حذف البيانات فوراً</span>
                </a>
                <span className="text-xs text-slate-400">أو مراسلتنا على: <strong className="text-amber-300">{contactEmail}</strong></span>
              </div>
            </section>

            {/* 6. معلومات الاتصال */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <Mail className="w-5 h-5 text-amber-400" />
                6. التواصل مع مسؤول حماية البيانات
              </h2>
              <p className="text-xs mb-2">
                إذا كان لديك أي استفسار أو طلب يتعلق بخصوصيتك أو بياناتك المسجلة، يمكنك مراسلتنا مباشرة:
              </p>
              <div className="p-3 rounded-lg bg-stone-900 border border-amber-900/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-slate-400">البريد الإلكتروني للدعم والخصوصية:</span>
                  <a href={`mailto:${contactEmail}`} className="block text-amber-400 font-bold hover:underline">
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
            {/* 1. Introduction */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">1</span>
                Introduction & Privacy Commitment
              </h2>
              <p>
                At <strong>PARCHISI CHAMALI Online</strong>, we are committed to protecting your personal data and respecting your privacy rights. This Privacy Policy details what information we actually collect, why we collect it, how it is secured, and how you can exercise your right to inspect or permanently delete your data in compliance with Meta Platform Terms and global data protection regulations (GDPR).
              </p>
            </section>

            {/* 2. What We Actually Collect */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">2</span>
                Information We Actually Collect
              </h2>
              <p className="mb-4">
                We practice strict <strong>Data Minimization</strong>. We collect only what is functionally necessary for online multiplayer gameplay:
              </p>

              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-blue-950/20 border border-blue-500/30">
                  <h3 className="font-bold text-blue-300 flex items-center gap-2 mb-2 text-sm">
                    <Facebook className="w-4 h-4 text-blue-400" />
                    A. When using Facebook Login:
                  </h3>
                  <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pl-2">
                    <li>
                      <strong>Facebook User ID:</strong> A stable unique identifier to maintain your game profile across sessions.
                    </li>
                    <li>
                      <strong>Public Display Name:</strong> Your first name or public moniker displayed above your pawns on the board and in friend lists.
                    </li>
                    <li>
                      <strong>Profile Picture URL:</strong> Used solely to render your player avatar during matches.
                    </li>
                    <li>
                      <strong>Email Address:</strong> (If granted during OAuth consent) for identity matching and to confirm data deletion requests.
                    </li>
                  </ul>
                  <div className="mt-3 p-2.5 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 font-medium">
                    ⚠️ <strong>What we NEVER collect:</strong> We do NOT access, request, or store passwords, personal friend lists, private messages, timeline feeds, device location/GPS, photos, or financial data.
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-stone-900/50 border border-amber-900/30">
                  <h3 className="font-bold text-amber-300 flex items-center gap-2 mb-2 text-sm">
                    <UserCheck className="w-4 h-4 text-amber-400" />
                    B. In Guest Mode (No Account):
                  </h3>
                  <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pl-2">
                    <li>
                      <strong>Anonymous Session ID:</strong> A temporary random ID (e.g. <code className="text-amber-300">mp-1729...</code>) kept in session storage to govern turns in active rooms.
                    </li>
                    <li>
                      <strong>Custom Nickname & Emoji:</strong> Stored locally in your browser (<code className="text-amber-300">localStorage</code>) for convenience.
                    </li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg bg-stone-900/50 border border-amber-900/30">
                  <h3 className="font-bold text-amber-300 flex items-center gap-2 mb-2 text-sm">
                    <Database className="w-4 h-4 text-amber-400" />
                    C. Gameplay & Real-time Communications:
                  </h3>
                  <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pl-2">
                    <li>
                      <strong>Pawn moves and dice rolls:</strong> Processed authoritatively by the game server to enforce authentic Tangier rules.
                    </li>
                    <li>
                      <strong>Chat messages & Emoji reactions:</strong> Ephemeral in-memory room data; wiped as soon as the match ends.
                    </li>
                    <li>
                      <strong>Peer-to-Peer Voice Chat:</strong> Streamed directly between players using browser WebRTC signaling. Audio is never recorded or stored on any server.
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            {/* 3. How Data Is Used */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">3</span>
                How We Use Information
              </h2>
              <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-300 pl-2">
                <li>To host and synchronize real-time multiplayer board matches.</li>
                <li>To display your chosen name and avatar to other seated players.</li>
                <li>To enable friends to send and accept game room invitations.</li>
                <li>To prevent cheats and enforce authoritative dice rolling and turn sequence.</li>
              </ul>
              <p className="mt-3 text-xs text-emerald-400 font-bold">
                ✓ We do not sell, rent, or trade your personal data with third-party advertisers or data brokers.
              </p>
            </section>

            {/* 4. Storage & Security */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <Lock className="w-5 h-5 text-amber-400" />
                4. Data Storage, Security & Retention
              </h2>
              <p className="text-xs mb-2">
                Authentication exchanges occur exclusively via server-side OAuth using HTTPS. The Facebook App Secret is never exposed to client-side code. Profile records are retained in encrypted storage (<code className="text-amber-300">.data/users.json</code>) until you initiate deletion.
              </p>
            </section>

            {/* 5. Data Deletion */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#1E120A] border-2 border-rose-500/40">
              <h2 className="text-lg font-black text-rose-300 mb-3 flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-400" />
                5. User Rights & Data Deletion
              </h2>
              <p className="text-xs mb-3">
                You have the absolute right to request permanent deletion of your account and personal records at any time. We provide an immediate self-service deletion tool and Facebook App Settings removal compliance:
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="/delete-my-data"
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-transform active:scale-95"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Go to Data Deletion Page</span>
                </a>
                <span className="text-xs text-slate-400">Or email us at: <strong className="text-amber-300">{contactEmail}</strong></span>
              </div>
            </section>

            {/* 6. Contact */}
            <section className="p-5 sm:p-6 rounded-xl bg-[#140D08] border border-amber-900/40">
              <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
                <Mail className="w-5 h-5 text-amber-400" />
                6. Contact & Support
              </h2>
              <p className="text-xs mb-2">
                For questions regarding this policy or your personal data, reach out directly to:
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
