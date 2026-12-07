import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  GameRoomState,
  LegalMove,
  PlayerColor,
  PLAYER_ORDER,
  COLOR_CONFIG,
  BOARD_ROTATION_BY_COLOR,
  getValidMovesForCurrentState,
  getUnfilteredMovesForCurrentState,
  isColorControlledByActivePlayer,
  PAWN_GLOW_COLORS,
} from '../shared/parchisiEngine';
import type { EmojiReactionEvent } from './EmojiReactionBar';
import { MoroccanHeritageBoardArt } from './MoroccanHeritageBoardArt';
import { RealisticDice3D } from './RealisticDice3D';
import type { BoardDesignConfig, DiceSkinConfig, PawnShapeStyle, PawnSkinSetConfig } from '../shared/appConfigTypes';
import { renderPawnSvgInner } from './PawnPieceArtwork';
import { resolveAssetUrl } from '../utils/assetUrl';

export const CHAMALI_RING_COLORS: Record<PlayerColor, string> = {
  yellow: '250, 204, 21',
  green: '34, 197, 94',
  blue: '59, 130, 246',
  red: '239, 68, 68',
};

export const CHAMALI_RING_RGB = CHAMALI_RING_COLORS;
export const CHAMALI_UNDER_GLOW_RGB = CHAMALI_RING_COLORS;

export type PawnMotionMode = 'normal' | 'snake-imagination' | 'slither-20' | 'snake-capture';

export interface SnakeHeadStrikeState {
  attackerColor: PlayerColor;
  victimColor: PlayerColor;
  x: number;
  y: number;
  angleDeg: number;
  progress: number;
}

export interface AnimatingPawnState {
  color: PlayerColor;
  pawnIndex: number;
  currentCell: number;
  stepIndex: number;
  totalSteps: number;
  snakeX?: number;
  snakeY?: number;
  angleDeg?: number;
  motionMode?: PawnMotionMode;
  trailPoints?: Array<{ id?: number; cx: number; cy: number }>;
  snakeStrike?: SnakeHeadStrikeState | null;
  isRanedGoal?: boolean;
  pawnName?: string;
}

export interface MoroccanBoardProps {
  gameState: GameRoomState;
  legalMoves: LegalMove[];
  myColors: PlayerColor[];
  onSelectMove: (color: PlayerColor, pawnIndex: number, targetPos?: number) => void;
  activeReactions?: EmojiReactionEvent[];
  playerOrientationColor?: PlayerColor;
  artworkRotation?: number; // Base artwork rotation (0: authentic upright orientation)
  rotationDegrees?: number; // Explicit override angle (0: default upright, 90, 180, 270)
  themeMode?: 'reference' | 'heritage' | 'classic'; // 'reference' (default 1:1 image), 'heritage' (royal zellige/wood), 'classic' (vintage photo)
  animatingPawns?: AnimatingPawnState[];
  pawnSize?: 'small' | 'normal' | 'large';
  isRollingDice?: boolean;
  onRollDice?: () => void;
  lang?: 'darija' | 'msa';
  onBoardDice?: {
    visible: boolean;
    value: number | null;
    isRolling: boolean;
    isExiting: boolean;
    rollKey: number;
    diceSkinId?: string | null;
  } | null;
  diceOriginOffset?: { x: number; y: number } | null;
  boardDesign?: BoardDesignConfig | null;
  pawnAssetsOverride?: Partial<Record<PlayerColor, string>> | null;
  activePawnSkin?: PawnSkinSetConfig | null;
  activeDiceSkin?: DiceSkinConfig | null;
}

export interface CellBox {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

/**
 * Unified 1000x1000 coordinate system mapped directly from the 2048x2048
 * uploaded Parchisi board image (`/assets/aistudio/982616266_1794651549397763_437f608e.jpeg`).
 * Grid boundaries measured directly from the image pixels:
 * - Left arm columns (0..7):  14..392
 * - Center arms & home lanes: 338..446 (left/top), 446..554 (home), 554..662 (right/bottom)
 * - Right arm columns (0..7): 608..987
 * - Top arm rows (0..7):      14..392
 * - Bottom arm rows (0..7):   608..987
 */
export const RIGHT_X = [608, 662, 706, 754, 801, 848, 895, 943, 987]; // 9 boundaries -> 8 columns from center to right edge
export const LEFT_X = [14, 58, 106, 153, 200, 247, 295, 338, 392];    // 9 boundaries -> 8 columns from left edge to center
export const TOP_Y = [14, 58, 106, 153, 200, 247, 295, 338, 392];     // 9 boundaries -> 8 rows from top edge to center
export const BOT_Y = [608, 662, 706, 754, 801, 848, 896, 943, 987];   // 9 boundaries -> 8 rows from center to bottom edge

export const LANE_MIN = 338;
export const MID_START = 446;
export const MID_END = 554;
export const LANE_MAX = 662;

export function getTrackSquareGeometry(cell: number): CellBox {
  // 1..8: Bottom Arm Right Lane (going UP: cell 1 -> row 7, cell 5 -> Blue safe, cell 8 -> row 0)
  if (cell >= 1 && cell <= 8) {
    const row = 8 - cell;
    const x1 = MID_END;
    const x2 = LANE_MAX;
    const y1 = BOT_Y[row];
    const y2 = BOT_Y[row + 1];
    const cx = cell === 8 ? (x1 + x2) / 2 - 13 : (x1 + x2) / 2;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx, cy: (y1 + y2) / 2 };
  }

  // 9..16: Right Arm Bottom Lane (going RIGHT: cell 9 -> col 0, cell 12 -> Black safe, cell 16 -> col 7)
  if (cell >= 9 && cell <= 16) {
    const col = cell - 9;
    const x1 = RIGHT_X[col];
    const x2 = RIGHT_X[col + 1];
    const y1 = MID_END;
    const y2 = LANE_MAX;
    const cy = cell === 9 ? (y1 + y2) / 2 - 13 : (y1 + y2) / 2;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy };
  }

  // 17: Right Arm Center Outer Square (Yellow Entry, Black safe)
  if (cell === 17) {
    const x1 = RIGHT_X[7];
    const x2 = RIGHT_X[8];
    const y1 = MID_START;
    const y2 = MID_END;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2 };
  }

  // 18..25: Right Arm Top Lane (going LEFT: cell 18 -> col 7, cell 22 -> Yellow safe, cell 25 -> col 0)
  if (cell >= 18 && cell <= 25) {
    const col = 25 - cell;
    const x1 = RIGHT_X[col];
    const x2 = RIGHT_X[col + 1];
    const y1 = LANE_MIN;
    const y2 = MID_START;
    const cy = cell === 25 ? (y1 + y2) / 2 + 13 : (y1 + y2) / 2;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy };
  }

  // 26..33: Top Arm Right Lane (going UP: cell 26 -> row 7, cell 29 -> Black safe, cell 33 -> row 0)
  if (cell >= 26 && cell <= 33) {
    const row = 33 - cell;
    const x1 = MID_END;
    const x2 = LANE_MAX;
    const y1 = TOP_Y[row];
    const y2 = TOP_Y[row + 1];
    const cx = cell === 26 ? (x1 + x2) / 2 - 13 : (x1 + x2) / 2;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx, cy: (y1 + y2) / 2 };
  }

  // 34: Top Arm Center Outer Square (Green Entry, Black safe)
  if (cell === 34) {
    const x1 = MID_START;
    const x2 = MID_END;
    const y1 = TOP_Y[0];
    const y2 = TOP_Y[1];
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2 };
  }

  // 35..42: Top Arm Left Lane (going DOWN: cell 35 -> row 0, cell 39 -> Green safe, cell 42 -> row 7)
  if (cell >= 35 && cell <= 42) {
    const row = cell - 35;
    const x1 = LANE_MIN;
    const x2 = MID_START;
    const y1 = TOP_Y[row];
    const y2 = TOP_Y[row + 1];
    const cx = cell === 42 ? (x1 + x2) / 2 + 13 : (x1 + x2) / 2;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx, cy: (y1 + y2) / 2 };
  }

  // 43..50: Left Arm Top Lane (going LEFT: cell 43 -> col 7, cell 46 -> Black safe, cell 50 -> col 0)
  if (cell >= 43 && cell <= 50) {
    const col = 50 - cell;
    const x1 = LEFT_X[col];
    const x2 = LEFT_X[col + 1];
    const y1 = LANE_MIN;
    const y2 = MID_START;
    const cy = cell === 43 ? (y1 + y2) / 2 + 13 : (y1 + y2) / 2;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy };
  }

  // 51: Left Arm Center Outer Square (Red Entry, Black safe)
  if (cell === 51) {
    const x1 = LEFT_X[0];
    const x2 = LEFT_X[1];
    const y1 = MID_START;
    const y2 = MID_END;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2 };
  }

  // 52..59: Left Arm Bottom Lane (going RIGHT: cell 52 -> col 0, cell 56 -> Red safe, cell 59 -> col 7)
  if (cell >= 52 && cell <= 59) {
    const col = cell - 52;
    const x1 = LEFT_X[col];
    const x2 = LEFT_X[col + 1];
    const y1 = MID_END;
    const y2 = LANE_MAX;
    const cy = cell === 59 ? (y1 + y2) / 2 - 13 : (y1 + y2) / 2;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy };
  }

  // 60..67: Bottom Arm Left Lane (going DOWN: cell 60 -> row 0, cell 63 -> Black safe, cell 67 -> row 7)
  if (cell >= 60 && cell <= 67) {
    const row = cell - 60;
    const x1 = LANE_MIN;
    const x2 = MID_START;
    const y1 = BOT_Y[row];
    const y2 = BOT_Y[row + 1];
    const cx = cell === 60 ? (x1 + x2) / 2 + 13 : (x1 + x2) / 2;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx, cy: (y1 + y2) / 2 };
  }

  // 68: Bottom Arm Center Outer Square (Blue Entry, Black safe)
  const x1 = MID_START;
  const x2 = MID_END;
  const y1 = BOT_Y[7];
  const y2 = BOT_Y[8];
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2 };
}

export const PAWN_ASSETS: Record<PlayerColor, string> = {
  red: './assets/aistudio/pawn_red_tangier.png',
  green: './assets/aistudio/pawn_green_tangier.png',
  blue: './assets/aistudio/pawn_blue_tangier.png',
  yellow: './assets/aistudio/pawn_yellow_tangier.png',
};

/**
 * Visual scale normalizer:
 * Uses Green and Blue pawns as the authentic reference scale.
 * All four colors (Green, Blue, Yellow, Red) now have exactly identical
 * 1278px circular gold medallion discs in their 1600x1600 canvas (1.0x scale for all colors),
 * giving all 4 colors exactly identical visual pixel dimensions (~40 SVG units on track, ~59 SVG units in nest).
 */
export const PAWN_COLOR_SCALE: Record<PlayerColor, number> = {
  green: 1.0,
  blue: 1.0,
  red: 1.0,
  yellow: 1.0,
};

export const PAWN_SIZE_MULTIPLIERS = {
  small: 0.88,
  normal: 1.0,
  large: 1.08,
} as const;

export function getNestPawnSize(
  pawnSize: 'small' | 'normal' | 'large' = 'normal',
  isMobileViewport = false,
  color: PlayerColor = 'blue'
): number {
  const mult = PAWN_SIZE_MULTIPLIERS[pawnSize || 'normal'] || 1.0;
  const base = isMobileViewport ? 86 : 84;
  // Cap at 87 SVG units (~69.5px visible disc) so even 8-pawn 1v1 corners never overlap
  return Math.min(87, Math.round(base * mult * PAWN_COLOR_SCALE[color]));
}

export function getTrackPawnSize(
  occupantsCount: number,
  isInGoalTriangle: boolean,
  pawnSize: 'small' | 'normal' | 'large' = 'normal',
  isMobileViewport = false,
  color: PlayerColor = 'blue',
  gameModeType?: string
): number {
  const mult = PAWN_SIZE_MULTIPLIERS[pawnSize || 'normal'] || 1.0;

  if (isInGoalTriangle) {
    const goalBase =
      gameModeType === '1v1_classic' && occupantsCount > 4
        ? 28
        : isMobileViewport
        ? 35
        : 34;
    return Math.min(35, Math.round(goalBase * mult * PAWN_COLOR_SCALE[color]));
  }

  let baseCellPawnSize: number;
  let maxForCell: number;
  if (occupantsCount >= 5) {
    baseCellPawnSize = isMobileViewport ? 26 : 25;
    maxForCell = 27;
  } else if (occupantsCount === 4) {
    baseCellPawnSize = isMobileViewport ? 31 : 30;
    maxForCell = 32;
  } else if (occupantsCount === 3) {
    baseCellPawnSize = isMobileViewport ? 39 : 38;
    maxForCell = 41;
  } else if (occupantsCount === 2) {
    baseCellPawnSize = isMobileViewport ? 47 : 45;
    maxForCell = 49;
  } else {
    // Single pawn: fills ~90%+ of the narrow 44-48 SVG unit cell width while staying strictly inside borders
    baseCellPawnSize = isMobileViewport ? 53 : 50;
    maxForCell = 54;
  }

  return Math.min(maxForCell, Math.round(baseCellPawnSize * mult * PAWN_COLOR_SCALE[color]));
}

export function getAnimPawnSize(
  pawnSize: 'small' | 'normal' | 'large' = 'normal',
  isMobileViewport = false,
  color: PlayerColor = 'blue'
): number {
  const mult = PAWN_SIZE_MULTIPLIERS[pawnSize || 'normal'] || 1.0;
  const base = isMobileViewport ? 60 : 58;
  return Math.round(base * mult * PAWN_COLOR_SCALE[color]);
}

export function getMultiPawnCellOffset(
  occupantIdx: number,
  totalOccupants: number,
  box: CellBox
): { dx: number; dy: number } {
  if (totalOccupants <= 1) return { dx: 0, dy: 0 };
  const isHorizontalCell = box.w >= box.h;
  const boxCenterX = box.x + box.w / 2;
  const boxCenterY = box.y + box.h / 2;
  // On corner diagonal cells where cx/cy is offset for single pawns, re-center multi-pawn groups slightly so all fit cleanly inside box
  const primaryRecenter = isHorizontalCell ? boxCenterX - box.cx : boxCenterY - box.cy;

  if (totalOccupants === 2) {
    // Aligns neatly inside the dual white safe circles (±25) or side-by-side in normal cells
    const offset = (occupantIdx === 0 ? -25 : 25) + primaryRecenter;
    return isHorizontalCell ? { dx: offset, dy: 0 } : { dx: 0, dy: offset };
  }
  if (totalOccupants === 3) {
    const primary = ([-32, 0, 32][occupantIdx] ?? 0) + primaryRecenter * 0.5;
    const secondary = [-5, 5, -5][occupantIdx] ?? 0;
    return isHorizontalCell
      ? { dx: primary, dy: secondary }
      : { dx: secondary, dy: primary };
  }
  if (totalOccupants === 4) {
    // Staggered 4-pawn formation along the 108-unit axis -> 25.6 SVG unit center-to-center spacing (zero overlap)
    const primary = ([-34, -11.3, 11.3, 34][occupantIdx] ?? 0) + primaryRecenter * 0.7;
    const secondary = [-6, 6, -6, 6][occupantIdx] ?? 0;
    return isHorizontalCell
      ? { dx: primary, dy: secondary }
      : { dx: secondary, dy: primary };
  }
  // 5+ pawns arranged neatly in a compact 2-row grid without overlap (21.4 row spacing > 20.77 visible pawn)
  const cols = Math.ceil(totalOccupants / 2);
  const col = occupantIdx % cols;
  const row = Math.floor(occupantIdx / cols) % 2;
  const span = 66;
  const pOffset = (cols <= 1 ? 0 : -span / 2 + (col * span) / (cols - 1)) + primaryRecenter * 0.8;
  const sOffset = row === 0 ? -10.7 : 10.7;
  return isHorizontalCell
    ? { dx: pOffset, dy: sOffset }
    : { dx: sOffset, dy: pOffset };
}

export function getHomeLaneGeometry(color: PlayerColor, stepIdx: number): CellBox {
  // stepIdx is 1..7 along the colored home corridor leading into the central goal triangle
  if (color === 'yellow') {
    // Right arm, moving left into right Yellow triangle
    const col = 7 - stepIdx; // 6 down to 0
    const x1 = RIGHT_X[col];
    const x2 = RIGHT_X[col + 1];
    const y1 = MID_START;
    const y2 = MID_END;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2 };
  }
  if (color === 'green') {
    // Top arm, moving down into top Green triangle
    const row = stepIdx; // 1..7
    const x1 = MID_START;
    const x2 = MID_END;
    const y1 = TOP_Y[row];
    const y2 = TOP_Y[row + 1];
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2 };
  }
  if (color === 'red') {
    // Left arm, moving right into left Red triangle
    const col = stepIdx; // 1..7
    const x1 = LEFT_X[col];
    const x2 = LEFT_X[col + 1];
    const y1 = MID_START;
    const y2 = MID_END;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2 };
  }
  // blue: Bottom arm, moving up into bottom Blue triangle
  const row = 7 - stepIdx; // 6 down to 0
  const x1 = MID_START;
  const x2 = MID_END;
  const y1 = BOT_Y[row];
  const y2 = BOT_Y[row + 1];
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2 };
}

/**
 * Coordinates of up to 4 (or 8 in 1v1) nest pawns neatly centered inside
 * each corner's glossy rounded-notch square on the uploaded 2048x2048 board.
 * - Top-Left: Green (center 173, 180)
 * - Top-Right: Yellow (center 824, 180)
 * - Bottom-Left: Red (center 173, 831)
 * - Bottom-Right: Blue (center 824, 831)
 */
export function getNestPawnCoordinates(color: PlayerColor): Array<{ cx: number; cy: number }> {
  if (color === 'green') {
    return [
      { cx: 115, cy: 122 },
      { cx: 231, cy: 122 },
      { cx: 115, cy: 238 },
      { cx: 231, cy: 238 },
      { cx: 76, cy: 180 },
      { cx: 270, cy: 180 },
      { cx: 173, cy: 83 },
      { cx: 173, cy: 277 },
    ];
  }
  if (color === 'yellow') {
    return [
      { cx: 766, cy: 122 },
      { cx: 882, cy: 122 },
      { cx: 766, cy: 238 },
      { cx: 882, cy: 238 },
      { cx: 727, cy: 180 },
      { cx: 921, cy: 180 },
      { cx: 824, cy: 83 },
      { cx: 824, cy: 277 },
    ];
  }
  if (color === 'red') {
    return [
      { cx: 115, cy: 773 },
      { cx: 231, cy: 773 },
      { cx: 115, cy: 889 },
      { cx: 231, cy: 889 },
      { cx: 76, cy: 831 },
      { cx: 270, cy: 831 },
      { cx: 173, cy: 734 },
      { cx: 173, cy: 928 },
    ];
  }
  // blue: Bottom-Right corner
  return [
    { cx: 766, cy: 773 },
    { cx: 882, cy: 773 },
    { cx: 766, cy: 889 },
    { cx: 882, cy: 889 },
    { cx: 727, cy: 831 },
    { cx: 921, cy: 831 },
    { cx: 824, cy: 734 },
    { cx: 824, cy: 928 },
  ];
}

export function getGoalPawnCoordinates(
  color: PlayerColor,
  pawnIdx: number
): { cx: number; cy: number } {
  // Position finished pawns neatly inside each color's central goal triangle
  const primaryOffsets = [-42, -14, 14, 42];
  const secondaryOffsets = [-24, -8, 8, 24];
  const isSecondRow = pawnIdx >= 4;
  const offset = isSecondRow
    ? secondaryOffsets[pawnIdx - 4] ?? 0
    : primaryOffsets[pawnIdx] ?? 0;
  const primaryDepth = isSecondRow ? 44 : 74;

  if (color === 'yellow') return { cx: 500 + primaryDepth, cy: 500 + offset };
  if (color === 'green') return { cx: 500 + offset, cy: 500 - primaryDepth };
  if (color === 'red') return { cx: 500 - primaryDepth, cy: 500 + offset };
  // blue: Bottom triangle
  return { cx: 500 + offset, cy: 500 + primaryDepth };
}

export function getEffectiveNestCoordinate(
  color: PlayerColor,
  pawnIndex: number = 0,
  gameModeType?: string
): { cx: number; cy: number } {
  if (gameModeType === '1v1_classic') {
    // Player 1 controls 4 Blue (0..3) + 4 Yellow (4..7) inside the Bottom-Right Blue home area
    if (color === 'blue') {
      const bluePts = getNestPawnCoordinates('blue');
      return bluePts[pawnIndex] || bluePts[0];
    }
    if (color === 'yellow') {
      const bluePts = getNestPawnCoordinates('blue');
      return bluePts[pawnIndex + 4] || bluePts[0];
    }
    // Player 2 controls 4 Green (0..3) + 4 Red (4..7) inside the Top-Left Green home area
    if (color === 'green') {
      const greenPts = getNestPawnCoordinates('green');
      return greenPts[pawnIndex] || greenPts[0];
    }
    if (color === 'red') {
      const greenPts = getNestPawnCoordinates('green');
      return greenPts[pawnIndex + 4] || greenPts[0];
    }
  }
  const nestPts = getNestPawnCoordinates(color);
  return nestPts[pawnIndex] || { cx: 500, cy: 500 };
}

export function getCellCenterCoordinates(
  pos: number,
  color: PlayerColor,
  pawnIndex: number = 0,
  occupantIdx: number = 0,
  totalOccupants: number = 1,
  gameModeType?: string
): { cx: number; cy: number } {
  if (pos === -1) {
    return getEffectiveNestCoordinate(color, pawnIndex, gameModeType);
  }

  const routeColor: PlayerColor =
    gameModeType === '1v1_classic'
      ? color === 'blue' || color === 'yellow'
        ? 'blue'
        : 'green'
      : color;
  const cfg = COLOR_CONFIG[routeColor];
  let cx = 500;
  let cy = 500;

  if (pos >= 1 && pos <= 68) {
    const box = getTrackSquareGeometry(pos);
    const { dx, dy } = getMultiPawnCellOffset(occupantIdx, totalOccupants, box);
    cx = box.cx + dx;
    cy = box.cy + dy;
  } else if (pos >= cfg.homeLaneStart && pos < cfg.homePitch) {
    const stepIdx = pos - cfg.homeLaneStart + 1;
    const box = getHomeLaneGeometry(routeColor, stepIdx);
    const { dx, dy } = getMultiPawnCellOffset(occupantIdx, totalOccupants, box);
    cx = box.cx + dx;
    cy = box.cy + dy;
  } else if (pos === cfg.homePitch) {
    const goalIdx =
      gameModeType === '1v1_classic' && (color === 'yellow' || color === 'red')
        ? pawnIndex + 4
        : pawnIndex;
    const goalPt = getGoalPawnCoordinates(routeColor, goalIdx);
    cx = goalPt.cx;
    cy = goalPt.cy;
  }

  return { cx, cy };
}

export const CORNER_BOX_BY_COLOR: Record<PlayerColor, { x: number; y: number; w: number; h: number }> = {
  green: { x: 20, y: 24, w: 308, h: 310 },
  yellow: { x: 670, y: 24, w: 308, h: 310 },
  red: { x: 20, y: 676, w: 308, h: 310 },
  blue: { x: 670, y: 676, w: 308, h: 310 },
};

export const UPLOADED_BOARD_IMAGE_URL = './assets/aistudio/982616266_1794651549397763_437f608e.jpeg';

export const MoroccanBoard: React.FC<MoroccanBoardProps> = ({
  gameState,
  legalMoves,
  myColors,
  onSelectMove,
  activeReactions = [],
  playerOrientationColor,
  artworkRotation = 0,
  rotationDegrees,
  themeMode = 'reference',
  animatingPawns = [],
  pawnSize = 'normal',
  isRollingDice = false,
  onRollDice,
  lang = 'darija',
  onBoardDice = null,
  diceOriginOffset = null,
  boardDesign = null,
  pawnAssetsOverride = null,
  activePawnSkin = null,
  activeDiceSkin = null,
}) => {
  // Track selected pawn focus pulse and moving state; dice-eligible under-glow is derived via eligiblePawnKeys.
  const [selectedPawn, setSelectedPawn] = useState<{ color: PlayerColor; pawnIndex: number } | null>(null);
  const selectedClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevHasMovingPawnsRef = useRef(false);
  const hasMovingPawns = Boolean(animatingPawns && animatingPawns.length > 0);

  useEffect(() => {
    if (!hasMovingPawns && prevHasMovingPawnsRef.current) {
      // Clear selected pulse cleanly once movement finishes
      setSelectedPawn(null);
    }
    prevHasMovingPawnsRef.current = hasMovingPawns;
  }, [hasMovingPawns]);

  // Clear selected pawn whenever turn switches to another player/color
  useEffect(() => {
    setSelectedPawn(null);
  }, [gameState.currentTurnIndex]);

  useEffect(() => {
    return () => {
      if (selectedClearTimerRef.current) {
        clearTimeout(selectedClearTimerRef.current);
      }
    };
  }, []);

  const focusSelectedPawn = (color: PlayerColor, pawnIndex: number, autoClearAfterMs?: number) => {
    setSelectedPawn({ color, pawnIndex });
    if (selectedClearTimerRef.current) {
      clearTimeout(selectedClearTimerRef.current);
      selectedClearTimerRef.current = null;
    }
    if (autoClearAfterMs && autoClearAfterMs > 0) {
      selectedClearTimerRef.current = setTimeout(() => {
        setSelectedPawn((prev) =>
          prev && prev.color === color && prev.pawnIndex === pawnIndex ? null : prev
        );
        selectedClearTimerRef.current = null;
      }, autoClearAfterMs);
    }
  };

  const activePawnShapeStyle: PawnShapeStyle = activePawnSkin?.shapeStyle || 'faceted_medallion';
  const resolveCustomPawnImage = (color: PlayerColor): string | null => {
    const candidate = pawnAssetsOverride?.[color] || activePawnSkin?.pawnImages?.[color] || '';
    if (
      candidate &&
      !candidate.includes('assets/aistudio/pawn_') &&
      (candidate.startsWith('http') ||
        candidate.startsWith('data:') ||
        candidate.startsWith('/') ||
        candidate.startsWith('./'))
    ) {
      return resolveAssetUrl(candidate);
    }
    return null;
  };

  const renderBoardPawn = (
    color: PlayerColor,
    x: number,
    y: number,
    size: number,
    uidKey: string,
    opacity = 1,
    className = 'pointer-events-none drop-shadow-[0_4px_7px_rgba(0,0,0,0.78)]'
  ) => {
    const customImg = resolveCustomPawnImage(color);
    if (customImg) {
      return (
        <image
          href={customImg}
          x={x}
          y={y}
          width={size}
          height={size}
          preserveAspectRatio="xMidYMid meet"
          opacity={opacity}
          className={className}
        />
      );
    }
    return (
      <svg
        x={x}
        y={y}
        width={size}
        height={size}
        viewBox="0 0 100 100"
        opacity={opacity}
        className={className}
      >
        {renderPawnSvgInner(color, activePawnShapeStyle, `brd_${uidKey}`)}
      </svg>
    );
  };
  const resolvedBoardImage = resolveAssetUrl(
    boardDesign?.boardImageUrl &&
      !boardDesign.boardImageUrl.endsWith('assets/aistudio/moroccan_board.png') &&
      !boardDesign.boardImageUrl.endsWith('assets/aistudio/862466679_1430005298608667_1940363463135543086_n_981d44ee.webp')
      ? boardDesign.boardImageUrl
      : UPLOADED_BOARD_IMAGE_URL
  );
  const activeColor = PLAYER_ORDER[gameState.currentTurnIndex];
  const isMyTurn = myColors.includes(activeColor) && gameState.status === 'PLAYING';
  const canPlayerAttemptMove =
    isMyTurn && (gameState.diceRoll !== null || (gameState.pendingBonus || 0) > 0);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => setIsMobileViewport(window.innerWidth < 640);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Compute exact legal moves for the current rolled dice / pending bonus
  const effectiveLegalMoves = useMemo(() => {
    if (
      gameState.status === 'PLAYING' &&
      (gameState.diceRoll !== null || gameState.pendingBonus > 0)
    ) {
      return getValidMovesForCurrentState(gameState);
    }
    if (legalMoves && legalMoves.length > 0) {
      return legalMoves;
    }
    if (gameState.currentLegalMoves && gameState.currentLegalMoves.length > 0) {
      return gameState.currentLegalMoves;
    }
    return [];
  }, [legalMoves, gameState]);

  // Spoiler-free under-glow eligibility (syncUnderGlowWithoutSpoilingCapture):
  // Illuminate ALL pawns that have any available step for the current rolled dice/bonus number
  // WITHOUT filtering down to mandatory captures, so the killer pawn is never spoiled ahead of clicking!
  const eligiblePawnKeys = useMemo(() => {
    const keys = new Set<string>();
    const hasActiveRollNumber =
      gameState.status === 'PLAYING' &&
      !hasMovingPawns &&
      !isRollingDice &&
      !(onBoardDice?.visible && onBoardDice?.isRolling) &&
      (gameState.diceRoll !== null || (gameState.pendingBonus || 0) > 0);
    if (!hasActiveRollNumber) return keys;
    const rawAvailableMoves = getUnfilteredMovesForCurrentState(gameState);
    const sourceMoves = rawAvailableMoves.length > 0 ? rawAvailableMoves : effectiveLegalMoves;
    for (const move of sourceMoves) {
      keys.add(`${move.color}:${move.pawnIndex}`);
    }
    return keys;
  }, [
    gameState,
    hasMovingPawns,
    isRollingDice,
    onBoardDice?.visible,
    onBoardDice?.isRolling,
    effectiveLegalMoves,
  ]);

  // 1. Explicit override angle (e.g. 0: default upright, or deliberate 90, 180, 270)
  // 2. Otherwise deliberate player orientation color (ONLY if explicitly passed)
  // 3. By default: strictly 0deg (authentic upright Moroccan Parchisi board).
  const explicitDegrees = rotationDegrees !== undefined ? rotationDegrees : null;
  const deliberatePlayerRotation = playerOrientationColor
    ? (BOARD_ROTATION_BY_COLOR[playerOrientationColor] ?? 0)
    : 0;
  const baseArtworkRotation = artworkRotation ?? 0;

  const totalRotation =
    explicitDegrees !== null
      ? ((explicitDegrees % 360) + 360) % 360
      : ((baseArtworkRotation + deliberatePlayerRotation) % 360 + 360) % 360;

  // Group active pawns by their board position so 2 pawns on the same cell sit neatly in the two cell circles
  const pawnsByPos = new Map<
    string,
    Array<{ color: PlayerColor; pawnIndex: number; pos: number }>
  >();
  for (const color of PLAYER_ORDER) {
    gameState.pawns[color].forEach((pos, pawnIndex) => {
      if (pos !== -1) {
        // Skip pawns currently hopping step-by-step; they are rendered in the dedicated animating layer
        const isHopping = Boolean(
          animatingPawns?.some((ap) => ap.color === color && ap.pawnIndex === pawnIndex)
        );
        if (isHopping) return;

        const key = `${pos}`;
        const arr = pawnsByPos.get(key) || [];
        arr.push({ color, pawnIndex, pos });
        pawnsByPos.set(key, arr);
      }
    });
  }

  const cornerReactionPositionClasses: Record<PlayerColor, string> = {
    green: 'top-[12%] left-[12%]',
    yellow: 'top-[12%] right-[12%]',
    red: 'bottom-[12%] left-[12%]',
    blue: 'bottom-[12%] right-[12%]',
  };

  const jewelGradIdByColor: Record<PlayerColor, string> = {
    yellow: 'pawn-jewel-yellow',
    blue: 'pawn-jewel-blue',
    red: 'pawn-jewel-red',
    green: 'pawn-jewel-green',
  };

  const jewelBorderByColor: Record<PlayerColor, string> = {
    yellow: '#78350F',
    blue: '#0F172A',
    red: '#450A0A',
    green: '#022C22',
  };

  return (
    <div className="w-full max-w-[min(100%,660px)] aspect-square mx-auto rounded-xl overflow-hidden shadow-[0_12px_40px_rgba(0,0,0,0.7)] border-2 border-amber-900/60 bg-[#140D08] select-none relative shrink-0">
      <div
        className="w-full h-full relative origin-center"
        style={
          totalRotation !== 0
            ? {
                transform: `rotate(${totalRotation}deg)`,
                transformOrigin: '50% 50%',
              }
            : undefined
        }
      >
        {/* Always render the uploaded board image as the exact board design (100% faithful proportions) */}
        <img
          src={resolvedBoardImage}
          width={2048}
          height={2048}
          alt="لوحة البارشيسي المغربي"
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full block object-fill pointer-events-none select-none"
        />

        {/* Unified 1000x1000 Interactive SVG Board & Pawns */}
        <svg
          viewBox="0 0 1000 1000"
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-0 w-full h-full block"
          aria-label="لوحة البارشيسي المغربي التراثية التفاعلية"
        >
          <defs>
            {/* 3D Royal Moroccan Jewel Cabochon Gradients for Pawns */}
            <radialGradient id="pawn-jewel-yellow" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="35%" stopColor="#F59E0B" />
              <stop offset="75%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#78350F" />
            </radialGradient>

            <radialGradient id="pawn-jewel-blue" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#BAE6FD" />
              <stop offset="35%" stopColor="#3B82F6" />
              <stop offset="75%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#0F172A" />
            </radialGradient>

            <radialGradient id="pawn-jewel-red" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FECACA" />
              <stop offset="35%" stopColor="#EF4444" />
              <stop offset="75%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#450A0A" />
            </radialGradient>

            <radialGradient id="pawn-jewel-green" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#BBF7D0" />
              <stop offset="35%" stopColor="#10B981" />
              <stop offset="75%" stopColor="#059669" />
              <stop offset="100%" stopColor="#022C22" />
            </radialGradient>

            {/* Sunken Socket Gradients for Empty Pawns in Home Nest */}
            <radialGradient id="nest-socket-red" cx="45%" cy="45%" r="65%">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="55%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#050810" />
            </radialGradient>
            <radialGradient id="nest-socket-yellow" cx="45%" cy="45%" r="65%">
              <stop offset="0%" stopColor="#2E1A0F" />
              <stop offset="55%" stopColor="#1C0E07" />
              <stop offset="100%" stopColor="#0B0502" />
            </radialGradient>
            <radialGradient id="nest-socket-green" cx="45%" cy="45%" r="65%">
              <stop offset="0%" stopColor="#2E1A0F" />
              <stop offset="55%" stopColor="#1C0E07" />
              <stop offset="100%" stopColor="#0B0502" />
            </radialGradient>
            <radialGradient id="nest-socket-blue" cx="45%" cy="45%" r="65%">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="55%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#050810" />
            </radialGradient>

            <linearGradient id="pawn-brass-base" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="35%" stopColor="#D4AF37" />
              <stop offset="70%" stopColor="#9A7B1C" />
              <stop offset="100%" stopColor="#5B4018" />
            </linearGradient>

            {/* Glowing Aura Filters & Translucent Open Color Under-Glow Gradients */}
            <filter id="pawn-glow-emerald" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <filter id="pawn-glow-ruby" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
            <radialGradient id="pawn-open-glow-green" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={PAWN_GLOW_COLORS.green.hex} stopOpacity="0" />
              <stop offset="45%" stopColor={PAWN_GLOW_COLORS.green.hex} stopOpacity="0" />
              <stop offset="66%" stopColor={PAWN_GLOW_COLORS.green.hex} stopOpacity="0.16" />
              <stop offset="84%" stopColor={PAWN_GLOW_COLORS.green.hex} stopOpacity="0" />
              <stop offset="100%" stopColor={PAWN_GLOW_COLORS.green.hex} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="pawn-open-glow-yellow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={PAWN_GLOW_COLORS.yellow.hex} stopOpacity="0" />
              <stop offset="45%" stopColor={PAWN_GLOW_COLORS.yellow.hex} stopOpacity="0" />
              <stop offset="66%" stopColor={PAWN_GLOW_COLORS.yellow.hex} stopOpacity="0.16" />
              <stop offset="84%" stopColor={PAWN_GLOW_COLORS.yellow.hex} stopOpacity="0" />
              <stop offset="100%" stopColor={PAWN_GLOW_COLORS.yellow.hex} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="pawn-open-glow-blue" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={PAWN_GLOW_COLORS.blue.hex} stopOpacity="0" />
              <stop offset="45%" stopColor={PAWN_GLOW_COLORS.blue.hex} stopOpacity="0" />
              <stop offset="66%" stopColor={PAWN_GLOW_COLORS.blue.hex} stopOpacity="0.16" />
              <stop offset="84%" stopColor={PAWN_GLOW_COLORS.blue.hex} stopOpacity="0" />
              <stop offset="100%" stopColor={PAWN_GLOW_COLORS.blue.hex} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="pawn-open-glow-red" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={PAWN_GLOW_COLORS.red.hex} stopOpacity="0" />
              <stop offset="45%" stopColor={PAWN_GLOW_COLORS.red.hex} stopOpacity="0" />
              <stop offset="66%" stopColor={PAWN_GLOW_COLORS.red.hex} stopOpacity="0.16" />
              <stop offset="84%" stopColor={PAWN_GLOW_COLORS.red.hex} stopOpacity="0" />
              <stop offset="100%" stopColor={PAWN_GLOW_COLORS.red.hex} stopOpacity="0" />
            </radialGradient>
            {/* Open-center translucent under-glow gradients for dice-eligible pawns (0.03 -> 0.34 -> 0.12 -> 0) */}
            <radialGradient id="pawn-under-glow-green" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={PAWN_GLOW_COLORS.green.hex} stopOpacity="0.03" />
              <stop offset="26%" stopColor={PAWN_GLOW_COLORS.green.hex} stopOpacity="0.03" />
              <stop offset="56%" stopColor={PAWN_GLOW_COLORS.green.hex} stopOpacity="0.34" />
              <stop offset="76%" stopColor={PAWN_GLOW_COLORS.green.hex} stopOpacity="0.12" />
              <stop offset="100%" stopColor={PAWN_GLOW_COLORS.green.hex} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="pawn-under-glow-yellow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={PAWN_GLOW_COLORS.yellow.hex} stopOpacity="0.03" />
              <stop offset="26%" stopColor={PAWN_GLOW_COLORS.yellow.hex} stopOpacity="0.03" />
              <stop offset="56%" stopColor={PAWN_GLOW_COLORS.yellow.hex} stopOpacity="0.34" />
              <stop offset="76%" stopColor={PAWN_GLOW_COLORS.yellow.hex} stopOpacity="0.12" />
              <stop offset="100%" stopColor={PAWN_GLOW_COLORS.yellow.hex} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="pawn-under-glow-blue" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={PAWN_GLOW_COLORS.blue.hex} stopOpacity="0.03" />
              <stop offset="26%" stopColor={PAWN_GLOW_COLORS.blue.hex} stopOpacity="0.03" />
              <stop offset="56%" stopColor={PAWN_GLOW_COLORS.blue.hex} stopOpacity="0.34" />
              <stop offset="76%" stopColor={PAWN_GLOW_COLORS.blue.hex} stopOpacity="0.12" />
              <stop offset="100%" stopColor={PAWN_GLOW_COLORS.blue.hex} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="pawn-under-glow-red" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={PAWN_GLOW_COLORS.red.hex} stopOpacity="0.03" />
              <stop offset="26%" stopColor={PAWN_GLOW_COLORS.red.hex} stopOpacity="0.03" />
              <stop offset="56%" stopColor={PAWN_GLOW_COLORS.red.hex} stopOpacity="0.34" />
              <stop offset="76%" stopColor={PAWN_GLOW_COLORS.red.hex} stopOpacity="0.12" />
              <stop offset="100%" stopColor={PAWN_GLOW_COLORS.red.hex} stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Four Corner Home Bases: Interactive Nest Pawns */}
          {PLAYER_ORDER.map((color) => {
            const pawnCount = gameState.pawns[color]?.length ?? 0;
            if (pawnCount === 0) return null;

            return Array.from({ length: pawnCount }, (_, pawnIdx) => {
              const pt = getEffectiveNestCoordinate(color, pawnIdx, gameState.gameModeType);
              const isHopping = Boolean(
                animatingPawns?.some((ap) => ap.color === color && ap.pawnIndex === pawnIdx)
              );
              const isInNest = gameState.pawns[color][pawnIdx] === -1 && !isHopping;
              const isOwnControlledColor =
                isColorControlledByActivePlayer(gameState, color) && myColors.includes(color);
              const isCoopTeammateExit =
                gameState.gameModeType === '2v2_team' &&
                effectiveLegalMoves.some(
                  (m) => m.color === color && m.pawnIndex === pawnIdx && m.from === -1
                );
              const isInteractive = Boolean(
                canPlayerAttemptMove && (isOwnControlledColor || isCoopTeammateExit)
              );

              // If the pawn is released from home, show a subtle translucent ring on the glossy corner pad
              if (!isInNest) {
                return (
                  <g key={`corner-empty-${color}-${pawnIdx}`} className="pointer-events-none">
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={30}
                      fill="rgba(0,0,0,0.22)"
                      stroke="rgba(255,255,255,0.45)"
                      strokeWidth={2}
                    />
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={11}
                      fill="rgba(255,255,255,0.25)"
                    />
                  </g>
                );
              }

              const nestPawnSize = getNestPawnSize(pawnSize, isMobileViewport, color);
              const nestGlowPalette = PAWN_GLOW_COLORS[color] || PAWN_GLOW_COLORS.blue;
              const isOwnFocusCandidate = myColors.includes(color);
              const isSelectedNestPawn = Boolean(
                selectedPawn && selectedPawn.color === color && selectedPawn.pawnIndex === pawnIdx
              );
              const isEligibleNestPawn = eligiblePawnKeys.has(`${color}:${pawnIdx}`);
              const canClickNestPawn = isInteractive || isOwnFocusCandidate;

              // Render the nest pawn with under-glow strictly when eligible for the current rolled dice number
              return (
                <g
                  key={`corner-pawn-${color}-${pawnIdx}`}
                  className={`pawn-svg-node${isEligibleNestPawn ? ' has-dice-move-glow' : ''}${
                    isSelectedNestPawn ? ' is-selected' : ''
                  }`}
                  data-pawn-color={color}
                  data-highlight-state={
                    isSelectedNestPawn ? 'selected' : isEligibleNestPawn ? 'eligible' : 'neutral'
                  }
                  onPointerDown={() => {
                    if (!isInteractive) return;
                    focusSelectedPawn(color, pawnIdx, 1600);
                  }}
                  onClick={() => {
                    if (isInteractive) {
                      focusSelectedPawn(color, pawnIdx, 1600);
                      onSelectMove(color, pawnIdx);
                      return;
                    }
                    if (isOwnFocusCandidate) {
                      if (isSelectedNestPawn) {
                        setSelectedPawn(null);
                      } else {
                        focusSelectedPawn(color, pawnIdx);
                      }
                    }
                  }}
                  style={
                    {
                      cursor: canClickNestPawn ? 'pointer' : 'default',
                      pointerEvents: canClickNestPawn ? 'auto' : 'none',
                      '--ring-rgb': CHAMALI_RING_RGB[color] || CHAMALI_RING_RGB.yellow,
                      '--under-glow-rgb':
                        CHAMALI_UNDER_GLOW_RGB[color] || CHAMALI_UNDER_GLOW_RGB.yellow,
                    } as React.CSSProperties
                  }
                >
                  {/* Open-center translucent under-glow underneath pawn (ONLY on pawns eligible for current dice) */}
                  <circle
                    cx={pt.cx}
                    cy={pt.cy + Math.round(nestPawnSize * 0.06)}
                    r={Math.round(nestPawnSize * 0.72)}
                    fill={`url(#pawn-under-glow-${color})`}
                    stroke={nestGlowPalette.hex}
                    strokeOpacity={0.58}
                    strokeWidth={1.8}
                    className="pointer-events-none pawn-svg-under-glow"
                  />

                  {/* Expanding pulsing outer halo wave on the selected pawn while awaiting movement */}
                  {isSelectedNestPawn && (
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={Math.round(nestPawnSize * 0.6)}
                      fill="none"
                      stroke={nestGlowPalette.hex}
                      strokeOpacity={0.8}
                      strokeWidth={2.4}
                      className="pawn-svg-pulse-halo"
                    />
                  )}

                  {/* Hollow open-center ring (active when selected) */}
                  <circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r={Math.round(nestPawnSize * 0.56)}
                    fill={`url(#pawn-open-glow-${color})`}
                    stroke={nestGlowPalette.hex}
                    strokeOpacity={0.78}
                    strokeWidth={2}
                    className="pointer-events-none pawn-svg-open-ring"
                  />

                  {/* Modern Faceted Metallic-Gold Pawn Piece (Above open ring, pulses gently when selected) */}
                  <g className="pawn-svg-piece">
                    {renderBoardPawn(
                      color,
                      pt.cx - nestPawnSize / 2,
                      pt.cy - nestPawnSize / 2,
                      nestPawnSize,
                      `nest_${color}_${pawnIdx}`,
                      1,
                      'pointer-events-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.72)]'
                    )}
                  </g>

                  {/* Touch Target for mobile phone taps */}
                  <circle cx={pt.cx} cy={pt.cy} r={Math.max(44, Math.round(nestPawnSize * 0.54))} fill="transparent" />
                </g>
              );
            });
          })}

          {/* Active Pawns on the 68 Track Squares, 4 Colored Home Lanes, and Central Goal Triangles */}
          {Array.from(pawnsByPos.entries()).map(([posKey, occupants]) => {
            const pos = Number(posKey);

            return occupants.map((occ, occIdx) => {
              const { color, pawnIndex } = occ;
              const routeColor: PlayerColor =
                gameState.gameModeType === '1v1_classic'
                  ? color === 'blue' || color === 'yellow'
                    ? 'blue'
                    : 'green'
                  : color;
              const cfg = COLOR_CONFIG[routeColor];
              const isInGoalTriangle = pos === cfg.homePitch;

              const pt = getCellCenterCoordinates(
                pos,
                color,
                pawnIndex,
                occIdx,
                occupants.length,
                gameState.gameModeType
              );
              const cx = pt.cx;
              const cy = pt.cy;

              // Prevent duplicate rendering & flickering: hide static pawn while in transit during animation
              const isPawnInTransit = animatingPawns?.some(
                (ap) => ap.color === color && ap.pawnIndex === pawnIndex
              );
              if (isPawnInTransit) {
                return null;
              }

              const isSelectable = Boolean(
                canPlayerAttemptMove &&
                  !isInGoalTriangle &&
                  isColorControlledByActivePlayer(gameState, color) &&
                  myColors.includes(color)
              );

              const trackPawnSize = getTrackPawnSize(
                occupants.length,
                isInGoalTriangle,
                pawnSize,
                isMobileViewport,
                color,
                gameState.gameModeType
              );
              const badgeTopOffset = Math.round(trackPawnSize * 0.42) + 8;
              const trackGlowPalette = PAWN_GLOW_COLORS[color] || PAWN_GLOW_COLORS.blue;
              const isOwnFocusTrackPawn = !isInGoalTriangle && myColors.includes(color);
              const isSelectedTrackPawn = Boolean(
                selectedPawn && selectedPawn.color === color && selectedPawn.pawnIndex === pawnIndex
              );
              const isEligibleTrackPawn = !isInGoalTriangle && eligiblePawnKeys.has(`${color}:${pawnIndex}`);
              const canClickTrackPawn = isSelectable || isOwnFocusTrackPawn;

              return (
                <g
                  key={`track-pawn-${color}-${pawnIndex}`}
                  className={`pawn-svg-node${isEligibleTrackPawn ? ' has-dice-move-glow' : ''}${
                    isSelectedTrackPawn ? ' is-selected' : ''
                  }`}
                  data-pawn-color={color}
                  data-highlight-state={
                    isSelectedTrackPawn ? 'selected' : isEligibleTrackPawn ? 'eligible' : 'neutral'
                  }
                  onPointerDown={() => {
                    if (!isSelectable) return;
                    focusSelectedPawn(color, pawnIndex, 1600);
                  }}
                  onClick={() => {
                    if (isSelectable) {
                      focusSelectedPawn(color, pawnIndex, 1600);
                      onSelectMove(color, pawnIndex);
                      return;
                    }
                    if (isOwnFocusTrackPawn) {
                      if (isSelectedTrackPawn) {
                        setSelectedPawn(null);
                      } else {
                        focusSelectedPawn(color, pawnIndex);
                      }
                    }
                  }}
                  style={
                    {
                      cursor: canClickTrackPawn ? 'pointer' : 'default',
                      pointerEvents: canClickTrackPawn ? 'auto' : 'none',
                      '--ring-rgb': CHAMALI_RING_RGB[color] || CHAMALI_RING_RGB.yellow,
                      '--under-glow-rgb':
                        CHAMALI_UNDER_GLOW_RGB[color] || CHAMALI_UNDER_GLOW_RGB.yellow,
                    } as React.CSSProperties
                  }
                >
                  {/* Open-center translucent under-glow underneath track pawn (ONLY on pawns eligible for current dice) */}
                  <circle
                    cx={cx}
                    cy={cy + Math.round(trackPawnSize * 0.06)}
                    r={Math.round(trackPawnSize * 0.7)}
                    fill={`url(#pawn-under-glow-${color})`}
                    stroke={trackGlowPalette.hex}
                    strokeOpacity={0.58}
                    strokeWidth={1.8}
                    className="pointer-events-none pawn-svg-under-glow"
                  />

                  {/* Expanding pulsing outer halo wave on the selected pawn while awaiting movement */}
                  {isSelectedTrackPawn && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={Math.round(trackPawnSize * 0.58)}
                      fill="none"
                      stroke={trackGlowPalette.hex}
                      strokeOpacity={0.82}
                      strokeWidth={2.4}
                      className="pawn-svg-pulse-halo"
                    />
                  )}

                  {/* Hollow open-center ring behind track pawn (active when selected) */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={Math.round(trackPawnSize * 0.54)}
                    fill={`url(#pawn-open-glow-${color})`}
                    stroke={trackGlowPalette.hex}
                    strokeOpacity={0.78}
                    strokeWidth={2}
                    className="pointer-events-none pawn-svg-open-ring"
                  />

                  {/* Modern Faceted Metallic-Gold Pawn Piece (Above open ring, pulses gently when selected) */}
                  <g className="pawn-svg-piece">
                    {renderBoardPawn(
                      color,
                      cx - trackPawnSize / 2,
                      cy - trackPawnSize / 2,
                      trackPawnSize,
                      `trk_${color}_${pawnIndex}`,
                      1,
                      'pointer-events-none drop-shadow-[0_4px_7px_rgba(0,0,0,0.78)]'
                    )}
                  </g>

                  {/* Guard Emblem if this pawn is L3ASSAS (The Guard) */}
                  {gameState.guardColor === color && (
                    <g transform={`translate(${cx - 9}, ${cy - badgeTopOffset})`}>
                      <rect width="18" height="11" rx="3" fill="#D97706" stroke="#FEF08A" strokeWidth="1" />
                      <text x="9" y="8" fontSize="6.5" fontWeight="bold" fill="#000" textAnchor="middle">
                        عساس
                      </text>
                    </g>
                  )}

                  {/* Team Badge in 2v2 mode */}
                  {gameState.gameModeType === '2v2_team' && gameState.teamAssignments && (
                    <g transform={`translate(${cx - 8}, ${cy - badgeTopOffset + 1})`}>
                      <rect
                        width="16"
                        height="10"
                        rx="2"
                        fill={gameState.teamAssignments[color] === 1 ? '#059669' : '#DC2626'}
                        stroke="#FEF08A"
                        strokeWidth="0.8"
                      />
                      <text x="8" y="7.5" fontSize="6.5" fontWeight="black" fill="#FFF" textAnchor="middle">
                        T{gameState.teamAssignments[color]}
                      </text>
                    </g>
                  )}

                  {/* Touch Target for mobile phone taps (non-overlapping when sharing a cell) */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={
                      occupants.length >= 3
                        ? Math.max(15, Math.round(trackPawnSize * 0.44))
                        : occupants.length === 2
                        ? Math.min(22, Math.round(trackPawnSize * 0.48))
                        : Math.max(24, Math.round(trackPawnSize * 0.52))
                    }
                    fill="transparent"
                  />
                </g>
              );
            });
          })}

          {/* Active Player Corner Base Halo (Smooth, prominent visual turn indicator) */}
          {(() => {
            if (gameState.status !== 'PLAYING') return null;
            const haloCornerColor: PlayerColor =
              gameState.gameModeType === '1v1_classic'
                ? activeColor === 'blue' || activeColor === 'yellow'
                  ? 'blue'
                  : 'green'
                : activeColor;
            const cornerBox = CORNER_BOX_BY_COLOR[haloCornerColor];
            if (!cornerBox) return null;
            return (
              <g className="transition-all duration-500 ease-in-out pointer-events-none">
                <rect
                  x={cornerBox.x}
                  y={cornerBox.y}
                  width={cornerBox.w}
                  height={cornerBox.h}
                  rx={28}
                  fill={COLOR_CONFIG[haloCornerColor].hex}
                  fillOpacity={0.08}
                  stroke={COLOR_CONFIG[haloCornerColor].hex}
                  strokeWidth={5.5}
                  strokeDasharray="14 7"
                  className="animate-pulse"
                  style={{
                    filter: `drop-shadow(0 0 12px ${COLOR_CONFIG[haloCornerColor].hex})`,
                  }}
                />
                <rect
                  x={cornerBox.x + 4}
                  y={cornerBox.y + 4}
                  width={cornerBox.w - 8}
                  height={cornerBox.h - 8}
                  rx={24}
                  fill="none"
                  stroke="#FDE68A"
                  strokeWidth={1.5}
                  opacity={0.7}
                />
              </g>
            );
          })()}

          {/* Dedicated Serpentine Snake-Motion Animating Pawns Layer */}
          {animatingPawns &&
            animatingPawns.map((ap) => {
              const fallbackPt = ap.isRanedGoal
                ? { cx: 500, cy: 500 }
                : getCellCenterCoordinates(
                    ap.currentCell,
                    ap.color,
                    ap.pawnIndex,
                    0,
                    1,
                    gameState.gameModeType
                  );
              const pt =
                !ap.isRanedGoal && typeof ap.snakeX === 'number' && typeof ap.snakeY === 'number'
                  ? { cx: ap.snakeX, cy: ap.snakeY }
                  : fallbackPt;
              const glowPalette = PAWN_GLOW_COLORS[ap.color] || PAWN_GLOW_COLORS.blue;

              if (ap.isRanedGoal) {
                // Goal-scoring celebration animation for pawn named Raned inside the central net (الشبكة at cx: 500, cy: 500)
                const mult = PAWN_SIZE_MULTIPLIERS[pawnSize || 'normal'] || 1.0;
                const ranedSize = Math.round((isMobileViewport ? 80 : 76) * mult * PAWN_COLOR_SCALE[ap.color]);
                return (
                  <g key={`anim-raned-goal-${ap.color}-${ap.pawnIndex}`} className="pointer-events-none">
                    {/* Golden central net celebration shockwaves */}
                    <circle
                      cx={500}
                      cy={500}
                      r={58}
                      fill="none"
                      stroke="#FBBF24"
                      strokeWidth={3}
                      strokeDasharray="6 3"
                      className="animate-spin opacity-80"
                      style={{ animationDuration: '4s' }}
                    />
                    <circle
                      cx={500}
                      cy={500}
                      r={42}
                      fill="#F59E0B"
                      fillOpacity={0.35}
                      stroke="#FEF08A"
                      strokeWidth={2.5}
                      className="animate-pulse"
                    />
                    {/* Raned Pawn Sprite centered in the goal net (الشبكة) */}
                    {renderBoardPawn(
                      ap.color,
                      500 - ranedSize / 2,
                      500 - ranedSize / 2 - 2,
                      ranedSize,
                      `raned_${ap.color}_${ap.pawnIndex}`,
                      1,
                      'drop-shadow-[0_12px_24px_rgba(251,191,36,0.9)] transition-transform duration-300'
                    )}
                    {/* Visual Goal Celebration Badge Aligned Above the Net */}
                    <g transform="translate(500, 436)" className="animate-bounce">
                      <rect
                        x={-95}
                        y={-18}
                        width={190}
                        height={34}
                        rx={17}
                        fill="#1C1008"
                        stroke="#F59E0B"
                        strokeWidth={2.5}
                        className="drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]"
                      />
                      <text
                        x={0}
                        y={4}
                        textAnchor="middle"
                        fill="#FEF08A"
                        fontSize={13}
                        fontWeight="bold"
                        letterSpacing="0.5px"
                      >
                        ⚽ راند فـ الشبكة! GOAL! 🥅
                      </text>
                    </g>
                  </g>
                );
              }

              const animPawnSize = getAnimPawnSize(pawnSize, isMobileViewport, ap.color);
              const trailPts = ap.trailPoints || [];
              const motionMode: PawnMotionMode = ap.motionMode || 'normal';
              const isSnakeImagination =
                motionMode === 'snake-imagination' ||
                motionMode === 'snake-capture' ||
                motionMode === 'slither-20';
              const strike = ap.snakeStrike;

              // Snake Head Strike phase parameters (0 -> 1 over ~360ms on capture square)
              const strikeP = strike ? Math.max(0, Math.min(1, strike.progress)) : 0;
              const victimScale =
                strikeP < 0.35
                  ? 1
                  : Math.max(0.05, 1 - ((strikeP - 0.35) / 0.48) * 0.95);
              const victimOpacity =
                strikeP < 0.38
                  ? 1
                  : Math.max(0, 1 - (strikeP - 0.38) / 0.42);
              const victimShakeX =
                strike && strikeP < 0.42 ? Math.sin(strikeP * Math.PI * 14) * 3 : 0;
              const lungeOffset =
                strikeP < 0.46
                  ? -34 + (strikeP / 0.46) * 38
                  : strikeP < 0.68
                    ? 4
                    : 4 - ((strikeP - 0.68) / 0.32) * 18;
              const jawAngle =
                strikeP < 0.38
                  ? 10 + Math.sin((strikeP / 0.38) * Math.PI * 0.5) * 20
                  : strikeP < 0.46
                    ? 30 * (1 - (strikeP - 0.38) / 0.08)
                    : 0;
              const headOpacity =
                strikeP < 0.12
                  ? strikeP / 0.12
                  : strikeP > 0.72
                    ? Math.max(0, 1 - (strikeP - 0.72) / 0.28)
                    : 1;
              const impactProgress =
                strike && strikeP >= 0.42
                  ? Math.min(1, (strikeP - 0.42) / 0.58)
                  : 0;

              return (
                <g
                  key={`anim-pawn-${ap.color}-${ap.pawnIndex}`}
                  data-pawn-color={ap.color}
                  className={`pointer-events-none pawn-svg-node is-moving${
                    isSnakeImagination ? ' pawn-snake-glow' : ''
                  }`}
                  style={
                    {
                      '--pawn-glow-rgba': glowPalette.rgba,
                      '--pawn-glow-hex': glowPalette.hex,
                      '--ring-rgb': CHAMALI_RING_RGB[ap.color] || CHAMALI_RING_RGB.yellow,
                    } as React.CSSProperties
                  }
                >
                  {/* Soft blurred fading snake-imagination trail dots (capture or 20-step moves only) */}
                  {isSnakeImagination &&
                    trailPts.map((tp, tIdx) => (
                      <circle
                        key={`snake-trail-${tp.id ?? tIdx}`}
                        cx={tp.cx}
                        cy={tp.cy}
                        r={10.5}
                        fill={glowPalette.hex}
                        className="snake-svg-trail-dot"
                      />
                    ))}

                  {/* Active hollow open-center translucent ring underneath the moving pawn */}
                  <circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r={Math.round(animPawnSize * 0.6)}
                    fill={`url(#pawn-open-glow-${ap.color})`}
                    stroke={glowPalette.hex}
                    strokeOpacity={0.92}
                    strokeWidth={2.2}
                    className="pawn-svg-open-ring"
                  />

                  {/* Captured victim pawn shrinking inside the jaws during Snake Head Strike */}
                  {strike && victimOpacity > 0.02 && (
                    <g
                      transform={`translate(${strike.x + victimShakeX}, ${strike.y}) scale(${victimScale.toFixed(3)})`}
                      opacity={victimOpacity}
                    >
                      {renderBoardPawn(
                        strike.victimColor,
                        -animPawnSize / 2,
                        -animPawnSize / 2 - 2,
                        animPawnSize,
                        `victim_${strike.victimColor}_${ap.pawnIndex}`,
                        1,
                        'drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]'
                      )}
                    </g>
                  )}

                  {/* Moving pawn sprite (briefly tucked into the serpent strike lunge at apex, visible otherwise) */}
                  {(!strike || strikeP > 0.56) &&
                    renderBoardPawn(
                      ap.color,
                      pt.cx - animPawnSize / 2,
                      pt.cy - animPawnSize / 2 - 3,
                      animPawnSize,
                      `anim_${ap.color}_${ap.pawnIndex}`,
                      strike ? Math.min(1, (strikeP - 0.56) / 0.28) : 1,
                      'drop-shadow-[0_8px_16px_rgba(0,0,0,0.85)]'
                    )}

                  {/* Sculpted Neon Serpent Head Strike biting the opponent pawn on the capture square */}
                  {strike && headOpacity > 0.02 && (
                    <g
                      transform={`translate(${strike.x}, ${strike.y}) rotate(${strike.angleDeg.toFixed(1)}) translate(${lungeOffset.toFixed(1)}, 0)`}
                      opacity={headOpacity}
                    >
                      {/* Forked Crimson-Gold Tongue flicking ahead during lunge */}
                      {strikeP < 0.46 && (
                        <path
                          d="M 16 0 L 34 0 M 34 0 L 42 -5 M 34 0 L 42 5"
                          fill="none"
                          stroke="#FB7185"
                          strokeWidth={2.6}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}

                      {/* Lower Jaw (hinged at rear, snaps upward onto victim) */}
                      <g transform={`rotate(${jawAngle.toFixed(1)})`}>
                        <path
                          d="M -26 4 Q -6 22 22 9 Q 10 2 -24 2 Z"
                          fill={glowPalette.hex}
                          stroke="#0F172A"
                          strokeWidth={2.2}
                        />
                        <path
                          d="M -20 5 Q -4 16 17 8"
                          fill="none"
                          stroke="#FBBF24"
                          strokeWidth={1.6}
                          strokeOpacity={0.9}
                        />
                        {/* Lower Fangs */}
                        <polygon points="10,4 14,5 12,-3" fill="#FFFBEB" stroke="#0F172A" strokeWidth={0.8} />
                        <polygon points="3,4 7,5 5,-1" fill="#FFFBEB" stroke="#0F172A" strokeWidth={0.8} />
                      </g>

                      {/* Upper Jaw / Serpent Crown (hinged at rear, snaps downward onto victim) */}
                      <g transform={`rotate(${(-jawAngle).toFixed(1)})`}>
                        <path
                          d="M -28 -2 Q -10 -25 25 -8 Q 28 -3 22 1 L -24 1 Z"
                          fill={glowPalette.hex}
                          stroke="#0F172A"
                          strokeWidth={2.4}
                        />
                        {/* Royal Golden Crest Trim */}
                        <path
                          d="M -22 -5 Q -6 -19 20 -7"
                          fill="none"
                          stroke="#FBBF24"
                          strokeWidth={2.2}
                          strokeLinecap="round"
                        />
                        {/* Upper Fangs */}
                        <polygon points="12,-1 17,-2 14,9" fill="#FFFBEB" stroke="#0F172A" strokeWidth={0.9} />
                        <polygon points="4,-1 8,-2 6,7" fill="#FFFBEB" stroke="#0F172A" strokeWidth={0.9} />
                        {/* Fierce Glowing Amber Eye */}
                        <ellipse cx={-2} cy={-9} rx={5.2} ry={3.4} fill="#FEF08A" stroke="#0F172A" strokeWidth={1.4} />
                        <ellipse cx={-1} cy={-9} rx={1.6} ry={3} fill="#0F172A" />
                        {/* Nostril glint */}
                        <circle cx={15} cy={-6} r={1.4} fill="#0F172A" />
                      </g>
                    </g>
                  )}

                  {/* Bite Apex Neon Impact Shockwave Ring */}
                  {strike && impactProgress > 0 && impactProgress < 1 && (
                    <g opacity={1 - impactProgress}>
                      <circle
                        cx={strike.x}
                        cy={strike.y}
                        r={16 + impactProgress * 46}
                        fill="none"
                        stroke={glowPalette.hex}
                        strokeWidth={4.5 * (1 - impactProgress * 0.6)}
                      />
                      <circle
                        cx={strike.x}
                        cy={strike.y}
                        r={10 + impactProgress * 32}
                        fill="none"
                        stroke="#FEF08A"
                        strokeWidth={2.5 * (1 - impactProgress * 0.5)}
                      />
                    </g>
                  )}
                </g>
              );
            })}
        </svg>




        {/* Real-time Emoji Reaction Overlay above each player's corner */}
        {PLAYER_ORDER.map((cornerColor) => {
          const latestForCorner = [...activeReactions]
            .reverse()
            .find((r) => r.colors.includes(cornerColor));
          if (!latestForCorner) return null;

          return (
            <div
              key={`board-rx-${cornerColor}-${latestForCorner.id}`}
              className={`pointer-events-none absolute z-30 ${cornerReactionPositionClasses[cornerColor]} animate-emoji-reaction flex flex-col items-center`}
              style={
                totalRotation !== 0
                  ? {
                      transform: `rotate(-${totalRotation}deg)`,
                      transformOrigin: 'center center',
                    }
                  : undefined
              }
            >
              <div
                className="px-3 py-1.5 rounded-2xl bg-slate-950/95 border-2 shadow-2xl flex items-center gap-2"
                style={{ borderColor: COLOR_CONFIG[cornerColor].hex }}
              >
                {latestForCorner.playerAvatar && (
                  latestForCorner.playerAvatar.startsWith('data:') ||
                  latestForCorner.playerAvatar.startsWith('http') ||
                  latestForCorner.playerAvatar.startsWith('/') ? (
                    <img
                      src={latestForCorner.playerAvatar}
                      alt=""
                      className="w-5 h-5 rounded-full object-cover border border-amber-400 shrink-0"
                    />
                  ) : (
                    <span className="text-base leading-none shrink-0">
                      {latestForCorner.playerAvatar}
                    </span>
                  )
                )}
                <span className="text-2xl sm:text-3xl leading-none">{latestForCorner.emoji}</span>
                <span className="text-xs font-extrabold text-white max-w-[84px] sm:max-w-[96px] truncate">
                  {latestForCorner.playerName}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {/* Centered 3D Realistic Dice on the Moroccan Game Table (Glides smoothly from active dock -> center -> back to active dock) */}
      {onBoardDice?.visible && (
        <div
          key={`on-board-dice-${onBoardDice.rollKey}`}
          data-testid="centered-board-dice-overlay"
          className="absolute inset-0 z-30 pointer-events-none flex items-center justify-center overflow-visible"
        >
          <div
            className={onBoardDice.isExiting ? 'dice-dock-exit' : 'dice-dock-enter'}
            style={
              {
                '--dice-ox': `${diceOriginOffset?.x ?? 0}px`,
                '--dice-oy': `${diceOriginOffset?.y ?? 120}px`,
                '--dice-arc-y': (diceOriginOffset?.y ?? 120) < 0 ? '14px' : '-14px',
              } as React.CSSProperties
            }
          >
            <RealisticDice3D
              value={onBoardDice.value}
              pendingBonus={0}
              isRolling={onBoardDice.isRolling}
              isMyTurn={Boolean(isMyTurn)}
              disabled={true}
              onRoll={() => {}}
              lang={lang}
              activeColorHex={COLOR_CONFIG[activeColor]?.hex}
              size="board"
              skin={activeDiceSkin}
            />
          </div>
        </div>
      )}
    </div>
  );
};
