import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fs from 'node:fs';
import path from 'node:path';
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
import { MoroccanBoard } from '../src/components/MoroccanBoard';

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
    const state = createInitialGameState('MCH_1V1', 'p1', 's1', 'Player 1', 2, undefined, '1v1_classic');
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
    const state = createInitialGameState('MCH_2V2', 'p1', 's1', 'Player 1', 4, undefined, '2v2_team');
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
    const state = createInitialGameState('MCH_3PG', 'p1', 's1', 'Player 1', 3, undefined, '3p_guard');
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

  const state = createInitialGameState('MCH_4P', 'p1', 's1', 'Player 1', 4, undefined, '4p_ffa');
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

console.log('===============================================================================');
console.log('PARCHISI CHAMALI — MANDATORY CAPTURE ENFORCEMENT & GREEN/RED HIGHLIGHT SUITE');
console.log('===============================================================================');

// ------------------------------------------------------------------
// 1. MULTI-CAPTURE FREEDOM & NON-CAPTURE BLOCKING ACROSS ALL 4 MODES:
//    Both SHORT 6 capture and LONG 6 capture exist alongside non-capture moves
//    -> BOTH captures selectable, non-captures rejected cleanly, turn preserved!
// ------------------------------------------------------------------
console.log('\n--- 1. Multiple captures (SHORT + LONG) selectable, non-captures blocked (all 4 modes) ---');
for (const mode of ['1v1_classic', '2v2_team', '3p_guard', '4p_ffa'] as GameModeType[]) {
  const state = makeRoom(mode);
  const turnColor: PlayerColor = mode === '1v1_classic' ? 'blue' : 'yellow';
  const expectedTurnIndex = PLAYER_ORDER.indexOf(turnColor);
  state.currentTurnIndex = expectedTurnIndex;
  state.diceRoll = 6;
  state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };

  if (mode === '1v1_classic') {
    // 4 Blue out (distinct squares: 4, 8, 10 -> 22 non-capture, pawn 3 at 14 -> 26 LONG 6 capture)
    // 2 Yellow out (pawn 0 at 30 -> 36 SHORT 6 capture of Red at 36)
    state.pawns.blue = [4, 8, 10, 14];
    state.pawns.yellow = [30, 40, -1, -1];
    state.pawns.red = [36, -1, -1, -1];
    state.pawns.green = [26, -1, -1, -1];
  } else {
    // Yellow has 4 pawns out:
    // - pawn 0 at 24 blocked by Green barrier at 32 -> SHORT 6 capture at 30
    // - pawn 1 at 40 -> LONG 6 capture at 52
    // - pawn 2 at 25 -> LONG 6 non-capture at 37
    // - pawn 3 at 27 -> LONG 6 non-capture at 39
    state.pawns.yellow = [24, 40, 25, 27];
    state.pawns.green = [32, 32, -1, -1];
    if (mode === '2v2_team') {
      state.pawns.red = [-1, -1, -1, -1];
      state.pawns.blue = [30, 52, -1, -1];
    } else {
      state.pawns.red = [30, 52, -1, -1];
      state.pawns.blue = mode === '3p_guard' ? [12, 29, 46, 63] : [-1, -1, -1, -1];
    }
  }

  const validMoves = getValidMovesForCurrentState(state);
  assert(
    validMoves.length === 2 && validMoves.every((m) => m.isCaptureMove),
    `[${mode}] Engine exposes BOTH valid capture moves (SHORT and LONG) and zero non-captures`
  );

  // Try selecting a non-capturing LONG 6 pawn -> MUST reject and keep the same turn!
  const nonCapColor: PlayerColor = mode === '1v1_classic' ? 'blue' : 'yellow';
  const nonCapPawnIdx = 2;
  const nonCapTarget = mode === '1v1_classic' ? 22 : 37;
  const rejectNonCap = executePawnMove(state, nonCapColor, nonCapPawnIdx, nonCapTarget);
  assert(
    rejectNonCap.success === false &&
      !rejectNonCap.penaltyTriggered &&
      state.currentTurnIndex === expectedTurnIndex &&
      state.diceRoll === 6,
    `[${mode}] Rejects non-capturing move and preserves active turn & diceRoll=6`
  );

  // Player can freely execute either capture (e.g. Short capture on one copy, Long capture on another copy)
  const longCopy: GameRoomState = JSON.parse(JSON.stringify(state));
  const longMove = validMoves.find((m) => m.stepsUsed === 12)!;
  const execLong = executePawnMove(longCopy, longMove.color, longMove.pawnIndex, longMove.to);
  assert(execLong.success === true && execLong.captured === true, `[${mode}] LONG capture executes cleanly`);

  const shortMove = validMoves.find((m) => m.stepsUsed === 6)!;
  const execShort = executePawnMove(state, shortMove.color, shortMove.pawnIndex, shortMove.to);
  assert(
    execShort.success === true && execShort.captured === true,
    `[${mode}] SHORT capture executes cleanly after rejecting non-capturing bypass`
  );
}

// ------------------------------------------------------------------
// 2. NON-6 & BONUS MANDATORY CAPTURE ENFORCEMENT
//    Never silently skips or accepts a non-capturing pawn
// ------------------------------------------------------------------
console.log('\n--- 2. Standard Roll & Bonus (+10) Mandatory Capture Enforcement ---');
{
  const state = makeRoom('4p_ffa');
  state.currentTurnIndex = PLAYER_ORDER.indexOf('yellow');
  state.diceRoll = 4;
  state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  state.pawns.yellow = [20, 40, -1, -1];
  state.pawns.red = [24, -1, -1, -1]; // 4 steps from Yellow pawn 0

  const moves = getValidMovesForCurrentState(state);
  assert(
    moves.length === 1 && moves[0].pawnIndex === 0 && moves[0].isCaptureMove === true,
    'Standard roll (4) filters legal moves strictly to mandatory capture pawn'
  );

  const rejectOther = executePawnMove(state, 'yellow', 1, 44);
  assert(
    rejectOther.success === false &&
      state.currentTurnIndex === PLAYER_ORDER.indexOf('yellow') &&
      state.diceRoll === 4 &&
      state.pawns.yellow[1] === 40,
    'Non-capturing pawn click is rejected cleanly without losing diceRoll or turn'
  );

  const execCap = executePawnMove(state, 'yellow', 0, 24);
  assert(execCap.success === true && state.pawns.red[0] === -1, 'Mandatory standard capture succeeds');

  // Follow-up bonus capture (+10)
  const bonusState = makeRoom('4p_ffa');
  bonusState.currentTurnIndex = PLAYER_ORDER.indexOf('yellow');
  bonusState.diceRoll = null;
  bonusState.pendingBonus = 10;
  bonusState.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  bonusState.pawns.yellow = [20, 40, -1, -1];
  bonusState.pawns.blue = [30, -1, -1, -1]; // 10 steps from Yellow pawn 0

  const rejectBonusNonCap = executePawnMove(bonusState, 'yellow', 1, 50);
  assert(
    rejectBonusNonCap.success === false &&
      bonusState.currentTurnIndex === PLAYER_ORDER.indexOf('yellow') &&
      bonusState.pendingBonus === 10 &&
      bonusState.pawns.yellow[1] === 40,
    'Non-capturing pawn rejected during pendingBonus=10 without losing bonus or turn'
  );

  const execBonusCap = executePawnMove(bonusState, 'yellow', 0, 30);
  assert(execBonusCap.success === true && bonusState.pawns.blue[0] === -1, 'Mandatory bonus capture succeeds');
}

// ------------------------------------------------------------------
// 3. UI HIGHLIGHTING (MoroccanBoard SSR DOM Verification)
//    - ALL eligible captures across both colors (Yellow-0 Short + Blue-3 Long) -> data-highlight-state="mandatory-capture-green", GREEN ring (#22C55E), GREEN arrow
//    - Ineligible non-capture pawns -> data-highlight-state="blocked-red", RED ring (#EF4444), no arrow
//    - Single source of truth: stale partial legalMoves prop still highlights ALL real captures GREEN!
// ------------------------------------------------------------------
console.log('\n--- 3. MoroccanBoard SSR Highlighting: ALL capturing pawns GREEN & non-capturing pawns RED ---');
{
  const state = makeRoom('1v1_classic');
  state.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  state.diceRoll = 6;
  state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  // 1v1 user scenario (no barrier): Yellow-0 has SHORT capture (30->36), Blue-3 has LONG capture (14->26),
  // remaining 6 pawns cannot capture -> ALL 2 capturing pawns GREEN, remaining 6 RED!
  state.pawns.blue = [4, 8, 10, 14];
  state.pawns.yellow = [30, 40, -1, -1];
  state.pawns.red = [36, -1, -1, -1];
  state.pawns.green = [26, -1, -1, -1];

  // Even if caller passes a stale partial legalMoves prop (missing Blue-3),
  // MoroccanBoard consults getValidMovesForCurrentState(state) and highlights BOTH Yellow-0 and Blue-3 GREEN!
  const stalePartialMoves = [
    {
      color: 'yellow' as PlayerColor,
      pawnIndex: 0,
      from: 30,
      to: 36,
      stepsUsed: 6,
      isExitMove: false,
      isCaptureMove: true,
      isGoalEntry: false,
      breaksBlock: false,
    },
  ];

  const html = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState: state,
      legalMoves: stalePartialMoves,
      myColors: ['blue', 'yellow'],
      onSelectMove: () => {},
    })
  );

  const greenCount = (html.match(/data-highlight-state="mandatory-capture-green"/g) || []).length;
  const redCount = (html.match(/data-highlight-state="blocked-red"/g) || []).length;

  assert(
    greenCount === 2,
    `Both capturing pawns (yellow-0 Short & blue-3 Long) highlighted GREEN (found ${greenCount}) even if stale partial prop passed`
  );
  assert(
    redCount === 6,
    `Remaining 6 non-capturing player pawns (3 Blue + 1 Yellow track + 2 Yellow nest) marked blocked-red (found ${redCount})`
  );
  assert(
    html.includes('data-testid="movable-pawn-arrow-yellow-0"') &&
      html.includes('data-testid="movable-pawn-arrow-blue-3"') &&
      !html.includes('data-testid="movable-pawn-arrow-yellow-1"') &&
      !html.includes('data-testid="movable-pawn-arrow-blue-2"'),
    'Both valid capturing pawns (yellow-0 and blue-3) show the movable arrow indicator while non-capturers do not'
  );
  assert(
    html.includes('stroke="#22C55E"') &&
      html.includes('stroke="#EF4444"') &&
      !html.includes('#FB7185') &&
      !html.includes('#F43F5E'),
    'Board uses vivid GREEN (#22C55E) for capture highlight, RED (#EF4444) for blocked pawns, and ZERO inverted rose/red capture colors'
  );
}

// ------------------------------------------------------------------
// 4. MULTIPLE CAPTURES HIGHLIGHTING (BOTH SHORT & LONG)
//    ALL 3 eligible capture pawns highlighted GREEN; non-capture pawn RED
// ------------------------------------------------------------------
console.log('\n--- 4. Multiple captures highlight ALL eligible capturing pawns GREEN & non-capturers RED ---');
{
  const state = makeRoom('4p_ffa');
  state.currentTurnIndex = PLAYER_ORDER.indexOf('yellow');
  state.diceRoll = 6;
  state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  // Yellow 0 & 1 have SHORT 6 captures; Yellow 2 has LONG 6 capture; Yellow 3 is non-capture
  state.pawns.yellow = [24, 58, 40, 25];
  state.pawns.red = [32, 32, 66, 66];
  state.pawns.green = [30, 64, -1, -1];
  state.pawns.blue = [52, -1, -1, -1];

  const html = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState: state,
      legalMoves: getValidMovesForCurrentState(state),
      myColors: ['yellow'],
      onSelectMove: () => {},
    })
  );

  const greenCount = (html.match(/data-highlight-state="mandatory-capture-green"/g) || []).length;
  const redCount = (html.match(/data-highlight-state="blocked-red"/g) || []).length;

  assert(greenCount === 3, `All 3 capturing pawns (yellow-0, yellow-1, yellow-2) highlighted GREEN (found ${greenCount})`);
  assert(redCount === 1, `Non-capture pawn (yellow-3) marked RED (found ${redCount})`);
  assert(
    html.includes('data-testid="movable-pawn-arrow-yellow-0"') &&
      html.includes('data-testid="movable-pawn-arrow-yellow-1"') &&
      html.includes('data-testid="movable-pawn-arrow-yellow-2"') &&
      !html.includes('data-testid="movable-pawn-arrow-yellow-3"'),
    'Arrows appear above ALL 3 valid capturing pawns and NOT above non-capture pawn 3'
  );
}

// ------------------------------------------------------------------
// 5. LONG 6 CAPTURE HIGHLIGHTED GREEN WHEN NO SHORT 6 CAPTURE EXISTS
//    & NO FALSE RED BLOCKING WHEN NOT MY TURN
// ------------------------------------------------------------------
console.log('\n--- 5. LONG 6 capture highlighted GREEN when no SHORT 6 exists + non-turn neutrality ---');
{
  const state = makeRoom('4p_ffa');
  state.currentTurnIndex = PLAYER_ORDER.indexOf('yellow');
  state.diceRoll = 6;
  state.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  state.pawns.yellow = [22, 40, 25, 27];
  state.pawns.red = [52, -1, -1, -1]; // 12 steps from Yellow pawn 1 (40 -> 52)
  state.pawns.green = [-1, -1, -1, -1];
  state.pawns.blue = [-1, -1, -1, -1];

  const myTurnHtml = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState: state,
      legalMoves: getValidMovesForCurrentState(state),
      myColors: ['yellow'],
      onSelectMove: () => {},
    })
  );
  assert(
    (myTurnHtml.match(/data-highlight-state="mandatory-capture-green"/g) || []).length === 1 &&
      (myTurnHtml.match(/data-highlight-state="blocked-red"/g) || []).length === 3 &&
      myTurnHtml.includes('data-testid="movable-pawn-arrow-yellow-1"'),
    'LONG 6 capture (when no SHORT 6 exists) highlights eligible pawn GREEN and 3 ineligible pawns RED'
  );

  // Opponent viewing the board (isMyTurn = false)
  const oppHtml = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState: state,
      legalMoves: [],
      myColors: ['green'],
      onSelectMove: () => {},
    })
  );
  assert(
    !oppHtml.includes('data-highlight-state="blocked-red"') &&
      !oppHtml.includes('data-highlight-state="mandatory-capture-green"'),
    'Inactive player does not see blocked-red or movable capture highlights on opponent turn'
  );
}

// ------------------------------------------------------------------
// 6. CLIENT APP.TSX & BOARD SINGLE-SOURCE-OF-TRUTH GUARD CHECKS
// ------------------------------------------------------------------
console.log('\n--- 6. Verify App.tsx and MoroccanBoard.tsx Single-Source-of-Truth Guards ---');
{
  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  const boardSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/MoroccanBoard.tsx'), 'utf8');

  assert(
    appSrc.includes('getValidMovesForCurrentState(roomState)') &&
      appSrc.includes('الأسر إجباري! حرّك البيذق المحدد بالأخضر.'),
    'App.tsx handleSelectPawnMove validates against getValidMovesForCurrentState and warns on mandatory capture bypass'
  );
  assert(
    boardSrc.includes('getValidMovesForCurrentState(gameState)') &&
      boardSrc.includes('isMobileViewport ? 4.8 : 4.2'),
    'MoroccanBoard.tsx syncs effectiveLegalMoves directly with getValidMovesForCurrentState and boosts GREEN stroke on mobile'
  );
}

// ------------------------------------------------------------------
// 7. PRIORITY 1 & PRIORITY 2 HIGHLIGHTING ON ROLL OF 6
//    - Priority 2 (Fat7a): ONLY barrier pawns legal-green with arrows; disabled standalone capture & others blocked-red
//    - Priority 1 (Fat7a+9atla): ONLY capturing barrier pawns mandatory-capture-green with arrows; others blocked-red
// ------------------------------------------------------------------
console.log('\n--- 7. Priority 1 & Priority 2 Board Highlighting (Fat7a+9atla & Fat7a) ---');
{
  const sP2 = makeRoom('4p_ffa');
  sP2.currentTurnIndex = PLAYER_ORDER.indexOf('yellow');
  sP2.diceRoll = 6;
  sP2.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  sP2.pawns.yellow = [22, 22, 40, 50]; // Non-capturing barrier at 22; standalone 50->62 would capture Red
  sP2.pawns.red = [62, -1, -1, -1];

  const htmlP2 = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState: sP2,
      legalMoves: getValidMovesForCurrentState(sP2),
      myColors: ['yellow'],
      onSelectMove: () => {},
    })
  );
  assert(
    (htmlP2.match(/data-highlight-state="legal-green"/g) || []).length === 2 &&
      (htmlP2.match(/data-highlight-state="blocked-red"/g) || []).length === 2 &&
      htmlP2.includes('data-testid="movable-pawn-arrow-yellow-0"') &&
      htmlP2.includes('data-testid="movable-pawn-arrow-yellow-1"') &&
      !htmlP2.includes('data-testid="movable-pawn-arrow-yellow-3"'),
    'Priority 2 (Fat7a) highlights ONLY barrier pawns legal-green with arrows and marks standalone capture pawn blocked-red'
  );

  const sP1 = makeRoom('1v1_classic');
  sP1.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  sP1.diceRoll = 6;
  sP1.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  sP1.pawns.blue = [14, 14, 48, 50]; // Barrier 1 at 14 -> 26 captures Red[0]
  sP1.pawns.yellow = [34, 34, -1, -1]; // Barrier 2 at 34 (no capture)
  sP1.pawns.red = [26, 62, -1, -1];

  const htmlP1 = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState: sP1,
      legalMoves: getValidMovesForCurrentState(sP1),
      myColors: ['blue', 'yellow'],
      onSelectMove: () => {},
    })
  );
  assert(
    (htmlP1.match(/data-highlight-state="mandatory-capture-green"/g) || []).length === 2 &&
      (htmlP1.match(/data-highlight-state="blocked-red"/g) || []).length === 6 &&
      htmlP1.includes('data-testid="movable-pawn-arrow-blue-0"') &&
      htmlP1.includes('data-testid="movable-pawn-arrow-blue-1"') &&
      !htmlP1.includes('data-testid="movable-pawn-arrow-yellow-0"'),
    'Priority 1 (Fat7a+9atla) highlights ONLY capturing barrier pawns green and disables non-capturing barrier & standalone pawns'
  );

  // Priority 2 Long Barrier (Fat7a Twila) vs Short Barrier (Fat7a Qsira):
  // ONLY Long Barrier pawns (blue-0, blue-1) get legal-green + arrows; Short Barrier pawns (yellow-0, yellow-1) & standalone track pawns are blocked-red
  const sLvsHighlight = makeRoom('1v1_classic');
  sLvsHighlight.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
  sLvsHighlight.diceRoll = 6;
  sLvsHighlight.hasReleasedPawnAtLeastOnce = { yellow: true, blue: true, red: true, green: true };
  sLvsHighlight.pawns.blue = [14, 14, 48, 52]; // Long Barrier at 14 (12 steps)
  sLvsHighlight.pawns.yellow = [34, 34, -1, -1]; // Short Barrier at 34 (6 steps)

  const htmlLvs = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState: sLvsHighlight,
      legalMoves: getValidMovesForCurrentState(sLvsHighlight),
      myColors: ['blue', 'yellow'],
      onSelectMove: () => {},
    })
  );
  assert(
    (htmlLvs.match(/data-highlight-state="legal-green"/g) || []).length === 2 &&
      (htmlLvs.match(/data-highlight-state="blocked-red"/g) || []).length === 4 &&
      htmlLvs.includes('data-testid="movable-pawn-arrow-blue-0"') &&
      htmlLvs.includes('data-testid="movable-pawn-arrow-blue-1"') &&
      !htmlLvs.includes('data-testid="movable-pawn-arrow-yellow-0"') &&
      !htmlLvs.includes('data-testid="movable-pawn-arrow-yellow-1"'),
    'Priority 2 Long Barrier highlights ONLY Long Barrier pawns green and marks disabled Short Barrier pawns blocked-red'
  );
}

console.log('\n===============================================================================');
console.log(`SUMMARY: ${passed} passed, ${failed} failed`);
console.log('===============================================================================');
if (failed > 0) {
  process.exit(1);
}
