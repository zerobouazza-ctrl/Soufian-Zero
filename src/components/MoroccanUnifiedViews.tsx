import React, { useState } from 'react';
import { PawnPieceIcon } from './PawnPieceArtwork';
import type { PawnShapeStyle } from '../shared/appConfigTypes';
import {
  X,
  ArrowLeft,
  ChevronRight,
  Trophy,
  Crown,
  Users,
  Shield,
  Star,
  Flame,
  Volume2,
  VolumeX,
  Bell,
  Vibrate,
  Globe,
  HelpCircle,
  Info,
  LogOut,
  Play,
  RotateCcw,
  Check,
  Copy,
  Plus,
  Coins,
  Gem,
  MessageSquare,
  Mic,
  MicOff,
  Sparkles,
  Send,
  AlertTriangle,
  Gift,
  Calendar,
  Lock,
  Share2,
  Clock,
  Timer,
} from 'lucide-react';
import {
  GameModeType,
  GameRoomState,
  PlayerColor,
  COLOR_CONFIG,
  FinishingPlacement,
  MatchTimeScoreBreakdown,
  StakeSettlementSummary,
} from '../shared/parchisiEngine';
import { TableTierId, TABLE_TIERS, TableTierConfig } from '../shared/tableTiers';
import { soundFX } from '../utils/soundSynthesizer';
import { VoiceChatBar, RoomVoiceChatController } from './VoiceChatBar';
import { buildShareableGameUrl } from '../utils/shareLink';
import { BRAND_LOGO_EMBLEM, PWAInstallButton } from './StartupIntroFlow';
import { MoroccanStoreModal, StorePurchasePayload, StoreTabId } from './MoroccanStoreModal';

// -------------------------------------------------------------
// Shared Moroccan Ornaments & Headers
// -------------------------------------------------------------
export const MoroccanFrameCorner: React.FC<{ position: 'tl' | 'tr' | 'bl' | 'br' }> = ({ position }) => {
  const classes = {
    tl: 'top-1 left-1',
    tr: 'top-1 right-1 -scale-x-100',
    bl: 'bottom-1 left-1 -scale-y-100',
    br: 'bottom-1 right-1 -scale-100',
  }[position];

  return (
    <div className={`absolute ${classes} w-5 h-5 pointer-events-none opacity-80 z-20`}>
      <svg viewBox="0 0 24 24" fill="none" className="w-full h-full text-amber-400">
        <path d="M2 2 H14 C14 2 8 8 8 14 V20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="5" cy="5" r="2" fill="currentColor" />
      </svg>
    </div>
  );
};

export const MoroccanBackButton: React.FC<{ onClick: () => void; title?: string }> = ({ onClick, title = 'Retour' }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/8 hover:bg-purple-500/20 border border-white/15 hover:border-purple-400/50 text-purple-200 hover:text-white shadow-[0_4px_14px_rgba(3,7,22,0.5)] hover:scale-105 active:scale-95 transition-all cursor-pointer shrink-0 flex items-center justify-center"
    title={title}
  >
    <ArrowLeft className="w-4 h-4 rtl:rotate-180 stroke-[2.5]" />
  </button>
);

// =============================================================
// SCREEN 4: SALON DE JEU / ROOM LOBBY VIEW
// =============================================================
interface RoomLobbyViewProps {
  isOpen: boolean;
  roomCode: string;
  gameModeType: GameModeType;
  tableTier: TableTierId;
  players: Array<{
    playerId: string;
    name: string;
    avatar?: string;
    isHost?: boolean;
    isBot?: boolean;
    isReady?: boolean;
    connected?: boolean;
    assignedColors?: PlayerColor[];
  }>;
  myPlayerId: string;
  isHost: boolean;
  turnDurationSeconds?: number;
  onUpdateTurnDuration?: (durationSeconds: 15 | 30) => void;
  matchDurationSeconds?: number | null;
  onUpdateMatchTime?: (durationSeconds: number | null) => void;
  onConfirmMatchReady?: (isReady: boolean) => void;
  onPickColor?: (color: PlayerColor) => void;
  onStartMatch: () => void;
  onInviteFriends: () => void;
  onShareGame?: () => void;
  onOpenDiceSkins?: () => void;
  activeDiceSkinName?: string | null;
  onOpenBoardSkins?: () => void;
  activeBoardDesignName?: string | null;
  onOpenPawnSkins?: () => void;
  activePawnSkinName?: string | null;
  activePawnShapeStyle?: PawnShapeStyle;
  voiceController?: RoomVoiceChatController;
  onOpenChat: () => void;
  onClose: () => void;
  lang: 'darija' | 'msa' | 'fr';
}

const LOBBY_PAWN_OPTIONS: Array<{
  color: PlayerColor;
  image: string;
  labelFr: string;
  labelAr: string;
  borderClass: string;
  bgActiveClass: string;
  badgeClass: string;
}> = [
  {
    color: 'yellow',
    image: './assets/aistudio/pawn_yellow_tangier.png',
    labelFr: 'Jaune',
    labelAr: 'أصفر',
    borderClass: 'border-yellow-400',
    bgActiveClass: 'from-yellow-500/25 via-indigo-950/60 to-[#0B122C] ring-2 ring-yellow-400 shadow-[0_0_18px_rgba(250,204,21,0.4)]',
    badgeClass: 'bg-yellow-400 text-slate-950',
  },
  {
    color: 'red',
    image: './assets/aistudio/pawn_red_tangier.png',
    labelFr: 'Rouge',
    labelAr: 'أحمر',
    borderClass: 'border-red-500',
    bgActiveClass: 'from-red-500/25 via-indigo-950/60 to-[#0B122C] ring-2 ring-red-400 shadow-[0_0_18px_rgba(239,68,68,0.4)]',
    badgeClass: 'bg-red-500 text-white',
  },
  {
    color: 'green',
    image: './assets/aistudio/pawn_green_tangier.png',
    labelFr: 'Vert',
    labelAr: 'أخضر',
    borderClass: 'border-emerald-400',
    bgActiveClass: 'from-emerald-500/25 via-indigo-950/60 to-[#0B122C] ring-2 ring-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.4)]',
    badgeClass: 'bg-emerald-500 text-slate-950',
  },
  {
    color: 'blue',
    image: './assets/aistudio/pawn_blue_tangier.png',
    labelFr: 'Bleu',
    labelAr: 'أزرق',
    borderClass: 'border-blue-400',
    bgActiveClass: 'from-blue-500/25 via-indigo-950/60 to-[#0B122C] ring-2 ring-blue-400 shadow-[0_0_18px_rgba(59,130,246,0.4)]',
    badgeClass: 'bg-blue-500 text-white',
  },
];

export const RoomLobbyView: React.FC<RoomLobbyViewProps> = ({
  isOpen,
  roomCode,
  gameModeType,
  tableTier,
  players,
  myPlayerId,
  isHost,
  turnDurationSeconds = 30,
  onUpdateTurnDuration,
  onConfirmMatchReady,
  onPickColor,
  onStartMatch,
  onInviteFriends,
  onShareGame,
  onOpenDiceSkins,
  activeDiceSkinName,
  onOpenBoardSkins,
  activeBoardDesignName,
  onOpenPawnSkins,
  activePawnSkinName,
  activePawnShapeStyle = 'faceted_medallion',
  voiceController,
  onOpenChat,
  onClose,
  lang,
}) => {
  const [copied, setCopied] = useState(false);
  if (!isOpen) return null;

  const tier = TABLE_TIERS.find((t) => t.id === tableTier) || TABLE_TIERS[0];
  const maxSlots = gameModeType === '1v1_classic' ? 2 : 4;
  const slots = Array.from({ length: maxSlots }, (_, i) => players[i] || null);
  const myPlayer = players.find((p) => p.playerId === myPlayerId);
  const myColors = myPlayer?.assignedColors || [];
  const is1v1Lobby = gameModeType === '1v1_classic';
  const humanGuests = players.filter((p) => !p.isHost && !p.isBot);
  const allHumanGuestsReady =
    !is1v1Lobby || humanGuests.length === 0 || humanGuests.every((p) => Boolean(p.isReady));

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(roomCode);
    setCopied(true);
    soundFX.playSafeSquareChime();
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareRoomLink = () => {
    soundFX.playSafeSquareChime();
    if (onShareGame) {
      onShareGame();
      return;
    }
    const inviteUrl = buildShareableGameUrl(roomCode);
    navigator.clipboard?.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md glass-panel rounded-3xl overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top Header */}
        <div className="relative p-3.5 sm:p-4 border-b border-white/10 bg-[#080E24]/70 flex items-center justify-between">
          <MoroccanBackButton onClick={onClose} title="Retour" />

          <div className="text-center">
            <h3 className="text-base sm:text-lg font-black text-white font-display tracking-wide">
              {lang === 'fr' ? 'Salon de jeu' : 'صالون اللعبة'}
            </h3>
            <p className="text-[11px] font-bold text-purple-200/80">
              {gameModeType === '1v1_classic' ? '1 contre 1' : gameModeType === '2v2_team' ? '2 contre 2' : gameModeType === '3p_guard' ? '3+L3ASSAS' : '4 Joueurs'} • {tier.name}
            </p>
          </div>

          <div className="flex items-center justify-end shrink-0">
            <img
              src={BRAND_LOGO_EMBLEM}
              alt="PARCHISI CHAMALI — TANGIER"
              className="h-8 sm:h-9 w-auto max-w-[80px] object-contain shrink-0 drop-shadow-[0_2px_8px_rgba(30,58,138,0.5)]"
            />
          </div>
        </div>

        {/* Room Code Card */}
        <div className="p-4 sm:p-5 flex flex-col gap-3.5 overflow-y-auto">
          <div className="p-3 sm:p-3.5 rounded-2xl glass-card glass-active-purple flex flex-col items-center justify-center text-center relative">
            <span className="text-[10px] font-black text-purple-200/85 uppercase tracking-widest">
              {lang === 'fr' ? 'Code de la salle' : 'كود الغرفة'}
            </span>
            <div className="flex items-center gap-2.5 my-1">
              <span className="text-2xl sm:text-3xl font-mono font-black text-white tracking-[0.25em]">
                {roomCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="p-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black shadow hover:scale-105 active:scale-95 transition-all cursor-pointer"
                title="نسخ كود الغرفة"
              >
                {copied ? <Check className="w-4 h-4 stroke-[3]" /> : <Copy className="w-4 h-4 stroke-[2.5]" />}
              </button>
              <button
                type="button"
                onClick={handleShareRoomLink}
                className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-black text-xs flex items-center gap-1.5 shadow cursor-pointer active:scale-95 transition-all"
                title="شارك اللعبة ورابط الغرفة"
              >
                <Share2 className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>شارك اللعبة</span>
              </button>
            </div>
            <span className="text-[10px] text-purple-200/70 font-medium">
              {copied
                ? (lang === 'fr' ? 'Code copié avec succès !' : 'تم نسخ الكود بنجاح!')
                : (lang === 'fr' ? 'Partage ce code pour inviter des joueurs' : 'شارك كود أو رابط الغرفة لدعوة أصدقائك')}
            </span>
          </div>

          {/* Direct Voice Chat ("دخل للهضرة") inside the Room Lobby */}
          {voiceController && (
            <VoiceChatBar
              controller={voiceController}
              players={players as any}
              playerId={myPlayerId}
            />
          )}

          {/* Pawn Color Selection (4 Original Tangier Pawn Choices) */}
          <div className="p-3 rounded-2xl glass-card">
            <div className="flex items-center justify-between mb-2 px-0.5">
              <span className="text-xs font-black text-white font-display">
                {gameModeType === '1v1_classic'
                  ? lang === 'fr'
                    ? 'Équipe (4 Bleus + 4 Jaunes vs 4 Rouges + 4 Verts)'
                    : 'توزيع البيادق (4 أزرق + 4 أصفر ضد 4 أحمر + 4 أخضر)'
                  : lang === 'fr'
                  ? 'Choisissez votre couleur de pion'
                  : 'اختر لون البيدق الخاص بك'}
              </span>
              <span className="text-[10px] font-bold text-purple-200/90">
                {lang === 'fr' ? 'Départ: Bleu 🔵' : 'البداية دائماً: الأزرق 🔵'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {LOBBY_PAWN_OPTIONS.map((opt) => {
                const owner = players.find(
                  (pl) => !pl.isBot && pl.assignedColors?.includes(opt.color)
                );
                const isSelectedByMe = myColors.includes(opt.color);
                const isTakenByOther = Boolean(owner && owner.playerId !== myPlayerId);

                return (
                  <button
                    key={opt.color}
                    type="button"
                    disabled={isTakenByOther}
                    onClick={() => {
                      if (!isTakenByOther && onPickColor) {
                        soundFX.playSafeSquareChime();
                        onPickColor(opt.color);
                      }
                    }}
                    className={`relative p-2 rounded-xl border transition-all flex flex-col items-center justify-center gap-1 ${
                      isSelectedByMe
                        ? `bg-gradient-to-b ${opt.bgActiveClass} ${opt.borderClass} scale-[1.03] cursor-pointer`
                        : isTakenByOther
                        ? 'bg-[#060A1B]/70 border-white/10 opacity-50 cursor-not-allowed'
                        : 'bg-[#080E24]/70 hover:bg-purple-500/15 border-white/15 hover:border-purple-400/50 cursor-pointer active:scale-95'
                    }`}
                  >
                    <div className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center relative">
                      <PawnPieceIcon
                        color={opt.color}
                        shapeStyle={activePawnShapeStyle}
                        uid={`lobby_pick_${opt.color}`}
                        className="w-full h-full"
                      />
                      {isSelectedByMe && (
                        <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center border border-white shadow">
                          <Check className="w-2.5 h-2.5 stroke-[3.5]" />
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-black text-white">
                      {lang === 'fr' ? opt.labelFr : opt.labelAr}
                    </span>
                    <span
                      className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full truncate max-w-full ${
                        isSelectedByMe
                          ? opt.badgeClass
                          : isTakenByOther
                          ? 'bg-white/10 text-slate-300'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                      }`}
                    >
                      {isSelectedByMe
                        ? lang === 'fr'
                          ? 'Choisi'
                          : 'مختار'
                        : isTakenByOther
                        ? owner?.name || (lang === 'fr' ? 'Réservé' : 'محجوز')
                        : lang === 'fr'
                        ? 'Disponible'
                        : 'متاح'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pre-Game Individual Per-Turn Timer Selection (15s or 30s per turn) */}
          <div
            dir="rtl"
            data-testid="turn-timer-settings-section"
            className="p-3 rounded-2xl glass-card flex flex-col gap-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Timer className="w-4 h-4 text-purple-400 shrink-0" />
                <span className="text-xs sm:text-sm font-black text-white font-display">
                  وقت كل دور (مدة التفكير)
                </span>
              </div>
              <span
                data-testid="selected-turn-timer-badge"
                className="px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/50 text-purple-200 text-[11px] font-black"
              >
                {turnDurationSeconds === 15 ? '15 ثانية لكل دور ⚡' : '30 ثانية لكل دور ⏱️'}
              </span>
            </div>

            <p className="text-[10px] text-slate-300 leading-relaxed">
              الوقت المحدد ينطبق على كل حركة لكل لاعب في الغرفة، ويعود للعد التنازلي عند انتقال الدور للاعب التالي.
            </p>

            {isHost ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="turn-timer-option-15"
                  onClick={() => {
                    soundFX.playSafeSquareChime();
                    onUpdateTurnDuration?.(15);
                  }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-black transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    turnDurationSeconds === 15
                      ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white border-purple-300/70 shadow-[0_0_18px_rgba(139,92,246,0.5)] scale-[1.02]'
                      : 'bg-[#080E24]/70 hover:bg-purple-500/15 text-slate-200 border-white/15'
                  }`}
                >
                  <span className="text-sm font-black">15 ثانية لكل دور</span>
                  <span className={`text-[10px] ${turnDurationSeconds === 15 ? 'text-purple-100 font-bold' : 'text-slate-400 font-medium'}`}>
                    لعب سريع وحماسي ⚡
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="turn-timer-option-30"
                  onClick={() => {
                    soundFX.playSafeSquareChime();
                    onUpdateTurnDuration?.(30);
                  }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-black transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    turnDurationSeconds === 30 || (!turnDurationSeconds && turnDurationSeconds !== 15)
                      ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white border-purple-300/70 shadow-[0_0_18px_rgba(139,92,246,0.5)] scale-[1.02]'
                      : 'bg-[#080E24]/70 hover:bg-purple-500/15 text-slate-200 border-white/15'
                  }`}
                >
                  <span className="text-sm font-black">30 ثانية لكل دور</span>
                  <span className={`text-[10px] ${turnDurationSeconds !== 15 ? 'text-purple-100 font-bold' : 'text-slate-400 font-medium'}`}>
                    الوقت القياسي الأصيل ⏱️
                  </span>
                </button>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-[#060A1B]/70 border border-white/10 text-center">
                <span className="text-xs font-black text-purple-200 block">
                  مدة الدور المحددة من المضيف: {turnDurationSeconds === 15 ? '15 ثانية لكل دور ⚡' : '30 ثانية لكل دور ⏱️'}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  يطبق هذا الوقت على جميع اللاعبين والضيوف بالتساوي
                </span>
              </div>
            )}
          </div>

          {/* Players Section Header & List */}
          <div className="flex items-center justify-between px-1 pt-0.5">
            <span className="text-xs font-black text-purple-200 font-display tabular-nums">
              {lang === 'fr' ? `Joueurs (${players.length}/${maxSlots})` : `اللاعبون (${players.length}/${maxSlots})`}
            </span>
          </div>

          {/* Player Slots with Readiness Status */}
          <div className="flex flex-col gap-2.5">
            {slots.map((p, idx) => {
              if (p) {
                const isMe = p.playerId === myPlayerId;
                const playerReady = Boolean(p.isHost || p.isBot || p.isReady);
                const assignedPawnOptions = (p.assignedColors || [])
                  .map((c) => LOBBY_PAWN_OPTIONS.find((o) => o.color === c))
                  .filter(Boolean) as typeof LOBBY_PAWN_OPTIONS;
                return (
                  <div
                    key={p.playerId}
                    className="p-3 rounded-2xl glass-card flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative w-12 h-12 rounded-full border-2 border-purple-400/70 bg-[#060A1B] p-0.5 flex items-center justify-center overflow-hidden shadow">
                        {p.avatar?.startsWith('http') || p.avatar?.startsWith('data:') ? (
                          <img src={p.avatar} alt="Avatar" className="w-full h-full object-cover rounded-full" />
                        ) : (
                          <span className="text-xl">{p.avatar || '👑'}</span>
                        )}
                        {p.isHost && (
                          <span className="absolute -top-1 -right-1 text-xs">👑</span>
                        )}
                      </div>
                      <div className="flex flex-col text-left rtl:text-right">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-black text-white font-display">
                            {p.name}
                          </span>
                          {isMe && (
                            <span className="text-[9px] font-black text-emerald-400 bg-emerald-500/20 px-1.5 py-0.5 rounded border border-emerald-400/40">
                              {lang === 'fr' ? 'VOUS' : 'أنت'}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[11px] font-bold ${
                            playerReady ? 'text-emerald-400' : 'text-purple-200 animate-pulse'
                          }`}
                        >
                          {gameModeType === '1v1_classic' && assignedPawnOptions.length === 2
                            ? `8 بيادق: 4 ${assignedPawnOptions[0].labelAr} + 4 ${assignedPawnOptions[1].labelAr} • ${
                                playerReady ? 'موافق وجاهز ✓' : 'بانتظار الموافقة...'
                              }`
                            : playerReady
                            ? 'موافق وجاهز ✓'
                            : 'في انتظار الجاهزية...'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {assignedPawnOptions.map((pawnOption) => (
                        <div
                          key={pawnOption.color}
                          className="w-8 h-8 rounded-xl bg-[#060A1B]/80 border border-white/15 p-1 flex items-center justify-center shadow"
                          title={lang === 'fr' ? pawnOption.labelFr : pawnOption.labelAr}
                        >
                          <PawnPieceIcon
                            color={pawnOption.color}
                            shapeStyle={activePawnShapeStyle}
                            uid={`lobby_slot_${p.playerId}_${pawnOption.color}`}
                            className="w-full h-full"
                          />
                        </div>
                      ))}
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shadow border-2 ${
                          playerReady
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-purple-500/20 border-purple-400 text-purple-200'
                        }`}
                      >
                        {playerReady ? (
                          <Check className="w-4 h-4 stroke-[3]" />
                        ) : (
                          <Clock className="w-4 h-4" />
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={`empty-${idx}`}
                  className="p-3 rounded-2xl glass-card opacity-80 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full border border-white/15 bg-[#060A1B]/70 flex items-center justify-center text-slate-400 text-lg font-bold">
                      👤
                    </div>
                    <div className="flex flex-col text-left rtl:text-right">
                      <span className="text-sm font-bold text-slate-300 font-display">
                        {lang === 'fr' ? `Joueur ${idx + 1}` : `لاعب ${idx + 1}`}
                      </span>
                      <span className="text-[11px] text-slate-400 font-medium">
                        {lang === 'fr' ? 'En attente...' : 'في انتظار الانضمام...'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onInviteFriends}
                    className="py-1.5 px-3 rounded-xl bg-purple-500/20 hover:bg-purple-500/35 text-purple-200 border border-purple-400/40 text-xs font-black transition-colors cursor-pointer"
                  >
                    {lang === 'fr' ? '+ Inviter' : '+ دعوة'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Host Start Button or Guest Readiness Confirmation Button */}
          {isHost ? (
            <div className="flex flex-col gap-1.5 pt-0.5">
              {humanGuests.length > 0 && !allHumanGuestsReady && (
                <div className="px-3 py-2 rounded-xl bg-purple-500/15 border border-purple-400/40 text-purple-200 text-xs font-bold text-center">
                  في انتظار تأكيد جاهزية الضيف لبدء المباراة...
                </div>
              )}
              <button
                type="button"
                disabled={humanGuests.length > 0 && !allHumanGuestsReady}
                onClick={() => {
                  soundFX.playGoalFanfare();
                  onStartMatch();
                }}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black text-base sm:text-lg font-display tracking-wider shadow-[0_8px_28px_rgba(139,92,246,0.5)] transition-all transform hover:scale-[1.015] active:scale-95 cursor-pointer"
              >
                {humanGuests.length > 0 && !allHumanGuestsReady
                  ? 'بانتظار جاهزية الضيف...'
                  : lang === 'fr'
                  ? 'Commencer'
                  : 'ابدأ المباراة'}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2 pt-0.5">
              <button
                type="button"
                data-testid="guest-confirm-ready-button"
                onClick={() => {
                  soundFX.playSafeSquareChime();
                  onConfirmMatchReady?.(!myPlayer?.isReady);
                }}
                className={`w-full py-3.5 px-4 rounded-2xl font-black text-sm sm:text-base font-display text-center border transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  myPlayer?.isReady
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 shadow-[0_6px_20px_rgba(16,185,129,0.25)]'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-500 border-emerald-300/60 text-slate-950 shadow-[0_8px_25px_rgba(16,185,129,0.45)] animate-pulse'
                }`}
              >
                <Check className="w-5 h-5 stroke-[3]" />
                <span>
                  {myPlayer?.isReady
                    ? 'تم تأكيد الجاهزية ✓ — في انتظار المضيف'
                    : 'تأكيد الجاهزية لبدء المباراة'}
                </span>
              </button>
            </div>
          )}

          {/* Bottom Auxiliary Action Buttons (Inviter, Chat, Share, Dice Skins, Board Skins, Pawn Skins) */}
          <div
            className={`grid ${
              onOpenDiceSkins && onOpenBoardSkins && onOpenPawnSkins
                ? 'grid-cols-3 sm:grid-cols-6'
                : onOpenDiceSkins && onOpenBoardSkins
                ? 'grid-cols-5'
                : onOpenDiceSkins || onOpenBoardSkins || onOpenPawnSkins
                ? 'grid-cols-4'
                : 'grid-cols-3'
            } gap-1.5 sm:gap-2 mt-1`}
          >
            <button
              type="button"
              onClick={onInviteFriends}
              className="py-2.5 rounded-2xl glass-card hover:border-purple-400/50 text-slate-200 text-[11px] sm:text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-all active:scale-95"
            >
              <Users className="w-5 h-5 text-purple-400" />
              <span>{lang === 'fr' ? 'Inviter' : 'دعوة'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenChat}
              className="py-2.5 rounded-2xl glass-card hover:border-purple-400/50 text-slate-200 text-[11px] sm:text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-all active:scale-95"
            >
              <MessageSquare className="w-5 h-5 text-purple-400" />
              <span>{lang === 'fr' ? 'Chat' : 'دردشة'}</span>
            </button>
            <button
              type="button"
              onClick={handleShareRoomLink}
              className="py-2.5 rounded-2xl glass-card hover:border-purple-400/50 text-slate-200 text-[11px] sm:text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-all active:scale-95"
            >
              <Share2 className="w-5 h-5 text-purple-400" />
              <span>مشاركة</span>
            </button>
            {onOpenDiceSkins && (
              <button
                type="button"
                data-testid="room-lobby-dice-skins-btn"
                onClick={onOpenDiceSkins}
                className="py-2.5 rounded-2xl glass-card hover:border-purple-400/50 text-slate-200 text-[11px] sm:text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-all active:scale-95"
                title={activeDiceSkinName || 'تصاميم النرد'}
              >
                <span className="text-lg leading-none">🎲</span>
                <span className="truncate max-w-full px-1">النرد</span>
              </button>
            )}
            {onOpenBoardSkins && (
              <button
                type="button"
                data-testid="room-lobby-board-skins-btn"
                onClick={onOpenBoardSkins}
                className="py-2.5 rounded-2xl glass-card hover:border-purple-400/50 text-slate-200 text-[11px] sm:text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-all active:scale-95"
                title={activeBoardDesignName || 'تصاميم وأشكال الطاولات'}
              >
                <span className="text-lg leading-none">♟️</span>
                <span className="truncate max-w-full px-1">الطاولات</span>
              </button>
            )}
            {onOpenPawnSkins && (
              <button
                type="button"
                data-testid="room-lobby-pawn-skins-btn"
                onClick={onOpenPawnSkins}
                className="py-2.5 rounded-2xl glass-card hover:border-amber-400/50 text-slate-200 text-[11px] sm:text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-all active:scale-95"
                title={activePawnSkinName || 'تصاميم وأشكال البيادق'}
              >
                <span className="text-lg leading-none">👑</span>
                <span className="truncate max-w-full px-1">البيادق</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// =============================================================
// SCREEN 5: WAITING ROOM / VS SHOWDOWN VIEW
// Matches Image 5 reference: Kasbah night backdrop, 2/2 joueurs prêts,
// Soufiane vs Adil with large 3D glowing metallic golden "VS"
// =============================================================
interface WaitingRoomViewProps {
  isOpen: boolean;
  onClose: () => void;
  player1: { name: string; avatar?: string };
  player2: { name: string; avatar?: string };
  readyCount: number;
  totalPlayers: number;
  onProceedToGame: () => void;
  lang: 'darija' | 'msa' | 'fr';
}

export const WaitingRoomView: React.FC<WaitingRoomViewProps> = ({
  isOpen,
  onClose,
  player1,
  player2,
  readyCount,
  totalPlayers,
  onProceedToGame,
  lang,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/85 backdrop-blur-md animate-in fade-in duration-300">
      <div className="relative w-full max-w-md glass-panel glass-active-purple rounded-3xl overflow-hidden flex flex-col items-center p-6 text-center">
        {/* Ambient Midnight Blue + Electric Purple Glow */}
        <div className="absolute top-0 inset-x-0 h-40 bg-gradient-to-b from-purple-500/20 via-violet-600/5 to-transparent pointer-events-none" />

        {/* Top Status Pill */}
        <div className="relative z-10 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-lg mb-4">
          <Check className="w-4 h-4 stroke-[3] text-emerald-400" />
          <span>
            {lang === 'fr'
              ? `En attente des joueurs • ${readyCount}/${totalPlayers} joueurs prêts`
              : `في انتظار اللاعبين • ${readyCount}/${totalPlayers} جاهزون`}
          </span>
        </div>

        {/* Night Tanger Kasbah Cityscape Silhouette */}
        <div className="w-full h-24 my-2 relative overflow-hidden rounded-2xl border border-white/15 bg-[#060A1B] flex items-end justify-center">
          <div
            className="w-full h-full bg-cover bg-bottom opacity-70"
            style={{ backgroundImage: `url('./assets/aistudio/873505045_1805251497181576_6541731258936310799_n_93bc6ce9.webp')` }}
          />
        </div>

        {/* VS Showdown Center */}
        <div className="relative z-10 w-full flex items-center justify-around my-4">
          {/* Player 1 Left */}
          <div className="flex flex-col items-center gap-1.5">
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-purple-400 bg-[#060A1B] p-1 shadow-[0_0_28px_rgba(139,92,246,0.5)]">
              <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center text-3xl bg-[#0B122C]">
                {player1.avatar?.startsWith('http') || player1.avatar?.startsWith('data:') ? (
                  <img src={player1.avatar} alt="P1" className="w-full h-full object-cover" />
                ) : (
                  <span>{player1.avatar || '👑'}</span>
                )}
              </div>
            </div>
            <span className="text-sm sm:text-base font-black text-white font-display">{player1.name}</span>
            <span className="text-[10px] font-black text-emerald-400 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-400/50 flex items-center gap-1">
              <Check className="w-3 h-3 stroke-[3]" />
              <span>{lang === 'fr' ? 'Prêt' : 'جاهز'}</span>
            </span>
          </div>

          {/* Glowing Purple VS Badge */}
          <div className="relative flex flex-col items-center justify-center z-20">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-violet-600 via-purple-500 to-indigo-600 p-1 shadow-[0_0_30px_rgba(168,85,247,0.65)] flex items-center justify-center">
              <div className="w-full h-full rounded-full bg-[#060A1B] flex items-center justify-center">
                <span className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white via-purple-200 to-violet-400 italic tracking-tight font-display">
                  VS
                </span>
              </div>
            </div>
          </div>

          {/* Player 2 Right */}
          <div className="flex flex-col items-center gap-1.5">
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-purple-400 bg-[#060A1B] p-1 shadow-[0_0_28px_rgba(139,92,246,0.5)]">
              <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center text-3xl bg-[#0B122C]">
                {player2.avatar?.startsWith('http') || player2.avatar?.startsWith('data:') ? (
                  <img src={player2.avatar} alt="P2" className="w-full h-full object-cover" />
                ) : (
                  <span>{player2.avatar || '🎲'}</span>
                )}
              </div>
            </div>
            <span className="text-sm sm:text-base font-black text-white font-display">{player2.name}</span>
            <span className="text-[10px] font-black text-emerald-400 bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-400/50 flex items-center gap-1">
              <Check className="w-3 h-3 stroke-[3]" />
              <span>{lang === 'fr' ? 'Prêt' : 'جاهز'}</span>
            </span>
          </div>
        </div>

        {/* Bottom Status Prompt */}
        <div className="relative z-10 my-3 px-4 py-2 rounded-xl glass-card text-xs text-purple-200/90 font-medium">
          {lang === 'fr'
            ? 'Le jeu va commencer dès que tous les joueurs sont prêts.'
            : 'ستبدأ المباراة تلقائياً فور تأكيد جاهزية جميع اللاعبين.'}
        </div>

        {/* Enter Game Button */}
        <button
          type="button"
          onClick={() => {
            soundFX.playGoalFanfare();
            onProceedToGame();
          }}
          className="relative z-10 w-full max-w-xs py-3.5 px-6 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-sm font-display tracking-wider shadow-[0_8px_25px_rgba(139,92,246,0.5)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          {lang === 'fr' ? 'Entrer dans la partie' : 'الدخول إلى المباراة'}
        </button>

        <div className="relative z-10 flex items-center justify-center gap-2 mt-3">
          <img
            src={BRAND_LOGO_EMBLEM}
            alt="PARCHISI CHAMALI — TANGIER"
            className="h-7 w-auto object-contain shrink-0"
          />
          <span className="text-[10px] font-black tracking-widest text-purple-200/90 uppercase font-display">
            PARCHISI CHAMALI
          </span>
        </div>
      </div>
    </div>
  );
};

// =============================================================
// SCREEN 7: PAUSE MENU MODAL
// =============================================================
interface PauseMenuModalProps {
  isOpen: boolean;
  onResume: () => void;
  onQuit: () => void;
  onOpenSettings: () => void;
  onShareGame?: () => void;
  onReport: () => void;
  roomCode?: string | null;
  onOpenDiceSkins?: () => void;
  onOpenBoardSkins?: () => void;
  onOpenPawnSkins?: () => void;
  lang: 'darija' | 'msa' | 'fr';
}

export const PauseMenuModal: React.FC<PauseMenuModalProps> = ({
  isOpen,
  onResume,
  onQuit,
  onOpenSettings,
  onShareGame,
  onReport,
  roomCode,
  onOpenDiceSkins,
  onOpenBoardSkins,
  onOpenPawnSkins,
  lang,
}) => {
  const [copiedPauseCode, setCopiedPauseCode] = useState(false);

  if (!isOpen) return null;

  const handleCopyPauseCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    soundFX.playSafeSquareChime();
    setCopiedPauseCode(true);
    setTimeout(() => setCopiedPauseCode(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-xs sm:max-w-sm glass-panel rounded-3xl overflow-hidden p-6 flex flex-col items-center gap-3">
        <h3 className="text-xl font-black text-white font-display mb-1">
          {lang === 'fr' ? 'Pause' : 'إيقاف مؤقت'}
        </h3>

        {/* Invitation Code Visible Anytime During Active Match */}
        {roomCode && (
          <div
            dir="rtl"
            data-testid="pause-menu-room-code"
            className="w-full p-2.5 rounded-xl glass-card flex items-center justify-between gap-2"
          >
            <div className="flex flex-col text-right">
              <span className="text-[10px] font-bold text-purple-200/80">رمز دعوة الغرفة</span>
              <span className="font-mono font-black text-base tracking-[0.2em] text-white tabular-nums">
                {roomCode}
              </span>
            </div>
            <button
              type="button"
              data-testid="pause-copy-room-code-btn"
              onClick={handleCopyPauseCode}
              className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-xs flex items-center gap-1 cursor-pointer shrink-0 transition-all"
            >
              {copiedPauseCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedPauseCode ? 'تم النسخ' : 'نسخ'}</span>
            </button>
          </div>
        )}

        {/* 1. Reprendre */}
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-sm flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(139,92,246,0.45)] hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
        >
          <Play className="w-4 h-4 fill-white" />
          <span>{lang === 'fr' ? 'Reprendre' : 'متابعة اللعب'}</span>
        </button>

        {/* Share Game Link ("شارك اللعبة") */}
        {onShareGame && (
          <button
            type="button"
            onClick={() => {
              onResume();
              onShareGame();
            }}
            className="w-full py-3 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-black text-sm flex items-center justify-center gap-2 border border-emerald-400/40 shadow-md hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>شارك اللعبة</span>
          </button>
        )}

        {/* Custom Dice Skins */}
        {onOpenDiceSkins && (
          <button
            type="button"
            onClick={() => {
              onResume();
              onOpenDiceSkins();
            }}
            className="w-full py-3 px-4 rounded-xl glass-card hover:border-purple-400/50 text-slate-100 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <span>🎲</span>
            <span>تصاميم النرد</span>
          </button>
        )}

        {/* Custom Board Skins */}
        {onOpenBoardSkins && (
          <button
            type="button"
            onClick={() => {
              onResume();
              onOpenBoardSkins();
            }}
            className="w-full py-3 px-4 rounded-xl glass-card hover:border-purple-400/50 text-slate-100 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <span>♟️</span>
            <span>تصاميم وأشكال الطاولات</span>
          </button>
        )}

        {/* Custom Pawn Skins */}
        {onOpenPawnSkins && (
          <button
            type="button"
            onClick={() => {
              onResume();
              onOpenPawnSkins();
            }}
            className="w-full py-3 px-4 rounded-xl glass-card hover:border-amber-400/50 text-slate-100 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <span>👑</span>
            <span>تصاميم وأشكال البيادق</span>
          </button>
        )}

        {/* 2. Quitter la partie */}
        <button
          type="button"
          onClick={onQuit}
          className="w-full py-3 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-black text-sm flex items-center justify-center gap-2 border border-rose-400/40 shadow-md hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{lang === 'fr' ? 'Quitter la partie' : 'مغادرة المباراة'}</span>
        </button>

        {/* 3. Paramètres */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full py-3 px-4 rounded-xl glass-card hover:border-purple-400/50 text-slate-100 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all"
        >
          <Crown className="w-4 h-4 text-purple-400" />
          <span>{lang === 'fr' ? 'Paramètres' : 'إعدادات المباراة'}</span>
        </button>

        {/* 4. Signaler */}
        <button
          type="button"
          onClick={onReport}
          className="w-full py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-sm flex items-center justify-center gap-2 border border-white/10 cursor-pointer transition-colors"
        >
          <AlertTriangle className="w-4 h-4 text-purple-300" />
          <span>{lang === 'fr' ? 'Signaler' : 'إبلاغ عن مشكلة'}</span>
        </button>
      </div>
    </div>
  );
};

// =============================================================
// SCREEN 8: MATCH RESULT / VICTOIRE VIEW
// =============================================================
interface MatchResultViewProps {
  isOpen: boolean;
  winnerName: string;
  winnerAvatar?: string;
  placements: FinishingPlacement[];
  isDraw?: boolean;
  winReason?: 'goal' | 'time_expired' | 'time_expired_draw';
  matchTimeResultBreakdown?: MatchTimeScoreBreakdown[];
  stakeSettlement?: StakeSettlementSummary | null;
  myPlayerId?: string;
  onPlayAgain: () => void;
  onReturnHome: () => void;
  lang: 'darija' | 'msa' | 'fr';
}

export const MatchResultView: React.FC<MatchResultViewProps> = ({
  isOpen,
  winnerName,
  winnerAvatar,
  placements,
  isDraw = false,
  winReason,
  matchTimeResultBreakdown,
  stakeSettlement,
  myPlayerId,
  onPlayAgain,
  onReturnHome,
  lang,
}) => {
  if (!isOpen) return null;

  const myStakeDelta =
    stakeSettlement && myPlayerId
      ? stakeSettlement.deltasByPlayerId?.[myPlayerId]
      : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/85 backdrop-blur-md animate-in fade-in duration-300">
      <div className="relative w-full max-w-sm sm:max-w-md glass-panel glass-active-purple rounded-3xl overflow-hidden flex flex-col items-center p-6 text-center max-h-[92vh] overflow-y-auto">
        <div className="absolute top-0 inset-x-0 h-32 bg-gradient-to-b from-purple-500/20 via-violet-600/5 to-transparent pointer-events-none" />

        {/* Crown Header */}
        <div className="relative flex flex-col items-center">
          <Crown className="w-12 h-12 text-purple-300 fill-purple-400 animate-bounce" />
          <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-purple-200 to-violet-300 font-display mt-1">
            {isDraw
              ? 'تعادل عادل! 🤝'
              : lang === 'fr'
              ? 'Victoire !'
              : 'مبروك الفوز!'}
          </h2>
          <span className="text-xs text-purple-200/85 font-bold">
            {isDraw
              ? 'انتهى وقت اللعب بتعادل النقاط والتقدم'
              : winReason === 'time_expired'
              ? 'انتهى وقت اللعب — حسم الفوز بالنقاط والتقدم!'
              : lang === 'fr'
              ? 'Félicitations'
              : 'تهانينا الحارة للبطل!'}
          </span>
        </div>

        {/* Winner Avatar */}
        <div className="relative my-4">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-purple-400 bg-[#060A1B] p-1 shadow-[0_0_30px_rgba(139,92,246,0.55)] flex items-center justify-center overflow-hidden text-4xl">
            {isDraw ? (
              <span>🤝</span>
            ) : winnerAvatar?.startsWith('http') || winnerAvatar?.startsWith('data:') ? (
              <img src={winnerAvatar} alt="Winner" className="w-full h-full object-cover" />
            ) : (
              <span>{winnerAvatar || '👑'}</span>
            )}
          </div>
          <span className="text-sm font-black text-white mt-2 block font-display">
            {isDraw ? 'تعادل بين اللاعبين' : winnerName}
          </span>
        </div>

        {stakeSettlement && stakeSettlement.totalPot > 0 && (
          <div
            data-testid="match-result-stake-settlement"
            dir="rtl"
            className={`w-full mb-3 px-3.5 py-2.5 rounded-2xl border text-xs font-black flex items-center justify-between gap-2 ${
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
                ? `🪙 إرجاع رهان الطاولة (${stakeSettlement.stakePerPlayer.toLocaleString()} قطعة لكل لاعب)`
                : typeof myStakeDelta === 'number' && myStakeDelta > 0
                ? `🪙 ربح رهان الطاولة: +${myStakeDelta.toLocaleString()} قطعة صافية`
                : typeof myStakeDelta === 'number' && myStakeDelta < 0
                ? `🪙 خسارة رهان الطاولة: ${myStakeDelta.toLocaleString()} قطعة`
                : `🪙 إجمالي الجائزة: ${stakeSettlement.totalPot.toLocaleString()} قطعة`}
            </span>
            <span className="font-mono text-[11px]">
              {stakeSettlement.totalPot.toLocaleString()} 🪙
            </span>
          </div>
        )}

        {/* Time-Expiration Breakdown if applicable */}
        {matchTimeResultBreakdown && matchTimeResultBreakdown.length > 0 && (
          <div className="w-full flex flex-col gap-1.5 my-2 text-right" dir="rtl">
            <span className="text-[11px] font-black text-purple-200 px-1">
              تفاصيل نتيجة نهاية الوقت:
            </span>
            {matchTimeResultBreakdown.map((item, idx) => (
              <div
                key={item.playerId}
                className="p-2.5 rounded-xl glass-card flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-gradient-to-br from-violet-500 to-purple-600 text-white font-black flex items-center justify-center">
                    {isDraw ? '=' : idx + 1}
                  </span>
                  <span className="font-black text-white">{item.name}</span>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-bold text-purple-200">
                  <span>بيادق النهاية: {item.goalsCount}</span>
                  <span>نقاط القتل: +{item.capturePoints}</span>
                  <span>التقدم: {item.progressSteps}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Placements List */}
        {(!matchTimeResultBreakdown || matchTimeResultBreakdown.length === 0) && (
          <div className="w-full flex flex-col gap-2 my-3">
            {placements.length > 0 ? (
              placements.map((p, idx) => (
                <div
                  key={p.playerId || idx}
                  className="p-2.5 rounded-xl glass-card flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-6 h-6 rounded-md font-black text-xs flex items-center justify-center ${
                        idx === 0
                          ? 'bg-gradient-to-br from-violet-500 to-purple-600 text-white'
                          : idx === 1
                          ? 'bg-slate-200 text-slate-950'
                          : 'bg-indigo-500/40 text-indigo-100'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-xs font-bold text-white">{p.name}</span>
                  </div>
                  <span className="text-[11px] font-black text-purple-200">
                    {idx === 0 ? '🏆 1er' : idx === 1 ? '🥈 2e' : '🥉 3e'}
                  </span>
                </div>
              ))
            ) : (
              <div className="p-2.5 rounded-xl glass-card flex items-center justify-between">
                <span className="text-xs font-bold text-white">{winnerName}</span>
                <span className="text-xs font-black text-purple-200">
                  {isDraw ? '🤝 تعادل' : '🏆 1er'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Buttons */}
        <div className="w-full flex flex-col gap-2.5 mt-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-sm shadow-[0_6px_22px_rgba(139,92,246,0.45)] hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
          >
            {lang === 'fr' ? 'Rejouer' : 'إعادة اللعب'}
          </button>
          <button
            type="button"
            onClick={onReturnHome}
            className="w-full py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-bold text-sm border border-white/15 transition-colors cursor-pointer"
          >
            {lang === 'fr' ? 'Retour au menu' : 'العودة للقائمة الرئيسية'}
          </button>
        </div>
      </div>
    </div>
  );
};

// =============================================================
// SCREEN 9: MON PROFIL / PROFILE MODAL
// =============================================================
interface ProfileViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  playerAvatar: string;
  playerCoins: number;
  playerGems: number;
  playerLevel: number;
  playerXp: number;
  onSaveProfile: (name: string, avatar: string) => void;
  isFacebookConnected?: boolean;
  facebookProfile?: { name: string; avatar: string; email?: string; id?: string } | null;
  onLoginFacebook?: () => void;
  onLogoutFacebook?: () => void;
  lang: 'darija' | 'msa' | 'fr';
}

export const ProfileViewModal: React.FC<ProfileViewModalProps> = ({
  isOpen,
  onClose,
  playerName,
  playerAvatar,
  playerCoins,
  playerGems,
  playerLevel,
  playerXp,
  onSaveProfile,
  isFacebookConnected = false,
  facebookProfile,
  onLoginFacebook,
  onLogoutFacebook,
  lang,
}) => {
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(playerName);
  const [avatarInput, setAvatarInput] = useState(playerAvatar);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm sm:max-w-md glass-panel rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-white/10 bg-[#080E24]/70 flex items-center justify-between">
          <MoroccanBackButton onClick={onClose} />
          <h3 className="text-base sm:text-lg font-black text-white font-display">
            {lang === 'fr' ? 'Mon profil' : 'ملفي الشخصي'}
          </h3>
          <img
            src={BRAND_LOGO_EMBLEM}
            alt="PARCHISI CHAMALI — TANGIER"
            className="h-8 sm:h-9 w-auto max-w-[80px] object-contain shrink-0"
          />
        </div>

        {/* Content */}
        <div className="p-5 flex flex-col items-center gap-4 overflow-y-auto">
          {/* Avatar Crown Ring */}
          <div className="relative">
            <div className="w-24 h-24 rounded-full border-4 border-purple-400 bg-[#060A1B] p-1 shadow-[0_0_25px_rgba(139,92,246,0.45)] flex items-center justify-center overflow-hidden text-4xl">
              {avatarInput?.startsWith('http') || avatarInput?.startsWith('data:') ? (
                <img src={avatarInput} alt="Profile" className="w-full h-full object-cover rounded-full" />
              ) : (
                <span>{avatarInput || '👑'}</span>
              )}
            </div>
            <span className="absolute -top-2 left-1/2 -translate-x-1/2">
              <Crown className="w-6 h-6 text-purple-300 fill-purple-400" />
            </span>
          </div>

          {/* Name & Level */}
          <div className="text-center">
            <h4 className="text-lg font-black text-white font-display">{nameInput}</h4>
            <span className="text-xs font-bold text-purple-200">
              {lang === 'fr' ? `Niveau ${playerLevel}` : `المستوى ${playerLevel}`}
            </span>
            <div className="w-48 h-2 rounded-full bg-[#060A1B] border border-white/15 mt-1 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-600 to-purple-400"
                style={{ width: `${Math.min(100, (playerXp / 500) * 100)}%` }}
              />
            </div>
            <span className="text-[10px] text-slate-400">{playerXp}/500 XP</span>
          </div>

          {/* Stats Row */}
          <div className="w-full grid grid-cols-3 gap-2 py-3 px-2 rounded-2xl glass-card text-center">
            <div>
              <span className="text-base font-black text-emerald-400 block tabular-nums">48</span>
              <span className="text-[10px] text-slate-300 font-bold">{lang === 'fr' ? 'Victoires' : 'انتصارات'}</span>
            </div>
            <div>
              <span className="text-base font-black text-rose-400 block tabular-nums">12</span>
              <span className="text-[10px] text-slate-300 font-bold">{lang === 'fr' ? 'Défaites' : 'هزائم'}</span>
            </div>
            <div>
              <span className="text-base font-black text-purple-200 block tabular-nums">80%</span>
              <span className="text-[10px] text-slate-300 font-bold">{lang === 'fr' ? 'Taux de vic.' : 'نسبة الفوز'}</span>
            </div>
          </div>

          {/* 3 Resources Summary Cards */}
          <div className="w-full flex flex-col gap-2">
            <div className="p-3 rounded-2xl glass-card flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">🪙</span>
                <span className="text-xs font-bold text-slate-200">{lang === 'fr' ? 'Pièces' : 'قطع ذهبية'}</span>
              </div>
              <span className="font-mono font-black text-white text-sm">{playerCoins.toLocaleString()}</span>
            </div>

            <div className="p-3 rounded-2xl glass-card flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">💎</span>
                <span className="text-xs font-bold text-slate-200">{lang === 'fr' ? 'Diamants' : 'جواهر'}</span>
              </div>
              <span className="font-mono font-black text-cyan-300 text-sm">{playerGems.toLocaleString()}</span>
            </div>

            <div className="p-3 rounded-2xl glass-card flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">⭐</span>
                <span className="text-xs font-bold text-slate-200">{lang === 'fr' ? 'Étoiles' : 'نجوم'}</span>
              </div>
              <span className="font-mono font-black text-purple-200 text-sm">120</span>
            </div>
          </div>

          {/* Edit Form Toggle */}
          {editing ? (
            <div className="w-full flex flex-col gap-2 p-3 rounded-xl glass-card">
              <label className="text-[11px] font-bold text-purple-200">
                {lang === 'fr' ? 'Nom du joueur' : 'اسم اللاعب'}
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full py-1.5 px-3 rounded-lg bg-[#060A1B]/80 border border-white/15 focus:border-purple-400 focus:outline-none text-white text-xs"
              />
              <div className="flex items-center gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    onSaveProfile(nameInput, avatarInput);
                    setEditing(false);
                    soundFX.playSafeSquareChime();
                  }}
                  className="flex-1 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-xs cursor-pointer"
                >
                  {lang === 'fr' ? 'Enregistrer' : 'حفظ'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-xs cursor-pointer"
                >
                  {lang === 'fr' ? 'Annuler' : 'إلغاء'}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-xs shadow-[0_6px_20px_rgba(139,92,246,0.4)] hover:scale-[1.015] active:scale-95 transition-all cursor-pointer"
            >
              {lang === 'fr' ? 'Modifier le profil' : 'تعديل الملف الشخصي'}
            </button>
          )}

          {/* Facebook Connection Card */}
          <div className="w-full pt-2 border-t border-white/10 flex flex-col gap-2">
            {isFacebookConnected ? (
              <div className="w-full p-3 rounded-2xl bg-[#1877F2]/15 border border-[#1877F2]/50 flex items-center justify-between gap-3 shadow">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#1877F2] text-white font-black text-sm flex items-center justify-center shrink-0 shadow">
                    f
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-black text-white truncate">
                      {facebookProfile?.name || playerName}
                    </span>
                    <span className="text-[10px] text-emerald-400 font-bold">
                      {lang === 'fr' ? 'Compte lié à Facebook' : 'حسابك مربوط بـ فيسبوك ✓'}
                    </span>
                  </div>
                </div>
                {onLogoutFacebook && (
                  <button
                    type="button"
                    onClick={onLogoutFacebook}
                    className="text-[11px] text-rose-300 hover:text-white underline cursor-pointer shrink-0 font-bold"
                  >
                    {lang === 'fr' ? 'Dissocier' : 'إلغاء الربط'}
                  </button>
                )}
              </div>
            ) : onLoginFacebook ? (
              <button
                type="button"
                onClick={onLoginFacebook}
                className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#1877F2] to-[#166fe5] hover:brightness-110 text-white font-black text-xs flex items-center justify-center gap-2 transition-transform active:scale-98 cursor-pointer shadow-[0_4px_14px_rgba(24,119,242,0.4)] border border-blue-400/50"
              >
                <span className="w-5 h-5 rounded-full bg-white text-[#1877F2] text-xs font-black flex items-center justify-center shadow-sm">
                  f
                </span>
                <span>{lang === 'fr' ? 'Se connecter avec Facebook' : 'ربط الحساب بـ فيسبوك'}</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};

// =============================================================
// SCREEN 14: PARAMÈTRES / SETTINGS MODAL
// =============================================================
interface SettingsViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'darija' | 'msa' | 'fr';
  onToggleLang: () => void;
  onLogout: () => void;
  roomCode?: string | null;
  onShareGame?: () => void;
  onOpenDiceSkins?: () => void;
  onOpenBoardSkins?: () => void;
  onOpenPawnSkins?: () => void;
  onReplayIntro?: () => void;
  onOpenAdminDashboard?: () => void;
}

export const SettingsViewModal: React.FC<SettingsViewModalProps> = ({
  isOpen,
  onClose,
  lang,
  onToggleLang,
  onLogout,
  roomCode,
  onShareGame,
  onOpenDiceSkins,
  onOpenBoardSkins,
  onOpenPawnSkins,
  onReplayIntro,
  onOpenAdminDashboard,
}) => {
  const [sound, setSound] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [vibration, setVibration] = useState(true);
  const [copiedSettingsCode, setCopiedSettingsCode] = useState(false);

  if (!isOpen) return null;

  const handleCopySettingsCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    soundFX.playSafeSquareChime();
    setCopiedSettingsCode(true);
    setTimeout(() => setCopiedSettingsCode(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm sm:max-w-md glass-panel rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-white/10 bg-[#080E24]/70 flex items-center justify-between">
          <MoroccanBackButton onClick={onClose} />
          <h3 className="text-base sm:text-lg font-black text-white font-display">
            {lang === 'fr' ? 'Paramètres' : 'الإعدادات العامة'}
          </h3>
          <img
            src={BRAND_LOGO_EMBLEM}
            alt="PARCHISI CHAMALI — TANGIER"
            className="h-8 sm:h-9 w-auto max-w-[80px] object-contain shrink-0"
          />
        </div>

        {/* Toggles List */}
        <div className="p-5 flex flex-col gap-3 overflow-y-auto">
          {/* Active Room Invitation Code */}
          {roomCode && (
            <div
              dir="rtl"
              data-testid="general-settings-room-code"
              className="p-3 rounded-xl glass-card glass-active-purple flex items-center justify-between gap-2"
            >
              <div className="flex flex-col text-right">
                <span className="text-[11px] font-bold text-purple-200">رمز دعوة الغرفة</span>
                <span className="font-mono font-black text-lg tracking-[0.22em] text-white tabular-nums">
                  {roomCode}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopySettingsCode}
                  className="px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-purple-500 text-white font-black text-xs flex items-center gap-1 cursor-pointer"
                >
                  {copiedSettingsCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSettingsCode ? 'تم' : 'نسخ'}</span>
                </button>
                {onShareGame && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onShareGame();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white font-black text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>مشاركة</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Custom Dice Skins */}
          {onOpenDiceSkins && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDiceSkins();
              }}
              className="p-3 rounded-xl glass-card flex items-center justify-between cursor-pointer hover:border-purple-400/50 transition-colors"
            >
              <span className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-white">
                <span>🎲</span>
                <span>تصاميم النرد المخصصة</span>
              </span>
              <ChevronRight className="w-4 h-4 text-purple-300 rtl:rotate-180" />
            </button>
          )}

          {/* Custom Board Skins */}
          {onOpenBoardSkins && (
            <button
              type="button"
              data-testid="settings-open-board-skins-drawer-btn"
              onClick={() => {
                onClose();
                onOpenBoardSkins();
              }}
              className="p-3 rounded-xl glass-card flex items-center justify-between cursor-pointer hover:border-purple-400/50 transition-colors"
            >
              <span className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-white">
                <span>♟️</span>
                <span>تصاميم وأشكال الطاولات</span>
              </span>
              <ChevronRight className="w-4 h-4 text-purple-300 rtl:rotate-180" />
            </button>
          )}

          {/* Custom Pawn Skins */}
          {onOpenPawnSkins && (
            <button
              type="button"
              data-testid="settings-open-pawn-skins-drawer-btn"
              onClick={() => {
                onClose();
                onOpenPawnSkins();
              }}
              className="p-3 rounded-xl glass-card flex items-center justify-between cursor-pointer hover:border-amber-400/50 transition-colors"
            >
              <span className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-white">
                <span>👑</span>
                <span>تصاميم وأشكال البيادق</span>
              </span>
              <ChevronRight className="w-4 h-4 text-amber-300 rtl:rotate-180" />
            </button>
          )}

          {/* Replay Official PARCHISI CHAMALI Intro Video */}
          {onReplayIntro && (
            <button
              type="button"
              data-testid="replay-intro-button"
              onClick={() => onReplayIntro()}
              className="p-3 rounded-xl glass-card flex items-center justify-between cursor-pointer hover:border-purple-400/50 transition-colors"
            >
              <span className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-white">
                <Play className="w-4 h-4 text-purple-300 fill-purple-300" />
                <span>{lang === 'fr' ? 'Revoir l’intro' : 'إعادة عرض مقدمة اللعبة'}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-purple-300 rtl:rotate-180" />
            </button>
          )}

          {/* PWA App Install Button (Hidden if already installed) */}
          <PWAInstallButton lang={lang} />

          {/* Son */}
          <div className="p-3 rounded-xl glass-card flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Volume2 className="w-5 h-5 text-purple-400" />
              <span className="text-xs sm:text-sm font-bold text-white">
                {lang === 'fr' ? 'Son' : 'المؤثرات الصوتية'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSound(!sound)}
              className={`w-12 h-6 rounded-full transition-colors p-0.5 flex items-center ${
                sound ? 'bg-purple-500 justify-end shadow-[0_0_12px_rgba(168,85,247,0.45)]' : 'bg-white/15 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
            </button>
          </div>

          {/* Notifications */}
          <div className="p-3 rounded-xl glass-card flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Bell className="w-5 h-5 text-purple-400" />
              <span className="text-xs sm:text-sm font-bold text-white">
                {lang === 'fr' ? 'Notifications' : 'الإشعارات'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNotifications(!notifications)}
              className={`w-12 h-6 rounded-full transition-colors p-0.5 flex items-center ${
                notifications ? 'bg-purple-500 justify-end shadow-[0_0_12px_rgba(168,85,247,0.45)]' : 'bg-white/15 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
            </button>
          </div>

          {/* Vibration */}
          <div className="p-3 rounded-xl glass-card flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Vibrate className="w-5 h-5 text-purple-400" />
              <span className="text-xs sm:text-sm font-bold text-white">
                {lang === 'fr' ? 'Vibration' : 'الاهتزاز'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setVibration(!vibration)}
              className={`w-12 h-6 rounded-full transition-colors p-0.5 flex items-center ${
                vibration ? 'bg-purple-500 justify-end shadow-[0_0_12px_rgba(168,85,247,0.45)]' : 'bg-white/15 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
            </button>
          </div>

          {/* Langue */}
          <div
            onClick={onToggleLang}
            className="p-3 rounded-xl glass-card flex items-center justify-between cursor-pointer hover:border-purple-400/50 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Globe className="w-5 h-5 text-purple-400" />
              <span className="text-xs sm:text-sm font-bold text-white">
                {lang === 'fr' ? 'Langue' : 'اللغة'}
              </span>
            </div>
            <div className="flex items-center gap-1 text-purple-200 font-bold text-xs">
              <span>{lang === 'fr' ? 'Français' : lang === 'darija' ? 'الدارجة المغربية' : 'العربية الفصحى'}</span>
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </div>
          </div>

          {/* Legal / Support */}
          <a
            href="/terms"
            className="p-3 rounded-xl glass-card flex items-center justify-between text-xs text-slate-300 hover:text-white hover:border-purple-400/40 transition-colors"
          >
            <span className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-purple-300" />
              {lang === 'fr' ? 'Aide & Support' : 'المساعدة والدعم'}
            </span>
            <ChevronRight className="w-4 h-4 rtl:rotate-180" />
          </a>

          <a
            href="/privacy-policy"
            className="p-3 rounded-xl glass-card flex items-center justify-between text-xs text-slate-300 hover:text-white hover:border-purple-400/40 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Info className="w-4 h-4 text-purple-300" />
              {lang === 'fr' ? 'À propos' : 'حول اللعبة والخصوصية'}
            </span>
            <ChevronRight className="w-4 h-4 rtl:rotate-180" />
          </a>

          {onOpenAdminDashboard && (
            <button
              type="button"
              data-testid="open-owner-admin-btn"
              onClick={() => {
                onClose();
                onOpenAdminDashboard();
              }}
              className="p-3 rounded-xl glass-card flex items-center justify-between text-xs text-slate-200 hover:text-white hover:border-purple-400/50 cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-purple-300" />
                <span>لوحة تحكم المالك</span>
              </span>
              <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            </button>
          )}

          {/* Logout */}
          <button
            type="button"
            onClick={onLogout}
            className="w-full py-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-black text-xs flex items-center justify-center gap-2 border border-rose-400/40 shadow cursor-pointer mt-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>{lang === 'fr' ? 'Se déconnecter' : 'تسجيل الخروج'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// =============================================================
// SCREEN 10: BOUTIQUE / SHOP MODAL
// =============================================================
interface ShopViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerCoins: number;
  playerGems: number;
  initialTab?: StoreTabId;
  onClaimGems?: (amount: number) => void;
  onPurchase?: (payload: StorePurchasePayload) => Promise<{ success: boolean; message?: string }> | void;
  lang: 'darija' | 'msa' | 'fr';
}

export const ShopViewModal: React.FC<ShopViewModalProps> = ({
  isOpen,
  onClose,
  playerCoins,
  playerGems,
  initialTab = 'bundles',
  onClaimGems,
  onPurchase,
  lang,
}) => {
  return (
    <MoroccanStoreModal
      isOpen={isOpen}
      onClose={onClose}
      playerCoins={playerCoins}
      playerGems={playerGems}
      initialTab={initialTab}
      lang={lang}
      onPurchase={async (payload) => {
        if (onPurchase) {
          const result = await onPurchase(payload);
          return result ?? { success: true };
        }
        onClaimGems?.(payload.gems || payload.coins);
        return { success: true };
      }}
    />
  );
};

// =============================================================
// SCREEN 11: AMIS / FRIENDS MODAL
// =============================================================
interface FriendsViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInviteFriend: (friendName: string) => void;
  isFacebookConnected?: boolean;
  facebookProfile?: { name: string; avatar: string; email?: string; id?: string } | null;
  onLoginFacebook?: () => void;
  onLogoutFacebook?: () => void;
  roomCode?: string;
  lang: 'darija' | 'msa' | 'fr';
}

export const FriendsViewModal: React.FC<FriendsViewModalProps> = ({
  isOpen,
  onClose,
  onInviteFriend,
  isFacebookConnected = false,
  facebookProfile,
  onLoginFacebook,
  onLogoutFacebook,
  roomCode,
  lang,
}) => {
  const [tab, setTab] = useState<'online' | 'all'>('online');

  if (!isOpen) return null;

  const friends = [
    { name: 'Adil', status: 'En ligne', online: true, avatar: '👑' },
    { name: 'Yassine', status: 'En ligne', online: true, avatar: '⚡' },
    { name: 'Omar', status: 'En ligne', online: true, avatar: '🔥' },
    { name: 'Karim', status: 'En jeu', online: true, avatar: '🎲', inGame: true },
    { name: 'Amine', status: 'Hors ligne', online: false, avatar: '⭐' },
  ];

  const displayed = tab === 'online' ? friends.filter((f) => f.online) : friends;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm sm:max-w-md glass-panel rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-white/10 bg-[#080E24]/70 flex items-center justify-between">
          <MoroccanBackButton onClick={onClose} />
          <h3 className="text-base sm:text-lg font-black text-white font-display tracking-wide">
            {lang === 'fr' ? 'Amis' : 'قائمة الأصدقاء'}
          </h3>
          <div className="w-9 sm:w-10" />
        </div>

        {/* 2 Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-2 bg-[#060A1B]/70 border-b border-white/10">
          <button
            type="button"
            onClick={() => setTab('online')}
            className={`py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
              tab === 'online'
                ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow-[0_0_12px_rgba(139,92,246,0.45)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {lang === 'fr' ? 'En ligne (4)' : 'المتصلون الآن (4)'}
          </button>
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
              tab === 'all'
                ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow-[0_0_12px_rgba(139,92,246,0.45)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {lang === 'fr' ? 'Tous (24)' : 'الكل (24)'}
          </button>
        </div>

        {/* List */}
        <div className="p-4 flex flex-col gap-2.5 overflow-y-auto">
          {displayed.map((f) => (
            <div
              key={f.name}
              className="p-3 rounded-xl glass-card flex items-center justify-between hover:border-purple-400/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="relative w-10 h-10 rounded-full border border-purple-400/50 bg-[#060A1B] flex items-center justify-center text-lg shadow">
                  <span>{f.avatar}</span>
                  {f.online && (
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-[#060A1B]" />
                  )}
                </div>
                <div>
                  <span className="text-xs sm:text-sm font-extrabold text-white block">{f.name}</span>
                  <span
                    className={`text-[10px] font-bold ${
                      f.inGame ? 'text-purple-300' : f.online ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {f.status}
                  </span>
                </div>
              </div>

              {f.inGame ? (
                <button
                  type="button"
                  onClick={() => soundFX.playSafeSquareChime()}
                  className="py-1.5 px-3 rounded-lg glass-active-purple text-purple-200 hover:text-white font-black text-xs cursor-pointer transition-colors"
                >
                  {lang === 'fr' ? 'Regarder' : 'مشاهدة'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playSafeSquareChime();
                    onInviteFriend(f.name);
                  }}
                  className="py-1.5 px-3 rounded-lg bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-xs border border-purple-400/50 shadow cursor-pointer active:scale-95 transition-all"
                >
                  {lang === 'fr' ? 'Inviter' : 'دعوة'}
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Facebook Social Bar */}
        <div className="p-3 border-t border-white/10 bg-[#060A1B]/80 flex items-center justify-between gap-3">
          {isFacebookConnected ? (
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#1877F2] text-white text-xs font-black flex items-center justify-center">
                  f
                </span>
                <span className="text-xs font-bold text-white">
                  {facebookProfile?.name || 'Facebook'}
                </span>
              </div>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                  buildShareableGameUrl(roomCode)
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-3 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold text-xs flex items-center gap-1.5 shadow no-underline"
              >
                <span>{lang === 'fr' ? 'Partager' : 'دعوة عبر فيسبوك'}</span>
              </a>
            </div>
          ) : onLoginFacebook ? (
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2 text-xs text-slate-300 font-bold">
                <span className="w-6 h-6 rounded-full bg-[#1877F2] text-white text-xs font-black flex items-center justify-center">
                  f
                </span>
                <span>{lang === 'fr' ? 'Jouez avec vos amis Facebook' : 'العب مع أصدقائك في فيسبوك'}</span>
              </div>
              <button
                type="button"
                onClick={onLoginFacebook}
                className="py-1.5 px-3 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white font-black text-xs shadow active:scale-95 transition-transform cursor-pointer"
              >
                {lang === 'fr' ? 'Connexion' : 'ربط فيسبوك'}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

// =============================================================
// SCREEN 12: ÉVÉNEMENTS / EVENTS MODAL
// =============================================================
interface EventsViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClaimReward: (type: 'coins' | 'gems', amt: number) => void;
  lang: 'darija' | 'msa' | 'fr';
}

export const EventsViewModal: React.FC<EventsViewModalProps> = ({
  isOpen,
  onClose,
  onClaimReward,
  lang,
}) => {
  const [dailyClaimed, setDailyClaimed] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm sm:max-w-md glass-panel rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-white/10 bg-[#080E24]/70 flex items-center justify-between">
          <MoroccanBackButton onClick={onClose} />
          <h3 className="text-base sm:text-lg font-black text-white font-display tracking-wide">
            {lang === 'fr' ? 'Événements' : 'المهام والفعاليات'}
          </h3>
          <div className="w-9 sm:w-10" />
        </div>

        {/* Quests Container */}
        <div className="p-4 flex flex-col gap-3 overflow-y-auto">
          {/* Featured Weekly Tournament Banner */}
          <div className="p-3.5 rounded-2xl glass-active-purple flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-400/50 flex items-center justify-center text-purple-200 text-2xl">
              🏆
            </div>
            <div>
              <span className="text-sm font-black text-white block">
                {lang === 'fr' ? 'Tournoi Hebdomadaire' : 'البطولة الأسبوعية لطنجة'}
              </span>
              <span className="text-xs text-purple-200 font-bold">
                {lang === 'fr' ? 'Termine dans : 3d 5h' : 'ينتهي بعد: 3 أيام و 5 ساعات'}
              </span>
            </div>
          </div>

          {/* Quest 1: Mission quotidienne */}
          <div className="p-3 rounded-xl glass-card flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-white block">
                {lang === 'fr' ? 'Mission quotidienne' : 'المهمة اليومية'}
              </span>
              <span className="text-[10px] text-purple-300 font-bold">
                {lang === 'fr' ? 'Récompense : 500' : 'المكافأة: 500 قطعة ذهبية'}
              </span>
            </div>
            <span className="text-xs font-mono font-bold text-slate-400">0/3</span>
          </div>

          {/* Quest 2: Connexion quotidienne */}
          <div className="p-3 rounded-xl glass-card flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-white block">
                {lang === 'fr' ? 'Connexion quotidienne' : 'تسجيل الدخول اليومي'}
              </span>
              <span className="text-[10px] text-emerald-400 font-bold">
                {lang === 'fr' ? 'Récompense : 4 200' : 'المكافأة: 4,200 قطعة ذهبية'}
              </span>
            </div>
            {dailyClaimed ? (
              <span className="text-xs font-black text-emerald-400 flex items-center gap-1">
                <Check className="w-4 h-4" />
                {lang === 'fr' ? 'Récupéré' : 'تم الاستلام'}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundFX.playCoinReward();
                  setDailyClaimed(true);
                  onClaimReward('coins', 4200);
                }}
                className="py-1.5 px-3 rounded-lg bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-xs border border-purple-400/50 shadow cursor-pointer active:scale-95 transition-all"
              >
                {lang === 'fr' ? 'Réclamer' : 'استلام'}
              </button>
            )}
          </div>

          {/* Quest 3: Gagne 5 parties */}
          <div className="p-3 rounded-xl glass-card flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-white block">
                {lang === 'fr' ? 'Gagne 5 parties' : 'اربح 5 مباريات'}
              </span>
              <span className="text-[10px] text-purple-200 font-bold">
                {lang === 'fr' ? 'Récompense : 1 000 💎' : 'المكافأة: 1,000 جوهرة'}
              </span>
            </div>
            <span className="text-xs font-mono font-bold text-slate-400">2/5</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// =============================================================
// SCREEN 13: CLUBS MODAL
// =============================================================
interface ClubsViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'darija' | 'msa' | 'fr';
}

export const ClubsViewModal: React.FC<ClubsViewModalProps> = ({ isOpen, onClose, lang }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm sm:max-w-md glass-panel rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-white/10 bg-[#080E24]/70 flex items-center justify-between">
          <MoroccanBackButton onClick={onClose} />
          <h3 className="text-base sm:text-lg font-black text-white font-display tracking-wide">
            {lang === 'fr' ? 'Clubs' : 'أندية البرشي'}
          </h3>
          <div className="w-9 sm:w-10" />
        </div>

        {/* Content */}
        <div className="p-5 flex flex-col items-center gap-4 overflow-y-auto">
          {/* Club Shield Card */}
          <div className="w-full p-4 rounded-2xl glass-active-purple flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-purple-500/20 border border-purple-400/50 flex items-center justify-center text-3xl">
              🛡️
            </div>
            <div>
              <h4 className="text-base font-black text-white font-display">Tanjawi Power</h4>
              <span className="text-xs text-purple-200 font-bold">
                {lang === 'fr' ? 'Membres : 48/50' : 'الأعضاء: 48 / 50'}
              </span>
            </div>
          </div>

          {/* Quick Actions Grid */}
          <div className="w-full grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => soundFX.playSafeSquareChime()}
              className="py-2.5 rounded-xl glass-card hover:border-purple-400/50 text-purple-200 hover:text-white text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Chat</span>
            </button>
            <button
              type="button"
              onClick={() => soundFX.playSafeSquareChime()}
              className="py-2.5 rounded-xl glass-card hover:border-purple-400/50 text-purple-200 hover:text-white text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4" />
              <span>Membres</span>
            </button>
            <button
              type="button"
              onClick={() => soundFX.playSafeSquareChime()}
              className="py-2.5 rounded-xl glass-card hover:border-purple-400/50 text-purple-200 hover:text-white text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <Trophy className="w-4 h-4" />
              <span>Rank</span>
            </button>
            <button
              type="button"
              onClick={() => soundFX.playSafeSquareChime()}
              className="py-2.5 rounded-xl glass-card hover:border-purple-400/50 text-purple-200 hover:text-white text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <Crown className="w-4 h-4" />
              <span>Infos</span>
            </button>
          </div>

          {/* Join Club Button */}
          <button
            type="button"
            onClick={() => {
              soundFX.playGoalFanfare();
              onClose();
            }}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white font-black text-sm border border-purple-400/50 shadow-[0_0_20px_rgba(139,92,246,0.4)] cursor-pointer active:scale-95 transition-all mt-3"
          >
            {lang === 'fr' ? 'Rejoindre un club' : 'الانضمام إلى النادي'}
          </button>
        </div>
      </div>
    </div>
  );
};

// =============================================================
// SCREEN 15: CHAT & VOICE CHAT MODAL
// =============================================================
interface ChatAndVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  messages: Array<{ id: string; senderName: string; text: string; time?: string }>;
  onSendMessage: (text: string) => void;
  isVoiceActive: boolean;
  onToggleVoice: () => void;
  voiceController?: RoomVoiceChatController;
  players?: any[];
  myPlayerId?: string;
  lang: 'darija' | 'msa' | 'fr';
}

export const ChatAndVoiceModal: React.FC<ChatAndVoiceModalProps> = ({
  isOpen,
  onClose,
  messages,
  onSendMessage,
  isVoiceActive,
  onToggleVoice,
  voiceController,
  players = [],
  myPlayerId = '',
  lang,
}) => {
  const [inputText, setInputText] = useState('');

  if (!isOpen) return null;

  const quickChips = [
    lang === 'fr' ? 'Bonne chance !' : 'حظ سعيد للجميع!',
    lang === 'fr' ? 'On y va !' : 'يالله دير نوبتك!',
    lang === 'fr' ? 'Le 6 va tomber !' : 'الستة غاتطيح دابا!',
  ];

  const emojis = ['😂', '😎', '😡', '🔥', '👑', '🎯', '🎲', '👏'];

  const handleSend = () => {
    if (!inputText.trim()) return;
    onSendMessage(inputText.trim());
    setInputText('');
    soundFX.playSafeSquareChime();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm sm:max-w-md glass-panel rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-white/10 bg-[#080E24]/70 flex items-center justify-between">
          <MoroccanBackButton onClick={onClose} />
          <h3 className="text-base sm:text-lg font-black text-white font-display tracking-wide">
            {lang === 'fr' ? 'Chat de la partie' : 'دردشة المباراة والهضرة'}
          </h3>
          <div className="w-9 sm:w-10" />
        </div>

        {/* Messages Feed */}
        <div className="p-4 flex-1 overflow-y-auto flex flex-col gap-2.5 min-h-[180px] max-h-[260px]">
          {messages.length > 0 ? (
            messages.map((m) => (
              <div
                key={m.id}
                className="p-2.5 rounded-xl glass-card flex flex-col gap-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-purple-300">{m.senderName}</span>
                  {m.time && <span className="text-[9px] text-slate-400">{m.time}</span>}
                </div>
                <span className="text-xs text-white">{m.text}</span>
              </div>
            ))
          ) : (
            <div className="text-center text-xs text-slate-400 my-auto">
              {lang === 'fr' ? 'Pas encore de messages. Écris le premier !' : 'لا توجد رسائل بعد. ابدأ الدردشة مع اللاعبين!'}
            </div>
          )}
        </div>

        {/* Quick Chips & Emojis */}
        <div className="px-4 py-2.5 border-t border-white/10 flex flex-col gap-2 bg-[#060A1B]/70">
          {/* Quick chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  onSendMessage(chip);
                  soundFX.playSafeSquareChime();
                }}
                className="py-1 px-2.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200 text-[10px] font-bold shrink-0 cursor-pointer transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Emojis bar */}
          <div className="flex items-center justify-between gap-1">
            {emojis.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  onSendMessage(em);
                  soundFX.playSafeSquareChime();
                }}
                className="w-7 h-7 rounded-lg hover:bg-purple-500/20 text-base flex items-center justify-center cursor-pointer transition-transform hover:scale-125"
              >
                {em}
              </button>
            ))}
          </div>

          {/* Text Input Row */}
          <div className="flex items-center gap-2 mt-1">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder={lang === 'fr' ? 'Écrire un message...' : 'اكتب رسالة...'}
              className="flex-1 py-2 px-3 rounded-xl bg-[#060A1B]/80 border border-white/15 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-purple-400 transition-colors"
            />
            <button
              type="button"
              onClick={handleSend}
              className="w-9 h-9 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 hover:from-violet-500 hover:to-purple-400 text-white border border-purple-400/50 flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-all"
            >
              <Send className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        {/* Bottom Direct Voice Chat Bar */}
        <div className="p-3 border-t border-white/10 bg-[#080E24]/80 flex items-center justify-center">
          {voiceController ? (
            <VoiceChatBar
              controller={voiceController}
              players={players}
              playerId={myPlayerId}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                soundFX.playSafeSquareChime();
                onToggleVoice();
              }}
              className={`w-full py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 border font-black text-xs transition-all cursor-pointer ${
                isVoiceActive
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white border-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.5)] animate-pulse'
                  : 'bg-gradient-to-r from-violet-600 to-purple-500 text-white border-purple-400/50 shadow-[0_0_15px_rgba(139,92,246,0.35)]'
              }`}
            >
              {isVoiceActive ? <Mic className="w-4 h-4 animate-bounce" /> : <Mic className="w-4 h-4" />}
              <span>{isVoiceActive ? 'متصل بالصوت المباشر' : 'دخل للهضرة'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
