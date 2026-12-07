/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  Copy,
  Check,
  Users,
  Play,
  RotateCcw,
  RotateCw,
  LogOut,
  Trophy,
  Bot,
  Share2,
  Sliders,
  AlertTriangle,
  Link as LinkIcon,
  Wifi,
  WifiOff,
  PlusCircle,
  ArrowRightCircle,
  Sparkles,
  Volume2,
  VolumeX,
  Bell,
  Settings as SettingsIcon,
  Home as HomeIcon,
  BarChart3,
  ShoppingBag,
  User as UserIcon,
  BookOpen,
  Crown,
  Award,
  Gift,
  X,
  UserPlus,
  Timer,
  Flame,
  MessageSquare,
  ShoppingCart,
  Mic,
  Calendar,
  Home,
  Pause,
} from 'lucide-react';
import {
  GameRoomState,
  LegalMove,
  PlayerColor,
  PLAYER_ORDER,
  COLOR_CONFIG,
  MoroccanRulesConfig,
  DEFAULT_MOROCCAN_RULES,
  BOARD_ROTATION_BY_COLOR,
  getValidMovesForCurrentState,
  getCurrentActiveColor,
  createInitialGameState,
  executeDiceRoll,
  executePawnMove,
  advanceTurnToNextColor,
  doesCaptureColorEarnExtraTurn,
  getPawnStepProgress,
  GameModeType,
  isPawnNamedRaned,
  STEADY_SNAKE_STEP_MS,
} from './shared/parchisiEngine';
import {
  MoroccanBoard,
  AnimatingPawnState,
  PawnMotionMode,
  getCellCenterCoordinates,
} from './components/MoroccanBoard';
import { RealisticDice3D } from './components/RealisticDice3D';
import { DicePanel } from './components/DicePanel';
import { VoiceChatBar, useRoomVoiceChat } from './components/VoiceChatBar';
import { RulesDrawer } from './components/RulesDrawer';
import { EmojiReactionBar, EmojiReactionEvent } from './components/EmojiReactionBar';
import {
  soundFX,
  SoundCategoriesConfig,
  DEFAULT_SOUND_CONFIG,
} from './utils/soundSynthesizer';
import { SoundSettingsModal } from './components/SoundSettingsModal';
import { FriendsModal } from './components/FriendsModal';
import {
  LeaderboardModal,
  RewardsModal,
  GiftsModal,
  ExitConfirmModal,
  JoinCodeModal,
  ProfileModal,
  StatsModal,
  VictoryModal,
} from './components/MoroccanModals';
import { ChatDrawer, ChatMessage } from './components/ChatDrawer';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage';
import { DeleteMyDataPage } from './components/DeleteMyDataPage';
import { TermsOfServicePage } from './components/TermsOfServicePage';
import { MoroccanHomeScreen } from './components/MoroccanHomeScreen';
import { MoroccanTableLobby } from './components/MoroccanTableLobby';
import { MoroccanInGameView } from './components/MoroccanInGameView';
import {
  MoroccanBackButton,
  RoomLobbyView,
  WaitingRoomView,
  PauseMenuModal,
  MatchResultView,
  ProfileViewModal,
  SettingsViewModal,
  ShopViewModal,
  FriendsViewModal,
  EventsViewModal,
  ClubsViewModal,
  ChatAndVoiceModal,
} from './components/MoroccanUnifiedViews';
import { TableTierId, GameVariant } from './shared/tableTiers';
import { ShareGameModal, triggerNativeOrModalShare } from './components/ShareGameModal';
import { buildShareableGameUrl, getDeployedPublicBaseUrl } from './utils/shareLink';
import {
  DEFAULT_APP_DYNAMIC_CONFIG,
  DEFAULT_BOARD_DESIGNS,
  DEFAULT_DICE_SKINS,
  DEFAULT_PAWN_SKINS,
  AppDynamicConfig,
  DiceSkinConfig,
} from './shared/appConfigTypes';
import { DiceSkinModal, UserSkinState } from './components/DiceSkinModal';
import { BoardSkinModal, UserBoardState } from './components/BoardSkinModal';
import { PawnSkinModal, UserPawnState } from './components/PawnSkinModal';
import { AdminDashboardModal } from './components/AdminDashboardModal';
import { IntroVideoScreen, WelcomeProfileScreen } from './components/StartupIntroFlow';

function safeGetLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetLocal(key: string, val: string): void {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore storage errors in restricted webviews
  }
}

function safeGetSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetSession(key: string, val: string): void {
  try {
    sessionStorage.setItem(key, val);
  } catch {
    // ignore storage errors in restricted webviews
  }
}

function safeRemoveSession(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors in restricted webviews
  }
}

function safeRemoveLocal(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore storage errors in restricted webviews
  }
}

function getOrCreatePlayerId(): string {
  const key = 'moroccan_parchisi_player_id';
  let id = safeGetLocal(key) || safeGetSession(key);
  if (!id) {
    id = `mp-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    safeSetLocal(key, id);
    safeSetSession(key, id);
  } else {
    safeSetLocal(key, id);
    safeSetSession(key, id);
  }
  return id;
}

function loadCachedSkinsForPlayer(pid: string): UserSkinState {
  const raw = safeGetLocal(`moroccan_parchisi_skins_${pid}`);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.unlockedDiceSkins)) {
        const unlocked = Array.from(
          new Set(['classic_ebony_gold', ...parsed.unlockedDiceSkins.filter((s: unknown) => typeof s === 'string')])
        );
        return {
          unlockedDiceSkins: unlocked,
          equippedDiceSkinId:
            typeof parsed.equippedDiceSkinId === 'string' && unlocked.includes(parsed.equippedDiceSkinId)
              ? parsed.equippedDiceSkinId
              : 'classic_ebony_gold',
          tempDiceSkinId: typeof parsed.tempDiceSkinId === 'string' ? parsed.tempDiceSkinId : null,
        };
      }
    } catch {}
  }
  return {
    unlockedDiceSkins: ['classic_ebony_gold'],
    equippedDiceSkinId: 'classic_ebony_gold',
    tempDiceSkinId: null,
  };
}

function saveCachedSkinsForPlayer(pid: string, next: UserSkinState): void {
  if (!pid) return;
  safeSetLocal(`moroccan_parchisi_skins_${pid}`, JSON.stringify(next));
}

function loadCachedBoardsForPlayer(pid: string): UserBoardState {
  const raw = safeGetLocal(`moroccan_parchisi_boards_${pid}`);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.unlockedBoardDesigns)) {
        const unlocked = Array.from(
          new Set([
            'tangier_classic_board',
            ...parsed.unlockedBoardDesigns.filter(
              (s: unknown): s is string => typeof s === 'string' && s !== 'tangier_walnut_wood'
            ),
          ])
        );
        const savedEquipped =
          typeof parsed.equippedBoardDesignId === 'string' &&
          parsed.equippedBoardDesignId !== 'tangier_walnut_wood' &&
          unlocked.includes(parsed.equippedBoardDesignId)
            ? parsed.equippedBoardDesignId
            : 'tangier_classic_board';
        return {
          unlockedBoardDesigns: unlocked,
          equippedBoardDesignId: savedEquipped,
        };
      }
    } catch {}
  }
  return {
    unlockedBoardDesigns: ['tangier_classic_board'],
    equippedBoardDesignId: 'tangier_classic_board',
  };
}

function saveCachedBoardsForPlayer(pid: string, next: UserBoardState): void {
  if (!pid) return;
  safeSetLocal(`moroccan_parchisi_boards_${pid}`, JSON.stringify(next));
}

function loadCachedPawnsForPlayer(pid: string): UserPawnState {
  if (!pid) {
    return {
      unlockedPawnSkins: ['tangier_jewel_crowns'],
      equippedPawnSkinId: 'tangier_jewel_crowns',
    };
  }
  const raw = safeGetLocal(`moroccan_parchisi_pawns_${pid}`);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.unlockedPawnSkins)) {
        const unlocked = Array.from(
          new Set([
            'tangier_jewel_crowns',
            ...parsed.unlockedPawnSkins.filter((s: unknown): s is string => typeof s === 'string'),
          ])
        );
        const savedEquipped =
          typeof parsed.equippedPawnSkinId === 'string' && unlocked.includes(parsed.equippedPawnSkinId)
            ? parsed.equippedPawnSkinId
            : 'tangier_jewel_crowns';
        return {
          unlockedPawnSkins: unlocked,
          equippedPawnSkinId: savedEquipped,
        };
      }
    } catch {}
  }
  return {
    unlockedPawnSkins: ['tangier_jewel_crowns'],
    equippedPawnSkinId: 'tangier_jewel_crowns',
  };
}

function saveCachedPawnsForPlayer(pid: string, next: UserPawnState): void {
  if (!pid) return;
  safeSetLocal(`moroccan_parchisi_pawns_${pid}`, JSON.stringify(next));
}

interface InvitedRoomPreview {
  exists: boolean;
  roomCode?: string;
  mode?: 2 | 4;
  status?: string;
  playerCount?: number;
  maxPlayers?: number;
  isFull?: boolean;
  hostName?: string;
  errorDarija?: string;
  errorMSA?: string;
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [25, 25],
    [50, 50],
    [75, 75],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return typeof window !== 'undefined' ? window.location.pathname : '/';
  });

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (currentPath === '/privacy-policy' || currentPath === '/privacy-policy/') {
    return <PrivacyPolicyPage />;
  }

  if (currentPath === '/delete-my-data' || currentPath === '/delete-my-data/') {
    return <DeleteMyDataPage />;
  }

  if (currentPath === '/terms' || currentPath === '/terms/') {
    return <TermsOfServicePage />;
  }

  const [playerId, setPlayerId] = useState<string>(getOrCreatePlayerId);
  const [playerName, setPlayerName] = useState<string>(
    () => safeGetLocal('moroccan_parchisi_name') || ''
  );
  const [playerAvatar, setPlayerAvatar] = useState<string>(
    () => safeGetLocal('moroccan_parchisi_avatar') || '👑'
  );
  const [pawnSize, setPawnSize] = useState<'small' | 'normal' | 'large'>(() => {
    const saved = safeGetLocal('moroccan_parchisi_pawn_size');
    if (saved === 'small' || saved === 'normal' || saved === 'large') return saved;
    return 'normal';
  });
  const [showChatDrawer, setShowChatDrawer] = useState<boolean>(false);
  const showChatDrawerRef = useRef<boolean>(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [showVictoryModal, setShowVictoryModal] = useState<boolean>(false);
  const victoryAnnouncedRef = useRef<boolean>(false);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [invitedCodeFromUrl, setInvitedCodeFromUrl] = useState<string | null>(null);
  const [invitedRoomInfo, setInvitedRoomInfo] = useState<InvitedRoomPreview | null>(null);
  const [selectedMode, setSelectedMode] = useState<2 | 3 | 4>(4);
  const [lang, setLang] = useState<'darija' | 'msa'>('darija');
  const [soundConfig, setSoundConfig] = useState<SoundCategoriesConfig>(() => ({
    ...soundFX.config,
  }));
  const [showSoundModal, setShowSoundModal] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [showFriendsModal, setShowFriendsModal] = useState<boolean>(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState<boolean>(false);
  const [showRewardsModal, setShowRewardsModal] = useState<boolean>(false);
  const [showGiftsModal, setShowGiftsModal] = useState<boolean>(false);
  const [showExitConfirmModal, setShowExitConfirmModal] = useState<boolean>(false);
  const [showJoinCodeModal, setShowJoinCodeModal] = useState<boolean>(false);
  const [showShopModal, setShowShopModal] = useState<boolean>(false);
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  const [activeNavTab, setActiveNavTab] = useState<'home' | 'stats' | 'rooms' | 'shop' | 'profile'>('home');
  const [currentView, setCurrentView] = useState<'home' | 'lobby' | 'room_lobby' | 'waiting_room' | 'game'>('home');
  const currentViewRef = useRef(currentView);
  useEffect(() => {
    currentViewRef.current = currentView;
  }, [currentView]);
  const [pendingRoomCode, setPendingRoomCode] = useState<string>('');
  const [lobbyMode, setLobbyMode] = useState<2 | 3 | 4>(2);
  const [lobbyGameModeType, setLobbyGameModeType] = useState<GameModeType>('1v1_classic');
  const [offlineModeType, setOfflineModeType] = useState<GameModeType>('1v1_classic');
  const [selectedTableTier, setSelectedTableTier] = useState<TableTierId>('beginner');
  const [showPauseMenuModal, setShowPauseMenuModal] = useState<boolean>(false);
  const [showSettingsViewModal, setShowSettingsViewModal] = useState<boolean>(false);
  const [showEventsViewModal, setShowEventsViewModal] = useState<boolean>(false);
  const [showClubsViewModal, setShowClubsViewModal] = useState<boolean>(false);
  const [showChatAndVoiceModal, setShowChatAndVoiceModal] = useState<boolean>(false);
  const [showShareGameModal, setShowShareGameModal] = useState<boolean>(false);
  const [isVoiceActive, setIsVoiceActive] = useState<boolean>(false);
  const [socketInstance, setSocketInstance] = useState<Socket | null>(null);
  const [dynamicConfig, setDynamicConfig] = useState<AppDynamicConfig>(DEFAULT_APP_DYNAMIC_CONFIG);
  const [userSkinState, setUserSkinState] = useState<UserSkinState>(() =>
    loadCachedSkinsForPlayer(getOrCreatePlayerId())
  );
  useEffect(() => {
    saveCachedSkinsForPlayer(playerId, userSkinState);
  }, [playerId, userSkinState]);
  const [showDiceSkinModal, setShowDiceSkinModal] = useState<boolean>(false);
  const [userBoardState, setUserBoardState] = useState<UserBoardState>(() =>
    loadCachedBoardsForPlayer(getOrCreatePlayerId())
  );
  useEffect(() => {
    saveCachedBoardsForPlayer(playerId, userBoardState);
  }, [playerId, userBoardState]);
  const [showBoardSkinModal, setShowBoardSkinModal] = useState<boolean>(false);
  const [userPawnState, setUserPawnState] = useState<UserPawnState>(() =>
    loadCachedPawnsForPlayer(getOrCreatePlayerId())
  );
  useEffect(() => {
    saveCachedPawnsForPlayer(playerId, userPawnState);
  }, [playerId, userPawnState]);
  const [showPawnSkinModal, setShowPawnSkinModal] = useState<boolean>(false);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [showAdminDashboard, setShowAdminDashboard] = useState<boolean>(
    () => typeof window !== 'undefined' && (window.location.pathname === '/admin' || window.location.pathname === '/admin/')
  );
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() => {
    const flagged = safeGetLocal('moroccan_parchisi_onboarded') === 'true';
    const existingName = (safeGetLocal('moroccan_parchisi_name') || '').trim();
    const existingFb =
      safeGetLocal('moroccan_parchisi_fb_auth') === 'true' ||
      Boolean(safeGetLocal('moroccan_parchisi_fb_profile'));
    return Boolean(flagged || existingName.length > 0 || existingFb);
  });
  const [startupPhase, setStartupPhase] = useState<'intro' | 'welcome' | 'ready'>(() => {
    if (
      typeof window !== 'undefined' &&
      (window.location.pathname === '/admin' || window.location.pathname === '/admin/')
    ) {
      return 'ready';
    }
    return 'intro';
  });
  const [isIntroReplay, setIsIntroReplay] = useState<boolean>(false);
  const handleIntroComplete = useCallback(() => {
    if (isIntroReplay || hasCompletedOnboarding) {
      setIsIntroReplay(false);
      setStartupPhase('ready');
    } else {
      setStartupPhase('welcome');
    }
  }, [isIntroReplay, hasCompletedOnboarding]);
  const [isSpectator, setIsSpectator] = useState<boolean>(false);
  const [isQueuedForNextMatch, setIsQueuedForNextMatch] = useState<boolean>(false);
  const [myQueuePosition, setMyQueuePosition] = useState<number | null>(null);
  const [roomJoinOptionsModal, setRoomJoinOptionsModal] = useState<{
    roomCode: string;
    canSpectate: boolean;
    canQueueNextMatch: boolean;
    reason: 'ROOM_FULL' | 'MATCH_IN_PROGRESS';
    hostName?: string;
    playerCount?: number;
    maxPlayers?: number;
    spectatorsCount?: number;
    queuedCount?: number;
  } | null>(null);
  const audioBeforeAdRef = useRef<boolean | null>(null);

  const [playerCoins, setPlayerCoins] = useState<number>(() => {
    const saved = safeGetLocal('moroccan_parchisi_coins');
    return saved ? parseInt(saved, 10) : 5200;
  });
  const [playerGems, setPlayerGems] = useState<number>(() => {
    const saved = safeGetLocal('moroccan_parchisi_gems');
    return saved ? parseInt(saved, 10) : 25000;
  });
  const [playerLevel, setPlayerLevel] = useState<number>(() => {
    const saved = safeGetLocal('moroccan_parchisi_level');
    return saved ? parseInt(saved, 10) : 15;
  });
  const [playerXp, setPlayerXp] = useState<number>(() => {
    const saved = safeGetLocal('moroccan_parchisi_xp');
    return saved ? parseInt(saved, 10) : 24;
  });

  const [isFacebookConnected, setIsFacebookConnected] = useState<boolean>(() => {
    return safeGetLocal('moroccan_parchisi_fb_auth') === 'true';
  });
  const [facebookProfile, setFacebookProfile] = useState<{
    name: string;
    avatar: string;
    email?: string;
    id?: string;
  } | null>(() => {
    const saved = safeGetLocal('moroccan_parchisi_fb_profile');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });
  const [incomingInvite, setIncomingInvite] = useState<{
    inviteId: string;
    fromPlayerId: string;
    fromPlayerName: string;
    fromPlayerAvatar: string;
    roomCode: string;
    mode: number;
  } | null>(null);

  const [roomState, setRoomState] = useState<GameRoomState | null>(null);
  const [legalMoves, setLegalMoves] = useState<LegalMove[]>([]);
  const [activeReactions, setActiveReactions] = useState<EmojiReactionEvent[]>([]);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [isRollingAnim, setIsRollingAnim] = useState<boolean>(false);
  const [socketConnected, setSocketConnected] = useState<boolean>(false);
  const [manualRotationOffset, setManualRotationOffset] = useState<number>(0);
  const [themeMode, setThemeMode] = useState<'reference' | 'heritage' | 'classic'>(() => {
    const saved = safeGetLocal('moroccan_parchisi_theme');
    if (saved === 'heritage' || saved === 'classic' || saved === 'reference') return saved;
    return 'reference';
  });

  const handleToggleTheme = () => {
    const next = themeMode === 'reference' ? 'heritage' : themeMode === 'heritage' ? 'classic' : 'reference';
    setThemeMode(next);
    safeSetLocal('moroccan_parchisi_theme', next);
  };

  const socketRef = useRef<Socket | null>(null);
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  const roomStateRef = useRef<GameRoomState | null>(null);
  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);
  const latestRoomCodeRef = useRef<string | null>(null);
  const latestStateSeqRef = useRef<number>(0);
  const serverClockOffsetMsRef = useRef<number>(0);
  const prevHistoryIdRef = useRef<string | null>(null);
  const prevTurnKeyRef = useRef<string | null>(null);
  const rollAnimFailSafeRef = useRef<NodeJS.Timeout | null>(null);
  const [animatingPawns, setAnimatingPawns] = useState<AnimatingPawnState[]>([]);
  const animationTimeoutsRef = useRef<NodeJS.Timeout[]>([]);
  const animationRafRef = useRef<number | null>(null);
  const [onBoardDice, setOnBoardDice] = useState<{
    visible: boolean;
    value: number | null;
    isRolling: boolean;
    isExiting: boolean;
    rollKey: number;
    diceSkinId?: string | null;
  } | null>(null);
  const onBoardDiceTimeoutsRef = useRef<NodeJS.Timeout[]>([]);
  const offlineAutoPassTimerRef = useRef<NodeJS.Timeout | null>(null);
  const offlineBotTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastActiveRollRef = useRef<number | null>(null);

  const clearOfflineTimers = useCallback(() => {
    if (offlineAutoPassTimerRef.current) {
      clearTimeout(offlineAutoPassTimerRef.current);
      offlineAutoPassTimerRef.current = null;
    }
    if (offlineBotTimerRef.current) {
      clearTimeout(offlineBotTimerRef.current);
      offlineBotTimerRef.current = null;
    }
  }, []);

  const clearRollAnimTimers = useCallback(() => {
    if (rollAnimFailSafeRef.current) {
      clearTimeout(rollAnimFailSafeRef.current);
      rollAnimFailSafeRef.current = null;
    }
    setIsRollingAnim(false);
  }, []);

  const clearOnBoardDice = useCallback(() => {
    onBoardDiceTimeoutsRef.current.forEach((t) => clearTimeout(t));
    onBoardDiceTimeoutsRef.current = [];
    setOnBoardDice(null);
  }, []);

  const runSequentialPawnAnimation = useCallback(
    ({
      color,
      pawnIndex,
      pawnName,
      from,
      to,
      path,
      releasedPawnIndices,
      captured,
      capturedTarget,
      stepsUsed,
      goalReached,
    }: {
      color: PlayerColor;
      pawnIndex: number;
      pawnName?: string;
      from?: number;
      to: number;
      path?: number[];
      releasedPawnIndices?: number[];
      captured?: boolean;
      capturedTarget?: { color: PlayerColor; pawnIndex: number };
      stepsUsed?: number;
      goalReached?: boolean;
    }) => {
      // Cancel any ongoing animation & timeouts cleanly
      if (animationRafRef.current !== null) {
        cancelAnimationFrame(animationRafRef.current);
        animationRafRef.current = null;
      }
      animationTimeoutsRef.current.forEach((t) => clearTimeout(t));
      animationTimeoutsRef.current = [];
      clearOnBoardDice();
      soundFX.stopTimerSounds();

      const cells = path && path.length > 0 ? path : [to];
      const isMultiRelease = Array.isArray(releasedPawnIndices) && releasedPawnIndices.length > 1;
      const pawnsToAnimate = isMultiRelease ? releasedPawnIndices : [pawnIndex];
      const modeType = roomStateRef.current?.gameModeType;
      const startCell = typeof from === 'number' ? from : cells[0];

      // Steady balanced pace (STEADY_SNAKE_STEP_MS = 105ms across normal, 20-step, and capture):
      // - Capture move: subtle 8px serpentine imagination wave + fading trail dots + Snake Head Strike
      // - 20-step move: subtle 6px serpentine imagination wave + fading trail dots
      // - Normal move: clean straight path (0px wave, no trail dots)
      const isCaptureMove = Boolean(captured);
      const effectiveSteps = Math.max(cells.length, stepsUsed || 0);
      const useSnakeImagination = isCaptureMove || effectiveSteps >= 20;
      const motionMode: PawnMotionMode = useSnakeImagination ? 'snake-imagination' : 'normal';
      const stepDuration = STEADY_SNAKE_STEP_MS;

      // Precompute start/end coordinates for each segment & pawn
      const perPawnSegments = pawnsToAnimate.map((pIdx) => {
        const segs = cells.map((nextCell, sIdx) => {
          const prevCell = sIdx === 0 ? startCell : cells[sIdx - 1];
          const startPt = getCellCenterCoordinates(prevCell, color, pIdx, 0, 1, modeType);
          const endPt = getCellCenterCoordinates(nextCell, color, pIdx, 0, 1, modeType);
          return { nextCell, startPt, endPt };
        });
        return {
          pIdx,
          segs,
          trail: [] as Array<{ id: number; cx: number; cy: number; bornAt: number }>,
          lastTrailSpawnAt: -Infinity,
          lastAngleDeg: 0,
        };
      });

      let finished = false;
      let captureSoundPlayed = false;
      let lastSoundStep = -1;
      let nextTrailDotId = 1;
      const TRAIL_SPAWN_INTERVAL_MS = (STEADY_SNAKE_STEP_MS / 7) * 2; // matches frames=7, f % 2 === 0
      const TRAIL_DOT_LIFETIME_MS = 680;
      const totalSteps = cells.length;
      const startTime = performance.now();

      const finalizeAnimation = () => {
        if (finished) return;
        finished = true;
        if (animationRafRef.current !== null) {
          cancelAnimationFrame(animationRafRef.current);
          animationRafRef.current = null;
        }
        const isRaned = isPawnNamedRaned(roomStateRef.current, color, pawnIndex, pawnName);
        if (goalReached && isRaned) {
          const ranedGoalTimeout = setTimeout(() => {
            setAnimatingPawns([
              {
                color,
                pawnIndex,
                currentCell: 108,
                stepIndex: totalSteps,
                totalSteps: totalSteps + 1,
                isRanedGoal: true,
                pawnName: 'Raned',
              },
            ]);
            soundFX.playGoalFanfare();

            const finishTimeout = setTimeout(() => {
              setAnimatingPawns([]);
            }, 550);
            animationTimeoutsRef.current.push(finishTimeout);
          }, stepDuration);
          animationTimeoutsRef.current.push(ranedGoalTimeout);
        } else {
          setAnimatingPawns([]);
          if (isCaptureMove && !captureSoundPlayed) {
            captureSoundPlayed = true;
            soundFX.playCapture();
          } else if (goalReached) {
            soundFX.playGoalFanfare();
          }
        }
      };

      const startSnakeHeadStrike = () => {
        if (finished) return;
        const primaryEntry = perPawnSegments[0];
        const finalSeg = primaryEntry?.segs[primaryEntry.segs.length - 1];
        if (!primaryEntry || !finalSeg) {
          finalizeAnimation();
          return;
        }

        const strikeStart = performance.now();
        const STRIKE_DURATION_MS = 360;
        const victimColor: PlayerColor =
          capturedTarget?.color || (color === 'blue' ? 'red' : 'blue');

        const strikeTick = (now: number) => {
          if (finished) return;
          const strikeProgress = Math.min(1, Math.max(0, (now - strikeStart) / STRIKE_DURATION_MS));

          if (strikeProgress >= 0.42 && !captureSoundPlayed) {
            captureSoundPlayed = true;
            soundFX.playCapture();
          }

          // Keep recent trail dots fading out naturally during the strike
          primaryEntry.trail = primaryEntry.trail.filter(
            (dot) => now - dot.bornAt < TRAIL_DOT_LIFETIME_MS
          );

          setAnimatingPawns([
            {
              color,
              pawnIndex: primaryEntry.pIdx,
              currentCell: finalSeg.nextCell,
              stepIndex: totalSteps - 1,
              totalSteps,
              snakeX: finalSeg.endPt.cx,
              snakeY: finalSeg.endPt.cy,
              angleDeg: primaryEntry.lastAngleDeg,
              motionMode: 'snake-imagination',
              trailPoints: primaryEntry.trail.map(({ id, cx, cy }) => ({ id, cx, cy })),
              snakeStrike: {
                attackerColor: color,
                victimColor,
                x: finalSeg.endPt.cx,
                y: finalSeg.endPt.cy,
                angleDeg: primaryEntry.lastAngleDeg,
                progress: strikeProgress,
              },
            },
          ]);

          if (strikeProgress >= 1) {
            finalizeAnimation();
            return;
          }

          animationRafRef.current = requestAnimationFrame(strikeTick);
        };

        animationRafRef.current = requestAnimationFrame(strikeTick);
      };

      // Per-frame steady motion loop (105ms per square, subtle snake-imagination wave + fading trail dots)
      const tick = (now: number) => {
        if (finished) return;
        const elapsed = Math.max(0, now - startTime);
        const rawProgress = elapsed / stepDuration;
        const segIdx = Math.min(totalSteps - 1, Math.floor(rawProgress));
        const t = rawProgress >= totalSteps ? 1 : Math.min(1, rawProgress - segIdx);

        if (segIdx > lastSoundStep) {
          lastSoundStep = segIdx;
          soundFX.playMoveStep(segIdx);
        }

        // Balanced subtle snake-imagination wave amplitude:
        // - capture: 8px alternating wave
        // - 20-step bonus: 6px alternating wave
        // - normal: 0px straight path
        const stepNumber = segIdx + 1;
        const dir = stepNumber % 2 === 0 ? 1 : -1;
        const waveAmplitude = useSnakeImagination ? (isCaptureMove ? 8 * dir : 6 * dir) : 0;

        const nextAnimating: AnimatingPawnState[] = perPawnSegments.map((entry) => {
          const seg = entry.segs[segIdx];
          const dx = seg.endPt.cx - seg.startPt.cx;
          const dy = seg.endPt.cy - seg.startPt.cy;
          const len = Math.hypot(dx, dy) || 1;
          const perpX = (-dy / len) * Math.sin(t * Math.PI) * waveAmplitude;
          const perpY = (dx / len) * Math.sin(t * Math.PI) * waveAmplitude;
          const x = seg.startPt.cx + dx * t + perpX;
          const y = seg.startPt.cy + dy * t + perpY;
          const angleDeg = (Math.atan2(dy + perpY * 0.25, dx + perpX * 0.25) * 180) / Math.PI;
          if (Math.hypot(dx, dy) > 0.5) {
            entry.lastAngleDeg = angleDeg;
          }

          if (useSnakeImagination) {
            if (now - entry.lastTrailSpawnAt >= TRAIL_SPAWN_INTERVAL_MS) {
              entry.lastTrailSpawnAt = now;
              entry.trail.push({ id: nextTrailDotId++, cx: x, cy: y, bornAt: now });
            }
            // Prune dots whose 650ms fade animation has completed
            entry.trail = entry.trail.filter((dot) => now - dot.bornAt < TRAIL_DOT_LIFETIME_MS);
          }

          return {
            color,
            pawnIndex: entry.pIdx,
            currentCell: seg.nextCell,
            stepIndex: segIdx,
            totalSteps,
            snakeX: x,
            snakeY: y,
            angleDeg: entry.lastAngleDeg,
            motionMode,
            trailPoints: useSnakeImagination
              ? entry.trail.map(({ id, cx, cy }) => ({ id, cx, cy }))
              : [],
          };
        });

        setAnimatingPawns(nextAnimating);

        if (rawProgress >= totalSteps) {
          if (isCaptureMove) {
            startSnakeHeadStrike();
          } else {
            finalizeAnimation();
          }
          return;
        }

        animationRafRef.current = requestAnimationFrame(tick);
      };

      animationRafRef.current = requestAnimationFrame(tick);

      // Failsafe cleanup if tab is backgrounded mid-animation
      const failsafe = setTimeout(
        finalizeAnimation,
        totalSteps * stepDuration + (isCaptureMove ? 560 : 240)
      );
      animationTimeoutsRef.current.push(failsafe);
    },
    [clearOnBoardDice]
  );

  const resetRoomTrackingState = useCallback(() => {
    latestRoomCodeRef.current = null;
    latestStateSeqRef.current = 0;
    prevHistoryIdRef.current = null;
    prevTurnKeyRef.current = null;
    clearRollAnimTimers();
    clearOnBoardDice();
  }, [clearRollAnimTimers, clearOnBoardDice]);

  const triggerOnBoardDice = useCallback((rolledValue: number, diceSkinId?: string | null) => {
    // Clear any previous timeouts immediately for a clean reset
    onBoardDiceTimeoutsRef.current.forEach((t) => clearTimeout(t));
    onBoardDiceTimeoutsRef.current = [];

    const safeValue = Math.min(6, Math.max(1, rolledValue || 1));
    const rollKey = Date.now();

    // 1. Tossing stage: 3D tumbling & bouncing directly on Moroccan board table (0-700ms)
    setOnBoardDice({
      visible: true,
      value: safeValue,
      isRolling: true,
      isExiting: false,
      rollKey,
      diceSkinId: diceSkinId ?? null,
    });
    setIsRollingAnim(true);

    // 2. Impact & settle on authoritative face; clear numeric badge pops up (at 700ms)
    const landTimeout = setTimeout(() => {
      setIsRollingAnim(false);
      setOnBoardDice((prev) => {
        if (!prev || prev.rollKey !== rollKey) return prev;
        return {
          ...prev,
          value: safeValue,
          isRolling: false,
          isExiting: false,
        };
      });
    }, 700);

    // 3. Clear readable display for ~900ms, then initiate smooth exit transition (at 1600ms)
    const exitTimeout = setTimeout(() => {
      setOnBoardDice((prev) => {
        if (!prev || prev.rollKey !== rollKey) return prev;
        return {
          ...prev,
          isExiting: true,
        };
      });
    }, 1600);

    // 4. Fully unmount 3D dice from board after 360ms return glide completes (at 1980ms)
    const removeTimeout = setTimeout(() => {
      setOnBoardDice((prev) => {
        if (!prev || prev.rollKey !== rollKey) return prev;
        return null;
      });
    }, 1980);

    onBoardDiceTimeoutsRef.current.push(landTimeout, exitTimeout, removeTimeout);
  }, []);

  const [remainingSeconds, setRemainingSeconds] = useState<number>(30);
  const turnTimeoutSentForTurnKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!roomState || roomState.status !== 'PLAYING' || !roomState.turnStartTime) {
      setRemainingSeconds(roomState?.turnDurationSeconds || 30);
      return;
    }
    const updateTimer = () => {
      const duration = roomState.turnDurationSeconds || 30;
      const authoritativeNow = Date.now() + serverClockOffsetMsRef.current;
      const elapsed = Math.max(0, Math.floor((authoritativeNow - (roomState.turnStartTime || authoritativeNow)) / 1000));
      const left = Math.max(0, duration - elapsed);
      setRemainingSeconds(left);
    };
    updateTimer();
    const interval = setInterval(updateTimer, 250);
    return () => clearInterval(interval);
  }, [
    roomState?.turnStartTime,
    roomState?.status,
    roomState?.turnDurationSeconds,
    roomState?.currentTurnIndex,
    roomState?.stateSeq,
  ]);

  // AudioContext mobile unlocking on user gesture
  useEffect(() => {
    const unlock = () => {
      soundFX.unlockAudio();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
  }, []);

  // Turn tracking & immediate turn notifications (Sound + Mobile Vibration)
  const lastNotifiedTurnKeyRef = useRef<string | null>(null);
  const lastPlayedTickRef = useRef<number | null>(null);

  useEffect(() => {
    if (!roomState || roomState.status !== 'PLAYING') {
      soundFX.stopTimerSounds();
      return;
    }

    const currentTurnKey = `${roomState.roomCode || 'local'}-${roomState.currentTurnIndex}-${roomState.turnStartTime || 0}`;
    if (lastNotifiedTurnKeyRef.current !== currentTurnKey) {
      lastNotifiedTurnKeyRef.current = currentTurnKey;
      lastPlayedTickRef.current = null;
      turnTimeoutSentForTurnKeyRef.current = null;
      soundFX.stopTimerSounds();

      const activeColor = getCurrentActiveColor(roomState);
      const isOfflineRoom = roomState.roomCode === 'OFFLINE';
      const activeSlot = roomState.players.find((p) => p.assignedColors.includes(activeColor));
      const mySlot = roomState.players.find((p) => p.playerId === playerId);
      const isMyTurnNow = isOfflineRoom
        ? Boolean(activeSlot && !activeSlot.isBot)
        : Boolean(mySlot && mySlot.assignedColors.includes(activeColor));

      // Immediately notify player once per turn: chime + phone vibration
      soundFX.playTurnNotification(isMyTurnNow);
    }
  }, [roomState?.roomCode, roomState?.currentTurnIndex, roomState?.turnStartTime, roomState?.status, playerId]);

  // Turn timer countdown sounds: exact 10, 9, 8, 7, 6, 5, 4, 3, 2, 1 warning ticks, Time's Up sound & Auto Play trigger
  useEffect(() => {
    if (!roomState || roomState.status !== 'PLAYING') {
      soundFX.stopTimerSounds();
      return;
    }

    const currentTurnKey = `${roomState.roomCode || 'local'}-${roomState.currentTurnIndex}-${roomState.turnStartTime || 0}`;

    if (remainingSeconds <= 10 && remainingSeconds >= 1) {
      if (lastPlayedTickRef.current !== remainingSeconds) {
        lastPlayedTickRef.current = remainingSeconds;
        soundFX.playTimerWarningTick(remainingSeconds);
      }
    } else if (remainingSeconds === 0) {
      if (lastPlayedTickRef.current !== 0) {
        lastPlayedTickRef.current = 0;
        soundFX.playTimesUpSound();
      }

      // Safely signal turn timeout to server immediately if player did not complete move
      // Fires once per turnKey and automatically resets on every single turn!
      if (turnTimeoutSentForTurnKeyRef.current !== currentTurnKey) {
        turnTimeoutSentForTurnKeyRef.current = currentTurnKey;
        if (socketRef.current && roomState.roomCode && roomState.roomCode !== 'OFFLINE') {
          socketRef.current.emit('player_turn_timeout', {
            roomCode: roomState.roomCode,
            playerId,
          });
        }
      }
    } else if (remainingSeconds > 10) {
      lastPlayedTickRef.current = null;
    }
  }, [
    remainingSeconds,
    roomState?.status,
    roomState?.roomCode,
    roomState?.currentTurnIndex,
    roomState?.turnStartTime,
    playerId,
  ]);

  // Detect ?room=CODE or ?code=CODE in URL when friend opens invite link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = (params.get('room') || params.get('code') || '').trim().toUpperCase();
    if (roomParam) {
      setJoinCodeInput(roomParam);
      setInvitedCodeFromUrl(roomParam);
      setPendingRoomCode(roomParam);
      safeSetSession('moroccan_parchisi_room', roomParam);
      fetch(`/api/room/${encodeURIComponent(roomParam)}?playerId=${encodeURIComponent(playerId)}`)
        .then(async (r) => {
          const data = await r.json();
          setInvitedRoomInfo(data);
          if (!r.ok && data.errorDarija) {
            setErrorToast(lang === 'darija' ? data.errorDarija : data.errorMSA);
          }
        })
        .catch(() => {});
    }
  }, [lang, playerId]);

  // Detect OAuth callback return (?login=success or ?login=error) for mobile Safari and full-window OAuth redirects
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const loginStatus = params.get('login');
    const loginError = params.get('error');

    if (loginStatus === 'success') {
      try {
        const preservedRoom = params.get('room') || params.get('code');
        const cleanUrl = preservedRoom
          ? `${window.location.pathname}?room=${encodeURIComponent(preservedRoom.trim().toUpperCase())}`
          : window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      } catch {}

      const savedProfile = safeGetLocal('moroccan_parchisi_fb_profile');
      let parsedUser: any = null;
      if (savedProfile) {
        try {
          parsedUser = JSON.parse(savedProfile);
        } catch {}
      }

      const displayName = parsedUser?.name || safeGetLocal('moroccan_parchisi_name') || 'لاعب فيسبوك';
      const displayAvatar = parsedUser?.avatar || safeGetLocal('moroccan_parchisi_avatar') || '👑';
      const effectivePlayerId =
        parsedUser?.id && typeof parsedUser.id === 'string' ? parsedUser.id : playerId;

      if (effectivePlayerId !== playerId) {
        setPlayerId(effectivePlayerId);
        safeSetLocal('moroccan_parchisi_player_id', effectivePlayerId);
        safeSetSession('moroccan_parchisi_player_id', effectivePlayerId);
      }

      setIsFacebookConnected(true);
      if (parsedUser) {
        setFacebookProfile(parsedUser);
        if (Array.isArray(parsedUser.unlockedDiceSkins)) {
          const nextSkins: UserSkinState = {
            unlockedDiceSkins: Array.from(new Set(['classic_ebony_gold', ...parsedUser.unlockedDiceSkins])),
            equippedDiceSkinId: parsedUser.equippedDiceSkinId || 'classic_ebony_gold',
            tempDiceSkinId: parsedUser.tempDiceSkinId ?? null,
          };
          setUserSkinState(nextSkins);
          saveCachedSkinsForPlayer(effectivePlayerId, nextSkins);
        }
      }
      setPlayerName(displayName);
      setPlayerAvatar(displayAvatar);

      soundFX.playGoalFanfare();
      setErrorToast(
        lang === 'darija'
          ? `🇲🇦 مرحباً بك ${displayName}! تم تسجيل الدخول عبر فيسبوك بنجاح.`
          : `🇲🇦 أهلاً بك ${displayName}! تم تسجيل الدخول عبر فيسبوك بنجاح.`
      );
      setTimeout(() => setErrorToast(null), 6000);

      // Synchronize with server /api/auth/me
      fetch(`/api/auth/me?playerId=${encodeURIComponent(effectivePlayerId)}`)
        .then((r) => r.json())
        .then((data) => {
          if (data?.user) {
            if (data.authenticated) {
              setIsFacebookConnected(true);
              setFacebookProfile(data.user);
            }
            if (data.user.name) {
              setPlayerName(data.user.name);
              safeSetLocal('moroccan_parchisi_name', data.user.name);
            }
            if (data.user.avatar) {
              setPlayerAvatar(data.user.avatar);
              safeSetLocal('moroccan_parchisi_avatar', data.user.avatar);
            }
            if (typeof data.user.coins === 'number') {
              setPlayerCoins(data.user.coins);
              safeSetLocal('moroccan_parchisi_coins', String(data.user.coins));
            }
            if (typeof data.user.gems === 'number') {
              setPlayerGems(data.user.gems);
              safeSetLocal('moroccan_parchisi_gems', String(data.user.gems));
            }
            if (Array.isArray(data.user.unlockedDiceSkins)) {
              const nextSkins: UserSkinState = {
                unlockedDiceSkins: Array.from(new Set(['classic_ebony_gold', ...data.user.unlockedDiceSkins])),
                equippedDiceSkinId: data.user.equippedDiceSkinId || 'classic_ebony_gold',
                tempDiceSkinId: data.user.tempDiceSkinId ?? null,
              };
              setUserSkinState(nextSkins);
              saveCachedSkinsForPlayer(effectivePlayerId, nextSkins);
            }
          }
        })
        .catch(() => {});

      if (socketRef.current?.connected) {
        socketRef.current.emit('player_presence', {
          playerId: effectivePlayerId,
          name: displayName,
          avatar: displayAvatar,
          facebookId: parsedUser?.facebookId || parsedUser?.id,
          isFacebookAuth: true,
          currentRoomCode: roomState?.roomCode,
          inGame: roomState?.status === 'PLAYING',
        });
      }
    } else if (loginStatus === 'error') {
      try {
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      } catch {}

      const msg = loginError ? decodeURIComponent(loginError) : 'تعذر إتمام تسجيل الدخول';
      setErrorToast(
        lang === 'darija'
          ? `فشل تسجيل الدخول عبر فيسبوك: ${msg}`
          : `فشل تسجيل الدخول عبر فيسبوك: ${msg}`
      );
      setTimeout(() => setErrorToast(null), 6000);
    }
  }, [lang, playerId, roomState?.roomCode, roomState?.status]);

  // Synchronize Facebook login when user returns to game tab (focus / visibilitychange)
  useEffect(() => {
    const handleFocusCheck = () => {
      if (!isFacebookConnected) {
        const savedAuth = safeGetLocal('moroccan_parchisi_fb_auth');
        if (savedAuth === 'true') {
          const savedProfile = safeGetLocal('moroccan_parchisi_fb_profile');
          let parsedUser: any = null;
          if (savedProfile) {
            try {
              parsedUser = JSON.parse(savedProfile);
            } catch {}
          }
          const displayName = parsedUser?.name || safeGetLocal('moroccan_parchisi_name') || 'لاعب فيسبوك';
          const displayAvatar = parsedUser?.avatar || safeGetLocal('moroccan_parchisi_avatar') || '👑';

          setIsFacebookConnected(true);
          if (parsedUser) setFacebookProfile(parsedUser);
          setPlayerName(displayName);
          setPlayerAvatar(displayAvatar);

          soundFX.playGoalFanfare();
          setErrorToast(
            lang === 'darija'
              ? `🇲🇦 مرحباً بك ${displayName}! تم تسجيل الدخول عبر فيسبوك بنجاح.`
              : `🇲🇦 أهلاً بك ${displayName}! تم تسجيل الدخول عبر فيسبوك بنجاح.`
          );
          setTimeout(() => setErrorToast(null), 5000);

          if (socketRef.current?.connected) {
            socketRef.current.emit('player_presence', {
              playerId,
              name: displayName,
              avatar: displayAvatar,
              facebookId: parsedUser?.facebookId || parsedUser?.id,
              isFacebookAuth: true,
              currentRoomCode: roomState?.roomCode,
              inGame: roomState?.status === 'PLAYING',
            });
          }
        }
      }
    };

    window.addEventListener('focus', handleFocusCheck);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        handleFocusCheck();
        if (
          roomStateRef.current?.roomCode &&
          roomStateRef.current.roomCode !== 'OFFLINE' &&
          socketRef.current?.connected
        ) {
          socketRef.current.emit('request_room_sync', {
            roomCode: roomStateRef.current.roomCode,
            playerId,
          });
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('focus', handleFocusCheck);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isFacebookConnected, lang, playerId, roomState?.roomCode, roomState?.status]);

  const refreshEconomyAndSkins = useCallback((targetId: string) => {
    if (!targetId) return;
    fetch(`/api/user/balance?playerId=${encodeURIComponent(targetId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.success) {
          if (typeof data.coins === 'number') {
            setPlayerCoins(data.coins);
            safeSetLocal('moroccan_parchisi_coins', String(data.coins));
          }
          if (typeof data.gems === 'number') {
            setPlayerGems(data.gems);
            safeSetLocal('moroccan_parchisi_gems', String(data.gems));
          }
          if (typeof data.level === 'number') {
            setPlayerLevel(data.level);
            safeSetLocal('moroccan_parchisi_level', String(data.level));
          }
          if (typeof data.xp === 'number') {
            setPlayerXp(data.xp);
            safeSetLocal('moroccan_parchisi_xp', String(data.xp));
          }
          if (Array.isArray(data.unlockedDiceSkins)) {
            const nextSkins: UserSkinState = {
              unlockedDiceSkins: Array.from(new Set(['classic_ebony_gold', ...data.unlockedDiceSkins])),
              equippedDiceSkinId: data.equippedDiceSkinId || 'classic_ebony_gold',
              tempDiceSkinId: data.tempDiceSkinId ?? null,
            };
            setUserSkinState(nextSkins);
            saveCachedSkinsForPlayer(targetId, nextSkins);
          }
        }
      })
      .catch(() => {});

    fetch(`/api/skins/state?playerId=${encodeURIComponent(targetId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.unlockedDiceSkins)) {
          const nextSkins: UserSkinState = {
            unlockedDiceSkins: Array.from(new Set(['classic_ebony_gold', ...data.unlockedDiceSkins])),
            equippedDiceSkinId: data.equippedDiceSkinId || 'classic_ebony_gold',
            tempDiceSkinId: data.tempDiceSkinId ?? null,
          };
          setUserSkinState(nextSkins);
          saveCachedSkinsForPlayer(targetId, nextSkins);
        }
      })
      .catch(() => {});

    fetch(`/api/boards/state?playerId=${encodeURIComponent(targetId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.unlockedBoardDesigns)) {
          const unlocked = Array.from(
            new Set([
              'tangier_classic_board',
              ...data.unlockedBoardDesigns.filter((b: unknown): b is string => typeof b === 'string' && b !== 'tangier_walnut_wood'),
            ])
          );
          const equipped =
            typeof data.equippedBoardDesignId === 'string' &&
            data.equippedBoardDesignId !== 'tangier_walnut_wood' &&
            unlocked.includes(data.equippedBoardDesignId)
              ? data.equippedBoardDesignId
              : 'tangier_classic_board';
          const nextBoards: UserBoardState = {
            unlockedBoardDesigns: unlocked,
            equippedBoardDesignId: equipped,
          };
          setUserBoardState(nextBoards);
          saveCachedBoardsForPlayer(targetId, nextBoards);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const socket = io({
      path: '/api/socket',
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
    });
    socketRef.current = socket;
    setSocketInstance(socket);

    socket.on('connect', () => {
      setSocketConnected(true);
      clearRollAnimTimers();
      socket.emit('get_player_balance', { playerId });
      refreshEconomyAndSkins(playerId);
      const urlParams = new URLSearchParams(window.location.search);
      const urlRoom = (urlParams.get('room') || urlParams.get('code') || '').trim().toUpperCase();
      const inMemoryRoom =
        roomStateRef.current?.roomCode && roomStateRef.current.roomCode !== 'OFFLINE'
          ? roomStateRef.current.roomCode
          : '';
      const savedRoom = inMemoryRoom || urlRoom || safeGetSession('moroccan_parchisi_room') || safeGetLocal('moroccan_parchisi_room');
      const savedName = (safeGetLocal('moroccan_parchisi_name') || '').trim() || 'لاعب';
      socket.emit('player_presence', {
        playerId,
        name: savedName,
        avatar: playerAvatar,
        facebookId: facebookProfile?.id,
        isFacebookAuth: isFacebookConnected,
        currentRoomCode: savedRoom || undefined,
        inGame: roomStateRef.current?.status === 'PLAYING',
      });
      if (inMemoryRoom) {
        // Re-bind the fresh socket.id directly to the active in-memory room without fetch delay
        socket.emit('join_room', {
          roomCode: inMemoryRoom,
          playerId,
          playerName: savedName,
          avatar: playerAvatar,
        });
      } else if (savedRoom && savedRoom !== 'OFFLINE' && roomStateRef.current?.roomCode !== 'OFFLINE') {
        fetch(`/api/room/${encodeURIComponent(savedRoom)}?playerId=${encodeURIComponent(playerId)}`)
          .then(async (r) => {
            if (!r.ok) {
              if (!urlRoom) {
                safeRemoveSession('moroccan_parchisi_room');
                safeRemoveLocal('moroccan_parchisi_room');
              }
              return;
            }
            const data = await r.json();
            if (data && data.exists && !data.isFull) {
              socket.emit('join_room', {
                roomCode: savedRoom,
                playerId,
                playerName: savedName,
                avatar: playerAvatar,
              });
            } else if (urlRoom && data && data.exists && data.isFull && (data.allowSpectate || data.allowQueueNextMatch)) {
              setPendingRoomCode(savedRoom);
              setRoomJoinOptionsModal({
                roomCode: savedRoom,
                canSpectate: Boolean(data.allowSpectate),
                canQueueNextMatch: Boolean(data.allowQueueNextMatch),
                reason: data.status === 'PLAYING' ? 'MATCH_IN_PROGRESS' : 'ROOM_FULL',
                hostName: data.hostName,
                playerCount: data.playerCount,
                maxPlayers: data.maxPlayers,
                spectatorsCount: data.spectatorsCount,
                queuedCount: data.queuedCount,
              });
            }
          })
          .catch(() => {});
      }
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
      clearRollAnimTimers();
    });

    // Real-time Online Friends Invitation Events
    socket.on('incoming_friend_invite', (invite: {
      inviteId: string;
      fromPlayerId: string;
      fromPlayerName: string;
      fromPlayerAvatar: string;
      roomCode: string;
      mode: number;
    }) => {
      setIncomingInvite(invite);
      soundFX.playReactionPop();
    });

    socket.on('friend_invite_result', ({ accept, targetPlayerName }: { accept: boolean; targetPlayerName: string }) => {
      if (accept) {
        soundFX.playGoalFanfare();
        setErrorToast(
          langRef.current === 'darija'
            ? `🎉 قبل ${targetPlayerName} دعوتك ودخل للطاولة!`
            : `🎉 قبل ${targetPlayerName} دعوتك وانضم للطاولة!`
        );
      } else {
        setErrorToast(
          langRef.current === 'darija'
            ? `اعتذر ${targetPlayerName} عن قبول الدعوة.`
            : `اعتذر ${targetPlayerName} عن قبول الدعوة.`
        );
      }
      setTimeout(() => setErrorToast(null), 5000);
    });

    socket.on('friend_invite_cancelled', ({ inviteId }: { inviteId: string }) => {
      setIncomingInvite((prev) => (prev?.inviteId === inviteId ? null : prev));
    });

    socket.on('friend_invite_accepted_join', ({ roomCode }: { roomCode: string }) => {
      handleDirectJoinCode(roomCode);
    });

    socket.on(
      'room_state',
      ({
        state,
        legalMoves: moves,
        serverTimestamp,
      }: {
        state: GameRoomState;
        legalMoves: LegalMove[];
        serverTimestamp?: number;
      }) => {
        if (state.roomCode && state.roomCode !== latestRoomCodeRef.current) {
          latestRoomCodeRef.current = state.roomCode;
          latestStateSeqRef.current = 0;
          prevHistoryIdRef.current = null;
          prevTurnKeyRef.current = null;
          clearRollAnimTimers();
          clearOnBoardDice();
        }

        // Discard out-of-order or stale broadcast states within the same room to eliminate backward jumps
        if (state.stateSeq && latestStateSeqRef.current && state.stateSeq < latestStateSeqRef.current) {
          return;
        }
        if (state.stateSeq) {
          latestStateSeqRef.current = Math.max(latestStateSeqRef.current, state.stateSeq);
        }

        const effectiveServerTs = serverTimestamp || state.serverTimestamp;
        if (effectiveServerTs) {
          serverClockOffsetMsRef.current = effectiveServerTs - Date.now();
        }

        const nextTurnKey = `${state.roomCode || 'local'}-${state.currentTurnIndex}-${state.turnStartTime || 0}`;
        if (state.status !== 'PLAYING') {
          clearRollAnimTimers();
          clearOnBoardDice();
        } else if (
          prevTurnKeyRef.current !== null &&
          prevTurnKeyRef.current !== nextTurnKey &&
          state.diceRoll === null &&
          (state.pendingBonus || 0) === 0
        ) {
          // Cleanly unlock any lingering roll lock when transitioning to a fresh rollable turn
          clearRollAnimTimers();
        }
        prevTurnKeyRef.current = nextTurnKey;

        roomStateRef.current = state;
        setRoomState(state);
        setPendingRoomCode(state.roomCode);
        const amActivePlayer = Boolean(state.players.some((p) => p.playerId === playerId));
        if (amActivePlayer) {
          setIsSpectator(false);
          setIsQueuedForNextMatch(false);
          setMyQueuePosition(null);
        } else {
          setIsSpectator(Boolean(state.spectators?.some((s) => s.playerId === playerId)));
          const qIdx = state.queuedPlayers?.findIndex((q) => q.playerId === playerId) ?? -1;
          setIsQueuedForNextMatch(qIdx >= 0);
          setMyQueuePosition(qIdx >= 0 ? qIdx + 1 : null);
        }
        if (state.mode) {
          setSelectedMode(state.mode);
          setLobbyMode(state.mode);
        }
        if (state.gameModeType) {
          setLobbyGameModeType(state.gameModeType);
        }
        if (state.tableTier) {
          setSelectedTableTier(state.tableTier as TableTierId);
        }

        // Synchronize active screen for both Host and Guest when joining or starting a match
        if (state.status === 'WAITING') {
          if (['home', 'lobby'].includes(currentViewRef.current)) {
            setCurrentView('room_lobby');
          }
        } else if (state.status === 'PLAYING') {
          if (['home', 'lobby', 'room_lobby', 'waiting_room'].includes(currentViewRef.current)) {
            setCurrentView('game');
          }
        }

        // Authoritative legal moves resolution synced directly with the shared game engine
        const engineMoves =
          state.status === 'PLAYING' && (state.diceRoll !== null || state.pendingBonus > 0)
            ? getValidMovesForCurrentState(state)
            : [];
        const resolvedMoves =
          engineMoves.length > 0
            ? engineMoves
            : Array.isArray(moves) && moves.length > 0
            ? moves
            : state.currentLegalMoves && state.currentLegalMoves.length > 0
            ? state.currentLegalMoves
            : [];
        setLegalMoves(resolvedMoves);

        // When a new dice roll is ready for pawn movement, ensure any lingering hopping animation is cleared
        if (state.diceRoll !== null || state.pendingBonus > 0) {
          animationTimeoutsRef.current.forEach((t) => clearTimeout(t));
          animationTimeoutsRef.current = [];
          setAnimatingPawns([]);
        }

        safeSetSession('moroccan_parchisi_room', state.roomCode);
        safeSetLocal('moroccan_parchisi_room', state.roomCode);

        // Synchronize board design theme across all connected room participants
        if (state.rules?.boardTheme) {
          setThemeMode(state.rules.boardTheme);
        }

        // Update browser URL query param cleanly so user can copy address bar URL too
        try {
          const url = new URL(window.location.href);
          if (url.searchParams.get('room') !== state.roomCode) {
            url.searchParams.set('room', state.roomCode);
            window.history.replaceState({}, '', url.toString());
          }
        } catch {
          // Ignore history replace errors
        }

        // Detect game completion and trigger celebratory victory modal + sync coin stake payouts
        if (state.status === 'FINISHED' && !victoryAnnouncedRef.current) {
          victoryAnnouncedRef.current = true;
          setShowVictoryModal(true);
          soundFX.playGoalFanfare();
          refreshEconomyAndSkins(playerId);
        } else if (state.status !== 'FINISHED') {
          victoryAnnouncedRef.current = false;
        }
        if (state.status === 'PLAYING' && (state.stakeAmount || 0) > 0) {
          socketRef.current?.emit('get_player_balance', { playerId });
        }

        // Trigger sound effects for non-movement events (movement handled by step animation)
        const latestEvent = state.history[0];
        if (latestEvent && latestEvent.id !== prevHistoryIdRef.current) {
          prevHistoryIdRef.current = latestEvent.id;
          if (latestEvent.type === 'capture') {
            soundFX.playCapture();
          } else if (latestEvent.type === 'goal' || latestEvent.type === 'win') {
            soundFX.playGoalFanfare();
          } else if (latestEvent.type === 'penalty') {
            soundFX.playPenalty();
          }
        }
      }
    );

    socket.on('chat_message', (msg: ChatMessage) => {
      setChatMessages((prev) => [...prev, msg]);
      if (!showChatDrawerRef.current && msg.senderId !== playerId) {
        setUnreadChatCount((c) => c + 1);
        soundFX.playReactionPop();
      }
    });

    // Synchronized 3D Dice Roll Animation Across All Connected Devices
    socket.on('dice_rolled_animated', ({ rolled, diceSkinId }: { rolled?: number; diceSkinId?: string | null } = {}) => {
      // Clear fail-safe & any prior stuck pawn hopping animation on dice roll
      if (rollAnimFailSafeRef.current) {
        clearTimeout(rollAnimFailSafeRef.current);
        rollAnimFailSafeRef.current = null;
      }
      if (animationRafRef.current !== null) {
        cancelAnimationFrame(animationRafRef.current);
        animationRafRef.current = null;
      }
      animationTimeoutsRef.current.forEach((t) => clearTimeout(t));
      animationTimeoutsRef.current = [];
      setAnimatingPawns([]);
      soundFX.playDiceRoll();

      if (rolled && rolled >= 1 && rolled <= 6) {
        lastActiveRollRef.current = rolled;
        triggerOnBoardDice(rolled, diceSkinId);
      } else {
        setIsRollingAnim(true);
        rollAnimFailSafeRef.current = setTimeout(() => {
          rollAnimFailSafeRef.current = null;
          setIsRollingAnim(false);
        }, 750);
      }
    });

    // 3-Mode Chamali Pawn Movement Synchronized Across All Players (normal 95ms / slither-20 55ms / snake-capture 105ms + strike)
    socket.on(
      'pawn_move_animated',
      ({
        color,
        pawnIndex,
        pawnName,
        from,
        to,
        path,
        releasedPawnIndices,
        captured,
        capturedTarget,
        stepsUsed,
        goalReached,
      }: {
        color: PlayerColor;
        pawnIndex: number;
        pawnName?: string;
        from: number;
        to: number;
        path: number[];
        releasedPawnIndices?: number[];
        captured?: boolean;
        capturedTarget?: { color: PlayerColor; pawnIndex: number };
        stepsUsed?: number;
        goalReached?: boolean;
      }) => {
        runSequentialPawnAnimation({
          color,
          pawnIndex,
          pawnName,
          from,
          to,
          path,
          releasedPawnIndices,
          captured,
          capturedTarget,
          stepsUsed,
          goalReached,
        });
      }
    );

    socket.on(
      'room_error',
      ({
        errorDarija,
        errorMSA,
        warningType,
        reason,
      }: {
        errorDarija: string;
        errorMSA: string;
        warningType?: string;
        reason?: string;
      }) => {
        clearRollAnimTimers();
        if (
          reason === 'MISSED_CAPTURE' ||
          warningType === 'mandatory_capture' ||
          warningType === 'mandatory_opening'
        ) {
          soundFX.playPenalty();
        }
        setErrorToast(langRef.current === 'darija' ? errorDarija : errorMSA);
        setTimeout(() => setErrorToast(null), 5000);
      }
    );

    socket.on('player_reaction', (reaction: EmojiReactionEvent) => {
      setActiveReactions((prev) => {
        if (prev.some((r) => r.id === reaction.id)) return prev;
        soundFX.playReactionPop();
        return [...prev, reaction];
      });
      setTimeout(() => {
        setActiveReactions((prev) => prev.filter((r) => r.id !== reaction.id));
      }, 2800);
    });

    socket.on(
      'player_balance_updated',
      (data: {
        playerId?: string;
        coins?: number;
        gems?: number;
        level?: number;
        xp?: number;
        unlockedDiceSkins?: string[];
        equippedDiceSkinId?: string;
        tempDiceSkinId?: string | null;
      }) => {
        if (data.playerId && data.playerId !== playerId) return;
        if (typeof data.coins === 'number') {
          setPlayerCoins(data.coins);
          safeSetLocal('moroccan_parchisi_coins', String(data.coins));
        }
        if (typeof data.gems === 'number') {
          setPlayerGems(data.gems);
          safeSetLocal('moroccan_parchisi_gems', String(data.gems));
        }
        if (typeof data.level === 'number') {
          setPlayerLevel(data.level);
          safeSetLocal('moroccan_parchisi_level', String(data.level));
        }
        if (typeof data.xp === 'number') {
          setPlayerXp(data.xp);
          safeSetLocal('moroccan_parchisi_xp', String(data.xp));
        }
        if (Array.isArray(data.unlockedDiceSkins) || data.equippedDiceSkinId) {
          setUserSkinState((prev) => {
            const unlocked = Array.from(
              new Set([
                'classic_ebony_gold',
                ...(Array.isArray(data.unlockedDiceSkins)
                  ? data.unlockedDiceSkins
                  : prev.unlockedDiceSkins),
              ])
            );
            const next: UserSkinState = {
              unlockedDiceSkins: unlocked,
              equippedDiceSkinId: data.equippedDiceSkinId || prev.equippedDiceSkinId,
              tempDiceSkinId:
                data.tempDiceSkinId !== undefined ? data.tempDiceSkinId : prev.tempDiceSkinId,
            };
            saveCachedSkinsForPlayer(playerId, next);
            return next;
          });
        }
      }
    );

    socket.on('table_entered', () => {
      setCurrentView('game');
      soundFX.playDiceRoll();
      refreshEconomyAndSkins(playerId);
    });

    socket.on('table_entry_error', (data: { messageDarija?: string; messageMSA?: string }) => {
      const msg = langRef.current === 'darija' ? (data?.messageDarija || 'تعذر الدخول إلى الطاولة') : (data?.messageMSA || 'تعذر الانضمام إلى الطاولة');
      setErrorToast(msg);
      setTimeout(() => setErrorToast(null), 5000);
    });

    socket.on('match_time_expired', (data: { isDraw?: boolean; winnerName?: string | null }) => {
      const msg = data?.isDraw
        ? '⏰ انتهى وقت المباراة المحدد! النتيجة: تعادل عادل بين اللاعبين.'
        : `⏰ انتهى وقت المباراة المحدد! الفائز حسب النقاط والتقدم: ${data?.winnerName || 'بطل الجولة'}`;
      setErrorToast(msg);
      setTimeout(() => setErrorToast(null), 6000);
    });

    socket.on('app_config_updated', ({ config }: { config?: AppDynamicConfig } = {}) => {
      if (config) {
        setDynamicConfig(config);
      }
    });

    socket.on('room_closed_by_admin', (data: { roomCode?: string; messageDarija?: string; messageMSA?: string } = {}) => {
      setRoomState(null);
      setCurrentView('home');
      setPendingRoomCode('');
      safeRemoveSession('moroccan_parchisi_room');
      safeRemoveLocal('moroccan_parchisi_room');
      const msg =
        langRef.current === 'darija'
          ? data.messageDarija || 'تم إغلاق الغرفة من طرف الإدارة.'
          : data.messageMSA || 'تم إغلاق الغرفة من قبل الإدارة.';
      setErrorToast(msg);
      setTimeout(() => setErrorToast(null), 6000);
    });

    socket.on(
      'user_skins_updated',
      (data: {
        playerId?: string;
        unlockedDiceSkins?: string[];
        equippedDiceSkinId?: string;
        tempDiceSkinId?: string | null;
      }) => {
        if (data.playerId && data.playerId !== playerId) return;
        setUserSkinState((prev) => {
          const unlocked = Array.from(
            new Set([
              'classic_ebony_gold',
              ...(data.unlockedDiceSkins || prev.unlockedDiceSkins),
            ])
          );
          const next: UserSkinState = {
            unlockedDiceSkins: unlocked,
            equippedDiceSkinId: data.equippedDiceSkinId || prev.equippedDiceSkinId,
            tempDiceSkinId: data.tempDiceSkinId !== undefined ? data.tempDiceSkinId : prev.tempDiceSkinId,
          };
          saveCachedSkinsForPlayer(playerId, next);
          return next;
        });
      }
    );

    socket.on('spectator_joined', ({ roomCode }: { roomCode?: string } = {}) => {
      setIsSpectator(true);
      setIsQueuedForNextMatch(false);
      setMyQueuePosition(null);
      setRoomJoinOptionsModal(null);
      setShowJoinCodeModal(false);
      if (roomCode) setPendingRoomCode(roomCode);
      setCurrentView('game');
    });

    socket.on(
      'queued_for_next_match',
      ({
        roomCode,
        position,
        queuedCount,
      }: { roomCode?: string; position?: number; queuedCount?: number } = {}) => {
        const resolvedPos = position || 1;
        const totalInQueue = typeof queuedCount === 'number' && queuedCount > 0 ? queuedCount : resolvedPos;
        setIsSpectator(true);
        setIsQueuedForNextMatch(true);
        setMyQueuePosition(resolvedPos);
        setRoomJoinOptionsModal(null);
        setShowJoinCodeModal(false);
        if (roomCode) setPendingRoomCode(roomCode);
        setCurrentView('game');
        setErrorToast(
          `⏳ تم تسجيلك كلاعب منتظر للمباراة القادمة! عدد اللاعبين في قائمة الانتظار: ${totalInQueue} ${
            totalInQueue === 1 ? 'لاعب' : 'لاعبين'
          } (ترتيبك #${resolvedPos}).`
        );
        setTimeout(() => setErrorToast(null), 6000);
      }
    );

    socket.on(
      'room_join_options',
      (opts: {
        roomCode: string;
        reason: 'ROOM_FULL' | 'MATCH_IN_PROGRESS';
        canSpectate: boolean;
        canQueueNextMatch: boolean;
        hostName?: string;
        playerCount?: number;
        maxPlayers?: number;
        spectatorsCount?: number;
        queuedCount?: number;
      }) => {
        if (opts?.roomCode) {
          setRoomJoinOptionsModal(opts);
        }
      }
    );

    return () => {
      if (rollAnimFailSafeRef.current) clearTimeout(rollAnimFailSafeRef.current);
      if (animationRafRef.current !== null) {
        cancelAnimationFrame(animationRafRef.current);
        animationRafRef.current = null;
      }
      onBoardDiceTimeoutsRef.current.forEach((t) => clearTimeout(t));
      animationTimeoutsRef.current.forEach((t) => clearTimeout(t));
      socket.disconnect();
      setSocketInstance(null);
    };
  }, [playerId, refreshEconomyAndSkins]);

  // Initial Authoritative Balance, Dynamic Config, & Dice Skins Fetch on Mount
  useEffect(() => {
    refreshEconomyAndSkins(playerId);

    fetch('/api/config')
      .then((r) => r.json())
      .then((data) => {
        const resolvedConfig = data?.dynamicConfig || data?.config;
        if (resolvedConfig) {
          setDynamicConfig(resolvedConfig);
        }
      })
      .catch(() => {});

    fetch('/api/admin/auth/session', { credentials: 'include' })
      .then((r) => r.json())
      .then((data) => {
        setIsAdminAuthenticated(Boolean(data?.authenticated && data?.isAdmin));
      })
      .catch(() => setIsAdminAuthenticated(false));
  }, [playerId, refreshEconomyAndSkins]);

  // Facebook OAuth Popup Listener
  useEffect(() => {
    const handleAuthMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data?.provider === 'facebook') {
        const user = event.data.user;
        if (user) {
          const effectiveId = user.id && typeof user.id === 'string' ? user.id : playerId;
          if (effectiveId !== playerId) {
            setPlayerId(effectiveId);
            safeSetLocal('moroccan_parchisi_player_id', effectiveId);
            safeSetSession('moroccan_parchisi_player_id', effectiveId);
          }
          setIsFacebookConnected(true);
          setFacebookProfile(user);
          safeSetLocal('moroccan_parchisi_fb_auth', 'true');
          safeSetLocal('moroccan_parchisi_fb_profile', JSON.stringify(user));
          if (user.name) {
            setPlayerName(user.name);
            safeSetLocal('moroccan_parchisi_name', user.name);
          }
          if (user.avatar) {
            setPlayerAvatar(user.avatar);
            safeSetLocal('moroccan_parchisi_avatar', user.avatar);
          }
          if (typeof user.coins === 'number') {
            setPlayerCoins(user.coins);
            safeSetLocal('moroccan_parchisi_coins', String(user.coins));
          }
          if (typeof user.gems === 'number') {
            setPlayerGems(user.gems);
            safeSetLocal('moroccan_parchisi_gems', String(user.gems));
          }
          if (Array.isArray(user.unlockedDiceSkins)) {
            const nextSkins: UserSkinState = {
              unlockedDiceSkins: Array.from(new Set(['classic_ebony_gold', ...user.unlockedDiceSkins])),
              equippedDiceSkinId: user.equippedDiceSkinId || 'classic_ebony_gold',
              tempDiceSkinId: user.tempDiceSkinId ?? null,
            };
            setUserSkinState(nextSkins);
            saveCachedSkinsForPlayer(effectiveId, nextSkins);
          }
          refreshEconomyAndSkins(effectiveId);

          soundFX.playGoalFanfare();
          setErrorToast(
            lang === 'darija'
              ? `🇲🇦 مرحباً بك ${user.name}! تم ربط حساب فيسبوك بنجاح.`
              : `🇲🇦 أهلاً بك ${user.name}! تم تسجيل الدخول عبر فيسبوك بنجاح.`
          );
          setTimeout(() => setErrorToast(null), 5000);

          if (socketRef.current?.connected) {
            socketRef.current.emit('player_presence', {
              playerId: effectiveId,
              name: user.name || playerName,
              avatar: user.avatar || playerAvatar,
              facebookId: user.facebookId || user.id,
              isFacebookAuth: true,
              currentRoomCode: roomState?.roomCode,
              inGame: roomState?.status === 'PLAYING',
            });
            if (roomState?.roomCode) {
              socketRef.current.emit('update_profile', {
                playerId: effectiveId,
                name: user.name || playerName,
                avatar: user.avatar || playerAvatar,
                roomCode: roomState.roomCode,
              });
            }
          }
        }
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        setErrorToast(
          lang === 'darija'
            ? `فشل تسجيل الدخول بـ فيسبوك: ${event.data.error || 'خطأ غير معروف'}`
            : `فشل تسجيل الدخول عبر فيسبوك: ${event.data.error || 'خطأ غير معروف'}`
        );
        setTimeout(() => setErrorToast(null), 5000);
      }
    };

    window.addEventListener('message', handleAuthMessage);
    return () => window.removeEventListener('message', handleAuthMessage);
  }, [lang, playerId, playerName, playerAvatar, roomState?.roomCode, roomState?.status, refreshEconomyAndSkins]);

  const handleLoginFacebook = async () => {
    try {
      const configResp = await fetch('/api/auth/facebook/config');
      const configData = await configResp.json();

      if (!configData.configured) {
        setShowFriendsModal(true);
        setErrorToast(
          lang === 'darija'
            ? 'قم بإعداد FACEBOOK_APP_ID في المتغيرات البيئية أو استخدم وضع التجربة السريع داخل نافذة الأصدقاء!'
            : 'يرجى ضبط FACEBOOK_APP_ID في المتغيرات أو استخدام وضع التجربة داخل نافذة الأصدقاء!'
        );
        setTimeout(() => setErrorToast(null), 5000);
        return;
      }

      // Explicitly send current origin and current guest playerId so server merges purchased dice & coins
      const origin = window.location.origin;
      const urlResp = await fetch(
        `/api/auth/facebook/url?origin=${encodeURIComponent(origin)}&playerId=${encodeURIComponent(playerId)}`
      );
      const urlData = await urlResp.json();
      if (!urlData.url) {
        throw new Error('No OAuth URL returned');
      }

      // Centered popup window: preserves the game session in the parent frame while Facebook authentication completes
      const width = 600;
      const height = 700;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;
      const popup = window.open(
        urlData.url,
        'facebook_oauth_popup',
        `width=${width},height=${height},left=${left},top=${top},status=0,menubar=0,toolbar=0`
      );

      // If popup blocker intervened or popup failed to open, fallback directly to top-level navigation
      if (!popup || popup.closed || typeof popup.closed === 'undefined') {
        window.location.href = urlData.url;
      }
    } catch (err: any) {
      console.warn('Facebook OAuth initiation error:', err);
      setErrorToast(
        lang === 'darija'
          ? `تعذر بدء تسجيل الدخول بـ فيسبوك: ${err?.message || 'خطأ في الاتصال'}`
          : `تعذر بدء تسجيل الدخول عبر فيسبوك: ${err?.message || 'خطأ في الاتصال'}`
      );
      setTimeout(() => setErrorToast(null), 5000);
    }
  };

  const handleLogoutFacebook = () => {
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId }),
    }).catch(() => {});
    setIsFacebookConnected(false);
    setFacebookProfile(null);
    safeSetLocal('moroccan_parchisi_fb_auth', 'false');
    try {
      localStorage.removeItem('moroccan_parchisi_fb_profile');
    } catch {}
    if (socketRef.current?.connected) {
      socketRef.current.emit('player_presence', {
        playerId,
        name: playerName,
        avatar: playerAvatar,
        isFacebookAuth: false,
        currentRoomCode: roomState?.roomCode,
        inGame: roomState?.status === 'PLAYING',
      });
    }
    setErrorToast(
      lang === 'darija' ? 'تم تسجيل الخروج من فيسبوك' : 'تم تسجيل الخروج من فيسبوك'
    );
    setTimeout(() => setErrorToast(null), 3000);
  };

  const handleUpdateSoundCategory = (key: keyof SoundCategoriesConfig, value: boolean) => {
    soundFX.setCategoryEnabled(key, value);
    setSoundConfig({ ...soundFX.config });
  };

  const handleToggleSoundMaster = () => {
    handleUpdateSoundCategory('master', !soundConfig.master);
  };

  const handleResetDefaultSound = () => {
    soundFX.config = { ...DEFAULT_SOUND_CONFIG };
    soundFX.saveToStorage();
    setSoundConfig({ ...soundFX.config });
  };

  const getPublicBaseUrl = (): string => {
    return getDeployedPublicBaseUrl();
  };

  const getShareableInviteLink = (code: string): string => {
    return buildShareableGameUrl(code);
  };

  const activeShareRoomCode =
    roomState?.roomCode || pendingRoomCode || invitedCodeFromUrl || null;

  const handleShareGame = () => {
    void triggerNativeOrModalShare({
      roomCode: activeShareRoomCode,
      onOpenFallbackModal: () => setShowShareGameModal(true),
      onCopiedToast: (msg) => {
        setErrorToast(msg);
        setTimeout(() => setErrorToast(null), 4000);
      },
    });
  };

  const handleOpenTableLobby = (mode: 2 | 3 | 4, gameModeType?: GameModeType) => {
    setLobbyMode(mode);
    if (gameModeType) {
      setLobbyGameModeType(gameModeType);
    } else {
      setLobbyGameModeType(mode === 2 ? '1v1_classic' : mode === 3 ? '3p_guard' : '4p_ffa');
    }
    setCurrentView('lobby');
    soundFX.playDiceRoll();
  };

  const handleSelectHomeMode = (
    mode: 2 | 3 | 4,
    variant: 'classic' | 'quick' | 'strategy' | 'tournament'
  ) => {
    if (roomState && roomState.status === 'PLAYING') {
      setCurrentView('game');
      return;
    }
    const modeType: GameModeType =
      mode === 2 ? '1v1_classic' : mode === 3 ? '3p_guard' : variant === 'strategy' ? '2v2_team' : '4p_ffa';
    setLobbyMode(mode);
    setLobbyGameModeType(modeType);
    setCurrentView('lobby');
    soundFX.playDiceRoll();
  };

  const handleEnterPaidTable = async ({
    mode,
    gameModeType,
    tableTierId,
    stakeGems,
    gameVariant,
    turnDurationSeconds,
  }: {
    mode: 2 | 3 | 4;
    gameModeType?: GameModeType;
    tableTierId: TableTierId;
    stakeGems?: number;
    gameVariant: GameVariant;
    turnDurationSeconds?: 15 | 30;
  }): Promise<{ success: boolean; message?: string }> => {
    try {
      const txId = `tx-${playerId}-${tableTierId}-${stakeGems ?? 0}-${Date.now()}`;
      const cleanName = playerName.trim() || (lang === 'darija' ? 'سفيان الزيرو' : 'سفيان الزيرو');

      const resp = await fetch('/api/table/enter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          playerName: cleanName,
          avatar: playerAvatar,
          mode,
          gameModeType,
          tableTierId,
          stakeGems,
          gameVariant,
          transactionId: txId,
          turnDurationSeconds,
        }),
      });

      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data.success) {
        const isGemStake = typeof stakeGems === 'number' && stakeGems > 0;
        return {
          success: false,
          message:
            lang === 'darija'
              ? data.messageDarija ||
                (isGemStake
                  ? 'ما كافينكش الجواهر للدخول إلى هذه الطاولة!'
                  : 'ما كافينكش القطع الذهبية للدخول إلى هذه الطاولة!')
              : data.messageMSA ||
                (isGemStake
                  ? 'رصيد الجواهر غير كافٍ للدخول إلى هذه الطاولة!'
                  : 'رصيد القطع الذهبية غير كافٍ للدخول إلى هذه الطاولة!'),
        };
      }

      // Update authoritative balance
      if (data.balance) {
        if (typeof data.balance.coins === 'number') {
          setPlayerCoins(data.balance.coins);
          safeSetLocal('moroccan_parchisi_coins', String(data.balance.coins));
        }
        if (typeof data.balance.gems === 'number') {
          setPlayerGems(data.balance.gems);
          safeSetLocal('moroccan_parchisi_gems', String(data.balance.gems));
        }
      }

      // Join room via socket
      if (data.roomCode) {
        setPendingRoomCode(data.roomCode);
        setSelectedMode(mode);
        socketRef.current?.emit('join_room', {
          roomCode: data.roomCode,
          playerId,
          playerName: cleanName,
          avatar: playerAvatar,
        });
      }

      if (tableTierId) {
        setSelectedTableTier(tableTierId);
      }
      if (gameModeType) {
        setLobbyGameModeType(gameModeType);
      }
      soundFX.playDiceRoll();
      setCurrentView('room_lobby');
      return { success: true };
    } catch (err: any) {
      return {
        success: false,
        message:
          lang === 'darija'
            ? 'خطأ في الاتصال بالخادم. يرجى المحاولة ثانية.'
            : 'تعذر الاتصال بالخادم. يرجى إعادة المحاولة.',
      };
    }
  };

  const handleClaimTestGems = async () => {
    try {
      const resp = await fetch('/api/user/claim-test-gems', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, amount: 20000 }),
      });
      const data = await resp.json();
      if (data.success && data.balance) {
        setPlayerGems(data.balance.gems);
        safeSetLocal('moroccan_parchisi_gems', String(data.balance.gems));
        soundFX.playGoalFanfare();
        setErrorToast(
          lang === 'darija'
            ? `🎁 تم شحن 20,000 جوهرة تجريبية بنجاح! رصيدك: ${data.balance.gems.toLocaleString()} 💎`
            : `🎁 تم شحن 20,000 جوهرة تجريبية بنجاح! رصيدك: ${data.balance.gems.toLocaleString()} 💎`
        );
        setTimeout(() => setErrorToast(null), 5000);
      }
    } catch {}
  };

  const handleStorePurchase = async (payload: {
    packageId: string;
    tab: 'coins' | 'gems' | 'bundles';
    gems: number;
    coins: number;
    priceLabel: string;
  }): Promise<{ success: boolean; message?: string }> => {
    try {
      const resp = await fetch('/api/shop/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          packageId: payload.packageId,
          gems: payload.gems,
          coins: payload.coins,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.success && data.balance) {
        if (typeof data.balance.gems === 'number') {
          setPlayerGems(data.balance.gems);
          safeSetLocal('moroccan_parchisi_gems', String(data.balance.gems));
        }
        if (typeof data.balance.coins === 'number') {
          setPlayerCoins(data.balance.coins);
          safeSetLocal('moroccan_parchisi_coins', String(data.balance.coins));
        }
        return { success: true };
      }
      // Graceful local fallback if server unreachable in offline play
      if (payload.gems > 0) {
        setPlayerGems((prev) => {
          const next = prev + payload.gems;
          safeSetLocal('moroccan_parchisi_gems', String(next));
          return next;
        });
      }
      if (payload.coins > 0) {
        setPlayerCoins((prev) => {
          const next = prev + payload.coins;
          safeSetLocal('moroccan_parchisi_coins', String(next));
          return next;
        });
      }
      return { success: true };
    } catch {
      if (payload.gems > 0) {
        setPlayerGems((prev) => {
          const next = prev + payload.gems;
          safeSetLocal('moroccan_parchisi_gems', String(next));
          return next;
        });
      }
      if (payload.coins > 0) {
        setPlayerCoins((prev) => {
          const next = prev + payload.coins;
          safeSetLocal('moroccan_parchisi_coins', String(next));
          return next;
        });
      }
      return { success: true };
    }
  };

  const normalizeRoomCode = (rawInput: string): string => {
    const trimmed = (rawInput || '').trim();
    const urlMatch = trimmed.match(/[?&](?:room|code)=([A-Za-z0-9]+)/i);
    if (urlMatch && urlMatch[1]) {
      return urlMatch[1].trim().toUpperCase().slice(0, 8);
    }
    return trimmed.replace(/\s+/g, '').toUpperCase().slice(0, 8);
  };

  const handleJoinRoomByCode = async (
    rawInput: string
  ): Promise<{
    ok: boolean;
    statusType: 'invalid' | 'full' | 'error' | 'success';
    message: string;
  }> => {
    setManualRotationOffset(0);
    const code = normalizeRoomCode(rawInput);
    if (!code) {
      const emptyMsg = 'يرجى إدخال كود الغرفة أولاً (مثال: A7F3K).';
      setErrorToast(emptyMsg);
      setTimeout(() => setErrorToast(null), 4000);
      return { ok: false, statusType: 'invalid', message: emptyMsg };
    }

    const cleanName = playerName.trim() || 'لاعب ضيف';
    setPlayerName(cleanName);
    safeSetLocal('moroccan_parchisi_name', cleanName);

    // 1. Validate room code via REST API before emitting Socket.IO join
    let roomInfo: any = null;
    try {
      const resp = await fetch(
        `/api/room/${encodeURIComponent(code)}?playerId=${encodeURIComponent(playerId)}`
      );
      roomInfo = await resp.json().catch(() => null);

      if (resp.status === 404 || !roomInfo || roomInfo.exists === false) {
        const invalidMsg =
          roomInfo?.errorMSA ||
          roomInfo?.errorDarija ||
          'كود الغرفة غير صحيح أو الغرفة غير موجودة! تأكد من الكود وحاول مرة أخرى.';
        setErrorToast(invalidMsg);
        setTimeout(() => setErrorToast(null), 4500);
        return { ok: false, statusType: 'invalid', message: invalidMsg };
      }

      if (roomInfo.isFull) {
        const fullMsg = `هذه الغرفة ممتلئة بالكامل (${roomInfo.playerCount || roomInfo.maxPlayers}/${
          roomInfo.maxPlayers || 4
        })! يمكنك المشاهدة أو الانتظار للمباراة القادمة.`;
        if (roomInfo.allowSpectate || roomInfo.allowQueueNextMatch) {
          setShowJoinCodeModal(false);
          setPendingRoomCode(code);
          setRoomJoinOptionsModal({
            roomCode: code,
            canSpectate: Boolean(roomInfo.allowSpectate),
            canQueueNextMatch: Boolean(roomInfo.allowQueueNextMatch),
            reason: roomInfo.status === 'PLAYING' ? 'MATCH_IN_PROGRESS' : 'ROOM_FULL',
            hostName: roomInfo.hostName,
            playerCount: roomInfo.playerCount,
            maxPlayers: roomInfo.maxPlayers,
            spectatorsCount: roomInfo.spectatorsCount,
            queuedCount: roomInfo.queuedCount,
          });
        } else {
          setErrorToast(fullMsg);
          setTimeout(() => setErrorToast(null), 4500);
        }
        return { ok: false, statusType: 'full', message: fullMsg };
      }
    } catch {
      const netMsg = 'تعذر الاتصال بالخادم للتحقق من الغرفة. يرجى التحقق من الإنترنت والمحاولة مرة أخرى.';
      setErrorToast(netMsg);
      setTimeout(() => setErrorToast(null), 4500);
      return { ok: false, statusType: 'error', message: netMsg };
    }

    // 2. Ensure Socket.IO connection is active
    const socket = socketRef.current;
    if (!socket) {
      const sockErr = 'تعذر الاتصال بالخادم المباشر (Socket.IO). يرجى تحديث الصفحة والمحاولة مرة أخرى.';
      setErrorToast(sockErr);
      setTimeout(() => setErrorToast(null), 4500);
      return { ok: false, statusType: 'error', message: sockErr };
    }

    if (!socket.connected) {
      socket.connect();
      const connectedInTime = await new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => {
          socket.off('connect', onConn);
          resolve(socket.connected);
        }, 2500);
        const onConn = () => {
          clearTimeout(timer);
          resolve(true);
        };
        socket.once('connect', onConn);
      });
      if (!connectedInTime) {
        const connErr = 'تعذر الاتصال بالخادم المباشر. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.';
        setErrorToast(connErr);
        setTimeout(() => setErrorToast(null), 4500);
        return { ok: false, statusType: 'error', message: connErr };
      }
    }

    // 3. Emit join_room and wait for authoritative room_state or room_error
    setPendingRoomCode(code);
    if (roomInfo?.mode) {
      setSelectedMode(roomInfo.mode);
      setLobbyMode(roomInfo.mode);
    }
    if (roomInfo?.gameModeType) {
      setLobbyGameModeType(roomInfo.gameModeType);
    }
    if (roomInfo?.tableTier) {
      setSelectedTableTier(roomInfo.tableTier as TableTierId);
    }

    return await new Promise<{
      ok: boolean;
      statusType: 'invalid' | 'full' | 'error' | 'success';
      message: string;
    }>((resolve) => {
      let settled = false;
      const cleanup = () => {
        socket.off('room_state', onRoomState);
        socket.off('room_joined_ack', onRoomAck);
        socket.off('room_error', onRoomError);
        socket.off('table_entry_error', onTableEntryError);
        socket.off('room_join_options', onJoinOptions);
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        const timeoutMsg = 'انتهت مهلة الاتصال بالغرفة. يرجى المحاولة مرة أخرى.';
        setErrorToast(timeoutMsg);
        setTimeout(() => setErrorToast(null), 4500);
        resolve({ ok: false, statusType: 'error', message: timeoutMsg });
      }, 5000);

      const onRoomState = ({ state }: { state: GameRoomState }) => {
        if (settled || state?.roomCode !== code) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        soundFX.playGoalFanfare();
        setShowJoinCodeModal(false);
        setRoomJoinOptionsModal(null);
        setCurrentView(state.status === 'PLAYING' ? 'game' : 'room_lobby');
        refreshEconomyAndSkins(playerId);
        const okMsg = `✅ تم الانضمام إلى الغرفة ${code} بنجاح!`;
        setErrorToast(okMsg);
        setTimeout(() => setErrorToast(null), 4000);
        resolve({ ok: true, statusType: 'success', message: okMsg });
      };

      const onRoomAck = (ack: { ok: boolean; roomCode: string; status: string }) => {
        if (settled || ack?.roomCode !== code || !ack?.ok) return;
        // Wait briefly for room_state (which is emitted immediately after ack), or resolve
        setTimeout(() => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          cleanup();
          soundFX.playGoalFanfare();
          setShowJoinCodeModal(false);
          setRoomJoinOptionsModal(null);
          setCurrentView(ack.status === 'PLAYING' ? 'game' : 'room_lobby');
          refreshEconomyAndSkins(playerId);
          const okMsg = `✅ تم الانضمام إلى الغرفة ${code} بنجاح!`;
          setErrorToast(okMsg);
          setTimeout(() => setErrorToast(null), 4000);
          resolve({ ok: true, statusType: 'success', message: okMsg });
        }, 120);
      };

      const onJoinOptions = (opts: {
        roomCode: string;
        reason: 'ROOM_FULL' | 'MATCH_IN_PROGRESS';
        canSpectate: boolean;
        canQueueNextMatch: boolean;
        hostName?: string;
        playerCount?: number;
        maxPlayers?: number;
        spectatorsCount?: number;
        queuedCount?: number;
      }) => {
        if (settled || opts?.roomCode !== code) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        setShowJoinCodeModal(false);
        setRoomJoinOptionsModal(opts);
        resolve({
          ok: false,
          statusType: 'full',
          message: 'الغرفة ممتلئة — يمكنك الدخول كمشاهد أو الانتظار للمباراة القادمة.',
        });
      };

      const onRoomError = ({ errorDarija, errorMSA }: { errorDarija: string; errorMSA: string }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        const errText = errorMSA || errorDarija || 'تعذر الانضمام إلى الغرفة.';
        const isFullError = errText.includes('ممتلئة') || errText.includes('عامرة');
        if (!isFullError) {
          setErrorToast(errText);
          setTimeout(() => setErrorToast(null), 4500);
        }
        resolve({
          ok: false,
          statusType: isFullError ? 'full' : 'invalid',
          message: errText,
        });
      };

      const onTableEntryError = (err: { messageDarija?: string; messageMSA?: string }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        const errText = err?.messageMSA || err?.messageDarija || 'رصيد القطع الذهبية غير كافٍ للانضمام لهذه الطاولة.';
        setErrorToast(errText);
        setTimeout(() => setErrorToast(null), 4500);
        resolve({
          ok: false,
          statusType: 'error',
          message: errText,
        });
      };

      socket.on('room_state', onRoomState);
      socket.on('room_joined_ack', onRoomAck);
      socket.on('room_join_options', onJoinOptions);
      socket.on('room_error', onRoomError);
      socket.on('table_entry_error', onTableEntryError);

      socket.emit('join_room', {
        roomCode: code,
        playerId,
        playerName: cleanName,
        avatar: playerAvatar,
      });
    });
  };

  const handleCreateTable = (e: React.FormEvent) => {
    e.preventDefault();
    // Never create a new room accidentally if the player opened an invitation link for an existing room
    if (invitedCodeFromUrl && (!roomState || roomState.roomCode !== invitedCodeFromUrl)) {
      void handleJoinRoomByCode(invitedCodeFromUrl);
      return;
    }
    resetRoomTrackingState();
    setManualRotationOffset(0);
    const cleanName = playerName.trim() || (lang === 'darija' ? 'مول الطابلة' : 'مضيف الطاولة');
    setPlayerName(cleanName);
    safeSetLocal('moroccan_parchisi_name', cleanName);
    socketRef.current?.emit('create_room', {
      playerId,
      playerName: cleanName,
      avatar: playerAvatar,
      mode: selectedMode,
    });
    setCurrentView('room_lobby');
  };

  const handleJoinTable = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleJoinRoomByCode(joinCodeInput);
  };

  const handleDirectJoinCode = (code: string) => {
    void handleJoinRoomByCode(code);
  };

  const handleCopyRoomCodeOnly = () => {
    if (!roomState) return;
    navigator.clipboard.writeText(roomState.roomCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleCopyInviteLink = () => {
    if (!roomState) return;
    const shareUrl = getShareableInviteLink(roomState.roomCode);
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleStartGame = (fillWithBots: boolean) => {
    if (!roomState) return;
    socketRef.current?.emit('start_game', {
      roomCode: roomState.roomCode,
      playerId,
      fillWithBots,
    });
  };

  const scheduleOfflineAutoPass = useCallback((expectedSeq: number) => {
    if (offlineAutoPassTimerRef.current) {
      clearTimeout(offlineAutoPassTimerRef.current);
    }
    offlineAutoPassTimerRef.current = setTimeout(() => {
      offlineAutoPassTimerRef.current = null;
      const latest = roomStateRef.current;
      if (!latest || latest.roomCode !== 'OFFLINE' || latest.status !== 'PLAYING') return;
      if (latest.stateSeq !== expectedSeq || latest.diceRoll === null) return;
      const cloned: GameRoomState = JSON.parse(JSON.stringify(latest));
      advanceTurnToNextColor(cloned);
      roomStateRef.current = cloned;
      setRoomState(cloned);
      setLegalMoves([]);
    }, 950);
  }, []);

  const launchOfflinePassAndPlayMatch = useCallback(
    (modeType: GameModeType) => {
      clearOfflineTimers();
      resetRoomTrackingState();
      setManualRotationOffset(0);
      setShowVictoryModal(false);
      victoryAnnouncedRef.current = false;
      setIsSpectator(false);
      setIsQueuedForNextMatch(false);
      setMyQueuePosition(null);

      const modeNum: 2 | 3 | 4 =
        modeType === '1v1_classic' ? 2 : modeType === '3p_guard' ? 3 : 4;
      const p1Name =
        playerName.trim() || (langRef.current === 'darija' ? 'اللاعب 1' : 'اللاعب 1');
      const p1Avatar = playerAvatar || '👑';

      const nextState = createInitialGameState(
        'OFFLINE',
        'offline-p1',
        'offline-p1',
        p1Name,
        modeNum,
        { turnDurationSeconds: 30 },
        modeType
      );

      if (modeType === '1v1_classic') {
        nextState.players = [
          {
            playerId: 'offline-p1',
            socketId: 'offline-p1',
            name: p1Name,
            avatar: p1Avatar,
            assignedColors: ['blue', 'yellow'],
            connected: true,
            isHost: true,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
          {
            playerId: 'offline-p2',
            socketId: 'offline-p2',
            name: 'اللاعب 2',
            avatar: '🔥',
            assignedColors: ['red', 'green'],
            connected: true,
            isHost: false,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
        ];
        nextState.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
      } else if (modeType === '2v2_team') {
        nextState.players = [
          {
            playerId: 'offline-p1',
            socketId: 'offline-p1',
            name: p1Name,
            avatar: p1Avatar,
            assignedColors: ['blue'],
            connected: true,
            isHost: true,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
          {
            playerId: 'offline-p2',
            socketId: 'offline-p2',
            name: 'اللاعب 2',
            avatar: '⚡',
            assignedColors: ['yellow'],
            connected: true,
            isHost: false,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
          {
            playerId: 'offline-p3',
            socketId: 'offline-p3',
            name: 'اللاعب 3',
            avatar: '🛡️',
            assignedColors: ['green'],
            connected: true,
            isHost: false,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
          {
            playerId: 'offline-p4',
            socketId: 'offline-p4',
            name: 'اللاعب 4',
            avatar: '🔥',
            assignedColors: ['red'],
            connected: true,
            isHost: false,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
        ];
        nextState.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
      } else if (modeType === '3p_guard') {
        nextState.players = [
          {
            playerId: 'offline-p1',
            socketId: 'offline-p1',
            name: p1Name,
            avatar: p1Avatar,
            assignedColors: ['yellow'],
            connected: true,
            isHost: true,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
          {
            playerId: 'offline-p2',
            socketId: 'offline-p2',
            name: 'اللاعب 2',
            avatar: '⚡',
            assignedColors: ['green'],
            connected: true,
            isHost: false,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
          {
            playerId: 'offline-p3',
            socketId: 'offline-p3',
            name: 'اللاعب 3',
            avatar: '🔥',
            assignedColors: ['red'],
            connected: true,
            isHost: false,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
          {
            playerId: 'guard-bot',
            socketId: 'guard-bot',
            name: 'العساس (L3ASSAS)',
            avatar: '🥷',
            assignedColors: ['blue'],
            connected: true,
            isHost: false,
            isBot: true,
            isReady: true,
            capturesCount: 0,
            gems: 0,
          },
        ];
        nextState.currentTurnIndex = PLAYER_ORDER.indexOf('yellow');
      } else {
        // 4p_ffa
        nextState.players = [
          {
            playerId: 'offline-p1',
            socketId: 'offline-p1',
            name: p1Name,
            avatar: p1Avatar,
            assignedColors: ['blue'],
            connected: true,
            isHost: true,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
          {
            playerId: 'offline-p2',
            socketId: 'offline-p2',
            name: 'اللاعب 2',
            avatar: '⚡',
            assignedColors: ['yellow'],
            connected: true,
            isHost: false,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
          {
            playerId: 'offline-p3',
            socketId: 'offline-p3',
            name: 'اللاعب 3',
            avatar: '🌟',
            assignedColors: ['green'],
            connected: true,
            isHost: false,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
          {
            playerId: 'offline-p4',
            socketId: 'offline-p4',
            name: 'اللاعب 4',
            avatar: '🔥',
            assignedColors: ['red'],
            connected: true,
            isHost: false,
            isReady: true,
            capturesCount: 0,
            gems: 5,
          },
        ];
        nextState.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
      }

      nextState.status = 'PLAYING';
      nextState.turnStartTime = Date.now();
      nextState.matchDurationSeconds = null;
      nextState.matchStartedAt = Date.now();
      nextState.matchEndsAt = null;
      nextState.stateSeq = 1;

      setOfflineModeType(modeType);
      setSelectedMode(modeNum);
      setLobbyMode(modeNum);
      setLobbyGameModeType(modeType);
      roomStateRef.current = nextState;
      setRoomState(nextState);
      setLegalMoves([]);
      setCurrentView('game');
    },
    [clearOfflineTimers, resetRoomTrackingState, playerName, playerAvatar]
  );

  // Automatic L3assas Bot Turn Runner for Offline Pass & Play (3p_guard)
  useEffect(() => {
    if (!roomState || roomState.roomCode !== 'OFFLINE' || roomState.status !== 'PLAYING') {
      return;
    }
    const curColor = PLAYER_ORDER[roomState.currentTurnIndex];
    const activeSlot = roomState.players.find((p) => p.assignedColors.includes(curColor));
    if (!activeSlot?.isBot) {
      return;
    }

    if (offlineBotTimerRef.current) {
      clearTimeout(offlineBotTimerRef.current);
      offlineBotTimerRef.current = null;
    }

    const expectedSeq = roomState.stateSeq;

    // 1. Bot needs to roll dice
    if (roomState.diceRoll === null && (roomState.pendingBonus || 0) === 0) {
      offlineBotTimerRef.current = setTimeout(() => {
        offlineBotTimerRef.current = null;
        const latest = roomStateRef.current;
        if (!latest || latest.roomCode !== 'OFFLINE' || latest.status !== 'PLAYING') return;
        if (latest.stateSeq !== expectedSeq) return;
        if (latest.diceRoll !== null || (latest.pendingBonus || 0) > 0) return;

        const cloned: GameRoomState = JSON.parse(JSON.stringify(latest));
        const res = executeDiceRoll(cloned);
        soundFX.playDiceRoll();
        triggerOnBoardDice(res.rolled);
        if (res.threeSixesPenaltyTriggered) {
          soundFX.playPenalty();
        }
        roomStateRef.current = cloned;
        setRoomState(cloned);
        setLegalMoves(res.legalMoves);

        if (res.autoPassedTurn && cloned.diceRoll !== null) {
          scheduleOfflineAutoPass(cloned.stateSeq);
        }
      }, 700);
    } else if (legalMoves.length > 0) {
      // 2. Bot selects its best legal move
      offlineBotTimerRef.current = setTimeout(() => {
        offlineBotTimerRef.current = null;
        const latest = roomStateRef.current;
        if (!latest || latest.roomCode !== 'OFFLINE' || latest.status !== 'PLAYING') return;
        if (latest.stateSeq !== expectedSeq) return;

        const cloned: GameRoomState = JSON.parse(JSON.stringify(latest));
        const validMoves = getValidMovesForCurrentState(cloned);
        if (validMoves.length === 0) {
          advanceTurnToNextColor(cloned);
          roomStateRef.current = cloned;
          setRoomState(cloned);
          setLegalMoves([]);
          return;
        }

        const exitMove = validMoves.find((m) => m.isExitMove);
        const captureMoves = validMoves.filter((m) => m.isCaptureMove);
        const preferredCapture =
          captureMoves.find((m) => doesCaptureColorEarnExtraTurn(cloned, m.color)) ||
          captureMoves[0];
        const goalMove = validMoves.find((m) => m.isGoalEntry);
        const furthestMove = [...validMoves].sort((a, b) => {
          if (b.stepsUsed !== a.stepsUsed) return b.stepsUsed - a.stepsUsed;
          return (
            getPawnStepProgress(cloned, b.color, b.to) -
            getPawnStepProgress(cloned, a.color, a.to)
          );
        })[0];
        const chosen = exitMove || preferredCapture || goalMove || furthestMove;

        clearOnBoardDice();
        const moveRes = executePawnMove(cloned, chosen.color, chosen.pawnIndex, chosen.to);
        if (moveRes.success) {
          if (moveRes.fromPos === -1) {
            soundFX.playSafeSquareChime();
          }
          runSequentialPawnAnimation({
            color: chosen.color,
            pawnIndex: chosen.pawnIndex,
            pawnName: moveRes.pawnName,
            from: moveRes.fromPos,
            to: moveRes.toPos ?? chosen.to,
            path: moveRes.movedPath || [moveRes.toPos ?? chosen.to],
            releasedPawnIndices: moveRes.releasedPawnIndices,
            captured: moveRes.captured,
            capturedTarget: moveRes.capturedTarget,
            stepsUsed: moveRes.stepsUsed,
            goalReached: moveRes.goalReached,
          });
        }

        const nextMoves =
          cloned.status === 'PLAYING' && (cloned.diceRoll !== null || (cloned.pendingBonus || 0) > 0)
            ? getValidMovesForCurrentState(cloned)
            : [];
        roomStateRef.current = cloned;
        setRoomState(cloned);
        setLegalMoves(nextMoves);

        if (cloned.status === 'FINISHED' && !victoryAnnouncedRef.current) {
          victoryAnnouncedRef.current = true;
          try {
            const now = new Date();
            const dayKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
            const tmp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
            const dayNum = tmp.getUTCDay() || 7;
            tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
            const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
            const weekKey = `${tmp.getUTCFullYear()}-W${String(Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)).padStart(2, '0')}`;
            const raw = window.localStorage.getItem('moroccan_parchisi_challenge_stats');
            const prev = raw ? JSON.parse(raw) : null;
            const humanWon = Boolean(cloned.winnerPlayerId && cloned.winnerPlayerId === playerId);
            const nextStats = {
              dailyDate: dayKey,
              dailyPlayed: (prev?.dailyDate === dayKey ? Number(prev.dailyPlayed) || 0 : 0) + 1,
              dailyWon: (prev?.dailyDate === dayKey ? Number(prev.dailyWon) || 0 : 0) + (humanWon ? 1 : 0),
              weeklyKey: weekKey,
              weeklyPlayed: (prev?.weeklyKey === weekKey ? Number(prev.weeklyPlayed) || 0 : 0) + 1,
              weeklyWon: (prev?.weeklyKey === weekKey ? Number(prev.weeklyWon) || 0 : 0) + (humanWon ? 1 : 0),
            };
            window.localStorage.setItem('moroccan_parchisi_challenge_stats', JSON.stringify(nextStats));
          } catch {
            // ignore storage errors
          }
          soundFX.playGoalFanfare();
          setShowVictoryModal(true);
        }
      }, 820);
    } else {
      // 3. Fallback auto-pass if roll settled with no moves
      offlineBotTimerRef.current = setTimeout(() => {
        offlineBotTimerRef.current = null;
        const latest = roomStateRef.current;
        if (!latest || latest.roomCode !== 'OFFLINE' || latest.status !== 'PLAYING') return;
        if (latest.stateSeq !== expectedSeq) return;
        const cloned: GameRoomState = JSON.parse(JSON.stringify(latest));
        advanceTurnToNextColor(cloned);
        roomStateRef.current = cloned;
        setRoomState(cloned);
        setLegalMoves([]);
      }, 950);
    }

    return () => {
      if (offlineBotTimerRef.current) {
        clearTimeout(offlineBotTimerRef.current);
        offlineBotTimerRef.current = null;
      }
    };
  }, [
    roomState?.roomCode,
    roomState?.status,
    roomState?.stateSeq,
    roomState?.currentTurnIndex,
    roomState?.diceRoll,
    roomState?.pendingBonus,
    legalMoves.length,
    triggerOnBoardDice,
    clearOnBoardDice,
    runSequentialPawnAnimation,
    scheduleOfflineAutoPass,
  ]);

  // Clean up offline timers on unmount
  useEffect(() => {
    return () => {
      clearOfflineTimers();
    };
  }, [clearOfflineTimers]);

  const handleRollDice = (forcedValue?: number) => {
    if (!roomState || roomState.status !== 'PLAYING' || isSpectator) return;

    // Offline Pass & Play single-device dice roll
    if (roomState.roomCode === 'OFFLINE') {
      const curActiveColor = PLAYER_ORDER[roomState.currentTurnIndex];
      const activeOwner = roomState.players.find((p) => p.assignedColors.includes(curActiveColor));
      if (!activeOwner || activeOwner.isBot || isRollingAnim) return;
      if (roomState.diceRoll !== null || (roomState.pendingBonus || 0) > 0) return;

      clearOfflineTimers();
      clearOnBoardDice();
      clearRollAnimTimers();
      soundFX.playDiceRoll();

      const cloned: GameRoomState = JSON.parse(JSON.stringify(roomState));
      const res = executeDiceRoll(cloned, forcedValue);
      triggerOnBoardDice(res.rolled, userSkinState.tempDiceSkinId || userSkinState.equippedDiceSkinId);

      if (res.threeSixesPenaltyTriggered || res.blockedByThirdSix) {
        soundFX.playPenalty();
        if (res.returnGazeMessageDarija || res.returnGazeMessageMSA) {
          setErrorToast(
            langRef.current === 'darija'
              ? res.returnGazeMessageDarija || ''
              : res.returnGazeMessageMSA || ''
          );
          setTimeout(() => setErrorToast(null), 3500);
        }
      }

      roomStateRef.current = cloned;
      setRoomState(cloned);
      setLegalMoves(res.legalMoves);

      if (res.autoPassedTurn && cloned.diceRoll !== null) {
        scheduleOfflineAutoPass(cloned.stateSeq);
      }
      return;
    }

    const curActiveColor = PLAYER_ORDER[roomState.currentTurnIndex];
    const curSlot = roomState.players.find((p) => p.playerId === playerId);
    const isLocallyMyTurn = Boolean(curSlot && curSlot.assignedColors.includes(curActiveColor));
    if (!isLocallyMyTurn || isRollingAnim) return;
    if (roomState.diceRoll !== null || (roomState.pendingBonus || 0) > 0) return;

    if (!socketRef.current?.connected) {
      socketRef.current?.connect();
      setErrorToast(
        langRef.current === 'darija'
          ? 'جاري إعادة الاتصال بالطاولة...'
          : 'جارٍ إعادة الاتصال بالطاولة...'
      );
      setTimeout(() => setErrorToast(null), 2500);
      return;
    }

    clearOnBoardDice();
    clearRollAnimTimers();
    setIsRollingAnim(true);
    soundFX.playDiceRoll();

    rollAnimFailSafeRef.current = setTimeout(() => {
      rollAnimFailSafeRef.current = null;
      setIsRollingAnim(false);
      if (socketRef.current?.connected && roomStateRef.current?.roomCode) {
        socketRef.current.emit('request_room_sync', {
          roomCode: roomStateRef.current.roomCode,
          playerId,
        });
      }
    }, 1800);

    socketRef.current.emit('roll_dice', {
      roomCode: roomState.roomCode,
      playerId,
      forcedValue,
    });
  };

  const handleGemReroll = () => {
    if (!roomState || roomState.status !== 'PLAYING' || isSpectator) return;

    // Offline Pass & Play per-player Golden Gem Re-roll
    if (roomState.roomCode === 'OFFLINE') {
      const curActiveColor = PLAYER_ORDER[roomState.currentTurnIndex];
      const activeOwnerIdx = roomState.players.findIndex((p) =>
        p.assignedColors.includes(curActiveColor)
      );
      const activeOwner = activeOwnerIdx >= 0 ? roomState.players[activeOwnerIdx] : undefined;
      if (!activeOwner || activeOwner.isBot || isRollingAnim) return;
      if (roomState.diceRoll === null || (roomState.pendingBonus || 0) > 0) return;

      const availableGems = activeOwner.gems ?? 0;
      if (availableGems < 1) {
        setErrorToast(
          langRef.current === 'darija'
            ? 'ما عندكش جواهر كافية لإعادة الرمي (1 💎).'
            : 'لا تملك جواهر كافية لإعادة الرمي (1 💎).'
        );
        setTimeout(() => setErrorToast(null), 2500);
        return;
      }

      clearOfflineTimers();
      clearOnBoardDice();
      clearRollAnimTimers();
      soundFX.playDiceRoll();

      const cloned: GameRoomState = JSON.parse(JSON.stringify(roomState));
      if (cloned.players[activeOwnerIdx]) {
        cloned.players[activeOwnerIdx].gems = Math.max(0, availableGems - 1);
      }
      if (cloned.diceRoll === 6 && cloned.consecutiveSixes > 0) {
        cloned.consecutiveSixes -= 1;
      }
      cloned.diceRoll = null;

      const res = executeDiceRoll(cloned);
      triggerOnBoardDice(res.rolled, userSkinState.tempDiceSkinId || userSkinState.equippedDiceSkinId);
      if (res.threeSixesPenaltyTriggered || res.blockedByThirdSix) {
        soundFX.playPenalty();
        if (res.returnGazeMessageDarija || res.returnGazeMessageMSA) {
          setErrorToast(
            langRef.current === 'darija'
              ? res.returnGazeMessageDarija || ''
              : res.returnGazeMessageMSA || ''
          );
          setTimeout(() => setErrorToast(null), 3500);
        }
      }
      roomStateRef.current = cloned;
      setRoomState(cloned);
      setLegalMoves(res.legalMoves);

      if (res.autoPassedTurn && cloned.diceRoll !== null) {
        scheduleOfflineAutoPass(cloned.stateSeq);
      }
      return;
    }

    const curActiveColor = PLAYER_ORDER[roomState.currentTurnIndex];
    const curSlot = roomState.players.find((p) => p.playerId === playerId);
    const isLocallyMyTurn = Boolean(curSlot && curSlot.assignedColors.includes(curActiveColor));
    if (!isLocallyMyTurn || isRollingAnim) return;
    if (roomState.diceRoll === null || (roomState.pendingBonus || 0) > 0) return;
    if (playerGems < 1) {
      setErrorToast(
        langRef.current === 'darija'
          ? 'ما عندكش جواهر كافية لإعادة الرمي (1 💎).'
          : 'لا تملك جواهر كافية لإعادة الرمي (1 💎).'
      );
      setTimeout(() => setErrorToast(null), 2500);
      return;
    }

    if (!socketRef.current?.connected) {
      socketRef.current?.connect();
      return;
    }

    clearOnBoardDice();
    clearRollAnimTimers();
    setIsRollingAnim(true);
    soundFX.playDiceRoll();

    rollAnimFailSafeRef.current = setTimeout(() => {
      rollAnimFailSafeRef.current = null;
      setIsRollingAnim(false);
      if (socketRef.current?.connected && roomStateRef.current?.roomCode) {
        socketRef.current.emit('request_room_sync', {
          roomCode: roomStateRef.current.roomCode,
          playerId,
        });
      }
    }, 1800);

    socketRef.current.emit('reroll_dice_with_gem', {
      roomCode: roomState.roomCode,
      playerId,
    });
  };

  const handleSelectPawnMove = (color: PlayerColor, pawnIndex: number, targetPos?: number) => {
    if (!roomState || roomState.status !== 'PLAYING') return;
    if (roomState.diceRoll === null && (roomState.pendingBonus || 0) <= 0) return;

    // Offline Pass & Play single-device pawn move execution (direct click validation without pre-lifting)
    if (roomState.roomCode === 'OFFLINE') {
      const curActiveColor = PLAYER_ORDER[roomState.currentTurnIndex];
      const activeOwner = roomState.players.find((p) => p.assignedColors.includes(curActiveColor));
      if (!activeOwner || activeOwner.isBot) return;

      const cloned: GameRoomState = JSON.parse(JSON.stringify(roomState));
      const moveRes = executePawnMove(cloned, color, pawnIndex, targetPos);
      if (!moveRes.success) {
        if (moveRes.penaltyTriggered) {
          clearOfflineTimers();
          clearOnBoardDice();
          soundFX.playPenalty();
          const nextMovesAfterPenalty =
            cloned.status === 'PLAYING' && (cloned.diceRoll !== null || (cloned.pendingBonus || 0) > 0)
              ? getValidMovesForCurrentState(cloned)
              : [];
          roomStateRef.current = cloned;
          setRoomState(cloned);
          setLegalMoves(nextMovesAfterPenalty);
        } else if (
          moveRes.reason === 'MISSED_CAPTURE' ||
          moveRes.warningType === 'mandatory_capture' ||
          moveRes.warningType === 'mandatory_opening'
        ) {
          soundFX.playPenalty();
        }
        setErrorToast(
          langRef.current === 'darija'
            ? moveRes.errorDarija || 'إبطال إجباري: ما كايناش حركة صالحة لهذا البيدق.'
            : moveRes.errorMSA || 'إبطال إجباري: لا توجد حركة صالحة لهذا البيدق.'
        );
        setTimeout(() => setErrorToast(null), 3200);
        return;
      }

      clearOfflineTimers();
      clearOnBoardDice();
      soundFX.stopTimerSounds();

      if (moveRes.fromPos === -1) {
        soundFX.playSafeSquareChime();
      }
      runSequentialPawnAnimation({
        color,
        pawnIndex,
        pawnName: moveRes.pawnName,
        from: moveRes.fromPos,
        to: moveRes.toPos ?? targetPos ?? 0,
        path: moveRes.movedPath || [moveRes.toPos ?? targetPos ?? 0],
        releasedPawnIndices: moveRes.releasedPawnIndices,
        captured: moveRes.captured,
        capturedTarget: moveRes.capturedTarget,
        stepsUsed: moveRes.stepsUsed,
        goalReached: moveRes.goalReached,
      });

      const nextMoves =
        cloned.status === 'PLAYING' && (cloned.diceRoll !== null || (cloned.pendingBonus || 0) > 0)
          ? getValidMovesForCurrentState(cloned)
          : [];

      roomStateRef.current = cloned;
      setRoomState(cloned);
      setLegalMoves(nextMoves);

      if (cloned.status === 'FINISHED' && !victoryAnnouncedRef.current) {
        victoryAnnouncedRef.current = true;
        try {
          const now = new Date();
          const dayKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
          const tmp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
          const dayNum = tmp.getUTCDay() || 7;
          tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
          const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
          const weekKey = `${tmp.getUTCFullYear()}-W${String(Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)).padStart(2, '0')}`;
          const raw = window.localStorage.getItem('moroccan_parchisi_challenge_stats');
          const prev = raw ? JSON.parse(raw) : null;
          const humanWon = Boolean(cloned.winnerPlayerId && cloned.winnerPlayerId === playerId);
          const nextStats = {
            dailyDate: dayKey,
            dailyPlayed: (prev?.dailyDate === dayKey ? Number(prev.dailyPlayed) || 0 : 0) + 1,
            dailyWon: (prev?.dailyDate === dayKey ? Number(prev.dailyWon) || 0 : 0) + (humanWon ? 1 : 0),
            weeklyKey: weekKey,
            weeklyPlayed: (prev?.weeklyKey === weekKey ? Number(prev.weeklyPlayed) || 0 : 0) + 1,
            weeklyWon: (prev?.weeklyKey === weekKey ? Number(prev.weeklyWon) || 0 : 0) + (humanWon ? 1 : 0),
          };
          window.localStorage.setItem('moroccan_parchisi_challenge_stats', JSON.stringify(nextStats));
        } catch {
          // ignore storage errors
        }
        soundFX.playGoalFanfare();
        setShowVictoryModal(true);
      }
      return;
    }

    // Online authoritative validation on server (triggers warnings/penalties or step-by-step animation)
    socketRef.current?.emit('move_pawn', {
      roomCode: roomState.roomCode,
      playerId,
      color,
      pawnIndex,
      targetPos,
    });
  };

  const [localPreferredColor, setLocalPreferredColor] = useState<PlayerColor>('red');

  const handlePickColor = (color: PlayerColor) => {
    setLocalPreferredColor(color);
    if (!roomState) return;
    socketRef.current?.emit('pick_color', {
      roomCode: roomState.roomCode,
      playerId,
      color,
    });
  };

  const handleUpdateRules = (mode: 2 | 3 | 4, partialRules: Partial<MoroccanRulesConfig>) => {
    if (partialRules.boardTheme) {
      setThemeMode(partialRules.boardTheme);
      safeSetLocal('moroccan_parchisi_theme', partialRules.boardTheme);
    }
    if (!roomState) return;
    socketRef.current?.emit('update_rules', {
      roomCode: roomState.roomCode,
      playerId,
      mode,
      rules: partialRules,
    });
  };

  const handleTriggerScenario = (
    scenario:
      | 'exit_on_5'
      | 'mandatory_capture_20'
      | 'three_sixes_penalty'
      | 'all_four_out_12'
      | 'block_barrier'
      | 'finish_bonus_10'
      | 'start_square_team_capture'
  ) => {
    if (!roomState) return;
    socketRef.current?.emit('apply_test_scenario', {
      roomCode: roomState.roomCode,
      playerId,
      scenario,
    });
  };

  const handleRestartGame = () => {
    if (!roomState) return;
    setManualRotationOffset(0);
    if (roomState.roomCode === 'OFFLINE') {
      launchOfflinePassAndPlayMatch(offlineModeType);
      return;
    }
    socketRef.current?.emit('restart_game', {
      roomCode: roomState.roomCode,
      playerId,
    });
  };

  const handleLeaveRoom = () => {
    clearOfflineTimers();
    if (!roomState) {
      setCurrentView('home');
      return;
    }
    setManualRotationOffset(0);
    if (roomState.roomCode !== 'OFFLINE') {
      socketRef.current?.emit('leave_room', {
        roomCode: roomState.roomCode,
        playerId,
      });
    }
    safeRemoveSession('moroccan_parchisi_room');
    safeRemoveLocal('moroccan_parchisi_room');
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      url.searchParams.delete('code');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history replace errors
    }
    resetRoomTrackingState();
    roomStateRef.current = null;
    setInvitedCodeFromUrl(null);
    setInvitedRoomInfo(null);
    setRoomState(null);
    setLegalMoves([]);
    setCurrentView('home');
    setTimeout(() => refreshEconomyAndSkins(playerId), 200);
  };

  const activeColor: PlayerColor = roomState
    ? PLAYER_ORDER[roomState.currentTurnIndex]
    : 'yellow';
  const isOfflineMatch = roomState?.roomCode === 'OFFLINE';
  const activeOfflinePlayerSlot = isOfflineMatch
    ? roomState?.players.find((p) => p.assignedColors.includes(activeColor))
    : undefined;
  const myPlayerSlot = isOfflineMatch
    ? activeOfflinePlayerSlot || roomState?.players[0]
    : roomState?.players.find((p) => p.playerId === playerId);
  const myColors: PlayerColor[] = isOfflineMatch
    ? activeOfflinePlayerSlot && !activeOfflinePlayerSlot.isBot
      ? activeOfflinePlayerSlot.assignedColors
      : []
    : myPlayerSlot?.assignedColors || [localPreferredColor];
  const myPrimaryColor: PlayerColor | undefined = isOfflineMatch
    ? roomState?.players[0]?.assignedColors?.[0] || 'blue'
    : myColors[0];
  const assignedPerspectiveRotation = myPrimaryColor ? BOARD_ROTATION_BY_COLOR[myPrimaryColor] : 0;
  const currentBoardRotation = (assignedPerspectiveRotation + manualRotationOffset) % 360;
  const isMyTurn = isOfflineMatch
    ? Boolean(roomState?.status === 'PLAYING' && activeOfflinePlayerSlot && !activeOfflinePlayerSlot.isBot)
    : Boolean(roomState && myColors.includes(activeColor));
  const isHost = Boolean(myPlayerSlot?.isHost);
  const disconnectedPlayers = roomState?.players.filter((p) => !p.connected && !p.isBot) || [];
  const takenColors = new Set(roomState?.players.flatMap((p) => p.assignedColors));
  const availableColorsForPick = PLAYER_ORDER.filter(
    (c) => !takenColors.has(c) || myColors.includes(c)
  );

  // Derived Dynamic Assets, Skins, & Game Modes from Admin Config
  const currentTurnPlayerSlot = roomState?.players.find((p) => p.assignedColors.includes(activeColor));
  const effectiveDiceSkinId =
    onBoardDice?.diceSkinId ||
    roomState?.activeDiceSkinId ||
    currentTurnPlayerSlot?.tempDiceSkinId ||
    currentTurnPlayerSlot?.equippedDiceSkinId ||
    userSkinState.tempDiceSkinId ||
    userSkinState.equippedDiceSkinId ||
    'classic_ebony_gold';
  const activeDiceSkinObj: DiceSkinConfig | null =
    dynamicConfig.diceSkins.find((s) => s.id === effectiveDiceSkinId && s.enabled) ||
    DEFAULT_DICE_SKINS.find((s) => s.id === effectiveDiceSkinId) ||
    dynamicConfig.diceSkins.find((s) => s.isDefault && s.enabled) ||
    dynamicConfig.diceSkins[0] ||
    DEFAULT_DICE_SKINS[0] ||
    null;
  const myEquippedDiceSkinObj: DiceSkinConfig | null =
    dynamicConfig.diceSkins.find(
      (s) => s.id === (userSkinState.tempDiceSkinId || userSkinState.equippedDiceSkinId) && s.enabled
    ) ||
    DEFAULT_DICE_SKINS.find(
      (s) => s.id === (userSkinState.tempDiceSkinId || userSkinState.equippedDiceSkinId)
    ) ||
    activeDiceSkinObj;
  const activeBoardDesignObj =
    dynamicConfig.boardDesigns.find(
      (b) => b.id === userBoardState.equippedBoardDesignId && b.enabled
    ) ||
    DEFAULT_BOARD_DESIGNS.find((b) => b.id === userBoardState.equippedBoardDesignId) ||
    dynamicConfig.boardDesigns.find((b) => b.isDefault && b.enabled) ||
    dynamicConfig.boardDesigns.find((b) => b.enabled) ||
    DEFAULT_BOARD_DESIGNS[0] ||
    null;
  const activePawnSetObj =
    dynamicConfig.pawnSkins.find(
      (p) => p.id === userPawnState.equippedPawnSkinId && p.enabled
    ) ||
    DEFAULT_PAWN_SKINS.find((p) => p.id === userPawnState.equippedPawnSkinId) ||
    dynamicConfig.pawnSkins.find((p) => p.isDefault && p.enabled) ||
    dynamicConfig.pawnSkins.find((p) => p.enabled) ||
    DEFAULT_PAWN_SKINS[0] ||
    null;
  const enabledModeTypes = (
    Object.entries(dynamicConfig.invitations?.enabledModes || {}) as Array<[GameModeType, boolean]>
  )
    .filter(([, enabled]) => Boolean(enabled))
    .map(([modeKey]) => modeKey);
  const isActivePlayerTurnNow = Boolean(
    roomState?.status === 'PLAYING' &&
      currentTurnPlayerSlot?.playerId === playerId &&
      !isSpectator
  );

  const handleLeaveSpectator = () => {
    if (roomState?.roomCode) {
      socketRef.current?.emit('leave_spectator', {
        roomCode: roomState.roomCode,
        playerId,
      });
    }
    setIsSpectator(false);
    setIsQueuedForNextMatch(false);
    setMyQueuePosition(null);
    setRoomState(null);
    setCurrentView('home');
  };

  const handleJoinAsSpectator = (code: string) => {
    const cleanName = playerName.trim() || 'مشاهد';
    socketRef.current?.emit('join_spectator', {
      roomCode: code,
      playerId,
      playerName: cleanName,
      avatar: playerAvatar,
    });
  };

  const handleJoinNextMatchQueue = (code: string) => {
    const cleanName = playerName.trim() || 'لاعب منتظر';
    socketRef.current?.emit('join_next_match_queue', {
      roomCode: code,
      playerId,
      playerName: cleanName,
      avatar: playerAvatar,
    });
  };

  // Persistent Direct WebRTC Voice Chat Controller across Room Lobby, Waiting Room, and Game Board
  const voiceController = useRoomVoiceChat({
    socket: socketInstance,
    roomCode: isOfflineMatch ? null : roomState?.roomCode || null,
    playerId,
    playerName: myPlayerSlot?.name || playerName || 'لاعب',
    players: roomState?.players || [],
    isSpectator,
  });

  useEffect(() => {
    showChatDrawerRef.current = showChatDrawer;
    if (showChatDrawer) {
      setUnreadChatCount(0);
    }
  }, [showChatDrawer]);

  const handleSendChatMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (!roomState || roomState.roomCode === 'OFFLINE') {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `local-chat-${Date.now()}`,
          senderId: myPlayerSlot?.playerId || playerId,
          senderName: myPlayerSlot?.name || playerName || 'Zero',
          senderAvatar: myPlayerSlot?.avatar || playerAvatar,
          text: trimmed,
          timestamp: Date.now(),
        },
      ]);
      return;
    }
    socketRef.current?.emit('send_chat', {
      roomCode: roomState.roomCode,
      playerId,
      text: trimmed,
    });
  };

  const handleSaveProfile = (data: { name: string; avatar: string }) => {
    setPlayerName(data.name);
    setPlayerAvatar(data.avatar);
    safeSetLocal('moroccan_parchisi_name', data.name);
    safeSetLocal('moroccan_parchisi_avatar', data.avatar);
    safeSetLocal('moroccan_parchisi_onboarded', 'true');
    setHasCompletedOnboarding(true);
    if (roomState) {
      socketRef.current?.emit('update_profile', {
        playerId,
        name: data.name,
        avatar: data.avatar,
        roomCode: roomState.roomCode,
      });
    }
  };

  const handleSendReaction = (emoji: string) => {
    const reactionId = `rx-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const effectiveAvatar = myPlayerSlot?.avatar || playerAvatar || '👑';
    const effectiveColors = myColors.length > 0 ? myColors : [myPrimaryColor || 'red'];
    const optimisticReaction: EmojiReactionEvent = {
      id: reactionId,
      roomCode: roomState?.roomCode || 'local',
      playerId,
      playerName: myPlayerSlot?.name || playerName || 'لاعب',
      playerAvatar: effectiveAvatar,
      colors: effectiveColors,
      emoji,
      timestamp: Date.now(),
    };

    soundFX.playReactionPop();
    setActiveReactions((prev) => [...prev, optimisticReaction]);
    setTimeout(() => {
      setActiveReactions((prev) => prev.filter((r) => r.id !== reactionId));
    }, 2800);

    if (roomState?.roomCode && roomState.roomCode !== 'OFFLINE') {
      socketRef.current?.emit('send_reaction', {
        id: reactionId,
        roomCode: roomState.roomCode,
        playerId,
        emoji,
      });
    }
  };

  const getPrimaryButtonLabel = () => {
    if (!roomState) return lang === 'darija' ? 'بدء لعبة جديدة' : 'بدء لعبة جديدة';
    if (roomState.status === 'WAITING') {
      return lang === 'darija' ? 'بدء لعبة جديدة' : 'بدء لعبة جديدة';
    }
    if (roomState.status === 'FINISHED') {
      return lang === 'darija' ? 'إعادة المباراة (Rematch)' : 'إعادة المباراة';
    }
    if (isMyTurn) {
      if (roomState.diceRoll === null && roomState.pendingBonus === 0 && !isRollingAnim) {
        return lang === 'darija' ? 'ارمي النرد (30ث)' : 'ارمي النرد (30ث)';
      }
      if (legalMoves.length > 0) {
        return lang === 'darija' ? 'تحرك بالبيدق المتاح' : 'تحرك بالبيدق المتاح';
      }
    }
    return lang === 'darija' ? 'المباراة جارية...' : 'المباراة جارية...';
  };

  const handlePrimaryAction = (e: React.FormEvent) => {
    if (!roomState) {
      handleCreateTable(e);
      return;
    }
    if (roomState.status === 'WAITING') {
      handleStartGame(true);
      return;
    }
    if (roomState.status === 'FINISHED') {
      handleRestartGame();
      return;
    }
    if (isMyTurn) {
      if (roomState.diceRoll === null && roomState.pendingBonus === 0) {
        handleRollDice();
      } else if (legalMoves.length > 0) {
        const m = legalMoves[0];
        handleSelectPawnMove(m.color, m.pawnIndex, m.to);
      }
    }
  };

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden bg-[#060A1B] text-slate-100 flex flex-col relative selection:bg-purple-500 selection:text-white bg-cover bg-center bg-no-repeat bg-fixed"
      style={{
        backgroundImage:
          currentView === 'game'
            ? 'radial-gradient(ellipse at 50% 25%, rgba(139,92,246,0.16) 0%, rgba(11,18,44,0.92) 48%, rgba(6,10,27,0.99) 100%)'
            : 'radial-gradient(ellipse at 50% 18%, rgba(139,92,246,0.20) 0%, rgba(11,18,44,0.94) 52%, rgba(6,10,27,0.99) 100%)',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
    >
      {startupPhase === 'intro' && (
        <IntroVideoScreen onComplete={handleIntroComplete} />
      )}

      {startupPhase === 'welcome' && (
        <WelcomeProfileScreen
          initialName={playerName}
          initialAvatar={playerAvatar}
          lang={lang}
          onConfirmProfile={(data) => {
            handleSaveProfile(data);
            safeSetLocal('moroccan_parchisi_onboarded', 'true');
            setHasCompletedOnboarding(true);
            setStartupPhase('ready');
          }}
        />
      )}

      {errorToast && (
        <div
          role="alert"
          dir="rtl"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] max-w-md w-[92%] px-4 py-3 rounded-2xl glass-panel border border-purple-400/50 text-slate-100 text-xs sm:text-sm font-bold shadow-[0_12px_36px_rgba(0,0,0,0.65),0_0_20px_rgba(139,92,246,0.28)] flex items-center justify-between gap-3 animate-in fade-in duration-200"
        >
          <span className="flex-1 text-right leading-relaxed">{errorToast}</span>
          <button
            type="button"
            onClick={() => setErrorToast(null)}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {currentView === 'home' ? (
        <MoroccanHomeScreen
          onSelectMode={handleSelectHomeMode}
          onOpenTableLobby={handleOpenTableLobby}
          onStartOfflinePassAndPlay={launchOfflinePassAndPlayMatch}
          onSelectGameModeType={(modeType, mode) => {
            setLobbyGameModeType(modeType);
            setLobbyMode(mode);
            setCurrentView('lobby');
          }}
          onOpenShop={() => {
            setActiveNavTab('shop');
            setShowShopModal(true);
          }}
          onOpenInventory={() => {
            setActiveNavTab('shop');
            setShowDiceSkinModal(true);
          }}
          onOpenFriends={() => {
            setActiveNavTab('rooms');
            setShowFriendsModal(true);
          }}
          onOpenEvents={() => {
            setActiveNavTab('stats');
            setShowEventsViewModal(true);
          }}
          onOpenClubs={() => {
            setActiveNavTab('profile');
            setShowClubsViewModal(true);
          }}
          onOpenChat={() => {
            setShowChatDrawer(true);
          }}
          onOpenProfile={() => {
            setActiveNavTab('profile');
            setShowProfileModal(true);
          }}
          onOpenSettings={() => setShowSettingsViewModal(true)}
          onOpenLeaderboard={() => setShowLeaderboardModal(true)}
          onOpenRewards={() => setShowRewardsModal(true)}
          onOpenGifts={() => setShowGiftsModal(true)}
          onOpenJoinCode={() => setShowJoinCodeModal(true)}
          onJoinByRoomCode={handleJoinRoomByCode}
          onShareGame={handleShareGame}
          invitedRoomCode={invitedCodeFromUrl}
          invitedRoomInfo={invitedRoomInfo}
          playerName={playerName || (lang === 'darija' ? 'سفيان الزيرو' : 'سفيان الزيرو')}
          playerAvatar={playerAvatar}
          playerCoins={playerCoins}
          playerGems={playerGems}
          playerLevel={playerLevel}
          playerXp={playerXp}
          lang={lang}
          isFacebookConnected={isFacebookConnected}
          onLoginFacebook={handleLoginFacebook}
          activeRoomState={roomState}
          onReturnToGame={() =>
            setCurrentView(roomState?.status === 'WAITING' ? 'room_lobby' : 'game')
          }
        />
      ) : currentView === 'lobby' ? (
        <MoroccanTableLobby
          initialMode={lobbyMode}
          initialGameModeType={lobbyGameModeType}
          playerCoins={playerCoins}
          playerGems={playerGems}
          playerLevel={playerLevel}
          playerXp={playerXp}
          playerName={playerName || (lang === 'darija' ? 'سفيان الزيرو' : 'سفيان الزيرو')}
          playerAvatar={playerAvatar}
          lang={lang}
          onClose={() => setCurrentView('home')}
          onEnterTable={handleEnterPaidTable}
          onJoinByRoomCode={handleJoinRoomByCode}
          onOpenShop={() => {
            setActiveNavTab('shop');
            setShowShopModal(true);
          }}
          onClaimTestGems={handleClaimTestGems}
          activeRoomState={roomState}
          onReturnToGame={() =>
            setCurrentView(roomState?.status === 'WAITING' ? 'room_lobby' : 'game')
          }
          enabledModes={enabledModeTypes}
          onOpenDiceSkins={() => setShowDiceSkinModal(true)}
          activeDiceSkinName={lang === 'darija' ? myEquippedDiceSkinObj?.nameDarija : myEquippedDiceSkinObj?.nameMSA}
          tierOverrides={dynamicConfig.economy?.tierOverrides}
        />
      ) : currentView === 'room_lobby' ? (
        <RoomLobbyView
          isOpen={currentView === 'room_lobby'}
          roomCode={roomState?.roomCode || pendingRoomCode || '—'}
          gameModeType={roomState?.gameModeType || lobbyGameModeType}
          tableTier={(roomState?.tableTier as TableTierId) || selectedTableTier}
          players={
            roomState?.players && roomState.players.length > 0
              ? roomState.players
              : [
                  {
                    playerId,
                    name: playerName.trim() || (lang === 'darija' ? 'سفيان الزيرو' : 'Soufiane'),
                    avatar: playerAvatar,
                    isHost: true,
                    connected: true,
                    assignedColors: [localPreferredColor],
                  },
                ]
          }
          myPlayerId={playerId}
          isHost={!roomState || Boolean(roomState.players.find((p) => p.playerId === playerId)?.isHost)}
          turnDurationSeconds={roomState ? (roomState.turnDurationSeconds || 30) : 30}
          onUpdateTurnDuration={(seconds) => {
            if (!roomState) return;
            socketRef.current?.emit('update_turn_duration', {
              roomCode: roomState.roomCode,
              playerId,
              turnDurationSeconds: seconds,
            });
          }}
          onPickColor={handlePickColor}
          matchDurationSeconds={null}
          onUpdateMatchTime={(seconds) => {
            if (!roomState) return;
            socketRef.current?.emit('update_match_time', {
              roomCode: roomState.roomCode,
              playerId,
              matchDurationSeconds: seconds,
            });
          }}
          onConfirmMatchReady={(ready) => {
            if (!roomState) return;
            socketRef.current?.emit('confirm_match_ready', {
              roomCode: roomState.roomCode,
              playerId,
              isReady: ready,
            });
          }}
          onStartMatch={() => {
            if (roomState && roomState.status === 'WAITING') {
              const humanCount = roomState.players.filter((p) => !p.isBot).length;
              handleStartGame(humanCount < 2);
            } else if (!roomState) {
              setCurrentView('game');
            }
          }}
          onInviteFriends={() => setShowFriendsModal(true)}
          onShareGame={handleShareGame}
          onOpenDiceSkins={() => setShowDiceSkinModal(true)}
          activeDiceSkinName={lang === 'darija' ? myEquippedDiceSkinObj?.nameDarija : myEquippedDiceSkinObj?.nameMSA}
          onOpenBoardSkins={() => setShowBoardSkinModal(true)}
          activeBoardDesignName={lang === 'darija' ? activeBoardDesignObj?.nameDarija : activeBoardDesignObj?.nameMSA}
          onOpenPawnSkins={() => setShowPawnSkinModal(true)}
          activePawnSkinName={lang === 'darija' ? activePawnSetObj?.nameDarija : activePawnSetObj?.nameMSA}
          activePawnShapeStyle={activePawnSetObj?.shapeStyle || 'faceted_medallion'}
          voiceController={voiceController}
          onOpenChat={() => setShowChatAndVoiceModal(true)}
          onClose={() => setCurrentView('lobby')}
          lang={lang === 'darija' ? 'darija' : 'msa'}
        />
      ) : currentView === 'waiting_room' ? (
        <WaitingRoomView
          isOpen={currentView === 'waiting_room'}
          onClose={() => setCurrentView('room_lobby')}
          player1={{
            name: playerName.trim() || (lang === 'darija' ? 'سفيان الزيرو' : 'Soufiane'),
            avatar: playerAvatar,
          }}
          player2={{
            name: roomState?.players?.find((p) => p.playerId !== playerId)?.name || 'Adil',
            avatar: roomState?.players?.find((p) => p.playerId !== playerId)?.avatar || '👑',
          }}
          readyCount={2}
          totalPlayers={lobbyGameModeType === '1v1_classic' ? 2 : 4}
          onProceedToGame={() => setCurrentView('game')}
          lang={lang === 'darija' ? 'darija' : 'msa'}
        />
      ) : (
        <MoroccanInGameView
          roomState={roomState}
          legalMoves={legalMoves}
          myColors={myColors}
          playerId={playerId}
          playerName={playerName}
          playerAvatar={playerAvatar}
          playerGems={playerGems}
          isMyTurn={Boolean(isMyTurn)}
          activeColor={activeColor}
          remainingSeconds={remainingSeconds}
          currentBoardRotation={currentBoardRotation}
          manualRotationOffset={manualRotationOffset}
          onRotateBoard={() => setManualRotationOffset((prev) => (prev + 90) % 360)}
          onResetBoardRotation={() => setManualRotationOffset(0)}
          myPrimaryColor={myPrimaryColor}
          themeMode={themeMode}
          animatingPawns={animatingPawns}
          pawnSize={pawnSize}
          isRollingAnim={isRollingAnim}
          onSelectPawnMove={handleSelectPawnMove}
          onRollDice={handleRollDice}
          onGemReroll={handleGemReroll}
          onBoardDice={onBoardDice}
          activeReactions={activeReactions}
          onSendReaction={handleSendReaction}
          isVoiceActive={voiceController.isWebRTCConnected}
          onToggleVoice={() => {
            if (!voiceController.inVoiceSession) {
              void voiceController.joinVoice();
            } else {
              voiceController.toggleMute();
            }
          }}
          voiceController={voiceController}
          onShareGame={handleShareGame}
          onOpenPauseMenu={() => setShowPauseMenuModal(true)}
          onOpenSoundSettings={() => setShowSoundModal(true)}
          onOpenChat={() => setShowChatAndVoiceModal(true)}
          onCreateTableFallback={(e) => handleCreateTable(e)}
          lang={lang === 'darija' ? 'darija' : 'msa'}
          boardDesign={activeBoardDesignObj}
          pawnAssetsOverride={activePawnSetObj?.pawnImages || null}
          activePawnSkin={activePawnSetObj}
          diceSkins={dynamicConfig.diceSkins}
          activeDiceSkin={
            onBoardDice?.visible && onBoardDice?.diceSkinId
              ? activeDiceSkinObj
              : isMyTurn
              ? myEquippedDiceSkinObj
              : activeDiceSkinObj
          }
          appearance={dynamicConfig.appearance}
          isSpectator={isSpectator}
          isQueuedForNextMatch={isQueuedForNextMatch}
          spectatorsCount={roomState?.spectators?.length || 0}
          queuedCount={roomState?.queuedPlayers?.length || 0}
          myQueuePosition={
            (() => {
              const qIdx = roomState?.queuedPlayers?.findIndex((q) => q.playerId === playerId) ?? -1;
              return qIdx >= 0 ? qIdx + 1 : myQueuePosition;
            })()
          }
          onLeaveSpectator={handleLeaveSpectator}
          onOpenDiceSkins={() => setShowDiceSkinModal(true)}
          onOpenBoardSkins={() => setShowBoardSkinModal(true)}
          onOpenPawnSkins={() => setShowPawnSkinModal(true)}
        />
      )}

      {/* Room Rules & Custom Settings Modal */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#040714]/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-2xl glass-panel rounded-3xl p-4 sm:p-5 max-h-[88vh] overflow-y-auto shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center">
                  <Sliders className="w-4 h-4 text-purple-300" />
                </div>
                <h3 className="text-base font-black text-white font-display">
                  {lang === 'darija'
                    ? 'قواعد وإعدادات الطاولة (Room Rules)'
                    : 'قواعد وإعدادات الطاولة (Room Rules)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="p-2 rounded-xl text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <RulesDrawer
              rules={roomState ? roomState.rules : DEFAULT_MOROCCAN_RULES}
              mode={roomState ? roomState.mode : selectedMode}
              isHost={roomState ? isHost : true}
              isWaiting={roomState ? roomState.status === 'WAITING' : true}
              lang={lang}
              onUpdateRules={(m, r) => {
                if (roomState) {
                  handleUpdateRules(m, r);
                } else {
                  setSelectedMode(m);
                  if (r.boardTheme) setThemeMode(r.boardTheme);
                }
              }}
              onTriggerScenario={handleTriggerScenario}
              onForceRoll={handleRollDice}
              canForceRoll={Boolean(roomState && isMyTurn)}
              soundConfig={soundConfig}
              onUpdateSoundCategory={handleUpdateSoundCategory}
              onOpenSoundModal={() => setShowSoundModal(true)}
              onClose={() => setShowRulesModal(false)}
            />
          </div>
        </div>
      )}

      {/* Granular Sound Effects Categories Settings Modal */}
      <SoundSettingsModal
        isOpen={showSoundModal}
        onClose={() => setShowSoundModal(false)}
        lang={lang}
        soundConfig={soundConfig}
        onUpdateCategory={handleUpdateSoundCategory}
        onResetDefault={handleResetDefaultSound}
        pawnSize={pawnSize}
        onChangePawnSize={(sz) => {
          setPawnSize(sz);
          safeSetLocal('moroccan_parchisi_pawn_size', sz);
        }}
        roomCode={activeShareRoomCode}
        onShareGame={handleShareGame}
        onOpenDiceSkins={() => {
          setShowSoundModal(false);
          setShowDiceSkinModal(true);
        }}
        activeDiceSkinName={lang === 'darija' ? myEquippedDiceSkinObj?.nameDarija : myEquippedDiceSkinObj?.nameMSA}
        onOpenBoardSkins={() => {
          setShowSoundModal(false);
          setShowBoardSkinModal(true);
        }}
        activeBoardDesignName={lang === 'darija' ? activeBoardDesignObj?.nameDarija : activeBoardDesignObj?.nameMSA}
        onOpenPawnSkins={() => {
          setShowSoundModal(false);
          setShowPawnSkinModal(true);
        }}
        activePawnSkinName={lang === 'darija' ? activePawnSetObj?.nameDarija : activePawnSetObj?.nameMSA}
      />

      {/* In-Game Friends List & WhatsApp / Facebook Invitation Modal */}
      <FriendsModal
        isOpen={showFriendsModal}
        onClose={() => setShowFriendsModal(false)}
        roomCode={roomState?.roomCode}
        currentUserId={playerId}
        currentUserName={playerName || (lang === 'darija' ? 'سفيان الزيرو' : 'سفيان الزيرو')}
        currentUserAvatar={playerAvatar}
        lang={lang}
        socket={socketInstance}
        isFacebookConnected={isFacebookConnected}
        facebookProfile={facebookProfile}
        onLoginFacebook={handleLoginFacebook}
        onLogoutFacebook={handleLogoutFacebook}
        onJoinRoomDirectly={handleDirectJoinCode}
      />

      {/* Leaderboard Modal (الترتيب) */}
      <LeaderboardModal
        isOpen={showLeaderboardModal}
        onClose={() => setShowLeaderboardModal(false)}
        lang={lang}
      />

      {/* Rewards Modal (المكافآت) */}
      <RewardsModal
        isOpen={showRewardsModal}
        onClose={() => setShowRewardsModal(false)}
        lang={lang}
      />

      {/* Daily Gifts Modal (الهدايا) */}
      <GiftsModal
        isOpen={showGiftsModal}
        onClose={() => setShowGiftsModal(false)}
        lang={lang}
      />

      {/* Safe Exit / Return to Lobby Confirmation Modal */}
      <ExitConfirmModal
        isOpen={showExitConfirmModal}
        onClose={() => setShowExitConfirmModal(false)}
        onConfirm={handleLeaveRoom}
        lang={lang}
      />

      {/* Join Table by Code Modal */}
      <JoinCodeModal
        isOpen={showJoinCodeModal}
        onClose={() => setShowJoinCodeModal(false)}
        onJoin={handleDirectJoinCode}
        lang={lang}
      />

      {/* Player Profile & Custom Avatar Modal */}
      <ProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        playerName={playerName || (lang === 'darija' ? 'سفيان الزيرو' : 'سفيان الزيرو')}
        playerAvatar={playerAvatar}
        onSaveProfile={handleSaveProfile}
        lang={lang}
        onLoginFacebook={handleLoginFacebook}
        isFacebookConnected={isFacebookConnected}
        onLogoutFacebook={handleLogoutFacebook}
      />

      {/* Statistics & Match History Modal */}
      <StatsModal
        isOpen={showStatsModal}
        onClose={() => setShowStatsModal(false)}
        lang={lang}
        history={(roomState?.history || []).map((h) => ({
          id: h.id,
          messageDarija: h.textDarija,
          messageMSA: h.textMSA,
          type: 'move',
        }))}
      />

      {/* Winner Celebration Modal */}
      <VictoryModal
        isOpen={showVictoryModal && Boolean(roomState?.status === 'FINISHED')}
        onClose={() => setShowVictoryModal(false)}
        winnerName={roomState?.winnerName || 'بطل الجولة'}
        winnerAvatar={
          roomState?.players.find((p) => p.playerId === roomState.winnerPlayerId)?.avatar ||
          (roomState?.winnerPlayerId === playerId ? playerAvatar : '👑')
        }
        isLocalWinner={
          isOfflineMatch
            ? !roomState?.players.find((p) => p.playerId === roomState?.winnerPlayerId)?.isBot
            : roomState?.winnerPlayerId === playerId
        }
        isDraw={Boolean(roomState?.isDraw)}
        winReason={roomState?.winReason}
        matchTimeResultBreakdown={roomState?.matchTimeResultBreakdown}
        placements={roomState?.placements}
        stakeSettlement={roomState?.stakeSettlementSummary || null}
        myPlayerId={playerId}
        onRematch={handleRestartGame}
        lang={lang}
      />

      {/* Real-time In-Game Chat Drawer */}
      <ChatDrawer
        isOpen={showChatDrawer}
        onClose={() => setShowChatDrawer(false)}
        messages={chatMessages}
        onSendMessage={handleSendChatMessage}
        myPlayerId={playerId}
        lang={lang}
      />

      {/* Screen 7: Pause Menu Modal */}
      <PauseMenuModal
        isOpen={showPauseMenuModal}
        onResume={() => setShowPauseMenuModal(false)}
        onQuit={() => {
          setShowPauseMenuModal(false);
          setShowExitConfirmModal(true);
        }}
        onOpenSettings={() => {
          setShowPauseMenuModal(false);
          setShowSettingsViewModal(true);
        }}
        onShareGame={handleShareGame}
        roomCode={activeShareRoomCode}
        onOpenDiceSkins={() => {
          setShowPauseMenuModal(false);
          setShowDiceSkinModal(true);
        }}
        onOpenBoardSkins={() => {
          setShowPauseMenuModal(false);
          setShowBoardSkinModal(true);
        }}
        onOpenPawnSkins={() => {
          setShowPauseMenuModal(false);
          setShowPawnSkinModal(true);
        }}
        onReport={() => {
          setShowPauseMenuModal(false);
          setErrorToast(lang === 'darija' ? 'تم تسجيل البلاغ بنجاح!' : 'تم إرسال البلاغ بنجاح!');
          setTimeout(() => setErrorToast(null), 3000);
        }}
        lang={lang === 'darija' ? 'darija' : 'msa'}
      />

      {/* Screen 8: Match Result / Victoire Modal */}
      <MatchResultView
        isOpen={showVictoryModal}
        winnerName={roomState?.winnerName || playerName || (lang === 'darija' ? 'سفيان' : 'Soufiane')}
        winnerAvatar={
          roomState?.players.find((p) => p.playerId === roomState.winnerPlayerId)?.avatar ||
          playerAvatar
        }
        placements={roomState?.placements || []}
        isDraw={Boolean(roomState?.isDraw)}
        winReason={roomState?.winReason}
        matchTimeResultBreakdown={roomState?.matchTimeResultBreakdown}
        stakeSettlement={roomState?.stakeSettlementSummary || null}
        myPlayerId={playerId}
        onPlayAgain={() => {
          setShowVictoryModal(false);
          handleRestartGame();
        }}
        onReturnHome={() => {
          setShowVictoryModal(false);
          setCurrentView('home');
        }}
        lang={lang === 'darija' ? 'darija' : 'msa'}
      />

      {/* Screen 9: Mon Profil View Modal */}
      <ProfileViewModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        playerName={playerName || (lang === 'darija' ? 'سفيان الزيرو' : 'Soufiane')}
        playerAvatar={playerAvatar}
        playerCoins={playerCoins}
        playerGems={playerGems}
        playerLevel={playerLevel}
        playerXp={playerXp}
        isFacebookConnected={isFacebookConnected}
        facebookProfile={facebookProfile}
        onLoginFacebook={handleLoginFacebook}
        onLogoutFacebook={handleLogoutFacebook}
        onSaveProfile={(name, avatar) => handleSaveProfile({ name, avatar })}
        lang={lang === 'darija' ? 'darija' : 'msa'}
      />

      {/* Screen 10: Boutique / Store Modal ("متجر الجواهر والعملات") */}
      <ShopViewModal
        isOpen={showShopModal}
        onClose={() => setShowShopModal(false)}
        playerCoins={playerCoins}
        playerGems={playerGems}
        onPurchase={handleStorePurchase}
        lang={lang === 'darija' ? 'darija' : 'msa'}
      />

      {/* Screen 11: Amis / Friends Modal */}
      <FriendsViewModal
        isOpen={showFriendsModal}
        onClose={() => setShowFriendsModal(false)}
        isFacebookConnected={isFacebookConnected}
        facebookProfile={facebookProfile}
        onLoginFacebook={handleLoginFacebook}
        onLogoutFacebook={handleLogoutFacebook}
        roomCode={roomState?.roomCode}
        onInviteFriend={(friendName) => {
          setErrorToast(
            lang === 'darija'
              ? `تم إرسال دعوة الطاولة إلى ${friendName}`
              : `تم إرسال دعوة المباراة إلى ${friendName}`
          );
          setTimeout(() => setErrorToast(null), 3000);
        }}
        lang={lang === 'darija' ? 'darija' : 'msa'}
      />

      {/* Screen 12: Événements / Events Modal */}
      <EventsViewModal
        isOpen={showEventsViewModal}
        onClose={() => setShowEventsViewModal(false)}
        onClaimReward={(type, amt) => {
          if (type === 'coins') {
            setPlayerCoins((prev) => prev + amt);
            safeSetLocal('moroccan_parchisi_coins', String(playerCoins + amt));
          } else {
            setPlayerGems((prev) => prev + amt);
            safeSetLocal('moroccan_parchisi_gems', String(playerGems + amt));
          }
        }}
        lang={lang === 'darija' ? 'darija' : 'msa'}
      />

      {/* Screen 13: Clubs Modal */}
      <ClubsViewModal
        isOpen={showClubsViewModal}
        onClose={() => setShowClubsViewModal(false)}
        lang={lang === 'darija' ? 'darija' : 'msa'}
      />

      {/* Screen 14: Paramètres / Settings Modal */}
      <SettingsViewModal
        isOpen={showSettingsViewModal}
        onClose={() => setShowSettingsViewModal(false)}
        lang={lang === 'darija' ? 'darija' : 'msa'}
        onToggleLang={() => setLang((prev) => (prev === 'darija' ? 'msa' : 'darija'))}
        onLogout={() => {
          if (roomState?.roomCode) {
            handleLeaveRoom();
          }
          fetch('/api/auth/logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ playerId }),
          }).catch(() => {});
          setIsFacebookConnected(false);
          setFacebookProfile(null);
          safeSetLocal('moroccan_parchisi_fb_auth', 'false');
          safeRemoveLocal('moroccan_parchisi_fb_profile');
          // Keep moroccan_parchisi_player_id & owned dice skins cache intact so re-login restores ownership
          safeRemoveLocal('moroccan_parchisi_onboarded');
          setShowSettingsViewModal(false);
          setHasCompletedOnboarding(false);
          setStartupPhase('welcome');
        }}
        roomCode={activeShareRoomCode}
        onShareGame={handleShareGame}
        onOpenDiceSkins={() => {
          setShowSettingsViewModal(false);
          setShowDiceSkinModal(true);
        }}
        onOpenBoardSkins={() => {
          setShowSettingsViewModal(false);
          setShowBoardSkinModal(true);
        }}
        onOpenPawnSkins={() => {
          setShowSettingsViewModal(false);
          setShowPawnSkinModal(true);
        }}
        onReplayIntro={() => {
          setShowSettingsViewModal(false);
          if (startupPhase !== 'intro') {
            setIsIntroReplay(true);
            setStartupPhase('intro');
          }
        }}
        onOpenAdminDashboard={
          isAdminAuthenticated
            ? () => {
                setShowSettingsViewModal(false);
                setShowAdminDashboard(true);
              }
            : undefined
        }
      />

      {/* Screen 15: Chat & Voice Chat Modal */}
      <ChatAndVoiceModal
        isOpen={showChatAndVoiceModal}
        onClose={() => setShowChatAndVoiceModal(false)}
        messages={chatMessages.map((m) => ({
          id: m.id,
          senderName: m.senderName,
          text: m.text,
          time: new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }))}
        onSendMessage={handleSendChatMessage}
        isVoiceActive={voiceController.isWebRTCConnected}
        onToggleVoice={() => {
          if (!voiceController.inVoiceSession) {
            void voiceController.joinVoice();
          } else {
            voiceController.toggleMute();
          }
        }}
        voiceController={voiceController}
        players={roomState?.players || []}
        myPlayerId={playerId}
        lang={lang === 'darija' ? 'darija' : 'msa'}
      />

      {/* Share Game Link Modal ("شارك اللعبة" Fallback & Social Apps Sheet) */}
      <ShareGameModal
        isOpen={showShareGameModal}
        onClose={() => setShowShareGameModal(false)}
        roomCode={activeShareRoomCode}
        lang={lang}
      />

      {/* Custom 3D Dice Skins Store & Selection Modal */}
      <DiceSkinModal
        isOpen={showDiceSkinModal}
        onClose={() => setShowDiceSkinModal(false)}
        playerId={playerId}
        roomCode={roomState?.roomCode}
        playerCoins={playerCoins}
        playerGems={playerGems}
        skins={dynamicConfig.diceSkins}
        userSkinState={userSkinState}
        adsConfig={dynamicConfig.ads}
        isActiveTurnNow={isActivePlayerTurnNow}
        onSkinsUpdated={(next) => {
          if (typeof next.coins === 'number') {
            setPlayerCoins(next.coins);
            safeSetLocal('moroccan_parchisi_coins', String(next.coins));
          }
          if (typeof next.gems === 'number') {
            setPlayerGems(next.gems);
            safeSetLocal('moroccan_parchisi_gems', String(next.gems));
          }
          setUserSkinState({
            unlockedDiceSkins: next.unlockedDiceSkins,
            equippedDiceSkinId: next.equippedDiceSkinId,
            tempDiceSkinId: next.tempDiceSkinId,
          });
        }}
        onEmitSelectSkin={(skinId) => {
          if (roomState?.roomCode && socketRef.current?.connected) {
            socketRef.current.emit('select_dice_skin', {
              roomCode: roomState.roomCode,
              playerId,
              skinId,
            });
          }
        }}
        onSwitchToBoardShop={() => setShowBoardSkinModal(true)}
        onSwitchToPawnShop={() => setShowPawnSkinModal(true)}
        onPauseGameAudio={() => {
          audioBeforeAdRef.current = soundFX.config.master;
          if (soundFX.config.master) {
            soundFX.setCategoryEnabled('master', false);
            setSoundConfig({ ...soundFX.config });
          }
        }}
        onResumeGameAudio={() => {
          if (audioBeforeAdRef.current === true) {
            soundFX.setCategoryEnabled('master', true);
            setSoundConfig({ ...soundFX.config });
          }
          audioBeforeAdRef.current = null;
        }}
        lang={lang}
      />

      {/* Custom Parchisi Boards Shop & Selection Modal ("تصاميم وأشكال الطاولات") */}
      <BoardSkinModal
        isOpen={showBoardSkinModal}
        onClose={() => setShowBoardSkinModal(false)}
        playerId={playerId}
        playerCoins={playerCoins}
        boards={dynamicConfig.boardDesigns}
        userBoardState={userBoardState}
        adsConfig={dynamicConfig.ads}
        isActiveTurnNow={isActivePlayerTurnNow}
        onBoardsUpdated={(next) => {
          if (typeof next.coins === 'number') {
            setPlayerCoins(next.coins);
            safeSetLocal('moroccan_parchisi_coins', String(next.coins));
          }
          if (typeof next.gems === 'number') {
            setPlayerGems(next.gems);
            safeSetLocal('moroccan_parchisi_gems', String(next.gems));
          }
          setUserBoardState({
            unlockedBoardDesigns: next.unlockedBoardDesigns,
            equippedBoardDesignId: next.equippedBoardDesignId,
          });
        }}
        onSwitchToDiceShop={() => setShowDiceSkinModal(true)}
        onSwitchToPawnShop={() => setShowPawnSkinModal(true)}
        onPauseGameAudio={() => {
          audioBeforeAdRef.current = soundFX.config.master;
          if (soundFX.config.master) {
            soundFX.setCategoryEnabled('master', false);
            setSoundConfig({ ...soundFX.config });
          }
        }}
        onResumeGameAudio={() => {
          if (audioBeforeAdRef.current === true) {
            soundFX.setCategoryEnabled('master', true);
            setSoundConfig({ ...soundFX.config });
          }
          audioBeforeAdRef.current = null;
        }}
        lang={lang}
      />

      {/* Custom Parchisi Pawns Shop & Selection Modal ("تصاميم وأشكال البيادق") */}
      <PawnSkinModal
        isOpen={showPawnSkinModal}
        onClose={() => setShowPawnSkinModal(false)}
        playerId={playerId}
        playerCoins={playerCoins}
        pawns={dynamicConfig.pawnSkins}
        userPawnState={userPawnState}
        adsConfig={dynamicConfig.ads}
        isActiveTurnNow={isActivePlayerTurnNow}
        onPawnsUpdated={(next) => {
          if (typeof next.coins === 'number') {
            setPlayerCoins(next.coins);
            safeSetLocal('moroccan_parchisi_coins', String(next.coins));
          }
          if (typeof next.gems === 'number') {
            setPlayerGems(next.gems);
            safeSetLocal('moroccan_parchisi_gems', String(next.gems));
          }
          setUserPawnState({
            unlockedPawnSkins: next.unlockedPawnSkins,
            equippedPawnSkinId: next.equippedPawnSkinId,
          });
        }}
        onSwitchToDiceShop={() => setShowDiceSkinModal(true)}
        onSwitchToBoardShop={() => setShowBoardSkinModal(true)}
        onPauseGameAudio={() => {
          audioBeforeAdRef.current = soundFX.config.master;
          if (soundFX.config.master) {
            soundFX.setCategoryEnabled('master', false);
            setSoundConfig({ ...soundFX.config });
          }
        }}
        onResumeGameAudio={() => {
          if (audioBeforeAdRef.current === true) {
            soundFX.setCategoryEnabled('master', true);
            setSoundConfig({ ...soundFX.config });
          }
          audioBeforeAdRef.current = null;
        }}
        lang={lang}
      />

      {/* Owner Admin Dashboard Modal */}
      <AdminDashboardModal
        isOpen={showAdminDashboard}
        onClose={() => {
          setShowAdminDashboard(false);
          try {
            if (window.location.pathname.startsWith('/admin')) {
              window.history.replaceState({}, '', '/');
              setCurrentPath('/');
            }
          } catch {}
        }}
        currentConfig={dynamicConfig}
        onConfigPublished={(nextCfg) => setDynamicConfig(nextCfg)}
        onAuthChange={(authenticated) => setIsAdminAuthenticated(authenticated)}
      />

      {/* Full Room Spectator / Next Match Queue Fallback Modal */}
      {roomJoinOptionsModal && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[115] flex items-center justify-center p-4 bg-[#040714]/80 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div className="w-full max-w-md rounded-3xl glass-panel p-5 shadow-[0_24px_70px_rgba(0,0,0,0.8)] text-right">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-400/40 flex items-center justify-center">
                  <Users className="w-4 h-4 text-purple-300" />
                </div>
                <h3 className="text-base font-black text-white font-display">
                  الغرفة {roomJoinOptionsModal.roomCode} ممتلئة حالياً
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRoomJoinOptionsModal(null)}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-3">
              {roomJoinOptionsModal.reason === 'MATCH_IN_PROGRESS'
                ? 'المباراة جارية حالياً ولا توجد مقاعد شاغرة متاحة.'
                : 'اكتمل عدد اللاعبين في هذه الطاولة حالياً.'}{' '}
              يمكنك الدخول كمشاهد لمتابعة اللعب مباشرة أو الانضمام لقائمة انتظار المباراة القادمة.
            </p>

            <div className="mb-4 px-3.5 py-2.5 rounded-2xl glass-card flex items-center justify-between text-xs font-bold text-slate-200 tabular-nums">
              <span>⏳ المنتظرون للمباراة القادمة: {roomJoinOptionsModal.queuedCount ?? 0}</span>
              <span>👁️ المشاهدون: {roomJoinOptionsModal.spectatorsCount ?? 0}</span>
            </div>

            <div className="space-y-2.5">
              {roomJoinOptionsModal.canSpectate && (
                <button
                  type="button"
                  onClick={() => handleJoinAsSpectator(roomJoinOptionsModal.roomCode)}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-500 hover:brightness-110 text-white font-black text-sm border border-purple-300/40 shadow-[0_8px_24px_rgba(139,92,246,0.35)] flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <Play className="w-4 h-4" />
                  <span>دخول كمشاهد (مراقبة المباراة مباشرة)</span>
                </button>
              )}

              {roomJoinOptionsModal.canQueueNextMatch && (
                <button
                  type="button"
                  onClick={() => handleJoinNextMatchQueue(roomJoinOptionsModal.roomCode)}
                  className="w-full py-3 px-4 rounded-2xl glass-card border-purple-400/40 hover:bg-purple-500/15 text-purple-200 font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Timer className="w-4 h-4 text-purple-300" />
                  <span>الانتظار للمباراة القادمة (حجز مقعد + مشاهدة)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setRoomJoinOptionsModal(null)}
                className="w-full py-2.5 px-4 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs border border-white/10 cursor-pointer transition-colors"
              >
                إلغاء والعودة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
