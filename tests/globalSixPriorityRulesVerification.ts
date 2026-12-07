import {
  COLOR_CONFIG,
  GameModeType,
  GameRoomState,
  PLAYER_ORDER,
  PlayerColor,
  createInitialGameState,
  executePawnMove,
  getValidMovesForCurrentState,
} from '../src/shared/parchisiEngine';

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${msg}`);
    failed++;
  } else {
    console.log(`✅ PASSED: ${msg}`);
    passed++;
  }
}

function makeRoom(modeType: GameModeType): GameRoomState {
  if (modeType === '1v1_classic') {
    const state = createInitialGameState('G6_1V1', 'p1', 's1', 'Player 1', 2, undefined, '1v1_classic');
    state.players.push({
      playerId: 'p2',
      socketId: 's2',
      name: 'Player 2',
      assignedColors: ['red', 'green'],
      connected: true,
      isHost: false,
      isBot: true,
      isReady: true,
      capturesCount: 0,
    });
    state.status = 'PLAYING';
    return state;
  }

  if (modeType === '2v2_team') {
    const state = createInitialGameState('G6_2V2', 'p1', 's1', 'Player 1', 4, undefined, '2v2_team');
    state.players = [
      {
        playerId: 'p1',
        socketId: 's1',
        name: 'Yellow Human',
        assignedColors: ['yellow'],
        connected: true,
        isHost: true,
        isReady: true,
        capturesCount: 0,
      },
      {
        playerId: 'p2',
        socketId: 's2',
        name: 'Green Opp',
        assignedColors: ['green'],
        connected: true,
        isHost: false,
        isBot: true,
        isReady: true,
        capturesCount: 0,
      },
      {
        playerId: 'p3',
        socketId: 's3',
        name: 'Red Mate',
        assignedColors: ['red'],
        connected: true,
        isHost: false,
        isBot: true,
        isReady: true,
        capturesCount: 0,
      },
      {
        playerId: 'p4',
        socketId: 's4',
        name: 'Blue Opp',
        assignedColors: ['blue'],
        connected: true,
        isHost: false,
        isBot: true,
        isReady: true,
        capturesCount: 0,
      },
    ];
    state.teamAssignments = { yellow: 1, red: 1, green: 2, blue: 2 };
    state.status = 'PLAYING';
    return state;
  }

  if (modeType === '3p_guard') {
    const state = createInitialGameState('G6_3PG', 'p1', 's1', 'Player 1', 3, undefined, '3p_guard');
    state.players.push(
      {
        playerId: 'p2',
        socketId: 's2',
        name: 'Green Bot',
        assignedColors: ['green'],
        connected: true,
        isHost: false,
        isBot: true,
        isReady: true,
        capturesCount: 0,
      },
      {
        playerId: 'p3',
        socketId: 's3',
        name: 'Red Bot',
        assignedColors: ['red'],
        connected: true,
        isHost: false,
        isBot: true,
        isReady: true,
        capturesCount: 0,
      }
    );
    state.status = 'PLAYING';
    return state;
  }

  const state = createInitialGameState('G6_4P', 'p1', 's1', 'Player 1', 4, undefined, '4p_ffa');
  state.players.push(
    {
      playerId: 'p2',
      socketId: 's2',
      name: 'Green Bot',
      assignedColors: ['green'],
      connected: true,
      isHost: false,
      isBot: true,
      isReady: true,
      capturesCount: 0,
    },
    {
      playerId: 'p3',
      socketId: 's3',
      name: 'Red Bot',
      assignedColors: ['red'],
      connected: true,
      isHost: false,
      isBot: true,
      isReady: true,
      capturesCount: 0,
    },
    {
      playerId: 'p4',
      socketId: 's4',
      name: 'Blue Bot',
      assignedColors: ['blue'],
      connected: true,
      isHost: false,
      isBot: true,
      isReady: true,
      capturesCount: 0,
    }
  );
  state.status = 'PLAYING';
  return state;
}

console.log('==================================================================');
console.log('PARCHISI CHAMALI — GLOBAL ROLL-6 CAPTURE & LONG-6 PRIORITY SUITE');
console.log('==================================================================');

// ------------------------------------------------------------------
// 1. EXACT USER EXAMPLE (1v1): 4 Blue out (incl. stacked pair) + 2 Yellow out
//    Yellow has SHORT 6 capture ('Short' -> gets re-roll), Blue has LONG 6 capture ('Long' -> NO re-roll)
//    -> BOTH captures enabled so player can tactically choose; non-capture stacked pair disabled!
// ------------------------------------------------------------------
console.log('\n--- 1. Exact User Example (1v1): Both SHORT & LONG captures selectable; non-captures disabled; Short=re-roll, Long=no re-roll ---');
{
  const state = makeRoom('1v1_classic');
  state.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  state.diceRoll = 6;
  state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  // 4 Blue pawns out (all on distinct squares: 4, 8, 10, 14 — no barrier)
  state.pawns.blue = [4, 8, 10, 14];
  // 2 Yellow pawns out (one at 30, 6 steps from 36)
  state.pawns.yellow = [30, 40, -1, -1];
  // Opponent pawns: Red at 36 (SHORT 6 target for Yellow 30->36), Green at 26 (LONG 6 target for Blue 14->26)
  state.pawns.red = [36, -1, -1, -1];
  state.pawns.green = [26, -1, -1, -1];

  const validMoves = getValidMovesForCurrentState(state);
  assert(
    validMoves.length === 2 &&
      validMoves.some((m) => m.color === 'yellow' && m.pawnIndex === 0 && m.stepsUsed === 6 && m.to === 36 && m.isCaptureMove) &&
      validMoves.some((m) => m.color === 'blue' && m.pawnIndex === 3 && m.stepsUsed === 12 && m.to === 26 && m.isCaptureMove),
    'Both Yellow SHORT 6 capture (30->36) and Blue LONG 6 capture (14->26) are enabled for tactical choice'
  );
  assert(
    !validMoves.some((m) => !m.isCaptureMove),
    'All non-capturing moves (Blue at 4, 8, 10) are disabled when captures exist'
  );

  // Reject non-capturing Blue pawn 0 attempt cleanly
  const rejectNonCap = executePawnMove(state, 'blue', 0, 16);
  assert(
    rejectNonCap.success === false && !rejectNonCap.penaltyTriggered,
    'Bypassing capture with non-capturing Blue pawn 0 move is rejected cleanly'
  );
  assert(state.pawns.blue[0] === 4, 'Blue pawn 0 stays at 4');

  // Branch A: Choosing Blue LONG 6 capture succeeds -> +20 bonus, NO re-roll
  const longBranch: GameRoomState = JSON.parse(JSON.stringify(state));
  const execLong = executePawnMove(longBranch, 'blue', 3, 26);
  assert(execLong.success === true && execLong.captured === true, 'Player can freely pick Blue LONG 6 capture');
  assert(longBranch.extraRollPendingAfterBonus === false, 'Blue LONG-state capture does NOT earn re-roll');
  const execLongBonus = executePawnMove(longBranch, 'blue', 2, 30);
  assert(execLongBonus.extraRollGranted === false, 'No re-roll granted after Blue LONG-state capture +20 bonus');

  // Branch B: Choosing Yellow SHORT 6 capture succeeds -> +20 bonus AND re-roll
  const execShort = executePawnMove(state, 'yellow', 0, 36);
  assert(execShort.success === true, 'Yellow SHORT 6 capture executes successfully');
  assert(state.pawns.yellow[0] === 36, 'Yellow pawn moved to square 36');
  assert(state.pawns.red[0] === -1, 'Captured Red pawn returned to nest (-1)');
  assert(state.extraRollPendingAfterBonus === true, 'Yellow SHORT-state capture earns re-roll after +20 bonus');
  const execShortBonus = executePawnMove(state, 'yellow', 1, 60);
  assert(execShortBonus.extraRollGranted === true, 'Re-roll granted after Yellow SHORT-state capture +20 bonus');
}

// ------------------------------------------------------------------
// 2. BOTH SHORT 6 & LONG 6 CAPTURES AVAILABLE across 4p_ffa, 2v2_team, 3p_guard
//    Both captures selectable; non-captures disabled!
// ------------------------------------------------------------------
console.log('\n--- 2. Both SHORT & LONG captures remain selectable while non-captures disabled across 4p_ffa, 2v2_team, 3p_guard ---');
for (const mode of ['4p_ffa', '2v2_team', '3p_guard'] as GameModeType[]) {
  const state = makeRoom(mode);
  state.currentTurnIndex = PLAYER_ORDER.indexOf('yellow');
  state.diceRoll = 6;
  state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };

  // Yellow has 4 pawns outside (all on distinct squares, no barrier):
  // - pawn 0 at 24: Green barrier at 32 blocks 12-step path (24->36), so pawn 0 falls back to 6-step SHORT capture at 30!
  // - pawn 1 at 40: valid 12-step LONG capture at 52!
  // - pawns 2, 3 at distinct non-capturing squares 25 and 27 (25->37, 27->39)
  state.pawns.yellow = [24, 40, 25, 27];
  state.pawns.green = [32, 32, -1, -1];
  state.pawns.red = [30, 52, -1, -1];
  if (mode === '2v2_team') {
    state.pawns.red = [-1, -1, -1, -1];
    state.pawns.blue = [30, 52, -1, -1];
  } else {
    state.pawns.blue = mode === '3p_guard' ? [12, 29, 46, 63] : [-1, -1, -1, -1];
  }

  const validMoves = getValidMovesForCurrentState(state);
  assert(
    validMoves.length === 2 &&
      validMoves.some((m) => m.color === 'yellow' && m.pawnIndex === 0 && m.stepsUsed === 6 && m.to === 30 && m.isCaptureMove) &&
      validMoves.some((m) => m.color === 'yellow' && m.pawnIndex === 1 && m.stepsUsed === 12 && m.to === 52 && m.isCaptureMove),
    `[${mode}] Offers BOTH valid captures (24->30 and 40->52) and disables non-capturing pawns`
  );

  const rejectNonCap = executePawnMove(state, 'yellow', 2, 37);
  assert(
    rejectNonCap.success === false && !rejectNonCap.penaltyTriggered,
    `[${mode}] Rejects non-capturing move when captures exist`
  );

  const execShort = executePawnMove(state, 'yellow', 0, 30);
  assert(execShort.success === true, `[${mode}] Executes chosen capture cleanly`);
}

// ------------------------------------------------------------------
// 3. MULTIPLE CAPTURES (BOTH SHORT 6 AND LONG 6): Player can choose ANY capture; non-captures disabled
// ------------------------------------------------------------------
console.log('\n--- 3. All valid captures (2 SHORT 6 + 1 LONG 6) remain selectable while non-captures disabled ---');
{
  const state = makeRoom('4p_ffa');
  state.currentTurnIndex = PLAYER_ORDER.indexOf('yellow');
  state.diceRoll = 6;
  state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };

  // Yellow has 4 pawns outside:
  // - pawn 0 at 24 (blocked by Red barrier at 32 -> SHORT 6 capture of Green at 30)
  // - pawn 1 at 58 (blocked by Red barrier at 66 -> SHORT 6 capture of Green at 64)
  // - pawn 2 at 40 (LONG 6 capture of Blue at 52)
  // - pawn 3 at 25 (non-capture)
  state.pawns.yellow = [24, 58, 40, 25];
  state.pawns.red = [32, 32, 66, 66];
  state.pawns.green = [30, 64, -1, -1];
  state.pawns.blue = [52, -1, -1, -1];

  const validMoves = getValidMovesForCurrentState(state);
  assert(
    validMoves.length === 3 &&
      validMoves.every((m) => m.isCaptureMove) &&
      validMoves.some((m) => m.pawnIndex === 0 && m.to === 30) &&
      validMoves.some((m) => m.pawnIndex === 1 && m.to === 64) &&
      validMoves.some((m) => m.pawnIndex === 2 && m.to === 52),
    'All 3 valid captures (24->30, 58->64, 40->52) are selectable while non-capturing pawn 3 is disabled'
  );

  // Execute second SHORT 6 capture option
  const execSecond = executePawnMove(state, 'yellow', 1, 64);
  assert(execSecond.success === true && state.pawns.yellow[1] === 64 && state.pawns.green[1] === -1, 'Player can freely pick second SHORT 6 capture');
}

// ------------------------------------------------------------------
// 4. LONG 6 CAPTURE ALLOWED & MANDATORY WHEN NO SHORT 6 CAPTURE EXISTS
// ------------------------------------------------------------------
console.log('\n--- 4. LONG 6 capture allowed & mandatory when NO SHORT 6 capture exists (all 4 modes) ---');
for (const mode of ['1v1_classic', '2v2_team', '3p_guard', '4p_ffa'] as GameModeType[]) {
  const state = makeRoom(mode);
  const activeColor: PlayerColor = mode === '1v1_classic' ? 'blue' : 'yellow';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(activeColor);
  state.diceRoll = 6;
  state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };

  if (mode === '1v1_classic') {
    state.pawns.blue = [4, 8, 10, 14];
    state.pawns.yellow = [30, -1, -1, -1];
    state.pawns.red = [26, -1, -1, -1]; // 12 steps from Blue 14 (no SHORT 6 captures exist)
    state.pawns.green = [-1, -1, -1, -1];
  } else {
    state.pawns.yellow = [22, 40, 25, 27];
    state.pawns.red = mode === '2v2_team' ? [-1, -1, -1, -1] : [52, -1, -1, -1];
    state.pawns.blue = mode === '2v2_team' ? [52, -1, -1, -1] : mode === '3p_guard' ? [12, 29, 46, 63] : [-1, -1, -1, -1];
    state.pawns.green = [-1, -1, -1, -1];
  }

  const expectedPawnIdx = mode === '1v1_classic' ? 3 : 1;
  const expectedTo = mode === '1v1_classic' ? 26 : 52;
  const validMoves = getValidMovesForCurrentState(state);
  assert(
    validMoves.length === 1 &&
      validMoves[0].color === activeColor &&
      validMoves[0].pawnIndex === expectedPawnIdx &&
      validMoves[0].stepsUsed === 12 &&
      validMoves[0].to === expectedTo &&
      validMoves[0].isCaptureMove === true,
    `[${mode}] LONG 6 capture (${expectedTo}, 12 steps) is offered and mandatory when no SHORT 6 capture exists`
  );

  const execLong = executePawnMove(state, activeColor, expectedPawnIdx, expectedTo);
  assert(execLong.success === true, `[${mode}] LONG 6 capture executes successfully`);
}

// ------------------------------------------------------------------
// 5. GLOBAL RULE 2: MANDATORY LONG 6 OVER SHORT 6 HOME-LANE / GOAL ENTRY (ALL 4 MODES)
// ------------------------------------------------------------------
console.log('\n--- 5. Global Rule 2: Mandatory LONG 6 overrides SHORT 6 home-lane/goal entry (all 4 modes) ---');
for (const mode of ['1v1_classic', '2v2_team', '3p_guard', '4p_ffa'] as GameModeType[]) {
  const activeColor: PlayerColor = mode === '1v1_classic' ? 'blue' : 'yellow';
  const cfg = COLOR_CONFIG[activeColor];
  // Entry cell: Blue=68 (63->201/207, 64->202/208, 65->203/overshoot), Yellow=17 (12->101/107, 13->102/108, 14->103/overshoot)
  const cell6ToLane1_12ToLane7 = activeColor === 'blue' ? 63 : 12;
  const cell6ToLane2_12ToGoal = activeColor === 'blue' ? 64 : 13;
  const cell6ToLane3_12Overshoots = activeColor === 'blue' ? 65 : 14;
  const lane1 = cfg.homeLaneStart; // 201 or 101
  const lane2 = cfg.homeLaneStart + 1; // 202 or 102
  const lane3 = cfg.homeLaneStart + 2; // 203 or 103
  const lane7 = cfg.homeLaneStart + 6; // 207 or 107
  const goal = cfg.homePitch; // 208 or 108

  // 5A. 6 steps enters home lane (lane1), 12 steps lands on lane7 -> MUST force 12 steps!
  {
    const state = makeRoom(mode);
    state.currentTurnIndex = PLAYER_ORDER.indexOf(activeColor);
    state.diceRoll = 6;
    state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
    state.pawns[activeColor] = [cell6ToLane1_12ToLane7, 25, 26, 27];
    if (mode === '3p_guard') state.pawns.blue = [12, 29, 46, 63];

    const validMoves = getValidMovesForCurrentState(state);
    const pawn0Moves = validMoves.filter((m) => m.color === activeColor && m.pawnIndex === 0);
    assert(
      pawn0Moves.length === 1 && pawn0Moves[0].stepsUsed === 12 && pawn0Moves[0].to === lane7,
      `[${mode}] Pawn at ${cell6ToLane1_12ToLane7} ONLY offers 12-step LONG 6 (${lane7}), NEVER 6-step home-lane entry (${lane1})`
    );

    const rejectShortEntry = executePawnMove(state, activeColor, 0, lane1);
    assert(
      rejectShortEntry.success === false && !rejectShortEntry.penaltyTriggered,
      `[${mode}] Rejects 6-step home-lane entry (${lane1}) when 12-step (${lane7}) is available`
    );

    const execLongEntry = executePawnMove(state, activeColor, 0, lane7);
    assert(
      execLongEntry.success === true && state.pawns[activeColor][0] === lane7,
      `[${mode}] Executes 12-step LONG 6 into ${lane7} cleanly`
    );
  }

  // 5B. 6 steps enters home lane (lane2), 12 steps lands directly in goal (homePitch) -> MUST force 12 steps!
  {
    const state = makeRoom(mode);
    state.currentTurnIndex = PLAYER_ORDER.indexOf(activeColor);
    state.diceRoll = 6;
    state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
    state.pawns[activeColor] = [cell6ToLane2_12ToGoal, 25, 26, 27];
    if (mode === '3p_guard') state.pawns.blue = [12, 29, 46, 63];

    const validMoves = getValidMovesForCurrentState(state);
    const pawn0Moves = validMoves.filter((m) => m.color === activeColor && m.pawnIndex === 0);
    assert(
      pawn0Moves.length === 1 && pawn0Moves[0].stepsUsed === 12 && pawn0Moves[0].to === goal,
      `[${mode}] Pawn at ${cell6ToLane2_12ToGoal} ONLY offers 12-step LONG 6 to goal (${goal}), NEVER 6-step (${lane2})`
    );

    const rejectShortEntry = executePawnMove(state, activeColor, 0, lane2);
    assert(
      rejectShortEntry.success === false && !rejectShortEntry.penaltyTriggered,
      `[${mode}] Rejects 6-step (${lane2}) when 12-step goal (${goal}) is available`
    );

    const execLongGoal = executePawnMove(state, activeColor, 0, goal);
    assert(
      execLongGoal.success === true && state.pawns[activeColor][0] === goal,
      `[${mode}] Executes 12-step LONG 6 into goal (${goal}) cleanly`
    );
  }

  // 5C. 12 steps overshoots goal -> 6-step home-lane entry (lane3) IS allowed!
  {
    const state = makeRoom(mode);
    state.currentTurnIndex = PLAYER_ORDER.indexOf(activeColor);
    state.diceRoll = 6;
    state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
    state.pawns[activeColor] = [cell6ToLane3_12Overshoots, 25, 26, 27];
    if (mode === '3p_guard') state.pawns.blue = [12, 29, 46, 63];

    const validMoves = getValidMovesForCurrentState(state);
    const pawn0Moves = validMoves.filter((m) => m.color === activeColor && m.pawnIndex === 0);
    assert(
      pawn0Moves.length === 1 && pawn0Moves[0].stepsUsed === 6 && pawn0Moves[0].to === lane3,
      `[${mode}] When 12 steps overshoots from ${cell6ToLane3_12Overshoots}, 6-step home-lane entry (${lane3}) IS offered`
    );

    const execShortEntry = executePawnMove(state, activeColor, 0, lane3);
    assert(
      execShortEntry.success === true && state.pawns[activeColor][0] === lane3,
      `[${mode}] Executes 6-step home-lane entry (${lane3}) when 12 steps overshoots`
    );
  }

  // 5D. Pawn ALREADY inside home lane (lane1 -> lane7 with 6 steps):
  // When other outer-track pawns DO have legal 12-step moves, 12-step moves take priority (Case 42.3);
  // when NO outer-track pawn has a valid 12-step move (all pawns in home lane / overshooting), 6-step home-lane move succeeds!
  {
    const statePriority12 = makeRoom(mode);
    statePriority12.currentTurnIndex = PLAYER_ORDER.indexOf(activeColor);
    statePriority12.diceRoll = 6;
    statePriority12.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
    statePriority12.pawns[activeColor] = [lane1, 25, 26, 27];
    if (mode === '3p_guard') statePriority12.pawns.blue = [12, 29, 46, 63];

    const valid12 = getValidMovesForCurrentState(statePriority12);
    assert(
      valid12.length > 0 && valid12.every((m) => m.stepsUsed === 12),
      `[${mode}] With pawn in home lane (${lane1}) and outer pawns able to move 12, 12-step moves are prioritized`
    );

    const stateHomeLaneOnly = makeRoom(mode);
    stateHomeLaneOnly.currentTurnIndex = PLAYER_ORDER.indexOf(activeColor);
    stateHomeLaneOnly.diceRoll = 6;
    stateHomeLaneOnly.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
    stateHomeLaneOnly.pawns[activeColor] = [lane1, lane1 + 3, lane1 + 4, lane1 + 5];
    if (mode === '3p_guard') stateHomeLaneOnly.pawns.blue = [12, 29, 46, 63];

    const validMoves = getValidMovesForCurrentState(stateHomeLaneOnly);
    const pawn0Moves = validMoves.filter((m) => m.color === activeColor && m.pawnIndex === 0);
    assert(
      pawn0Moves.length === 1 && pawn0Moves[0].stepsUsed === 6 && pawn0Moves[0].to === lane7,
      `[${mode}] Pawn already in home lane (${lane1}) moves 6 steps to ${lane7} when no 12-step move is available`
    );

    const execHomeLane = executePawnMove(stateHomeLaneOnly, activeColor, 0, lane7);
    assert(execHomeLane.success === true && stateHomeLaneOnly.pawns[activeColor][0] === lane7, `[${mode}] Home-lane 6-step move succeeds`);
  }
}

// ------------------------------------------------------------------
// 6. NORMAL MOVEMENT PRESERVED WHEN NEITHER CAPTURE EXISTS (ALL 4 MODES)
// ------------------------------------------------------------------
console.log('\n--- 6. Normal movement rules preserved when neither SHORT nor LONG capture exists ---');
for (const mode of ['1v1_classic', '2v2_team', '3p_guard', '4p_ffa'] as GameModeType[]) {
  const state = makeRoom(mode);
  const activeColor: PlayerColor = mode === '1v1_classic' ? 'blue' : 'yellow';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(activeColor);
  state.diceRoll = 6;
  state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  // Only 2 pawns out -> normal 6-step movement
  state.pawns[activeColor] = [25, 40, -1, -1];
  if (mode === '3p_guard') state.pawns.blue = [12, 29, 46, 63];

  const validMoves = getValidMovesForCurrentState(state);
  assert(
    validMoves.length === 2 && validMoves.every((m) => m.stepsUsed === 6 && !m.isCaptureMove),
    `[${mode}] Normal 6-step movement preserved with 2 pawns out and no captures`
  );
}

// ------------------------------------------------------------------
// 7. STRICT ROLL-6 BARRIER VS CAPTURE ORDER OF OPERATIONS (PRIORITY 1 > 2 > 3)
// ------------------------------------------------------------------
console.log('\n--- 7. Strict Roll-6 Barrier vs Capture Hierarchy (Fat7a+9atla > Fat7a > 9atla) ---');
{
  // Priority 1 (Fat7a + 9atla) beats other barriers AND standalone captures
  const sP1 = makeRoom('1v1_classic');
  sP1.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  sP1.diceRoll = 6;
  sP1.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  sP1.pawns.blue = [14, 14, 48, 50]; // Barrier 1 at 14 -> 26 captures Red[0]; standalone 50 -> 62 captures Red[1]
  sP1.pawns.yellow = [34, 34, -1, -1]; // Barrier 2 at 34 -> 40 (no capture)
  sP1.pawns.red = [26, 62, -1, -1];

  const p1Moves = getValidMovesForCurrentState(sP1);
  assert(
    p1Moves.length === 2 && p1Moves.every((m) => m.from === 14 && m.breaksBlock && m.isCaptureMove),
    'Priority 1 (Fat7a+9atla) overrides non-capturing barrier at 34 and standalone capture at 50'
  );

  // Priority 2 (Fat7a) overrides standalone captures across all 4 modes
  for (const mode of ['1v1_classic', '2v2_team', '3p_guard', '4p_ffa'] as GameModeType[]) {
    const sP2 = makeRoom(mode);
    const activeColor: PlayerColor = mode === '1v1_classic' ? 'blue' : 'yellow';
    sP2.currentTurnIndex = PLAYER_ORDER.indexOf(activeColor);
    sP2.diceRoll = 6;
    sP2.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
    sP2.pawns[activeColor] = [22, 22, 40, 50]; // Non-capturing barrier at 22; standalone 50->62 would capture!
    if (mode === '2v2_team') {
      sP2.pawns.blue = [62, -1, -1, -1];
    } else {
      sP2.pawns.red = [62, -1, -1, -1];
      if (mode === '3p_guard') sP2.pawns.blue = [12, 29, 46, 63];
    }

    const p2Moves = getValidMovesForCurrentState(sP2);
    assert(
      p2Moves.length === 2 && p2Moves.every((m) => m.from === 22 && m.breaksBlock && !m.isCaptureMove),
      `[${mode}] Priority 2 (Fat7a) disables standalone capture (50->62) and forces opening barrier at 22`
    );
  }

  // Priority 2 sub-priority: Long Barrier (Fat7a Twila, 12 steps) strictly overrides Short Barrier (Fat7a Qsira, 6 steps)
  const sLvs = makeRoom('1v1_classic');
  sLvs.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  sLvs.diceRoll = 6;
  sLvs.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  sLvs.pawns.blue = [14, 14, 48, 52]; // 4 Blue out -> Long Barrier at 14 (12 steps)
  sLvs.pawns.yellow = [34, 34, -1, -1]; // 2 Yellow out -> Short Barrier at 34 (6 steps)
  const lvsMoves = getValidMovesForCurrentState(sLvs);
  assert(
    lvsMoves.length === 2 && lvsMoves.every((m) => m.color === 'blue' && m.stepsUsed === 12 && m.breaksBlock),
    'Priority 2 Sub-priority: Long Barrier (Blue 12-step) strictly overrides Short Barrier (Yellow 6-step)'
  );
  const rejectShortBar = executePawnMove(sLvs, 'yellow', 0, 40);
  assert(
    rejectShortBar.success === false && !rejectShortBar.penaltyTriggered,
    'Short Barrier rejected cleanly when Long Barrier is available'
  );
}

console.log('\n==================================================================');
console.log(`SUMMARY: ${passed} passed, ${failed} failed`);
console.log('==================================================================');
if (failed > 0) {
  process.exit(1);
}
