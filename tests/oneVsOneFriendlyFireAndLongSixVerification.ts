import { io as createClient, Socket } from 'socket.io-client';
import {
  createInitialGameState,
  executePawnMove,
  checkWinCondition,
  areColorsTeammates,
  areColorsOpponents,
  getTeamOwnerForColor,
  isColorEligibleForLongSix,
  evaluateCaptureOnLanding,
  getValidMovesForCurrentState,
  traceMovePath,
  GameRoomState,
} from '../src/shared/parchisiEngine';

let passedCount = 0;
let failedCount = 0;

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${msg}`);
    failedCount++;
    process.exit(1);
  } else {
    console.log(`✅ PASSED: ${msg}`);
    passedCount++;
  }
}

function create1v1State(): GameRoomState {
  const state = createInitialGameState('R_1V1_TEST', 'p1', 's1', 'Player 1', 2, undefined, '1v1_classic');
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
  state.currentTurnIndex = 3; // Player 1's turn (Blue/Yellow)
  return state;
}

async function runVerification() {
  console.log('===================================================================');
  console.log('PARCHISI TANJAWI 1V1 — FRIENDLY-FIRE, CAPTURE BONUS & LONG-SIX TESTS');
  console.log('===================================================================');

  // ------------------------------------------------------------------
  // 0. AUTHORITATIVE TEAM OWNERSHIP FUNCTION
  // ------------------------------------------------------------------
  console.log('\n--- 0. Authoritative Team Ownership ---');
  {
    const state = create1v1State();
    assert(getTeamOwnerForColor('blue') === 'player1', 'BLUE belongs to player1');
    assert(getTeamOwnerForColor('yellow') === 'player1', 'YELLOW belongs to player1');
    assert(getTeamOwnerForColor('red') === 'player2', 'RED belongs to player2');
    assert(getTeamOwnerForColor('green') === 'player2', 'GREEN belongs to player2');

    assert(areColorsTeammates(state, 'blue', 'yellow') === true, 'BLUE and YELLOW are teammates');
    assert(areColorsTeammates(state, 'yellow', 'blue') === true, 'YELLOW and BLUE are teammates');
    assert(areColorsTeammates(state, 'red', 'green') === true, 'RED and GREEN are teammates');
    assert(areColorsTeammates(state, 'green', 'red') === true, 'GREEN and RED are teammates');

    assert(areColorsOpponents(state, 'blue', 'red') === true, 'BLUE and RED are opponents');
    assert(areColorsOpponents(state, 'blue', 'green') === true, 'BLUE and GREEN are opponents');
    assert(areColorsOpponents(state, 'yellow', 'red') === true, 'YELLOW and RED are opponents');
    assert(areColorsOpponents(state, 'yellow', 'green') === true, 'YELLOW and GREEN are opponents');
  }

  // ------------------------------------------------------------------
  // 1-4. PREVENT FRIENDLY-FIRE (ON TRACK & ON ROLL-OF-5 START SQUARE)
  // ------------------------------------------------------------------
  console.log('\n--- 1-4. Prevent Friendly-Fire (BLUE/YELLOW & RED/GREEN) ---');
  {
    // Test 1: BLUE cannot capture YELLOW (on normal track square 60 or on start square 56)
    const state1 = create1v1State();
    state1.pawns.blue = [57, -1, -1, -1];
    state1.pawns.yellow = [60, -1, -1, -1];
    state1.diceRoll = 3;
    assert(
      evaluateCaptureOnLanding(state1, 'blue', 60, false) === undefined,
      '1a. evaluateCaptureOnLanding: BLUE landing on YELLOW at square 60 returns undefined (no friendly-fire)'
    );
    const blueMoveOntoYellow = executePawnMove(state1, 'blue', 0, 60);
    assert(blueMoveOntoYellow.success === true, '1b. BLUE can land on the same square (60) as friendly YELLOW');
    assert(!blueMoveOntoYellow.captured, '1c. BLUE landing on YELLOW does NOT flag captured');
    assert(state1.pawns.blue[0] === 60 && state1.pawns.yellow[0] === 60, '1d. Both BLUE and YELLOW occupy square 60 safely (YELLOW not sent home)');
    assert(state1.players[0].capturesCount === 0 && state1.pendingBonus === 0, '1e. Zero capture bonus or capturesCount awarded for friendly landing');

    // Test 2: YELLOW cannot capture BLUE (on normal track square 60)
    const state2 = create1v1State();
    state2.pawns.yellow = [57, -1, -1, -1];
    state2.pawns.blue = [60, -1, -1, -1];
    state2.diceRoll = 3;
    assert(
      evaluateCaptureOnLanding(state2, 'yellow', 60, false) === undefined,
      '2a. evaluateCaptureOnLanding: YELLOW landing on BLUE at square 60 returns undefined (no friendly-fire)'
    );
    const yellowMoveOntoBlue = executePawnMove(state2, 'yellow', 0, 60);
    assert(yellowMoveOntoBlue.success === true, '2b. YELLOW can land on the same square (60) as friendly BLUE');
    assert(!yellowMoveOntoBlue.captured, '2c. YELLOW landing on BLUE does NOT flag captured');
    assert(state2.pawns.yellow[0] === 60 && state2.pawns.blue[0] === 60, '2d. Both YELLOW and BLUE occupy square 60 safely (BLUE not sent home)');
    assert(state2.players[0].capturesCount === 0 && state2.pendingBonus === 0, '2e. Zero capture bonus or capturesCount awarded for friendly landing');

    // Test 3: RED cannot capture GREEN (on normal track square 26)
    const state3 = create1v1State();
    state3.currentTurnIndex = 1; // Player 2's turn (Red/Green)
    state3.pawns.red = [23, -1, -1, -1];
    state3.pawns.green = [26, -1, -1, -1];
    state3.diceRoll = 3;
    assert(
      evaluateCaptureOnLanding(state3, 'red', 26, false) === undefined,
      '3a. evaluateCaptureOnLanding: RED landing on GREEN at square 26 returns undefined (no friendly-fire)'
    );
    const redMoveOntoGreen = executePawnMove(state3, 'red', 0, 26);
    assert(redMoveOntoGreen.success === true, '3b. RED can land on the same square (26) as friendly GREEN');
    assert(!redMoveOntoGreen.captured, '3c. RED landing on GREEN does NOT flag captured');
    assert(state3.pawns.red[0] === 26 && state3.pawns.green[0] === 26, '3d. Both RED and GREEN occupy square 26 safely (GREEN not sent home)');
    assert(state3.players[1].capturesCount === 0 && state3.pendingBonus === 0, '3e. Zero capture bonus or capturesCount awarded for friendly landing');

    // Test 4: GREEN cannot capture RED (on normal track square 26)
    const state4 = create1v1State();
    state4.currentTurnIndex = 1; // Player 2's turn (Red/Green)
    state4.pawns.green = [23, -1, -1, -1];
    state4.pawns.red = [26, -1, -1, -1];
    state4.diceRoll = 3;
    assert(
      evaluateCaptureOnLanding(state4, 'green', 26, false) === undefined,
      '4a. evaluateCaptureOnLanding: GREEN landing on RED at square 26 returns undefined (no friendly-fire)'
    );
    const greenMoveOntoRed = executePawnMove(state4, 'green', 0, 26);
    assert(greenMoveOntoRed.success === true, '4b. GREEN can land on the same square (26) as friendly RED');
    assert(!greenMoveOntoRed.captured, '4c. GREEN landing on RED does NOT flag captured');
    assert(state4.pawns.green[0] === 26 && state4.pawns.red[0] === 26, '4d. Both GREEN and RED occupy square 26 safely (RED not sent home)');
    assert(state4.players[1].capturesCount === 0 && state4.pendingBonus === 0, '4e. Zero capture bonus or capturesCount awarded for friendly landing');
  }

  // ------------------------------------------------------------------
  // 5-8. VALID OPPONENT CAPTURES & +20 CAPTURE BONUS
  // ------------------------------------------------------------------
  console.log('\n--- 5-8. Valid Opponent Captures & +20 Bonus ---');
  {
    // Test 5a: BLUE captures RED -> +20 bonus for Player 1
    const state5a = create1v1State();
    state5a.pawns.blue = [24, 10, -1, -1];
    state5a.pawns.red = [27, -1, -1, -1];
    state5a.diceRoll = 3;
    const blueCapRed = executePawnMove(state5a, 'blue', 0, 27);
    assert(blueCapRed.success === true && blueCapRed.captured === true, '5a. BLUE captures RED on square 27');
    assert(state5a.pawns.red[0] === -1, '5b. Captured RED pawn is returned to home (-1)');
    assert(blueCapRed.bonusGranted === 20 && state5a.pendingBonus === 20, '5c. BLUE capturing RED awards +20 bonus to Player 1');
    assert(state5a.players[0].capturesCount === 1 && state5a.players[1].capturesCount === 0, '5d. Player 1 capturesCount incremented by 1');

    // Test 5b: BLUE captures GREEN -> +20 bonus for Player 1
    const state5b = create1v1State();
    state5b.pawns.blue = [24, 10, -1, -1];
    state5b.pawns.green = [27, -1, -1, -1];
    state5b.diceRoll = 3;
    const blueCapGreen = executePawnMove(state5b, 'blue', 0, 27);
    assert(blueCapGreen.success === true && blueCapGreen.captured === true, '5e. BLUE captures GREEN on square 27');
    assert(state5b.pawns.green[0] === -1, '5f. Captured GREEN pawn is returned to home (-1)');
    assert(blueCapGreen.bonusGranted === 20 && state5b.pendingBonus === 20, '5g. BLUE capturing GREEN awards +20 bonus to Player 1');
    assert(state5b.players[0].capturesCount === 1, '5h. Player 1 capturesCount incremented by 1');

    // Test 6a: YELLOW captures RED -> +20 bonus for Player 1
    const state6a = create1v1State();
    state6a.pawns.yellow = [24, 10, -1, -1];
    state6a.pawns.red = [27, -1, -1, -1];
    state6a.diceRoll = 3;
    const yellowCapRed = executePawnMove(state6a, 'yellow', 0, 27);
    assert(yellowCapRed.success === true && yellowCapRed.captured === true, '6a. YELLOW captures RED on square 27');
    assert(state6a.pawns.red[0] === -1, '6b. Captured RED pawn is returned to home (-1)');
    assert(yellowCapRed.bonusGranted === 20 && state6a.pendingBonus === 20, '6c. YELLOW capturing RED awards +20 bonus to Player 1');
    assert(state6a.players[0].capturesCount === 1, '6d. Player 1 capturesCount incremented by 1');

    // Test 6b: YELLOW captures GREEN -> +20 bonus for Player 1
    const state6b = create1v1State();
    state6b.pawns.yellow = [24, 10, -1, -1];
    state6b.pawns.green = [27, -1, -1, -1];
    state6b.diceRoll = 3;
    const yellowCapGreen = executePawnMove(state6b, 'yellow', 0, 27);
    assert(yellowCapGreen.success === true && yellowCapGreen.captured === true, '6e. YELLOW captures GREEN on square 27');
    assert(state6b.pawns.green[0] === -1, '6f. Captured GREEN pawn is returned to home (-1)');
    assert(yellowCapGreen.bonusGranted === 20 && state6b.pendingBonus === 20, '6g. YELLOW capturing GREEN awards +20 bonus to Player 1');
    assert(state6b.players[0].capturesCount === 1, '6h. Player 1 capturesCount incremented by 1');

    // Test 7a: RED captures BLUE -> +20 bonus for Player 2
    const state7a = create1v1State();
    state7a.currentTurnIndex = 1; // Player 2
    state7a.pawns.red = [24, 10, -1, -1];
    state7a.pawns.blue = [27, -1, -1, -1];
    state7a.diceRoll = 3;
    const redCapBlue = executePawnMove(state7a, 'red', 0, 27);
    assert(redCapBlue.success === true && redCapBlue.captured === true, '7a. RED captures BLUE on square 27');
    assert(state7a.pawns.blue[0] === -1, '7b. Captured BLUE pawn is returned to home (-1)');
    assert(redCapBlue.bonusGranted === 20 && state7a.pendingBonus === 20, '7c. RED capturing BLUE awards +20 bonus to Player 2');
    assert(state7a.players[1].capturesCount === 1 && state7a.players[0].capturesCount === 0, '7d. Player 2 capturesCount incremented by 1');

    // Test 7b: RED captures YELLOW -> +20 bonus for Player 2
    const state7b = create1v1State();
    state7b.currentTurnIndex = 1; // Player 2
    state7b.pawns.red = [24, 10, -1, -1];
    state7b.pawns.yellow = [27, -1, -1, -1];
    state7b.diceRoll = 3;
    const redCapYellow = executePawnMove(state7b, 'red', 0, 27);
    assert(redCapYellow.success === true && redCapYellow.captured === true, '7e. RED captures YELLOW on square 27');
    assert(state7b.pawns.yellow[0] === -1, '7f. Captured YELLOW pawn is returned to home (-1)');
    assert(redCapYellow.bonusGranted === 20 && state7b.pendingBonus === 20, '7g. RED capturing YELLOW awards +20 bonus to Player 2');
    assert(state7b.players[1].capturesCount === 1, '7h. Player 2 capturesCount incremented by 1');

    // Test 7c: GREEN captures BLUE -> +20 bonus for Player 2
    const state7c = create1v1State();
    state7c.currentTurnIndex = 1; // Player 2
    state7c.pawns.green = [24, 10, -1, -1];
    state7c.pawns.blue = [27, -1, -1, -1];
    state7c.diceRoll = 3;
    const greenCapBlue = executePawnMove(state7c, 'green', 0, 27);
    assert(greenCapBlue.success === true && greenCapBlue.captured === true, '7i. GREEN captures BLUE on square 27');
    assert(state7c.pawns.blue[0] === -1, '7j. Captured BLUE pawn is returned to home (-1)');
    assert(greenCapBlue.bonusGranted === 20 && state7c.pendingBonus === 20, '7k. GREEN capturing BLUE awards +20 bonus to Player 2');
    assert(state7c.players[1].capturesCount === 1, '7l. Player 2 capturesCount incremented by 1');

    // Test 7d: GREEN captures YELLOW -> +20 bonus for Player 2
    const state7d = create1v1State();
    state7d.currentTurnIndex = 1; // Player 2
    state7d.pawns.green = [24, 10, -1, -1];
    state7d.pawns.yellow = [27, -1, -1, -1];
    state7d.diceRoll = 3;
    const greenCapYellow = executePawnMove(state7d, 'green', 0, 27);
    assert(greenCapYellow.success === true && greenCapYellow.captured === true, '7m. GREEN captures YELLOW on square 27');
    assert(state7d.pawns.yellow[0] === -1, '7n. Captured YELLOW pawn is returned to home (-1)');
    assert(greenCapYellow.bonusGranted === 20 && state7d.pendingBonus === 20, '7o. GREEN capturing YELLOW awards +20 bonus to Player 2');
    assert(state7d.players[1].capturesCount === 1, '7p. Player 2 capturesCount incremented by 1');
  }

  // ------------------------------------------------------------------
  // 9. ROLL OF 5 AND HOME EXIT (NO FRIENDLY-FIRE, NO FALSE +20 BONUS)
  // ------------------------------------------------------------------
  console.log('\n--- 9. Roll of 5 and Home Exit (Friendly Pawn on Start Square) ---');
  {
    // Case A: Player 1 has a BLUE pawn on start square 5 and rolls 5 to exit a YELLOW pawn onto 5
    const stateA = create1v1State();
    stateA.pawns.blue = [5, -1, -1, -1];
    stateA.pawns.yellow = [-1, -1, -1, -1];
    stateA.openingFiveUsed.blue = true;
    stateA.openingFiveUsed.yellow = true;
    stateA.hasUsedOpeningFive.blue = true;
    stateA.hasUsedOpeningFive.yellow = true;
    stateA.diceRoll = 5;

    const validMovesA = getValidMovesForCurrentState(stateA);
    const yellowExitMove = validMovesA.find((m) => m.color === 'yellow' && m.from === -1 && m.to === 5);
    assert(yellowExitMove !== undefined, '9a. YELLOW pawn can exit onto start square 5 when 1 friendly BLUE pawn is on 5');
    assert(yellowExitMove?.isCaptureMove === false && yellowExitMove?.capturedTarget === undefined, '9b. Exiting YELLOW onto friendly BLUE on square 5 is NOT a capture move');

    const exitResA = executePawnMove(stateA, 'yellow', 0, 5);
    assert(exitResA.success === true, '9c. YELLOW home exit on roll of 5 succeeds');
    assert(!exitResA.captured && !exitResA.bonusGranted, '9d. YELLOW home exit does NOT capture BLUE and does NOT grant +20 bonus');
    assert(stateA.pawns.blue[0] === 5 && stateA.pawns.yellow[0] === 5, '9e. Both friendly BLUE and YELLOW pawns remain on start square 5 (BLUE not sent home)');
    assert(stateA.players[0].capturesCount === 0 && stateA.pendingBonus === 0, '9f. Player 1 capturesCount is 0 and pendingBonus is 0 after roll-of-5 exit');

    // Case B: Player 1 has a YELLOW pawn on start square 5 and rolls 5 to exit a BLUE pawn onto 5
    const stateB = create1v1State();
    stateB.pawns.yellow = [5, -1, -1, -1];
    stateB.pawns.blue = [-1, -1, -1, -1];
    stateB.openingFiveUsed.blue = true;
    stateB.openingFiveUsed.yellow = true;
    stateB.hasUsedOpeningFive.blue = true;
    stateB.hasUsedOpeningFive.yellow = true;
    stateB.diceRoll = 5;

    const exitResB = executePawnMove(stateB, 'blue', 0, 5);
    assert(exitResB.success === true, '9g. BLUE home exit on roll of 5 alongside friendly YELLOW succeeds');
    assert(!exitResB.captured && !exitResB.bonusGranted, '9h. BLUE home exit does NOT capture YELLOW and does NOT grant +20 bonus');
    assert(stateB.pawns.yellow[0] === 5 && stateB.pawns.blue[0] === 5, '9i. Both friendly YELLOW and BLUE remain on start square 5');
    assert(stateB.players[0].capturesCount === 0 && stateB.pendingBonus === 0, '9j. Player 1 capturesCount is 0 and pendingBonus is 0');

    // Case C: Player 2 has a RED pawn on start square 39 and rolls 5 to exit a GREEN pawn onto 39
    const stateC = create1v1State();
    stateC.currentTurnIndex = 1; // Player 2
    stateC.pawns.red = [39, -1, -1, -1];
    stateC.pawns.green = [-1, -1, -1, -1];
    stateC.openingFiveUsed.red = true;
    stateC.openingFiveUsed.green = true;
    stateC.hasUsedOpeningFive.red = true;
    stateC.hasUsedOpeningFive.green = true;
    stateC.diceRoll = 5;

    const exitResC = executePawnMove(stateC, 'green', 0, 39);
    assert(exitResC.success === true, '9k. GREEN home exit on roll of 5 alongside friendly RED on square 39 succeeds');
    assert(!exitResC.captured && !exitResC.bonusGranted, '9l. GREEN home exit does NOT capture RED and does NOT grant +20 bonus');
    assert(stateC.pawns.red[0] === 39 && stateC.pawns.green[0] === 39, '9m. Both friendly RED and GREEN remain on start square 39');
    assert(stateC.players[1].capturesCount === 0 && stateC.pendingBonus === 0, '9n. Player 2 capturesCount is 0 and pendingBonus is 0');

    // Case D: When start square 5 already has 2 friendly pawns (e.g. 1 BLUE + 1 YELLOW), rolling 5 does NOT capture the friendly pawn;
    // instead, start square is full and the friendly pawns on 5 can move 5 steps forward!
    const stateD = create1v1State();
    stateD.pawns.blue = [5, -1, -1, -1];
    stateD.pawns.yellow = [5, -1, -1, -1];
    stateD.openingFiveUsed.blue = true;
    stateD.openingFiveUsed.yellow = true;
    stateD.hasUsedOpeningFive.blue = true;
    stateD.hasUsedOpeningFive.yellow = true;
    stateD.diceRoll = 5;

    const validMovesD = getValidMovesForCurrentState(stateD);
    assert(
      validMovesD.every((m) => !m.isExitMove && !m.isCaptureMove),
      '9o. When start square 5 has 2 friendly pawns (BLUE + YELLOW), rolling 5 does not allow a friendly-fire exit capture; instead moves a pawn on board'
    );
  }

  // ------------------------------------------------------------------
  // 10. SHARED TEAM ROUTE, FINISHING LANES & COLOR-SPECIFIC 4-PAWN LONG SIX (12)
  // ------------------------------------------------------------------
  console.log('\n--- 10. Shared Team Route, Finishing Lanes & Color-Specific 4-Pawn Long Six ---');
  {
    // Required Test 1: All 8 Player 1 pawns (4 BLUE + 4 YELLOW) start in BLUE home (-1) and exit through BLUE (5)
    const stateRoute = create1v1State();
    assert(
      stateRoute.pawns.blue.every((p) => p === -1) && stateRoute.pawns.yellow.every((p) => p === -1),
      'Req 1a. All 4 BLUE and 4 YELLOW pawns start in home (-1)'
    );
    stateRoute.openingFiveUsed.blue = true;
    stateRoute.openingFiveUsed.yellow = true;
    stateRoute.hasUsedOpeningFive.blue = true;
    stateRoute.hasUsedOpeningFive.yellow = true;
    stateRoute.diceRoll = 5;
    const p1ExitMoves = getValidMovesForCurrentState(stateRoute);
    assert(
      p1ExitMoves.some((m) => m.color === 'blue' && m.from === -1 && m.to === 5) &&
        p1ExitMoves.some((m) => m.color === 'yellow' && m.from === -1 && m.to === 5),
      'Req 1b. All 8 Player 1 pawns (BLUE and YELLOW) exit through BLUE starting square (5)'
    );

    // Required Test 2: All 8 Player 2 pawns (4 GREEN + 4 RED) start in GREEN home (-1) and exit through GREEN (39)
    stateRoute.currentTurnIndex = 1; // Player 2
    assert(
      stateRoute.pawns.red.every((p) => p === -1) && stateRoute.pawns.green.every((p) => p === -1),
      'Req 2a. All 4 RED and 4 GREEN pawns start in home (-1)'
    );
    stateRoute.openingFiveUsed.red = true;
    stateRoute.openingFiveUsed.green = true;
    stateRoute.hasUsedOpeningFive.red = true;
    stateRoute.hasUsedOpeningFive.green = true;
    stateRoute.diceRoll = 5;
    const p2ExitMoves = getValidMovesForCurrentState(stateRoute);
    assert(
      p2ExitMoves.some((m) => m.color === 'red' && m.from === -1 && m.to === 39) &&
        p2ExitMoves.some((m) => m.color === 'green' && m.from === -1 && m.to === 39),
      'Req 2b. All 8 Player 2 pawns (RED and GREEN) exit through GREEN starting square (39)'
    );

    // Required Test 3: YELLOW never enters the YELLOW finishing lane (101..108) at 17 in 1v1 mode
    stateRoute.pawns.yellow[0] = 15;
    const yellowBypass = traceMovePath(stateRoute, 'yellow', 0, 5);
    assert(
      yellowBypass !== null && yellowBypass.destination === 20 && !yellowBypass.path.some((p) => p >= 101 && p <= 108),
      'Req 3. YELLOW pawn at 15 moving 5 steps goes 15->16->17->18->19->20 and NEVER enters YELLOW finishing lane (101..108)'
    );

    // Required Test 4: RED never enters the RED finishing lane (301..308) at 51 in 1v1 mode
    stateRoute.pawns.yellow[0] = -1;
    stateRoute.pawns.red[0] = 49;
    const redBypass = traceMovePath(stateRoute, 'red', 0, 5);
    assert(
      redBypass !== null && redBypass.destination === 54 && !redBypass.path.some((p) => p >= 301 && p <= 308),
      'Req 4. RED pawn at 49 moving 5 steps continues 49->50->51->52->53->54 and NEVER enters RED finishing lane (301..308)'
    );

    // Required Test 5: All 8 Player 1 pawns enter the BLUE finishing lane at 68 (201..207) and finish in BLUE (208)
    stateRoute.pawns.red[0] = -1;
    stateRoute.pawns.yellow[0] = 67;
    const yellowEnterBlueLane = traceMovePath(stateRoute, 'yellow', 0, 4);
    assert(
      yellowEnterBlueLane !== null && yellowEnterBlueLane.destination === 203,
      'Req 5a. YELLOW pawn at 67 moving 4 steps enters BLUE finishing lane (67->68->201->202->203)'
    );
    stateRoute.pawns.yellow[0] = 206;
    const yellowReachBlueGoal = traceMovePath(stateRoute, 'yellow', 0, 2);
    assert(
      yellowReachBlueGoal !== null && yellowReachBlueGoal.destination === 208,
      'Req 5b. YELLOW pawn finishes at BLUE goal (208)'
    );
    const winStateP1 = create1v1State();
    winStateP1.pawns.blue = [208, 208, 208, 208];
    winStateP1.pawns.yellow = [208, 208, 208, 207];
    assert(checkWinCondition(winStateP1) === false, 'Req 5c. Player 1 does not win with 7 of 8 pawns at BLUE goal 208');
    winStateP1.pawns.yellow = [208, 208, 208, 208];
    assert(checkWinCondition(winStateP1) === true && winStateP1.winnerPlayerId === 'p1', 'Req 5d. All 8 Player 1 pawns (4 BLUE + 4 YELLOW) finish in BLUE goal (208) to win');

    // Required Test 6: All 8 Player 2 pawns enter the GREEN finishing lane at 34 (401..407) and finish in GREEN (408)
    stateRoute.pawns.yellow[0] = -1;
    stateRoute.pawns.red[0] = 33;
    const redEnterGreenLane = traceMovePath(stateRoute, 'red', 0, 4);
    assert(
      redEnterGreenLane !== null && redEnterGreenLane.destination === 403,
      'Req 6a. RED pawn at 33 moving 4 steps enters GREEN finishing lane (33->34->401->402->403)'
    );
    stateRoute.pawns.red[0] = 406;
    const redReachGreenGoal = traceMovePath(stateRoute, 'red', 0, 2);
    assert(
      redReachGreenGoal !== null && redReachGreenGoal.destination === 408,
      'Req 6b. RED pawn finishes at GREEN goal (408)'
    );
    const winStateP2 = create1v1State();
    winStateP2.pawns.green = [408, 408, 408, 408];
    winStateP2.pawns.red = [408, 408, 408, 407];
    assert(checkWinCondition(winStateP2) === false, 'Req 6c. Player 2 does not win with 7 of 8 pawns at GREEN goal 408');
    winStateP2.pawns.red = [408, 408, 408, 408];
    assert(checkWinCondition(winStateP2) === true && winStateP2.winnerPlayerId === 'p2', 'Req 6d. All 8 Player 2 pawns (4 GREEN + 4 RED) finish in GREEN goal (408) to win');

    // Required Tests 7, 8, 9, 10: Color-Specific Six Rule (4 outside = 12 steps; 1, 2, or 3 outside = 6 steps; long move priority)
    const state = create1v1State();

    // Required Test 9: 1, 2, or 3 pawns outside of either color do NOT qualify for 12 steps
    state.pawns.blue = [5, -1, -1, -1];
    assert(isColorEligibleForLongSix(state, 'blue') === false, 'Req 9a. 1 BLUE pawn outside -> SHORT SIX (6 steps)');
    state.pawns.blue = [5, 10, -1, -1];
    assert(isColorEligibleForLongSix(state, 'blue') === false, 'Req 9b. 2 BLUE pawns outside -> SHORT SIX (6 steps)');
    state.pawns.blue = [5, 10, 15, -1];
    assert(isColorEligibleForLongSix(state, 'blue') === false, 'Req 9c. 3 BLUE pawns outside -> SHORT SIX (6 steps, NOT 12)');
    state.pawns.yellow = [5, 10, 15, -1];
    assert(isColorEligibleForLongSix(state, 'yellow') === false, 'Req 9d. 3 YELLOW pawns outside -> SHORT SIX (6 steps, NOT 12)');

    // When Player 1 has 3 BLUE outside and 3 YELLOW outside, neither color has 4 outside -> both use 6-step short six
    state.currentTurnIndex = 3; // Player 1
    state.pawns.blue = [5, 10, 15, -1];
    state.pawns.yellow = [25, 30, 35, -1];
    state.diceRoll = 6;
    const movesThreeEach = getValidMovesForCurrentState(state);
    assert(
      movesThreeEach.length === 6 && movesThreeEach.every((m) => m.stepsUsed === 6),
      'Req 9e. 3 BLUE + 3 YELLOW outside -> all legal moves use 6-step SHORT SIX'
    );

    // Required Test 7: Four BLUE pawns outside qualify for 12 steps
    state.pawns.blue = [5, 10, 15, 20];
    assert(isColorEligibleForLongSix(state, 'blue') === true, 'Req 7a. 4 BLUE pawns outside -> qualifies for 12-step LONG SIX');

    // Required Test 8: Four YELLOW pawns outside qualify for 12 steps
    state.pawns.yellow = [5, 10, 15, 20];
    assert(isColorEligibleForLongSix(state, 'yellow') === true, 'Req 8a. 4 YELLOW pawns outside -> qualifies for 12-step LONG SIX');

    // Required Test 10: A legal long move is prioritized over a short move whenever the mandatory long-six rule applies
    // Scenario A: 4 BLUE outside (qualifies for 12) and 2 YELLOW outside (only 6). BLUE's 12-step moves are prioritized!
    state.pawns.blue = [5, 10, 15, 20];
    state.pawns.yellow = [25, 30, -1, -1];
    state.diceRoll = 6;
    const movesPriorityA = getValidMovesForCurrentState(state);
    assert(
      movesPriorityA.length === 4 && movesPriorityA.every((m) => m.color === 'blue' && m.stepsUsed === 12),
      'Req 10a. When 4 BLUE are outside and 2 YELLOW are outside, legal 12-step BLUE moves are strictly prioritized over 6-step YELLOW moves'
    );
    const rejectShortWhenLongAvailable = executePawnMove(state, 'yellow', 0, 31); // 25 + 6 = 31
    assert(
      rejectShortWhenLongAvailable.success === false,
      'Req 10b. Server rejects a 6-step short move when a legal 12-step long move is available'
    );
    const execLongBlue = executePawnMove(state, 'blue', 0, 17); // 5 + 12 = 17
    assert(
      execLongBlue.success === true && execLongBlue.stepsUsed === 12 && state.pawns.blue[0] === 17,
      'Req 10c. Player 1 executes the prioritized 12-step long move with BLUE (5 -> 17)'
    );

    // Scenario B: 4 YELLOW outside (qualifies for 12) and 3 BLUE outside (only 6). YELLOW's 12-step moves are prioritized!
    state.pawns.yellow = [5, 10, 15, 20];
    state.pawns.blue = [25, 30, 35, -1];
    state.diceRoll = 6;
    const movesPriorityB = getValidMovesForCurrentState(state);
    assert(
      movesPriorityB.length === 4 && movesPriorityB.every((m) => m.color === 'yellow' && m.stepsUsed === 12),
      'Req 10d. When 4 YELLOW are outside and 3 BLUE are outside, legal 12-step YELLOW moves are prioritized over 6-step BLUE moves'
    );

    // Scenario C: 4 BLUE outside, all 4 BLUE moves are blocked by an opponent barrier at 25, while YELLOW has 2 outside with legal 6-step moves
    state.pawns.blue = [20, 21, 22, 23]; // both +12 and +6 pass through 25
    state.pawns.red = [25, 25, -1, -1]; // opponent blockade at 25 blocks all 4 BLUE moves
    state.pawns.yellow = [30, 35, -1, -1]; // 2 YELLOW outside -> 6 steps (30->36, 35->41)
    state.diceRoll = 6;
    const movesFallbackC = getValidMovesForCurrentState(state);
    assert(
      movesFallbackC.length === 2 && movesFallbackC.every((m) => m.color === 'yellow' && m.stepsUsed === 6),
      'Req 10e. When BLUE qualifies for 12 steps (4 out) but has no legal 12-step move, legal 6-step moves are allowed'
    );

    // Scenario D: Player 2 mirror check (4 GREEN outside + 2 RED outside -> GREEN 12-step moves prioritized)
    state.currentTurnIndex = 1; // Player 2
    state.pawns.blue = [-1, -1, -1, -1];
    state.pawns.yellow = [-1, -1, -1, -1];
    state.pawns.green = [5, 10, 25, 30]; // 4 GREEN outside -> 12 steps
    state.pawns.red = [40, 45, -1, -1]; // 2 RED outside -> 6 steps
    state.diceRoll = 6;
    const movesPriorityD = getValidMovesForCurrentState(state);
    assert(
      movesPriorityD.length === 4 && movesPriorityD.every((m) => m.color === 'green' && m.stepsUsed === 12),
      'Req 10f. Player 2: When 4 GREEN are outside and 2 RED are outside, GREEN 12-step moves are prioritized'
    );
  }

  // ------------------------------------------------------------------
  // 11. LIVE MULTIPLAYER SERVER & TWO CLIENTS SYNCHRONIZATION TEST
  // ------------------------------------------------------------------
  console.log('\n--- 11. Multiplayer Server & Two Connected Clients Synchronization ---');
  await new Promise<void>((resolve, reject) => {
    const SERVER_URL = 'http://localhost:3000';
    let hostSocket: Socket | null = null;
    let guestSocket: Socket | null = null;

    const cleanup = () => {
      if (hostSocket) hostSocket.disconnect();
      if (guestSocket) guestSocket.disconnect();
    };

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out during multiplayer synchronization test'));
    }, 12000);

    hostSocket = createClient(SERVER_URL, {
      path: '/api/socket',
      transports: ['websocket'],
      query: { localOnly: 'true' },
    });

    guestSocket = createClient(SERVER_URL, {
      path: '/api/socket',
      transports: ['websocket'],
      query: { localOnly: 'true' },
    });

    let latestHostState: GameRoomState | null = null;
    let latestGuestState: GameRoomState | null = null;
    let roomCode = '';
    let step = 0;

    hostSocket.on('room_state', (payload: { state: GameRoomState }) => {
      latestHostState = payload.state;
      checkProgress();
    });

    guestSocket.on('room_state', (payload: { state: GameRoomState }) => {
      latestGuestState = payload.state;
      checkProgress();
    });

    function checkProgress() {
      if (step === 0 && latestHostState && latestHostState.roomCode) {
        roomCode = latestHostState.roomCode;
        step = 1;
        guestSocket!.emit('join_room', {
          roomCode,
          playerId: 'mp-guest-2',
          playerName: 'Guest P2',
          avatar: '🦁',
        });
      } else if (
        step === 1 &&
        latestHostState &&
        latestGuestState &&
        latestHostState.players.length === 2 &&
        latestGuestState.players.length === 2
      ) {
        step = 150;
        guestSocket!.emit('confirm_match_ready', {
          roomCode,
          playerId: 'mp-guest-2',
          isReady: true,
        });
      } else if (
        step === 150 &&
        latestHostState &&
        latestHostState.players.length === 2 &&
        latestHostState.players.every((p) => p.isReady)
      ) {
        step = 2;
        hostSocket!.emit('start_game', {
          roomCode,
          playerId: 'mp-host-1',
        });
      } else if (
        step === 2 &&
        latestHostState?.status === 'PLAYING' &&
        latestGuestState?.status === 'PLAYING'
      ) {
        step = 3;
        // Turn 1 (Host P1): Roll 5 to release BLUE pawn 0 (and pawn 1 on first opening five) onto square 5
        hostSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-host-1',
          forcedValue: 5,
        });
      } else if (
        step === 3 &&
        latestHostState?.diceRoll === 5
      ) {
        step = 4;
        hostSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-host-1',
          color: 'blue',
          pawnIndex: 0,
          targetPos: 5,
        });
      } else if (
        step === 4 &&
        latestHostState?.pawns.blue[0] === 5 &&
        latestGuestState?.pawns.blue[0] === 5 &&
        latestHostState?.diceRoll === null
      ) {
        step = 5;
        // Turn 2 (Guest P2): Roll 5 to release RED pawn 0 onto square 39 (Team 2 start square)
        guestSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-guest-2',
          forcedValue: 5,
        });
      } else if (
        step === 5 &&
        latestGuestState?.diceRoll === 5
      ) {
        step = 6;
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'red',
          pawnIndex: 0,
          targetPos: 39,
        });
      } else if (
        step === 6 &&
        latestHostState?.pawns.red[0] === 39 &&
        latestGuestState?.pawns.red[0] === 39 &&
        latestHostState?.diceRoll === null
      ) {
        step = 7;
        // Turn 3 (Host P1): Roll 6 to open blockade on 5 (move BLUE pawn 0 from 5 -> 11)
        hostSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-host-1',
          forcedValue: 6,
        });
      } else if (
        step === 7 &&
        latestHostState?.diceRoll === 6
      ) {
        step = 8;
        hostSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-host-1',
          color: 'blue',
          pawnIndex: 0,
          targetPos: 11,
        });
      } else if (
        step === 8 &&
        latestHostState?.pawns.blue[0] === 11 &&
        latestHostState?.diceRoll === null
      ) {
        step = 9;
        // Extra roll for Host P1 after 6: Roll 5 to release YELLOW pawn 0 onto square 5 (where friendly BLUE pawn 1 is!)
        hostSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-host-1',
          forcedValue: 5,
        });
      } else if (
        step === 9 &&
        latestHostState?.diceRoll === 5
      ) {
        step = 10;
        hostSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-host-1',
          color: 'yellow',
          pawnIndex: 0,
          targetPos: 5,
        });
      } else if (
        step === 10 &&
        latestHostState?.pawns.yellow[0] === 5 &&
        latestGuestState?.pawns.yellow[0] === 5 &&
        latestHostState?.diceRoll === null
      ) {
        step = 11;
        assert(
          latestHostState.pawns.blue[1] === 5 && latestHostState.pawns.yellow[0] === 5,
          '11a. Multiplayer: YELLOW exiting on 5 onto square 5 does NOT capture friendly BLUE pawn on 5'
        );
        assert(
          latestHostState.players[0].capturesCount === 0 && latestHostState.pendingBonus === 0,
          '11b. Multiplayer: Zero capture bonus awarded when YELLOW exits on 5 onto friendly BLUE pawn'
        );
        // Turn 4 (Guest P2): Roll 6 to open RED blockade on 39 (move RED pawn 0 from 39 -> 45)
        guestSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-guest-2',
          forcedValue: 6,
        });
      } else if (
        step === 11 &&
        latestGuestState?.diceRoll === 6
      ) {
        step = 12;
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'red',
          pawnIndex: 0,
          targetPos: 45,
        });
      } else if (
        step === 12 &&
        latestGuestState?.pawns.red[0] === 45 &&
        latestGuestState?.diceRoll === null
      ) {
        step = 13;
        // Extra roll for Guest P2: Roll 3 to move RED pawn 0 from 45 -> 48
        guestSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-guest-2',
          forcedValue: 3,
        });
      } else if (
        step === 13 &&
        latestGuestState?.diceRoll === 3
      ) {
        step = 14;
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'red',
          pawnIndex: 0,
          targetPos: 48,
        });
      } else if (
        step === 14 &&
        latestHostState?.pawns.red[0] === 48 &&
        latestHostState?.diceRoll === null
      ) {
        step = 15;
        // Turn 5 (Host P1): Roll 4 -> move BLUE pawn 0 from 11 -> 15
        hostSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-host-1',
          forcedValue: 4,
        });
      } else if (
        step === 15 &&
        latestHostState?.diceRoll === 4
      ) {
        step = 16;
        hostSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-host-1',
          color: 'blue',
          pawnIndex: 0,
          targetPos: 15,
        });
      } else if (
        step === 16 &&
        latestHostState?.pawns.blue[0] === 15 &&
        latestHostState?.diceRoll === null
      ) {
        step = 17;
        // Guest P2 rolls 6 -> moves RED pawn 0 from 48 -> 54 -> extra roll 6 -> 54 -> 60
        guestSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-guest-2',
          forcedValue: 6,
        });
      } else if (step === 17 && latestGuestState?.diceRoll === 6) {
        step = 18;
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'red',
          pawnIndex: 0,
          targetPos: 54,
        });
      } else if (step === 18 && latestGuestState?.pawns.red[0] === 54 && latestGuestState?.diceRoll === null) {
        step = 19;
        guestSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-guest-2',
          forcedValue: 6,
        });
      } else if (step === 19 && latestGuestState?.diceRoll === 6) {
        step = 20;
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'red',
          pawnIndex: 0,
          targetPos: 60,
        });
      } else if (step === 20 && latestGuestState?.pawns.red[0] === 60 && latestGuestState?.diceRoll === null) {
        step = 21;
        guestSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-guest-2',
          forcedValue: 5,
        });
      } else if (step === 21 && latestGuestState?.diceRoll === 5) {
        step = 22;
        // Guest P2 has GREEN pawns in home! Rolling 5 releases GREEN pawn 0 onto 39 (alongside RED pawn 1 at 39)
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'green',
          pawnIndex: 0,
          targetPos: 39,
        });
      } else if (step === 22 && latestGuestState?.pawns.green[0] === 39 && latestGuestState?.diceRoll === null) {
        step = 23;
        assert(
          latestGuestState.pawns.red[1] === 39 && latestGuestState.pawns.green[0] === 39,
          '11c. Multiplayer: GREEN exiting on 5 onto square 39 does NOT capture friendly RED pawn on 39'
        );
        // Host P1 rolls 4 -> moves BLUE pawn 0 from 15 -> 19
        hostSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-host-1',
          forcedValue: 4,
        });
      } else if (step === 23 && latestHostState?.diceRoll === 4) {
        step = 24;
        hostSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-host-1',
          color: 'blue',
          pawnIndex: 0,
          targetPos: 19,
        });
      } else if (step === 24 && latestHostState?.pawns.blue[0] === 19 && latestHostState?.diceRoll === null) {
        step = 25;
        // Guest P2 rolls 4 -> moves RED pawn 0 from 60 -> 64
        guestSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-guest-2',
          forcedValue: 4,
        });
      } else if (step === 25 && latestGuestState?.diceRoll === 4) {
        step = 26;
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'red',
          pawnIndex: 0,
          targetPos: 64,
        });
      } else if (step === 26 && latestGuestState?.pawns.red[0] === 64 && latestGuestState?.diceRoll === null) {
        step = 27;
        // Host P1 rolls 3 -> moves YELLOW pawn 0 from 5 -> 8
        hostSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-host-1',
          forcedValue: 3,
        });
      } else if (step === 27 && latestHostState?.diceRoll === 3) {
        step = 28;
        hostSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-host-1',
          color: 'yellow',
          pawnIndex: 0,
          targetPos: 8,
        });
      } else if (step === 28 && latestHostState?.pawns.yellow[0] === 8 && latestGuestState?.diceRoll === null) {
        step = 29;
        // Guest P2 rolls 4 -> moves RED[0] 64 -> 68
        guestSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-guest-2',
          forcedValue: 4,
        });
      } else if (step === 29 && latestGuestState?.diceRoll === 4) {
        step = 30;
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'red',
          pawnIndex: 0,
          targetPos: 68,
        });
      } else if (step === 30 && latestGuestState?.pawns.red[0] === 68 && latestGuestState?.diceRoll === null) {
        step = 31;
        // Host P1 rolls 2 -> moves BLUE[0] from 19 -> 21
        hostSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-host-1',
          forcedValue: 2,
        });
      } else if (step === 31 && latestHostState?.diceRoll === 2) {
        step = 32;
        hostSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-host-1',
          color: 'blue',
          pawnIndex: 0,
          targetPos: 21,
        });
      } else if (step === 32 && latestHostState?.pawns.blue[0] === 21 && latestHostState?.diceRoll === null) {
        step = 33;
        // Guest P2 rolls 4 -> moves RED[0] from 68 -> 4
        guestSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-guest-2',
          forcedValue: 4,
        });
      } else if (step === 33 && latestGuestState?.diceRoll === 4) {
        step = 34;
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'red',
          pawnIndex: 0,
          targetPos: 4,
        });
      } else if (step === 34 && latestGuestState?.pawns.red[0] === 4 && latestGuestState?.diceRoll === null) {
        step = 35;
        // Host P1 rolls 4 -> moves BLUE[0] from 21 -> 25
        hostSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-host-1',
          forcedValue: 4,
        });
      } else if (step === 35 && latestHostState?.diceRoll === 4) {
        step = 36;
        hostSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-host-1',
          color: 'blue',
          pawnIndex: 0,
          targetPos: 25,
        });
      } else if (step === 36 && latestHostState?.pawns.blue[0] === 25 && latestHostState?.diceRoll === null) {
        step = 37;
        // Guest P2 rolls 4 -> RED[0] at 4 captures YELLOW[0] at 8!
        guestSocket!.emit('roll_dice', {
          roomCode,
          playerId: 'mp-guest-2',
          forcedValue: 4,
        });
      } else if (step === 37 && latestGuestState?.diceRoll === 4) {
        step = 38;
        // Emit move_pawn TWICE rapidly to verify duplicate socket events do not award duplicate +20 bonuses
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'red',
          pawnIndex: 0,
          targetPos: 8,
        });
        guestSocket!.emit('move_pawn', {
          roomCode,
          playerId: 'mp-guest-2',
          color: 'red',
          pawnIndex: 0,
          targetPos: 8,
        });
      } else if (
        step === 38 &&
        latestHostState?.pawns.red[0] === 8 &&
        latestGuestState?.pawns.red[0] === 8
      ) {
        step = 39;
        assert(
          latestHostState.pawns.yellow[0] === -1 && latestGuestState.pawns.yellow[0] === -1,
          '11d. Both multiplayer clients agree captured YELLOW pawn is returned to home (-1)'
        );
        assert(
          latestHostState.players[1].capturesCount === 1 &&
            latestGuestState.players[1].capturesCount === 1,
          '11e. Both multiplayer clients agree Player 2 capturesCount is exactly 1 (no duplicate bonus from repeated socket emit)'
        );
        assert(
          latestHostState.pendingBonus === 20 && latestGuestState.pendingBonus === 20,
          '11f. Both multiplayer clients agree pendingBonus is +20'
        );
        assert(
          JSON.stringify(latestHostState.pawns) === JSON.stringify(latestGuestState.pawns),
          '11g. Host and Guest board positions are 100% synchronized'
        );
        clearTimeout(timeout);
        cleanup();
        resolve();
      }
    }

    hostSocket.on('connect', () => {
      hostSocket!.emit('create_room', {
        playerId: 'mp-host-1',
        playerName: 'Host P1',
        avatar: '👑',
        mode: 2,
      });
    });
  });

  console.log('\n===================================================================');
  console.log(`🎉 ALL ${passedCount} 1V1 FRIENDLY-FIRE, CAPTURE BONUS & LONG-SIX TESTS PASSED!`);
  console.log('===================================================================');
}

runVerification().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
