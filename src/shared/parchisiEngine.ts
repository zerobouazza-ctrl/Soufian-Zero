/**
 * Complete Configurable Moroccan Parchisi Rules Engine
 * Server-authoritative & shared with client for preview/testing.
 */

export type PlayerColor = 'yellow' | 'blue' | 'red' | 'green';

export const PLAYER_ORDER: PlayerColor[] = ['yellow', 'green', 'red', 'blue'];

export const SAFE_SQUARES: number[] = [5, 12, 17, 22, 29, 34, 39, 46, 51, 56, 63, 68];

/**
 * Balanced steady pawn movement pace per board square (in milliseconds):
 * STEADY_SNAKE_STEP_MS = 105ms keeps normal, 20-step, and capture moves smooth and unhurried.
 */
export const STEADY_SNAKE_STEP_MS = 105;
export const NORMAL_STEP_MS = STEADY_SNAKE_STEP_MS;
export const SLITHER_20_STEP_MS = STEADY_SNAKE_STEP_MS;
export const CAPTURE_SNAKE_STEP_MS = STEADY_SNAKE_STEP_MS;
export const SNAKE_STEP_MS = STEADY_SNAKE_STEP_MS;
export const STEP_ANIMATION_MS = STEADY_SNAKE_STEP_MS;

/**
 * Translucent open glow palette per pawn color (strictly preserving the 4 core player colors).
 */
export const PAWN_GLOW_COLORS: Record<PlayerColor, { rgba: string; hex: string }> = {
  green: { rgba: '34, 197, 94', hex: '#22c55e' },
  yellow: { rgba: '250, 204, 21', hex: '#facc15' },
  blue: { rgba: '59, 130, 246', hex: '#3b82f6' },
  red: { rgba: '239, 68, 68', hex: '#ef4444' },
};

export const THIRD_SIX_RETURN_GAZE_DARIJA =
  '6 الثالثة! رجع النظر ديالك، سالات الفرصة وما كاينش معاودة للضرب.';
export const THIRD_SIX_RETURN_GAZE_MSA =
  'السادسة الثالثة! أعد النظر، انتهت الفرصة ولا توجد إعادة للرمي.';

export const SHORT_CAPTURE_ON_LONG_SIX_DARIJA =
  'كاينة قتلة قصيرة إجبارية! رجع النظر ديالك واختار القتلة، وما كاينش معاودة للضرب.';
export const SHORT_CAPTURE_ON_LONG_SIX_MSA =
  'توجد قتلة قصيرة إجبارية! أعد النظر واختر القتلة، ولا توجد إعادة لرمي النرد.';

export interface FourPlayerShortCaptureMove {
  pawnId: string;
  steps: number;
  color?: PlayerColor;
  pawnIndex?: number;
  from?: number;
  to?: number;
  isCapture?: boolean;
  isShortCaptureOnLongSix?: boolean;
  canRollAgain?: boolean;
}

/**
 * التحقق من وجود قتلة قصيرة في سياق 6 طويلة داخل لعب 4 لاعبين
 * shortCaptureMoves: مصفوفة حركات القتلة القصيرة المتاحة (مثلاً بـ 1..6 خطوات قبل نهاية الـ 12)
 */
export function resolveFourPlayerLongSixShortCapture<
  TMove extends FourPlayerShortCaptureMove = FourPlayerShortCaptureMove
>({
  playerCount,
  diceValue,
  isLongSixContext,
  shortCaptureMoves = [],
  chosenMove,
  onReturnGaze,
}: {
  playerCount: number;
  diceValue: number | null | undefined;
  isLongSixContext: boolean;
  shortCaptureMoves?: TMove[];
  chosenMove?: FourPlayerShortCaptureMove | null;
  onReturnGaze?: (msg: string) => void;
}): {
  valid: boolean;
  mandatoryMove: (FourPlayerShortCaptureMove & { isCapture?: boolean; isShortCaptureOnLongSix?: boolean; canRollAgain?: boolean }) | null;
  canRollAgain: boolean;
} {
  const isFourPlayerMode = playerCount === 4;
  const hasShortCapture = Array.isArray(shortCaptureMoves) && shortCaptureMoves.length > 0;

  // في لعب 4، إذا كانت 6 طويلة وكاينة قتلة قصيرة: القتلة القصيرة إجبارية ولا إعادة رمي بعدها
  if (isFourPlayerMode && diceValue === 6 && isLongSixContext && hasShortCapture) {
    const matchedShortCapture = shortCaptureMoves.find(
      (m) => m.pawnId === chosenMove?.pawnId && m.steps === chosenMove?.steps
    );

    if (!matchedShortCapture) {
      onReturnGaze?.(SHORT_CAPTURE_ON_LONG_SIX_DARIJA);
      return {
        valid: false,
        mandatoryMove: null,
        canRollAgain: false,
      };
    }

    return {
      valid: true,
      mandatoryMove: {
        ...matchedShortCapture,
        isCapture: true,
        isShortCaptureOnLongSix: true,
        canRollAgain: false,
      },
      canRollAgain: false,
    };
  }

  // المسار العادي إذا لم ينطبق شرط القتلة القصيرة في 6 طويلة
  return {
    valid: true,
    mandatoryMove: chosenMove || null,
    canRollAgain: diceValue === 6 && !chosenMove?.isCapture,
  };
}

/**
 * تنفيذ حركة لعب 4 مع تطبيق قاعدة القتلة القصيرة الإجبارية في 6 طويلة ومنع إعادة رمي النرد بعدها
 */
export async function executeFourPlayerMoveWithShortCaptureRule<
  TMove extends FourPlayerShortCaptureMove = FourPlayerShortCaptureMove
>(ctx: {
  playerCount: number;
  diceValue: number | null | undefined;
  isLongSixContext: boolean;
  shortCaptureMoves?: TMove[];
  chosenMove?: FourPlayerShortCaptureMove | null;
  onReturnGaze?: (msg: string) => void;
  runPawnAnimation?: (move: (FourPlayerShortCaptureMove & { isShortCaptureOnLongSix?: boolean }) | null) => Promise<void> | void;
  turnState: { canRollAgain?: boolean };
}): Promise<{ executed: boolean; canRollAgain: boolean }> {
  const check = resolveFourPlayerLongSixShortCapture(ctx);
  if (!check.valid) {
    ctx.turnState.canRollAgain = false;
    return { executed: false, canRollAgain: false };
  }

  const moveToRun = check.mandatoryMove;
  if (ctx.runPawnAnimation) {
    await ctx.runPawnAnimation(moveToRun);
  }

  // ممنوع يعاود يضرب النرد ملي كتكون قتلة قصيرة في 6 طويلة بلعب 4
  const allowRollAgain = moveToRun?.isShortCaptureOnLongSix ? false : check.canRollAgain;
  ctx.turnState.canRollAgain = allowRollAgain;

  return {
    executed: true,
    canRollAgain: allowRollAgain,
  };
}

/**
 * Tracks consecutive sixes and enforces the 3rd-six penalty ("6 ديال 3 دمرات").
 */
export function handleConsecutiveSixes(
  turnState: { consecutiveSixes?: number; canRollAgain?: boolean; isTurnLocked?: boolean },
  diceValue: number,
  onReturnGaze?: (msg: string) => void
): { blockedByThirdSix: boolean } {
  if (diceValue === 6) {
    turnState.consecutiveSixes = (turnState.consecutiveSixes || 0) + 1;

    // 6 الثالثة: دمار / عقوبة -> ترجع ليه النظر وما يعاودش يضرب
    if (turnState.consecutiveSixes >= 3) {
      turnState.consecutiveSixes = 0;
      turnState.canRollAgain = false;
      turnState.isTurnLocked = true;
      onReturnGaze?.(THIRD_SIX_RETURN_GAZE_DARIJA);
      return { blockedByThirdSix: true };
    }
  } else {
    turnState.consecutiveSixes = 0;
  }

  return { blockedByThirdSix: false };
}

/**
 * Determines whether the player earns an extra dice roll after completing a move:
 * - 3rd consecutive 6 penalty: NEVER rolls again.
 * - Any non-6 roll (including captures on 4 or any non-6): NEVER rolls again.
 * - Capture on a long 6 (12 steps) or short capture in a 4-player long-6 context: NEVER rolls again.
 * - Roll of 6 (without 3rd-six penalty and without a long-6/short-on-long-6 capture): grants an extra roll.
 */
export function resolveCanRollAgain({
  diceValue,
  didCapture,
  isThirdSixPenalty = false,
  isLongSixCapture = false,
  isShortCaptureOnLongSix = false,
}: {
  diceValue: number | null | undefined;
  didCapture: boolean;
  isThirdSixPenalty?: boolean;
  isLongSixCapture?: boolean;
  isShortCaptureOnLongSix?: boolean;
}): boolean {
  if (isThirdSixPenalty) return false;
  if (diceValue !== 6) return false; // يشمل القتلة بأي رقم آخر غير 6
  if (isShortCaptureOnLongSix) return false;
  if (didCapture && isLongSixCapture) return false;
  return true;
}

export function canRollAgain({
  diceValue,
  isLongSix,
  didCapture,
  isThirdSixPenalty = false,
  isShortCaptureOnLongSix = false,
}: {
  diceValue: number | null | undefined;
  isLongSix: boolean;
  didCapture: boolean;
  isThirdSixPenalty?: boolean;
  isShortCaptureOnLongSix?: boolean;
}): boolean {
  return resolveCanRollAgain({
    diceValue,
    didCapture,
    isThirdSixPenalty,
    isLongSixCapture: Boolean(didCapture && isLongSix),
    isShortCaptureOnLongSix,
  });
}

/**
 * Visual-only board rotation mapping each player's assigned color to the bottom-right of their screen.
 * - Blue: Bottom-Right corner (0°)
 * - Yellow: Top-Right corner -> rotate 90° clockwise to Bottom-Right
 * - Green: Top-Left corner -> rotate 180° to Bottom-Right
 * - Red: Bottom-Left corner -> rotate 270° clockwise to Bottom-Right
 */
export const BOARD_ROTATION_BY_COLOR: Record<PlayerColor, number> = {
  blue: 0,
  yellow: 90,
  green: 180,
  red: 270,
};

export interface ColorMetadata {
  id: number;
  color: PlayerColor;
  nameDarija: string;
  nameMSA: string;
  startCell: number;
  entryCell: number;
  homeLaneStart: number; // e.g. 101..107
  homePitch: number;     // e.g. 108 (Center football field goal)
  specialFinishBonusCell: number; // Cell 7 of home lane (107, 207, 307, 407) or entry cell
  hex: string;
  lightHex: string;
}

export const COLOR_CONFIG: Record<PlayerColor, ColorMetadata> = {
  yellow: {
    id: 0,
    color: 'yellow',
    nameDarija: 'الصفر',
    nameMSA: 'الأصفر',
    startCell: 22,
    entryCell: 17,
    homeLaneStart: 101,
    homePitch: 108,
    specialFinishBonusCell: 107,
    hex: '#EAB308',
    lightHex: '#FEF08A',
  },
  red: {
    id: 1,
    color: 'red',
    nameDarija: 'الحمر',
    nameMSA: 'الأحمر',
    startCell: 56,
    entryCell: 51,
    homeLaneStart: 301,
    homePitch: 308,
    specialFinishBonusCell: 307,
    hex: '#DC2626',
    lightHex: '#FECACA',
  },
  green: {
    id: 2,
    color: 'green',
    nameDarija: 'الخضر',
    nameMSA: 'الأخضر',
    startCell: 39,
    entryCell: 34,
    homeLaneStart: 401,
    homePitch: 408,
    specialFinishBonusCell: 407,
    hex: '#15803D',
    lightHex: '#BBF7D0',
  },
  blue: {
    id: 3,
    color: 'blue',
    nameDarija: 'الزرق',
    nameMSA: 'الأزرق',
    startCell: 5,
    entryCell: 68,
    homeLaneStart: 201,
    homePitch: 208,
    specialFinishBonusCell: 207,
    hex: '#1D4ED8',
    lightHex: '#BFDBFE',
  },
};

export type TwoPlayerPairing = 'diagonal' | 'top_bottom' | 'left_right';
export type BoardThemeType = 'reference' | 'heritage' | 'classic';
export type TimeoutBehavior = 'auto_move' | 'pass';

export interface MoroccanRulesConfig {
  exitRollRequired: number;              // Legacy fallback (default 5)
  allowedExitRolls: number[];            // Numbers that release a pawn (default [5])
  firstExitReleasesTwo: boolean;         // Default true (opening roll releases 2 pawns)
  releasePawnsCount: 1 | 2;              // Default 1 (or 2 if every qualifying roll releases 2)
  extraTurnOnSix: boolean;               // Default true (rolling 6 gives another turn)
  allOutSixMovesTwelve: boolean;         // Default true (6 becomes 12 when all 4 pawns are out)
  threeSixesPenalty: boolean;            // Default true (3rd consecutive 6 returns pawn home)
  captureBonusSteps: number;             // Default 20 (0, 10, or 20)
  goalBonusSteps: number;                // Default 10
  safeSquaresEnabled: boolean;           // Default true
  mandatoryCapture: boolean;             // Default true
  penalizeMissedCapture: boolean;        // Default true (Huff / النفخ penalty)
  mustBreakBlockOnSix: boolean;          // Default true (Priority 1 & 2 barrier opening on roll of 6)
  allowStartSquareTeamCaptureOnFive: boolean; // Default true (exiting on 5 can capture crowded start)
  requireCaptureBeforeGoalBonus: boolean;     // Default false
  turnDurationSeconds: number;           // Default 30 (15, 30, 45, 60)
  timeoutBehavior: TimeoutBehavior;      // Default 'auto_move' ('auto_move' | 'pass')
  boardTheme: BoardThemeType;            // Default 'reference' ('reference' | 'heritage' | 'classic')
  twoPlayerPairing: TwoPlayerPairing;    // How colors are allocated in 2P mode
}

export const DEFAULT_MOROCCAN_RULES: MoroccanRulesConfig = {
  exitRollRequired: 5,
  allowedExitRolls: [5],
  firstExitReleasesTwo: true,
  releasePawnsCount: 1,
  extraTurnOnSix: true,
  allOutSixMovesTwelve: true,
  threeSixesPenalty: true,
  captureBonusSteps: 20,
  goalBonusSteps: 10,
  safeSquaresEnabled: true,
  mandatoryCapture: true,
  penalizeMissedCapture: true,
  mustBreakBlockOnSix: true,
  allowStartSquareTeamCaptureOnFive: true,
  requireCaptureBeforeGoalBonus: false,
  turnDurationSeconds: 30,
  timeoutBehavior: 'pass',
  boardTheme: 'reference',
  twoPlayerPairing: 'diagonal',
};

export function isExitRoll(rules: MoroccanRulesConfig, roll: number): boolean {
  // Tangier Rule: Pawns can leave the starting base ONLY when the dice shows 5!
  // 6 is strictly for movement and extra-roll rules, NEVER for pawn release.
  const n = Number(roll);
  return n === 5;
}

export function isQualifyingPawnReleaseRoll(rules: MoroccanRulesConfig, steps: number): boolean {
  // Release is strictly permitted only on a roll of 5
  const n = Number(steps);
  return n === 5;
}

export interface PlayerSlot {
  playerId: string; // Persistent guest/session token
  socketId: string;
  name: string;
  avatar?: string;
  assignedColors: PlayerColor[];
  connected: boolean;
  isHost: boolean;
  isBot?: boolean;
  isReady?: boolean;
  capturesCount: number;
  gems?: number;
  equippedDiceSkinId?: string | null;
  tempDiceSkinId?: string | null;
}

export interface LegalMove {
  color: PlayerColor;
  pawnIndex: number;
  from: number;
  to: number;
  stepsUsed: number;
  isExitMove: boolean;
  isCaptureMove: boolean;
  capturedTarget?: { color: PlayerColor; pawnIndex: number; isTeammate: boolean };
  isGoalEntry: boolean;
  breaksBlock: boolean;
  pawnName?: string;
  isShortCaptureOnLongSix?: boolean;
  canRollAgain?: boolean;
}

export interface MoveHistoryEntry {
  id: string;
  timestamp: number;
  color: PlayerColor;
  playerName: string;
  textDarija: string;
  textMSA: string;
  type: 'roll' | 'move' | 'capture' | 'goal' | 'penalty' | 'win';
}

export interface FinishingPlacement {
  playerId: string;
  name: string;
  rank: 1 | 2;
  color: PlayerColor;
  avatar?: string;
  finishedAt: number;
}

export type GameModeType = '1v1_classic' | '2v2_team' | '3p_guard' | '4p_ffa';

export interface StakeSettlementSummary {
  totalPot: number;
  stakePerPlayer: number;
  payoutPerWinner: number;
  winnerPlayerIds: string[];
  loserPlayerIds: string[];
  isDraw: boolean;
  isRefunded?: boolean;
  settledAt: number;
  deltasByPlayerId: Record<string, number>;
}

export interface GameRoomState {
  roomCode: string;
  mode: 2 | 3 | 4;
  gameModeType?: GameModeType;
  tableTier?: string;
  entryFee?: number;
  stakeCurrency?: 'coins' | 'gems';
  stakeAmount?: number;
  stakePot?: number;
  stakePaidByPlayerIds?: string[];
  stakeContributions?: Record<string, number>;
  stakeSettled?: boolean;
  stakeSettlementSummary?: StakeSettlementSummary | null;
  gameVariant?: string;
  guardColor?: PlayerColor;
  guardCapturesCount?: number;
  teamAssignments?: Record<PlayerColor, 1 | 2>;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  rules: MoroccanRulesConfig;
  players: PlayerSlot[];
  currentTurnIndex: number; // Index into PLAYER_ORDER (0..3)
  diceRoll: number | null;
  isRolling: boolean;
  consecutiveSixes: number;
  lastMovedPawn: { color: PlayerColor; pawnIndex: number } | null;
  pendingBonus: number; // 20 for capture, 10 for goal/Ashour
  pendingBonusSource?: 'goal' | 'capture';
  pawns: Record<PlayerColor, number[]>; // -1 = Nest, 1..68 = Track, 101..107 = Lane, 108 = Goal (4 or 8 pawns)
  pawnNames?: Record<string, string>; // Optional custom pawn names, e.g. "blue-0": "Raned"
  hasCapturedAtLeastOnce: Record<PlayerColor, boolean>;
  winnerPlayerId: string | null;
  winnerName: string | null;
  winnerColors: PlayerColor[];
  placements: FinishingPlacement[];
  firstPlacePlayerId: string | null;
  secondPlacePlayerId: string | null;
  lastAnnouncementDarija: string;
  lastAnnouncementMSA: string;
  history: MoveHistoryEntry[];
  turnStartTime: number | null;
  turnDurationSeconds: number;
  hasUsedOpeningFive: Record<PlayerColor, boolean>;
  openingFiveUsed: Record<PlayerColor, boolean>;
  hasReleasedPawnAtLeastOnce: Record<PlayerColor, boolean>;
  extraRollPendingAfterBonus?: boolean;
  yellowOpenedForSixTurn?: boolean;
  currentLegalMoves?: LegalMove[];
  matchDurationSeconds?: number | null; // null or 0 = No time limit, otherwise duration in seconds (300, 600, 900, 1200, 1800, or custom)
  matchStartedAt?: number | null;
  matchEndsAt?: number | null;
  serverTimestamp?: number;
  isDraw?: boolean;
  winReason?: 'goal' | 'time_expired' | 'time_expired_draw';
  matchTimeResultBreakdown?: MatchTimeScoreBreakdown[];
  activeDiceSkinId?: string | null;
  spectators?: Array<{ playerId: string; socketId: string; name: string; avatar?: string; joinedAt: number }>;
  queuedPlayers?: Array<{ playerId: string; socketId: string; name: string; avatar?: string; joinedAt: number }>;
  stateSeq: number;
}

export interface MatchTimeScoreBreakdown {
  playerId: string;
  name: string;
  colors: PlayerColor[];
  goalsCount: number;
  capturesCount: number;
  capturePoints: number;
  progressSteps: number;
  totalScore: number;
}

export function getAllocatedColorsForTwoPlayers(pairing: TwoPlayerPairing): [PlayerColor[], PlayerColor[]] {
  if (pairing === 'top_bottom') {
    return [['red', 'blue'], ['green', 'yellow']];
  }
  if (pairing === 'left_right') {
    return [['green', 'red'], ['yellow', 'blue']];
  }
  // Default diagonal: Blue (BR) + Green (TL) vs Yellow (TR) + Red (BL)
  return [['yellow', 'red'], ['green', 'blue']];
}

/**
 * Tangier Parchisi rule: Blue must be the first player to play and roll the dice
 * in every newly initialized match across 2-player, 3-player, and 4-player matches.
 */
export function getStartingTurnIndexForMatch(state: GameRoomState): number {
  const blueIdx = PLAYER_ORDER.indexOf('blue');
  const bluePlayer = state.players.find((p) => p.assignedColors.includes('blue'));
  if (bluePlayer && blueIdx !== -1) {
    return blueIdx;
  }
  if (blueIdx !== -1 && (state.mode === 4 || state.players.length === 0)) {
    return blueIdx;
  }
  for (let i = 0; i < PLAYER_ORDER.length; i++) {
    const c = PLAYER_ORDER[i];
    if (state.players.some((p) => p.assignedColors.includes(c))) {
      return i;
    }
  }
  return blueIdx !== -1 ? blueIdx : 0;
}

export const ONE_VS_ONE_TEAM_1_COLORS: PlayerColor[] = ['blue', 'yellow'];
export const ONE_VS_ONE_TEAM_2_COLORS: PlayerColor[] = ['green', 'red'];

export function createInitialGameState(
  roomCode: string,
  hostPlayerId: string,
  hostSocketId: string,
  hostName: string,
  mode: 2 | 3 | 4 = 4,
  customRules?: Partial<MoroccanRulesConfig>,
  gameModeType?: GameModeType
): GameRoomState {
  const rules: MoroccanRulesConfig = { ...DEFAULT_MOROCCAN_RULES, ...customRules };
  const resolvedTurnDuration = rules.turnDurationSeconds === 15 ? 15 : 30;
  rules.turnDurationSeconds = resolvedTurnDuration;
  const blueIdx = PLAYER_ORDER.indexOf('blue');
  const startingTurnIndex = blueIdx !== -1 ? blueIdx : 0;

  // 1. Mode 1: True 1 VS 1 Mode with 8 Pawns per Player Split Across Two Colors
  // Player 1 controls 4 blue + 4 yellow pawns (exiting via blue starting square 5, BR)
  // Player 2 controls 4 green + 4 red pawns (exiting via green starting square 39, TL)
  if (gameModeType === '1v1_classic') {
    return {
      roomCode,
      mode: 2,
      gameModeType: '1v1_classic',
      teamAssignments: {
        blue: 1,
        yellow: 1,
        red: 2,
        green: 2,
      },
      status: 'WAITING',
      rules,
      players: [
        {
          playerId: hostPlayerId,
          socketId: hostSocketId,
          name: hostName || 'اللاعب 1 (الأزرق والأصفر)',
          assignedColors: ['blue', 'yellow'],
          connected: true,
          isHost: true,
          isReady: true,
          capturesCount: 0,
        },
      ],
      currentTurnIndex: startingTurnIndex,
      stateSeq: 1,
      diceRoll: null,
      isRolling: false,
      consecutiveSixes: 0,
      lastMovedPawn: null,
      pendingBonus: 0,
      pawns: {
        blue: [-1, -1, -1, -1],
        yellow: [-1, -1, -1, -1],
        red: [-1, -1, -1, -1],
        green: [-1, -1, -1, -1],
      },
      hasCapturedAtLeastOnce: {
        yellow: false,
        blue: false,
        red: false,
        green: false,
      },
      winnerPlayerId: null,
      winnerName: null,
      winnerColors: [],
      placements: [],
      firstPlacePlayerId: null,
      secondPlacePlayerId: null,
      lastAnnouncementDarija: 'مرحبا بكم فـ طابلة 1 ضد 1! كل لاعب كيتحكم فـ 8 بيادق (4 أزرق + 4 أصفر ضد 4 أحمر + 4 أخضر).',
      lastAnnouncementMSA: 'مرحباً بكم في طاولة 1 ضد 1! يتحكم كل لاعب في 8 بيادق مقسمة على لونين (4 أزرق + 4 أصفر ضد 4 أحمر + 4 أخضر).',
      history: [],
      turnStartTime: null,
      turnDurationSeconds: resolvedTurnDuration,
      matchDurationSeconds: null,
      matchStartedAt: null,
      matchEndsAt: null,
      isDraw: false,
      hasUsedOpeningFive: { yellow: false, blue: false, red: false, green: false },
      openingFiveUsed: { yellow: false, blue: false, red: false, green: false },
      hasReleasedPawnAtLeastOnce: { yellow: false, blue: false, red: false, green: false },
      extraRollPendingAfterBonus: false,
    };
  }

  // 2. Mode 2: 2 VS 2 Team Match (Yellow + Red vs Green + Blue — diagonal partners)
  if (gameModeType === '2v2_team') {
    return {
      roomCode,
      mode: 4,
      gameModeType: '2v2_team',
      teamAssignments: {
        yellow: 1,
        red: 1,
        green: 2,
        blue: 2,
      },
      status: 'WAITING',
      rules,
      players: [
        {
          playerId: hostPlayerId,
          socketId: hostSocketId,
          name: hostName || 'اللاعب 1 (فريق 2)',
          assignedColors: ['blue'],
          connected: true,
          isHost: true,
          isReady: true,
          capturesCount: 0,
        },
      ],
      currentTurnIndex: startingTurnIndex,
      stateSeq: 1,
      diceRoll: null,
      isRolling: false,
      consecutiveSixes: 0,
      lastMovedPawn: null,
      pendingBonus: 0,
      pawns: {
        yellow: [-1, -1, -1, -1],
        blue: [-1, -1, -1, -1],
        red: [-1, -1, -1, -1],
        green: [-1, -1, -1, -1],
      },
      hasCapturedAtLeastOnce: {
        yellow: false,
        blue: false,
        red: false,
        green: false,
      },
      winnerPlayerId: null,
      winnerName: null,
      winnerColors: [],
      placements: [],
      firstPlacePlayerId: null,
      secondPlacePlayerId: null,
      lastAnnouncementDarija: 'مرحبا بكم فـ طابلة 2 ضد 2 فرق! التعاون إجباري والنيران الصديقة ملغية.',
      lastAnnouncementMSA: 'مرحباً بكم في طاولة 2 ضد 2 فرق! تعاون مشترك والنيران الصديقة ملغاة.',
      history: [],
      turnStartTime: null,
      turnDurationSeconds: resolvedTurnDuration,
      matchDurationSeconds: null,
      matchStartedAt: null,
      matchEndsAt: null,
      isDraw: false,
      hasUsedOpeningFive: { yellow: false, blue: false, red: false, green: false },
      openingFiveUsed: { yellow: false, blue: false, red: false, green: false },
      hasReleasedPawnAtLeastOnce: { yellow: false, blue: false, red: false, green: false },
      extraRollPendingAfterBonus: false,
    };
  }

  // 3. Mode 3: 3 Players + The Guard ("L3ASSAS")
  if (gameModeType === '3p_guard') {
    return {
      roomCode,
      mode: 3,
      gameModeType: '3p_guard',
      guardColor: 'blue',
      guardCapturesCount: 0,
      status: 'WAITING',
      rules,
      players: [
        {
          playerId: hostPlayerId,
          socketId: hostSocketId,
          name: hostName || 'اللاعب 1',
          assignedColors: ['yellow'],
          connected: true,
          isHost: true,
          isReady: true,
          capturesCount: 0,
        },
        {
          playerId: 'guard-bot',
          socketId: 'guard-bot',
          name: 'العساس (L3ASSAS)',
          assignedColors: ['blue'],
          connected: true,
          isHost: false,
          isBot: true,
          isReady: true,
          capturesCount: 0,
        },
      ],
      currentTurnIndex: startingTurnIndex,
      stateSeq: 1,
      diceRoll: null,
      isRolling: false,
      consecutiveSixes: 0,
      lastMovedPawn: null,
      pendingBonus: 0,
      // Guard starts with 4 protected pawns on safe squares [12, 29, 46, 63]!
      pawns: {
        yellow: [-1, -1, -1, -1],
        blue: [12, 29, 46, 63],
        red: [-1, -1, -1, -1],
        green: [-1, -1, -1, -1],
      },
      hasCapturedAtLeastOnce: {
        yellow: false,
        blue: false,
        red: false,
        green: false,
      },
      winnerPlayerId: null,
      winnerName: null,
      winnerColors: [],
      placements: [],
      firstPlacePlayerId: null,
      secondPlacePlayerId: null,
      lastAnnouncementDarija: 'مرحبا بكم فـ طابلة العساس (L3ASSAS)! العساس كيحمي خانات الأمان 12، 29، 46، 63.',
      lastAnnouncementMSA: 'مرحباً بكم في طاولة العساس! العساس يبدأ بحماية مربعات الأمان 12، 29، 46، 63.',
      history: [],
      turnStartTime: null,
      turnDurationSeconds: resolvedTurnDuration,
      matchDurationSeconds: null,
      matchStartedAt: null,
      matchEndsAt: null,
      isDraw: false,
      hasUsedOpeningFive: { yellow: false, blue: true, red: false, green: false },
      openingFiveUsed: { yellow: false, blue: true, red: false, green: false },
      hasReleasedPawnAtLeastOnce: { yellow: false, blue: true, red: false, green: false },
      extraRollPendingAfterBonus: false,
    };
  }

  // 4. Default / Mode 4: 4-Player Free-For-All
  const initialColors: PlayerColor[] =
    mode === 2 ? getAllocatedColorsForTwoPlayers(rules.twoPlayerPairing)[0] : ['yellow'];

  return {
    roomCode,
    mode,
    gameModeType: '4p_ffa',
    status: 'WAITING',
    rules,
    players: [
      {
        playerId: hostPlayerId,
        socketId: hostSocketId,
        name: hostName || 'اللاعب 1',
        assignedColors: initialColors,
        connected: true,
        isHost: true,
        isReady: true,
        capturesCount: 0,
      },
    ],
    currentTurnIndex: startingTurnIndex,
    stateSeq: 1,
    diceRoll: null,
    isRolling: false,
    consecutiveSixes: 0,
    lastMovedPawn: null,
    pendingBonus: 0,
    pawns: {
      yellow: [-1, -1, -1, -1],
      blue: [-1, -1, -1, -1],
      red: [-1, -1, -1, -1],
      green: [-1, -1, -1, -1],
    },
    hasCapturedAtLeastOnce: {
      yellow: false,
      blue: false,
      red: false,
      green: false,
    },
    winnerPlayerId: null,
    winnerName: null,
    winnerColors: [],
    placements: [],
    firstPlacePlayerId: null,
    secondPlacePlayerId: null,
    lastAnnouncementDarija: 'مرحبا بيكم فـ البرشي المغربي الأصيل! نتسناو اللعابة يدخلو.',
    lastAnnouncementMSA: 'مرحباً بكم في البرشي المغربي الأصيل! بانتظار انضمام اللاعبين.',
    history: [],
    turnStartTime: null,
    turnDurationSeconds: resolvedTurnDuration,
    matchDurationSeconds: null,
    matchStartedAt: null,
    matchEndsAt: null,
    isDraw: false,
    hasUsedOpeningFive: {
      yellow: false,
      blue: false,
      red: false,
      green: false,
    },
    openingFiveUsed: {
      yellow: false,
      blue: false,
      red: false,
      green: false,
    },
    hasReleasedPawnAtLeastOnce: {
      yellow: false,
      blue: false,
      red: false,
      green: false,
    },
    extraRollPendingAfterBonus: false,
  };
}

export const ONE_VS_ONE_EXCLUSIVE_MATCH_TIMERS_SECONDS = [10, 15, 30] as const;

export function isOneVsOneEightPawnMode(state: GameRoomState | undefined | null): boolean {
  return Boolean(state && state.mode === 2 && state.gameModeType === '1v1_classic');
}

export function isMatchTimerAllowedForMode(
  _stateOrMode: Pick<GameRoomState, 'mode' | 'gameModeType'> | 2 | 3 | 4,
  durationSeconds: number | null | undefined
): boolean {
  // Match timeout is disabled globally: matches never end by clock, only when all pawns finish.
  return durationSeconds === null || durationSeconds === undefined || durationSeconds <= 0;
}

/**
 * Explicitly clears match time-limit fields so the game never terminates by clock timeout.
 */
export function disableMatchTimeout(state: GameRoomState): void {
  state.matchDurationSeconds = null;
  state.matchEndsAt = null;
  state.matchTimeResultBreakdown = undefined;
}

/**
 * Checks match victory strictly by ALL pawns of a player reaching goal ('ALL_PAWNS_FINISHED').
 * Matches never end by time expiration.
 */
export function checkMatchWinnerByAllPawnsFinished(state: GameRoomState): {
  hasWinner: boolean;
  winner: PlayerSlot | null;
  reason?: 'ALL_PAWNS_FINISHED';
} {
  for (const player of state.players) {
    if (player.playerId === 'guard-bot') continue;
    const assigned = player.assignedColors || [];
    if (assigned.length === 0) continue;
    const allFinished = assigned.every((c) => {
      const pawns = state.pawns[c] || [];
      return pawns.length > 0 && pawns.every((pos) => isPawnInGoal(c, pos, state));
    });
    if (allFinished) {
      return {
        hasWinner: true,
        winner: player,
        reason: 'ALL_PAWNS_FINISHED',
      };
    }
  }
  return {
    hasWinner: false,
    winner: null,
  };
}

export function getControlledColorsForTurn(
  state: GameRoomState,
  turnColor?: PlayerColor
): PlayerColor[] {
  const active = turnColor || getCurrentActiveColor(state);
  if (isOneVsOneEightPawnMode(state)) {
    const owner = getOwnerOfColor(state, active);
    if (owner && owner.assignedColors.length >= 2) {
      return owner.assignedColors;
    }
    if (ONE_VS_ONE_TEAM_1_COLORS.includes(active)) {
      return [...ONE_VS_ONE_TEAM_1_COLORS];
    }
    return [...ONE_VS_ONE_TEAM_2_COLORS];
  }
  return [active];
}

export function isColorControlledByActivePlayer(
  state: GameRoomState,
  color: PlayerColor
): boolean {
  return getControlledColorsForTurn(state).includes(color);
}

/**
 * Returns the effective route color and configuration for a pawn of `color` in `state`.
 * In true 1v1 mode (`1v1_classic`):
 * - All 8 Player 1 pawns (4 BLUE + 4 YELLOW) follow the BLUE route (Bottom-Right):
 *   start square 5, outer track -> entry 68 -> BLUE finishing lane 201..207 -> BLUE goal 208.
 *   YELLOW finishing lane (101..108) is never used.
 * - All 8 Player 2 pawns (4 GREEN + 4 RED) follow the GREEN route (Top-Left):
 *   start square 39, outer track -> entry 34 -> GREEN finishing lane 401..407 -> GREEN goal 408.
 *   RED finishing lane (301..308) is never used.
 * In all other modes (including 4-player mode), each color strictly follows its own COLOR_CONFIG[color].
 */
export function getEffectiveRouteColor(
  state: GameRoomState | undefined | null,
  color: PlayerColor
): PlayerColor {
  if (state && isOneVsOneEightPawnMode(state)) {
    return ONE_VS_ONE_TEAM_1_COLORS.includes(color) ? 'blue' : 'green';
  }
  return color;
}

export function getEffectiveColorConfig(
  state: GameRoomState | undefined | null,
  color: PlayerColor
): ColorMetadata {
  return COLOR_CONFIG[getEffectiveRouteColor(state, color)];
}

export function getEffectiveStartCell(state: GameRoomState, color: PlayerColor): number {
  return getEffectiveColorConfig(state, color).startCell;
}

export function hasEverReleasedPawn(state: GameRoomState, color: PlayerColor): boolean {
  const colorsToCheck = isOneVsOneEightPawnMode(state)
    ? getControlledColorsForTurn(state, color)
    : [color];
  for (const c of colorsToCheck) {
    if (state.hasReleasedPawnAtLeastOnce?.[c]) return true;
    if (state.hasUsedOpeningFive?.[c] || state.openingFiveUsed?.[c]) return true;
    if (countPawnsOutsideNest(state, c) > 0) return true;
  }
  return false;
}

export function getCurrentActiveColor(state: GameRoomState): PlayerColor {
  return PLAYER_ORDER[state.currentTurnIndex];
}

/**
 * Authoritative team-ownership function for 1v1 mode:
 * - BLUE and YELLOW belong to Player 1 ('player1')
 * - RED and GREEN belong to Player 2 ('player2')
 */
export function getTeamOwnerForColor(color: PlayerColor): 'player1' | 'player2' {
  if (color === 'blue' || color === 'yellow') {
    return 'player1';
  }
  return 'player2';
}

export function getOwnerOfColor(state: GameRoomState, color: PlayerColor): PlayerSlot | undefined {
  const directOwner = state.players.find((p) => p.assignedColors.includes(color));
  if (directOwner) return directOwner;
  if (isOneVsOneEightPawnMode(state)) {
    const teamOwner = getTeamOwnerForColor(color);
    return state.players.find((p) =>
      p.assignedColors.some((c) => getTeamOwnerForColor(c) === teamOwner)
    );
  }
  return undefined;
}

export function areColorsTeammates(state: GameRoomState, c1: PlayerColor, c2: PlayerColor): boolean {
  if (c1 === c2) return true;
  if (isOneVsOneEightPawnMode(state)) {
    return getTeamOwnerForColor(c1) === getTeamOwnerForColor(c2);
  }
  if (state.mode === 4 && state.gameModeType !== '2v2_team') {
    return false;
  }
  if (state.gameModeType === '2v2_team') {
    if (state.teamAssignments) {
      return state.teamAssignments[c1] === state.teamAssignments[c2];
    }
    const team1: PlayerColor[] = ['yellow', 'red'];
    const team2: PlayerColor[] = ['green', 'blue'];
    if (team1.includes(c1) && team1.includes(c2)) return true;
    if (team2.includes(c1) && team2.includes(c2)) return true;
  }
  const owner1 = getOwnerOfColor(state, c1);
  const owner2 = getOwnerOfColor(state, c2);
  return Boolean(owner1 && owner2 && owner1.playerId === owner2.playerId);
}

export function areColorsOpponents(state: GameRoomState, c1: PlayerColor, c2: PlayerColor): boolean {
  return !areColorsTeammates(state, c1, c2);
}

export function isPawnInNest(pos: number): boolean {
  return pos === -1;
}

export function isPawnInGoal(
  color: PlayerColor,
  pos: number,
  state?: GameRoomState | null
): boolean {
  return pos === getEffectiveColorConfig(state, color).homePitch;
}

export function isPawnInHomeLane(
  color: PlayerColor,
  pos: number,
  state?: GameRoomState | null
): boolean {
  const start = getEffectiveColorConfig(state, color).homeLaneStart;
  return pos >= start && pos <= start + 6;
}

export function isHomeLaneEntryMove(
  state: GameRoomState | undefined | null,
  color: PlayerColor,
  fromPos: number,
  toPos: number
): boolean {
  if (fromPos < 1 || fromPos > 68) return false;
  return isPawnInHomeLane(color, toPos, state) || isPawnInGoal(color, toPos, state);
}

export function isPawnProtectedFromThreeSixes(
  color: PlayerColor,
  pos: number,
  state?: GameRoomState | null
): boolean {
  if (pos === -1) return true;
  if (isPawnInHomeLane(color, pos, state) || isPawnInGoal(color, pos, state)) return true;
  if (SAFE_SQUARES.includes(pos)) return true;
  return false;
}

export function hasPawnInForwardPosition(state: GameRoomState, color: PlayerColor): boolean {
  const cfg = getEffectiveColorConfig(state, color);
  return state.pawns[color].some(
    (pos) => isPawnInHomeLane(color, pos, state) || isPawnInGoal(color, pos, state) || pos === cfg.entryCell
  );
}

export function hasPawnInSafeSquare(state: GameRoomState, color: PlayerColor): boolean {
  return state.pawns[color].some(
    (pos) => pos !== -1 && isPawnProtectedFromThreeSixes(color, pos, state)
  );
}

export function getCandidatePawnForThreeSixesPenalty(state: GameRoomState, color: PlayerColor): number {
  if (state.lastMovedPawn && state.lastMovedPawn.color === color) {
    const lastPos = state.pawns[color][state.lastMovedPawn.pawnIndex];
    if (lastPos !== -1 && !isPawnProtectedFromThreeSixes(color, lastPos, state)) {
      return state.lastMovedPawn.pawnIndex;
    }
    // If the last moved pawn is on a safe square (سيگيرو), in the home lane, or in goal,
    // safe-square rules protect it. It must NOT be returned to base.
    return -1;
  }

  return -1;
}

export function getThirdSixPenaltyTargetWhenNoSafePawn(
  state: GameRoomState,
  controlledColors: PlayerColor[],
  activeColor: PlayerColor
): { color: PlayerColor; pawnIndex: number } | null {
  if (state.lastMovedPawn && controlledColors.includes(state.lastMovedPawn.color)) {
    const lastPos = state.pawns[state.lastMovedPawn.color]?.[state.lastMovedPawn.pawnIndex];
    if (lastPos !== undefined && lastPos !== -1 && !isPawnProtectedFromThreeSixes(state.lastMovedPawn.color, lastPos, state)) {
      return {
        color: state.lastMovedPawn.color,
        pawnIndex: state.lastMovedPawn.pawnIndex,
      };
    }
  }

  // Fallback: if lastMovedPawn is null/unavailable, never leave an unprotected on-board pawn on the board.
  // Prioritize unprotected short-group pawns (< 4 active pawns out) ahead of long-track groups, then furthest progress.
  const orderedColors: PlayerColor[] = [
    activeColor,
    ...controlledColors.filter((c) => c !== activeColor),
  ];
  let bestTarget: { color: PlayerColor; pawnIndex: number; isShortGroup: boolean; progress: number } | null = null;

  for (const c of orderedColors) {
    const pawns = state.pawns[c] || [];
    const isShortGroup = !isColorEligibleForLongSix(state, c);
    for (let idx = 0; idx < pawns.length; idx++) {
      const pos = pawns[idx];
      if (pos !== -1 && !isPawnProtectedFromThreeSixes(c, pos, state)) {
        const progress = getPawnStepProgress(state, c, pos);
        const isBetter =
          !bestTarget ||
          (isShortGroup && !bestTarget.isShortGroup) ||
          (isShortGroup === bestTarget.isShortGroup && progress > bestTarget.progress);
        if (isBetter) {
          bestTarget = { color: c, pawnIndex: idx, isShortGroup, progress };
        }
      }
    }
  }

  return bestTarget ? { color: bestTarget.color, pawnIndex: bestTarget.pawnIndex } : null;
}

export function countPawnsOutsideNest(state: GameRoomState, color: PlayerColor): number {
  // In Moroccan Parchisi, if all 4 pawns have left the nest (on board or in goal), 6 counts as 12
  return state.pawns[color].filter((pos) => pos !== -1).length;
}

/**
 * In Tangier Parchisi, a long six (12 steps) is available when the player has four eligible
 * pawns of that color outside the base that have not completed their final entry into the home/finish area.
 * A pawn entering its finishing home lane (الشبكة) still counts as an active/eligible pawn as long
 * as it has not yet completed its final entry into the home/finish area (cfg.homePitch).
 * Only after a pawn has fully completed its entry into the final home/finish area (pos === cfg.homePitch)
 * does it stop counting as an eligible pawn outside the base/home.
 * Once only three eligible pawns remain because one pawn has fully finished, that color may use only
 * the short six (6 steps).
 */
export function countEligiblePawnsOutsideBase(state: GameRoomState, color: PlayerColor): number {
  return state.pawns[color].filter(
    (pos) => pos !== -1 && !isPawnInGoal(color, pos, state)
  ).length;
}

/**
 * Evaluates whether a specific pawn color qualifies for the 12-step LONG SIX (الستطويلة).
 * Calculated separately for each pawn color (`blue`, `yellow`, `red`, `green`):
 * - If all 4 eligible pawns of that color are outside home, that color qualifies for the 12-step LONG SIX.
 * - If that color has only 1, 2, or 3 pawns outside home, its pawns use the 6-step SHORT SIX.
 * - The other color's pawn count never affects this calculation.
 */
export function isColorEligibleForLongSix(state: GameRoomState, color: PlayerColor): boolean {
  const totalPawns = state.pawns[color]?.length ?? 4;
  const eligiblePawnsCount = countEligiblePawnsOutsideBase(state, color);
  return eligiblePawnsCount === totalPawns && totalPawns > 0;
}

export function isTeamEligibleForLongSix(state: GameRoomState, color: PlayerColor): boolean {
  return isColorEligibleForLongSix(state, color);
}

/**
 * Determines whether a capture executed by `capturingColor` earns an extra turn (re-roll):
 * - Capturing on any non-6 (such as 4) or during a bonus move NEVER earns an extra roll.
 * - Capturing on a long 6 (all 4 pawns out -> 12 steps) NEVER earns an extra roll.
 * - Capturing on a short 6 (6 steps, consecutiveSixes < 3) earns an extra roll.
 */
export function doesCaptureColorEarnExtraTurn(
  state: GameRoomState,
  capturingColor: PlayerColor
): boolean {
  return resolveCanRollAgain({
    diceValue: state.pendingBonus > 0 ? null : state.diceRoll,
    didCapture: true,
    isThirdSixPenalty: state.consecutiveSixes >= 3,
    isLongSixCapture: isColorEligibleForLongSix(state, capturingColor),
  });
}

/**
 * Accurately calculate the exact remaining steps for a pawn to its goal finish.
 * Returns null if the pawn is in nest (-1) or already in goal.
 */
export function getRemainingStepsToFinish(
  state: GameRoomState,
  color: PlayerColor,
  pawnIndex: number
): number | null {
  const pos = state.pawns[color][pawnIndex];
  const cfg = getEffectiveColorConfig(state, color);

  if (pos === -1 || pos === cfg.homePitch) return null;

  if (pos >= cfg.homeLaneStart && pos < cfg.homePitch) {
    return cfg.homePitch - pos;
  }

  if (pos >= 1 && pos <= 68) {
    let stepsToEntry = 0;
    if (pos <= cfg.entryCell) {
      stepsToEntry = cfg.entryCell - pos;
    } else {
      stepsToEntry = 68 - pos + cfg.entryCell;
    }
    // From entryCell, 1 step into homeLaneStart (step 1), then 7 steps to homePitch = 8 steps
    return stepsToEntry + 8;
  }

  return null;
}

/**
 * Universal 10-step trigger squares where a pawn sits EXACTLY 10 steps away from its finish line:
 * - yellow (Asfar): 15 (2 steps to entry 17 + 8 steps in home lane = 10 steps to 108)
 * - green (Akhdar): 32 (2 steps to entry 34 + 8 steps in home lane = 10 steps to 408)
 * - red (Ahmar): 49 (2 steps to entry 51 + 8 steps in home lane = 10 steps to 308)
 * - blue (Azraq): 66 (2 steps to entry 68 + 8 steps in home lane = 10 steps to 208)
 */
export const DESIGNATED_HOME_ENTRY_TEN_STEP_CELLS: Record<PlayerColor, number> = {
  yellow: 15,
  green: 32,
  red: 49,
  blue: 66,
};

export function getHomeEntryPositionWithTenSteps(
  color: PlayerColor,
  state?: GameRoomState | null
): number {
  return DESIGNATED_HOME_ENTRY_TEN_STEP_CELLS[getEffectiveRouteColor(state, color)];
}

/**
 * Checks whether the active player currently has a 10-step goal/finish bonus (`pendingBonus === 10`
 * awarded for finishing a piece) AND has another piece sitting on its color's universal trigger
 * square (Yellow: 15, Green: 32, Red: 49, Blue: 66 — or the shared route's 10-step square in 1v1_classic)
 * with a valid 10-step move into the finish line.
 */
export function getMandatoryChainScoringTenStepMoves(
  state: GameRoomState,
  candidateMoves?: LegalMove[]
): LegalMove[] {
  if (state.pendingBonus !== 10) return [];
  if (state.pendingBonusSource === 'capture') return [];

  const color = getCurrentActiveColor(state);
  const rawMoves = candidateMoves ?? computeRawLegalMoves(state, color, state.pendingBonus);

  return rawMoves.filter((m) => {
    if (m.stepsUsed !== 10 || !m.isGoalEntry) return false;
    const triggerCell = getHomeEntryPositionWithTenSteps(m.color, state);
    return (
      m.from === triggerCell &&
      getRemainingStepsToFinish(state, m.color, m.pawnIndex) === 10
    );
  });
}

export function getPawnsAtCell(
  state: GameRoomState,
  cell: number
): Array<{ color: PlayerColor; pawnIndex: number }> {
  const list: Array<{ color: PlayerColor; pawnIndex: number }> = [];
  for (const color of PLAYER_ORDER) {
    state.pawns[color].forEach((pos, idx) => {
      if (pos === cell) {
        list.push({ color, pawnIndex: idx });
      }
    });
  }
  return list;
}

/**
 * Checks if a cell has a barrier/block (2 pawns on the same cell).
 * In Moroccan Parchisi, 2 friendly pawns (or 2 pawns on a safe square) form a block.
 */
export function isCellBlocked(state: GameRoomState, cell: number): boolean {
  const occupants = getPawnsAtCell(state, cell);
  return occupants.length >= 2;
}

/**
 * Checks if two friendly pawns of `color` form a block anywhere on the track.
 */
export function getFriendlyBlockCells(state: GameRoomState, color: PlayerColor): number[] {
  const counts = new Map<number, number>();
  const colorsToCheck = isOneVsOneEightPawnMode(state)
    ? getControlledColorsForTurn(state, color)
    : [color];
  for (const c of colorsToCheck) {
    for (const pos of state.pawns[c] || []) {
      if (pos > 0 && pos < 500 && !isPawnInGoal(c, pos, state)) {
        counts.set(pos, (counts.get(pos) || 0) + 1);
      }
    }
  }
  const blockedCells: number[] = [];
  counts.forEach((count, cell) => {
    if (count >= 2) blockedCells.push(cell);
  });
  return blockedCells;
}

/**
 * Returns all safe square positions where a blockade (سيگيرو) exists involving `color`.
 * Under Tangier rules, a safe-square blockade is formed by 2 or more pawns occupying a safe square,
 * which includes:
 * - Two same-color pawns stacked together on a safe square.
 * - A mixed-color blockade where the player's pawn and an opponent's pawn occupy the same safe square.
 * When rolling 6, the player must open this blockade using their own pawn.
 */
export function getSafeSquareBlockadeCellsForColor(state: GameRoomState, color: PlayerColor): number[] {
  const blockedSafeCells: number[] = [];
  const colorsToCheck = isOneVsOneEightPawnMode(state)
    ? getControlledColorsForTurn(state, color)
    : [color];
  for (const cell of SAFE_SQUARES) {
    const occupants = getPawnsAtCell(state, cell);
    if (occupants.length >= 2 && occupants.some((o) => colorsToCheck.includes(o.color))) {
      blockedSafeCells.push(cell);
    }
  }
  return blockedSafeCells;
}

export function getSafeSquareStackedCells(state: GameRoomState, color: PlayerColor): number[] {
  return getSafeSquareBlockadeCellsForColor(state, color);
}

/**
 * Returns all safe square positions where a same-color stacked pair (المشدودين / Mchdoudeen)
 * of pawns belonging to `color` (or active team in 1v1) currently sits.
 */
export function getMchdoudeenSafeSquareCells(state: GameRoomState, color: PlayerColor): number[] {
  const mchdoudeenCells: number[] = [];
  const colorsToCheck = isOneVsOneEightPawnMode(state)
    ? getControlledColorsForTurn(state, color)
    : [color];

  for (const cell of SAFE_SQUARES) {
    const occupants = getPawnsAtCell(state, cell);
    for (const c of colorsToCheck) {
      const sameColorCount = occupants.filter((o) => o.color === c).length;
      if (sameColorCount >= 2 && !mchdoudeenCells.includes(cell)) {
        mchdoudeenCells.push(cell);
      }
    }
  }
  return mchdoudeenCells;
}

/**
 * Gets the designated name of a pawn if assigned, falling back to owner or empty.
 */
export function getPawnName(
  state: GameRoomState | null | undefined,
  color: PlayerColor,
  pawnIndex: number
): string {
  if (!state) return '';
  const key1 = `${color}-${pawnIndex}`;
  const key2 = `${color}:${pawnIndex}`;
  if (state.pawnNames?.[key1]) return state.pawnNames[key1];
  if (state.pawnNames?.[key2]) return state.pawnNames[key2];
  const owner = state.players?.find((p) => p.assignedColors?.includes(color));
  if (owner?.name) return owner.name;
  return '';
}

/**
 * Checks whether the specified pawn is the named pawn "Raned" (case-insensitive).
 * Supports explicit pawn naming in state, owner player named Raned, or explicit name parameter.
 */
export function isPawnNamedRaned(
  state: GameRoomState | null | undefined,
  color: PlayerColor,
  pawnIndex: number,
  explicitName?: string
): boolean {
  if (explicitName && explicitName.trim().toLowerCase() === 'raned') return true;
  if (!state) return false;
  const key1 = `${color}-${pawnIndex}`;
  const key2 = `${color}:${pawnIndex}`;
  if (state.pawnNames?.[key1]?.trim().toLowerCase() === 'raned') return true;
  if (state.pawnNames?.[key2]?.trim().toLowerCase() === 'raned') return true;
  const owner = state.players?.find((p) => p.assignedColors?.includes(color));
  if (owner?.name && owner.name.trim().toLowerCase() === 'raned') return true;
  return false;
}

/**
 * Inspects the board for all stacked/blocked pawns on safe squares across all players (both current and opponents).
 */
export function getAllSafeSquareStackedBlocks(state: GameRoomState): Array<{
  color: PlayerColor;
  cell: number;
  pawnIndices: number[];
}> {
  const blocks: Array<{ color: PlayerColor; cell: number; pawnIndices: number[] }> = [];
  for (const c of PLAYER_ORDER) {
    const safeCells = getSafeSquareStackedCells(state, c);
    for (const cell of safeCells) {
      const pawnIndices: number[] = [];
      state.pawns[c].forEach((pos, idx) => {
        if (pos === cell) pawnIndices.push(idx);
      });
      blocks.push({ color: c, cell, pawnIndices });
    }
  }
  return blocks;
}

/**
 * Compute step-by-step path from `fromPos` for `steps` steps for `color`.
 * Returns null if overshooting goal or blocked along intermediate or destination squares.
 */
export function traceMovePath(
  state: GameRoomState,
  color: PlayerColor,
  pawnIndex: number,
  steps: number
): { destination: number; path: number[] } | null {
  const currentPos = state.pawns[color][pawnIndex];
  const cfg = getEffectiveColorConfig(state, color);

  // Case 1: Pawn is in Home Nest (-1)
  if (currentPos === -1) {
    if (!isQualifyingPawnReleaseRoll(state.rules, steps)) return null;
    const startCell = getEffectiveStartCell(state, color);
    const occupants = getPawnsAtCell(state, startCell);

    // If start cell has < 2 pawns, can always exit
    if (occupants.length < 2) {
      return { destination: startCell, path: [startCell] };
    }

    // If start cell has 2 pawns:
    // Only if at least one pawn belongs to an opponent (!areColorsTeammates) can the exiting pawn capture it!
    // Friendly pawns belonging to the same team are NEVER captured.
    const opponentOccupant = occupants.find((o) => !areColorsTeammates(state, color, o.color));
    if (opponentOccupant) {
      return { destination: startCell, path: [startCell] };
    }

    // If both occupants belong to the same team, the starting square is full (friendly blockade)
    return null;
  }

  // Case 2: Pawn is already in Goal
  if (currentPos === cfg.homePitch) {
    return null;
  }

  // Case 3: Pawn is on Track (1..68) or in Home Lane (cfg.homeLaneStart .. cfg.homeLaneStart+6)
  let pos = currentPos;
  const path: number[] = [];

  for (let s = 1; s <= steps; s++) {
    if (pos >= 1 && pos <= 68) {
      if (pos === cfg.entryCell) {
        // Step into color-specific home lane cell 1
        pos = cfg.homeLaneStart;
      } else {
        pos = (pos % 68) + 1;
      }
    } else if (pos >= cfg.homeLaneStart && pos < cfg.homePitch) {
      pos = pos + 1;
    } else {
      // Overshot goal
      return null;
    }

    // Cannot pass through OR land on a blocked cell (2 pawns already on that cell),
    // EXCEPT the final goal pitch where all 4 pawns gather
    if (pos !== cfg.homePitch) {
      if (isCellBlocked(state, pos)) {
        return null;
      }
    }

    path.push(pos);
  }

  return { destination: pos, path };
}

/**
 * Determine if landing on `targetCell` results in a capture.
 */
export function evaluateCaptureOnLanding(
  state: GameRoomState,
  color: PlayerColor,
  targetCell: number,
  isExitMove: boolean
): { color: PlayerColor; pawnIndex: number; isTeammate: boolean } | undefined {
  if (targetCell < 1 || targetCell > 68) return undefined;

  const occupants = getPawnsAtCell(state, targetCell);
  if (occupants.length === 0) return undefined;

  const isOwnStartSquare = targetCell === getEffectiveStartCell(state, color);
  const isSafe = (state.rules?.safeSquaresEnabled ?? true) && SAFE_SQUARES.includes(targetCell);

  // When exiting home with a 5 onto own start square:
  if (isExitMove && isOwnStartSquare) {
    // Only capture an opponent pawn (!areColorsTeammates).
    // Friendly pawns of the same team (e.g. BLUE + YELLOW or RED + GREEN) must NEVER capture each other!
    const opponent = occupants.find((o) => !areColorsTeammates(state, color, o.color));
    if (opponent) {
      return { ...opponent, isTeammate: false };
    }
    return undefined;
  }

  // On normal safe squares, no capture is possible
  if (isSafe) {
    return undefined;
  }

  // If the active moving color is the Guard (L3ASSAS):
  // Rule: Guard cannot capture an opponent whose pawns are all still in home!
  if (state.guardColor && color === state.guardColor) {
    const target = occupants.find((o) => {
      if (areColorsTeammates(state, color, o.color)) return false;
      const countOutside = countPawnsOutsideNest(state, o.color);
      return countOutside > 0;
    });
    if (target) {
      return { ...target, isTeammate: false };
    }
    return undefined;
  }

  // Normal track square: capture opponent or guard pawn (regular players can capture Guard)
  const target = occupants.find((o) => !areColorsTeammates(state, color, o.color));
  if (target) {
    return { ...target, isTeammate: false };
  }

  return undefined;
}

/**
 * Checks whether a specific color activates "الفتحة الإجبارية بـ 6" (mandatory barrier opening on 6)
 * because it has stacked/renewed barrier pawns ("مجددين") on the board alongside at least one pawn in base.
 */
export function hasColorRenewedMandatoryOpening(
  state: GameRoomState,
  targetColor: PlayerColor,
  diceValue: number | null
): boolean {
  if (diceValue !== 6 || (state.pendingBonus || 0) > 0) return false;
  const pawns = state.pawns[targetColor] || [];
  const hasPawnInBase = pawns.some((pos) => pos === -1);
  if (!hasPawnInBase) return false;

  const friendlyBlocks = getFriendlyBlockCells(state, targetColor);
  const safeBlocks = getSafeSquareBlockadeCellsForColor(state, targetColor);
  return pawns.some(
    (pos) =>
      pos !== -1 &&
      !isPawnInGoal(targetColor, pos, state) &&
      (friendlyBlocks.includes(pos) || safeBlocks.includes(pos))
  );
}

/**
 * Checks specifically whether Yellow's renewed/stacked pawns ("صفر مجددين") + a Yellow pawn in base
 * trigger the mandatory opening on a roll of 6.
 */
export function hasYellowRenewedMandatoryOpening(
  state: GameRoomState,
  diceValue: number | null
): boolean {
  return hasColorRenewedMandatoryOpening(state, 'yellow', diceValue);
}

/**
 * 1v1 (8-pawn) Rule 1 — Mandatory Yellow pawn opening/movement first on a roll of 6
 * for the player with 3 Yellow pawns out (+ 1 locked in yard) and 4 Blue pawns out:
 * - Active mode is 1v1 8-pawn (`1v1_classic`) and active player controls both `blue` and `yellow`.
 * - Current roll is a normal `6` (not a bonus move).
 * - Blue has all 4 active pawns outside base, Yellow has 3 active pawns outside base and
 *   at least 1 Yellow pawn still locked in the yard/start (`-1`).
 * - Triggered until Yellow has opened/moved on this 6-roll sequence (`!state.yellowOpenedForSixTurn`)
 *   or while Yellow still has an unopened stacked barrier (`hasYellowRenewedMandatoryOpening`).
 * Blue pawns cannot move until Yellow is opened; only on a subsequent/allowed 6 can Blue play normally.
 */
export function hasMandatoryYellowOpeningOnSix(
  state: GameRoomState,
  controlledColors: PlayerColor[],
  diceValue: number | null
): boolean {
  if (diceValue !== 6 || (state.pendingBonus || 0) > 0) return false;
  if (!isOneVsOneEightPawnMode(state)) return false;
  if (!controlledColors.includes('blue') || !controlledColors.includes('yellow')) return false;

  const blueEligibleOut = countEligiblePawnsOutsideBase(state, 'blue');
  const yellowEligibleOut = countEligiblePawnsOutsideBase(state, 'yellow');
  const yellowInBaseCount = (state.pawns.yellow || []).filter((pos) => pos === -1).length;

  if (blueEligibleOut !== 4 || yellowEligibleOut !== 3 || yellowInBaseCount <= 0) {
    return false;
  }

  return !state.yellowOpenedForSixTurn || hasYellowRenewedMandatoryOpening(state, diceValue);
}

/**
 * 1v1 (8-pawn) Rule 3 — Pairing/balance condition for playing a 6 on a Blue pawn
 * inside the Blue home stretch (201..207):
 * Requires at least one Blue pawn AND at least one Yellow pawn currently in play/available
 * (outside the yard `-1` and not yet finished in the final goal `homePitch`).
 */
export function hasBlueAndYellowInPlayBalance(state: GameRoomState): boolean {
  const blueInPlay = countEligiblePawnsOutsideBase(state, 'blue');
  const yellowInPlay = countEligiblePawnsOutsideBase(state, 'yellow');
  return blueInPlay >= 1 && yellowInPlay >= 1;
}

/**
 * 1v1 (8-pawn) Rules 2 & 3 — Validates whether a Blue pawn currently in the Blue home stretch
 * (201..207) can legally play a 6 (6 or 12 steps):
 * - Rule 2: Must have enough remaining steps/space to finish cleanly without overshooting
 *   or passing/landing on a blocked/invalid square (12 steps always overshoots the 7-cell home stretch).
 * - Rule 3: In 1v1 8-pawn mode, requires at least one Blue pawn and one Yellow pawn in play/available.
 */
export function canPlaySixOnBlueHomeStretchPawn(
  state: GameRoomState,
  pawnIndex: number,
  steps: number
): { allowed: boolean; reason?: 'OVERSHOOT_OR_INVALID_HOME_STRETCH' | 'MISSING_BLUE_YELLOW_PAIRING' } {
  const fromPos = state.pawns.blue?.[pawnIndex];
  if (fromPos === undefined || !isPawnInHomeLane('blue', fromPos, state)) {
    return { allowed: true };
  }

  // Rule 2: Never allow 12 steps or any move that overshoots goal or hits an invalid/blocked cell
  const remainingSteps = getRemainingStepsToFinish(state, 'blue', pawnIndex);
  if (remainingSteps === null || steps > remainingSteps) {
    return { allowed: false, reason: 'OVERSHOOT_OR_INVALID_HOME_STRETCH' };
  }

  const trace = traceMovePath(state, 'blue', pawnIndex, steps);
  const cfg = getEffectiveColorConfig(state, 'blue');
  if (!trace || trace.destination > cfg.homePitch) {
    return { allowed: false, reason: 'OVERSHOOT_OR_INVALID_HOME_STRETCH' };
  }

  // Rule 3: In 1v1 8-pawn mode, require at least one Blue pawn and one Yellow pawn in play/available
  // whenever Yellow has already participated in the match (not completely untouched in base while Blue
  // has no remaining 12-step outer-track moves).
  const yellowHasParticipated = (state.pawns.yellow || []).some((pos) => pos !== -1);
  if (isOneVsOneEightPawnMode(state) && yellowHasParticipated && !hasBlueAndYellowInPlayBalance(state)) {
    return { allowed: false, reason: 'MISSING_BLUE_YELLOW_PAIRING' };
  }

  return { allowed: true };
}

/**
 * Computes all valid moves for the current active color (or controlled team colors in 1v1_classic) and step count,
 * WITHOUT filtering out non-captures yet (so we can either filter or apply mandatory capture penalty).
 */
export function computeRawLegalMoves(
  state: GameRoomState,
  color: PlayerColor,
  rawSteps: number,
  options?: { preserveCaptureTrapCandidates?: boolean }
): LegalMove[] {
  const controlledColors = isOneVsOneEightPawnMode(state)
    ? getControlledColorsForTurn(state, color)
    : [color];
  const anyColorEligibleForLongSix = controlledColors.some((c) => isColorEligibleForLongSix(state, c));
  const friendlyBlocks = getFriendlyBlockCells(state, color);
  const isBonusMove = state.pendingBonus > 0;
  const hasPawnsInNest = controlledColors.some((c) =>
    (state.pawns[c] || []).some((pos) => pos === -1)
  );
  const isQualifyingRelease = !isBonusMove && isQualifyingPawnReleaseRoll(state.rules, rawSteps);

  // 1. Mandatory Pawn Release Priority (Tangier & Moroccan Rule):
  // ABSOLUTE RULE: When a player rolls a 5 (or any qualifying exit roll) and has pawns still locked in their starting base,
  // releasing a pawn from the base is strictly mandatory!
  if (isQualifyingRelease && hasPawnsInNest) {
    const exitMoves: LegalMove[] = [];
    for (const c of controlledColors) {
      const cPawns = state.pawns[c] || [];
      for (let pawnIndex = 0; pawnIndex < cPawns.length; pawnIndex++) {
        const fromPos = cPawns[pawnIndex];
        if (fromPos !== -1) continue;

        const trace = traceMovePath(state, c, pawnIndex, rawSteps);
        if (trace) {
          const isExitMove = true;
          const capturedTarget = evaluateCaptureOnLanding(state, c, trace.destination, isExitMove);
          exitMoves.push({
            color: c,
            pawnIndex,
            from: -1,
            to: trace.destination,
            stepsUsed: rawSteps,
            isExitMove,
            isCaptureMove: Boolean(capturedTarget),
            capturedTarget,
            isGoalEntry: false,
            breaksBlock: false,
          });
        }
      }
    }

    if (exitMoves.length > 0) {
      // Releasing a locked pawn is strictly mandatory!
      return exitMoves;
    }
  }

  // 1b. Cooperative Teammate Release Support on 5 in 2v2 Mode:
  // If active player has rolled a 5 and has no locked pawns in their own nest,
  // but their teammate still has locked pawns in nest, offer cooperative teammate release!
  if (isQualifyingRelease && !hasPawnsInNest && state.gameModeType === '2v2_team') {
    const teammateColor: PlayerColor = state.teamAssignments
      ? PLAYER_ORDER.find(
          (c) => c !== color && state.teamAssignments![c] === state.teamAssignments![color]
        ) ||
        (color === 'yellow' ? 'red' : color === 'red' ? 'yellow' : color === 'green' ? 'blue' : 'green')
      : color === 'yellow'
      ? 'red'
      : color === 'red'
      ? 'yellow'
      : color === 'green'
      ? 'blue'
      : 'green';
    const teammatePawns = state.pawns[teammateColor] || [];
    const teammateLockedIdx = teammatePawns.findIndex((pos) => pos === -1);
    if (teammateLockedIdx !== -1) {
      const teammateCfg = COLOR_CONFIG[teammateColor];
      const startCell = teammateCfg.startCell;
      const occupants = getPawnsAtCell(state, startCell);
      if (occupants.length < 2) {
        return [
          {
            color: teammateColor,
            pawnIndex: teammateLockedIdx,
            from: -1,
            to: startCell,
            stepsUsed: rawSteps,
            isExitMove: true,
            isCaptureMove: false,
            isGoalEntry: false,
            breaksBlock: false,
          },
        ];
      }
    }
  }

  // Identify safe-square blockades (سيگيرو / paired pawns on safe squares) alongside friendly barriers
  // so Priority 1 & Priority 2 barrier-opening rules evaluate all barriers accurately on a 6 roll.
  const isSixRoll = !isBonusMove && rawSteps === 6;
  const safeSquareBlocks = getSafeSquareBlockadeCellsForColor(state, color);

  // GLOBAL RULE 1 & RULE 2 EVALUATION:
  // Evaluate all candidate 12-step (long 6) and 6-step/rawSteps (short) moves across controlled colors.
  // - Rule 2: If a pawn's color qualifies for mandatory long-6 (12 steps) AND that specific pawn has a
  //   legal 12-step move (`trace12 !== null`), NEVER generate or allow a 6-step short move for that same
  //   pawn — even if the 6-step move would enter its home lane or reach goal.
  // - Only when a 12-step move is NOT legally available for that pawn/color (blocked, overshoots goal,
  //   already in home lane, or fewer than 4 eligible pawns outside base) does the 6-step move apply.
  const allShortMoves: LegalMove[] = [];
  const allTwelveMoves: LegalMove[] = [];

  for (const c of controlledColors) {
    const cPawns = state.pawns[c] || [];
    const cCfg = getEffectiveColorConfig(state, c);
    const canUseTwelveForColor =
      !isBonusMove &&
      rawSteps === 6 &&
      isColorEligibleForLongSix(state, c) &&
      Boolean(state.rules.allOutSixMovesTwelve);

    for (let pawnIndex = 0; pawnIndex < cPawns.length; pawnIndex++) {
      const fromPos = cPawns[pawnIndex];
      if (isPawnInGoal(c, fromPos, state) || fromPos === -1) continue;

      let hasValidTwelveForPawn = false;

      // 1. Evaluate 12-step long move first when eligible
      if (canUseTwelveForColor && !isPawnInHomeLane(c, fromPos, state)) {
        const traceLong = traceMovePath(state, c, pawnIndex, 12);
        if (traceLong) {
          hasValidTwelveForPawn = true;
          const isExitMove = false;
          const capturedTarget = evaluateCaptureOnLanding(state, c, traceLong.destination, isExitMove);
          const isGoalEntry = traceLong.destination === cCfg.homePitch;
          const breaksBlock =
            friendlyBlocks.includes(fromPos) || safeSquareBlocks.includes(fromPos);
          allTwelveMoves.push({
            color: c,
            pawnIndex,
            from: fromPos,
            to: traceLong.destination,
            stepsUsed: 12,
            isExitMove,
            isCaptureMove: Boolean(capturedTarget),
            capturedTarget,
            isGoalEntry,
            breaksBlock,
            pawnName: getPawnName(state, c, pawnIndex),
          });
        }
      }

      // 2. Evaluate short (rawSteps) move:
      //    - Normally ONLY when 12-step move is not legally available for this pawn.
      //    - In 4-player mode on a long 6 (all 4 pawns out -> 12 steps), ALSO inspect the 6-step short path
      //      even when 12 steps is open so any short capture ("قتلة قصيرة في سياق 6 طويلة") is detected and enforced!
      const isFourPlayerLongSixForPawn =
        state.mode === 4 && canUseTwelveForColor && !isPawnInHomeLane(c, fromPos, state);
      if (!hasValidTwelveForPawn || isFourPlayerLongSixForPawn) {
        // Rules 2 & 3 (Blue pawn in home stretch on roll of 6):
        // Reject moves without enough remaining steps/valid landing OR without Blue+Yellow in-play balance in 1v1.
        if (
          isSixRoll &&
          c === 'blue' &&
          isPawnInHomeLane('blue', fromPos, state) &&
          !canPlaySixOnBlueHomeStretchPawn(state, pawnIndex, rawSteps).allowed
        ) {
          continue;
        }

        const traceShort = traceMovePath(state, c, pawnIndex, rawSteps);
        if (traceShort) {
          const isExitMove = false;
          const capturedTarget = evaluateCaptureOnLanding(state, c, traceShort.destination, isExitMove);
          const isShortCaptureOnLongSix = Boolean(
            state.mode === 4 && canUseTwelveForColor && capturedTarget && rawSteps < 12
          );
          if (!hasValidTwelveForPawn || isShortCaptureOnLongSix) {
            const isGoalEntry = traceShort.destination === cCfg.homePitch;
            const breaksBlock =
              friendlyBlocks.includes(fromPos) || safeSquareBlocks.includes(fromPos);
            allShortMoves.push({
              color: c,
              pawnIndex,
              from: fromPos,
              to: traceShort.destination,
              stepsUsed: rawSteps,
              isExitMove,
              isCaptureMove: Boolean(capturedTarget),
              capturedTarget,
              isGoalEntry,
              breaksBlock,
              pawnName: getPawnName(state, c, pawnIndex),
              ...(isShortCaptureOnLongSix
                ? { isShortCaptureOnLongSix: true, canRollAgain: false }
                : {}),
            });
          }
        }
      }
    }
  }

  const sortMoves = (list: LegalMove[]) =>
    list.sort((a, b) => {
      if (a.isCaptureMove && !b.isCaptureMove) return -1;
      if (!a.isCaptureMove && b.isCaptureMove) return 1;
      const aHomeEntry = isHomeLaneEntryMove(state, a.color, a.from, a.to) || a.isGoalEntry;
      const bHomeEntry = isHomeLaneEntryMove(state, b.color, b.from, b.to) || b.isGoalEntry;
      if (aHomeEntry && !bHomeEntry) return -1;
      if (!aHomeEntry && bHomeEntry) return 1;
      if (a.stepsUsed !== b.stepsUsed) return b.stepsUsed - a.stepsUsed;
      return 0;
    });

  // ROLL-OF-6 STRICT ORDER OF OPERATIONS (HIGHEST -> LOWEST PRIORITY):
  const mustBreakBlockOnSix = state.rules.mustBreakBlockOnSix ?? true;
  if (isSixRoll) {
    const allSixCandidates = [...allTwelveMoves, ...allShortMoves];

    // 1v1 (8-PAWN) RULE 1 & RULE 4 — MANDATORY YELLOW OPENING FIRST (3 YELLOW + 4 BLUE)
    // AND FREE SELECTION AMONG ALL SHORT OPENINGS (FAT7AT):
    // - When rolling 6 with 4 Blue out and 3 Yellow out (+ 1 Yellow still locked in yard),
    //   Yellow pawns must open/move first before Blue's 12-step moves.
    // - Rule 4: If mandatory barrier openings (Fat7at) exist and ALL available barrier openings are
    //   SHORT (6-step) openings rather than a 12-step long opening, allow free choice among ALL valid
    //   short opening pawns/moves instead of locking onto a single opening choice.
    if (hasMandatoryYellowOpeningOnSix(state, controlledColors, rawSteps)) {
      const allBarrierOpenings = mustBreakBlockOnSix
        ? allSixCandidates.filter((m) => m.breaksBlock)
        : [];
      const yellowCandidates = allSixCandidates.filter((m) => m.color === 'yellow');
      if (yellowCandidates.length > 0) {
        if (mustBreakBlockOnSix) {
          const allBarrierCaptures = allBarrierOpenings.filter((m) => m.isCaptureMove);
          if (allBarrierCaptures.length > 0 && allBarrierCaptures.every((m) => m.stepsUsed === 6)) {
            return sortMoves(allBarrierCaptures);
          }
          const yellowBarrierCaptures = yellowCandidates.filter((m) => m.breaksBlock && m.isCaptureMove);
          if (yellowBarrierCaptures.length > 0) {
            return sortMoves(yellowBarrierCaptures);
          }
          if (
            allBarrierOpenings.length > 0 &&
            allBarrierOpenings.every((m) => m.stepsUsed === 6)
          ) {
            return sortMoves(allBarrierOpenings);
          }
          const yellowBarriers = yellowCandidates.filter((m) => m.breaksBlock);
          if (yellowBarriers.length > 0) {
            return sortMoves(yellowBarriers);
          }
        }
        if (state.rules.mandatoryCapture && !options?.preserveCaptureTrapCandidates) {
          const yellowCaptures = yellowCandidates.filter((m) => m.isCaptureMove);
          if (yellowCaptures.length > 0) {
            return sortMoves(yellowCaptures);
          }
        }
        return sortMoves(yellowCandidates);
      }
    }

    // PRIORITY 1: Barrier-Opening THAT ALSO Captures (Fat7a + 9atla)
    // Absolute highest priority on a 6. Long-6 (12-step) barrier captures take priority over short (6-step) barrier captures.
    if (mustBreakBlockOnSix) {
      const barrierCaptureMoves = allSixCandidates.filter((m) => m.breaksBlock && m.isCaptureMove);
      if (barrierCaptureMoves.length > 0) {
        const longStepBarrierCaptures = barrierCaptureMoves.filter(
          (m) => isColorEligibleForLongSix(state, m.color) && m.stepsUsed === 12
        );
        if (longStepBarrierCaptures.length > 0) {
          return sortMoves(longStepBarrierCaptures);
        }
        return sortMoves(barrierCaptureMoves);
      }

      // PRIORITY 2: Mandatory Barrier-Opening (Fat7a)
      // - Long Barrier (Fat7a Twila — 12-step barrier from a 4-pawn active group) takes top priority
      //   over any Short Barrier (Fat7a Qsira — 6 steps).
      // - Rule 4 (Free Selection Among All Short Openings):
      //   When NO 12-step Long Barrier exists and a mandatory Roll-6 opening applies (either because
      //   allTwelveMoves is empty or a color has renewed/stacked pawns with a pawn in base), ALL
      //   available openings are SHORT (6-step) openings — return ALL valid short opening moves so
      //   the player can freely select any valid short opening pawn/move.
      const barrierOpeningMoves = allSixCandidates.filter((m) => m.breaksBlock);
      if (barrierOpeningMoves.length > 0) {
        const longStepBarriers = barrierOpeningMoves.filter(
          (m) => isColorEligibleForLongSix(state, m.color) && m.stepsUsed === 12
        );
        if (longStepBarriers.length > 0) {
          return sortMoves(longStepBarriers);
        }

        const hasRenewedMandatoryOpening = barrierOpeningMoves.some((m) =>
          hasColorRenewedMandatoryOpening(state, m.color, rawSteps)
        );
        if (hasRenewedMandatoryOpening || allTwelveMoves.length === 0) {
          return sortMoves(barrierOpeningMoves);
        }
      }
    }

    // PRIORITY 3: Mandatory Capture (9atla)
    // Applies ONLY when no higher-priority barrier opening was enforced.
    // Skipped only when computing spoiler-free under-glow candidates so captures are never spoiled ahead of clicking.
    if (state.rules.mandatoryCapture && !options?.preserveCaptureTrapCandidates) {
      const standaloneCaptureMoves = allSixCandidates.filter((m) => m.isCaptureMove);
      if (standaloneCaptureMoves.length > 0) {
        return sortMoves(standaloneCaptureMoves);
      }
    }
  }

  // PRIORITY 4 (Advancement Priority on Roll 6 & Standard Movement):
  // When a 4-pawn active group qualifies for "6 طويلة" (6 × 2 = 12 steps) and has valid 12-step moves,
  // apply strict advancement priority to the 4-pawn active group(s) consistently across all colors/sides
  // (Blue, Yellow, Green, Red). Short-group pawns (< 4 active out) do NOT run ahead of a valid 4-pawn 12-step move.
  // Only allow 6-step home-lane/goal fallbacks for pawns belonging to the 4-pawn active group itself
  // when 12 steps would overshoot goal.
  const moves: LegalMove[] = [];
  if (allTwelveMoves.length > 0) {
    moves.push(...allTwelveMoves);
    for (const sm of allShortMoves) {
      const isShortMoveFromLongGroup = isColorEligibleForLongSix(state, sm.color);
      // Only allow outer-track home-lane entry fallbacks when 12 steps overshoots goal;
      // pawns already inside the home stretch wait until no 12-step outer-track move is available.
      const isHomeLaneEntryFallback =
        isHomeLaneEntryMove(state, sm.color, sm.from, sm.to) ||
        (sm.isGoalEntry && !isPawnInHomeLane(sm.color, sm.from, state));
      if (isShortMoveFromLongGroup && isHomeLaneEntryFallback) {
        moves.push(sm);
      }
    }
  } else {
    moves.push(...allShortMoves);
  }

  // Tangier Rule 1: Mandatory Pawn Exit Rule Fallback Check!
  if (isQualifyingRelease) {
    const exitMoves = moves.filter((m) => m.isExitMove);
    if (exitMoves.length > 0) {
      return exitMoves;
    }
  }

  return sortMoves(moves);
}

/**
 * Returns all geometrically available moves for the current active player & rolled dice/bonus
 * WITHOUT filtering down to mandatory captures (so UI under-glow never spoils which pawn captures!).
 */
export function getUnfilteredMovesForCurrentState(state: GameRoomState): LegalMove[] {
  const color = getCurrentActiveColor(state);
  const steps = state.pendingBonus > 0 ? state.pendingBonus : state.diceRoll;
  if (!steps) return [];
  return computeRawLegalMoves(state, color, steps, { preserveCaptureTrapCandidates: true });
}

export function getValidMovesForCurrentState(state: GameRoomState): LegalMove[] {
  const color = getCurrentActiveColor(state);
  const steps = state.pendingBonus > 0 ? state.pendingBonus : state.diceRoll;
  if (!steps) return [];

  const rawMoves = computeRawLegalMoves(state, color, steps);
  if (rawMoves.length === 0) return [];

  const isBonusMove = state.pendingBonus > 0;
  const isQualifyingExit = !isBonusMove && isQualifyingPawnReleaseRoll(state.rules, steps);

  // When rolling a qualifying exit roll (such as 6 or 5) and an exit move is available,
  // mandatory pawn release has strict priority over everything else, including captures and long moves!
  if (isQualifyingExit) {
    const exitMoves = rawMoves.filter((m) => m.isExitMove);
    if (exitMoves.length > 0) {
      return exitMoves;
    }
  }

  // Universal Chain-Scoring (Double Finish) Rule for 10-step Goal Bonus (1v1, 3-player, 4-player):
  // Option A (Strict UI Force): Whenever a player earns the 10-step bonus for finishing a piece
  // and has another piece on their color's trigger square (Yellow: 15, Green: 32, Red: 49, Blue: 66),
  // return ONLY that piece's finish move so the UI locks all other pieces and captures.
  if (isBonusMove) {
    const chainFinishMoves = getMandatoryChainScoringTenStepMoves(state, rawMoves);
    if (chainFinishMoves.length > 0) {
      return chainFinishMoves;
    }

    // Tangier Mandatory Follow-Up Capture on Bonus (+10 Home Goal Bonus / +20 Capture Bonus):
    // When a player has bonus steps (e.g. +10 after reaching home goal or +20 after a capture)
    // and ANY eligible pawn belonging to the player can make a valid capture using those bonus steps,
    // that capture is strictly mandatory! Ordinary non-capturing bonus moves are disabled.
    const bonusCaptures = rawMoves.filter((m) => m.isCaptureMove);
    if (bonusCaptures.length > 0) {
      if (state.gameModeType === '3p_guard' && state.guardColor) {
        const regularOpponentCaptures = bonusCaptures.filter(
          (m) => m.capturedTarget && m.capturedTarget.color !== state.guardColor
        );
        if (regularOpponentCaptures.length > 0) {
          return regularOpponentCaptures;
        }
      }
      return bonusCaptures;
    }
  }

  // RULE 2: MANDATORY KOWAKHA BEFORE THE HOME-LANE BONUS
  // Apply this rule consistently to all four player colors (yellow, green, red, blue).
  // When a player has a valid Kowakha/capture opportunity and another one of their pawns is in the
  // designated home-entry position with exactly 10 steps remaining (cells 15 for yellow, 32 for green, 49 for red, 66 for blue):
  // 1. The player must perform the valid Kowakha/capture first.
  // 2. Only after the capture is completed may the player use the applicable additional 10-step move to enter the home lane.
  // 3. Do not allow the player to skip the mandatory capture and move directly using the 10-step home-entry option.
  // 4. If the capture is not legal, do not force it.
  const hasCaptureOpportunity = rawMoves.some((m) => m.isCaptureMove);
  if (hasCaptureOpportunity) {
    const controlledColors = isOneVsOneEightPawnMode(state)
      ? getControlledColorsForTurn(state, color)
      : [color];
    const tenStepColorsWithPawn = controlledColors.filter((c) => {
      const designatedCell = getHomeEntryPositionWithTenSteps(c, state);
      return (state.pawns[c] || []).some(
        (pos, idx) => pos === designatedCell && getRemainingStepsToFinish(state, c, idx) === 10
      );
    });
    if (tenStepColorsWithPawn.length > 0) {
      // Must capture first! Filter out the 10-step home-entry move from the designated position
      const movesExcludingTenStepHomeEntry = rawMoves.filter(
        (m) =>
          !(
            tenStepColorsWithPawn.includes(m.color) &&
            m.from === getHomeEntryPositionWithTenSteps(m.color, state) &&
            m.stepsUsed === 10
          )
      );
      const captures = movesExcludingTenStepHomeEntry.filter((m) => m.isCaptureMove);
      if (captures.length > 0) {
        return captures;
      }
      return movesExcludingTenStepHomeEntry;
    }
  }

  // In 3P + Guard mode: Opponent capture takes strict priority over Guard capture!
  if (state.gameModeType === '3p_guard' && state.guardColor) {
    const regularOpponentCaptures = rawMoves.filter(
      (m) => m.isCaptureMove && m.capturedTarget && m.capturedTarget.color !== state.guardColor
    );
    const guardCaptures = rawMoves.filter(
      (m) => m.isCaptureMove && m.capturedTarget && m.capturedTarget.color === state.guardColor
    );
    if (regularOpponentCaptures.length > 0 && guardCaptures.length > 0) {
      return regularOpponentCaptures;
    }
  }

  // Mandatory capture enforcement:
  // If any pawn has a valid capture move, and mandatoryCapture is enabled,
  // the player MUST capture! Filter legal moves to only valid capture moves.
  // If multiple pawns have valid capture moves (or multiple pawns can land on square 32),
  // return all of them so the human player can freely choose which pawn to move.
  if (state.rules.mandatoryCapture) {
    const captures = rawMoves.filter((m) => m.isCaptureMove);
    if (captures.length > 0) {
      return captures;
    }
  }

  return rawMoves;
}

export interface MandatoryOpportunitiesSummary {
  hasCapture: boolean;
  captureMoves: LegalMove[];
  hasOpening: boolean;
  openingType: 'barrier_six' | 'base_five' | null;
  openingMoves: LegalMove[];
  hasLongSixPriority: boolean;
  hasChainFinish: boolean;
}

/**
 * Inspects the current turn state to detect mandatory capture ("قتلة") or opening ("فتحة")
 * opportunities without exposing hints or destination markers in the UI ahead of clicking.
 */
export function detectMandatoryOpportunities(
  state: GameRoomState
): MandatoryOpportunitiesSummary {
  const legalMoves = getValidMovesForCurrentState(state);
  const isBonusMove = state.pendingBonus > 0;
  const diceValue = isBonusMove ? state.pendingBonus : state.diceRoll;

  const captureMoves = legalMoves.filter((m) => m.isCaptureMove);
  const exitMoves = !isBonusMove ? legalMoves.filter((m) => m.isExitMove) : [];
  const barrierOpeningMoves =
    !isBonusMove && diceValue === 6 && legalMoves.length > 0 && legalMoves.every((m) => m.breaksBlock)
      ? legalMoves
      : [];

  const hasBaseExitOpening = exitMoves.length > 0;
  const hasBarrierSixOpening = barrierOpeningMoves.length > 0;
  const hasOpening = hasBaseExitOpening || hasBarrierSixOpening;
  const openingType = hasBaseExitOpening
    ? 'base_five'
    : hasBarrierSixOpening
    ? 'barrier_six'
    : null;
  const openingMoves = hasBaseExitOpening ? exitMoves : barrierOpeningMoves;

  const hasLongSixPriority =
    !isBonusMove &&
    diceValue === 6 &&
    legalMoves.some((m) => m.stepsUsed === 12 && isColorEligibleForLongSix(state, m.color));

  const hasChainFinish =
    state.pendingBonus === 10 &&
    legalMoves.length > 0 &&
    legalMoves.every((m) => m.isGoalEntry && m.stepsUsed === 10);

  return {
    hasCapture: captureMoves.length > 0,
    captureMoves,
    hasOpening,
    openingType,
    openingMoves,
    hasLongSixPriority,
    hasChainFinish,
  };
}

function addHistory(
  state: GameRoomState,
  color: PlayerColor,
  textDarija: string,
  textMSA: string,
  type: MoveHistoryEntry['type']
) {
  const owner = getOwnerOfColor(state, color);
  state.lastAnnouncementDarija = textDarija;
  state.lastAnnouncementMSA = textMSA;
  state.history.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: Date.now(),
    color,
    playerName: owner?.name || COLOR_CONFIG[color].nameDarija,
    textDarija,
    textMSA,
    type,
  });
  if (state.history.length > 30) {
    state.history.pop();
  }
}

export function advanceTurnToNextColor(state: GameRoomState) {
  state.stateSeq = (state.stateSeq || 0) + 1;
  state.diceRoll = null;
  state.pendingBonus = 0;
  state.pendingBonusSource = undefined;
  state.consecutiveSixes = 0;
  state.extraRollPendingAfterBonus = false;
  state.yellowOpenedForSixTurn = false;
  state.lastMovedPawn = null;
  state.currentLegalMoves = [];
  state.turnStartTime = Date.now();

  // In 1v1_classic mode, turn switching happens strictly between the two players (Team 1: blue+yellow vs Team 2: red+green),
  // never between individual pawn colors of the same player!
  if (isOneVsOneEightPawnMode(state)) {
    const currentActive = getCurrentActiveColor(state);
    const isTeam1Active = ONE_VS_ONE_TEAM_1_COLORS.includes(currentActive);
    const nextTeamColors = isTeam1Active ? ONE_VS_ONE_TEAM_2_COLORS : ONE_VS_ONE_TEAM_1_COLORS;

    for (const c of nextTeamColors) {
      const allInGoal =
        state.pawns[c]?.length > 0 &&
        state.pawns[c].every((p) => isPawnInGoal(c, p, state));
      if (!allInGoal) {
        const idx = PLAYER_ORDER.indexOf(c);
        if (idx !== -1) {
          state.currentTurnIndex = idx;
          return;
        }
      }
    }

    // Fallback if opponent team is completely in goal
    const currentTeamColors = isTeam1Active ? ONE_VS_ONE_TEAM_1_COLORS : ONE_VS_ONE_TEAM_2_COLORS;
    for (const c of currentTeamColors) {
      const allInGoal =
        state.pawns[c]?.length > 0 &&
        state.pawns[c].every((p) => isPawnInGoal(c, p, state));
      if (!allInGoal) {
        const idx = PLAYER_ORDER.indexOf(c);
        if (idx !== -1) {
          state.currentTurnIndex = idx;
          return;
        }
      }
    }
    return;
  }

  // Find next color that still has pawns not in goal
  for (let i = 1; i <= 4; i++) {
    const nextIdx = (state.currentTurnIndex + i) % 4;
    const nextColor = PLAYER_ORDER[nextIdx];
    const allInGoal = state.pawns[nextColor]?.length > 0 && state.pawns[nextColor].every((p) => isPawnInGoal(nextColor, p, state));
    if (!allInGoal) {
      state.currentTurnIndex = nextIdx;
      return;
    }
  }
}

export function checkWinCondition(state: GameRoomState): boolean {
  if (!state.placements) {
    state.placements = [];
  }

  // 0. True 1v1 (8 pawns across 2 colors per player) Victory Condition:
  // - Player 1 wins when all 4 BLUE and all 4 YELLOW pawns finish in BLUE goal (208).
  // - Player 2 wins when all 4 RED and all 4 GREEN pawns finish in RED goal (308).
  if (isOneVsOneEightPawnMode(state)) {
    const team1Won = ONE_VS_ONE_TEAM_1_COLORS.every(
      (c) => state.pawns[c]?.length > 0 && state.pawns[c].every((pos) => isPawnInGoal(c, pos, state))
    );
    const team2Won = ONE_VS_ONE_TEAM_2_COLORS.every(
      (c) => state.pawns[c]?.length > 0 && state.pawns[c].every((pos) => isPawnInGoal(c, pos, state))
    );

    if (team1Won || team2Won) {
      const winningColors = team1Won ? ONE_VS_ONE_TEAM_1_COLORS : ONE_VS_ONE_TEAM_2_COLORS;
      const losingColors = team1Won ? ONE_VS_ONE_TEAM_2_COLORS : ONE_VS_ONE_TEAM_1_COLORS;
      const winnerPlayer = state.players.find((p) =>
        p.assignedColors.some((c) => winningColors.includes(c))
      );
      const loserPlayer = state.players.find((p) =>
        p.assignedColors.some((c) => losingColors.includes(c))
      );

      state.status = 'FINISHED';
      state.winnerPlayerId = winnerPlayer?.playerId || (team1Won ? 'player-1' : 'player-2');
      state.winnerName = winnerPlayer?.name || (team1Won ? 'اللاعب 1 (الأزرق والأصفر)' : 'اللاعب 2 (الأحمر والأخضر)');
      state.winnerColors = [...winningColors];
      state.firstPlacePlayerId = state.winnerPlayerId;

      if (state.placements.length === 0) {
        state.placements.push({
          playerId: state.winnerPlayerId,
          name: state.winnerName,
          rank: 1,
          color: winningColors[0],
          avatar: winnerPlayer?.avatar,
          finishedAt: Date.now(),
        });
        if (loserPlayer) {
          state.placements.push({
            playerId: loserPlayer.playerId,
            name: loserPlayer.name,
            rank: 2,
            color: losingColors[0],
            avatar: loserPlayer.avatar,
            finishedAt: Date.now(),
          });
          state.secondPlacePlayerId = loserPlayer.playerId;
        }
      }

      addHistory(
        state,
        winningColors[0],
        `مبروك! ${state.winnerName} دخل جميع البيادق الـ 8 ديالو للمرمى وفاز بالماتش (🏆)!`,
        `مبارك! أدخل ${state.winnerName} جميع بيادقه الثمانية إلى المرمى وفاز بالمباراة (🏆)!`,
        'win'
      );
      return true;
    }
    return false;
  }

  // 1. Guard ("L3ASSAS") Victory Condition: Guard captures 6 regular pawns
  if (state.gameModeType === '3p_guard' && (state.guardCapturesCount || 0) >= 6) {
    state.status = 'FINISHED';
    state.winnerPlayerId = 'guard-bot';
    state.winnerName = 'العساس (L3ASSAS)';
    state.winnerColors = [state.guardColor || 'blue'];
    addHistory(
      state,
      state.guardColor || 'blue',
      'العساس اصطاد 6 بيادق وحسم الانتصار! فوز تاريخي للعساس (L3ASSAS)!',
      'أسر العساس 6 بيادق وحسم الانتصار! فوز مستحق للعساس!',
      'win'
    );
    return true;
  }

  // 2. 2v2 Cooperative Team Victory Condition (Yellow + Red vs Green + Blue — diagonal partners):
  if (state.gameModeType === '2v2_team') {
    const team1Colors: PlayerColor[] = state.teamAssignments
      ? PLAYER_ORDER.filter((c) => state.teamAssignments![c] === 1)
      : ['yellow', 'red'];
    const team2Colors: PlayerColor[] = state.teamAssignments
      ? PLAYER_ORDER.filter((c) => state.teamAssignments![c] === 2)
      : ['green', 'blue'];

    const team1Won = team1Colors.every(
      (c) => state.pawns[c]?.length > 0 && state.pawns[c].every((pos) => pos === COLOR_CONFIG[c].homePitch)
    );
    const team2Won = team2Colors.every(
      (c) => state.pawns[c]?.length > 0 && state.pawns[c].every((pos) => pos === COLOR_CONFIG[c].homePitch)
    );

    if (team1Won || team2Won) {
      const winningColors = team1Won ? team1Colors : team2Colors;
      const winningTeamNum = team1Won ? 1 : 2;
      const winningPlayers = state.players.filter((p) =>
        p.assignedColors.some((c) => winningColors.includes(c))
      );
      state.status = 'FINISHED';
      state.winnerPlayerId = winningPlayers[0]?.playerId || 'team';
      state.winnerName = winningPlayers.map((p) => p.name).join(' و ');
      state.winnerColors = winningColors;
      addHistory(
        state,
        winningColors[0],
        `مبروك للفريق ${winningTeamNum}! كملو جميع البيادق وربحو الماتش بتعاون أسطوري!`,
        `مبارك للفريق ${winningTeamNum}! حقق الفريق الفوز المشترك بالتعاون الكامل!`,
        'win'
      );
      return true;
    }
  }

  for (const player of state.players) {
    if (state.placements.some((p) => p.playerId === player.playerId)) {
      continue;
    }

    const wonAllAssigned = player.assignedColors.every((c) =>
      state.pawns[c]?.length > 0 && state.pawns[c].every((pos) => pos === COLOR_CONFIG[c].homePitch)
    );

    if (wonAllAssigned) {
      if (state.placements.length === 0) {
        // 1st Place Winner!
        const award: FinishingPlacement = {
          playerId: player.playerId,
          name: player.name,
          rank: 1,
          color: player.assignedColors[0],
          avatar: player.avatar,
          finishedAt: Date.now(),
        };
        state.placements.push(award);
        state.firstPlacePlayerId = player.playerId;
        state.winnerPlayerId = player.playerId;
        state.winnerName = player.name;
        state.winnerColors = player.assignedColors;

        // In 2-player mode, 1st and 2nd are determined immediately
        if (state.mode === 2 || state.players.length <= 2) {
          const secondPlayer = state.players.find((p) => p.playerId !== player.playerId);
          if (secondPlayer) {
            const secondAward: FinishingPlacement = {
              playerId: secondPlayer.playerId,
              name: secondPlayer.name,
              rank: 2,
              color: secondPlayer.assignedColors[0],
              avatar: secondPlayer.avatar,
              finishedAt: Date.now(),
            };
            state.placements.push(secondAward);
            state.secondPlacePlayerId = secondPlayer.playerId;
          }
          state.status = 'FINISHED';
          addHistory(
            state,
            player.assignedColors[0],
            `مبروك! ${player.name} فاز بالمركز الأول (🏆) وسد الماتش!`,
            `مبارك! فاز ${player.name} بالمركز الأول (🏆) وانتهت المباراة!`,
            'win'
          );
          return true;
        }

        // In 4-player game, keep match running for remaining players until 2nd place is decided!
        addHistory(
          state,
          player.assignedColors[0],
          `مبروك لـ ${player.name}! فاز بالمركز الأول (🏆)! الماتش مستمر لتحديد المركز الثاني (🥈)!`,
          `مبارك لـ ${player.name}! فاز بالمركز الأول (🏆)! المباراة مستمرة لتحديد صاحب المركز الثاني (🥈)!`,
          'win'
        );
        return false;
      } else if (state.placements.length === 1) {
        // 2nd Place Winner!
        const award: FinishingPlacement = {
          playerId: player.playerId,
          name: player.name,
          rank: 2,
          color: player.assignedColors[0],
          avatar: player.avatar,
          finishedAt: Date.now(),
        };
        state.placements.push(award);
        state.secondPlacePlayerId = player.playerId;
        state.status = 'FINISHED';
        addHistory(
          state,
          player.assignedColors[0],
          `مبروك لـ ${player.name}! حسم المركز الثاني (🥈)! انتهت المباراة وتهانينا للفائزين!`,
          `مبارك لـ ${player.name}! حسم المركز الثاني (🥈)! انتهت المباراة وتهانينا للفائزين!`,
          'win'
        );
        return true;
      }
    }
  }

  return state.status === 'FINISHED';
}

/**
 * Process a Dice Roll on the authoritative state.
 */
export function executeDiceRoll(
  state: GameRoomState,
  forcedRollValue?: number
): {
  rolled: number;
  threeSixesPenaltyTriggered: boolean;
  blockedByThirdSix?: boolean;
  returnGazeMessageDarija?: string;
  returnGazeMessageMSA?: string;
  legalMoves: LegalMove[];
  autoPassedTurn: boolean;
} {
  const color = getCurrentActiveColor(state);
  const colorMeta = COLOR_CONFIG[color];
  const roll =
    forcedRollValue && forcedRollValue >= 1 && forcedRollValue <= 6
      ? forcedRollValue
      : Math.floor(Math.random() * 6) + 1;

  state.stateSeq = (state.stateSeq || 0) + 1;
  state.diceRoll = roll;
  state.pendingBonus = 0;
  state.pendingBonusSource = undefined;
  state.extraRollPendingAfterBonus = false;
  if (!state.turnStartTime) {
    state.turnStartTime = Date.now();
  }

  if (roll === 6) {
    state.consecutiveSixes += 1;
  } else {
    state.consecutiveSixes = 0;
    state.yellowOpenedForSixTurn = false;
  }

  // Check 3rd consecutive 6 rule!
  if (roll === 6 && state.consecutiveSixes >= 3) {
    const penaltyEnabled = state.rules.threeSixesPenalty ?? true;
    const controlledColors = isOneVsOneEightPawnMode(state)
      ? getControlledColorsForTurn(state, color)
      : [color];
    const hasForwardPawn = controlledColors.some((c) => hasPawnInForwardPosition(state, c));
    const hasSafePawn = controlledColors.some((c) => hasPawnInSafeSquare(state, c));

    if (!penaltyEnabled) {
      addHistory(
        state,
        color,
        THIRD_SIX_RETURN_GAZE_DARIJA,
        THIRD_SIX_RETURN_GAZE_MSA,
        'penalty'
      );
      advanceTurnToNextColor(state);
      return {
        rolled: roll,
        threeSixesPenaltyTriggered: false,
        blockedByThirdSix: true,
        returnGazeMessageDarija: THIRD_SIX_RETURN_GAZE_DARIJA,
        returnGazeMessageMSA: THIRD_SIX_RETURN_GAZE_MSA,
        legalMoves: [],
        autoPassedTurn: true,
      };
    }

    // Check the last moved pawn first: an unprotected pawn (especially a short-group pawn with 2 or 3 out)
    // MUST return to home on the 3rd consecutive 6 — never shielded by an unrelated pawn of the other color
    // group or a finished pawn sitting in the home lane/goal/safe square.
    if (state.lastMovedPawn && controlledColors.includes(state.lastMovedPawn.color)) {
      const lmColor = state.lastMovedPawn.color;
      const lmIdx = state.lastMovedPawn.pawnIndex;
      const lmPos = state.pawns[lmColor]?.[lmIdx];
      if (lmPos !== undefined && lmPos !== -1) {
        if (!isPawnProtectedFromThreeSixes(lmColor, lmPos, state)) {
          const returnPos =
            state.guardColor && lmColor === state.guardColor
              ? [12, 29, 46, 63][lmIdx] || 12
              : -1;
          state.pawns[lmColor][lmIdx] = returnPos;
          addHistory(
            state,
            lmColor,
            `6 الثالثة! رجع النظر ديالك (${COLOR_CONFIG[lmColor].nameDarija}) — البيذق رجع للدار وسالات الفرصة وما كاينش معاودة للضرب.`,
            `السادسة الثالثة! أعد النظر (${COLOR_CONFIG[lmColor].nameMSA}) — عاد البيدق إلى القاعدة وانتهت الفرصة دون إعادة للرمي.`,
            'penalty'
          );
          advanceTurnToNextColor(state);
          return {
            rolled: roll,
            threeSixesPenaltyTriggered: true,
            blockedByThirdSix: true,
            returnGazeMessageDarija: THIRD_SIX_RETURN_GAZE_DARIJA,
            returnGazeMessageMSA: THIRD_SIX_RETURN_GAZE_MSA,
            legalMoves: [],
            autoPassedTurn: true,
          };
        }

        // The last moved pawn itself is protected (on a safe square, in the home lane, or in goal).
        const inHomeCorridor =
          isPawnInHomeLane(lmColor, lmPos, state) || isPawnInGoal(lmColor, lmPos, state);
        addHistory(
          state,
          lmColor,
          inHomeCorridor
            ? `6 الثالثة (${COLOR_CONFIG[lmColor].nameDarija})! البيذق فـ ممر المرمى محمي، لكن سالات الفرصة وما كاينش معاودة للضرب.`
            : `6 الثالثة (${COLOR_CONFIG[lmColor].nameDarija})! البيذق فـ خانة الأمان محمي، لكن سالات الفرصة وما كاينش معاودة للضرب.`,
          inHomeCorridor
            ? `السادسة الثالثة (${COLOR_CONFIG[lmColor].nameMSA})! البيدق في ممر المرمى محمي، لكن انتهت الفرصة دون إعادة للرمي.`
            : `السادسة الثالثة (${COLOR_CONFIG[lmColor].nameMSA})! البيدق في خانة الأمان محمي، لكن انتهت الفرصة دون إعادة للرمي.`,
          'penalty'
        );
        advanceTurnToNextColor(state);
        return {
          rolled: roll,
          threeSixesPenaltyTriggered: false,
          blockedByThirdSix: true,
          returnGazeMessageDarija: THIRD_SIX_RETURN_GAZE_DARIJA,
          returnGazeMessageMSA: THIRD_SIX_RETURN_GAZE_MSA,
          legalMoves: [],
          autoPassedTurn: true,
        };
      }
    }

    if (hasSafePawn) {
      if (hasForwardPawn) {
        addHistory(
          state,
          color,
          `6 الثالثة (${colorMeta.nameDarija})! البيذق فـ ممر المرمى محمي، لكن سالات الفرصة وما كاينش معاودة للضرب.`,
          `السادسة الثالثة (${colorMeta.nameMSA})! البيدق في ممر المرمى محمي، لكن انتهت الفرصة دون إعادة للرمي.`,
          'penalty'
        );
        advanceTurnToNextColor(state);
        return {
          rolled: roll,
          threeSixesPenaltyTriggered: false,
          blockedByThirdSix: true,
          returnGazeMessageDarija: THIRD_SIX_RETURN_GAZE_DARIJA,
          returnGazeMessageMSA: THIRD_SIX_RETURN_GAZE_MSA,
          legalMoves: [],
          autoPassedTurn: true,
        };
      }

      addHistory(
        state,
        color,
        `6 الثالثة (${colorMeta.nameDarija})! البيذق فـ خانة الأمان محمي، لكن سالات الفرصة وما كاينش معاودة للضرب.`,
        `السادسة الثالثة (${colorMeta.nameMSA})! البيدق في خانة الأمان محمي، لكن انتهت الفرصة دون إعادة للرمي.`,
        'penalty'
      );
      advanceTurnToNextColor(state);
      return {
        rolled: roll,
        threeSixesPenaltyTriggered: false,
        blockedByThirdSix: true,
        returnGazeMessageDarija: THIRD_SIX_RETURN_GAZE_DARIJA,
        returnGazeMessageMSA: THIRD_SIX_RETURN_GAZE_MSA,
        legalMoves: [],
        autoPassedTurn: true,
      };
    }

    // Player has NO pawns in any safe square and no lastMovedPawn reference:
    // Return an unprotected pawn (short-group pawns prioritized first) to its starting home/base position.
    const noSafeTarget = getThirdSixPenaltyTargetWhenNoSafePawn(state, controlledColors, color);
    if (noSafeTarget) {
      const returnPos =
        state.guardColor && noSafeTarget.color === state.guardColor
          ? [12, 29, 46, 63][noSafeTarget.pawnIndex] || 12
          : -1;
      state.pawns[noSafeTarget.color][noSafeTarget.pawnIndex] = returnPos;
      addHistory(
        state,
        noSafeTarget.color,
        `6 الثالثة! رجع النظر ديالك (${COLOR_CONFIG[noSafeTarget.color].nameDarija}) — ما كاين حتى بيذق فـ الأمان، البيذق رجع للدار وسالات الفرصة.`,
        `السادسة الثالثة! أعد النظر (${COLOR_CONFIG[noSafeTarget.color].nameMSA}) — عاد البيدق إلى القاعدة وانتهت الفرصة دون إعادة للرمي.`,
        'penalty'
      );
    } else {
      addHistory(
        state,
        color,
        THIRD_SIX_RETURN_GAZE_DARIJA,
        THIRD_SIX_RETURN_GAZE_MSA,
        'penalty'
      );
    }
    advanceTurnToNextColor(state);
    return {
      rolled: roll,
      threeSixesPenaltyTriggered: true,
      blockedByThirdSix: true,
      returnGazeMessageDarija: THIRD_SIX_RETURN_GAZE_DARIJA,
      returnGazeMessageMSA: THIRD_SIX_RETURN_GAZE_MSA,
      legalMoves: [],
      autoPassedTurn: true,
    };
  }

  const legalMoves = getValidMovesForCurrentState(state);
  state.currentLegalMoves = legalMoves;

  if (legalMoves.length === 0) {
    const hasReleased = hasEverReleasedPawn(state, color);
    const grantsExtraRollOnSix =
      roll === 6 &&
      (state.rules.extraTurnOnSix ?? true) &&
      hasReleased &&
      state.consecutiveSixes < 3;

    if (grantsExtraRollOnSix) {
      // Clear current diceRoll so player can roll again
      state.diceRoll = null;
      addHistory(
        state,
        color,
        `${colorMeta.nameDarija} جاب 6 وما عندو حتى حركة، لكن 6 كتعطيه رمية إضافية!`,
        `حصل ${colorMeta.nameMSA} على 6 ولا توجد حركة، ولكن الرقم 6 يمنحه رمية إضافية!`,
        'roll'
      );
      return {
        rolled: roll,
        threeSixesPenaltyTriggered: false,
        legalMoves: [],
        autoPassedTurn: false,
      };
    }

    addHistory(
      state,
      color,
      `${colorMeta.nameDarija} جاب ${roll} وما عندو حتى حركة قانونية.`,
      `حصل ${colorMeta.nameMSA} على ${roll} ولا توجد حركة قانونية متاحة.`,
      'roll'
    );
    return {
      rolled: roll,
      threeSixesPenaltyTriggered: false,
      legalMoves: [],
      autoPassedTurn: true,
    };
  }

  addHistory(
    state,
    color,
    `${colorMeta.nameDarija} رمى النرد وجاب ${roll}.`,
    `رمى ${colorMeta.nameMSA} النرد وحصل على ${roll}.`,
    'roll'
  );

  return {
    rolled: roll,
    threeSixesPenaltyTriggered: false,
    legalMoves,
    autoPassedTurn: false,
  };
}

/**
 * Execute a selected pawn move on the authoritative state.
 */
export function executePawnMove(
  state: GameRoomState,
  color: PlayerColor,
  pawnIndex: number,
  targetToPos?: number
): {
  success: boolean;
  errorDarija?: string;
  errorMSA?: string;
  penaltyTriggered?: boolean;
  captured?: boolean;
  capturedTarget?: { color: PlayerColor; pawnIndex: number };
  goalReached?: boolean;
  bonusGranted?: number;
  extraRollGranted?: boolean;
  canRollAgain?: boolean;
  isShortCaptureOnLongSix?: boolean;
  fromPos?: number;
  toPos?: number;
  movedPath?: number[];
  releasedPawnIndices?: number[];
  stepsUsed?: number;
  pawnName?: string;
  warningType?: 'mandatory_capture' | 'mandatory_opening' | 'forced_void' | 'penalty' | 'invalid';
  reason?:
    | 'MISSED_CAPTURE'
    | 'MISSED_OPENING'
    | 'MANDATORY_YELLOW_RENEWED_OPENING'
    | 'MANDATORY_YELLOW_OPENING_FIRST'
    | 'MISSING_BLUE_YELLOW_PAIRING'
    | 'OVERSHOOT_OR_INVALID_HOME_STRETCH'
    | 'INVALID';
} {
  if (!isColorControlledByActivePlayer(state, color)) {
    return {
      success: false,
      warningType: 'invalid',
      errorDarija: 'اختيار غير صحيح، رجع النظر ديالك.',
      errorMSA: 'اختيار غير صحيح، أعد النظر.',
    };
  }

  if (state.diceRoll === null && state.pendingBonus <= 0) {
    return {
      success: false,
      errorDarija: 'خاصك ترمي النرد أولاً!',
      errorMSA: 'يجب رمي النرد أولاً!',
    };
  }

  state.stateSeq = (state.stateSeq || 0) + 1;

  const legalMoves = getValidMovesForCurrentState(state);
  const matchesMoveColor = (m: LegalMove) =>
    m.color === color || (state.gameModeType === '2v2_team' && m.isExitMove);

  // 1. If targetToPos was provided by client, match color, pawnIndex, and destination
  let selectedMove = targetToPos !== undefined
    ? legalMoves.find((m) => matchesMoveColor(m) && m.pawnIndex === pawnIndex && m.to === targetToPos)
    : undefined;

  // 2. If no targetToPos specified:
  // - If this pawn has a capturing move, choose it (never prioritize non-capturing long move over legal capture!)
  // - Else if this pawn has a valid long move (12 steps), choose it (do not restrict player to short move!)
  // - Else choose the available legal move
  if (!selectedMove && targetToPos === undefined) {
    const capturingMove = legalMoves.find((m) => matchesMoveColor(m) && m.pawnIndex === pawnIndex && m.isCaptureMove);
    if (capturingMove) {
      selectedMove = capturingMove;
    } else {
      // If long move is available for this pawn, default to it when no destination was specified
      const longMove = legalMoves.find((m) => matchesMoveColor(m) && m.pawnIndex === pawnIndex && m.stepsUsed === 12);
      const shortMove = legalMoves.find((m) => matchesMoveColor(m) && m.pawnIndex === pawnIndex && m.stepsUsed === 6);
      selectedMove =
        longMove ||
        shortMove ||
        legalMoves.find((m) => matchesMoveColor(m) && m.pawnIndex === pawnIndex);
    }
  }

  const colorMeta = COLOR_CONFIG[color];
  const effectiveCfg = getEffectiveColorConfig(state, color);
  const isBonusMove = state.pendingBonus > 0;
  const rollSteps = (state.pendingBonus > 0 ? state.pendingBonus : state.diceRoll) || 0;
  const isQualifyingExit = !isBonusMove && isQualifyingPawnReleaseRoll(state.rules, rollSteps);
  const allFourEligibleOut = isColorEligibleForLongSix(state, color);
  const anyControlledColorEligibleForLongSix = getControlledColorsForTurn(state, color).some((c) =>
    isColorEligibleForLongSix(state, c)
  );
  const fromPos = state.pawns[color][pawnIndex];

  // Authoritatively compute raw moves to verify if an exit or long move is legally available
  const allRawMoves = computeRawLegalMoves(
    state,
    color,
    rollSteps
  );
  const mandatoryExits = allRawMoves.filter((m) => m.isExitMove);
  const chainFinishMoves = getMandatoryChainScoringTenStepMoves(state, allRawMoves);

  // Tangier Rule: Detect if a legal long six (12 steps) was genuinely available to the selected pawn's color
  const isSixRoll = !isBonusMove && state.diceRoll === 6;
  const isFourPlayerLongSixContext =
    state.mode === 4 &&
    isSixRoll &&
    isColorEligibleForLongSix(state, color) &&
    Boolean(state.rules.allOutSixMovesTwelve);
  const shortCapturesOnLongSix = isFourPlayerLongSixContext
    ? allRawMoves.filter((m) => m.isCaptureMove && m.isShortCaptureOnLongSix)
    : [];

  // 4-PLAYER LONG-SIX CAPTURE VALIDATION:
  // When both SHORT 6 captures and LONG 6 captures exist simultaneously in 4-player modes (`4p_ffa`, `2v2_team`),
  // ALL valid capturing moves remain selectable for tactical choice while non-capturing moves are rejected.
  // If the player picks a short capture on a long 6, tag it so no extra roll is granted afterwards.
  if (isFourPlayerLongSixContext && shortCapturesOnLongSix.length > 0) {
    if (!selectedMove || !selectedMove.isCaptureMove) {
      let returnGazeMsg: string | null = null;
      resolveFourPlayerLongSixShortCapture({
        playerCount: state.mode,
        diceValue: state.diceRoll,
        isLongSixContext: true,
        shortCaptureMoves: shortCapturesOnLongSix.map((m) => ({
          pawnId: `${m.color}:${m.pawnIndex}`,
          steps: m.stepsUsed,
          color: m.color,
          pawnIndex: m.pawnIndex,
          from: m.from,
          to: m.to,
          isCapture: true,
          isShortCaptureOnLongSix: true,
          canRollAgain: false,
        })),
        chosenMove: selectedMove
          ? {
              pawnId: `${selectedMove.color}:${selectedMove.pawnIndex}`,
              steps: selectedMove.stepsUsed,
              color: selectedMove.color,
              pawnIndex: selectedMove.pawnIndex,
              from: selectedMove.from,
              to: selectedMove.to,
              isCapture: selectedMove.isCaptureMove,
            }
          : {
              pawnId: `${color}:${pawnIndex}`,
              steps: 12,
              color,
              pawnIndex,
            },
        onReturnGaze: (msg) => {
          returnGazeMsg = msg;
        },
      });

      return {
        success: false,
        warningType: 'mandatory_capture',
        reason: 'MISSED_CAPTURE',
        canRollAgain: false,
        extraRollGranted: false,
        errorDarija: returnGazeMsg || SHORT_CAPTURE_ON_LONG_SIX_DARIJA,
        errorMSA: SHORT_CAPTURE_ON_LONG_SIX_MSA,
      };
    }

    if (selectedMove.isShortCaptureOnLongSix) {
      selectedMove = {
        ...selectedMove,
        isShortCaptureOnLongSix: true,
        canRollAgain: false,
      };
    }
  }

  const hadLegalLongSixAvailable =
    isSixRoll &&
    isColorEligibleForLongSix(state, color) &&
    Boolean(state.rules.allOutSixMovesTwelve) &&
    (legalMoves.some((m) => m.color === color && m.stepsUsed === 12) ||
      allRawMoves.some((m) => m.color === color && m.stepsUsed === 12));

  if (!selectedMove) {
    // RULE 1: Rolling 5 - if a pawn must exit the base but the player moves another pawn instead,
    // return the incorrectly moved pawn to its own base. The pawn waiting to exit stays in the base.
    if (isQualifyingExit && mandatoryExits.length > 0) {
      if (fromPos !== -1) {
        state.pawns[color][pawnIndex] = -1;
        state.pendingBonus = 0;
        state.pendingBonusSource = undefined;
        advanceTurnToNextColor(state);
        addHistory(
          state,
          color,
          `عقاب عدم إخراج البيذق فـ 5! رجع البيذق ${pawnIndex + 1} للقشلة حيت ما خرجتيش، والبيذق المنتظر بقى فالدار!`,
          `عقوبة عدم إخراج البيدق في 5! عاد البيدق المتحرك إلى القاعدة وبقي البيدق المنتظر في القاعدة!`,
          'penalty'
        );
        return {
          success: false,
          penaltyTriggered: true,
          fromPos,
          toPos: -1,
          errorDarija: 'إجباري تخرج البيذق من القشلة أولاً! كعقوبة، رجع البيذق اللي تحرك للقشلة.',
          errorMSA: 'يجب إخراج البيدق من القاعدة أولاً! كعقوبة، عاد البيدق المتحرك إلى القاعدة.',
        };
      }
      return {
        success: false,
        errorDarija: 'إجباري تخرج البيذق من القشلة أولاً!',
        errorMSA: 'يجب إخراج البيدق من القاعدة أولاً!',
      };
    }

    // Option B (Return to Base Penalty): If a different piece or capture was selected
    // while the player had a valid piece on their 10-step trigger square (15, 32, 49, or 66),
    // immediately kill the piece on the trigger square back to base (-1) and consume the 10-step move.
    if (isBonusMove && chainFinishMoves.length > 0) {
      const ignoredTriggerMove = chainFinishMoves[0];
      const triggerCell = ignoredTriggerMove.from;
      const ignoredColorMeta = COLOR_CONFIG[ignoredTriggerMove.color];
      state.pawns[ignoredTriggerMove.color][ignoredTriggerMove.pawnIndex] = -1;
      state.pendingBonus = 0;
      state.pendingBonusSource = undefined;
      addHistory(
        state,
        ignoredTriggerMove.color,
        `عقاب تجاهل الدخول المضاعف بـ 10! ${ignoredColorMeta.nameDarija} ما دخلش البيذق من الخانة ${triggerCell} ورجع البيذق للدار وضاعت +10!`,
        `عقوبة تجاهل الإدخال الإجباري بـ 10! عاد بيدق ${ignoredColorMeta.nameMSA} من المربع ${triggerCell} إلى القاعدة واستُهلكت الـ 10 خطوات!`,
        'penalty'
      );
      advanceTurnToNextColor(state);
      return {
        success: false,
        penaltyTriggered: true,
        fromPos: triggerCell,
        toPos: -1,
        errorDarija: `إجباري تدخل البيذق اللي في الخانة ${triggerCell} بـ 10 خطوات! كعقوبة، رجع البيذق للقشلة وضاعت الـ 10 خطوات.`,
        errorMSA: `يجب إدخال البيدق الموجود في المربع ${triggerCell} بـ 10 خطوات! كعقوبة، عاد البيدق إلى القاعدة واستُهلكت الـ 10 خطوات.`,
      };
    }

    // 1v1 (8-PAWN) RULE 1 GUARD: Mandatory Yellow opening/movement first on roll 6 (3 Yellow + 4 Blue)
    const controlledColorsForMove = isOneVsOneEightPawnMode(state)
      ? getControlledColorsForTurn(state, color)
      : [color];
    if (
      isSixRoll &&
      color === 'blue' &&
      hasMandatoryYellowOpeningOnSix(state, controlledColorsForMove, state.diceRoll) &&
      allRawMoves.some((m) => m.color === 'yellow')
    ) {
      return {
        success: false,
        warningType: 'mandatory_opening',
        reason: 'MANDATORY_YELLOW_OPENING_FIRST',
        errorDarija: 'إجباري تفتح وتحرك البيادق الصفر أولاً بـ 6 قبل ما تلعب بالزرق! الزرق يتحرك غير فـ 6 اللي بعدها.',
        errorMSA: 'يجب فتح وتحريك البيادق الصفراء أولاً عند رمي 6 قبل تحريك الزرقاء! لا يمكن اللعب بالأزرق إلا في رمية 6 لاحقة مسموح بها.',
      };
    }

    // 1v1 (8-PAWN) RULES 2 & 3 GUARD: Blue pawn in home stretch on roll 6
    if (isSixRoll && color === 'blue' && isPawnInHomeLane('blue', fromPos, state)) {
      const attemptedSteps =
        targetToPos !== undefined && targetToPos > fromPos
          ? targetToPos - fromPos
          : isColorEligibleForLongSix(state, 'blue') && Boolean(state.rules.allOutSixMovesTwelve)
          ? 12
          : 6;
      const homeStretchCheck = canPlaySixOnBlueHomeStretchPawn(state, pawnIndex, attemptedSteps);
      if (!homeStretchCheck.allowed) {
        if (homeStretchCheck.reason === 'MISSING_BLUE_YELLOW_PAIRING') {
          return {
            success: false,
            warningType: 'invalid',
            reason: 'MISSING_BLUE_YELLOW_PAIRING',
            errorDarija: 'ما يمكنش تلعب 6 على بيدق زرق فممر النهاية إلا إذا كان عندك على الأقل بيدق زرق وبيدق صفر فالعب.',
            errorMSA: 'لا يمكن لعب الرقم 6 على بيدق أزرق في ممر النهاية إلا عند توفر بيدق أزرق واحد وبيدق أصفر واحد على الأقل قيد اللعب.',
          };
        }
        return {
          success: false,
          warningType: 'invalid',
          reason: 'OVERSHOOT_OR_INVALID_HOME_STRETCH',
          errorDarija: 'ما كايناش مسافة كافية فممر النهاية باش تلعب 6 (أو 12) على هاد البيدق الزرق بلا تجاوز.',
          errorMSA: 'لا توجد خطوات متبقية كافية في ممر النهاية للعب 6 (أو 12) على هذا البيدق الأزرق دون تجاوز الهدف أو الوقوف على خانة غير صالحة.',
        };
      }
    }

    // Mandatory barrier-opening guard on roll of 6 (Priority 1 Fat7a+9atla & Priority 2 Fat7a):
    // Checked BEFORE short-pawn penalty so attempting a short barrier while a long barrier exists
    // returns gaze cleanly without incorrectly penalizing the pawn or advancing the turn.
    if (
      isSixRoll &&
      !(isQualifyingExit && mandatoryExits.length > 0) &&
      allRawMoves.length > 0 &&
      allRawMoves.every((m) => m.breaksBlock)
    ) {
      const requiresBarrierCapture = allRawMoves.every((m) => m.isCaptureMove);
      const isYellowRenewedOpening = allRawMoves.some(
        (m) => m.color === 'yellow' && hasYellowRenewedMandatoryOpening(state, state.diceRoll)
      );
      const isAttemptedPawnInBarrier =
        fromPos !== -1 &&
        (getFriendlyBlockCells(state, color).includes(fromPos) ||
          getSafeSquareBlockadeCellsForColor(state, color).includes(fromPos));
      const forcedLongBarrier = allRawMoves.every((m) => m.stepsUsed === 12);

      if (!requiresBarrierCapture && isYellowRenewedOpening) {
        return {
          success: false,
          warningType: 'mandatory_opening',
          reason: 'MANDATORY_YELLOW_RENEWED_OPENING',
          errorDarija: 'الفتحة إجبارية بـ 6 حيت عندك صفر مجددين! رجع النظر ديالك واختار بيدق الفتحة.',
          errorMSA: 'الفتحة إجبارية بالرقم 6 لوجود بيادق صفراء مجدّدة! أعد النظر واختر بيدق الفتحة.',
        };
      }

      if (!requiresBarrierCapture && isAttemptedPawnInBarrier && forcedLongBarrier) {
        return {
          success: false,
          warningType: 'mandatory_opening',
          reason: 'MISSED_OPENING',
          errorDarija: 'عندك فتحة بـ 6! ممنوع تختار بيدق آخر من غير المجددين، رجع النظر ديالك.',
          errorMSA: 'لديك فتحة بالرقم 6! لا يجوز اختيار بيدق آخر قبل فتح الحاجز، أعد النظر.',
        };
      }

      return {
        success: false,
        warningType: requiresBarrierCapture ? 'mandatory_capture' : 'mandatory_opening',
        reason: requiresBarrierCapture ? 'MISSED_CAPTURE' : 'MISSED_OPENING',
        errorDarija: requiresBarrierCapture
          ? 'كاينة قتلة إجبارية! رجع النظر ديالك وركز.'
          : 'الفتحة إجبارية بـ 6 حيت عندك بيادق مجددين! رجع النظر ديالك واختار بيدق الفتحة.',
        errorMSA: requiresBarrierCapture
          ? 'توجد قتلة إجبارية! أعد النظر جيداً وركز.'
          : 'الفتحة إجبارية بالرقم 6 لوجود بيادق مجدّدة! أعد النظر واختر بيدق الفتحة.',
      };
    }

    // SHORT-PAWN RETURN-TO-HOME RULE AHEAD OF LONG-TRACK ("6 طويلة = 12 خطوة") PRIORITY:
    // When a player controls 8 pawns across two color groups (e.g., 4 Blue + 4 Yellow or 4 Green + 4 Red)
    // and one 4-pawn active group has a valid 12-step ("6 طويلة") move on a roll of 6,
    // attempting to move a short-group pawn (e.g., 2 or 3 pawns out) ahead of the long-track rule
    // triggers mandatory return-to-home (-1) for the offending short pawn.
    const otherGroupHasValidLongSix =
      isSixRoll &&
      Boolean(state.rules.allOutSixMovesTwelve) &&
      !allFourEligibleOut &&
      !allRawMoves.some((m) => m.isCaptureMove) &&
      (legalMoves.some((m) => m.stepsUsed === 12 && isColorEligibleForLongSix(state, m.color)) ||
        allRawMoves.some((m) => m.stepsUsed === 12 && isColorEligibleForLongSix(state, m.color)));
    if (
      otherGroupHasValidLongSix &&
      fromPos !== -1 &&
      !isPawnInGoal(color, fromPos, state)
    ) {
      const shortMoveTrace6 = traceMovePath(state, color, pawnIndex, 6);
      const shortMoveTrace12 = traceMovePath(state, color, pawnIndex, 12);
      if (shortMoveTrace6 || shortMoveTrace12) {
        state.pawns[color][pawnIndex] = -1;
        state.pendingBonus = 0;
        state.pendingBonusSource = undefined;
        addHistory(
          state,
          color,
          `عقاب تجاوز 6 طويلة (12 خطوة)! ${colorMeta.nameDarija} حرك بيذق قصير قبل إتمام حركة 6 طويلة، ورجع البيذق للدار!`,
          `عقوبة تجاوز 6 طويلة (12 خطوة)! حرّك ${colorMeta.nameMSA} بيدقاً قصيراً قبل تنفيذ حركة 6 طويلة، فعاد البيدق إلى القاعدة!`,
          'penalty'
        );
        advanceTurnToNextColor(state);
        return {
          success: false,
          penaltyTriggered: true,
          fromPos,
          toPos: -1,
          errorDarija: 'أولوية 6 طويلة (12 خطوة) إجبارية! حركتي بيذق من المجموعة القصيرة قبل حركة 12 خطوة، ورجع البيذق للقشلة.',
          errorMSA: 'أولوية 6 طويلة (12 خطوة) إجبارية! تم تحريك بيدق قصير قبل حركة 12 خطوة، فعاد البيدق إلى القاعدة.',
        };
      }
    }

    // Mandatory capture trap guard (handleMoveWithCaptureTrap):
    // When a mandatory capture exists and the player picks a non-capturing pawn (which glowed naturally
    // without spoiling the capture), reject the move and return gaze ("رجع النظر") with MISSED_CAPTURE.
    if (
      (state.rules.mandatoryCapture || isBonusMove) &&
      !(isQualifyingExit && mandatoryExits.length > 0) &&
      allRawMoves.some((m) => m.isCaptureMove)
    ) {
      return {
        success: false,
        warningType: 'mandatory_capture',
        reason: 'MISSED_CAPTURE',
        errorDarija: 'كاينة قتلة إجبارية! رجع النظر ديالك وركز.',
        errorMSA: 'توجد قتلة إجبارية! أعد النظر جيداً وركز.',
      };
    }

    // GLOBAL RULE 2: Rolling 6 with all 4 eligible pawns of `color` outside - forced long move (12 steps):
    // If a legal 12-step move is available for this pawn (or color), reject 6-step short moves
    // (even if 6 steps would enter home lane or goal).
    if (
      isSixRoll &&
      isColorEligibleForLongSix(state, color) &&
      Boolean(state.rules.allOutSixMovesTwelve)
    ) {
      const trace6 = traceMovePath(state, color, pawnIndex, 6);
      if (trace6 && (targetToPos === undefined || trace6.destination === targetToPos)) {
        const trace12ForPawn = !isPawnInHomeLane(color, fromPos, state)
          ? traceMovePath(state, color, pawnIndex, 12)
          : null;
        const entersHomeLane6 = isHomeLaneEntryMove(state, color, fromPos, trace6.destination);
        if (trace12ForPawn || (hadLegalLongSixAvailable && !entersHomeLane6)) {
          return {
            success: false,
            warningType: 'invalid',
            errorDarija: 'حركة 12 خطوة (الستطويلة) إجبارية حيت عندك 4 بيادق خارجين ومتاحة! ما يمكنش تختار 6 خطوات.',
            errorMSA: 'الحركة الطويلة (12 خطوة) إجبارية عند توفر حركة قانونية! لا يمكنك اختيار 6 خطوات.',
          };
        }
      }
    }

    // When a color has fewer than 4 pawns outside home, use normal 6-step rules rather than granting 12-step long move.
    // Enforce penalty when 12-step move is attempted violating the rule requiring 4 eligible pawns of that color outside base
    if (isSixRoll && fromPos !== -1 && targetToPos !== undefined) {
      const trace12 = traceMovePath(state, color, pawnIndex, 12);
      if (trace12 && trace12.destination === targetToPos && !allFourEligibleOut) {
        state.pawns[color][pawnIndex] = -1;
        state.pendingBonus = 0;
        advanceTurnToNextColor(state);
        addHistory(
          state,
          color,
          `عقاب الستطويلة! ${colorMeta.nameDarija} حاول يدير 12 خطوة وما عندوش 4 بيادق خارجين، ورجع البيذق للدار!`,
          `عقوبة الحركة الطويلة! حاول ${colorMeta.nameMSA} التحرك 12 خطوة دون وجود 4 بيادق خارج القاعدة، عاد البيدق إلى القاعدة!`,
          'penalty'
        );
        return {
          success: false,
          penaltyTriggered: true,
          warningType: 'penalty',
          fromPos,
          toPos: -1,
          errorDarija: 'الستطويلة ممنوعة حيت ما عندكش 4 بيادق خارجين من هاد اللون! كعقوبة، رجع البيذق للقشلة.',
          errorMSA: 'الحركة الطويلة ممنوعة لعدم وجود 4 بيادق من هذا اللون خارج القاعدة! كعقوبة، عاد البيدق إلى القاعدة.',
        };
      }
    }

    // RULE 2: Mandatory Kowakha before the home-lane bonus:
    const designatedTenCell = getHomeEntryPositionWithTenSteps(color, state);
    const isTenStepFromDesignated =
      fromPos === designatedTenCell &&
      (targetToPos === effectiveCfg.homePitch || (targetToPos === undefined && rollSteps === 10));
    if (isTenStepFromDesignated) {
      const availableCaptures = allRawMoves.filter((m) => m.isCaptureMove && m.from !== designatedTenCell);
      if (availableCaptures.length > 0) {
        return {
          success: false,
          warningType: 'mandatory_capture',
          reason: 'MISSED_CAPTURE',
          errorDarija: 'انتبه: كاينة قتلة متاحة! عاود شوف مزيان قبل ما يضيع اللعب.',
          errorMSA: 'انتبه: توجد قتلة متاحة! أعد النظر جيداً في البيادق قبل ضياع اللعب.',
        };
      }
    }

    return {
      success: false,
      warningType: 'forced_void',
      errorDarija: 'إبطال إجباري: ما كايناش حركة صالحة لهذا البيدق.',
      errorMSA: 'إبطال إجباري: لا توجد حركة صالحة لهذا البيدق.',
    };
  }


  // 1. Mandatory Pawn Release Priority (When rolling a qualifying exit roll, e.g. 5):
  if (isQualifyingExit && mandatoryExits.length > 0) {
    if (!selectedMove.isExitMove) {
      if (fromPos !== -1) {
        state.pawns[color][pawnIndex] = -1;
        state.pendingBonus = 0;
        advanceTurnToNextColor(state);
        addHistory(
          state,
          color,
          `عقاب عدم إخراج البيذق فـ 5! رجع البيذق ${pawnIndex + 1} للقشلة حيت ما خرجتيش، والبيذق المنتظر بقى فالدار!`,
          `عقوبة عدم إخراج البيدق في 5! عاد البيدق المتحرك إلى القاعدة وبقي البيدق المنتظر في القاعدة!`,
          'penalty'
        );
      }
      return {
        success: false,
        penaltyTriggered: true,
        fromPos,
        toPos: -1,
        errorDarija: 'إجباري تخرج البيذق من القشلة أولاً! كعقوبة، رجع البيذق اللي تحرك للقشلة.',
        errorMSA: 'يجب إخراج البيدق من القاعدة أولاً! كعقوبة، عاد البيدق المتحرك إلى القاعدة.',
      };
    }
  }

  const isSelectedChainFinish = chainFinishMoves.some(
    (m) =>
      m.color === selectedMove!.color &&
      m.pawnIndex === selectedMove!.pawnIndex &&
      m.to === selectedMove!.to
  );

  // 2. Mandatory Follow-up Capture on Bonus (+10 / +20 steps) — overridden by Chain-Scoring Double Finish:
  if (isBonusMove && !isSelectedChainFinish) {
    const bonusCaptures = allRawMoves.filter((m) => m.isCaptureMove);
    if (bonusCaptures.length > 0 && !selectedMove.isCaptureMove) {
      return {
        success: false,
        errorDarija: `الكولان إجباري في حركة البونص (+${rollSteps})! خاصك تاكل بالبيذق المؤهل.`,
        errorMSA: `الأسر إجباري في حركة المكافأة (+${rollSteps})! يجب الأسر بالبيدق المؤهل.`,
      };
    }
  }

  // 3. Mandatory Capture Priority (ONLY applicable when no mandatory exit or chain finish was required):
  const mandatoryCaptures = allRawMoves.filter((m) => m.isCaptureMove);
  if (
    state.rules.mandatoryCapture &&
    mandatoryCaptures.length > 0 &&
    !selectedMove.isCaptureMove &&
    !selectedMove.isExitMove &&
    !isSelectedChainFinish
  ) {
    if (state.rules.penalizeMissedCapture) {
      // Return the offending pawn (the one that had the capture opportunity) to its home nest!
      const offendingMove = mandatoryCaptures[0];
      state.pawns[offendingMove.color][offendingMove.pawnIndex] = -1;
      state.pendingBonus = 0;
      state.pendingBonusSource = undefined;

      addHistory(
        state,
        offendingMove.color,
        `عقاب الكولان المنسي! ${colorMeta.nameDarija} تجاهل الكولان الإجباري ورجع البيذق ديالو للدار!`,
        `عقوبة تجاهل الأسر الإجباري! عاد بيدق ${colorMeta.nameMSA} إلى القاعدة!`,
        'penalty'
      );

      if (state.diceRoll === 6) {
        state.diceRoll = null;
        return {
          success: true,
          penaltyTriggered: true,
          extraRollGranted: true,
        };
      }

      advanceTurnToNextColor(state);
      return {
        success: true,
        penaltyTriggered: true,
      };
    } else {
      return {
        success: false,
        errorDarija: 'الكولان إجباري! خاصك تاكل البيذق المنافس.',
        errorMSA: 'الأسر إجباري! يجب عليك أسر بيدق المنافس.',
      };
    }
  }

  // GLOBAL RULE 2: Forced long move (12 steps) on a roll of 6 when `selectedMove.color` qualifies
  // (never execute a 6-step move for a pawn that has a valid 12-step move, even into home lane / goal;
  // allow 6-step home-lane entry or 6-step capture when 12 steps is NOT legally available,
  // and ALWAYS allow a mandatory 4-player short capture on long 6):
  if (
    isSixRoll &&
    isColorEligibleForLongSix(state, selectedMove.color) &&
    Boolean(state.rules.allOutSixMovesTwelve) &&
    selectedMove.stepsUsed === 6 &&
    !selectedMove.isShortCaptureOnLongSix
  ) {
    const trace12 = !isPawnInHomeLane(selectedMove.color, selectedMove.from, state)
      ? traceMovePath(state, selectedMove.color, selectedMove.pawnIndex, 12)
      : null;
    const isHomeLaneOrGoalMove6 =
      isHomeLaneEntryMove(state, selectedMove.color, selectedMove.from, selectedMove.to) ||
      isPawnInHomeLane(selectedMove.color, selectedMove.from, state) ||
      selectedMove.isGoalEntry;
    if (
      trace12 ||
      (hadLegalLongSixAvailable &&
        !isHomeLaneOrGoalMove6 &&
        !selectedMove.isCaptureMove &&
        !selectedMove.breaksBlock)
    ) {
      return {
        success: false,
        errorDarija: 'حركة 12 خطوة (الستطويلة) إجبارية حيت عندك 4 بيادق خارجين ومتاحة! ما يمكنش تختار 6 خطوات.',
        errorMSA: 'الحركة الطويلة (12 خطوة) إجبارية عند توفر حركة قانونية! لا يمكنك اختيار 6 خطوات.',
      };
    }
  }

  // RULE 2: Mandatory Kowakha before home-lane bonus guard (skipped during forced 10-step Chain-Scoring finish):
  const designatedTenCell = getHomeEntryPositionWithTenSteps(selectedMove.color, state);
  if (
    !isSelectedChainFinish &&
    selectedMove.from === designatedTenCell &&
    selectedMove.stepsUsed === 10 &&
    allRawMoves.some((m) => m.isCaptureMove && m.from !== designatedTenCell)
  ) {
    return {
      success: false,
      errorDarija: 'الكواخة (الأسر) إجبارية قبل الدخول للممر بـ 10 خطوات! خاصك تاكل أولاً.',
      errorMSA: 'الأسر إجباري قبل الدخول إلى ممر الأمان بـ 10 خطوات! يجب عليك الأسر أولاً.',
    };
  }

  // Calculate movement path for step-by-step visual animation across connected players
  const trace = traceMovePath(state, color, pawnIndex, selectedMove.stepsUsed);
  const toPos = selectedMove.to;
  const movedPath = selectedMove.isExitMove ? [selectedMove.to] : (trace?.path || [selectedMove.to]);
  let releasedPawnIndices = [pawnIndex];

  // Execute the move
  if (selectedMove.isExitMove) {
    // Teammate release support in 2v2 mode:
    if (selectedMove.color !== color && state.gameModeType === '2v2_team') {
      state.hasReleasedPawnAtLeastOnce[selectedMove.color] = true;
      state.pawns[selectedMove.color][selectedMove.pawnIndex] = selectedMove.to;
      addHistory(
        state,
        color,
        `${colorMeta.nameDarija} عاون صاحبو فـ الفريق وخرج ليه بيذق فـ الخانة ${selectedMove.to}!`,
        `ساعد ${colorMeta.nameMSA} زميله في الفريق وأخرج له بيدقاً في المربع ${selectedMove.to}!`,
        'move'
      );
      advanceTurnToNextColor(state);
      return {
        success: true,
        fromPos: -1,
        toPos: selectedMove.to,
        movedPath: [selectedMove.to],
        releasedPawnIndices: [selectedMove.pawnIndex],
        stepsUsed: selectedMove.stepsUsed,
      };
    }

    const controlledColors = isOneVsOneEightPawnMode(state)
      ? getControlledColorsForTurn(state, color)
      : [color];
    for (const c of controlledColors) {
      state.hasReleasedPawnAtLeastOnce[c] = true;
    }

    const designatedStartCell = getEffectiveStartCell(state, color);
    const homePawns = state.pawns[color]
      .map((pos, idx) => ({ pos, idx }))
      .filter((p) => p.pos === -1);
    const pawnsAlreadyOnStart = controlledColors.reduce(
      (cnt, c) => cnt + (state.pawns[c] || []).filter((pos) => pos === designatedStartCell).length,
      0
    );

    const isFirstOpeningRelease = !controlledColors.some(
      (c) => state.openingFiveUsed?.[c] || state.hasUsedOpeningFive?.[c]
    );
    const shouldReleaseTwo =
      state.rules.releasePawnsCount === 2 ||
      (Boolean(state.rules.firstExitReleasesTwo) && (state.rules.releasePawnsCount ?? 1) === 1 && isFirstOpeningRelease);

    for (const c of controlledColors) {
      state.openingFiveUsed[c] = true;
      state.hasUsedOpeningFive[c] = true;
    }

    if (shouldReleaseTwo && homePawns.length >= 2 && pawnsAlreadyOnStart === 0) {
      const secondPawn = homePawns.find((p) => p.idx !== pawnIndex);
      state.pawns[color][pawnIndex] = designatedStartCell;
      if (secondPawn) {
        state.pawns[color][secondPawn.idx] = designatedStartCell;
        releasedPawnIndices = [pawnIndex, secondPawn.idx];
      }
      state.lastMovedPawn = { color, pawnIndex };
      addHistory(
        state,
        color,
        `خروج جوج بيادق لـ ${colorMeta.nameDarija} على نقطة الانطلاق (${designatedStartCell})!`,
        `خروج بيدقين معاً لـ ${colorMeta.nameMSA} على نقطة الانطلاق (${designatedStartCell})!`,
        'move'
      );
    } else {
      state.pawns[color][pawnIndex] = designatedStartCell;
      state.lastMovedPawn = { color, pawnIndex };
      addHistory(
        state,
        color,
        `${colorMeta.nameDarija} خرج بيذق للخانة ${designatedStartCell}.`,
        `أخرج ${colorMeta.nameMSA} بيدقاً إلى المربع ${designatedStartCell}.`,
        'move'
      );
    }
  } else {
    state.pawns[color][pawnIndex] = selectedMove.to;
    state.lastMovedPawn = { color, pawnIndex };
    if (isOneVsOneEightPawnMode(state) && isSixRoll && selectedMove.color === 'yellow') {
      state.yellowOpenedForSixTurn = true;
    }
  }

  // Handle Capture (+20 Bonus) with consecutive capture chaining — strictly for verified opponent pawns
  if (
    selectedMove.isCaptureMove &&
    selectedMove.capturedTarget &&
    !areColorsTeammates(state, color, selectedMove.capturedTarget.color) &&
    state.pawns[selectedMove.capturedTarget.color]?.[selectedMove.capturedTarget.pawnIndex] === selectedMove.to
  ) {
    const target = selectedMove.capturedTarget;
    if (state.guardColor && target.color === state.guardColor) {
      // Guard pawn resets to protected safe squares [12, 29, 46, 63]
      const guardResetSquares = [12, 29, 46, 63];
      state.pawns[target.color][target.pawnIndex] = guardResetSquares[target.pawnIndex] || 12;
    } else {
      state.pawns[target.color][target.pawnIndex] = -1;
    }

    if (state.guardColor && color === state.guardColor) {
      state.guardCapturesCount = (state.guardCapturesCount || 0) + 1;
    }

    const controlledColors = isOneVsOneEightPawnMode(state)
      ? getControlledColorsForTurn(state, color)
      : [color];
    for (const c of controlledColors) {
      state.hasCapturedAtLeastOnce[c] = true;
    }

    const owner = getOwnerOfColor(state, color);
    if (owner) owner.capturesCount += 1;

    const targetMeta = COLOR_CONFIG[target.color];
    const bonus = state.rules.captureBonusSteps;
    // Unified Re-roll Rule (`resolveCanRollAgain` + 4-Player Long-Six Short-Capture Rule):
    // - 3rd consecutive 6 penalty: NO re-roll.
    // - Capturing with 4 or any non-6 dice value (or during bonus move): NEVER grants an extra roll.
    // - Capturing with a long 6 (12 steps) OR a short capture on a long 6 in 4-player mode: NEVER grants an extra roll.
    // - Capturing with a normal short 6 (fewer than 4 pawns out, consecutiveSixes < 3): earns an extra roll after completing/skipping +20.
    const isShortCaptureOnLongSix =
      Boolean(selectedMove.isShortCaptureOnLongSix) ||
      (state.mode === 4 &&
        !isBonusMove &&
        state.diceRoll === 6 &&
        isColorEligibleForLongSix(state, selectedMove.color) &&
        Boolean(state.rules.allOutSixMovesTwelve) &&
        selectedMove.stepsUsed < 12);
    const isLongSixCapture =
      (!isBonusMove && state.diceRoll === 6 && selectedMove.stepsUsed === 12) ||
      isShortCaptureOnLongSix;
    const isThirdSixPenalty = state.consecutiveSixes >= 3;
    const captureEarnsExtraTurn =
      !isShortCaptureOnLongSix &&
      resolveCanRollAgain({
        diceValue: isBonusMove ? null : state.diceRoll,
        didCapture: true,
        isThirdSixPenalty,
        isLongSixCapture,
        isShortCaptureOnLongSix,
      }) &&
      (state.rules.extraTurnOnSix ?? true);
    state.extraRollPendingAfterBonus = false;

    if (bonus > 0) {
      state.pendingBonus = bonus;
      state.pendingBonusSource = 'capture';
      state.turnStartTime = Date.now();
      state.extraRollPendingAfterBonus = captureEarnsExtraTurn;
      state.diceRoll = null;

      addHistory(
        state,
        color,
        isShortCaptureOnLongSix
          ? `قتلة قصيرة إجبارية فـ 6 طويلة! ${colorMeta.nameDarija} كلا بيذق ${targetMeta.nameDarija} وربح +${bonus} خطوة، وما كاينش معاودة للضرب!`
          : `كولان واعر! ${colorMeta.nameDarija} كلا بيذق ${targetMeta.nameDarija} وربح +${bonus} خطوة!`,
        isShortCaptureOnLongSix
          ? `قتلة قصيرة إجبارية في 6 طويلة! أسر ${colorMeta.nameMSA} بيدق ${targetMeta.nameMSA} وحصل على +${bonus} خطوة، ولا توجد إعادة للرمي!`
          : `أسر ناجح! أسر ${colorMeta.nameMSA} بيدق ${targetMeta.nameMSA} وحصل على +${bonus} خطوة إضافية!`,
        'capture'
      );

      const capturedTargetSummary = { color: target.color, pawnIndex: target.pawnIndex };

      // Check if any pawn can use the bonus
      const bonusMoves = getValidMovesForCurrentState(state);
      if (bonusMoves.length > 0) {
        state.currentLegalMoves = bonusMoves;
        return {
          success: true,
          captured: true,
          capturedTarget: capturedTargetSummary,
          bonusGranted: bonus,
          extraRollGranted: false,
          canRollAgain: false,
          isShortCaptureOnLongSix,
          fromPos,
          toPos,
          movedPath,
          releasedPawnIndices,
          stepsUsed: selectedMove.stepsUsed,
        };
      } else {
        state.pendingBonus = 0;
        state.pendingBonusSource = undefined;
        state.currentLegalMoves = [];
        addHistory(
          state,
          color,
          `ما كاين حتى بيذق يقدر يتحرك بـ ${bonus} خطوة.`,
          `لا يوجد بيدق متاح للتحرك بـ ${bonus} خطوة.`,
          'move'
        );
        if (state.extraRollPendingAfterBonus && !isShortCaptureOnLongSix) {
          state.extraRollPendingAfterBonus = false;
          state.diceRoll = null;
          state.turnStartTime = Date.now();
          return {
            success: true,
            captured: true,
            capturedTarget: capturedTargetSummary,
            extraRollGranted: true,
            canRollAgain: true,
            isShortCaptureOnLongSix: false,
            fromPos,
            toPos,
            movedPath,
            releasedPawnIndices,
            stepsUsed: selectedMove.stepsUsed,
          };
        } else {
          state.extraRollPendingAfterBonus = false;
          advanceTurnToNextColor(state);
          return {
            success: true,
            captured: true,
            capturedTarget: capturedTargetSummary,
            extraRollGranted: false,
            canRollAgain: false,
            isShortCaptureOnLongSix,
            fromPos,
            toPos,
            movedPath,
            releasedPawnIndices,
            stepsUsed: selectedMove.stepsUsed,
          };
        }
      }
    } else {
      const capturedTargetSummary = { color: target.color, pawnIndex: target.pawnIndex };
      addHistory(
        state,
        color,
        isShortCaptureOnLongSix
          ? `قتلة قصيرة إجبارية فـ 6 طويلة! ${colorMeta.nameDarija} كلا بيذق ${targetMeta.nameDarija} وما كاينش معاودة للضرب!`
          : `كولان واعر! ${colorMeta.nameDarija} كلا بيذق ${targetMeta.nameDarija}!`,
        isShortCaptureOnLongSix
          ? `قتلة قصيرة إجبارية في 6 طويلة! أسر ${colorMeta.nameMSA} بيدق ${targetMeta.nameMSA} ولا توجد إعادة للرمي!`
          : `أسر ناجح! أسر ${colorMeta.nameMSA} بيدق ${targetMeta.nameMSA}!`,
        'capture'
      );
      if (captureEarnsExtraTurn && !isShortCaptureOnLongSix) {
        state.diceRoll = null;
        state.turnStartTime = Date.now();
        return {
          success: true,
          captured: true,
          capturedTarget: capturedTargetSummary,
          extraRollGranted: true,
          canRollAgain: true,
          isShortCaptureOnLongSix: false,
          fromPos,
          toPos,
          movedPath,
          releasedPawnIndices,
          stepsUsed: selectedMove.stepsUsed,
        };
      } else {
        advanceTurnToNextColor(state);
        return {
          success: true,
          captured: true,
          capturedTarget: capturedTargetSummary,
          extraRollGranted: false,
          canRollAgain: false,
          isShortCaptureOnLongSix,
          fromPos,
          toPos,
          movedPath,
          releasedPawnIndices,
          stepsUsed: selectedMove.stepsUsed,
        };
      }
    }
  }

  // Handle Goal Entry (+10 Bonus)
  if (selectedMove.isGoalEntry) {
    // Check if game won
    if (checkWinCondition(state)) {
      return {
        success: true,
        goalReached: true,
        fromPos,
        toPos,
        movedPath,
        releasedPawnIndices,
        stepsUsed: selectedMove.stepsUsed,
      };
    }

    const canReceiveGoalBonus =
      !state.rules.requireCaptureBeforeGoalBonus || state.hasCapturedAtLeastOnce[color];

    if (canReceiveGoalBonus && state.rules.goalBonusSteps > 0) {
      const bonus = state.rules.goalBonusSteps;
      state.pendingBonus = bonus;
      state.pendingBonusSource = 'goal';
      state.diceRoll = null;
      state.turnStartTime = Date.now();
      if (isSixRoll) {
        state.extraRollPendingAfterBonus = true;
      }

      addHistory(
        state,
        color,
        `هدف فـ التيران! ${colorMeta.nameDarija} دخل بيذق للمرمى وربح +${bonus} خطوات!`,
        `هدف رائع! أدخل ${colorMeta.nameMSA} بيدقاً للمرمى وحصل على +${bonus} خطوات إضافية!`,
        'goal'
      );

      const bonusMoves = getValidMovesForCurrentState(state);
      if (bonusMoves.length > 0) {
        state.currentLegalMoves = bonusMoves;
        return {
          success: true,
          goalReached: true,
          bonusGranted: bonus,
          fromPos,
          toPos,
          movedPath,
          releasedPawnIndices,
          stepsUsed: selectedMove.stepsUsed,
        };
      } else {
        state.pendingBonus = 0;
        state.pendingBonusSource = undefined;
        if (!isBonusMove) {
          state.extraRollPendingAfterBonus = false;
        }
        state.currentLegalMoves = [];
      }
    } else {
      addHistory(
        state,
        color,
        `${colorMeta.nameDarija} دخل للمرمى!`,
        `دخل بيدق ${colorMeta.nameMSA} إلى المرمى!`,
        'goal'
      );
    }
  }

  // Normal move message if not capture or goal
  if (!selectedMove.isCaptureMove && !selectedMove.isGoalEntry) {
    if (selectedMove.isExitMove) {
      addHistory(
        state,
        color,
        `${colorMeta.nameDarija} خرج بيذق جديد للخانة ${selectedMove.to}.`,
        `أخرج ${colorMeta.nameMSA} بيدقاً جديداً إلى المربع ${selectedMove.to}.`,
        'move'
      );
    } else {
      addHistory(
        state,
        color,
        `${colorMeta.nameDarija} حرك بيذق من ${selectedMove.from} لـ ${selectedMove.to} (${selectedMove.stepsUsed} خطوات).`,
        `حرك ${colorMeta.nameMSA} بيدقاً إلى ${selectedMove.to} (${selectedMove.stepsUsed} خطوات).`,
        'move'
      );
    }
  }

  // Clear pending bonus if this move was a bonus move
  const wasBonusMove = isBonusMove;
  state.pendingBonus = 0;
  state.pendingBonusSource = undefined;

  // If the player earned an extra roll (from a 'Short' capture or 6+goal bonus), grant it now that bonus steps are complete!
  if (wasBonusMove && state.extraRollPendingAfterBonus) {
    state.extraRollPendingAfterBonus = false;
    state.diceRoll = null;
    state.turnStartTime = Date.now();
    addHistory(
      state,
      color,
      `حركة البونص كملات! ${colorMeta.nameDarija} ربح رمية إضافية.`,
      `اكتملت حركة المكافأة! حصل ${colorMeta.nameMSA} على رمية إضافية.`,
      'move'
    );
    return {
      success: true,
      captured: Boolean(selectedMove.isCaptureMove),
      extraRollGranted: true,
      canRollAgain: true,
      goalReached: selectedMove.isGoalEntry,
      fromPos,
      toPos,
      movedPath,
      releasedPawnIndices,
      stepsUsed: selectedMove.stepsUsed,
    };
  }

  // Unified Extra-Roll Rule (`resolveCanRollAgain`):
  // - Any non-6 roll or 3rd-six penalty NEVER grants an extra roll.
  // - Long-6 capture NEVER grants an extra roll.
  // - 6 without 3rd-six penalty and without long-6 capture grants an extra roll.
  const isLongSixMove = !wasBonusMove && isSixRoll && selectedMove.stepsUsed === 12;
  const canGetExtraRollOnSix =
    !wasBonusMove &&
    !selectedMove.isShortCaptureOnLongSix &&
    resolveCanRollAgain({
      diceValue: state.diceRoll,
      didCapture: Boolean(selectedMove.isCaptureMove),
      isThirdSixPenalty: state.consecutiveSixes >= 3,
      isLongSixCapture: Boolean(selectedMove.isCaptureMove) && isLongSixMove,
      isShortCaptureOnLongSix: Boolean(selectedMove.isShortCaptureOnLongSix),
    }) &&
    (state.rules.extraTurnOnSix ?? true);

  if (canGetExtraRollOnSix) {
    state.diceRoll = null;
    state.turnStartTime = Date.now();
    return {
      success: true,
      captured: Boolean(selectedMove.isCaptureMove),
      extraRollGranted: true,
      canRollAgain: true,
      fromPos,
      toPos,
      movedPath,
      releasedPawnIndices,
      stepsUsed: selectedMove.stepsUsed,
    };
  }

  // Otherwise advance turn
  advanceTurnToNextColor(state);
  return {
    success: true,
    captured: Boolean(selectedMove.isCaptureMove),
    extraRollGranted: false,
    canRollAgain: false,
    goalReached: selectedMove.isGoalEntry,
    fromPos,
    toPos,
    movedPath,
    releasedPawnIndices,
    stepsUsed: selectedMove.stepsUsed,
  };
}

/**
 * Computes the forward step progress of a single pawn from its home nest (0 = in nest, 72 = in goal).
 */
export function getPawnStepProgress(state: GameRoomState, color: PlayerColor, pos: number): number {
  if (pos === -1) return 0;
  const cfg = getEffectiveColorConfig(state, color);
  if (pos === cfg.homePitch || isPawnInGoal(color, pos, state)) return 72;
  if (pos >= cfg.homeLaneStart && pos <= cfg.homeLaneStart + 6) {
    return 64 + (pos - cfg.homeLaneStart + 1);
  }
  if (pos >= 1 && pos <= 68) {
    return ((pos - cfg.startCell + 68) % 68) + 1;
  }
  return 0;
}

/**
 * Resolves an active match when the configured match timer expires.
 * Uses existing game rules:
 * 1. Finished pawns in goal (`goalsCount`, 100 pts each)
 * 2. Capture bonus points (`capturesCount * 20`)
 * 3. Total forward step progress of pawns on the board/finishing lane (`progressSteps`)
 * If the top players are tied across all criteria, declares an official Draw (`isDraw: true`).
 */
export function resolveMatchByTimeLimit(state: GameRoomState): {
  isDraw: boolean;
  winnerPlayerId: string | null;
  winnerName: string | null;
  breakdown: MatchTimeScoreBreakdown[];
} {
  const candidates = state.players.filter((p) => p.playerId !== 'guard-bot');
  const breakdown: MatchTimeScoreBreakdown[] = candidates.map((p) => {
    let goalsCount = 0;
    let progressSteps = 0;
    for (const c of p.assignedColors) {
      for (const pos of state.pawns[c] || []) {
        if (isPawnInGoal(c, pos, state)) {
          goalsCount += 1;
        }
        progressSteps += getPawnStepProgress(state, c, pos);
      }
    }
    const capturesCount = p.capturesCount || 0;
    const capturePoints = capturesCount * (state.rules.captureBonusSteps || 20);
    const totalScore = goalsCount * 100 + capturePoints;
    return {
      playerId: p.playerId,
      name: p.name,
      colors: p.assignedColors,
      goalsCount,
      capturesCount,
      capturePoints,
      progressSteps,
      totalScore,
    };
  });

  breakdown.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.goalsCount !== a.goalsCount) return b.goalsCount - a.goalsCount;
    if (b.capturePoints !== a.capturePoints) return b.capturePoints - a.capturePoints;
    return b.progressSteps - a.progressSteps;
  });

  state.matchTimeResultBreakdown = breakdown;
  state.status = 'FINISHED';
  state.diceRoll = null;
  state.pendingBonus = 0;

  if (breakdown.length === 0) {
    state.isDraw = true;
    state.winReason = 'time_expired_draw';
    state.winnerPlayerId = null;
    state.winnerName = 'تعادل (انتهاء الوقت)';
    state.winnerColors = [];
    return { isDraw: true, winnerPlayerId: null, winnerName: state.winnerName, breakdown };
  }

  const first = breakdown[0];
  const second = breakdown[1];
  const isTied =
    second !== undefined &&
    first.totalScore === second.totalScore &&
    first.goalsCount === second.goalsCount &&
    first.capturePoints === second.capturePoints &&
    first.progressSteps === second.progressSteps;

  if (isTied) {
    state.isDraw = true;
    state.winReason = 'time_expired_draw';
    state.winnerPlayerId = null;
    state.winnerName = 'تعادل (انتهاء وقت اللعب)';
    state.winnerColors = [];
    const drawMsgDarija = `سالا وقت الماتش! النتيجة تعادل عادل بين ${first.name} و ${second.name} (${first.totalScore} نقطة، ${first.progressSteps} خطوة).`;
    const drawMsgMSA = `انتهى وقت المباراة! النتيجة تعادل بين ${first.name} و ${second.name} (${first.totalScore} نقطة، ${first.progressSteps} خطوة تقدم).`;
    state.lastAnnouncementDarija = drawMsgDarija;
    state.lastAnnouncementMSA = drawMsgMSA;
    state.history.unshift({
      id: `${Date.now()}-draw`,
      timestamp: Date.now(),
      color: first.colors[0] || 'blue',
      playerName: 'الحكم',
      textDarija: drawMsgDarija,
      textMSA: drawMsgMSA,
      type: 'win',
    });
    return { isDraw: true, winnerPlayerId: null, winnerName: state.winnerName, breakdown };
  }

  state.isDraw = false;
  state.winReason = 'time_expired';
  state.winnerPlayerId = first.playerId;
  state.winnerName = first.name;
  state.winnerColors = first.colors;
  state.firstPlacePlayerId = first.playerId;
  if (second) {
    state.secondPlacePlayerId = second.playerId;
  }

  const winMsgDarija = `سالا وقت الماتش! الفائز هو ${first.name} بـ ${first.goalsCount} بيادق فـ الدار، +${first.capturePoints} نقط القتل، و ${first.progressSteps} خطوة تقدم!`;
  const winMsgMSA = `انتهى وقت المباراة! الفائز هو ${first.name} برصيد ${first.goalsCount} بيادق في النهاية، +${first.capturePoints} نقطة أسر، و ${first.progressSteps} خطوة تقدم!`;
  state.lastAnnouncementDarija = winMsgDarija;
  state.lastAnnouncementMSA = winMsgMSA;
  state.history.unshift({
    id: `${Date.now()}-time-win`,
    timestamp: Date.now(),
    color: first.colors[0] || 'blue',
    playerName: first.name,
    textDarija: winMsgDarija,
    textMSA: winMsgMSA,
    type: 'win',
  });

  return {
    isDraw: false,
    winnerPlayerId: first.playerId,
    winnerName: first.name,
    breakdown,
  };
}

