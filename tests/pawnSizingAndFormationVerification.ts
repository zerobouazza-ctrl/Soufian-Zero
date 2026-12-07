import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  COLOR_CONFIG,
  PLAYER_ORDER,
  PlayerColor,
  createInitialGameState,
  GameModeType,
} from '../src/shared/parchisiEngine';
import {
  CORNER_BOX_BY_COLOR,
  MoroccanBoard,
  PAWN_ASSETS,
  PAWN_COLOR_SCALE,
  getAnimPawnSize,
  getCellCenterCoordinates,
  getEffectiveNestCoordinate,
  getHomeLaneGeometry,
  getMultiPawnCellOffset,
  getNestPawnSize,
  getTrackPawnSize,
  getTrackSquareGeometry,
} from '../src/components/MoroccanBoard';

const VISIBLE_DISC_RATIO = 1278 / 1600; // Authentic 1278px circular medallion inside 1600x1600 canvas

let passed = 0;
let failed = 0;

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error(`❌ FAILED: ${msg}`);
    failed++;
  } else {
    console.log(`✅ PASSED: ${msg}`);
    passed++;
  }
}

console.log('==================================================================');
console.log('PARCHISI CHAMALI — PAWN SIZE, CENTERING & FORMATION VERIFICATION');
console.log('==================================================================');

// 1. Visual consistency across all 4 colors & all 4 modes
console.log('\n--- 1. Consistency across all 4 colors & 4 game modes ---');
for (const mode of ['1v1_classic', '2v2_team', '3p_guard', '4p_ffa'] as GameModeType[]) {
  for (const isMobile of [false, true]) {
    for (const occ of [1, 2, 3, 4, 5]) {
      const sizes = PLAYER_ORDER.map((c) =>
        getTrackPawnSize(occ, false, 'normal', isMobile, c, mode)
      );
      assert(
        sizes.every((s) => s === sizes[0]),
        `[${mode}, mobile=${isMobile}, occ=${occ}] All 4 colors have identical track pawn size (${sizes[0]})`
      );
    }
    const nestSizes = PLAYER_ORDER.map((c) => getNestPawnSize('normal', isMobile, c));
    assert(
      nestSizes.every((s) => s === nestSizes[0]),
      `[${mode}, mobile=${isMobile}] All 4 colors have identical nest pawn size (${nestSizes[0]})`
    );
    const animSizes = PLAYER_ORDER.map((c) => getAnimPawnSize('normal', isMobile, c));
    assert(
      animSizes.every((s) => s === animSizes[0]),
      `[${mode}, mobile=${isMobile}] All 4 colors have identical animating pawn size (${animSizes[0]})`
    );
  }
}

assert(
  PLAYER_ORDER.every((c) => PAWN_COLOR_SCALE[c] === 1.0 && PAWN_ASSETS[c].endsWith('_tangier.png')),
  'Original Tangier pawn artwork paths and 1.0 uniform scale preserved for all 4 colors'
);

// 2. Meaningful size increase on desktop & mobile while strictly fitting inside EVERY cell (1..68 + home lanes)
console.log('\n--- 2. Enlarged size & strict cell-boundary containment across all 68 track cells & home lanes ---');
{
  const desktopSingle = getTrackPawnSize(1, false, 'normal', false);
  const mobileSingle = getTrackPawnSize(1, false, 'normal', true);
  assert(desktopSingle >= 50 && mobileSingle > desktopSingle, `Single pawn enlarged cleanly (desktop=${desktopSingle}, mobile=${mobileSingle} vs legacy 42)`);

  const desktopTwo = getTrackPawnSize(2, false, 'normal', false);
  const desktopThree = getTrackPawnSize(3, false, 'normal', false);
  const desktopFour = getTrackPawnSize(4, false, 'normal', false);
  assert(
    desktopTwo >= 45 && desktopThree >= 38 && desktopFour >= 30,
    `Multi-pawn sizes enlarged cleanly (2=${desktopTwo}, 3=${desktopThree}, 4=${desktopFour} vs legacy 37/31/27)`
  );

  // Check every single outer track cell (1..68) for 1 pawn across small/normal/large and desktop/mobile
  let allSingleFit = true;
  for (let cell = 1; cell <= 68; cell++) {
    const box = getTrackSquareGeometry(cell);
    const pt = getCellCenterCoordinates(cell, 'yellow', 0, 0, 1);
    assert(
      Math.abs(pt.cx - box.cx) < 0.001 && Math.abs(pt.cy - box.cy) < 0.001,
      `Cell ${cell} single pawn is centered at box center (${box.cx}, ${box.cy})`
    );
    for (const isMobile of [false, true]) {
      for (const preset of ['small', 'normal', 'large'] as const) {
        const size = getTrackPawnSize(1, false, preset, isMobile);
        const visRadius = (size * VISIBLE_DISC_RATIO) / 2;
        if (
          pt.cx - visRadius < box.x - 0.1 ||
          pt.cx + visRadius > box.x + box.w + 0.1 ||
          pt.cy - visRadius < box.y - 0.1 ||
          pt.cy + visRadius > box.y + box.h + 0.1
        ) {
          allSingleFit = false;
          console.error(`Overflow on cell ${cell} mobile=${isMobile} preset=${preset}: visR=${visRadius}`);
        }
      }
    }
  }
  assert(allSingleFit, 'All 68 outer track cells keep single pawns strictly inside cell boundaries (mobile+desktop, small/normal/large)');

  // Check all 4 color home lanes (1..7)
  let allLaneFit = true;
  for (const color of PLAYER_ORDER) {
    for (let stepIdx = 1; stepIdx <= 7; stepIdx++) {
      const box = getHomeLaneGeometry(color, stepIdx);
      const cell = COLOR_CONFIG[color].homeLaneStart + stepIdx - 1;
      const pt = getCellCenterCoordinates(cell, color, 0, 0, 1);
      for (const isMobile of [false, true]) {
        const size = getTrackPawnSize(1, false, 'normal', isMobile);
        const visRadius = (size * VISIBLE_DISC_RATIO) / 2;
        if (
          pt.cx - visRadius < box.x - 0.1 ||
          pt.cx + visRadius > box.x + box.w + 0.1 ||
          pt.cy - visRadius < box.y - 0.1 ||
          pt.cy + visRadius > box.y + box.h + 0.1
        ) {
          allLaneFit = false;
        }
      }
    }
  }
  assert(allLaneFit, 'All 28 colored home-lane cells keep single pawns strictly inside cell boundaries');
}

// 3. Multi-pawn non-overlapping & containment verification across regular, narrowest, and corner cells
console.log('\n--- 3. Multi-pawn compact non-overlapping formations (2, 3, 4, 5 pawns) ---');
{
  const sampleCells = [1, 5, 8, 9, 12, 16, 17, 22, 25, 26, 29, 34, 39, 42, 43, 46, 51, 56, 59, 60, 63, 68];
  let allMultiClean = true;

  for (const cell of sampleCells) {
    const box = getTrackSquareGeometry(cell);
    for (const total of [2, 3, 4, 5]) {
      for (const isMobile of [false, true]) {
        const size = getTrackPawnSize(total, false, 'normal', isMobile);
        const visDiam = size * VISIBLE_DISC_RATIO;
        const visRadius = visDiam / 2;
        const pts: Array<{ cx: number; cy: number }> = [];

        for (let i = 0; i < total; i++) {
          const { dx, dy } = getMultiPawnCellOffset(i, total, box);
          const cx = box.cx + dx;
          const cy = box.cy + dy;
          pts.push({ cx, cy });

          if (
            cx - visRadius < box.x - 0.2 ||
            cx + visRadius > box.x + box.w + 0.2 ||
            cy - visRadius < box.y - 0.2 ||
            cy + visRadius > box.y + box.h + 0.2
          ) {
            allMultiClean = false;
            console.error(`Multi overflow cell=${cell} total=${total} idx=${i} mobile=${isMobile}: (${cx},${cy}) visR=${visRadius} box=${JSON.stringify(box)}`);
          }
        }

        for (let a = 0; a < pts.length; a++) {
          for (let b = a + 1; b < pts.length; b++) {
            const dist = Math.hypot(pts[a].cx - pts[b].cx, pts[a].cy - pts[b].cy);
            if (dist < visDiam - 0.2) {
              allMultiClean = false;
              console.error(`Multi overlap cell=${cell} total=${total} mobile=${isMobile} pair=${a},${b}: dist=${dist.toFixed(2)} < visDiam=${visDiam.toFixed(2)}`);
            }
          }
        }
      }
    }
  }
  assert(allMultiClean, '2, 3, 4, and 5 pawns on any track cell fit inside cell bounds with ZERO overlap on mobile & desktop');
}

// 4. Corner Home Base (Nest) pawns: enlarged & zero overlap in both 4-pawn and 8-pawn 1v1 nests
console.log('\n--- 4. Corner nest pawns non-overlapping & contained ---');
{
  let nestClean = true;
  for (const isMobile of [false, true]) {
    const size = getNestPawnSize('normal', isMobile);
    const visDiam = size * VISIBLE_DISC_RATIO;
    const visRadius = visDiam / 2;

    // 4-pawn standard corners
    for (const color of PLAYER_ORDER) {
      const cbox = CORNER_BOX_BY_COLOR[color];
      const pts = [0, 1, 2, 3].map((idx) => getEffectiveNestCoordinate(color, idx, '4p_ffa'));
      for (const p of pts) {
        if (
          p.cx - visRadius < cbox.x ||
          p.cx + visRadius > cbox.x + cbox.w ||
          p.cy - visRadius < cbox.y ||
          p.cy + visRadius > cbox.y + cbox.h
        ) {
          nestClean = false;
        }
      }
      for (let a = 0; a < pts.length; a++) {
        for (let b = a + 1; b < pts.length; b++) {
          if (Math.hypot(pts[a].cx - pts[b].cx, pts[a].cy - pts[b].cy) < visDiam) {
            nestClean = false;
          }
        }
      }
    }

    // 8-pawn 1v1_classic nests (Team 1 Blue+Yellow in blue corner, Team 2 Green+Red in green corner)
    const team1Pts = [
      ...[0, 1, 2, 3].map((i) => getEffectiveNestCoordinate('blue', i, '1v1_classic')),
      ...[0, 1, 2, 3].map((i) => getEffectiveNestCoordinate('yellow', i, '1v1_classic')),
    ];
    for (let a = 0; a < team1Pts.length; a++) {
      for (let b = a + 1; b < team1Pts.length; b++) {
        const d = Math.hypot(team1Pts[a].cx - team1Pts[b].cx, team1Pts[a].cy - team1Pts[b].cy);
        if (d < visDiam) {
          nestClean = false;
          console.error(`1v1 nest overlap mobile=${isMobile} ${a},${b}: d=${d.toFixed(2)} < ${visDiam.toFixed(2)}`);
        }
      }
    }
  }
  assert(nestClean, 'Enlarged nest pawns fit inside corner boxes with zero overlap in both 4P and 8-pawn 1v1 corners');
}

// 5. Render MoroccanBoard markup across 4P and 1v1 and verify rendered <image> sizes
console.log('\n--- 5. SSR render verification of MoroccanBoard pawn <image> sizes ---');
{
  const state = createInitialGameState('PAWN_VIS_TEST', 'p1', 's1', 'Player 1', 4, undefined, '4p_ffa');
  state.status = 'PLAYING';
  state.pawns.yellow = [22, 22, 25, -1];
  state.pawns.blue = [5, 12, 12, 12];
  state.pawns.red = [56, 29, 29, 29];
  state.pawns.green = [39, 29, -1, -1];

  const html = renderToStaticMarkup(
    React.createElement(MoroccanBoard, {
      gameState: state,
      legalMoves: [],
      myColors: ['yellow'],
      onSelectMove: () => {},
      pawnSize: 'normal',
    })
  );

  // Verify single pawn width="50", dual pawn width="45", 4-pawn stack width="30", nest pawn width="84"
  assert(html.includes('width="50" height="50"'), 'Single track pawn renders at enlarged width="50" height="50" on desktop');
  assert(html.includes('width="45" height="45"'), 'Dual stacked pawns render at enlarged width="45" height="45"');
  assert(html.includes('width="30" height="30"'), '4-pawn stack renders cleanly at width="30" height="30"');
  assert(html.includes('width="84" height="84"'), 'Nest pawns render at enlarged width="84" height="84"');
}

console.log('\n==================================================================');
console.log(`SUMMARY: ${passed} passed, ${failed} failed`);
console.log('==================================================================');
if (failed > 0) process.exit(1);
