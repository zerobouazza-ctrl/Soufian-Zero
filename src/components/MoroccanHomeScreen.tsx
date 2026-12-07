import React, { useState, useEffect, useRef } from 'react';
import {
  Trophy,
  Crown,
  Plus,
  Play,
  Settings,
  ShoppingCart,
  Home,
  CalendarCheck2,
  MessageSquare,
  Gift,
  Share2,
  Package,
  X,
  Loader2,
  KeyRound,
  Smartphone,
} from 'lucide-react';
import { GameModeType, GameRoomState } from '../shared/parchisiEngine';
import { soundFX } from '../utils/soundSynthesizer';
import { BRAND_LOGO_FULL } from './StartupIntroFlow';
import { PassAndPlayModeModal } from './PassAndPlayModeModal';

export type HomeDockTab = 'store' | 'inventory' | 'home' | 'tasks' | 'chat';
export type MatchmakingModeKey = '2v2' | '1v1_8_pieces' | 'players_4' | 'l3assas';

interface MoroccanHomeScreenProps {
  onSelectMode: (mode: 2 | 3 | 4, variant: 'classic' | 'quick' | 'strategy' | 'tournament') => void;
  onOpenTableLobby?: (mode: 2 | 3 | 4) => void;
  onStartOfflinePassAndPlay?: (modeType: GameModeType) => void;
  onSelectGameModeType?: (modeType: GameModeType, mode: 2 | 3 | 4) => void;
  onOpenShop: () => void;
  onOpenInventory?: () => void;
  onOpenFriends: () => void;
  onOpenEvents: () => void;
  onOpenClubs: () => void;
  onOpenChat?: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onOpenLeaderboard: () => void;
  onOpenRewards: () => void;
  onOpenGifts: () => void;
  onOpenJoinCode: () => void;
  onJoinByRoomCode?: (code: string) => Promise<{
    ok: boolean;
    statusType: 'success' | 'invalid' | 'full' | 'error';
    message: string;
  }>;
  onShareGame?: () => void;
  invitedRoomCode?: string | null;
  invitedRoomInfo?: {
    exists?: boolean;
    roomCode?: string;
    hostName?: string;
    playerCount?: number;
    maxPlayers?: number;
    isFull?: boolean;
  } | null;
  playerName: string;
  playerAvatar: string;
  playerCoins: number;
  playerGems: number;
  playerLevel: number;
  playerXp: number;
  isFacebookConnected?: boolean;
  onLoginFacebook?: () => Promise<void> | void;
  lang: 'darija' | 'msa';
  activeRoomState: GameRoomState | null;
  onReturnToGame: () => void;
}

// Sculpted 3D Cyan Diamond SVG matching top currency bar
const TopGemIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 drop-shadow-[0_0_8px_rgba(56,189,248,0.75)]" aria-hidden="true">
    <defs>
      <linearGradient id="homeTopGem" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#BAE6FD" />
        <stop offset="45%" stopColor="#38BDF8" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
    </defs>
    <polygon points="6,4 18,4 22,9.5 12,21 2,9.5" fill="url(#homeTopGem)" stroke="#E0F2FE" strokeWidth="1" strokeLinejoin="round" />
    <polygon points="6,4 18,4 15.5,9.5 8.5,9.5" fill="#E0F2FE" opacity="0.7" />
    <polygon points="8.5,9.5 15.5,9.5 12,21" fill="#0EA5E9" opacity="0.85" />
    <line x1="2" y1="9.5" x2="22" y2="9.5" stroke="#BAE6FD" strokeWidth="0.9" />
  </svg>
);

// Sculpted Coin SVG matching top currency bar
const TopCoinIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 drop-shadow-[0_2px_6px_rgba(226,232,240,0.4)]" aria-hidden="true">
    <defs>
      <radialGradient id="homeTopCoin" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="45%" stopColor="#CBD5E1" />
        <stop offset="100%" stopColor="#475569" />
      </radialGradient>
    </defs>
    <circle cx="12" cy="12" r="9.5" fill="url(#homeTopCoin)" stroke="#F8FAFC" strokeWidth="1.1" />
    <circle cx="12" cy="12" r="6.2" fill="none" stroke="#64748B" strokeWidth="1" opacity="0.7" />
  </svg>
);

// Animated CircularCountdown ring hugging the top-right profile avatar
const AvatarCircularCountdown: React.FC<{
  avatar: string;
  name: string;
  isFacebookConnected: boolean;
  onClick: () => void;
}> = ({ avatar, name, isFacebookConnected, onClick }) => {
  const [pulseTick, setPulseTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPulseTick((t) => (t + 1) % 60);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const radius = 23;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ((pulseTick % 12) + 1) / 12);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="الملف الشخصي"
      data-testid="home-avatar-profile-btn"
      className="relative w-[54px] h-[54px] shrink-0 flex items-center justify-center cursor-pointer group active:scale-95 transition-transform"
      title="الملف الشخصي"
    >
      {/* Royal Golden Crown Crest */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 text-base leading-none drop-shadow-[0_2px_6px_rgba(251,191,36,0.8)] group-hover:scale-110 transition-transform"
      >
        👑
      </span>

      {/* Pulsing CircularCountdown SVG Ring */}
      <svg
        width={54}
        height={54}
        viewBox="0 0 54 54"
        className="absolute inset-0 -rotate-90 pointer-events-none"
      >
        <defs>
          <linearGradient id="homeAvatarRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="50%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
        </defs>
        <circle
          cx={27}
          cy={27}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={2.5}
        />
        <circle
          cx={27}
          cy={27}
          r={radius}
          fill="none"
          stroke="url(#homeAvatarRingGrad)"
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition: 'stroke-dashoffset 0.9s linear',
            filter: 'drop-shadow(0 0 6px rgba(168,85,247,0.85))',
          }}
        />
      </svg>

      {/* Subtle orbiting pulse highlight on hover */}
      <span className="pointer-events-none absolute inset-0 rounded-full border border-amber-300/35 opacity-0 group-hover:opacity-100 animate-ping" />

      <div className="w-10 h-10 rounded-full bg-[#090F29] border border-amber-300/60 flex items-center justify-center overflow-hidden shadow-[0_0_16px_rgba(168,85,247,0.45)]">
        {avatar?.startsWith('http') || avatar?.startsWith('data:') || avatar?.startsWith('/') ? (
          <img src={avatar} alt={name} className="w-full h-full object-cover" />
        ) : (
          <span className="text-lg text-amber-200 select-none">{avatar || '👑'}</span>
        )}
      </div>

      {isFacebookConnected && (
        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#1877F2] text-white border border-[#080E24] flex items-center justify-center text-[9px] font-black z-20">
          f
        </span>
      )}
    </button>
  );
};

export const MoroccanHomeScreen: React.FC<MoroccanHomeScreenProps> = ({
  onSelectMode,
  onOpenTableLobby,
  onStartOfflinePassAndPlay,
  onSelectGameModeType,
  onOpenShop,
  onOpenInventory,
  onOpenFriends,
  onOpenEvents,
  onOpenChat,
  onOpenProfile,
  onOpenSettings,
  onOpenLeaderboard,
  onOpenRewards,
  onOpenGifts,
  onOpenJoinCode,
  onJoinByRoomCode,
  onShareGame,
  invitedRoomCode,
  invitedRoomInfo,
  playerName,
  playerAvatar,
  playerCoins,
  playerGems,
  isFacebookConnected = false,
  onLoginFacebook,
  lang,
  activeRoomState,
  onReturnToGame,
}) => {
  // Primary State Management
  const [currentActiveTab, setCurrentActiveTab] = useState<HomeDockTab>('home');
  const [selectedModeCard, setSelectedModeCard] = useState<MatchmakingModeKey | null>(null);
  const [showPassAndPlayModal, setShowPassAndPlayModal] = useState<boolean>(false);
  const [roomCodeInput, setRoomCodeInput] = useState<string>(invitedRoomCode || '');
  const [isRoomInputFocused, setIsRoomInputFocused] = useState<boolean>(false);
  const [isJoiningRoom, setIsJoiningRoom] = useState<boolean>(false);
  const [isConnectingFb, setIsConnectingFb] = useState<boolean>(false);
  const [joinStatus, setJoinStatus] = useState<{
    type: 'success' | 'invalid' | 'full' | 'error';
    text: string;
  } | null>(null);

  // Matchmaking Queue State (for 2x2 Online Mode Cards)
  const [queueState, setQueueState] = useState<{
    active: boolean;
    mode: MatchmakingModeKey;
    label: string;
    subtitle: string;
    elapsedSec: number;
  } | null>(null);

  const roomInputRef = useRef<HTMLInputElement | null>(null);
  const queueAdvanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (invitedRoomCode) {
      setRoomCodeInput(invitedRoomCode.trim().toUpperCase());
    }
  }, [invitedRoomCode]);

  // Live queue timer & auto-transition into the real game mode lobby
  useEffect(() => {
    if (!queueState?.active) return;
    const tickId = window.setInterval(() => {
      setQueueState((prev) => (prev ? { ...prev, elapsedSec: prev.elapsedSec + 1 } : null));
    }, 1000);
    return () => window.clearInterval(tickId);
  }, [queueState?.active]);

  useEffect(() => {
    return () => {
      if (queueAdvanceTimerRef.current) {
        window.clearTimeout(queueAdvanceTimerRef.current);
      }
    };
  }, []);

  // Named Event Handlers matching specifications
  const openProfileDetails = () => {
    soundFX.playSafeSquareChime();
    onOpenProfile();
  };

  const connectFacebookAuth = async () => {
    if (isConnectingFb || !onLoginFacebook) return;
    setIsConnectingFb(true);
    try {
      await onLoginFacebook();
    } finally {
      setIsConnectingFb(false);
    }
  };

  const openInAppPurchases = () => {
    soundFX.playSafeSquareChime();
    setCurrentActiveTab('store');
    onOpenShop();
  };

  const openSettingsPanel = () => {
    soundFX.playSafeSquareChime();
    onOpenSettings();
  };

  const triggerShareGame = () => {
    soundFX.playSafeSquareChime();
    onShareGame?.();
  };

  const openDailyRewards = () => {
    soundFX.playSafeSquareChime();
    onOpenRewards();
  };

  const openLeaderboard = () => {
    soundFX.playSafeSquareChime();
    onOpenLeaderboard();
  };

  const dispatchModeNavigation = (mode: MatchmakingModeKey) => {
    if (mode === '2v2') {
      if (onSelectGameModeType) onSelectGameModeType('2v2_team', 4);
      else if (onOpenTableLobby) onOpenTableLobby(4);
      else onSelectMode(4, 'strategy');
      return;
    }
    if (mode === '1v1_8_pieces') {
      if (onSelectGameModeType) onSelectGameModeType('1v1_classic', 2);
      else if (onOpenTableLobby) onOpenTableLobby(2);
      else onSelectMode(2, 'classic');
      return;
    }
    if (mode === 'players_4') {
      if (onSelectGameModeType) onSelectGameModeType('4p_ffa', 4);
      else if (onOpenTableLobby) onOpenTableLobby(4);
      else onSelectMode(4, 'tournament');
      return;
    }
    if (mode === 'l3assas') {
      if (onSelectGameModeType) onSelectGameModeType('3p_guard', 3);
      else if (onOpenTableLobby) onOpenTableLobby(3);
      else onSelectMode(3, 'classic');
    }
  };

  const cancelMatchmakingQueue = () => {
    if (queueAdvanceTimerRef.current) {
      window.clearTimeout(queueAdvanceTimerRef.current);
      queueAdvanceTimerRef.current = null;
    }
    setQueueState(null);
  };

  const startMatchmaking = (mode: MatchmakingModeKey) => {
    soundFX.playCardDraw();
    setSelectedModeCard(mode);
    const metaMap: Record<MatchmakingModeKey, { label: string; subtitle: string }> = {
      '2v2': { label: '2v2', subtitle: 'لعب ثنائي بالفرق — جاري تحضير الطاولة' },
      '1v1_8_pieces': { label: '1v1', subtitle: '8 بيادق • مواجهة سريعة' },
      players_4: { label: 'PLAYERS 4', subtitle: 'بطولة طنجة (4 لاعبين)' },
      l3assas: { label: 'L3ASSAS+3', subtitle: '3 لاعبين + العساس' },
    };
    if (queueAdvanceTimerRef.current) {
      window.clearTimeout(queueAdvanceTimerRef.current);
    }
    setQueueState({
      active: true,
      mode,
      label: metaMap[mode].label,
      subtitle: metaMap[mode].subtitle,
      elapsedSec: 0,
    });
    queueAdvanceTimerRef.current = window.setTimeout(() => {
      queueAdvanceTimerRef.current = null;
      setQueueState(null);
      dispatchModeNavigation(mode);
    }, 1150);
  };

  const openPassAndPlayModal = () => {
    soundFX.playSafeSquareChime();
    setShowPassAndPlayModal(true);
  };

  // Real-time alphanumeric bounds validation for Room Code
  const normalizeRoomCodeInput = (raw: string): string => {
    let trimmed = (raw || '').trim();
    if (trimmed.includes('room=') || trimmed.includes('code=')) {
      try {
        const u = new URL(trimmed.startsWith('http') ? trimmed : `https://example.com/?${trimmed}`);
        trimmed = (u.searchParams.get('room') || u.searchParams.get('code') || trimmed).trim();
      } catch {}
    }
    return trimmed
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .toUpperCase()
      .slice(0, 12);
  };

  const joinCustomRoom = async (rawCode: string) => {
    if (isJoiningRoom) return;
    const normalized = normalizeRoomCodeInput(rawCode);
    setRoomCodeInput(normalized);

    if (!normalized || normalized.length < 3) {
      setJoinStatus({
        type: 'invalid',
        text:
          !normalized
            ? 'يرجى إدخال كود الغرفة أولاً (مثال: A7F3K).'
            : 'كود الغرفة قصير جداً — يجب أن يحتوي على 3 أحرف/أرقام على الأقل.',
      });
      roomInputRef.current?.focus();
      return;
    }

    if (!onJoinByRoomCode) {
      onOpenJoinCode();
      return;
    }

    setIsJoiningRoom(true);
    setJoinStatus(null);
    try {
      const res = await onJoinByRoomCode(normalized);
      setJoinStatus({
        type: res.statusType,
        text: res.message,
      });
    } catch {
      setJoinStatus({
        type: 'error',
        text: 'تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.',
      });
    } finally {
      setIsJoiningRoom(false);
    }
  };

  const handleJoinRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await joinCustomRoom(roomCodeInput);
  };

  const handleDockTabClick = (tab: HomeDockTab) => {
    soundFX.playSafeSquareChime();
    setCurrentActiveTab(tab);
    if (tab === 'store') {
      onOpenShop();
    } else if (tab === 'inventory') {
      if (onOpenInventory) onOpenInventory();
      else onOpenShop();
    } else if (tab === 'tasks') {
      onOpenEvents();
    } else if (tab === 'chat') {
      if (onOpenChat) onOpenChat();
      else onOpenFriends();
    }
  };

  const formatQueueClock = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div
      className="relative w-full min-h-screen bg-[#05091B] text-slate-100 flex flex-col items-center justify-between select-none overflow-x-hidden font-display"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 50% 24%, rgba(56, 189, 248, 0.14) 0%, rgba(139, 92, 246, 0.22) 26%, rgba(10, 17, 48, 0.94) 58%, rgba(4, 7, 20, 1) 100%)',
      }}
    >
      {/* Subtle Starry Cosmic Nebula Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(1.5px 1.5px at 14% 22%, rgba(255,255,255,0.65) 50%, transparent 100%), radial-gradient(1px 1px at 82% 16%, rgba(186,230,253,0.7) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 26% 64%, rgba(216,180,254,0.5) 50%, transparent 100%), radial-gradient(1px 1px at 74% 48%, rgba(255,255,255,0.55) 50%, transparent 100%), radial-gradient(1.5px 1.5px at 90% 78%, rgba(165,243,252,0.5) 50%, transparent 100%)',
        }}
      />
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[240px] rounded-full bg-purple-600/22 blur-3xl" />

      {/* 1. TOP NAVIGATION & USER STATE (Settings + Currencies on Left, Name/FB + Avatar CircularCountdown on Right) */}
      <header
        dir="ltr"
        className="relative z-30 w-full max-w-md px-3 pt-3 pb-2 flex items-center justify-between gap-2 animate-menu-enter"
      >
        {/* Left: Settings Gear, Gems, Coins */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={openSettingsPanel}
            data-testid="home-settings-button"
            className="w-10 h-10 rounded-xl bg-[#10193C]/80 backdrop-blur-xl border border-white/15 hover:border-purple-400/60 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer transition-all active:scale-95 shadow-[0_4px_14px_rgba(3,7,22,0.5)]"
            title="الإعدادات"
            aria-label="الإعدادات"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={openInAppPurchases}
            data-testid="home-gems-button"
            className="h-10 flex items-center gap-1.5 px-2.5 rounded-xl bg-gradient-to-b from-[#0E2452]/90 to-[#091638]/90 backdrop-blur-xl border border-cyan-400/35 hover:border-cyan-300/75 shadow-[0_4px_16px_rgba(14,165,233,0.22)] cursor-pointer transition-all active:scale-95 tabular-nums"
            title="شحن الجواهر"
          >
            <span className="text-xs sm:text-sm font-black text-white">{playerGems.toLocaleString()}</span>
            <TopGemIcon />
          </button>

          <button
            type="button"
            onClick={openInAppPurchases}
            data-testid="home-coins-button"
            className="h-10 flex items-center gap-1.5 px-2.5 rounded-xl bg-gradient-to-b from-[#172149]/90 to-[#0C1330]/90 backdrop-blur-xl border border-white/20 hover:border-purple-400/60 shadow-[0_4px_14px_rgba(3,7,22,0.5)] cursor-pointer transition-all active:scale-95 tabular-nums"
            title="شحن القطع الذهبية"
          >
            <Plus className="w-3.5 h-3.5 text-slate-300 shrink-0" />
            <span className="text-xs sm:text-sm font-black text-white">{playerCoins.toLocaleString()}</span>
            <TopCoinIcon />
          </button>
        </div>

        {/* Right: Name + Facebook Link + Avatar with CircularCountdown */}
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          <div className="flex flex-col items-end text-right min-w-0">
            <span className="text-xs sm:text-sm font-black text-white truncate max-w-[92px] leading-tight">
              {playerName || 'Zero'}
            </span>
            {onLoginFacebook ? (
              <button
                type="button"
                onClick={connectFacebookAuth}
                disabled={isConnectingFb}
                data-testid="home-facebook-link-btn"
                className={`mt-0.5 px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all active:scale-95 border ${
                  isFacebookConnected
                    ? 'bg-[#1877F2]/25 border-[#1877F2]/60 text-sky-200'
                    : 'bg-[#1877F2]/20 hover:bg-[#1877F2]/35 border-sky-400/35 text-sky-200'
                }`}
                title="ربط الحساب بفيسبوك"
              >
                {isConnectingFb ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <span className="w-3.5 h-3.5 rounded-full bg-[#1877F2] text-white font-black text-[9px] inline-flex items-center justify-center leading-none">
                    f
                  </span>
                )}
                <span className="whitespace-nowrap">
                  {isFacebookConnected
                    ? lang === 'darija'
                      ? 'متصل بفيسبوك'
                      : 'مربوط بفيسبوك'
                    : lang === 'darija'
                    ? 'ربط فيسبوك'
                    : 'ربط فيسبوك'}
                </span>
              </button>
            ) : null}
          </div>

          <AvatarCircularCountdown
            avatar={playerAvatar}
            name={playerName || 'Zero'}
            isFacebookConnected={isFacebookConnected}
            onClick={openProfileDetails}
          />
        </div>
      </header>

      {/* MAIN MENU BODY */}
      <main className="relative z-20 w-full max-w-md px-3.5 pt-1 pb-24 flex-1 flex flex-col justify-center gap-2.5">
        {/* Invitation Banner if launched via invite link */}
        {invitedRoomCode && activeRoomState?.roomCode !== invitedRoomCode && (
          <div className="w-full animate-menu-enter" dir="rtl">
            <div className="w-full p-2.5 rounded-2xl glass-panel border-purple-400/60 shadow-[0_8px_28px_rgba(139,92,246,0.28)] text-white flex items-center justify-between gap-2.5">
              <div className="flex flex-col text-right min-w-0">
                <span className="text-xs font-black text-purple-200 truncate">
                  🎲 دعوة للغرفة: <span className="font-mono text-white tracking-wider">{invitedRoomCode}</span>
                </span>
                <span className="text-[10px] font-medium text-slate-300 truncate">
                  {invitedRoomInfo?.hostName
                    ? `المضيف: ${invitedRoomInfo.hostName} (${invitedRoomInfo.playerCount || 1}/${invitedRoomInfo.maxPlayers || 4})`
                    : 'الكود جاهز للدخول المباشر'}
                </span>
              </div>
              <button
                type="button"
                disabled={isJoiningRoom}
                onClick={() => void joinCustomRoom(invitedRoomCode)}
                className="min-h-[40px] px-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:brightness-110 disabled:opacity-60 text-white text-xs font-black border border-purple-300/40 cursor-pointer shrink-0 active:scale-95 transition-all"
              >
                {isJoiningRoom ? 'جاري الدخول...' : 'انضم للغرفة'}
              </button>
            </div>
          </div>
        )}

        {/* Active Match Resume Banner */}
        {activeRoomState && activeRoomState.status === 'PLAYING' && (
          <div className="w-full animate-menu-enter">
            <div className="w-full px-3.5 py-2 rounded-2xl glass-panel border-emerald-400/50 text-white flex items-center justify-between gap-2">
              <span className="text-xs font-bold tabular-nums text-emerald-200">
                {lang === 'darija'
                  ? `ماتش جاري · طابلة ${activeRoomState.roomCode}`
                  : `مباراة جارية · طاولة ${activeRoomState.roomCode}`}
              </span>
              <button
                type="button"
                onClick={onReturnToGame}
                className="min-h-[36px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition-transform active:scale-95 cursor-pointer"
              >
                {lang === 'darija' ? 'الرجوع للطاولة' : 'العودة'}
              </button>
            </div>
          </div>
        )}

        {/* 2. HEADER & 3D LOGO (Subtle slow floating/scale loop) */}
        <div
          className="flex flex-col items-center justify-center text-center py-0.5 relative animate-menu-enter"
          style={{ animationDelay: '40ms' }}
        >
          <div className="pointer-events-none absolute w-52 h-52 rounded-full bg-purple-600/20 blur-3xl" />
          <div className="animate-logo-float relative flex flex-col items-center">
            <img
              src={BRAND_LOGO_FULL}
              alt="PARCHISI CHAMALI — TANGIER"
              data-testid="home-official-logo"
              className="relative w-56 sm:w-68 md:w-72 max-w-[78vw] h-auto object-contain select-none pointer-events-none drop-shadow-[0_12px_28px_rgba(30,58,138,0.65)]"
            />
          </div>
        </div>

        {/* PRIMARY ACTION ROW: Share + Main Purple Pass & Play Button */}
        <div
          dir="ltr"
          className="w-full flex items-center gap-2.5 animate-menu-enter"
          style={{ animationDelay: '90ms' }}
        >
          {onShareGame && (
            <button
              type="button"
              onClick={triggerShareGame}
              data-testid="home-share-button"
              className="h-[52px] px-3 sm:px-3.5 rounded-2xl bg-[#10183B]/80 backdrop-blur-xl border border-white/15 hover:border-purple-400/60 text-slate-100 hover:text-white font-bold text-xs sm:text-sm transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 shrink-0 shadow-[0_8px_22px_rgba(3,7,22,0.55)]"
              title="شارك اللعبة مع أصدقائك"
            >
              <span className="whitespace-nowrap">شارك اللعبة</span>
              <Share2 className="w-4 h-4 text-purple-300 shrink-0" />
            </button>
          )}

          {/* Pulsing RippleAnimation Primary Purple Button: Pass & Play Modal Trigger */}
          <div className="relative flex-1 min-w-0">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 rounded-2xl border-2 border-purple-400/70 shadow-[0_0_24px_rgba(168,85,247,0.75)] animate-play-ripple"
            />
            <button
              type="button"
              onClick={openPassAndPlayModal}
              data-testid="home-pass-and-play-button"
              className="relative w-full h-[52px] px-3 sm:px-4 rounded-2xl bg-gradient-to-r from-violet-600 via-purple-500 to-fuchsia-500 hover:brightness-110 text-white font-black text-xs sm:text-sm tracking-wide border border-purple-200/60 shadow-[0_0_28px_rgba(168,85,247,0.6),inset_0_1px_1px_rgba(255,255,255,0.45)] transition-all active:scale-[0.97] cursor-pointer flex items-center justify-center gap-2"
            >
              <span className="truncate whitespace-nowrap">لعب في هاتف واحد • Pass &amp; Play</span>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/20 border border-white/35 flex items-center justify-center shrink-0 shadow-inner">
                <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
              </span>
            </button>
          </div>
        </div>

        {/* HORIZONTAL ACTIONS ROW: الهدايا • المكافآت • التصنيف */}
        <div
          dir="ltr"
          className="w-full grid grid-cols-3 gap-2 animate-menu-enter"
          style={{ animationDelay: '130ms' }}
        >
          <button
            type="button"
            onClick={() => {
              soundFX.playSafeSquareChime();
              onOpenGifts();
            }}
            data-testid="home-gifts-button"
            className="min-h-[42px] py-2 px-2 rounded-xl bg-[#10183B]/75 backdrop-blur-xl border border-white/15 hover:border-purple-400/60 flex items-center justify-center gap-1.5 text-xs font-bold text-slate-100 hover:text-white transition-all active:scale-95 cursor-pointer shadow-[0_4px_14px_rgba(3,7,22,0.45)]"
          >
            <span>الهدايا</span>
            <Gift className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          </button>

          <button
            type="button"
            onClick={openDailyRewards}
            data-testid="home-rewards-button"
            className="min-h-[42px] py-2 px-2 rounded-xl bg-[#10183B]/75 backdrop-blur-xl border border-white/15 hover:border-purple-400/60 flex items-center justify-center gap-1.5 text-xs font-bold text-slate-100 hover:text-white transition-all active:scale-95 cursor-pointer shadow-[0_4px_14px_rgba(3,7,22,0.45)]"
          >
            <span>المكافآت</span>
            <Crown className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          </button>

          <button
            type="button"
            onClick={openLeaderboard}
            data-testid="home-leaderboard-button"
            className="min-h-[42px] py-2 px-2 rounded-xl bg-[#10183B]/75 backdrop-blur-xl border border-white/15 hover:border-purple-400/60 flex items-center justify-center gap-1.5 text-xs font-bold text-slate-100 hover:text-white transition-all active:scale-95 cursor-pointer shadow-[0_4px_14px_rgba(3,7,22,0.45)]"
          >
            <span>التصنيف</span>
            <Trophy className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          </button>
        </div>

        {/* 3. INPUT FIELD & ROOM CUSTOMIZATION ('دخول لغرفة') */}
        <section
          className="w-full animate-menu-enter"
          style={{ animationDelay: '170ms' }}
          aria-label="دخول لغرفة"
        >
          <div
            className="p-[1.5px] rounded-2xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400 transition-shadow duration-200"
            style={{
              boxShadow: isRoomInputFocused
                ? '0 0 28px rgba(34,211,238,0.5), 0 0 18px rgba(168,85,247,0.48)'
                : '0 0 18px rgba(139,92,246,0.28)',
            }}
          >
            <form
              onSubmit={handleJoinRoomSubmit}
              className="w-full rounded-[14.5px] p-3 bg-[#09102A]/95 backdrop-blur-xl flex flex-col gap-2"
            >
              <div dir="rtl" className="flex items-center justify-between">
                <h3 className="text-xs sm:text-sm font-black text-white flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>دخول لغرفة</span>
                </h3>
                <label
                  htmlFor="home-room-code-input"
                  className="text-[11px] font-semibold text-slate-400 cursor-pointer"
                >
                  دخل كود الغرفة
                </label>
              </div>

              <div dir="ltr" className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isJoiningRoom}
                  data-testid="home-join-room-btn"
                  className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-60 text-white font-black text-xs sm:text-sm border border-purple-300/45 shadow-[0_0_16px_rgba(168,85,247,0.45)] cursor-pointer transition-all active:scale-95 shrink-0 flex items-center justify-center gap-1.5"
                >
                  {isJoiningRoom ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جاري الدخول</span>
                    </>
                  ) : (
                    <span>دخول</span>
                  )}
                </button>

                <input
                  ref={roomInputRef}
                  id="home-room-code-input"
                  type="text"
                  dir="ltr"
                  enterKeyHint="go"
                  value={roomCodeInput}
                  onFocus={() => setIsRoomInputFocused(true)}
                  onBlur={() => setIsRoomInputFocused(false)}
                  onChange={(e) => {
                    setRoomCodeInput(normalizeRoomCodeInput(e.target.value));
                    if (joinStatus) setJoinStatus(null);
                  }}
                  onPaste={(e) => {
                    e.preventDefault();
                    const pasted = e.clipboardData.getData('text');
                    setRoomCodeInput(normalizeRoomCodeInput(pasted));
                    if (joinStatus) setJoinStatus(null);
                  }}
                  placeholder="دخل كود الغرفة"
                  aria-label="دخل كود الغرفة"
                  maxLength={12}
                  className="flex-1 min-h-[44px] py-2 px-3 rounded-xl bg-[#050919]/90 border border-white/10 focus:border-cyan-400/70 focus:outline-none text-white placeholder:text-slate-400 font-mono font-black text-sm tracking-[0.18em] text-center uppercase tabular-nums transition-colors"
                />
              </div>

              {joinStatus && (
                <div
                  dir="rtl"
                  role="alert"
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
                    joinStatus.type === 'success'
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                      : joinStatus.type === 'full'
                      ? 'bg-purple-500/15 border-purple-400/50 text-purple-200'
                      : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                  }`}
                >
                  <span>
                    {joinStatus.type === 'success' ? '✅' : joinStatus.type === 'full' ? '⏳' : '⚠️'}
                  </span>
                  <span>{joinStatus.text}</span>
                </div>
              )}
            </form>
          </div>
        </section>

        {/* 4. GAME MODES 2x2 INTERACTIVE GRID (Matching Screenshot Neon Borders & 3D Tilt Press) */}
        <section
          dir="ltr"
          className="w-full grid grid-cols-2 gap-2.5 animate-menu-enter"
          style={{ animationDelay: '210ms' }}
        >
          {/* Card 1: 2v2 (Cyan Neon) */}
          <button
            type="button"
            data-testid="mode-card-2v2"
            onClick={() => startMatchmaking('2v2')}
            className={`group relative rounded-2xl p-3.5 min-h-[100px] flex flex-col items-center justify-center gap-1.5 backdrop-blur-xl border transition-all duration-150 cursor-pointer active:scale-[0.96] active:rotate-[-0.5deg] hover:-translate-y-0.5 ${
              selectedModeCard === '2v2'
                ? 'bg-gradient-to-b from-cyan-950/90 to-[#0B1736]/95 border-cyan-300 shadow-[0_0_26px_rgba(34,211,238,0.5)]'
                : 'bg-gradient-to-b from-[#0E2242]/80 to-[#09122A]/90 border-cyan-400/65 hover:border-cyan-300 shadow-[0_0_18px_rgba(34,211,238,0.24)]'
            }`}
          >
            <span className="text-2xl sm:text-3xl drop-shadow-[0_4px_10px_rgba(34,211,238,0.45)] group-hover:scale-110 transition-transform">
              🤝
            </span>
            <div className="flex flex-col items-center text-center">
              <span className="text-base sm:text-lg font-black text-white tracking-wide">2v2</span>
              <span className="text-[11px] font-semibold text-slate-300">لعب ثنائي بالفرق</span>
            </div>
          </button>

          {/* Card 2: 1v1 (Pink/Magenta Neon) */}
          <button
            type="button"
            data-testid="mode-card-1v1"
            onClick={() => startMatchmaking('1v1_8_pieces')}
            className={`group relative rounded-2xl p-3.5 min-h-[100px] flex flex-col items-center justify-center gap-1.5 backdrop-blur-xl border transition-all duration-150 cursor-pointer active:scale-[0.96] active:rotate-[0.5deg] hover:-translate-y-0.5 ${
              selectedModeCard === '1v1_8_pieces'
                ? 'bg-gradient-to-b from-fuchsia-950/90 to-[#141136]/95 border-pink-300 shadow-[0_0_26px_rgba(236,72,153,0.52)]'
                : 'bg-gradient-to-b from-[#1E1442]/80 to-[#0B1028]/90 border-pink-400/65 hover:border-pink-300 shadow-[0_0_18px_rgba(236,72,153,0.24)]'
            }`}
          >
            <span className="text-2xl sm:text-3xl drop-shadow-[0_4px_10px_rgba(236,72,153,0.55)] group-hover:scale-110 transition-transform">
              ⚔️
            </span>
            <div className="flex flex-col items-center text-center">
              <span className="text-base sm:text-lg font-black text-white tracking-wide">1v1</span>
              <span className="text-[11px] font-semibold text-slate-300">8 بيادق • مواجهة سريعة</span>
            </div>
          </button>

          {/* Card 3: PLAYERS 4 (Gold Neon) */}
          <button
            type="button"
            data-testid="mode-card-players4"
            onClick={() => startMatchmaking('players_4')}
            className={`group relative rounded-2xl p-3.5 min-h-[100px] flex flex-col items-center justify-center gap-1.5 backdrop-blur-xl border transition-all duration-150 cursor-pointer active:scale-[0.96] active:rotate-[-0.5deg] hover:-translate-y-0.5 ${
              selectedModeCard === 'players_4'
                ? 'bg-gradient-to-b from-amber-950/85 to-[#12162E]/95 border-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.5)]'
                : 'bg-gradient-to-b from-[#1D1B30]/80 to-[#0C1024]/90 border-amber-400/65 hover:border-amber-300 shadow-[0_0_18px_rgba(245,158,11,0.22)]'
            }`}
          >
            <span className="text-2xl sm:text-3xl drop-shadow-[0_4px_10px_rgba(251,191,36,0.5)] group-hover:scale-110 transition-transform">
              👑
            </span>
            <div className="flex flex-col items-center text-center">
              <span className="text-base sm:text-lg font-black text-white tracking-wide">PLAYERS 4</span>
              <span className="text-[11px] font-semibold text-slate-300">بطولة طنجة (4 لاعبين)</span>
            </div>
          </button>

          {/* Card 4: L3ASSAS+3 (Purple Neon) */}
          <button
            type="button"
            data-testid="mode-card-l3assas"
            onClick={() => startMatchmaking('l3assas')}
            className={`group relative rounded-2xl p-3.5 min-h-[100px] flex flex-col items-center justify-center gap-1.5 backdrop-blur-xl border transition-all duration-150 cursor-pointer active:scale-[0.96] active:rotate-[0.5deg] hover:-translate-y-0.5 ${
              selectedModeCard === 'l3assas'
                ? 'bg-gradient-to-b from-purple-950/90 to-[#111033]/95 border-purple-300 shadow-[0_0_26px_rgba(168,85,247,0.55)]'
                : 'bg-gradient-to-b from-[#1B1342]/80 to-[#0B1028]/90 border-purple-400/65 hover:border-purple-300 shadow-[0_0_18px_rgba(168,85,247,0.24)]'
            }`}
          >
            <span className="text-2xl sm:text-3xl drop-shadow-[0_4px_10px_rgba(168,85,247,0.55)] group-hover:scale-110 transition-transform">
              🥷
            </span>
            <div className="flex flex-col items-center text-center">
              <span className="text-base sm:text-lg font-black text-white tracking-wide">L3ASSAS+3</span>
              <span className="text-[11px] font-semibold text-slate-300">3 لاعبين + العساس</span>
            </div>
          </button>
        </section>
      </main>

      {/* 5. BOTTOM PERSISTENT DOCK (iOS Floating Glass Dock: 5 Items with Active Focus & Glowing Marker Underneath) */}
      <div className="fixed bottom-2.5 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-md px-1">
        <nav
          dir="ltr"
          aria-label="التنقل الرئيسي"
          className="w-full px-2.5 py-2 rounded-3xl bg-[#0B1332]/82 backdrop-blur-2xl border border-white/15 shadow-[0_14px_38px_rgba(2,6,23,0.85),inset_0_1px_0_rgba(255,255,255,0.12)] flex items-center justify-around select-none"
        >
          {(
            [
              { id: 'inventory', label: 'المخزون', icon: Package },
              { id: 'tasks', label: 'المهام', icon: CalendarCheck2 },
              { id: 'home', label: 'الرئيسية', icon: Home },
              { id: 'chat', label: 'الدردشة', icon: MessageSquare },
              { id: 'store', label: 'المتجر', icon: ShoppingCart },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isActive = currentActiveTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`dock-tab-${item.id}`}
                onClick={() => handleDockTabClick(item.id)}
                className="relative min-w-[52px] min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer group active:scale-95 transition-transform"
                title={item.label}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
              >
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-600 text-white border border-purple-200/60 shadow-[0_0_20px_rgba(168,85,247,0.7)] -translate-y-0.5 scale-105'
                      : 'text-slate-300/85 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-5 h-5 stroke-[2.1]" />
                </div>

                {/* Small glowing marker underneath active tab */}
                <span
                  aria-hidden="true"
                  className={`h-1 rounded-full transition-all duration-200 ${
                    isActive
                      ? 'w-5 bg-purple-400 shadow-[0_0_10px_rgba(168,85,247,0.95)] opacity-100'
                      : 'w-1.5 bg-transparent opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>
      </div>

      {/* 6. MATCHMAKING QUEUE OVERLAY (BackdropFilter Glass Blur + Cancellation Option) */}
      {queueState?.active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="البحث عن مباراة"
          data-testid="matchmaking-queue-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030718]/75 backdrop-blur-2xl animate-in fade-in duration-200"
        >
          <div className="w-full max-w-sm rounded-3xl p-6 glass-panel border-purple-400/50 shadow-[0_24px_70px_rgba(2,6,23,0.9),0_0_40px_rgba(168,85,247,0.3)] flex flex-col items-center text-center gap-4">
            <div className="relative w-20 h-20 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full border-2 border-purple-400/60 animate-ping" />
              <span className="absolute inset-2 rounded-full border-2 border-cyan-400/70 border-t-transparent animate-spin" />
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-purple-600 flex items-center justify-center text-white shadow-[0_0_20px_rgba(168,85,247,0.65)]">
                <Play className="w-5 h-5 fill-white" />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-black text-white">{queueState.label}</h3>
              <p className="text-xs font-semibold text-purple-200">{queueState.subtitle}</p>
              <span className="mt-1 text-sm font-mono font-black text-cyan-300 tabular-nums">
                {formatQueueClock(queueState.elapsedSec)}
              </span>
            </div>

            <div className="w-full flex items-center gap-2.5 mt-1">
              <button
                type="button"
                data-testid="cancel-matchmaking-button"
                onClick={cancelMatchmakingQueue}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 border border-rose-400/50 text-rose-100 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95"
              >
                <X className="w-4 h-4" />
                <span>إلغاء البحث</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetMode = queueState.mode;
                  cancelMatchmakingQueue();
                  dispatchModeNavigation(targetMode);
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:brightness-110 border border-purple-300/50 text-white font-black text-xs sm:text-sm cursor-pointer transition-all active:scale-95"
              >
                فتح الطاولة الآن
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. OFFLINE PASS & PLAY 4-MODE SELECTOR MODAL */}
      <PassAndPlayModeModal
        isOpen={showPassAndPlayModal}
        onClose={() => setShowPassAndPlayModal(false)}
        onSelectMode={(modeType) => {
          setShowPassAndPlayModal(false);
          onStartOfflinePassAndPlay?.(modeType);
        }}
        lang={lang}
      />
    </div>
  );
};
