import React, { useEffect } from 'react';
import { X, Smartphone, WifiOff, ChevronLeft } from 'lucide-react';
import { GameModeType } from '../shared/parchisiEngine';
import { soundFX } from '../utils/soundSynthesizer';

interface PassAndPlayModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMode: (modeType: GameModeType) => void;
  lang?: 'darija' | 'msa';
}

interface OfflineModeOption {
  modeType: GameModeType;
  testId: string;
  titleAr: string;
  codeLabel: string;
  subtitleDarija: string;
  subtitleMSA: string;
  emoji: string;
  cardClasses: string;
  iconBgClasses: string;
  accentDotHexes: string[];
  teamDividerAfter?: number;
}

const OFFLINE_MODE_OPTIONS: OfflineModeOption[] = [
  {
    modeType: '1v1_classic',
    testId: 'pass-and-play-mode-1v1',
    titleAr: '1 ضد 1',
    codeLabel: '1v1',
    subtitleDarija: '2 لاعبين على نفس الهاتف · 8 بيادق لكل لاعب',
    subtitleMSA: 'لاعبان على جهاز واحد · 8 بيادق لكل لاعب',
    emoji: '⚔️',
    cardClasses:
      'from-[#231245]/90 via-[#151238]/95 to-[#0C102B]/95 border-pink-400/55 hover:border-pink-300 shadow-[0_8px_24px_rgba(236,72,153,0.18)] hover:shadow-[0_0_26px_rgba(236,72,153,0.38)]',
    iconBgClasses: 'bg-pink-500/20 border-pink-400/45',
    accentDotHexes: ['#3B82F6', '#EAB308', '#EF4444', '#10B981'],
    teamDividerAfter: 2,
  },
  {
    modeType: '2v2_team',
    testId: 'pass-and-play-mode-2v2',
    titleAr: '2 ضد 2',
    codeLabel: '2v2',
    subtitleDarija: '4 لاعبين (فريقان من لاعبين) على نفس الهاتف',
    subtitleMSA: '4 لاعبين (فريقان) على جهاز واحد · لعب جماعي',
    emoji: '🤝',
    cardClasses:
      'from-[#0E2548]/90 via-[#0C1B3B]/95 to-[#0A112A]/95 border-cyan-400/55 hover:border-cyan-300 shadow-[0_8px_24px_rgba(34,211,238,0.16)] hover:shadow-[0_0_26px_rgba(34,211,238,0.36)]',
    iconBgClasses: 'bg-cyan-500/20 border-cyan-400/45',
    accentDotHexes: ['#3B82F6', '#10B981', '#EAB308', '#EF4444'],
    teamDividerAfter: 2,
  },
  {
    modeType: '3p_guard',
    testId: 'pass-and-play-mode-l3assas',
    titleAr: '3 لاعبين + العساس',
    codeLabel: 'L3ASSAS+3',
    subtitleDarija: '3 لاعبين + العساس الآلي على نفس الهاتف',
    subtitleMSA: '3 لاعبين + العساس الآلي على جهاز واحد',
    emoji: '🥷',
    cardClasses:
      'from-[#1E1348]/90 via-[#141039]/95 to-[#0B0F2A]/95 border-purple-400/60 hover:border-purple-300 shadow-[0_8px_24px_rgba(168,85,247,0.2)] hover:shadow-[0_0_28px_rgba(168,85,247,0.42)]',
    iconBgClasses: 'bg-purple-500/20 border-purple-400/45',
    accentDotHexes: ['#EAB308', '#10B981', '#EF4444', '#3B82F6'],
    teamDividerAfter: 3,
  },
  {
    modeType: '4p_ffa',
    testId: 'pass-and-play-mode-4p',
    titleAr: '4 لاعبين',
    codeLabel: 'PLAYERS 4',
    subtitleDarija: '4 لاعبين كل واحد لنفسه على نفس الهاتف',
    subtitleMSA: '4 لاعبين مواجهة مفتوحة على جهاز واحد',
    emoji: '👑',
    cardClasses:
      'from-[#261F33]/90 via-[#181632]/95 to-[#0C1028]/95 border-amber-400/55 hover:border-amber-300 shadow-[0_8px_24px_rgba(245,158,11,0.16)] hover:shadow-[0_0_26px_rgba(251,191,36,0.35)]',
    iconBgClasses: 'bg-amber-500/20 border-amber-400/45',
    accentDotHexes: ['#3B82F6', '#EAB308', '#10B981', '#EF4444'],
  },
];

export const PassAndPlayModeModal: React.FC<PassAndPlayModeModalProps> = ({
  isOpen,
  onClose,
  onSelectMode,
  lang = 'darija',
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pass-and-play-modal-title"
      data-testid="pass-and-play-mode-modal"
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-[#030718]/80 backdrop-blur-2xl animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-3xl bg-[#0B122B]/95 backdrop-blur-2xl border border-purple-400/50 shadow-[0_24px_70px_rgba(2,6,23,0.92),0_0_44px_rgba(168,85,247,0.3)] overflow-hidden"
      >
        {/* Top Neon Energy Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-purple-400/80 to-transparent"
        />

        {/* Header */}
        <div className="px-5 pt-5 pb-3.5 border-b border-white/10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600/35 to-fuchsia-600/30 border border-purple-300/45 shadow-[0_0_20px_rgba(168,85,247,0.35)] flex items-center justify-center shrink-0 relative">
              <Smartphone className="w-5 h-5 text-purple-100" />
              <WifiOff className="w-3 h-3 text-cyan-300 absolute -bottom-0.5 -left-0.5 bg-[#0B122B] rounded-full p-[1px]" />
            </div>
            <div className="flex flex-col text-right min-w-0">
              <h2
                id="pass-and-play-modal-title"
                className="text-base sm:text-lg font-black text-white leading-tight truncate"
              >
                لعب في هاتف واحد • Pass &amp; Play
              </h2>
              <p className="text-[11px] sm:text-xs font-semibold text-purple-200/85 mt-0.5">
                {lang === 'darija'
                  ? 'اختر النمط وابدأ اللعب فوراً مع أصدقائك بدون أنترنت'
                  : 'اختر نمط اللعب المحلي للبدء فوراً على نفس الجهاز بدون إنترنت'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="close-pass-and-play-modal"
            aria-label="إغلاق"
            className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/12 border border-white/12 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Offline Pass & Play Modes */}
        <div className="p-4 flex flex-col gap-2.5">
          {OFFLINE_MODE_OPTIONS.map((option) => (
            <button
              key={option.modeType}
              type="button"
              data-testid={option.testId}
              onClick={() => {
                soundFX.playGoalFanfare();
                onSelectMode(option.modeType);
              }}
              className={`group w-full min-h-[74px] px-3.5 py-3 rounded-2xl bg-gradient-to-l border text-right flex items-center justify-between gap-3 cursor-pointer transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] ${option.cardClasses}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center text-2xl shrink-0 transition-transform group-hover:scale-105 ${option.iconBgClasses}`}
                >
                  <span aria-hidden="true">{option.emoji}</span>
                </div>

                <div className="flex flex-col text-right min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-sm sm:text-base font-black text-white leading-tight">
                      {option.titleAr}
                    </span>
                    <span
                      dir="ltr"
                      className="text-xs font-mono font-black text-purple-200/90 tracking-wider"
                    >
                      ({option.codeLabel})
                    </span>
                  </div>

                  <span className="text-[11px] sm:text-xs font-semibold text-slate-300 mt-0.5 leading-snug">
                    {lang === 'darija' ? option.subtitleDarija : option.subtitleMSA}
                  </span>

                  {/* Subtle Color Composition Swatches */}
                  <div className="flex items-center gap-1.5 mt-1.5" aria-hidden="true">
                    {option.accentDotHexes.map((hex, idx) => (
                      <React.Fragment key={`${option.modeType}-dot-${idx}`}>
                        {option.teamDividerAfter === idx && (
                          <span className="text-[9px] font-black text-slate-400 mx-0.5">
                            {option.modeType === '3p_guard' ? '+' : 'VS'}
                          </span>
                        )}
                        <span
                          className="w-2.5 h-2.5 rounded-full ring-1 ring-white/40 shadow-sm"
                          style={{ backgroundColor: hex }}
                        />
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>

              <div className="w-9 h-9 rounded-xl bg-white/[0.07] group-hover:bg-purple-500/30 border border-white/15 group-hover:border-purple-300/60 text-purple-200 flex items-center justify-center shrink-0 transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
