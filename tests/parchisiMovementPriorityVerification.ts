import assert from 'node:assert/strict';

import {
  COLOR_CONFIG,
  DEFAULT_MOROCCAN_RULES,
  GameModeType,
  GameRoomState,
  PLAYER_ORDER,
  PlayerColor,
  SAFE_SQUARES,
  createInitialGameState,
  doesCaptureColorEarnExtraTurn,
  executeDiceRoll,
  executePawnMove,
  getCurrentActiveColor,
  getValidMovesForCurrentState,
} from '../src/shared/parchisiEngine.ts';

function setupPlayingState(
  roomCode: string,
  mode: 2 | 3 | 4,
  gameModeType: GameRoomState['gameModeType'],
  activeColor: keyof typeof COLOR_CONFIG
): GameRoomState {
  const state = createInitialGameState(
    roomCode,
    'p1',
    's1',
    'Player1',
    mode,
    { ...DEFAULT_MOROCCAN_RULES },
    gameModeType
  );
  if (mode === 4 && gameModeType === '4p_ffa') {
    state.players.push(
      {
        playerId: 'p2',
        socketId: 's2',
        name: 'Bot2',
        assignedColors: ['green'],
        connected: true,
        isHost: false,
        isBot: true,
        capturesCount: 0,
      },
      {
        playerId: 'p3',
        socketId: 's3',
        name: 'Bot3',
        assignedColors: ['red'],
        connected: true,
        isHost: false,
        isBot: true,
        capturesCount: 0,
      },
      {
        playerId: 'p4',
        socketId: 's4',
        name: 'Bot4',
        assignedColors: ['blue'],
        connected: true,
        isHost: false,
        isBot: true,
        capturesCount: 0,
      }
    );
  } else if (gameModeType === '2v2_team') {
    state.players.push(
      {
        playerId: 'p2',
        socketId: 's2',
        name: 'Player2',
        assignedColors: ['green'],
        connected: true,
        isHost: false,
        capturesCount: 0,
      },
      {
        playerId: 'p3',
        socketId: 's3',
        name: 'Player3',
        assignedColors: ['red'],
        connected: true,
        isHost: false,
        capturesCount: 0,
      },
      {
        playerId: 'p4',
        socketId: 's4',
        name: 'Player4',
        assignedColors: ['blue'],
        connected: true,
        isHost: false,
        capturesCount: 0,
      }
    );
  } else if (gameModeType === '1v1_classic') {
    state.players.push({
      playerId: 'p2',
      socketId: 's2',
      name: 'Player2',
      assignedColors: ['green', 'red'],
      connected: true,
      isHost: false,
      isBot: true,
      capturesCount: 0,
    });
  } else if (gameModeType === '3p_guard') {
    state.players.push(
      {
        playerId: 'p2',
        socketId: 's2',
        name: 'Player2',
        assignedColors: ['green'],
        connected: true,
        isHost: false,
        capturesCount: 0,
      },
      {
        playerId: 'p3',
        socketId: 's3',
        name: 'Player3',
        assignedColors: ['red'],
        connected: true,
        isHost: false,
        capturesCount: 0,
      }
    );
  }

  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(activeColor);
  for (const c of PLAYER_ORDER) {
    state.hasReleasedPawnAtLeastOnce[c] = true;
    state.openingFiveUsed[c] = true;
    state.hasUsedOpeningFive[c] = true;
  }
  return state;
}

async function run() {
  console.log('🧪 Running Parchisi Chamali Movement, Capture & Selection Priority Verification...');

  // =========================================================================
  // CASE 1: 10-Step Home Bonus With Possible Capture -> Capture Strictly Mandatory
  // =========================================================================
  console.log('\n[Case 1] 10-step home goal bonus with possible capture forces capture across modes');
  for (const modeCfg of [
    { label: '4p_ffa', mode: 4 as const, modeType: '4p_ffa' as const, active: 'yellow' as const, opp: 'red' as const },
    { label: '2v2_team', mode: 4 as const, modeType: '2v2_team' as const, active: 'yellow' as const, opp: 'green' as const },
    { label: '3p_guard', mode: 3 as const, modeType: '3p_guard' as const, active: 'yellow' as const, opp: 'red' as const },
  ]) {
    const state = setupPlayingState(`GOAL10_CAPT_${modeCfg.label}`, modeCfg.mode, modeCfg.modeType, modeCfg.active);
    // Yellow pawn 0 at 104 (4 steps to 108 goal), pawn 1 at 20 (10 steps to 30 captures opp[0]), pawn 2 at 40 (ordinary)
    state.pawns.yellow = [104, 20, 40, -1];
    state.pawns[modeCfg.opp] = [30, -1, -1, -1];
    assert.equal(SAFE_SQUARES.includes(30), false, '30 is an ordinary non-safe square');

    executeDiceRoll(state, 4);
    const goalRes = executePawnMove(state, 'yellow', 0, 108);
    assert.equal(goalRes.success, true, `[${modeCfg.label}] Pawn reaches goal`);
    assert.equal(goalRes.bonusGranted, 10, `[${modeCfg.label}] 10-step home bonus granted`);
    assert.equal(state.pendingBonus, 10, `[${modeCfg.label}] pendingBonus is 10`);

    const bonusMoves = getValidMovesForCurrentState(state);
    assert.equal(bonusMoves.length, 1, `[${modeCfg.label}] Only capturing 10-step move allowed`);
    assert.equal(bonusMoves[0].pawnIndex, 1, `[${modeCfg.label}] Capturing pawn 1 is selected`);
    assert.equal(bonusMoves[0].to, 30, `[${modeCfg.label}] Target is capture square 30`);
    assert.equal(bonusMoves[0].isCaptureMove, true);

    // Attempt ordinary non-capturing 10-step move with pawn 2 (40 -> 50) -> MUST be rejected
    const rejectOrdinary = executePawnMove(state, 'yellow', 2, 50);
    assert.equal(rejectOrdinary.success, false, `[${modeCfg.label}] Non-capturing 10-step move rejected`);
    assert.equal(state.pawns.yellow[2], 40, `[${modeCfg.label}] Non-capturing pawn stays at 40`);
    assert.equal(state.pendingBonus, 10, `[${modeCfg.label}] Bonus remains active until capture executed`);
    assert.equal(getCurrentActiveColor(state), 'yellow', `[${modeCfg.label}] Turn stays on Yellow`);

    // Execute mandatory 10-step capture with pawn 1 -> succeeds & chains +20 capture bonus
    const execCapt = executePawnMove(state, 'yellow', 1, 30);
    assert.equal(execCapt.success, true, `[${modeCfg.label}] Mandatory 10-step capture succeeds`);
    assert.equal(execCapt.captured, true);
    assert.equal(state.pawns[modeCfg.opp][0], -1, `[${modeCfg.label}] Opponent pawn returned to base`);
  }
  console.log('✅ Case 1 passed.');

  // =========================================================================
  // CASE 2: 10-Step Home Bonus Without Possible Capture -> Free Movement Preserved
  // =========================================================================
  console.log('\n[Case 2] 10-step home goal bonus without possible capture preserves free pawn selection');
  {
    const state = setupPlayingState('GOAL10_FREE', 4, '4p_ffa', 'yellow');
    // Pawn 0 enters goal 108; Pawn 1 at safe square 22, Pawn 2 at ordinary 40, Pawn 3 at ordinary 55 (no opponents reachable)
    state.pawns.yellow = [104, 22, 40, 55];
    state.pawns.red = [10, -1, -1, -1]; // Not reachable in 10 steps

    executeDiceRoll(state, 4);
    const goalRes = executePawnMove(state, 'yellow', 0, 108);
    assert.equal(goalRes.success, true);
    assert.equal(state.pendingBonus, 10);

    const bonusMoves = getValidMovesForCurrentState(state);
    assert.equal(bonusMoves.length, 3, 'All 3 remaining pawns on track can freely use the 10 steps');
    assert.deepEqual(
      bonusMoves.map((m) => m.pawnIndex).sort(),
      [1, 2, 3],
      'All eligible pawns [1, 2, 3] are freely selectable'
    );
    assert.ok(bonusMoves.every((m) => !m.isCaptureMove && m.stepsUsed === 10));

    // Player chooses pawn 2 (ordinary square 40 -> 50) instead of safe-square pawn 1
    const moveRes = executePawnMove(state, 'yellow', 2, 50);
    assert.equal(moveRes.success, true, 'Player freely used 10 steps on pawn 2');
    assert.equal(state.pawns.yellow[2], 50);
  }
  console.log('✅ Case 2 passed.');

  // =========================================================================
  // CASE 3: Multiple Possible Captures -> Free Choice Among All Capturing Pawns
  // =========================================================================
  console.log('\n[Case 3] Multiple valid captures remain freely selectable (normal, 6/12, and 10-step bonus)');
  {
    // 3A. Normal dice roll (roll 4): Two yellow pawns can capture different opponents
    const sNormal = setupPlayingState('MULTI_CAPT_NORM', 4, '4p_ffa', 'yellow');
    sNormal.pawns.yellow = [20, 40, 60, -1]; // pawn 2 at 60 cannot capture
    sNormal.pawns.red = [24, -1, -1, -1]; // yellow[0] + 4 = 24
    sNormal.pawns.green = [44, -1, -1, -1]; // yellow[1] + 4 = 44
    executeDiceRoll(sNormal, 4);
    const normMoves = getValidMovesForCurrentState(sNormal);
    assert.equal(normMoves.length, 2, 'Both capturing pawns offered');
    assert.deepEqual(normMoves.map((m) => m.pawnIndex).sort(), [0, 1], 'Pawn 0 and Pawn 1 both selectable');
    assert.equal(executePawnMove(sNormal, 'yellow', 2, 64).success, false, 'Non-capturing pawn 2 blocked');
    assert.equal(executePawnMove(sNormal, 'yellow', 1, 44).success, true, 'Player freely chose Pawn 1 capture');

    // 3B. 6/12 roll (4 pawns out): Two pawns have 12-step captures -> both selectable, non-capturers blocked
    const sLong = setupPlayingState('MULTI_CAPT_12', 4, '4p_ffa', 'yellow');
    sLong.pawns.yellow = [24, 38, 10, 60];
    sLong.pawns.red = [36, 50, -1, -1]; // 24+12=36 (capt), 38+12=50 (capt)
    executeDiceRoll(sLong, 6);
    const longMoves = getValidMovesForCurrentState(sLong);
    assert.equal(longMoves.length, 2, 'Both 12-step capturing pawns offered');
    assert.deepEqual(longMoves.map((m) => m.pawnIndex).sort(), [0, 1]);
    assert.ok(longMoves.every((m) => m.stepsUsed === 12 && m.isCaptureMove));
    assert.equal(executePawnMove(sLong, 'yellow', 2, 22).success, false, 'Non-capturing 12-step pawn rejected');
    assert.equal(executePawnMove(sLong, 'yellow', 0, 36).success, true, 'Player freely picked Pawn 0 12-step capture');

    // 3C. 10-step home bonus: Two pawns can capture with +10 -> both offered, non-capturer rejected
    const sBonus = setupPlayingState('MULTI_CAPT_10', 4, '4p_ffa', 'yellow');
    sBonus.pawns.yellow = [104, 20, 38, 55];
    sBonus.pawns.red = [30, 48, -1, -1]; // 20+10=30, 38+10=48
    executeDiceRoll(sBonus, 4);
    executePawnMove(sBonus, 'yellow', 0, 108);
    assert.equal(sBonus.pendingBonus, 10);
    const bonusCapts = getValidMovesForCurrentState(sBonus);
    assert.equal(bonusCapts.length, 2, 'Both 10-step capturing pawns selectable');
    assert.deepEqual(bonusCapts.map((m) => m.pawnIndex).sort(), [1, 2]);
    assert.equal(executePawnMove(sBonus, 'yellow', 3, 65).success, false, 'Non-capturing pawn rejected on +10 bonus');
    assert.equal(executePawnMove(sBonus, 'yellow', 2, 48).success, true, 'Player freely picked Pawn 2 +10 capture');
  }
  console.log('✅ Case 3 passed.');

  // =========================================================================
  // CASE 4 & CASE 5: Free Selection (No Barriers) vs Mandatory Barrier Opening (Priority 2) on Roll 6
  // =========================================================================
  console.log('\n[Cases 4 & 5] Roll 6: Free selection with no barriers; Priority 2 forces opening same-color & mixed barriers');
  {
    // 4A. Unstacked pawns on safe & ordinary squares (NO barrier) -> all 4 pawns freely selectable (12 steps)
    const sFreeNoBarrier = setupPlayingState('FREE_NO_BARRIER_12', 4, '4p_ffa', 'yellow');
    sFreeNoBarrier.pawns.yellow = [22, 34, 40, 50]; // No stacked pair!

    executeDiceRoll(sFreeNoBarrier, 6);
    const moves12 = getValidMovesForCurrentState(sFreeNoBarrier);
    assert.equal(moves12.length, 4, 'All 4 unstacked pawns are selectable on 12-step roll');
    assert.deepEqual(
      moves12.map((m) => m.pawnIndex).sort(),
      [0, 1, 2, 3]
    );
    assert.ok(moves12.every((m) => m.stepsUsed === 12));
    const pickOrdinary = executePawnMove(sFreeNoBarrier, 'yellow', 2, 52);
    assert.equal(pickOrdinary.success, true, 'Ordinary pawn move succeeds when no barrier exists');

    // 4B. Stacked pair on safe square 22 + ordinary pawns at 40 & 50 -> Priority 2 forces opening barrier [0, 1]!
    const sStack = setupPlayingState('MANDATORY_BARRIER_12', 4, '4p_ffa', 'yellow');
    sStack.pawns.yellow = [22, 22, 40, 50];
    executeDiceRoll(sStack, 6);
    const barrierMoves = getValidMovesForCurrentState(sStack);
    assert.equal(barrierMoves.length, 2, 'Only the 2 barrier pawns at 22 are selectable under Priority 2');
    assert.deepEqual(barrierMoves.map((m) => m.pawnIndex).sort(), [0, 1]);
    assert.ok(barrierMoves.every((m) => m.breaksBlock && m.stepsUsed === 12));
    assert.equal(executePawnMove(sStack, 'yellow', 2, 52).success, false, 'Ordinary pawn rejected while barrier exists');
    assert.equal(executePawnMove(sStack, 'yellow', 0, 34).success, true, 'Opening barrier succeeds cleanly');

    // 4C. Mixed safe-square blockade (yellow + green on safe square 29) -> Priority 2 forces opening blockade
    const sMixed = setupPlayingState('MANDATORY_MIXED_SAFE_6', 4, '4p_ffa', 'yellow');
    sMixed.pawns.yellow = [29, 40, -1, -1]; // Only 2 pawns out (short 6)
    sMixed.pawns.green = [29, -1, -1, -1]; // Mixed pair on safe square 29

    executeDiceRoll(sMixed, 6);
    const moves6 = getValidMovesForCurrentState(sMixed);
    assert.equal(moves6.length, 1, 'Mixed safe-square blockade pawn 0 forced under Priority 2');
    assert.equal(moves6[0].pawnIndex, 0);
    assert.equal(moves6[0].breaksBlock, true);
    assert.equal(executePawnMove(sMixed, 'yellow', 1, 46).success, false, 'Unrelated ordinary pawn 1 rejected while mixed blockade exists');
    assert.equal(executePawnMove(sMixed, 'yellow', 0, 35).success, true, 'Opening mixed safe-square blockade succeeds');
  }
  console.log('✅ Cases 4 & 5 passed.');

  // =========================================================================
  // CASE 6: Two-Color Player (1v1_classic) — Cross-Color 10-Step Bonus Capture & Free 6/12 Selection
  // =========================================================================
  console.log('\n[Case 6] 1v1_classic two-color player handles cross-color 10-step capture and free 6/12 selection');
  {
    // 6A. Cross-color mandatory capture using +10 home goal bonus:
    // Blue pawn enters goal 208 -> Yellow pawn (same player!) has 10-step capture -> MUST capture!
    const s1v1Goal = setupPlayingState('1V1_GOAL10_CAPT', 2, '1v1_classic', 'blue');
    // In 1v1_classic, blue and yellow both use BLUE route: entryCell=68, homeLane=201..207, goal=208
    s1v1Goal.pawns.blue = [204, 15, -1, -1]; // blue[0] 4 steps to 208; blue[1] at 15 -> 25 (empty)
    s1v1Goal.pawns.yellow = [30, -1, -1, -1]; // yellow[0] at 30 -> 40 (captures green[0] at 40!)
    s1v1Goal.pawns.green = [40, -1, -1, -1];
    assert.equal(SAFE_SQUARES.includes(40), false);

    executeDiceRoll(s1v1Goal, 4);
    const gRes = executePawnMove(s1v1Goal, 'blue', 0, 208);
    assert.equal(gRes.success, true, '1v1_classic blue[0] enters goal 208');
    assert.equal(s1v1Goal.pendingBonus, 10);

    const movesAfterGoal = getValidMovesForCurrentState(s1v1Goal);
    assert.equal(movesAfterGoal.length, 1, 'Only cross-color capturing move (yellow[0] -> 40) is legal');
    assert.equal(movesAfterGoal[0].color, 'yellow');
    assert.equal(movesAfterGoal[0].pawnIndex, 0);
    assert.equal(movesAfterGoal[0].to, 40);
    assert.equal(movesAfterGoal[0].isCaptureMove, true);

    // Trying to use +10 bonus on ordinary blue[1] (15 -> 25) MUST be rejected
    assert.equal(
      executePawnMove(s1v1Goal, 'blue', 1, 25).success,
      false,
      'Non-capturing blue[1] rejected when yellow[0] has 10-step capture'
    );
    // Executing yellow[0] capture succeeds
    const cRes = executePawnMove(s1v1Goal, 'yellow', 0, 40);
    assert.equal(cRes.success, true);
    assert.equal(cRes.captured, true);
    assert.equal(s1v1Goal.pawns.green[0], -1);

    // 6B. Cross-color free selection on 6 and 12 when NO barriers exist:
    // (i) 3 Blue out + 2 Yellow out (both use 6 steps, all on distinct squares) -> ALL 5 pawns freely selectable!
    const s1v1Free6 = setupPlayingState('1V1_FREE_6', 2, '1v1_classic', 'blue');
    s1v1Free6.pawns.blue = [5, 12, 18, -1]; // 3 out -> 6 steps
    s1v1Free6.pawns.yellow = [10, 42, -1, -1]; // 2 out -> 6 steps

    executeDiceRoll(s1v1Free6, 6);
    const sixMoves1v1 = getValidMovesForCurrentState(s1v1Free6);
    assert.equal(sixMoves1v1.filter((m) => m.color === 'blue').length, 3, 'All 3 blue pawns selectable on 6');
    assert.equal(sixMoves1v1.filter((m) => m.color === 'yellow').length, 2, 'All 2 yellow pawns selectable on 6');
    assert.ok(sixMoves1v1.every((m) => m.stepsUsed === 6));
    assert.equal(executePawnMove(s1v1Free6, 'yellow', 1, 48).success, true, 'Player freely chose yellow[1] on 6');

    // (ii) 4 Blue out + 4 Yellow out (both qualify for 12 steps, no barriers) -> ALL 8 pawns freely selectable!
    const s1v1Free12 = setupPlayingState('1V1_FREE_12', 2, '1v1_classic', 'blue');
    s1v1Free12.pawns.blue = [5, 12, 18, 25]; // 4 out -> 12 steps
    s1v1Free12.pawns.yellow = [10, 29, 42, 52]; // 4 out -> 12 steps

    executeDiceRoll(s1v1Free12, 6);
    const twelveMoves1v1 = getValidMovesForCurrentState(s1v1Free12);
    assert.equal(twelveMoves1v1.filter((m) => m.color === 'blue').length, 4, 'All 4 blue pawns (12 steps) selectable');
    assert.equal(twelveMoves1v1.filter((m) => m.color === 'yellow').length, 4, 'All 4 yellow pawns (12 steps) selectable');
    assert.ok(twelveMoves1v1.every((m) => m.stepsUsed === 12));
    assert.equal(executePawnMove(s1v1Free12, 'yellow', 2, 54).success, true, 'Player freely chose ordinary yellow[2] 12-step move');
  }
  console.log('✅ Case 6 passed.');

  // =========================================================================
  // CASE 7: Blocked 12-Step Paths Excluded/Rejected While Valid Alternatives Work
  // =========================================================================
  console.log('\n[Case 7] Blocked 12-step paths excluded/rejected while valid 12-step and fallback 6-step moves remain selectable');
  {
    // 7A. 1 pawn's 12-step path is blocked by an opponent pair; other 3 pawns have clear 12-step paths
    const sPartialBlock = setupPlayingState('BLOCKED_12_PARTIAL', 4, '4p_ffa', 'yellow');
    sPartialBlock.pawns.yellow = [25, 42, 48, 54]; // yellow[0] at 25 -> 12 steps crosses blockade at 34
    sPartialBlock.pawns.red = [34, 34, -1, -1]; // Blockade at 34 blocks yellow[0] from moving 12 (or 10+)
    executeDiceRoll(sPartialBlock, 6);
    const partialMoves = getValidMovesForCurrentState(sPartialBlock);
    assert.equal(
      partialMoves.some((m) => m.pawnIndex === 0),
      false,
      'Blocked pawn 0 excluded from valid moves'
    );
    assert.deepEqual(
      partialMoves.map((m) => m.pawnIndex).sort(),
      [1, 2, 3],
      'Unblocked 12-step pawns [1, 2, 3] remain freely selectable'
    );
    assert.equal(executePawnMove(sPartialBlock, 'yellow', 0, 37).success, false, 'Blocked 12-step move rejected');
    assert.equal(executePawnMove(sPartialBlock, 'yellow', 0, 31).success, false, '6-step rejected while valid 12-step exists on other pawns');
    assert.equal(executePawnMove(sPartialBlock, 'yellow', 1, 54).success, true, 'Valid 12-step pawn 1 succeeds');

    // 7B. ALL 12-step paths blocked -> valid 6-step fallback moves selectable (including safe/ordinary choice)
    const sAllBlocked = setupPlayingState('BLOCKED_12_ALL', 4, '4p_ffa', 'yellow');
    sAllBlocked.pawns.yellow = [23, 25, 27, 30]; // Blockade at 34 blocks all 4 pawns' 12-step paths (35, 37, 39, 42)
    sAllBlocked.pawns.red = [34, 34, -1, -1]; // Pawns 0,1,2 have clear 6-step moves (29, 31, 33); pawn 3 (30->36) is blocked
    executeDiceRoll(sAllBlocked, 6);
    const fallbackMoves = getValidMovesForCurrentState(sAllBlocked);
    assert.equal(fallbackMoves.length, 3, 'Fallback 6-step moves offered for unblocked 6-step pawns 0, 1, 2');
    assert.ok(fallbackMoves.every((m) => m.stepsUsed === 6));
    assert.equal(executePawnMove(sAllBlocked, 'yellow', 1, 31).success, true, 'Fallback 6-step move succeeds');
  }
  console.log('✅ Case 7 passed.');

  // =========================================================================
  // CASE 8: Mandatory Capture Overrides Free Pawn Selection (Normal, 6/12, Short-vs-Long 6, Bot)
  // =========================================================================
  console.log('\n[Case 8] Mandatory capture priority overrides free selection & bots obey identically');
  {
    // 8A. Roll 6 (NO barrier): free 12-step moves exist alongside a mandatory 12-step capture on pawn 3 (Priority 3)
    const sCaptOverride = setupPlayingState('CAPT_OVERRIDE_FREE', 4, '4p_ffa', 'yellow');
    sCaptOverride.pawns.yellow = [18, 22, 40, 50]; // 4 out, no barriers + ordinary 40, 50
    sCaptOverride.pawns.red = [62, -1, -1, -1]; // yellow[3] at 50 + 12 = 62 captures red[0]!
    executeDiceRoll(sCaptOverride, 6);
    const moves = getValidMovesForCurrentState(sCaptOverride);
    assert.equal(moves.length, 1, 'Mandatory capture overrides all non-capturing free moves');
    assert.equal(moves[0].pawnIndex, 3);
    assert.equal(moves[0].isCaptureMove, true);
    assert.equal(executePawnMove(sCaptOverride, 'yellow', 1, 34).success, false, 'Non-capturing move rejected');
    assert.equal(executePawnMove(sCaptOverride, 'yellow', 2, 52).success, false, 'Ordinary pawn move rejected');

    // Simulate Bot decision using exact server bot mechanism (picking from getValidMovesForCurrentState)
    const botMoves = getValidMovesForCurrentState(sCaptOverride);
    assert.equal(botMoves[0].pawnIndex, 3);
    const botRes = executePawnMove(sCaptOverride, 'yellow', botMoves[0].pawnIndex, botMoves[0].to);
    assert.equal(botRes.success, true);
    assert.equal(botRes.captured, true);
    assert.equal(sCaptOverride.pawns.red[0], -1);

    // 8B. Priority 3 (no barriers): Freedom to choose between Yellow Short capture (<=3 out -> re-roll) and Blue Long capture (4 out -> no re-roll)
    const sShortVsLong = setupPlayingState('SHORT_OR_LONG_1V1', 2, '1v1_classic', 'blue');
    sShortVsLong.pawns.blue = [8, 12, 20, 26]; // 4 eligible (unstacked) -> Long 6 (12 steps): 26+12=38 captures green[1]
    sShortVsLong.pawns.yellow = [44, 52, -1, -1]; // 2 eligible -> Short 6 (6 steps): 44+6=50 captures green[0]
    sShortVsLong.pawns.green = [50, 38, -1, -1];
    executeDiceRoll(sShortVsLong, 6);
    const svlMoves = getValidMovesForCurrentState(sShortVsLong);
    assert.equal(svlMoves.length, 2, 'BOTH Yellow Short capture and Blue Long capture are selectable');
    assert.ok(svlMoves.some((m) => m.color === 'yellow' && m.pawnIndex === 0 && m.to === 50 && m.stepsUsed === 6));
    assert.ok(svlMoves.some((m) => m.color === 'blue' && m.pawnIndex === 3 && m.to === 38 && m.stepsUsed === 12));

    // Branch A: Player tactically chooses Blue ('Long' 4 out) -> gets +20 bonus, NO extra roll!
    const sChooseLong: GameRoomState = JSON.parse(JSON.stringify(sShortVsLong));
    const longCapRes = executePawnMove(sChooseLong, 'blue', 3, 38);
    assert.equal(longCapRes.success, true);
    assert.equal(longCapRes.captured, true);
    assert.equal(sChooseLong.pendingBonus, 20);
    assert.equal(sChooseLong.extraRollPendingAfterBonus, false, 'Long-state capture does NOT grant re-roll');
    const longBonusRes = executePawnMove(sChooseLong, 'blue', 2, 40);
    assert.equal(longBonusRes.success, true);
    assert.equal(longBonusRes.extraRollGranted, false);
    assert.notEqual(sChooseLong.currentTurnIndex, PLAYER_ORDER.indexOf('blue'), 'Turn passes after Long-state capture bonus');

    // Branch B: Player tactically chooses Yellow ('Short' 2 out) -> gets +20 bonus AND gets re-roll!
    const shortCapRes = executePawnMove(sShortVsLong, 'yellow', 0, 50);
    assert.equal(shortCapRes.success, true);
    assert.equal(shortCapRes.captured, true);
    assert.equal(sShortVsLong.pendingBonus, 20);
    assert.equal(sShortVsLong.extraRollPendingAfterBonus, true, 'Short-state capture DOES grant re-roll');
    const shortBonusRes = executePawnMove(sShortVsLong, 'yellow', 1, 204);
    assert.equal(shortBonusRes.success, true);
    assert.equal(shortBonusRes.extraRollGranted, true, 'Re-roll granted after Short-state capture +20 bonus');
    assert.equal(sShortVsLong.currentTurnIndex, PLAYER_ORDER.indexOf('blue'), 'Player retains turn for re-roll');
  }
  console.log('✅ Case 8 passed.');

  // =========================================================================
  // CASE 9: Shared Barrier on Square 28 (Blue + Yellow in 1v1_classic) Under Strict 6-Priority Order
  // =========================================================================
  console.log('\n[Case 9] Shared square-28 barrier (Blue+Yellow) forces Priority 2 Fat7a and Priority 1 Fat7a+9atla on Roll 6');
  {
    // 9A. 1v1_classic: Blue[0] and Yellow[0] sharing square 28 (no captures) -> Priority 2 forces opening 28;
    // BOTH Blue[0] and Yellow[0] are selectable, while non-barrier pawns (12, 45, 39, 55) are locked!
    const s28Mixed = setupPlayingState('BLOCK28_1V1_33', 2, '1v1_classic', 'blue');
    s28Mixed.pawns.blue = [28, 12, 45, -1];
    s28Mixed.pawns.yellow = [28, 39, 55, -1];

    executeDiceRoll(s28Mixed, 6);
    const moves33 = getValidMovesForCurrentState(s28Mixed);
    assert.equal(moves33.length, 2, 'Priority 2 selects ONLY the 2 barrier-opening pawns on square 28');
    assert.ok(moves33.some((m) => m.color === 'blue' && m.pawnIndex === 0 && m.from === 28 && m.to === 34 && m.breaksBlock));
    assert.ok(moves33.some((m) => m.color === 'yellow' && m.pawnIndex === 0 && m.from === 28 && m.to === 34 && m.breaksBlock));
    assert.equal(executePawnMove(s28Mixed, 'yellow', 2, 61).success, false, 'Unrelated pawn on 55 rejected while barrier at 28 exists');

    // Player clicks Blue pawn 0 directly from the block on square 28 -> succeeds!
    const pickBlockBlue = executePawnMove(s28Mixed, 'blue', 0, 34);
    assert.equal(pickBlockBlue.success, true, 'Opening barrier with Blue pawn 0 from square 28 succeeds');
    assert.equal(s28Mixed.pawns.blue[0], 34);
    assert.equal(s28Mixed.pawns.yellow[0], 28);

    // 9B. 1v1_classic: 4 Blue outside (Long) + 2 Yellow outside (Short), Blue[0]+Yellow[0] sharing square 28 ->
    // Long Barrier (Blue[0], 12 steps) strictly overrides Short Barrier (Yellow[0], 6 steps)!
    const s28_42 = setupPlayingState('BLOCK28_1V1_42', 2, '1v1_classic', 'blue');
    s28_42.pawns.blue = [28, 12, 45, 52]; // 4 Blue out -> 12 steps
    s28_42.pawns.yellow = [28, 39, -1, -1]; // 2 Yellow out -> 6 steps

    executeDiceRoll(s28_42, 6);
    const moves42 = getValidMovesForCurrentState(s28_42);
    assert.equal(moves42.length, 1, 'Priority 2 forces ONLY Long Barrier Blue[0] (12 steps) and disables Short Barrier Yellow[0]');
    assert.equal(moves42[0].color, 'blue');
    assert.equal(moves42[0].pawnIndex, 0);
    assert.equal(moves42[0].stepsUsed, 12);
    assert.equal(moves42[0].to, 40);

    assert.equal(
      executePawnMove(s28_42, 'yellow', 0, 34).success,
      false,
      'Short Barrier Yellow[0] (6 steps) is rejected while Long Barrier Blue[0] (12 steps) exists'
    );
    const pickBlueLongFromBlock = executePawnMove(s28_42, 'blue', 0, 40);
    assert.equal(pickBlueLongFromBlock.success, true, 'Long Barrier Blue[0] opens square 28 with 12 steps');
    assert.equal(s28_42.pawns.blue[0], 40);

    // 9C. Priority 1 (Fat7a + 9atla): 4 Blue + 4 Yellow, Blue[0]+Yellow[0] at 28, Green at 40 (12 steps from 28) ->
    // ONLY barrier-opening capture moves from 28 are selectable!
    const s28_44 = setupPlayingState('BLOCK28_1V1_44', 2, '1v1_classic', 'blue');
    s28_44.pawns.blue = [28, 12, 45, 52];
    s28_44.pawns.yellow = [28, 39, 55, 62];
    s28_44.pawns.green = [40, -1, -1, -1];
    executeDiceRoll(s28_44, 6);
    const capMoves44 = getValidMovesForCurrentState(s28_44);
    assert.equal(capMoves44.length, 2, 'Priority 1 selects BOTH barrier-capturing moves from 28 (Blue[0] and Yellow[0])');
    assert.ok(capMoves44.every((m) => m.from === 28 && m.to === 40 && m.isCaptureMove && m.breaksBlock));
  }
  console.log('✅ Case 9 passed.');

  // =========================================================================
  // CASE 10: Conditional Capture Re-roll ('Long' vs 'Short' on 6, Non-6 No Re-roll), Multi-Capture & Barriers
  // =========================================================================
  console.log('\n[Case 10] Conditional capture re-roll based on roll (6 Short = re-roll; 6 Long & non-6 = no re-roll) + multi-capture freedom + barriers');
  {
    // 10A. Normal small dice roll (3): 'Long' state (all 4 out) -> +20 bonus, NO re-roll!
    const sSmallLong = setupPlayingState('CAPT_SMALL_LONG', 4, '4p_ffa', 'yellow');
    sSmallLong.pawns.yellow = [20, 30, 40, 50]; // All 4 out -> 'Long' state
    sSmallLong.pawns.red = [23, -1, -1, -1]; // 3 steps from 20
    executeDiceRoll(sSmallLong, 3);
    assert.equal(doesCaptureColorEarnExtraTurn(sSmallLong, 'yellow'), false);
    const r10a = executePawnMove(sSmallLong, 'yellow', 0, 23);
    assert.equal(r10a.success, true);
    assert.equal(r10a.captured, true);
    assert.equal(sSmallLong.pendingBonus, 20);
    assert.equal(sSmallLong.extraRollPendingAfterBonus, false);
    const b10a = executePawnMove(sSmallLong, 'yellow', 1, 50);
    assert.equal(b10a.success, true);
    assert.equal(b10a.extraRollGranted, false, 'Long-state small-roll capture does NOT grant extra turn after +20');
    assert.notEqual(getCurrentActiveColor(sSmallLong), 'yellow');

    // 10B. Non-6 capture with Short state (roll 3) -> +20 bonus, NO re-roll;
    //      Roll-6 capture with Short state (3 out + 1 in nest, AND 3 out + 1 in goal) -> +20 bonus AND re-roll!
    const sSmallShortNonSix = setupPlayingState('CAPT_SMALL_SHORT_NONSIX', 4, '4p_ffa', 'yellow');
    sSmallShortNonSix.pawns.yellow = [20, 30, 40, -1]; // 3 out, 1 in nest -> 'Short'
    sSmallShortNonSix.pawns.red = [23, -1, -1, -1];
    executeDiceRoll(sSmallShortNonSix, 3);
    assert.equal(doesCaptureColorEarnExtraTurn(sSmallShortNonSix, 'yellow'), false, 'Non-6 capture never earns re-roll');
    const r10bNonSix = executePawnMove(sSmallShortNonSix, 'yellow', 0, 23);
    assert.equal(r10bNonSix.success, true);
    assert.equal(sSmallShortNonSix.pendingBonus, 20);
    assert.equal(sSmallShortNonSix.extraRollPendingAfterBonus, false);
    const b10bNonSix = executePawnMove(sSmallShortNonSix, 'yellow', 1, 50);
    assert.equal(b10bNonSix.extraRollGranted, false, 'Non-6 capture passes turn after +20 bonus');

    const sSmallShortNest = setupPlayingState('CAPT_SIX_SHORT_NEST', 4, '4p_ffa', 'yellow');
    sSmallShortNest.pawns.yellow = [20, 30, 40, -1]; // 3 out, 1 in nest -> 'Short'
    sSmallShortNest.pawns.red = [26, -1, -1, -1]; // 6 steps from 20
    executeDiceRoll(sSmallShortNest, 6);
    assert.equal(doesCaptureColorEarnExtraTurn(sSmallShortNest, 'yellow'), true, 'Short-state roll-6 capture earns re-roll');
    const r10b1 = executePawnMove(sSmallShortNest, 'yellow', 0, 26);
    assert.equal(r10b1.success, true);
    assert.equal(sSmallShortNest.pendingBonus, 20);
    assert.equal(sSmallShortNest.extraRollPendingAfterBonus, true);
    const b10b1 = executePawnMove(sSmallShortNest, 'yellow', 1, 50);
    assert.equal(b10b1.success, true);
    assert.equal(b10b1.extraRollGranted, true, 'Short-state roll-6 capture (3 out + 1 nest) grants re-roll');
    assert.equal(getCurrentActiveColor(sSmallShortNest), 'yellow');

    const sSmallShortGoal = setupPlayingState('CAPT_SIX_SHORT_GOAL', 4, '4p_ffa', 'yellow');
    sSmallShortGoal.pawns.yellow = [20, 30, 40, COLOR_CONFIG.yellow.homePitch]; // 3 eligible out, 1 in goal -> 'Short'
    sSmallShortGoal.pawns.red = [26, -1, -1, -1];
    executeDiceRoll(sSmallShortGoal, 6);
    assert.equal(doesCaptureColorEarnExtraTurn(sSmallShortGoal, 'yellow'), true);
    const r10b2 = executePawnMove(sSmallShortGoal, 'yellow', 0, 26);
    assert.equal(r10b2.success, true);
    const b10b2 = executePawnMove(sSmallShortGoal, 'yellow', 1, 50);
    assert.equal(b10b2.extraRollGranted, true, 'Short-state (3 out + 1 in goal) roll-6 capture grants re-roll');
    assert.equal(getCurrentActiveColor(sSmallShortGoal), 'yellow');

    // 10B-extra: Short-state roll-6 capture where +20 lands in goal and +10 has 0 legal moves -> STILL grants re-roll!
    const sGoalFallback = setupPlayingState('CAPT_SHORT_GOAL_FALLBACK', 4, '4p_ffa', 'yellow');
    sGoalFallback.pawns.yellow = [10, 5, 107, -1]; // 3 eligible out -> Short! 10+6=16 (9 steps to 108, so +10 overshoots)
    sGoalFallback.pawns.red = [16, -1, -1, -1]; // 16 is not safe
    executeDiceRoll(sGoalFallback, 6);
    const rGoalCap = executePawnMove(sGoalFallback, 'yellow', 0, 16);
    assert.equal(rGoalCap.success, true);
    assert.equal(sGoalFallback.pendingBonus, 20);
    assert.equal(sGoalFallback.extraRollPendingAfterBonus, true);
    const rGoalBonus = executePawnMove(sGoalFallback, 'yellow', 1, 108); // 5 + 20 = goal 108! +10 has 0 legal moves
    assert.equal(rGoalBonus.success, true);
    assert.equal(rGoalBonus.extraRollGranted, true, 'Short-capture re-roll preserved even when +20 enters goal and +10 has 0 moves');
    assert.equal(getCurrentActiveColor(sGoalFallback), 'yellow');

    // 10C. 1v1_classic: Multiple captures on a normal small roll (Blue 'Long' vs Yellow 'Short')
    // Player MUST see BOTH captures and have complete freedom to choose; non-6 capture awards +20 and passes turn.
    const s1v1Small = setupPlayingState('CAPT_1V1_SMALL_CHOICE', 2, '1v1_classic', 'blue');
    s1v1Small.pawns.blue = [10, 14, 24, 30]; // All 4 out -> 'Long'
    s1v1Small.pawns.yellow = [40, 50, -1, -1]; // 2 out -> 'Short'
    s1v1Small.pawns.red = [13, 43, -1, -1]; // Blue[0] 10+3=13, Yellow[0] 40+3=43
    executeDiceRoll(s1v1Small, 3);
    const choiceMoves = getValidMovesForCurrentState(s1v1Small);
    assert.equal(choiceMoves.length, 2, 'Both Blue (Long) and Yellow (Short) captures offered on small roll');
    assert.ok(choiceMoves.some((m) => m.color === 'blue' && m.to === 13));
    assert.ok(choiceMoves.some((m) => m.color === 'yellow' && m.to === 43));
    const pickYellowSmall = executePawnMove(s1v1Small, 'yellow', 0, 43);
    assert.equal(pickYellowSmall.success, true);
    assert.equal(s1v1Small.extraRollPendingAfterBonus, false);
    const pickYellowBonus = executePawnMove(s1v1Small, 'yellow', 1, 202); // 50->68 (18) + 2 into home lane = 202
    assert.equal(pickYellowBonus.success, true);
    assert.equal(pickYellowBonus.extraRollGranted, false);

    // 10D. Independence from barriers (قنطرة): two-color stack (Blue+Yellow) on roll 4 -> both can capture;
    //      on roll 6 -> Yellow Short capture earns re-roll while Blue Long capture does not!
    const sBarrier = setupPlayingState('CAPT_BARRIER_INDEP', 2, '1v1_classic', 'blue');
    sBarrier.pawns.blue = [28, 10, 14, 20]; // 4 out -> 'Long'
    sBarrier.pawns.yellow = [28, 44, -1, -1]; // 2 out -> 'Short'
    sBarrier.pawns.green = [32, -1, -1, -1]; // 4 steps from 28
    executeDiceRoll(sBarrier, 4);
    const barMoves = getValidMovesForCurrentState(sBarrier);
    assert.equal(barMoves.length, 2, 'Both Blue[0] and Yellow[0] inside shared barrier at 28 can capture 32');

    // Picking Blue[0] out of barrier -> NO re-roll
    const sBarBlue: GameRoomState = JSON.parse(JSON.stringify(sBarrier));
    executePawnMove(sBarBlue, 'blue', 0, 32);
    assert.equal(sBarBlue.extraRollPendingAfterBonus, false, 'Blue out of barrier on non-6 gets no re-roll');
    const bBarBlue = executePawnMove(sBarBlue, 'blue', 1, 30);
    assert.equal(bBarBlue.extraRollGranted, false);

    // Picking Yellow[0] out of barrier on Roll 4 -> +20 bonus, no re-roll (non-6)
    executePawnMove(sBarrier, 'yellow', 0, 32);
    assert.equal(sBarrier.extraRollPendingAfterBonus, false, 'Non-6 capture out of barrier gets +20 without re-roll');
    const bBarYellow = executePawnMove(sBarrier, 'yellow', 1, 64);
    assert.equal(bBarYellow.extraRollGranted, false);

    // 10E. Chained capture during +20 bonus: bonus moves never grant an extra roll beyond the roll-6 rule
    const sChain = setupPlayingState('CAPT_CHAIN_1V1', 2, '1v1_classic', 'blue');
    sChain.pawns.blue = [10, 14, 24, 30]; // 4 out -> 'Long'
    sChain.pawns.yellow = [40, 50, -1, -1]; // 2 out -> 'Short'
    sChain.pawns.red = [13, 60, -1, -1]; // Blue[0] captures at 13 on roll 3; then Yellow[0] 40+20=60 captures Red[1]!
    executeDiceRoll(sChain, 3);
    executePawnMove(sChain, 'blue', 0, 13);
    assert.equal(sChain.extraRollPendingAfterBonus, false);
    const chain2 = executePawnMove(sChain, 'yellow', 0, 60);
    assert.equal(chain2.captured, true);
    assert.equal(sChain.pendingBonus, 20);
    const chainDone = executePawnMove(sChain, 'yellow', 1, 202);
    assert.equal(chainDone.success, true);
    assert.equal(chainDone.extraRollGranted, false, 'Chained capture during bonus on non-6 does not grant re-roll');
  }
  console.log('✅ Case 10 passed.');

  // =========================================================================
  // CASE 11: Strict Roll-of-6 Order of Operations (Fat7a+9atla > Fat7a > 9atla > Free Move)
  // =========================================================================
  console.log('\n[Case 11] Strict Roll-of-6 Order of Operations: Priority 1 > Priority 2 > Priority 3 > Priority 4');
  {
    // 11A. PRIORITY 1 (Long 12-step Fat7a+9atla): overrides other non-capturing barriers AND standalone captures!
    const sP1Multi = setupPlayingState('P1_MULTI_OVERRIDE', 2, '1v1_classic', 'blue');
    sP1Multi.pawns.blue = [14, 14, 48, 50]; // 4 out -> Long 12: Barrier 1 (14->26 captures Red[0]) + Standalone (50->62 captures Red[1])
    sP1Multi.pawns.yellow = [34, 34, -1, -1]; // 2 out -> Short 6: Barrier 2 (34->40, non-capture)
    sP1Multi.pawns.red = [26, 62, -1, -1];
    executeDiceRoll(sP1Multi, 6);
    const p1Moves = getValidMovesForCurrentState(sP1Multi);
    assert.equal(p1Moves.length, 2, 'Priority 1 exposes ONLY Barrier 1 capturing pawns [0, 1] at 14');
    assert.ok(p1Moves.every((m) => m.color === 'blue' && m.from === 14 && m.to === 26 && m.stepsUsed === 12 && m.breaksBlock && m.isCaptureMove));
    assert.equal(executePawnMove(sP1Multi, 'yellow', 0, 40).success, false, 'Non-capturing Barrier 2 rejected under Priority 1');
    assert.equal(executePawnMove(sP1Multi, 'blue', 3, 62).success, false, 'Standalone capture rejected under Priority 1');
    assert.equal(executePawnMove(sP1Multi, 'blue', 0, 26).success, true, 'Priority 1 Long-12 barrier capture succeeds');

    // 11B. PRIORITY 1 (Short 6-step Fat7a+9atla): applies equally when barrier capture uses 6 steps!
    const sP1Short = setupPlayingState('P1_SHORT_BARRIER_CAP', 2, '1v1_classic', 'blue');
    sP1Short.pawns.blue = [14, 14, 48, -1]; // 3 out -> Short 6: Barrier 1 (14->20 captures Red[0])
    sP1Short.pawns.yellow = [34, 34, 44, -1]; // 3 out -> Short 6: Barrier 2 (34->40 non-cap) + Standalone (44->50 captures Red[1])
    sP1Short.pawns.red = [20, 50, -1, -1];
    executeDiceRoll(sP1Short, 6);
    const p1ShortMoves = getValidMovesForCurrentState(sP1Short);
    assert.equal(p1ShortMoves.length, 2, 'Priority 1 Short-6 selects ONLY Barrier 1 capturing pawns at 14');
    assert.ok(p1ShortMoves.every((m) => m.color === 'blue' && m.from === 14 && m.to === 20 && m.stepsUsed === 6 && m.breaksBlock && m.isCaptureMove));
    assert.equal(executePawnMove(sP1Short, 'yellow', 2, 50).success, false, 'Standalone Short-6 capture rejected under Priority 1');
    assert.equal(executePawnMove(sP1Short, 'blue', 1, 20).success, true, 'Priority 1 Short-6 barrier capture succeeds');

    // 11C. PRIORITY 2 (Fat7a without capture) OVERRIDES standalone capture!
    for (const mode of ['1v1_classic', '2v2_team', '3p_guard', '4p_ffa'] as GameModeType[]) {
      const activeColor: PlayerColor = mode === '1v1_classic' ? 'blue' : 'yellow';
      const sP2 = setupPlayingState(`P2_OVERRIDE_CAPT_${mode}`, mode === '1v1_classic' ? 2 : mode === '3p_guard' ? 3 : 4, mode, activeColor);
      if (mode === '1v1_classic') {
        sP2.pawns.blue = [22, 22, 40, 50]; // Barrier at 22 (34 is safe/empty -> no capture), standalone 50->62 would capture Red!
        sP2.pawns.red = [62, -1, -1, -1];
      } else {
        sP2.pawns.yellow = [22, 22, 40, 50]; // Barrier at 22 (no capture), standalone 50->62 would capture!
        if (mode === '2v2_team') {
          sP2.pawns.blue = [62, -1, -1, -1];
        } else {
          sP2.pawns.red = [62, -1, -1, -1];
        }
      }
      executeDiceRoll(sP2, 6);
      const p2Moves = getValidMovesForCurrentState(sP2);
      assert.equal(p2Moves.length, 2, `[${mode}] Priority 2 exposes ONLY barrier pawns [0, 1] at 22`);
      assert.ok(p2Moves.every((m) => m.from === 22 && m.breaksBlock && !m.isCaptureMove));
      assert.equal(
        executePawnMove(sP2, activeColor, 3, 62).success,
        false,
        `[${mode}] Standalone capture 50->62 MUST be DISABLED while non-capturing barrier at 22 exists`
      );
      assert.equal(
        executePawnMove(sP2, activeColor, 0, 34).success,
        true,
        `[${mode}] Opening barrier at 22 succeeds under Priority 2`
      );
    }

    // 11D. PRIORITY 2 SUB-PRIORITY: Long Barrier (Fat7a Twila, 12 steps) STRICTLY overrides Short Barrier (Fat7a Qsira, 6 steps)
    // 11D-1. Cross-color 1v1: Blue Long Barrier (4 out -> 12 steps) vs Yellow Short Barrier (2 out -> 6 steps), neither captures
    const sP2LongVsShort = setupPlayingState('P2_LONG_VS_SHORT_BARRIER', 2, '1v1_classic', 'blue');
    sP2LongVsShort.pawns.blue = [14, 14, 48, 52]; // 4 Blue out -> Long Barrier at 14 (12 steps: 14->26)
    sP2LongVsShort.pawns.yellow = [34, 34, -1, -1]; // 2 Yellow out -> Short Barrier at 34 (6 steps: 34->40)
    executeDiceRoll(sP2LongVsShort, 6);
    const lvsMoves = getValidMovesForCurrentState(sP2LongVsShort);
    assert.equal(lvsMoves.length, 2, 'ONLY Long Barrier pawns (Blue[0,1] at 14) are playable');
    assert.ok(lvsMoves.every((m) => m.color === 'blue' && m.from === 14 && m.to === 26 && m.stepsUsed === 12 && m.breaksBlock));
    assert.equal(
      executePawnMove(sP2LongVsShort, 'yellow', 0, 40).success,
      false,
      'Short Barrier Yellow[0] MUST be rejected while Long Barrier Blue exists'
    );
    assert.equal(executePawnMove(sP2LongVsShort, 'blue', 0, 26).success, true, 'Forced Long Barrier Blue[0] opens cleanly');

    // 11D-2. Same-color 12-step barrier overrides 6-step fallback barrier
    const sP2Multi = setupPlayingState('P2_12_VS_6_BARRIER', 4, '4p_ffa', 'yellow');
    sP2Multi.pawns.yellow = [24, 24, 40, 40]; // Barrier 1 at 24 (12 blocked by Red@34 -> 6 steps), Barrier 2 at 40 (12 steps 40->52)
    sP2Multi.pawns.red = [34, 34, -1, -1];
    executeDiceRoll(sP2Multi, 6);
    const p2MultiMoves = getValidMovesForCurrentState(sP2Multi);
    assert.equal(p2MultiMoves.length, 2, '12-step barrier at 40 strictly overrides 6-step fallback barrier at 24');
    assert.ok(p2MultiMoves.every((m) => m.from === 40 && m.to === 52 && m.stepsUsed === 12 && m.breaksBlock));
    assert.equal(executePawnMove(sP2Multi, 'yellow', 0, 30).success, false, '6-step fallback barrier at 24 rejected while 12-step barrier at 40 exists');
    assert.equal(executePawnMove(sP2Multi, 'yellow', 2, 52).success, true, '12-step barrier at 40 opens cleanly');

    // 11D-3. Multiple Short Barriers ONLY (both < 4 eligible pawns out) -> player can freely choose EITHER Short Barrier!
    const sP2TwoShort = setupPlayingState('P2_TWO_SHORT_BARRIERS', 2, '1v1_classic', 'blue');
    sP2TwoShort.pawns.blue = [14, 14, 48, -1]; // 3 Blue out -> Short Barrier at 14 (6 steps)
    sP2TwoShort.pawns.yellow = [34, 34, -1, -1]; // 2 Yellow out -> Short Barrier at 34 (6 steps)
    executeDiceRoll(sP2TwoShort, 6);
    const twoShortMoves = getValidMovesForCurrentState(sP2TwoShort);
    assert.equal(twoShortMoves.length, 4, 'When ONLY Short Barriers exist, all 4 barrier pawns across both colors are selectable');
    assert.ok(twoShortMoves.every((m) => m.stepsUsed === 6 && m.breaksBlock));
    assert.equal(executePawnMove(sP2TwoShort, 'yellow', 1, 40).success, true, 'Player can freely pick Yellow Short Barrier');

    // 11D-4. Priority 1 (Short Barrier that CAPTURES) still overrides non-capturing Long Barrier!
    const sP1ShortVsLongNoCap = setupPlayingState('P1_SHORT_CAP_BEATS_LONG_BAR', 2, '1v1_classic', 'blue');
    sP1ShortVsLongNoCap.pawns.blue = [14, 14, 48, 52]; // Long Barrier at 14 (no capture)
    sP1ShortVsLongNoCap.pawns.yellow = [34, 34, -1, -1]; // Short Barrier at 34 -> 40 CAPTURES Red[0]!
    sP1ShortVsLongNoCap.pawns.red = [40, -1, -1, -1];
    executeDiceRoll(sP1ShortVsLongNoCap, 6);
    const p1OverLong = getValidMovesForCurrentState(sP1ShortVsLongNoCap);
    assert.equal(p1OverLong.length, 2, 'Priority 1 capturing Short Barrier overrides non-capturing Long Barrier');
    assert.ok(p1OverLong.every((m) => m.color === 'yellow' && m.from === 34 && m.to === 40 && m.isCaptureMove && m.breaksBlock));

    // 11E. PRIORITY 3 (Mandatory Capture ONLY when existing barrier cannot be legally opened):
    const sP3BlockedBarrier = setupPlayingState('P3_BLOCKED_BARRIER_CAPT', 4, '4p_ffa', 'yellow');
    sP3BlockedBarrier.pawns.yellow = [24, 24, 40, 50]; // Barrier at 24 CANNOT move 6 (blocked by Red[30,30]) OR 12 (blocked by Red[30,30])!
    sP3BlockedBarrier.pawns.red = [30, 30, 62, -1]; // Standalone yellow[3] at 50 + 12 = 62 captures Red[2]!
    executeDiceRoll(sP3BlockedBarrier, 6);
    const p3Moves = getValidMovesForCurrentState(sP3BlockedBarrier);
    assert.equal(p3Moves.length, 1, 'When barrier at 24 has 0 legal moves, Priority 3 activates standalone capture 50->62');
    assert.equal(p3Moves[0].pawnIndex, 3);
    assert.equal(p3Moves[0].isCaptureMove, true);
    assert.equal(executePawnMove(sP3BlockedBarrier, 'yellow', 3, 62).success, true, 'Standalone capture executes when barrier cannot open');

    // 11F. PRIORITY 4 (Free Move): No openable barriers AND no captures -> any legal move allowed
    const sP4 = setupPlayingState('P4_FREE_MOVE', 2, '1v1_classic', 'blue');
    sP4.pawns.blue = [24, 24, 40, -1]; // Barrier at 24 blocked by Green@30,30 -> 0 barrier moves!
    sP4.pawns.yellow = [50, -1, -1, -1]; // No captures available anywhere
    sP4.pawns.green = [30, 30, -1, -1];
    executeDiceRoll(sP4, 6);
    const p4Moves = getValidMovesForCurrentState(sP4);
    assert.equal(p4Moves.length, 2, 'Priority 4 exposes both unblocked standalone pawns (blue[2]@40 and yellow[0]@50)');
    assert.equal(executePawnMove(sP4, 'yellow', 0, 56).success, true, 'Priority 4 free move executes cleanly');
  }
  console.log('✅ Case 11 passed.');

  console.log('\n🎉 ALL 11 PARCHISI MOVEMENT & PRIORITY VERIFICATION TESTS PASSED!');
}

run().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
