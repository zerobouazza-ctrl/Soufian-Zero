import 'dotenv/config';
import express from 'express';
import { createServer as createHttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { io as createClientSocket } from 'socket.io-client';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import type {
  GameRoomState,
  PlayerColor,
  MoroccanRulesConfig,
  GameModeType,
  PlayerSlot,
} from './src/shared/parchisiEngine.ts';
import {
  PLAYER_ORDER,
  COLOR_CONFIG,
  ONE_VS_ONE_TEAM_1_COLORS,
  ONE_VS_ONE_TEAM_2_COLORS,
  createInitialGameState,
  getAllocatedColorsForTwoPlayers,
  getCurrentActiveColor,
  getOwnerOfColor,
  isOneVsOneEightPawnMode,
  isColorControlledByActivePlayer,
  executeDiceRoll,
  executePawnMove,
  getValidMovesForCurrentState,
  doesCaptureColorEarnExtraTurn,
  getPawnStepProgress,
  advanceTurnToNextColor,
  getStartingTurnIndexForMatch,
  resolveMatchByTimeLimit,
  isMatchTimerAllowedForMode,
} from './src/shared/parchisiEngine.ts';
import {
  TABLE_TIERS,
  getTierConfig,
  type TableTierId,
  type GameVariant,
} from './src/shared/tableTiers.ts';
import { generateRoomTurnCredentials } from './src/shared/turnCredentialsService.ts';
import { AppConfigStore } from './src/shared/appConfigStore.ts';
import type { AppDynamicConfig } from './src/shared/appConfigTypes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '.data');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

export const appConfigStore = new AppConfigStore(DATA_DIR);

const FB_APP_ID = process.env.FACEBOOK_APP_ID || process.env.CLIENT_ID || '';
const FB_APP_SECRET = process.env.FACEBOOK_APP_SECRET || process.env.CLIENT_SECRET || '';

export interface UserProfile {
  id: string; // Internal player ID
  facebookId?: string;
  name: string;
  email?: string;
  avatar: string;
  isFacebookAuth: boolean;
  createdAt: number;
  lastLogin: number;
  coins: number;
  gems: number;
  level: number;
  xp: number;
  unlockedDiceSkins: string[];
  equippedDiceSkinId: string;
  tempDiceSkinId?: string | null;
  unlockedBoardDesigns?: string[];
  equippedBoardDesignId?: string;
  unlockedPawnSkins?: string[];
  equippedPawnSkinId?: string;
  diceAdProgress?: Record<string, number>;
  boardAdProgress?: Record<string, number>;
  pawnAdProgress?: Record<string, number>;
  diceChallengeStats?: {
    dailyDate: string;
    dailyPlayed: number;
    dailyWon: number;
    weeklyKey: string;
    weeklyPlayed: number;
    weeklyWon: number;
  };
  isBanned?: boolean;
  banReason?: string;
  bannedAt?: number;
}

export interface CoinStakeTransaction {
  transactionId: string;
  playerId: string;
  tierId: string;
  entryCoins: number;
  entryGems?: number;
  roomCode: string;
  mode: 2 | 3 | 4;
  timestamp: number;
  status: 'pending' | 'completed' | 'rolled_back' | 'failed';
}

const processedTransactions = new Map<string, CoinStakeTransaction>();

export interface OnlinePlayerInfo {
  playerId: string;
  socketId: string;
  name: string;
  avatar: string;
  facebookId?: string;
  isFacebookAuth: boolean;
  currentRoomCode?: string;
  status: 'online' | 'in_room' | 'in_game';
  lastSeen: number;
}

export interface PendingInvite {
  inviteId: string;
  fromPlayerId: string;
  fromPlayerName: string;
  fromPlayerAvatar: string;
  toPlayerId: string;
  roomCode: string;
  mode: number;
  timestamp: number;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
}

export interface DeletionRecord {
  code: string;
  facebookId?: string;
  playerId?: string;
  status: 'completed';
  deletedAt: number;
}

const userProfiles = new Map<string, UserProfile>();
const onlinePlayers = new Map<string, OnlinePlayerInfo>();
const pendingInvites = new Map<string, PendingInvite>();
const deletionRequests = new Map<string, DeletionRecord>();
const DELETIONS_FILE = path.join(DATA_DIR, 'deletions.json');

function loadPersistedDeletions() {
  try {
    if (fs.existsSync(DELETIONS_FILE)) {
      const raw = fs.readFileSync(DELETIONS_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, DeletionRecord>;
      Object.entries(parsed).forEach(([code, record]) => {
        deletionRequests.set(code, record);
      });
    }
  } catch (err) {
    console.warn('Could not load persisted deletions:', err);
  }
}

function savePersistedDeletions() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj: Record<string, DeletionRecord> = {};
    deletionRequests.forEach((rec, code) => {
      obj[code] = rec;
    });
    fs.writeFileSync(DELETIONS_FILE, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not persist deletions:', err);
  }
}

function normalizeUserDiceOwnership(profile: UserProfile): void {
  const defaultSkin = appConfigStore.getDefaultDiceSkinId();
  if (typeof profile.coins !== 'number' || Number.isNaN(profile.coins) || profile.coins < 0) {
    profile.coins = Math.max(0, Number(profile.coins) || 5200);
  }
  if (typeof profile.gems !== 'number' || Number.isNaN(profile.gems) || profile.gems < 0) {
    profile.gems = Math.max(0, Number(profile.gems) || 25000);
  }
  if (typeof profile.level !== 'number') profile.level = 15;
  if (typeof profile.xp !== 'number') profile.xp = 24;
  const rawSkins = Array.isArray(profile.unlockedDiceSkins) ? profile.unlockedDiceSkins : [];
  const merged = Array.from(new Set([defaultSkin, ...rawSkins.filter((s) => typeof s === 'string' && s.trim().length > 0)]));
  profile.unlockedDiceSkins = merged;
  if (!profile.equippedDiceSkinId || !merged.includes(profile.equippedDiceSkinId)) {
    profile.equippedDiceSkinId = defaultSkin;
  }
  normalizeUserDiceProgress(profile);
}

function getCurrentDayKey(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentWeekKey(now = new Date()): string {
  const tmp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function normalizeUserDiceProgress(profile: UserProfile) {
  const defaultBoard = appConfigStore.getDefaultBoardDesignId();
  const rawBoards = Array.isArray(profile.unlockedBoardDesigns) ? profile.unlockedBoardDesigns : [];
  const mergedBoards = Array.from(
    new Set([defaultBoard, ...rawBoards.filter((b) => typeof b === 'string' && b.trim().length > 0 && b !== 'tangier_walnut_wood')])
  );
  profile.unlockedBoardDesigns = mergedBoards;
  if (
    !profile.equippedBoardDesignId ||
    profile.equippedBoardDesignId === 'tangier_walnut_wood' ||
    !mergedBoards.includes(profile.equippedBoardDesignId)
  ) {
    profile.equippedBoardDesignId = defaultBoard;
  }
  if (!profile.diceAdProgress || typeof profile.diceAdProgress !== 'object') {
    profile.diceAdProgress = {};
  }
  if (!profile.boardAdProgress || typeof profile.boardAdProgress !== 'object') {
    profile.boardAdProgress = {};
  }
  const defaultPawn = appConfigStore.getDefaultPawnSkinId();
  const rawPawns = Array.isArray(profile.unlockedPawnSkins) ? profile.unlockedPawnSkins : [];
  const mergedPawns = Array.from(
    new Set([defaultPawn, ...rawPawns.filter((p) => typeof p === 'string' && p.trim().length > 0)])
  );
  profile.unlockedPawnSkins = mergedPawns;
  if (!profile.equippedPawnSkinId || !mergedPawns.includes(profile.equippedPawnSkinId)) {
    profile.equippedPawnSkinId = defaultPawn;
  }
  if (!profile.pawnAdProgress || typeof profile.pawnAdProgress !== 'object') {
    profile.pawnAdProgress = {};
  }
  const dayKey = getCurrentDayKey();
  const weekKey = getCurrentWeekKey();
  const prev = profile.diceChallengeStats;
  profile.diceChallengeStats = {
    dailyDate: dayKey,
    dailyPlayed: prev && prev.dailyDate === dayKey ? Math.max(0, Math.floor(Number(prev.dailyPlayed) || 0)) : 0,
    dailyWon: prev && prev.dailyDate === dayKey ? Math.max(0, Math.floor(Number(prev.dailyWon) || 0)) : 0,
    weeklyKey: weekKey,
    weeklyPlayed: prev && prev.weeklyKey === weekKey ? Math.max(0, Math.floor(Number(prev.weeklyPlayed) || 0)) : 0,
    weeklyWon: prev && prev.weeklyKey === weekKey ? Math.max(0, Math.floor(Number(prev.weeklyWon) || 0)) : 0,
  };
}

function loadPersistedUsers() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(USERS_FILE)) {
      const raw = fs.readFileSync(USERS_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, UserProfile>;
      Object.entries(parsed).forEach(([id, profile]) => {
        normalizeUserDiceOwnership(profile);
        userProfiles.set(id, profile);
      });
    }
  } catch (err) {
    console.warn('Could not load persisted users:', err);
  }
}

export function getEffectiveTierConfig(tierId: TableTierId | string) {
  const base = getTierConfig(tierId);
  const override = appConfigStore.getPublicConfig().economy?.tierOverrides?.[base.id];
  if (!override) return base;
  return {
    ...base,
    entryCoins: Math.max(0, Math.floor(Number(override.entryCoins ?? base.entryCoins))),
    winPrizeCoins: Math.max(0, Math.floor(Number(override.winPrizeCoins ?? base.winPrizeCoins))),
    starReward: Math.max(0, Math.floor(Number(override.starReward ?? base.starReward))),
  };
}

export function getOrCreateUserProfile(
  playerId: string,
  name?: string,
  avatar?: string,
  isFacebook = false,
  facebookId?: string
): UserProfile {
  const defaultSkin = appConfigStore.getDefaultDiceSkinId();
  const eco = appConfigStore.getPublicConfig().economy;
  let existing = userProfiles.get(playerId);
  if (!existing) {
    existing = {
      id: playerId,
      facebookId,
      name: name?.trim() || 'سفيان الزيرو',
      avatar: avatar || '👑',
      isFacebookAuth: isFacebook,
      createdAt: Date.now(),
      lastLogin: Date.now(),
      coins: typeof eco?.welcomeCoins === 'number' ? Math.max(0, eco.welcomeCoins) : 5200,
      gems: typeof eco?.welcomeGems === 'number' ? Math.max(0, eco.welcomeGems) : 25000,
      level: 15,
      xp: 24,
      unlockedDiceSkins: [defaultSkin],
      equippedDiceSkinId: defaultSkin,
      tempDiceSkinId: null,
    };
    userProfiles.set(playerId, existing);
    savePersistedUsers();
  } else {
    normalizeUserDiceOwnership(existing);
    if (name?.trim() && (!existing.name || existing.name === 'لاعب بارشيسي')) {
      existing.name = name.trim();
    }
    if (avatar && !existing.avatar) {
      existing.avatar = avatar;
    }
    existing.lastLogin = Date.now();
  }
  return existing;
}

function savePersistedUsers() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj: Record<string, UserProfile> = {};
    userProfiles.forEach((profile, id) => {
      obj[id] = profile;
    });
    fs.writeFileSync(USERS_FILE, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not persist users:', err);
  }
}

const RAW_APP_URL = process.env.APP_URL || '';
const isDevContainerProxyActive = () =>
  process.env.NODE_ENV !== 'test' && RAW_APP_URL.includes('//ais-dev-');
const PUBLIC_SHARED_URL = RAW_APP_URL.includes('//ais-dev-')
  ? RAW_APP_URL.replace('//ais-dev-', '//ais-pre-')
  : RAW_APP_URL;

export const rooms = new Map<string, GameRoomState>();

function loadPersistedRooms() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(ROOMS_FILE)) {
      const raw = fs.readFileSync(ROOMS_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, GameRoomState>;
      Object.entries(parsed).forEach(([code, state]) => {
        rooms.set(code, state);
      });
    }
  } catch (err) {
    console.warn('Could not load persisted rooms:', err);
  }
}

function savePersistedRooms() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const obj: Record<string, GameRoomState> = {};
    rooms.forEach((state, code) => {
      obj[code] = state;
    });
    fs.writeFileSync(ROOMS_FILE, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not persist rooms:', err);
  }
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

// Identify whether a player slot is an AI bot (not a human player)
function isActualAiBotSlot(player: PlayerSlot | undefined | null): boolean {
  if (!player) return false;
  return Boolean(
    player.socketId === 'bot' ||
    player.playerId?.startsWith('bot-') ||
    player.playerId === 'bot' ||
    player.playerId === 'guard-bot'
  );
}

export function getRoomStakeAmount(state: GameRoomState): number {
  const raw = state.stakeAmount ?? state.entryFee ?? 0;
  return Math.max(0, Math.floor(Number(raw) || 0));
}

export function chargeRoomStakeForPlayer(
  state: GameRoomState,
  playerId: string,
  explicitStake?: number,
  explicitCurrency?: 'coins' | 'gems'
): {
  ok: boolean;
  charged: number;
  alreadyPaid?: boolean;
  error?: 'INSUFFICIENT_COINS' | 'INSUFFICIENT_GEMS';
  requiredCoins?: number;
  currentCoins?: number;
  requiredGems?: number;
  currentGems?: number;
  shortfall?: number;
} {
  const stake = Math.max(
    0,
    Math.floor(Number(explicitStake !== undefined ? explicitStake : getRoomStakeAmount(state)) || 0)
  );
  if (stake <= 0) {
    return { ok: true, charged: 0 };
  }

  if (!state.stakePaidByPlayerIds) state.stakePaidByPlayerIds = [];
  if (!state.stakeContributions) state.stakeContributions = {};

  // Prevent duplicate stake deductions for the same match
  if (
    state.stakePaidByPlayerIds.includes(playerId) ||
    (state.stakeContributions[playerId] || 0) > 0
  ) {
    return { ok: true, charged: 0, alreadyPaid: true };
  }

  const currency: 'coins' | 'gems' = explicitCurrency || state.stakeCurrency || 'coins';
  const user = getOrCreateUserProfile(playerId);

  if (currency === 'gems') {
    if (user.gems < stake) {
      return {
        ok: false,
        charged: 0,
        error: 'INSUFFICIENT_GEMS',
        requiredGems: stake,
        currentGems: user.gems,
        shortfall: stake - user.gems,
      };
    }
    user.gems = Math.max(0, user.gems - stake);
  } else {
    if (user.coins < stake) {
      return {
        ok: false,
        charged: 0,
        error: 'INSUFFICIENT_COINS',
        requiredCoins: stake,
        currentCoins: user.coins,
        shortfall: stake - user.coins,
      };
    }
    user.coins = Math.max(0, user.coins - stake);
  }

  state.stakeCurrency = currency;
  state.stakeAmount = stake;
  state.entryFee = stake;
  state.stakePaidByPlayerIds.push(playerId);
  state.stakeContributions[playerId] = stake;
  state.stakePot = Object.values(state.stakeContributions).reduce((sum, n) => sum + (Number(n) || 0), 0);

  savePersistedUsers();
  savePersistedRooms();

  return { ok: true, charged: stake };
}

export function refundRoomStakeForPlayer(state: GameRoomState, playerId: string): number {
  if (!state || state.stakeSettled) return 0;
  const contributed = Math.max(0, Math.floor(Number(state.stakeContributions?.[playerId]) || 0));
  if (contributed <= 0) return 0;

  const user = getOrCreateUserProfile(playerId);
  if (state.stakeCurrency === 'gems') {
    user.gems += contributed;
  } else {
    user.coins += contributed;
  }

  if (state.stakeContributions) {
    delete state.stakeContributions[playerId];
  }
  if (state.stakePaidByPlayerIds) {
    state.stakePaidByPlayerIds = state.stakePaidByPlayerIds.filter((id) => id !== playerId);
  }
  state.stakePot = Object.values(state.stakeContributions || {}).reduce(
    (sum, n) => sum + (Number(n) || 0),
    0
  );

  savePersistedUsers();
  savePersistedRooms();
  return contributed;
}

export function settleRoomCoinStakes(state: GameRoomState) {
  if (!state || state.status !== 'FINISHED') {
    return null;
  }
  if (state.stakeSettled) {
    return state.stakeSettlementSummary || null;
  }

  // Mark settled immediately before any mutation to guarantee single execution
  state.stakeSettled = true;

  const stakePerPlayer = getRoomStakeAmount(state);
  const existingContribs = state.stakeContributions || {};
  const hasRecordedContribs = Object.keys(existingContribs).length > 0;

  if (stakePerPlayer <= 0 && !hasRecordedContribs && !(state.stakePot && state.stakePot > 0)) {
    state.stakeSettlementSummary = null;
    savePersistedRooms();
    return null;
  }

  const contributions: Record<string, number> = { ...existingContribs };
  if (!hasRecordedContribs && stakePerPlayer > 0) {
    for (const p of state.players) {
      if (!isActualAiBotSlot(p)) {
        contributions[p.playerId] = stakePerPlayer;
      }
    }
    state.stakeContributions = contributions;
    state.stakePaidByPlayerIds = Object.keys(contributions);
  }

  const payingPlayerIds = Object.keys(contributions).filter((id) => (contributions[id] || 0) > 0);
  const humanContributedPot = payingPlayerIds.reduce((sum, id) => sum + (contributions[id] || 0), 0);

  // Draw outcome (e.g. match timer tie): refund every paying player's stake cleanly
  if (state.isDraw) {
    const deltasByPlayerId: Record<string, number> = {};
    for (const pid of payingPlayerIds) {
      const amount = contributions[pid] || 0;
      if (amount > 0) {
        const u = getOrCreateUserProfile(pid);
        if (state.stakeCurrency === 'gems') {
          u.gems += amount;
        } else {
          u.coins += amount;
        }
        deltasByPlayerId[pid] = 0; // Deducted stake returned -> 0 net change
      }
    }
    const summary = {
      totalPot: humanContributedPot,
      stakePerPlayer,
      payoutPerWinner: stakePerPlayer,
      winnerPlayerIds: [] as string[],
      loserPlayerIds: [] as string[],
      isDraw: true,
      isRefunded: true,
      settledAt: Date.now(),
      deltasByPlayerId,
    };
    state.stakeSettlementSummary = summary;
    savePersistedUsers();
    savePersistedRooms();
    return summary;
  }

  // Determine winners across all supported modes:
  // - 2v2_team: both partners on the winning color team share the pot
  // - 1v1_classic, 3p_guard, 4p_ffa: single winner (or guard-bot if guard wins)
  let winnerSlots: PlayerSlot[] = [];
  if (state.gameModeType === '2v2_team') {
    const winColors =
      state.winnerColors && state.winnerColors.length > 0
        ? state.winnerColors
        : state.players.find((p) => p.playerId === state.winnerPlayerId)?.assignedColors || [];
    winnerSlots = state.players.filter(
      (p) => p.playerId !== 'guard-bot' && p.assignedColors.some((c) => winColors.includes(c))
    );
  } else if (state.winnerPlayerId && state.winnerPlayerId !== 'guard-bot') {
    const w = state.players.find((p) => p.playerId === state.winnerPlayerId);
    if (w) winnerSlots = [w];
  }

  // Total pot: all human paid contributions + matching virtual stake for any non-guard AI bot opponents
  const nonGuardAiBotsCount = state.players.filter(
    (p) => p.playerId !== 'guard-bot' && isActualAiBotSlot(p) && !(contributions[p.playerId] > 0)
  ).length;
  const totalPot = Math.max(humanContributedPot, 0) + nonGuardAiBotsCount * stakePerPlayer;

  const winnerIds = winnerSlots.map((w) => w.playerId);
  const loserIds = state.players
    .filter((p) => p.playerId !== 'guard-bot' && !winnerIds.includes(p.playerId))
    .map((p) => p.playerId);
  // Also include any paying player who left/was replaced
  for (const pid of payingPlayerIds) {
    if (!winnerIds.includes(pid) && !loserIds.includes(pid)) {
      loserIds.push(pid);
    }
  }

  const deltasByPlayerId: Record<string, number> = {};
  const payoutPerWinner = winnerSlots.length > 0 ? Math.floor(totalPot / winnerSlots.length) : 0;
  const remainder = winnerSlots.length > 0 ? totalPot - payoutPerWinner * winnerSlots.length : 0;

  winnerSlots.forEach((slot, idx) => {
    const payout = payoutPerWinner + (idx === 0 ? remainder : 0);
    const paidBySlot = contributions[slot.playerId] || 0;
    if (!isActualAiBotSlot(slot) && payout > 0) {
      const winnerProfile = getOrCreateUserProfile(slot.playerId, slot.name, slot.avatar);
      if (state.stakeCurrency === 'gems') {
        winnerProfile.gems += payout;
      } else {
        winnerProfile.coins += payout;
      }
      deltasByPlayerId[slot.playerId] = payout - paidBySlot;
    } else {
      deltasByPlayerId[slot.playerId] = payout - paidBySlot;
    }
  });

  for (const lid of loserIds) {
    const paid = contributions[lid] || 0;
    if (paid > 0) {
      deltasByPlayerId[lid] = -paid;
    }
  }

  const summary = {
    totalPot,
    stakePerPlayer,
    payoutPerWinner,
    winnerPlayerIds: winnerIds,
    loserPlayerIds: loserIds,
    isDraw: false,
    isRefunded: false,
    settledAt: Date.now(),
    deltasByPlayerId,
  };

  state.stakeSettlementSummary = summary;
  savePersistedUsers();
  savePersistedRooms();
  return summary;
}

export interface PaidTableEntryParams {
  playerId: string;
  playerName?: string;
  avatar?: string;
  mode: 2 | 3 | 4;
  gameModeType?: GameModeType;
  tableTierId: TableTierId;
  stakeGems?: number;
  gameVariant?: GameVariant;
  transactionId?: string;
  roomCode?: string;
  socketId?: string;
  turnDurationSeconds?: 15 | 30;
}

export interface PaidTableEntryResult {
  success: boolean;
  error?: string;
  messageDarija: string;
  messageMSA: string;
  roomCode?: string;
  tableTierId?: TableTierId;
  mode?: 2 | 3 | 4;
  balance?: { coins: number; gems: number; level: number; xp: number };
  deductedCoins?: number;
  requiredCoins?: number;
  currentCoins?: number;
  deductedGems?: number;
  requiredGems?: number;
  currentGems?: number;
  shortfall?: number;
  refunded?: boolean;
}

export function processPaidTableEntry(params: PaidTableEntryParams): PaidTableEntryResult {
  const {
    playerId,
    playerName,
    avatar,
    mode = 2,
    tableTierId = 'beginner',
    gameVariant = 'classic',
    roomCode,
    socketId,
  } = params;

  if (!playerId) {
    return {
      success: false,
      error: 'MISSING_PLAYER_ID',
      messageDarija: 'معرف اللاعب غير متوفر.',
      messageMSA: 'معرف اللاعب غير متوفر.',
    };
  }

  const transactionId =
    params.transactionId || `tx-${playerId}-${tableTierId}-${Date.now()}`;

  // 1. Idempotency Check: Prevent duplicate charges from repeated taps, retries, or reconnects
  const cachedTx = processedTransactions.get(transactionId);
  if (cachedTx) {
    const user = getOrCreateUserProfile(playerId, playerName, avatar);
    if (cachedTx.status === 'completed') {
      return {
        success: true,
        roomCode: cachedTx.roomCode,
        tableTierId: cachedTx.tierId as TableTierId,
        mode: cachedTx.mode,
        balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
        deductedCoins: 0,
        deductedGems: 0,
        messageDarija: 'تم تأكيد الدخول إلى الطاولة بنجاح (معاملة سابقة).',
        messageMSA: 'تم تأكيد الانضمام للطاولة بنجاح (معاملة سابقة).',
      };
    }
  }

  // 2. Validate Tier Configuration
  const tierConfig = getEffectiveTierConfig(tableTierId);
  const defaultEntryCoins = tierConfig.entryCoins ?? tierConfig.entryGems;
  const gameMode = (mode === 2 ? 2 : mode === 3 ? 3 : 4) as 2 | 3 | 4;

  // 3. Retrieve or Create User Profile (Server Authoritative)
  const user = getOrCreateUserProfile(playerId, playerName, avatar);
  if (user.isBanned) {
    return {
      success: false,
      error: 'PLAYER_BANNED',
      messageDarija: 'تم تقييد هذا الحساب من طرف الإدارة ولا يمكنه دخول الطاولات حالياً.',
      messageMSA: 'تم تعليق هذا الحساب من طرف الإدارة ولا يمكنه الانضمام للطاولات حالياً.',
      balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
    };
  }

  const targetRoomCode = roomCode ? roomCode.trim().toUpperCase() : '';

  // 4. Joining an existing room by code
  if (targetRoomCode) {
    const existingRoom = rooms.get(targetRoomCode);
    if (!existingRoom || existingRoom.status === 'FINISHED') {
      return {
        success: false,
        error: 'ROOM_ENTRY_FAILED',
        refunded: true,
        messageDarija: 'تعذر الدخول إلى الطاولة (الغرفة غير موجودة أو انتهت)! لم يتم خصم أي رصيد.',
        messageMSA: 'تعذر الانضمام إلى الطاولة (الغرفة غير موجودة أو منتهية)! لم يتم خصم أي رصيد.',
        balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
      };
    }

    const alreadyInRoomOrPaid =
      existingRoom.players.some((p) => p.playerId === playerId) ||
      Boolean(existingRoom.stakePaidByPlayerIds?.includes(playerId));

    if (alreadyInRoomOrPaid) {
      return {
        success: true,
        roomCode: targetRoomCode,
        tableTierId: (existingRoom.tableTier as TableTierId) || tableTierId,
        mode: existingRoom.mode,
        balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
        deductedCoins: 0,
        deductedGems: 0,
        messageDarija: 'أنت مسجل بالفعل في هذه الطاولة.',
        messageMSA: 'أنت مسجل بالفعل في هذه الطاولة.',
      };
    }

    const humanCount = existingRoom.players.filter((p) => !isActualAiBotSlot(p)).length;
    const hasReplaceableSlot = existingRoom.players.some(
      (p) => !p.isHost && ((p.isBot && p.playerId !== 'guard-bot') || !p.connected)
    );
    if (humanCount >= existingRoom.mode && !hasReplaceableSlot) {
      return {
        success: false,
        error: 'ROOM_ENTRY_FAILED',
        refunded: true,
        messageDarija: 'تعذر الدخول إلى الطاولة (الغرفة ممتلئة)! لم يتم خصم أي رصيد.',
        messageMSA: 'تعذر الانضمام إلى الطاولة (الغرفة ممتلئة)! لم يتم خصم أي رصيد.',
        balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
      };
    }

    const effectiveStake = getRoomStakeAmount(existingRoom) || defaultEntryCoins;
    const isExistingGemRoom = existingRoom.stakeCurrency === 'gems';
    if (isExistingGemRoom) {
      if (user.gems < effectiveStake) {
        const shortfall = effectiveStake - user.gems;
        return {
          success: false,
          error: 'INSUFFICIENT_GEMS',
          requiredGems: effectiveStake,
          currentGems: user.gems,
          shortfall,
          messageDarija: `ما كافينكش الجواهر! خاصك ${effectiveStake.toLocaleString()} جوهرة، رصيدك الحالي: ${user.gems.toLocaleString()} جوهرة (ناقصك ${shortfall.toLocaleString()} جوهرة).`,
          messageMSA: `رصيد الجواهر غير كافٍ! رهان الطاولة ${effectiveStake.toLocaleString()} جوهرة ورصيدك الحالي ${user.gems.toLocaleString()} جوهرة (ينقصك ${shortfall.toLocaleString()} جوهرة).`,
          balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
        };
      }
    } else if (user.coins < effectiveStake) {
      const shortfall = effectiveStake - user.coins;
      return {
        success: false,
        error: 'INSUFFICIENT_COINS',
        requiredCoins: effectiveStake,
        currentCoins: user.coins,
        shortfall,
        messageDarija: `ما كافينكش القطع الذهبية! خاصك ${effectiveStake.toLocaleString()} قطعة، رصيدك الحالي: ${user.coins.toLocaleString()} قطعة (ناقصك ${shortfall.toLocaleString()} قطعة).`,
        messageMSA: `رصيد القطع الذهبية غير كافٍ! رهان الطاولة ${effectiveStake.toLocaleString()} قطعة ورصيدك الحالي ${user.coins.toLocaleString()} قطعة (ينقصك ${shortfall.toLocaleString()} قطعة).`,
        balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
      };
    }

    const chargeRes = chargeRoomStakeForPlayer(
      existingRoom,
      playerId,
      effectiveStake,
      isExistingGemRoom ? 'gems' : 'coins'
    );
    if (!chargeRes.ok) {
      return {
        success: false,
        error: isExistingGemRoom ? 'INSUFFICIENT_GEMS' : 'INSUFFICIENT_COINS',
        requiredCoins: chargeRes.requiredCoins,
        currentCoins: chargeRes.currentCoins,
        requiredGems: chargeRes.requiredGems,
        currentGems: chargeRes.currentGems,
        shortfall: chargeRes.shortfall,
        messageDarija: isExistingGemRoom
          ? `ما كافينكش الجواهر للدخول إلى هذه الطاولة.`
          : `ما كافينكش القطع الذهبية للدخول إلى هذه الطاولة.`,
        messageMSA: isExistingGemRoom
          ? `رصيد الجواهر غير كافٍ للانضمام لهذه الطاولة.`
          : `رصيد القطع الذهبية غير كافٍ للانضمام لهذه الطاولة.`,
        balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
      };
    }

    const txRecord: CoinStakeTransaction = {
      transactionId,
      playerId,
      tierId: existingRoom.tableTier || tableTierId,
      entryCoins: effectiveStake,
      roomCode: targetRoomCode,
      mode: existingRoom.mode,
      timestamp: Date.now(),
      status: 'completed',
    };
    processedTransactions.set(transactionId, txRecord);

    return {
      success: true,
      roomCode: targetRoomCode,
      tableTierId: (existingRoom.tableTier as TableTierId) || tableTierId,
      mode: existingRoom.mode,
      balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
      deductedCoins: isExistingGemRoom ? 0 : chargeRes.charged,
      deductedGems: isExistingGemRoom ? chargeRes.charged : 0,
      messageDarija: isExistingGemRoom
        ? `تم الدخول إلى الطاولة وخصم رهان ${effectiveStake.toLocaleString()} جوهرة بنجاح!`
        : `تم الدخول إلى طاولة ${tierConfig.nameDarija} وخصم رهان ${effectiveStake.toLocaleString()} قطعة ذهبية بنجاح!`,
      messageMSA: isExistingGemRoom
        ? `تم الانضمام إلى الطاولة وخصم رهان ${effectiveStake.toLocaleString()} جوهرة بنجاح!`
        : `تم الانضمام إلى طاولة ${tierConfig.nameMSA} وخصم رهان ${effectiveStake.toLocaleString()} قطعة ذهبية بنجاح!`,
    };
  }

  // 5. Creating a new paid room: verify sufficient gems (when gem stake requested) or coins
  const requestedGemStake =
    typeof params.stakeGems === 'number' && Number.isFinite(params.stakeGems) && params.stakeGems > 0
      ? Math.floor(params.stakeGems)
      : null;
  const isGemStakeRoom = requestedGemStake !== null;
  const requiredStakeAmount = isGemStakeRoom ? requestedGemStake : defaultEntryCoins;

  if (isGemStakeRoom) {
    if (user.gems < requiredStakeAmount) {
      const shortfall = requiredStakeAmount - user.gems;
      return {
        success: false,
        error: 'INSUFFICIENT_GEMS',
        requiredGems: requiredStakeAmount,
        currentGems: user.gems,
        shortfall,
        messageDarija: `ما كافينكش الجواهر! خاصك ${requiredStakeAmount.toLocaleString()} جوهرة، رصيدك الحالي: ${user.gems.toLocaleString()} جوهرة (ناقصك ${shortfall.toLocaleString()} جوهرة).`,
        messageMSA: `رصيد الجواهر غير كافٍ! رهان الطاولة ${requiredStakeAmount.toLocaleString()} جوهرة ورصيدك الحالي ${user.gems.toLocaleString()} جوهرة (ينقصك ${shortfall.toLocaleString()} جوهرة).`,
        balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
      };
    }
  } else if (user.coins < requiredStakeAmount) {
    const shortfall = requiredStakeAmount - user.coins;
    return {
      success: false,
      error: 'INSUFFICIENT_COINS',
      requiredCoins: requiredStakeAmount,
      currentCoins: user.coins,
      shortfall,
      messageDarija: `ما كافينكش القطع الذهبية! خاصك ${requiredStakeAmount.toLocaleString()} قطعة، رصيدك الحالي: ${user.coins.toLocaleString()} قطعة (ناقصك ${shortfall.toLocaleString()} قطعة).`,
      messageMSA: `رصيد القطع الذهبية غير كافٍ! رهان الطاولة ${requiredStakeAmount.toLocaleString()} قطعة ورصيدك الحالي ${user.coins.toLocaleString()} قطعة (ينقصك ${shortfall.toLocaleString()} قطعة).`,
      balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
    };
  }

  const txRecord: CoinStakeTransaction = {
    transactionId,
    playerId,
    tierId: tableTierId,
    entryCoins: requiredStakeAmount,
    roomCode: '',
    mode: gameMode,
    timestamp: Date.now(),
    status: 'pending',
  };
  processedTransactions.set(transactionId, txRecord);

  // 6. Create the paid multiplayer room and atomically charge creator's stake
  try {
    const newRoomCode = generateRoomCode();
    const effectiveModeType: GameModeType | undefined =
      params.gameModeType || (gameMode === 2 ? '1v1_classic' : gameMode === 3 ? '3p_guard' : '4p_ffa');
    const gsCfg = appConfigStore.getPublicConfig().gameSettings;
    const initialRules: Partial<MoroccanRulesConfig> = {
      turnDurationSeconds: params.turnDurationSeconds
        ? params.turnDurationSeconds === 15
          ? 15
          : 30
        : gsCfg?.defaultTurnDurationSeconds === 15
        ? 15
        : 30,
      ...(typeof gsCfg?.threeSixesPenalty === 'boolean' ? { threeSixesPenalty: gsCfg.threeSixesPenalty } : {}),
      ...(typeof gsCfg?.mandatoryCapture === 'boolean' ? { mandatoryCapture: gsCfg.mandatoryCapture } : {}),
      ...(typeof gsCfg?.allOutSixMovesTwelve === 'boolean' ? { allOutSixMovesTwelve: gsCfg.allOutSixMovesTwelve } : {}),
      ...(typeof gsCfg?.captureBonusSteps === 'number' ? { captureBonusSteps: gsCfg.captureBonusSteps } : {}),
      ...(typeof gsCfg?.goalBonusSteps === 'number' ? { goalBonusSteps: gsCfg.goalBonusSteps } : {}),
    };
    const state = createInitialGameState(
      newRoomCode,
      playerId,
      socketId || '',
      playerName?.trim() || user.name || 'اللاعب 1',
      gameMode,
      initialRules,
      effectiveModeType
    );
    state.tableTier = tableTierId;
    state.stakeCurrency = isGemStakeRoom ? 'gems' : 'coins';
    state.stakeAmount = requiredStakeAmount;
    state.entryFee = requiredStakeAmount;
    state.stakePot = 0;
    state.stakePaidByPlayerIds = [];
    state.stakeContributions = {};
    state.stakeSettled = false;
    state.stakeSettlementSummary = null;
    state.gameVariant = gameVariant;

    if (state.players[0]) {
      if (avatar || user.avatar) {
        state.players[0].avatar = avatar || user.avatar;
      }
      state.players[0].equippedDiceSkinId = user.equippedDiceSkinId || appConfigStore.getDefaultDiceSkinId();
      state.players[0].tempDiceSkinId = user.tempDiceSkinId || null;
    }

    const chargeRes = chargeRoomStakeForPlayer(
      state,
      playerId,
      requiredStakeAmount,
      isGemStakeRoom ? 'gems' : 'coins'
    );
    if (!chargeRes.ok) {
      txRecord.status = 'failed';
      return {
        success: false,
        error: isGemStakeRoom ? 'INSUFFICIENT_GEMS' : 'INSUFFICIENT_COINS',
        requiredCoins: chargeRes.requiredCoins,
        currentCoins: chargeRes.currentCoins,
        requiredGems: chargeRes.requiredGems,
        currentGems: chargeRes.currentGems,
        shortfall: chargeRes.shortfall,
        messageDarija: isGemStakeRoom
          ? `ما كافينكش الجواهر لفتح هذه الطاولة!`
          : `ما كافينكش القطع الذهبية لفتح هذه الطاولة!`,
        messageMSA: isGemStakeRoom
          ? `رصيد الجواهر غير كافٍ لفتح هذه الطاولة!`
          : `رصيد القطع الذهبية غير كافٍ لفتح هذه الطاولة!`,
        balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
      };
    }

    rooms.set(newRoomCode, state);
    savePersistedRooms();

    txRecord.roomCode = newRoomCode;
    txRecord.status = 'completed';

    return {
      success: true,
      roomCode: newRoomCode,
      tableTierId,
      mode: gameMode,
      balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
      deductedCoins: isGemStakeRoom ? 0 : chargeRes.charged,
      deductedGems: isGemStakeRoom ? chargeRes.charged : 0,
      messageDarija: isGemStakeRoom
        ? `تم إنشاء الطاولة وخصم رهان ${requiredStakeAmount.toLocaleString()} جوهرة بنجاح!`
        : `تم إنشاء طاولة ${tierConfig.nameDarija} وخصم رهان ${requiredStakeAmount.toLocaleString()} قطعة ذهبية بنجاح!`,
      messageMSA: isGemStakeRoom
        ? `تم فتح الطاولة وخصم رهان ${requiredStakeAmount.toLocaleString()} جوهرة بنجاح!`
        : `تم فتح طاولة ${tierConfig.nameMSA} وخصم رهان ${requiredStakeAmount.toLocaleString()} قطعة ذهبية بنجاح!`,
    };
  } catch (err: any) {
    txRecord.status = 'rolled_back';
    return {
      success: false,
      error: 'ROOM_ENTRY_FAILED',
      refunded: true,
      messageDarija: `تعذر إنشاء الطاولة! لم يتم خصم أي رصيد من حسابك.`,
      messageMSA: `تعذر إنشاء الطاولة! لم يتم خصم أي رصيد من محفظتك.`,
      balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
    };
  }
}

export async function startServer(options?: { port?: number; skipVite?: boolean }) {
  loadPersistedRooms();
  loadPersistedUsers();
  loadPersistedDeletions();

  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));

  const httpServer = createHttpServer(app);
  const io = new SocketIOServer(httpServer, {
    path: '/api/socket',
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  // API health check, dynamic public app config, uploaded assets, and room lookup
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      activeRooms: rooms.size,
      publicUrl: PUBLIC_SHARED_URL,
      bridgedToPublic: isDevContainerProxyActive(),
      configVersion: appConfigStore.getPublicConfig().version,
    });
  });

  app.get('/api/config', (_req, res) => {
    res.json({
      appUrl: PUBLIC_SHARED_URL,
      dynamicConfig: appConfigStore.getPublicConfig(),
    });
  });

  app.get('/api/assets/uploads/:filename', (req, res) => {
    const filePath = appConfigStore.resolveUploadFilePath(req.params.filename);
    if (!filePath) {
      res.status(404).json({ error: 'Asset not found' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(filePath);
  });

  // --- Owner Admin Dashboard API (Independent ADMIN_EMAIL + Google Verification) ---
  const ADMIN_COOKIE_NAME = 'parchisi_admin_session';
  const adminAuthAttempts = new Map<string, { count: number; resetAt: number }>();

  let firebaseWebApiKey = '';
  try {
    const fbCfgPath = path.join(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(fbCfgPath)) {
      const fbCfg = JSON.parse(fs.readFileSync(fbCfgPath, 'utf-8')) as { apiKey?: string };
      firebaseWebApiKey = String(fbCfg.apiKey || '').trim();
    }
  } catch {}

  const parseCookies = (cookieHeader?: string): Record<string, string> => {
    const out: Record<string, string> = {};
    if (!cookieHeader) return out;
    cookieHeader.split(';').forEach((part) => {
      const idx = part.indexOf('=');
      if (idx > 0) {
        const k = part.slice(0, idx).trim();
        const v = part.slice(idx + 1).trim();
        if (k) {
          try {
            out[k] = decodeURIComponent(v);
          } catch {
            out[k] = v;
          }
        }
      }
    });
    return out;
  };

  const extractAdminTokenFromReq = (req: express.Request): string => {
    const authHeader = String(req.headers.authorization || '');
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const headerTok = String(req.headers['x-admin-token'] || '').trim();
    if (bearer) return bearer;
    if (headerTok) return headerTok;
    const cookies = parseCookies(req.headers.cookie);
    return String(cookies[ADMIN_COOKIE_NAME] || '').trim();
  };

  const setAdminSessionCookie = (req: express.Request, res: express.Response, token: string) => {
    const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
    const attrs = [
      `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      'Max-Age=43200',
    ];
    if (isHttps) attrs.push('Secure');
    res.setHeader('Set-Cookie', attrs.join('; '));
  };

  const clearAdminSessionCookie = (req: express.Request, res: express.Response) => {
    const isHttps = req.secure || req.get('x-forwarded-proto') === 'https';
    const attrs = [
      `${ADMIN_COOKIE_NAME}=`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      'Max-Age=0',
    ];
    if (isHttps) attrs.push('Secure');
    res.setHeader('Set-Cookie', attrs.join('; '));
  };

  const checkAdminRateLimit = (req: express.Request, res: express.Response): boolean => {
    const key = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const rec = adminAuthAttempts.get(key);
    if (rec && rec.resetAt > now && rec.count >= 25) {
      res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        error: 'تم تجاوز عدد محاولات تسجيل الدخول المسموح بها. يرجى المحاولة بعد قليل.',
      });
      return false;
    }
    if (!rec || rec.resetAt <= now) {
      adminAuthAttempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    } else {
      rec.count += 1;
    }
    return true;
  };

  app.get('/api/admin/auth/status', (_req, res) => {
    res.json(appConfigStore.getAuthStatus());
  });

  app.get('/api/admin/auth/session', (req, res) => {
    const token = extractAdminTokenFromReq(req);
    const verified = appConfigStore.verifyAdminSessionToken(token);
    if (!verified.valid) {
      res.json({
        authenticated: false,
        isAdmin: false,
        configured: appConfigStore.isAdminEmailConfigured(),
      });
      return;
    }
    res.json({
      authenticated: true,
      isAdmin: true,
      configured: true,
      email: verified.email,
    });
  });

  app.post('/api/admin/auth/setup', (_req, res) => {
    // Open self-setup is permanently disabled so the first visitor can never claim Admin access.
    res.status(403).json({
      success: false,
      code: 'SETUP_DISABLED',
      error:
        'تم تعطيل إعداد المسؤول التلقائي لأسباب أمنية. يرجى ضبط ADMIN_EMAIL في إعدادات الخادم وتسجيل الدخول بحساب Google المصرح له.',
    });
  });

  app.post('/api/admin/auth/google', async (req, res) => {
    if (!checkAdminRateLimit(req, res)) return;

    if (!appConfigStore.isAdminEmailConfigured()) {
      res.status(503).json({
        success: false,
        code: 'ADMIN_EMAIL_NOT_CONFIGURED',
        error:
          'لم يتم ضبط البريد الإلكتروني للمدير (ADMIN_EMAIL) على الخادم. يرجى إعداده في متغيرات البيئة أولاً.',
      });
      return;
    }

    const idToken = String(req.body?.idToken || '').trim();
    const accessToken = String(req.body?.accessToken || '').trim();
    if (!idToken && !accessToken) {
      res.status(400).json({
        success: false,
        code: 'MISSING_GOOGLE_TOKEN',
        error: 'رمز التحقق من Google غير متوفر.',
      });
      return;
    }

    let verifiedEmail = '';
    let emailVerified = false;
    let displayName = '';
    let photoUrl = '';

    try {
      if (idToken && firebaseWebApiKey) {
        const fbResp = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          }
        );
        if (fbResp.ok) {
          const fbJson = (await fbResp.json()) as {
            users?: Array<{
              email?: string;
              emailVerified?: boolean;
              displayName?: string;
              photoUrl?: string;
            }>;
          };
          const fbUser = fbJson.users?.[0];
          if (fbUser?.email) {
            verifiedEmail = String(fbUser.email).trim().toLowerCase();
            emailVerified = Boolean(fbUser.emailVerified);
            displayName = String(fbUser.displayName || '');
            photoUrl = String(fbUser.photoUrl || '');
          }
        }
      }

      if ((!verifiedEmail || !emailVerified) && accessToken) {
        const uiResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (uiResp.ok) {
          const uiJson = (await uiResp.json()) as {
            email?: string;
            email_verified?: boolean;
            name?: string;
            picture?: string;
          };
          if (uiJson.email) {
            verifiedEmail = String(uiJson.email).trim().toLowerCase();
            emailVerified = Boolean(uiJson.email_verified);
            displayName = displayName || String(uiJson.name || '');
            photoUrl = photoUrl || String(uiJson.picture || '');
          }
        }
      }
    } catch (err) {
      console.warn('[Admin Google Auth Verification Error]', err);
    }

    const authResult = appConfigStore.authorizeVerifiedGoogleEmail(verifiedEmail, emailVerified);
    if (!authResult.ok || !authResult.token || !authResult.email) {
      clearAdminSessionCookie(req, res);
      res.status(authResult.status || 403).json({
        success: false,
        code: authResult.code || 'FORBIDDEN_ADMIN_EMAIL',
        error: authResult.error || 'غير مصرح لك بالدخول إلى لوحة الإدارة.',
      });
      return;
    }

    setAdminSessionCookie(req, res, authResult.token);
    res.json({
      success: true,
      token: authResult.token,
      email: authResult.email,
      displayName,
      photoUrl,
    });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    if (!checkAdminRateLimit(req, res)) return;
    const email = String(req.body?.email || '').trim();
    const password = String(req.body?.password || '');
    const result = appConfigStore.loginOwner(email, password);
    if (!result.ok || !result.token) {
      res.status(result.status || 401).json({
        success: false,
        code: result.code || 'UNAUTHORIZED',
        error: result.error,
      });
      return;
    }
    setAdminSessionCookie(req, res, result.token);
    res.json({ success: true, token: result.token, email: result.email });
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    clearAdminSessionCookie(req, res);
    res.json({ success: true });
  });

  const requireAdminAuth = (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const token = extractAdminTokenFromReq(req);
    const verified = appConfigStore.verifyAdminSessionToken(token);
    if (!verified.valid || !verified.email) {
      const status =
        verified.reason === 'ADMIN_EMAIL_NOT_CONFIGURED'
          ? 503
          : verified.reason === 'FORBIDDEN_ADMIN_EMAIL'
          ? 403
          : 401;
      res.status(status).json({
        success: false,
        code: verified.reason || 'UNAUTHORIZED',
        error:
          status === 503
            ? 'لم يتم ضبط متغير ADMIN_EMAIL على الخادم بعد.'
            : status === 403
            ? 'الحساب غير مصرح له بصلاحيات الإدارة.'
            : 'جلسة الإدارة غير صالحة أو منتهية الصلاحية. يرجى تسجيل الدخول بحساب المسؤول.',
      });
      return;
    }
    (req as express.Request & { adminEmail?: string }).adminEmail = verified.email;
    next();
  };

  app.get('/api/admin/config', requireAdminAuth, (_req, res) => {
    res.json({
      success: true,
      config: appConfigStore.getPublicConfig(),
      history: appConfigStore.getVersionHistory(),
    });
  });

  app.put('/api/admin/config', requireAdminAuth, (req, res) => {
    const nextConfig = (req.body?.config || req.body || {}) as Partial<AppDynamicConfig>;
    const note = String(req.body?.note || 'تحديث من لوحة الإدارة');
    const adminEmail = (req as express.Request & { adminEmail?: string }).adminEmail || 'admin';
    const updated = appConfigStore.updateConfig(nextConfig, note, adminEmail);
    io.emit('app_config_updated', { config: updated });
    res.json({
      success: true,
      config: updated,
      history: appConfigStore.getVersionHistory(),
    });
  });

  app.post('/api/admin/upload', requireAdminAuth, (req, res) => {
    const dataUrlOrBase64 = String(req.body?.dataUrlOrBase64 || '');
    const mimeType = req.body?.mimeType ? String(req.body.mimeType) : undefined;
    const category = (['dice', 'pawn', 'board', 'theme'].includes(req.body?.category)
      ? req.body.category
      : 'dice') as 'dice' | 'pawn' | 'board' | 'theme';

    const saved = appConfigStore.saveUploadedAsset({
      dataUrlOrBase64,
      mimeType,
      category,
    });
    if (!saved.ok) {
      res.status(400).json({ success: false, error: saved.error });
      return;
    }
    res.json({
      success: true,
      url: saved.url,
      filename: saved.filename,
      bytes: saved.bytes,
    });
  });

  app.post('/api/admin/rollback', requireAdminAuth, (req, res) => {
    const targetVersion = Number(req.body?.version);
    const adminEmail = (req as express.Request & { adminEmail?: string }).adminEmail || 'admin';
    const restored = appConfigStore.rollbackToVersion(targetVersion, adminEmail);
    if (!restored) {
      res.status(404).json({ success: false, error: 'النسخة المطلوبة غير موجودة.' });
      return;
    }
    io.emit('app_config_updated', { config: restored });
    res.json({
      success: true,
      config: restored,
      history: appConfigStore.getVersionHistory(),
    });
  });

  // --- Admin Players & Virtual Coins / Rewards / Skins Management ---
  app.get('/api/admin/players', requireAdminAuth, (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const list = Array.from(userProfiles.values())
      .filter((u) => {
        if (!q) return true;
        return (
          u.id.toLowerCase().includes(q) ||
          (u.name || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.lastLogin || 0) - (a.lastLogin || 0))
      .map((u) => {
        normalizeUserDiceOwnership(u);
        const online = onlinePlayers.get(u.id);
        return {
          id: u.id,
          name: u.name,
          email: u.email || '',
          avatar: u.avatar,
          isFacebookAuth: Boolean(u.isFacebookAuth),
          coins: u.coins,
          gems: u.gems,
          level: u.level,
          xp: u.xp,
          unlockedDiceSkins: u.unlockedDiceSkins,
          equippedDiceSkinId: u.equippedDiceSkinId,
          tempDiceSkinId: u.tempDiceSkinId || null,
          isBanned: Boolean(u.isBanned),
          banReason: u.banReason || '',
          createdAt: u.createdAt,
          lastLogin: u.lastLogin,
          onlineStatus: online?.status || 'offline',
          currentRoomCode: online?.currentRoomCode || null,
        };
      });
    res.json({ success: true, total: list.length, players: list });
  });

  app.patch('/api/admin/players/:playerId', requireAdminAuth, (req, res) => {
    const playerId = String(req.params.playerId || '').trim();
    const user = userProfiles.get(playerId);
    if (!user) {
      res.status(404).json({ success: false, error: 'اللاعب غير موجود.' });
      return;
    }
    normalizeUserDiceOwnership(user);

    const body = req.body || {};
    if (typeof body.coins === 'number' && Number.isFinite(body.coins)) {
      user.coins = Math.max(0, Math.floor(body.coins));
    } else if (typeof body.coinsDelta === 'number' && Number.isFinite(body.coinsDelta)) {
      user.coins = Math.max(0, Math.floor(user.coins + body.coinsDelta));
    }

    if (typeof body.gems === 'number' && Number.isFinite(body.gems)) {
      user.gems = Math.max(0, Math.floor(body.gems));
    } else if (typeof body.gemsDelta === 'number' && Number.isFinite(body.gemsDelta)) {
      user.gems = Math.max(0, Math.floor(user.gems + body.gemsDelta));
    }

    if (typeof body.level === 'number' && Number.isFinite(body.level)) {
      user.level = Math.max(1, Math.floor(body.level));
    }
    if (typeof body.xp === 'number' && Number.isFinite(body.xp)) {
      user.xp = Math.max(0, Math.floor(body.xp));
    }
    if (typeof body.name === 'string' && body.name.trim()) {
      user.name = body.name.trim().slice(0, 40);
    }

    if (Array.isArray(body.unlockedDiceSkins)) {
      const defaultSkin = appConfigStore.getDefaultDiceSkinId();
      const validIds = new Set(appConfigStore.getPublicConfig().diceSkins.map((s) => s.id));
      user.unlockedDiceSkins = Array.from(
        new Set([
          defaultSkin,
          ...body.unlockedDiceSkins
            .map((s: unknown) => String(s || '').trim())
            .filter((s: string) => s.length > 0 && validIds.has(s)),
        ])
      );
      if (!user.unlockedDiceSkins.includes(user.equippedDiceSkinId)) {
        user.equippedDiceSkinId = defaultSkin;
      }
    }

    if (typeof body.equippedDiceSkinId === 'string' && body.equippedDiceSkinId.trim()) {
      const sid = body.equippedDiceSkinId.trim();
      if (user.unlockedDiceSkins.includes(sid)) {
        user.equippedDiceSkinId = sid;
      }
    }

    if (typeof body.isBanned === 'boolean') {
      user.isBanned = body.isBanned;
      user.banReason = body.isBanned ? String(body.banReason || '').trim().slice(0, 200) : undefined;
      user.bannedAt = body.isBanned ? Date.now() : undefined;
    }

    savePersistedUsers();
    emitPlayerBalanceSnapshot(user.id);
    res.json({ success: true, player: user });
  });

  app.post('/api/admin/players/:playerId/reward', requireAdminAuth, (req, res) => {
    const playerId = String(req.params.playerId || '').trim();
    const user = userProfiles.get(playerId);
    if (!user) {
      res.status(404).json({ success: false, error: 'اللاعب غير موجود.' });
      return;
    }
    normalizeUserDiceOwnership(user);

    const coins = Math.max(0, Math.floor(Number(req.body?.coins) || 0));
    const gems = Math.max(0, Math.floor(Number(req.body?.gems) || 0));
    const unlockSkinId = String(req.body?.unlockSkinId || '').trim();

    user.coins += coins;
    user.gems += gems;
    if (unlockSkinId && appConfigStore.getDiceSkinById(unlockSkinId)) {
      user.unlockedDiceSkins = Array.from(new Set([...user.unlockedDiceSkins, unlockSkinId]));
    }
    savePersistedUsers();
    emitPlayerBalanceSnapshot(user.id);

    res.json({
      success: true,
      granted: { coins, gems, unlockSkinId: unlockSkinId || null },
      player: user,
    });
  });

  // --- Admin Rooms Management ---
  app.get('/api/admin/rooms', requireAdminAuth, (_req, res) => {
    const roomList = Array.from(rooms.values())
      .map((r) => ({
        roomCode: r.roomCode,
        status: r.status,
        mode: r.mode,
        gameModeType: r.gameModeType,
        tableTier: r.tableTier || 'custom',
        stakeAmount: getRoomStakeAmount(r),
        stakePot: r.stakePot || 0,
        stakeSettled: Boolean(r.stakeSettled),
        turnStartTime: r.turnStartTime || 0,
        winnerName: r.winnerName || null,
        spectatorsCount: r.spectators?.length || 0,
        queuedCount: r.queuedPlayers?.length || 0,
        players: r.players.map((p) => ({
          playerId: p.playerId,
          name: p.name,
          isHost: p.isHost,
          isBot: p.isBot,
          connected: p.connected,
          assignedColors: p.assignedColors,
          stakePaid: Boolean(r.stakeContributions?.[p.playerId]),
        })),
      }))
      .sort((a, b) => (b.turnStartTime || 0) - (a.turnStartTime || 0));

    res.json({ success: true, total: roomList.length, rooms: roomList });
  });

  app.post('/api/admin/rooms/:roomCode/close', requireAdminAuth, (req, res) => {
    const code = String(req.params.roomCode || '').trim().toUpperCase();
    const state = rooms.get(code);
    if (!state) {
      res.status(404).json({ success: false, error: 'الغرفة غير موجودة.' });
      return;
    }

    clearRoomTurnTimer(code);
    clearRoomBotTimer(code);
    clearRoomAutoPassTimer(code);
    clearRoomMatchTimer(code);

    const refundedPlayers: Array<{ playerId: string; amount: number }> = [];
    if (!state.stakeSettled && state.stakeContributions) {
      for (const pid of Object.keys({ ...state.stakeContributions })) {
        const refunded = refundRoomStakeForPlayer(state, pid);
        if (refunded > 0) {
          refundedPlayers.push({ playerId: pid, amount: refunded });
          emitPlayerBalanceSnapshot(pid);
        }
      }
    }

    io.to(code).emit('room_closed_by_admin', {
      roomCode: code,
      refunded: refundedPlayers.length > 0,
      messageDarija: 'تم إغلاق هذه الغرفة من طرف الإدارة وإرجاع أي رهان غير محسوم لأصحابه.',
      messageMSA: 'تم إغلاق هذه الغرفة من قبل الإدارة وتمت إعادة الرهانات غير المحسومة.',
    });
    io.to(code).emit('room_error', {
      errorDarija: 'تم إغلاق الغرفة من طرف الإدارة.',
      errorMSA: 'تم إغلاق الغرفة من طرف الإدارة.',
    });

    rooms.delete(code);
    savePersistedRooms();

    res.json({
      success: true,
      roomCode: code,
      refundedPlayers,
    });
  });

  // --- Player Dice Skins Endpoints (Permanent Account Ownership & Sync) ---
  app.get('/api/skins/state', (req, res) => {
    const playerId = String(req.query.playerId || '').trim();
    if (!playerId) {
      res.status(400).json({ success: false, error: 'playerId is required' });
      return;
    }

    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const cfg = appConfigStore.getPublicConfig();
    res.json({
      success: true,
      playerId: user.id,
      coins: user.coins,
      gems: user.gems,
      unlockedDiceSkins: user.unlockedDiceSkins,
      equippedDiceSkinId: user.equippedDiceSkinId,
      tempDiceSkinId: user.tempDiceSkinId || null,
      diceAdProgress: user.diceAdProgress || {},
      diceChallengeStats: user.diceChallengeStats,
      availableSkins: cfg.diceSkins.filter((s) => s.enabled),
    });
  });

  app.post('/api/skins/unlock', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const skinId = String(req.body?.skinId || '').trim();
    const currency = req.body?.currency === 'gems' ? 'gems' : 'coins';
    const unlockType = req.body?.unlockType === 'temp' ? 'temp' : 'permanent';
    const roomCode = req.body?.roomCode ? String(req.body.roomCode).trim().toUpperCase() : '';

    if (!playerId || !skinId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }
    const skin = appConfigStore.getDiceSkinById(skinId);
    if (!skin) {
      res.status(404).json({ success: false, error: 'تصميم النرد المطلوب غير متاح.' });
      return;
    }

    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const isAlreadyOwned =
      skin.isDefault ||
      skin.availability === 'free' ||
      skin.unlockMethod === 'free' ||
      user.unlockedDiceSkins.includes(skinId);

    if (unlockType === 'permanent') {
      if (skin.availability === 'temporary_one_roll') {
        res.status(400).json({
          success: false,
          error: 'هذا التصميم متاح فقط للاستخدام المؤقت لرمية واحدة.',
        });
        return;
      }

      // If already owned, equip immediately without charging again
      if (isAlreadyOwned) {
        user.unlockedDiceSkins = Array.from(new Set([...user.unlockedDiceSkins, skinId]));
        user.equippedDiceSkinId = skinId;
        savePersistedUsers();
        res.json({
          success: true,
          alreadyOwned: true,
          coins: user.coins,
          gems: user.gems,
          unlockedDiceSkins: user.unlockedDiceSkins,
          equippedDiceSkinId: user.equippedDiceSkinId,
          tempDiceSkinId: user.tempDiceSkinId || null,
        });
        return;
      }

      const cost = Math.max(
        0,
        Math.floor(Number(currency === 'gems' ? skin.unlockCostGems : skin.unlockCostCoins) || 0)
      );
      if (cost > 0) {
        if (currency === 'gems') {
          if (user.gems < cost) {
            res.status(400).json({ success: false, error: 'رصيد الجواهر غير كافٍ لفتح هذا النرد.' });
            return;
          }
          user.gems = Math.max(0, user.gems - cost);
        } else {
          if (user.coins < cost) {
            res.status(400).json({ success: false, error: 'رصيد القطع الذهبية غير كافٍ لفتح هذا النرد.' });
            return;
          }
          user.coins = Math.max(0, user.coins - cost);
        }
      }
      user.unlockedDiceSkins = Array.from(new Set([...user.unlockedDiceSkins, skinId]));
      user.equippedDiceSkinId = skinId;
    } else {
      // If permanently owned, do not allow charging for temp unlock — equip for free instead
      if (isAlreadyOwned) {
        res.status(409).json({
          success: false,
          alreadyOwned: true,
          error: 'أنت تملك هذا النرد بالفعل ويمكنك تجهيزه مجاناً بدون دفع.',
          coins: user.coins,
          gems: user.gems,
          unlockedDiceSkins: user.unlockedDiceSkins,
          equippedDiceSkinId: user.equippedDiceSkinId,
          tempDiceSkinId: user.tempDiceSkinId || null,
        });
        return;
      }

      // Temporary 1-roll skin activation (25% cost of permanent if paid)
      const baseCost = Math.max(
        0,
        Math.floor(Number(currency === 'gems' ? skin.unlockCostGems : skin.unlockCostCoins) || 0)
      );
      const tempCost =
        currency === 'gems'
          ? Math.max(5, Math.round(baseCost * 0.25))
          : Math.max(100, Math.round(baseCost * 0.25));
      if (tempCost > 0) {
        if (currency === 'gems') {
          if (user.gems < tempCost) {
            res.status(400).json({ success: false, error: 'رصيد الجواهر غير كافٍ لتفعيل النرد المؤقت.' });
            return;
          }
          user.gems = Math.max(0, user.gems - tempCost);
        } else {
          if (user.coins < tempCost) {
            res.status(400).json({ success: false, error: 'رصيد القطع غير كافٍ لتفعيل النرد المؤقت.' });
            return;
          }
          user.coins = Math.max(0, user.coins - tempCost);
        }
      }
      user.tempDiceSkinId = skinId;
    }

    savePersistedUsers();
    if (roomCode && rooms.has(roomCode)) {
      const room = rooms.get(roomCode)!;
      const slot = room.players.find((p) => p.playerId === playerId);
      if (slot) {
        slot.equippedDiceSkinId = user.equippedDiceSkinId;
        slot.tempDiceSkinId = user.tempDiceSkinId || null;
        broadcastRoomState(roomCode);
      }
    }

    const onlineEntry = onlinePlayers.get(playerId);
    if (onlineEntry?.socketId) {
      io.to(onlineEntry.socketId).emit('user_skins_updated', {
        playerId: user.id,
        unlockedDiceSkins: user.unlockedDiceSkins,
        equippedDiceSkinId: user.equippedDiceSkinId,
        tempDiceSkinId: user.tempDiceSkinId || null,
      });
      io.to(onlineEntry.socketId).emit('player_balance_updated', {
        playerId: user.id,
        coins: user.coins,
        gems: user.gems,
        level: user.level,
        xp: user.xp,
        unlockedDiceSkins: user.unlockedDiceSkins,
        equippedDiceSkinId: user.equippedDiceSkinId,
      });
    }

    res.json({
      success: true,
      coins: user.coins,
      gems: user.gems,
      unlockedDiceSkins: user.unlockedDiceSkins,
      equippedDiceSkinId: user.equippedDiceSkinId,
      tempDiceSkinId: user.tempDiceSkinId || null,
    });
  });

  app.post('/api/skins/select', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const skinId = String(req.body?.skinId || '').trim();
    const roomCode = req.body?.roomCode ? String(req.body.roomCode).trim().toUpperCase() : '';

    if (!playerId || !skinId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }
    const skin = appConfigStore.getDiceSkinById(skinId);
    if (!skin) {
      res.status(404).json({ success: false, error: 'التصميم المطلوب غير متاح حالياً.' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const isPermUnlocked =
      skin.isDefault ||
      skin.availability === 'free' ||
      skin.unlockMethod === 'free' ||
      user.unlockedDiceSkins.includes(skinId);
    const isTempActive = user.tempDiceSkinId === skinId;

    if (!isPermUnlocked && !isTempActive) {
      res.status(403).json({ success: false, error: 'هذا النرد غير مفتوح لديك بعد.' });
      return;
    }

    if (isPermUnlocked) {
      user.unlockedDiceSkins = Array.from(new Set([...user.unlockedDiceSkins, skinId]));
      user.equippedDiceSkinId = skinId;
      savePersistedUsers();
    }

    if (roomCode && rooms.has(roomCode)) {
      const room = rooms.get(roomCode)!;
      const slot = room.players.find((p) => p.playerId === playerId);
      if (slot) {
        slot.equippedDiceSkinId = user.equippedDiceSkinId;
        slot.tempDiceSkinId = user.tempDiceSkinId || null;
        broadcastRoomState(roomCode);
      }
    }

    const onlineEntry = onlinePlayers.get(playerId);
    if (onlineEntry?.socketId) {
      io.to(onlineEntry.socketId).emit('user_skins_updated', {
        playerId: user.id,
        unlockedDiceSkins: user.unlockedDiceSkins,
        equippedDiceSkinId: user.equippedDiceSkinId,
        tempDiceSkinId: user.tempDiceSkinId || null,
      });
    }

    res.json({
      success: true,
      coins: user.coins,
      gems: user.gems,
      unlockedDiceSkins: user.unlockedDiceSkins,
      equippedDiceSkinId: user.equippedDiceSkinId,
      tempDiceSkinId: user.tempDiceSkinId || null,
    });
  });

  app.post('/api/skins/watch-ad', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const skinId = String(req.body?.skinId || '').trim();
    const roomCode = req.body?.roomCode ? String(req.body.roomCode).trim().toUpperCase() : '';
    const verifiedBreakStatus = String(req.body?.verifiedBreakStatus || '').trim();

    if (!playerId || !skinId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }

    if (verifiedBreakStatus !== 'viewed') {
      res.status(400).json({
        success: false,
        error: 'لم يتم التحقق من اكتمال عرض الإعلان بعد — لا يمكن احتساب التقدم.',
      });
      return;
    }

    const skin = appConfigStore.getDiceSkinById(skinId);
    if (!skin || !skin.requiredAds || skin.requiredAds <= 0) {
      res.status(404).json({ success: false, error: 'هذا التصميم غير متاح ضمن عروض الإشهارات.' });
      return;
    }

    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const alreadyOwned = user.unlockedDiceSkins.includes(skinId);
    const requiredAds = Math.max(1, Math.floor(skin.requiredAds));
    const currentCount = Math.max(0, Math.floor(Number(user.diceAdProgress?.[skinId]) || 0));
    const nextCount = alreadyOwned ? requiredAds : Math.min(requiredAds, currentCount + 1);
    user.diceAdProgress = { ...(user.diceAdProgress || {}), [skinId]: nextCount };

    let unlockedNow = false;
    if (!alreadyOwned && nextCount >= requiredAds) {
      user.unlockedDiceSkins = Array.from(new Set([...user.unlockedDiceSkins, skinId]));
      unlockedNow = true;
    }

    savePersistedUsers();

    if (roomCode && rooms.has(roomCode)) {
      const room = rooms.get(roomCode)!;
      const slot = room.players.find((p) => p.playerId === playerId);
      if (slot) {
        slot.equippedDiceSkinId = user.equippedDiceSkinId;
        broadcastRoomState(roomCode);
      }
    }

    const onlineEntry = onlinePlayers.get(playerId);
    if (onlineEntry?.socketId) {
      io.to(onlineEntry.socketId).emit('user_skins_updated', {
        playerId: user.id,
        unlockedDiceSkins: user.unlockedDiceSkins,
        equippedDiceSkinId: user.equippedDiceSkinId,
        tempDiceSkinId: user.tempDiceSkinId || null,
      });
    }

    res.json({
      success: true,
      skinId,
      watchedCount: nextCount,
      requiredAds,
      unlockedNow,
      coins: user.coins,
      gems: user.gems,
      unlockedDiceSkins: user.unlockedDiceSkins,
      equippedDiceSkinId: user.equippedDiceSkinId,
      tempDiceSkinId: user.tempDiceSkinId || null,
      diceAdProgress: user.diceAdProgress,
    });
  });

  app.post('/api/skins/claim-challenge', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const skinId = String(req.body?.skinId || '').trim();
    const roomCode = req.body?.roomCode ? String(req.body.roomCode).trim().toUpperCase() : '';
    const clientProgress = Math.max(0, Math.floor(Number(req.body?.clientProgress) || 0));

    if (!playerId || !skinId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }

    const skin = appConfigStore.getDiceSkinById(skinId);
    if (!skin || skin.unlockMethod !== 'challenge' || !skin.challengeTarget || !skin.challengePeriod || !skin.challengeMetric) {
      res.status(404).json({ success: false, error: 'تحدي النرد غير موجود.' });
      return;
    }

    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const stats = user.diceChallengeStats!;

    let serverProgress = 0;
    if (skin.challengePeriod === 'daily' && skin.challengeMetric === 'matches_played') {
      serverProgress = stats.dailyPlayed;
    } else if (skin.challengePeriod === 'daily' && skin.challengeMetric === 'matches_won') {
      serverProgress = stats.dailyWon;
    } else if (skin.challengePeriod === 'weekly' && skin.challengeMetric === 'matches_played') {
      serverProgress = stats.weeklyPlayed;
    } else if (skin.challengePeriod === 'weekly' && skin.challengeMetric === 'matches_won') {
      serverProgress = stats.weeklyWon;
    }

    const effectiveProgress = Math.max(serverProgress, clientProgress);
    const alreadyOwned = user.unlockedDiceSkins.includes(skinId);
    if (!alreadyOwned && effectiveProgress < skin.challengeTarget) {
      res.status(400).json({
        success: false,
        error: `لم يكتمل التحدي بعد (${effectiveProgress} / ${skin.challengeTarget}).`,
      });
      return;
    }

    user.unlockedDiceSkins = Array.from(new Set([...user.unlockedDiceSkins, skinId]));
    user.equippedDiceSkinId = skinId;
    savePersistedUsers();

    if (roomCode && rooms.has(roomCode)) {
      const room = rooms.get(roomCode)!;
      const slot = room.players.find((p) => p.playerId === playerId);
      if (slot) {
        slot.equippedDiceSkinId = user.equippedDiceSkinId;
        broadcastRoomState(roomCode);
      }
    }

    const onlineEntry = onlinePlayers.get(playerId);
    if (onlineEntry?.socketId) {
      io.to(onlineEntry.socketId).emit('user_skins_updated', {
        playerId: user.id,
        unlockedDiceSkins: user.unlockedDiceSkins,
        equippedDiceSkinId: user.equippedDiceSkinId,
        tempDiceSkinId: user.tempDiceSkinId || null,
      });
    }

    res.json({
      success: true,
      skinId,
      coins: user.coins,
      gems: user.gems,
      unlockedDiceSkins: user.unlockedDiceSkins,
      equippedDiceSkinId: user.equippedDiceSkinId,
      tempDiceSkinId: user.tempDiceSkinId || null,
      diceChallengeStats: user.diceChallengeStats,
    });
  });

  // --- Player Board Designs Endpoints (Permanent Account Ownership & Sync) ---
  app.get('/api/boards/state', (req, res) => {
    const playerId = String(req.query.playerId || '').trim();
    if (!playerId) {
      res.status(400).json({ success: false, error: 'playerId is required' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const cfg = appConfigStore.getPublicConfig();
    res.json({
      success: true,
      playerId: user.id,
      coins: user.coins,
      gems: user.gems,
      unlockedBoardDesigns: user.unlockedBoardDesigns || [appConfigStore.getDefaultBoardDesignId()],
      equippedBoardDesignId: user.equippedBoardDesignId || appConfigStore.getDefaultBoardDesignId(),
      boardAdProgress: user.boardAdProgress || {},
      diceChallengeStats: user.diceChallengeStats,
      availableBoards: cfg.boardDesigns.filter((b) => b.enabled),
    });
  });

  app.post('/api/boards/unlock', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const boardId = String(req.body?.boardId || '').trim();
    if (!playerId || !boardId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }
    const board = appConfigStore.getBoardDesignById(boardId);
    if (!board) {
      res.status(404).json({ success: false, error: 'تصميم الطاولة غير موجود.' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const unlocked = user.unlockedBoardDesigns || [];
    if (board.isDefault || board.unlockMethod === 'free' || unlocked.includes(boardId)) {
      res.status(409).json({
        success: false,
        alreadyOwned: true,
        error: 'هذه الطاولة مملوكة بالفعل في حسابك.',
        coins: user.coins,
        gems: user.gems,
        unlockedBoardDesigns: user.unlockedBoardDesigns,
        equippedBoardDesignId: user.equippedBoardDesignId,
      });
      return;
    }

    const cost = Math.max(0, Math.floor(Number(board.unlockCostCoins) || 0));
    if (cost > 0) {
      if (user.coins < cost) {
        res.status(400).json({ success: false, error: 'رصيد القطع الذهبية غير كافٍ لشراء هذه الطاولة.' });
        return;
      }
      user.coins = Math.max(0, user.coins - cost);
    }

    user.unlockedBoardDesigns = Array.from(new Set([...unlocked, boardId]));
    savePersistedUsers();

    const onlineEntry = onlinePlayers.get(playerId);
    if (onlineEntry?.socketId) {
      io.to(onlineEntry.socketId).emit('player_balance_updated', {
        playerId: user.id,
        coins: user.coins,
        gems: user.gems,
        level: user.level,
        xp: user.xp,
        unlockedDiceSkins: user.unlockedDiceSkins,
        equippedDiceSkinId: user.equippedDiceSkinId,
      });
    }

    res.json({
      success: true,
      coins: user.coins,
      gems: user.gems,
      unlockedBoardDesigns: user.unlockedBoardDesigns,
      equippedBoardDesignId: user.equippedBoardDesignId,
    });
  });

  app.post('/api/boards/select', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const boardId = String(req.body?.boardId || '').trim();
    if (!playerId || !boardId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }
    const board = appConfigStore.getBoardDesignById(boardId);
    if (!board) {
      res.status(404).json({ success: false, error: 'التصميم المطلوب غير متاح حالياً.' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const isOwned = board.isDefault || board.unlockMethod === 'free' || (user.unlockedBoardDesigns || []).includes(boardId);
    if (!isOwned) {
      res.status(403).json({ success: false, error: 'هذه الطاولة غير مفتوحة لديك بعد.' });
      return;
    }
    user.equippedBoardDesignId = boardId;
    savePersistedUsers();
    res.json({
      success: true,
      coins: user.coins,
      gems: user.gems,
      unlockedBoardDesigns: user.unlockedBoardDesigns,
      equippedBoardDesignId: user.equippedBoardDesignId,
    });
  });

  app.post('/api/boards/watch-ad', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const boardId = String(req.body?.boardId || '').trim();
    const verifiedBreakStatus = String(req.body?.verifiedBreakStatus || '').trim();
    if (!playerId || !boardId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }
    if (verifiedBreakStatus !== 'viewed') {
      res.status(400).json({
        success: false,
        error: 'لم يتم التحقق من اكتمال عرض الإعلان بعد — لا يمكن احتساب التقدم.',
      });
      return;
    }
    const board = appConfigStore.getBoardDesignById(boardId);
    if (!board || !board.requiredAds || board.requiredAds <= 0) {
      res.status(404).json({ success: false, error: 'هذه الطاولة غير متاحة ضمن عروض الإشهارات.' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const unlocked = user.unlockedBoardDesigns || [];
    const alreadyOwned = unlocked.includes(boardId);
    const requiredAds = Math.max(1, Math.floor(board.requiredAds));
    const currentCount = Math.max(0, Math.floor(Number(user.boardAdProgress?.[boardId]) || 0));
    const nextCount = alreadyOwned ? requiredAds : Math.min(requiredAds, currentCount + 1);
    user.boardAdProgress = { ...(user.boardAdProgress || {}), [boardId]: nextCount };

    let unlockedNow = false;
    if (!alreadyOwned && nextCount >= requiredAds) {
      user.unlockedBoardDesigns = Array.from(new Set([...unlocked, boardId]));
      unlockedNow = true;
    }
    savePersistedUsers();

    res.json({
      success: true,
      boardId,
      watchedCount: nextCount,
      requiredAds,
      unlockedNow,
      coins: user.coins,
      gems: user.gems,
      unlockedBoardDesigns: user.unlockedBoardDesigns,
      equippedBoardDesignId: user.equippedBoardDesignId,
      boardAdProgress: user.boardAdProgress,
    });
  });

  app.post('/api/boards/claim-challenge', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const boardId = String(req.body?.boardId || '').trim();
    const clientProgress = Math.max(0, Math.floor(Number(req.body?.clientProgress) || 0));
    if (!playerId || !boardId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }
    const board = appConfigStore.getBoardDesignById(boardId);
    if (!board || board.unlockMethod !== 'challenge' || !board.challengeTarget || !board.challengePeriod || !board.challengeMetric) {
      res.status(404).json({ success: false, error: 'تحدي الطاولة غير موجود.' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const stats = user.diceChallengeStats!;
    let serverProgress = 0;
    if (board.challengePeriod === 'daily' && board.challengeMetric === 'matches_played') serverProgress = stats.dailyPlayed;
    else if (board.challengePeriod === 'daily' && board.challengeMetric === 'matches_won') serverProgress = stats.dailyWon;
    else if (board.challengePeriod === 'weekly' && board.challengeMetric === 'matches_played') serverProgress = stats.weeklyPlayed;
    else if (board.challengePeriod === 'weekly' && board.challengeMetric === 'matches_won') serverProgress = stats.weeklyWon;

    const effectiveProgress = Math.max(serverProgress, clientProgress);
    const unlocked = user.unlockedBoardDesigns || [];
    const alreadyOwned = unlocked.includes(boardId);
    if (!alreadyOwned && effectiveProgress < board.challengeTarget) {
      res.status(400).json({
        success: false,
        error: `لم يكتمل التحدي بعد (${effectiveProgress} / ${board.challengeTarget}).`,
      });
      return;
    }

    user.unlockedBoardDesigns = Array.from(new Set([...unlocked, boardId]));
    user.equippedBoardDesignId = boardId;
    savePersistedUsers();

    res.json({
      success: true,
      boardId,
      coins: user.coins,
      gems: user.gems,
      unlockedBoardDesigns: user.unlockedBoardDesigns,
      equippedBoardDesignId: user.equippedBoardDesignId,
      diceChallengeStats: user.diceChallengeStats,
    });
  });

  // --- Player Pawn Designs Endpoints (Permanent Account Ownership & Sync) ---
  app.get('/api/pawns/state', (req, res) => {
    const playerId = String(req.query.playerId || '').trim();
    if (!playerId) {
      res.status(400).json({ success: false, error: 'playerId is required' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const cfg = appConfigStore.getPublicConfig();
    res.json({
      success: true,
      playerId: user.id,
      coins: user.coins,
      gems: user.gems,
      unlockedPawnSkins: user.unlockedPawnSkins || [appConfigStore.getDefaultPawnSkinId()],
      equippedPawnSkinId: user.equippedPawnSkinId || appConfigStore.getDefaultPawnSkinId(),
      pawnAdProgress: user.pawnAdProgress || {},
      diceChallengeStats: user.diceChallengeStats,
      availablePawns: cfg.pawnSkins.filter((p) => p.enabled),
    });
  });

  app.post('/api/pawns/unlock', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const pawnId = String(req.body?.pawnId || '').trim();
    if (!playerId || !pawnId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }
    const pawnSet = appConfigStore.getPawnSkinById(pawnId);
    if (!pawnSet) {
      res.status(404).json({ success: false, error: 'تصميم البيادق غير موجود.' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const unlocked = user.unlockedPawnSkins || [];
    if (pawnSet.isDefault || pawnSet.unlockMethod === 'free' || unlocked.includes(pawnId)) {
      res.status(409).json({
        success: false,
        alreadyOwned: true,
        error: 'هذه البيادق مملوكة بالفعل في حسابك.',
        coins: user.coins,
        gems: user.gems,
        unlockedPawnSkins: user.unlockedPawnSkins,
        equippedPawnSkinId: user.equippedPawnSkinId,
      });
      return;
    }

    const cost = Math.max(0, Math.floor(Number(pawnSet.unlockCostCoins) || 0));
    if (cost > 0) {
      if (user.coins < cost) {
        res.status(400).json({ success: false, error: 'رصيد القطع الذهبية غير كافٍ لشراء هذه البيادق.' });
        return;
      }
      user.coins = Math.max(0, user.coins - cost);
    }

    user.unlockedPawnSkins = Array.from(new Set([...unlocked, pawnId]));
    savePersistedUsers();

    const onlineEntry = onlinePlayers.get(playerId);
    if (onlineEntry?.socketId) {
      io.to(onlineEntry.socketId).emit('player_balance_updated', {
        playerId: user.id,
        coins: user.coins,
        gems: user.gems,
        level: user.level,
        xp: user.xp,
        unlockedDiceSkins: user.unlockedDiceSkins,
        equippedDiceSkinId: user.equippedDiceSkinId,
      });
    }

    res.json({
      success: true,
      coins: user.coins,
      gems: user.gems,
      unlockedPawnSkins: user.unlockedPawnSkins,
      equippedPawnSkinId: user.equippedPawnSkinId,
    });
  });

  app.post('/api/pawns/select', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const pawnId = String(req.body?.pawnId || '').trim();
    if (!playerId || !pawnId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }
    const pawnSet = appConfigStore.getPawnSkinById(pawnId);
    if (!pawnSet) {
      res.status(404).json({ success: false, error: 'تصميم البيادق المطلوب غير متاح حالياً.' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const isOwned = pawnSet.isDefault || pawnSet.unlockMethod === 'free' || (user.unlockedPawnSkins || []).includes(pawnId);
    if (!isOwned) {
      res.status(403).json({ success: false, error: 'هذه البيادق غير مفتوحة لديك بعد.' });
      return;
    }
    user.equippedPawnSkinId = pawnId;
    savePersistedUsers();
    res.json({
      success: true,
      coins: user.coins,
      gems: user.gems,
      unlockedPawnSkins: user.unlockedPawnSkins,
      equippedPawnSkinId: user.equippedPawnSkinId,
    });
  });

  app.post('/api/pawns/watch-ad', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const pawnId = String(req.body?.pawnId || '').trim();
    const verifiedBreakStatus = String(req.body?.verifiedBreakStatus || '').trim();
    if (!playerId || !pawnId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }
    if (verifiedBreakStatus !== 'viewed') {
      res.status(400).json({
        success: false,
        error: 'لم يتم التحقق من اكتمال عرض الإعلان بعد — لا يمكن احتساب التقدم.',
      });
      return;
    }
    const pawnSet = appConfigStore.getPawnSkinById(pawnId);
    if (!pawnSet || !pawnSet.requiredAds || pawnSet.requiredAds <= 0) {
      res.status(404).json({ success: false, error: 'هذه البيادق غير متاحة ضمن عروض الإشهارات.' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const unlocked = user.unlockedPawnSkins || [];
    const alreadyOwned = unlocked.includes(pawnId);
    const requiredAds = Math.max(1, Math.floor(pawnSet.requiredAds));
    const currentCount = Math.max(0, Math.floor(Number(user.pawnAdProgress?.[pawnId]) || 0));
    const nextCount = alreadyOwned ? requiredAds : Math.min(requiredAds, currentCount + 1);
    user.pawnAdProgress = { ...(user.pawnAdProgress || {}), [pawnId]: nextCount };

    let unlockedNow = false;
    if (!alreadyOwned && nextCount >= requiredAds) {
      user.unlockedPawnSkins = Array.from(new Set([...unlocked, pawnId]));
      unlockedNow = true;
    }
    savePersistedUsers();

    res.json({
      success: true,
      pawnId,
      watchedCount: nextCount,
      requiredAds,
      unlockedNow,
      coins: user.coins,
      gems: user.gems,
      unlockedPawnSkins: user.unlockedPawnSkins,
      equippedPawnSkinId: user.equippedPawnSkinId,
      pawnAdProgress: user.pawnAdProgress,
    });
  });

  app.post('/api/pawns/claim-challenge', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const pawnId = String(req.body?.pawnId || '').trim();
    const clientProgress = Math.max(0, Math.floor(Number(req.body?.clientProgress) || 0));
    if (!playerId || !pawnId) {
      res.status(400).json({ success: false, error: 'بيانات غير مكتملة.' });
      return;
    }
    const pawnSet = appConfigStore.getPawnSkinById(pawnId);
    if (!pawnSet || pawnSet.unlockMethod !== 'challenge' || !pawnSet.challengeTarget || !pawnSet.challengePeriod || !pawnSet.challengeMetric) {
      res.status(404).json({ success: false, error: 'تحدي البيادق غير موجود.' });
      return;
    }
    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    const stats = user.diceChallengeStats!;
    let serverProgress = 0;
    if (pawnSet.challengePeriod === 'daily' && pawnSet.challengeMetric === 'matches_played') serverProgress = stats.dailyPlayed;
    else if (pawnSet.challengePeriod === 'daily' && pawnSet.challengeMetric === 'matches_won') serverProgress = stats.dailyWon;
    else if (pawnSet.challengePeriod === 'weekly' && pawnSet.challengeMetric === 'matches_played') serverProgress = stats.weeklyPlayed;
    else if (pawnSet.challengePeriod === 'weekly' && pawnSet.challengeMetric === 'matches_won') serverProgress = stats.weeklyWon;

    const effectiveProgress = Math.max(serverProgress, clientProgress);
    const unlocked = user.unlockedPawnSkins || [];
    const alreadyOwned = unlocked.includes(pawnId);
    if (!alreadyOwned && effectiveProgress < pawnSet.challengeTarget) {
      res.status(400).json({
        success: false,
        error: `لم يكتمل التحدي بعد (${effectiveProgress} / ${pawnSet.challengeTarget}).`,
      });
      return;
    }

    user.unlockedPawnSkins = Array.from(new Set([...unlocked, pawnId]));
    user.equippedPawnSkinId = pawnId;
    savePersistedUsers();

    res.json({
      success: true,
      pawnId,
      coins: user.coins,
      gems: user.gems,
      unlockedPawnSkins: user.unlockedPawnSkins,
      equippedPawnSkinId: user.equippedPawnSkinId,
      diceChallengeStats: user.diceChallengeStats,
    });
  });

  // --- Server-Verified Rewarded Ads API (Phase 6) ---
  app.post('/api/ads/reward-session', (req, res) => {
    const playerId = String(req.body?.playerId || '').trim();
    const skinId = req.body?.skinId ? String(req.body.skinId).trim() : undefined;
    if (!playerId) {
      res.status(400).json({ success: false, error: 'معرف اللاعب مطلوب.' });
      return;
    }
    const result = appConfigStore.createAdRewardSession(playerId, skinId);
    if (!result.ok) {
      res.status(400).json({
        success: false,
        error: result.error,
        cooldownRemainingSec: result.cooldownRemainingSec,
      });
      return;
    }
    res.json({ success: true, session: result.session });
  });

  app.post('/api/ads/verify-reward', (req, res) => {
    const sessionId = String(req.body?.sessionId || '').trim();
    const playerId = String(req.body?.playerId || '').trim();
    const nonce = String(req.body?.nonce || '').trim();
    const signature = String(req.body?.signature || '').trim();
    const breakStatus = String(req.body?.breakStatus || '').trim();
    const roomCode = req.body?.roomCode ? String(req.body.roomCode).trim().toUpperCase() : '';

    const verified = appConfigStore.verifyAndConsumeAdRewardSession({
      sessionId,
      playerId,
      nonce,
      signature,
      breakStatus,
    });
    if (!verified.ok) {
      res.status(400).json({ success: false, error: verified.error });
      return;
    }

    const user = getOrCreateUserProfile(playerId);
    if (verified.rewardType === 'temp_dice_skin' && verified.skinId) {
      user.tempDiceSkinId = verified.skinId;
    } else if (verified.rewardType === 'cosmetic_coins' && verified.coinsAwarded) {
      user.coins += verified.coinsAwarded;
    }
    savePersistedUsers();

    if (roomCode && rooms.has(roomCode)) {
      const room = rooms.get(roomCode)!;
      const slot = room.players.find((p) => p.playerId === playerId);
      if (slot) {
        slot.tempDiceSkinId = user.tempDiceSkinId || null;
        broadcastRoomState(roomCode);
      }
    }

    res.json({
      success: true,
      rewardType: verified.rewardType,
      skinId: verified.skinId,
      coinsAwarded: verified.coinsAwarded || 0,
      user: {
        coins: user.coins,
        gems: user.gems,
        unlockedDiceSkins: user.unlockedDiceSkins,
        equippedDiceSkinId: user.equippedDiceSkinId,
        tempDiceSkinId: user.tempDiceSkinId || null,
      },
    });
  });

  // --- Facebook OAuth & Player Authentication API ---
  // --- Facebook OAuth & Player Authentication API ---
  const CANONICAL_PRE_REDIRECT_URI =
    'https://ais-pre-pgjnqoxdcfw3ijl2wjjkjq-599030948704.europe-west3.run.app/auth/facebook/callback';

  const getFacebookRedirectUri = (req: express.Request): string => {
    // When running in local development outside of Cloud Run:
    const host = req.get('x-forwarded-host') || req.get('host') || '';
    if (
      (host.startsWith('localhost:') || host === 'localhost' || host.startsWith('127.0.0.1')) &&
      !req.get('x-forwarded-host') &&
      !process.env.APP_URL
    ) {
      return 'http://localhost:3000/auth/facebook/callback';
    }

    // In Cloud Run (both dev and shared PRE), ALWAYS use the canonical HTTPS PRE callback
    // configured in Meta App Dashboard under Valid OAuth Redirect URIs. This guarantees:
    // 1) The redirect_uri sent to Meta /dialog/oauth matches Meta's allowlist.
    // 2) The redirect_uri sent to Meta /oauth/access_token is 100% identical.
    // 3) Never emits localhost or unallowlisted domains.
    return CANONICAL_PRE_REDIRECT_URI;
  };

  app.get('/api/auth/facebook/config', (req, res) => {
    const redirectUri = getFacebookRedirectUri(req);
    res.json({
      configured: Boolean(FB_APP_ID && FB_APP_SECRET),
      appId: FB_APP_ID || null,
      redirectUriDev: 'https://ais-dev-pgjnqoxdcfw3ijl2wjjkjq-599030948704.europe-west3.run.app/auth/facebook/callback',
      redirectUriProd: CANONICAL_PRE_REDIRECT_URI,
      currentRedirectUri: redirectUri,
    });
  });

  app.get('/api/auth/facebook/url', (req, res) => {
    const redirectUri = getFacebookRedirectUri(req);
    const clientOrigin =
      (req.query.origin as string) ||
      (req.get('referer') ? new URL(req.get('referer')!).origin : '') ||
      'https://ais-pre-pgjnqoxdcfw3ijl2wjjkjq-599030948704.europe-west3.run.app';

    if (!FB_APP_ID) {
      console.error('[Facebook OAuth Error] /api/auth/facebook/url: FACEBOOK_APP_ID is not configured');
      res.status(400).json({
        configured: false,
        error: 'FACEBOOK_APP_ID is not configured in environment variables',
        redirectUri,
        instructions: 'Set FACEBOOK_APP_ID and FACEBOOK_APP_SECRET in AI Studio environment variables',
      });
      return;
    }

    const guestPlayerId = String(req.query.playerId || '').trim();
    const stateObj = {
      origin: clientOrigin,
      guestPlayerId: guestPlayerId || undefined,
      nonce: Math.random().toString(36).substring(2, 10),
      timestamp: Date.now(),
    };
    const state = Buffer.from(JSON.stringify(stateObj)).toString('base64url');

    // Request only public_profile to eliminate "Invalid Scopes: email" warning on Meta App
    const fbAuthUrl = `https://www.facebook.com/v19.0/dialog/oauth?client_id=${FB_APP_ID}&redirect_uri=${encodeURIComponent(
      redirectUri
    )}&scope=public_profile&response_type=code&state=${state}`;

    console.log('[Facebook OAuth] Generated auth URL. redirect_uri:', redirectUri, 'origin:', clientOrigin);
    res.json({ configured: true, url: fbAuthUrl, redirectUri });
  });

  const handleFacebookInit = (req: express.Request, res: express.Response) => {
    const redirectUri = getFacebookRedirectUri(req);
    const clientOrigin =
      (req.query.origin as string) ||
      (req.get('referer') ? new URL(req.get('referer')!).origin : '') ||
      'https://ais-pre-pgjnqoxdcfw3ijl2wjjkjq-599030948704.europe-west3.run.app';

    if (!FB_APP_ID) {
      console.error('[Facebook OAuth Error] /auth/facebook: FACEBOOK_APP_ID is not configured');
      res.status(400).send('FACEBOOK_APP_ID is not configured');
      return;
    }

    const guestPlayerId = String(req.query.playerId || '').trim();
    const stateObj = {
      origin: clientOrigin,
      guestPlayerId: guestPlayerId || undefined,
      nonce: Math.random().toString(36).substring(2, 10),
      timestamp: Date.now(),
    };
    const state = Buffer.from(JSON.stringify(stateObj)).toString('base64url');
    const fbAuthUrl = `https://www.facebook.com/v19.0/dialog/oauth?client_id=${FB_APP_ID}&redirect_uri=${encodeURIComponent(
      redirectUri
    )}&scope=public_profile&response_type=code&state=${state}`;

    console.log('[Facebook OAuth] /auth/facebook redirecting to Facebook dialog with redirect_uri:', redirectUri);
    res.redirect(fbAuthUrl);
  };

  app.get('/auth/facebook', handleFacebookInit);
  app.get('/auth/facebook/', handleFacebookInit);

  const handleFacebookCallback = async (req: express.Request, res: express.Response) => {
    const code = (req.query.code as string) || '';
    const error = (req.query.error_description as string) || (req.query.error as string) || '';
    const rawState = (req.query.state as string) || '';

    let returnOrigin = 'https://ais-pre-pgjnqoxdcfw3ijl2wjjkjq-599030948704.europe-west3.run.app';
    let guestPlayerId = '';
    if (rawState) {
      try {
        const parsed = JSON.parse(Buffer.from(rawState, 'base64url').toString('utf8'));
        if (parsed.origin && typeof parsed.origin === 'string' && parsed.origin.startsWith('https://')) {
          returnOrigin = parsed.origin;
        }
        if (parsed.guestPlayerId && typeof parsed.guestPlayerId === 'string') {
          guestPlayerId = parsed.guestPlayerId.trim();
        }
      } catch {}
    }

    console.log('[Facebook OAuth Callback] Received callback. code present:', Boolean(code), 'error:', error || 'none', 'returnOrigin:', returnOrigin);

    if (error || !code) {
      const displayErr = error || 'لم يتم استلام رمز التحقق من فيسبوك';
      console.error('[Facebook OAuth Callback Error] Facebook authorization error:', {
        error: req.query.error,
        error_code: req.query.error_code,
        error_description: req.query.error_description,
        error_reason: req.query.error_reason,
      });

      res.status(400).send(`
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>خطأ في تسجيل الدخول</title>
          <style>
            body { background: #140D08; color: #FCA5A5; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; padding: 16px; box-sizing: border-box; }
            .card { background: #1E120A; border: 2px solid #EF4444; border-radius: 16px; padding: 24px; text-align: center; max-width: 380px; width: 100%; box-shadow: 0 10px 30px rgba(0,0,0,0.8); }
            a { color: #FDE68A; text-decoration: underline; display: inline-block; margin-top: 12px; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2 style="color: #F87171; margin-top: 0;">تعذر تسجيل الدخول</h2>
            <p>${displayErr}</p>
            <p style="font-size: 12px; color: #94A3B8;">جاري العودة إلى اللعبة...</p>
            <a href="${returnOrigin}">العودة إلى اللعبة الآن</a>
          </div>
          <script>
            let handled = false;
            if (window.opener && !window.opener.closed) {
              try {
                window.opener.postMessage({
                  type: 'OAUTH_AUTH_ERROR',
                  provider: 'facebook',
                  error: ${JSON.stringify(displayErr)}
                }, '*');
                handled = true;
                setTimeout(() => window.close(), 1500);
              } catch(e) {
                handled = false;
              }
            }
            if (!handled) {
              setTimeout(() => {
                window.location.href = '${returnOrigin}/?login=error&error=' + encodeURIComponent(${JSON.stringify(displayErr)});
              }, 2000);
            }
          </script>
        </body>
        </html>
      `);
      return;
    }

    try {
      const redirectUri = getFacebookRedirectUri(req);
      console.log('[Facebook OAuth Callback] Exchanging code for token with redirect_uri:', redirectUri);

      const tokenUrl = `https://graph.facebook.com/v19.0/oauth/access_token?client_id=${FB_APP_ID}&redirect_uri=${encodeURIComponent(
        redirectUri
      )}&client_secret=${FB_APP_SECRET}&code=${encodeURIComponent(code)}`;

      const tokenResp = await fetch(tokenUrl);
      const tokenData = await tokenResp.json();

      if (!tokenData.access_token) {
        console.error('[Facebook OAuth Callback Error] Token exchange response failed:', {
          httpStatus: tokenResp.status,
          errorType: tokenData.error?.type,
          errorCode: tokenData.error?.code,
          errorSubcode: tokenData.error?.error_subcode,
          errorMessage: tokenData.error?.message,
          fbtraceId: tokenData.error?.fbtrace_id,
        });
        throw new Error(tokenData.error?.message || `Failed to exchange authorization code (Error ${tokenData.error?.code || tokenResp.status})`);
      }

      console.log('[Facebook OAuth Callback] Token exchange successful. Querying user profile from Graph API...');
      // Request name, id, picture (public_profile permissions). Email optional if present
      const profileUrl = `https://graph.facebook.com/me?fields=id,name,picture.width(200).height(200)&access_token=${tokenData.access_token}`;
      const profResp = await fetch(profileUrl);
      const fbData = await profResp.json();

      if (!fbData.id) {
        console.error('[Facebook OAuth Callback Error] Profile query failed:', {
          httpStatus: profResp.status,
          error: fbData.error,
        });
        throw new Error(fbData.error?.message || 'Failed to fetch Facebook user profile');
      }

      const fbId = fbData.id;
      const fbName = fbData.name || 'لاعب فيسبوك';
      const fbEmail = fbData.email || '';
      const fbAvatar = fbData.picture?.data?.url || '👑';

      console.log('[Facebook OAuth Callback Success] Successfully authenticated user ID:', fbId, 'Name:', fbName);

      let matchedId = '';
      for (const [id, prof] of userProfiles.entries()) {
        if (prof.facebookId === fbId) {
          matchedId = id;
          break;
        }
      }

      const playerId = matchedId || `fb-user-${fbId}`;
      const existingUser = userProfiles.get(playerId);
      const guestUser = guestPlayerId && guestPlayerId !== playerId ? userProfiles.get(guestPlayerId) : undefined;
      const defaultSkin = appConfigStore.getDefaultDiceSkinId();
      const mergedSkins = Array.from(
        new Set([
          defaultSkin,
          ...(existingUser?.unlockedDiceSkins || []),
          ...(guestUser?.unlockedDiceSkins || []),
        ])
      );
      const userProfile: UserProfile = {
        id: playerId,
        facebookId: fbId,
        name: fbName,
        email: fbEmail,
        avatar: fbAvatar,
        isFacebookAuth: true,
        createdAt: existingUser?.createdAt || Date.now(),
        lastLogin: Date.now(),
        coins: existingUser?.coins ?? guestUser?.coins ?? 5200,
        gems: existingUser?.gems ?? guestUser?.gems ?? 25000,
        level: existingUser?.level ?? guestUser?.level ?? 15,
        xp: existingUser?.xp ?? guestUser?.xp ?? 24,
        unlockedDiceSkins: mergedSkins,
        equippedDiceSkinId:
          existingUser?.equippedDiceSkinId ||
          guestUser?.equippedDiceSkinId ||
          defaultSkin,
        tempDiceSkinId: existingUser?.tempDiceSkinId || guestUser?.tempDiceSkinId || null,
      };
      normalizeUserDiceOwnership(userProfile);

      userProfiles.set(playerId, userProfile);
      savePersistedUsers();

      res.setHeader(
        'Set-Cookie',
        `moroccan_parchisi_user=${encodeURIComponent(
          JSON.stringify({ id: playerId, name: fbName, avatar: fbAvatar, facebookId: fbId })
        )}; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=2592000`
      );

      res.send(`
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>تسجيل الدخول - فيسبوك</title>
          <style>
            body { background: #140D08; color: #FDE68A; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; padding: 16px; box-sizing: border-box; }
            .card { background: #1E120A; border: 2px solid #D4AF37; border-radius: 16px; padding: 24px; text-align: center; max-width: 360px; width: 100%; box-shadow: 0 10px 30px rgba(0,0,0,0.8); }
            .avatar { width: 68px; height: 68px; border-radius: 50%; border: 2px solid #D4AF37; margin: 0 auto 12px; object-fit: cover; }
            a { color: #10B981; text-decoration: underline; display: inline-block; margin-top: 12px; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="card">
            <img src="${fbAvatar}" alt="" class="avatar">
            <h2 style="margin: 0 0 6px; color: #FFF;">مرحباً ${fbName}!</h2>
            <p style="margin: 0; color: #10B981; font-weight: bold; font-size: 14px;">تم ربط حسابك بـ Facebook بنجاح 🇲🇦</p>
            <p style="font-size: 12px; color: #FDE68A; opacity: 0.8; margin-top: 8px;">جاري إغلاق النافذة والعودة إلى الطاولة...</p>
            <a href="${returnOrigin}/?login=success">العودة إلى طاولة اللعب</a>
          </div>
          <script>
            const user = ${JSON.stringify(userProfile)};
            // Immediately store in localStorage on this domain so mobile browsers retain session
            try {
              localStorage.setItem('moroccan_parchisi_fb_auth', 'true');
              localStorage.setItem('moroccan_parchisi_fb_profile', JSON.stringify(user));
              if (user.name) localStorage.setItem('moroccan_parchisi_name', user.name);
              if (user.avatar) localStorage.setItem('moroccan_parchisi_avatar', user.avatar);
              if (user.id) localStorage.setItem('moroccan_parchisi_player_id', user.id);
            } catch (e) {
              console.warn('LocalStorage save error:', e);
            }

            let notifiedOpener = false;
            if (window.opener && !window.opener.closed) {
              try {
                window.opener.postMessage({
                  type: 'OAUTH_AUTH_SUCCESS',
                  provider: 'facebook',
                  user: user
                }, '*');
                notifiedOpener = true;
                setTimeout(() => window.close(), 600);
              } catch (e) {
                notifiedOpener = false;
              }
            }

            // Fallback for iPhone Safari / mobile full window redirect
            if (!notifiedOpener) {
              setTimeout(() => {
                window.location.href = '${returnOrigin}/?login=success';
              }, 400);
            }
          </script>
        </body>
        </html>
      `);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Unknown authentication error';
      console.error('[Facebook OAuth Callback Exception]', errMsg, err);

      res.status(500).send(`
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>خطأ في تسجيل الدخول</title>
          <style>
            body { background: #140D08; color: #FCA5A5; font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; padding: 16px; box-sizing: border-box; }
            .card { background: #1E120A; border: 2px solid #EF4444; border-radius: 16px; padding: 24px; text-align: center; max-width: 380px; width: 100%; box-shadow: 0 10px 30px rgba(0,0,0,0.8); }
            a { color: #FDE68A; text-decoration: underline; display: inline-block; margin-top: 12px; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2 style="color: #F87171; margin-top: 0;">خطأ أثناء تسجيل الدخول</h2>
            <p>${errMsg}</p>
            <p style="font-size: 12px; color: #94A3B8;">جاري العودة إلى اللعبة...</p>
            <a href="${returnOrigin}">العودة إلى اللعبة</a>
          </div>
          <script>
            let notified = false;
            if (window.opener && !window.opener.closed) {
              try {
                window.opener.postMessage({
                  type: 'OAUTH_AUTH_ERROR',
                  provider: 'facebook',
                  error: ${JSON.stringify(errMsg)}
                }, '*');
                notified = true;
                setTimeout(() => window.close(), 1500);
              } catch(e) {
                notified = false;
              }
            }
            if (!notified) {
              setTimeout(() => {
                window.location.href = '${returnOrigin}/?login=error&error=' + encodeURIComponent(${JSON.stringify(errMsg)});
              }, 2000);
            }
          </script>
        </body>
        </html>
      `);
    }
  };

  app.get('/auth/facebook/callback', handleFacebookCallback);
  app.get('/auth/facebook/callback/', handleFacebookCallback);

  app.post('/api/auth/facebook/demo-login', (req, res) => {
    const { name, avatar, playerId } = req.body || {};
    const id = playerId || `fb-demo-${Date.now()}`;
    const cleanName = (name && String(name).trim()) || 'صديق فيسبوك المغربي';
    const cleanAvatar = avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150';

    const existing = userProfiles.get(id);
    const defaultSkin = appConfigStore.getDefaultDiceSkinId();
    const user: UserProfile = {
      id,
      facebookId: `fb-demo-${Date.now().toString(36)}`,
      name: cleanName,
      email: 'player@facebook.morocco',
      avatar: cleanAvatar,
      isFacebookAuth: true,
      createdAt: existing?.createdAt || Date.now(),
      lastLogin: Date.now(),
      coins: existing?.coins ?? 5200,
      gems: existing?.gems ?? 25000,
      level: existing?.level ?? 15,
      xp: existing?.xp ?? 24,
      unlockedDiceSkins: existing?.unlockedDiceSkins?.length
        ? existing.unlockedDiceSkins
        : [defaultSkin],
      equippedDiceSkinId: existing?.equippedDiceSkinId || defaultSkin,
      tempDiceSkinId: existing?.tempDiceSkinId || null,
    };

    userProfiles.set(id, user);
    savePersistedUsers();

    res.json({ success: true, user });
  });

  app.get('/api/auth/me', (req, res) => {
    const playerId = (req.query.playerId as string) || '';
    if (playerId) {
      const user = getOrCreateUserProfile(playerId);
      normalizeUserDiceOwnership(user);
      res.json({ authenticated: Boolean(user.isFacebookAuth), user });
      return;
    }
    res.json({ authenticated: false, user: null });
  });

  // --- Authoritative Player Coin & Gem Balance + Owned Skins Sync API ---
  app.get('/api/user/balance', async (req, res) => {
    const playerId = (req.query.playerId as string) || '';
    if (!playerId) {
      res.status(400).json({ success: false, error: 'MISSING_PLAYER_ID' });
      return;
    }

    const user = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(user);
    res.json({
      success: true,
      playerId: user.id,
      coins: user.coins,
      gems: user.gems,
      level: user.level,
      xp: user.xp,
      unlockedDiceSkins: user.unlockedDiceSkins,
      equippedDiceSkinId: user.equippedDiceSkinId,
      tempDiceSkinId: user.tempDiceSkinId || null,
    });
  });

  // Free refill / bonus claiming for testing purposes
  app.post('/api/user/claim-test-gems', async (req, res) => {
    const { playerId, amount } = req.body || {};
    if (!playerId) {
      res.status(400).json({ success: false, error: 'MISSING_PLAYER_ID' });
      return;
    }

    if (isDevContainerProxyActive() && PUBLIC_SHARED_URL && req.query.localOnly !== 'true') {
      try {
        const upstreamResp = await fetch(`${PUBLIC_SHARED_URL}/api/user/claim-test-gems`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: '__SECURE-aistudio_auth_token=one_token_to_rule_them_all',
          },
          body: JSON.stringify(req.body || {}),
        });
        const contentType = upstreamResp.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await upstreamResp.json();
          res.status(upstreamResp.status).json(data);
          return;
        }
      } catch {
        // Fall through to local
      }
    }

    const user = getOrCreateUserProfile(playerId);
    const addAmt = typeof amount === 'number' && amount > 0 ? Math.min(amount, 100000) : 5000;
    user.gems += addAmt;
    savePersistedUsers();
    res.json({
      success: true,
      added: addAmt,
      balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
    });
  });

  // Authoritative Store Package Purchase API (Gems, Gold Coins, and Bundles)
  app.post('/api/shop/purchase', async (req, res) => {
    const { playerId, packageId, gems, coins } = req.body || {};
    if (!playerId) {
      res.status(400).json({ success: false, error: 'MISSING_PLAYER_ID' });
      return;
    }

    const ALLOWED_STORE_PACKAGES: Record<string, { gems: number; coins: number }> = {
      // Bundles
      bundle_50: { gems: 50, coins: 1000 },
      bundle_120: { gems: 120, coins: 2000 },
      bundle_250: { gems: 250, coins: 4000 },
      bundle_600: { gems: 600, coins: 10000 },
      bundle_1250: { gems: 1250, coins: 20000 },
      bundle_2800: { gems: 2800, coins: 50000 },
      special_x2_pack: { gems: 500, coins: 10000 },
      // Gems Only
      gems_100: { gems: 100, coins: 0 },
      gems_250: { gems: 250, coins: 0 },
      gems_600: { gems: 600, coins: 0 },
      gems_1500: { gems: 1500, coins: 0 },
      gems_3500: { gems: 3500, coins: 0 },
      gems_8000: { gems: 8000, coins: 0 },
      // Gold Coins Only
      coins_5000: { gems: 0, coins: 5000 },
      coins_15000: { gems: 0, coins: 15000 },
      coins_35000: { gems: 0, coins: 35000 },
      coins_80000: { gems: 0, coins: 80000 },
      coins_200000: { gems: 0, coins: 200000 },
      coins_500000: { gems: 0, coins: 500000 },
    };

    const pkg = typeof packageId === 'string' ? ALLOWED_STORE_PACKAGES[packageId] : undefined;
    const addGems = pkg
      ? pkg.gems
      : typeof gems === 'number' && Number.isFinite(gems) && gems > 0
      ? Math.min(Math.floor(gems), 100000)
      : 0;
    const addCoins = pkg
      ? pkg.coins
      : typeof coins === 'number' && Number.isFinite(coins) && coins > 0
      ? Math.min(Math.floor(coins), 1000000)
      : 0;

    if (addGems <= 0 && addCoins <= 0) {
      res.status(400).json({ success: false, error: 'INVALID_PACKAGE' });
      return;
    }

    const user = getOrCreateUserProfile(playerId);
    user.gems += addGems;
    user.coins += addCoins;
    savePersistedUsers();

    res.json({
      success: true,
      packageId: packageId || null,
      addedGems: addGems,
      addedCoins: addCoins,
      balance: { coins: user.coins, gems: user.gems, level: user.level, xp: user.xp },
    });
  });

  // --- Authoritative Gem-Entry Table Entry API with Idempotency & Rollback ---
  app.post('/api/table/enter', async (req, res) => {
    if (isDevContainerProxyActive() && PUBLIC_SHARED_URL && req.query.localOnly !== 'true') {
      try {
        const upstreamResp = await fetch(`${PUBLIC_SHARED_URL}/api/table/enter`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: '__SECURE-aistudio_auth_token=one_token_to_rule_them_all',
          },
          body: JSON.stringify(req.body || {}),
        });
        const contentType = upstreamResp.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await upstreamResp.json();
          res.status(upstreamResp.status).json(data);
          return;
        }
      } catch {
        // Fall through to local table entry if upstream unreachable
      }
    }

    const {
      playerId,
      playerName,
      avatar,
      mode = 2,
      gameModeType,
      tableTierId = 'beginner',
      stakeGems,
      gameVariant = 'classic',
      transactionId,
      roomCode,
      turnDurationSeconds,
    } = req.body || {};

    const result = processPaidTableEntry({
      playerId,
      playerName,
      avatar,
      mode,
      gameModeType,
      tableTierId,
      stakeGems: typeof stakeGems === 'number' ? stakeGems : undefined,
      gameVariant,
      transactionId,
      roomCode,
      turnDurationSeconds: turnDurationSeconds === 15 ? 15 : turnDurationSeconds === 30 ? 30 : undefined,
    });

    if (!result.success) {
      res.status(result.error === 'INSUFFICIENT_COINS' || result.error === 'INSUFFICIENT_GEMS' ? 402 : 400).json(result);
      return;
    }

    res.json(result);
  });

  app.post('/api/auth/logout', (req, res) => {
    const { playerId } = req.body || {};
    if (playerId && userProfiles.has(playerId)) {
      const u = userProfiles.get(playerId);
      if (u) {
        u.isFacebookAuth = false;
        savePersistedUsers();
      }
    }
    res.setHeader('Set-Cookie', 'moroccan_parchisi_user=; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=0');
    res.json({ success: true });
  });

  // --- Real User Data Deletion API (Public & Self-Service) ---
  app.post('/api/user/delete-data', (req, res) => {
    const { playerId, facebookId, email } = req.body || {};
    let deletedCount = 0;
    let resolvedFbId = facebookId;

    const toDelete: string[] = [];
    for (const [id, user] of userProfiles.entries()) {
      const matchPlayer = Boolean(playerId && id === playerId);
      const matchFb = Boolean(facebookId && user.facebookId === facebookId);
      const matchEmail = Boolean(email && user.email && user.email.toLowerCase() === String(email).trim().toLowerCase());
      if (matchPlayer || matchFb || matchEmail) {
        toDelete.push(id);
        if (user.facebookId) resolvedFbId = user.facebookId;
      }
    }

    toDelete.forEach((id) => {
      userProfiles.delete(id);
      onlinePlayers.delete(id);
      deletedCount++;
    });

    if (deletedCount > 0) {
      savePersistedUsers();
    }

    const confirmationCode = `DEL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const record: DeletionRecord = {
      code: confirmationCode,
      facebookId: resolvedFbId,
      playerId: playerId || (toDelete[0] || 'manual-request'),
      status: 'completed',
      deletedAt: Date.now(),
    };
    deletionRequests.set(confirmationCode, record);
    savePersistedDeletions();

    res.setHeader('Set-Cookie', 'moroccan_parchisi_user=; Path=/; HttpOnly; SameSite=None; Secure; Max-Age=0');
    res.json({
      success: true,
      confirmationCode,
      deletedProfilesCount: deletedCount,
      message: 'تم حذف حسابك وكافة البيانات الشخصية بنجاح.',
    });
  });

  app.get('/api/user/delete-status/:code', (req, res) => {
    const code = (req.params.code || '').trim();
    const rec = deletionRequests.get(code);
    if (rec) {
      res.json({
        found: true,
        code: rec.code,
        status: rec.status,
        deletedAt: new Date(rec.deletedAt).toLocaleString(),
      });
      return;
    }
    res.json({ found: false });
  });

  // Meta / Facebook Platform Official Data Deletion Callback Webhook
  app.post('/api/auth/facebook/data-deletion', (req, res) => {
    const host = req.get('host') || '';
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    const baseUrl = `${proto}://${host}`;

    let userId = (req.body?.user_id as string) || '';
    const signedRequest = (req.body?.signed_request as string) || '';

    if (signedRequest && !userId) {
      try {
        const parts = signedRequest.split('.');
        if (parts.length === 2) {
          const payload = Buffer.from(parts[1], 'base64url').toString('utf-8');
          const data = JSON.parse(payload);
          if (data.user_id) userId = data.user_id;
        }
      } catch (err) {
        console.warn('Could not parse Facebook signed_request:', err);
      }
    }

    let deleted = false;
    for (const [id, user] of userProfiles.entries()) {
      if (userId && user.facebookId === userId) {
        userProfiles.delete(id);
        onlinePlayers.delete(id);
        deleted = true;
      }
    }
    if (deleted) savePersistedUsers();

    const confirmationCode = `FB-DEL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const record: DeletionRecord = {
      code: confirmationCode,
      facebookId: userId || 'fb-user',
      status: 'completed',
      deletedAt: Date.now(),
    };
    deletionRequests.set(confirmationCode, record);
    savePersistedDeletions();

    res.json({
      url: `${baseUrl}/delete-my-data?code=${confirmationCode}`,
      confirmation_code: confirmationCode,
    });
  });

  app.get('/api/room/:code', async (req, res) => {
    const code = (req.params.code || '').trim().toUpperCase();
    const requestPlayerId = ((req.query.playerId as string) || '').trim();

    // If running inside ais-dev preview container, check the shared public container first
    if (isDevContainerProxyActive() && PUBLIC_SHARED_URL && req.query.localOnly !== 'true' && !rooms.has(code)) {
      try {
        const upstreamUrl = `${PUBLIC_SHARED_URL}/api/room/${encodeURIComponent(code)}${
          requestPlayerId ? `?playerId=${encodeURIComponent(requestPlayerId)}` : ''
        }`;
        const upstreamResp = await fetch(upstreamUrl, {
          headers: {
            Cookie: '__SECURE-aistudio_auth_token=one_token_to_rule_them_all',
          },
        });
        const contentType = upstreamResp.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await upstreamResp.json();
          res.status(upstreamResp.status).json(data);
          return;
        }
      } catch {
        // Fall through to local lookup if upstream fetch fails
      }
    }

    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({
        exists: false,
        errorDarija: 'كود الغرفة غير صحيح أو الغرفة غير موجودة! تأكد من الكود.',
        errorMSA: 'كود الغرفة غير صحيح أو الغرفة غير موجودة! يرجى التأكد من الكود.',
      });
      return;
    }
    const humanCount = room.players.filter((p) => !p.isBot).length;
    const isAlreadyInRoom = Boolean(
      requestPlayerId && room.players.some((p) => p.playerId === requestPlayerId)
    );
    const invCfg = appConfigStore.getPublicConfig().invitations;
    const hasReplaceableSeat =
      humanCount < room.mode ||
      room.players.some((p) => !p.isHost && ((p.isBot && p.playerId !== 'guard-bot') || !p.connected));
    const hasJoinableSeat =
      isAlreadyInRoom ||
      (room.status === 'WAITING'
        ? hasReplaceableSeat
        : invCfg.allowMidMatchJoinIfSeatAvailable && hasReplaceableSeat);

    res.json({
      exists: true,
      roomCode: room.roomCode,
      mode: room.mode,
      gameModeType: room.gameModeType,
      tableTier: room.tableTier,
      stakeCurrency: room.stakeCurrency || 'coins',
      stakeAmount: getRoomStakeAmount(room),
      entryFee: getRoomStakeAmount(room),
      status: room.status,
      playerCount: humanCount,
      maxPlayers: room.mode,
      isFull: !hasJoinableSeat,
      hasJoinableSeat,
      allowSpectate: invCfg.allowSpectatorWhenFull,
      allowQueueNextMatch: invCfg.allowNextMatchQueue,
      spectatorsCount: room.spectators?.length || 0,
      queuedCount: room.queuedPlayers?.length || 0,
      hostName: room.players.find((p) => p.isHost)?.name || 'المضيف',
    });
  });

  // --- Secure Backend WebRTC TURN Credentials Generation API (Room-Authorized Players Only) ---
  app.post('/api/voice/turn-credentials', async (req, res) => {
    const rawRoomCode = (req.body?.roomCode || '').trim().toUpperCase();
    const rawPlayerId = (req.body?.playerId || '').trim();

    if (!rawRoomCode || !rawPlayerId) {
      res.status(400).json({
        success: false,
        errorDarija: 'خاص كود الغرفة ومعرف اللاعب باش يتفعل الاتصال الصوتي.',
        errorMSA: 'يرجى تحديد رمز الغرفة ومعرف اللاعب للحصول على بيانات الاتصال الصوتي.',
      });
      return;
    }

    // If running in ais-dev preview container and room is hosted on public shared container, proxy request
    if (
      isDevContainerProxyActive() &&
      PUBLIC_SHARED_URL &&
      req.query.localOnly !== 'true' &&
      !rooms.has(rawRoomCode)
    ) {
      try {
        const upstreamResp = await fetch(`${PUBLIC_SHARED_URL}/api/voice/turn-credentials`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: '__SECURE-aistudio_auth_token=one_token_to_rule_them_all',
          },
          body: JSON.stringify(req.body || {}),
        });
        const contentType = upstreamResp.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await upstreamResp.json();
          res.status(upstreamResp.status).json(data);
          return;
        }
      } catch {
        // Fall through to local validation if upstream unreachable
      }
    }

    const room = rooms.get(rawRoomCode);
    const member = room?.players.find((p) => !p.isBot && p.playerId === rawPlayerId);
    if (!room || !member) {
      res.status(403).json({
        success: false,
        errorDarija: 'ما يمكنش تحصل على إعدادات الصوت حيت ماشي عضو فهاد الغرفة!',
        errorMSA: 'غير مصرح لك بالحصول على إعدادات خادم الصوت خارج الغرفة.',
      });
      return;
    }

    const creds = await generateRoomTurnCredentials({
      roomCode: rawRoomCode,
      playerId: rawPlayerId,
    });

    res.json({
      success: true,
      roomCode: rawRoomCode,
      playerId: rawPlayerId,
      ...creds,
    });
  });

  function broadcastRoomState(roomCode: string) {
    const state = rooms.get(roomCode);
    if (!state) return;
    for (const p of state.players) {
      if (!p.isBot && p.playerId && p.playerId !== 'guard-bot' && !p.playerId.startsWith('bot-')) {
        p.gems = getOrCreateUserProfile(p.playerId).gems;
      } else {
        p.gems = p.gems ?? 5;
      }
    }
    const legalMoves =
      state.status === 'PLAYING' && (state.diceRoll !== null || state.pendingBonus > 0)
        ? getValidMovesForCurrentState(state)
        : [];
    state.currentLegalMoves = legalMoves;
    state.serverTimestamp = Date.now();
    io.to(roomCode).emit('room_state', {
      state,
      legalMoves,
      serverTimestamp: state.serverTimestamp,
    });
    savePersistedRooms();
  }

  const roomTurnTimers = new Map<string, NodeJS.Timeout>();
  const roomBotTimers = new Map<string, NodeJS.Timeout>();
  const roomAutoPassTimers = new Map<string, NodeJS.Timeout>();
  const roomMatchTimers = new Map<string, NodeJS.Timeout>();
  const roomVoiceParticipants = new Map<string, Set<string>>();

  function clearRoomBotTimer(roomCode: string) {
    const existing = roomBotTimers.get(roomCode);
    if (existing) {
      clearTimeout(existing);
      roomBotTimers.delete(roomCode);
    }
  }

  function clearRoomAutoPassTimer(roomCode: string) {
    const existing = roomAutoPassTimers.get(roomCode);
    if (existing) {
      clearTimeout(existing);
      roomAutoPassTimers.delete(roomCode);
    }
  }

  function clearRoomMatchTimer(roomCode: string) {
    const existing = roomMatchTimers.get(roomCode);
    if (existing) {
      clearTimeout(existing);
      roomMatchTimers.delete(roomCode);
    }
  }

  function emitPlayerBalanceSnapshot(playerId: string, directSocketId?: string) {
    if (!playerId || playerId === 'guard-bot' || playerId.startsWith('bot-')) return;
    const u = getOrCreateUserProfile(playerId);
    normalizeUserDiceOwnership(u);
    const payload = {
      playerId: u.id,
      coins: u.coins,
      gems: u.gems,
      level: u.level,
      xp: u.xp,
      unlockedDiceSkins: u.unlockedDiceSkins,
      equippedDiceSkinId: u.equippedDiceSkinId,
      tempDiceSkinId: u.tempDiceSkinId || null,
    };
    const targetSocketIds = new Set<string>();
    if (directSocketId && directSocketId !== 'bot') {
      targetSocketIds.add(directSocketId);
    }
    const online = onlinePlayers.get(playerId);
    if (online?.socketId) {
      targetSocketIds.add(online.socketId);
    }
    rooms.forEach((r) => {
      const slot = r.players.find((p) => p.playerId === playerId && !isActualAiBotPlayer(p));
      if (slot?.socketId && slot.socketId !== 'bot') {
        targetSocketIds.add(slot.socketId);
      }
    });
    targetSocketIds.forEach((sid) => {
      io.to(sid).emit('player_balance_updated', payload);
      io.to(sid).emit('user_skins_updated', {
        playerId: u.id,
        unlockedDiceSkins: u.unlockedDiceSkins,
        equippedDiceSkinId: u.equippedDiceSkinId,
        tempDiceSkinId: u.tempDiceSkinId || null,
      });
    });
  }

  function finalizeFinishedRoomAndSettleStakes(roomCode: string, state: GameRoomState) {
    if (!state || state.status !== 'FINISHED') return;
    const wasAlreadySettled = Boolean(state.stakeSettled);
    const summary = settleRoomCoinStakes(state);
    if (!wasAlreadySettled) {
      const winnerSet = new Set<string>(
        !state.isDraw
          ? summary?.winnerPlayerIds?.length
            ? summary.winnerPlayerIds
            : state.winnerPlayerId && state.winnerPlayerId !== 'guard-bot'
            ? [state.winnerPlayerId]
            : []
          : []
      );
      let statsUpdated = false;
      for (const p of state.players) {
        if (!p.playerId || p.playerId === 'guard-bot' || p.playerId.startsWith('bot-') || isActualAiBotSlot(p)) {
          continue;
        }
        const profile = getOrCreateUserProfile(p.playerId, p.name, p.avatar);
        normalizeUserDiceOwnership(profile);
        if (profile.diceChallengeStats) {
          profile.diceChallengeStats.dailyPlayed += 1;
          profile.diceChallengeStats.weeklyPlayed += 1;
          if (winnerSet.has(p.playerId)) {
            profile.diceChallengeStats.dailyWon += 1;
            profile.diceChallengeStats.weeklyWon += 1;
          }
          statsUpdated = true;
        }
      }

      if (!state.isDraw) {
        const eco = appConfigStore.getPublicConfig().economy;
        const bonusCoins = Math.max(0, Math.floor(Number(eco?.matchWinBonusCoins) || 0));
        const bonusXp = Math.max(0, Math.floor(Number(eco?.matchWinXp) || 0));
        if (bonusCoins > 0 || bonusXp > 0) {
          for (const wid of winnerSet) {
            const wp = userProfiles.get(wid);
            if (wp && !wid.startsWith('bot-')) {
              wp.coins += bonusCoins;
              wp.xp += bonusXp;
              if (wp.xp >= 100) {
                wp.level += Math.floor(wp.xp / 100);
                wp.xp = wp.xp % 100;
              }
              statsUpdated = true;
            }
          }
        }
      }

      if (statsUpdated) savePersistedUsers();
    }
    if (summary) {
      const humanIds = new Set<string>([
        ...state.players.filter((p) => !isActualAiBotSlot(p)).map((p) => p.playerId),
        ...Object.keys(summary.deltasByPlayerId || {}),
      ]);
      humanIds.forEach((pid) => {
        emitPlayerBalanceSnapshot(pid);
      });
    }
  }

  function handleMatchTimeExpired(roomCode: string) {
    // Match timeout disabled: matches never end by clock, only when a player finishes all pawns.
    clearRoomMatchTimer(roomCode);
    const state = rooms.get(roomCode);
    if (!state) return;
    state.matchDurationSeconds = null;
    state.matchEndsAt = null;
  }

  function scheduleRoomMatchTimer(roomCode: string) {
    // Match timeout disabled globally: always clear any lingering timer and keep no time limit.
    clearRoomMatchTimer(roomCode);
    const state = rooms.get(roomCode);
    if (!state) return;
    state.matchDurationSeconds = null;
    state.matchEndsAt = null;
  }

  function removeVoiceParticipant(roomCode: string, playerId: string, socketId?: string) {
    const normalized = (roomCode || '').trim().toUpperCase();
    const set = roomVoiceParticipants.get(normalized);
    if (set && set.has(playerId)) {
      set.delete(playerId);
      if (set.size === 0) {
        roomVoiceParticipants.delete(normalized);
      }
      io.to(normalized).emit('voice_peer_left', {
        roomCode: normalized,
        playerId,
        socketId,
      });
    }
  }

  function clearRoomTurnTimer(roomCode: string) {
    const existing = roomTurnTimers.get(roomCode);
    if (existing) {
      clearTimeout(existing);
      roomTurnTimers.delete(roomCode);
    }
  }

  // Identify whether the active player is an actual AI BOT or a human player using player type and player ID
  function isActualAiBotPlayer(player: PlayerSlot | undefined | null): boolean {
    if (!player) return false;
    return Boolean(
      player.socketId === 'bot' ||
      player.playerId?.startsWith('bot-') ||
      player.playerId === 'bot'
    );
  }

  function resetRoomTurnTimer(roomCode: string, shouldBroadcast: boolean = true) {
    clearRoomTurnTimer(roomCode);
    clearRoomBotTimer(roomCode);
    clearRoomAutoPassTimer(roomCode);
    const state = rooms.get(roomCode);
    if (!state || state.status !== 'PLAYING') return;

    const duration = state.rules?.turnDurationSeconds || state.turnDurationSeconds || 30;
    state.turnStartTime = Date.now();
    state.turnDurationSeconds = duration;
    state.stateSeq = (state.stateSeq || 0) + 1;

    const activeColor = getCurrentActiveColor(state);
    const owner = getOwnerOfColor(state, activeColor);

    if (shouldBroadcast) {
      broadcastRoomState(roomCode);
    }

    if (!owner) return;

    // Critical Rule 3 & 4:
    // If the active player is an actual AI BOT, execute its move immediately when its turn begins.
    // Do not wait for the countdown to expire.
    if (isActualAiBotPlayer(owner)) {
      const botTimer = setTimeout(() => {
        executeBotTurnAction(roomCode, activeColor, owner.playerId);
      }, 500);
      roomBotTimers.set(roomCode, botTimer);
    } else {
      // Critical Rule 1 & 4:
      // Normal human player: A real human player controls their own moves.
      // The human has the full countdown time to play.
      // Never execute a BOT move before the human’s timer expires.
      const timer = setTimeout(() => {
        handleHumanTurnTimeout(roomCode);
      }, duration * 1000);
      roomTurnTimers.set(roomCode, timer);
    }
  }

  // Critical Rule 2:
  // Human player who fails to play before timeout:
  // When the human player’s countdown reaches exactly zero, automatically trigger the BOT to play on behalf of that inactive player.
  function handleHumanTurnTimeout(roomCode: string, force: boolean = false) {
    clearRoomTurnTimer(roomCode);
    const state = rooms.get(roomCode);
    if (!state || state.status !== 'PLAYING') return;

    const activeColor = getCurrentActiveColor(state);
    const owner = getOwnerOfColor(state, activeColor);
    if (!owner) return;

    // Strict Timing Verification:
    // Never execute a BOT move before the human’s timer expires!
    if (!force) {
      const durationMs = (state.rules?.turnDurationSeconds || state.turnDurationSeconds || 30) * 1000;
      const elapsedMs = Date.now() - (state.turnStartTime || 0);
      const remainingMs = durationMs - elapsedMs;
      // Allow at most 200ms grace for network latency, but refuse if seconds remain
      if (remainingMs > 200) {
        return;
      }
    }

    // Prevent duplicate timeout events and race conditions
    if (roomBotTimers.has(roomCode)) {
      return;
    }

    const duration = state.turnDurationSeconds || 30;

    owner.isBot = true;
    if (!owner.name.includes('(آلي)')) {
      owner.name = `${owner.name} (آلي)`;
    }

    state.lastAnnouncementDarija = `سالا وقت ${owner.name} (${duration} ثانية)! الروبوت كيلعب نيابة عنه.`;
    state.lastAnnouncementMSA = `انتهى وقت ${owner.name} (${duration} ثانية)! يقوم الروبوت باللعب نيابة عنه.`;
    state.history.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      color: activeColor,
      playerName: owner.name,
      textDarija: state.lastAnnouncementDarija,
      textMSA: state.lastAnnouncementMSA,
      type: 'penalty',
    });
    if (state.history.length > 30) {
      state.history.pop();
    }
    state.stateSeq = (state.stateSeq || 0) + 1;
    broadcastRoomState(roomCode);

    // The BOT must immediately select and execute one valid move.
    // Do not wait for another countdown after the human’s time has expired.
    // The BOT plays using the inactive human player’s color and available pawns.
    executeBotTurnAction(roomCode, activeColor, owner.playerId);
  }

  // Resolve and consume 1-roll temporary dice skin if set, leaving dice RNG untouched
  function resolveAndConsumeDiceSkinForRoll(
    state: GameRoomState,
    owner: PlayerSlot
  ): string {
    const profile = !isActualAiBotPlayer(owner) ? userProfiles.get(owner.playerId) : undefined;
    const tempCandidate = owner.tempDiceSkinId || profile?.tempDiceSkinId || null;
    const equippedCandidate =
      owner.equippedDiceSkinId ||
      profile?.equippedDiceSkinId ||
      appConfigStore.getDefaultDiceSkinId();

    const chosenId = tempCandidate || equippedCandidate;
    const resolvedSkin =
      appConfigStore.getDiceSkinById(chosenId)?.id || appConfigStore.getDefaultDiceSkinId();

    state.activeDiceSkinId = resolvedSkin;

    if (tempCandidate) {
      owner.tempDiceSkinId = null;
      if (profile) {
        profile.tempDiceSkinId = null;
        savePersistedUsers();
      }
      if (owner.socketId && owner.socketId !== 'bot') {
        io.to(owner.socketId).emit('user_skins_updated', {
          playerId: owner.playerId,
          unlockedDiceSkins: profile?.unlockedDiceSkins || [appConfigStore.getDefaultDiceSkinId()],
          equippedDiceSkinId: owner.equippedDiceSkinId || profile?.equippedDiceSkinId || appConfigStore.getDefaultDiceSkinId(),
          tempDiceSkinId: null,
        });
      }
    }

    return resolvedSkin;
  }

  // Unified BOT move executor: executes one valid move following all Moroccan rules
  function executeBotTurnAction(roomCode: string, activeColor: PlayerColor, playerId: string) {
    clearRoomBotTimer(roomCode);
    clearRoomTurnTimer(roomCode);
    clearRoomAutoPassTimer(roomCode);
    const state = rooms.get(roomCode);
    if (!state || state.status !== 'PLAYING') return;
    if (getCurrentActiveColor(state) !== activeColor) return;

    const owner = getOwnerOfColor(state, activeColor);
    if (!owner) return;

    // STEP 1: ROLL DICE IF NEEDED
    if (state.diceRoll === null && state.pendingBonus === 0) {
      const diceSkinId = resolveAndConsumeDiceSkinForRoll(state, owner);
      const rollOutcome = executeDiceRoll(state);
      io.to(roomCode).emit('dice_rolled_animated', {
        rolled: rollOutcome.rolled,
        color: activeColor,
        playerId: owner.playerId,
        diceSkinId,
      });
      broadcastRoomState(roomCode);

      // A) 3 sixes penalty or auto-passed with no moves
      if (rollOutcome.autoPassedTurn) {
        if (rollOutcome.threeSixesPenaltyTriggered || state.diceRoll === null) {
          // Turn already advanced inside executeDiceRoll (e.g., 3rd 6 with penalty or forward pawn protection)
          resetRoomTurnTimer(roomCode, true);
          return;
        }
        const expectedSeq = state.stateSeq;
        const expectedTurnIndex = state.currentTurnIndex;
        const passTimer = setTimeout(() => {
          roomBotTimers.delete(roomCode);
          const s2 = rooms.get(roomCode);
          if (!s2 || s2.status !== 'PLAYING') return;
          if (s2.stateSeq !== expectedSeq || s2.currentTurnIndex !== expectedTurnIndex) return;
          if (s2.diceRoll !== null) {
            advanceTurnToNextColor(s2);
          }
          // After completing the automatic pass, advance to next player and start fresh countdown
          resetRoomTurnTimer(roomCode, true);
        }, 1100);
        roomBotTimers.set(roomCode, passTimer);
        return;
      }

      // B) Extra roll on 6 with 0 legal moves
      if (rollOutcome.legalMoves.length === 0 && !rollOutcome.autoPassedTurn) {
        const expectedSeq = state.stateSeq;
        const expectedTurnIndex = state.currentTurnIndex;
        const extraTimer = setTimeout(() => {
          roomBotTimers.delete(roomCode);
          const sExtra = rooms.get(roomCode);
          if (!sExtra || sExtra.status !== 'PLAYING') return;
          if (sExtra.stateSeq !== expectedSeq || sExtra.currentTurnIndex !== expectedTurnIndex) return;
          resetRoomTurnTimer(roomCode, true);
        }, 1100);
        roomBotTimers.set(roomCode, extraTimer);
        return;
      }
    }

    // STEP 2: SELECT AND EXECUTE VALID MOVE
    const moveTimer = setTimeout(() => {
      roomBotTimers.delete(roomCode);
      const s3 = rooms.get(roomCode);
      if (!s3 || s3.status !== 'PLAYING') return;
      if (getCurrentActiveColor(s3) !== activeColor) return;

      const legalMoves = getValidMovesForCurrentState(s3);
      if (legalMoves.length === 0) {
        advanceTurnToNextColor(s3);
        resetRoomTurnTimer(roomCode, true);
        return;
      }

      // Tangier Move Priority:
      // 1. Mandatory exits on 5
      // 2. Captures (awards +20 bonus)
      // 3. Goals (awards +10 bonus)
      // 4. Furthest pawn progress
      const exitMoves = legalMoves.filter((m) => m.isExitMove);
      const captureMoves = legalMoves.filter((m) => m.isCaptureMove);
      const goalMoves = legalMoves.filter((m) => m.isGoalEntry);
      const sortedMoves = [...legalMoves].sort((a, b) => {
        if (b.stepsUsed !== a.stepsUsed) return b.stepsUsed - a.stepsUsed;
        return (
          getPawnStepProgress(s3, b.color, b.to) -
          getPawnStepProgress(s3, a.color, a.to)
        );
      });

      const preferredCapture =
        captureMoves.find((m) => doesCaptureColorEarnExtraTurn(s3, m.color)) || captureMoves[0];

      const chosen =
        exitMoves[0] ||
        preferredCapture ||
        goalMoves[0] ||
        sortedMoves[0];

      const botMoveColor = chosen.color || activeColor;
      const moveRes = executePawnMove(s3, botMoveColor, chosen.pawnIndex, chosen.to);
      if (moveRes.success) {
        const pawnName =
          s3.pawnNames?.[`${botMoveColor}-${chosen.pawnIndex}`] ||
          getOwnerOfColor(s3, botMoveColor)?.name ||
          '';
        io.to(roomCode).emit('pawn_move_animated', {
          color: botMoveColor,
          pawnIndex: chosen.pawnIndex,
          pawnName,
          from: moveRes.fromPos,
          to: moveRes.toPos,
          path: moveRes.movedPath || [moveRes.toPos || 0],
          releasedPawnIndices: moveRes.releasedPawnIndices,
          captured: moveRes.captured,
          capturedTarget: moveRes.capturedTarget,
          stepsUsed: moveRes.stepsUsed,
          goalReached: moveRes.goalReached,
        });
      }

      if (s3.winnerPlayerId !== null || (s3.status as string) === 'FINISHED') {
        s3.winReason = s3.winReason || 'goal';
        clearRoomTurnTimer(roomCode);
        clearRoomMatchTimer(roomCode);
        clearRoomBotTimer(roomCode);
        finalizeFinishedRoomAndSettleStakes(roomCode, s3);
        broadcastRoomState(roomCode);
      } else {
        // Advance to next player or extra turn correctly
        resetRoomTurnTimer(roomCode, true);
      }
    }, 700);
    roomBotTimers.set(roomCode, moveTimer);
  }

  io.on('connection', (socket) => {
    // When running in the ais-dev preview container, relay multiplayer events to the
    // public Shared App container (ais-pre) so rooms created in preview or on external
    // phones are shared in one unified room space.
    if (
      isDevContainerProxyActive() &&
      PUBLIC_SHARED_URL &&
      socket.handshake.query?.localOnly !== 'true'
    ) {
      const upstream = createClientSocket(PUBLIC_SHARED_URL, {
        path: '/api/socket',
        transports: ['polling', 'websocket'],
        extraHeaders: {
          Cookie: '__SECURE-aistudio_auth_token=one_token_to_rule_them_all',
        },
      });

      const clientToServerEvents = [
        'create_room',
        'enter_paid_table',
        'get_player_balance',
        'join_room',
        'join_spectator',
        'leave_spectator',
        'join_next_match_queue',
        'pick_color',
        'update_rules',
        'update_turn_duration',
        'update_match_time',
        'confirm_match_ready',
        'select_dice_skin',
        'start_game',
        'roll_dice',
        'reroll_dice_with_gem',
        'move_pawn',
        'request_room_sync',
        'name_pawn',
        'apply_test_scenario',
        'restart_game',
        'leave_room',
        'player_turn_timeout',
        'send_reaction',
        'send_chat',
        'update_profile',
        'voice_join',
        'voice_leave',
        'voice_signal',
        'voice_speaking_status',
        'voice_request_ice_servers',
        'player_presence',
        'get_online_players',
        'send_friend_invite',
        'respond_friend_invite',
        'cancel_friend_invite',
      ];

      const serverToClientEvents = [
        'room_state',
        'room_joined_ack',
        'room_error',
        'room_join_options',
        'spectator_joined',
        'queued_for_next_match',
        'app_config_updated',
        'user_skins_updated',
        'match_time_expired',
        'table_entered',
        'table_entry_error',
        'player_balance_updated',
        'player_reaction',
        'chat_message',
        'profile_updated',
        'voice_peers',
        'voice_ice_servers',
        'voice_peer_joined',
        'voice_peer_left',
        'voice_signal',
        'voice_speaking_status',
        'voice_error',
        'dice_rolled_animated',
        'pawn_move_animated',
        'online_players_list',
        'incoming_friend_invite',
        'friend_invite_result',
        'friend_invite_cancelled',
        'friend_invite_sent_ack',
        'friend_invite_accepted_join',
      ];

      for (const evt of clientToServerEvents) {
        socket.on(evt, (payload: unknown) => {
          upstream.emit(evt, payload);
        });
      }

      for (const evt of serverToClientEvents) {
        upstream.on(evt, (payload: unknown) => {
          socket.emit(evt, payload);
        });
      }

      socket.on('disconnect', () => {
        upstream.disconnect();
      });

      return;
    }

    let currentRoomCode: string | null = null;
    let currentPlayerId: string | null = null;

    const provisionAndEmitTurnCredentials = async (targetRoomCode: string, targetPlayerId: string) => {
      try {
        const creds = await generateRoomTurnCredentials({
          roomCode: targetRoomCode,
          playerId: targetPlayerId,
        });
        socket.emit('voice_ice_servers', {
          roomCode: targetRoomCode,
          playerId: targetPlayerId,
          ...creds,
        });
        return creds;
      } catch {
        return null;
      }
    };

    const broadcastOnlinePlayers = () => {
      const now = Date.now();
      const list = Array.from(onlinePlayers.values()).filter((p) => now - p.lastSeen < 120000);
      io.emit('online_players_list', list);
    };

    // 0. Online Presence & Player Status Tracking
    socket.on(
      'player_presence',
      (data: {
        playerId: string;
        name: string;
        avatar: string;
        facebookId?: string;
        isFacebookAuth?: boolean;
        currentRoomCode?: string;
        inGame?: boolean;
      }) => {
        if (!data?.playerId) return;
        currentPlayerId = data.playerId;
        const status: 'online' | 'in_room' | 'in_game' = data.inGame
          ? 'in_game'
          : data.currentRoomCode
          ? 'in_room'
          : 'online';

        onlinePlayers.set(data.playerId, {
          playerId: data.playerId,
          socketId: socket.id,
          name: (data.name && String(data.name).trim()) || 'لاعب بارشيسي',
          avatar: data.avatar || '👑',
          facebookId: data.facebookId,
          isFacebookAuth: Boolean(data.isFacebookAuth),
          currentRoomCode: data.currentRoomCode,
          status,
          lastSeen: Date.now(),
        });

        broadcastOnlinePlayers();
      }
    );

    socket.on('get_online_players', () => {
      const now = Date.now();
      const list = Array.from(onlinePlayers.values()).filter((p) => now - p.lastSeen < 120000);
      socket.emit('online_players_list', list);
    });

    // 0b. Send Friend Invitation
    socket.on(
      'send_friend_invite',
      (data: {
        toPlayerId: string;
        fromPlayerId: string;
        fromPlayerName: string;
        fromPlayerAvatar: string;
        roomCode: string;
        mode?: number;
      }) => {
        if (!data?.toPlayerId || !data?.roomCode) return;
        const target = onlinePlayers.get(data.toPlayerId);
        const inviteId = `inv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

        const invite: PendingInvite = {
          inviteId,
          fromPlayerId: data.fromPlayerId,
          fromPlayerName: data.fromPlayerName || 'صديقك',
          fromPlayerAvatar: data.fromPlayerAvatar || '👑',
          toPlayerId: data.toPlayerId,
          roomCode: data.roomCode,
          mode: data.mode || 4,
          timestamp: Date.now(),
          status: 'pending',
        };

        pendingInvites.set(inviteId, invite);

        // Notify target player if currently online
        if (target?.socketId) {
          io.to(target.socketId).emit('incoming_friend_invite', invite);
        }

        // Acknowledge sender
        socket.emit('friend_invite_sent_ack', {
          inviteId,
          toPlayerId: data.toPlayerId,
          status: target ? 'delivered' : 'queued',
        });
      }
    );

    // 0c. Respond to Friend Invitation (Accept or Decline)
    socket.on(
      'respond_friend_invite',
      (data: {
        inviteId: string;
        accept: boolean;
        responderName?: string;
      }) => {
        const invite = pendingInvites.get(data.inviteId);
        if (!invite) return;

        invite.status = data.accept ? 'accepted' : 'declined';
        const sender = onlinePlayers.get(invite.fromPlayerId);

        if (sender?.socketId) {
          io.to(sender.socketId).emit('friend_invite_result', {
            inviteId: invite.inviteId,
            fromPlayerId: invite.fromPlayerId,
            toPlayerId: invite.toPlayerId,
            targetPlayerName: data.responderName || 'الصديق',
            accept: data.accept,
            roomCode: invite.roomCode,
          });
        }

        // If accepted, direct responder client to join room directly
        if (data.accept) {
          socket.emit('friend_invite_accepted_join', {
            roomCode: invite.roomCode,
          });
        }
      }
    );

    // 0d. Cancel Friend Invitation
    socket.on('cancel_friend_invite', (data: { inviteId: string; toPlayerId?: string }) => {
      const invite = pendingInvites.get(data.inviteId);
      if (invite) {
        invite.status = 'cancelled';
        const target = onlinePlayers.get(invite.toPlayerId);
        if (target?.socketId) {
          io.to(target.socketId).emit('friend_invite_cancelled', {
            inviteId: invite.inviteId,
          });
        }
      }
    });

    // 0e. Authoritative Player Balance & Owned Dice Skins Request
    socket.on('get_player_balance', ({ playerId }: { playerId: string }) => {
      if (!playerId) return;
      emitPlayerBalanceSnapshot(playerId, socket.id);
    });

    // 0f. Authoritative Paid Table Entry Socket Event
    socket.on(
      'enter_paid_table',
      ({
        playerId,
        playerName,
        avatar,
        mode = 2,
        gameModeType,
        tableTierId = 'beginner',
        stakeGems,
        gameVariant = 'classic',
        transactionId,
        roomCode,
        turnDurationSeconds,
      }: {
        playerId: string;
        playerName?: string;
        avatar?: string;
        mode: 2 | 3 | 4;
        gameModeType?: GameModeType;
        tableTierId: TableTierId;
        stakeGems?: number;
        gameVariant?: GameVariant;
        transactionId?: string;
        roomCode?: string;
        turnDurationSeconds?: 15 | 30;
      }) => {
        const result = processPaidTableEntry({
          playerId,
          playerName,
          avatar,
          mode,
          gameModeType,
          tableTierId,
          stakeGems: typeof stakeGems === 'number' ? stakeGems : undefined,
          gameVariant,
          transactionId,
          roomCode,
          socketId: socket.id,
          turnDurationSeconds: turnDurationSeconds === 15 ? 15 : turnDurationSeconds === 30 ? 30 : undefined,
        });

        if (!result.success) {
          socket.emit('table_entry_error', result);
          return;
        }

        currentRoomCode = result.roomCode!;
        currentPlayerId = playerId;
        socket.join(result.roomCode!);

        socket.emit('table_entered', result);
        socket.emit('player_balance_updated', {
          playerId,
          ...result.balance,
        });

        broadcastRoomState(result.roomCode!);
        void provisionAndEmitTurnCredentials(result.roomCode!, playerId);
      }
    );

    // 1. Create a Room (Validates & deducts coin stake if entryFee/stakeAmount > 0)
    socket.on(
      'create_room',
      ({
        playerId,
        playerName,
        avatar,
        mode,
        customRules,
        tableTier,
        entryFee,
        stakeAmount,
        gameVariant,
        gameModeType,
      }: {
        playerId: string;
        playerName: string;
        avatar?: string;
        mode: 2 | 3 | 4;
        customRules?: Partial<MoroccanRulesConfig>;
        tableTier?: string;
        entryFee?: number;
        stakeAmount?: number;
        gameVariant?: string;
        gameModeType?: GameModeType;
      }) => {
        const requestedStake = Math.max(0, Math.floor(Number(stakeAmount ?? entryFee ?? 0) || 0));
        const creatorProfile = getOrCreateUserProfile(playerId, playerName, avatar);
        if (creatorProfile.isBanned) {
          socket.emit('room_error', {
            error: 'PLAYER_BANNED',
            errorDarija: 'تم تقييد هذا الحساب من طرف الإدارة ولا يمكنه إنشاء غرف جديدة.',
            errorMSA: 'تم تعليق هذا الحساب من طرف الإدارة ولا يمكنه إنشاء غرف جديدة.',
          });
          return;
        }

        if (requestedStake > 0 && creatorProfile.coins < requestedStake) {
          const shortfall = requestedStake - creatorProfile.coins;
          const errPayload = {
            error: 'INSUFFICIENT_COINS',
            requiredCoins: requestedStake,
            currentCoins: creatorProfile.coins,
            shortfall,
            errorDarija: `ما كافينكش القطع الذهبية! خاصك ${requestedStake.toLocaleString()} قطعة ذهبية لفتح هاد الطاولة.`,
            errorMSA: `رصيد القطع الذهبية غير كافٍ! يتطلب فتح هذه الطاولة ${requestedStake.toLocaleString()} قطعة ذهبية.`,
            messageDarija: `ما كافينكش القطع الذهبية! خاصك ${requestedStake.toLocaleString()} قطعة ذهبية لفتح هاد الطاولة.`,
            messageMSA: `رصيد القطع الذهبية غير كافٍ! يتطلب فتح هذه الطاولة ${requestedStake.toLocaleString()} قطعة ذهبية.`,
          };
          socket.emit('table_entry_error', errPayload);
          socket.emit('room_error', errPayload);
          return;
        }

        const roomCode = generateRoomCode();
        const gameMode = (mode === 2 ? 2 : mode === 3 ? 3 : 4) as 2 | 3 | 4;
        const resolvedModeType: GameModeType | undefined =
          gameModeType || (gameMode === 2 ? '1v1_classic' : gameMode === 3 ? '3p_guard' : '4p_ffa');
        const gsCfg = appConfigStore.getPublicConfig().gameSettings;
        const mergedRules: Partial<MoroccanRulesConfig> = {
          ...(gsCfg
            ? {
                turnDurationSeconds: gsCfg.defaultTurnDurationSeconds,
                threeSixesPenalty: gsCfg.threeSixesPenalty,
                mandatoryCapture: gsCfg.mandatoryCapture,
                allOutSixMovesTwelve: gsCfg.allOutSixMovesTwelve,
                captureBonusSteps: gsCfg.captureBonusSteps,
                goalBonusSteps: gsCfg.goalBonusSteps,
              }
            : {}),
          ...(customRules || {}),
        };
        const state = createInitialGameState(
          roomCode,
          playerId,
          socket.id,
          playerName?.trim() || 'اللاعب 1',
          gameMode,
          mergedRules,
          resolvedModeType
        );

        if (tableTier) state.tableTier = tableTier;
        if (gameVariant) state.gameVariant = gameVariant;
        state.stakeCurrency = 'coins';
        state.stakeAmount = requestedStake;
        state.entryFee = requestedStake;
        state.stakePot = 0;
        state.stakePaidByPlayerIds = [];
        state.stakeContributions = {};
        state.stakeSettled = false;
        state.stakeSettlementSummary = null;

        if (state.players[0]) {
          if (avatar || creatorProfile.avatar) {
            state.players[0].avatar = avatar || creatorProfile.avatar;
          }
          state.players[0].equippedDiceSkinId =
            creatorProfile.equippedDiceSkinId || appConfigStore.getDefaultDiceSkinId();
          state.players[0].tempDiceSkinId = creatorProfile.tempDiceSkinId || null;
        }

        if (requestedStake > 0) {
          const charge = chargeRoomStakeForPlayer(state, playerId, requestedStake);
          if (!charge.ok) {
            socket.emit('room_error', {
              errorDarija: 'رصيد القطع الذهبية غير كافٍ!',
              errorMSA: 'رصيد القطع الذهبية غير كافٍ!',
            });
            return;
          }
        }

        rooms.set(roomCode, state);
        currentRoomCode = roomCode;
        currentPlayerId = playerId;
        socket.join(roomCode);

        if (requestedStake > 0) {
          emitPlayerBalanceSnapshot(playerId, socket.id);
        }

        broadcastRoomState(roomCode);
        void provisionAndEmitTurnCredentials(roomCode, playerId);
      }
    );

    // 2. Join or Reconnect to a Room (Supports Mid-Match Invitations, Spectators & Next-Match Queue)
    socket.on(
      'join_room',
      ({
        roomCode,
        playerId,
        playerName,
        avatar,
        preferredColor,
      }: {
        roomCode: string;
        playerId: string;
        playerName: string;
        avatar?: string;
        preferredColor?: PlayerColor;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);

        if (!state) {
          socket.emit('room_error', {
            errorDarija: 'هاد الكود ديال الغرفة ما كاينش! تأكد من الكود.',
            errorMSA: 'رمز الغرفة غير موجود! يرجى التأكد من الرمز.',
          });
          return;
        }

        const joinerProfile = getOrCreateUserProfile(playerId, playerName, avatar);
        if (joinerProfile.isBanned) {
          socket.emit('room_error', {
            error: 'PLAYER_BANNED',
            errorDarija: 'تم تقييد هذا الحساب من طرف الإدارة ولا يمكنه دخول الغرف.',
            errorMSA: 'تم تعليق هذا الحساب من طرف الإدارة ولا يمكنه الانضمام للغرف.',
          });
          return;
        }

        // Check if this player is reconnecting
        const existingPlayer = state.players.find((p) => p.playerId === playerId);
        if (existingPlayer) {
          existingPlayer.socketId = socket.id;
          existingPlayer.connected = true;
          if (existingPlayer.isBot) {
            existingPlayer.isBot = false;
            existingPlayer.name = existingPlayer.name.replace(/ \(آلي\)$/, '');
          }
          if (playerName?.trim()) {
            existingPlayer.name = playerName.trim();
          }
          if (avatar) {
            existingPlayer.avatar = avatar;
          }
          existingPlayer.equippedDiceSkinId =
            joinerProfile.equippedDiceSkinId || existingPlayer.equippedDiceSkinId;
          existingPlayer.tempDiceSkinId = joinerProfile.tempDiceSkinId || null;

          currentRoomCode = normalizedCode;
          currentPlayerId = playerId;
          socket.join(normalizedCode);
          socket.emit('room_joined_ack', {
            success: true,
            roomCode: normalizedCode,
            status: state.status,
            mode: state.mode,
            gameModeType: state.gameModeType,
            tableTier: state.tableTier,
          });
          if (
            state.status === 'PLAYING' &&
            !roomTurnTimers.has(normalizedCode) &&
            !roomBotTimers.has(normalizedCode) &&
            !roomAutoPassTimers.has(normalizedCode)
          ) {
            resetRoomTurnTimer(normalizedCode, true);
          } else {
            broadcastRoomState(normalizedCode);
          }
          void provisionAndEmitTurnCredentials(normalizedCode, playerId);
          return;
        }

        const invCfg = appConfigStore.getPublicConfig().invitations;
        const maxHumanPlayers = state.mode;
        const humanPlayers = state.players.filter((p) => !p.isBot);

        // Check replaceable seat: non-guard bot or disconnected non-host player during PLAYING
        const botSlotIdx = state.players.findIndex(
          (p) => p.isBot && p.playerId !== 'guard-bot'
        );
        const disconnectedSlotIdx =
          state.status === 'PLAYING'
            ? state.players.findIndex((p) => !p.isHost && !p.connected && p.playerId !== 'guard-bot')
            : -1;
        const hasOpenSlot =
          humanPlayers.length < maxHumanPlayers || botSlotIdx !== -1 || disconnectedSlotIdx !== -1;

        const emitJoinOptionsFallback = (reason: 'ROOM_FULL' | 'MATCH_IN_PROGRESS') => {
          const payload = {
            roomCode: normalizedCode,
            reason,
            canSpectate: invCfg.allowSpectatorWhenFull,
            canQueueNextMatch: invCfg.allowNextMatchQueue,
            hostName: state.players.find((p) => p.isHost)?.name || 'المضيف',
            playerCount: humanPlayers.length,
            maxPlayers: state.mode,
            spectatorsCount: state.spectators?.length || 0,
            queuedCount: state.queuedPlayers?.length || 0,
          };
          socket.emit('room_join_options', payload);
          socket.emit('room_error', {
            errorDarija:
              reason === 'MATCH_IN_PROGRESS'
                ? 'المباراة بدأت وما بقاش مقعد شاغر! تقدر تدخل كمشاهد أو تتسنى الماتش الجاي.'
                : 'الغرفة عامرة! ما بقاتش بلاصة خاوية.',
            errorMSA:
              reason === 'MATCH_IN_PROGRESS'
                ? 'المباراة جارية حالياً ولا يوجد مقعد متاح! يمكنك المشاهدة أو الانتظار للمباراة القادمة.'
                : 'الغرفة ممتلئة! لا توجد مقاعد شاغرة.',
          });
        };

        // Mid-match invitation rule check
        if (state.status === 'PLAYING' && (!invCfg.allowMidMatchJoinIfSeatAvailable || !hasOpenSlot)) {
          emitJoinOptionsFallback('MATCH_IN_PROGRESS');
          return;
        }

        if (state.status !== 'PLAYING' && humanPlayers.length >= maxHumanPlayers && botSlotIdx === -1) {
          emitJoinOptionsFallback('ROOM_FULL');
          return;
        }

        // Remove from spectators / queue if previously watching
        if (state.spectators) {
          state.spectators = state.spectators.filter((s) => s.playerId !== playerId);
        }
        if (state.queuedPlayers) {
          state.queuedPlayers = state.queuedPlayers.filter((q) => q.playerId !== playerId);
        }

        // Helper: validate and deduct stake (gems or coins) ONLY once for paid rooms before occupying a seat
        const ensurePaidStakeForJoiningPlayer = (): boolean => {
          const roomStake = getRoomStakeAmount(state);
          if (roomStake <= 0) return true;
          const isGemRoom = state.stakeCurrency === 'gems';
          const charge = chargeRoomStakeForPlayer(state, playerId, roomStake, isGemRoom ? 'gems' : 'coins');
          if (!charge.ok) {
            const currentBal = isGemRoom ? charge.currentGems || 0 : charge.currentCoins || 0;
            const errPayload = isGemRoom
              ? {
                  error: 'INSUFFICIENT_GEMS',
                  requiredGems: charge.requiredGems,
                  currentGems: charge.currentGems,
                  shortfall: charge.shortfall,
                  errorDarija: `ما كافينكش الجواهر لدخول هاد الطاولة! خاصك ${roomStake.toLocaleString()} جوهرة (رصيدك: ${currentBal.toLocaleString()}).`,
                  errorMSA: `رصيد الجواهر غير كافٍ للانضمام! رهان الطاولة ${roomStake.toLocaleString()} جوهرة (رصيدك: ${currentBal.toLocaleString()}).`,
                  messageDarija: `ما كافينكش الجواهر لدخول هاد الطاولة! خاصك ${roomStake.toLocaleString()} جوهرة.`,
                  messageMSA: `رصيد الجواهر غير كافٍ للانضمام لهذه الطاولة!`,
                }
              : {
                  error: 'INSUFFICIENT_COINS',
                  requiredCoins: charge.requiredCoins,
                  currentCoins: charge.currentCoins,
                  shortfall: charge.shortfall,
                  errorDarija: `ما كافينكش القطع الذهبية لدخول هاد الطاولة! خاصك ${roomStake.toLocaleString()} قطعة ذهبية (رصيدك: ${currentBal.toLocaleString()}).`,
                  errorMSA: `رصيد القطع الذهبية غير كافٍ للانضمام! رهان الطاولة ${roomStake.toLocaleString()} قطعة ذهبية (رصيدك: ${currentBal.toLocaleString()}).`,
                  messageDarija: `ما كافينكش القطع الذهبية لدخول هاد الطاولة! خاصك ${roomStake.toLocaleString()} قطعة ذهبية.`,
                  messageMSA: `رصيد القطع الذهبية غير كافٍ للانضمام لهذه الطاولة!`,
                };
            socket.emit('table_entry_error', errPayload);
            socket.emit('room_error', errPayload);
            return false;
          }
          if (charge.charged > 0) {
            emitPlayerBalanceSnapshot(playerId, socket.id);
          }
          return true;
        };

        // Seamless mid-match seat takeover (replace non-guard bot or disconnected seat without interrupting turn)
        const targetReplaceIdx = botSlotIdx !== -1 ? botSlotIdx : disconnectedSlotIdx;
        if (targetReplaceIdx !== -1) {
          if (!ensurePaidStakeForJoiningPlayer()) {
            return;
          }
          const replaced = state.players[targetReplaceIdx];
          state.players[targetReplaceIdx] = {
            playerId,
            socketId: socket.id,
            name: playerName?.trim() || `اللاعب ${targetReplaceIdx + 1}`,
            avatar: avatar || '👑',
            assignedColors: replaced.assignedColors,
            connected: true,
            isHost: replaced.isHost,
            isBot: false,
            isReady: state.status !== 'WAITING',
            capturesCount: replaced.capturesCount,
            equippedDiceSkinId: joinerProfile.equippedDiceSkinId,
            tempDiceSkinId: joinerProfile.tempDiceSkinId || null,
          };
          currentRoomCode = normalizedCode;
          currentPlayerId = playerId;
          socket.join(normalizedCode);
          state.lastAnnouncementDarija = `${state.players[targetReplaceIdx].name} انضم للمباراة في المقعد المتاح!`;
          state.lastAnnouncementMSA = `انضم ${state.players[targetReplaceIdx].name} إلى المباراة في المقعد المتاح!`;
          socket.emit('room_joined_ack', {
            success: true,
            roomCode: normalizedCode,
            status: state.status,
            mode: state.mode,
            gameModeType: state.gameModeType,
            tableTier: state.tableTier,
          });
          broadcastRoomState(normalizedCode);
          void provisionAndEmitTurnCredentials(normalizedCode, playerId);
          return;
        }

        if (humanPlayers.length >= maxHumanPlayers) {
          emitJoinOptionsFallback(state.status === 'PLAYING' ? 'MATCH_IN_PROGRESS' : 'ROOM_FULL');
          return;
        }

        if (!ensurePaidStakeForJoiningPlayer()) {
          return;
        }

        let assignedColors: PlayerColor[] = [];
        if (isOneVsOneEightPawnMode(state)) {
          const p1UsesTeam1 =
            state.players[0]?.assignedColors?.some((c) => ONE_VS_ONE_TEAM_1_COLORS.includes(c)) ?? true;
          assignedColors = p1UsesTeam1 ? [...ONE_VS_ONE_TEAM_2_COLORS] : [...ONE_VS_ONE_TEAM_1_COLORS];
        } else if (state.mode === 2) {
          const pairings = getAllocatedColorsForTwoPlayers(state.rules.twoPlayerPairing);
          const p1Primary = state.players[0]?.assignedColors?.[0];
          const p1Pair = p1Primary ? pairings.find((pair) => pair.includes(p1Primary)) : pairings[0];
          const otherPair = pairings.find((pair) => pair !== p1Pair) || pairings[1];
          assignedColors = otherPair;
        } else {
          const takenColors = new Set(state.players.flatMap((p) => p.assignedColors));
          if (preferredColor && !takenColors.has(preferredColor)) {
            assignedColors = [preferredColor];
          } else {
            const available = PLAYER_ORDER.find((c) => !takenColors.has(c)) || 'yellow';
            assignedColors = [available];
          }
        }

        state.players.push({
          playerId,
          socketId: socket.id,
          name: playerName?.trim() || `اللاعب ${humanPlayers.length + 1}`,
          avatar: avatar || '👑',
          assignedColors,
          connected: true,
          isHost: false,
          isReady: false,
          capturesCount: 0,
          equippedDiceSkinId: joinerProfile.equippedDiceSkinId,
          tempDiceSkinId: joinerProfile.tempDiceSkinId || null,
        });

        currentRoomCode = normalizedCode;
        currentPlayerId = playerId;
        socket.join(normalizedCode);

        state.lastAnnouncementDarija = `${playerName || 'لاعب جديد'} دخل للغرفة!`;
        state.lastAnnouncementMSA = `انضم ${playerName || 'لاعب جديد'} إلى الغرفة!`;

        socket.emit('room_joined_ack', {
          success: true,
          roomCode: normalizedCode,
          status: state.status,
          mode: state.mode,
          gameModeType: state.gameModeType,
          tableTier: state.tableTier,
        });
        broadcastRoomState(normalizedCode);
        void provisionAndEmitTurnCredentials(normalizedCode, playerId);
      }
    );

    // 2a. Join as Spectator or Queue for Next Match (Phase 3)
    socket.on(
      'join_spectator',
      ({
        roomCode,
        playerId,
        playerName,
        avatar,
      }: {
        roomCode: string;
        playerId: string;
        playerName?: string;
        avatar?: string;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state) {
          socket.emit('room_error', {
            errorDarija: 'الغرفة غير موجودة!',
            errorMSA: 'الغرفة غير موجودة!',
          });
          return;
        }
        const invCfg = appConfigStore.getPublicConfig().invitations;
        if (!invCfg.allowSpectatorWhenFull) {
          socket.emit('room_error', {
            errorDarija: 'وضع المشاهدة غير متاح حالياً.',
            errorMSA: 'وضع المشاهدة غير مفعل حالياً.',
          });
          return;
        }
        if (!state.spectators) state.spectators = [];
        const cleanName = playerName?.trim() || 'مشاهد';
        const existingSpec = state.spectators.find((s) => s.playerId === playerId);
        if (existingSpec) {
          existingSpec.socketId = socket.id;
          existingSpec.name = cleanName;
          if (avatar) existingSpec.avatar = avatar;
        } else {
          state.spectators.push({
            playerId,
            socketId: socket.id,
            name: cleanName,
            avatar: avatar || '👁️',
            joinedAt: Date.now(),
          });
        }
        currentRoomCode = normalizedCode;
        currentPlayerId = playerId;
        socket.join(normalizedCode);
        socket.emit('spectator_joined', {
          success: true,
          roomCode: normalizedCode,
          status: state.status,
        });
        broadcastRoomState(normalizedCode);
      }
    );

    socket.on(
      'leave_spectator',
      ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state) return;
        if (state.spectators) {
          state.spectators = state.spectators.filter((s) => s.playerId !== playerId);
        }
        if (state.queuedPlayers) {
          state.queuedPlayers = state.queuedPlayers.filter((q) => q.playerId !== playerId);
        }
        socket.leave(normalizedCode);
        broadcastRoomState(normalizedCode);
      }
    );

    socket.on(
      'join_next_match_queue',
      ({
        roomCode,
        playerId,
        playerName,
        avatar,
      }: {
        roomCode: string;
        playerId: string;
        playerName?: string;
        avatar?: string;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state) return;
        const invCfg = appConfigStore.getPublicConfig().invitations;
        if (!invCfg.allowNextMatchQueue) {
          socket.emit('room_error', {
            errorDarija: 'قائمة انتظار المباراة القادمة غير مفعلة حالياً.',
            errorMSA: 'قائمة انتظار المباراة القادمة غير مفعلة حالياً.',
          });
          return;
        }
        const cleanName = playerName?.trim() || 'لاعب منتظر';
        if (!state.queuedPlayers) state.queuedPlayers = [];
        const existingQ = state.queuedPlayers.find((q) => q.playerId === playerId);
        if (existingQ) {
          existingQ.socketId = socket.id;
          existingQ.name = cleanName;
        } else {
          state.queuedPlayers.push({
            playerId,
            socketId: socket.id,
            name: cleanName,
            avatar: avatar || '⏳',
            joinedAt: Date.now(),
          });
        }
        // Also let them spectate while waiting
        if (!state.spectators) state.spectators = [];
        if (!state.spectators.some((s) => s.playerId === playerId)) {
          state.spectators.push({
            playerId,
            socketId: socket.id,
            name: cleanName,
            avatar: avatar || '⏳',
            joinedAt: Date.now(),
          });
        }
        currentRoomCode = normalizedCode;
        currentPlayerId = playerId;
        socket.join(normalizedCode);
        socket.emit('queued_for_next_match', {
          success: true,
          roomCode: normalizedCode,
          position: state.queuedPlayers.findIndex((q) => q.playerId === playerId) + 1,
          queuedCount: state.queuedPlayers.length,
          spectatorsCount: state.spectators.length,
        });
        state.lastAnnouncementDarija = `${cleanName} تسجل في لائحة الانتظار للمباراة الجاية!`;
        state.lastAnnouncementMSA = `انضم ${cleanName} لقائمة انتظار المباراة القادمة!`;
        broadcastRoomState(normalizedCode);
      }
    );

    // 2c. Select Dice Skin via Socket.IO for live sync (Phase 2)
    socket.on(
      'select_dice_skin',
      ({
        roomCode,
        playerId,
        skinId,
      }: {
        roomCode: string;
        playerId: string;
        skinId: string;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state) return;
        const player = state.players.find((p) => p.playerId === playerId);
        if (!player) return;
        const skin = appConfigStore.getDiceSkinById(skinId);
        if (!skin) return;
        const user = getOrCreateUserProfile(playerId);
        if (
          skin.availability === 'free' ||
          user.unlockedDiceSkins.includes(skinId)
        ) {
          user.equippedDiceSkinId = skinId;
          player.equippedDiceSkinId = skinId;
          savePersistedUsers();
          broadcastRoomState(normalizedCode);
        }
      }
    );

    // 2b. Pick or Change Player Color (In WAITING state)
    socket.on(
      'pick_color',
      ({
        roomCode,
        playerId,
        color,
      }: {
        roomCode: string;
        playerId: string;
        color: PlayerColor;
      }) => {
        const normalized = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalized);
        if (!state || state.status !== 'WAITING') return;
        const player = state.players.find((p) => p.playerId === playerId);
        if (!player) return;

        const takenColors = new Set(
          state.players
            .filter((p) => p.playerId !== playerId)
            .flatMap((p) => (state.mode === 2 && !isOneVsOneEightPawnMode(state) ? [p.assignedColors[0]] : p.assignedColors))
        );

        if (takenColors.has(color)) {
          socket.emit('room_error', {
            errorDarija: 'هاد اللون مأخوذ ديجا من طرف لاعب آخر! اختار لون آخر.',
            errorMSA: 'هذا اللون مأخوذ بالفعل من لاعب آخر! اختر لوناً آخر.',
          });
          return;
        }

        if (isOneVsOneEightPawnMode(state)) {
          const pickedTeam1 = ONE_VS_ONE_TEAM_1_COLORS.includes(color);
          player.assignedColors = pickedTeam1
            ? [...ONE_VS_ONE_TEAM_1_COLORS]
            : [...ONE_VS_ONE_TEAM_2_COLORS];
          const otherPlayer = state.players.find((p) => p.playerId !== playerId);
          if (otherPlayer) {
            otherPlayer.assignedColors = pickedTeam1
              ? [...ONE_VS_ONE_TEAM_2_COLORS]
              : [...ONE_VS_ONE_TEAM_1_COLORS];
          }
        } else if (state.mode === 2) {
          const pairings = getAllocatedColorsForTwoPlayers(state.rules.twoPlayerPairing);
          const chosenPair = pairings.find((pair) => pair.includes(color)) || [color];
          const otherPair = pairings.find((pair) => !pair.includes(color)) || pairings[0];

          player.assignedColors = [color, ...chosenPair.filter((c) => c !== color)];

          const otherPlayer = state.players.find((p) => p.playerId !== playerId);
          if (otherPlayer) {
            const currentOtherPrimary = otherPlayer.assignedColors[0];
            if (currentOtherPrimary && otherPair.includes(currentOtherPrimary)) {
              otherPlayer.assignedColors = [
                currentOtherPrimary,
                ...otherPair.filter((c) => c !== currentOtherPrimary),
              ];
            } else {
              otherPlayer.assignedColors = otherPair;
            }
          }
        } else {
          player.assignedColors = [color];
        }

        broadcastRoomState(normalized);
      }
    );

    // 3. Update Room Rules or Mode (Host only while WAITING or anytime for rule tweaking)
    socket.on(
      'update_rules',
      ({
        roomCode,
        playerId,
        mode,
        rules,
      }: {
        roomCode: string;
        playerId: string;
        mode?: 2 | 4;
        rules?: Partial<MoroccanRulesConfig>;
      }) => {
        const state = rooms.get(roomCode);
        if (!state) return;
        const player = state.players.find((p) => p.playerId === playerId);
        if (!player || !player.isHost) return;

        // Lock settings once match is playing or finished
        if (state.status !== 'WAITING') {
          socket.emit('room_error', {
            errorDarija: 'القواعد مقفولة حيت الماتش ديجا بادي!',
            errorMSA: 'تم قفل الإعدادات لأن المباراة بدأت بالفعل!',
          });
          return;
        }

        if (rules) {
          state.rules = {
            ...state.rules,
            ...rules,
            allowedExitRolls: [5],
            exitRollRequired: 5,
          };
          if (rules.turnDurationSeconds) {
            const dur = Number(rules.turnDurationSeconds) === 15 ? 15 : 30;
            state.turnDurationSeconds = dur;
            state.rules.turnDurationSeconds = dur;
          }
        }

        if (mode && state.status === 'WAITING' && (mode === 2 || mode === 4)) {
          state.mode = mode;
          // Reassign colors based on mode
          if (mode === 2) {
            state.gameModeType = '1v1_classic';
            state.players = state.players.slice(0, 2);
            if (state.players[0]) state.players[0].assignedColors = [...ONE_VS_ONE_TEAM_1_COLORS];
            if (state.players[1]) state.players[1].assignedColors = [...ONE_VS_ONE_TEAM_2_COLORS];
          } else {
            state.gameModeType = '4p_ffa';
            state.matchDurationSeconds = null;
            state.matchStartedAt = null;
            state.matchEndsAt = null;
            state.players.forEach((p, idx) => {
              p.assignedColors = [PLAYER_ORDER[idx]];
            });
          }
        } else if (state.mode === 2 && rules?.twoPlayerPairing && state.status === 'WAITING') {
          if (isOneVsOneEightPawnMode(state)) {
            if (state.players[0]) state.players[0].assignedColors = [...ONE_VS_ONE_TEAM_1_COLORS];
            if (state.players[1]) state.players[1].assignedColors = [...ONE_VS_ONE_TEAM_2_COLORS];
          } else {
            const pairings = getAllocatedColorsForTwoPlayers(state.rules.twoPlayerPairing);
            if (state.players[0]) state.players[0].assignedColors = pairings[0];
            if (state.players[1]) state.players[1].assignedColors = pairings[1];
          }
        }

        broadcastRoomState(roomCode);
      }
    );

    // 3a. Pre-Game Individual Per-Turn Timer Selection (15s or 30s)
    socket.on(
      'update_turn_duration',
      ({
        roomCode,
        playerId,
        turnDurationSeconds,
      }: {
        roomCode: string;
        playerId: string;
        turnDurationSeconds: 15 | 30;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state) return;
        const player = state.players.find((p) => p.playerId === playerId);
        if (!player || !player.isHost) {
          socket.emit('room_error', {
            errorDarija: 'غير منشئ الغرفة (المضيف) يقدر يبدل وقت الدور!',
            errorMSA: 'فقط مضيف الغرفة يمكنه تعديل إعدادات مدة الدور!',
          });
          return;
        }

        if (state.status !== 'WAITING') {
          socket.emit('room_error', {
            errorDarija: 'وقت الدور مقفول حيت الماتش ديجا بادي!',
            errorMSA: 'تم قفل إعدادات مدة الدور لأن المباراة بدأت بالفعل!',
          });
          return;
        }

        const validDuration: 15 | 30 = Number(turnDurationSeconds) === 15 ? 15 : 30;
        state.turnDurationSeconds = validDuration;
        state.rules.turnDurationSeconds = validDuration;

        state.lastAnnouncementDarija = `المضيف حدد وقت الدور فـ: ${validDuration} ثانية لكل دور.`;
        state.lastAnnouncementMSA = `حدد المضيف مدة الدور: ${validDuration} ثانية لكل دور.`;

        broadcastRoomState(normalizedCode);
      }
    );

    // 3b. Pre-Game Match Time Settings (Host only while WAITING, exclusive to 1v1 mode)
    socket.on(
      'update_match_time',
      ({
        roomCode,
        playerId,
        matchDurationSeconds,
      }: {
        roomCode: string;
        playerId: string;
        matchDurationSeconds: number | null;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state) return;
        const player = state.players.find((p) => p.playerId === playerId);
        if (!player || !player.isHost) {
          socket.emit('room_error', {
            errorDarija: 'غير منشئ الغرفة (المضيف) يقدر يبدل وقت اللعب!',
            errorMSA: 'فقط مضيف الغرفة يمكنه تعديل إعدادات وقت اللعب!',
          });
          return;
        }

        if (state.status !== 'WAITING') {
          socket.emit('room_error', {
            errorDarija: 'وقت اللعب مقفول حيت الماتش ديجا بادي!',
            errorMSA: 'تم قفل إعدادات وقت اللعب لأن المباراة بدأت بالفعل!',
          });
          return;
        }

        // Match timeout is disabled: always keep unlimited match duration (win only when all pawns finish)
        state.matchDurationSeconds = null;
        state.matchStartedAt = null;
        state.matchEndsAt = null;

        // Reset non-host human readiness so neither player can secretly change duration after confirmation
        state.players.forEach((p) => {
          if (p.isHost || p.isBot) {
            p.isReady = true;
          } else {
            p.isReady = false;
          }
        });

        const labelAr = 'بدون وقت محدد';
        state.lastAnnouncementDarija = `الماتش مضبوط على: ${labelAr} (الفوز فقط بإدخال جميع البيادق).`;
        state.lastAnnouncementMSA = `المباراة مضبوطة على: ${labelAr} (الفوز فقط بإدخال جميع البيادق).`;

        broadcastRoomState(normalizedCode);
      }
    );

    // 3c. Guest / Player Readiness Confirmation on Match Time Settings
    socket.on(
      'confirm_match_ready',
      ({
        roomCode,
        playerId,
        isReady,
      }: {
        roomCode: string;
        playerId: string;
        isReady?: boolean;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state || state.status !== 'WAITING') return;
        const player = state.players.find((p) => p.playerId === playerId);
        if (!player) return;

        player.isReady = isReady !== undefined ? Boolean(isReady) : !player.isReady;
        if (player.isHost) {
          player.isReady = true;
        }

        state.lastAnnouncementDarija = player.isReady
          ? `${player.name} موافق على وقت اللعب ومستعد يبدا!`
          : `${player.name} لغى تأكيد الجاهزية مؤقتاً.`;
        state.lastAnnouncementMSA = player.isReady
          ? `وافق ${player.name} على إعدادات وقت اللعب وأكد جاهزيته!`
          : `ألغى ${player.name} تأكيد الجاهزية مؤقتاً.`;

        broadcastRoomState(normalizedCode);
      }
    );

    // 4. Fill empty seats with AI Bots or Start Game
    socket.on(
      'start_game',
      ({
        roomCode,
        playerId,
        fillWithBots,
      }: {
        roomCode: string;
        playerId: string;
        fillWithBots?: boolean;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state || state.status !== 'WAITING') return;
        const requester = state.players.find((p) => p.playerId === playerId);
        if (!requester || !requester.isHost) return;

        if (fillWithBots) {
          if (state.mode === 2 && state.players.length < 2) {
            if (isOneVsOneEightPawnMode(state)) {
              const p1UsesTeam1 =
                state.players[0]?.assignedColors?.some((c) => ONE_VS_ONE_TEAM_1_COLORS.includes(c)) ?? true;
              state.players.push({
                playerId: `bot-2`,
                socketId: 'bot',
                name: 'الروبوت المغربي (آلي)',
                assignedColors: p1UsesTeam1 ? [...ONE_VS_ONE_TEAM_2_COLORS] : [...ONE_VS_ONE_TEAM_1_COLORS],
                connected: true,
                isHost: false,
                isBot: true,
                isReady: true,
                capturesCount: 0,
              });
            } else {
              const pairings = getAllocatedColorsForTwoPlayers(state.rules.twoPlayerPairing);
              state.players.push({
                playerId: `bot-2`,
                socketId: 'bot',
                name: 'الروبوت المغربي (آلي)',
                assignedColors: pairings[1],
                connected: true,
                isHost: false,
                isBot: true,
                isReady: true,
                capturesCount: 0,
              });
            }
          } else if (state.mode === 4 && state.players.length < 4) {
            const taken = new Set(state.players.flatMap((p) => p.assignedColors));
            const botNames = ['أمين (آلي)', 'ياسين (آلي)', 'سلمى (آلي)', 'كريم (آلي)'];
            for (const color of PLAYER_ORDER) {
              if (!taken.has(color) && state.players.length < 4) {
                state.players.push({
                  playerId: `bot-${color}`,
                  socketId: 'bot',
                  name: botNames[state.players.length] || `لاعب آلي`,
                  assignedColors: [color],
                  connected: true,
                  isHost: false,
                  isBot: true,
                  isReady: true,
                  capturesCount: 0,
                });
              }
            }
          }
        }

        if (state.players.length < state.mode) {
          socket.emit('room_error', {
            errorDarija: `خاص على الأقل ${state.mode} لاعبين باش يبدا الماتش (أو فعل اللعب مع الروبوت).`,
            errorMSA: `يجب توفر ${state.mode} لاعبين لبدء المباراة (أو تفعيل اللعب مع الروبوت).`,
          });
          return;
        }

        // Verify that all non-host human players have agreed to the match time settings & confirmed readiness in 1v1 mode
        const humanGuests = state.players.filter((p) => !p.isHost && !p.isBot);
        if (isOneVsOneEightPawnMode(state) && humanGuests.length > 0 && !humanGuests.every((p) => p.isReady)) {
          socket.emit('room_error', {
            errorDarija: 'خاص الضيف يأكد الموافقة والجاهزية على إعدادات وقت اللعب قبل ما يبدا الماتش!',
            errorMSA: 'يجب أن يوافق جميع اللاعبين على إعدادات وقت اللعب وتأكيد الجاهزية قبل بدء المباراة!',
          });
          return;
        }

        if (isOneVsOneEightPawnMode(state) && state.players.length >= 2) {
          const p1Primary = state.players[0].assignedColors?.[0];
          const p1Team1 = !p1Primary || ONE_VS_ONE_TEAM_1_COLORS.includes(p1Primary);
          state.players[0].assignedColors = p1Team1
            ? [...ONE_VS_ONE_TEAM_1_COLORS]
            : [...ONE_VS_ONE_TEAM_2_COLORS];
          if (state.players[1]) {
            state.players[1].assignedColors = p1Team1
              ? [...ONE_VS_ONE_TEAM_2_COLORS]
              : [...ONE_VS_ONE_TEAM_1_COLORS];
          }
        } else if (state.mode === 2 && state.players.length >= 2) {
          const pairings = getAllocatedColorsForTwoPlayers(state.rules.twoPlayerPairing);
          const p1Primary = state.players[0].assignedColors?.[0];
          if (p1Primary) {
            const chosenPair = pairings.find((pair) => pair.includes(p1Primary)) || pairings[0];
            const otherPair = pairings.find((pair) => !pair.includes(p1Primary)) || pairings[1];
            state.players[0].assignedColors = [p1Primary, ...chosenPair.filter((c) => c !== p1Primary)];
            if (state.players[1]) {
              const p2Primary = state.players[1].assignedColors?.[0];
              if (p2Primary && otherPair.includes(p2Primary)) {
                state.players[1].assignedColors = [p2Primary, ...otherPair.filter((c) => c !== p2Primary)];
              } else {
                state.players[1].assignedColors = otherPair;
              }
            }
          } else {
            if (state.players[0]) state.players[0].assignedColors = pairings[0];
            if (state.players[1]) state.players[1].assignedColors = pairings[1];
          }
        }

        state.status = 'PLAYING';
        state.isDraw = false;
        state.winReason = undefined;
        state.matchTimeResultBreakdown = undefined;
        state.matchDurationSeconds = null;
        state.matchStartedAt = Date.now();
        state.matchEndsAt = null;
        state.currentTurnIndex = getStartingTurnIndexForMatch(state);
        state.stateSeq = (state.stateSeq || 0) + 1;
        state.diceRoll = null;
        state.pendingBonus = 0;
        state.consecutiveSixes = 0;
        const startingColor = getCurrentActiveColor(state);
        const startingMeta = COLOR_CONFIG[startingColor];
        state.lastAnnouncementDarija = `بدا الماتش! النوبة الأولى عند ${startingMeta.nameDarija} يرمي النرد.`;
        resetRoomTurnTimer(normalizedCode);
        broadcastRoomState(normalizedCode);
        scheduleRoomMatchTimer(normalizedCode);
      }
    );

    // 4b. Lightweight Authoritative Room Sync (after reconnect / mobile background resume / fail-safe recovery)
    socket.on(
      'request_room_sync',
      ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state) return;

        const member = state.players.find((p) => p.playerId === playerId);
        const spec = state.spectators?.find((s) => s.playerId === playerId);
        if (!member && !spec) return;

        if (member && !isActualAiBotPlayer(member)) {
          member.socketId = socket.id;
          member.connected = true;
          if (member.isBot) {
            member.isBot = false;
            member.name = member.name.replace(/ \(آلي\)$/, '').trim();
          }
        } else if (spec) {
          spec.socketId = socket.id;
        }

        currentRoomCode = normalizedCode;
        currentPlayerId = playerId;
        socket.join(normalizedCode);

        const legalMoves =
          state.status === 'PLAYING' && (state.diceRoll !== null || state.pendingBonus > 0)
            ? getValidMovesForCurrentState(state)
            : [];
        state.currentLegalMoves = legalMoves;
        state.serverTimestamp = Date.now();
        socket.emit('room_state', {
          state,
          legalMoves,
          serverTimestamp: state.serverTimestamp,
        });

        if (
          state.status === 'PLAYING' &&
          !roomTurnTimers.has(normalizedCode) &&
          !roomBotTimers.has(normalizedCode) &&
          !roomAutoPassTimers.has(normalizedCode)
        ) {
          resetRoomTurnTimer(normalizedCode, true);
        }
      }
    );

    // 5. Roll Dice
    socket.on(
      'roll_dice',
      ({
        roomCode,
        playerId,
        forcedValue,
      }: {
        roomCode: string;
        playerId: string;
        forcedValue?: number; // Supported in interactive rule tester / practice mode
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state || state.status !== 'PLAYING') return;

        const emitSyncToCaller = () => {
          const legalMoves =
            state.status === 'PLAYING' && (state.diceRoll !== null || state.pendingBonus > 0)
              ? getValidMovesForCurrentState(state)
              : [];
          state.currentLegalMoves = legalMoves;
          state.serverTimestamp = Date.now();
          socket.emit('room_state', {
            state,
            legalMoves,
            serverTimestamp: state.serverTimestamp,
          });
        };

        const activeColor = getCurrentActiveColor(state);
        const owner = getOwnerOfColor(state, activeColor);

        if (!owner || owner.playerId !== playerId) {
          socket.emit('room_error', {
            errorDarija: 'ماشي نوبتك دابا! تسنى نوبتك.',
            errorMSA: 'ليس دورك الآن! انتظر دورك.',
          });
          emitSyncToCaller();
          return;
        }

        // Re-bind caller socket to the room immediately so reconnects never miss roll/state broadcasts
        if (!isActualAiBotPlayer(owner)) {
          owner.socketId = socket.id;
          owner.connected = true;
          currentRoomCode = normalizedCode;
          currentPlayerId = playerId;
          socket.join(normalizedCode);
          if (owner.isBot) {
            owner.isBot = false;
            owner.name = owner.name.replace(/ \(آلي\)$/, '').trim();
          }
        }

        clearRoomBotTimer(normalizedCode);
        clearRoomAutoPassTimer(normalizedCode);

        if (state.diceRoll !== null || state.pendingBonus > 0) {
          socket.emit('room_error', {
            errorDarija: 'راك رميتي النرد! اختار البيذق اللي بغيتي تحرك.',
            errorMSA: 'لقد رميت النرد بالفعل! اختر البيدق للتحرك.',
          });
          emitSyncToCaller();
          return;
        }

        const diceSkinId = resolveAndConsumeDiceSkinForRoll(state, owner);
        const outcome = executeDiceRoll(state, forcedValue);
        io.to(normalizedCode).emit('dice_rolled_animated', {
          rolled: outcome.rolled,
          color: activeColor,
          playerId,
          diceSkinId,
        });
        broadcastRoomState(normalizedCode);

        if (outcome.threeSixesPenaltyTriggered || (outcome.autoPassedTurn && state.diceRoll === null)) {
          if (outcome.blockedByThirdSix && (outcome.returnGazeMessageDarija || outcome.returnGazeMessageMSA)) {
            socket.emit('room_error', {
              errorDarija: outcome.returnGazeMessageDarija || '6 الثالثة! رجع النظر ديالك، سالات الفرصة وما كاينش معاودة للضرب.',
              errorMSA: outcome.returnGazeMessageMSA || 'السادسة الثالثة! أعد النظر، انتهت الفرصة ولا توجد إعادة للرمي.',
            });
          }
          // The 3rd consecutive 6 already advanced the turn authoritatively inside executeDiceRoll
          resetRoomTurnTimer(normalizedCode, true);
        } else if (outcome.autoPassedTurn) {
          // 0 legal moves (non-6 or 1st/2nd 6 with no pawn ever released):
          // Clear current turn timer immediately so human timeout cannot collide during display delay,
          // and guard the tracked auto-pass timer with exact stateSeq & turnIndex.
          clearRoomTurnTimer(normalizedCode);
          const expectedSeq = state.stateSeq;
          const expectedTurnIndex = state.currentTurnIndex;
          const autoPassTimer = setTimeout(() => {
            roomAutoPassTimers.delete(normalizedCode);
            const current = rooms.get(normalizedCode);
            if (!current || current.status !== 'PLAYING') return;
            if (current.stateSeq !== expectedSeq || current.currentTurnIndex !== expectedTurnIndex) {
              return;
            }
            if (current.diceRoll !== null) {
              advanceTurnToNextColor(current);
            }
            resetRoomTurnTimer(normalizedCode, true);
          }, 1300);
          roomAutoPassTimers.set(normalizedCode, autoPassTimer);
        } else if (outcome.legalMoves.length === 0) {
          // Extra roll on 6 granted with 0 pawns movable! Fresh countdown starts, Auto Play waits for timeout
          resetRoomTurnTimer(normalizedCode, true);
        }
      }
    );

    // 5b. Re-roll Dice with 1 Gem
    socket.on(
      'reroll_dice_with_gem',
      ({
        roomCode,
        playerId,
      }: {
        roomCode: string;
        playerId: string;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state || state.status !== 'PLAYING') return;

        const emitSyncToCaller = () => {
          const legalMoves =
            state.status === 'PLAYING' && (state.diceRoll !== null || state.pendingBonus > 0)
              ? getValidMovesForCurrentState(state)
              : [];
          state.currentLegalMoves = legalMoves;
          state.serverTimestamp = Date.now();
          socket.emit('room_state', {
            state,
            legalMoves,
            serverTimestamp: state.serverTimestamp,
          });
        };

        const activeColor = getCurrentActiveColor(state);
        const owner = getOwnerOfColor(state, activeColor);

        if (!owner || owner.playerId !== playerId) {
          socket.emit('room_error', {
            errorDarija: 'ماشي نوبتك دابا! تسنى نوبتك.',
            errorMSA: 'ليس دورك الآن! انتظر دورك.',
          });
          emitSyncToCaller();
          return;
        }

        if (!isActualAiBotPlayer(owner)) {
          owner.socketId = socket.id;
          owner.connected = true;
          currentRoomCode = normalizedCode;
          currentPlayerId = playerId;
          socket.join(normalizedCode);
        }

        clearRoomBotTimer(normalizedCode);
        clearRoomAutoPassTimer(normalizedCode);

        if (state.diceRoll === null || state.pendingBonus > 0) {
          socket.emit('room_error', {
            errorDarija: 'خاصك ترمي النرد أولاً قبل إعادة الرمي بالجوهرة!',
            errorMSA: 'يجب رمي النرد أولاً قبل استخدام جوهرة لإعادة الرمي!',
          });
          emitSyncToCaller();
          return;
        }

        const user = getOrCreateUserProfile(playerId);
        if (user.gems < 1) {
          socket.emit('room_error', {
            errorDarija: 'ما عندكش جواهر كافية لإعادة الرمي! خاصك 1 جوهرة.',
            errorMSA: 'لا تملك جواهر كافية لإعادة الرمي! يلزم 1 جوهرة.',
          });
          emitSyncToCaller();
          return;
        }

        user.gems -= 1;
        savePersistedUsers();
        owner.gems = user.gems;
        emitPlayerBalanceSnapshot(playerId, socket.id);

        if (state.diceRoll === 6 && state.consecutiveSixes > 0) {
          state.consecutiveSixes = Math.max(0, state.consecutiveSixes - 1);
        }
        state.diceRoll = null;

        state.history.unshift({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: Date.now(),
          color: activeColor,
          playerName: owner.name,
          textDarija: `${COLOR_CONFIG[activeColor].nameDarija} استعمل 1 💎 باش يعاود يرمي النرد!`,
          textMSA: `استخدم ${COLOR_CONFIG[activeColor].nameMSA} 1 💎 لإعادة رمي النرد!`,
          type: 'roll',
        });
        if (state.history.length > 30) {
          state.history = state.history.slice(0, 30);
        }

        const diceSkinId = resolveAndConsumeDiceSkinForRoll(state, owner);
        const outcome = executeDiceRoll(state);
        io.to(normalizedCode).emit('dice_rolled_animated', {
          rolled: outcome.rolled,
          color: activeColor,
          playerId,
          diceSkinId,
        });
        broadcastRoomState(normalizedCode);

        if (outcome.threeSixesPenaltyTriggered || (outcome.autoPassedTurn && state.diceRoll === null)) {
          resetRoomTurnTimer(normalizedCode, true);
        } else if (outcome.autoPassedTurn) {
          clearRoomTurnTimer(normalizedCode);
          const expectedSeq = state.stateSeq;
          const expectedTurnIndex = state.currentTurnIndex;
          const autoPassTimer = setTimeout(() => {
            roomAutoPassTimers.delete(normalizedCode);
            const current = rooms.get(normalizedCode);
            if (!current || current.status !== 'PLAYING') return;
            if (current.stateSeq !== expectedSeq || current.currentTurnIndex !== expectedTurnIndex) {
              return;
            }
            if (current.diceRoll !== null) {
              advanceTurnToNextColor(current);
            }
            resetRoomTurnTimer(normalizedCode, true);
          }, 1300);
          roomAutoPassTimers.set(normalizedCode, autoPassTimer);
        } else {
          resetRoomTurnTimer(normalizedCode, true);
        }
      }
    );

    // 6. Move a Pawn
    socket.on(
      'move_pawn',
      ({
        roomCode,
        playerId,
        color,
        pawnIndex,
        targetPos,
      }: {
        roomCode: string;
        playerId: string;
        color: PlayerColor;
        pawnIndex: number;
        targetPos?: number;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state || state.status !== 'PLAYING') return;

        const activeColor = getCurrentActiveColor(state);
        // Deduplicate repeated socket events or reconnect retries:
        // If this exact pawn has already moved to targetPos on the most recent action, ignore duplicate packet
        if (
          targetPos !== undefined &&
          state.pawns[color]?.[pawnIndex] === targetPos &&
          state.lastMovedPawn?.color === color &&
          state.lastMovedPawn?.pawnIndex === pawnIndex &&
          state.diceRoll === null
        ) {
          broadcastRoomState(normalizedCode);
          return;
        }

        if (!isColorControlledByActivePlayer(state, color)) {
          socket.emit('room_error', {
            errorDarija: 'ماشي نوبة هاد اللون دابا!',
            errorMSA: 'ليس دور هذا اللون الآن!',
          });
          return;
        }

        const owner = getOwnerOfColor(state, color) || getOwnerOfColor(state, activeColor);
        if (!owner || owner.playerId !== playerId) {
          socket.emit('room_error', {
            errorDarija: 'ماشي نوبتك دابا!',
            errorMSA: 'ليس دورك الآن!',
          });
          return;
        }

        if (!isActualAiBotPlayer(owner)) {
          owner.socketId = socket.id;
          owner.connected = true;
          currentRoomCode = normalizedCode;
          currentPlayerId = playerId;
          socket.join(normalizedCode);
          if (owner.isBot) {
            owner.isBot = false;
            owner.name = owner.name.replace(/ \(آلي\)$/, '').trim();
          }
        }

        clearRoomBotTimer(normalizedCode);
        clearRoomAutoPassTimer(normalizedCode);

        if (state.diceRoll === null && state.pendingBonus <= 0) {
          const legalMoves = getValidMovesForCurrentState(state);
          state.currentLegalMoves = legalMoves;
          state.serverTimestamp = Date.now();
          socket.emit('room_state', {
            state,
            legalMoves,
            serverTimestamp: state.serverTimestamp,
          });
          return;
        }

        const result = executePawnMove(state, color, pawnIndex, targetPos);
        if (!result.success) {
          if (result.penaltyTriggered) {
            resetRoomTurnTimer(normalizedCode, true);
          }
          socket.emit('room_error', {
            errorDarija: result.errorDarija || 'حركة غير قانونية',
            errorMSA: result.errorMSA || 'حركة غير قانونية',
            warningType: result.warningType,
            reason: result.reason,
            canRollAgain: result.canRollAgain,
          });
          return;
        }

        const pawnName =
          state.pawnNames?.[`${color}-${pawnIndex}`] ||
          getOwnerOfColor(state, color)?.name ||
          '';

        io.to(normalizedCode).emit('pawn_move_animated', {
          color,
          pawnIndex,
          pawnName,
          from: result.fromPos,
          to: result.toPos,
          path: result.movedPath || [result.toPos || 0],
          releasedPawnIndices: result.releasedPawnIndices,
          captured: result.captured,
          capturedTarget: result.capturedTarget,
          stepsUsed: result.stepsUsed,
          goalReached: result.goalReached,
        });

        if (state.winnerPlayerId !== null || (state.status as string) === 'FINISHED') {
          state.winReason = state.winReason || 'goal';
          clearRoomTurnTimer(normalizedCode);
          clearRoomBotTimer(normalizedCode);
          clearRoomAutoPassTimer(normalizedCode);
          clearRoomMatchTimer(normalizedCode);
          finalizeFinishedRoomAndSettleStakes(normalizedCode, state);
          broadcastRoomState(normalizedCode);
        } else {
          resetRoomTurnTimer(normalizedCode, true);
        }
      }
    );

    // 6b. Name a specific pawn (e.g. "Raned")
    socket.on(
      'name_pawn',
      ({
        roomCode,
        color,
        pawnIndex,
        name,
      }: {
        roomCode: string;
        color: PlayerColor;
        pawnIndex: number;
        name: string;
      }) => {
        const state = rooms.get(roomCode);
        if (!state) return;
        if (!state.pawnNames) state.pawnNames = {};
        state.pawnNames[`${color}-${pawnIndex}`] = String(name || '').trim();
        broadcastRoomState(roomCode);
      }
    );

    // 7. Apply custom board scenario (For Interactive Rule Testing & Verification)
    socket.on(
      'apply_test_scenario',
      ({
        roomCode,
        playerId,
        scenario,
      }: {
        roomCode: string;
        playerId: string;
        scenario: 'exit_on_5' | 'mandatory_capture_20' | 'three_sixes_penalty' | 'all_four_out_12' | 'block_barrier' | 'finish_bonus_10' | 'start_square_team_capture';
      }) => {
        const state = rooms.get(roomCode);
        if (!state) return;
        const requester = state.players.find((p) => p.playerId === playerId);
        if (!requester || !requester.isHost) return;

        state.status = 'PLAYING';
        state.winnerPlayerId = null;
        state.winnerName = null;
        state.diceRoll = null;
        state.pendingBonus = 0;
        state.consecutiveSixes = 0;

        if (scenario === 'exit_on_5') {
          state.currentTurnIndex = 0; // Yellow
          state.pawns.yellow = [-1, -1, -1, -1];
          state.lastAnnouncementDarija = 'تجربة: ارمي 5 باش تخرج البيذق الصفر للخانة 22!';
          state.lastAnnouncementMSA = 'اختبار: ارمِ 5 لإخراج البيدق الأصفر إلى الخانة 22!';
        } else if (scenario === 'mandatory_capture_20') {
          state.currentTurnIndex = 0; // Yellow
          state.pawns.yellow = [24, -1, -1, -1];
          state.pawns.blue = [28, -1, -1, -1]; // 4 steps ahead of Yellow (cell 28 is not safe, and +20 fits cleanly on track)
          state.lastAnnouncementDarija = 'تجربة الكولان الإجباري: الصفر فـ 24 والزرق فـ 28. ارمي 4 باش تاكل وتربح +20 خطوة!';
          state.lastAnnouncementMSA = 'اختبار الأسر الإجباري: الأصفر في 24 والأزرق في 28. ارمِ 4 للأسر وكسب +20 خطوة!';
        } else if (scenario === 'three_sixes_penalty') {
          state.currentTurnIndex = 0; // Yellow
          state.pawns.yellow = [25, -1, -1, -1]; // Cell 25 is not safe
          state.consecutiveSixes = 2;
          state.lastMovedPawn = { color: 'yellow', pawnIndex: 0 };
          state.lastAnnouncementDarija = 'تجربة 3 ستات: الصفر جاب جوج ستات قبل، ارمي 6 الثالثة وشوف العقاب!';
          state.lastAnnouncementMSA = 'اختبار 3 ستات: الأصفر لديه ستتان متتاليتان، ارمِ 6 ثالثة لتطبيق العقوبة!';
        } else if (scenario === 'all_four_out_12') {
          state.currentTurnIndex = 0; // Yellow
          state.pawns.yellow = [23, 30, 40, 55]; // All 4 outside home!
          state.lastAnnouncementDarija = 'تجربة 4 بياذق خارجين: ارمي 6 وغادي تحسب ليك 12 خطوة كاملة!';
          state.lastAnnouncementMSA = 'اختبار خروج البيادق الأربعة: ارمِ 6 وستتحرك 12 خطوة!';
        } else if (scenario === 'block_barrier') {
          state.currentTurnIndex = 0; // Yellow
          state.pawns.yellow = [24, 24, 30, -1]; // Yellow has a KOWAKH at square 24, and another pawn at 30!
          state.pawns.blue = [28, -1, -1, -1];
          state.lastAnnouncementDarija = 'تجربة قيد الكواخ: الصفر عندو كواخ فـ 24 وبيذق فـ 30. إلا جبتي 6 إجباري تفتح الكواخ وما تحركش 30!';
          state.lastAnnouncementMSA = 'اختبار قيد الكواخ: الأصفر لديه كواخ في 24 وبيدق في 30. عند رمي 6 يجب فتح الكواخ ولا يجوز تحريك 30!';
        } else if (scenario === 'finish_bonus_10') {
          state.currentTurnIndex = 0; // Yellow
          state.pawns.yellow = [106, 15, 30, -1]; // 106 is 2 steps from 108. 15 is EXACTLY 10 steps from 108 (15->16->17->101..108)!
          state.hasCapturedAtLeastOnce.yellow = true;
          state.lastAnnouncementDarija = 'تجربة الدخول الإجباري بـ 10: ارمي 2 باش يدخل بيذق 106 للمرمى ويربح +10، ومن بعد إجباري يدخل بيذق 15!';
          state.lastAnnouncementMSA = 'اختبار الدخول الإجباري بـ 10: ارمِ 2 لدخول بيدق 106 وكسب +10، ثم يجب إدخال بيدق 15 إجبارياً!';
        } else if (scenario === 'start_square_team_capture') {
          state.currentTurnIndex = 0; // Yellow
          state.pawns.yellow = [-1, 22, -1, -1]; // 1 yellow in nest, 1 yellow on start square 22
          state.pawns.red = [22, -1, -1, -1]; // Red (teammate in 2P) also on square 22
          state.lastAnnouncementDarija = 'تجربة الخروج بـ 5 فـ خانة البداية العامرة (الخانة 22): ارمي 5 باش تخرج وتاكل اللي واقف فيها!';
          state.lastAnnouncementMSA = 'اختبار الخروج بـ 5 على مربع البداية الممتلئ (22): ارمِ 5 للخروج وأسر البيدق المتواجد!';
        }

        broadcastRoomState(roomCode);
      }
    );

    // 8. Restart / Rematch
    socket.on('restart_game', ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
      const normalizedCode = (roomCode || '').trim().toUpperCase();
      const state = rooms.get(normalizedCode);
      if (!state) return;
      const requester = state.players.find((p) => p.playerId === playerId);
      if (!requester) return;

      // Collect fresh stakes (gems or coins) ONLY if the previous paid round already settled
      const roomStake = getRoomStakeAmount(state);
      const isGemRoom = state.stakeCurrency === 'gems';
      const needsFreshStakeCollection = roomStake > 0 && Boolean(state.stakeSettled);
      if (needsFreshStakeCollection) {
        const activeHumans = state.players.filter((p) => !isActualAiBotSlot(p));
        const brokePlayer = activeHumans.find((p) => {
          const prof = getOrCreateUserProfile(p.playerId);
          return isGemRoom ? prof.gems < roomStake : prof.coins < roomStake;
        });
        if (brokePlayer) {
          socket.emit('room_error', {
            error: isGemRoom ? 'INSUFFICIENT_GEMS' : 'INSUFFICIENT_COINS',
            errorDarija: isGemRoom
              ? `اللاعب ${brokePlayer.name} ما عندوش ${roomStake.toLocaleString()} جوهرة باش يعاود الطاولة!`
              : `اللاعب ${brokePlayer.name} ما عندوش ${roomStake.toLocaleString()} قطعة ذهبية باش يعاود الطاولة!`,
            errorMSA: isGemRoom
              ? `رصيد اللاعب ${brokePlayer.name} غير كافٍ (${roomStake.toLocaleString()} جوهرة) لإعادة هذه الطاولة!`
              : `رصيد اللاعب ${brokePlayer.name} غير كافٍ (${roomStake.toLocaleString()} قطعة ذهبية) لإعادة هذه الطاولة!`,
          });
          return;
        }
      }

      clearRoomTurnTimer(normalizedCode);
      clearRoomBotTimer(normalizedCode);
      clearRoomAutoPassTimer(normalizedCode);

      if (needsFreshStakeCollection) {
        state.stakeSettled = false;
        state.stakeSettlementSummary = null;
        state.stakePaidByPlayerIds = [];
        state.stakeContributions = {};
        state.stakePot = 0;
        for (const p of state.players) {
          if (!isActualAiBotSlot(p)) {
            chargeRoomStakeForPlayer(state, p.playerId, roomStake);
            emitPlayerBalanceSnapshot(p.playerId);
          }
        }
      }

      state.status = 'PLAYING';
      state.isDraw = false;
      state.winReason = undefined;
      state.matchTimeResultBreakdown = undefined;
      state.matchDurationSeconds = null;
      state.matchStartedAt = Date.now();
      state.matchEndsAt = null;
      state.currentTurnIndex = getStartingTurnIndexForMatch(state);
      state.stateSeq = (state.stateSeq || 0) + 1;
      state.diceRoll = null;
      state.pendingBonus = 0;
      state.consecutiveSixes = 0;
      state.lastMovedPawn = null;
      state.winnerPlayerId = null;
      state.winnerName = null;
      state.winnerColors = [];
      state.placements = [];
      state.firstPlacePlayerId = null;
      state.secondPlacePlayerId = null;
      state.pawns = {
        yellow: [-1, -1, -1, -1],
        blue: [-1, -1, -1, -1],
        red: [-1, -1, -1, -1],
        green: [-1, -1, -1, -1],
      };
      state.hasCapturedAtLeastOnce = {
        yellow: false,
        blue: false,
        red: false,
        green: false,
      };
      state.hasUsedOpeningFive = {
        yellow: false,
        blue: false,
        red: false,
        green: false,
      };
      state.openingFiveUsed = {
        yellow: false,
        blue: false,
        red: false,
        green: false,
      };
      state.hasReleasedPawnAtLeastOnce = {
        yellow: false,
        blue: false,
        red: false,
        green: false,
      };
      state.players.forEach((p) => {
        p.capturesCount = 0;
        if (!isActualAiBotSlot(p)) {
          const prof = getOrCreateUserProfile(p.playerId, p.name, p.avatar);
          p.equippedDiceSkinId = prof.equippedDiceSkinId;
          p.tempDiceSkinId = prof.tempDiceSkinId || null;
        }
      });

      // Promote queued next-match players into open / replaceable bot seats (Phase 3)
      if (state.queuedPlayers && state.queuedPlayers.length > 0) {
        const remainingQueue = [...state.queuedPlayers];
        while (remainingQueue.length > 0) {
          const replaceableIdx = state.players.findIndex(
            (p) => !p.isHost && ((p.isBot && p.playerId !== 'guard-bot') || !p.connected)
          );
          if (replaceableIdx === -1) break;
          const promoted = remainingQueue.shift()!;
          const promotedProf = getOrCreateUserProfile(promoted.playerId, promoted.name, promoted.avatar);
          if (roomStake > 0 && !state.stakePaidByPlayerIds?.includes(promoted.playerId)) {
            const charge = chargeRoomStakeForPlayer(state, promoted.playerId, roomStake, isGemRoom ? 'gems' : 'coins');
            if (!charge.ok) {
              io.to(promoted.socketId).emit('room_error', {
                error: isGemRoom ? 'INSUFFICIENT_GEMS' : 'INSUFFICIENT_COINS',
                errorDarija: isGemRoom
                  ? `ما كافينكش الجواهر (${roomStake.toLocaleString()}) باش تدخل للمباراة الجاية!`
                  : `ما كافينكش القطع الذهبية (${roomStake.toLocaleString()}) باش تدخل للمباراة الجاية!`,
                errorMSA: isGemRoom
                  ? `رصيد الجواهر غير كافٍ (${roomStake.toLocaleString()}) للانضمام للمباراة القادمة!`
                  : `رصيد القطع الذهبية غير كافٍ (${roomStake.toLocaleString()}) للانضمام للمباراة القادمة!`,
              });
              continue;
            }
            emitPlayerBalanceSnapshot(promoted.playerId, promoted.socketId);
          }
          const oldSlot = state.players[replaceableIdx];
          state.players[replaceableIdx] = {
            playerId: promoted.playerId,
            socketId: promoted.socketId,
            name: promoted.name,
            avatar: promoted.avatar,
            assignedColors: oldSlot.assignedColors,
            connected: true,
            isHost: false,
            isBot: false,
            isReady: true,
            capturesCount: 0,
            equippedDiceSkinId: promotedProf.equippedDiceSkinId || appConfigStore.getDefaultDiceSkinId(),
            tempDiceSkinId: promotedProf.tempDiceSkinId || null,
          };
          if (state.spectators) {
            state.spectators = state.spectators.filter((s) => s.playerId !== promoted.playerId);
          }
          io.to(promoted.socketId).emit('room_joined_ack', {
            success: true,
            promotedFromQueue: true,
            roomCode,
            status: state.status,
            mode: state.mode,
            gameModeType: state.gameModeType,
            tableTier: state.tableTier,
          });
        }
        state.queuedPlayers = remainingQueue;
      }

      const startingColor = getCurrentActiveColor(state);
      const startingMeta = COLOR_CONFIG[startingColor];
      state.lastAnnouncementDarija = `تعاود الماتش من جديد! النوبة الأولى عند ${startingMeta.nameDarija}.`;
      state.lastAnnouncementMSA = `أعيدت المباراة من جديد! الدور الأول عند ${startingMeta.nameMSA}.`;

      resetRoomTurnTimer(roomCode, true);
      scheduleRoomMatchTimer(roomCode);
    });

    // 9. Leave Room (Safely refunds stakes when leaving/cancelling WAITING rooms)
    socket.on('leave_room', ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
      const normalized = (roomCode || '').trim().toUpperCase();
      const state = rooms.get(normalized);
      if (!state) return;

      removeVoiceParticipant(normalized, playerId, socket.id);
      socket.leave(normalized);
      if (state.spectators) {
        state.spectators = state.spectators.filter((s) => s.playerId !== playerId);
      }
      if (state.queuedPlayers) {
        state.queuedPlayers = state.queuedPlayers.filter((q) => q.playerId !== playerId);
      }

      if (state.status === 'WAITING') {
        const refunded = refundRoomStakeForPlayer(state, playerId);
        if (refunded > 0) {
          emitPlayerBalanceSnapshot(playerId, socket.id);
        }
        state.players = state.players.filter((p) => p.playerId !== playerId);
        if (state.players.length === 0) {
          // Refund any remaining orphan contributions before cancelling empty WAITING room
          const orphanIds = Object.keys(state.stakeContributions || {});
          orphanIds.forEach((oid) => {
            const extraRefund = refundRoomStakeForPlayer(state, oid);
            if (extraRefund > 0) emitPlayerBalanceSnapshot(oid);
          });
          clearRoomTurnTimer(normalized);
          clearRoomBotTimer(normalized);
          clearRoomAutoPassTimer(normalized);
          clearRoomMatchTimer(normalized);
          roomVoiceParticipants.delete(normalized);
          rooms.delete(normalized);
          savePersistedRooms();
          return;
        }
        if (!state.players.some((p) => p.isHost)) {
          state.players[0].isHost = true;
          state.players[0].isReady = true;
        }
      } else {
        const player = state.players.find((p) => p.playerId === playerId);
        if (player) {
          player.connected = false;
          player.isBot = true; // Hand over to bot so match doesn't stall
          player.name = `${player.name.replace(' (آلي)', '')} (آلي)`;
        }
      }

      broadcastRoomState(normalized);
    });

    // 10. WebRTC Voice Signaling (Authorized Room Peers Only)
    socket.on(
      'voice_request_ice_servers',
      async ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
        const normalizedCode = (roomCode || currentRoomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        const member = state?.players.find((p) => p.playerId === playerId && !p.isBot);
        if (!state || !member) {
          socket.emit('voice_error', {
            roomCode: normalizedCode,
            errorDarija: 'ما يمكنش تدخل للهضرة حيت ماشي عضو فهاد الغرفة!',
            errorMSA: 'غير مصرح لك بالانضمام إلى المحادثة الصوتية خارج الغرفة.',
          });
          return;
        }
        await provisionAndEmitTurnCredentials(normalizedCode, playerId);
      }
    );

    socket.on('voice_join', async ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
      const normalizedCode = (roomCode || '').trim().toUpperCase();
      const state = rooms.get(normalizedCode);
      const joiner = state?.players.find((p) => p.playerId === playerId && !p.isBot);

      if (!state || !joiner) {
        socket.emit('voice_error', {
          roomCode: normalizedCode,
          errorDarija: 'ما يمكنش تدخل للهضرة حيت ماشي عضو فهاد الغرفة!',
          errorMSA: 'غير مصرح لك بالانضمام إلى المحادثة الصوتية خارج الغرفة.',
        });
        return;
      }

      // Ensure player's socketId is up to date on reconnect
      joiner.socketId = socket.id;
      joiner.connected = true;
      currentRoomCode = normalizedCode;
      currentPlayerId = playerId;
      socket.join(normalizedCode);

      let voiceSet = roomVoiceParticipants.get(normalizedCode);
      if (!voiceSet) {
        voiceSet = new Set<string>();
        roomVoiceParticipants.set(normalizedCode, voiceSet);
      }
      voiceSet.add(playerId);

      // Generate temporary TURN credentials on the backend for this room joiner
      const creds = await provisionAndEmitTurnCredentials(normalizedCode, playerId);

      // Return only connected human peers in the SAME room who have also joined voice chat
      const peerSockets = state.players
        .filter(
          (p) =>
            p.playerId !== playerId &&
            p.connected &&
            !p.isBot &&
            p.socketId &&
            voiceSet!.has(p.playerId)
        )
        .map((p) => ({
          socketId: p.socketId,
          playerId: p.playerId,
          name: p.name,
        }));

      socket.emit('voice_peers', {
        roomCode: normalizedCode,
        peers: peerSockets,
        ...(creds ? { iceServers: creds.iceServers, turnConfigured: creds.turnConfigured, provider: creds.provider, ttl: creds.ttl, expiresAt: creds.expiresAt } : {}),
      });

      // Notify existing voice participants in the same room that this peer joined voice
      socket.to(normalizedCode).emit('voice_peer_joined', {
        roomCode: normalizedCode,
        socketId: socket.id,
        playerId: joiner.playerId,
        name: joiner.name,
      });
    });

    socket.on('voice_leave', ({ roomCode, playerId }: { roomCode: string; playerId: string }) => {
      const normalizedCode = (roomCode || currentRoomCode || '').trim().toUpperCase();
      if (!normalizedCode || !playerId) return;
      removeVoiceParticipant(normalizedCode, playerId, socket.id);
    });

    socket.on(
      'voice_signal',
      ({
        roomCode,
        targetSocketId,
        targetPlayerId,
        signal,
        fromPlayerId,
        fromName,
      }: {
        roomCode?: string;
        targetSocketId: string;
        targetPlayerId?: string;
        signal: unknown;
        fromPlayerId: string;
        fromName: string;
      }) => {
        const resolvedRoomCode = (roomCode || currentRoomCode || '').trim().toUpperCase();
        const state = rooms.get(resolvedRoomCode);
        if (!state) {
          socket.emit('voice_error', {
            errorDarija: 'الغرفة غير موجودة أو انتهت الجلسة الصوتية.',
            errorMSA: 'الغرفة غير موجودة أو انتهت الجلسة الصوتية.',
          });
          return;
        }

        // Verify both sender and target are authorized human players in the SAME room
        const sender = state.players.find(
          (p) => !p.isBot && (p.playerId === fromPlayerId || p.socketId === socket.id)
        );
        if (sender) {
          sender.socketId = socket.id;
          sender.connected = true;
        }
        const target = state.players.find(
          (p) =>
            !p.isBot &&
            p.playerId !== sender?.playerId &&
            ((targetPlayerId && p.playerId === targetPlayerId) ||
              (targetSocketId && p.socketId === targetSocketId))
        );

        if (!sender || !target || !target.socketId) {
          socket.emit('voice_error', {
            roomCode: resolvedRoomCode,
            errorDarija: 'اتصال صوتي غير مصرح به: اللاعب ماشي معاك فـ نفس الغرفة.',
            errorMSA: 'إشارة صوتية غير مصرح بها: يجب أن يكون اللاعبان في نفس الغرفة.',
          });
          return;
        }

        io.to(target.socketId).emit('voice_signal', {
          roomCode: resolvedRoomCode,
          callerSocketId: socket.id,
          fromPlayerId: sender.playerId,
          fromName: sender.name || fromName,
          signal,
        });
      }
    );

    socket.on(
      'voice_speaking_status',
      ({
        roomCode,
        playerId,
        isSpeaking,
        isMuted,
      }: {
        roomCode: string;
        playerId: string;
        isSpeaking: boolean;
        isMuted: boolean;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state) return;
        const sender = state.players.find(
          (p) => !p.isBot && (p.playerId === playerId || p.socketId === socket.id)
        );
        if (!sender) return;
        sender.socketId = socket.id;
        sender.connected = true;

        socket.to(normalizedCode).emit('voice_speaking_status', {
          playerId: sender.playerId,
          isSpeaking: Boolean(isSpeaking),
          isMuted: Boolean(isMuted),
        });
      }
    );

    // 11. Real-time Emoji Reactions across all devices in the room
    socket.on(
      'send_reaction',
      ({
        id,
        roomCode,
        playerId,
        emoji,
      }: {
        id?: string;
        roomCode: string;
        playerId: string;
        emoji: string;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state || !emoji || typeof emoji !== 'string') return;

        const cleanEmoji = emoji.trim().slice(0, 16);
        if (!cleanEmoji) return;

        const sender = state.players.find((p) => p.playerId === playerId);
        const reactionPayload = {
          id: id || `rx-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          roomCode: normalizedCode,
          playerId,
          playerName: sender?.name || 'لاعب',
          playerAvatar: sender?.avatar || '👑',
          colors: sender?.assignedColors || [],
          emoji: cleanEmoji,
          timestamp: Date.now(),
        };

        io.to(normalizedCode).emit('player_reaction', reactionPayload);
      }
    );

    // 12. Real-time In-Game Chat
    socket.on(
      'send_chat',
      ({
        roomCode,
        playerId,
        text,
      }: {
        roomCode: string;
        playerId: string;
        text: string;
      }) => {
        const normalizedCode = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state || !text?.trim()) return;

        const cleanText = text.trim().slice(0, 140);
        const sender = state.players.find((p) => p.playerId === playerId);

        const chatMessagePayload = {
          id: `chat-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          senderId: playerId,
          senderName: sender?.name || 'لاعب',
          senderAvatar: sender?.avatar || '👑',
          senderColor: sender?.assignedColors?.[0],
          text: cleanText,
          timestamp: Date.now(),
        };

        io.to(normalizedCode).emit('chat_message', chatMessagePayload);
      }
    );

    // 13. Update Profile (Name & Custom Avatar)
    socket.on(
      'update_profile',
      ({
        playerId,
        name,
        avatar,
        roomCode,
      }: {
        playerId: string;
        name: string;
        avatar?: string;
        roomCode?: string;
      }) => {
        if (!roomCode) return;
        const normalizedCode = roomCode.trim().toUpperCase();
        const state = rooms.get(normalizedCode);
        if (!state) return;

        const player = state.players.find((p) => p.playerId === playerId);
        if (player) {
          if (name?.trim()) player.name = name.trim();
          if (avatar) player.avatar = avatar;

          broadcastRoomState(normalizedCode);
          io.to(normalizedCode).emit('profile_updated', {
            playerId,
            name: player.name,
            avatar: player.avatar,
          });
        }
      }
    );

    // 12. Disconnect handling
    socket.on('disconnect', () => {
      if (currentPlayerId) {
        const p = onlinePlayers.get(currentPlayerId);
        if (p && p.socketId === socket.id) {
          setTimeout(() => {
            const cur = onlinePlayers.get(currentPlayerId!);
            if (cur && cur.socketId === socket.id) {
              onlinePlayers.delete(currentPlayerId!);
              broadcastOnlinePlayers();
            }
          }, 15000);
        }
      }

      if (!currentRoomCode || !currentPlayerId) return;
      removeVoiceParticipant(currentRoomCode, currentPlayerId, socket.id);
      const state = rooms.get(currentRoomCode);
      if (!state) return;

      if (state.spectators) {
        state.spectators = state.spectators.filter((s) => s.socketId !== socket.id);
      }
      if (state.queuedPlayers) {
        state.queuedPlayers = state.queuedPlayers.filter((q) => q.socketId !== socket.id);
      }

      const player = state.players.find((p) => p.playerId === currentPlayerId);
      if (player && player.socketId === socket.id) {
        player.connected = false;
        if (state.status === 'PLAYING') {
          player.isBot = true;
          if (!player.name.includes('(آلي)')) {
            player.name = `${player.name} (آلي)`;
          }
          state.lastAnnouncementDarija = `اللاعب ${player.name} انقطع، تولى الروبوت (BOT) اللعب تلقائياً.`;
          state.lastAnnouncementMSA = `انقطع اتصال اللاعب ${player.name}، وتولى الروبوت (BOT) اللعب بدلاً عنه.`;
        }
        broadcastRoomState(currentRoomCode);
      }
    });

    // 13. Client-side turn timeout notification fallback
    socket.on(
      'player_turn_timeout',
      ({ roomCode, playerId, force }: { roomCode: string; playerId: string; force?: boolean }) => {
        const normalized = (roomCode || '').trim().toUpperCase();
        const state = rooms.get(normalized);
        if (!state || state.status !== 'PLAYING') return;
        const activeColor = getCurrentActiveColor(state);
        const owner = getOwnerOfColor(state, activeColor);
        if (!owner) return;

        // Actual AI bots execute on turn start, not via human client-side timeouts
        if (isActualAiBotPlayer(owner)) return;

        // Never execute an automatic move while remaining time is greater than zero!
        if (!force) {
          const durationMs = (state.rules?.turnDurationSeconds || state.turnDurationSeconds || 30) * 1000;
          const elapsedMs = Date.now() - (state.turnStartTime || 0);
          const remainingMs = durationMs - elapsedMs;
          if (remainingMs > 200) {
            // Remaining time is greater than zero! Refuse premature move!
            return;
          }
        }

        handleHumanTurnTimeout(normalized, Boolean(force));
      }
    );
  });

  const distPath = path.join(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production';

  // Mount Vite in dev or static dist in production
  if (!options?.skipVite) {
    if (!isProd) {
      // Serve a clean WebSocket-free @vite/client shim so Vite 8 does not throw
      // "WebSocket closed without opened" in environments where HMR is disabled.
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript');
        res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export class ErrorOverlay extends HTMLElement {}
`);
      });

      const vitePromise = import('vite').then(({ createServer: createViteServer }) =>
        createViteServer({
          server: { middlewareMode: true, hmr: false, ws: false },
          appType: 'spa',
        })
      );
      vitePromise.catch((err) => {
        console.error('Failed to initialize Vite dev middleware:', err);
      });

      app.use((req, res, next) => {
        vitePromise
          .then((vite) => vite.middlewares(req, res, next))
          .catch((err) => next(err));
      });
    } else {
      app.use(
        express.static(distPath, {
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html') || filePath.endsWith('sw.js') || filePath.endsWith('.webmanifest')) {
              res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
              res.setHeader('Pragma', 'no-cache');
              res.setHeader('Expires', '0');
            } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            }
          },
        })
      );
      app.use((_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const cliPortIdx = process.argv.findIndex((arg) => arg === '--port' || arg === '-p');
  const cliPortInline = process.argv.find((arg) => arg.startsWith('--port='));
  const cliPortRaw =
    cliPortInline
      ? cliPortInline.split('=')[1]
      : cliPortIdx !== -1
      ? process.argv[cliPortIdx + 1]
      : undefined;
  const cliPort = cliPortRaw && Number.isFinite(Number(cliPortRaw)) ? Number(cliPortRaw) : undefined;

  const PORT =
    options?.port !== undefined
      ? options.port
      : cliPort || Number(process.env.PORT) || 3000;
  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(PORT, '0.0.0.0', () => {
      httpServer.off('error', reject);
      if (options?.port === undefined) {
        console.log(`🇲🇦 Moroccan Parchisi Server listening on http://0.0.0.0:${PORT}`);
      }
      resolve();
    });
  });

  return { app, httpServer, io };
}

const isTestRun =
  process.argv[1]?.includes('tests/') ||
  process.argv[1]?.endsWith('.test.ts') ||
  process.env.NODE_ENV === 'test';

if (!isTestRun) {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
