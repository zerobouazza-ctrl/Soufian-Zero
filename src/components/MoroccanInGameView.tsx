import React, { useEffect, useState } from 'react';
import {
  Settings as SettingsIcon,
  MessageSquare,
  Mic,
  RotateCw,
  RotateCcw,
  Share2,
  AlertCircle,
  Clock,
  Users,
  RefreshCw,
} from 'lucide-react';
import {
  GameRoomState,
  LegalMove,
  PlayerColor,
  createInitialGameState,
} from '../shared/parchisiEngine';
import { MoroccanBoard, AnimatingPawnState } from './MoroccanBoard';
import { EmojiReactionBar, EmojiReactionEvent } from './EmojiReactionBar';
import { VoiceChatBar, RoomVoiceChatController } from './VoiceChatBar';
import { BRAND_LOGO_EMBLEM } from './StartupIntroFlow';
import type {
  BoardDesignConfig,
  DiceSkinConfig,
  GameAppearanceConfig,
  PawnSkinSetConfig,
} from '../shared/appConfigTypes';

export interface MoroccanInGameViewProps {
  roomState: GameRoomState | null;
  legalMoves: LegalMove[];
  myColors: PlayerColor[];
  playerId: string;
  playerName: string;
  playerAvatar: string;
  playerGems?: number;
  isMyTurn: boolean;
  activeColor: PlayerColor;
  remainingSeconds: number;
  currentBoardRotation: number;
  manualRotationOffset?: number;
  onRotateBoard?: () => void;
  onResetBoardRotation?: () => void;
  myPrimaryColor: PlayerColor;
  themeMode?: 'classic' | 'heritage' | 'reference';
  animatingPawns: AnimatingPawnState[];
  pawnSize?: 'small' | 'normal' | 'large';
  isRollingAnim: boolean;
  onSelectPawnMove: (color: PlayerColor, pawnIndex: number, targetCell?: number) => void;
  onRollDice: () => void;
  onGemReroll?: () => void;
  onBoardDice?: {
    visible: boolean;
    value: number | null;
    isRolling: boolean;
    isExiting: boolean;
    rollKey: number;
    diceSkinId?: string | null;
  } | null;
  activeReactions?: EmojiReactionEvent[];
  onSendReaction: (emoji: string) => void;
  isVoiceActive: boolean;
  onToggleVoice: () => void;
  voiceController?: RoomVoiceChatController;
  onShareGame?: () => void;
  onOpenPauseMenu: () => void;
  onOpenSoundSettings: () => void;
  onOpenChat: () => void;
  onCreateTableFallback: (e: React.FormEvent) => void;
  lang: 'darija' | 'msa';
  boardDesign?: BoardDesignConfig | null;
  pawnAssetsOverride?: Partial<Record<PlayerColor, string>> | null;
  activePawnSkin?: PawnSkinSetConfig | null;
  diceSkins?: DiceSkinConfig[];
  activeDiceSkin?: DiceSkinConfig | null;
  appearance?: GameAppearanceConfig | null;
  isSpectator?: boolean;
  isQueuedForNextMatch?: boolean;
  spectatorsCount?: number;
  queuedCount?: number;
  myQueuePosition?: number | null;
  onLeaveSpectator?: () => void;
  onOpenDiceSkins?: () => void;
  onOpenBoardSkins?: () => void;
  onOpenPawnSkins?: () => void;
}

// Compute rotation-aware corner slots matching MoroccanBoard rotationDegrees
export function getCornerSlotsForRotation(rotationDegrees: number) {
  const normalized = (((Math.round(rotationDegrees / 90) * 90) % 360) + 360) % 360;
  const baseCorners: Record<PlayerColor, { dx: number; dy: number }> = {
    green: { dx: -1, dy: -1 },
    yellow: { dx: 1, dy: -1 },
    blue: { dx: 1, dy: 1 },
    red: { dx: -1, dy: 1 },
  };
  const mapped: Record<'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight', PlayerColor> = {
    topLeft: 'green',
    topRight: 'yellow',
    bottomLeft: 'red',
    bottomRight: 'blue',
  };
  (['red', 'yellow', 'blue', 'green'] as PlayerColor[]).forEach((c) => {
    const { dx, dy } = baseCorners[c];
    let rx = dx;
    let ry = dy;
    if (normalized === 90) {
      rx = -dy;
      ry = dx;
    } else if (normalized === 180) {
      rx = -dx;
      ry = -dy;
    } else if (normalized === 270) {
      rx = dy;
      ry = -dx;
    }
    if (ry < 0 && rx < 0) mapped.topLeft = c;
    else if (ry < 0 && rx > 0) mapped.topRight = c;
    else if (ry > 0 && rx < 0) mapped.bottomLeft = c;
    else mapped.bottomRight = c;
  });
  return mapped;
}

// Sculpted 3D Golden Gem SVG icon
const GoldenGemIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0 drop-shadow-[0_2px_6px_rgba(251,191,36,0.55)]`} aria-hidden="true">
    <defs>
      <linearGradient id="cyberGoldGemTop" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="45%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
      <linearGradient id="cyberGoldGemFacet" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    <polygon points="7,3 17,3 22,9 12,21 2,9" fill="url(#cyberGoldGemTop)" stroke="#FEF9C3" strokeWidth="1" strokeLinejoin="round" />
    <polygon points="7,3 17,3 15,9 9,9" fill="#FEF9C3" opacity="0.65" />
    <polygon points="9,9 15,9 12,21" fill="url(#cyberGoldGemFacet)" />
    <line x1="2" y1="9" x2="22" y2="9" stroke="#FEF08A" strokeWidth="0.9" opacity="0.75" />
  </svg>
);

// Clean circular avatar + interactive "Cronos" Circular Timer ring (no duplicate robot badges or corner dots)
const CronosAvatar: React.FC<{
  avatar: string;
  name: string;
  isTurn: boolean;
  remainingSeconds: number;
  turnDurationSeconds: number;
  compact?: boolean;
  reactionEmoji?: string | null;
}> = ({
  avatar,
  name,
  isTurn,
  remainingSeconds,
  turnDurationSeconds,
  compact = false,
  reactionEmoji,
}) => {
  const safeDuration = Math.max(1, turnDurationSeconds || 20);
  const ratio = isTurn ? Math.max(0, Math.min(1, remainingSeconds / safeDuration)) : 1;
  const isUrgent = isTurn && remainingSeconds <= 10;
  const radius = compact ? 18 : 21;
  const svgSize = compact ? 44 : 50;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);
  const gradId = compact ? 'cronosGradSm' : 'cronosGradLg';

  const cleanAvatar = avatar && avatar.trim().length > 0 ? avatar : '👤';
  const isImageAvatar =
    cleanAvatar.startsWith('data:') || cleanAvatar.startsWith('http') || cleanAvatar.startsWith('/');

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center ${
        compact ? 'w-11 h-11' : 'w-[50px] h-[50px]'
      } ${isUrgent ? 'animate-cronos-urgent' : ''}`}
    >
      {/* Rotating Neon Energy Outer Arc when active */}
      {isTurn && (
        <div
          className={`pointer-events-none absolute -inset-[3px] rounded-full border border-dashed ${
            isUrgent
              ? 'border-rose-400/75 animate-cronos-fast'
              : 'border-orange-400/55 animate-cronos-spin'
          }`}
        />
      )}

      {/* Cronos SVG Countdown Ring */}
      <svg
        width={svgSize}
        height={svgSize}
        viewBox={`0 0 ${svgSize} ${svgSize}`}
        className="absolute inset-0 -rotate-90 pointer-events-none"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isUrgent ? '#FB7185' : '#FB923C'} />
            <stop offset="55%" stopColor={isUrgent ? '#EF4444' : '#F97316'} />
            <stop offset="100%" stopColor="#DC2626" />
          </linearGradient>
        </defs>
        <circle
          cx={svgSize / 2}
          cy={svgSize / 2}
          r={radius}
          fill="none"
          stroke={isTurn ? 'rgba(255,255,255,0.14)' : 'rgba(139,92,246,0.28)'}
          strokeWidth={compact ? 3 : 3.5}
        />
        {isTurn && (
          <circle
            cx={svgSize / 2}
            cy={svgSize / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={compact ? 3.2 : 3.8}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: 'stroke-dashoffset 0.35s linear',
              filter: isUrgent
                ? 'drop-shadow(0 0 6px rgba(239,68,68,0.95))'
                : 'drop-shadow(0 0 5px rgba(249,115,22,0.85))',
            }}
          />
        )}
      </svg>

      {/* Visual Profile Avatar Only */}
      <div
        className={`relative rounded-full bg-[#060B1E] overflow-hidden flex items-center justify-center border border-white/15 shadow-inner ${
          compact ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10'
        }`}
      >
        {isImageAvatar ? (
          <img src={cleanAvatar} alt={name} className="w-full h-full object-cover" />
        ) : (
          <span className={`${compact ? 'text-sm' : 'text-base sm:text-lg'} select-none leading-none`}>
            {cleanAvatar}
          </span>
        )}
      </div>

      {/* Interactive Emoji Pop VFX directly on Avatar */}
      {reactionEmoji && (
        <div
          key={reactionEmoji}
          className="animate-emoji-reaction pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 z-40 px-1.5 py-0.5 rounded-xl bg-[#0D1638]/90 border border-purple-400/60 shadow-[0_0_16px_rgba(168,85,247,0.75)] text-lg leading-none"
        >
          {reactionEmoji}
        </div>
      )}
    </div>
  );
};

export const MoroccanInGameView: React.FC<MoroccanInGameViewProps> = ({
  roomState,
  legalMoves,
  myColors,
  playerId,
  playerName,
  playerAvatar,
  playerGems = 0,
  isMyTurn,
  activeColor,
  remainingSeconds,
  currentBoardRotation,
  manualRotationOffset = 0,
  onRotateBoard,
  onResetBoardRotation,
  myPrimaryColor,
  themeMode,
  animatingPawns,
  pawnSize,
  isRollingAnim,
  onSelectPawnMove,
  onRollDice,
  onGemReroll,
  onBoardDice,
  activeReactions = [],
  onSendReaction,
  isVoiceActive,
  onToggleVoice,
  voiceController,
  onShareGame,
  onOpenPauseMenu,
  onOpenSoundSettings,
  onOpenChat,
  onCreateTableFallback,
  lang,
  boardDesign,
  pawnAssetsOverride,
  activePawnSkin,
  diceSkins = [],
  activeDiceSkin,
  appearance,
  isSpectator = false,
  isQueuedForNextMatch = false,
  spectatorsCount = 0,
  queuedCount = 0,
  myQueuePosition = null,
  onLeaveSpectator,
  onOpenDiceSkins,
  onOpenBoardSkins,
  onOpenPawnSkins,
}) => {
  const effectiveGameState =
    roomState ||
    createInitialGameState(
      'LOBBY',
      playerId,
      'host-socket',
      playerName || (lang === 'darija' ? 'سفيان' : 'Soufiane'),
      4
    );

  // Match timeout disabled: games never end by time limit, only when all pawns finish.
  const matchRemainingSec: number | null = null;

  const formatMatchTimer = (_sec: number | null) => 'بدون حد زمني';

  const turnDurationSeconds = effectiveGameState.rules?.turnDurationSeconds || 20;

  const COLOR_STYLES: Record<
    PlayerColor,
    {
      label: string;
      emoji: string;
      hex: string;
      dotGlow: string;
      goalCell: number;
    }
  > = {
    blue: {
      label: 'BLUE',
      emoji: '🔵',
      hex: '#3B82F6',
      dotGlow: 'shadow-[0_0_8px_rgba(59,130,246,0.95)]',
      goalCell: 208,
    },
    red: {
      label: 'RED',
      emoji: '🔴',
      hex: '#EF4444',
      dotGlow: 'shadow-[0_0_8px_rgba(239,68,68,0.95)]',
      goalCell: 308,
    },
    yellow: {
      label: 'YELLOW',
      emoji: '🟡',
      hex: '#EAB308',
      dotGlow: 'shadow-[0_0_8px_rgba(234,179,8,0.95)]',
      goalCell: 108,
    },
    green: {
      label: 'GREEN',
      emoji: '🟢',
      hex: '#10B981',
      dotGlow: 'shadow-[0_0_8px_rgba(16,185,129,0.95)]',
      goalCell: 408,
    },
  };

  const isOfflinePassPlay = effectiveGameState.roomCode === 'OFFLINE';

  const getPlayerByColor = (color: PlayerColor, fallbackName: string, fallbackAvatar: string) => {
    const slot = effectiveGameState.players?.find((p) => p.assignedColors.includes(color));
    const isBotSlot = Boolean(slot?.isBot);
    const isLocalSlot = isOfflinePassPlay
      ? !isBotSlot
      : Boolean(slot ? slot.playerId === playerId : myColors.includes(color));
    return {
      slot,
      playerId: slot?.playerId,
      name: slot?.name || fallbackName,
      avatar: slot?.avatar || fallbackAvatar,
      gems: isOfflinePassPlay ? (slot?.gems ?? 5) : isLocalSlot ? playerGems : (slot?.gems ?? 5),
      capturesCount: slot?.capturesCount || 0,
      assignedColors: slot?.assignedColors || [color],
      equippedDiceSkinId: slot?.tempDiceSkinId || slot?.equippedDiceSkinId || null,
      isBot: isBotSlot,
    };
  };

  const pRed = getPlayerByColor('red', 'اللاعب 2', '🎲');
  const pYellow = getPlayerByColor('yellow', 'اللاعب 3', '👑');
  const pGreen = getPlayerByColor('green', 'اللاعب 4', '⚡');
  const pBlue = getPlayerByColor('blue', playerName || 'اللاعب 1', playerAvatar || '👑');

  const is1v1EightPawnMode = effectiveGameState.gameModeType === '1v1_classic';
  const isTwoPlayerMode = effectiveGameState.mode === 2 || is1v1EightPawnMode;
  const totalPawnsPerPlayer = is1v1EightPawnMode ? 8 : 4;

  const corners = getCornerSlotsForRotation(currentBoardRotation);
  const isCornerInBottomHalf = (color: PlayerColor) =>
    corners.bottomLeft === color || corners.bottomRight === color;

  const buildTwoPSide = (
    color: PlayerColor,
    slotPlayer?: GameRoomState['players'][number]
  ) => {
    const fallbackName = color === 'blue' ? playerName || 'اللاعب 1' : 'اللاعب 2';
    const fallbackAvatar = color === 'blue' ? playerAvatar || '👑' : '🎲';
    const assigned = slotPlayer?.assignedColors || [color];
    const isBotSlot = Boolean(slotPlayer?.isBot);
    const isLocal = isOfflinePassPlay
      ? !isBotSlot
      : !roomState
      ? color === 'blue'
      : myColors.some((c) => assigned.includes(c));
    const info = {
      slot: slotPlayer,
      playerId: slotPlayer?.playerId,
      name: slotPlayer?.name || fallbackName,
      avatar: slotPlayer?.avatar || fallbackAvatar,
      gems: isOfflinePassPlay ? (slotPlayer?.gems ?? 5) : isLocal ? playerGems : (slotPlayer?.gems ?? 5),
      capturesCount: slotPlayer?.capturesCount || 0,
      assignedColors: assigned,
      equippedDiceSkinId: slotPlayer?.tempDiceSkinId || slotPlayer?.equippedDiceSkinId || null,
      isBot: isBotSlot,
    };
    const isTurn = effectiveGameState.status === 'PLAYING' && assigned.includes(activeColor);
    const finishedCount = assigned.reduce(
      (sum, c) =>
        sum + (effectiveGameState.pawns[c]?.filter((pos) => pos === COLOR_STYLES[c].goalCell).length || 0),
      0
    );

    return { info, primaryColor: color, isTurn, finishedCount, isLocal };
  };

  const twoPSlot1 =
    effectiveGameState.players.find((p) => p.assignedColors.includes('blue')) ||
    effectiveGameState.players[0];
  const twoPSlot2 =
    effectiveGameState.players.find((p) => p.playerId !== twoPSlot1?.playerId) ||
    effectiveGameState.players.find((p) => p.assignedColors.includes('green')) ||
    effectiveGameState.players.find((p) => p.assignedColors.includes('red'));
  const twoPColor1 = twoPSlot1?.assignedColors?.[0] || ('blue' as PlayerColor);
  const twoPColor2 =
    twoPSlot2?.assignedColors?.[0] || (twoPColor1 === 'green' ? ('blue' as PlayerColor) : ('green' as PlayerColor));
  const sideA = buildTwoPSide(twoPColor1, twoPSlot1);
  const sideB = buildTwoPSide(twoPColor2, twoPSlot2);
  const twoPBottomSide = isOfflinePassPlay
    ? sideA
    : isCornerInBottomHalf(sideB.primaryColor) && !isCornerInBottomHalf(sideA.primaryColor)
    ? sideB
    : !isCornerInBottomHalf(sideB.primaryColor) && isCornerInBottomHalf(sideA.primaryColor)
    ? sideA
    : sideB.isLocal
    ? sideB
    : sideA;
  const twoPTopSide = twoPBottomSide.primaryColor === sideA.primaryColor ? sideB : sideA;

  const activeTurnOwner = effectiveGameState.players.find((p) =>
    p.assignedColors.includes(activeColor)
  );
  const activeColorMeta = COLOR_STYLES[activeColor];
  const offlineModeHeaderLabel =
    effectiveGameState.gameModeType === '1v1_classic'
      ? '1 ضد 1 • هاتف واحد'
      : effectiveGameState.gameModeType === '2v2_team'
      ? '2 ضد 2 • هاتف واحد'
      : effectiveGameState.gameModeType === '3p_guard'
      ? '3 لاعبين + العساس • هاتف واحد'
      : '4 لاعبين • هاتف واحد';

  const resolveDiceSkinForPlayer = (skinId?: string | null, isTurnNow?: boolean): DiceSkinConfig | null => {
    if (isTurnNow && activeDiceSkin) {
      return activeDiceSkin;
    }
    if (!skinId) return null;
    return diceSkins.find((s) => s.id === skinId && s.enabled) || null;
  };

  const findLatestReactionForPlayer = (
    targetPlayerId?: string,
    targetColors: PlayerColor[] = []
  ): string | null => {
    for (let i = activeReactions.length - 1; i >= 0; i--) {
      const ev = activeReactions[i];
      if (targetPlayerId && ev.playerId === targetPlayerId) return ev.emoji;
      if (targetColors.length > 0 && ev.colors?.some((c) => targetColors.includes(c))) {
        return ev.emoji;
      }
    }
    return null;
  };

  // Independent 3D Dice Slot on the Far Right (Holo-Blue for Top, Gilded-Gold for Bottom)
  const renderIndependent3DDiceSlot = ({
    variant,
    isTurnNow,
    isLocalOwner,
    skinObj,
    compact = false,
    testId,
  }: {
    variant: 'holo-blue' | 'gilded-gold';
    isTurnNow: boolean;
    isLocalOwner: boolean;
    skinObj: DiceSkinConfig | null;
    compact?: boolean;
    testId?: string;
  }) => {
    const hasPendingBonus = Boolean(roomState && (roomState.pendingBonus || 0) > 0);
    const isActivelySpinning = Boolean(isRollingAnim || onBoardDice?.isRolling);
    const canRollThisDice = Boolean(
      !isSpectator &&
        isLocalOwner &&
        isMyTurn &&
        (!roomState ||
          (roomState.status === 'PLAYING' &&
            isTurnNow &&
            roomState.diceRoll === null &&
            !hasPendingBonus &&
            !isActivelySpinning))
    );
    const isRollingThisDice = Boolean(isTurnNow && isActivelySpinning);
    const useCustomNonDefaultSkin = Boolean(
      skinObj && !skinObj.isDefault && skinObj.id !== 'classic_ebony_gold'
    );
    const settledVal =
      isTurnNow && roomState?.diceRoll !== null && roomState?.diceRoll !== undefined
        ? roomState.diceRoll
        : null;

    const PIP_COORDS: Record<number, Array<[number, number]>> = {
      1: [[50, 50]],
      2: [[28, 28], [72, 72]],
      3: [[26, 26], [50, 50], [74, 74]],
      4: [[28, 28], [72, 28], [28, 72], [72, 72]],
      5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
      6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
    };
    const pipsToRender = PIP_COORDS[settledVal ?? 5] || PIP_COORDS[5];

    const isHolo = variant === 'holo-blue';
    const boxSize = compact ? 'w-12 h-12 sm:w-13 sm:h-13' : 'w-14 h-14 sm:w-16 sm:h-16';
    const cubeSize = compact ? 'w-10 h-10' : 'w-12 h-12 sm:w-13 sm:h-13';
    const isInactiveOffline = isOfflinePassPlay && !isTurnNow;

    return (
      <div className="flex flex-col items-center justify-center shrink-0 relative">
        {/* Floating Particle Sparks for Independent 3D Dice */}
        <span
          className={`pointer-events-none absolute -top-1 right-0.5 w-1.5 h-1.5 rounded-full animate-cyber-sparkle ${
            isHolo
              ? 'bg-cyan-300 shadow-[0_0_8px_#22D3EE]'
              : 'bg-amber-300 shadow-[0_0_8px_#FBBF24]'
          }`}
        />
        <span
          className={`pointer-events-none absolute bottom-4 -left-0.5 w-1 h-1 rounded-full animate-cyber-sparkle ${
            isHolo
              ? 'bg-sky-400 shadow-[0_0_6px_#38BDF8]'
              : 'bg-yellow-200 shadow-[0_0_6px_#FDE047]'
          }`}
          style={{ animationDelay: '0.7s' }}
        />

        {/* Independent Cyber Pedestal Slot */}
        <button
          type="button"
          data-testid={testId}
          onClick={() => {
            if (!canRollThisDice) return;
            if (roomState) {
              onRollDice();
            } else {
              onCreateTableFallback({ preventDefault: () => {} } as React.FormEvent);
            }
          }}
          disabled={!canRollThisDice}
          className={`relative ${boxSize} rounded-2xl p-1 flex items-center justify-center transition-all duration-200 shrink-0 touch-manipulation border backdrop-blur-xl ${
            isHolo
              ? canRollThisDice
                ? 'bg-[#072347]/92 border-cyan-300 shadow-[0_0_28px_rgba(34,211,238,0.68),0_0_14px_rgba(168,85,247,0.45),inset_0_1px_2px_rgba(165,243,252,0.5)] scale-105 hover:scale-110 active:scale-95 cursor-pointer'
                : isTurnNow
                ? 'bg-[#071C3A]/85 border-cyan-400/80 shadow-[0_0_24px_rgba(34,211,238,0.45),inset_0_1px_1px_rgba(165,243,252,0.35)]'
                : isInactiveOffline
                ? 'bg-[#07122B]/65 border-cyan-500/20 opacity-40 grayscale-[35%] scale-95'
                : 'bg-[#07122B]/75 border-cyan-500/30 shadow-[0_8px_20px_rgba(2,8,24,0.7),inset_0_1px_0_rgba(34,211,238,0.18)] opacity-85'
              : canRollThisDice
              ? 'bg-[#1D1508]/90 border-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.65),0_0_14px_rgba(168,85,247,0.45),inset_0_1px_2px_rgba(254,240,138,0.5)] scale-105 hover:scale-110 active:scale-95 cursor-pointer'
              : isTurnNow
              ? 'bg-[#1A1308]/85 border-amber-400/70 shadow-[0_0_20px_rgba(245,158,11,0.42)]'
              : isInactiveOffline
              ? 'bg-[#0D1026]/65 border-amber-400/20 opacity-40 grayscale-[35%] scale-95'
              : 'bg-[#0D1026]/80 border-amber-400/30 shadow-[0_8px_20px_rgba(2,8,24,0.7)] opacity-85'
          } ${canRollThisDice ? 'cursor-pointer' : 'cursor-default'}`}
          title={canRollThisDice ? 'رمي النرد 🎲' : 'نرد اللاعب 🎲'}
        >
          {/* Ambient Glow Halo when ready to roll */}
          {canRollThisDice && (
            <span
              className={`pointer-events-none absolute -inset-1.5 rounded-2xl blur-md animate-pulse ${
                isHolo ? 'bg-cyan-400/35' : 'bg-amber-400/40'
              }`}
            />
          )}

          {/* 3D Isometric Die Cube */}
          <div
            className={`relative ${cubeSize} rounded-xl overflow-hidden flex items-center justify-center ${
              canRollThisDice ? 'animate-dice-float' : ''
            } ${
              isHolo
                ? 'border border-cyan-300/65 shadow-[inset_0_2px_8px_rgba(165,243,252,0.45),inset_0_-4px_8px_rgba(8,47,73,0.9),0_4px_10px_rgba(6,182,212,0.35)]'
                : 'border border-amber-200/75 shadow-[inset_0_2px_8px_rgba(254,249,195,0.55),inset_0_-4px_8px_rgba(120,53,15,0.9),0_4px_12px_rgba(245,158,11,0.4)]'
            }`}
            style={{
              background:
                useCustomNonDefaultSkin && skinObj?.faceGradient
                  ? skinObj.faceGradient
                  : isHolo
                  ? 'linear-gradient(145deg, #22D3EE 0%, #0EA5E9 22%, #1D4ED8 62%, #071330 100%)'
                  : 'linear-gradient(145deg, #FEF08A 0%, #FBBF24 28%, #D97706 70%, #78350F 100%)',
            }}
          >
            {useCustomNonDefaultSkin && skinObj?.customTextureUrl && (
              <img
                src={skinObj.customTextureUrl}
                alt={skinObj.nameDarija || skinObj.nameMSA}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-80 pointer-events-none"
              />
            )}

            {/* Holographic / Gilded 3D Specular Sheen */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: isHolo
                  ? 'linear-gradient(130deg, rgba(224,242,254,0.48) 0%, transparent 45%, rgba(34,211,238,0.24) 100%)'
                  : 'linear-gradient(130deg, rgba(255,255,255,0.52) 0%, transparent 45%, rgba(180,83,9,0.28) 100%)',
              }}
            />

            {isRollingThisDice ? (
              <div
                className={`relative z-10 w-5 h-5 rounded-md border-2 border-t-transparent animate-spin ${
                  isHolo ? 'border-cyan-100' : 'border-amber-950'
                }`}
              />
            ) : (
              <div className="w-full h-full relative z-10">
                {pipsToRender.map(([px, py], i) => (
                  <span
                    key={i}
                    className={`absolute rounded-full -translate-x-1/2 -translate-y-1/2 ${
                      compact ? 'w-1.5 h-1.5' : 'w-2 h-2'
                    } ${
                      isHolo
                        ? 'shadow-[0_0_5px_rgba(165,243,252,0.95)]'
                        : 'shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_1px_2px_rgba(69,26,3,0.85)]'
                    }`}
                    style={{
                      left: `${px}%`,
                      top: `${py}%`,
                      background:
                        useCustomNonDefaultSkin && skinObj?.pipGradient
                          ? skinObj.pipGradient
                          : isHolo
                          ? 'radial-gradient(circle at 35% 35%, #FFFFFF 0%, #A5F3FC 55%, #06B6D4 100%)'
                          : settledVal === 6 || settledVal === 1
                          ? 'radial-gradient(circle at 35% 35%, #F5D0FE 0%, #9333EA 65%, #581C87 100%)'
                          : 'radial-gradient(circle at 35% 35%, #78350F 0%, #451A03 70%, #1C0A00 100%)',
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </button>

        <span
          className={`mt-0.5 font-black tracking-wide leading-tight tabular-nums ${
            compact ? 'text-[9px]' : 'text-[10px]'
          } ${
            canRollThisDice
              ? 'text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.75)]'
              : isTurnNow
              ? isHolo
                ? 'text-cyan-200'
                : 'text-amber-200'
              : 'text-slate-400'
          }`}
        >
          {isRollingThisDice
            ? '...'
            : canRollThisDice
            ? 'ارمِ النرد'
            : isTurnNow && (roomState?.pendingBonus || 0) > 0
            ? `+${roomState?.pendingBonus}`
            : isTurnNow && roomState?.diceRoll
            ? `${roomState.diceRoll}`
            : isTurnNow
            ? `${remainingSeconds}ث`
            : 'جاهز'}
        </span>
      </div>
    );
  };

  // Symmetrical Cyberpunk Player Console (Midnight Blue + Electric Purple Glassmorphism, Metallic Cyber Brackets, Green/Red Neon Borders)
  const renderCyberpunkConsole = ({
    name,
    avatar,
    gems,
    finishedCount,
    totalTokens,
    assignedColors,
    isTurn,
    isLocal,
    compact = false,
    testId,
    targetPlayerId,
  }: {
    name: string;
    avatar: string;
    gems: number;
    finishedCount: number;
    totalTokens: number;
    assignedColors: PlayerColor[];
    isTurn: boolean;
    isLocal: boolean;
    compact?: boolean;
    testId?: string;
    targetPlayerId?: string;
  }) => {
    const canUseGemReroll = Boolean(
      !isSpectator &&
        isLocal &&
        isMyTurn &&
        isTurn &&
        roomState &&
        roomState.status === 'PLAYING' &&
        roomState.diceRoll !== null &&
        (roomState.pendingBonus || 0) === 0 &&
        !isRollingAnim &&
        !onBoardDice?.isRolling &&
        gems >= 1 &&
        onGemReroll
    );
    const rerollTitle = !isLocal
      ? 'إعادة رمي بالجوهرة (1 💎)'
      : !isTurn
      ? 'متاح فقط في دورك'
      : !roomState || roomState.diceRoll === null
      ? 'ارمِ النرد أولاً لإمكانية إعادة الرمي'
      : (roomState.pendingBonus || 0) > 0
      ? 'أكمل خطوات المكافأة أولاً'
      : gems < 1
      ? 'تحتاج إلى 1 جوهرة على الأقل'
      : 'إعادة رمي النرد مقابل 1 جوهرة 💎';

    const reactionEmoji = findLatestReactionForPlayer(targetPlayerId, assignedColors);

    // Green neon energy accent for active local player, Purple/Cyan accent in Pass & Play, Red neon for opponent
    const frameBorderClass = isTurn
      ? isOfflinePassPlay
        ? isLocal
          ? 'border-purple-400 shadow-[0_0_26px_rgba(168,85,247,0.48),0_0_14px_rgba(34,211,238,0.32),inset_0_1px_0_rgba(216,180,254,0.35)]'
          : 'border-cyan-400/90 shadow-[0_0_24px_rgba(34,211,238,0.42),inset_0_1px_0_rgba(165,243,252,0.3)]'
        : isLocal
        ? 'border-emerald-400/90 shadow-[0_0_24px_rgba(16,185,129,0.36),0_0_14px_rgba(139,92,246,0.32),inset_0_1px_0_rgba(167,243,208,0.28)]'
        : 'border-rose-500/90 shadow-[0_0_24px_rgba(244,63,94,0.38),0_0_14px_rgba(139,92,246,0.32),inset_0_1px_0_rgba(253,164,175,0.25)]'
      : isOfflinePassPlay
      ? 'border-white/15 opacity-75 shadow-[0_8px_20px_rgba(3,7,22,0.55)]'
      : isLocal
      ? 'border-emerald-500/30 shadow-[0_8px_22px_rgba(3,7,22,0.65),inset_0_1px_0_rgba(167,139,250,0.14)]'
      : 'border-rose-500/30 shadow-[0_8px_22px_rgba(3,7,22,0.65),inset_0_1px_0_rgba(167,139,250,0.14)]';

    const bracketColorClass = isOfflinePassPlay
      ? isTurn
        ? 'border-purple-300/90'
        : 'border-slate-500/45'
      : isLocal
      ? 'border-emerald-400/80'
      : 'border-rose-400/80';

    return (
      <div
        data-testid={testId}
        className={`relative flex-1 min-w-0 rounded-2xl backdrop-blur-xl border transition-all duration-300 overflow-hidden ${
          compact ? 'px-2 py-1.5' : 'px-2.5 sm:px-3.5 py-2'
        } ${
          isTurn
            ? 'bg-gradient-to-r from-[#0B1538]/92 via-[#151D4A]/90 to-[#0B1538]/92'
            : 'bg-gradient-to-r from-[#070E28]/82 via-[#0E173B]/80 to-[#070E28]/82'
        } ${frameBorderClass}`}
      >
        {/* Metallic Cybernetic Corner Brackets */}
        <span className={`pointer-events-none absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 rounded-tl-sm ${bracketColorClass}`} />
        <span className={`pointer-events-none absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 rounded-tr-sm ${bracketColorClass}`} />
        <span className={`pointer-events-none absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 rounded-bl-sm ${bracketColorClass}`} />
        <span className={`pointer-events-none absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 rounded-br-sm ${bracketColorClass}`} />

        {/* Subtle Electric Purple Inner Top Highlight */}
        <div className="pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent via-purple-400/55 to-transparent" />

        <div className={`relative z-10 flex items-center justify-between ${compact ? 'gap-1.5' : 'gap-2.5'}`}>
          {/* LEFT: Clean Profile Avatar wrapped directly by Cronos Circular Timer */}
          <CronosAvatar
            avatar={avatar}
            name={name}
            isTurn={isTurn}
            remainingSeconds={remainingSeconds}
            turnDurationSeconds={turnDurationSeconds}
            compact={compact}
            reactionEmoji={reactionEmoji}
          />

          {/* CENTER: Player Name + 3D Golden Gem Counter + Curved Re-roll Button (1 💎) */}
          <div className="flex-1 min-w-0 flex flex-col items-center text-center">
            <div className="flex items-center justify-center gap-1.5 w-full min-w-0">
              <span className={`${compact ? 'text-[11px]' : 'text-xs sm:text-sm'} font-black text-white truncate max-w-full`}>
                {name}
              </span>
              {isTurn && (
                <span
                  className={`px-1.5 py-0.2 rounded-md text-[9px] font-black tabular-nums shrink-0 border ${
                    isOfflinePassPlay
                      ? 'bg-purple-500/25 border-purple-300/70 text-purple-100'
                      : isLocal
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                  }`}
                >
                  {isOfflinePassPlay ? (isLocal ? 'دورك' : 'العساس') : `${remainingSeconds}ث`}
                </span>
              )}
            </div>

            {/* Gem Balance & Curved Re-roll Button directly below */}
            <div className="flex flex-col items-center gap-1 mt-0.5">
              <div className="flex items-center justify-center gap-1 tabular-nums">
                <GoldenGemIcon className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                <span className={`${compact ? 'text-[10px]' : 'text-xs'} font-black text-amber-200 tracking-tight`}>
                  {gems.toLocaleString()}
                </span>
              </div>

              {isLocal ? (
                <button
                  type="button"
                  data-testid="gem-reroll-button"
                  onClick={() => {
                    if (canUseGemReroll) {
                      onGemReroll?.();
                    }
                  }}
                  disabled={!canUseGemReroll}
                  title={rerollTitle}
                  className={`flex items-center justify-center gap-1 font-black tabular-nums transition-all border ${
                    compact ? 'px-2 py-0.5 text-[9px] rounded-b-xl rounded-t-md' : 'px-2.5 py-0.5 text-[10px] rounded-b-xl rounded-t-md min-h-[24px]'
                  } ${
                    canUseGemReroll
                      ? 'bg-gradient-to-r from-amber-500/30 via-purple-600/40 to-amber-500/30 border-amber-300/80 text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.45)] cursor-pointer hover:brightness-125 active:scale-95'
                      : 'bg-white/[0.04] border-purple-400/25 text-slate-400 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <RefreshCw className={`${compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} ${canUseGemReroll ? 'text-amber-300' : 'text-slate-400'}`} />
                  <span>1</span>
                  <GoldenGemIcon className="w-2.5 h-2.5" />
                </button>
              ) : (
                <div
                  aria-hidden="true"
                  className={`flex items-center justify-center gap-1 font-black tabular-nums border bg-white/[0.03] border-purple-400/20 text-slate-400 opacity-60 ${
                    compact ? 'px-2 py-0.5 text-[9px] rounded-b-xl rounded-t-md' : 'px-2.5 py-0.5 text-[10px] rounded-b-xl rounded-t-md min-h-[24px]'
                  }`}
                >
                  <RefreshCw className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
                  <span>1</span>
                  <GoldenGemIcon className="w-2.5 h-2.5" />
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Token Counter + Vertically Stacked Active Color Dots */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex flex-col items-end text-right tabular-nums">
              <span className={`${compact ? 'text-[10px]' : 'text-xs sm:text-sm'} font-black text-purple-100 leading-none`}>
                {finishedCount}/{totalTokens}
              </span>
              <span className="text-[8px] font-bold text-slate-400 mt-0.5 leading-none">
                {lang === 'darija' ? 'واصلة' : 'أهداف'}
              </span>
            </div>

            <div
              className="flex flex-col items-center justify-center gap-1 pl-1 border-l border-white/10"
              aria-label="Active player colors"
            >
              {assignedColors.map((c) => {
                const isActiveThisColor = effectiveGameState.status === 'PLAYING' && activeColor === c;
                return (
                  <span
                    key={c}
                    title={COLOR_STYLES[c].label}
                    className={`rounded-full transition-transform ${
                      compact ? 'w-2.5 h-2.5' : 'w-3 h-3'
                    } ${COLOR_STYLES[c].dotGlow} ${
                      isActiveThisColor ? 'scale-125 ring-2 ring-white/85' : 'opacity-90 ring-1 ring-white/30'
                    }`}
                    style={{ backgroundColor: COLOR_STYLES[c].hex }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="flex-1 w-full min-h-screen flex flex-col items-center justify-between px-2 sm:px-4 py-1.5 select-none relative z-10 bg-[#050919] overflow-hidden"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 45%, rgba(139, 92, 246, 0.18) 0%, rgba(12, 20, 52, 0.94) 52%, rgba(4, 7, 19, 1) 100%)',
      }}
    >
      {/* Subtle Ambient Electric Purple Top Glow */}
      <div className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[380px] h-[220px] rounded-full bg-purple-600/18 blur-3xl" />

      {/* Minimalist Frosted Glass Header (Single clean bar, Emoji moved to Bottom Right Dock) */}
      <header className="w-full max-w-[min(100%,calc(100vw-1rem),calc(58vh))] mx-auto flex items-center justify-between pt-1 pb-1 px-1 relative z-20">
        {/* Left: Pause & Share */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenPauseMenu}
            className="w-10 h-10 rounded-xl glass-card hover:border-purple-400/50 flex items-center justify-center text-slate-100 hover:text-purple-200 cursor-pointer hover:scale-105 active:scale-95 transition-all shrink-0"
            title="إيقاف مؤقت"
          >
            <span className="text-xs font-black">⏸</span>
          </button>
          {onShareGame && (
            <button
              type="button"
              onClick={onShareGame}
              className="h-10 px-3 rounded-xl bg-gradient-to-r from-violet-600/90 to-purple-600/90 hover:brightness-110 text-white font-bold text-xs flex items-center gap-1.5 border border-purple-300/35 shadow-[0_4px_16px_rgba(139,92,246,0.35)] cursor-pointer active:scale-95 transition-all shrink-0"
              title="شارك اللعبة ورابط الغرفة"
            >
              <Share2 className="w-3.5 h-3.5 stroke-[2.2]" />
              <span>شارك</span>
            </button>
          )}
        </div>

        {/* Center: Clean Compact Crest */}
        <div className="flex items-center gap-2 text-center min-w-0">
          <img
            src={BRAND_LOGO_EMBLEM}
            alt="PARCHISI CHAMALI — TANGIER"
            data-testid="ingame-header-logo"
            className="h-7 sm:h-9 w-auto max-w-[76px] object-contain shrink-0 drop-shadow-[0_2px_10px_rgba(168,85,247,0.45)]"
          />
          <div className="flex flex-col items-start text-right min-w-0">
            <h1 className="text-xs sm:text-sm font-black tracking-wider text-white font-display truncate">
              PARCHISI CHAMALI
            </h1>
            <span className="text-[10px] font-semibold text-purple-300/85 -mt-0.5 truncate">
              {isOfflinePassPlay
                ? offlineModeHeaderLabel
                : is1v1EightPawnMode
                ? '1 ضد 1 • 8 بيادق'
                : 'بارشيسي شمالي'}
            </span>
          </div>
        </div>

        {/* Right: Settings */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSoundSettings}
            className="w-10 h-10 rounded-xl glass-card hover:border-purple-400/50 flex items-center justify-center text-slate-200 hover:text-purple-200 cursor-pointer hover:scale-105 active:scale-95 transition-all shrink-0"
            title="الإعدادات والصوت"
          >
            <SettingsIcon className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Spectator / Next-Match Queue Notification Banner */}
      {(isSpectator || isQueuedForNextMatch) && (
        <div
          dir="rtl"
          role="status"
          data-testid="spectator-status-banner"
          className={`w-full max-w-[min(100%,calc(100vw-1rem),calc(58vh))] mx-auto mb-1.5 px-3 py-2.5 rounded-2xl glass-panel flex items-center justify-between gap-2.5 z-20 ${
            isQueuedForNextMatch
              ? 'border-purple-400/60 shadow-[0_6px_22px_rgba(139,92,246,0.28)]'
              : 'border-white/15'
          }`}
        >
          <div className="flex items-start gap-2.5 text-right min-w-0">
            <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/40 text-purple-200 flex items-center justify-center shrink-0 mt-0.5">
              <Users className="w-4 h-4" />
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-black text-white leading-tight">
                {isQueuedForNextMatch
                  ? 'تم الانضمام لقائمة الانتظار للمباراة القادمة'
                  : 'وضع المشاهد المباشر — لا يمكنك التحكم في اللعب'}
              </span>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px] font-bold tabular-nums">
                <span
                  data-testid="waiting-queue-count-badge"
                  className="px-2 py-0.5 rounded-lg bg-purple-500/20 border border-purple-400/40 text-purple-100"
                >
                  ⏳ في الانتظار: {queuedCount} {queuedCount === 1 ? 'لاعب' : 'لاعبين'}
                  {isQueuedForNextMatch && myQueuePosition ? ` · #${myQueuePosition}` : ''}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-slate-300">
                  👁️ {spectatorsCount}
                </span>
              </div>
            </div>
          </div>
          {onLeaveSpectator && (
            <button
              type="button"
              onClick={onLeaveSpectator}
              className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer shrink-0"
            >
              مغادرة
            </button>
          )}
        </div>
      )}

      {/* Compact Glass Status & Controls Bar */}
      <div className="w-full max-w-[min(100%,calc(100vw-1rem),calc(58vh))] mx-auto flex items-center justify-between px-1 mb-1 gap-2 z-20">
        <div className="flex items-center gap-1.5">
          <div
            data-testid="match-timer-badge"
            className={`px-2.5 py-1 rounded-xl glass-card text-[10px] sm:text-xs font-bold flex items-center gap-1.5 tabular-nums ${
              matchRemainingSec !== null && matchRemainingSec <= 60
                ? 'border-rose-400/60 text-rose-200 animate-pulse'
                : 'text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            <span className="font-mono text-purple-200 font-black">{formatMatchTimer(matchRemainingSec)}</span>
          </div>
          {queuedCount > 0 && !isSpectator && !isQueuedForNextMatch && (
            <div
              data-testid="active-players-queue-badge"
              className="px-2 py-1 rounded-xl glass-card border-purple-400/40 text-purple-200 text-[10px] font-bold flex items-center gap-1 tabular-nums"
              title="عدد اللاعبين في قائمة الانتظار للمباراة القادمة"
            >
              <span>⏳</span>
              <span>{queuedCount}</span>
            </div>
          )}
        </div>

        {/* Utility Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenDiceSkins && !isSpectator && (
            <button
              type="button"
              data-testid="in-game-dice-skins-btn"
              onClick={onOpenDiceSkins}
              className="px-2.5 py-1 rounded-xl glass-card hover:border-purple-400/50 text-slate-200 hover:text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
              title="تغيير شكل النرد"
            >
              <span>🎲</span>
              <span>النرد</span>
            </button>
          )}
          {onOpenBoardSkins && !isSpectator && (
            <button
              type="button"
              data-testid="in-game-board-skins-btn"
              onClick={onOpenBoardSkins}
              className="px-2.5 py-1 rounded-xl glass-card hover:border-purple-400/50 text-slate-200 hover:text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
              title="تغيير شكل الطاولة"
            >
              <span>♟️</span>
              <span>الطاولات</span>
            </button>
          )}
          {onOpenPawnSkins && !isSpectator && (
            <button
              type="button"
              data-testid="in-game-pawn-skins-btn"
              onClick={onOpenPawnSkins}
              className="px-2.5 py-1 rounded-xl glass-card hover:border-amber-400/50 text-slate-200 hover:text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
              title="تصاميم وأشكال البيادق"
            >
              <span>👑</span>
              <span>البيادق</span>
            </button>
          )}
          {onRotateBoard && (
            <button
              type="button"
              onClick={onRotateBoard}
              className="px-2.5 py-1 rounded-xl glass-card hover:border-purple-400/50 text-slate-200 hover:text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
              title="تدوير اللوحة"
            >
              <RotateCw className="w-3.5 h-3.5 text-purple-400" />
              <span className="tabular-nums">{manualRotationOffset > 0 ? `${manualRotationOffset}°` : 'تدوير'}</span>
            </button>
          )}
          {manualRotationOffset > 0 && onResetBoardRotation && (
            <button
              type="button"
              onClick={onResetBoardRotation}
              className="p-1.5 rounded-xl glass-card hover:border-purple-400/50 text-purple-200 flex items-center justify-center cursor-pointer active:scale-95 transition-all"
              title="إعادة ضبط اتجاه اللوحة (0°)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* CLEAR VISUAL TURN INDICATOR FOR OFFLINE PASS & PLAY */}
      {isOfflinePassPlay && effectiveGameState.status === 'PLAYING' && activeTurnOwner && (
        <div
          dir="rtl"
          role="status"
          aria-live="polite"
          data-testid="offline-turn-indicator"
          className="w-full max-w-[min(100%,calc(100vw-0.5rem),calc(62vh))] mx-auto px-3 py-1.5 mb-1.5 rounded-2xl bg-[#0B1434]/90 backdrop-blur-xl border border-purple-400/50 shadow-[0_0_20px_rgba(168,85,247,0.28)] flex items-center justify-between gap-2 z-20"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-3 h-3 rounded-full shrink-0 ring-2 ring-white/80 ${activeColorMeta.dotGlow}`}
              style={{ backgroundColor: activeColorMeta.hex }}
            />
            <span className="text-sm leading-none shrink-0" aria-hidden="true">
              {activeTurnOwner.avatar || '👑'}
            </span>
            <span className="text-xs sm:text-sm font-black text-white truncate">
              دور {activeTurnOwner.name}
              {effectiveGameState.gameModeType === '2v2_team' &&
              effectiveGameState.teamAssignments?.[activeColor]
                ? ` · فريق ${effectiveGameState.teamAssignments[activeColor]}`
                : ''}
            </span>
          </div>

          <span className="text-[11px] sm:text-xs font-black text-purple-200 shrink-0 tabular-nums">
            {activeTurnOwner.isBot
              ? 'العساس يلعب الآن...'
              : (effectiveGameState.pendingBonus || 0) > 0
              ? `مكافأة +${effectiveGameState.pendingBonus} · حرّك البيذق`
              : effectiveGameState.diceRoll === null
              ? 'ارمِ النرد 🎲'
              : legalMoves.length > 0
              ? `النتيجة ${effectiveGameState.diceRoll} · حرّك البيذق`
              : `النتيجة ${effectiveGameState.diceRoll}`}
          </span>
        </div>
      )}

      {/* TOP CYBERPUNK CONSOLES + FAR-RIGHT HOLO-BLUE 3D DICE SLOTS */}
      {isTwoPlayerMode ? (
        <div
          dir="ltr"
          className="w-full max-w-[min(100%,calc(100vw-0.5rem),calc(62vh))] mx-auto px-1 mb-1.5 flex items-center gap-2 z-20"
        >
          {renderCyberpunkConsole({
            name: twoPTopSide.info.name,
            avatar: twoPTopSide.info.avatar,
            gems: twoPTopSide.info.gems,
            finishedCount: twoPTopSide.finishedCount,
            totalTokens: totalPawnsPerPlayer,
            assignedColors: twoPTopSide.info.assignedColors,
            isTurn: twoPTopSide.isTurn,
            isLocal: twoPTopSide.isLocal,
            testId: 'player2-red-home-panel',
            targetPlayerId: twoPTopSide.info.playerId,
          })}

          {renderIndependent3DDiceSlot({
            variant: 'holo-blue',
            isTurnNow: twoPTopSide.isTurn,
            isLocalOwner: twoPTopSide.isLocal,
            skinObj: resolveDiceSkinForPlayer(twoPTopSide.info.equippedDiceSkinId, twoPTopSide.isTurn),
            testId: 'opponent-dice-button',
          })}
        </div>
      ) : (
        <div
          dir="ltr"
          data-testid="player2-red-home-panel"
          className="w-full max-w-[min(100%,calc(100vw-0.5rem),calc(64vh))] mx-auto px-0.5 mb-1.5 grid grid-cols-2 gap-1.5 sm:gap-2 z-20"
        >
          {([corners.topLeft, corners.topRight] as PlayerColor[]).map((cornerColor) => {
            const pMap: Record<PlayerColor, typeof pRed> = {
              red: pRed,
              yellow: pYellow,
              green: pGreen,
              blue: pBlue,
            };
            const pInfo = pMap[cornerColor];
            const styleMeta = COLOR_STYLES[cornerColor];
            const isOccupied = Boolean(pInfo.slot);
            const isCornerTurn = effectiveGameState.status === 'PLAYING' && activeColor === cornerColor;
            const isLocalCorner = isOfflinePassPlay ? !pInfo.isBot : myColors.includes(cornerColor);
            const finishedCount =
              effectiveGameState.pawns[cornerColor]?.filter((pos) => pos === styleMeta.goalCell).length || 0;

            if (!isOccupied && effectiveGameState.mode < 4) {
              return (
                <div
                  key={`top-empty-${cornerColor}`}
                  className="px-2.5 py-2 rounded-2xl glass-card flex items-center justify-center text-[10px] text-slate-400 font-semibold"
                >
                  مقعد فارغ ({styleMeta.emoji})
                </div>
              );
            }

            return (
              <div
                key={`top-corner-${cornerColor}`}
                data-testid={`player-corner-panel-${cornerColor}`}
                className="flex items-center gap-1.5 min-w-0"
              >
                {renderCyberpunkConsole({
                  name: pInfo.name,
                  avatar: pInfo.avatar,
                  gems: pInfo.gems,
                  finishedCount,
                  totalTokens: 4,
                  assignedColors: pInfo.assignedColors,
                  isTurn: isCornerTurn,
                  isLocal: isLocalCorner,
                  compact: true,
                  targetPlayerId: pInfo.playerId,
                })}

                {renderIndependent3DDiceSlot({
                  variant: 'holo-blue',
                  isTurnNow: isCornerTurn,
                  isLocalOwner: isLocalCorner,
                  skinObj: resolveDiceSkinForPlayer(pInfo.equippedDiceSkinId, isCornerTurn),
                  compact: true,
                  testId: `player-dice-${cornerColor}`,
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* CENTRAL TRADITIONAL PARCHISI BOARD — 100% ORIGINAL & UNTOUCHED */}
      <div className="w-full max-w-[min(100%,calc(100vw-1rem),calc(56vh))] mx-auto relative flex flex-col items-center z-10">
        <div className="w-full rounded-2xl p-1 sm:p-1.5 bg-[#0A1128]/70 backdrop-blur-md border border-white/12 shadow-[0_22px_60px_rgba(2,6,23,0.8),0_0_40px_rgba(139,92,246,0.14)] relative">
          <div className="w-full aspect-square relative rounded-xl overflow-hidden">
            <MoroccanBoard
              gameState={effectiveGameState}
              legalMoves={isSpectator ? [] : legalMoves}
              myColors={isSpectator ? [] : myColors}
              onSelectMove={onSelectPawnMove}
              activeReactions={activeReactions}
              rotationDegrees={currentBoardRotation}
              playerOrientationColor={myPrimaryColor}
              artworkRotation={0}
              themeMode={themeMode}
              animatingPawns={animatingPawns}
              pawnSize={pawnSize}
              isRollingDice={isRollingAnim}
              onRollDice={() => {
                if (isSpectator) return;
                if (
                  roomState &&
                  roomState.status === 'PLAYING' &&
                  isMyTurn &&
                  roomState.diceRoll === null &&
                  (roomState.pendingBonus || 0) === 0 &&
                  !isRollingAnim &&
                  !onBoardDice?.isRolling
                ) {
                  onRollDice();
                } else if (!roomState) {
                  onCreateTableFallback({ preventDefault: () => {} } as React.FormEvent);
                }
              }}
              lang={lang}
              onBoardDice={onBoardDice}
              diceOriginOffset={(() => {
                if (isTwoPlayerMode) {
                  if (twoPBottomSide.isTurn) {
                    return { x: 105, y: 135 };
                  }
                  return { x: 105, y: -135 };
                }
                if (activeColor === corners.bottomLeft) return { x: -95, y: 135 };
                if (activeColor === corners.bottomRight) return { x: 95, y: 135 };
                if (activeColor === corners.topLeft) return { x: -95, y: -135 };
                if (activeColor === corners.topRight) return { x: 95, y: -135 };
                return { x: 0, y: 135 };
              })()}
              boardDesign={boardDesign}
              pawnAssetsOverride={pawnAssetsOverride}
              activePawnSkin={activePawnSkin}
              activeDiceSkin={activeDiceSkin}
            />
          </div>
        </div>
      </div>

      {/* BOTTOM CYBERPUNK CONSOLES + FAR-RIGHT GILDED-GOLD 3D DICE SLOTS */}
      {isTwoPlayerMode ? (
        <div
          dir="ltr"
          className="w-full max-w-[min(100%,calc(100vw-0.5rem),calc(62vh))] mx-auto flex items-center gap-2 px-1 mt-2 mb-1.5 z-20"
        >
          {renderCyberpunkConsole({
            name: twoPBottomSide.info.name,
            avatar: twoPBottomSide.info.avatar,
            gems: twoPBottomSide.info.gems,
            finishedCount: twoPBottomSide.finishedCount,
            totalTokens: totalPawnsPerPlayer,
            assignedColors: twoPBottomSide.info.assignedColors,
            isTurn: twoPBottomSide.isTurn,
            isLocal: twoPBottomSide.isLocal,
            testId: 'player1-blue-home-panel',
            targetPlayerId: twoPBottomSide.info.playerId,
          })}

          {renderIndependent3DDiceSlot({
            variant: 'gilded-gold',
            isTurnNow: twoPBottomSide.isTurn,
            isLocalOwner: twoPBottomSide.isLocal,
            skinObj: resolveDiceSkinForPlayer(twoPBottomSide.info.equippedDiceSkinId, twoPBottomSide.isTurn),
            testId: 'centered-board-dice-button',
          })}
        </div>
      ) : (
        <div
          dir="ltr"
          data-testid="player1-blue-home-panel"
          className="w-full max-w-[min(100%,calc(100vw-0.5rem),calc(64vh))] mx-auto px-0.5 mt-2 mb-1.5 grid grid-cols-2 gap-1.5 sm:gap-2 z-20"
        >
          {([corners.bottomLeft, corners.bottomRight] as PlayerColor[]).map((cornerColor) => {
            const pMap: Record<PlayerColor, typeof pRed> = {
              red: pRed,
              yellow: pYellow,
              green: pGreen,
              blue: pBlue,
            };
            const pInfo = pMap[cornerColor];
            const styleMeta = COLOR_STYLES[cornerColor];
            const isOccupied = Boolean(pInfo.slot);
            const isCornerTurn = effectiveGameState.status === 'PLAYING' && activeColor === cornerColor;
            const isLocalCorner = isOfflinePassPlay ? !pInfo.isBot : myColors.includes(cornerColor);
            const finishedCount =
              effectiveGameState.pawns[cornerColor]?.filter((pos) => pos === styleMeta.goalCell).length || 0;
            const isBottomLeftOccupied = effectiveGameState.mode >= 4 || Boolean(pMap[corners.bottomLeft].slot);
            const isBottomRightOccupied = effectiveGameState.mode >= 4 || Boolean(pMap[corners.bottomRight].slot);
            const bottomLocalColor =
              myColors.includes(corners.bottomLeft) && isBottomLeftOccupied
                ? corners.bottomLeft
                : myColors.includes(corners.bottomRight) && isBottomRightOccupied
                ? corners.bottomRight
                : isBottomRightOccupied
                ? corners.bottomRight
                : corners.bottomLeft;

            if (!isOccupied && effectiveGameState.mode < 4) {
              return (
                <div
                  key={`bot-empty-${cornerColor}`}
                  className="px-2.5 py-2 rounded-2xl glass-card flex items-center justify-center text-[10px] text-slate-400 font-semibold"
                >
                  مقعد فارغ ({styleMeta.emoji})
                </div>
              );
            }

            return (
              <div
                key={`bot-corner-${cornerColor}`}
                data-testid={`player-corner-panel-${cornerColor}`}
                className="flex items-center gap-1.5 min-w-0"
              >
                {renderCyberpunkConsole({
                  name: pInfo.name,
                  avatar: pInfo.avatar,
                  gems: pInfo.gems,
                  finishedCount,
                  totalTokens: 4,
                  assignedColors: pInfo.assignedColors,
                  isTurn: isCornerTurn,
                  isLocal: isLocalCorner,
                  compact: true,
                  targetPlayerId: pInfo.playerId,
                })}

                {renderIndependent3DDiceSlot({
                  variant: 'gilded-gold',
                  isTurnNow: isCornerTurn,
                  isLocalOwner: isLocalCorner,
                  skinObj: resolveDiceSkinForPlayer(pInfo.equippedDiceSkinId, isCornerTurn),
                  compact: true,
                  testId:
                    cornerColor === bottomLocalColor
                      ? 'centered-board-dice-button'
                      : `player-dice-${cornerColor}`,
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* Clear Arabic Voice Permission / Connection Feedback */}
      {voiceController?.errorMessage && (
        <div
          dir="rtl"
          role="alert"
          className="w-full max-w-[min(100%,calc(100vw-1rem),calc(58vh))] mx-auto mb-1 px-3 py-2 rounded-2xl glass-panel border-rose-400/50 text-rose-200 text-[11px] font-bold flex items-center justify-between gap-2 z-20"
        >
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>{voiceController.errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={voiceController.retryConnection}
            className="py-1 px-2.5 rounded-lg bg-rose-500/25 border border-rose-400/60 text-rose-100 text-[10px] font-black shrink-0 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* SYMMETRICAL FROSTED GLASS BOTTOM DOCK: Voice on Left + [3D Smile Emoji 😊] + [دردشة Chat] nested on Right */}
      <div
        dir="ltr"
        className="w-full max-w-[min(100%,calc(100vw-1rem),calc(58vh))] mx-auto pb-1.5 px-1 flex items-center justify-between gap-2 z-30"
      >
        <div className="flex-1 min-w-0">
          {voiceController ? (
            <VoiceChatBar
              controller={voiceController}
              players={effectiveGameState.players}
              playerId={playerId}
              compact
            />
          ) : (
            <button
              type="button"
              onClick={onToggleVoice}
              className={`w-full h-11 px-3 rounded-2xl backdrop-blur-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 ${
                isVoiceActive
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 shadow-[0_0_18px_rgba(16,185,129,0.3)]'
                  : 'glass-card hover:border-purple-400/50 text-slate-100'
              }`}
            >
              <Mic
                className={`w-4 h-4 shrink-0 ${
                  isVoiceActive ? 'text-emerald-400 animate-pulse' : 'text-purple-400'
                }`}
              />
              <span className="truncate text-[11px]">
                {isVoiceActive ? 'متصل بالصوت' : 'تشغيل الميكرو'}
              </span>
            </button>
          )}
        </div>

        {/* Bottom Right UI Dock: Compact 3D Smile Button directly next to "دردشة" (Chat) */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl glass-panel border-purple-400/30 shrink-0">
          <EmojiReactionBar
            lang={lang}
            onSendReaction={onSendReaction}
            variant="dock3d"
            placement="top"
          />
          <button
            type="button"
            data-testid="dock-chat-button"
            onClick={onOpenChat}
            className="h-11 px-3.5 rounded-2xl glass-card hover:border-purple-400/60 text-slate-100 hover:text-purple-100 text-xs font-bold flex items-center gap-2 cursor-pointer transition-all active:scale-95 shrink-0"
          >
            <MessageSquare className="w-4 h-4 text-purple-400 shrink-0" />
            <span className="truncate text-[11px] font-bold">دردشة</span>
          </button>
        </div>
      </div>
    </div>
  );
};
