import assert from 'node:assert/strict';
import {
  COLOR_CONFIG,
  PLAYER_ORDER,
  ONE_VS_ONE_EXCLUSIVE_MATCH_TIMERS_SECONDS,
  PlayerColor,
  GameRoomState,
  createInitialGameState,
  getEffectiveColorConfig,
  isOneVsOneEightPawnMode,
  isMatchTimerAllowedForMode,
  areColorsTeammates,
  isColorEligibleForLongSix,
  isPawnInHomeLane,
  isHomeLaneEntryMove,
  traceMovePath,
  getValidMovesForCurrentState,
  executePawnMove,
} from '../src/shared/parchisiEngine.ts';

console.log('===================================================================');
console.log('🧪 RUNNING SHARED PAWN MOVEMENT RULES REGRESSION SUITE (1v1 & 4P)');
console.log('===================================================================');

function createTestModeState(
  roomCode: string,
  mode: 2 | 3 | 4,
  gameModeType: '1v1_classic' | '4p_ffa' | '2v2_team' | '3p_guard',
  activeColor: PlayerColor = 'blue'
): GameRoomState {
  const state = createInitialGameState(roomCode, 'p1', 's1', 'Host', mode, undefined, gameModeType);
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(activeColor);
  return state;
}

function setRoll(state: GameRoomState, dieValue: number) {
  state.diceRoll = dieValue;
  state.pendingBonus = 0;
}

// ============================================================================
// 1. LONG-SIX ELIGIBILITY ACROSS BOTH 1v1 AND 4-PLAYER MODES
// ============================================================================
console.log('\n--- 1. Verifying Long-Six (12-Step) Eligibility in 1v1 and 4-Player Modes ---');

for (const modeConfig of [
  { mode: 2 as const, gameModeType: '1v1_classic' as const, label: '1v1 Mode' },
  { mode: 4 as const, gameModeType: '4p_ffa' as const, label: '4-Player Mode' },
]) {
  for (const color of PLAYER_ORDER) {
    const state = createTestModeState(
      `TEST_L6_${modeConfig.gameModeType}_${color}`,
      modeConfig.mode,
      modeConfig.gameModeType,
      color
    );
    const cfg = getEffectiveColorConfig(state, color);

    // 0 pawns out (all in home nest -1) -> NOT eligible (6 steps)
    state.pawns[color] = [-1, -1, -1, -1];
    assert.equal(
      isColorEligibleForLongSix(state, color),
      false,
      `[${modeConfig.label} - ${color}] 0 pawns out must not qualify for 12-step long-six`
    );

    // 1, 2, 3 pawns out -> NOT eligible (6 steps)
    state.pawns[color] = [cfg.startCell, -1, -1, -1];
    assert.equal(
      isColorEligibleForLongSix(state, color),
      false,
      `[${modeConfig.label} - ${color}] 1 pawn out must move 6 steps`
    );

    state.pawns[color] = [cfg.startCell, cfg.startCell + 2, -1, -1];
    assert.equal(
      isColorEligibleForLongSix(state, color),
      false,
      `[${modeConfig.label} - ${color}] 2 pawns out must move 6 steps`
    );

    state.pawns[color] = [cfg.startCell, cfg.startCell + 2, cfg.startCell + 4, -1];
    assert.equal(
      isColorEligibleForLongSix(state, color),
      false,
      `[${modeConfig.label} - ${color}] 3 pawns out must move 6 steps`
    );

    // All 4 pawns on outer track -> ELIGIBLE (12 steps)
    state.pawns[color] = [10, 20, 30, 40];
    assert.equal(
      isColorEligibleForLongSix(state, color),
      true,
      `[${modeConfig.label} - ${color}] 4 pawns on outer track must qualify for 12-step long-six`
    );

    // 3 pawns on outer track + 1 pawn inside own home lane (not yet at homePitch) -> ELIGIBLE (12 steps)
    state.pawns[color] = [10, 20, 30, cfg.homeLaneStart + 2];
    assert.equal(
      isColorEligibleForLongSix(state, color),
      true,
      `[${modeConfig.label} - ${color}] 3 pawns on outer track + 1 in own home lane must qualify for 12-step long-six`
    );

    // 3 pawns on outer track + 1 pawn finished in goal (homePitch) -> NOT eligible (6 steps)
    state.pawns[color] = [10, 20, 30, cfg.homePitch];
    assert.equal(
      isColorEligibleForLongSix(state, color),
      false,
      `[${modeConfig.label} - ${color}] Once 1 pawn reaches final goal (${cfg.homePitch}), remaining 3 pawns must revert to 6 steps`
    );
  }
}
console.log('✓ Long-six eligibility is identical per color in 1v1 and 4-player modes.');

// ============================================================================
// 2. MANDATORY SIX-MOVE PRIORITY IN BOTH 1v1 AND 4-PLAYER MODES
// ============================================================================
console.log('\n--- 2. Verifying Mandatory Six-Move Priority in 1v1 and 4-Player Modes ---');

for (const modeConfig of [
  { mode: 2 as const, gameModeType: '1v1_classic' as const, label: '1v1 Mode' },
  { mode: 4 as const, gameModeType: '4p_ffa' as const, label: '4-Player Mode' },
]) {
  // 2A. Forced 12-step move when all 4 pawns of a color are outside and 12-step moves are legal
  {
    const state = createTestModeState(
      `TEST_MANDATORY_12_${modeConfig.gameModeType}`,
      modeConfig.mode,
      modeConfig.gameModeType,
      'blue'
    );
    state.pawns.blue = [1, 10, 20, 30];
    state.pawns.yellow = [-1, -1, -1, -1];
    state.pawns.red = [-1, -1, -1, -1];
    state.pawns.green = [-1, -1, -1, -1];
    setRoll(state, 6);

    const validMoves = getValidMovesForCurrentState(state).filter((m) => m.color === 'blue');
    assert.ok(validMoves.length > 0, `[${modeConfig.label}] Blue must have legal moves on roll of 6`);
    assert.ok(
      validMoves.every((m) => m.stepsUsed === 12),
      `[${modeConfig.label}] All standard outer-track moves must be mandatory 12-step moves when 4 pawns are out`
    );

    // Attempting a 6-step move (from 1 to 7) must be rejected
    const illegalShort = executePawnMove(state, 'blue', 0, 7);
    assert.equal(
      illegalShort.success,
      false,
      `[${modeConfig.label}] Attempting a 6-step move when 12-step moves are required must be rejected`
    );

    // Executing the mandatory 12-step move (from 1 to 13) must succeed
    const legalLong = executePawnMove(state, 'blue', 0, 13);
    assert.equal(
      legalLong.success,
      true,
      `[${modeConfig.label}] Executing mandatory 12-step move (1 -> 13) must succeed`
    );
  }

  // 2B. Fallback to 6-step moves when all 12-step paths are blocked by barriers, while 6-step path is open
  {
    const state = createTestModeState(
      `TEST_FALLBACK_6_${modeConfig.gameModeType}`,
      modeConfig.mode,
      modeConfig.gameModeType,
      'blue'
    );
    state.pawns.blue = [1, 205, 206, 207];
    state.pawns.red = [10, 10, -1, -1]; // Red barrier at 10 blocks 1 -> 13 but allows 1 -> 7
    state.pawns.yellow = [-1, -1, -1, -1];
    state.pawns.green = [-1, -1, -1, -1];
    setRoll(state, 6);

    const validMoves = getValidMovesForCurrentState(state).filter((m) => m.color === 'blue');
    assert.equal(validMoves.length, 1, `[${modeConfig.label}] Fallback 6-step move should be offered when 12-step is blocked`);
    assert.equal(validMoves[0].from, 1);
    assert.equal(validMoves[0].to, 7);
    assert.equal(validMoves[0].stepsUsed, 6);
  }

  // 2C. Mandatory safe-square blockade ("سيگيرو") opening on roll of 6
  {
    const state = createTestModeState(
      `TEST_BLOCKADE_6_${modeConfig.gameModeType}`,
      modeConfig.mode,
      modeConfig.gameModeType,
      'blue'
    );
    state.pawns.blue = [12, 12, 25, -1];
    state.pawns.yellow = [-1, -1, -1, -1];
    state.pawns.red = [-1, -1, -1, -1];
    state.pawns.green = [-1, -1, -1, -1];
    setRoll(state, 6);

    const validMoves = getValidMovesForCurrentState(state).filter((m) => m.color === 'blue');
    assert.ok(
      validMoves.every((m) => m.from === 12),
      `[${modeConfig.label}] Safe-square blockade at 12 must be prioritized for opening on a roll of 6`
    );
  }
}
console.log('✓ Mandatory six-move priority works identically in 1v1 and 4-player modes.');

// ============================================================================
// 3. HOME-LANE ENTRY PRIORITY IN BOTH 1v1 AND 4-PLAYER MODES
// ============================================================================
console.log('\n--- 3. Verifying Home-Lane Entry Priority in 1v1 and 4-Player Modes ---');

for (const modeConfig of [
  { mode: 2 as const, gameModeType: '1v1_classic' as const, label: '1v1 Mode' },
  { mode: 4 as const, gameModeType: '4p_ffa' as const, label: '4-Player Mode' },
]) {
  // 3A. On normal die roll (e.g. 4), pawn that can legally enter its own final home lane is prioritized first
  {
    const state = createTestModeState(
      `TEST_HOMELANE_PRIO_${modeConfig.gameModeType}`,
      modeConfig.mode,
      modeConfig.gameModeType,
      'blue'
    );
    // Blue entryCell is 68, homeLaneStart is 201.
    // Pawn 0 at 10 (10 -> 14 on outer track), Pawn 1 at 66 (66 -> 67 -> 68 -> 201 -> 202 enters Blue home lane!)
    state.pawns.blue = [10, 66, -1, -1];
    state.pawns.yellow = [-1, -1, -1, -1];
    state.pawns.red = [-1, -1, -1, -1];
    state.pawns.green = [-1, -1, -1, -1];
    setRoll(state, 4);

    const moves = getValidMovesForCurrentState(state).filter((m) => m.color === 'blue');
    assert.ok(moves.length >= 2, `[${modeConfig.label}] Blue should have both outer-track and home-lane entry moves`);
    assert.equal(
      moves[0].pawnIndex,
      1,
      `[${modeConfig.label}] Pawn 1 entering its own final home lane (66 -> 202) must be prioritized first`
    );
    assert.equal(moves[0].to, 202);
    assert.equal(
      isHomeLaneEntryMove(state, 'blue', moves[0].from, moves[0].to),
      true,
      `[${modeConfig.label}] Move 66 -> 202 must be recognized as a home-lane entry move`
    );
  }

  // 3B. On a roll of 6 with all 4 pawns out, a pawn at entryCell (68 for Blue) where 12 steps overshoots 208
  //     can legally enter its own final home lane with 6 steps (68 -> 206) and is prioritized first!
  {
    const state = createTestModeState(
      `TEST_HOMELANE_SIX_${modeConfig.gameModeType}`,
      modeConfig.mode,
      modeConfig.gameModeType,
      'blue'
    );
    // All 4 Blue pawns are out: Pawn 0 at 10, Pawn 1 at 20, Pawn 2 at 30, Pawn 3 at 68 (entryCell).
    // For Pawn 3 at 68: 12 steps would overshoot 208 (null), while 6 steps enters Blue's home lane at 206!
    state.pawns.blue = [10, 20, 30, 68];
    state.pawns.yellow = [-1, -1, -1, -1];
    state.pawns.red = [-1, -1, -1, -1];
    state.pawns.green = [-1, -1, -1, -1];
    setRoll(state, 6);

    const moves = getValidMovesForCurrentState(state).filter((m) => m.color === 'blue');
    const homeLaneMove = moves.find((m) => m.pawnIndex === 3 && m.to === 206);
    assert.ok(
      homeLaneMove,
      `[${modeConfig.label}] Pawn 3 at entryCell 68 must be allowed to enter its own final home lane (206) on a roll of 6 even when 4 pawns are out`
    );
    assert.equal(
      moves[0].pawnIndex,
      3,
      `[${modeConfig.label}] Home-lane entry move (68 -> 206) must have priority at the front of legal moves`
    );
    assert.equal(moves[0].to, 206);

    const execRes = executePawnMove(state, 'blue', 3, 206);
    assert.equal(
      execRes.success,
      true,
      `[${modeConfig.label}] Executing the prioritized home-lane entry move (68 -> 206) must succeed`
    );
  }
}
console.log('✓ Home-lane entry priority works identically in 1v1 and 4-player modes.');

// ============================================================================
// 4. COLOR-SPECIFIC ROUTES & FINISHING LANES (NO CROSS-COLOR LANE ENTRY)
// ============================================================================
console.log('\n--- 4. Verifying Independent Color Routes & Finishing Lanes ---');

// 4A. In 4-Player Mode (4p_ffa), each of the 4 colors uses its own distinct startCell, entryCell, and home lane
{
  const state4P = createTestModeState('TEST_4P_ROUTES', 4, '4p_ffa', 'blue');

  assert.equal(isOneVsOneEightPawnMode(state4P), false, '4-player mode must NOT activate 1v1 8-pawn team mapping');

  // Verify no colors are teammates in 4p_ffa
  assert.equal(areColorsTeammates(state4P, 'blue', 'yellow'), false, 'Blue and Yellow must NOT be teammates in 4-player mode');
  assert.equal(areColorsTeammates(state4P, 'red', 'green'), false, 'Red and Green must NOT be teammates in 4-player mode');
  assert.equal(areColorsTeammates(state4P, 'blue', 'red'), false, 'Blue and Red must NOT be teammates in 4-player mode');

  // Verify each color's effective config in 4p_ffa matches COLOR_CONFIG[color]
  for (const color of PLAYER_ORDER) {
    const eff = getEffectiveColorConfig(state4P, color);
    const base = COLOR_CONFIG[color];
    assert.equal(eff.startCell, base.startCell, `[4P - ${color}] startCell must be ${base.startCell}`);
    assert.equal(eff.entryCell, base.entryCell, `[4P - ${color}] entryCell must be ${base.entryCell}`);
    assert.equal(eff.homeLaneStart, base.homeLaneStart, `[4P - ${color}] homeLaneStart must be ${base.homeLaneStart}`);
    assert.equal(eff.homePitch, base.homePitch, `[4P - ${color}] homePitch must be ${base.homePitch}`);

    // Verify pawn at its own entryCell + 1 step enters its own homeLaneStart
    state4P.pawns[color] = [base.entryCell, -1, -1, -1];
    const ownEntryTrace = traceMovePath(state4P, color, 0, 1);
    assert.equal(
      ownEntryTrace?.destination,
      base.homeLaneStart,
      `[4P - ${color}] Moving 1 step from own entryCell (${base.entryCell}) must enter own homeLaneStart (${base.homeLaneStart})`
    );

    // Verify pawn at every OTHER color's entryCell + 1 step stays on the outer track (1..68) and NEVER enters another color's finishing lane
    for (const otherColor of PLAYER_ORDER) {
      if (otherColor === color) continue;
      const otherEntry = COLOR_CONFIG[otherColor].entryCell;
      state4P.pawns[color] = [otherEntry, -1, -1, -1];
      const crossTrace = traceMovePath(state4P, color, 0, 1);
      assert.ok(crossTrace !== null, `[4P - ${color}] Moving across ${otherColor}'s entryCell (${otherEntry}) must be valid on outer track`);
      assert.ok(
        crossTrace!.destination >= 1 && crossTrace!.destination <= 68,
        `[4P - ${color}] Pawn at ${otherColor}'s entryCell (${otherEntry}) must stay on outer track (got ${crossTrace!.destination}), never entering ${otherColor}'s finishing lane`
      );
      assert.equal(
        isPawnInHomeLane(otherColor, crossTrace!.destination, state4P),
        false,
        `[4P - ${color}] Pawn must never enter ${otherColor}'s home lane`
      );
    }
    state4P.pawns[color] = [-1, -1, -1, -1];
  }

  // Verify in 4p_ffa that Blue CAN capture Yellow on an unsafe square (since they are opponents in 4p_ffa)
  state4P.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  state4P.pawns.blue = [10, -1, -1, -1];
  state4P.pawns.yellow = [14, -1, -1, -1]; // 14 is not a safe square
  state4P.pawns.red = [-1, -1, -1, -1];
  state4P.pawns.green = [-1, -1, -1, -1];
  setRoll(state4P, 4);
  const captureRes4P = executePawnMove(state4P, 'blue', 0, 14);
  assert.equal(captureRes4P.success, true, '[4P] Blue must be able to move onto Yellow on unsafe square 14');
  assert.equal(captureRes4P.captured, true, '[4P] Blue must capture Yellow in 4-player mode (not teammates)');
  assert.equal(state4P.pawns.yellow[0], -1, '[4P] Captured Yellow pawn must return to home base (-1)');
  assert.equal(state4P.pendingBonus, 20, '[4P] Capturing opponent in 4-player mode must award +20 bonus steps');
}

// 4B. In 1v1 Mode (1v1_classic), Team 1 (Blue + Yellow) uses Blue route (start 5, entry 68, lane 201..208)
//     and Team 2 (Green + Red) uses Green route (start 39, entry 34, lane 401..408), with no friendly fire
{
  const state1v1 = createTestModeState('TEST_1V1_ROUTES', 2, '1v1_classic', 'blue');

  assert.equal(isOneVsOneEightPawnMode(state1v1), true, '1v1 mode must activate 1v1 8-pawn team mode');
  assert.equal(areColorsTeammates(state1v1, 'blue', 'yellow'), true, 'Blue and Yellow are teammates in 1v1 mode');
  assert.equal(areColorsTeammates(state1v1, 'red', 'green'), true, 'Red and Green are teammates in 1v1 mode');
  assert.equal(areColorsTeammates(state1v1, 'blue', 'red'), false, 'Blue and Red are opponents in 1v1 mode');

  // Team 1 pawns (Blue & Yellow) never enter Red/Green finishing lanes (301..308, 401..408) or Yellow's 4P lane (101..108)
  for (const team1Color of ['blue', 'yellow'] as PlayerColor[]) {
    state1v1.pawns[team1Color] = [34, -1, -1, -1];
    const passGreenEntry = traceMovePath(state1v1, team1Color, 0, 1);
    assert.equal(passGreenEntry?.destination, 35, `[1v1 - ${team1Color}] Must pass Green entry 34 onto outer square 35`);
    state1v1.pawns[team1Color] = [68, -1, -1, -1];
    const enterBlueLane = traceMovePath(state1v1, team1Color, 0, 1);
    assert.equal(enterBlueLane?.destination, 201, `[1v1 - ${team1Color}] Must enter Team 1 finishing lane 201 from 68`);
    state1v1.pawns[team1Color] = [-1, -1, -1, -1];
  }

  // Team 2 pawns (Green & Red) never enter Blue/Yellow finishing lanes (201..208, 101..108) or Red's 4P lane (301..308)
  for (const team2Color of ['red', 'green'] as PlayerColor[]) {
    state1v1.pawns[team2Color] = [68, -1, -1, -1];
    const passBlueEntry = traceMovePath(state1v1, team2Color, 0, 1);
    assert.equal(passBlueEntry?.destination, 1, `[1v1 - ${team2Color}] Must pass Blue entry 68 onto outer square 1`);
    state1v1.pawns[team2Color] = [34, -1, -1, -1];
    const enterGreenLane = traceMovePath(state1v1, team2Color, 0, 1);
    assert.equal(enterGreenLane?.destination, 401, `[1v1 - ${team2Color}] Must enter Team 2 finishing lane 401 from 34`);
    state1v1.pawns[team2Color] = [-1, -1, -1, -1];
  }
}
console.log('✓ Color routes, finishing lanes, and team boundaries are strictly preserved in 1v1 and 4-player modes.');

// ============================================================================
// 5. MATCH TIMEOUT DISABLED GLOBALLY (NO CLOCK-BASED MATCH TERMINATION)
// ============================================================================
console.log('\n--- 5. Verifying Match Timeout Disabled Across All Modes ---');

{
  const state1v1 = createTestModeState('TEST_TIMER_1V1', 2, '1v1_classic');
  const state4P = createTestModeState('TEST_TIMER_4P', 4, '4p_ffa');
  const state2v2 = createTestModeState('TEST_TIMER_2V2', 4, '2v2_team');
  const state3P = createTestModeState('TEST_TIMER_3P', 3, '3p_guard');

  // Match timeout is disabled globally: all modes default to null matchDurationSeconds
  assert.equal(state1v1.matchDurationSeconds, null, '1v1 mode defaults to null matchDurationSeconds (no timeout)');
  assert.equal(state4P.matchDurationSeconds, null, '4-player mode defaults to null matchDurationSeconds');
  assert.equal(state2v2.matchDurationSeconds, null, '2v2 mode defaults to null matchDurationSeconds');
  assert.equal(state3P.matchDurationSeconds, null, '3p mode defaults to null matchDurationSeconds');

  // Verify null/0 (no time limit) is allowed while positive countdown timers are rejected across all modes
  for (const state of [state1v1, state4P, state2v2, state3P]) {
    assert.equal(isMatchTimerAllowedForMode(state, null), true, 'Null (unlimited) match timer must be allowed');
    assert.equal(isMatchTimerAllowedForMode(state, 0), true, '0 (unlimited) match timer must be allowed');
  }
  for (const sec of ONE_VS_ONE_EXCLUSIVE_MATCH_TIMERS_SECONDS) {
    assert.equal(isMatchTimerAllowedForMode(state1v1, sec), false, `${sec}s countdown timer disabled in 1v1 mode`);
    assert.equal(isMatchTimerAllowedForMode(state4P, sec), false, `${sec}s countdown timer rejected in 4-player mode`);
    assert.equal(isMatchTimerAllowedForMode(state2v2, sec), false, `${sec}s countdown timer rejected in 2v2 mode`);
    assert.equal(isMatchTimerAllowedForMode(state3P, sec), false, `${sec}s countdown timer rejected in 3-player mode`);
  }
}
console.log('✓ Match timeout is cleanly disabled across all 4 modes.');

console.log('\n===================================================================');
console.log('✅ ALL SHARED PAWN MOVEMENT RULES REGRESSION TESTS PASSED!');
console.log('===================================================================');
