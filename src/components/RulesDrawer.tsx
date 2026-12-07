import React, { useState, useEffect } from 'react';
import {
  Sliders,
  CheckCircle2,
  Shield,
  RotateCcw,
  Save,
  Timer,
  Dices,
  Swords,
  Trophy,
  Sparkles,
  Lock,
  Palette,
  Volume2,
  Check,
  Info,
} from 'lucide-react';
import {
  MoroccanRulesConfig,
  DEFAULT_MOROCCAN_RULES,
  TwoPlayerPairing,
  BoardThemeType,
  TimeoutBehavior,
} from '../shared/parchisiEngine';
import { SoundCategoriesConfig } from '../utils/soundSynthesizer';

interface RulesDrawerProps {
  rules: MoroccanRulesConfig;
  mode: 2 | 3 | 4;
  isHost: boolean;
  isWaiting: boolean;
  lang: 'darija' | 'msa';
  onUpdateRules: (mode: 2 | 3 | 4, partialRules: Partial<MoroccanRulesConfig>) => void;
  onTriggerScenario?: (
    scenario:
      | 'exit_on_5'
      | 'mandatory_capture_20'
      | 'three_sixes_penalty'
      | 'all_four_out_12'
      | 'block_barrier'
      | 'finish_bonus_10'
      | 'start_square_team_capture'
  ) => void;
  onForceRoll?: (val: number) => void;
  canForceRoll?: boolean;
  soundConfig?: SoundCategoriesConfig;
  onUpdateSoundCategory?: (key: keyof SoundCategoriesConfig, value: boolean) => void;
  onOpenSoundModal?: () => void;
  onClose?: () => void;
}

export const RulesDrawer: React.FC<RulesDrawerProps> = ({
  rules,
  mode,
  isHost,
  isWaiting,
  lang,
  onUpdateRules,
  soundConfig,
  onOpenSoundModal,
  onClose,
}) => {
  // Local state for draft editing before saving
  const [draftRules, setDraftRules] = useState<MoroccanRulesConfig>(() => ({
    ...DEFAULT_MOROCCAN_RULES,
    ...rules,
  }));
  const [draftMode, setDraftMode] = useState<2 | 3 | 4>(mode);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  // Sync draft whenever rules or mode change from server
  useEffect(() => {
    setDraftRules({
      ...DEFAULT_MOROCCAN_RULES,
      ...rules,
    });
    setDraftMode(mode);
  }, [rules, mode]);

  const canEdit = isHost && isWaiting;

  const handleToggleExitRoll = (num: number) => {
    if (!canEdit) return;
    const current = draftRules.allowedExitRolls || [5, 6];
    let next: number[];
    if (current.includes(num)) {
      if (current.length === 1) return; // Keep at least one exit roll
      next = current.filter((n) => n !== num);
    } else {
      next = [...current, num].sort((a, b) => a - b);
    }
    setDraftRules((prev) => ({
      ...prev,
      allowedExitRolls: next,
      exitRollRequired: next[0] || 5,
    }));
  };

  const handleSetExitRollPreset = (preset: 'five_only' | 'six_only' | 'five_or_six') => {
    if (!canEdit) return;
    let rolls: number[];
    if (preset === 'five_only') rolls = [5];
    else if (preset === 'six_only') rolls = [6];
    else rolls = [5, 6];

    setDraftRules((prev) => ({
      ...prev,
      allowedExitRolls: rolls,
      exitRollRequired: rolls[0],
    }));
  };

  const handleResetDefaults = () => {
    if (!canEdit) return;
    setDraftRules({ ...DEFAULT_MOROCCAN_RULES });
    setDraftMode(4);
  };

  const handleSaveSettings = () => {
    if (!canEdit) return;
    onUpdateRules(draftMode, draftRules);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      if (onClose) onClose();
    }, 900);
  };

  const currentExitRolls = draftRules.allowedExitRolls || [5, 6];
  const isFiveOnly =
    currentExitRolls.length === 1 && currentExitRolls[0] === 5;
  const isSixOnly =
    currentExitRolls.length === 1 && currentExitRolls[0] === 6;
  const isFiveOrSix =
    currentExitRolls.length === 2 &&
    currentExitRolls.includes(5) &&
    currentExitRolls.includes(6);

  return (
    <div className="flex flex-col gap-4 text-slate-100 select-none">
      {/* Permission Status Banner */}
      <div
        className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 ${
          !isWaiting
            ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
            : isHost
            ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
            : 'bg-purple-500/15 border-purple-400/40 text-purple-200'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-bold">
          {!isWaiting ? (
            <>
              <Lock className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                {lang === 'darija'
                  ? 'المباراة بدات — القواعد مقفولة للحفاظ على النزاهة.'
                  : 'المباراة جارية — تم قفل الإعدادات أثناء اللعب.'}
              </span>
            </>
          ) : isHost ? (
            <>
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {lang === 'darija'
                  ? 'أنت مضيف الطاولة (Host) — يمكنك تعديل جميع القواعد وحفظها.'
                  : 'أنت مضيف الغرفة — يمكنك تخصيص القواعد قبل بدء اللعب.'}
              </span>
            </>
          ) : (
            <>
              <Info className="w-4 h-4 text-purple-300 shrink-0" />
              <span>
                {lang === 'darija'
                  ? 'وضع القراءة فقط — المضيف هو المسؤول عن إعدادات الطاولة.'
                  : 'عرض فقط — المضيف يملك صلاحية تعديل القواعد.'}
              </span>
            </>
          )}
        </div>

        {onOpenSoundModal && (
          <button
            type="button"
            onClick={onOpenSoundModal}
            className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-purple-500/20 border border-white/10 text-purple-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{lang === 'darija' ? 'الصوت' : 'الأصوات'}</span>
          </button>
        )}
      </div>

      {/* 1. Board Design & Theme Preview */}
      <div className="flex flex-col gap-2 glass-card rounded-2xl p-3.5">
        <div className="flex items-center gap-2 text-purple-300 text-xs font-black">
          <Palette className="w-4 h-4" />
          <span>1. تصميم ومظهر الطاولة المغربية</span>
        </div>
        <p className="text-[11px] text-slate-400">
          {lang === 'darija'
            ? 'اختر مظهر اللوحة اللي بغيتي تلعب بيها (يتم تطبيقه على جميع اللاعبين):'
            : 'اختر تصميم اللوحة المفضل للمباراة (يظهر لجميع اللاعبين):'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            disabled={!canEdit}
            onClick={() =>
              setDraftRules((prev) => ({ ...prev, boardTheme: 'reference' }))
            }
            className={`p-2.5 rounded-xl border text-right transition-all flex flex-col gap-2 cursor-pointer relative overflow-hidden ${
              draftRules.boardTheme === 'reference'
                ? 'glass-active-purple'
                : 'bg-white/[0.03] border-white/10 hover:border-purple-400/40 opacity-85'
            }`}
          >
            <div className="w-full h-20 rounded-lg overflow-hidden bg-[#060A1B] border border-white/10 relative">
              <img
                src="./assets/aistudio/982616266_1794651549397763_437f608e.jpeg"
                alt="Official Parchisi Board"
                className="w-full h-full object-cover object-center"
              />
              {draftRules.boardTheme === 'reference' && (
                <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-purple-500 text-white flex items-center justify-center font-bold shadow">
                  <Check className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-extrabold text-white">اللوحة المرجعية الأصلية</span>
              <span className="text-[10px] text-purple-300/80">
                {lang === 'darija' ? 'صورة نظيفة بدقة عالية' : 'تصميم نقي وعالي الدقة'}
              </span>
            </div>
          </button>

          <button
            type="button"
            disabled={!canEdit}
            onClick={() =>
              setDraftRules((prev) => ({ ...prev, boardTheme: 'heritage' }))
            }
            className={`p-2.5 rounded-xl border text-right transition-all flex flex-col gap-2 cursor-pointer relative overflow-hidden ${
              draftRules.boardTheme === 'heritage'
                ? 'glass-active-purple'
                : 'bg-white/[0.03] border-white/10 hover:border-purple-400/40 opacity-85'
            }`}
          >
            <div className="w-full h-20 rounded-lg overflow-hidden bg-[#080E24] border border-white/10 relative flex items-center justify-center">
              <div className="w-14 h-14 rounded-full border-2 border-purple-400/70 bg-gradient-to-tr from-violet-600 via-purple-500 to-indigo-400 flex items-center justify-center shadow-inner">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              {draftRules.boardTheme === 'heritage' && (
                <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-purple-500 text-white flex items-center justify-center font-bold shadow">
                  <Check className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-extrabold text-white">
                {lang === 'darija' ? 'فنون الزليج المغربي' : 'فنون الزليج التراثية'}
              </span>
              <span className="text-[10px] text-purple-300/80">
                {lang === 'darija' ? 'زخارف هندسية أندلسية' : 'نقوش أندلسية مغربية'}
              </span>
            </div>
          </button>

          <button
            type="button"
            disabled={!canEdit}
            onClick={() =>
              setDraftRules((prev) => ({ ...prev, boardTheme: 'classic' }))
            }
            className={`p-2.5 rounded-xl border text-right transition-all flex flex-col gap-2 cursor-pointer relative overflow-hidden ${
              draftRules.boardTheme === 'classic'
                ? 'glass-active-purple'
                : 'bg-white/[0.03] border-white/10 hover:border-purple-400/40 opacity-85'
            }`}
          >
            <div className="w-full h-20 rounded-lg overflow-hidden bg-[#060A1B] border border-white/10 relative">
              <img
                src="./assets/aistudio/IMG_9913_d0deb7c2.jpeg"
                alt="Vintage Board"
                className="w-full h-full object-cover object-center"
              />
              {draftRules.boardTheme === 'classic' && (
                <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-purple-500 text-white flex items-center justify-center font-bold shadow">
                  <Check className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-extrabold text-white">لوحة كلاسيكية عتيقة</span>
              <span className="text-[10px] text-purple-300/80">
                {lang === 'darija' ? 'طابع خشبي عريق' : 'طابع خشبي تراثي'}
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* 2. Mode (Number of Players) */}
      <div className="flex flex-col gap-2 glass-card rounded-2xl p-3.5">
        <label className="text-xs font-black text-purple-300 flex items-center gap-2">
          <Dices className="w-4 h-4" />
          <span>2. نظام وعدد اللاعبين</span>
        </label>
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => setDraftMode(4)}
            className={`py-2 px-3 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
              draftMode === 4
                ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white border-purple-300/40 font-black shadow'
                : 'bg-white/5 text-slate-300 border-white/10 hover:border-purple-400/40'
            }`}
          >
            4 لاعبين (4 بيادق)
          </button>
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => setDraftMode(2)}
            className={`py-2 px-3 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
              draftMode === 2
                ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white border-purple-300/40 font-black shadow'
                : 'bg-white/5 text-slate-300 border-white/10 hover:border-purple-400/40'
            }`}
          >
            لاعبان (8 بيادق لكل لاعب)
          </button>
        </div>

        {draftMode === 2 && (
          <div className="flex flex-col gap-1 mt-2">
            <span className="text-[11px] text-slate-400">توزيع الألوان في وضع لاعبين:</span>
            <select
              disabled={!canEdit}
              value={draftRules.twoPlayerPairing}
              onChange={(e) =>
                setDraftRules((prev) => ({
                  ...prev,
                  twoPlayerPairing: e.target.value as TwoPlayerPairing,
                }))
              }
              className="bg-[#060A1B] border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-bold focus:outline-none focus:border-purple-400"
            >
              <option value="diagonal">
                {lang === 'darija'
                  ? 'متقابلين: (الأصفر + الأحمر) ضد (الأزرق + الأخضر)'
                  : 'قطري: (الأصفر + الأحمر) ضد (الأزرق + الأخضر)'}
              </option>
              <option value="top_bottom">أعلى وأسفل: (الأزرق + الأصفر) ضد (الأحمر + الأخضر)</option>
              <option value="left_right">الجانبين: (الأزرق + الأحمر) ضد (الأصفر + الأخضر)</option>
            </select>
          </div>
        )}
      </div>

      {/* 3. Pawn Release Rules */}
      <div className="flex flex-col gap-3 glass-card rounded-2xl p-3.5">
        <div className="flex items-center gap-2 text-purple-300 text-xs font-black">
          <Dices className="w-4 h-4" />
          <span>
            {lang === 'darija'
              ? '3. قواعد خروج البيادق من القاعدة (Pawn Release)'
              : '3. قواعد خروج البيادق من القاعدة'}
          </span>
        </div>

        <div className="flex flex-col gap-2 p-2.5 rounded-xl bg-purple-500/10 border border-purple-400/35">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-purple-200 font-bold">
              {lang === 'darija' ? 'رقم الخروج من القشلة (الفتحة):' : 'رقم الخروج من القاعدة:'}
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-gradient-to-r from-violet-600 to-purple-500 text-white text-xs font-black shadow-sm">
              5 فقط (قاعدة طنجة الأصلية)
            </span>
          </div>
          <p className="text-[10px] text-slate-300 leading-relaxed">
            {lang === 'darija'
              ? 'البيادق كتخرج من القشلة برقم 5 فقط. الرقم 6 مخصص للمسافات (6 أو 12 خطوة) والرمية الإضافية.'
              : 'تخرج البيادق من القاعدة برقم 5 فقط. الرقم 6 مخصص لحركات المسار والرمية الإضافية.'}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 pt-1 border-t border-white/10">
          <span className="text-[11px] text-slate-300 font-bold">
            {lang === 'darija' ? 'عدد البيادق الخارجة:' : 'عدد البيادق الخارجة عند الرمي:'}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={!canEdit}
              onClick={() =>
                setDraftRules((prev) => ({
                  ...prev,
                  releasePawnsCount: 1,
                  firstExitReleasesTwo: false,
                }))
              }
              className={`p-2.5 rounded-xl border text-right transition-colors cursor-pointer ${
                draftRules.releasePawnsCount === 1 && !draftRules.firstExitReleasesTwo
                  ? 'glass-active-purple text-white'
                  : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="text-xs font-bold text-white">بيدق واحد (1)</div>
              <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                خروج بيدق واحد في كل رمية مؤهلة
              </div>
            </button>

            <button
              type="button"
              disabled={!canEdit}
              onClick={() =>
                setDraftRules((prev) => ({
                  ...prev,
                  releasePawnsCount: 1,
                  firstExitReleasesTwo: true,
                }))
              }
              className={`p-2.5 rounded-xl border text-right transition-colors cursor-pointer ${
                draftRules.firstExitReleasesTwo && draftRules.releasePawnsCount === 1
                  ? 'glass-active-purple text-white'
                  : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="text-xs font-bold text-purple-200">بيدقين في أول رمية (طنجة)</div>
              <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                بيدقين معاً في أول فتحة ثم بيدق واحد
              </div>
            </button>

            <button
              type="button"
              disabled={!canEdit}
              onClick={() =>
                setDraftRules((prev) => ({
                  ...prev,
                  releasePawnsCount: 2,
                  firstExitReleasesTwo: false,
                }))
              }
              className={`p-2.5 rounded-xl border text-right transition-colors cursor-pointer ${
                draftRules.releasePawnsCount === 2
                  ? 'glass-active-purple text-white'
                  : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="text-xs font-bold text-white">دائماً بيدقين (2)</div>
              <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                خروج بيدقين معاً كلما توفرت رمية خروج
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Configurable Gameplay Rules */}
      <div className="flex flex-col gap-2.5 glass-card rounded-2xl p-3.5">
        <div className="flex items-center gap-2 text-purple-300 text-xs font-black">
          <Swords className="w-4 h-4" />
          <span>4. قواعد اللعب وقوانين طنجة المخصصة</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={draftRules.extraTurnOnSix ?? true}
              onChange={(e) =>
                setDraftRules((prev) => ({ ...prev, extraTurnOnSix: e.target.checked }))
              }
              className="mt-0.5 accent-purple-500 cursor-pointer"
            />
            <div className="flex flex-col">
              <span className="text-xs font-bold text-white">رمية إضافية عند رقم 6</span>
              <span className="text-[11px] text-slate-400">
                الحصول على رمية نرد إضافية بعد تحريك الستة
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={draftRules.allOutSixMovesTwelve}
              onChange={(e) =>
                setDraftRules((prev) => ({
                  ...prev,
                  allOutSixMovesTwelve: e.target.checked,
                }))
              }
              className="mt-0.5 accent-purple-500 cursor-pointer"
            />
            <div className="flex flex-col">
              <span className="text-xs font-bold text-white">الستة تساوي 12 (عند خروج 4 بيادق)</span>
              <span className="text-[11px] text-slate-400">
                حركة 12 خطوة سريعة إذا خرجت جميع البيادق من القاعدة
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={draftRules.threeSixesPenalty}
              onChange={(e) =>
                setDraftRules((prev) => ({
                  ...prev,
                  threeSixesPenalty: e.target.checked,
                }))
              }
              className="mt-0.5 accent-purple-500 cursor-pointer"
            />
            <div className="flex flex-col">
              <span className="text-xs font-bold text-white">عقوبة ثلاث ستات متتالية</span>
              <span className="text-[11px] text-slate-400">
                إرجاع آخر بيدق متحرك للقاعدة (إلا في الأمان)
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={draftRules.safeSquaresEnabled ?? true}
              onChange={(e) =>
                setDraftRules((prev) => ({
                  ...prev,
                  safeSquaresEnabled: e.target.checked,
                }))
              }
              className="mt-0.5 accent-purple-500 cursor-pointer"
            />
            <div className="flex flex-col">
              <span className="text-xs font-bold text-white">حماية مربعات الأمان (Safe Squares)</span>
              <span className="text-[11px] text-slate-400">
                حماية البيادق من الأسر داخل الخانات الآمنة
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={draftRules.mandatoryCapture}
              onChange={(e) =>
                setDraftRules((prev) => ({
                  ...prev,
                  mandatoryCapture: e.target.checked,
                }))
              }
              className="mt-0.5 accent-purple-500 cursor-pointer"
            />
            <div className="flex flex-col">
              <span className="text-xs font-bold text-white">الأسر الإجباري (الكولان الإلزامي)</span>
              <span className="text-[11px] text-slate-400">
                إلزام اللاعب بأسر بيدق الخصم عند توفر حركة أسر
              </span>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={draftRules.penalizeMissedCapture}
              onChange={(e) =>
                setDraftRules((prev) => ({
                  ...prev,
                  penalizeMissedCapture: e.target.checked,
                }))
              }
              className="mt-0.5 accent-purple-500 cursor-pointer"
            />
            <div className="flex flex-col">
              <span className="text-xs font-bold text-white">عقوبة النفخ عند تجاهل الأسر</span>
              <span className="text-[11px] text-slate-400">
                إرجاع البيدق الذي تجاهل الأسر إلى القاعدة فوراً
              </span>
            </div>
          </label>

          {/* Capture Bonus Steps Selector */}
          <div className="flex flex-col gap-1.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/10">
            <span className="text-xs font-bold text-white">مكافأة الأسر (Capture Bonus Steps):</span>
            <div className="flex items-center gap-1.5">
              {[20, 10, 0].map((b) => (
                <button
                  key={b}
                  type="button"
                  disabled={!canEdit}
                  onClick={() =>
                    setDraftRules((prev) => ({ ...prev, captureBonusSteps: b }))
                  }
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                    draftRules.captureBonusSteps === b
                      ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white border-purple-300/40'
                      : 'bg-[#060A1B]/70 text-slate-400 border-white/10 hover:text-white'
                  }`}
                >
                  {b === 0 ? 'بدون مكافأة' : `+${b} خطوة`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Turn Timer & Timeout Settings */}
      <div className="flex flex-col gap-2.5 glass-card rounded-2xl p-3.5">
        <div className="flex items-center gap-2 text-purple-300 text-xs font-black">
          <Timer className="w-4 h-4" />
          <span>
            {lang === 'darija'
              ? '5. وقت الدور وعقوبة التأخير'
              : '5. مدة الدور وتصرف انتهاء الوقت'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] text-slate-300 font-bold">وقت كل دور (مدة التفكير):</span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { sec: 15, label: '15 ثانية (سريع ⚡)' },
                { sec: 30, label: '30 ثانية (قياسي ⏱️)' },
              ].map(({ sec, label }) => (
                <button
                  key={sec}
                  type="button"
                  disabled={!canEdit}
                  onClick={() =>
                    setDraftRules((prev) => ({
                      ...prev,
                      turnDurationSeconds: sec,
                    }))
                  }
                  className={`py-2 px-2 rounded-xl border text-xs font-black transition-colors cursor-pointer tabular-nums text-center ${
                    (draftRules.turnDurationSeconds || 30) === sec
                      ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white border-purple-300/40 shadow'
                      : 'bg-white/5 text-slate-300 border-white/10 hover:border-purple-400/40'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] text-slate-300 font-bold">عند نفاد الوقت:</span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() =>
                  setDraftRules((prev) => ({
                    ...prev,
                    timeoutBehavior: 'auto_move',
                  }))
                }
                className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  (draftRules.timeoutBehavior || 'auto_move') === 'auto_move'
                    ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white border-purple-300/40 font-black'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:border-purple-400/40'
                }`}
              >
                لعب تلقائي (Auto)
              </button>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() =>
                  setDraftRules((prev) => ({
                    ...prev,
                    timeoutBehavior: 'pass',
                  }))
                }
                className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  draftRules.timeoutBehavior === 'pass'
                    ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white border-purple-300/40 font-black'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:border-purple-400/40'
                }`}
              >
                تمرير الدور (Pass)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons: Reset to Defaults & Save Settings */}
      {canEdit && (
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة القواعد الافتراضية</span>
          </button>

          <button
            type="button"
            onClick={handleSaveSettings}
            className="py-2.5 px-6 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:brightness-110 text-white font-black text-sm flex items-center gap-2 cursor-pointer shadow-[0_8px_24px_rgba(139,92,246,0.4)] transition-transform active:scale-95"
          >
            {saveSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>تم الحفظ بنجاح!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>حفظ إعدادات الطاولة</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
