import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RealisticDice3D } from '../src/components/RealisticDice3D';
import { MoroccanBoard } from '../src/components/MoroccanBoard';
import { createInitialGameState } from '../src/shared/parchisiEngine';

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error(`❌ FAILED: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${msg}`);
}

const ROOT = process.cwd();

function run() {
  console.log('--- DICE ANIMATION PATH & 3D TRANSFORM INTEGRITY VERIFICATION ---');

  const cssSrc = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
  const diceSrc = fs.readFileSync(path.join(ROOT, 'src/components/RealisticDice3D.tsx'), 'utf8');
  const boardSrc = fs.readFileSync(path.join(ROOT, 'src/components/MoroccanBoard.tsx'), 'utf8');
  const inGameSrc = fs.readFileSync(path.join(ROOT, 'src/components/MoroccanInGameView.tsx'), 'utf8');

  // 1. Verify non-intersecting left/right trajectory keyframes and consistent ease-in-out timing
  assert(
    cssSrc.includes('@keyframes diceArcCenter') &&
      cssSrc.includes('@keyframes diceArcLeft') &&
      cssSrc.includes('@keyframes diceArcRight') &&
      cssSrc.includes('@keyframes diceEnterFromDock') &&
      cssSrc.includes('@keyframes diceReturnToDock'),
    'Dedicated curved GPU keyframes defined in src/index.css'
  );

  // Extract translate3d X coordinates from diceArcLeft and diceArcRight to verify strict non-overlap
  const leftBlock = cssSrc.split('@keyframes diceArcLeft')[1].split('}')[0] + '}';
  const leftFull = cssSrc.slice(cssSrc.indexOf('@keyframes diceArcLeft'), cssSrc.indexOf('@keyframes diceArcRight'));
  const rightFull = cssSrc.slice(cssSrc.indexOf('@keyframes diceArcRight'), cssSrc.indexOf('@keyframes diceShadowPulse'));
  assert(leftBlock.length > 0, 'diceArcLeft keyframe block present');

  const leftXs = [...leftFull.matchAll(/translate3d\((-?\d+)px,/g)].map((m) => Number(m[1]));
  const rightXs = [...rightFull.matchAll(/translate3d\((-?\d+)px,/g)].map((m) => Number(m[1]));
  assert(leftXs.length >= 4 && rightXs.length >= 4, 'Both dual-die lanes define complete multi-stop curved trajectories');
  assert(leftXs.every((x) => x <= -36), `Left die trajectory stays strictly negative (${leftXs.join(', ')})`);
  assert(rightXs.every((x) => x >= 36), `Right die trajectory stays strictly positive (${rightXs.join(', ')})`);
  const minSeparation = Math.min(...rightXs) - Math.max(...leftXs);
  assert(minSeparation >= 72, `Minimum non-crossing air separation between left/right lanes is ${minSeparation}px (>= 72px)`);

  // 2. Verify RealisticDice3D separates trajectory layer from 3D rotation layer and never unwinds backward
  assert(
    diceSrc.includes('nextForwardAngle') &&
      diceSrc.includes('anglesAligned') &&
      diceSrc.includes('requestAnimationFrame') &&
      !diceSrc.includes('-translate-y-8') &&
      !diceSrc.includes('transition-all'),
    'RealisticDice3D uses forward-only congruent angles, rAF frame sync, and zero conflicting transform/transition-all classes'
  );

  // 3. Verify MoroccanBoard uses single-system dock-to-center / center-to-dock animation without conflicting classes
  assert(
    boardSrc.includes('dice-dock-enter') &&
      boardSrc.includes('dice-dock-exit') &&
      boardSrc.includes('--dice-ox') &&
      boardSrc.includes('--dice-oy') &&
      !boardSrc.includes('animate-in zoom-in-75 duration-200') &&
      !boardSrc.includes('translate-y-28 sm:translate-y-40'),
    'MoroccanBoard glides along active dock vector with single-system CSS keyframes'
  );

  // 4. Verify MoroccanInGameView passes dynamic corner diceOriginOffset
  assert(
    inGameSrc.includes('diceOriginOffset={') && inGameSrc.includes('🎲 في وسط اللوحة...'),
    'MoroccanInGameView supplies active player dock offset and preserves status caption'
  );

  // 5. Render RealisticDice3D (center, left, right) & MoroccanBoard with active onBoardDice
  for (const lane of ['center', 'left', 'right'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(RealisticDice3D, {
        value: 6,
        isRolling: true,
        isMyTurn: true,
        disabled: true,
        onRoll: () => {},
        size: 'board',
        lane,
      })
    );
    assert(html.includes('preserve-3d'), `RealisticDice3D renders preserve-3d cube for lane=${lane}`);
  }

  const gameState = createInitialGameState('TEST01', 'p1', 'host-sock', 'أمين', 2, undefined, '1v1_classic');
  const boardHtml = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState,
      legalMoves: [],
      myColors: ['blue', 'yellow'],
      onSelectMove: () => {},
      onBoardDice: {
        visible: true,
        value: 5,
        isRolling: true,
        isExiting: false,
        rollKey: 123456,
        diceSkinId: null,
      },
      diceOriginOffset: { x: 80, y: -135 },
    })
  );
  assert(
    boardHtml.includes('data-testid="centered-board-dice-overlay"') &&
      boardHtml.includes('dice-dock-enter') &&
      boardHtml.includes('--dice-ox:80px') &&
      boardHtml.includes('--dice-oy:-135px'),
    'MoroccanBoard renders centered overlay with directional dock entry CSS variables'
  );

  const exitBoardHtml = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState,
      legalMoves: [],
      myColors: ['blue', 'yellow'],
      onSelectMove: () => {},
      onBoardDice: {
        visible: true,
        value: 5,
        isRolling: false,
        isExiting: true,
        rollKey: 123456,
        diceSkinId: null,
      },
      diceOriginOffset: { x: -95, y: 135 },
    })
  );
  assert(
    exitBoardHtml.includes('dice-dock-exit') &&
      exitBoardHtml.includes('--dice-ox:-95px') &&
      exitBoardHtml.includes('--dice-oy:135px'),
    'MoroccanBoard returns settled die smoothly to original player dock coordinates'
  );

  // 6. Verify small pulsing arrow indicator renders above movable pawns (nest + track) and adapts to board rotation
  const arrowState = createInitialGameState('ARR01', 'p1', 'host-sock', 'أمين', 2, undefined, '1v1_classic');
  arrowState.status = 'PLAYING';
  arrowState.currentTurnIndex = 3; // blue
  arrowState.diceRoll = 5;
  arrowState.pawns.blue = [56, -1, -1, -1];
  const arrowHtml = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState: arrowState,
      legalMoves: [
        { color: 'blue', pawnIndex: 0, from: 56, to: 61, stepsUsed: 5, isExitMove: false, isCaptureMove: false, isGoalEntry: false, breaksBlock: false },
        { color: 'blue', pawnIndex: 1, from: -1, to: 56, stepsUsed: 5, isExitMove: true, isCaptureMove: false, isGoalEntry: false, breaksBlock: false },
      ],
      myColors: ['blue', 'yellow'],
      onSelectMove: () => {},
      rotationDegrees: 180,
    })
  );
  assert(
    arrowHtml.includes('data-testid="movable-pawn-arrow-blue-0"') &&
      arrowHtml.includes('data-testid="movable-pawn-arrow-blue-1"') &&
      arrowHtml.includes('animate-pawn-arrow') &&
      arrowHtml.includes('rotate(-180') &&
      !arrowHtml.includes('data-testid="movable-pawn-arrow-blue-2"'),
    'MoroccanBoard renders pulsing arrow indicator only above movable pawns with rotation-upright orientation'
  );

  console.log('\n🎉 ALL DICE ANIMATION PATH & PAWN ARROW CHECKS PASSED!');
}

run();
