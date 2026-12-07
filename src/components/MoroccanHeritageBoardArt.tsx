import React from 'react';
import {
  PlayerColor,
  PLAYER_ORDER,
  COLOR_CONFIG,
  SAFE_SQUARES,
} from '../shared/parchisiEngine';
import {
  getTrackSquareGeometry,
  getHomeLaneGeometry,
  getNestPawnCoordinates,
} from './MoroccanBoard';

/**
 * Generates an SVG path for an authentic Moroccan 8-pointed star (Khatam Suleyman).
 */
export function getEightPointStarPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a1 = (i * Math.PI) / 4 - Math.PI / 2;
    const a2 = a1 + Math.PI / 8;
    const x1 = cx + outerR * Math.cos(a1);
    const y1 = cy + outerR * Math.sin(a1);
    const x2 = cx + innerR * Math.cos(a2);
    const y2 = cy + innerR * Math.sin(a2);
    pts.push(`${x1.toFixed(1)},${y1.toFixed(1)}`);
    pts.push(`${x2.toFixed(1)},${y2.toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

interface MoroccanHeritageBoardArtProps {
  activeTurnColor?: PlayerColor;
  isGamePlaying?: boolean;
  counterRotation?: number;
}

export const MoroccanHeritageBoardArt: React.FC<MoroccanHeritageBoardArtProps> = ({
  activeTurnColor,
  isGamePlaying,
  counterRotation = 0,
}) => {
  const cornerBoxes: Record<PlayerColor, { x: number; y: number; w: number; h: number }> = {
    blue: { x: 14, y: 14, w: 333, h: 332 },
    yellow: { x: 651, y: 14, w: 337, h: 332 },
    red: { x: 14, y: 651, w: 333, h: 337 },
    green: { x: 651, y: 651, w: 337, h: 337 },
  };

  const cornerLabels: Record<PlayerColor, { title: string; subtitle: string; hex: string }> = {
    blue: { title: 'فاس الزرقاء', subtitle: 'الأزرق الملكي', hex: '#1D4ED8' },
    yellow: { title: 'مراكش الحمراء', subtitle: 'الأصفر الذهبي', hex: '#EAB308' },
    red: { title: 'الرباط العريقة', subtitle: 'الأحمر الياقوتي', hex: '#DC2626' },
    green: { title: 'شفشاون الخضراء', subtitle: 'الأخضر الزمردي', hex: '#15803D' },
  };

  return (
    <g id="moroccan-heritage-board-art">
      <defs>
        {/* 1. Deep Carved Cedar Wood Gradients */}
        <linearGradient id="cedar-frame-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#25160E" />
          <stop offset="35%" stopColor="#382115" />
          <stop offset="65%" stopColor="#2A180F" />
          <stop offset="100%" stopColor="#1B0F09" />
        </linearGradient>

        <linearGradient id="cedar-inner-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#2B1A12" />
          <stop offset="50%" stopColor="#3F2519" />
          <stop offset="100%" stopColor="#22140D" />
        </linearGradient>

        {/* 2. Antique Moroccan Brass & Gold Leaf Gradients */}
        <linearGradient id="antique-brass-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="25%" stopColor="#D4AF37" />
          <stop offset="50%" stopColor="#9A7B1C" />
          <stop offset="75%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>

        <linearGradient id="gold-leaf-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="40%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>

        {/* 3. Hand-Glazed Porcelain & Terracotta Tile Gradients */}
        <linearGradient id="tile-parchment" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#F8F6F0" />
          <stop offset="85%" stopColor="#EFECE3" />
          <stop offset="100%" stopColor="#E4DFD3" />
        </linearGradient>

        <linearGradient id="tile-safe-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="50%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#FDE68A" />
        </linearGradient>

        {/* 4. Royal Jewel Gradients for the 4 Home Corridors */}
        <linearGradient id="lane-yellow-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="40%" stopColor="#EAB308" />
          <stop offset="100%" stopColor="#CA8A04" />
        </linearGradient>

        <linearGradient id="lane-blue-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="40%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>

        <linearGradient id="lane-red-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FCA5A5" />
          <stop offset="40%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#B91C1C" />
        </linearGradient>

        <linearGradient id="lane-green-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#86EFAC" />
          <stop offset="40%" stopColor="#16A34A" />
          <stop offset="100%" stopColor="#15803D" />
        </linearGradient>

        {/* 5. Authentic Moroccan 8-Pointed Star Zellige Patterns for Each Player's Corner */}
        {/* Blue Corner: Fez Cobalt & Bone White Zellige */}
        <pattern
          id="zellige-blue-pattern"
          width="50"
          height="50"
          patternUnits="userSpaceOnUse"
        >
          <rect width="50" height="50" fill="#0C1F4A" />
          <path
            d={getEightPointStarPath(25, 25, 18, 9)}
            fill="#1D4ED8"
            stroke="#93C5FD"
            strokeWidth="0.8"
          />
          <path
            d={getEightPointStarPath(25, 25, 8, 4)}
            fill="#F8FAFC"
            stroke="#D4AF37"
            strokeWidth="0.6"
          />
          <path
            d={getEightPointStarPath(0, 0, 10, 5)}
            fill="#3B82F6"
            stroke="#60A5FA"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(50, 0, 10, 5)}
            fill="#3B82F6"
            stroke="#60A5FA"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(0, 50, 10, 5)}
            fill="#3B82F6"
            stroke="#60A5FA"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(50, 50, 10, 5)}
            fill="#3B82F6"
            stroke="#60A5FA"
            strokeWidth="0.5"
          />
          <circle cx="25" cy="25" r="2.2" fill="#D4AF37" />
        </pattern>

        {/* Yellow Corner: Marrakesh Saffron Gold & Ochre Zellige */}
        <pattern
          id="zellige-yellow-pattern"
          width="50"
          height="50"
          patternUnits="userSpaceOnUse"
        >
          <rect width="50" height="50" fill="#451A03" />
          <path
            d={getEightPointStarPath(25, 25, 18, 9)}
            fill="#D97706"
            stroke="#FDE68A"
            strokeWidth="0.8"
          />
          <path
            d={getEightPointStarPath(25, 25, 8, 4)}
            fill="#FEF3C7"
            stroke="#92400E"
            strokeWidth="0.6"
          />
          <path
            d={getEightPointStarPath(0, 0, 10, 5)}
            fill="#F59E0B"
            stroke="#FBBF24"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(50, 0, 10, 5)}
            fill="#F59E0B"
            stroke="#FBBF24"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(0, 50, 10, 5)}
            fill="#F59E0B"
            stroke="#FBBF24"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(50, 50, 10, 5)}
            fill="#F59E0B"
            stroke="#FBBF24"
            strokeWidth="0.5"
          />
          <circle cx="25" cy="25" r="2.2" fill="#78350F" />
        </pattern>

        {/* Red Corner: Casablanca Ruby & Terracotta Zellige */}
        <pattern
          id="zellige-red-pattern"
          width="50"
          height="50"
          patternUnits="userSpaceOnUse"
        >
          <rect width="50" height="50" fill="#3B0707" />
          <path
            d={getEightPointStarPath(25, 25, 18, 9)}
            fill="#B91C1C"
            stroke="#FCA5A5"
            strokeWidth="0.8"
          />
          <path
            d={getEightPointStarPath(25, 25, 8, 4)}
            fill="#FEE2E2"
            stroke="#7F1D1D"
            strokeWidth="0.6"
          />
          <path
            d={getEightPointStarPath(0, 0, 10, 5)}
            fill="#DC2626"
            stroke="#EF4444"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(50, 0, 10, 5)}
            fill="#DC2626"
            stroke="#EF4444"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(0, 50, 10, 5)}
            fill="#DC2626"
            stroke="#EF4444"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(50, 50, 10, 5)}
            fill="#DC2626"
            stroke="#EF4444"
            strokeWidth="0.5"
          />
          <circle cx="25" cy="25" r="2.2" fill="#D4AF37" />
        </pattern>

        {/* Green Corner: Chefchaouen Emerald & Andalusian Zellige */}
        <pattern
          id="zellige-green-pattern"
          width="50"
          height="50"
          patternUnits="userSpaceOnUse"
        >
          <rect width="50" height="50" fill="#022C22" />
          <path
            d={getEightPointStarPath(25, 25, 18, 9)}
            fill="#047857"
            stroke="#86EFAC"
            strokeWidth="0.8"
          />
          <path
            d={getEightPointStarPath(25, 25, 8, 4)}
            fill="#D1FAE5"
            stroke="#064E3B"
            strokeWidth="0.6"
          />
          <path
            d={getEightPointStarPath(0, 0, 10, 5)}
            fill="#059669"
            stroke="#10B981"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(50, 0, 10, 5)}
            fill="#059669"
            stroke="#10B981"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(0, 50, 10, 5)}
            fill="#059669"
            stroke="#10B981"
            strokeWidth="0.5"
          />
          <path
            d={getEightPointStarPath(50, 50, 10, 5)}
            fill="#059669"
            stroke="#10B981"
            strokeWidth="0.5"
          />
          <circle cx="25" cy="25" r="2.2" fill="#D4AF37" />
        </pattern>
      </defs>

      {/* ================= 1. CARVED CEDAR WOOD BOARD BACKDROP & OUTER FRAME ================= */}
      <rect x="0" y="0" width="1000" height="1000" fill="url(#cedar-frame-grad)" />

      {/* Fine Antique Brass Inlay Border */}
      <rect
        x="6"
        y="6"
        width="988"
        height="988"
        fill="none"
        stroke="url(#antique-brass-grad)"
        strokeWidth="2.5"
        rx="2"
      />
      <rect
        x="12"
        y="12"
        width="976"
        height="976"
        fill="none"
        stroke="#170D08"
        strokeWidth="1.5"
      />

      {/* Four Antique Brass Filigree Corner Brackets */}
      {/* Top-Left Bracket */}
      <path
        d="M 6 6 L 50 6 L 36 20 L 20 20 L 20 36 L 6 50 Z"
        fill="url(#antique-brass-grad)"
        stroke="#5B4018"
        strokeWidth="0.8"
      />
      <circle cx="16" cy="16" r="3.5" fill="#5B4018" />
      <circle cx="16" cy="16" r="1.8" fill="#FDE68A" />

      {/* Top-Right Bracket */}
      <path
        d="M 994 6 L 950 6 L 964 20 L 980 20 L 980 36 L 994 50 Z"
        fill="url(#antique-brass-grad)"
        stroke="#5B4018"
        strokeWidth="0.8"
      />
      <circle cx="984" cy="16" r="3.5" fill="#5B4018" />
      <circle cx="984" cy="16" r="1.8" fill="#FDE68A" />

      {/* Bottom-Left Bracket */}
      <path
        d="M 6 994 L 50 994 L 36 980 L 20 980 L 20 964 L 6 950 Z"
        fill="url(#antique-brass-grad)"
        stroke="#5B4018"
        strokeWidth="0.8"
      />
      <circle cx="16" cy="984" r="3.5" fill="#5B4018" />
      <circle cx="16" cy="984" r="1.8" fill="#FDE68A" />

      {/* Bottom-Right Bracket */}
      <path
        d="M 994 994 L 950 994 L 964 980 L 980 980 L 980 964 L 994 950 Z"
        fill="url(#antique-brass-grad)"
        stroke="#5B4018"
        strokeWidth="0.8"
      />
      <circle cx="984" cy="984" r="3.5" fill="#5B4018" />
      <circle cx="984" cy="984" r="1.8" fill="#FDE68A" />

      {/* ================= 2. THE 4 PLAYER HOME CORNERS (ZELLIGE RIAD BASES) ================= */}
      {PLAYER_ORDER.map((color) => {
        const box = cornerBoxes[color];
        const meta = cornerLabels[color];
        const isCurrentTurn = isGamePlaying && activeTurnColor === color;
        const patternId = `zellige-${color}-pattern`;

        return (
          <g key={`riad-base-${color}`} id={`riad-base-${color}`}>
            {/* Outer carved cedar frame for this corner */}
            <rect
              x={box.x}
              y={box.y}
              width={box.w}
              height={box.h}
              fill="url(#cedar-inner-grad)"
              stroke="#1C0F0A"
              strokeWidth="2"
            />

            {/* Inset Zellige Ceramic Mosaic Tile Surface */}
            <rect
              x={box.x + 8}
              y={box.y + 8}
              width={box.w - 16}
              height={box.h - 16}
              fill={`url(#${patternId})`}
              stroke="url(#antique-brass-grad)"
              strokeWidth="2.5"
              rx="4"
            />

            {/* Inner Antique Brass Filigree Border */}
            <rect
              x={box.x + 14}
              y={box.y + 14}
              width={box.w - 28}
              height={box.h - 28}
              fill="none"
              stroke="url(#antique-brass-grad)"
              strokeWidth="1.2"
              strokeDasharray="8 4"
              opacity="0.8"
            />

            {/* Central Moroccan Riad Horseshoe Arch & Calligraphy Medallion */}
            <g
              transform={`translate(${box.x + box.w / 2}, ${box.y + box.h / 2})`}
              className="pointer-events-none select-none"
            >
              {/* Central Riad Arch Medallion Background */}
              <circle
                cx="0"
                cy="0"
                r="52"
                fill="#120B07"
                stroke="url(#antique-brass-grad)"
                strokeWidth="2.5"
              />
              <circle
                cx="0"
                cy="0"
                r="46"
                fill={meta.hex}
                fillOpacity="0.88"
                stroke="#FDE68A"
                strokeWidth="1.5"
              />

              {/* 8-Pointed Golden Star Rosette Inlay */}
              <path
                d={getEightPointStarPath(0, 0, 42, 21)}
                fill="none"
                stroke="url(#antique-brass-grad)"
                strokeWidth="1.5"
              />

              {/* Moroccan Arabic Calligraphy Name */}
              <text
                x="0"
                y="-6"
                textAnchor="middle"
                fill="#FFFBEB"
                fontSize="17"
                fontWeight="900"
                fontFamily="'Cairo', sans-serif"
                style={{
                  filter: 'drop-shadow(0px 2px 3px rgba(0,0,0,0.85))',
                }}
              >
                {meta.subtitle}
              </text>
              <text
                x="0"
                y="15"
                textAnchor="middle"
                fill="#FDE68A"
                fontSize="11"
                fontWeight="700"
                fontFamily="'Tajawal', sans-serif"
                opacity="0.9"
              >
                {meta.title}
              </text>
            </g>

            {/* Active Turn Corner Halo Frame */}
            {isCurrentTurn && (
              <rect
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                fill="none"
                stroke="url(#antique-brass-grad)"
                strokeWidth="5"
                rx="4"
                style={{
                  filter: `drop-shadow(0 0 10px ${COLOR_CONFIG[color].hex})`,
                }}
              />
            )}

            {/* 4 Corner Pawn Pedestals (Dais) for Pawns when in the Nest */}
            {getNestPawnCoordinates(color).map((pt, pIdx) => (
              <g key={`nest-dais-${color}-${pIdx}`}>
                {/* Stepped Antique Brass Ring */}
                <circle
                  cx={pt.cx}
                  cy={pt.cy}
                  r="29"
                  fill="#1E120A"
                  stroke="url(#antique-brass-grad)"
                  strokeWidth="3"
                />
                <circle
                  cx={pt.cx}
                  cy={pt.cy}
                  r="24"
                  fill="#0F0906"
                  stroke="#5B4018"
                  strokeWidth="1.2"
                />
                {/* Inner Miniature Star of Solomon */}
                <path
                  d={getEightPointStarPath(pt.cx, pt.cy, 18, 9)}
                  fill={meta.hex}
                  fillOpacity="0.25"
                  stroke="url(#antique-brass-grad)"
                  strokeWidth="1"
                />
                <circle cx={pt.cx} cy={pt.cy} r="3" fill="#D4AF37" />
              </g>
            ))}
          </g>
        );
      })}

      {/* ================= 3. THE 68 TRACK TILES (GLAZED ZELLIGE PATH) ================= */}
      {Array.from({ length: 68 }, (_, idx) => idx + 1).map((cell) => {
        const box = getTrackSquareGeometry(cell);
        const isSafe = SAFE_SQUARES.includes(cell);

        // Identify Start and Entry Squares for distinctive Moroccan styling
        const isYellowStart = cell === 5;
        const isBlueStart = cell === 22;
        const isRedStart = cell === 39;
        const isGreenStart = cell === 56;
        const isStartSquare = isYellowStart || isBlueStart || isRedStart || isGreenStart;

        const isYellowEntry = cell === 68;
        const isBlueEntry = cell === 17;
        const isRedEntry = cell === 34;
        const isGreenEntry = cell === 51;
        const isEntrySquare = isYellowEntry || isBlueEntry || isRedEntry || isGreenEntry;

        const startColor = isYellowStart
          ? '#EAB308'
          : isBlueStart
          ? '#2563EB'
          : isRedStart
          ? '#DC2626'
          : isGreenStart
          ? '#16A34A'
          : undefined;

        const entryColor = isYellowEntry
          ? '#EAB308'
          : isBlueEntry
          ? '#2563EB'
          : isRedEntry
          ? '#DC2626'
          : isGreenEntry
          ? '#16A34A'
          : undefined;

        return (
          <g key={`track-tile-${cell}`} id={`track-tile-${cell}`}>
            {/* Tile Base */}
            <rect
              x={box.x}
              y={box.y}
              width={box.w}
              height={box.h}
              fill={isSafe ? 'url(#tile-safe-grad)' : 'url(#tile-parchment)'}
              stroke="#4A3423"
              strokeWidth="1"
            />
            {/* Inner Ceramic Bevel */}
            <rect
              x={box.x + 1.2}
              y={box.y + 1.2}
              width={Math.max(1, box.w - 2.4)}
              height={Math.max(1, box.h - 2.4)}
              fill="none"
              stroke={isSafe ? '#D4AF37' : '#FFFFFF'}
              strokeWidth="0.8"
              opacity="0.75"
            />

            {/* Special Moroccan Safe Square Medallion with Dual Alignment Circles for Blocks */}
            {isSafe && (
              <g className="pointer-events-none select-none">
                {/* Center 8-Pointed Star of Safety */}
                <path
                  d={getEightPointStarPath(box.cx, box.cy, 12, 6)}
                  fill="url(#antique-brass-grad)"
                  stroke="#78350F"
                  strokeWidth="0.8"
                />

                {/* Left/Top Circle for Pawn 1 */}
                <circle
                  cx={box.w > box.h ? box.cx - 20 : box.cx}
                  cy={box.w > box.h ? box.cy : box.cy - 20}
                  r="11"
                  fill="none"
                  stroke="#78350F"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                  opacity="0.6"
                />

                {/* Right/Bottom Circle for Pawn 2 */}
                <circle
                  cx={box.w > box.h ? box.cx + 20 : box.cx}
                  cy={box.w > box.h ? box.cy : box.cy + 20}
                  r="11"
                  fill="none"
                  stroke="#78350F"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                  opacity="0.6"
                />
              </g>
            )}

            {/* Start Exit Gate Marking (5, 22, 39, 56) */}
            {isStartSquare && startColor && (
              <g className="pointer-events-none select-none">
                <rect
                  x={box.x + 3}
                  y={box.y + 3}
                  width={box.w - 6}
                  height={box.h - 6}
                  fill="none"
                  stroke={startColor}
                  strokeWidth="2"
                  rx="2"
                />
              </g>
            )}

            {/* Home Entry Gateway Marker (17, 34, 51, 68) */}
            {isEntrySquare && entryColor && (
              <g className="pointer-events-none select-none">
                <rect
                  x={box.x + 2}
                  y={box.y + 2}
                  width={box.w - 4}
                  height={box.h - 4}
                  fill={entryColor}
                  fillOpacity="0.18"
                  stroke={entryColor}
                  strokeWidth="2"
                />
              </g>
            )}

            {/* Legible Arabic / Western Number Stamp - always counter-rotated to remain upright */}
            <text
              x={box.cx}
              y={box.cy + 4.5}
              textAnchor="middle"
              fill={isSafe ? '#5B3709' : '#2A1B10'}
              fontSize={box.w < 38 || box.h < 38 ? '10' : '12'}
              fontWeight="900"
              fontFamily="'Cairo', sans-serif"
              className="pointer-events-none select-none tabular-nums"
              transform={counterRotation ? `rotate(${counterRotation} ${box.cx} ${box.cy})` : undefined}
              style={{
                filter: 'drop-shadow(0px 1px 1px rgba(255,255,255,0.7))',
              }}
            >
              {cell}
            </text>
          </g>
        );
      })}

      {/* ================= 4. THE 4 COLORED HOME LANES (7 STEPS EACH) ================= */}
      {PLAYER_ORDER.map((color) => {
        const gradId = `lane-${color}-grad`;
        const cfg = COLOR_CONFIG[color];

        return (
          <g key={`home-lane-${color}`} id={`home-lane-${color}`}>
            {Array.from({ length: 7 }, (_, stepIdx) => {
              const step = stepIdx + 1; // 1..7
              const box = getHomeLaneGeometry(color, step);
              const isThreshold = step === 7;

              return (
                <g key={`lane-cell-${color}-${step}`}>
                  {/* Glazed Royal Jewel Tile */}
                  <rect
                    x={box.x}
                    y={box.y}
                    width={box.w}
                    height={box.h}
                    fill={`url(#${gradId})`}
                    stroke="#1C120C"
                    strokeWidth="1.2"
                  />
                  {/* Gold Filigree Inlay Border */}
                  <rect
                    x={box.x + 2}
                    y={box.y + 2}
                    width={Math.max(1, box.w - 4)}
                    height={Math.max(1, box.h - 4)}
                    fill="none"
                    stroke="#FFFBEB"
                    strokeWidth="1"
                    opacity="0.75"
                  />

                  {/* Concentric Pawn Dais Target inside each home step */}
                  <circle
                    cx={box.cx}
                    cy={box.cy}
                    r={isThreshold ? 15 : 12}
                    fill="#180F0A"
                    fillOpacity="0.25"
                    stroke="#FFFBEB"
                    strokeWidth="1.2"
                  />

                  {/* Threshold Star on Final 7th Step leading to center */}
                  {isThreshold ? (
                    <path
                      d={getEightPointStarPath(box.cx, box.cy, 12, 6)}
                      fill="#FFFBEB"
                      stroke="#78350F"
                      strokeWidth="0.8"
                    />
                  ) : (
                    /* Inward Directional Arrow */
                    <circle cx={box.cx} cy={box.cy} r="3" fill="#FFFBEB" opacity="0.9" />
                  )}
                </g>
              );
            })}
          </g>
        );
      })}

      {/* ================= 5. THE CENTRAL SANCTUARY: AUTHENTIC TANGIER FOOTBALL PITCH ================= */}
      <g id="central-sanctuary">
        {/* Carved Dark Cedar Foundation Frame */}
        <rect
          x="394"
          y="394"
          width="212"
          height="212"
          fill="url(#cedar-inner-grad)"
          stroke="#170D08"
          strokeWidth="3"
        />

        {/* Outer Antique Brass Inlay Border */}
        <rect
          x="398"
          y="398"
          width="204"
          height="204"
          fill="#0D2E1A"
          stroke="url(#antique-brass-grad)"
          strokeWidth="3"
          rx="3"
        />

        {/* Authentic Green Football Field ("FOOTBALL MATCH 2025") */}
        <g id="football-pitch" className="pointer-events-none select-none">
          {/* Grass Field with Subtle Alternating Mow Stripes */}
          <rect x="402" y="402" width="196" height="196" fill="#1C6B38" />
          <rect x="402" y="416" width="196" height="28" fill="#227D42" opacity="0.6" />
          <rect x="402" y="472" width="196" height="28" fill="#227D42" opacity="0.6" />
          <rect x="402" y="528" width="196" height="28" fill="#227D42" opacity="0.6" />
          <rect x="402" y="584" width="196" height="14" fill="#227D42" opacity="0.6" />

          {/* White Outer Touchlines */}
          <rect
            x="408"
            y="408"
            width="184"
            height="184"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2"
          />

          {/* Center Halfway Line */}
          <line x1="408" y1="500" x2="592" y2="500" stroke="#FFFFFF" strokeWidth="2" />

          {/* Center Circle & Spot */}
          <circle cx="500" cy="500" r="26" fill="none" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="500" cy="500" r="3" fill="#FFFFFF" />

          {/* Top Goal Area & Penalty Box */}
          <rect
            x="456"
            y="408"
            width="88"
            height="36"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
          <rect
            x="474"
            y="408"
            width="52"
            height="16"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          {/* Top Goal Net */}
          <rect
            x="482"
            y="400"
            width="36"
            height="8"
            fill="#FFFFFF"
            fillOpacity="0.3"
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          {/* Top Penalty Arc */}
          <path
            d="M 482 444 A 20 20 0 0 0 518 444"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.6"
          />

          {/* Bottom Goal Area & Penalty Box */}
          <rect
            x="456"
            y="556"
            width="88"
            height="36"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
          <rect
            x="474"
            y="576"
            width="52"
            height="16"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          {/* Bottom Goal Net */}
          <rect
            x="482"
            y="592"
            width="36"
            height="8"
            fill="#FFFFFF"
            fillOpacity="0.3"
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
          {/* Bottom Penalty Arc */}
          <path
            d="M 482 556 A 20 20 0 0 1 518 556"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.6"
          />

          {/* Four Corner Flag Arcs */}
          <path d="M 408 416 A 8 8 0 0 0 416 408" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
          <path d="M 584 408 A 8 8 0 0 0 592 416" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
          <path d="M 408 584 A 8 8 0 0 1 416 592" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
          <path d="M 592 584 A 8 8 0 0 0 584 592" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />

          {/* Vertical Sideline Inscription: "FOOTBALL • MATCH • 2025" */}
          <text
            x="418"
            y="500"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="8"
            fontWeight="900"
            fontFamily="sans-serif"
            letterSpacing="2"
            transform="rotate(-90 418 500)"
            opacity="0.9"
          >
            FOOTBALL • MATCH • 2025
          </text>

          {/* Center Soccer Ball */}
          <circle cx="500" cy="500" r="13" fill="#FFFFFF" stroke="#000000" strokeWidth="1.2" />
          {/* Soccer Ball Black Pentagons */}
          <polygon
            points="500,496 504,499 502,504 498,504 496,499"
            fill="#111827"
          />
          <circle cx="493" cy="495" r="2.2" fill="#111827" />
          <circle cx="507" cy="495" r="2.2" fill="#111827" />
          <circle cx="495" cy="506" r="2.2" fill="#111827" />
          <circle cx="505" cy="506" r="2.2" fill="#111827" />
        </g>

        {/* Goal Finish Circles for the 4 Color Final Pawns */}
        {/* Yellow Goal: Right (572, 500) */}
        <circle cx="572" cy="500" r="14" fill="#0F0905" stroke="#FBBF24" strokeWidth="2" opacity="0.8" />
        {/* Blue Goal: Top (500, 428) */}
        <circle cx="500" cy="428" r="14" fill="#0F0905" stroke="#60A5FA" strokeWidth="2" opacity="0.8" />
        {/* Red Goal: Left (428, 500) */}
        <circle cx="428" cy="500" r="14" fill="#0F0905" stroke="#F87171" strokeWidth="2" opacity="0.8" />
        {/* Green Goal: Bottom (500, 572) */}
        <circle cx="500" cy="572" r="14" fill="#0F0905" stroke="#34D399" strokeWidth="2" opacity="0.8" />
      </g>
    </g>
  );
};
