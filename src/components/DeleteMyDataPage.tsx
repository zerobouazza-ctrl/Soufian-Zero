import React, { useState, useEffect } from 'react';
import { Trash2, ShieldAlert, CheckCircle2, ArrowRight, Facebook, Mail, RefreshCw, KeyRound, AlertTriangle, FileText, ExternalLink } from 'lucide-react';

export const DeleteMyDataPage: React.FC = () => {
  const [lang, setLang] = useState<'ar' | 'en'>('ar');
  const [currentUser, setCurrentUser] = useState<{
    id?: string;
    facebookId?: string;
    name?: string;
    avatar?: string;
    isFacebookAuth?: boolean;
  } | null>(null);

  const [manualIdInput, setManualIdInput] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deletionResult, setDeletionResult] = useState<{
    success: boolean;
    confirmationCode: string;
    deletedCount: number;
    message: string;
    deletedAt: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Status check state
  const [statusCheckCode, setStatusCheckCode] = useState<string>('');
  const [statusCheckResult, setStatusCheckResult] = useState<{
    found: boolean;
    code?: string;
    status?: string;
    deletedAt?: string;
  } | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);

  const contactEmail = 'xuongthit643@gmail.com';

  useEffect(() => {
    // Check if user is logged in locally
    try {
      const fbAuth = localStorage.getItem('moroccan_parchisi_fb_auth') === 'true';
      const fbProf = localStorage.getItem('moroccan_parchisi_fb_profile');
      const pid = localStorage.getItem('moroccan_parchisi_player_id') || sessionStorage.getItem('moroccan_parchisi_player_id');
      const name = localStorage.getItem('moroccan_parchisi_name');
      const avatar = localStorage.getItem('moroccan_parchisi_avatar');

      if (fbProf) {
        const parsed = JSON.parse(fbProf);
        setCurrentUser({
          id: pid || undefined,
          facebookId: parsed.id || parsed.facebookId,
          name: parsed.name || name || 'لاعب فيسبوك',
          avatar: parsed.avatar || avatar || '👑',
          isFacebookAuth: true,
        });
      } else if (pid || name) {
        setCurrentUser({
          id: pid || undefined,
          name: name || 'لاعب',
          avatar: avatar || '👑',
          isFacebookAuth: fbAuth,
        });
      }
    } catch {
      // ignore parsing errors
    }

    // Check query params for code (e.g. from Facebook Data Deletion callback)
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('code') || params.get('confirmation_code');
    if (codeParam) {
      setStatusCheckCode(codeParam);
      checkCodeStatus(codeParam);
    }
  }, []);

  const executeDeletion = async (targetPlayerId?: string, targetFacebookId?: string) => {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const resp = await fetch('/api/user/delete-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: targetPlayerId || currentUser?.id || (manualIdInput.startsWith('mp-') ? manualIdInput : undefined),
          facebookId: targetFacebookId || currentUser?.facebookId || (!manualIdInput.startsWith('mp-') && manualIdInput ? manualIdInput : undefined),
          email: manualIdInput.includes('@') ? manualIdInput : undefined,
        }),
      });

      const data = await resp.json();
      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'فشل إتمام طلب الحذف');
      }

      setDeletionResult({
        success: true,
        confirmationCode: data.confirmationCode,
        deletedCount: data.deletedProfilesCount || 1,
        message: data.message || 'تم حذف الحساب والبيانات الشخصية بنجاح.',
        deletedAt: new Date().toLocaleString(),
      });

      // Clear local storage and session
      try {
        localStorage.removeItem('moroccan_parchisi_fb_auth');
        localStorage.removeItem('moroccan_parchisi_fb_profile');
        localStorage.removeItem('moroccan_parchisi_name');
        localStorage.removeItem('moroccan_parchisi_avatar');
        localStorage.removeItem('moroccan_parchisi_player_id');
        sessionStorage.removeItem('moroccan_parchisi_player_id');
        sessionStorage.removeItem('moroccan_parchisi_room');
      } catch {
        // ignore storage errors
      }

      setCurrentUser(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء معالجة طلب الحذف';
      setErrorMessage(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const checkCodeStatus = async (codeToCheck: string) => {
    if (!codeToCheck.trim()) return;
    setIsCheckingStatus(true);
    try {
      const resp = await fetch(`/api/user/delete-status/${encodeURIComponent(codeToCheck.trim())}`);
      const data = await resp.json();
      setStatusCheckResult(data);
    } catch {
      setStatusCheckResult({ found: false });
    } finally {
      setIsCheckingStatus(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0805] text-slate-100 py-8 px-4 sm:px-6 lg:px-8 font-sans selection:bg-rose-500 selection:text-white">
      {/* Background Glow */}
      <div className="fixed inset-0 pointer-events-none opacity-20 bg-[radial-gradient(circle_at_50%_0%,#ef4444_0%,transparent_60%)]" />

      <div className="max-w-3xl mx-auto relative z-10">
        {/* Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-amber-900/60">
          <a
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold text-sm transition-all shadow active:scale-95"
          >
            <ArrowRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
            <span>{lang === 'ar' ? 'العودة إلى اللعبة' : 'Back to Game Table'}</span>
          </a>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/terms"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-slate-300 border border-stone-700 text-xs font-bold transition-colors"
            >
              <span>{lang === 'ar' ? 'شروط الخدمة' : 'Terms of Service'}</span>
            </a>

            <a
              href="/privacy-policy"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-slate-300 border border-stone-700 text-xs font-bold transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}</span>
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
        <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-b from-[#20100A] to-[#140D08] border-2 border-rose-600/60 shadow-2xl mb-8">
          <div className="flex items-center gap-3 text-rose-400 mb-2">
            <Trash2 className="w-8 h-8" />
            <span className="text-xs font-black uppercase tracking-wider bg-rose-500/20 text-rose-300 px-3 py-1 rounded-full border border-rose-500/40">
              {lang === 'ar' ? 'حذف الحساب والبيانات الشخصية' : 'User Data Deletion Request'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-white font-display mt-2">
            {lang === 'ar' ? 'طلب حذف البيانات والحساب الشخصي' : 'Delete My Account & Personal Data'}
          </h1>
          <p className="text-sm text-slate-300 mt-2">
            {lang === 'ar'
              ? 'تعليمات واضحة وبوابة مباشرة لحذف حسابك وبيانات فيسبوك المرتبطة بلعبة البارشيسي المغربي نهائياً.'
              : 'Clear instructions and self-service portal to permanently remove your account and Facebook data from Moroccan Parchisi.'}
          </p>
        </div>

        {/* Deletion Success Banner */}
        {deletionResult && (
          <div className="p-6 rounded-2xl bg-emerald-950/40 border-2 border-emerald-500 text-emerald-200 mb-8 animate-in fade-in">
            <div className="flex items-center gap-3 mb-2">
              <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
              <h3 className="text-lg font-black text-white">
                {lang === 'ar' ? 'تم تنفيذ طلب الحذف بنجاح!' : 'Data Deletion Completed Successfully!'}
              </h3>
            </div>
            <p className="text-xs text-emerald-300/90 mb-4">
              {lang === 'ar'
                ? 'تم مسح ملفك الشخصي وكافة بيانات فيسبوك وجلسات اللعب المحفوظة من خوادمنا بشكل نهائي، وتم مسح ملفات تعريف الارتباط من متصفحك.'
                : 'Your profile, Facebook identifiers, and session data have been permanently erased from our servers and your browser cookies cleared.'}
            </p>
            <div className="p-4 rounded-xl bg-black/50 border border-emerald-500/40 font-mono text-xs space-y-1">
              <div>
                <span className="text-slate-400">{lang === 'ar' ? 'رمز تأكيد الحذف (Confirmation Code):' : 'Confirmation Code:'}</span>{' '}
                <strong className="text-emerald-400 text-sm">{deletionResult.confirmationCode}</strong>
              </div>
              <div>
                <span className="text-slate-400">{lang === 'ar' ? 'تاريخ التنفيذ:' : 'Executed At:'}</span>{' '}
                <span className="text-slate-200">{deletionResult.deletedAt}</span>
              </div>
              <div>
                <span className="text-slate-400">{lang === 'ar' ? 'الحالة:' : 'Status:'}</span>{' '}
                <span className="text-emerald-400 font-bold">{lang === 'ar' ? 'تم الحذف نهائياً (PURGED)' : 'PURGED & CLEARED'}</span>
              </div>
            </div>
            <div className="mt-4">
              <a
                href="/"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs hover:bg-emerald-400 transition-transform active:scale-95"
              >
                <span>{lang === 'ar' ? 'بدء جلسة جديدة نظيفة' : 'Start Fresh Session'}</span>
              </a>
            </div>
          </div>
        )}

        {/* Error Banner */}
        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500 text-rose-200 text-xs flex items-center gap-3 mb-6">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="space-y-8 text-sm" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          {/* Section 1: Interactive One-Click Deletion */}
          <section className="p-6 rounded-2xl bg-[#140D08] border border-amber-900/50">
            <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-rose-500/20 text-rose-400 text-xs flex items-center justify-center font-bold">1</span>
              {lang === 'ar' ? 'الطريقة المباشرة: الحذف الفوري بنقرة واحدة (Self-Service)' : 'Method 1: Instant Self-Service Deletion'}
            </h2>
            <p className="text-xs text-slate-300 mb-4">
              {lang === 'ar'
                ? 'إذا كنت مسجلاً حالياً في هذا المتصفح، يمكنك مسح حسابك فوراً بضغطة زر دون انتظار.'
                : 'If you are currently logged in on this browser, you can permanently erase your account right now.'}
            </p>

            {currentUser ? (
              <div className="p-4 rounded-xl bg-stone-900/80 border border-rose-500/40 mb-4">
                <div className="flex items-center gap-3 mb-3">
                  {currentUser.avatar?.startsWith('http') ? (
                    <img src={currentUser.avatar} alt="" className="w-12 h-12 rounded-full border border-amber-400 object-cover" />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-stone-800 border border-amber-400 flex items-center justify-center text-xl">
                      {currentUser.avatar || '👑'}
                    </div>
                  )}
                  <div>
                    <h4 className="font-black text-white text-base">{currentUser.name}</h4>
                    <p className="text-xs text-slate-400 font-mono">
                      {currentUser.facebookId ? `Facebook ID: ${currentUser.facebookId}` : `Player ID: ${currentUser.id}`}
                    </p>
                    {currentUser.isFacebookAuth && (
                      <span className="inline-block mt-1 text-[10px] bg-blue-900/40 text-blue-300 border border-blue-500/30 px-2 py-0.5 rounded">
                        Facebook Connected
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => executeDeletion()}
                  className="w-full py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-98 cursor-pointer disabled:opacity-50"
                >
                  {isDeleting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  <span>
                    {lang === 'ar' ? 'احذف حسابي وبياناتي الشخصية نهائياً' : 'Permanently Delete My Account & Data'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-stone-900/50 border border-stone-800 mb-4">
                <p className="text-xs text-slate-400 mb-3">
                  {lang === 'ar'
                    ? 'لم يتم العثور على جلسة مسجلة في هذا المتصفح. إذا كنت تريد حذف حساب أنشأته سابقاً، أدخل معرّف فيسبوك أو معرّف اللاعب أو بريدك الإلكتروني أدناه:'
                    : 'No active session was detected in this browser. Enter your Facebook User ID, Player ID, or email address below to initiate deletion:'}
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={manualIdInput}
                    onChange={(e) => setManualIdInput(e.target.value)}
                    placeholder={lang === 'ar' ? 'معرّف فيسبوك أو البريد الإلكتروني...' : 'Facebook ID, Player ID, or Email...'}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-black border border-stone-700 text-white text-xs font-mono focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="button"
                    disabled={isDeleting || !manualIdInput.trim()}
                    onClick={() => executeDeletion()}
                    className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 transition-transform active:scale-95 cursor-pointer"
                  >
                    {isDeleting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    <span>{lang === 'ar' ? 'تنفيذ الحذف' : 'Delete Data'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="text-[11px] text-slate-400 space-y-1">
              <p><strong>{lang === 'ar' ? 'ماذا يتم مسحه فعلياً؟' : 'What is purged?'}</strong></p>
              <ul className="list-disc list-inside space-y-0.5 pr-2 pl-2">
                <li>{lang === 'ar' ? 'معرّف فيسبوك والصورة الشخصية والاسم والبريد الإلكتروني من قاعدة البيانات.' : 'Facebook ID, profile photo, display name, and email from our database.'}</li>
                <li>{lang === 'ar' ? 'سجل الغرف والإحصائيات والنتائج السابقة.' : 'Match statistics, historical logs, and room memberships.'}</li>
                <li>{lang === 'ar' ? 'ملفات تعريف الارتباط (Cookies) وبيانات التخزين المحلي في المتصفح.' : 'Authentication cookies and browser local storage entries.'}</li>
              </ul>
            </div>
          </section>

          {/* Section 2: Facebook Platform Official Instructions */}
          <section className="p-6 rounded-2xl bg-[#140D08] border border-amber-900/50">
            <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 text-xs flex items-center justify-center font-bold">2</span>
              {lang === 'ar' ? 'الطريقة الثانية: إزالة التطبيق عبر إعدادات فيسبوك (Facebook Settings)' : 'Method 2: Remove App via Facebook Settings'}
            </h2>
            <p className="text-xs text-slate-300 mb-3">
              {lang === 'ar'
                ? 'وفقاً لتعليمات منصة Meta الرسمية، يمكنك سحب صلاحيات التطبيق وطلب مسح بياناتك مباشرة من خلال حسابك في Facebook:'
                : 'In accordance with Meta Platform Guidelines, you can revoke permissions and trigger automatic data deletion directly via Facebook:'}
            </p>

            <ol className="list-decimal list-inside space-y-2 text-xs text-slate-300 pr-2 pl-2 bg-stone-900/40 p-4 rounded-xl border border-stone-800">
              <li>
                <strong>{lang === 'ar' ? 'افتح حسابك في فيسبوك:' : 'Open Facebook:'}</strong>{' '}
                {lang === 'ar' ? 'انتقل إلى (الإعدادات والخصوصية > الإعدادات).' : 'Navigate to Settings & Privacy > Settings.'}
              </li>
              <li>
                <strong>{lang === 'ar' ? 'التطبيقات ومواقع الويب:' : 'Apps and Websites:'}</strong>{' '}
                {lang === 'ar' ? 'في القائمة الجانبية (الأذونات)، اختر "التطبيقات ومواقع الويب" (Apps and Websites).' : 'Under Permissions, click on "Apps and Websites".'}
              </li>
              <li>
                <strong>{lang === 'ar' ? 'ابحث عن اللعبة:' : 'Locate Moroccan Parchisi:'}</strong>{' '}
                {lang === 'ar' ? 'ابحث عن "البارشيسي المغربي / Moroccan Parchisi" واضغط على زر "إزالة" (Remove).' : 'Find "Moroccan Parchisi" and click the "Remove" button.'}
              </li>
              <li>
                <strong>{lang === 'ar' ? 'تأكيد الحذف التلقائي:' : 'Confirm Automatic Deletion:'}</strong>{' '}
                {lang === 'ar'
                  ? 'قم بتأكيد إزالة التطبيق. يمكنك أيضاً الضغط على "عرض التطبيقات المزالة" ثم الضغط على اللعبة واختيار "إرسال طلب" (Send Request) لطلب حذف البيانات تلقائياً عبر واجهة برمجة التطبيقات.'
                  : 'Confirm app removal. You may also click "View Removed Apps", select the game, and click "Send Request" to trigger our automated callback.'}
              </li>
            </ol>
          </section>

          {/* Section 3: Manual Email Request */}
          <section className="p-6 rounded-2xl bg-[#140D08] border border-amber-900/50">
            <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 text-xs flex items-center justify-center font-bold">3</span>
              {lang === 'ar' ? 'الطريقة الثالثة: الطلب عبر البريد الإلكتروني (Email Request)' : 'Method 3: Direct Email Request'}
            </h2>
            <p className="text-xs text-slate-300 mb-3">
              {lang === 'ar'
                ? 'إذا واجهت أي صعوبة، يمكنك مراسلتنا مباشرة من بريدك الإلكتروني لطلب المسح اليدوي:'
                : 'If you encounter any difficulty, send a manual deletion request to our support email:'}
            </p>

            <div className="p-4 rounded-xl bg-stone-900 border border-amber-900/40 space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-slate-400">{lang === 'ar' ? 'البريد الإلكتروني المخصص:' : 'Designated Email:'}</span>{' '}
                <a href={`mailto:${contactEmail}`} className="text-amber-400 font-bold hover:underline">
                  {contactEmail}
                </a>
              </div>
              <p className="text-slate-400">
                <strong>{lang === 'ar' ? 'عنوان الرسالة المقترح:' : 'Suggested Subject:'}</strong>{' '}
                <code className="text-amber-300 bg-stone-950 px-2 py-0.5 rounded">Data Deletion Request - Moroccan Parchisi</code>
              </p>
              <p className="text-slate-400">
                <strong>{lang === 'ar' ? 'المعلومات المطلوبة:' : 'Information to include:'}</strong>{' '}
                {lang === 'ar' ? 'اسمك المسجل في فيسبوك أو معرّف المستخدم الخاص بك.' : 'Your registered Facebook name or User ID.'}
              </p>
              <p className="text-emerald-400 text-[11px] font-bold">
                ✓ {lang === 'ar' ? 'تتم معالجة كافة الطلبات الواردة خلال أقل من 48 ساعة مع إشعار رسمي بالتأكيد.' : 'All requests are fulfilled within 48 hours with confirmation notice.'}
              </p>
            </div>
          </section>

          {/* Section 4: Verify Deletion Status */}
          <section className="p-6 rounded-2xl bg-[#140D08] border border-amber-900/50">
            <h2 className="text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-amber-400" />
              {lang === 'ar' ? 'التحقق من حالة طلب الحذف (Verification Status)' : 'Verify Deletion Request Status'}
            </h2>
            <p className="text-xs text-slate-300 mb-3">
              {lang === 'ar'
                ? 'إذا تلقيت رمز تأكيد من فيسبوك أو من خادمنا، يمكنك التحقق من حالة التنفيذ هنا:'
                : 'If you received a confirmation code from Facebook or our system, check execution status below:'}
            </p>

            <div className="flex flex-col sm:flex-row gap-2 mb-3">
              <input
                type="text"
                value={statusCheckCode}
                onChange={(e) => setStatusCheckCode(e.target.value)}
                placeholder="DEL-..."
                className="flex-1 px-4 py-2 rounded-xl bg-black border border-stone-700 text-white text-xs font-mono focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                disabled={isCheckingStatus || !statusCheckCode.trim()}
                onClick={() => checkCodeStatus(statusCheckCode)}
                className="py-2 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-transform active:scale-95 cursor-pointer"
              >
                {isCheckingStatus ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}
                <span>{lang === 'ar' ? 'فحص الحالة' : 'Check Status'}</span>
              </button>
            </div>

            {statusCheckResult && (
              <div className="p-3 rounded-lg bg-stone-900 border border-stone-700 text-xs">
                {statusCheckResult.found ? (
                  <div className="text-emerald-400 font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {lang === 'ar'
                        ? `تم تأكيد الحذف بنجاح للرمز ${statusCheckResult.code} (${statusCheckResult.deletedAt || 'مكتمل'})`
                        : `Deletion verified for ${statusCheckResult.code} (${statusCheckResult.deletedAt || 'completed'})`}
                    </span>
                  </div>
                ) : (
                  <span className="text-amber-400">
                    {lang === 'ar'
                      ? 'الرمز قيد المعالجة أو لم يتم العثور عليه. تواصل مع الدعم إذا كنت بحاجة للمساعدة.'
                      : 'Code pending or not found. Contact support if you need further assistance.'}
                  </span>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="mt-12 pt-6 border-t border-amber-900/40 text-center text-xs text-slate-500">
          <p>© 2026 PARCHISI CHAMALI Online. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
};
