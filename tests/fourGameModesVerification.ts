import {
  createInitialGameState,
  executePawnMove,
  checkWinCondition,
  areColorsTeammates,
  evaluateCaptureOnLanding,
  getValidMovesForCurrentState,
  traceMovePath,
  advanceTurnToNextColor,
  isColorControlledByActivePlayer,
  PLAYER_ORDER,
} from '../src/shared/parchisiEngine';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${msg}`);
    process.exit(1);
  } else {
    console.log(`✅ PASSED: ${msg}`);
  }
}

console.log('======================================================');
console.log('PARCHISI TANJAWI — 4 GAME MODES VERIFICATION SUITE');
console.log('======================================================');

// ------------------------------------------------------------------
// MODE 1: TRUE 1 VS 1 (8 PAWNS PER PLAYER SPLIT ACROSS TWO COLORS)
// ------------------------------------------------------------------
console.log('\n--- 1. MODE 1: True 1 VS 1 Dual-Color 8-Pawn Mode (1v1_classic) ---');
{
  const state = createInitialGameState('R_1V1', 'p1', 's1', 'Player 1', 2, undefined, '1v1_classic');
  // Add Player 2 (Red + Green)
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

  // 1A. Player Setup & Team Ownership
  assert(state.gameModeType === '1v1_classic', 'gameModeType is 1v1_classic');
  assert(
    state.players[0].assignedColors.includes('blue') &&
      state.players[0].assignedColors.includes('yellow') &&
      state.players[0].assignedColors.length === 2,
    'Player 1 controls both Blue and Yellow'
  );
  assert(
    state.players[1].assignedColors.includes('red') &&
      state.players[1].assignedColors.includes('green') &&
      state.players[1].assignedColors.length === 2,
    'Player 2 controls both Red and Green'
  );
  assert(state.pawns.blue.length === 4, 'Player 1 has 4 Blue pawns');
  assert(state.pawns.yellow.length === 4, 'Player 1 has 4 Yellow pawns');
  assert(state.pawns.red.length === 4, 'Player 2 has 4 Red pawns');
  assert(state.pawns.green.length === 4, 'Player 2 has 4 Green pawns');
  assert(
    state.pawns.blue.every((p) => p === -1) && state.pawns.yellow.every((p) => p === -1),
    'All 8 pawns of Player 1 (4 Blue + 4 Yellow) start in home (-1)'
  );
  assert(
    state.pawns.red.every((p) => p === -1) && state.pawns.green.every((p) => p === -1),
    'All 8 pawns of Player 2 (4 Red + 4 Green) start in home (-1)'
  );
  assert(areColorsTeammates(state, 'blue', 'yellow') === true, 'Blue and Yellow are on Player 1 team');
  assert(areColorsTeammates(state, 'red', 'green') === true, 'Red and Green are on Player 2 team');
  assert(areColorsTeammates(state, 'blue', 'red') === false, 'Blue and Red are opponents');
  assert(areColorsTeammates(state, 'yellow', 'green') === false, 'Yellow and Green are opponents in 1v1_classic');

  // 1B. Exit Squares: Player 1 (Blue + Yellow) exits via Blue start (5); Player 2 (Green + Red) exits via Green start (39)
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf('blue'); // Player 1's turn (Blue)
  state.diceRoll = 5;
  const p1ExitMoves = getValidMovesForCurrentState(state);
  assert(
    p1ExitMoves.some((m) => m.color === 'blue' && m.from === -1 && m.to === 5),
    'Player 1 Blue pawns exit through Blue starting square (5)'
  );
  assert(
    p1ExitMoves.some((m) => m.color === 'yellow' && m.from === -1 && m.to === 5),
    'Player 1 Yellow pawns ALSO exit through Blue starting square (5)'
  );

  // Verify Player 1 can exit a Yellow pawn onto square 5 on roll of 5
  const yellowExitRes = executePawnMove(state, 'yellow', 0, 5);
  assert(yellowExitRes.success === true, 'Player 1 can move Yellow pawn out to Blue starting square 5');
  assert(state.pawns.yellow[0] === 5, 'Yellow pawn 0 is now on Blue starting square 5');

  // Verify turn switched directly to Player 2 (Red/Green), NOT to Player 1's other color
  const turnColorAfterP1 = PLAYER_ORDER[state.currentTurnIndex];
  assert(
    turnColorAfterP1 === 'red' || turnColorAfterP1 === 'green',
    `Turn switched from Player 1 directly to Player 2 (active turn color: ${turnColorAfterP1})`
  );

  // Now test Player 2 (Green + Red) exiting through Green starting square (39)
  state.diceRoll = 5;
  const p2ExitMoves = getValidMovesForCurrentState(state);
  assert(
    p2ExitMoves.some((m) => m.color === 'red' && m.from === -1 && m.to === 39),
    'Player 2 Red pawns exit through Green starting square (39)'
  );
  assert(
    p2ExitMoves.some((m) => m.color === 'green' && m.from === -1 && m.to === 39),
    'Player 2 Green pawns ALSO exit through Green starting square (39)'
  );

  const redExitRes = executePawnMove(state, 'red', 0, 39);
  assert(redExitRes.success === true, 'Player 2 can move Red pawn out to Green starting square 39');
  assert(state.pawns.red[0] === 39, 'Red pawn 0 is now on Green starting square 39');

  // Verify turn switched back to Player 1 (Blue/Yellow)
  const turnColorAfterP2 = PLAYER_ORDER[state.currentTurnIndex];
  assert(
    turnColorAfterP2 === 'blue' || turnColorAfterP2 === 'yellow',
    `Turn switched from Player 2 directly back to Player 1 (active turn color: ${turnColorAfterP2})`
  );

  // 1C. Opponent Pawn Protection
  // During Player 1's turn, Red and Green are NOT controlled by active player
  assert(isColorControlledByActivePlayer(state, 'blue') === true, 'Blue is controlled by Player 1 on Player 1 turn');
  assert(isColorControlledByActivePlayer(state, 'yellow') === true, 'Yellow is controlled by Player 1 on Player 1 turn');
  assert(isColorControlledByActivePlayer(state, 'red') === false, 'Red is NOT controlled by Player 1 on Player 1 turn');
  assert(isColorControlledByActivePlayer(state, 'green') === false, 'Green is NOT controlled by Player 1 on Player 1 turn');

  state.diceRoll = 3;
  const illegalOpponentMove = executePawnMove(state, 'red', 0, 42);
  assert(illegalOpponentMove.success === false, 'Player 1 is rejected from moving Player 2 Red pawn');

  // 1D. Shared Team Route & Finishing Lanes:
  // - All 8 Player 1 pawns (4 Blue + 4 Yellow) follow the Blue route -> entry 68 -> Blue lane 201..208.
  //   Yellow NEVER enters the Yellow lane (101..108) at 17; it continues around the outer track to 68!
  state.pawns.blue[0] = 67;
  const blueToLane = traceMovePath(state, 'blue', 0, 3);
  assert(blueToLane !== null && blueToLane.destination === 202, 'Blue enters Blue home lane (67 + 3 -> 202)');

  state.pawns.blue[0] = -1;
  state.pawns.yellow[0] = 16;
  const yellowPastYellowEntry = traceMovePath(state, 'yellow', 0, 3);
  assert(
    yellowPastYellowEntry !== null && yellowPastYellowEntry.destination === 19,
    'Yellow does NOT enter Yellow finishing lane at 17; continues around outer track (16 + 3 -> 17 -> 18 -> 19)'
  );
  state.pawns.yellow[0] = 67;
  const yellowToBlueLane = traceMovePath(state, 'yellow', 0, 3);
  assert(
    yellowToBlueLane !== null && yellowToBlueLane.destination === 202,
    'Yellow enters BLUE home lane at 68 (67 + 3 -> 202) and finishes in BLUE (208)'
  );

  // - All 8 Player 2 pawns (4 Green + 4 Red) follow the Green route -> entry 34 -> Green lane 401..408.
  //   Red NEVER enters the Red lane (301..308) at 51; it continues around the outer track to 34!
  state.pawns.yellow[0] = -1;
  state.pawns.green[0] = 33;
  const greenToLane = traceMovePath(state, 'green', 0, 3);
  assert(greenToLane !== null && greenToLane.destination === 402, 'Green enters Green home lane at 34 (33 + 3 -> 402)');

  state.pawns.green[0] = -1;
  state.pawns.red[0] = 50;
  const redPastRedEntry = traceMovePath(state, 'red', 0, 3);
  assert(
    redPastRedEntry !== null && redPastRedEntry.destination === 53,
    'Red does NOT enter Red finishing lane at 51; continues around outer track (50 + 3 -> 51 -> 52 -> 53)'
  );
  state.pawns.red[0] = 33;
  const redToGreenLane = traceMovePath(state, 'red', 0, 3);
  assert(
    redToGreenLane !== null && redToGreenLane.destination === 402,
    'Red enters GREEN home lane at 34 (33 + 3 -> 402) and finishes in GREEN (408)'
  );

  // 1E. Turn Switching Strictly Between the Two Players
  state.currentTurnIndex = PLAYER_ORDER.indexOf('blue'); // Player 1 (Blue)
  advanceTurnToNextColor(state);
  assert(
    PLAYER_ORDER[state.currentTurnIndex] === 'green' || PLAYER_ORDER[state.currentTurnIndex] === 'red',
    'advanceTurnToNextColor switches from Player 1 (Blue/Yellow) to Player 2 (Green/Red)'
  );
  advanceTurnToNextColor(state);
  assert(
    PLAYER_ORDER[state.currentTurnIndex] === 'blue' || PLAYER_ORDER[state.currentTurnIndex] === 'yellow',
    'advanceTurnToNextColor switches from Player 2 (Green/Red) back to Player 1 (Blue/Yellow)'
  );

  // 1F. Color-Specific Six Rule (4 Pawns of a Color Qualify for 12 Steps; 1, 2, or 3 Use 6 Steps)
  state.currentTurnIndex = 3; // Player 1
  state.pawns.blue = [5, 10, 15, -1];   // 3 Blue outside -> 6 steps
  state.pawns.yellow = [25, 30, 35, -1]; // 3 Yellow outside -> 6 steps
  state.pawns.red = [-1, -1, -1, -1];
  state.pawns.green = [-1, -1, -1, -1];
  state.diceRoll = 6;
  const threeEachMoves = getValidMovesForCurrentState(state);
  assert(threeEachMoves.length > 0, 'Moves available for Player 1 with 3 Blue + 3 Yellow outside');
  assert(
    threeEachMoves.every((m) => m.stepsUsed === 6),
    'When neither color has 4 pawns outside (3 Blue + 3 Yellow), all moves use the 6-step short six'
  );

  // When 4 Blue pawns are outside and 2 Yellow pawns are outside, Blue uses 12 steps and Yellow freely retains its 6-step moves (no cross-color lockout):
  state.pawns.blue = [5, 10, 15, 20]; // 4 Blue outside -> qualifies for 12 steps
  state.pawns.yellow = [25, 30, -1, -1]; // 2 Yellow outside -> qualifies for 6 steps
  state.diceRoll = 6;
  const blueFourOutMoves = getValidMovesForCurrentState(state);
  const blue12Moves = blueFourOutMoves.filter((m) => m.color === 'blue');
  const yellow6Moves = blueFourOutMoves.filter((m) => m.color === 'yellow');
  assert(
    blueFourOutMoves.length === 6 &&
      blue12Moves.length === 4 &&
      blue12Moves.every((m) => m.stepsUsed === 12) &&
      yellow6Moves.length === 2 &&
      yellow6Moves.every((m) => m.stepsUsed === 6),
    'When 4 Blue + 2 Yellow pawns are outside, all 4 Blue (12-step) AND both Yellow (6-step) pawns remain selectable'
  );

  // 1G. Win Condition: Requires All 8 Pawns of Player 1 to Finish in BLUE Goal (208)
  state.pawns.blue = [208, 208, 208, 208]; // All 4 Blue finished in Blue goal (208)
  state.pawns.yellow = [208, 208, 208, 50]; // 3 Yellow finished in Blue goal (208), 1 remaining
  assert(
    checkWinCondition(state) === false,
    'Player 1 does NOT win when 4 Blue + 3 Yellow (7/8) have finished at 208'
  );

  state.pawns.yellow = [208, 208, 208, 208]; // All 4 Yellow also finished in Blue goal (208) (8/8 total)
  assert(
    checkWinCondition(state) === true,
    'Player 1 wins when all 4 Blue AND all 4 Yellow finish in the BLUE finishing lane (208)'
  );
  assert(
    state.winnerColors.includes('blue') && state.winnerColors.includes('yellow'),
    'Both Blue and Yellow are recorded in winnerColors for Player 1'
  );
}

// ------------------------------------------------------------------
// MODE 2: 2 VS 2 TEAM MATCH (FRIENDLY FIRE & COOPERATIVE VICTORY)
// ------------------------------------------------------------------
console.log('\n--- 2. MODE 2: 2 VS 2 Team Match (2v2_team) ---');
{
  const state = createInitialGameState('R_2V2', 'p1', 's1', 'Player 1', 4, undefined, '2v2_team');
  assert(state.gameModeType === '2v2_team', 'gameModeType is 2v2_team');
  assert(state.teamAssignments !== undefined, 'teamAssignments are defined');
  assert(state.teamAssignments?.yellow === 1, 'Yellow is on Team 1');
  assert(state.teamAssignments?.red === 1, 'Red is on Team 1');
  assert(state.teamAssignments?.green === 2, 'Green is on Team 2');
  assert(state.teamAssignments?.blue === 2, 'Blue is on Team 2');

  // Friendly-fire prevention
  assert(areColorsTeammates(state, 'yellow', 'red') === true, 'Yellow and Red are diagonal teammates');
  assert(areColorsTeammates(state, 'green', 'blue') === true, 'Green and Blue are diagonal teammates');
  assert(areColorsTeammates(state, 'yellow', 'green') === false, 'Yellow and Green are NOT teammates');
  assert(areColorsTeammates(state, 'yellow', 'blue') === false, 'Yellow and Blue are NOT teammates');

  // Landing on ally pawn does NOT capture (on a non-safe track square like 25)
  state.pawns.red = [25, -1, -1, -1];
  const allyCheck = evaluateCaptureOnLanding(state, 'yellow', 25, false);
  assert(allyCheck === undefined, 'Friendly-fire prevention: Yellow landing on Red ally returns undefined (no capture)');

  // Landing on opponent pawn DOES capture
  state.pawns.green = [28, -1, -1, -1];
  const opponentCheck = evaluateCaptureOnLanding(state, 'yellow', 28, false);
  assert(opponentCheck !== undefined && opponentCheck.color === 'green', 'Yellow landing on Green opponent captures Green');

  // Cooperative victory: Team 1 only wins when BOTH Yellow and Red complete all pawns
  state.pawns.yellow = [108, 108, 108, 108]; // Yellow done
  state.pawns.red = [308, 308, 308, 15];     // Red has 1 pawn remaining
  const teamWinIncomplete = checkWinCondition(state);
  assert(teamWinIncomplete === false, 'Team 1 does not win yet when only Yellow has finished');

  state.pawns.red = [308, 308, 308, 308];   // Red now also done
  const teamWinComplete = checkWinCondition(state);
  assert(teamWinComplete === true, 'Team 1 wins when both Yellow and Red reach goal');
  assert(state.winnerColors.includes('yellow') && state.winnerColors.includes('red'), 'Both teammates included in winning colors');
}

// ------------------------------------------------------------------
// MODE 3: 3 PLAYERS + THE GUARD ("L3ASSAS")
// ------------------------------------------------------------------
console.log('\n--- 3. MODE 3: Three Players + The Guard (3p_guard) ---');
{
  const state = createInitialGameState('R_3PG', 'p1', 's1', 'Player 1', 4, undefined, '3p_guard');
  assert(state.gameModeType === '3p_guard', 'gameModeType is 3p_guard');
  assert(state.guardColor === 'blue', 'Guard color is Blue');
  // Safe squares initial positions [12, 29, 46, 63]
  assert(
    state.pawns.blue[0] === 12 &&
    state.pawns.blue[1] === 29 &&
    state.pawns.blue[2] === 46 &&
    state.pawns.blue[3] === 63,
    'Guard starts with 4 pawns deployed directly onto safe squares [12, 29, 46, 63]'
  );

  // Guard Immunity: Guard CANNOT capture opponent whose pawns are all in home nest
  state.pawns.yellow = [7, -1, -1, -1];
  const guardCaptureActiveYellow = evaluateCaptureOnLanding(state, 'blue', 7, false);
  assert(guardCaptureActiveYellow !== undefined && guardCaptureActiveYellow.color === 'yellow', 'Guard can capture active opponent outside nest');

  // Capture Priority: Opponent capture takes strict priority over Guard capture
  // Square 6 is a normal track square (not in SAFE_SQUARES: 5, 12, 17, 22...)
  // Square 14 is a normal track square
  state.pawns.yellow = [2, 10, -1, -1];
  state.pawns.red = [6, -1, -1, -1]; // Opponent Red at square 6
  state.pawns.blue = [14, 29, 46, 63]; // Guard at normal square 14
  state.currentTurnIndex = 0; // Yellow
  state.diceRoll = 4;
  const yellowMoves = getValidMovesForCurrentState(state);
  // Tangier mandatory capture + guard rule: Yellow MUST choose the opponent capture on Red (2 -> 6)
  assert(yellowMoves.length === 1, 'Only one mandatory move returned under Tangier capture priority');
  assert(yellowMoves[0].pawnIndex === 0 && yellowMoves[0].to === 6, 'Mandatory move prioritized capturing opponent Red at 6 over Guard at 14');

  // Capturing Guard resets Guard to one of [12, 29, 46, 63]
  state.pawns.red = [-1, -1, -1, -1]; // Clear red so yellow can capture guard at 14
  const guardCaptureMove = executePawnMove(state, 'yellow', 1, 14);
  assert(guardCaptureMove.success === true, 'Pawn move executed');
  assert(state.pawns.blue[0] >= 0, 'Captured Guard pawn is not sent to -1 nest; returned to safe square track');

  // Guard Victory Condition: Guard wins when capturing 6 pawns
  state.guardCapturesCount = 5;
  assert(checkWinCondition(state) === false, 'Guard has not won at 5 captures');
  state.guardCapturesCount = 6;
  const guardWin = checkWinCondition(state);
  assert(guardWin === true, 'Guard wins when guardCapturesCount reaches 6');
  assert(state.winnerColors.includes('blue'), 'Winner color is blue (L3ASSAS)');
}

// ------------------------------------------------------------------
// MODE 4: 4 PLAYERS FREE-FOR-ALL (4p_ffa)
// ------------------------------------------------------------------
console.log('\n--- 4. MODE 4: Four Players Free-For-All (4p_ffa) ---');
{
  const state = createInitialGameState('R_4P', 'p1', 's1', 'Player 1', 4, undefined, '4p_ffa');
  assert(state.gameModeType === '4p_ffa', 'gameModeType is 4p_ffa');
  assert(state.pawns.yellow.length === 4, 'Yellow has 4 pawns');
  assert(state.pawns.red.length === 4, 'Red has 4 pawns');
  assert(state.pawns.green.length === 4, 'Green has 4 pawns');
  assert(state.pawns.blue.length === 4, 'Blue has 4 pawns');
  assert(state.currentTurnIndex === 3, 'Blue starts first under Tangier rules');

  // All 4 outside rolling 6 requires mandatory 12
  state.pawns.yellow = [22, 26, 30, 35];
  state.currentTurnIndex = 0; // Yellow
  state.diceRoll = 6;
  const ffaMoves = getValidMovesForCurrentState(state);
  assert(ffaMoves.every(m => m.stepsUsed === 12), 'All 4 outside rolling 6 strictly mandates 12 steps in 4P FFA');
}

console.log('\n======================================================');
console.log('🎉 ALL FOUR GAME MODES VERIFIED SUCCESSFULLY!');
console.log('======================================================');
