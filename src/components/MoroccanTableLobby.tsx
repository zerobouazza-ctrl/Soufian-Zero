import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowRight,
  HelpCircle,
  X,
  Loader2,
} from 'lucide-react';
import {
  GEM_STAKE_TIERS,
  GemStakeTierConfig,
  TableTierId,
  GameVariant,
} from '../shared/tableTiers';
import type { TableTierOverrideConfig } from '../shared/appConfigTypes';
import { GameRoomState, GameModeType } from '../shared/parchisiEngine';
import { BRAND_LOGO_EMBLEM } from './StartupIntroFlow';
import { soundFX } from '../utils/soundSynthesizer';

interface MoroccanTableLobbyProps {
  initialMode: 2 | 3 | 4;
  initialGameModeType?: GameModeType;
  playerCoins: number;
  playerGems: number;
  playerLevel: number;
  playerXp: number;
  playerName: string;
  playerAvatar: string;
  lang: 'darija' | 'msa';
  onClose: () => void;
  onEnterTable: (params: {
    mode: 2 | 3 | 4;
    gameModeType?: GameModeType;
    tableTierId: TableTierId;
    stakeGems?: number;
    gameVariant: GameVariant;
    turnDurationSeconds?: 15 | 30;
  }) => Promise<{ success: boolean; message?: string }>;
  onOpenShop: () => void;
  onClaimTestGems?: () => void;
  onJoinByRoomCode?: (code: string) => Promise<{
    ok: boolean;
    statusType: 'success' | 'invalid' | 'full' | 'error';
    message: string;
  }>;
  activeRoomState: GameRoomState | null;
  onReturnToGame: () => void;
  enabledModes?: GameModeType[];
  onOpenDiceSkins?: () => void;
  activeDiceSkinName?: string | null;
  tierOverrides?: Partial<Record<TableTierId, TableTierOverrideConfig>>;
}

// Luminous Multi-Faceted Blue Diamond Gem SVG (Hero & Peek Cards)
const LuminousBlueDiamond: React.FC<{ sizeClass?: string; dimmed?: boolean }> = ({
  sizeClass = 'w-32 h-32 sm:w-36 sm:h-36',
  dimmed = false,
}) => (
  <div className={`relative flex items-center justify-center shrink-0 ${sizeClass}`}>
    {/* Radiant cyan/azure backdrop glow */}
    {!dimmed && (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 rounded-full bg-cyan-400/30 blur-2xl"
      />
    )}

    {/* Subtle sparkling particles around hero diamond */}
    {!dimmed && (
      <>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-4 w-1.5 h-1.5 rounded-full bg-cyan-200 shadow-[0_0_8px_#67E8F9] animate-pulse"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-5 right-3 w-1 h-1 rounded-full bg-white shadow-[0_0_8px_#FFFFFF] animate-pulse"
          style={{ animationDelay: '0.4s' }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-5 left-2 w-1 h-1 rounded-full bg-sky-300 shadow-[0_0_8px_#38BDF8] animate-pulse"
          style={{ animationDelay: '0.8s' }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 right-5 w-1.5 h-1.5 rounded-full bg-cyan-100 shadow-[0_0_10px_#A5F3FC] animate-pulse"
          style={{ animationDelay: '1.1s' }}
        />
      </>
    )}

    <svg
      viewBox="0 0 120 110"
      className={`relative z-10 w-full h-full ${
        dimmed
          ? 'opacity-65'
          : 'drop-shadow-[0_0_24px_rgba(56,189,248,0.75)]'
      }`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="gemCrownTop" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ECFEFF" />
          <stop offset="45%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="gemCrownLeft" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="gemCrownRight" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id="gemPavilionCenter" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="45%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="gemPavilionLeft" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="60%" stopColor="#0369A1" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id="gemPavilionRight" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="60%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E1B4B" />
        </linearGradient>
      </defs>

      {/* Crown Table (Top Center) */}
      <polygon points="35,14 85,14 74,38 46,38" fill="url(#gemCrownTop)" />
      {/* Crown Left & Right Bevels */}
      <polygon points="35,14 11,42 46,38" fill="url(#gemCrownLeft)" />
      <polygon points="85,14 109,42 74,38" fill="url(#gemCrownRight)" />
      {/* Subtle Inner Crown Highlight Facets */}
      <polygon points="35,14 46,38 60,14" fill="#FFFFFF" opacity="0.42" />
      <polygon points="60,14 74,38 85,14" fill="#E0F2FE" opacity="0.28" />

      {/* Pavilion Left Outer */}
      <polygon points="11,42 46,38 60,98" fill="url(#gemPavilionLeft)" />
      {/* Pavilion Center */}
      <polygon points="46,38 74,38 60,98" fill="url(#gemPavilionCenter)" />
      {/* Pavilion Right Outer */}
      <polygon points="74,38 109,42 60,98" fill="url(#gemPavilionRight)" />

      {/* Luminous Specular Reflections */}
      <polygon points="46,38 60,38 60,98" fill="#BAE6FD" opacity="0.45" />
      <polygon points="11,42 32,40 60,98" fill="#67E8F9" opacity="0.22" />
      <polygon points="88,40 109,42 60,98" fill="#93C5FD" opacity="0.22" />

      {/* Crisp Crystalline Facet Edges */}
      <polygon
        points="35,14 85,14 109,42 60,98 11,42"
        fill="none"
        stroke="#E0F2FE"
        strokeWidth="1.6"
        strokeLinejoin="round"
        opacity="0.9"
      />
      <line x1="11" y1="42" x2="109" y2="42" stroke="#BAE6FD" strokeWidth="1.1" opacity="0.7" />
      <line x1="35" y1="14" x2="46" y2="38" stroke="#FFFFFF" strokeWidth="1" opacity="0.7" />
      <line x1="85" y1="14" x2="74" y2="38" stroke="#E0F2FE" strokeWidth="1" opacity="0.65" />
      <line x1="46" y1="38" x2="60" y2="98" stroke="#E0F2FE" strokeWidth="1" opacity="0.6" />
      <line x1="74" y1="38" x2="60" y2="98" stroke="#BAE6FD" strokeWidth="1" opacity="0.55" />
    </svg>
  </div>
);

// Compact Header Gem & Coin Icons
const HeaderGemIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 drop-shadow-[0_0_6px_rgba(56,189,248,0.85)]" aria-hidden="true">
    <defs>
      <linearGradient id="lobbyHeaderGem" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#E0F2FE" />
        <stop offset="45%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#1D4ED8" />
      </linearGradient>
    </defs>
    <polygon points="6,4 18,4 22,9.5 12,21 2,9.5" fill="url(#lobbyHeaderGem)" stroke="#BAE6FD" strokeWidth="1" strokeLinejoin="round" />
    <line x1="2" y1="9.5" x2="22" y2="9.5" stroke="#E0F2FE" strokeWidth="0.9" />
  </svg>
);

const HeaderCoinIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 drop-shadow-[0_1px_6px_rgba(250,204,21,0.6)]" aria-hidden="true">
    <defs>
      <radialGradient id="lobbyHeaderCoin" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FEF9C3" />
        <stop offset="48%" stopColor="#FACC15" />
        <stop offset="85%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#92400E" />
      </radialGradient>
    </defs>
    <circle cx="12" cy="12" r="9.5" fill="url(#lobbyHeaderCoin)" stroke="#FEF08A" strokeWidth="1.1" />
    <circle cx="12" cy="12" r="6" fill="none" stroke="#92400E" strokeWidth="1" opacity="0.65" />
  </svg>
);

// Subtle 4-point sparkle flare for the CTA button corners
const ButtonSparkle: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 24 24" className={`pointer-events-none ${className}`} aria-hidden="true">
    <path
      d="M12 1 L14.1 9.9 L23 12 L14.1 14.1 L12 23 L9.9 14.1 L1 12 L9.9 9.9 Z"
      fill="#FFFFFF"
    />
  </svg>
);

export const MoroccanTableLobby: React.FC<MoroccanTableLobbyProps> = ({
  initialMode,
  initialGameModeType,
  playerCoins,
  playerGems,
  lang,
  onClose,
  onEnterTable,
  onOpenShop,
  onClaimTestGems,
  activeRoomState,
  onReturnToGame,
  enabledModes,
}) => {
  const allowedModes: GameModeType[] =
    enabledModes && enabledModes.length > 0
      ? enabledModes
      : ['1v1_classic', '2v2_team', '3p_guard', '4p_ffa'];

  const resolvedGameModeType: GameModeType = (() => {
    const candidate = initialGameModeType
      ? initialGameModeType
      : initialMode === 2
      ? '1v1_classic'
      : initialMode === 3
      ? '3p_guard'
      : '4p_ffa';
    return allowedModes.includes(candidate) ? candidate : allowedModes[0];
  })();

  const resolvedMode: 2 | 3 | 4 =
    resolvedGameModeType === '1v1_classic'
      ? 2
      : resolvedGameModeType === '3p_guard'
      ? 3
      : resolvedGameModeType === '2v2_team' || resolvedGameModeType === '4p_ffa'
      ? 4
      : initialMode || 2;

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [showInfoModal, setShowInfoModal] = useState<boolean>(false);
  const [showShowcaseModal, setShowShowcaseModal] = useState<boolean>(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState<number>(0);

  const totalTiers = GEM_STAKE_TIERS.length;
  const currentTier: GemStakeTierConfig = GEM_STAKE_TIERS[activeIndex] || GEM_STAKE_TIERS[0];
  const nextIndex = (activeIndex + 1) % totalTiers;
  const nextTier: GemStakeTierConfig = GEM_STAKE_TIERS[nextIndex];
  const hasEnoughGems = playerGems >= currentTier.stakeGems;
  const shortfall = Math.max(0, currentTier.stakeGems - playerGems);

  const handlePrevTier = useCallback(() => {
    soundFX.playSafeSquareChime();
    setActiveIndex((prev) => (prev > 0 ? prev - 1 : totalTiers - 1));
  }, [totalTiers]);

  const handleNextTier = useCallback(() => {
    soundFX.playSafeSquareChime();
    setActiveIndex((prev) => (prev < totalTiers - 1 ? prev + 1 : 0));
  }, [totalTiers]);

  // Keyboard navigation for desktop & accessibility
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showInfoModal || showShowcaseModal) {
        if (e.key === 'Escape') {
          setShowInfoModal(false);
          setShowShowcaseModal(false);
        }
        return;
      }
      if (e.key === 'ArrowLeft') handlePrevTier();
      else if (e.key === 'ArrowRight') handleNextTier();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrevTier, handleNextTier, showInfoModal, showShowcaseModal]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
    setDragOffsetX(0);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const delta = e.touches[0].clientX - touchStartX;
    setDragOffsetX(Math.max(-90, Math.min(90, delta)));
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const diff = touchStartX - e.changedTouches[0].clientX;
    if (diff > 42) {
      handleNextTier();
    } else if (diff < -42) {
      handlePrevTier();
    }
    setTouchStartX(null);
    setDragOffsetX(0);
  };

  const handleEnterSelectedTier = async (tier: GemStakeTierConfig = currentTier) => {
    if (isSubmitting) return;

    if (playerGems < tier.stakeGems) {
      const missing = tier.stakeGems - playerGems;
      setErrorToast(
        lang === 'darija'
          ? `ما كافينكش الجواهر! خاصك ${tier.displayValue} جوهرة (ناقصك ${missing.toLocaleString()} جوهرة).`
          : `رصيد الجواهر غير كافٍ! رهان الدخول ${tier.displayValue} جوهرة (ينقصك ${missing.toLocaleString()} جوهرة).`
      );
      setTimeout(() => setErrorToast(null), 4500);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onEnterTable({
        mode: resolvedMode,
        gameModeType: resolvedGameModeType,
        tableTierId: tier.tableTierId,
        stakeGems: tier.stakeGems,
        gameVariant: 'classic',
        turnDurationSeconds: 30,
      });
      if (!res.success && res.message) {
        setErrorToast(res.message);
        setTimeout(() => setErrorToast(null), 4500);
      }
    } catch {
      setErrorToast(
        lang === 'darija'
          ? 'تعذر الاتصال بالخادم للدخول إلى الطاولة. يرجى المحاولة ثانية.'
          : 'تعذر الاتصال بالخادم. يرجى إعادة المحاولة.'
      );
      setTimeout(() => setErrorToast(null), 4500);
    } finally {
      setIsSubmitting(false);
    }
  };

  const modeHeading =
    resolvedGameModeType === '1v1_classic'
      ? 'ON 1 CLASSIC • 8 PAWNS EACH 1'
      : resolvedGameModeType === '2v2_team'
      ? '2 VS 2 TEAM • PARTNER MATCH'
      : resolvedGameModeType === '3p_guard'
      ? '3 PLAYERS + L3ASSAS'
      : '4 PLAYERS • FREE FOR ALL';

  const modeSubtitle =
    resolvedGameModeType === '1v1_classic'
      ? '8 بيادق لكل لاعب — السنطويلة (12 خطوة) إجبارية عند خروج الكل'
      : resolvedGameModeType === '2v2_team'
      ? 'لعب جماعي بالفرق — فوز الفريق باكتمال بيادق الشريكين'
      : resolvedGameModeType === '3p_guard'
      ? 'العساس يحمي خانات الأمان 12، 29، 46، 63'
      : 'بطولة طنجة الكبرى — 4 لاعبين بقواعد الشمالي الأصيلة';

  return (
    <div
      className="relative w-full min-h-screen bg-[#070B20] text-slate-100 flex flex-col items-center justify-between select-none overflow-x-hidden font-display"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 50% 56%, rgba(88, 28, 135, 0.34) 0%, rgba(16, 22, 58, 0.92) 48%, rgba(6, 9, 26, 1) 100%)',
      }}
    >
      {/* Subtle Cosmic Starlight Field */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(1.5px 1.5px at 18% 26%, rgba(255,255,255,0.6) 50%, transparent 100%), radial-gradient(1px 1px at 82% 20%, rgba(165,243,252,0.7) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 22% 72%, rgba(216,180,254,0.5) 50%, transparent 100%), radial-gradient(1px 1px at 78% 66%, rgba(255,255,255,0.55) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 50% 88%, rgba(125,211,252,0.45) 50%, transparent 100%)',
        }}
      />

      {/* Floating Error Toast */}
      {errorToast && (
        <div
          dir="rtl"
          role="alert"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-2xl bg-[#111738]/95 backdrop-blur-xl border border-rose-400/60 text-rose-100 text-xs sm:text-sm font-bold shadow-[0_12px_32px_rgba(244,63,94,0.3)] flex items-center gap-2 max-w-[92%] text-center"
        >
          <span>⚠️</span>
          <span>{errorToast}</span>
        </div>
      )}

      {/* 1. TOP HEADER BAR */}
      <header
        dir="ltr"
        className="relative z-30 w-full max-w-md px-3.5 pt-3.5 pb-2.5 flex items-center justify-between gap-2"
      >
        {/* Left: Help / Info Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playSafeSquareChime();
            setShowInfoModal(true);
          }}
          data-testid="lobby-help-button"
          className="w-11 h-11 rounded-2xl bg-[#10183A]/85 hover:bg-[#16214D] backdrop-blur-xl border border-white/15 hover:border-purple-400/55 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer active:scale-95 transition-all shrink-0 shadow-[0_4px_16px_rgba(3,7,22,0.5)]"
          title="معلومات الطاولات"
          aria-label="معلومات الطاولات"
        >
          <HelpCircle className="w-5 h-5 stroke-[1.9]" />
        </button>

        {/* Center: Gems & Coins Balances */}
        <div className="flex items-center gap-2 tabular-nums">
          <button
            type="button"
            onClick={onOpenShop}
            data-testid="lobby-gems-balance"
            className="h-10 px-3 rounded-2xl bg-[#0F1738]/90 hover:bg-[#162250] backdrop-blur-xl border border-cyan-400/25 hover:border-cyan-300/60 flex items-center gap-2 cursor-pointer transition-all active:scale-95 shadow-[0_4px_14px_rgba(3,7,22,0.5)]"
            title="شحن الجواهر"
          >
            <span className="text-xs sm:text-sm font-black text-white">
              {playerGems.toLocaleString()}
            </span>
            <HeaderGemIcon />
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            data-testid="lobby-coins-balance"
            className="h-10 px-3 rounded-2xl bg-[#0F1738]/90 hover:bg-[#162250] backdrop-blur-xl border border-white/15 hover:border-purple-400/50 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 shadow-[0_4px_14px_rgba(3,7,22,0.5)]"
            title="شحن القطع الذهبية"
          >
            <Plus className="w-3.5 h-3.5 text-slate-300 shrink-0" />
            <span className="text-xs sm:text-sm font-black text-white">
              {playerCoins.toLocaleString()}
            </span>
            <HeaderCoinIcon />
          </button>
        </div>

        {/* Right: Crest Emblem + Back Arrow */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-10 px-2 rounded-2xl bg-[#10183A]/90 border border-white/15 flex items-center justify-center shadow-[0_4px_16px_rgba(3,7,22,0.5)]">
            <img
              src={BRAND_LOGO_EMBLEM}
              alt="PARCHISI CHAMALI — TANGIER"
              className="h-7 sm:h-8 w-auto object-contain drop-shadow-[0_2px_8px_rgba(30,58,138,0.55)]"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="lobby-back-button"
            className="w-11 h-11 rounded-2xl bg-[#10183A]/85 hover:bg-[#16214D] backdrop-blur-xl border border-white/15 hover:border-purple-400/55 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer active:scale-95 transition-all shrink-0 shadow-[0_4px_16px_rgba(3,7,22,0.5)]"
            title="رجوع"
            aria-label="رجوع"
          >
            <ArrowRight className="w-5 h-5 stroke-[2.2]" />
          </button>
        </div>
      </header>

      {/* Active Match Quick Resume (only if a match is currently playing) */}
      {activeRoomState && activeRoomState.status === 'PLAYING' && (
        <div className="w-full max-w-md px-4 pt-1 z-30">
          <div className="w-full px-3.5 py-2 rounded-2xl bg-[#0F1B3F]/90 backdrop-blur-xl border border-emerald-400/50 text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-bold tabular-nums">
                {lang === 'darija'
                  ? `ماتش جاري: طابلة ${activeRoomState.roomCode}`
                  : `مباراة جارية: طاولة ${activeRoomState.roomCode}`}
              </span>
            </div>
            <button
              type="button"
              onClick={onReturnToGame}
              className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
            >
              {lang === 'darija' ? 'رجوع للماتش' : 'العودة'}
            </button>
          </div>
        </div>
      )}

      {/* 2. MODE DESCRIPTION & 'طاولة العرض' BUTTON */}
      <section className="relative z-20 w-full max-w-md px-4 pt-3 pb-2 flex flex-col items-center text-center gap-2">
        <div className="flex flex-col items-center gap-1">
          <h1
            dir="ltr"
            data-testid="lobby-mode-title"
            className="text-xs sm:text-sm font-black tracking-[0.06em] text-[#A89CF8] uppercase"
          >
            {modeHeading}
          </h1>
          <p
            dir="rtl"
            data-testid="lobby-mode-subtitle"
            className="text-xs sm:text-[13px] font-semibold text-[#38BDF8] leading-relaxed"
          >
            {modeSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFX.playSafeSquareChime();
            setShowShowcaseModal(true);
          }}
          data-testid="lobby-showcase-table-button"
          className="mt-2 min-w-[184px] min-h-[44px] px-7 py-2 rounded-2xl bg-[#10183A]/80 hover:bg-[#172352]/90 backdrop-blur-xl border border-white/15 hover:border-purple-400/50 text-slate-200 hover:text-white text-sm sm:text-base font-bold shadow-[0_6px_22px_rgba(3,7,22,0.55)] cursor-pointer transition-all active:scale-95"
        >
          طاولة العرض
        </button>
      </section>

      {/* 3. CENTERED, ENLARGED GEM STAKE CAROUSEL (SOLE MAIN FOCAL POINT) */}
      <main
        dir="ltr"
        data-testid="gem-stake-carousel"
        className="relative z-20 w-full max-w-md flex-1 flex flex-col items-center justify-center px-3 pb-8 pt-2 overflow-hidden touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="relative w-full flex items-center justify-center">
          {/* Subtle Right Peek of Next Stake Card */}
          <button
            type="button"
            onClick={handleNextTier}
            data-testid="gem-carousel-peek-next"
            aria-label={`الانتقال إلى ${nextTier.displayValue} جوهرة`}
            className="hidden sm:flex sm:flex-col items-center justify-between absolute right-[-118px] top-1/2 -translate-y-1/2 w-[210px] rounded-[24px] p-[1.5px] bg-gradient-to-b from-purple-500/45 via-indigo-500/35 to-cyan-400/45 opacity-45 hover:opacity-70 scale-[0.78] transition-all duration-300 cursor-pointer select-none z-10"
          >
            <div className="w-full rounded-[22.5px] bg-[#0B112E]/92 backdrop-blur-xl px-4 py-5 flex flex-col items-center gap-2.5 border border-white/10">
              <LuminousBlueDiamond sizeClass="w-16 h-16" dimmed />
              <div className="flex flex-col items-center">
                <span className="text-2xl font-black text-slate-200 tabular-nums leading-none">
                  {nextTier.displayValue}
                </span>
                <span className="text-xs font-bold text-slate-400 mt-1">جوهرة</span>
              </div>
              <div className="w-full py-2 rounded-xl bg-purple-600/55 border border-purple-300/30 text-white/80 text-xs font-black">
                العب الآن
              </div>
            </div>
          </button>

          {/* Mobile Compact Peek Card on Far Right */}
          <button
            type="button"
            onClick={handleNextTier}
            aria-label={`الانتقال إلى ${nextTier.displayValue} جوهرة`}
            className="flex sm:hidden flex-col items-center justify-between absolute right-[-84px] top-1/2 -translate-y-1/2 w-[142px] rounded-[20px] p-[1.5px] bg-gradient-to-b from-purple-500/40 via-indigo-500/30 to-cyan-400/40 opacity-40 scale-[0.82] transition-all duration-300 cursor-pointer select-none z-10"
          >
            <div className="w-full rounded-[18.5px] bg-[#0B112E]/92 backdrop-blur-xl px-3 py-4 flex flex-col items-center gap-2 border border-white/10">
              <LuminousBlueDiamond sizeClass="w-12 h-12" dimmed />
              <div className="flex flex-col items-center">
                <span className="text-lg font-black text-slate-200 tabular-nums leading-none">
                  {nextTier.displayValue}
                </span>
                <span className="text-[10px] font-bold text-slate-400 mt-0.5">جوهرة</span>
              </div>
              <div className="w-full py-1.5 rounded-lg bg-purple-600/50 border border-purple-300/25 text-white/75 text-[10px] font-black">
                العب الآن
              </div>
            </div>
          </button>

          {/* Main Active Gem Stake Card + Left/Right Floating Arrows */}
          <div className="relative z-20 w-[78%] max-w-[300px] sm:max-w-[320px] flex items-center justify-center">
            {/* Glowing Left (<) Navigation Arrow */}
            <button
              type="button"
              onClick={handlePrevTier}
              data-testid="gem-carousel-prev-btn"
              aria-label="الرهان السابق"
              className="absolute -left-5 sm:-left-6 top-[56%] -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-[#17224E]/90 hover:bg-[#22326E] backdrop-blur-xl border border-cyan-300/60 text-white flex items-center justify-center cursor-pointer active:scale-90 transition-all shadow-[0_0_22px_rgba(56,189,248,0.45)]"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
            </button>

            {/* Glowing Right (>) Navigation Arrow */}
            <button
              type="button"
              onClick={handleNextTier}
              data-testid="gem-carousel-next-btn"
              aria-label="الرهان التالي"
              className="absolute -right-5 sm:-right-6 top-[56%] -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-[#17224E]/90 hover:bg-[#22326E] backdrop-blur-xl border border-cyan-300/60 text-white flex items-center justify-center cursor-pointer active:scale-90 transition-all shadow-[0_0_22px_rgba(56,189,248,0.45)]"
            >
              <ChevronRight className="w-5 h-5 stroke-[2.5]" />
            </button>

            {/* Double-Bordered Dark-Purple / Cyan Glassmorphic Focal Card */}
            <div
              key={currentTier.id}
              data-testid="gem-stake-active-card"
              style={{
                transform: dragOffsetX !== 0 ? `translateX(${dragOffsetX * 0.4}px)` : undefined,
                transition: dragOffsetX === 0 ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
              }}
              className="w-full rounded-[32px] p-[2px] bg-gradient-to-b from-[#7C3AED] via-[#4F46E5] to-[#2DD4BF] shadow-[0_0_48px_rgba(56,189,248,0.28),0_0_72px_rgba(139,92,246,0.34)]"
            >
              <div className="w-full rounded-[30px] p-2 bg-[#0A0F2A]/88 backdrop-blur-2xl">
                <div className="relative w-full rounded-[24px] px-5 pt-7 pb-6 bg-gradient-to-b from-[#2A1B59]/92 via-[#151844]/95 to-[#0C193E]/96 border border-cyan-300/55 shadow-[inset_0_1px_1px_rgba(255,255,255,0.22),inset_0_0_24px_rgba(56,189,248,0.12)] flex flex-col items-center text-center">
                  {/* Large Luminous Blue Diamond Icon */}
                  <LuminousBlueDiamond sizeClass="w-32 h-32 sm:w-36 sm:h-36" />

                  {/* Bold White Stake Amount + جوهرة */}
                  <div className="mt-4 mb-6 flex flex-col items-center">
                    <span
                      data-testid="gem-stake-amount"
                      className="text-5xl sm:text-[54px] font-black text-white tracking-tight leading-none tabular-nums drop-shadow-[0_4px_18px_rgba(255,255,255,0.24)]"
                    >
                      {currentTier.displayValue}
                    </span>
                    <span className="text-xl sm:text-2xl font-bold text-slate-100 mt-1.5 leading-none">
                      جوهرة
                    </span>
                  </div>

                  {/* Vibrant Electric-Purple 'العب الآن' Button */}
                  <div className="relative w-full">
                    <ButtonSparkle className="absolute -top-2.5 -right-2 w-5 h-5 z-20 drop-shadow-[0_0_8px_#FFFFFF]" />
                    <ButtonSparkle className="absolute -bottom-2 -left-1.5 w-3.5 h-3.5 z-20 opacity-90 drop-shadow-[0_0_6px_#F5D0FE]" />
                    <button
                      type="button"
                      onClick={() => void handleEnterSelectedTier(currentTier)}
                      disabled={isSubmitting}
                      data-testid="gem-stake-play-now-btn"
                      className={`relative w-full min-h-[56px] px-5 py-3 rounded-2xl font-black text-xl sm:text-2xl tracking-wide border transition-all duration-150 cursor-pointer flex items-center justify-center gap-2 ${
                        hasEnoughGems
                          ? 'bg-gradient-to-r from-[#8B2CF5] via-[#A855F7] to-[#D946EF] hover:brightness-110 active:scale-[0.97] text-white border-fuchsia-200/70 shadow-[0_0_30px_rgba(192,38,211,0.68),inset_0_2px_4px_rgba(255,255,255,0.38)]'
                          : 'bg-gradient-to-r from-[#5B21B6]/75 via-[#6D28D9]/75 to-[#7E22CE]/75 hover:brightness-110 active:scale-[0.98] text-purple-100/90 border-purple-300/35 shadow-[0_0_18px_rgba(139,92,246,0.32)]'
                      }`}
                    >
                      {isSubmitting ? (
                        <Loader2 className="w-6 h-6 animate-spin text-white" />
                      ) : (
                        <span>العب الآن</span>
                      )}
                    </button>
                  </div>

                  {/* Subtle inline balance shortfall hint only if unaffordable */}
                  {!hasEnoughGems && (
                    <p
                      dir="rtl"
                      className="mt-2.5 text-[11px] font-semibold text-purple-200/80 tabular-nums"
                    >
                      ينقصك {shortfall.toLocaleString()} جوهرة ·{' '}
                      <button
                        type="button"
                        onClick={onClaimTestGems || onOpenShop}
                        className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2 cursor-pointer font-bold"
                      >
                        شحن الجواهر
                      </button>
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Pagination Indicator Bar Underneath (500 ---> 10M) */}
        <div
          data-testid="gem-carousel-pagination"
          className="mt-5 w-[76%] max-w-[290px] sm:max-w-[310px] flex flex-col items-center gap-2"
        >
          <div className="w-full flex items-center justify-between gap-1.5 px-1">
            {GEM_STAKE_TIERS.map((tier, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => {
                    soundFX.playSafeSquareChime();
                    setActiveIndex(idx);
                  }}
                  aria-label={`${tier.displayValue} جوهرة`}
                  aria-current={isActive ? 'true' : undefined}
                  className="p-1 cursor-pointer flex items-center justify-center group"
                >
                  <span
                    className={`block rounded-full transition-all duration-200 ${
                      isActive
                        ? 'w-2.5 h-2.5 bg-white shadow-[0_0_10px_rgba(255,255,255,0.95),0_0_14px_rgba(56,189,248,0.8)]'
                        : 'w-2 h-2 bg-slate-500/45 group-hover:bg-slate-300/75'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="w-full flex items-center justify-between px-1 text-xs font-bold text-slate-400 tabular-nums">
            <span>500</span>
            <span>10M</span>
          </div>
        </div>
      </main>

      {/* Showcase All Tiers Modal (Triggered by 'طاولة العرض') */}
      {showShowcaseModal && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="طاولة العرض"
          onClick={() => setShowShowcaseModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030718]/80 backdrop-blur-2xl animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[82vh] rounded-3xl bg-[#0B122B]/95 border border-purple-400/50 shadow-[0_24px_70px_rgba(2,6,23,0.92),0_0_40px_rgba(168,85,247,0.3)] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex flex-col text-right">
                <h2 className="text-base font-black text-white">طاولة العرض • مستويات الجواهر</h2>
                <span className="text-xs font-semibold text-purple-200/80">
                  اختر مستوى الرهان للانتقال إليه مباشرة
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowShowcaseModal(false)}
                className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/12 border border-white/12 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex flex-col gap-2">
              {GEM_STAKE_TIERS.map((tier, idx) => {
                const isSelected = idx === activeIndex;
                const affordable = playerGems >= tier.stakeGems;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      soundFX.playSafeSquareChime();
                      setActiveIndex(idx);
                      setShowShowcaseModal(false);
                    }}
                    className={`w-full px-3.5 py-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-purple-600/25 border-cyan-300/70 shadow-[0_0_18px_rgba(56,189,248,0.24)]'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <HeaderGemIcon />
                      <div className="flex flex-col text-right">
                        <span className="text-sm font-black text-white tabular-nums">
                          {tier.displayValue} جوهرة
                        </span>
                        <span className="text-[11px] font-semibold text-slate-400">
                          {tier.titleAr} · الجائزة {tier.winPrizeGems.toLocaleString()} جوهرة
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-black ${
                        affordable ? 'text-cyan-300' : 'text-slate-500'
                      }`}
                    >
                      {isSelected ? 'المختارة' : affordable ? 'اختيار' : 'مقفلة'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Rules / Info Modal (Triggered by Top-Left '?' Button) */}
      {showInfoModal && (
        <div
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="معلومات الطاولات"
          onClick={() => setShowInfoModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030718]/80 backdrop-blur-2xl animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#0B122B]/95 border border-purple-400/50 shadow-[0_24px_70px_rgba(2,6,23,0.92)] p-5 text-right"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
              <h2 className="text-base font-black text-white">قواعد الطاولة والجواهر</h2>
              <button
                type="button"
                onClick={() => setShowInfoModal(false)}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/12 border border-white/12 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-3">
              {modeSubtitle}. مرّر يميناً أو يساراً أو استخدم الأسهم للتنقل بين مستويات الرهان من{' '}
              <strong className="text-white">500</strong> إلى{' '}
              <strong className="text-white">10M</strong> جوهرة.
            </p>
            <p className="text-xs text-cyan-300/90 font-semibold leading-relaxed mb-4">
              الفائز يحصل على مجموع رهان الطاولة بالكامل فور نهاية المباراة.
            </p>
            <button
              type="button"
              onClick={() => setShowInfoModal(false)}
              className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-violet-600 to-purple-600 text-white font-black text-sm cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
