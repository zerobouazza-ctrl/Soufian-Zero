import React, { useState } from 'react';
import {
  X,
  Trophy,
  Award,
  Gift,
  Crown,
  Sparkles,
  Check,
  Star,
  Flame,
  LogOut,
  AlertCircle,
  Upload,
  Camera,
  RotateCcw,
  Medal,
} from 'lucide-react';
import {
  FinishingPlacement,
  COLOR_CONFIG,
  MatchTimeScoreBreakdown,
  StakeSettlementSummary,
} from '../shared/parchisiEngine';
import { BRAND_LOGO_EMBLEM } from './StartupIntroFlow';

interface ModalBaseProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'darija' | 'msa';
}

/**
 * 1. Leaderboard Modal (الترتيب - تصنيف أبطال البرشي)
 */
export const LeaderboardModal: React.FC<ModalBaseProps> = ({ isOpen, onClose, lang }) => {
  if (!isOpen) return null;

  const topPlayers = [
    { rank: 1, name: 'سفيان الزيرو (طنجة)', wins: 284, rate: '78%', avatar: '👑', color: '#EAB308' },
    { rank: 2, name: 'ياسين القاسمي (فاس)', wins: 251, rate: '74%', avatar: '🥈', color: '#1D4ED8' },
    { rank: 3, name: 'أمين الطنجاوي (مارتيل)', wins: 230, rate: '71%', avatar: '🥉', color: '#DC2626' },
    { rank: 4, name: 'حمزة كازاوي (الدار البيضاء)', wins: 198, rate: '68%', avatar: '⭐', color: '#16A34A' },
    { rank: 5, name: 'سارة المراكشية (مراكش)', wins: 175, rate: '65%', avatar: '💎', color: '#9333EA' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-lg glass-panel rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 bg-[#080E24]/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300 shadow-[0_0_15px_rgba(139,92,246,0.3)]">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white font-display">
                {lang === 'darija' ? 'ترتيب أبطال البرشي' : 'ترتيب أبطال البرشي'}
              </h3>
              <p className="text-xs text-purple-200/75">
                {lang === 'darija' ? 'تصنيف أمهر لعابة البارشيسي فـ طنجة والمغرب' : 'تصنيف أمهر لاعبي البرشي في طنجة والمغرب'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-2.5">
          {topPlayers.map((player) => (
            <div
              key={player.rank}
              className={`p-3 rounded-xl flex items-center justify-between transition-all ${
                player.rank === 1
                  ? 'glass-card glass-active-purple'
                  : 'glass-card hover:border-purple-400/40'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`w-7 h-7 rounded-lg font-black text-xs flex items-center justify-center shrink-0 ${
                    player.rank === 1
                      ? 'bg-gradient-to-br from-violet-500 to-purple-600 text-white ring-2 ring-purple-300/60 shadow-[0_0_12px_rgba(168,85,247,0.5)]'
                      : player.rank === 2
                      ? 'bg-slate-200 text-slate-950'
                      : player.rank === 3
                      ? 'bg-indigo-500/40 text-indigo-100 border border-indigo-400/40'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {player.rank}
                </span>
                <span className="text-lg">{player.avatar}</span>
                <div className="flex flex-col">
                  <span className="font-extrabold text-sm text-white">{player.name}</span>
                  <span className="text-[11px] text-purple-200/75">
                    {lang === 'darija' ? `نسبة الفوز: ${player.rate}` : `نسبة الفوز: ${player.rate}`}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <span className="text-xs font-black text-purple-200 tabular-nums">
                  {player.wins}
                </span>
                <span className="text-[10px] text-slate-400 block">
                  {lang === 'darija' ? 'انتصار' : 'فوز'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * 2. Rewards Modal (المكافآت - شارات وإنجازات التراث)
 */
export const RewardsModal: React.FC<ModalBaseProps> = ({ isOpen, onClose, lang }) => {
  if (!isOpen) return null;

  const badges = [
    { id: 1, title: 'خاتم سليمان', desc: 'الفوز بـ 5 مباريات متتالية بقواعد طنجة', icon: '⭐', done: true },
    { id: 2, title: 'صياد البيادق (+20)', desc: 'أسر 10 بيادق للمنافسين وربح خطوة 20', icon: '🎯', done: true },
    { id: 3, title: 'سيد المرمى (Goal Master)', desc: 'إدخال البيادق بنجاح إلى المرمى النهائي', icon: '🏆', done: true },
    { id: 4, title: 'كواخ طنجة (Kowakh)', desc: 'فتح سدادات البيادق برقم 6 بنجاح', icon: '🛡️', done: false },
    { id: 5, title: 'سلطان النرد المغربي', desc: 'رمي رقم 6 ثلاث مرات متتالية بدون عقوبة', icon: '🎲', done: false },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-lg glass-panel rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 bg-[#080E24]/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300 shadow-[0_0_15px_rgba(139,92,246,0.3)]">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white font-display">
                {lang === 'darija' ? 'المكافآت والشارات المغربية' : 'المكافآت والشارات المغربية'}
              </h3>
              <p className="text-xs text-purple-200/75">
                {lang === 'darija' ? 'شارات الشرف والإنجازات في البرشي الأصيل' : 'أوسمة وإنجازات البرشي الأصيل'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`p-3 rounded-xl flex items-center justify-between gap-3 ${
                b.done
                  ? 'glass-card border border-emerald-400/40 bg-emerald-500/10'
                  : 'glass-card opacity-75'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl p-2 rounded-xl bg-purple-500/15 border border-purple-400/25 shrink-0">
                  {b.icon}
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-sm text-white">{b.title}</span>
                    {b.done && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                        {lang === 'darija' ? 'تم تحقيقه' : 'مكتمل'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{b.desc}</p>
                </div>
              </div>

              {b.done ? (
                <Check className="w-5 h-5 text-emerald-400 shrink-0" />
              ) : (
                <span className="text-[11px] font-bold text-purple-200/80 whitespace-nowrap shrink-0">
                  {lang === 'darija' ? 'قيد الإنجاز' : 'قيد الإنجاز'}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * 3. Daily Gifts Modal (الهدايا - صندوق الهدايا اليومية)
 */
export const GiftsModal: React.FC<ModalBaseProps> = ({ isOpen, onClose, lang }) => {
  const [claimed, setClaimed] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-md glass-panel rounded-2xl overflow-hidden flex flex-col text-center">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 bg-[#080E24]/70 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-purple-400" />
            <h3 className="text-lg font-black text-white font-display">
              {lang === 'darija' ? 'هدايا الرياض اليومية' : 'هدايا الرياض اليومية'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Gift Box Content */}
        <div className="p-6 flex flex-col items-center gap-4">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-purple-500/20 to-indigo-600/20 border border-purple-400/50 flex items-center justify-center shadow-[0_0_25px_rgba(139,92,246,0.3)] animate-pulse">
            <Gift className="w-10 h-10 text-purple-300" />
          </div>

          <div className="space-y-1">
            <h4 className="text-base font-black text-white">
              {claimed
                ? (lang === 'darija' ? 'مبروك! خديتي الهدية اليومية' : 'مبارك! حصلت على الهدية اليومية')
                : (lang === 'darija' ? 'صندوق حظ البرشي اليومي' : 'صندوق مكافأة اليوم')}
            </h4>
            <p className="text-xs text-slate-300 max-w-xs mx-auto leading-relaxed">
              {claimed
                ? (lang === 'darija' ? 'تمت إضافة +500 نقطة ذهبية لرصيدك! ارجع غدا لطلب هدية جديدة.' : 'تمت إضافة +500 نقطة لرصيدك! عد غداً للمزيد.')
                : (lang === 'darija' ? 'افتح صندوقك اليومي واربح نقاط وامتيازات لعب مع أصحابك!' : 'افتح صندوقك اليومي واحصل على نقاط ذهبية!')}
            </p>
          </div>

          {!claimed ? (
            <button
              type="button"
              onClick={() => setClaimed(true)}
              className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-sm shadow-[0_6px_22px_rgba(139,92,246,0.45)] flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
            >
              <Sparkles className="w-4 h-4 fill-white" />
              <span>{lang === 'darija' ? 'افتح الهدية دابا' : 'فتح الهدية الآن'}</span>
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 font-extrabold text-xs flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>{lang === 'darija' ? 'تم استلام الهدية بنجاح!' : 'تم استلام الهدية بنجاح!'}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * 4. Safe Return to Lobby / Exit Confirm Modal
 */
export const ExitConfirmModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  lang: 'darija' | 'msa';
}> = ({ isOpen, onClose, onConfirm, lang }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-sm glass-panel border border-rose-400/40 rounded-2xl overflow-hidden flex flex-col text-center p-5 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/50 text-rose-400 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h3 className="text-base font-black text-white">
            {lang === 'darija' ? 'واش باغي ترجع للقاعة الرئيسية؟' : 'هل ترغب في العودة إلى القاعة الرئيسية؟'}
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            {lang === 'darija'
              ? 'تقدر ترجع تدخل للطابلة فـ أي وقت بنفس الكود بلا ما يضيع اللعب.'
              : 'يمكنك العودة إلى نفس الطاولة لاحقاً باستخدام رمزها.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-bold text-xs cursor-pointer transition-colors"
          >
            {lang === 'darija' ? 'البقاء في الماتش' : 'البقاء'}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer transition-colors shadow-lg"
          >
            {lang === 'darija' ? 'الرجوع للقاعة' : 'تأكيد الخروج'}
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * 5. Join Room by Code Modal (# انضم برمز)
 */
export const JoinCodeModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onJoin: (code: string) => void;
  lang: 'darija' | 'msa';
}> = ({ isOpen, onClose, onJoin, lang }) => {
  const [code, setCode] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim()) {
      onJoin(code.trim().toUpperCase());
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-sm glass-panel rounded-2xl overflow-hidden flex flex-col p-5 gap-4">
        <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300 font-mono font-black text-base">
              #
            </span>
            <h3 className="text-base font-black text-white font-display">
              {lang === 'darija' ? 'انضم لطابلة برمز' : 'انضمام إلى طاولة برمز'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="text-xs font-bold text-slate-300">
            {lang === 'darija' ? 'كتب كود الطابلة (مثلاً: AB12C):' : 'أدخل رمز الطاولة:'}
          </label>
          <input
            type="text"
            autoFocus
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="مثال: MP9X2"
            className="w-full px-4 py-3 rounded-xl bg-[#060A1B]/80 border border-white/15 text-white font-mono font-black text-center text-lg tracking-widest focus:outline-none focus:border-purple-400 transition-colors"
          />
          <button
            type="submit"
            disabled={!code.trim()}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 disabled:opacity-50 text-white font-black text-sm shadow-[0_6px_22px_rgba(139,92,246,0.45)] cursor-pointer transition-all active:scale-98"
          >
            {lang === 'darija' ? 'دخول للطابلة دابا' : 'انضمام الآن'}
          </button>
        </form>
      </div>
    </div>
  );
};

/**
 * 6. Traditional Moroccan Shop Modal (المتجر التراثي)
 */
export const ShopModal: React.FC<ModalBaseProps> = ({ isOpen, onClose, lang }) => {
  if (!isOpen) return null;

  const items = [
    { id: 1, title: 'طاولة خشب الأرز الطنجاوي', tag: 'مُفعل', type: 'لوحة', icon: '🪵' },
    { id: 2, title: 'نرد عظام فاس الأثري', tag: 'مُفعل', type: 'نرد', icon: '🎲' },
    { id: 3, title: 'بيادق ياقوتية ملكية مرصعة بالذهب', tag: 'مُفعل', type: 'بيادق', icon: '👑' },
    { id: 4, title: 'موسيقى أندلسية وطربية كلاسيكية', tag: 'متوفر', type: 'صوتيات', icon: '🎵' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-md glass-panel rounded-2xl overflow-hidden flex flex-col p-5 gap-3.5 max-h-[85vh]">
        <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
          <h3 className="text-base font-black text-white font-display">
            {lang === 'darija' ? 'المتجر التراثي المغربي' : 'المتجر التراثي المغربي'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-purple-200/75">
          {lang === 'darija'
            ? 'تخصيص لوحة البرشي، النرد الأثري، والبيادق بتصاميم الصناعة التقليدية المغربية.'
            : 'تخصيص لوحة البرشي والنرد بأشكال الصناعة التقليدية المغربية.'}
        </p>

        <div className="space-y-2 overflow-y-auto">
          {items.map((it) => (
            <div
              key={it.id}
              className="p-3 rounded-xl glass-card flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-2xl p-1.5 rounded-lg bg-purple-500/15 border border-purple-400/25">
                  {it.icon}
                </span>
                <div>
                  <h4 className="text-xs font-bold text-white">{it.title}</h4>
                  <span className="text-[10px] text-purple-200/75">{it.type}</span>
                </div>
              </div>
              <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                {it.tag}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/**
 * 7. Profile & Custom Avatar Edit Modal (الملف الشخصي والصورة الرمزية)
 */
export const AVATAR_PRESETS = ['👑', '🧕', '👳', '🦁', '🏺', '💎', '🪙', '⭐'];

export const ProfileModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  playerAvatar?: string;
  onSaveProfile: (data: { name: string; avatar: string }) => void;
  lang: 'darija' | 'msa';
  onLoginFacebook?: () => void;
  isFacebookConnected?: boolean;
  onLogoutFacebook?: () => void;
}> = ({
  isOpen,
  onClose,
  playerName,
  playerAvatar,
  onSaveProfile,
  lang,
  onLoginFacebook,
  isFacebookConnected,
  onLogoutFacebook,
}) => {
  const [val, setVal] = useState(playerName);
  const [selectedAvatar, setSelectedAvatar] = useState(playerAvatar || '👑');
  const [uploadError, setUploadError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate mime type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setUploadError(
        lang === 'darija'
          ? 'المرجو اختيار صورة بصيغة JPG أو PNG أو WEBP.'
          : 'يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP.'
      );
      return;
    }

    // Validate size (< 500KB)
    if (file.size > 500 * 1024) {
      setUploadError(
        lang === 'darija'
          ? 'حجم الصورة كبير بزاف! الحد الأقصى هو 500 كيلوبايت.'
          : 'حجم الصورة كبير جداً! الحد الأقصى هو 500 كيلوبايت.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const src = loadEvent.target?.result as string;
      if (!src) return;

      const img = new Image();
      img.onload = () => {
        // Resize down to 128x128 max square for optimal performance and socket storage
        const canvas = document.createElement('canvas');
        const size = Math.min(128, Math.max(img.width, img.height));
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, size, size);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setSelectedAvatar(compressedDataUrl);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (val.trim()) {
      onSaveProfile({
        name: val.trim(),
        avatar: selectedAvatar,
      });
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-sm glass-panel rounded-2xl overflow-hidden flex flex-col p-5 gap-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <img
              src={BRAND_LOGO_EMBLEM}
              alt="PARCHISI CHAMALI — TANGIER"
              className="h-7 w-auto max-w-[68px] object-contain shrink-0"
            />
            <h3 className="text-base font-black text-white font-display">
              {lang === 'darija' ? 'تعديل الملف الشخصي' : 'تعديل الملف الشخصي'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col gap-4">
          {/* Avatar Preview & Selection */}
          <div className="flex flex-col items-center gap-2">
            <div className="relative group">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-violet-600 via-purple-400 to-indigo-500 p-[2px] shadow-[0_0_24px_rgba(139,92,246,0.45)]">
                <div className="w-full h-full rounded-[14px] bg-[#060A1B] flex items-center justify-center overflow-hidden">
                  {selectedAvatar.startsWith('data:') ||
                  selectedAvatar.startsWith('http') ||
                  selectedAvatar.startsWith('/') ? (
                    <img
                      src={selectedAvatar}
                      alt="Avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-4xl">{selectedAvatar}</span>
                  )}
                </div>
              </div>
              <label
                htmlFor="avatar-upload"
                className="absolute -bottom-1.5 -right-1.5 p-1.5 rounded-full bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow-md cursor-pointer hover:from-violet-500 hover:to-purple-400 transition-transform active:scale-90 border border-white/20"
                title={lang === 'darija' ? 'تحميل صورة مخصصة' : 'تحميل صورة مخصصة'}
              >
                <Camera className="w-3.5 h-3.5" />
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/png, image/jpeg, image/webp"
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
            </div>
            {uploadError && (
              <span className="text-[11px] text-rose-400 font-bold text-center">
                {uploadError}
              </span>
            )}
          </div>

          {/* Preset Avatars */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-purple-200/80">
              {lang === 'darija' ? 'أو اختار رمز مغربي:' : 'أو اختر شخصية مغربية:'}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {AVATAR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSelectedAvatar(preset)}
                  className={`p-2.5 rounded-xl border text-xl flex items-center justify-center transition-all cursor-pointer ${
                    selectedAvatar === preset
                      ? 'glass-active-purple bg-purple-500/20 scale-105'
                      : 'glass-card hover:border-purple-400/40 text-white'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Nickname Input */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-300">
              {lang === 'darija' ? 'الاسم المستعار ديالك:' : 'الاسم المستعار:'}
            </label>
            <input
              type="text"
              maxLength={18}
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder="مثلاً: سفيان، أمين، فاطمة..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#060A1B]/80 border border-white/15 text-white font-bold text-sm focus:outline-none focus:border-purple-400 transition-colors"
            />
          </div>

          {/* Facebook Account Link Section */}
          <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
            {isFacebookConnected ? (
              <div className="p-2.5 rounded-xl bg-[#1877F2]/15 border border-[#1877F2]/40 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#1877F2] text-white text-xs font-black flex items-center justify-center">
                    f
                  </span>
                  <span className="text-xs font-bold text-white">
                    {lang === 'darija' ? 'حسابك مربوط بـ فيسبوك' : 'الحساب مربوط بـ فيسبوك'}
                  </span>
                </div>
                {onLogoutFacebook && (
                  <button
                    type="button"
                    onClick={onLogoutFacebook}
                    className="text-[11px] text-rose-300 hover:text-white underline cursor-pointer"
                  >
                    {lang === 'darija' ? 'إلغاء الربط' : 'إلغاء الربط'}
                  </button>
                )}
              </div>
            ) : onLoginFacebook ? (
              <button
                type="button"
                onClick={onLoginFacebook}
                className="w-full py-2.5 px-3 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white font-black text-xs flex items-center justify-center gap-2 transition-transform active:scale-98 cursor-pointer shadow"
              >
                <span className="w-4 h-4 rounded-full bg-white text-[#1877F2] text-[10px] font-black flex items-center justify-center">
                  f
                </span>
                <span>{lang === 'darija' ? 'ربط الحساب بـ فيسبوك' : 'ربط الحساب بـ فيسبوك'}</span>
              </button>
            ) : null}
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-xs shadow-[0_6px_22px_rgba(139,92,246,0.45)] cursor-pointer transition-all active:scale-98"
          >
            {lang === 'darija' ? 'حفظ الملف الشخصي' : 'حفظ الملف الشخصي'}
          </button>

          {/* Legal & Data Deletion Links */}
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-400">
            <a
              href="/terms"
              className="text-purple-300/80 hover:text-purple-200 hover:underline"
            >
              {lang === 'darija' ? '📜 شروط الخدمة' : '📜 شروط الخدمة'}
            </a>
            <a
              href="/privacy-policy"
              className="text-purple-300/80 hover:text-purple-200 hover:underline"
            >
              {lang === 'darija' ? '📄 سياسة الخصوصية' : '📄 سياسة الخصوصية'}
            </a>
            <a
              href="/delete-my-data"
              className="text-rose-400/80 hover:text-rose-300 hover:underline"
            >
              {lang === 'darija' ? '🗑️ حذف بياناتي' : '🗑️ حذف بياناتي'}
            </a>
          </div>
        </form>
      </div>
    </div>
  );
};

/**
 * 8. Statistics & Match History Modal (الإحصائيات)
 */
export const StatsModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  lang: 'darija' | 'msa';
  history: Array<{ id: string; messageDarija: string; messageMSA: string; type: string }>;
}> = ({ isOpen, onClose, lang, history }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-md glass-panel rounded-2xl overflow-hidden flex flex-col p-5 gap-3.5 max-h-[85vh]">
        <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
          <h3 className="text-base font-black text-white font-display">
            {lang === 'darija' ? 'إحصائيات وسجل المباراة' : 'إحصائيات وسجل المباراة'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl glass-card text-center">
            <span className="text-lg font-black text-purple-200 block tabular-nums">4</span>
            <span className="text-[10px] text-slate-400">
              {lang === 'darija' ? 'البيادق' : 'البيادق'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl glass-card text-center">
            <span className="text-lg font-black text-emerald-400 block tabular-nums">+20</span>
            <span className="text-[10px] text-slate-400">
              {lang === 'darija' ? 'خطوة الأسر' : 'خطوة الأسر'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl glass-card text-center">
            <span className="text-lg font-black text-sky-400 block tabular-nums">30s</span>
            <span className="text-[10px] text-slate-400">
              {lang === 'darija' ? 'وقت النوبة' : 'وقت الدور'}
            </span>
          </div>
        </div>

        <h4 className="text-xs font-bold text-white pt-1">
          {lang === 'darija' ? 'سجل الحركات الأخيرة:' : 'سجل التحركات الأخيرة:'}
        </h4>

        <div className="space-y-1.5 overflow-y-auto max-h-[220px]">
          {history.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">
              {lang === 'darija' ? 'ما كاين حتى حركة مسجلة دابا.' : 'لا توجد تحركات مسجلة حالياً.'}
            </p>
          ) : (
            history.map((h) => (
              <div
                key={h.id}
                className="p-2.5 rounded-xl glass-card text-xs text-slate-200 flex items-center justify-between"
              >
                <span>{lang === 'darija' ? h.messageDarija : h.messageMSA}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * 9. Victory & Rematch Celebration Modal (حفل الانتصار وإعادة المباراة)
 */
export const VictoryModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  winnerName: string;
  winnerAvatar?: string;
  isLocalWinner: boolean;
  isDraw?: boolean;
  winReason?: 'goal' | 'time_expired' | 'time_expired_draw';
  matchTimeResultBreakdown?: MatchTimeScoreBreakdown[];
  placements?: FinishingPlacement[];
  stakeSettlement?: StakeSettlementSummary | null;
  myPlayerId?: string;
  onRematch: () => void;
  lang: 'darija' | 'msa';
}> = ({
  isOpen,
  onClose,
  winnerName,
  winnerAvatar,
  isLocalWinner,
  isDraw = false,
  winReason,
  matchTimeResultBreakdown,
  placements,
  stakeSettlement,
  myPlayerId,
  onRematch,
  lang,
}) => {
  if (!isOpen) return null;

  const firstPlace = placements?.find((p) => p.rank === 1);
  const secondPlace = placements?.find((p) => p.rank === 2);
  const myStakeDelta =
    stakeSettlement && myPlayerId
      ? stakeSettlement.deltasByPlayerId?.[myPlayerId]
      : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/85 backdrop-blur-md animate-in fade-in zoom-in-95 duration-300">
      <div className="w-full max-w-md glass-panel glass-active-purple rounded-3xl overflow-hidden flex flex-col p-6 items-center text-center relative max-h-[90vh] overflow-y-auto">
        {/* Electric Purple Ambient Header Glow */}
        <div className="absolute top-0 inset-x-0 h-32 bg-gradient-to-b from-purple-500/20 via-violet-600/5 to-transparent pointer-events-none" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 left-4 p-1.5 rounded-xl text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Animated Winner Avatar */}
        <div className="relative mt-2 mb-3">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-tr from-violet-600 via-purple-400 to-indigo-500 p-1 shadow-[0_0_32px_rgba(139,92,246,0.55)] animate-bounce">
            <div className="w-full h-full rounded-[22px] bg-[#060A1B] flex items-center justify-center overflow-hidden">
              {isDraw ? (
                <span className="text-4xl sm:text-5xl">🤝</span>
              ) : winnerAvatar &&
                (winnerAvatar.startsWith('data:') ||
                  winnerAvatar.startsWith('http') ||
                  winnerAvatar.startsWith('/')) ? (
                <img src={winnerAvatar} alt="Winner" className="w-full h-full object-cover" />
              ) : (
                <span className="text-4xl sm:text-5xl">{winnerAvatar || '👑'}</span>
              )}
            </div>
          </div>
          <div className="absolute -top-3 -right-2 p-1.5 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-[0_0_16px_rgba(168,85,247,0.6)] animate-pulse border border-white/25">
            <Trophy className="w-5 h-5" />
          </div>
        </div>

        {/* Victory or Draw Title */}
        <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-purple-200 to-violet-300 font-display mb-1">
          {isDraw
            ? 'تعادل عادل! 🤝'
            : isLocalWinner
            ? lang === 'darija'
              ? 'مبروك عليك الفوز! 🎉'
              : 'مبارك! أنت بطل المباراة! 🎉'
            : `فاز ${winnerName}! 🏆`}
        </h2>

        <p className="text-xs sm:text-sm text-purple-200/80 font-bold mb-4 max-w-xs">
          {isDraw
            ? 'انتهى وقت اللعب بتعادل النقاط والتقدم بين اللاعبين!'
            : winReason === 'time_expired'
            ? `انتهى وقت اللعب! حسم الفوز لصالح ${winnerName} بالنقاط والتقدم.`
            : isLocalWinner
            ? lang === 'darija'
              ? 'حققتي الانتصار بجدارة فـ برشي طنجة الأصيل!'
              : 'حققت الفوز بكل جدارة في برشي طنجة التراثي!'
            : lang === 'darija'
            ? `سلطان الجلسة هو ${winnerName}، تهانينا الحارة!`
            : `سلطان هذه الجولة هو ${winnerName}، تهانينا الحارة!`}
        </p>

        {stakeSettlement && stakeSettlement.totalPot > 0 && (
          <div
            data-testid="victory-stake-settlement"
            dir="rtl"
            className={`w-full mb-4 px-3.5 py-2.5 rounded-2xl border text-xs font-black flex items-center justify-between gap-2 ${
              stakeSettlement.isRefunded || stakeSettlement.isDraw
                ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                : typeof myStakeDelta === 'number' && myStakeDelta > 0
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                : typeof myStakeDelta === 'number' && myStakeDelta < 0
                ? 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                : 'bg-purple-500/15 border-purple-400/50 text-purple-200'
            }`}
          >
            <span>
              {stakeSettlement.isRefunded || stakeSettlement.isDraw
                ? `🪙 تم إرجاع الرهان (${stakeSettlement.stakePerPlayer.toLocaleString()} قطعة لكل لاعب)`
                : typeof myStakeDelta === 'number' && myStakeDelta > 0
                ? `🪙 ربحت من رهان الطاولة: +${myStakeDelta.toLocaleString()} صافي`
                : typeof myStakeDelta === 'number' && myStakeDelta < 0
                ? `🪙 خسارة رهان الطاولة: ${myStakeDelta.toLocaleString()} قطعة`
                : `🪙 جائزة الطاولة: ${stakeSettlement.totalPot.toLocaleString()} قطعة`}
            </span>
            <span className="font-mono text-[11px] opacity-90">
              {stakeSettlement.totalPot.toLocaleString()} 🪙
            </span>
          </div>
        )}

        {matchTimeResultBreakdown && matchTimeResultBreakdown.length > 0 && (
          <div className="w-full flex flex-col gap-1.5 mb-4 text-right" dir="rtl">
            <span className="text-[11px] font-black text-purple-200 px-1">
              نتيجة نهاية وقت اللعب:
            </span>
            {matchTimeResultBreakdown.map((item, idx) => (
              <div
                key={item.playerId}
                className="p-2.5 rounded-xl glass-card flex items-center justify-between text-xs"
              >
                <span className="font-black text-white">
                  {isDraw ? '=' : `#${idx + 1}`} {item.name}
                </span>
                <span className="text-[10px] font-bold text-purple-200">
                  النهاية: {item.goalsCount} • القتل: +{item.capturePoints} • التقدم: {item.progressSteps}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Official 1st & 2nd Place Awards Podium */}
        <div className="w-full flex flex-col gap-2 mb-4">
          <div className="flex items-center justify-between px-1 text-[11px] font-black text-purple-200">
            <span>{lang === 'darija' ? 'منصة التتويج والجوائز 🏅' : 'منصة التتويج والجوائز 🏅'}</span>
            <span className="text-slate-400 text-[10px]">{lang === 'darija' ? 'طنجة التراثية' : 'طنجة التراثية'}</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-right">
            {/* 1st Place Award */}
            <div className="p-3 rounded-2xl glass-card glass-active-purple flex flex-col items-center text-center gap-1.5 relative overflow-hidden">
              <span className="absolute top-1 right-2 text-purple-300/20 text-2xl font-black select-none pointer-events-none">#1</span>
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-violet-500 to-purple-400 text-white flex items-center justify-center shadow-[0_0_14px_rgba(168,85,247,0.5)] font-black text-lg">
                🏆
              </div>
              <span className="text-[10px] font-black text-purple-200 px-1.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/40">
                {lang === 'darija' ? 'المركز الأول' : 'المركز الأول'}
              </span>
              <span className="text-xs font-black text-white truncate max-w-full">
                {firstPlace?.name || winnerName}
              </span>
              <span className="text-[10px] font-bold text-emerald-400">+100 نقطة</span>
            </div>

            {/* 2nd Place Silver Medal Award */}
            <div className="p-3 rounded-2xl glass-card flex flex-col items-center text-center gap-1.5 relative overflow-hidden">
              <span className="absolute top-1 right-2 text-slate-400/20 text-2xl font-black select-none pointer-events-none">#2</span>
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-slate-300 to-slate-100 text-slate-950 flex items-center justify-center shadow-lg font-black text-lg">
                🥈
              </div>
              <span className="text-[10px] font-black text-slate-200 px-1.5 py-0.5 rounded-full bg-white/10 border border-white/20">
                {lang === 'darija' ? 'المركز الثاني' : 'المركز الثاني'}
              </span>
              <span className="text-xs font-black text-white truncate max-w-full">
                {secondPlace?.name || (lang === 'darija' ? 'الوصيف' : 'الوصيف')}
              </span>
              <span className="text-[10px] font-bold text-sky-400">+50 نقطة</span>
            </div>
          </div>
        </div>

        {/* Festive Badge Grid */}
        <div className="w-full grid grid-cols-2 gap-2.5 mb-5 text-right">
          <div className="p-2.5 rounded-2xl glass-card flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-purple-500/20 text-purple-300">
              <Crown className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] text-purple-200/80 block">
                {lang === 'darija' ? 'الرتبة التراثية' : 'الرتبة التراثية'}
              </span>
              <span className="text-xs font-black text-white">
                {lang === 'darija' ? 'سلطان البرشي' : 'سلطان البرشي'}
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-2xl glass-card border border-emerald-400/30 flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-emerald-500/20 text-emerald-300">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] text-emerald-300/80 block">
                {lang === 'darija' ? 'النقاط المكتسبة' : 'النقاط المكتسبة'}
              </span>
              <span className="text-xs font-black text-emerald-300">+100 نقطة</span>
            </div>
          </div>
        </div>

        {/* Action Buttons: Rematch & Close */}
        <div className="w-full flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRematch}
            className="w-full py-3 px-5 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-sm shadow-[0_8px_25px_rgba(139,92,246,0.45)] active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>
              {lang === 'darija' ? 'إعادة اللعب (Rematch)' : 'إعادة المباراة (Rematch)'}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-bold text-xs border border-white/15 transition-colors cursor-pointer"
          >
            {lang === 'darija' ? 'معاينة رقعة اللعب' : 'معاينة رقعة اللعب'}
          </button>
        </div>
      </div>
    </div>
  );
};
