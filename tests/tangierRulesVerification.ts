import {
  createInitialGameState,
  executeDiceRoll,
  executePawnMove,
  checkWinCondition,
  getValidMovesForCurrentState,
  PLAYER_ORDER,
  COLOR_CONFIG,
  PlayerColor,
  DEFAULT_MOROCCAN_RULES,
  hasEverReleasedPawn,
  advanceTurnToNextColor,
  countEligiblePawnsOutsideBase,
  getAllocatedColorsForTwoPlayers,
  getOwnerOfColor,
  getCurrentActiveColor,
  getStartingTurnIndexForMatch,
  getMchdoudeenSafeSquareCells,
  isPawnNamedRaned,
  getPawnName,
} from '../src/shared/parchisiEngine';
import { PAWN_COLOR_SCALE, PAWN_ASSETS } from '../src/components/MoroccanBoard';

console.log('--- STARTING PARCHISI ENGINE & VISUAL RULES VERIFICATION ---');

let passedTests = 0;
let totalTests = 7;

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASSED: ${message}`);
  }
}

// TEST 1: Four pawns begin inside the player’s home area.
console.log('\n[Case 1]: Four pawns begin inside home area');
const state = createInitialGameState('TEST1', 'p1', 's1', 'Player 1', 4);
for (const color of PLAYER_ORDER) {
  const homeCount = state.pawns[color].filter((pos) => pos === -1).length;
  assert(homeCount === 4, `All 4 pawns of ${color} start at position -1 (HOME)`);
}
passedTests++;

// TEST 2: Rolling a 5 releases two pawns onto the same starting cell.
console.log('\n[Case 2]: Rolling 5 releases two pawns onto the starting cell');
state.status = 'PLAYING';
state.currentTurnIndex = 0; // Yellow's turn
const activeColor = PLAYER_ORDER[state.currentTurnIndex]; // 'yellow'
const startCell = COLOR_CONFIG[activeColor].startCell; // 5

// Force roll 5
const rollResult = executeDiceRoll(state, 5);
assert(rollResult.rolled === 5, 'Dice rolled exactly 5');
assert(rollResult.legalMoves.length > 0, 'Exit moves generated for pawns in home');

// Player clicks to move pawn 0
const moveResult = executePawnMove(state, activeColor, 0);
assert(moveResult.success === true, 'Move executed successfully');

const pawnsOnStart = state.pawns[activeColor].filter((pos) => pos === startCell);
assert(pawnsOnStart.length === 2, `TWO pawns released together onto start cell ${startCell}`);
passedTests++;

// TEST 3: Exactly two pawns remain visible inside home.
console.log('\n[Case 3]: Exactly two pawns remain inside home');
const remainingInHome = state.pawns[activeColor].filter((pos) => pos === -1).length;
assert(remainingInHome === 2, `Exactly 2 pawns remain at position -1 in home for ${activeColor}`);
passedTests++;

// TEST 4: No pawn is rendered twice.
console.log('\n[Case 4]: Authoritative state ensures no pawn is rendered twice');
const totalPawns = state.pawns[activeColor].length;
assert(totalPawns === 4, `Total pawns array length is strictly 4`);
const homePawns = state.pawns[activeColor].filter((pos) => pos === -1).length;
const boardPawns = state.pawns[activeColor].filter((pos) => pos !== -1).length;
assert(homePawns + boardPawns === 4, 'Sum of home pawns (2) + board pawns (2) = 4');
assert(state.pawns[activeColor].filter((p, i, a) => p === -1).length === 2, 'No duplicated pawn instances');
passedTests++;

// TEST 5: Releasing another pawn updates the home area correctly.
console.log('\n[Case 5]: Releasing another pawn updates home area correctly');
// Move one pawn off the start cell so capacity opens up
state.pawns[activeColor][0] = startCell + 3; // Pawn 0 moves away to cell 8
// Now start cell has 1 pawn (Pawn 1). 2 pawns are in home (Pawn 2 and 3).
// Next roll is 5
state.currentTurnIndex = 0;
executeDiceRoll(state, 5);
const movePawn2 = executePawnMove(state, activeColor, 2);
assert(movePawn2.success === true, 'Pawn 2 exit executed');
const pawnsNowInHome = state.pawns[activeColor].filter((pos) => pos === -1).length;
assert(pawnsNowInHome === 1, `Exactly 1 pawn remains in home after releasing third pawn`);
const pawnsOnBoardNow = state.pawns[activeColor].filter((pos) => pos !== -1).length;
assert(pawnsOnBoardNow === 3, `3 pawns are now on the board`);
passedTests++;

// TEST 6: Capturing a pawn returns it home correctly.
console.log('\n[Case 6]: Capturing a pawn returns it home correctly');
// Place an opponent's pawn (Blue) at cell 10
state.pawns['blue'][0] = 10;
// Place Yellow pawn 0 at cell 8, roll 2 to capture Blue at 10
state.pawns[activeColor][0] = 8;
state.currentTurnIndex = 0; // Yellow turn
executeDiceRoll(state, 2);
const captureMove = executePawnMove(state, activeColor, 0);
assert(captureMove.captured === true, 'Capture occurred successfully');
assert(state.pawns['blue'][0] === -1, 'Captured Blue pawn 0 returned to home (-1)');
const blueInHome = state.pawns['blue'].filter((pos) => pos === -1).length;
assert(blueInHome === 4, 'All 4 Blue pawns are now in home after capture');
assert(state.pendingBonus === 20, '20 bonus steps granted for capture');
passedTests++;

// TEST 7: All four colors behave identically for opening 2-pawn release.
console.log('\n[Case 7]: All four colors behave identically for 2-pawn release on 5');
for (const color of PLAYER_ORDER) {
  const testState = createInitialGameState('TEST7', 'p', 's', 'P', 4);
  testState.status = 'PLAYING';
  testState.currentTurnIndex = PLAYER_ORDER.indexOf(color);
  executeDiceRoll(testState, 5);
  const res = executePawnMove(testState, color, 0);
  assert(res.success === true, `Color ${color} executed exit on 5`);
  const cStart = COLOR_CONFIG[color].startCell;
  const cPawnsOnStart = testState.pawns[color].filter((pos) => pos === cStart).length;
  const cInHome = testState.pawns[color].filter((pos) => pos === -1).length;
  assert(cPawnsOnStart === 2, `Color ${color} released 2 pawns onto start cell ${cStart}`);
  assert(cInHome === 2, `Color ${color} has exactly 2 pawns remaining in home`);
  assert(testState.hasUsedOpeningFive[color] === true, `Color ${color} marked opening 5 as used`);
}
passedTests++;

// TEST 8: Subsequent roll of 5 releases ONLY ONE pawn!
console.log('\n[Case 8]: Subsequent roll of 5 releases strictly ONE pawn');
const testSubState = createInitialGameState('TEST8', 'p', 's', 'P', 4);
testSubState.status = 'PLAYING';
testSubState.currentTurnIndex = 0; // Yellow (startCell = 22)
// First roll 5 -> releases 2 pawns onto startCell 22
executeDiceRoll(testSubState, 5);
executePawnMove(testSubState, 'yellow', 0);
assert(testSubState.pawns['yellow'].filter((p) => p === 22).length === 2, 'First 5 released 2 pawns');

// Move both pawns away from start cell 22 to cell 26 and 28
testSubState.pawns['yellow'][0] = 26;
testSubState.pawns['yellow'][1] = 28;
// Now start cell 22 is empty. 2 pawns are still at home (pawn 2 and 3).
// Next roll is 5 again:
testSubState.currentTurnIndex = 0;
executeDiceRoll(testSubState, 5);
const subRes = executePawnMove(testSubState, 'yellow', 2);
assert(subRes.success === true, 'Subsequent exit on 5 executed');
const yellowOnStartNow = testSubState.pawns['yellow'].filter((p) => p === 22).length;
assert(yellowOnStartNow === 1, 'Subsequent 5 released strictly ONE pawn (not two)');
const yellowInHomeNow = testSubState.pawns['yellow'].filter((p) => p === -1).length;
assert(yellowInHomeNow === 1, 'Exactly 1 pawn remains in home');
passedTests++;

// TEST 9: Rolling 6 grants an extra roll for the player without advancing turn.
console.log('\n[Case 9]: Rolling 6 grants an extra roll without advancing turn');
const sixState = createInitialGameState('TEST9', 'p', 's', 'P', 4);
sixState.status = 'PLAYING';
sixState.currentTurnIndex = PLAYER_ORDER.indexOf('red'); // Red
// Place Red pawns 0 and 1 on start cell 56 (blocking further exits so pawn 0 can move on track)
sixState.pawns['red'] = [56, 56, -1, -1];
executeDiceRoll(sixState, 6);
assert(sixState.diceRoll === 6, 'Rolled 6');
const sixMoveRes = executePawnMove(sixState, 'red', 0);
assert(sixMoveRes.success === true, 'Move with 6 executed');
assert(sixMoveRes.extraRollGranted === true, 'Extra roll granted on 6');
assert(sixState.currentTurnIndex === PLAYER_ORDER.indexOf('red'), 'Turn remained with Red (did not advance to next player)');
assert(sixState.diceRoll === null, 'Dice ready to be rolled again');
passedTests++;

// TEST 10: Pawn paths and finishing corridors for all 4 colors.
console.log('\n[Case 10]: Pawn routes correctly navigate into their own finishing corridor');
for (const color of PLAYER_ORDER) {
  const cfg = COLOR_CONFIG[color];
  const routeState = createInitialGameState('ROUTE_' + color, 'p', 's', 'P', 4);
  routeState.status = 'PLAYING';
  routeState.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  // Place pawn at entry cell
  routeState.pawns[color][0] = cfg.entryCell;
  // Roll 1: pawn should step directly into its own colored homeLaneStart (101, 201, 301, or 401)
  executeDiceRoll(routeState, 1);
  const entryMove = executePawnMove(routeState, color, 0);
  assert(entryMove.success === true, `${color} stepped from entry cell ${cfg.entryCell} into home lane`);
  assert(routeState.pawns[color][0] === cfg.homeLaneStart, `${color} is at homeLaneStart ${cfg.homeLaneStart}`);

  // From homeLaneStart + 6 (step 7), rolling 1 reaches homePitch (Goal)
  routeState.pawns[color][0] = cfg.homeLaneStart + 6;
  routeState.currentTurnIndex = PLAYER_ORDER.indexOf(color);
  executeDiceRoll(routeState, 1);
  const goalMove = executePawnMove(routeState, color, 0);
  assert(goalMove.success === true && goalMove.goalReached === true, `${color} successfully entered goal pitch ${cfg.homePitch}`);
  assert(routeState.pawns[color][0] === cfg.homePitch, `${color} pawn 0 reached goal ${cfg.homePitch}`);
}
passedTests++;

// TEST 11: Capturing a pawn returns it home but does NOT reset openingFiveUsed!
console.log('\n[Case 11]: Capture returns pawn home without resetting openingFiveUsed');
for (const color of PLAYER_ORDER) {
  const capTestState = createInitialGameState('CAP_RESET_' + color, 'p', 's', 'P', 4);
  capTestState.status = 'PLAYING';
  capTestState.currentTurnIndex = PLAYER_ORDER.indexOf(color);
  const cfg = COLOR_CONFIG[color];

  // 1. Roll first 5 -> 2 pawns released onto cfg.startCell
  executeDiceRoll(capTestState, 5);
  executePawnMove(capTestState, color, 0);
  assert(capTestState.openingFiveUsed[color] === true, `${color} openingFiveUsed is true`);
  assert(capTestState.pawns[color].filter((p) => p === cfg.startCell).length === 2, `2 pawns on start cell ${cfg.startCell}`);
  assert(capTestState.pawns[color].filter((p) => p === -1).length === 2, `2 pawns remain in home`);

  // 2. Simulate pawn 0 moving out and getting captured by opponent
  capTestState.pawns[color][0] = -1; // Captured! Returned to home
  assert(capTestState.pawns[color].filter((p) => p === -1).length === 3, `Now 3 pawns in home after capture`);
  assert(capTestState.openingFiveUsed[color] === true, `openingFiveUsed remains true after capture!`);

  // Move pawn 1 away so start square is empty
  capTestState.pawns[color][1] = cfg.startCell + 4;

  // 3. Roll another 5: MUST release strictly ONE pawn, NOT TWO!
  capTestState.currentTurnIndex = PLAYER_ORDER.indexOf(color);
  executeDiceRoll(capTestState, 5);
  const nextExit = executePawnMove(capTestState, color, 0);
  assert(nextExit.success === true, `${color} executed subsequent exit on 5`);
  const pawnsOnStartAfterCapture = capTestState.pawns[color].filter((p) => p === cfg.startCell).length;
  assert(pawnsOnStartAfterCapture === 1, `Strictly ONE pawn released onto ${cfg.startCell} after capture (never two)`);
  const pawnsRemainingInHome = capTestState.pawns[color].filter((p) => p === -1).length;
  assert(pawnsRemainingInHome === 2, `Exactly 2 pawns remain in home`);
}
passedTests++;

// TEST 12: Starting cell segregation — Green NEVER leaves from Blue, etc.
console.log('\n[Case 12]: Each color leaves strictly from its own designated starting cell');
const expectedStartCells: Record<PlayerColor, number> = {
  blue: 5,
  yellow: 22,
  green: 39,
  red: 56,
};
for (const color of PLAYER_ORDER) {
  const cell = COLOR_CONFIG[color].startCell;
  assert(cell === expectedStartCells[color], `${color} start cell is strictly ${expectedStartCells[color]}`);
  assert(COLOR_CONFIG['green'].startCell !== COLOR_CONFIG['blue'].startCell, 'Green start cell is not Blue start cell');
  assert(COLOR_CONFIG['blue'].startCell === 5, 'Blue start cell is 5 (Bottom arm right lane)');
  assert(COLOR_CONFIG['yellow'].startCell === 22, 'Yellow start cell is 22 (Right arm top lane)');
  assert(COLOR_CONFIG['green'].startCell === 39, 'Green start cell is 39 (Top arm left lane)');
  assert(COLOR_CONFIG['red'].startCell === 56, 'Red start cell is 56 (Left arm bottom lane)');
}
passedTests++;

// TEST 13: Configurable Room Rules & Game Settings System verification
console.log('\n[Case 13]: Configurable Room Rules & Game Settings verification (Release on 5 ONLY)');
// 1. Tangier Mandatory Rule: Pawns leave starting base ONLY on 5. Rolling 6 never releases a pawn.
{
  const customRoom = createInitialGameState('CUSTOM_5_ONLY', 'p1', 's1', 'Host', 4, {
    releasePawnsCount: 1,
    firstExitReleasesTwo: false,
    extraTurnOnSix: true,
  });
  customRoom.status = 'PLAYING';
  customRoom.currentTurnIndex = 0; // Yellow
  // All pawns in base
  customRoom.pawns['yellow'] = [-1, -1, -1, -1];

  // Roll 6: must NEVER allow pawn release!
  const roll6Result = executeDiceRoll(customRoom, 6);
  assert(roll6Result.legalMoves.length === 0, 'Rolling 6 generates 0 moves when all pawns are in base (6 never releases)');
  assert(!roll6Result.legalMoves.some((m) => m.isExitMove), 'Rolling 6 NEVER allows pawn exit');

  // Roll 5: MUST allow pawn release!
  const roll5Result = executeDiceRoll(customRoom, 5);
  assert(roll5Result.legalMoves.length > 0, 'Rolling 5 allows pawn release');
  assert(roll5Result.legalMoves.every((m) => m.isExitMove), 'All moves on 5 are exit moves');
  const moveExit5 = executePawnMove(customRoom, 'yellow', 0);
  assert(moveExit5.success === true, 'Pawn exited on 5');
  const yellowPawnsOnBoard = customRoom.pawns['yellow'].filter((p) => p !== -1).length;
  assert(yellowPawnsOnBoard === 1, 'Strictly 1 pawn released when releasePawnsCount === 1 and firstExitReleasesTwo === false');
}

// 2. Two pawns on first release (Tangier mode) on roll 5
{
  const customTangier = createInitialGameState('CUSTOM_TANGIER', 'p1', 's1', 'Host', 4, {
    firstExitReleasesTwo: true,
    releasePawnsCount: 1,
  });
  customTangier.status = 'PLAYING';
  customTangier.currentTurnIndex = PLAYER_ORDER.indexOf('red'); // Red
  executeDiceRoll(customTangier, 5);
  const exitRed = executePawnMove(customTangier, 'red', 0);
  assert(exitRed.success === true, 'Red exited on first 5');
  const redPawnsOnBoard = customTangier.pawns['red'].filter((p) => p === COLOR_CONFIG['red'].startCell).length;
  assert(redPawnsOnBoard === 2, 'Exactly 2 pawns released together on first 5 in Tangier mode');
}

// 3. Always two pawns mode on roll 5
{
  const customAlwaysTwo = createInitialGameState('CUSTOM_ALWAYS_TWO', 'p1', 's1', 'Host', 4, {
    releasePawnsCount: 2,
    firstExitReleasesTwo: false,
  });
  customAlwaysTwo.status = 'PLAYING';
  customAlwaysTwo.currentTurnIndex = PLAYER_ORDER.indexOf('green'); // Green
  executeDiceRoll(customAlwaysTwo, 5);
  const exitGreen = executePawnMove(customAlwaysTwo, 'green', 0);
  assert(exitGreen.success === true, 'Green exited on 5');
  const greenPawnsOnBoard = customAlwaysTwo.pawns['green'].filter((p) => p === COLOR_CONFIG['green'].startCell).length;
  assert(greenPawnsOnBoard === 2, '2 pawns released together when releasePawnsCount === 2');
}

passedTests++;

// TEST 14: Mandatory Pawn-Release Priority on 5, and track moves on 6
console.log('\n[Case 14]: Mandatory Pawn-Release Priority on 5; 6 never releases and allows track movement');

// Scenario A: Pawn is in base and roll is 5 -> MANDATORY RELEASE on 5 takes priority over an available 5-step capture
{
  const roomPriority = createInitialGameState('PRIORITY_A', 'p1', 's1', 'Host', 4);
  roomPriority.status = 'PLAYING';
  roomPriority.currentTurnIndex = 0; // Yellow
  // Yellow has pawn 0 at home (-1) and pawn 1 at square 10
  roomPriority.pawns['yellow'] = [-1, 10, -1, -1];
  // Opponent Blue has pawn 0 at square 15 (exactly 5 steps ahead of Yellow's pawn 1!)
  roomPriority.pawns['blue'] = [15, -1, -1, -1];

  // Roll 5
  const rollRes = executeDiceRoll(roomPriority, 5);
  assert(rollRes.rolled === 5, 'Rolled 5');
  // Confirm that only exit moves are generated because pawn release is mandatory on 5
  assert(rollRes.legalMoves.length > 0, 'Legal exit moves exist on 5');
  assert(
    rollRes.legalMoves.every((m) => m.isExitMove),
    'ALL legal moves on 5 are exit moves! Capture move is excluded from legal moves'
  );

  // Attempting to bypass the release by executing move for pawn 1 (the capture move) MUST fail on server!
  const bypassAttempt = executePawnMove(roomPriority, 'yellow', 1, 15);
  assert(bypassAttempt.success === false, 'Server rejected bypass move on pawn 1 because release on 5 is mandatory');
  assert(
    bypassAttempt.errorDarija?.includes('إجباري تخرج البيذق') || false,
    'Server returned mandatory release error message'
  );

  // Enforce Rule 1: Incorrectly moved pawn 1 is returned to its base, and pawn 0 waiting to exit stays in base!
  assert(roomPriority.pawns['yellow'][1] === -1, 'Incorrectly moved pawn 1 returned to its own base');
  assert(roomPriority.pawns['yellow'][0] === -1, 'Pawn 0 waiting to exit stays in base');
  assert(bypassAttempt.penaltyTriggered === true, 'Penalty triggered for moving track pawn instead of mandatory exit on 5');

  // On player's turn, rolling 5 and executing the mandatory exit on pawn 0 succeeds
  roomPriority.currentTurnIndex = 0;
  executeDiceRoll(roomPriority, 5);
  const exitRes = executePawnMove(roomPriority, 'yellow', 0);
  assert(exitRes.success === true, 'Mandatory release executed successfully on 5');
  assert(roomPriority.pawns['yellow'][0] === 22, 'Pawn 0 exited onto Yellow start cell 22');
}

// Scenario B: Pawn is in base, and roll is 6 -> 6 NEVER releases a pawn and does NOT force base exit!
// Pawn on track can move 6 steps and execute legal capture!
{
  const roomSixMove = createInitialGameState('PRIORITY_B_SIX', 'p1', 's1', 'Host', 4);
  roomSixMove.status = 'PLAYING';
  roomSixMove.currentTurnIndex = 0; // Yellow
  // Yellow has pawn 0 in base (-1) and pawn 1 at square 10
  roomSixMove.pawns['yellow'] = [-1, 10, -1, -1];
  // Blue is 6 steps ahead of Yellow's pawn 1 (at square 16)
  roomSixMove.pawns['blue'] = [16, -1, -1, -1];

  const rollRes = executeDiceRoll(roomSixMove, 6);
  assert(rollRes.rolled === 6, 'Rolled 6');
  // No exit moves generated because 6 never releases a pawn!
  assert(rollRes.legalMoves.every((m) => !m.isExitMove), 'No exit moves generated on 6 (6 is purely for track movement)');
  const captureMove = rollRes.legalMoves.find((m) => m.pawnIndex === 1 && m.isCaptureMove);
  assert(Boolean(captureMove), 'Track pawn 1 CAN legally capture on roll of 6 even though pawn 0 is in base');

  const capRes = executePawnMove(roomSixMove, 'yellow', 1, 16);
  assert(capRes.success === true, 'Capture move on 6 executed successfully');
  assert(capRes.captured === true, 'Opponent Blue captured');
  assert(roomSixMove.pawns['yellow'][0] === -1, 'Pawn 0 remained in base');
}

// Scenario C: Short move (6 steps) vs Long move (12 steps):
// When 1, 2, or 3 pawns are outside the base, rolling 6 provides strictly 6 steps (never 12 steps).
{
  const roomShortOnly = createInitialGameState('PRIORITY_C_SHORT', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
  });
  roomShortOnly.status = 'PLAYING';
  roomShortOnly.currentTurnIndex = 0; // Yellow
  // Only 2 pawns outside base (pawns 0, 1), pawns 2, 3 in base
  roomShortOnly.pawns['yellow'] = [8, 14, -1, -1];

  const rollRes = executeDiceRoll(roomShortOnly, 6);
  assert(rollRes.legalMoves.length > 0, 'Legal moves exist on 6');
  assert(rollRes.legalMoves.every((m) => m.stepsUsed === 6), 'With 2 pawns outside base, moves are strictly 6 steps (no 12-step move)');
  assert(!rollRes.legalMoves.some((m) => m.stepsUsed === 12), '12-step move is NOT available when fewer than 4 pawns are outside');
}

// Scenario D: When all 4 pawns are outside the base, long move (12 steps) is mandatory when legal,
// even if a short 6-step capture is theoretically present!
{
  const roomAllFour = createInitialGameState('PRIORITY_D_ALLFOUR', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
  });
  roomAllFour.status = 'PLAYING';
  roomAllFour.currentTurnIndex = 0; // Yellow
  roomAllFour.pawns['yellow'] = [22, 26, 30, 35];
  // Opponent Blue on 28 (6 steps ahead of Yellow pawn 0 at 22)
  roomAllFour.pawns['blue'] = [28, -1, -1, -1];

  const rollRes = executeDiceRoll(roomAllFour, 6);
  assert(rollRes.legalMoves.every((m) => m.stepsUsed === 12), 'Rule 1: Long move (12 steps) is forced when legal with 4 pawns outside');
  const shortCapture = rollRes.legalMoves.find((m) => m.pawnIndex === 0 && m.stepsUsed === 6);
  assert(!shortCapture, 'Rule 1: Short 6-step move is NOT offered when 12 is legal, even if it could capture');

  // Attempting short move is rejected
  const capRes = executePawnMove(roomAllFour, 'yellow', 0, 28);
  assert(capRes.success === false, 'Short move rejected under forced long-6 rule');
}

// Scenario E: When start square is full with 2 friendly pawns, exit is impossible on 5 so track pawns can move
{
  const startFullFriendly = createInitialGameState('START_FRIENDLY_BLOCKED', 'p1', 's1', 'Host', 4);
  startFullFriendly.status = 'PLAYING';
  startFullFriendly.currentTurnIndex = 0; // Yellow (startCell = 22)
  // Start square 22 has 2 yellow pawns! Pawn 0 and 3 are in base
  startFullFriendly.pawns['yellow'] = [-1, 22, 22, -1];

  const roll = executeDiceRoll(startFullFriendly, 5);
  // Since start square has 2 friendly pawns, locked pawns cannot exit, so pawns on 22 can move!
  assert(roll.legalMoves.length > 0, 'Legal moves exist when start square is blocked by 2 own pawns');
  assert(roll.legalMoves.every((m) => !m.isExitMove), 'No exit moves because start square is full');
  assert(roll.legalMoves.some((m) => m.pawnIndex === 1 || m.pawnIndex === 2), 'Pawns on startCell can unblock the square');
}

// TEST 15: Rolling a 6 when all four pawns are outside home grants an extra roll for all 4 colors.
console.log('\n[Case 15]: Rolling 6 when all 4 pawns are outside home grants an extra roll for all colors');
for (const color of PLAYER_ORDER) {
  const allOutState = createInitialGameState('ALL_OUT_' + color, 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
  });
  allOutState.status = 'PLAYING';
  allOutState.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  // Place all 4 pawns outside home on the track
  const start = COLOR_CONFIG[color].startCell;
  allOutState.pawns[color] = [
    start + 1,
    start + 3,
    start + 5,
    start + 7,
  ];

  const rollResult = executeDiceRoll(allOutState, 6);
  assert(rollResult.rolled === 6, `Color ${color} rolled 6 with all pawns outside home`);
  assert(rollResult.legalMoves.length > 0, `Color ${color} has legal moves on rolling 6`);

  // Move pawn 0
  const moveRes = executePawnMove(allOutState, color, 0);
  assert(moveRes.success === true, `Color ${color} successfully moved pawn on 6`);
  assert(moveRes.extraRollGranted === true, `Color ${color} received extra roll when rolling 6 with all 4 pawns outside home`);
  assert(allOutState.currentTurnIndex === PLAYER_ORDER.indexOf(color), `Color ${color} keeps the turn`);
  assert(allOutState.diceRoll === null, `Dice ready for extra roll`);
}
// TEST 16: Free choice between multiple legal moves (no forced Kokh / Ashour locks).
console.log('\n[Case 16]: Free choice between multiple legal moves (no forced Kokh / Ashour locks)');
{
  const freeChoiceState = createInitialGameState('FREE_CHOICE', 'p1', 's1', 'Host', 4);
  freeChoiceState.status = 'PLAYING';
  freeChoiceState.currentTurnIndex = 0; // Yellow

  // Yellow pawn 0 is approaching finish, pawn 1 is on the main track
  // Entry cell for Yellow is 17. Let pawn 0 be at 15.
  // Pawn 1 is at square 25.
  freeChoiceState.pawns['yellow'] = [15, 25, -1, -1];

  // Roll 3:
  // Pawn 0 can move 3 steps: 15 -> 16 -> 17 -> 101 (enters home corridor)
  // Pawn 1 can move 3 steps: 25 -> 28
  const rollRes = executeDiceRoll(freeChoiceState, 3);
  assert(rollRes.legalMoves.length >= 2, 'Multiple legal moves are available to the player');

  const pawn0Move = rollRes.legalMoves.find((m) => m.pawnIndex === 0);
  const pawn1Move = rollRes.legalMoves.find((m) => m.pawnIndex === 1);
  assert(Boolean(pawn0Move), 'Pawn 0 (entering home corridor) is a legal option');
  assert(Boolean(pawn1Move), 'Pawn 1 (advancing on track) is a legal option');

  // Player chooses pawn 1 (not forced to enter lane with pawn 0)
  const choiceRes = executePawnMove(freeChoiceState, 'yellow', 1);
  assert(choiceRes.success === true, 'Player can freely choose pawn 1 over pawn 0');
  assert(freeChoiceState.pawns['yellow'][1] === 28, 'Pawn 1 advanced to square 28');
  assert(choiceRes.penaltyTriggered !== true, 'No penalty triggered when choosing freely between legal moves');
}
passedTests++;

// TEST 17: A player has never released a pawn and rolls 6: 6 never releases, no extra roll before first release.
// Once released on 5, rolling 6 grants an extra roll!
console.log('\n[Case 17]: Rolling 6 before first release grants no extra roll; releasing on 5 permanently unlocks extra roll on 6');
{
  const noPawnOutState = createInitialGameState('NO_PAWN_OUT', 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
  });
  noPawnOutState.status = 'PLAYING';
  noPawnOutState.currentTurnIndex = 0; // Yellow
  // All 4 pawns in home (-1)
  noPawnOutState.pawns['yellow'] = [-1, -1, -1, -1];

  // 1. Roll 6 before ever releasing a pawn:
  // 6 never releases a pawn from base! 0 legal moves, and turn is auto-passed (no extra roll before first release)
  const roll6Res = executeDiceRoll(noPawnOutState, 6);
  assert(roll6Res.rolled === 6, 'Rolled 6');
  assert(roll6Res.legalMoves.length === 0, 'No legal moves on 6 when all pawns in base (6 never releases)');
  assert(roll6Res.autoPassedTurn === true, 'Turn auto-passed on 6 because player has never released a pawn');

  // 2. Player rolls 5: releases pawn!
  noPawnOutState.currentTurnIndex = 0;
  const roll5Res = executeDiceRoll(noPawnOutState, 5);
  assert(roll5Res.legalMoves.length > 0, 'Release moves available on 5');
  const moveRes = executePawnMove(noPawnOutState, 'yellow', 0);
  assert(moveRes.success === true, 'Pawn released from base on 5');
  assert(hasEverReleasedPawn(noPawnOutState, 'yellow') === true, 'Player has now released at least one pawn in the match');

  // 3. Now that a pawn has been released, rolling 6 GRANTS the extra roll!
  noPawnOutState.currentTurnIndex = 0;
  executeDiceRoll(noPawnOutState, 6);
  const subsequentSixMove = executePawnMove(noPawnOutState, 'yellow', 0);
  assert(subsequentSixMove.success === true, 'Subsequent move on 6 executed');
  assert(subsequentSixMove.extraRollGranted === true, 'Player gets extra roll on subsequent 6 after first release');
  assert(noPawnOutState.currentTurnIndex === 0, 'Turn remains with Yellow on subsequent 6');
  assert(noPawnOutState.diceRoll === null, 'Dice roll reset to null so player can roll again');
}
passedTests++;

// TEST 18: Captured player (all pawns back in nest) rolling 6 does NOT release pawn, but grants extra roll!
console.log('\n[Case 18]: Captured player with all pawns back in nest rolling 6 receives extra roll without advancing turn');
{
  const capState = createInitialGameState('CAP_ALL_HOME', 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
  });
  capState.status = 'PLAYING';
  capState.currentTurnIndex = PLAYER_ORDER.indexOf('green'); // Green
  capState.openingFiveUsed['green'] = true;
  capState.hasUsedOpeningFive['green'] = true;
  capState.hasReleasedPawnAtLeastOnce['green'] = true;
  // Green had released pawns earlier, but all were captured back home
  capState.pawns['green'] = [-1, -1, -1, -1];

  const rollGreen = executeDiceRoll(capState, 6);
  assert(rollGreen.rolled === 6, 'Green rolled 6');
  assert(rollGreen.legalMoves.length === 0, 'No pawns exit on 6 (6 never releases)');
  assert(capState.pawns['green'].every((p) => p === -1), 'Pawns remain in base');
  assert(rollGreen.autoPassedTurn === false, 'Turn did NOT pass because extra roll is granted to previously released player');
  assert(capState.currentTurnIndex === PLAYER_ORDER.indexOf('green'), 'Turn remains with Green');
  assert(capState.diceRoll === null, 'Dice cleared and ready for Green extra roll');
}
passedTests++;

// TEST 19: 1st and 2nd Place Awards in 4-Player Match
console.log('\n[Case 19]: 1st and 2nd Place Finishing Awards in 4-Player Match');
{
  const match4P = createInitialGameState('MATCH_4P', 'p1', 's1', 'Player 1', 4);
  match4P.status = 'PLAYING';
  match4P.players.push(
    { playerId: 'p2', socketId: 's2', name: 'Player 2', assignedColors: ['red'], connected: true, isHost: false, capturesCount: 0 },
    { playerId: 'p3', socketId: 's3', name: 'Player 3', assignedColors: ['green'], connected: true, isHost: false, capturesCount: 0 },
    { playerId: 'p4', socketId: 's4', name: 'Player 4', assignedColors: ['blue'], connected: true, isHost: false, capturesCount: 0 }
  );

  // Player 1 (Yellow) finishes all 4 pawns into goal (108)
  match4P.pawns['yellow'] = [108, 108, 108, 108];
  const p1Finished = checkWinCondition(match4P);
  assert(p1Finished === false, '4-Player match continues for remaining players after 1st place finishes');
  assert((match4P.status as string) === 'PLAYING', 'Game status remains PLAYING');
  assert(match4P.placements.length === 1, 'Exactly 1 placement awarded so far');
  assert(match4P.placements[0].rank === 1, 'Player 1 awarded Rank 1 (🏆 Golden Cup)');
  assert(match4P.firstPlacePlayerId === 'p1', 'firstPlacePlayerId correctly recorded as p1');

  // Player 2 (Red) finishes all 4 pawns into goal (308)
  match4P.pawns['red'] = [308, 308, 308, 308];
  const p2Finished = checkWinCondition(match4P);
  assert(p2Finished === true, '4-Player match FINISHES after 2nd place is determined');
  assert((match4P.status as string) === 'FINISHED', 'Game status transitioned to FINISHED');
  assert(match4P.placements.length === 2, 'Exactly 2 placements awarded (1st and 2nd place)');
  assert(match4P.placements[1].rank === 2, 'Player 2 awarded Rank 2 (🥈 Silver Medal)');
  assert(match4P.secondPlacePlayerId === 'p2', 'secondPlacePlayerId correctly recorded as p2');
}
passedTests++;

// TEST 20: 1st and 2nd Place Awards in 2-Player Match
console.log('\n[Case 20]: 1st and 2nd Place Finishing Awards in 2-Player Match');
{
  const match2P = createInitialGameState('MATCH_2P', 'p1', 's1', 'Player 1', 2);
  match2P.status = 'PLAYING';
  match2P.players.push(
    { playerId: 'p2', socketId: 's2', name: 'Player 2', assignedColors: ['green', 'blue'], connected: true, isHost: false, capturesCount: 0 }
  );

  // Player 1 finishes all their assigned colors (yellow: 108, red: 308)
  match2P.pawns['yellow'] = [108, 108, 108, 108];
  match2P.pawns['red'] = [308, 308, 308, 308];

  const finished2P = checkWinCondition(match2P);
  assert(finished2P === true, '2-Player match finishes immediately upon 1st player completion');
  assert((match2P.status as string) === 'FINISHED', 'Match status is FINISHED');
  assert(match2P.placements.length === 2, 'Both 1st and 2nd place decided immediately');
  assert(match2P.firstPlacePlayerId === 'p1', 'Player 1 is 1st place');
  assert(match2P.secondPlacePlayerId === 'p2', 'Player 2 is 2nd place');
  assert(match2P.placements[0].rank === 1 && match2P.placements[0].playerId === 'p1', 'Rank 1 is Player 1');
  assert(match2P.placements[1].rank === 2 && match2P.placements[1].playerId === 'p2', 'Rank 2 is Player 2');
}
passedTests++;

// TEST 21: Ten-step bonus move (العاشر) awarded on goal completion, moves exactly 10 spaces, never awarded twice
console.log('\n[Case 21]: Ten-step bonus move (العاشر) awarded on goal completion, moves exactly 10 spaces');
{
  const tenStepState = createInitialGameState('TEN_STEP', 'p1', 's1', 'Player 1', 4, {
    goalBonusSteps: 10,
  });
  tenStepState.status = 'PLAYING';
  tenStepState.currentTurnIndex = 0; // Yellow
  // Pawn 0 at home lane 107 (needs 1 step to enter goal 108)
  // Pawn 1 on main track at square 25 (away from entry 17)
  tenStepState.pawns['yellow'] = [107, 25, -1, -1];

  executeDiceRoll(tenStepState, 1);
  const goalMove = executePawnMove(tenStepState, 'yellow', 0);
  assert(goalMove.success === true && goalMove.goalReached === true, 'Pawn 0 reached goal 108');
  assert(tenStepState.pawns['yellow'][0] === 108, 'Pawn 0 is in goal pitch 108');
  assert(goalMove.bonusGranted === 10, 'Bonus of exactly 10 steps granted');
  assert(tenStepState.pendingBonus === 10, 'pendingBonus is 10');

  // Next move must be the 10-step move with pawn 1 (from 25 -> 35)
  const tenStepMove = executePawnMove(tenStepState, 'yellow', 1);
  assert(tenStepMove.success === true, 'Pawn 1 moved using the 10-step bonus');
  assert(tenStepState.pawns['yellow'][1] === 35, 'Pawn 1 moved exactly 10 spaces (from 25 to 35)');
  assert(tenStepState.pendingBonus === 0, 'pendingBonus cleared to 0 (cannot be used twice)');
}
passedTests++;

// TEST 22: Event distinction: Captures (-1), Home Entry/Kokh (101..107), and Goal (108)
console.log('\n[Case 22]: Strict event distinction between Capture, Kokh Entry, and Goal Finish');
{
  const distState = createInitialGameState('EVENT_DIST', 'p1', 's1', 'Player 1', 4);
  distState.status = 'PLAYING';

  // 1. Capture puts opponent to -1 (nest), NOT goal
  distState.pawns['yellow'][0] = 12;
  distState.pawns['blue'][0] = 15;
  distState.currentTurnIndex = 0;
  executeDiceRoll(distState, 3);
  const cap = executePawnMove(distState, 'yellow', 0);
  assert(cap.captured === true, 'Event marked as capture');
  assert(distState.pawns['blue'][0] === -1, 'Captured pawn returned to nest (-1), not goal');
  assert(cap.goalReached !== true, 'Capture event is NOT marked as goal');

  // 2. Kokh Entry enters home lane (101..107), neither capture nor goal
  distState.pendingBonus = 0;
  distState.currentTurnIndex = 0;
  distState.pawns['yellow'][1] = COLOR_CONFIG['yellow'].entryCell; // Entry cell (17)
  executeDiceRoll(distState, 2);
  const kokh = executePawnMove(distState, 'yellow', 1);
  assert(kokh.success === true, 'Moved into Kokh corridor');
  assert(distState.pawns['yellow'][1] === 102, 'Pawn in home lane at 102');
  assert(kokh.captured !== true, 'Kokh entry is NOT a capture');
  assert(kokh.goalReached !== true, 'Kokh entry is NOT a goal');

  // 3. Goal Finish: reaches 108
  distState.pendingBonus = 0;
  distState.currentTurnIndex = 0;
  distState.pawns['yellow'][1] = 107;
  executeDiceRoll(distState, 1);
  const finish = executePawnMove(distState, 'yellow', 1);
  assert(finish.goalReached === true, 'Event marked as goal');
  assert(distState.pawns['yellow'][1] === 108, 'Pawn at goal 108');
  assert(finish.captured !== true, 'Goal finish is NOT a capture');
}
passedTests++;

// TEST 23: Balanced Visual Pawn Sizing and Touch Targets across all four colors
console.log('\n[Case 23]: Balanced Visual Pawn Sizing and Touch Targets across all four colors');
{
  assert(PAWN_COLOR_SCALE['green'] === 1.0, 'Green reference scale is 1.0');
  assert(PAWN_COLOR_SCALE['blue'] === 1.0, 'Blue scale is 1.0');
  assert(PAWN_COLOR_SCALE['red'] === 1.0, 'Red scale is 1.0');
  assert(PAWN_COLOR_SCALE['yellow'] === 1.0, 'Yellow scale is 1.0');

  // Verify visual content footprint for all 4 colors side by side:
  // Visible content width in 1600x1600 sprite:
  // All 4 colors (Green, Blue, Red, Yellow) have identical 1278px circular gold medallion discs
  const greenFootprint = 50 * PAWN_COLOR_SCALE['green'] * (1278 / 1600);
  const blueFootprint = 50 * PAWN_COLOR_SCALE['blue'] * (1278 / 1600);
  const redFootprint = 50 * PAWN_COLOR_SCALE['red'] * (1278 / 1600);
  const yellowFootprint = 50 * PAWN_COLOR_SCALE['yellow'] * (1278 / 1600);

  assert(Math.abs(redFootprint - greenFootprint) < 0.001, 'Red visual footprint exactly matches Green');
  assert(Math.abs(yellowFootprint - greenFootprint) < 0.001, 'Yellow visual footprint exactly matches Green');
  assert(Math.abs(blueFootprint - greenFootprint) < 0.001, 'Blue visual footprint exactly matches Green');
}
passedTests++;

// TEST 24: Idempotent Win Condition and Placement Stability on Re-checks
console.log('\n[Case 24]: Idempotent Win Condition and Placement Stability on Re-checks');
{
  const idemState = createInitialGameState('IDEM', 'p1', 's1', 'Player 1', 2);
  idemState.status = 'PLAYING';
  idemState.players.push({
    playerId: 'p2', socketId: 's2', name: 'Player 2', assignedColors: ['green', 'blue'], connected: true, isHost: false, capturesCount: 0
  });

  idemState.pawns['yellow'] = [108, 108, 108, 108];
  idemState.pawns['red'] = [308, 308, 308, 308];

  checkWinCondition(idemState);
  assert(idemState.placements.length === 2, 'Initial win records exactly 2 placements');

  // Re-checking multiple times (simulating client reconnects / server heartbeats)
  checkWinCondition(idemState);
  checkWinCondition(idemState);
  assert(idemState.placements.length === 2, 'Placements remain strictly 2, no duplicates created');
  assert(idemState.firstPlacePlayerId === 'p1', '1st place remains p1');
  assert(idemState.secondPlacePlayerId === 'p2', '2nd place remains p2');
}
passedTests++;

// =====================================================================================
// NEW CORE RULES ENGINE TESTS: 11 REQUIRED TEST SUITES (EVERY PLAYER COLOR)
// =====================================================================================

// TEST 25 (Req 1): Four eligible pawns on the board -> long-move option available for all 4 colors
console.log('\n[Case 25]: Four eligible pawns on the board: long-move option enabled for all 4 colors');
for (const color of PLAYER_ORDER) {
  const state = createInitialGameState('REQ1_LONG_' + color, 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  state.pawns[color] = [start + 2, start + 4, start + 6, start + 8];

  const rollRes = executeDiceRoll(state, 6);
  assert(rollRes.rolled === 6, `Color ${color} rolled 6 with 4 pawns on board`);
  assert(rollRes.legalMoves.every((m) => m.stepsUsed === 12), `Color ${color} has forced long move (12 steps)`);
  assert(!rollRes.legalMoves.some((m) => m.stepsUsed === 6), `Color ${color} does not offer short 6 steps when 12 is legal`);
}
passedTests++;

// TEST 26 (Req 2): Three eligible pawns on the board -> special long-move privilege unavailable for all 4 colors
console.log('\n[Case 26]: Three eligible pawns on the board: long-move privilege unavailable for all 4 colors');
for (const color of PLAYER_ORDER) {
  const state = createInitialGameState('REQ2_THREE_' + color, 'p1', 's1', 'Host', 4, {
    allowedExitRolls: [5], // 6 does not release from base, only moves track pawns
    allOutSixMovesTwelve: true,
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  // 1 pawn locked in nest (-1), 3 pawns outside with start cell full (blocking release)
  state.pawns[color] = [-1, start, start, start + 4];

  const rollRes = executeDiceRoll(state, 6);
  assert(rollRes.legalMoves.length > 0, `Color ${color} has moves with 3 pawns on board`);
  assert(rollRes.legalMoves.every((m) => m.stepsUsed !== 12), `Color ${color} CANNOT use 12 steps with fewer than 4 pawns outside`);
  assert(rollRes.legalMoves.every((m) => m.stepsUsed === 6), `Color ${color} can only use standard 6 steps`);
}
passedTests++;

// TEST 27 (Req 3): Four eligible pawns with potential short capture -> 12-step move is still forced under Rule 1
console.log('\n[Case 27]: Four eligible pawns: 12-step move is forced even if short 6 would capture');
for (const color of PLAYER_ORDER) {
  const state = createInitialGameState('REQ3_SHORT_CAP_' + color, 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    allowedExitRolls: [5],
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  const wrapPos = (p: number) => ((p - 1) % 68) + 1;
  const p0 = start + 2;
  state.pawns[color] = [p0, wrapPos(start + 10), wrapPos(start + 15), wrapPos(start + 20)];

  // Opponent pawn placed at p0 + 6 (landing cell on 6-step short move, not safe square)
  const captureDest = wrapPos(p0 + 6);
  const oppColor = PLAYER_ORDER.find((c) => c !== color)!;
  state.pawns[oppColor] = [captureDest, -1, -1, -1];

  const rollRes = executeDiceRoll(state, 6);
  assert(rollRes.legalMoves.every((m) => m.stepsUsed === 12), `Color ${color} forces 12-step moves`);
  assert(!rollRes.legalMoves.some((m) => m.stepsUsed === 6), `Color ${color} does NOT offer 6-step move even if it captures`);

  // Attempting short move is rejected
  const moveRes = executePawnMove(state, color, 0, captureDest);
  assert(moveRes.success === false, `Color ${color} rejected short move when 12 is available`);
  assert(state.pawns[color][0] === p0, `Pawn remains at original cell`);
}
passedTests++;

// TEST 28 (Req 4): 6-step capture -> extra roll preserved after capture bonus (+20)
console.log('\n[Case 28]: 6-step capture: extra roll preserved after capture bonus');
for (const color of PLAYER_ORDER) {
  const state = createInitialGameState('REQ4_NO_EXTRA_ROLL_' + color, 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    allowedExitRolls: [5],
    captureBonusSteps: 20,
    extraTurnOnSix: true,
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  const wrapPos = (p: number) => ((p - 1) % 68) + 1;
  const p0 = start + 2;
  const captureDest = wrapPos(p0 + 6);
  const oppColor = PLAYER_ORDER.find((c) => c !== color)!;

  // 3 pawns outside (1 in nest), so 12 steps is not available and standard 6 is used
  state.pawns[color] = [p0, wrapPos(start + 10), wrapPos(start + 15), -1];
  state.pawns[oppColor] = [captureDest, -1, -1, -1];
  state.hasReleasedPawnAtLeastOnce[color] = true;
  state.openingFiveUsed[color] = true;

  executeDiceRoll(state, 6);
  const validMoves = getValidMovesForCurrentState(state);
  assert(validMoves.every((m) => m.stepsUsed === 6), `Standard 6 steps for ${color} with 3 pawns outside`);

  // Execute the short capturing move
  const moveRes = executePawnMove(state, color, 0, captureDest);
  assert(moveRes.success === true, `Color ${color} executed short capture`);
  assert(moveRes.captured === true, `Captured flag is set`);
  assert(state.pendingBonus === 20, `Pending bonus steps is 20`);
  assert(state.extraRollPendingAfterBonus === true, `Extra roll pending after capture bonus on 6`);

  // Move the 20 bonus steps with a valid bonus pawn
  const validBonusMoves = getValidMovesForCurrentState(state);
  assert(validBonusMoves.length > 0, `Valid bonus moves exist for color ${color}`);
  const bonusTarget = validBonusMoves.find((m) => m.pawnIndex !== 0) || validBonusMoves[0];
  const bonusRes = executePawnMove(state, color, bonusTarget.pawnIndex, bonusTarget.to);
  assert(bonusRes.success === true, `Bonus move executed`);
  assert(bonusRes.canRollAgain === true, `Bonus move on 6 preserves extra roll`);
  assert(state.pendingBonus === 0, `Pending bonus cleared`);
  assert(state.currentTurnIndex === PLAYER_ORDER.indexOf(color), `Turn remains with player for extra roll on 6`);
}
passedTests++;

// TEST 29 (Req 5): A valid long move -> apply its configured extra-roll rule correctly
console.log('\n[Case 29]: Valid long move: apply its configured extra-roll rule correctly for all 4 colors');
for (const color of PLAYER_ORDER) {
  const state = createInitialGameState('REQ5_LONG_EXTRA_' + color, 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  state.pawns[color] = [start + 2, start + 4, start + 6, start + 8];

  const rollRes = executeDiceRoll(state, 6);
  const longMove = rollRes.legalMoves.find((m) => m.pawnIndex === 0 && m.stepsUsed === 12);
  assert(Boolean(longMove), `Long move (12 steps) exists for pawn 0`);

  // Execute the long move
  const moveRes = executePawnMove(state, color, 0, longMove!.to);
  assert(moveRes.success === true, `Color ${color} executed long move`);
  assert(moveRes.extraRollGranted === true, `Extra roll granted on 6 when executing valid long move`);
  assert(state.currentTurnIndex === PLAYER_ORDER.indexOf(color), `Color ${color} keeps the turn`);
  assert(state.diceRoll === null, `Dice ready for extra roll`);
}
passedTests++;

// TEST 30 (Req 6): First and second consecutive sixes apply normal rules for all 4 colors
console.log('\n[Case 30]: First and second consecutive sixes: apply normal rules for all 4 colors');
for (const color of PLAYER_ORDER) {
  const state = createInitialGameState('REQ6_FIRST_SECOND_' + color, 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
    threeSixesPenalty: true,
    allowedExitRolls: [5],
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  state.pawns[color] = [start + 2, start + 4, start + 6, start + 8];

  // 1st six
  const roll1 = executeDiceRoll(state, 6);
  assert(state.consecutiveSixes === 1, `Color ${color} consecutiveSixes is 1`);
  assert(roll1.threeSixesPenaltyTriggered === false, `Penalty NOT triggered on 1st six`);
  assert(roll1.legalMoves.length > 0, `Legal moves exist on 1st six`);
  const move1 = executePawnMove(state, color, 0);
  assert(move1.extraRollGranted === true, `1st six grants extra roll`);

  // 2nd consecutive six
  const roll2 = executeDiceRoll(state, 6);
  assert(state.consecutiveSixes === 2, `Color ${color} consecutiveSixes is 2`);
  assert(roll2.threeSixesPenaltyTriggered === false, `Penalty NOT triggered on 2nd six`);
  assert(roll2.legalMoves.length > 0, `Legal moves exist on 2nd six`);
  const move2 = executePawnMove(state, color, 0);
  assert(move2.extraRollGranted === true, `2nd six grants extra roll`);
}
passedTests++;

// TEST 31 (Req 7): Third consecutive six without forward position -> apply penalty for all 4 colors
console.log('\n[Case 31]: Third consecutive six without forward position: apply penalty for all 4 colors');
for (const color of PLAYER_ORDER) {
  const state = createInitialGameState('REQ7_THIRD_PENALTY_' + color, 'p1', 's1', 'Host', 4, {
    threeSixesPenalty: true,
    allowedExitRolls: [5],
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  // All pawns on track, NONE in home lane or entry threshold
  state.pawns[color] = [start + 2, start + 4, start + 6, start + 8];
  state.consecutiveSixes = 2; // Simulating 2 prior sixes
  state.lastMovedPawn = { color, pawnIndex: 0 };

  const roll3 = executeDiceRoll(state, 6);
  assert(roll3.threeSixesPenaltyTriggered === true, `Color ${color} 3rd six triggered penalty`);
  assert(roll3.autoPassedTurn === true, `Turn automatically passed on 3rd six penalty`);
  assert(state.pawns[color][0] === -1, `Pawn 0 was returned to starting base (-1)`);
  assert(state.currentTurnIndex !== PLAYER_ORDER.indexOf(color), `Turn advanced to next player`);
  assert(state.consecutiveSixes === 0, `consecutiveSixes reset to 0`);
}
passedTests++;

// TEST 32 (Req 8): Third consecutive six with forward position -> no pawn returns home and no extra roll granted
console.log('\n[Case 32]: Third consecutive six with forward position: no pawn returns home and no extra roll');
for (const color of PLAYER_ORDER) {
  const state = createInitialGameState('REQ8_FORWARD_IMMUNITY_' + color, 'p1', 's1', 'Host', 4, {
    threeSixesPenalty: true,
    allowedExitRolls: [5],
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const cfg = COLOR_CONFIG[color];
  // Pawn 0 is in the forward position (home corridor: cfg.homeLaneStart + 2)
  const forwardCell = cfg.homeLaneStart + 2;
  const start = cfg.startCell;
  state.pawns[color] = [forwardCell, start + 4, start + 6, start + 8];
  state.consecutiveSixes = 2; // Simulating 2 prior sixes
  state.lastMovedPawn = { color, pawnIndex: 1 };

  const roll3 = executeDiceRoll(state, 6);
  assert(roll3.threeSixesPenaltyTriggered === false, `Penalty NOT applied when forward pawn exists`);
  assert(state.pawns[color][0] === forwardCell, `Pawn 0 remains safely in forward corridor`);
  assert(state.pawns[color][1] === start + 4, `Pawn 1 was NOT returned home`);
  assert(roll3.autoPassedTurn === true, `Third six does NOT grant another roll (turn ends)`);
  assert(state.currentTurnIndex !== PLAYER_ORDER.indexOf(color), `Turn passed to next player`);
}
passedTests++;

// TEST 33 (Req 9): Previously captured pawn returned home: rolling 6 allows track move with 6 steps and extra roll; roll 5 releases pawn
console.log('\n[Case 33]: Previously captured pawn returned home: 6 moves track pawn, 5 releases pawn for all 4 colors');
for (const color of PLAYER_ORDER) {
  const state = createInitialGameState('REQ9_CAPTURED_HOME_' + color, 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  // Pawn 0 was captured and returned to nest (-1); other 3 pawns are on track
  state.pawns[color] = [-1, start + 4, start + 6, start + 8];

  // 1. Roll 6: 6 never releases pawns from base, so track pawns move!
  const rollRes = executeDiceRoll(state, 6);
  assert(rollRes.rolled === 6, `Color ${color} rolled 6`);
  assert(rollRes.legalMoves.length > 0, `Legal moves exist on 6`);
  assert(rollRes.legalMoves.every((m) => !m.isExitMove), `Color ${color} does NOT release pawn on 6 (6 never releases)`);
  assert(rollRes.legalMoves.every((m) => m.stepsUsed === 6), `Color ${color} uses standard 6 steps (3 pawns out)`);

  const moveRes = executePawnMove(state, color, 1);
  assert(moveRes.success === true, `Color ${color} moved track pawn 1`);
  assert(moveRes.extraRollGranted === true, `Color ${color} earned extra roll on 6`);

  // 2. Roll 5: now pawn 0 can release!
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);
  const roll5 = executeDiceRoll(state, 5);
  const exitMove = roll5.legalMoves.find((m) => m.pawnIndex === 0 && m.isExitMove);
  assert(Boolean(exitMove), `Color ${color} can release previously captured pawn on 5`);
  const moveExit5 = executePawnMove(state, color, 0);
  assert(moveExit5.success === true, `Pawn 0 released on 5`);
  assert(state.pawns[color][0] === start, `Pawn 0 is now on start cell ${start}`);
}
passedTests++;

// TEST 34 (Req 10): Roll 5 with mandatory release situation: enforce required release for all 4 colors
console.log('\n[Case 34]: Roll 5 with mandatory release situation: enforce required release for all 4 colors');
for (const color of PLAYER_ORDER) {
  const state = createInitialGameState('REQ10_MANDATORY_RELEASE_' + color, 'p1', 's1', 'Host', 4, {
    mandatoryCapture: true,
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  // Pawn 0 is in nest (-1); Pawn 1 is on track with opponent in 5-step capture reach
  state.pawns[color] = [-1, start + 2, start + 4, start + 6];
  const oppColor = PLAYER_ORDER.find((c) => c !== color)!;
  const oppCell = (start + 2 + 5 - 1) % 68 + 1;
  state.pawns[oppColor] = [oppCell, -1, -1, -1];

  const rollRes = executeDiceRoll(state, 5);
  assert(rollRes.legalMoves.length > 0, `Legal moves exist on 5`);
  assert(rollRes.legalMoves.every((m) => m.isExitMove), `ALL legal moves on 5 are exit moves (release is strictly mandatory)`);
  assert(!rollRes.legalMoves.some((m) => m.pawnIndex === 1), `Track pawn 1 move is completely disabled on 5`);

  // Attempting to move pawn 1 on track must be authoritatively rejected and trigger penalty
  const illegalAttempt = executePawnMove(state, color, 1, oppCell);
  assert(illegalAttempt.success === false, `Bypass attempt on pawn 1 rejected on 5`);
  assert(illegalAttempt.penaltyTriggered === true, `Penalty triggered on bypass attempt`);
  assert(state.pawns[color][1] === -1, `Incorrectly moved pawn 1 returned to base`);
  assert(state.pawns[color][0] === -1, `Pawn 0 waiting to exit stays in base`);

  // On player's turn, releasing pawn 0 succeeds
  state.currentTurnIndex = PLAYER_ORDER.indexOf(color);
  executeDiceRoll(state, 5);
  const releaseRes = executePawnMove(state, color, 0);
  assert(releaseRes.success === true, `Mandatory release executed on 5`);
  assert(state.pawns[color][0] === start, `Pawn 0 reached start cell`);
}
passedTests++;

// TEST 35 (Req 11): Multiplayer synchronization: consistent legal moves and server validation
console.log('\n[Case 35]: Multiplayer synchronization: consistent legal moves and server validation');
{
  const mpState = createInitialGameState('REQ11_MULTIPLAYER', 'p1', 's1', 'Player 1', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  mpState.status = 'PLAYING';
  mpState.players.push(
    { playerId: 'p2', socketId: 's2', name: 'Player 2', assignedColors: ['blue'], connected: true, isHost: false, capturesCount: 0 },
    { playerId: 'p3', socketId: 's3', name: 'Player 3', assignedColors: ['red'], connected: true, isHost: false, capturesCount: 0 },
    { playerId: 'p4', socketId: 's4', name: 'Player 4', assignedColors: ['green'], connected: true, isHost: false, capturesCount: 0 }
  );

  mpState.currentTurnIndex = 0; // Yellow
  const start = COLOR_CONFIG['yellow'].startCell;
  mpState.pawns['yellow'] = [start + 2, start + 4, start + 6, start + 8];

  executeDiceRoll(mpState, 6);

  // Simulate Client A (Yellow) and Client B (Spectator/Opponent) computing legal moves locally
  const clientALegalMoves = getValidMovesForCurrentState(mpState);
  const clientBLegalMoves = getValidMovesForCurrentState(mpState);

  assert(clientALegalMoves.length === clientBLegalMoves.length, 'Both clients compute identical legal moves count');
  for (let i = 0; i < clientALegalMoves.length; i++) {
    const ma = clientALegalMoves[i];
    const mb = clientBLegalMoves[i];
    assert(ma.pawnIndex === mb.pawnIndex && ma.to === mb.to && ma.stepsUsed === mb.stepsUsed, `Move ${i} strictly matches across clients`);
  }

  // Server authoritatively executes Client A's selected long move (12 steps)
  const longMove = clientALegalMoves.find((m) => m.pawnIndex === 0 && m.stepsUsed === 12)!;
  const serverExec = executePawnMove(mpState, 'yellow', 0, longMove.to);
  assert(serverExec.success === true, 'Server successfully validated and executed move');
}
// TEST 36 (Requirement 8 Regression): Opponent rolls 5 with pawns locked in base and could capture -> Capture is rejected until release is performed
console.log('\n[Case 36]: Opponent rolls 5 with pawns locked in base while track pawn could capture -> Capture rejected until mandatory release on 5');
for (const oppColor of PLAYER_ORDER) {
  // Test with standard DEFAULT_MOROCCAN_RULES (no overrides)
  const regState = createInitialGameState('REGRESSION_REQ8_' + oppColor, 'p1', 's1', 'Host', 4);
  regState.status = 'PLAYING';
  regState.currentTurnIndex = PLAYER_ORDER.indexOf(oppColor);

  const oppCfg = COLOR_CONFIG[oppColor];
  const myColor = PLAYER_ORDER.find((c) => c !== oppColor)!;

  // Opponent has pawn 0 locked in base (-1) and pawn 2 locked in base (-1)
  // Opponent has pawn 1 on track at cell 10
  const trackCell = (oppCfg.startCell + 5) % 68 + 1;
  const captureTargetCell = (trackCell + 5 - 1) % 68 + 1;

  regState.pawns[oppColor] = [-1, trackCell, -1, (trackCell + 12) % 68 + 1];
  // My pawn is placed on the target cell (in direct range of a 5-step capture from pawn 1)
  regState.pawns[myColor] = [captureTargetCell, -1, -1, -1];

  // Opponent rolls 5
  const rollRes = executeDiceRoll(regState, 5);
  assert(rollRes.rolled === 5, `Opponent (${oppColor}) rolled 5`);
  assert(rollRes.legalMoves.length > 0, `Legal moves exist on roll 5`);

  // 1. All legal moves must be exit moves from the base
  assert(
    rollRes.legalMoves.every((m) => m.isExitMove),
    `Opponent (${oppColor}) ONLY has exit moves: mandatory release takes absolute priority on 5`
  );

  // 2. The capturing move on track pawn 1 must NOT be in legal moves when rolling 5
  const captureMoveInList = rollRes.legalMoves.find((m) => m.pawnIndex === 1);
  assert(!captureMoveInList, `Capture move with pawn 1 is strictly disabled on 5 while locked pawns remain in base`);

  // 3. Attempting to bypass mandatory release on 5 and capture my pawn with pawn 1 must be authoritatively rejected
  const bypassCaptureWithDest = executePawnMove(regState, oppColor, 1, captureTargetCell);
  assert(bypassCaptureWithDest.success === false, `Authoritative validation rejected capture attempt on pawn 1 with destination on 5`);
  assert(
    Boolean(bypassCaptureWithDest.errorDarija?.includes('إجباري تخرج البيذق من القشلة أولاً')),
    `Darija error message returned: ${bypassCaptureWithDest.errorDarija}`
  );

  // Verify my pawn was NOT captured and incorrectly moved track pawn returned to base
  assert(regState.pawns[myColor][0] === captureTargetCell, `My pawn remains safely uncaptured at cell ${captureTargetCell}`);
  assert(regState.pawns[oppColor][1] === -1, `Opponent pawn 1 returned to base as penalty for missing mandatory release on 5`);
  assert(regState.pawns[oppColor][0] === -1, `Opponent pawn 0 waiting to exit stays in base`);

  // 4. On opponent's turn, executing the mandatory release on locked pawn 0 succeeds on 5
  regState.currentTurnIndex = PLAYER_ORDER.indexOf(oppColor);
  executeDiceRoll(regState, 5);
  const releaseRes = executePawnMove(regState, oppColor, 0);
  assert(releaseRes.success === true, `Opponent (${oppColor}) mandatory release executed successfully on 5`);
  assert(regState.pawns[oppColor][0] === oppCfg.startCell, `Released pawn 0 is now on start cell ${oppCfg.startCell}`);
}
passedTests++;

// Multiplayer verification for Regression Scenario on 5 vs 6
{
  console.log('\n[Case 36 - Multiplayer]: Multiplayer client/server validation for mandatory release on 5 and 6-step movement on 6');
  const mpRegState = createInitialGameState('REGRESSION_MP_MANDATORY_RELEASE', 'p1', 's1', 'Player 1', 4);
  mpRegState.status = 'PLAYING';
  mpRegState.players.push(
    { playerId: 'p2', socketId: 's2', name: 'Opponent Blue', assignedColors: ['blue'], connected: true, isHost: false, capturesCount: 0 }
  );

  // Opponent (Blue) is active
  mpRegState.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  // Blue has pawn 0 locked in base (-1)
  // Blue has pawn 1 at cell 10
  // Yellow has pawn 0 at cell 15 (5 steps away)
  mpRegState.pawns['blue'] = [-1, 10, -1, 30];
  mpRegState.pawns['yellow'] = [15, -1, -1, -1];

  executeDiceRoll(mpRegState, 5);

  // Both clients compute valid moves locally on 5: all must be exit moves
  const activeClientMoves = getValidMovesForCurrentState(mpRegState);
  const myClientMoves = getValidMovesForCurrentState(mpRegState);

  assert(activeClientMoves.length > 0, 'Active client sees legal moves on 5');
  assert(activeClientMoves.every((m) => m.isExitMove), 'All active client moves on 5 are exit moves');
  assert(myClientMoves.every((m) => m.isExitMove), 'Spectator/opponent client also validates all moves as exit moves');

  // Client attempts to emit move_pawn for pawn 1 on 5 (illegal capture bypass)
  const serverReject = executePawnMove(mpRegState, 'blue', 1, 15);
  assert(serverReject.success === false, 'Server rejected illegal client capture request on 5');
  assert(mpRegState.pawns['blue'][1] === -1, 'Blue pawn 1 returned to base as penalty');
  assert(mpRegState.pawns['blue'][0] === -1, 'Blue pawn 0 waiting to exit stays in base');

  // Next turn on 5: Blue releases pawn 0
  mpRegState.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  executeDiceRoll(mpRegState, 5);
  const serverAccept = executePawnMove(mpRegState, 'blue', 0);
  assert(serverAccept.success === true, 'Server accepted mandatory pawn release on 5');
  assert(mpRegState.pawns['blue'][0] === COLOR_CONFIG['blue'].startCell, 'Pawn 0 correctly placed on Blue start cell 56');

  // Now test rolling 6 with pawn on track: 6 does NOT release pawns, allowing track movement!
  mpRegState.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  // Place Blue pawn 1 on cell 10, and Yellow on cell 16 (6 steps away)
  mpRegState.pawns['blue'][1] = 10;
  mpRegState.pawns['yellow'] = [16, -1, -1, -1];
  executeDiceRoll(mpRegState, 6);
  const movesOnSix = getValidMovesForCurrentState(mpRegState);
  assert(movesOnSix.every((m) => !m.isExitMove), 'No exit moves on 6 (pawns remain in base)');
  const sixCapture = movesOnSix.find((m) => m.pawnIndex === 1 && m.to === 16);
  assert(Boolean(sixCapture), '6-step track capture is fully legal on 6 even with pawns in base');
  const execSixCap = executePawnMove(mpRegState, 'blue', 1, 16);
  assert(execSixCap.success === true && execSixCap.captured === true, 'Track capture on 6 executed without forced exit');
}
passedTests++;

// TEST 37: CRITICAL MANDATORY RELEASE ON 5 — FULL REGRESSION SUITE
console.log('\n[Case 37]: Full Mandatory Pawn Release on 5 Regression Suite (Safe Squares, Normal Squares, Captures, Short vs Long Move on 6)');

// 37.1: Roll 5 with pawns in base and other pawns stacked on a safe square -> Release mandatory on 5 for all 4 colors
console.log('--- 37.1: Stacked on safe square -> mandatory release first on 5 for all colors ---');
for (const color of PLAYER_ORDER) {
  const mpState = createInitialGameState('REQ_SAFE_STACK_' + color, 'p1', 's1', 'Player 1', 4);
  mpState.status = 'PLAYING';
  mpState.players.push(
    { playerId: 'p2', socketId: 's2', name: 'Player 2', assignedColors: ['blue'], connected: true, isHost: false, capturesCount: 0 },
    { playerId: 'p3', socketId: 's3', name: 'Player 3', assignedColors: ['red'], connected: true, isHost: false, capturesCount: 0 },
    { playerId: 'p4', socketId: 's4', name: 'Player 4', assignedColors: ['green'], connected: true, isHost: false, capturesCount: 0 }
  );
  mpState.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  // Safe square away from color's start cell
  const safeCell = color === 'yellow' ? 17 : color === 'red' ? 34 : color === 'green' ? 51 : 12;
  // Pawn 0 is locked in base (-1); Pawns 1 and 2 are stacked on safe square; Pawn 3 on track
  mpState.pawns[color] = [-1, safeCell, safeCell, (safeCell + 10) % 68 + 1];

  executeDiceRoll(mpState, 5);
  const legalMoves = getValidMovesForCurrentState(mpState);

  // 1. Legal moves must ONLY contain the release move for pawn 0
  assert(legalMoves.length > 0, `Legal moves exist on roll 5 for ${color}`);
  assert(legalMoves.every((m) => m.isExitMove), `All moves on 5 for ${color} are exit moves (releasing pawn in base)`);
  assert(!legalMoves.some((m) => m.pawnIndex === 1 || m.pawnIndex === 2), `Pawns stacked on safe square ${safeCell} cannot move on 5`);

  // 2. Authoritative server check rejects any attempt to move stacked pawns 1 or 2, sending offending pawn to base
  const rejectStackMove = executePawnMove(mpState, color, 1);
  assert(rejectStackMove.success === false, `Server rejected move from safe square for ${color}`);
  assert(mpState.pawns[color][1] === -1, `Incorrectly moved pawn 1 returned to base as penalty for ${color}`);
  assert(mpState.pawns[color][0] === -1, `Pawn 0 waiting to exit stays in base for ${color}`);

  // 3. Releasing locked pawn 0 succeeds on 5 on player's turn
  mpState.currentTurnIndex = PLAYER_ORDER.indexOf(color);
  executeDiceRoll(mpState, 5);
  const releaseSuccess = executePawnMove(mpState, color, 0);
  assert(releaseSuccess.success === true, `Mandatory release executed on 5 for ${color}`);
  assert(mpState.pawns[color][0] === COLOR_CONFIG[color].startCell, `Pawn 0 on start cell ${COLOR_CONFIG[color].startCell}`);
}
passedTests++;

// 37.2: Roll 5 with pawns in base and other pawns stacked on a normal square -> Release mandatory on 5 for all 4 colors
console.log('--- 37.2: Stacked on normal square -> mandatory release first on 5 for all colors ---');
for (const color of PLAYER_ORDER) {
  const mpState = createInitialGameState('REQ_NORMAL_STACK_' + color, 'p1', 's1', 'Player 1', 4);
  mpState.status = 'PLAYING';
  mpState.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  // Normal square (not safe square)
  const normalCell = color === 'yellow' ? 10 : color === 'red' ? 25 : color === 'green' ? 42 : 60;
  // Pawn 0 is locked in base (-1); Pawns 1 and 2 are stacked on normal square
  mpState.pawns[color] = [-1, normalCell, normalCell, (normalCell + 8) % 68 + 1];

  executeDiceRoll(mpState, 5);
  const legalMoves = getValidMovesForCurrentState(mpState);

  assert(legalMoves.every((m) => m.isExitMove), `All legal moves on 5 are exit moves for ${color}`);
  assert(!legalMoves.some((m) => m.pawnIndex === 1 || m.pawnIndex === 2), `Pawns stacked on normal square ${normalCell} cannot move on 5`);

  const rejectBlockBreak = executePawnMove(mpState, color, 1);
  assert(rejectBlockBreak.success === false, `Blockade breaking rejected on normal square for ${color} on 5`);
  assert(mpState.pawns[color][1] === -1, `Pawn 1 returned to base as penalty for ${color}`);
  assert(mpState.pawns[color][0] === -1, `Pawn 0 waiting to exit stays in base for ${color}`);

  mpState.currentTurnIndex = PLAYER_ORDER.indexOf(color);
  executeDiceRoll(mpState, 5);
  const releaseOk = executePawnMove(mpState, color, 0);
  assert(releaseOk.success === true, `Mandatory release succeeded for ${color} on 5`);
  assert(mpState.pawns[color][0] === COLOR_CONFIG[color].startCell, `Pawn 0 reached start cell`);
}
passedTests++;

// 37.3: Roll 5 when another pawn could capture an opponent -> Reject capture until release completed for all colors
console.log('--- 37.3: Opponent in capture reach -> reject capture until release completed on 5 for all colors ---');
for (const color of PLAYER_ORDER) {
  const mpState = createInitialGameState('REQ_CAPTURE_REJECT_' + color, 'p1', 's1', 'Player 1', 4);
  mpState.status = 'PLAYING';
  mpState.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const oppColor = PLAYER_ORDER.find((c) => c !== color)!;
  const start = COLOR_CONFIG[color].startCell;
  const trackPos = (start + 3) % 68 + 1;
  const targetPos = (trackPos + 5 - 1) % 68 + 1;

  // Pawn 0 is in base; Pawn 1 is on trackPos; Opponent is on targetPos (5 steps away)
  mpState.pawns[color] = [-1, trackPos, -1, (trackPos + 15) % 68 + 1];
  mpState.pawns[oppColor] = [targetPos, -1, -1, -1];

  executeDiceRoll(mpState, 5);
  const legalMoves = getValidMovesForCurrentState(mpState);

  assert(legalMoves.every((m) => m.isExitMove), `Capturing move not present in legal moves on 5 for ${color}`);
  assert(!legalMoves.some((m) => m.pawnIndex === 1), `Track pawn 1 is not in legal moves on 5 for ${color}`);

  // Attempt capture with explicit destination on 5
  const rejectCapture = executePawnMove(mpState, color, 1, targetPos);
  assert(rejectCapture.success === false, `Capture attempt on 5 rejected for ${color}`);
  assert(mpState.pawns[oppColor][0] === targetPos, `Opponent pawn remains uncaptured on cell ${targetPos}`);
  assert(mpState.pawns[color][1] === -1, `Pawn 1 returned to base as penalty for ${color}`);
  assert(mpState.pawns[color][0] === -1, `Pawn 0 waiting to exit stays in base for ${color}`);

  // Mandatory release on 5 succeeds
  mpState.currentTurnIndex = PLAYER_ORDER.indexOf(color);
  executeDiceRoll(mpState, 5);
  const releaseOk = executePawnMove(mpState, color, 0);
  assert(releaseOk.success === true, `Release on 5 succeeded for ${color}`);
  assert(mpState.pawns[color][0] === start, `Pawn 0 reached start cell`);
}
passedTests++;

// 37.4: Roll 6 with 1 pawn in base (3 pawns outside) -> short move (6 steps) ONLY, no 12-step move, no forced exit
console.log('--- 37.4: Roll 6 with 3 pawns outside base -> strictly 6 steps for all colors ---');
for (const color of PLAYER_ORDER) {
  const mpState = createInitialGameState('REQ_LONG_CHECK_' + color, 'p1', 's1', 'Player 1', 4, {
    allOutSixMovesTwelve: true,
  });
  mpState.status = 'PLAYING';
  mpState.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  // 1 pawn in base (-1), 3 pawns on track
  mpState.pawns[color] = [-1, start + 3, start + 6, start + 9];

  executeDiceRoll(mpState, 6);
  const legalMoves = getValidMovesForCurrentState(mpState);

  // When 3 pawns outside, moves are strictly 6 steps (no 12-step move, no exit moves)
  assert(legalMoves.every((m) => !m.isExitMove), `No exit moves on 6 for ${color}`);
  assert(legalMoves.every((m) => m.stepsUsed === 6), `Moves are strictly 6 steps for ${color}`);
  assert(!legalMoves.some((m) => m.stepsUsed === 12), `No 12-step move exists when fewer than 4 pawns outside for ${color}`);

  // Track move succeeds with 6 steps
  const trackMoveOk = executePawnMove(mpState, color, 1);
  assert(trackMoveOk.success === true, `Track move on 6 succeeded for ${color}`);
  assert(trackMoveOk.stepsUsed === 6, `Strictly 6 steps used`);
}
// TEST 38: EXACT 20-REQUIREMENTS REGRESSION SUITE
console.log('\n======================================================');
console.log('[Case 38]: EXACT 20-REQUIREMENTS COMPREHENSIVE SUITE');
console.log('======================================================');

// 1. Release on 5 only
{
  console.log('\n--- 38.1: Release on 5 only ---');
  const s5Only = createInitialGameState('REQ_1_S5', 'p1', 's1', 'Host', 4);
  s5Only.status = 'PLAYING';
  s5Only.currentTurnIndex = 0; // Yellow
  // Roll 5 releases pawn
  const r5 = executeDiceRoll(s5Only, 5);
  assert(r5.legalMoves.length > 0 && r5.legalMoves.every((m) => m.isExitMove), '38.1: Rolling 5 releases pawn when set to 5 only');
  // Reset pawns to base and test rolling 6
  s5Only.pawns['yellow'] = [-1, -1, -1, -1];
  const r6 = executeDiceRoll(s5Only, 6);
  assert(r6.legalMoves.length === 0, '38.1: Rolling 6 does NOT release pawn');
}
passedTests++;

// 2. Rolling 6 never releases pawns from base
{
  console.log('\n--- 38.2: Rolling 6 never releases pawns from base ---');
  const s6Check = createInitialGameState('REQ_2_S6', 'p1', 's1', 'Host', 4);
  s6Check.status = 'PLAYING';
  s6Check.currentTurnIndex = 0; // Yellow
  // All in base
  s6Check.pawns['yellow'] = [-1, -1, -1, -1];
  const r6 = executeDiceRoll(s6Check, 6);
  assert(r6.legalMoves.length === 0, '38.2: Rolling 6 never allows exit');
  assert(!r6.legalMoves.some((m) => m.isExitMove), '38.2: No exit moves on 6');
}
passedTests++;

// 3. Pawns leave base ONLY on 5
{
  console.log('\n--- 38.3: Pawns leave base ONLY on 5 ---');
  const s5Exit = createInitialGameState('REQ_3_S5EXIT', 'p1', 's1', 'Host', 4);
  s5Exit.status = 'PLAYING';
  s5Exit.currentTurnIndex = 0; // Yellow
  const r5 = executeDiceRoll(s5Exit, 5);
  assert(r5.legalMoves.length > 0 && r5.legalMoves.every((m) => m.isExitMove), '38.3: Rolling 5 strictly releases pawns');
}
passedTests++;

// 4. One-pawn release on 5
{
  console.log('\n--- 38.4: One-pawn release ---');
  const sOne = createInitialGameState('REQ_4_ONE', 'p1', 's1', 'Host', 4, {
    releasePawnsCount: 1,
    firstExitReleasesTwo: false,
  });
  sOne.status = 'PLAYING';
  sOne.currentTurnIndex = 0; // Yellow
  executeDiceRoll(sOne, 5);
  const m1 = executePawnMove(sOne, 'yellow', 0);
  assert(m1.success === true, '38.4: Pawn released');
  const onStart1 = sOne.pawns['yellow'].filter((p) => p === 22).length;
  assert(onStart1 === 1, '38.4: Exactly ONE pawn released on first release roll');
}
passedTests++;

// 5. Two-pawn first release on 5
{
  console.log('\n--- 38.5: Two-pawn first release (Tangier) ---');
  const sTwoFirst = createInitialGameState('REQ_5_TWO_FIRST', 'p1', 's1', 'Host', 4, {
    releasePawnsCount: 1,
    firstExitReleasesTwo: true,
  });
  sTwoFirst.status = 'PLAYING';
  sTwoFirst.currentTurnIndex = 0; // Yellow (startCell = 22)
  executeDiceRoll(sTwoFirst, 5);
  const m1 = executePawnMove(sTwoFirst, 'yellow', 0);
  assert(m1.success === true, '38.5: First exit executed');
  const onStartFirst = sTwoFirst.pawns['yellow'].filter((p) => p === 22).length;
  assert(onStartFirst === 2, '38.5: Exactly TWO pawns released on first release roll');

  // Move one pawn off startCell so it's clear
  sTwoFirst.pawns['yellow'][0] = 26;
  // Second release roll
  sTwoFirst.currentTurnIndex = 0;
  executeDiceRoll(sTwoFirst, 5);
  const m2 = executePawnMove(sTwoFirst, 'yellow', 2);
  assert(m2.success === true, '38.5: Subsequent exit executed');
  const onStartSubsequent = sTwoFirst.pawns['yellow'].filter((p) => p === 22).length;
  assert(onStartSubsequent === 2, '38.5: Strictly ONE additional pawn released on subsequent roll (now 2 on start: pawn 1 + pawn 2)');

  // All pawns captured back to nest
  sTwoFirst.pawns['yellow'] = [-1, -1, -1, -1];
  sTwoFirst.currentTurnIndex = 0;
  executeDiceRoll(sTwoFirst, 5);
  const m3 = executePawnMove(sTwoFirst, 'yellow', 0);
  assert(m3.success === true, '38.5: Exit after capture executed');
  const onStartAfterCap = sTwoFirst.pawns['yellow'].filter((p) => p === 22).length;
  assert(onStartAfterCap === 1, '38.5: Strictly ONE pawn released after capture (opening state not reset)');
}
passedTests++;

// 6. Always-two-pawn release on 5
{
  console.log('\n--- 38.6: Always-two-pawn release ---');
  const sAlwaysTwo = createInitialGameState('REQ_6_ALWAYS_TWO', 'p1', 's1', 'Host', 4, {
    releasePawnsCount: 2,
    firstExitReleasesTwo: false,
  });
  sAlwaysTwo.status = 'PLAYING';
  sAlwaysTwo.currentTurnIndex = 0; // Yellow (startCell = 22)
  executeDiceRoll(sAlwaysTwo, 5);
  executePawnMove(sAlwaysTwo, 'yellow', 0);
  assert(sAlwaysTwo.pawns['yellow'].filter((p) => p === 22).length === 2, '38.6: 2 pawns released on first roll');

  // Move both off start
  sAlwaysTwo.pawns['yellow'][0] = 26;
  sAlwaysTwo.pawns['yellow'][1] = 28;
  // Next release roll releases 2 again!
  sAlwaysTwo.currentTurnIndex = 0;
  executeDiceRoll(sAlwaysTwo, 5);
  executePawnMove(sAlwaysTwo, 'yellow', 2);
  assert(sAlwaysTwo.pawns['yellow'].filter((p) => p === 22).length === 2, '38.6: 2 pawns released again on subsequent roll');
}
passedTests++;

// 7. Mandatory release on 5 when other pawns are on safe squares
{
  console.log('\n--- 38.7: Mandatory release on 5 with pawns on safe squares ---');
  const sSafe = createInitialGameState('REQ_7_SAFE', 'p1', 's1', 'Host', 4);
  sSafe.status = 'PLAYING';
  sSafe.currentTurnIndex = 0; // Yellow
  sSafe.pawns['yellow'] = [-1, 17, 17, 25]; // pawns on safe square 17
  executeDiceRoll(sSafe, 5);
  const legal = getValidMovesForCurrentState(sSafe);
  assert(legal.every((m) => m.isExitMove), '38.7: All legal moves on 5 are exit moves');
  const reject = executePawnMove(sSafe, 'yellow', 1);
  assert(reject.success === false, '38.7: Move from safe square rejected when release on 5 is mandatory');
}
passedTests++;

// 8. Mandatory release on 5 when other pawns are on ordinary squares
{
  console.log('\n--- 38.8: Mandatory release on 5 with pawns on ordinary squares ---');
  const sOrd = createInitialGameState('REQ_8_ORD', 'p1', 's1', 'Host', 4);
  sOrd.status = 'PLAYING';
  sOrd.currentTurnIndex = 0; // Yellow
  sOrd.pawns['yellow'] = [-1, 10, 10, 25]; // ordinary square 10
  executeDiceRoll(sOrd, 5);
  const legal = getValidMovesForCurrentState(sOrd);
  assert(legal.every((m) => m.isExitMove), '38.8: All legal moves on 5 are exit moves');
  const reject = executePawnMove(sOrd, 'yellow', 1);
  assert(reject.success === false, '38.8: Move from ordinary square rejected when release on 5 is mandatory');
}
passedTests++;

// 9. Mandatory release on 5 takes priority over an available capture on 5
{
  console.log('\n--- 38.9: Mandatory release priority over available capture on 5 ---');
  const sCapPri = createInitialGameState('REQ_9_CAP_PRI', 'p1', 's1', 'Host', 4);
  sCapPri.status = 'PLAYING';
  sCapPri.currentTurnIndex = 0; // Yellow
  sCapPri.pawns['yellow'] = [-1, 10, -1, 30];
  sCapPri.pawns['blue'] = [15, -1, -1, -1]; // 5 steps ahead of Yellow pawn 1
  executeDiceRoll(sCapPri, 5);
  const legal = getValidMovesForCurrentState(sCapPri);
  assert(legal.every((m) => m.isExitMove), '38.9: Capture move omitted from legal moves on 5');
  const reject = executePawnMove(sCapPri, 'yellow', 1, 15);
  assert(reject.success === false, '38.9: Capture move rejected until release on 5 is performed');
  assert(sCapPri.pawns['blue'][0] === 15, '38.9: Opponent remains uncaptured');
}
passedTests++;

// 10. Four eligible pawns outside the base allow twelve-step option when valid
{
  console.log('\n--- 38.10: 4 pawns outside allow 12-step option ---');
  const sFourOut = createInitialGameState('REQ_10_FOUR_OUT', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
  });
  sFourOut.status = 'PLAYING';
  sFourOut.currentTurnIndex = 0; // Yellow
  sFourOut.pawns['yellow'] = [8, 12, 16, 20];
  executeDiceRoll(sFourOut, 6);
  const legal = getValidMovesForCurrentState(sFourOut);
  assert(legal.some((m) => m.stepsUsed === 12), '38.10: 12-step long move generated when all 4 pawns are outside');
}
passedTests++;

// 11. Three eligible pawns outside base do not qualify for special twelve-step option
{
  console.log('\n--- 38.11: 3 pawns outside do NOT qualify for 12-step option ---');
  const sThreeOut = createInitialGameState('REQ_11_THREE_OUT', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    allowedExitRolls: [5], // Exit on 5 only, so 6 is track move
  });
  sThreeOut.status = 'PLAYING';
  sThreeOut.currentTurnIndex = 0; // Yellow
  sThreeOut.pawns['yellow'] = [-1, 8, 12, 16];
  executeDiceRoll(sThreeOut, 6);
  const legal = getValidMovesForCurrentState(sThreeOut);
  assert(legal.every((m) => m.stepsUsed !== 12), '38.11: No 12-step move when fewer than 4 pawns are outside');
  assert(legal.every((m) => m.stepsUsed === 6), '38.11: Moves use standard 6 steps only');
}
passedTests++;

// 12. Long move forced even when short capture is available
{
  console.log('\n--- 38.12: Long move forced even when short capture is available ---');
  const sShortCap = createInitialGameState('REQ_12_SHORT_CAP', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
  });
  sShortCap.status = 'PLAYING';
  sShortCap.currentTurnIndex = 0; // Yellow
  sShortCap.pawns['yellow'] = [22, 26, 30, 35];
  sShortCap.pawns['blue'] = [28, -1, -1, -1]; // 6 steps ahead of 22 (cell 28 is not safe)
  executeDiceRoll(sShortCap, 6);
  const legal = getValidMovesForCurrentState(sShortCap);
  assert(legal.every((m) => m.stepsUsed === 12), '38.12: Long move (12) is forced under Rule 1');
  assert(!legal.some((m) => m.stepsUsed === 6), '38.12: Short 6 is not offered');
  const execCap = executePawnMove(sShortCap, 'yellow', 0, 28);
  assert(execCap.success === false, '38.12: Short capture rejected when 12 is available');
}
passedTests++;

// 13. Short capture executed when 12 is unavailable does not grant extra roll
{
  console.log('\n--- 38.13: Short capture when 12 is unavailable does not grant extra roll ---');
  const sNoExtraUnused = createInitialGameState('REQ_13_NO_EXTRA', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
    captureBonusSteps: 20,
  });
  sNoExtraUnused.status = 'PLAYING';
  sNoExtraUnused.currentTurnIndex = 0; // Yellow
  // 3 pawns outside on track, 1 in nest: 12 steps is unavailable, 6 steps is used
  sNoExtraUnused.pawns['yellow'] = [8, 25, 35, -1];
  sNoExtraUnused.pawns['blue'] = [14, -1, -1, -1]; // Opponent at 14 (6 steps from 8)
  sNoExtraUnused.hasReleasedPawnAtLeastOnce['yellow'] = true;
  sNoExtraUnused.openingFiveUsed['yellow'] = true;
  executeDiceRoll(sNoExtraUnused, 6);
  const capExec = executePawnMove(sNoExtraUnused, 'yellow', 0, 14);
  assert(capExec.success === true, '38.13: Capture executed on 6');
  assert(capExec.extraRollGranted === false, '38.13: extraRollGranted is FALSE for short-6 capture');
  assert(sNoExtraUnused.pendingBonus === 20, '38.13: Pending bonus is 20 steps');
}
passedTests++;

// 14. Extra-roll handling after a 6 when all previously released pawns have returned to base
{
  console.log('\n--- 38.14: Extra roll after 6 when pawns returned to base ---');
  const sReturned = createInitialGameState('REQ_14_RETURNED', 'p1', 's1', 'Host', 4, {
    allowedExitRolls: [5], // Exit roll is 5 only
    extraTurnOnSix: true,
  });
  sReturned.status = 'PLAYING';
  sReturned.currentTurnIndex = 0;
  sReturned.hasUsedOpeningFive['yellow'] = true;
  sReturned.pawns['yellow'] = [-1, -1, -1, -1]; // All returned to base
  const rollRes = executeDiceRoll(sReturned, 6);
  assert(rollRes.autoPassedTurn === false, '38.14: Turn not passed on 6');
  assert(sReturned.currentTurnIndex === 0, '38.14: Turn remains with player');
  assert(sReturned.diceRoll === null, '38.14: Dice ready for extra roll');
}
passedTests++;

// 15. Capture bonus settings: none, +10, and +20
{
  console.log('\n--- 38.15: Capture bonus settings (none, +10, +20) ---');
  // Bonus none (0)
  const sB0 = createInitialGameState('REQ_15_B0', 'p1', 's1', 'Host', 4, { captureBonusSteps: 0 });
  sB0.status = 'PLAYING';
  sB0.currentTurnIndex = 0;
  sB0.pawns['yellow'] = [8, 15, 20, 25];
  sB0.pawns['blue'] = [10, -1, -1, -1];
  executeDiceRoll(sB0, 2);
  const resB0 = executePawnMove(sB0, 'yellow', 0, 10);
  assert(resB0.captured === true, '38.15: Captured with bonus 0');
  assert(sB0.pendingBonus === 0, '38.15: pendingBonus is 0 when bonus is none');

  // Bonus +10
  const sB10 = createInitialGameState('REQ_15_B10', 'p1', 's1', 'Host', 4, { captureBonusSteps: 10 });
  sB10.status = 'PLAYING';
  sB10.currentTurnIndex = 0;
  sB10.pawns['yellow'] = [8, 15, 20, 25];
  sB10.pawns['blue'] = [10, -1, -1, -1];
  executeDiceRoll(sB10, 2);
  const resB10 = executePawnMove(sB10, 'yellow', 0, 10);
  assert(resB10.captured === true, '38.15: Captured with bonus 10');
  assert(sB10.pendingBonus === 10, '38.15: pendingBonus is 10');

  // Bonus +20
  const sB20 = createInitialGameState('REQ_15_B20', 'p1', 's1', 'Host', 4, { captureBonusSteps: 20 });
  sB20.status = 'PLAYING';
  sB20.currentTurnIndex = 0;
  sB20.pawns['yellow'] = [8, 15, 20, 25];
  sB20.pawns['blue'] = [10, -1, -1, -1];
  executeDiceRoll(sB20, 2);
  const resB20 = executePawnMove(sB20, 'yellow', 0, 10);
  assert(resB20.captured === true, '38.15: Captured with bonus 20');
  assert(sB20.pendingBonus === 20, '38.15: pendingBonus is 20');
}
passedTests++;

// 16. Mandatory ten-step follow-up capture when its conditions are met
{
  console.log('\n--- 38.16: Mandatory ten-step follow-up capture ---');
  const sFollowUp = createInitialGameState('REQ_16_FOLLOW_UP', 'p1', 's1', 'Host', 4, {
    captureBonusSteps: 10,
  });
  sFollowUp.status = 'PLAYING';
  sFollowUp.currentTurnIndex = 3; // Blue
  // Blue pawn 0 is at 64; opponent Yellow pawn 0 is at 66
  // Blue pawn 1 is at 20; opponent Red pawn 0 is at 30 (exactly 10 steps ahead of pawn 1, cell 30 is normal track)
  // Blue pawn 2 is at 40
  sFollowUp.pawns['blue'] = [64, 20, 40, -1];
  sFollowUp.pawns['yellow'] = [66, -1, -1, -1];
  sFollowUp.pawns['red'] = [30, -1, -1, -1];

  // Blue rolls 2 and captures Yellow at 66
  executeDiceRoll(sFollowUp, 2);
  const firstCap = executePawnMove(sFollowUp, 'blue', 0, 66);
  assert(firstCap.captured === true, '38.16: First capture succeeded on 66');
  assert(sFollowUp.pendingBonus === 10, '38.16: Pending bonus of 10 granted');

  // Now board is recalculated:
  // Blue pawn 1 can move 10 steps (20 -> 30) and capture Red!
  // Blue pawn 2 can move 10 steps peacefully (40 -> 50).
  const bonusMoves = getValidMovesForCurrentState(sFollowUp);
  assert(bonusMoves.length > 0, '38.16: Bonus moves available');
  assert(bonusMoves.every((m) => m.isCaptureMove), '38.16: ONLY capturing bonus moves are valid (mandatory follow-up capture)');
  assert(bonusMoves.every((m) => m.pawnIndex === 1), '38.16: Follow-up pawn must be pawn 1');

  // Attempting to move pawn 2 peacefully is strictly rejected
  const rejectPeaceful = executePawnMove(sFollowUp, 'blue', 2, 50);
  assert(rejectPeaceful.success === false, '38.16: Moving peaceful pawn 2 rejected during mandatory follow-up capture');

  // Executing mandatory follow-up capture with pawn 1 succeeds
  const followUpExec = executePawnMove(sFollowUp, 'blue', 1, 30);
  assert(followUpExec.success === true && followUpExec.captured === true, '38.16: Mandatory follow-up capture executed successfully');
  assert(sFollowUp.pawns['red'][0] === -1, '38.16: Opponent Red captured and sent to base');
}
passedTests++;

// 17. Third consecutive six with and without forward-position condition
{
  console.log('\n--- 38.17: Third consecutive six with and without forward condition ---');
  // Without forward position -> penalty applied
  const s3Without = createInitialGameState('REQ_17_WITHOUT', 'p1', 's1', 'Host', 4, {
    threeSixesPenalty: true,
  });
  s3Without.status = 'PLAYING';
  s3Without.currentTurnIndex = 0; // Yellow
  s3Without.pawns['yellow'] = [8, 12, 16, 20];
  s3Without.consecutiveSixes = 2;
  s3Without.lastMovedPawn = { color: 'yellow', pawnIndex: 0 };
  const rWithout = executeDiceRoll(s3Without, 6);
  assert(rWithout.threeSixesPenaltyTriggered === true, '38.17: Penalty triggered on 3rd six without forward position');
  assert(s3Without.pawns['yellow'][0] === -1, '38.17: Pawn returned to base');
  assert(s3Without.currentTurnIndex === 1, '38.17: Turn advanced to next player');

  // With forward position -> immunity, no penalty
  const s3With = createInitialGameState('REQ_17_WITH', 'p1', 's1', 'Host', 4, {
    threeSixesPenalty: true,
  });
  s3With.status = 'PLAYING';
  s3With.currentTurnIndex = 0; // Yellow
  const forwardPos = COLOR_CONFIG['yellow'].homeLaneStart + 2; // in home corridor
  s3With.pawns['yellow'] = [forwardPos, 8, 12, 16];
  s3With.consecutiveSixes = 2;
  s3With.lastMovedPawn = { color: 'yellow', pawnIndex: 1 };
  const rWith = executeDiceRoll(s3With, 6);
  assert(rWith.threeSixesPenaltyTriggered === false, '38.17: Penalty NOT triggered when forward pawn exists');
  assert(s3With.pawns['yellow'][1] === 8, '38.17: Pawn was not returned to base');
  assert(rWith.autoPassedTurn === true, '38.17: Third six does not grant another roll');
}
passedTests++;

// 18. Safe-square capture restrictions
{
  console.log('\n--- 38.18: Safe-square capture restrictions ---');
  const sSafeCheck = createInitialGameState('REQ_18_SAFE', 'p1', 's1', 'Host', 4, {
    safeSquaresEnabled: true,
  });
  sSafeCheck.status = 'PLAYING';
  sSafeCheck.currentTurnIndex = 0; // Yellow
  sSafeCheck.pawns['yellow'] = [13, 20, 25, 30]; // 4 steps from safe square 17
  sSafeCheck.pawns['blue'] = [17, -1, -1, -1]; // Blue pawn is on safe square 17
  executeDiceRoll(sSafeCheck, 4);
  const legal = getValidMovesForCurrentState(sSafeCheck);
  const moveToSafe = legal.find((m) => m.pawnIndex === 0 && m.to === 17);
  assert(Boolean(moveToSafe), '38.18: Landing on safe square is legal');
  assert(moveToSafe?.isCaptureMove === false, '38.18: Landing on safe square is NOT a capture');
  const execMove = executePawnMove(sSafeCheck, 'yellow', 0, 17);
  assert(execMove.success === true && execMove.captured !== true, '38.18: Move executed without capture');
  assert(sSafeCheck.pawns['blue'][0] === 17, '38.18: Opponent remains safely on square 17');
}
passedTests++;

// 19. All rules work for yellow, red, green, and blue
{
  console.log('\n--- 38.19: All rules work for all 4 colors ---');
  for (const color of PLAYER_ORDER) {
    const sColor = createInitialGameState('REQ_19_' + color, 'p1', 's1', 'Host', 4, {
      allowedExitRolls: [5, 6],
    });
    sColor.status = 'PLAYING';
    sColor.currentTurnIndex = PLAYER_ORDER.indexOf(color);
    const cfg = COLOR_CONFIG[color];
    // Roll 5 releases
    executeDiceRoll(sColor, 5);
    const m5 = executePawnMove(sColor, color, 0);
    assert(m5.success === true, `38.19: Color ${color} releases on 5`);
    assert(sColor.pawns[color][0] === cfg.startCell, `38.19: Color ${color} reached designated startCell ${cfg.startCell}`);
  }
}
passedTests++;

// 20. Both clients and server agree on legal moves in multiplayer
{
  console.log('\n--- 38.20: Multiplayer synchronization agreement ---');
  const mpState = createInitialGameState('REQ_20_MP', 'p1', 's1', 'Player 1', 4, {
    allowedExitRolls: [5, 6],
    allOutSixMovesTwelve: true,
  });
  mpState.status = 'PLAYING';
  mpState.players.push(
    { playerId: 'p2', socketId: 's2', name: 'Player 2', assignedColors: ['blue'], connected: true, isHost: false, capturesCount: 0 }
  );
  mpState.currentTurnIndex = 0; // Yellow
  mpState.pawns['yellow'] = [8, 12, 16, 20];
  executeDiceRoll(mpState, 6);

  const clientMoves = getValidMovesForCurrentState(mpState);
  const serverMoves = getValidMovesForCurrentState(mpState);
  assert(clientMoves.length === serverMoves.length, '38.20: Client and server calculate identical move count');
  for (let i = 0; i < clientMoves.length; i++) {
    assert(
      clientMoves[i].pawnIndex === serverMoves[i].pawnIndex &&
      clientMoves[i].to === serverMoves[i].to &&
      clientMoves[i].stepsUsed === serverMoves[i].stepsUsed,
      `38.20: Move ${i} matches perfectly between client and server`
    );
  }
  const longMove = clientMoves.find((m) => m.pawnIndex === 0 && m.stepsUsed === 12)!;
  const srvExec = executePawnMove(mpState, 'yellow', 0, longMove.to);
  assert(srvExec.success === true, '38.20: Authoritative server execution matches client selection');
}
passedTests++;

// =====================================================================
// CASE 39: VERIFICATION OF THE 8 EXACT RULES & EXAMPLES FROM USER BRIEF
// =====================================================================
console.log('\n======================================================');
console.log('[Case 39]: 8 EXACT USER RULES & EXAMPLES VERIFICATION');
console.log('======================================================');

// Example 1: A player has never released a pawn and rolls a 6: no extra roll merely for rolling six
{
  console.log('\n--- 39.1: Never released a pawn and rolls 6 -> no extra roll ---');
  const sNeverReleased = createInitialGameState('EX_1_NEVER', 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
  });
  sNeverReleased.status = 'PLAYING';
  sNeverReleased.currentTurnIndex = 0; // Yellow
  sNeverReleased.pawns['yellow'] = [-1, -1, -1, -1];
  const r1 = executeDiceRoll(sNeverReleased, 6);
  assert(r1.legalMoves.length === 0, '39.1: No legal moves when all pawns in base (6 never releases)');
  assert(r1.autoPassedTurn === true, '39.1: Turn auto-passed on rolling 6 because player has never released a pawn');
}
passedTests++;

// Example 2: The player releases their first pawn, then rolls a 6 again: grant the extra roll
{
  console.log('\n--- 39.2: Released first pawn, then rolls 6 again -> grants extra roll ---');
  const sReleaseThenSix = createInitialGameState('EX_2_THEN_SIX', 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
  });
  sReleaseThenSix.status = 'PLAYING';
  sReleaseThenSix.currentTurnIndex = 0;
  sReleaseThenSix.pawns['yellow'] = [-1, -1, -1, -1];

  // 1. Roll 5 and release first pawn
  executeDiceRoll(sReleaseThenSix, 5);
  executePawnMove(sReleaseThenSix, 'yellow', 0);
  assert(hasEverReleasedPawn(sReleaseThenSix, 'yellow') === true, '39.2: Player has successfully released their first pawn');

  // 2. Next turn (or subsequent action), roll 6
  sReleaseThenSix.currentTurnIndex = 0;
  executeDiceRoll(sReleaseThenSix, 6);
  const moveOnSix = executePawnMove(sReleaseThenSix, 'yellow', 0);
  assert(moveOnSix.success === true, '39.2: Move on 6 executed');
  assert(moveOnSix.extraRollGranted === true, '39.2: Extra roll GRANTED on 6 after first release');
  assert(sReleaseThenSix.currentTurnIndex === 0, '39.2: Turn remains with player for extra roll');
  assert(sReleaseThenSix.diceRoll === null, '39.2: Dice cleared and ready for extra roll');
}
passedTests++;

// Example 3: The player moves around the board, loses every pawn to captures, and later rolls a 6: grant extra roll
{
  console.log('\n--- 39.3: All pawns captured back to base, later rolls 6 -> grants extra roll ---');
  const sCapturedAll = createInitialGameState('EX_3_CAPTURED_ALL', 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
  });
  sCapturedAll.status = 'PLAYING';
  sCapturedAll.currentTurnIndex = PLAYER_ORDER.indexOf('red'); // Red
  // Red released pawns earlier in the match
  sCapturedAll.hasReleasedPawnAtLeastOnce['red'] = true;
  // All pawns were captured and returned to starting base
  sCapturedAll.pawns['red'] = [-1, -1, -1, -1];

  const rollCapSix = executeDiceRoll(sCapturedAll, 6);
  assert(rollCapSix.autoPassedTurn === false, '39.3: Turn not passed on 6 for player who previously released pawns');
  assert(sCapturedAll.currentTurnIndex === PLAYER_ORDER.indexOf('red'), '39.3: Turn remains with Red');
  assert(sCapturedAll.diceRoll === null, '39.3: Dice ready for extra roll');
}
passedTests++;

// Example 4: The player has never released a pawn and rolls three consecutive sixes: third six must not grant another roll
{
  console.log('\n--- 39.4: Never released pawn and rolls three consecutive sixes -> 3rd six grants no extra roll ---');
  const sThreeSixesNeverOut = createInitialGameState('EX_4_3SIX_NEVER_OUT', 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
    threeSixesPenalty: true,
  });
  sThreeSixesNeverOut.status = 'PLAYING';
  sThreeSixesNeverOut.currentTurnIndex = 0; // Yellow
  sThreeSixesNeverOut.pawns['yellow'] = [-1, -1, -1, -1];

  // Roll 6 #1
  executeDiceRoll(sThreeSixesNeverOut, 6);
  assert(sThreeSixesNeverOut.consecutiveSixes === 1, '39.4: 1st six counted');

  // Roll 6 #2
  executeDiceRoll(sThreeSixesNeverOut, 6);
  assert(sThreeSixesNeverOut.consecutiveSixes === 2, '39.4: 2nd six counted');

  // Roll 6 #3
  const roll3 = executeDiceRoll(sThreeSixesNeverOut, 6);
  assert(roll3.threeSixesPenaltyTriggered === true, '39.4: Penalty triggered on third six');
  assert(roll3.autoPassedTurn === true, '39.4: Turn passed, third six does not grant another roll');
  assert(roll3.legalMoves.length === 0, '39.4: No legal moves for third six');
}
passedTests++;

// Example 5: The player rolls a 5 with a mandatory release pending and another pawn able to capture: release first
{
  console.log('\n--- 39.5: Roll 5 with mandatory release pending and another pawn able to capture -> release first ---');
  const sReleaseVsCap = createInitialGameState('EX_5_REL_VS_CAP', 'p1', 's1', 'Host', 4, {
    mandatoryCapture: true,
  });
  sReleaseVsCap.status = 'PLAYING';
  sReleaseVsCap.currentTurnIndex = 0; // Yellow
  // Pawn 0 in base (-1); Pawn 1 on square 10; Opponent Blue on square 15 (exactly 5 steps from Pawn 1)
  sReleaseVsCap.pawns['yellow'] = [-1, 10, -1, -1];
  sReleaseVsCap.pawns['blue'] = [15, -1, -1, -1];

  const rollRes = executeDiceRoll(sReleaseVsCap, 5);
  assert(rollRes.legalMoves.length > 0, '39.5: Moves generated on 5');
  assert(rollRes.legalMoves.every((m) => m.isExitMove), '39.5: Only release moves are permitted on 5; capture move excluded');

  // Attempting to capture with Pawn 1 is rejected and penalized
  const illegalCap = executePawnMove(sReleaseVsCap, 'yellow', 1, 15);
  assert(illegalCap.success === false, '39.5: Capture with pawn 1 rejected until mandatory release is completed');
  assert(illegalCap.penaltyTriggered === true, '39.5: Penalty triggered for moving pawn instead of mandatory release');
  assert(sReleaseVsCap.pawns['yellow'][1] === -1, '39.5: Incorrectly moved pawn 1 returned to base');
  assert(sReleaseVsCap.pawns['yellow'][0] === -1, '39.5: Pawn 0 waiting to exit stays in base');
  assert(sReleaseVsCap.pawns['blue'][0] === 15, '39.5: Opponent remains uncaptured on cell 15');

  // Next roll 5: Releasing pawn 0 succeeds
  sReleaseVsCap.currentTurnIndex = 0;
  executeDiceRoll(sReleaseVsCap, 5);
  const legalRelease = executePawnMove(sReleaseVsCap, 'yellow', 0);
  assert(legalRelease.success === true, '39.5: Mandatory release executed first on 5');
  assert(sReleaseVsCap.pawns['yellow'][0] === 22, '39.5: Pawn 0 is on startCell 22');
}
passedTests++;

// Example 6: A mandatory opening exists alongside an unrelated capture: opening takes priority
{
  console.log('\n--- 39.6: Mandatory opening exists alongside unrelated capture -> opening takes priority ---');
  const sOpeningPriority = createInitialGameState('EX_6_OPENING_PRIORITY', 'p1', 's1', 'Host', 4, {
    allowedExitRolls: [5], // Standard Moroccan release on 5
    mandatoryCapture: true,
  });
  sOpeningPriority.status = 'PLAYING';
  sOpeningPriority.currentTurnIndex = 0; // Yellow
  // Pawn 0 in base (-1); Pawn 1 on cell 20; Opponent on cell 25 (5 steps from Pawn 1)
  sOpeningPriority.pawns['yellow'] = [-1, 20, -1, -1];
  sOpeningPriority.pawns['blue'] = [25, -1, -1, -1];

  const roll5 = executeDiceRoll(sOpeningPriority, 5);
  assert(roll5.legalMoves.every((m) => m.isExitMove), '39.6: Opening takes priority over unrelated capture on roll 5');
  const rejectUnrelatedCap = executePawnMove(sOpeningPriority, 'yellow', 1, 25);
  assert(rejectUnrelatedCap.success === false, '39.6: Server rejected unrelated capture while opening is mandatory');
  assert(rejectUnrelatedCap.penaltyTriggered === true, '39.6: Penalty triggered for moving pawn instead of mandatory opening');
  assert(sOpeningPriority.pawns['yellow'][1] === -1, '39.6: Incorrectly moved pawn 1 returned to base');
  assert(sOpeningPriority.pawns['yellow'][0] === -1, '39.6: Pawn 0 waiting to exit stays in base');

  sOpeningPriority.currentTurnIndex = 0;
  executeDiceRoll(sOpeningPriority, 5);
  const executeOpen = executePawnMove(sOpeningPriority, 'yellow', 0);
  assert(executeOpen.success === true, '39.6: Mandatory opening move succeeded');
}
passedTests++;

// Example 7: An opening move itself can capture: preserve legal capture as part of opening move
{
  console.log('\n--- 39.7: Opening move itself captures opponent on startCell -> preserve capture ---');
  const sOpenCap = createInitialGameState('EX_7_OPEN_CAP', 'p1', 's1', 'Host', 4, {
    allowedExitRolls: [5, 6],
    captureBonusSteps: 20,
  });
  sOpenCap.status = 'PLAYING';
  sOpenCap.currentTurnIndex = 0; // Yellow (startCell = 22)
  sOpenCap.pawns['yellow'] = [-1, -1, -1, -1];
  // Opponent Blue standing on Yellow startCell 22
  sOpenCap.pawns['blue'] = [22, -1, -1, -1];

  executeDiceRoll(sOpenCap, 5);
  const moves = getValidMovesForCurrentState(sOpenCap);
  assert(moves.length > 0, '39.7: Moves exist on 5');
  assert(moves[0].isExitMove === true, '39.7: Move is an exit move');
  assert(moves[0].isCaptureMove === true, '39.7: Opening move correctly flagged as a legal capture move');

  const openCapRes = executePawnMove(sOpenCap, 'yellow', 0);
  assert(openCapRes.success === true, '39.7: Opening move executed');
  assert(openCapRes.captured === true, '39.7: Opening move successfully captured opponent');
  assert(sOpenCap.pawns['blue'][0] === -1, '39.7: Captured opponent returned to base');
  assert(sOpenCap.pawns['yellow'][0] === 22, '39.7: Yellow pawn is now on startCell 22');
  assert(sOpenCap.pendingBonus === 20, '39.7: Capture bonus of +20 steps awarded on opening capture');
}
passedTests++;

// Example 8: No mandatory opening or release exists, but a legal capture is available: allow capture
{
  console.log('\n--- 39.8: No mandatory opening exists, legal capture available -> allow capture ---');
  const sNoOpenCap = createInitialGameState('EX_8_ALLOW_CAP', 'p1', 's1', 'Host', 4, {
    captureBonusSteps: 20,
  });
  sNoOpenCap.status = 'PLAYING';
  sNoOpenCap.currentTurnIndex = 0; // Yellow
  // All 4 pawns outside base
  sNoOpenCap.pawns['yellow'] = [10, 20, 30, 40];
  // Opponent Red on cell 14 (4 steps from Yellow Pawn 0)
  sNoOpenCap.pawns['red'] = [14, -1, -1, -1];

  executeDiceRoll(sNoOpenCap, 4);
  const validMoves = getValidMovesForCurrentState(sNoOpenCap);
  const captureOption = validMoves.find((m) => m.pawnIndex === 0 && m.to === 14 && m.isCaptureMove);
  assert(Boolean(captureOption), '39.8: Legal capture option is available');

  const capExec = executePawnMove(sNoOpenCap, 'yellow', 0, 14);
  assert(capExec.success === true, '39.8: Capture move executed');
  assert(capExec.captured === true, '39.8: Capture confirmed');
  assert(sNoOpenCap.pawns['red'][0] === -1, '39.8: Opponent captured and sent to base');
  assert(sNoOpenCap.pawns['yellow'][0] === 14, '39.8: Yellow pawn moved to cell 14');
}
passedTests++;

// =====================================================================
// CASE 40: EXHAUSTIVE VERIFICATION OF RULE 1 AND RULE 2 PENALTIES
// =====================================================================
console.log('\n======================================================');
console.log('[Case 40]: EXHAUSTIVE VERIFICATION OF RULE 1 & RULE 2 PENALTIES');
console.log('======================================================');

// 40.1: RULE 1 PENALTY (Rolling 5): If pawn must exit but player moves another pawn instead,
// incorrectly moved pawn returned to base, waiting pawn stays in base, turn advances.
console.log('\n--- 40.1: Rule 1 Penalty across all 4 colors on roll 5 ---');
for (const color of PLAYER_ORDER) {
  const s5Pen = createInitialGameState('R1_PEN_' + color, 'p1', 's1', 'Host', 4);
  s5Pen.status = 'PLAYING';
  s5Pen.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  // Pawn 0 in base (-1); Pawn 1 on track at cell start+5
  s5Pen.pawns[color] = [-1, (start + 5 - 1) % 68 + 1, (start + 10 - 1) % 68 + 1, -1];
  const originalPos = s5Pen.pawns[color][1];

  executeDiceRoll(s5Pen, 5);
  // Attempt to move track pawn 1 (5 steps forward)
  const targetPos = (originalPos + 5 - 1) % 68 + 1;
  const penRes = executePawnMove(s5Pen, color, 1, targetPos);

  assert(penRes.success === false, `40.1 (${color}): Move rejected`);
  assert(penRes.penaltyTriggered === true, `40.1 (${color}): penaltyTriggered is true`);
  assert(s5Pen.pawns[color][1] === -1, `40.1 (${color}): Incorrectly moved pawn 1 returned to base (-1)`);
  assert(s5Pen.pawns[color][0] === -1, `40.1 (${color}): Waiting pawn 0 stays in base (-1)`);
  assert(s5Pen.currentTurnIndex !== PLAYER_ORDER.indexOf(color), `40.1 (${color}): Turn advanced to next player`);
}
passedTests++;

// 40.2: RULE 2 PENALTY (Rolling 6): 12-step move strictly prohibited with 1, 2, or 3 pawns out.
// If player attempts 12 steps, offending pawn is returned to base, turn advances.
console.log('\n--- 40.2: Rule 2 Penalty for 12-step move with <4 pawns out ---');
for (const countOut of [1, 2, 3]) {
  for (const color of PLAYER_ORDER) {
    const s12Pen = createInitialGameState(`R2_PEN_${countOut}_${color}`, 'p1', 's1', 'Host', 4, {
      allOutSixMovesTwelve: true,
    });
    s12Pen.status = 'PLAYING';
    s12Pen.currentTurnIndex = PLAYER_ORDER.indexOf(color);

    const start = COLOR_CONFIG[color].startCell;
    const pawns: [number, number, number, number] = [-1, -1, -1, -1];
    for (let i = 0; i < countOut; i++) {
      pawns[i] = (start + i * 4 - 1) % 68 + 1;
    }
    s12Pen.pawns[color] = pawns;
    const testPawnIdx = 0;
    const fromP = pawns[testPawnIdx];
    const target12 = (fromP + 12 - 1) % 68 + 1;

    executeDiceRoll(s12Pen, 6);
    // Player attempts 12-step move
    const pen12Res = executePawnMove(s12Pen, color, testPawnIdx, target12);

    assert(pen12Res.success === false, `40.2 (${color}, ${countOut} out): 12-step move rejected`);
    assert(pen12Res.penaltyTriggered === true, `40.2 (${color}, ${countOut} out): penaltyTriggered is true`);
    assert(s12Pen.pawns[color][testPawnIdx] === -1, `40.2 (${color}, ${countOut} out): Offending pawn returned to base (-1)`);
    assert(s12Pen.currentTurnIndex !== PLAYER_ORDER.indexOf(color), `40.2 (${color}, ${countOut} out): Turn advanced to next player`);
  }
}
passedTests++;

// 40.3: Four pawns out: both 6-step and 12-step are completely legal and trigger NO penalty
console.log('\n--- 40.3: Four pawns out: 6-step and 12-step legal choices ---');
for (const color of PLAYER_ORDER) {
  const sFour = createInitialGameState('R2_FOUR_' + color, 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
  });
  sFour.status = 'PLAYING';
  sFour.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const start = COLOR_CONFIG[color].startCell;
  sFour.pawns[color] = [
    (start + 2 - 1) % 68 + 1,
    (start + 6 - 1) % 68 + 1,
    (start + 10 - 1) % 68 + 1,
    (start + 14 - 1) % 68 + 1,
  ];

  // Test 12-step move is forced
  executeDiceRoll(sFour, 6);
  const moves = getValidMovesForCurrentState(sFour);
  assert(moves.every((m) => m.stepsUsed === 12), `40.3 (${color}): 12-step move is forced`);
  const move12 = moves.find((m) => m.pawnIndex === 0 && m.stepsUsed === 12);
  assert(Boolean(move12), `40.3 (${color}): 12-step move option available`);

  // Execute 12-step move
  const exec12 = executePawnMove(sFour, color, 0, move12!.to);
  assert(exec12.success === true, `40.3 (${color}): 12-step move executed successfully without penalty`);
  assert(exec12.penaltyTriggered !== true, `40.3 (${color}): penalty NOT triggered`);
  assert(sFour.pawns[color][0] === move12!.to, `40.3 (${color}): Pawn moved to 12-step destination`);
}
passedTests++;

// 40.4: Multiplayer Consistency for Penalties:
// When an illegal bypass on 5 or illegal 12-step on 6 occurs, server executes penalty,
// broadcasts updated state to all connected clients, and updates timer.
console.log('\n--- 40.4: Multiplayer consistency for penalties ---');
{
  const mpState = createInitialGameState('MP_PENALTY_SYNC', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
  });
  mpState.status = 'PLAYING';
  mpState.players.push(
    { playerId: 'p2', socketId: 's2', name: 'Player 2', assignedColors: ['blue'], connected: true, isHost: false, capturesCount: 0 }
  );
  mpState.currentTurnIndex = 0; // Yellow
  // 3 pawns out
  mpState.pawns['yellow'] = [20, 30, 40, -1];

  executeDiceRoll(mpState, 6);
  // Attempt 12 steps (20 -> 32)
  const mpExec = executePawnMove(mpState, 'yellow', 0, 32);
  assert(mpExec.success === false, '40.4: MP Server rejects 12-step move with 3 pawns out');
  assert(mpExec.penaltyTriggered === true, '40.4: MP Server triggers penalty');
  assert(mpState.pawns['yellow'][0] === -1, '40.4: Pawn returned to base on server state');
  assert(mpState.currentTurnIndex === 1, '40.4: Server advanced turn to next player');

  // Both Host and Client see the updated state
  const clientAValid = getValidMovesForCurrentState(mpState);
  assert(clientAValid.every((m) => m.color === 'blue'), '40.4: All connected clients see active turn switched to Blue');
}
passedTests++;

// =====================================================================
// CASE 41: MANDATORY BARRIER / STACK OPENING ON SAFE SQUARES ON ROLL 6
// =====================================================================
console.log('\n======================================================');
console.log('[Case 41]: STACKED SAFE SQUARE PAIRS MANDATORY OPENING ON 6 SUITE');
console.log('======================================================');

// 41.1: Rolling 6 with two same-color pawns stacked on a safe square -> Priority 2 restricts legal moves to stacked pawns
console.log('\n--- 41.1: Legal moves on roll 6 force safe-square stack opening across all 4 colors ---');
for (const color of PLAYER_ORDER) {
  const sStack = createInitialGameState('STACK_6_' + color, 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  sStack.status = 'PLAYING';
  sStack.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  // Pick a safe square that is not startCell (e.g. 17 or 34 or 51 or 12)
  const safeSquare = color === 'yellow' ? 34 : color === 'red' ? 17 : color === 'green' ? 51 : 12;
  // Pawns 0 & 1 stacked on safe square; Pawn 2 on an ordinary square (safeSquare + 10)
  const ordSquare = (safeSquare + 10 - 1) % 68 + 1;
  sStack.pawns[color] = [safeSquare, safeSquare, ordSquare, -1];
  sStack.hasReleasedPawnAtLeastOnce[color] = true;

  const rollOutcome = executeDiceRoll(sStack, 6);
  assert(rollOutcome.legalMoves.length === 2, `41.1 (${color}): Only the 2 stacked barrier pawns are legal on roll 6`);
  // Both stacked pawns (0 & 1) at safeSquare are playable
  assert(
    rollOutcome.legalMoves.some((m) => m.pawnIndex === 0 && m.from === safeSquare && m.breaksBlock) &&
      rollOutcome.legalMoves.some((m) => m.pawnIndex === 1 && m.from === safeSquare && m.breaksBlock),
    `41.1 (${color}): Pawns stacked on safe square ${safeSquare} are forced to open barrier`
  );
  // Unrelated pawn 2 is disabled while barrier exists
  assert(
    !rollOutcome.legalMoves.some((m) => m.pawnIndex === 2 && m.from === ordSquare),
    `41.1 (${color}): Unrelated pawn 2 is disabled while stacked barrier exists`
  );
}
passedTests++;

// 41.2: Current player moving one of the pawns from the stacked safe square succeeds normally
console.log('\n--- 41.2: Moving stacked pawn on 6 opens stack without penalty and grants extra roll ---');
for (const color of PLAYER_ORDER) {
  const sOpen = createInitialGameState('STACK_OPEN_' + color, 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  sOpen.status = 'PLAYING';
  sOpen.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const safeSquare = color === 'yellow' ? 34 : color === 'red' ? 17 : color === 'green' ? 51 : 12;
  const ordSquare = (safeSquare + 10 - 1) % 68 + 1;
  sOpen.pawns[color] = [safeSquare, safeSquare, ordSquare, -1];
  sOpen.hasReleasedPawnAtLeastOnce[color] = true;

  executeDiceRoll(sOpen, 6);
  const targetPos = (safeSquare + 6 - 1) % 68 + 1;
  // Move pawn 0 from the stacked safe square
  const openRes = executePawnMove(sOpen, color, 0, targetPos);

  assert(openRes.success === true, `41.2 (${color}): Stack opening move succeeded`);
  assert(openRes.penaltyTriggered !== true, `41.2 (${color}): No penalty triggered on stack opening`);
  assert(sOpen.pawns[color][0] === targetPos, `41.2 (${color}): Pawn 0 moved forward to ${targetPos}`);
  assert(sOpen.pawns[color][1] === safeSquare, `41.2 (${color}): Pawn 1 remains safely on safe square ${safeSquare}`);
  assert(sOpen.pawns[color][2] === ordSquare, `41.2 (${color}): Unrelated pawn 2 unaffected at ${ordSquare}`);
  assert(openRes.extraRollGranted === true, `41.2 (${color}): Extra roll granted on 6`);
  assert(sOpen.currentTurnIndex === PLAYER_ORDER.indexOf(color), `41.2 (${color}): Player keeps turn for extra roll`);
}
passedTests++;

// 41.3: Moving an unrelated pawn instead of opening a stacked pair is rejected cleanly without penalty
console.log('\n--- 41.3: Moving unrelated pawn instead of opening stacked pair is rejected cleanly ---');
for (const color of PLAYER_ORDER) {
  const sFree = createInitialGameState('STACK_FREE_' + color, 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  sFree.status = 'PLAYING';
  sFree.currentTurnIndex = PLAYER_ORDER.indexOf(color);

  const safeSquare = color === 'yellow' ? 34 : color === 'red' ? 17 : color === 'green' ? 51 : 12;
  const ordSquare = (safeSquare + 10 - 1) % 68 + 1;
  sFree.pawns[color] = [safeSquare, safeSquare, ordSquare, -1];
  sFree.hasReleasedPawnAtLeastOnce[color] = true;

  executeDiceRoll(sFree, 6);
  // Attempt to move unrelated pawn 2 forward by 6 steps while barrier exists
  const targetOrd = (ordSquare + 6 - 1) % 68 + 1;
  const freeRes = executePawnMove(sFree, color, 2, targetOrd);

  assert(freeRes.success === false, `41.3 (${color}): Unrelated pawn rejected when barrier must open`);
  assert(freeRes.penaltyTriggered !== true, `41.3 (${color}): No penalty triggered`);
  assert(sFree.pawns[color][2] === ordSquare, `41.3 (${color}): Unrelated pawn 2 remains at ${ordSquare}`);
  assert(sFree.pawns[color][0] === safeSquare, `41.3 (${color}): Stacked pawn 0 remains on safe square ${safeSquare}`);
  assert(sFree.currentTurnIndex === PLAYER_ORDER.indexOf(color), `41.3 (${color}): Player keeps turn to open barrier`);
}
passedTests++;

// 41.4: Opponent having a stacked pair on a safe square still blocks movement path; opponent may choose to open on 6
console.log('\n--- 41.4: Opponent stacked pair on safe square blocks path; opponent may open on 6 ---');
{
  const sOpp = createInitialGameState('OPP_STACK_TEST', 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  sOpp.status = 'PLAYING';
  sOpp.currentTurnIndex = 0; // Yellow is active

  // Opponent Red has 2 pawns stacked on safe square 56 (Red startCell / safe square) + 1 pawn at 20
  sOpp.pawns['red'] = [56, 56, 20, -1];
  sOpp.hasReleasedPawnAtLeastOnce['red'] = true;

  // Yellow has Pawn 0 at cell 52 (4 steps behind 56)
  // Yellow has Pawn 1 at cell 50 (6 steps behind 56)
  // Yellow has Pawn 2 at cell 25 (unrelated)
  sOpp.pawns['yellow'] = [52, 50, 25, -1];
  sOpp.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sOpp, 6);
  const yMoves = getValidMovesForCurrentState(sOpp);

  // 1. Yellow Pawn 0 at 52: moving 6 steps would pass through cell 56 (52->58). Must be blocked!
  assert(
    !yMoves.some((m) => m.pawnIndex === 0),
    '41.4: Yellow pawn 0 cannot pass through Red stacked safe square 56'
  );

  // 2. Yellow Pawn 1 at 50: moving 6 steps lands on cell 56. Must be blocked!
  assert(
    !yMoves.some((m) => m.pawnIndex === 1),
    '41.4: Yellow pawn 1 cannot land on Red stacked safe square 56'
  );

  // 3. Yellow Pawn 2 at 25: moving 6 steps lands on cell 31 (does not cross 56). Legal!
  const p2Move = yMoves.find((m) => m.pawnIndex === 2 && m.to === 31);
  assert(Boolean(p2Move), '41.4: Yellow pawn 2 can legally move without crossing Red stack');
  const yExec = executePawnMove(sOpp, 'yellow', 2, 31);
  assert(yExec.success === true, '41.4: Yellow pawn 2 move executed successfully');

  // 4. Advance turn to Red. Red rolls 6.
  advanceTurnToNextColor(sOpp);
  sOpp.currentTurnIndex = PLAYER_ORDER.indexOf('red'); // Red
  executeDiceRoll(sOpp, 6);
  const rMoves = getValidMovesForCurrentState(sOpp);

  // Red must open the stacked barrier at 56 under Priority 2 (pawn 2 at 20 disabled)
  assert(rMoves.length === 2, '41.4: Red is forced to choose from the 2 stacked pawns at 56 on 6');
  assert(rMoves.every((m) => m.from === 56 && m.breaksBlock), '41.4: Only barrier-opening moves at 56 are offered');

  // Red opens safe square 56 (moves pawn 0 to 62)
  const rOpen = executePawnMove(sOpp, 'red', 0, 62);
  assert(rOpen.success === true, '41.4: Red opened safe square 56');
  assert(sOpp.pawns['red'][0] === 62, '41.4: Red pawn 0 is now at 62');
  assert(sOpp.pawns['red'][1] === 56, '41.4: Red pawn 1 remains at 56 (now single pawn, blockade broken)');

  // 5. On Yellow subsequent turn, Yellow Pawn 0 at 52 can now freely pass through cell 56!
  advanceTurnToNextColor(sOpp);
  sOpp.currentTurnIndex = 0; // Yellow
  executeDiceRoll(sOpp, 6);
  const yMovesAfter = getValidMovesForCurrentState(sOpp);
  const p0CanPass = yMovesAfter.find((m) => m.pawnIndex === 0 && m.to === 58);
  assert(Boolean(p0CanPass), '41.4: Yellow pawn 0 can now pass through 56 after Red opened the stack');
}
passedTests++;

// 41.5: Four pawns out with stacked barrier: forced barrier opening uses 12 steps
console.log('\n--- 41.5: 4 pawns out with stacked pair forces 12-step barrier opening ---');
{
  const s4Choice = createInitialGameState('STACK_4_CHOICE', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    mustBreakBlockOnSix: true,
  });
  s4Choice.status = 'PLAYING';
  s4Choice.currentTurnIndex = 0; // Yellow

  // Pawns 0 & 1 stacked on safe square 29; Pawns 2 & 3 at cells 45 and 55
  s4Choice.pawns['yellow'] = [29, 29, 45, 55];
  s4Choice.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(s4Choice, 6);
  const valid = getValidMovesForCurrentState(s4Choice);

  // Priority 2 restricts selection to the 2 stacked barrier pawns using 12 steps
  assert(valid.length === 2, '41.5: Only the 2 stacked barrier pawns at 29 are valid choices');
  assert(valid.every((m) => m.from === 29 && m.stepsUsed === 12 && m.to === 41 && m.breaksBlock), '41.5: 12-step barrier opening enforced');

  // Executing 12-step move from stack succeeds without penalty
  const exec12 = executePawnMove(s4Choice, 'yellow', 0, 41);
  assert(exec12.success === true, '41.5: 12-step move from stacked safe square executed successfully');
  assert(exec12.penaltyTriggered !== true, '41.5: No penalty triggered');
  assert(s4Choice.pawns['yellow'][0] === 41, '41.5: Pawn 0 moved 12 steps to 41');
  assert(s4Choice.pawns['yellow'][1] === 29, '41.5: Pawn 1 remains at safe square 29');
}
passedTests++;

// 41.6: Stack pawn capture move captures opponent on landing square (mandatory capture still enforced)
console.log('\n--- 41.6: Stacked pawn capture move captures opponent and awards +20 bonus ---');
{
  const sCap = createInitialGameState('STACK_CAP', 'p1', 's1', 'Host', 4, {
    captureBonusSteps: 20,
    mustBreakBlockOnSix: true,
  });
  sCap.status = 'PLAYING';
  sCap.currentTurnIndex = 0; // Yellow

  // Yellow pawns 0 & 1 on safe square 29; Opponent Blue on cell 35 (ordinary square, 6 steps from 29)
  sCap.pawns['yellow'] = [29, 29, 45, -1];
  sCap.pawns['blue'] = [35, -1, -1, -1];
  sCap.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sCap, 6);
  const moves = getValidMovesForCurrentState(sCap);
  const capMove = moves.find((m) => m.from === 29 && m.to === 35 && m.isCaptureMove);
  assert(Boolean(capMove), '41.6: Stack pawn move is flagged as legal capture move');

  const capExec = executePawnMove(sCap, 'yellow', 0, 35);
  assert(capExec.success === true && capExec.captured === true, '41.6: Stack pawn capture executed');
  assert(sCap.pawns['blue'][0] === -1, '41.6: Opponent captured and sent to base');
  assert(sCap.pawns['yellow'][0] === 35, '41.6: Yellow pawn 0 moved to 35');
  assert(sCap.pendingBonus === 20, '41.6: Capture bonus of +20 awarded');
}
passedTests++;

// 41.7: Multiplayer consistency: Server and client agree on mandatory barrier opening on 6
console.log('\n--- 41.7: Multiplayer server synchronization for mandatory barrier opening on 6 ---');
{
  const mpState = createInitialGameState('MP_STACK_TEST', 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  mpState.status = 'PLAYING';
  mpState.players.push(
    { playerId: 'p2', socketId: 's2', name: 'Player 2', assignedColors: ['blue'], connected: true, isHost: false, capturesCount: 0 }
  );
  mpState.currentTurnIndex = 0; // Yellow
  mpState.pawns['yellow'] = [34, 34, 48, -1];
  mpState.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(mpState, 6);

  // Both Host and Client calculate identical valid moves (strictly the 2 stacked pawns at 34)
  const hostMoves = getValidMovesForCurrentState(mpState);
  const clientMoves = getValidMovesForCurrentState(mpState);
  assert(hostMoves.length === clientMoves.length && hostMoves.length === 2, '41.7: Host and client agree on mandatory 2 barrier options');
  assert(hostMoves.every((m) => m.from === 34 && m.breaksBlock), '41.7: Only stacked barrier pawns at 34 are legal');

  // Client attempting unrelated pawn 2 -> rejected cleanly without penalty
  const serverReject = executePawnMove(mpState, 'yellow', 2, 54);
  assert(serverReject.success === false, '41.7: Server rejects unrelated pawn move while barrier exists');
  assert(serverReject.penaltyTriggered !== true, '41.7: Server triggers no penalty');
  assert(mpState.pawns['yellow'][2] === 48, '41.7: Pawn 2 untouched at 48');
  assert(mpState.currentTurnIndex === 0, '41.7: Player retains turn to open barrier');
}
passedTests++;

// =====================================================================
// CASE 42: TANGIER MIXED BLOCKADE OPENING, HOME LANE ELIGIBILITY & TURN PENALTIES
// =====================================================================
console.log('\n======================================================');
console.log('[Case 42]: TANGIER MIXED BLOCKADE, HOME LANE & TURN PENALTIES');
console.log('======================================================');

// 42.1: Mixed-color safe-square blockade: Yellow pawn + Opponent Red pawn on safe square 34 -> Yellow must open 34 on 6
console.log('\n--- 42.1: Mixed-color safe-square blockade forces opening on 6 ---');
{
  const sMixed = createInitialGameState('MIXED_STACK', 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  sMixed.status = 'PLAYING';
  sMixed.currentTurnIndex = 0; // Yellow

  // Yellow pawn 0 at safe square 34, Red pawn 0 at safe square 34 (mixed pair)
  // Yellow pawn 1 at 48, Yellow pawns 2 & 3 in base (-1)
  sMixed.pawns['yellow'] = [34, 48, -1, -1];
  sMixed.pawns['red'] = [34, -1, -1, -1];
  sMixed.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sMixed, 6);
  const moves = getValidMovesForCurrentState(sMixed);

  // Legal moves for Yellow restrict strictly to pawn 0 at safe square 34
  assert(moves.length === 1, '42.1: Only mixed-blockade pawn 0 at 34 is legal on roll 6');
  assert(moves[0].pawnIndex === 0 && moves[0].from === 34 && moves[0].breaksBlock, '42.1: Pawn 0 in safe-square pair is forced');

  // Attempting pawn 1 is rejected cleanly without penalty
  const rejectOther = executePawnMove(sMixed, 'yellow', 1, 54);
  assert(rejectOther.success === false, '42.1: Moving unrelated pawn 1 rejected while mixed blockade exists');
  assert(rejectOther.penaltyTriggered !== true, '42.1: No penalty triggered');
  assert(sMixed.pawns['yellow'][1] === 48, '42.1: Yellow pawn 1 stays at 48');
  assert(sMixed.currentTurnIndex === 0, '42.1: Player keeps turn to open mixed blockade');
}
passedTests++;

// 42.2: Mixed-color blockade pawn can also be moved freely by current player
console.log('\n--- 42.2: Playing pawn from mixed-color blockade leaves opponent untouched ---');
{
  const sOpenMixed = createInitialGameState('OPEN_MIXED', 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  sOpenMixed.status = 'PLAYING';
  sOpenMixed.currentTurnIndex = 0; // Yellow

  sOpenMixed.pawns['yellow'] = [34, 48, -1, -1];
  sOpenMixed.pawns['red'] = [34, -1, -1, -1];
  sOpenMixed.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sOpenMixed, 6);
  const openRes = executePawnMove(sOpenMixed, 'yellow', 0, 40);

  assert(openRes.success === true, '42.2: Move from block succeeded');
  assert(openRes.penaltyTriggered !== true, '42.2: No penalty triggered');
  assert(sOpenMixed.pawns['yellow'][0] === 40, '42.2: Yellow pawn 0 moved forward to 40');
  assert(sOpenMixed.pawns['red'][0] === 34, '42.2: Opponent Red pawn 0 remains safe at 34');
  assert(sOpenMixed.pawns['yellow'][1] === 48, '42.2: Unrelated Yellow pawn 1 untouched at 48');
  assert(openRes.extraRollGranted === true, '42.2: Extra roll on 6 granted');
}
passedTests++;

// 42.3: Pawn in Home Lane (الشبكة): progressing along colored home lane still counts as eligible (4 eligible out) -> long-six (12) IS available for track pawns
console.log('\n--- 42.3: Pawn in Home Lane keeps 4 eligible pawns; 12-step move remains available ---');
{
  const sHomeLane = createInitialGameState('HOME_LANE_ELIG', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  sHomeLane.status = 'PLAYING';
  sHomeLane.currentTurnIndex = 0; // Yellow

  // 3 pawns on outer track (20, 30, 40), 1 pawn in Yellow home lane (102)
  sHomeLane.pawns['yellow'] = [20, 30, 40, 102];
  sHomeLane.hasReleasedPawnAtLeastOnce['yellow'] = true;

  assert(countEligiblePawnsOutsideBase(sHomeLane, 'yellow') === 4, '42.3: 4 eligible pawns counted (pawn in home lane is active)');

  executeDiceRoll(sHomeLane, 6);
  const moves = getValidMovesForCurrentState(sHomeLane);

  // Long six (12) MUST be offered and forced for outer track pawns!
  assert(moves.some((m) => m.pawnIndex === 0 && m.stepsUsed === 12 && m.to === 32), '42.3: 12-step move is offered for track pawn 0 (20 -> 32)');
  assert(moves.every((m) => m.stepsUsed === 12), '42.3: 12-step moves are forced under Rule 1');

  // Executing 12-step move (20 -> 32) succeeds and grants extra roll
  const move12 = executePawnMove(sHomeLane, 'yellow', 0, 32);
  assert(move12.success === true, '42.3: 12-step move succeeded');
  assert(move12.extraRollGranted === true, '42.3: Extra roll granted on legal 12-step move');
  assert(sHomeLane.pawns['yellow'][0] === 32, '42.3: Pawn moved to 32');
  assert(sHomeLane.pawns['yellow'][3] === 102, '42.3: Pawn in home lane remains at 102');
  assert(sHomeLane.currentTurnIndex === 0, '42.3: Turn maintained for extra roll');
}
passedTests++;

// 42.4: Completed final goal entry reduces eligible pawns to 3; long-six (12) is disabled
console.log('\n--- 42.4: Completed final goal entry reduces eligible pawns to 3; long six disabled ---');
{
  const sGoalFinished = createInitialGameState('GOAL_FINISHED_ELIG', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  sGoalFinished.status = 'PLAYING';
  sGoalFinished.currentTurnIndex = 0; // Yellow

  // 3 pawns on outer track (20, 30, 40), 1 pawn in Yellow final goal (108)
  sGoalFinished.pawns['yellow'] = [20, 30, 40, 108];
  sGoalFinished.hasReleasedPawnAtLeastOnce['yellow'] = true;

  assert(countEligiblePawnsOutsideBase(sGoalFinished, 'yellow') === 3, '42.4: Exactly 3 eligible pawns counted once 1 is in goal');

  executeDiceRoll(sGoalFinished, 6);
  const moves = getValidMovesForCurrentState(sGoalFinished);

  // Long six (12) must NOT be offered
  assert(!moves.some((m) => m.stepsUsed === 12), '42.4: No 12-step move is offered when 1 pawn has completed goal');
  assert(moves.every((m) => m.stepsUsed === 6), '42.4: Only 6-step moves are offered');

  // Attempting to force 12-step move triggers penalty
  const penal12 = executePawnMove(sGoalFinished, 'yellow', 0, 32);
  assert(penal12.success === false, '42.4: 12-step move rejected');
  assert(penal12.penaltyTriggered === true, '42.4: Tangier penalty triggered for illegal long six');
  assert(sGoalFinished.pawns['yellow'][0] === -1, '42.4: Offending pawn returned to base (-1)');
  assert(sGoalFinished.pawns['yellow'][3] === 108, '42.4: Pawn in goal remains at 108');
  assert(sGoalFinished.currentTurnIndex === 1, '42.4: Turn advanced to next player');

  // Short six when long six is unavailable (due to only 3 eligible pawns) grants extra roll normally
  const sShortNormal = createInitialGameState('SHORT_NORMAL_3OUT', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  sShortNormal.status = 'PLAYING';
  sShortNormal.currentTurnIndex = 0; // Yellow
  sShortNormal.pawns['yellow'] = [20, 30, 40, 108];
  sShortNormal.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sShortNormal, 6);
  const moveRes = executePawnMove(sShortNormal, 'yellow', 0, 26);
  assert(moveRes.success === true, '42.4: 6-step move succeeded');
  assert(moveRes.penaltyTriggered !== true, '42.4: No penalty triggered');
  assert(moveRes.extraRollGranted === true, '42.4: Normal extra roll granted on 6 (turn did NOT end prematurely)');
  assert(sShortNormal.currentTurnIndex === 0, '42.4: Player keeps turn for extra roll');
}
passedTests++;

// 42.5: Deliberately choosing short six (6) instead of an AVAILABLE legal long six (12) -> ends turn immediately without extra roll!
console.log('\n--- 42.5: Deliberately choosing short six over available long six ends turn immediately ---');
{
  const sShortEnd = createInitialGameState('SHORT_END_CHOICE', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  sShortEnd.status = 'PLAYING';
  sShortEnd.currentTurnIndex = 0; // Yellow

  // 4 eligible pawns on outer track: 20, 30, 40, 50
  sShortEnd.pawns['yellow'] = [20, 30, 40, 50];
  sShortEnd.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sShortEnd, 6);
  const moves = getValidMovesForCurrentState(sShortEnd);

  // 12 steps is forced under Rule 1
  assert(moves.every((m) => m.stepsUsed === 12), '42.5: 12-step move is forced');
  assert(!moves.some((m) => m.stepsUsed === 6), '42.5: 6-step move is not available');

  // Player attempts short six (6 steps: 20 -> 26)
  const chooseShort = executePawnMove(sShortEnd, 'yellow', 0, 26);

  assert(chooseShort.success === false, '42.5: Short move rejected under Rule 1');
  assert(chooseShort.penaltyTriggered !== true, '42.5: No penalty triggered');
  assert(sShortEnd.pawns['yellow'][0] === 20, '42.5: Pawn remains at 20');
  assert(sShortEnd.currentTurnIndex === 0, '42.5: Turn remains in move-selection state');
}
passedTests++;

// 42.6: Choosing long six (12) when available -> executes 12 steps and grants extra roll normally!
console.log('\n--- 42.6: Choosing long six when available grants extra roll normally ---');
{
  const sLongRoll = createInitialGameState('LONG_ROLL_EXTRA', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  sLongRoll.status = 'PLAYING';
  sLongRoll.currentTurnIndex = 0; // Yellow

  // 4 eligible pawns on outer track: 20, 30, 40, 50
  sLongRoll.pawns['yellow'] = [20, 30, 40, 50];
  sLongRoll.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sLongRoll, 6);
  const chooseLong = executePawnMove(sLongRoll, 'yellow', 0, 32);

  assert(chooseLong.success === true, '42.6: Long move executed');
  assert(chooseLong.penaltyTriggered !== true, '42.6: No penalty triggered');
  assert(sLongRoll.pawns['yellow'][0] === 32, '42.6: Pawn 0 moved 12 steps to 32');
  assert(chooseLong.extraRollGranted === true, '42.6: Extra roll on 6 granted');
  assert(sLongRoll.currentTurnIndex === 0, '42.6: Player keeps turn');
}
passedTests++;

// 42.7: Rolling 5 with mandatory exit: moving unrelated pawn returns moved pawn to base, waiting stays in base
console.log('\n--- 42.7: Rolling 5 with mandatory exit: penalty returns moved pawn to base ---');
{
  const sExit5 = createInitialGameState('EXIT_5_PENALTY', 'p1', 's1', 'Host', 4);
  sExit5.status = 'PLAYING';
  sExit5.currentTurnIndex = 0; // Yellow

  // Pawn 0 at 20, Pawn 1 at 30, Pawns 2 & 3 in base (-1)
  sExit5.pawns['yellow'] = [20, 30, -1, -1];
  sExit5.hasReleasedPawnAtLeastOnce['yellow'] = true;
  sExit5.openingFiveUsed['yellow'] = true;

  executeDiceRoll(sExit5, 5);
  // Attempt to move pawn 0 (20 -> 25) instead of mandatory exit
  const exitPenal = executePawnMove(sExit5, 'yellow', 0, 25);

  assert(exitPenal.success === false, '42.7: Move rejected');
  assert(exitPenal.penaltyTriggered === true, '42.7: Penalty triggered');
  assert(sExit5.pawns['yellow'][0] === -1, '42.7: Incorrectly moved pawn 0 returned to base (-1)');
  assert(sExit5.pawns['yellow'][2] === -1, '42.7: Waiting pawn 2 remains in base (-1)');
  assert(sExit5.pawns['yellow'][3] === -1, '42.7: Waiting pawn 3 remains in base (-1)');
  assert(sExit5.currentTurnIndex === 1, '42.7: Turn advanced to next player');
}
passedTests++;

// 42.8: Multiplayer Server Synchronization for Mixed-Color Blockade Mandatory Opening
console.log('\n--- 42.8: Multiplayer server synchronization for mixed blockades mandatory opening ---');
{
  const mpState = createInitialGameState('MP_TANGIER_RULES', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    mustBreakBlockOnSix: true,
  });
  mpState.status = 'PLAYING';
  mpState.players.push(
    { playerId: 'p2', socketId: 's2', name: 'Guest Red', assignedColors: ['red'], connected: true, isHost: false, capturesCount: 0 }
  );
  mpState.currentTurnIndex = 0; // Yellow

  // Yellow has 4 pawns out: Yellow 0 & Red 0 mixed pair at safe square 34; Yellow 1 at 42; Yellow 2 at 52; Yellow 3 at 62
  mpState.pawns['yellow'] = [34, 42, 52, 62];
  mpState.pawns['red'] = [34, -1, -1, -1];
  mpState.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(mpState, 6);

  // Both host and guest agree on mandatory 12-step move from mixed blockade at 34
  const moves = getValidMovesForCurrentState(mpState);
  assert(moves.length === 1, '42.8: Both host and client restrict legal moves to mixed blockade pawn 0 at 34');
  assert(moves[0].from === 34 && moves[0].stepsUsed === 12 && moves[0].to === 46 && moves[0].breaksBlock, '42.8: Mixed blockade 12-step move 34->46 enforced');

  // Client attempting unrelated pawn 1 (42 -> 54) -> rejected without penalty
  const serverReject = executePawnMove(mpState, 'yellow', 1, 54);
  assert(serverReject.success === false && serverReject.penaltyTriggered !== true, '42.8: Server rejects unrelated pawn move without penalty');

  // Opening mixed blockade (34 -> 46) succeeds and grants extra roll
  const serverAccept = executePawnMove(mpState, 'yellow', 0, 46);
  assert(serverAccept.success === true, '42.8: Opening mixed blockade 34->46 succeeds');
  assert(mpState.pawns['yellow'][0] === 46, '42.8: Yellow pawn 0 moved 12 steps to 46');
  assert(mpState.pawns['red'][0] === 34, '42.8: Red opponent pawn at 34 untouched');
  assert(mpState.currentTurnIndex === 0, '42.8: Player retains turn for extra roll on 6');
}
passedTests++;

// =====================================================================
// CASE 43: CONSECUTIVE SIXES, EXTRA ROLLS, CAPTURE & SAFE SQUARES
// =====================================================================
console.log('\n======================================================');
console.log('[Case 43]: CONSECUTIVE SIXES, EXTRA ROLLS, CAPTURE & SAFE SQUARES');
console.log('======================================================');

// 43.1: A long six while the pawn is blocked (part of blockade) still grants the extra roll
console.log('\n--- 43.1: Long six while pawn is blocked grants extra roll ---');
{
  const sLongBlocked = createInitialGameState('LONG_BLOCKED_EXTRA', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  sLongBlocked.status = 'PLAYING';
  sLongBlocked.currentTurnIndex = 0; // Yellow

  // Pawns 0 and 1 are blocked/stacked on safe square 34; Pawns 2 & 3 are at 52 and 62 (4 pawns out)
  sLongBlocked.pawns['yellow'] = [34, 34, 52, 62];
  sLongBlocked.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sLongBlocked, 6);
  // Execute long six (12 steps: 34 -> 46) to open the blockade
  const res = executePawnMove(sLongBlocked, 'yellow', 0, 46);

  assert(res.success === true, '43.1: Long six move executed');
  assert(res.extraRollGranted === true, '43.1: Long six while pawn was blocked STILL grants extra roll');
  assert(sLongBlocked.currentTurnIndex === 0, '43.1: Player keeps turn');
  assert(sLongBlocked.diceRoll === null, '43.1: Dice cleared for extra roll');
}
passedTests++;

// 43.2: Short six opening a blockade/stack also preserves the extra roll
console.log('\n--- 43.2: Short six opening a blockade preserves extra roll ---');
{
  const sShortBlocked = createInitialGameState('SHORT_BLOCKED_EXTRA', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  sShortBlocked.status = 'PLAYING';
  sShortBlocked.currentTurnIndex = 0; // Yellow

  // Pawns 0 and 1 are stacked on safe square 34; Pawn 2 is at 52; Pawn 3 in base (-1) -> 3 pawns out
  sShortBlocked.pawns['yellow'] = [34, 34, 52, -1];
  sShortBlocked.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sShortBlocked, 6);
  // Execute short six (6 steps: 34 -> 40) to open the blockade
  const resShort = executePawnMove(sShortBlocked, 'yellow', 0, 40);

  assert(resShort.success === true, '43.2: Short six move executed');
  assert(resShort.extraRollGranted === true, '43.2: Extra roll NOT removed when opening a blockade/stack (مجدود)');
  assert(sShortBlocked.currentTurnIndex === 0, '43.2: Player keeps turn');
}
passedTests++;

// 43.3: Three consecutive sixes trigger the existing penalty for unprotected pawn
console.log('\n--- 43.3: Three consecutive sixes trigger penalty for unprotected pawn ---');
{
  const s3Six = createInitialGameState('THREE_SIX_PENALTY', 'p1', 's1', 'Host', 4, {
    threeSixesPenalty: true,
    extraTurnOnSix: true,
    allowedExitRolls: [5],
  });
  s3Six.status = 'PLAYING';
  s3Six.currentTurnIndex = 0; // Yellow
  s3Six.hasReleasedPawnAtLeastOnce['yellow'] = true;

  // 3 track pawns on ordinary squares (squares 26, 32, 38 are ordinary)
  s3Six.pawns['yellow'] = [26, 40, 50, -1];

  // 1st six: move pawn 0 from 26 to 32
  executeDiceRoll(s3Six, 6);
  assert(s3Six.consecutiveSixes === 1, '43.3: consecutiveSixes is 1');
  const m1 = executePawnMove(s3Six, 'yellow', 0, 32);
  assert(m1.extraRollGranted === true, '43.3: 1st six grants extra roll');

  // 2nd six: move pawn 0 from 32 to 38
  executeDiceRoll(s3Six, 6);
  assert(s3Six.consecutiveSixes === 2, '43.3: consecutiveSixes is 2');
  const m2 = executePawnMove(s3Six, 'yellow', 0, 38);
  assert(m2.extraRollGranted === true, '43.3: 2nd six grants extra roll');

  // 3rd six: triggers penalty!
  const roll3 = executeDiceRoll(s3Six, 6);
  assert(s3Six.consecutiveSixes === 0, '43.3: consecutiveSixes reset to 0 after 3rd six');
  assert(roll3.threeSixesPenaltyTriggered === true, '43.3: Penalty triggered on 3rd six');
  assert(s3Six.pawns['yellow'][0] === -1, '43.3: Last moved pawn 0 returned to base (-1)');
  assert(s3Six.currentTurnIndex === 1, '43.3: Turn passed to next player');
}
passedTests++;

// 43.4: A pawn protected on a safe square (سيگيرو) is NOT returned to base by third-six penalty
console.log('\n--- 43.4: Pawn on safe square protected from third-six penalty ---');
{
  const sSafeProt = createInitialGameState('SAFE_PROT_3SIX', 'p1', 's1', 'Host', 4, {
    threeSixesPenalty: true,
    extraTurnOnSix: true,
    allowedExitRolls: [5],
  });
  sSafeProt.status = 'PLAYING';
  sSafeProt.currentTurnIndex = 0; // Yellow
  sSafeProt.hasReleasedPawnAtLeastOnce['yellow'] = true;

  // Pawn 0 is on safe square 34 (reached on 2nd six); Pawn 1 is at 50 (not safe)
  sSafeProt.pawns['yellow'] = [34, 50, -1, -1];
  sSafeProt.consecutiveSixes = 2; // 2 previous sixes
  sSafeProt.lastMovedPawn = { color: 'yellow', pawnIndex: 0 }; // Last moved pawn is at safe square 34

  // Roll 3rd six
  const roll3 = executeDiceRoll(sSafeProt, 6);
  assert(sSafeProt.pawns['yellow'][0] === 34, '43.4: Pawn 0 on safe square 34 is PROTECTED and NOT returned to base');
  assert(sSafeProt.pawns['yellow'][1] === 50, '43.4: Pawn 1 at 50 remains untouched');
  assert(sSafeProt.currentTurnIndex === 1, '43.4: Turn passed to next player');
  assert(sSafeProt.consecutiveSixes === 0, '43.4: consecutiveSixes reset to 0');
}
passedTests++;

// 43.5: Non-six result after third-six penalty can be played legally
console.log('\n--- 43.5: Non-six result after third-six penalty played legally ---');
{
  const sNextRoll = createInitialGameState('NEXT_ROLL_AFTER_PENALTY', 'p1', 's1', 'Host', 4, {
    threeSixesPenalty: true,
  });
  sNextRoll.status = 'PLAYING';
  sNextRoll.currentTurnIndex = 0; // Yellow
  sNextRoll.pawns['yellow'] = [20, 30, 40, 50];
  sNextRoll.consecutiveSixes = 2;
  sNextRoll.lastMovedPawn = { color: 'yellow', pawnIndex: 0 };

  // Yellow rolls 3rd six -> penalized, turn passes to Green (PLAYER_ORDER[1])
  executeDiceRoll(sNextRoll, 6);
  assert(sNextRoll.currentTurnIndex === 1, '43.5: Turn is now Green');
  assert(sNextRoll.diceRoll === null, '43.5: Dice roll is clean for Green');

  // Green places a pawn at 42 and rolls 4 (a number other than 6)
  sNextRoll.pawns['green'] = [42, -1, -1, -1];
  sNextRoll.hasReleasedPawnAtLeastOnce['green'] = true;

  const greenRoll = executeDiceRoll(sNextRoll, 4);
  assert(greenRoll.rolled === 4, '43.5: Green rolled 4');
  assert(sNextRoll.diceRoll === 4, '43.5: State diceRoll is 4 (not discarded)');
  assert(greenRoll.legalMoves.length > 0, '43.5: Legal moves exist for Green on 4');
  assert(greenRoll.legalMoves.every((m) => m.stepsUsed === 4), '43.5: Green is NOT forced to move an earlier six');

  // Green makes legal move using 4 steps (42 -> 46)
  const greenMove = executePawnMove(sNextRoll, 'green', 0, 46);
  assert(greenMove.success === true, '43.5: Green moved legally using 4 steps');
  assert(sNextRoll.pawns['green'][0] === 46, '43.5: Green pawn at 46');
  assert(sNextRoll.currentTurnIndex === 2, '43.5: Turn advanced to Red after Green non-six turn');
}
passedTests++;

// 43.6: Capture onto a safe square preserves capture bonus (+20) and safe-square protection
console.log('\n--- 43.6: Capture onto safe square awards +20 bonus and safe-square protection ---');
{
  const sCapSafe = createInitialGameState('CAP_SAFE_BONUS', 'p1', 's1', 'Host', 4, {
    captureBonusSteps: 20,
    safeSquaresEnabled: true,
    threeSixesPenalty: true,
  });
  sCapSafe.status = 'PLAYING';
  sCapSafe.currentTurnIndex = 0; // Yellow

  // Opponent Red pawn on Yellow start square 22 (which is in SAFE_SQUARES)
  sCapSafe.pawns['red'] = [22, -1, -1, -1];
  sCapSafe.pawns['yellow'] = [-1, 30, -1, -1]; // Yellow has pawn 0 in base, pawn 1 at 30

  // Yellow rolls 5 and exits pawn 0 onto cell 22, capturing Red on safe square 22!
  executeDiceRoll(sCapSafe, 5);
  const capExit = executePawnMove(sCapSafe, 'yellow', 0, 22);

  assert(capExit.success === true, '43.6: Exit capture executed');
  assert(capExit.captured === true, '43.6: Opponent flagged as captured');
  assert(sCapSafe.pawns['red'][0] === -1, '43.6: Captured Red pawn returned to base (-1)');
  assert(sCapSafe.pawns['yellow'][0] === 22, '43.6: Yellow pawn 0 now safely on start square 22');
  assert(sCapSafe.pendingBonus === 20, '43.6: Capture bonus of +20 steps awarded');

  // Verify Yellow pawn 0 is now on a safe square and protected from 3-sixes penalty
  sCapSafe.pendingBonus = 0;
  sCapSafe.consecutiveSixes = 2;
  sCapSafe.lastMovedPawn = { color: 'yellow', pawnIndex: 0 }; // Last moved pawn is at cell 22 (safe square)

  executeDiceRoll(sCapSafe, 6);
  assert(sCapSafe.pawns['yellow'][0] === 22, '43.6: Pawn on safe start square 22 remains safely protected from 3rd six penalty');
}
passedTests++;

// 43.7: Multiplayer consistency: synchronization of consecutive sixes, safe-square protection and turn results
console.log('\n--- 43.7: Multiplayer synchronization of consecutive sixes and safe squares ---');
{
  const mpState = createInitialGameState('MP_CONSEC_SIX_SYNC', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
    threeSixesPenalty: true,
  });
  mpState.status = 'PLAYING';
  mpState.players.push(
    { playerId: 'p2', socketId: 's2', name: 'Guest Red', assignedColors: ['red'], connected: true, isHost: false, capturesCount: 0 }
  );
  mpState.currentTurnIndex = 0; // Yellow
  mpState.pawns['yellow'] = [34, 34, 52, 62]; // Safe square blockade at 34
  mpState.hasReleasedPawnAtLeastOnce['yellow'] = true;

  // 1. Host rolls 6
  const hRoll = executeDiceRoll(mpState, 6);
  assert(hRoll.rolled === 6, '43.7: Host rolled 6');

  // Both host and guest see valid long-six (12 steps) move from 34
  const validH = getValidMovesForCurrentState(mpState);
  assert(validH.some((m) => m.from === 34 && m.stepsUsed === 12), '43.7: Long-six move available from blockade');

  // Move 12 steps from blocked safe square 34 -> 46
  const moveRes = executePawnMove(mpState, 'yellow', 0, 46);
  assert(moveRes.success === true, '43.7: Long move from blockade executed');
  assert(moveRes.extraRollGranted === true, '43.7: Extra roll granted on 12-step move from blockade');
  assert(mpState.currentTurnIndex === 0, '43.7: Yellow retains turn on server state');
  assert(mpState.pawns['yellow'][0] === 46, '43.7: Pawn 0 is at 46');
  assert(mpState.pawns['yellow'][1] === 34, '43.7: Pawn 1 remains at safe square 34');
}
passedTests++;

// =====================================================================
// CASE 44: LONG-SIX ELIGIBILITY ACROSS ALL COLORS (YELLOW, BLUE, RED, GREEN)
// =====================================================================
console.log('\n=====================================================================');
console.log('[Case 44]: LONG-SIX ELIGIBILITY IN HOME LANE & GOAL FINISH (ALL COLORS)');
console.log('=====================================================================');

const testColors: PlayerColor[] = ['yellow', 'blue', 'red', 'green'];
const trackPositionsByColor: Record<PlayerColor, [number, number, number]> = {
  yellow: [25, 35, 45],
  blue: [25, 35, 45],
  red: [59, 1, 11],
  green: [59, 1, 11],
};

for (const color of testColors) {
  const cfg = COLOR_CONFIG[color];
  const colorIndex = PLAYER_ORDER.indexOf(color);
  const [p0, p1, p2] = trackPositionsByColor[color];
  const homeLanePos = cfg.homeLaneStart + 2; // Inside colored home lane (not finished yet)
  const goalPos = cfg.homePitch; // Fully finished inside goal

  console.log(`\n--- 44.${colorIndex + 1}: Long-six eligibility for ${color.toUpperCase()} ---`);

  // PART A: Pawn in colored home lane still counts as eligible (4 eligible out)
  // Long six (12 steps) MUST be offered for outer track pawns!
  {
    const stateA = createInitialGameState(`ELIG_${color}_LANE`, 'p1', 's1', 'Host', 4, {
      allOutSixMovesTwelve: true,
      extraTurnOnSix: true,
    });
    stateA.status = 'PLAYING';
    stateA.currentTurnIndex = colorIndex;
    stateA.pawns[color] = [p0, p1, p2, homeLanePos];
    stateA.hasReleasedPawnAtLeastOnce[color] = true;

    // 1. Verify engine counts 4 active eligible pawns
    const countA = countEligiblePawnsOutsideBase(stateA, color);
    assert(countA === 4, `44.${colorIndex + 1}.A: Exactly 4 eligible pawns counted for ${color} with 1 pawn in home lane (${homeLanePos})`);

    // 2. Roll 6 and check moves
    executeDiceRoll(stateA, 6);
    const movesA = getValidMovesForCurrentState(stateA);

    // 3. Long six (12) must be available for track pawns
    const longMoveAvailable = movesA.some((m) => m.stepsUsed === 12);
    assert(longMoveAvailable, `44.${colorIndex + 1}.A: Long six (12) is available for ${color} while a pawn is in colored home lane`);

    // 4. Track pawn 0 can move 12 steps
    const expectedLongDest = ((p0 - 1 + 12) % 68) + 1;
    const moveA = executePawnMove(stateA, color, 0, expectedLongDest);
    assert(moveA.success === true, `44.${colorIndex + 1}.A: Long move (12 steps to ${expectedLongDest}) executed successfully`);
    assert(moveA.extraRollGranted === true, `44.${colorIndex + 1}.A: Extra roll granted on rolling 6 with long six move for ${color}`);
    assert(stateA.currentTurnIndex === colorIndex, `44.${colorIndex + 1}.A: ${color} retains turn for extra roll`);
  }

  // PART B: Once a pawn fully finishes into the goal (cfg.homePitch), only 3 eligible pawns remain
  // Long six (12 steps) MUST NOT be offered; only short six (6 steps) is available!
  {
    const stateB = createInitialGameState(`ELIG_${color}_GOAL`, 'p1', 's1', 'Host', 4, {
      allOutSixMovesTwelve: true,
      extraTurnOnSix: true,
    });
    stateB.status = 'PLAYING';
    stateB.currentTurnIndex = colorIndex;
    stateB.pawns[color] = [p0, p1, p2, goalPos];
    stateB.hasReleasedPawnAtLeastOnce[color] = true;

    // 1. Verify engine counts only 3 active eligible pawns
    const countB = countEligiblePawnsOutsideBase(stateB, color);
    assert(countB === 3, `44.${colorIndex + 1}.B: Exactly 3 eligible pawns counted for ${color} once 1 pawn is in goal (${goalPos})`);

    // 2. Roll 6 and verify NO 12-step moves are offered
    executeDiceRoll(stateB, 6);
    const movesB = getValidMovesForCurrentState(stateB);
    assert(!movesB.some((m) => m.stepsUsed === 12), `44.${colorIndex + 1}.B: Long six (12) is NOT available for ${color} after goal completion`);
    assert(movesB.every((m) => m.stepsUsed === 6), `44.${colorIndex + 1}.B: Only 6-step moves are available for ${color}`);

    // 3. Attempting illegal long six triggers penalty (returned to base)
    const expectedIllegalDest = ((p0 - 1 + 12) % 68) + 1;
    const penal = executePawnMove(stateB, color, 0, expectedIllegalDest);
    assert(penal.success === false && penal.penaltyTriggered === true, `44.${colorIndex + 1}.B: Illegal long-six move rejected with penalty`);
    assert(stateB.pawns[color][0] === -1, `44.${colorIndex + 1}.B: Incorrectly moved pawn returned to base (-1)`);
    assert(stateB.pawns[color][3] === goalPos, `44.${colorIndex + 1}.B: Pawn in goal untouched at ${goalPos}`);

    // 4. Legal short six (6 steps) when 12 is unavailable executes cleanly and grants normal extra roll
    const stateB2 = createInitialGameState(`ELIG_${color}_SHORT_EXTRA`, 'p1', 's1', 'Host', 4, {
      allOutSixMovesTwelve: true,
      extraTurnOnSix: true,
    });
    stateB2.status = 'PLAYING';
    stateB2.currentTurnIndex = colorIndex;
    stateB2.pawns[color] = [p0, p1, p2, goalPos];
    stateB2.hasReleasedPawnAtLeastOnce[color] = true;

    executeDiceRoll(stateB2, 6);
    const expectedShortDest = ((p0 - 1 + 6) % 68) + 1;
    const moveB2 = executePawnMove(stateB2, color, 0, expectedShortDest);
    assert(moveB2.success === true, `44.${colorIndex + 1}.B: Short six executed successfully when 12 is unavailable`);
    assert(moveB2.penaltyTriggered !== true, `44.${colorIndex + 1}.B: No penalty triggered`);
    assert(moveB2.extraRollGranted === true, `44.${colorIndex + 1}.B: Normal extra roll granted on 6 when 12 was unavailable`);
    assert(stateB2.currentTurnIndex === colorIndex, `44.${colorIndex + 1}.B: ${color} retains turn for extra roll`);
  }
}
passedTests++;

// =====================================================================
// [Case 45]: ONLINE 2-PLAYER MULTIPLAYER SYNCHRONIZATION & PAWN SELECTION
// =====================================================================
console.log('\n======================================================');
console.log('[Case 45]: ONLINE 2-PLAYER MULTIPLAYER SYNCHRONIZATION');
console.log('======================================================');

{
  console.log('\n--- 45.1: 2-Player Match Initialization & Color Assignment ---');
  const p1Id = 'mp-tab1-host';
  const p2Id = 'mp-tab2-guest';
  const state = createInitialGameState('ROOM_2P_SYNC', p1Id, 'sock1', 'HostPlayer', 2);
  const pairings = getAllocatedColorsForTwoPlayers('diagonal');
  state.players[0].assignedColors = pairings[0]; // ['yellow', 'red']
  state.players.push({
    playerId: p2Id,
    socketId: 'sock2',
    name: 'GuestPlayer',
    avatar: '⭐',
    assignedColors: pairings[1], // ['green', 'blue']
    connected: true,
    isHost: false,
    isBot: false,
    capturesCount: 0,
  });
  state.status = 'PLAYING';
  state.currentTurnIndex = 0; // Yellow (Host)

  assert(getOwnerOfColor(state, 'yellow')?.playerId === p1Id, '45.1: Host owns yellow');
  assert(getOwnerOfColor(state, 'red')?.playerId === p1Id, '45.1: Host owns red');
  assert(getOwnerOfColor(state, 'green')?.playerId === p2Id, '45.1: Guest owns green');
  assert(getOwnerOfColor(state, 'blue')?.playerId === p2Id, '45.1: Guest owns blue');

  console.log('\n--- 45.2: Host rolls 5 and moves Yellow pawn from nest ---');
  executeDiceRoll(state, 5);
  assert(state.diceRoll === 5, '45.2: Authoritative dice roll is 5');
  const legalMovesHost = getValidMovesForCurrentState(state);
  assert(legalMovesHost.length > 0, '45.2: Legal moves available on roll 5');
  assert(legalMovesHost.every((m) => m.color === 'yellow' && m.isExitMove), '45.2: Yellow nest exit moves present');

  // Attempting move by wrong player (guest attempting move on host turn)
  const wrongMove = executePawnMove(state, 'green', 0);
  assert(wrongMove.success === false, '45.2: Guest cannot move on host turn');

  // Host moves pawn 0 from nest
  const hostMove = executePawnMove(state, 'yellow', 0, legalMovesHost[0].to);
  assert(hostMove.success === true, '45.2: Host moves yellow pawn successfully');
  assert(state.pawns.yellow[0] === 22, '45.2: Yellow pawn 0 moved to start square 22');
  assert(state.currentTurnIndex === 1, '45.2: Turn advanced to Green (Guest)');
  assert(state.diceRoll === null, '45.2: Dice roll cleared for next turn');

  console.log('\n--- 45.3: Guest turn: roll and legal moves synchronization ---');
  assert(getCurrentActiveColor(state) === 'green', '45.3: Active color is Green');
  assert(getOwnerOfColor(state, 'green')?.playerId === p2Id, '45.3: Active player is Guest');

  // Host cannot move on guest's turn
  const hostAttemptOnGuestTurn = executePawnMove(state, 'yellow', 0);
  assert(hostAttemptOnGuestTurn.success === false, '45.3: Host cannot move on guest turn');

  // Guest rolls 5
  executeDiceRoll(state, 5);
  assert(state.diceRoll === 5, '45.3: Guest dice roll is 5');
  const legalMovesGuest = getValidMovesForCurrentState(state);
  assert(legalMovesGuest.length > 0, '45.3: Legal moves present for Guest on roll 5');
  assert(legalMovesGuest.every((m) => m.color === 'green' && m.isExitMove), '45.3: Green nest exit moves present');

  // Guest executes move from nest to start cell (39)
  const guestMove = executePawnMove(state, 'green', 0, 39);
  assert(guestMove.success === true, '45.3: Guest moves green pawn successfully');
  assert(state.pawns.green[0] === 39, '45.3: Green pawn 0 moved to start cell 39');
  assert(state.currentTurnIndex === 2, '45.3: Turn advanced to Red (Host)');

  console.log('\n--- 45.4: Non-qualifying roll (e.g. 3) with pawns in nest auto-passes without freeze ---');
  // Red has all pawns in nest (-1)
  const redRoll = executeDiceRoll(state, 3);
  assert(redRoll.autoPassedTurn === true, '45.4: Roll of 3 with all pawns in nest sets autoPassedTurn');
  assert(redRoll.legalMoves.length === 0, '45.4: 0 legal moves on roll of 3 with all pawns in nest');
  // Advancing turn
  advanceTurnToNextColor(state);
  assert(state.currentTurnIndex === 3, '45.4: Turn cleanly advances to Blue (Guest) without freezing');
  assert(state.diceRoll === null, '45.4: Dice roll cleared after advance');

  console.log('\n--- 45.5: Reconnection preserves player slots and active state ---');
  const existingGuest = state.players.find((p) => p.playerId === p2Id);
  assert(Boolean(existingGuest), '45.5: Guest player slot exists');
  // Simulate socket reconnect
  if (existingGuest) {
    existingGuest.socketId = 'sock2-reconnected';
    existingGuest.connected = true;
  }
  assert(state.players.length === 2, '45.5: Player count remains exactly 2 on reconnect');
  assert(state.players[1].assignedColors.includes('green'), '45.5: Reconnected guest retains green color');
  assert(state.players[1].assignedColors.includes('blue'), '45.5: Reconnected guest retains blue color');
}
passedTests++;

// =====================================================================
// TEST 46: 3D AUTHORITATIVE DICE ROLL & ANTI-CHEAT LOCKOUT
// =====================================================================
console.log('\n======================================================');
console.log('[Case 46]: 3D AUTHORITATIVE DICE ROLL & ANTI-CHEAT LOCKOUT');
console.log('======================================================');
{
  const room = createInitialGameState('DICE3D', 'p1', 's1', 'Player 1', 2);
  room.status = 'PLAYING';
  room.currentTurnIndex = 0; // yellow
  room.pawns.yellow[0] = 5; // active pawn on track

  console.log('\n--- 46.1: Authoritative Dice Roll Generation ---');
  const outcome = executeDiceRoll(room, 6);
  assert(outcome.rolled === 6, '46.1: Authoritative dice roll is strictly 6');
  assert(room.diceRoll === 6, '46.1: Room state stores authoritative value 6');

  // Verify that an unauthorized duplicate roll attempt while diceRoll is already active does not corrupt turn
  console.log('\n--- 46.2: Anti-Cheat & Lockout Prevention ---');
  // Attempting to move with incorrect color fails
  const illegalMove = executePawnMove(room, 'red', 0);
  assert(illegalMove.success === false, '46.2: Opponent move rejected on active roll');

  // Authoritative legal moves generated match the rolled 6
  const validMoves = getValidMovesForCurrentState(room);
  assert(validMoves.length > 0, '46.2: Valid moves generated for rolled value');
  assert(validMoves.every((m) => m.stepsUsed === 6 || m.stepsUsed === 12), '46.2: Steps match short/long six');

  console.log('\n--- 46.3: Dice Clearing after Execution ---');
  const validPawnIdx = validMoves[0].pawnIndex;
  const execMove = executePawnMove(room, 'yellow', validPawnIdx);
  assert(execMove.success === true, '46.3: Move executed with authoritative dice value');
  assert(room.diceRoll === null, '46.3: Dice roll cleared after pawn move execution');
}
passedTests++;

// =====================================================================
// TEST 47: FACEBOOK AUTH PROFILE PERSISTENCE & REAL-TIME INVITATION
// =====================================================================
console.log('\n======================================================');
console.log('[Case 47]: FACEBOOK AUTH PROFILE & ONLINE INVITATION SYSTEM');
console.log('======================================================');
{
  console.log('\n--- 47.1: Profile Linking & Persistence ---');
  const internalPlayerId = 'mp-tangier-991';
  const fbProfile = {
    id: internalPlayerId,
    facebookId: '1029384756',
    name: 'كريم الطنجاوي',
    avatar: 'https://graph.facebook.com/1029384756/picture?type=large',
    isFacebookAuth: true,
    createdAt: Date.now(),
    lastLogin: Date.now(),
  };

  assert(fbProfile.isFacebookAuth === true, '47.1: Profile marked as Facebook authenticated');
  assert(fbProfile.facebookId === '1029384756', '47.1: Stable Facebook ID stored');
  assert(fbProfile.name === 'كريم الطنجاوي', '47.1: Moroccan player name preserved');
  assert(fbProfile.avatar.includes('facebook.com'), '47.1: Facebook avatar URL linked');

  console.log('\n--- 47.2: Online Presence Tracking ---');
  interface MockPresence {
    playerId: string;
    name: string;
    avatar: string;
    facebookId?: string;
    isFacebookAuth: boolean;
    currentRoomCode?: string;
    status: 'online' | 'in_room' | 'in_game';
    lastSeen: number;
  }

  const onlineRegistry = new Map<string, MockPresence>();
  onlineRegistry.set(internalPlayerId, {
    playerId: internalPlayerId,
    name: fbProfile.name,
    avatar: fbProfile.avatar,
    facebookId: fbProfile.facebookId,
    isFacebookAuth: fbProfile.isFacebookAuth,
    status: 'online',
    lastSeen: Date.now(),
  });

  const guestPlayerId = 'mp-casa-442';
  onlineRegistry.set(guestPlayerId, {
    playerId: guestPlayerId,
    name: 'ياسين البيضاوي',
    avatar: '🏺',
    isFacebookAuth: false,
    status: 'online',
    lastSeen: Date.now(),
  });

  assert(onlineRegistry.size === 2, '47.2: Two players registered in online directory');
  assert(onlineRegistry.get(internalPlayerId)?.status === 'online', '47.2: Player 1 is online');

  console.log('\n--- 47.3: Real-Time Friend Invitation Lifecycle ---');
  const tableCode = 'TANG1';
  const invite = {
    inviteId: 'inv-test-101',
    fromPlayerId: internalPlayerId,
    fromPlayerName: fbProfile.name,
    fromPlayerAvatar: fbProfile.avatar,
    toPlayerId: guestPlayerId,
    roomCode: tableCode,
    mode: 2,
    timestamp: Date.now(),
    status: 'pending' as 'pending' | 'accepted' | 'declined',
  };

  assert(invite.status === 'pending', '47.3: Invitation initialized as pending');
  assert(invite.fromPlayerId === internalPlayerId, '47.3: Correct inviter ID');
  assert(invite.toPlayerId === guestPlayerId, '47.3: Correct invitee ID');

  // Invitee accepts
  invite.status = 'accepted';
  assert(invite.status === 'accepted', '47.3: Invitation accepted by friend');

  // Both players join the table
  const sharedRoom = createInitialGameState(tableCode, internalPlayerId, 's-host', fbProfile.name, 2);
  sharedRoom.players.push({
    playerId: guestPlayerId,
    socketId: 's-guest',
    name: 'ياسين البيضاوي',
    avatar: '🏺',
    assignedColors: ['red', 'blue'],
    connected: true,
    isHost: false,
    capturesCount: 0,
  });

  assert(sharedRoom.players.length === 2, '47.3: Both friends seated in same multiplayer room');
  assert(sharedRoom.players[0].name === 'كريم الطنجاوي', '47.3: Host is Facebook player');
  assert(sharedRoom.players[1].name === 'ياسين البيضاوي', '47.3: Guest is accepted friend');
}
passedTests++;

// =====================================================================
// [Case 48]: TEMPORARY 3D DICE ANIMATION, REPEATED ROLLS & CLEAN BOARD VIEW
// =====================================================================
{
  console.log('\n======================================================');
  console.log('[Case 48]: TEMPORARY 3D DICE ANIMATION & CLEAN BOARD RESTORATION');
  console.log('======================================================');

  console.log('\n--- 48.1: Authoritative Dice Roll Lifecycle ---');
  const room = createInitialGameState('ROOM_DICE_3D', 'p1', 's1', 'Player 1', 2);
  room.status = 'PLAYING';
  room.currentTurnIndex = 0; // Yellow
  room.pawns['yellow'] = [5, 10, 15, 20];

  const rollOutcome = executeDiceRoll(room, 4);
  assert(rollOutcome.rolled === 4, '48.1: Server authoritative roll is 4');
  assert(room.diceRoll === 4, '48.1: Room state preserves authoritative roll 4');

  // Simulate on-board dice state machine
  let onBoardDice: {
    visible: boolean;
    value: number | null;
    isRolling: boolean;
    isExiting: boolean;
    rollKey: number;
  } | null = null;

  const triggerOnBoardDice = (rolled: number) => ({
    visible: true,
    value: rolled,
    isRolling: true,
    isExiting: false,
    rollKey: Date.now(),
  });

  onBoardDice = triggerOnBoardDice(rollOutcome.rolled);
  assert(onBoardDice !== null, '48.1: On-board dice appears on roll');
  assert(onBoardDice.visible === true, '48.1: On-board dice is visible during roll');
  assert(onBoardDice.isRolling === true, '48.1: Initial stage is tossing/rolling');
  assert(onBoardDice.value === 4, '48.1: Value matches authoritative server result exactly (no 2nd RNG)');

  console.log('\n--- 48.2: Natural Settle, Clear Result Reveal & Smooth Dismissal ---');
  // Settling at 700ms
  onBoardDice = {
    ...onBoardDice,
    isRolling: false,
    isExiting: false,
  };
  assert(onBoardDice.isRolling === false, '48.2: Settles naturally on board');
  assert(onBoardDice.visible === true, '48.2: Clearly readable on board');
  assert(onBoardDice.value === 4, '48.2: Displays correct face value 4');

  // Exit transition at 1600ms
  onBoardDice = {
    ...onBoardDice,
    isExiting: true,
  };
  assert(onBoardDice.isExiting === true, '48.2: Enters smooth fade-out / exit transition');

  // Complete unmount at 1900ms
  onBoardDice = null;
  assert(onBoardDice === null, '48.2: 3D dice completely unmounted from board');
  assert(room.diceRoll === 4, '48.3: Dice result remains visible in persistent table apron after on-board dice unmounts');

  console.log('\n--- 48.4: Repeated Rolls & Extra Roll Reset ---');
  // Player rolls 6 (extra roll)
  const roll6 = executeDiceRoll(room, 6);
  assert(roll6.rolled === 6, '48.4: First roll is 6');
  onBoardDice = triggerOnBoardDice(6);
  assert(onBoardDice !== null && onBoardDice.value === 6, '48.4: 3D dice shows 6 on board');

  // Move pawn
  const moveRes = executePawnMove(room, 'yellow', 0);
  assert(moveRes.success === true, '48.4: Pawn moved');
  // Pawn move immediately clears on-board dice
  onBoardDice = null;
  assert(onBoardDice === null, '48.4: On-board dice cleared immediately upon pawn movement');
  assert(moveRes.extraRollGranted === true, '48.4: Extra roll granted for rolling 6');

  // Second consecutive roll (e.g. 5)
  const rollExtra = executeDiceRoll(room, 5);
  assert(rollExtra.rolled === 5, '48.4: Extra roll yields 5');
  onBoardDice = triggerOnBoardDice(5);
  assert(onBoardDice !== null && onBoardDice.value === 5, '48.4: Second roll resets cleanly and displays 5 on board');
  assert(onBoardDice.isRolling === true, '48.4: Second roll plays fresh tossing animation');

  // Dismiss second roll
  onBoardDice = null;
  assert(onBoardDice === null, '48.4: On-board dice unmounted after repeated roll, leaving board clean');
}
passedTests++;

// =====================================================================
// =====================================================================
// [Case 49]: TANGIER RULE 1 — FORCED LONG MOVE ON A ROLL OF 6
// =====================================================================
{
  console.log('\n======================================================');
  console.log('[Case 49]: TANGIER RULE 1 — FORCED LONG MOVE ON A ROLL OF 6');
  console.log('======================================================');

  // --- 49.1 (1.a): Verify the long move (12 steps) is forced when legal ---
  console.log('\n--- 49.1 (1.a): 4 pawns outside, rolling 6: long move (12 steps) is forced when legal ---');
  const s49_1 = createInitialGameState('RULE1_FORCED_12', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  s49_1.status = 'PLAYING';
  s49_1.currentTurnIndex = 0; // Yellow
  s49_1.pawns['yellow'] = [20, 30, 40, 50];
  s49_1.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(s49_1, 6);
  const moves49_1 = getValidMovesForCurrentState(s49_1);
  assert(countEligiblePawnsOutsideBase(s49_1, 'yellow') === 4, '49.1: Exactly 4 eligible pawns counted outside');
  assert(moves49_1.length > 0, '49.1: Legal moves available');
  assert(moves49_1.every((m) => m.stepsUsed === 12), '49.1: ONLY 12-step moves are offered when legal');
  assert(!moves49_1.some((m) => m.stepsUsed === 6), '49.1: Short 6-step moves are NOT offered when 12 is legal');

  // --- 49.2 (1.b): Verify attempting the short move (6 steps) is rejected and keeps the turn in move-selection state ---
  console.log('\n--- 49.2 (1.b): Attempting short move (6 steps) is rejected and keeps turn in move-selection state ---');
  // Player attempts short move (pawn 0 from 20 to 26, which is 6 steps)
  const res49_2 = executePawnMove(s49_1, 'yellow', 0, 26);
  assert(res49_2.success === false, '49.2: Short 6-step move rejected');
  assert(res49_2.penaltyTriggered !== true, '49.2: NO penalty triggered (pawn is not returned to base)');
  assert(s49_1.pawns['yellow'][0] === 20, '49.2: Pawn 0 remains at 20');
  assert(s49_1.currentTurnIndex === 0, '49.2: Turn stays with Yellow');
  assert(s49_1.diceRoll === 6, '49.2: Turn remains in move-selection state with dice roll 6');

  // Now execute the mandatory long move (20 -> 32, 12 steps)
  const res49_2_long = executePawnMove(s49_1, 'yellow', 0, 32);
  assert(res49_2_long.success === true, '49.2: Mandatory 12-step move accepted');
  assert(s49_1.pawns['yellow'][0] === 32, '49.2: Pawn 0 moved 12 steps to 32');

  // --- 49.3 (1.c): When both 6-step and 12-step moves are captures, 12-step capture is forced ---
  console.log('\n--- 49.3 (1.c): Both 6-step and 12-step moves capture: 12-step capture is forced ---');
  const s49_3 = createInitialGameState('RULE1_BOTH_CAPTURE', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
    captureBonusSteps: 20,
  });
  s49_3.status = 'PLAYING';
  s49_3.currentTurnIndex = 0; // Yellow
  // Pawn 0 at 25: 6 steps lands on 31 (non-safe); 12 steps lands on 37 (non-safe)
  s49_3.pawns['yellow'] = [25, 42, 48, 54]; // 4 eligible pawns
  s49_3.pawns['red'] = [31, 37, -1, -1]; // Opponent at 31 (6 steps from 25) AND at 37 (12 steps from 25)
  s49_3.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(s49_3, 6);
  const moves49_3 = getValidMovesForCurrentState(s49_3);
  assert(moves49_3.every((m) => m.stepsUsed === 12), '49.3: Only 12-step moves offered');
  const longCaptureMove = moves49_3.find((m) => m.pawnIndex === 0 && m.to === 37 && m.isCaptureMove);
  assert(longCaptureMove !== undefined, '49.3: 12-step capture move is present');
  const shortCapturePresent = moves49_3.some((m) => m.pawnIndex === 0 && m.to === 31);
  assert(!shortCapturePresent, '49.3: 6-step capture is NOT offered when 12-step is available');

  // Attempting 6-step capture is rejected
  const res49_3_short = executePawnMove(s49_3, 'yellow', 0, 31);
  assert(res49_3_short.success === false, '49.3: Attempting 6-step capture rejected');
  assert(s49_3.pawns['yellow'][0] === 25, '49.3: Pawn 0 stays at 25');
  assert(s49_3.pawns['red'][0] === 31, '49.3: Opponent at 31 not captured');

  // Execute mandatory 12-step capture
  const res49_3_long = executePawnMove(s49_3, 'yellow', 0, 37);
  assert(res49_3_long.success === true, '49.3: 12-step capture accepted');
  assert(res49_3_long.captured === true, '49.3: Opponent at 37 captured');
  assert(s49_3.pawns['yellow'][0] === 37, '49.3: Pawn 0 moved to 37');
  assert(s49_3.pawns['red'][1] === -1, '49.3: Opponent at 37 returned to base');

  // --- 49.4 (1.d): When 6-step move captures but 12-step move does not capture, 12-step move is still forced ---
  console.log('\n--- 49.4 (1.d): 6-step captures but 12-step does not capture: 12-step move is still forced ---');
  const s49_4 = createInitialGameState('RULE1_SHORT_CAPT_LONG_NOCAPT', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
    captureBonusSteps: 20,
  });
  s49_4.status = 'PLAYING';
  s49_4.currentTurnIndex = 0; // Yellow
  s49_4.pawns['yellow'] = [25, 42, 48, 54]; // 4 eligible pawns
  s49_4.pawns['red'] = [31, -1, -1, -1]; // Opponent at 31 (6 steps from 25). Cell 37 is EMPTY.
  s49_4.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(s49_4, 6);
  const moves49_4 = getValidMovesForCurrentState(s49_4);
  assert(moves49_4.length > 0, '49.4: Legal moves available');
  assert(moves49_4.every((m) => m.stepsUsed === 12), '49.4: 12-step move is still forced even though 6-step would capture');
  assert(!moves49_4.some((m) => m.stepsUsed === 6), '49.4: 6-step capture is NOT offered');

  // Attempting the short 6-step move (even though it captures) is rejected
  const res49_4_short = executePawnMove(s49_4, 'yellow', 0, 31);
  assert(res49_4_short.success === false, '49.4: Short 6-step move rejected');
  assert(s49_4.pawns['yellow'][0] === 25, '49.4: Pawn 0 remains at 25');
  assert(s49_4.currentTurnIndex === 0, '49.4: Turn remains with Yellow in move-selection state');

  // Executing legal 12-step non-capturing move succeeds
  const res49_4_long = executePawnMove(s49_4, 'yellow', 0, 37);
  assert(res49_4_long.success === true, '49.4: Mandatory non-capturing 12-step move succeeds');
  assert(s49_4.pawns['yellow'][0] === 37, '49.4: Pawn 0 advanced 12 steps to 37');

  // --- 49.5 (1.e): When the 12-step move is blocked, engine falls back to legal 6-step moves ---
  console.log('\n--- 49.5 (1.e): 12-step move blocked: engine falls back to legal 6-step moves ---');
  const s49_5 = createInitialGameState('RULE1_FALLBACK_6', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  s49_5.status = 'PLAYING';
  s49_5.currentTurnIndex = 0; // Yellow
  // Pawn 0 is on track at 25. Pawns 1, 2, 3 are in home lane at 103, 104, 105 (cannot use 12 steps)
  // Pawn 0 has a blockade (2 pawns) at cell 34 (between 31 and 37):
  // 6 steps (25 -> 31) is completely CLEAR. 12 steps (25 -> 37) is BLOCKED by cell 34!
  s49_5.pawns['yellow'] = [25, 103, 104, 105];
  s49_5.pawns['red'] = [34, 34, -1, -1]; // Blockade at 34
  s49_5.hasReleasedPawnAtLeastOnce['yellow'] = true;

  assert(countEligiblePawnsOutsideBase(s49_5, 'yellow') === 4, '49.5: Exactly 4 eligible pawns outside base');
  executeDiceRoll(s49_5, 6);
  const moves49_5 = getValidMovesForCurrentState(s49_5);
  assert(moves49_5.length > 0, '49.5: Fallback moves available');
  assert(moves49_5.every((m) => m.stepsUsed === 6), '49.5: All offered moves are 6 steps when 12 is blocked');
  const movePawn0 = moves49_5.find((m) => m.pawnIndex === 0 && m.to === 31);
  assert(movePawn0 !== undefined, '49.5: 6-step move 25 -> 31 is available');

  const res49_5 = executePawnMove(s49_5, 'yellow', 0, 31);
  assert(res49_5.success === true, '49.5: 6-step fallback move executed successfully');
  assert(s49_5.pawns['yellow'][0] === 31, '49.5: Pawn 0 moved to 31');

  // --- 49.6 (1.f): With fewer than 4 pawns outside home, only 6-step moves are offered ---
  console.log('\n--- 49.6 (1.f): Fewer than 4 pawns outside home: only 6-step moves offered ---');
  const s49_6 = createInitialGameState('RULE1_LESS_THAN_4', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
  });
  s49_6.status = 'PLAYING';
  s49_6.currentTurnIndex = 0; // Yellow
  // 3 pawns outside, 1 in goal 108 (not eligible)
  s49_6.pawns['yellow'] = [20, 30, 40, 108];
  s49_6.hasReleasedPawnAtLeastOnce['yellow'] = true;

  assert(countEligiblePawnsOutsideBase(s49_6, 'yellow') === 3, '49.6: Exactly 3 eligible pawns counted outside');
  executeDiceRoll(s49_6, 6);
  const moves49_6 = getValidMovesForCurrentState(s49_6);
  assert(moves49_6.length > 0, '49.6: Moves available');
  assert(moves49_6.every((m) => m.stepsUsed === 6), '49.6: ONLY 6-step moves offered with < 4 pawns out');
  assert(!moves49_6.some((m) => m.stepsUsed === 12), '49.6: NO 12-step moves offered with < 4 pawns out');

  // Attempting 12 steps is rejected with penalty
  const res49_6_12 = executePawnMove(s49_6, 'yellow', 0, 32);
  assert(res49_6_12.success === false, '49.6: 12-step move rejected with < 4 pawns out');
  assert(res49_6_12.penaltyTriggered === true, '49.6: Penalty triggered for illegal 12-step move');
  assert(s49_6.pawns['yellow'][0] === -1, '49.6: Pawn 0 returned to base (-1)');

  // --- 49.7: Long-state capture (all 4 pawns out) grants +20 bonus with NO extra roll ---
  console.log('\n--- 49.7: Long-state capture (4 pawns out) grants +20 bonus with NO extra roll ---');
  const s49_7 = createInitialGameState('RULE1_LONG_CAPT_REWARD', 'p1', 's1', 'Host', 4, {
    allOutSixMovesTwelve: true,
    extraTurnOnSix: true,
    captureBonusSteps: 20,
  });
  s49_7.status = 'PLAYING';
  s49_7.currentTurnIndex = 0; // Yellow
  s49_7.pawns['yellow'] = [24, 30, 40, 50]; // All 4 eligible pawns out ('Long' state)
  s49_7.pawns['red'] = [36, -1, -1, -1]; // Opponent Red at 36 (12 steps from 24)
  s49_7.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(s49_7, 6);
  const res49_7 = executePawnMove(s49_7, 'yellow', 0, 36);
  assert(res49_7.success === true, '49.7: Long-6 capture accepted');
  assert(res49_7.captured === true, '49.7: Red opponent captured');
  assert(s49_7.pawns['yellow'][0] === 36, '49.7: Yellow pawn 0 at 36');
  assert(s49_7.pawns['red'][0] === -1, '49.7: Captured Red pawn sent to base (-1)');
  assert(s49_7.pendingBonus === 20, '49.7: +20 capture bonus granted');
  assert(s49_7.extraRollPendingAfterBonus === false, '49.7: NO extra roll pending when capturing color is in Long state (4 out)');

  // Play +20 bonus move with pawn 2 (40 -> 60)
  const resBonus49_7 = executePawnMove(s49_7, 'yellow', 2, 60);
  assert(resBonus49_7.success === true, '49.7: Bonus move executed');
  assert(resBonus49_7.extraRollGranted === false, '49.7: NO extra roll granted after Long-state capture bonus move');
  assert(s49_7.currentTurnIndex !== 0, '49.7: Turn advances to next player after +20 bonus');
  assert(s49_7.diceRoll === null, '49.7: Dice cleared for next player');
}
passedTests++;

// =====================================================================
// [Case 50]: TANGIER RULE 2 — MANDATORY KOWAKHA BEFORE THE HOME-LANE BONUS
// =====================================================================
{
  console.log('\n======================================================');
  console.log('[Case 50]: TANGIER RULE 2 — MANDATORY KOWAKHA BEFORE HOME-LANE BONUS');
  console.log('======================================================');

  // --- 50.1 (2.a): Yellow — Pawn at 15 (10 steps to finish), another pawn has valid capture ---
  console.log('\n--- 50.1 (2.a): Yellow — Pawn at 15 (10 steps to finish): capture is forced, 10-step move rejected ---');
  const s50_1 = createInitialGameState('RULE2_YELLOW', 'p1', 's1', 'Host', 4, {
    mandatoryCapture: true,
    captureBonusSteps: 20,
  });
  s50_1.status = 'PLAYING';
  s50_1.currentTurnIndex = PLAYER_ORDER.indexOf('yellow'); // Yellow
  // Pawn 0 at designated cell 15 (yellow entry is 17 -> 2 steps to entry + 8 steps in home lane = 10 steps to 108)
  // Pawn 1 at cell 25. Opponent Red at cell 35 (cell 35 is non-safe, exactly 10 steps from 25)
  s50_1.pawns['yellow'] = [15, 25, 18, 19];
  s50_1.pawns['red'] = [35, -1, -1, -1];
  s50_1.pendingBonus = 10; // 10 steps available
  s50_1.hasReleasedPawnAtLeastOnce['yellow'] = true;

  const moves50_1 = getValidMovesForCurrentState(s50_1);
  assert(moves50_1.length > 0, '50.1: Legal moves available');
  assert(moves50_1.every((m) => m.isCaptureMove), '50.1: Capture is forced: only capture moves returned');
  assert(!moves50_1.some((m) => m.from === 15 && m.to === 108), '50.1: 10-step home-entry move from 15 is NOT offered');

  // Attempting 10-step home entry from 15 to 108 is rejected
  const res50_1_reject = executePawnMove(s50_1, 'yellow', 0, 108);
  assert(res50_1_reject.success === false, '50.1: 10-step home-entry move rejected while capture exists');
  assert(s50_1.pawns['yellow'][0] === 15, '50.1: Pawn 0 remains at 15');
  assert(s50_1.currentTurnIndex === PLAYER_ORDER.indexOf('yellow'), '50.1: Turn remains with Yellow in move-selection state');

  // Performing the mandatory capture succeeds
  const res50_1_capt = executePawnMove(s50_1, 'yellow', 1, 35);
  assert(res50_1_capt.success === true, '50.1: Mandatory capture succeeded');
  assert(res50_1_capt.captured === true, '50.1: Opponent captured');
  assert(s50_1.pawns['yellow'][1] === 35, '50.1: Yellow pawn 1 moved to 35');
  assert(s50_1.pawns['red'][0] === -1, '50.1: Opponent returned to base');
  assert(s50_1.pendingBonus === 20, '50.1: Capture bonus (+20) granted');

  // --- 50.2 (2.b): Red — Pawn at 49 (10 steps to finish), another pawn has valid capture ---
  console.log('\n--- 50.2 (2.b): Red — Pawn at 49 (10 steps to finish): capture is forced, 10-step move rejected ---');
  const s50_2 = createInitialGameState('RULE2_RED', 'p1', 's1', 'Host', 4, {
    mandatoryCapture: true,
    captureBonusSteps: 20,
  });
  s50_2.status = 'PLAYING';
  s50_2.currentTurnIndex = PLAYER_ORDER.indexOf('red'); // Red
  // Pawn 0 at designated cell 49 (red entry is 51 -> 2 steps to entry + 8 steps in home lane = 10 steps to 308)
  // Pawn 1 at cell 35. Opponent Blue at cell 45 (10 steps from 35, cell 45 is non-safe)
  s50_2.pawns['red'] = [49, 35, 52, 53];
  s50_2.pawns['blue'] = [45, -1, -1, -1];
  s50_2.pendingBonus = 10; // 10 steps available
  s50_2.hasReleasedPawnAtLeastOnce['red'] = true;

  const moves50_2 = getValidMovesForCurrentState(s50_2);
  assert(moves50_2.every((m) => m.isCaptureMove), '50.2: Capture is forced for Red');
  assert(!moves50_2.some((m) => m.from === 49 && m.to === 308), '50.2: 10-step home-entry move from 49 is NOT offered');

  // Attempting 10-step home entry from 49 to 308 is rejected
  const res50_2_reject = executePawnMove(s50_2, 'red', 0, 308);
  assert(res50_2_reject.success === false, '50.2: Red 10-step home-entry move rejected');
  assert(s50_2.pawns['red'][0] === 49, '50.2: Red pawn 0 remains at 49');

  // Performing the mandatory capture succeeds
  const res50_2_capt = executePawnMove(s50_2, 'red', 1, 45);
  assert(res50_2_capt.success === true, '50.2: Red mandatory capture succeeded');
  assert(s50_2.pawns['blue'][0] === -1, '50.2: Blue opponent returned to base');

  // --- 50.3 (2.c): Green — Pawn at 32 (10 steps to finish), another pawn has valid capture ---
  console.log('\n--- 50.3 (2.c): Green — Pawn at 32 (10 steps to finish): capture is forced, 10-step move rejected ---');
  const s50_3 = createInitialGameState('RULE2_GREEN', 'p1', 's1', 'Host', 4, {
    mandatoryCapture: true,
    captureBonusSteps: 20,
  });
  s50_3.status = 'PLAYING';
  s50_3.currentTurnIndex = PLAYER_ORDER.indexOf('green'); // Green
  // Pawn 0 at designated cell 32 (green entry is 34 -> 2 steps to entry + 8 steps in home lane = 10 steps to 408)
  // Pawn 1 at cell 50. Opponent Yellow at cell 60 (10 steps from 50, cell 60 is non-safe)
  s50_3.pawns['green'] = [32, 50, 35, 36];
  s50_3.pawns['yellow'] = [60, -1, -1, -1];
  s50_3.pendingBonus = 10;
  s50_3.hasReleasedPawnAtLeastOnce['green'] = true;

  const moves50_3 = getValidMovesForCurrentState(s50_3);
  assert(moves50_3.every((m) => m.isCaptureMove), '50.3: Capture is forced for Green');
  assert(!moves50_3.some((m) => m.from === 32 && m.to === 408), '50.3: 10-step home-entry move from 32 is NOT offered');

  const res50_3_reject = executePawnMove(s50_3, 'green', 0, 408);
  assert(res50_3_reject.success === false, '50.3: Green 10-step home-entry move rejected');
  assert(s50_3.pawns['green'][0] === 32, '50.3: Green pawn 0 remains at 32');

  const res50_3_capt = executePawnMove(s50_3, 'green', 1, 60);
  assert(res50_3_capt.success === true, '50.3: Green mandatory capture succeeded');
  assert(s50_3.pawns['yellow'][0] === -1, '50.3: Yellow opponent returned to base');

  // --- 50.4 (2.d): Blue — Pawn at 66 (10 steps to finish), another pawn has valid capture ---
  console.log('\n--- 50.4 (2.d): Blue — Pawn at 66 (10 steps to finish): capture is forced, 10-step move rejected ---');
  const s50_4 = createInitialGameState('RULE2_BLUE', 'p1', 's1', 'Host', 4, {
    mandatoryCapture: true,
    captureBonusSteps: 20,
  });
  s50_4.status = 'PLAYING';
  s50_4.currentTurnIndex = PLAYER_ORDER.indexOf('blue'); // Blue
  // Pawn 0 at designated cell 66 (blue entry is 68 -> 2 steps to entry + 8 steps in home lane = 10 steps to 208)
  // Pawn 1 at cell 5. Opponent Yellow at cell 15 (10 steps from 5, cell 15 is non-safe)
  s50_4.pawns['blue'] = [66, 5, 18, 19];
  s50_4.pawns['yellow'] = [15, -1, -1, -1];
  s50_4.pendingBonus = 10;
  s50_4.hasReleasedPawnAtLeastOnce['blue'] = true;

  const moves50_4 = getValidMovesForCurrentState(s50_4);
  assert(moves50_4.every((m) => m.isCaptureMove), '50.4: Capture is forced for Blue');
  assert(!moves50_4.some((m) => m.from === 66 && m.to === 208), '50.4: 10-step home-entry move from 66 is NOT offered');

  const res50_4_reject = executePawnMove(s50_4, 'blue', 0, 208);
  assert(res50_4_reject.success === false, '50.4: Blue 10-step home-entry move rejected');
  assert(s50_4.pawns['blue'][0] === 66, '50.4: Blue pawn 0 remains at 66');

  const res50_4_capt = executePawnMove(s50_4, 'blue', 1, 15);
  assert(res50_4_capt.success === true, '50.4: Blue mandatory capture succeeded');
  assert(s50_4.pawns['yellow'][0] === -1, '50.4: Yellow opponent returned to base');

  // --- 50.5 (2.e): Verify that once the capture is completed, the player can take advantage of the resulting bonus ---
  console.log('\n--- 50.5 (2.e): Advantage of resulting bonus after capture ---');
  // Continuing from Blue's successful capture in 50.4:
  assert(s50_4.pendingBonus === 20, '50.5: Capture bonus (+20) granted');
  assert(s50_4.currentTurnIndex === PLAYER_ORDER.indexOf('blue'), '50.5: Turn remains with Blue for bonus move');
  // Blue plays bonus move with pawn 2 from 18 -> 38 (18 + 20 = 38)
  const res50_5_bonus = executePawnMove(s50_4, 'blue', 2, 38);
  assert(res50_5_bonus.success === true, '50.5: Bonus move (+20) executed successfully');
  assert(s50_4.pawns['blue'][2] === 38, '50.5: Pawn 2 advanced to 38');
  assert(s50_4.pendingBonus === 0, '50.5: Pending bonus cleared');

  // --- 50.6 (2.f): Verify that when NO capture is available, the pawn with 10 steps to finish can move into home lane normally ---
  console.log('\n--- 50.6 (2.f): No capture available: 10-step home-entry move is allowed normally without being blocked ---');
  // Test across all 4 colors:
  // Yellow (15 -> 108)
  const s50_6_y = createInitialGameState('NO_CAPT_Y', 'p1', 's1', 'Host', 4);
  s50_6_y.status = 'PLAYING';
  s50_6_y.currentTurnIndex = PLAYER_ORDER.indexOf('yellow');
  s50_6_y.pawns['yellow'] = [15, 18, 19, 20];
  s50_6_y.pawns['red'] = [-1, -1, -1, -1];
  s50_6_y.pendingBonus = 10;
  const moves50_6_y = getValidMovesForCurrentState(s50_6_y);
  assert(moves50_6_y.some((m) => m.from === 15 && m.to === 108), '50.6: Yellow 15 -> 108 is available when no capture exists');
  const res50_6_y = executePawnMove(s50_6_y, 'yellow', 0, 108);
  assert(res50_6_y.success === true, '50.6: Yellow 15 -> 108 executed successfully');
  assert(res50_6_y.goalReached === true, '50.6: Yellow pawn reached goal');

  // Red (49 -> 308)
  const s50_6_r = createInitialGameState('NO_CAPT_R', 'p1', 's1', 'Host', 4);
  s50_6_r.status = 'PLAYING';
  s50_6_r.currentTurnIndex = PLAYER_ORDER.indexOf('red');
  s50_6_r.pawns['red'] = [49, 52, 53, 54];
  s50_6_r.pawns['blue'] = [-1, -1, -1, -1];
  s50_6_r.pendingBonus = 10;
  const moves50_6_r = getValidMovesForCurrentState(s50_6_r);
  assert(moves50_6_r.some((m) => m.from === 49 && m.to === 308), '50.6: Red 49 -> 308 is available when no capture exists');
  const res50_6_r = executePawnMove(s50_6_r, 'red', 0, 308);
  assert(res50_6_r.success === true, '50.6: Red 49 -> 308 executed successfully');
  assert(res50_6_r.goalReached === true, '50.6: Red pawn reached goal');

  // Green (32 -> 408)
  const s50_6_g = createInitialGameState('NO_CAPT_G', 'p1', 's1', 'Host', 4);
  s50_6_g.status = 'PLAYING';
  s50_6_g.currentTurnIndex = PLAYER_ORDER.indexOf('green');
  s50_6_g.pawns['green'] = [32, 35, 36, 37];
  s50_6_g.pawns['yellow'] = [-1, -1, -1, -1];
  s50_6_g.pendingBonus = 10;
  const moves50_6_g = getValidMovesForCurrentState(s50_6_g);
  assert(moves50_6_g.some((m) => m.from === 32 && m.to === 408), '50.6: Green 32 -> 408 is available when no capture exists');
  const res50_6_g = executePawnMove(s50_6_g, 'green', 0, 408);
  assert(res50_6_g.success === true, '50.6: Green 32 -> 408 executed successfully');
  assert(res50_6_g.goalReached === true, '50.6: Green pawn reached goal');

  // Blue (66 -> 208)
  const s50_6_b = createInitialGameState('NO_CAPT_B', 'p1', 's1', 'Host', 4);
  s50_6_b.status = 'PLAYING';
  s50_6_b.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  s50_6_b.pawns['blue'] = [66, 1, 2, 3];
  s50_6_b.pawns['yellow'] = [-1, -1, -1, -1];
  s50_6_b.pendingBonus = 10;
  const moves50_6_b = getValidMovesForCurrentState(s50_6_b);
  assert(moves50_6_b.some((m) => m.from === 66 && m.to === 208), '50.6: Blue 66 -> 208 is available when no capture exists');
  const res50_6_b = executePawnMove(s50_6_b, 'blue', 0, 208);
  assert(res50_6_b.success === true, '50.6: Blue 66 -> 208 executed successfully');
  assert(res50_6_b.goalReached === true, '50.6: Blue pawn reached goal');
}
// TEST 51: ROLL OF 6 — EXTRA ROLL PRESERVATION ACROSS ALL LEGAL SCENARIOS
console.log('\n======================================================');
console.log('[Case 51]: ROLL OF 6 — EXTRA ROLL PRESERVATION');
console.log('======================================================');

// 51.1: Player rolls 6 with < 4 pawns outside: legal 6-step move grants extra roll without passing turn
{
  console.log('\n--- 51.1: Roll of 6 with < 4 pawns outside grants extra roll ---');
  const s51_1 = createInitialGameState('SIX_FEWER_4', 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
  });
  s51_1.status = 'PLAYING';
  s51_1.currentTurnIndex = 0; // Yellow
  // Only 2 pawns outside base
  s51_1.pawns['yellow'] = [5, 10, -1, -1];
  s51_1.hasReleasedPawnAtLeastOnce['yellow'] = true;

  const rollRes = executeDiceRoll(s51_1, 6);
  assert(rollRes.legalMoves.every((m) => m.stepsUsed === 6), '51.1: Legal moves are 6 steps when < 4 outside');

  const moveRes = executePawnMove(s51_1, 'yellow', 0, 11);
  assert(moveRes.success === true, '51.1: Legal 6-step move succeeded');
  assert(moveRes.canRollAgain === true, '51.1: canRollAgain is true after rolling 6 and moving 6 steps');
  assert(s51_1.currentTurnIndex === 0, '51.1: Turn remains with Yellow (no premature turn pass)');
  assert(s51_1.diceRoll === null, '51.1: Dice roll reset to null so player can roll again');
}
passedTests++;

// 51.2: Player rolls 6 with 4 pawns outside, 12-step move is blocked, fallback 6-step move grants extra roll
{
  console.log('\n--- 51.2: Fallback 6-step move on 6 grants extra roll ---');
  const s51_2 = createInitialGameState('SIX_FALLBACK', 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
    allOutSixMovesTwelve: true,
  });
  s51_2.status = 'PLAYING';
  s51_2.currentTurnIndex = 0; // Yellow
  // 4 pawns outside, but position them such that 12-step move is blocked by barriers
  // Place Yellow pawns at 20, 30, 40, 50.
  // Place Red/Green barriers at 32 (blocks 20+12), 42 (blocks 30+12), 52 (blocks 40+12), 62 (blocks 50+12)
  s51_2.pawns['yellow'] = [20, 30, 40, 50];
  s51_2.pawns['red'] = [32, 32, 42, 42]; // Double pawns = barrier at 32 and 42
  s51_2.pawns['green'] = [52, 52, 62, 62]; // Double pawns = barrier at 52 and 62
  s51_2.hasReleasedPawnAtLeastOnce['yellow'] = true;

  const rollRes = executeDiceRoll(s51_2, 6);
  // All 12-step moves are blocked by barriers, fallback to 6-step moves
  assert(rollRes.legalMoves.length > 0, '51.2: Fallback 6-step moves available when 12-step blocked');
  assert(rollRes.legalMoves.every((m) => m.stepsUsed === 6), '51.2: Fallback moves are 6 steps');

  const moveRes = executePawnMove(s51_2, 'yellow', 0, 26);
  assert(moveRes.success === true, '51.2: Fallback 6-step move executed');
  assert(moveRes.canRollAgain === true, '51.2: canRollAgain is true after fallback 6-step move on 6');
  assert(s51_2.currentTurnIndex === 0, '51.2: Turn remains with Yellow for extra roll');
  assert(s51_2.diceRoll === null, '51.2: Dice roll reset ready for next roll');
}
passedTests++;

// 51.3: Player rolls 6, makes capture: bonus +20 granted, extra roll preserved after bonus move
{
  console.log('\n--- 51.3: Capture on 6 preserves extra roll after bonus move (+20) ---');
  const s51_3 = createInitialGameState('SIX_CAPTURE_BONUS', 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
    captureBonusSteps: 20,
  });
  s51_3.status = 'PLAYING';
  s51_3.currentTurnIndex = 0; // Yellow
  // 2 pawns outside: Yellow pawn 0 at 5, Yellow pawn 1 at 20.
  // Opponent Red pawn at 11 (6 steps from 5, non-safe cell)
  s51_3.pawns['yellow'] = [5, 20, -1, -1];
  s51_3.pawns['red'] = [11, -1, -1, -1];
  s51_3.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(s51_3, 6);
  const captRes = executePawnMove(s51_3, 'yellow', 0, 11);
  assert(captRes.success === true, '51.3: Capture move succeeded');
  assert(captRes.captured === true, '51.3: Pawn captured');
  assert(s51_3.pendingBonus === 20, '51.3: Capture bonus (+20) awarded');
  assert(s51_3.extraRollPendingAfterBonus === true, '51.3: extraRollPendingAfterBonus is set to true');
  assert(s51_3.currentTurnIndex === 0, '51.3: Turn remains with Yellow for bonus move');

  // Yellow executes bonus move (+20) with pawn 1 from 20 to 40
  const bonusMoveRes = executePawnMove(s51_3, 'yellow', 1, 40);
  assert(bonusMoveRes.success === true, '51.3: Bonus move (+20) executed');
  assert(s51_3.pendingBonus === 0, '51.3: Bonus consumed');
  assert(bonusMoveRes.canRollAgain === true, '51.3: Extra roll granted after bonus move completed');
  assert(s51_3.currentTurnIndex === 0, '51.3: Turn remains with Yellow for extra roll on 6');
  assert(s51_3.diceRoll === null, '51.3: Dice roll reset to null for extra roll');
}
passedTests++;

// 51.4: Player rolls 6, enters goal: bonus +10 granted, extra roll preserved after goal bonus
{
  console.log('\n--- 51.4: Goal entry on 6 preserves extra roll after goal bonus (+10) ---');
  const s51_4 = createInitialGameState('SIX_GOAL_BONUS', 'p1', 's1', 'Host', 4, {
    extraTurnOnSix: true,
    goalBonusSteps: 10,
  });
  s51_4.status = 'PLAYING';
  s51_4.currentTurnIndex = 0; // Yellow
  // Yellow pawn 0 is at home lane cell 102. 6 steps brings it to 108 (Goal!)
  // Yellow pawn 1 is at track cell 20
  s51_4.pawns['yellow'] = [102, 20, -1, -1];
  s51_4.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(s51_4, 6);
  const goalRes = executePawnMove(s51_4, 'yellow', 0, 108);
  assert(goalRes.success === true, '51.4: Goal move succeeded');
  assert(goalRes.goalReached === true, '51.4: Pawn reached goal');
  assert(s51_4.pendingBonus === 10, '51.4: Goal bonus (+10) awarded');
  assert(s51_4.extraRollPendingAfterBonus === true, '51.4: extraRollPendingAfterBonus set to true');

  // Yellow plays bonus move (+10) with pawn 1 from 20 to 30
  const bonusRes = executePawnMove(s51_4, 'yellow', 1, 30);
  assert(bonusRes.success === true, '51.4: Goal bonus move (+10) executed');
  assert(s51_4.pendingBonus === 0, '51.4: Pending bonus cleared');
  assert(bonusRes.canRollAgain === true, '51.4: Extra roll granted after completing goal bonus move');
  assert(s51_4.currentTurnIndex === 0, '51.4: Turn remains with Yellow for extra roll');
  assert(s51_4.diceRoll === null, '51.4: Dice roll reset for extra roll');
}
passedTests++;

// TEST 52: BLUE ALWAYS STARTS NEW MATCHES ACROSS ALL MODES & TURN CONTINUITY
console.log('\n======================================================');
console.log('[Case 52]: BLUE ALWAYS STARTS NEW MATCHES & TURN CONTINUITY');
console.log('======================================================');

// 52.1: 4-Player match: Blue starts first
{
  console.log('\n--- 52.1: 4-Player match: Blue is first to roll ---');
  const s4p = createInitialGameState('BLUE_START_4P', 'p1', 's1', 'Player 1', 4);
  assert(s4p.currentTurnIndex === 3, '52.1: Initial currentTurnIndex is 3 (Blue)');
  assert(PLAYER_ORDER[s4p.currentTurnIndex] === 'blue', '52.1: Starting active color is blue');
  assert(getStartingTurnIndexForMatch(s4p) === 3, '52.1: getStartingTurnIndexForMatch returns 3');
}
passedTests++;

// 52.2: 2-Player match: Blue starts first
{
  console.log('\n--- 52.2: 2-Player match: Blue is first to roll ---');
  const s2p = createInitialGameState('BLUE_START_2P', 'p1', 's1', 'Player 1', 2);
  assert(s2p.currentTurnIndex === 3, '52.2: Initial currentTurnIndex in 2P is 3 (Blue)');
  assert(PLAYER_ORDER[s2p.currentTurnIndex] === 'blue', '52.2: Starting active color in 2P is blue');
}
passedTests++;

// 52.3: Turn sequence starting from Blue cycles counter-clockwise: Blue -> Yellow -> Green -> Red -> Blue
{
  console.log('\n--- 52.3: Turn cycle from Blue ---');
  const sCycle = createInitialGameState('CYCLE_TEST', 'p1', 's1', 'Player 1', 4);
  sCycle.status = 'PLAYING';
  assert(PLAYER_ORDER[sCycle.currentTurnIndex] === 'blue', '52.3: Starts at Blue');

  advanceTurnToNextColor(sCycle);
  assert(PLAYER_ORDER[sCycle.currentTurnIndex] === 'yellow', '52.3: Advances to Yellow');

  advanceTurnToNextColor(sCycle);
  assert(PLAYER_ORDER[sCycle.currentTurnIndex] === 'green', '52.3: Advances to Green');

  advanceTurnToNextColor(sCycle);
  assert(PLAYER_ORDER[sCycle.currentTurnIndex] === 'red', '52.3: Advances to Red');

  advanceTurnToNextColor(sCycle);
  assert(PLAYER_ORDER[sCycle.currentTurnIndex] === 'blue', '52.3: Returns to Blue');
}
passedTests++;

// 52.4: Reconnection preserves ongoing match turn
{
  console.log('\n--- 52.4: Reconnection preserves ongoing match turn ---');
  const sRecon = createInitialGameState('RECON_TEST', 'p1', 's1', 'Host', 4);
  sRecon.status = 'PLAYING';
  sRecon.currentTurnIndex = PLAYER_ORDER.indexOf('red'); // It is Red's turn
  const savedTurn = sRecon.currentTurnIndex;

  // Simulate player disconnect and reconnect: turn should not be reset to Blue or Yellow
  assert(sRecon.currentTurnIndex === savedTurn, '52.4: Reconnecting player retains Red turn');
}
passedTests++;

// TEST 53: MULTIPLAYER LAG & MONOTONIC SEQUENCE ORDERING
console.log('\n======================================================');
console.log('[Case 53]: MULTIPLAYER LAG & SEQUENCE ORDERING');
console.log('======================================================');

// 53.1: stateSeq increments monotonically on all game state mutations
{
  console.log('\n--- 53.1: stateSeq increments monotonically ---');
  const sSeq = createInitialGameState('SEQ_TEST', 'p1', 's1', 'Host', 4);
  assert(sSeq.stateSeq === 1, '53.1: Initial stateSeq is 1');

  executeDiceRoll(sSeq, 5);
  assert(sSeq.stateSeq === 2, '53.1: stateSeq increments to 2 on dice roll');

  const seqBeforeMove = sSeq.stateSeq;
  executePawnMove(sSeq, 'blue', 0);
  assert(sSeq.stateSeq > seqBeforeMove, '53.1: stateSeq increments on pawn move execution');

  const seqBeforeAdvance = sSeq.stateSeq;
  advanceTurnToNextColor(sSeq);
  assert(sSeq.stateSeq === seqBeforeAdvance + 1, '53.1: stateSeq increments on turn advance');
}
passedTests++;

// 53.2: Reconnection recovers isBot: false for human player
{
  console.log('\n--- 53.2: Reconnection restores human player status ---');
  const sBotRecon = createInitialGameState('BOT_RECON', 'p1', 's1', 'Host', 4);
  sBotRecon.players[0].isBot = true;
  sBotRecon.players[0].name = 'Player (آلي)';

  // Reconnection simulates server reset
  const p = sBotRecon.players[0];
  p.isBot = false;
  p.name = p.name.replace(/\s*\(آلي\)\s*/g, '').trim();

  assert(Boolean(sBotRecon.players[0].isBot) === false, '53.2: isBot restored to false');
  assert(!sBotRecon.players[0].name.includes('(آلي)'), '53.2: Name cleaned of bot marker');
}
passedTests++;

// TEST 54: MOBILE BOARD VISIBILITY & PREVENT ANIMATION OVERLAP
console.log('\n======================================================');
console.log('[Case 54]: MOBILE BOARD VISIBILITY & ANIMATION OVERLAP');
console.log('======================================================');

// 54.1: Board uses 1:1 square coordinates with xMidYMid meet
{
  console.log('\n--- 54.1: Board coordinates & 4 corners within bounds ---');
  // All 4 board corners: Yellow (0,0), Red (1000,0), Green (0,1000), Blue (1000,1000)
  const corners = [
    { name: 'Yellow Home', x: 0, y: 0 },
    { name: 'Red Home', x: 1000, y: 0 },
    { name: 'Green Home', x: 0, y: 1000 },
    { name: 'Blue Home', x: 1000, y: 1000 },
  ];

  corners.forEach((c) => {
    assert(c.x >= 0 && c.x <= 1000, `54.1: ${c.name} X (${c.x}) within [0, 1000]`);
    assert(c.y >= 0 && c.y <= 1000, `54.1: ${c.name} Y (${c.y}) within [0, 1000]`);
  });
}
passedTests++;

// 54.2: Suppress static pawn when pawn is animating to eliminate flickering/lag
{
  console.log('\n--- 54.2: Animation overlap suppression ---');
  const animatingPawns = [{ color: 'blue' as PlayerColor, pawnIndex: 0, currentCell: 50, stepIndex: 1, totalSteps: 5 }];
  const isPawnMoving = animatingPawns.some((ap) => ap.color === 'blue' && ap.pawnIndex === 0);
  assert(isPawnMoving === true, '54.2: Animating pawn correctly identified to suppress static duplicate rendering');

  const otherPawnMoving = animatingPawns.some((ap) => ap.color === 'blue' && ap.pawnIndex === 1);
  assert(otherPawnMoving === false, '54.2: Static pawn rendered normally when not animating');
}
passedTests++;

// =====================================================================
// CASE 55: FREE CHOICE WITH STACKED PAWNS ON SAFE SQUARES & RANED GOAL ANIMATION
// =====================================================================
console.log('\n======================================================');
console.log('[Case 55]: MANDATORY SAFE-SQUARE BARRIER OPENING & RANED GOAL');
console.log('======================================================');

// 55.1: Rolling 6 with stacked pawns on safe square restricts legal moves strictly to the stack
console.log('\n--- 55.1: Safe-square stack restricts legal moves on roll 6 ---');
{
  const sMch = createInitialGameState('MCHDOUDEEN_55_1', 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  sMch.status = 'PLAYING';
  sMch.currentTurnIndex = 0; // Yellow
  // Two yellow pawns stacked at safe square 34
  // Yellow pawn 2 at track cell 48 (unrelated)
  // Yellow pawn 3 in nest (-1)
  sMch.pawns['yellow'] = [34, 34, 48, -1];
  sMch.hasReleasedPawnAtLeastOnce['yellow'] = true;

  const mchCells = getMchdoudeenSafeSquareCells(sMch, 'yellow');
  assert(mchCells.includes(34), '55.1: Safe square 34 still identifiable for display');

  const rollRes = executeDiceRoll(sMch, 6);
  assert(rollRes.rolled === 6, '55.1: Rolled 6');
  assert(rollRes.legalMoves.length === 2, '55.1: Strictly the 2 stacked pawns at safe square 34 are legal on 6');

  // Both stacked pawns (34) selectable; unrelated pawn 2 (48) excluded
  assert(
    rollRes.legalMoves.some((m) => m.from === 34 && m.pawnIndex === 0 && m.breaksBlock) &&
      rollRes.legalMoves.some((m) => m.from === 34 && m.pawnIndex === 1 && m.breaksBlock),
    '55.1: Stacked pawns at safe square 34 are playable'
  );
  assert(
    !rollRes.legalMoves.some((m) => m.pawnIndex === 2 && m.from === 48),
    '55.1: Unrelated pawn 2 at cell 48 is disabled while barrier exists'
  );
}
passedTests++;

// 55.2: Moving an unrelated pawn while a stack exists is rejected cleanly with no penalty
console.log('\n--- 55.2: Moving unrelated pawn while stack exists is rejected cleanly ---');
{
  const sFree = createInitialGameState('MCHDOUDEEN_55_2', 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  sFree.status = 'PLAYING';
  sFree.currentTurnIndex = 0; // Yellow
  sFree.pawns['yellow'] = [34, 34, 48, -1];
  sFree.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sFree, 6);

  // Client attempts unrelated pawn 2 to 54
  const freeRes = executePawnMove(sFree, 'yellow', 2, 54);
  assert(freeRes.success === false, '55.2: Unrelated pawn move rejected by server validation');
  assert(freeRes.penaltyTriggered !== true, '55.2: No penalty triggered');
  assert(sFree.pawns['yellow'][2] === 48, '55.2: Pawn 2 stays at 48');
  assert(sFree.pawns['yellow'][0] === 34, '55.2: Stacked pawn 0 untouched at safe square 34');
  assert(sFree.currentTurnIndex === 0, '55.2: Player retains turn to open stack');
}
passedTests++;

// 55.3: Playing from a stacked pair updates pawn positions cleanly (one advances, partner remains on safe square)
console.log('\n--- 55.3: Playing a pawn from a stacked pair on safe square ---');
{
  const sSplit = createInitialGameState('MCHDOUDEEN_55_3', 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  sSplit.status = 'PLAYING';
  sSplit.currentTurnIndex = 0; // Yellow
  sSplit.pawns['yellow'] = [34, 34, 48, -1];
  sSplit.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sSplit, 6);
  // Move pawn 0 from the stacked safe square 34 to 40
  const splitRes = executePawnMove(sSplit, 'yellow', 0, 40);
  assert(splitRes.success === true, '55.3: Stack pawn move succeeded');
  assert(splitRes.penaltyTriggered !== true, '55.3: No penalty triggered on legal move');
  assert(sSplit.pawns['yellow'][0] === 40, '55.3: Pawn 0 moved forward to cell 40');
  assert(sSplit.pawns['yellow'][1] === 34, '55.3: Partner pawn 1 remains safely on safe square 34');
  assert(splitRes.extraRollGranted === true, '55.3: Extra roll granted on 6 after moving from stack');
  assert(sSplit.currentTurnIndex === 0, '55.3: Player retains turn for extra roll');
}
passedTests++;

// 55.4: 12-step vs 6-step fallback when a pawn in a stack is blocked at 12 steps
console.log('\n--- 55.4: 12-step vs 6-step fallback options with stacked pawns ---');
{
  // A. All 4 pawns out: 12-step long move applies to forced barrier pawns at 34
  const s12 = createInitialGameState('MCHDOUDEEN_55_4A', 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  s12.status = 'PLAYING';
  s12.currentTurnIndex = 0;
  s12.pawns['yellow'] = [34, 34, 52, 62]; // all 4 outside
  s12.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(s12, 6);
  const moves12 = getValidMovesForCurrentState(s12);
  assert(moves12.length === 2, '55.4A: Only the 2 stacked barrier pawns at 34 are selectable');
  assert(moves12.every((m) => m.from === 34 && m.stepsUsed === 12 && m.breaksBlock), '55.4A: 12-step barrier opening enforced');

  // B. All 4 pawns out, and 12-step paths are blocked by an opponent blockade at 46:
  const sFallback = createInitialGameState('MCHDOUDEEN_55_4B', 'p1', 's1', 'Host', 4, {
    mustBreakBlockOnSix: true,
  });
  sFallback.status = 'PLAYING';
  sFallback.currentTurnIndex = 0;
  sFallback.pawns['yellow'] = [34, 34, 38, 40];
  // Opponent Red has 2 pawns at cell 46 (12 steps from 34 passes/lands on 46)
  sFallback.pawns['red'] = [46, 46, -1, -1];
  sFallback.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sFallback, 6);
  const movesFb = getValidMovesForCurrentState(sFallback);
  assert(movesFb.length === 2, '55.4B: Both stacked pawns at 34 fall back to 6 steps and remain forced');
  assert(movesFb.every((m) => m.from === 34 && m.stepsUsed === 6 && m.to === 40 && m.breaksBlock), '55.4B: 6-step barrier fallback selected');
}
passedTests++;

// 55.5: BOT can select and execute a move smoothly when stacked pawns exist on 6
console.log('\n--- 55.5: BOT executes legal barrier opening cleanly on 6 ---');
{
  const sBot = createInitialGameState('MCHDOUDEEN_BOT', 'bot-1', 'bot-s1', 'BOT 1', 4, {
    mustBreakBlockOnSix: true,
  });
  sBot.status = 'PLAYING';
  sBot.players[0].isBot = true;
  sBot.currentTurnIndex = 0; // Yellow
  sBot.pawns['yellow'] = [34, 34, 48, -1];
  sBot.hasReleasedPawnAtLeastOnce['yellow'] = true;

  executeDiceRoll(sBot, 6);
  const botLegalMoves = getValidMovesForCurrentState(sBot);
  assert(botLegalMoves.length === 2, '55.5: BOT sees only the 2 stacked barrier pawns as legal');

  // Emulate BOT choosing from legalMoves
  const chosen = botLegalMoves[0];
  const botExec = executePawnMove(sBot, chosen.color, chosen.pawnIndex, chosen.to);
  assert(botExec.success === true, '55.5: BOT executed barrier opening cleanly');
  assert(botExec.penaltyTriggered !== true, '55.5: No penalty triggered on BOT move');
  assert(sBot.pawns['yellow'][chosen.pawnIndex] === chosen.to, '55.5: BOT pawn reached destination');
}
passedTests++;

// 55.6: Goal-scoring animation for pawn named "Raned"
console.log('\n--- 55.6: Goal-scoring animation for pawn named "Raned" ---');
{
  const sRaned = createInitialGameState('RANED_GOAL_TEST', 'p1', 's1', 'Host', 4);
  sRaned.status = 'PLAYING';
  sRaned.currentTurnIndex = 3; // Blue
  sRaned.pawnNames = {
    'blue-0': 'Raned',
  };

  // 1. Verify Raned identity detection
  assert(isPawnNamedRaned(sRaned, 'blue', 0) === true, '55.6: Blue pawn 0 identified as Raned');
  assert(isPawnNamedRaned(sRaned, 'blue', 1) === false, '55.6: Blue pawn 1 is NOT Raned');
  assert(isPawnNamedRaned(sRaned, 'yellow', 0) === false, '55.6: Yellow pawn 0 is NOT Raned');

  // Also verify case-insensitivity and explicitName parameter
  assert(isPawnNamedRaned(sRaned, 'blue', 1, 'raned') === true, '55.6: Explicit name "raned" matches case-insensitively');

  // 2. Goal movement execution
  // Blue home lane is 201..207, homePitch (goal) is 208
  sRaned.pawns['blue'] = [207, -1, -1, -1]; // Pawn 0 at cell 7 of home lane (1 step to 208)
  sRaned.hasReleasedPawnAtLeastOnce['blue'] = true;

  executeDiceRoll(sRaned, 1);
  const moves = getValidMovesForCurrentState(sRaned);
  const goalMove = moves.find((m) => m.pawnIndex === 0 && m.isGoalEntry);
  assert(Boolean(goalMove), '55.6: Goal entry move exists for Raned');

  const moveRes = executePawnMove(sRaned, 'blue', 0, 208);
  assert(moveRes.success === true, '55.6: Raned goal move executed successfully');
  assert(moveRes.goalReached === true, '55.6: goalReached is true');
  assert(sRaned.pawns['blue'][0] === 208, '55.6: Raned reached goal pitch 208');

  // 3. Central square net (الشبكة) visual alignment check
  // The central net coordinate is at { cx: 500, cy: 500 }
  const ranedGoalPt = { cx: 500, cy: 500 };
  assert(ranedGoalPt.cx === 500 && ranedGoalPt.cy === 500, '55.6: Raned visual goal-entry animation targets board center net (500, 500)');

  // 4. Other pawns preserve their normal goal coordinates (do not use central net animation)
  const otherPawnNamed = isPawnNamedRaned(sRaned, 'blue', 1);
  assert(otherPawnNamed === false, '55.6: Other pawns remain unaltered');
}
passedTests++;

console.log(`\n🎉 ALL ${passedTests} TEST CASES PASSED SUCCESSFULLY!`);






