import assert from 'node:assert/strict';
import {
  PLAYER_ORDER,
  GameRoomState,
  createInitialGameState,
  executeDiceRoll,
  executePawnMove,
  getValidMovesForCurrentState,
  getUnfilteredMovesForCurrentState,
  hasMandatoryYellowOpeningOnSix,
  hasBlueAndYellowInPlayBalance,
  canPlaySixOnBlueHomeStretchPawn,
} from '../src/shared/parchisiEngine.ts';

function create1v1PlayingState(): GameRoomState {
  const state = createInitialGameState('TEST_3Y4B', 'p1', 's1', 'Player 1', 2, undefined, '1v1_classic');
  state.players.push({
    playerId: 'p2',
    socketId: 's2',
    name: 'Player 2',
    assignedColors: ['red', 'green'],
    connected: true,
    isHost: false,
    isBot: false,
    capturesCount: 0,
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  for (const c of PLAYER_ORDER) {
    state.hasReleasedPawnAtLeastOnce[c] = true;
    state.openingFiveUsed[c] = true;
    state.hasUsedOpeningFive[c] = true;
  }
  return state;
}

console.log('============================================================================');
console.log('🧪 1v1 (8-PAWN) 3-YELLOW & 4-BLUE DICE-6 RULES VERIFICATION SUITE');
console.log('============================================================================');

// ============================================================================
// RULE 1A: 3 Yellow out (+ 1 locked in yard) & 4 Blue out -> Yellow MUST move first on 6
//          Blue CANNOT move until Yellow is opened; on subsequent 6, Blue plays 12 normally
// ============================================================================
console.log('\n--- Rule 1A: Mandatory Yellow opening/movement first on 6, then Blue allowed on subsequent 6 ---');
{
  const state = create1v1PlayingState();
  state.pawns.blue = [10, 20, 30, 40]; // 4 Blue active out (qualifies for 12)
  state.pawns.yellow = [5, 15, 25, -1]; // 3 Yellow active out + 1 locked in yard (-1)
  state.pawns.red = [-1, -1, -1, -1];
  state.pawns.green = [-1, -1, -1, -1];

  executeDiceRoll(state, 6);

  assert.equal(
    hasMandatoryYellowOpeningOnSix(state, ['blue', 'yellow'], 6),
    true,
    'hasMandatoryYellowOpeningOnSix must be true for 3 Yellow (+1 in yard) and 4 Blue on first 6'
  );

  const validFirstSix = getValidMovesForCurrentState(state);
  const unfilteredFirstSix = getUnfilteredMovesForCurrentState(state);
  assert.equal(validFirstSix.length, 3, 'Only the 3 active Yellow pawns are legal on the first 6');
  assert.ok(
    validFirstSix.every((m) => m.color === 'yellow' && m.stepsUsed === 6),
    'All legal moves on the first 6 must belong to Yellow (6 steps)'
  );
  assert.ok(
    unfilteredFirstSix.every((m) => m.color === 'yellow'),
    'UI under-glow highlights only Yellow pawns while Yellow opening is mandatory'
  );

  // Attempting to move Blue before Yellow is opened must be cleanly rejected (no penalty)
  const rejectBlue = executePawnMove(state, 'blue', 0, 22);
  assert.equal(rejectBlue.success, false, 'Blue move must be rejected before Yellow is opened');
  assert.equal(rejectBlue.reason, 'MANDATORY_YELLOW_OPENING_FIRST');
  assert.equal(rejectBlue.warningType, 'mandatory_opening');
  assert.ok(!rejectBlue.penaltyTriggered, 'Blue rejection must not trigger a harsh penalty');
  assert.equal(state.pawns.blue[0], 10, 'Blue pawn stays at 10');

  // Execute Yellow pawn 0 move (5 -> 11) -> opens Yellow and earns extra roll
  const execYellow = executePawnMove(state, 'yellow', 0, 11);
  assert.equal(execYellow.success, true, 'Yellow pawn opening/move succeeds cleanly');
  assert.equal(execYellow.extraRollGranted, true, 'Yellow short-6 move grants extra roll');
  assert.equal(state.pawns.yellow[0], 11);
  assert.equal(state.yellowOpenedForSixTurn, true, 'yellowOpenedForSixTurn is recorded after Yellow moves');

  // Subsequent 6 in the same turn -> Blue can now play its 12-step long 6 normally!
  executeDiceRoll(state, 6);
  assert.equal(
    hasMandatoryYellowOpeningOnSix(state, ['blue', 'yellow'], 6),
    false,
    'On subsequent 6 after Yellow has opened, mandatory Yellow-first gate is cleared'
  );
  const validSecondSix = getValidMovesForCurrentState(state);
  assert.equal(validSecondSix.length, 4, 'All 4 Blue 12-step moves are now available on subsequent 6');
  assert.ok(
    validSecondSix.every((m) => m.color === 'blue' && m.stepsUsed === 12),
    'Blue now plays 12-step long 6 normally on subsequent 6'
  );

  const execBlue = executePawnMove(state, 'blue', 0, 22);
  assert.equal(execBlue.success, true, 'Blue 12-step move succeeds on subsequent 6');
  assert.equal(state.pawns.blue[0], 22);
}
console.log('✅ Rule 1A passed.');

// ============================================================================
// RULE 1B: 3 Yellow out with a Yellow stacked barrier (e.g. on start square 5) + 4 Blue out (even with Blue barrier)
//          -> Yellow barrier MUST be opened first before Blue can move!
// ============================================================================
console.log('\n--- Rule 1B: Yellow stacked barrier with 3 Yellow + 4 Blue overrides Blue barrier on 6 ---');
{
  const state = create1v1PlayingState();
  state.pawns.blue = [14, 14, 30, 40]; // 4 Blue out with Blue barrier at 14
  state.pawns.yellow = [5, 5, 25, -1]; // 3 Yellow out (stacked barrier on start cell 5) + 1 in yard
  state.pawns.red = [-1, -1, -1, -1];
  state.pawns.green = [-1, -1, -1, -1];

  executeDiceRoll(state, 6);
  const validMoves = getValidMovesForCurrentState(state);
  assert.equal(validMoves.length, 2, 'Only the 2 Yellow barrier pawns at start square 5 are selectable');
  assert.ok(
    validMoves.every((m) => m.color === 'yellow' && m.from === 5 && m.to === 11 && m.breaksBlock),
    'Yellow barrier at 5 must be opened first'
  );

  const rejectBlueBarrier = executePawnMove(state, 'blue', 0, 26);
  assert.equal(rejectBlueBarrier.success, false, 'Blue barrier cannot open before Yellow opens');
  assert.equal(rejectBlueBarrier.reason, 'MANDATORY_YELLOW_OPENING_FIRST');

  const openYellow = executePawnMove(state, 'yellow', 0, 11);
  assert.equal(openYellow.success, true, 'Opening Yellow barrier succeeds');
  assert.equal(openYellow.extraRollGranted, true);

  // Subsequent 6 -> Yellow barrier is now open, Blue barrier at 14 opens normally (12 steps)!
  executeDiceRoll(state, 6);
  const secondMoves = getValidMovesForCurrentState(state);
  assert.equal(secondMoves.length, 2, 'Blue barrier pawns at 14 are now mandatory on subsequent 6');
  assert.ok(secondMoves.every((m) => m.color === 'blue' && m.from === 14 && m.to === 26 && m.stepsUsed === 12));
}
console.log('✅ Rule 1B passed.');

// ============================================================================
// RULE 2: Blue pawn in home stretch (201..207) restriction on roll of 6 (12 steps & overshoot/invalid landing)
// ============================================================================
console.log('\n--- Rule 2: Blue pawn in home stretch cannot play 12 steps or overshoot/hit blocked cell on 6 ---');
{
  const state = create1v1PlayingState();
  // Blue pawns at 203 (5 left), 205 (3 left), 206 (2 left), 207 (1 left) — none can legally move 6 or 12!
  state.pawns.blue = [203, 205, 206, 207];
  state.pawns.yellow = [10, 20, -1, -1]; // Yellow in play (balance met, 2 Yellow out so Rule 1 doesn't apply)

  // Check helper directly for 12 steps and 6 steps
  for (let idx = 0; idx < 4; idx++) {
    assert.equal(
      canPlaySixOnBlueHomeStretchPawn(state, idx, 12).allowed,
      false,
      `Blue pawn ${idx} in home stretch must NEVER be allowed 12 steps`
    );
    assert.equal(
      canPlaySixOnBlueHomeStretchPawn(state, idx, 6).allowed,
      false,
      `Blue pawn ${idx} at ${state.pawns.blue[idx]} has < 6 steps remaining and must NOT overshoot`
    );
  }

  executeDiceRoll(state, 6);
  const validMoves = getValidMovesForCurrentState(state);
  assert.ok(
    validMoves.every((m) => m.color === 'yellow'),
    'None of the overshooting Blue home-stretch pawns appear in legal moves on 6'
  );

  const rejectOvershoot = executePawnMove(state, 'blue', 0, 209);
  assert.equal(rejectOvershoot.success, false, 'Overshooting Blue home-stretch move is rejected');
  assert.equal(rejectOvershoot.reason, 'OVERSHOOT_OR_INVALID_HOME_STRETCH');

  // Blocked cell in home stretch (2 pawns stacked at 204 blocks Blue[0] from 201 -> 207)
  const blockedState = create1v1PlayingState();
  blockedState.pawns.blue = [201, 204, 204, 207];
  blockedState.pawns.yellow = [10, -1, -1, -1];
  assert.equal(
    canPlaySixOnBlueHomeStretchPawn(blockedState, 0, 6).allowed,
    false,
    'Blue pawn at 201 cannot pass through blocked home-stretch cell 204'
  );
  assert.equal(
    canPlaySixOnBlueHomeStretchPawn(blockedState, 0, 6).reason,
    'OVERSHOOT_OR_INVALID_HOME_STRETCH'
  );
}
console.log('✅ Rule 2 passed.');

// ============================================================================
// RULE 3: Pairing/balance condition for Blue in home stretch (requires >=1 Blue AND >=1 Yellow in play)
// ============================================================================
console.log('\n--- Rule 3: Blue in home stretch on 6 requires >=1 Blue AND >=1 Yellow in play ---');
{
  // Case 3A: Yellow participated and has 0 pawns currently in play (1 finished in goal + 3 in yard)
  //          -> Blue at 201/202 CANNOT play 6!
  const stateNoYellowInPlay = create1v1PlayingState();
  stateNoYellowInPlay.pawns.blue = [201, 202, 205, 206]; // 201 (7 left -> 207), 202 (6 left -> 208)
  stateNoYellowInPlay.pawns.yellow = [208, -1, -1, -1]; // Yellow participated, 0 Yellow currently in play!

  assert.equal(hasBlueAndYellowInPlayBalance(stateNoYellowInPlay), false);
  assert.equal(
    canPlaySixOnBlueHomeStretchPawn(stateNoYellowInPlay, 0, 6).reason,
    'MISSING_BLUE_YELLOW_PAIRING'
  );
  assert.equal(
    canPlaySixOnBlueHomeStretchPawn(stateNoYellowInPlay, 1, 6).reason,
    'MISSING_BLUE_YELLOW_PAIRING'
  );

  stateNoYellowInPlay.diceRoll = 6;
  const movesNoYellow = getValidMovesForCurrentState(stateNoYellowInPlay);
  assert.equal(
    movesNoYellow.length,
    0,
    'Blue home-stretch pawns (201, 202) have NO legal move on 6 when 0 Yellow pawns are in play'
  );

  const rejectNoYellow = executePawnMove(stateNoYellowInPlay, 'blue', 0, 207);
  assert.equal(rejectNoYellow.success, false, 'Executing 6 on Blue home-stretch pawn rejected without Yellow in play');
  assert.equal(rejectNoYellow.reason, 'MISSING_BLUE_YELLOW_PAIRING');

  // Case 3B: All 4 Yellow already finished in goal (208) -> 0 Yellow in play -> Blue at 202 CANNOT play 6!
  const stateAllYellowFinished = create1v1PlayingState();
  stateAllYellowFinished.pawns.blue = [202, 208, 208, 208];
  stateAllYellowFinished.pawns.yellow = [208, 208, 208, 208];
  assert.equal(hasBlueAndYellowInPlayBalance(stateAllYellowFinished), false);
  stateAllYellowFinished.diceRoll = 6;
  assert.equal(
    getValidMovesForCurrentState(stateAllYellowFinished).length,
    0,
    'Blue at 202 cannot move with 6 when 0 Yellow pawns remain in play'
  );

  // Case 3C: >=1 Blue in play AND >=1 Yellow in play (valid 6-step space at 201 & 202, no 12-step outer move)
  //          -> Blue at 201 (->207) and 202 (->208) ARE allowed on 6!
  const stateBalanced = create1v1PlayingState();
  stateBalanced.pawns.blue = [201, 202, 205, 206];
  stateBalanced.pawns.yellow = [20, -1, -1, -1]; // 1 Yellow in play -> balanced!
  assert.equal(hasBlueAndYellowInPlayBalance(stateBalanced), true);
  assert.equal(canPlaySixOnBlueHomeStretchPawn(stateBalanced, 0, 6).allowed, true);
  assert.equal(canPlaySixOnBlueHomeStretchPawn(stateBalanced, 1, 6).allowed, true);
  assert.equal(canPlaySixOnBlueHomeStretchPawn(stateBalanced, 2, 6).allowed, false); // 205 overshoots

  executeDiceRoll(stateBalanced, 6);
  const balancedMoves = getValidMovesForCurrentState(stateBalanced);
  assert.ok(
    balancedMoves.some((m) => m.color === 'blue' && m.pawnIndex === 0 && m.to === 207 && m.stepsUsed === 6),
    'Blue[0] at 201 -> 207 is allowed when balanced'
  );
  assert.ok(
    balancedMoves.some((m) => m.color === 'blue' && m.pawnIndex === 1 && m.to === 208 && m.stepsUsed === 6),
    'Blue[1] at 202 -> 208 (goal finish) is allowed when balanced'
  );
  assert.ok(
    !balancedMoves.some((m) => m.color === 'blue' && (m.pawnIndex === 2 || m.pawnIndex === 3)),
    'Blue[2] (205) and Blue[3] (206) are excluded because 6 steps would overshoot'
  );

  const execGoalFinish = executePawnMove(stateBalanced, 'blue', 1, 208);
  assert.equal(execGoalFinish.success, true, 'Balanced Blue home-stretch 6-step goal finish succeeds');
  assert.equal(stateBalanced.pawns.blue[1], 208);
}
console.log('✅ Rule 3 passed.');

// ============================================================================
// RULE 4: Free Selection Among All Short Openings (Fat7at) when ALL available openings are SHORT (6-step)
// ============================================================================
console.log('\n--- Rule 4: Free selection among ALL short openings (Fat7at) ---');
{
  // 4A. Blue has a Short Barrier (14, 14 with 1 Blue finished in goal -> 0 Blue in base!)
  //     AND Yellow has a Short Barrier (34, 34 with 2 Yellow in base -> mandatory opening applies)
  //     Since ALL available Fat7at are SHORT (6-step), ALL 4 barrier pawns across BOTH Blue & Yellow are selectable!
  const sShortBoth = create1v1PlayingState();
  sShortBoth.pawns.blue = [14, 14, 48, 208]; // 3 active Blue out (short 6), 0 in base
  sShortBoth.pawns.yellow = [34, 34, -1, -1]; // 2 active Yellow out (short 6), 2 in base (renewed mandatory opening)
  executeDiceRoll(sShortBoth, 6);

  const shortMoves = getValidMovesForCurrentState(sShortBoth);
  assert.equal(shortMoves.length, 4, 'All 4 short opening moves (Blue@14 and Yellow@34) are freely selectable');
  assert.ok(shortMoves.every((m) => m.stepsUsed === 6 && m.breaksBlock));
  assert.ok(shortMoves.some((m) => m.color === 'blue' && m.from === 14 && m.to === 20));
  assert.ok(shortMoves.some((m) => m.color === 'yellow' && m.from === 34 && m.to === 40));

  // Verify execution accepts EITHER Blue's short opening OR Yellow's short opening cleanly!
  const sPickBlue: GameRoomState = JSON.parse(JSON.stringify(sShortBoth));
  assert.equal(executePawnMove(sPickBlue, 'blue', 0, 20).success, true, 'Player can freely execute Blue short opening');
  assert.equal(executePawnMove(sShortBoth, 'yellow', 1, 40).success, true, 'Player can freely execute Yellow short opening');

  // 4B. 3 Yellow + 4 Blue where Blue's barrier (22, 22) has 12-step blocked by Red@32, so Blue's opening is SHORT (22->28),
  //     alongside Yellow's SHORT opening at 5 (5->11) -> ALL available Fat7at are SHORT (6-step)!
  const sShort3Y4B = create1v1PlayingState();
  sShort3Y4B.pawns.blue = [22, 22, 48, 52]; // Blue barrier at 22: 12-step blocked by Red@32, 6-step (22->28) open
  sShort3Y4B.pawns.yellow = [5, 5, 40, -1]; // 3 Yellow out + 1 in yard, Yellow barrier at 5 (5->11)
  sShort3Y4B.pawns.red = [32, 32, -1, -1];
  executeDiceRoll(sShort3Y4B, 6);

  const short3Y4BMoves = getValidMovesForCurrentState(sShort3Y4B);
  assert.equal(short3Y4BMoves.length, 4, 'All 4 short opening moves (Blue@22 and Yellow@5) are freely selectable when all openings are short');
  assert.ok(short3Y4BMoves.every((m) => m.stepsUsed === 6 && m.breaksBlock));
  const sPickBlue3Y4B: GameRoomState = JSON.parse(JSON.stringify(sShort3Y4B));
  assert.equal(executePawnMove(sPickBlue3Y4B, 'blue', 0, 28).success, true, 'Blue short opening executes cleanly');
  assert.equal(executePawnMove(sShort3Y4B, 'yellow', 0, 11).success, true, 'Yellow short opening executes cleanly');
}
console.log('✅ Rule 4 passed.');

// ============================================================================
// COMBINED SCENARIO: 3 Yellow out (+1 in yard) + 4 Blue out (all in home stretch: 202, 205, 206, 207)
// - First 6: Rule 1 forces Yellow to move first; Blue at 202 is locked.
// - Subsequent 6: Rule 1 satisfied -> Rule 2 + Rule 3 allow Blue[0] at 202 -> 208 (balanced, exact 6),
//   while blocking Blue[1..3] at 205..207 (overshoot)!
// ============================================================================
console.log('\n--- Combined Rules 1 + 2 + 3 Scenario ---');
{
  const state = create1v1PlayingState();
  state.pawns.blue = [202, 205, 206, 207]; // 4 Blue active out (all in home stretch, only 202 fits 6 steps)
  state.pawns.yellow = [10, 20, 30, -1]; // 3 Yellow active out + 1 in yard

  // Roll 1 (6): Rule 1 forces Yellow first
  executeDiceRoll(state, 6);
  const firstMoves = getValidMovesForCurrentState(state);
  assert.equal(firstMoves.length, 3);
  assert.ok(firstMoves.every((m) => m.color === 'yellow'));
  assert.equal(executePawnMove(state, 'blue', 0, 208).reason, 'MANDATORY_YELLOW_OPENING_FIRST');

  const moveY = executePawnMove(state, 'yellow', 0, 16);
  assert.equal(moveY.success, true);
  assert.equal(moveY.extraRollGranted, true);

  // Roll 2 (subsequent 6): Yellow opened! Blue[0] at 202 -> 208 is now legal (balanced + exact 6),
  // Blue[1..3] at 205..207 remain blocked by Rule 2!
  executeDiceRoll(state, 6);
  const secondMoves = getValidMovesForCurrentState(state);
  assert.ok(
    secondMoves.some((m) => m.color === 'blue' && m.pawnIndex === 0 && m.to === 208 && m.stepsUsed === 6),
    'Blue[0] at 202 -> 208 becomes legal on subsequent 6 after Yellow opens'
  );
  assert.ok(
    !secondMoves.some((m) => m.color === 'blue' && m.pawnIndex !== 0),
    'Blue pawns at 205, 206, 207 stay blocked on subsequent 6'
  );
  const moveB = executePawnMove(state, 'blue', 0, 208);
  assert.equal(moveB.success, true);
  assert.equal(state.pawns.blue[0], 208);
}
console.log('✅ Combined scenario passed.');

// ============================================================================
// NON-1v1 MODES PRESERVATION CHECK (4p_ffa, 2v2_team, 3p_guard)
// ============================================================================
console.log('\n--- Preserving 4p_ffa, 2v2_team, 3p_guard modes ---');
for (const cfg of [
  { mode: 4 as const, type: '4p_ffa' as const },
  { mode: 4 as const, type: '2v2_team' as const },
  { mode: 3 as const, type: '3p_guard' as const },
]) {
  const state = createInitialGameState(`PRESERVE_${cfg.type}`, 'p1', 's1', 'P1', cfg.mode, undefined, cfg.type);
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  state.pawns.blue = [201, 205, 206, 207];
  state.pawns.yellow = [-1, -1, -1, -1];
  state.diceRoll = 6;
  const moves = getValidMovesForCurrentState(state);
  assert.equal(
    moves.length,
    1,
    `[${cfg.type}] Blue home-lane pawn at 201 still moves 6 steps to 207 independently of Yellow`
  );
  assert.equal(moves[0].to, 207);
}
console.log('✅ Non-1v1 modes preserved.');

console.log('\n============================================================================');
console.log('✅ ALL 1v1 3-YELLOW & 4-BLUE DICE-6 RULE TESTS PASSED!');
console.log('============================================================================');
