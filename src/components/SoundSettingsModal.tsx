import React, { useState } from 'react';
import {
  Volume2,
  VolumeX,
  Dices,
  Footprints,
  Swords,
  Trophy,
  Smile,
  RotateCcw,
  Play,
  X,
  Sparkles,
  Clock,
  Copy,
  Check,
  Share2,
  LayoutGrid,
  Crown,
} from 'lucide-react';
import { SoundCategoriesConfig, soundFX } from '../utils/soundSynthesizer';

interface SoundSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'darija' | 'msa';
  soundConfig: SoundCategoriesConfig;
  onUpdateCategory: (key: keyof SoundCategoriesConfig, value: boolean) => void;
  onResetDefault: () => void;
  pawnSize?: 'small' | 'normal' | 'large';
  onChangePawnSize?: (size: 'small' | 'normal' | 'large') => void;
  roomCode?: string | null;
  onShareGame?: () => void;
  onOpenDiceSkins?: () => void;
  activeDiceSkinName?: string | null;
  onOpenBoardSkins?: () => void;
  activeBoardDesignName?: string | null;
  onOpenPawnSkins?: () => void;
  activePawnSkinName?: string | null;
}

export const SoundSettingsModal: React.FC<SoundSettingsModalProps> = ({
  isOpen,
  onClose,
  lang,
  soundConfig,
  onUpdateCategory,
  onResetDefault,
  pawnSize = 'normal',
  onChangePawnSize,
  roomCode,
  onShareGame,
  onOpenDiceSkins,
  activeDiceSkinName,
  onOpenBoardSkins,
  activeBoardDesignName,
  onOpenPawnSkins,
  activePawnSkinName,
}) => {
  const [copiedRoomCode, setCopiedRoomCode] = useState(false);

  if (!isOpen) return null;

  const handleCopyInviteCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    soundFX.playSafeSquareChime();
    setCopiedRoomCode(true);
    setTimeout(() => setCopiedRoomCode(false), 2000);
  };

  const categories: Array<{
    key: keyof Omit<SoundCategoriesConfig, 'master'>;
    titleDarija: string;
    titleMSA: string;
    descDarija: string;
    descMSA: string;
    icon: React.ReactNode;
    color: string;
  }> = [
    {
      key: 'dice',
      titleDarija: 'رميات النرد (Dice Rolls)',
      titleMSA: 'رميات النرد (Dice Rolls)',
      descDarija: 'أصوات تدحرج وحركة عظم النرد المغربي على الطاولة',
      descMSA: 'أصوات دحرجة وحركة حجر النرد على الطاولة',
      icon: <Dices className="w-4 h-4 text-amber-400" />,
      color: 'border-amber-500/30 bg-amber-500/10',
    },
    {
      key: 'moves',
      titleDarija: 'خطوات البيادق (Pawn Moves)',
      titleMSA: 'حركة البيادق (Pawn Moves)',
      descDarija: 'صوت انتقال البيذق بين خانات الزليج',
      descMSA: 'صوت قفزات البيدق فوق مربعات المسار',
      icon: <Footprints className="w-4 h-4 text-emerald-400" />,
      color: 'border-emerald-500/30 bg-emerald-500/10',
    },
    {
      key: 'captures',
      titleDarija: 'الكولان والعقوبات (Captures & Penalties)',
      titleMSA: 'الأسر والعقوبات (Captures & Penalties)',
      descDarija: 'صوت أكل بيادق الخصم وعقوبة الرجوع للدار عند 3 ستات',
      descMSA: 'صوت أسر بيادق الخصوم وعقوبة الإعادة للقاعدة',
      icon: <Swords className="w-4 h-4 text-rose-400" />,
      color: 'border-rose-500/30 bg-rose-500/10',
    },
    {
      key: 'fanfares',
      titleDarija: 'أفراح الهدف والفوز (Cheers & Fanfares)',
      titleMSA: 'أهازيج الهدف والفوز (Cheers & Fanfares)',
      descDarija: 'نغمة الاحتفال الملكية عند إدخال البيذق للمركز وعند الفوز بالماتش',
      descMSA: 'نغمة الفرحة الملكية عند وصول البيدق للمركز وحسم الفوز',
      icon: <Trophy className="w-4 h-4 text-yellow-400" />,
      color: 'border-yellow-500/30 bg-yellow-500/10',
    },
    {
      key: 'reactions',
      titleDarija: 'تفاعلات الإيموجي (Emoji Pops)',
      titleMSA: 'تفاعلات الرموز التعبيرية (Emoji Pops)',
      descDarija: 'نغمة تفاعلات الضحك والتحية والإيموجي المتبادلة بين اللعابة',
      descMSA: 'أصوات التفاعلات الحية والرموز بين اللاعبين',
      icon: <Smile className="w-4 h-4 text-sky-400" />,
      color: 'border-sky-500/30 bg-sky-500/10',
    },
    {
      key: 'timer',
      titleDarija: 'تنبيه عداد الثواني (Turn Timer Sound)',
      titleMSA: 'تنبيه عداد الوقت (Turn Timer Sound)',
      descDarija: 'تكتكة تحذيرية فـ آخر 5 ثواني مع نغمة انتهاء الوقت وتمرير النوبة',
      descMSA: 'تكتكة تحذيرية في آخر 5 ثوانٍ مع صوت انتهاء الوقت وتمرير الدور',
      icon: <Clock className="w-4 h-4 text-orange-400" />,
      color: 'border-orange-500/30 bg-orange-500/10',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#040714]/80 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg glass-panel rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] p-5 sm:p-6 flex flex-col gap-4 text-right overflow-hidden max-h-[90vh] overflow-y-auto"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Electric Purple Ambient Accents */}
        <div className="absolute -top-12 -left-12 w-32 h-32 bg-purple-500/15 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -right-12 w-32 h-32 bg-indigo-500/15 rounded-full blur-2xl pointer-events-none" />

        {/* Header */}
        <div className="relative flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-purple-500 flex items-center justify-center shadow-[0_4px_12px_rgba(139,92,246,0.4)]">
              <Volume2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white font-display">
                {lang === 'darija' ? 'إعدادات المؤثرات الصوتية' : 'إعدادات المؤثرات الصوتية'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {lang === 'darija'
                  ? 'تحكم فـ كل صوت بوحدو فـ اللعبة (يتم الحفظ تلقائياً)'
                  : 'تحكم تفصيلي في كل تصنيف صوتي بشكل مستقل (حفظ تلقائي)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Room Invitation Code Card */}
        {roomCode && (
          <div
            data-testid="settings-room-invite-card"
            className="p-3.5 rounded-2xl glass-card border-purple-400/40 flex items-center justify-between gap-3"
          >
            <div className="flex flex-col">
              <span className="text-[11px] font-bold text-purple-300">
                رمز دعوة الغرفة (للأصدقاء)
              </span>
              <span
                data-testid="settings-room-code-value"
                className="font-mono font-black text-xl tracking-[0.22em] text-white tabular-nums"
              >
                {roomCode}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="settings-copy-room-code-btn"
                onClick={handleCopyInviteCode}
                className="px-3 py-1.5 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/50 text-purple-200 font-black text-xs flex items-center gap-1 cursor-pointer transition-colors"
              >
                {copiedRoomCode ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedRoomCode ? 'تم النسخ' : 'نسخ'}</span>
              </button>
              {onShareGame && (
                <button
                  type="button"
                  data-testid="settings-share-room-btn"
                  onClick={() => {
                    onClose();
                    onShareGame();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:brightness-110 text-white font-black text-xs flex items-center gap-1 cursor-pointer shadow-sm"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>مشاركة</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Custom Dice Skins Entry */}
        {onOpenDiceSkins && (
          <button
            type="button"
            data-testid="settings-open-dice-skins-btn"
            onClick={() => {
              onClose();
              onOpenDiceSkins();
            }}
            className="p-3 rounded-2xl glass-card hover:border-purple-400/50 flex items-center justify-between gap-3 cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300">
                <Dices className="w-4 h-4" />
              </div>
              <div className="text-right">
                <span className="text-xs font-black text-white block">
                  تصاميم النرد المخصصة
                </span>
                <span className="text-[11px] text-slate-400">
                  {activeDiceSkinName ? `المجهز حالياً: ${activeDiceSkinName}` : 'اختر شكل النرد الخاص بك'}
                </span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 border border-purple-400/35 text-purple-200 text-xs font-black">
              تغيير
            </span>
          </button>
        )}

        {/* Custom Board Skins Entry */}
        {onOpenBoardSkins && (
          <button
            type="button"
            data-testid="settings-open-board-skins-btn"
            onClick={() => {
              onClose();
              onOpenBoardSkins();
            }}
            className="p-3 rounded-2xl glass-card hover:border-purple-400/50 flex items-center justify-between gap-3 cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center text-purple-300">
                <LayoutGrid className="w-4 h-4" />
              </div>
              <div className="text-right">
                <span className="text-xs font-black text-white block">
                  تصاميم وأشكال الطاولات
                </span>
                <span className="text-[11px] text-slate-400">
                  {activeBoardDesignName ? `المجهزة حالياً: ${activeBoardDesignName}` : 'اختر شكل طاولة اللعب الخاصة بك'}
                </span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 border border-purple-400/35 text-purple-200 text-xs font-black">
              تغيير
            </span>
          </button>
        )}

        {/* Custom Pawn Skins Entry */}
        {onOpenPawnSkins && (
          <button
            type="button"
            data-testid="settings-open-pawn-skins-btn"
            onClick={() => {
              onClose();
              onOpenPawnSkins();
            }}
            className="p-3 rounded-2xl glass-card hover:border-amber-400/50 flex items-center justify-between gap-3 cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                <Crown className="w-4 h-4" />
              </div>
              <div className="text-right">
                <span className="text-xs font-black text-white block">
                  تصاميم وأشكال البيادق
                </span>
                <span className="text-[11px] text-slate-400">
                  {activePawnSkinName ? `المجهزة حالياً: ${activePawnSkinName}` : 'اختر تصميم البيادق بالألوان الأربعة الأساسية'}
                </span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/35 text-amber-200 text-xs font-black">
              تغيير
            </span>
          </button>
        )}

        {/* Master Sound Switch */}
        <div className="p-3.5 rounded-2xl glass-card border-purple-400/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                soundConfig.master
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-400/40'
                  : 'bg-rose-500/15 text-rose-400 border border-rose-400/30'
              }`}
            >
              {soundConfig.master ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </div>
            <div>
              <span className="text-sm font-extrabold text-white block">
                {lang === 'darija' ? 'الصوت العام للعبة (Master Sound)' : 'الصوت العام للعبة'}
              </span>
              <span className="text-xs text-slate-400">
                {soundConfig.master
                  ? lang === 'darija'
                    ? 'المؤثرات الصوتية مفعلة'
                    : 'المؤثرات الصوتية قيد التشغيل'
                  : lang === 'darija'
                  ? 'جميع الأصوات مكتومة حالياً'
                  : 'جميع الأصوات صامتة حالياً'}
              </span>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={soundConfig.master}
              onChange={(e) => onUpdateCategory('master', e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-500 shadow-sm" />
          </label>
        </div>

        {/* Individual Category Toggles */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-purple-300" />
              <span>
                {lang === 'darija' ? 'تصنيفات الأصوات المستقلة:' : 'التصنيفات الصوتية المستقلة:'}
              </span>
            </span>
            <span className="text-[11px] text-slate-400 font-medium">
              {lang === 'darija' ? 'كليكي على أيقونة "تشغيل" لسماع الصوت' : 'اضغط على زر التشغيل للتجربة'}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {categories.map((cat) => {
              const isEnabled = soundConfig.master && soundConfig[cat.key];
              return (
                <div
                  key={cat.key}
                  className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    isEnabled
                      ? 'glass-card'
                      : 'bg-white/[0.02] border-white/5 opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${cat.color}`}
                    >
                      {cat.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {lang === 'darija' ? cat.titleDarija : cat.titleMSA}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-extrabold ${
                            soundConfig[cat.key]
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                              : 'bg-white/5 text-slate-400'
                          }`}
                        >
                          {soundConfig[cat.key] ? 'مفعل' : 'معطل'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {lang === 'darija' ? cat.descDarija : cat.descMSA}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      title={lang === 'darija' ? 'جرّب الصوت دابا' : 'تجربة الصوت'}
                      onClick={() => soundFX.previewSound(cat.key)}
                      className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-purple-500/20 text-purple-200 border border-white/10 hover:border-purple-400/40 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Play className="w-3 h-3 fill-purple-300 text-purple-300" />
                      <span className="text-[11px] hidden sm:inline">تجربة</span>
                    </button>

                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!soundConfig.master}
                        checked={soundConfig[cat.key]}
                        onChange={(e) => onUpdateCategory(cat.key, e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:right-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-500 peer-disabled:opacity-40" />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Visual Pawn Sizing Control */}
          {onChangePawnSize && (
            <div className="mt-2 p-3 rounded-2xl glass-card flex items-center justify-between gap-3">
              <div className="flex flex-col">
                <span className="text-xs font-black text-white">
                  {lang === 'darija' ? 'حجم البيادق (Pawn Size):' : 'حجم البيادق على الرقعة:'}
                </span>
                <span className="text-[10px] text-slate-400">
                  {lang === 'darija'
                    ? 'ضبط مقاس البيادق ليتناسب مع شاشة هاتفك'
                    : 'تعديل قياس البيادق ليتناسب مع شاشة جهازك'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 bg-[#060A1B]/80 p-1 rounded-xl border border-white/10">
                {(
                  [
                    { id: 'small', labelDarija: 'صغير', labelMSA: 'صغير' },
                    { id: 'normal', labelDarija: 'عادي', labelMSA: 'عادي' },
                    { id: 'large', labelDarija: 'كبير', labelMSA: 'كبير' },
                  ] as const
                ).map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => onChangePawnSize(sz.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      pawnSize === sz.id
                        ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {lang === 'darija' ? sz.labelDarija : sz.labelMSA}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions: Reset & Close */}
        <div className="flex items-center justify-between border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={onResetDefault}
            className="text-xs text-slate-400 hover:text-purple-300 flex items-center gap-1.5 font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {lang === 'darija'
                ? 'استرجاع الإعدادات الافتراضية'
                : 'استعادة الإعدادات الافتراضية'}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:brightness-110 text-white font-extrabold text-xs transition-all cursor-pointer shadow-[0_6px_18px_rgba(139,92,246,0.35)]"
          >
            حفظ وإغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
