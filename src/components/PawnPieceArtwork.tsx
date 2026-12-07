import React from 'react';
import type { PlayerColor } from '../shared/parchisiEngine';
import type { PawnShapeStyle } from '../shared/appConfigTypes';

/**
 * Exact 4 core Parchisi player colors in display order:
 * Green (أخضر), Yellow (أصفر), Blue (أزرق), Red (أحمر).
 */
export const CORE_PAWN_COLORS_ORDER: PlayerColor[] = ['green', 'yellow', 'blue', 'red'];

export const CORE_PAWN_COLOR_LABELS_AR: Record<PlayerColor, string> = {
  green: 'أخضر',
  yellow: 'أصفر',
  blue: 'أزرق',
  red: 'أحمر',
};

interface CoreFacetPalette {
  specular: string;
  bright: string;
  mid: string;
  deep: string;
  shadow: string;
  innerRim: string;
  emblemOutline: string;
}

/**
 * Strictly preserves the 4 core Parchisi player colors with high contrast and crisp readability:
 * Green (أخضر), Yellow (أصفر), Blue (أزرق), Red (أحمر).
 */
const CORE_PALETTES: Record<PlayerColor, CoreFacetPalette> = {
  green: {
    specular: '#ECFDF5',
    bright: '#34D399',
    mid: '#10B981',
    deep: '#047857',
    shadow: '#022C22',
    innerRim: '#A7F3D0',
    emblemOutline: '#052E16',
  },
  yellow: {
    specular: '#FEFCE8',
    bright: '#FDE047',
    mid: '#F59E0B',
    deep: '#B45309',
    shadow: '#652B06',
    innerRim: '#FEF08A',
    emblemOutline: '#451A03',
  },
  blue: {
    specular: '#EFF6FF',
    bright: '#60A5FA',
    mid: '#2563EB',
    deep: '#1D4ED8',
    shadow: '#172554',
    innerRim: '#BFDBFE',
    emblemOutline: '#0F172A',
  },
  red: {
    specular: '#FEF2F2',
    bright: '#F87171',
    mid: '#DC2626',
    deep: '#991B1B',
    shadow: '#450A0A',
    innerRim: '#FECACA',
    emblemOutline: '#450A0A',
  },
};

function regularPolygonPoints(
  sides: number,
  cx: number,
  cy: number,
  radius: number,
  rotationDeg = -90
): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const rad = ((rotationDeg + (360 / sides) * i) * Math.PI) / 180;
    pts.push(`${(cx + radius * Math.cos(rad)).toFixed(2)},${(cy + radius * Math.sin(rad)).toFixed(2)}`);
  }
  return pts.join(' ');
}

function starPolygonPoints(
  pointsCount: number,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  rotationDeg = -90
): string {
  const pts: string[] = [];
  for (let i = 0; i < pointsCount * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const rad = ((rotationDeg + (180 / pointsCount) * i) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(rad)).toFixed(2)},${(cy + r * Math.sin(rad)).toFixed(2)}`);
  }
  return pts.join(' ');
}

// Octagon chassis geometry
const OUTER_OCT_POINTS = regularPolygonPoints(8, 50, 50, 47, -67.5);
const MID_GOLD_OCT_POINTS = regularPolygonPoints(8, 50, 50, 42.5, -67.5);
const INNER_OCT_POINTS = regularPolygonPoints(8, 50, 50, 38.5, -67.5);
const INNER_HAIRLINE_OCT_POINTS = regularPolygonPoints(8, 50, 50, 35.5, -67.5);

// Hexagon chassis geometry
const OUTER_HEX_POINTS = regularPolygonPoints(6, 50, 50, 47, -90);
const MID_HEX_POINTS = regularPolygonPoints(6, 50, 50, 42.5, -90);
const INNER_HEX_POINTS = regularPolygonPoints(6, 50, 50, 38.5, -90);

// Upright smooth-cornered equilateral triangle paths (for triangular_prism)
const UPRIGHT_TRI_OUTER =
  'M44.5,11.5 Q50,2.5 55.5,11.5 L92,76.5 Q97,85.5 86.5,85.5 L13.5,85.5 Q3,85.5 8,76.5 Z';
const UPRIGHT_TRI_INNER =
  'M46,20.5 Q50,13.5 54,20.5 L83,72.5 Q87,79.5 79,79.5 L21,79.5 Q13,79.5 17,72.5 Z';

// Inverted smooth-cornered triangular crest paths (for rif_falcon & atlas_wolf)
const INVERTED_TRI_OUTER =
  'M14,13.5 L86,13.5 Q96,13.5 91,22.5 L55.5,87.5 Q50,96.5 44.5,87.5 L9,22.5 Q4,13.5 14,13.5 Z';
const INVERTED_TRI_INNER =
  'M20,20.5 L80,20.5 Q87.5,20.5 83.5,27.5 L54,79.5 Q50,86.5 46,79.5 L16.5,27.5 Q12.5,20.5 20,20.5 Z';

// Heraldic Shield paths (for heraldic_shield)
const SHIELD_OUTER =
  'M50,6 L87,16.5 L83.5,54 C80.5,73.5 65.5,86.5 50,94 C34.5,86.5 19.5,73.5 16.5,54 L13,16.5 Z';
const SHIELD_INNER =
  'M50,14 L79.5,22.5 L76.5,53 C74,68.5 62,79.5 50,86 C38,79.5 26,68.5 23.5,53 L20.5,22.5 Z';

/**
 * Pure SVG geometry inside a 0 0 100 100 coordinate space.
 * Combines Moroccan/royal/zellige/Fassi sets with distinct circular, octagonal, triangular,
 * hexagonal, heraldic shield, and wildlife/animal emblem sets across all 4 core player colors.
 */
export function renderPawnSvgInner(
  color: PlayerColor,
  shapeStyle: PawnShapeStyle = 'faceted_medallion',
  uidPrefix = 'pawn'
): React.ReactNode {
  const pal = CORE_PALETTES[color] || CORE_PALETTES.blue;
  const gGoldRing = `${uidPrefix}_gr`;
  const gGoldBevel = `${uidPrefix}_gb`;
  const gBody = `${uidPrefix}_bd`;
  const gSheen = `${uidPrefix}_sh`;
  const gIvory = `${uidPrefix}_iv`;

  const sharedDefs = (
    <defs>
      {/* Brushed Metallic Gold Rim Gradient */}
      <linearGradient id={gGoldRing} x1="12%" y1="6%" x2="88%" y2="94%">
        <stop offset="0%" stopColor="#FFFBE0" />
        <stop offset="22%" stopColor="#F8D568" />
        <stop offset="50%" stopColor="#C98A14" />
        <stop offset="76%" stopColor="#FCE181" />
        <stop offset="100%" stopColor="#7A4906" />
      </linearGradient>

      {/* Inner Beveled Metallic Gold Accent Gradient */}
      <linearGradient id={gGoldBevel} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFBEB" />
        <stop offset="44%" stopColor="#EAB308" />
        <stop offset="100%" stopColor="#7C4A07" />
      </linearGradient>

      {/* Warm Fassi Glazed Ivory Gradient */}
      <linearGradient id={gIvory} x1="12%" y1="8%" x2="88%" y2="92%">
        <stop offset="0%" stopColor="#FFFDF7" />
        <stop offset="45%" stopColor="#F8EDD6" />
        <stop offset="85%" stopColor="#DFCAA4" />
        <stop offset="100%" stopColor="#B89B6A" />
      </linearGradient>

      {/* Core Player Color Faceted Jewel Gradient */}
      <radialGradient id={gBody} cx="34%" cy="28%" r="72%">
        <stop offset="0%" stopColor={pal.bright} />
        <stop offset="48%" stopColor={pal.mid} />
        <stop offset="86%" stopColor={pal.deep} />
        <stop offset="100%" stopColor={pal.shadow} />
      </radialGradient>

      {/* Crisp Top-Left Specular Glint */}
      <linearGradient id={gSheen} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.54" />
        <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
      </linearGradient>
    </defs>
  );

  // 1. Circular Royal Golden-Rimmed Medallion Chassis
  const circularChassis = (
    <>
      <circle cx="50" cy="50" r="46.5" fill={`url(#${gGoldRing})`} stroke="#451A03" strokeWidth="1.7" />
      <circle cx="50" cy="50" r="42.4" fill="none" stroke="#FFF8DC" strokeOpacity="0.55" strokeWidth="1" />
      <circle cx="50" cy="50" r="39" fill={`url(#${gBody})`} stroke={pal.shadow} strokeWidth="1.6" />
      {/* Subtle cabochon specular arc */}
      <path
        d="M23,36 A30,30 0 0,1 67,22 A29,29 0 0,0 26,41 Z"
        fill={pal.specular}
        fillOpacity="0.42"
      />
      <circle
        cx="50"
        cy="50"
        r="35.6"
        fill="none"
        stroke={`url(#${gGoldBevel})`}
        strokeWidth="1.15"
        strokeOpacity="0.78"
      />
    </>
  );

  // 2. Octagonal Golden-Rimmed Chassis (Classic Zellige Octagon)
  const octagonalChassis = (
    <>
      <polygon
        points={OUTER_OCT_POINTS}
        fill={`url(#${gGoldRing})`}
        stroke="#451A03"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <polygon
        points={MID_GOLD_OCT_POINTS}
        fill="none"
        stroke="#FFF8DC"
        strokeOpacity="0.55"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <polygon
        points={INNER_OCT_POINTS}
        fill={`url(#${gBody})`}
        stroke={pal.shadow}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <polygon points="50,14 66,21 50,50" fill={pal.bright} fillOpacity="0.38" />
      <polygon points="50,14 34,21 50,50" fill={pal.specular} fillOpacity="0.4" />
      <polygon points="85,65 66,79 50,50" fill={pal.shadow} fillOpacity="0.42" />
      <polygon points="66,79 34,79 50,50" fill={pal.shadow} fillOpacity="0.48" />
      <polygon
        points={INNER_HAIRLINE_OCT_POINTS}
        fill="none"
        stroke={`url(#${gGoldBevel})`}
        strokeWidth="1.15"
        strokeOpacity="0.82"
        strokeLinejoin="round"
      />
    </>
  );

  // 3. Inverted Triangular Crest Chassis (for Wildlife/Predator Emblems)
  const invertedTriangleChassis = (
    <>
      <path
        d={INVERTED_TRI_OUTER}
        fill={`url(#${gGoldRing})`}
        stroke="#451A03"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d={INVERTED_TRI_INNER}
        fill={`url(#${gBody})`}
        stroke={pal.shadow}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <polygon points="20,21 50,21 50,50" fill={pal.specular} fillOpacity="0.3" />
      <polygon points="50,21 80,21 50,50" fill={pal.bright} fillOpacity="0.2" />
      <polygon points="50,50 80,22 50,82" fill={pal.shadow} fillOpacity="0.28" />
    </>
  );

  // =========================================================================
  // TAB 1: GOLD COINS ("القطع الذهبية")
  // =========================================================================

  // Set 1 (Default Free): Circular Tangier Royal Medallion
  if (shapeStyle === 'faceted_medallion') {
    return (
      <>
        {sharedDefs}
        {circularChassis}
        {/* Subtle 8-point crown bezel inside the circular jewel */}
        <circle
          cx="50"
          cy="50"
          r="22.5"
          fill={`url(#${gBody})`}
          stroke={`url(#${gGoldRing})`}
          strokeWidth="2.6"
        />
        <circle cx="50" cy="50" r="18.5" fill={`url(#${gSheen})`} />
        <polygon
          points={starPolygonPoints(4, 50, 50, 14.5, 5.2, -90)}
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="50" r="3.4" fill="#FFFBEB" stroke="#78350F" strokeWidth="0.8" />
      </>
    );
  }

  // Set 2: Octagonal Zellige ("بيادق الزليج المثمّن")
  if (shapeStyle === 'zellige_octagram') {
    return (
      <>
        {sharedDefs}
        {octagonalChassis}
        {/* Interlocking Moroccan 8-point gold star (Rub el Hizb) */}
        <rect
          x="30"
          y="30"
          width="40"
          height="40"
          rx="2.4"
          fill="none"
          stroke={`url(#${gGoldRing})`}
          strokeWidth="2.9"
        />
        <rect
          x="30"
          y="30"
          width="40"
          height="40"
          rx="2.4"
          transform="rotate(45 50 50)"
          fill="none"
          stroke={`url(#${gGoldRing})`}
          strokeWidth="2.9"
        />
        <polygon
          points={starPolygonPoints(8, 50, 50, 17, 10, -90)}
          fill={`url(#${gBody})`}
          stroke={`url(#${gGoldBevel})`}
          strokeWidth="1.9"
        />
        <circle cx="50" cy="50" r="6" fill={`url(#${gGoldRing})`} stroke="#451A03" strokeWidth="1" />
      </>
    );
  }

  // Set 3: Circular Royal Golden-Rimmed Crown ("بيادق التاج الملكي الذهبي")
  if (shapeStyle === 'royal_crown') {
    return (
      <>
        {sharedDefs}
        {circularChassis}
        {/* Subtle dark contrast halo so gold crown pops sharply even on Yellow */}
        <circle cx="50" cy="50" r="27" fill={pal.shadow} fillOpacity="0.28" />
        {/* Sculpted Metallic Gold 3-Point Royal Crown */}
        <path
          d="M27,62.5 L31,38.5 L42,48.5 L50,31.5 L58,48.5 L69,38.5 L73,62.5 Z"
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <rect
          x="27"
          y="61.5"
          width="46"
          height="7"
          rx="2.8"
          fill={`url(#${gGoldBevel})`}
          stroke="#451A03"
          strokeWidth="1.5"
        />
        <circle cx="50" cy="29.5" r="3.4" fill="#FFFBEB" stroke="#451A03" strokeWidth="1.15" />
        <circle cx="30" cy="36.5" r="2.7" fill="#FFFBEB" stroke="#451A03" strokeWidth="1.1" />
        <circle cx="70" cy="36.5" r="2.7" fill="#FFFBEB" stroke="#451A03" strokeWidth="1.1" />
        <polygon points="50,47.5 55.2,53.5 50,59.5 44.8,53.5" fill={pal.bright} stroke="#451A03" strokeWidth="1.2" />
      </>
    );
  }

  // Set 4: Fassi Ivory & Emerald / 4-Color Filigree ("بيادق فاس العاجية والزمرد")
  if (shapeStyle === 'fassi_ivory') {
    return (
      <>
        {sharedDefs}
        {/* Outer brushed gold bezel */}
        <circle cx="50" cy="50" r="46.5" fill={`url(#${gGoldRing})`} stroke="#451A03" strokeWidth="1.7" />
        {/* Glazed Fassi Ivory Collar */}
        <circle cx="50" cy="50" r="42" fill={`url(#${gIvory})`} stroke="#78350F" strokeWidth="1.1" />
        {/* 8 micro-gold Fassi arabesque studs on the ivory ring */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const cx = (50 + 37 * Math.cos(rad)).toFixed(2);
          const cy = (50 + 37 * Math.sin(rad)).toFixed(2);
          return <circle key={deg} cx={cx} cy={cy} r="2.1" fill={`url(#${gGoldRing})`} stroke="#78350F" strokeWidth="0.65" />;
        })}
        {/* Deep Vivid 4-Color Core Jewel (Emerald/Yellow/Blue/Red) */}
        <circle cx="50" cy="50" r="32.5" fill={`url(#${gGoldBevel})`} stroke="#451A03" strokeWidth="1.1" />
        <circle cx="50" cy="50" r="29.5" fill={`url(#${gBody})`} stroke={pal.shadow} strokeWidth="1.3" />
        {/* Crisp Fassi 8-point ivory-and-gold filigree flower in center */}
        <polygon
          points={starPolygonPoints(8, 50, 50, 17, 8.5, -90)}
          fill={`url(#${gIvory})`}
          fillOpacity="0.92"
          stroke="#451A03"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="50" r="7.5" fill={`url(#${gBody})`} stroke={`url(#${gGoldRing})`} strokeWidth="2.1" />
        <circle cx="50" cy="50" r="2.8" fill="#FFFBEB" />
      </>
    );
  }

  // Set 5: Triangular Golden Prism ("بيادق المثلث الذهبي")
  if (shapeStyle === 'triangular_prism') {
    return (
      <>
        {sharedDefs}
        {/* Outer Golden Equilateral Triangle */}
        <path
          d={UPRIGHT_TRI_OUTER}
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {/* Inner Vivid 4-Color Triangle */}
        <path
          d={UPRIGHT_TRI_INNER}
          fill={`url(#${gBody})`}
          stroke={pal.shadow}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* 3-Way Faceted Pyramid Light Planes */}
        <polygon points="50,18 19,77 50,58" fill={pal.specular} fillOpacity="0.36" />
        <polygon points="50,18 81,77 50,58" fill={pal.bright} fillOpacity="0.22" />
        <polygon points="19,77 81,77 50,58" fill={pal.shadow} fillOpacity="0.44" />
        {/* Crisp Gold Pyramid Ridge Lines */}
        <line x1="50" y1="18" x2="50" y2="58" stroke={`url(#${gGoldBevel})`} strokeWidth="1.8" />
        <line x1="19" y1="77" x2="50" y2="58" stroke={`url(#${gGoldBevel})`} strokeWidth="1.8" />
        <line x1="81" y1="77" x2="50" y2="58" stroke={`url(#${gGoldBevel})`} strokeWidth="1.8" />
        {/* Central Golden Triangle Capstone */}
        <polygon
          points="50,41 64,66 36,66"
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon points="50,49 56.5,61 43.5,61" fill={pal.bright} stroke="#451A03" strokeWidth="1" />
      </>
    );
  }

  // Set 6: Atlas Lion Crest ("بيادق أسد الأطلس")
  if (shapeStyle === 'atlas_lion') {
    return (
      <>
        {sharedDefs}
        {circularChassis}
        {/* Subtle dark contrast plate behind the golden lion for readability on Yellow */}
        <circle cx="50" cy="50" r="30.5" fill={pal.shadow} fillOpacity="0.34" />
        {/* Majestic 12-Point Sculpted Golden Atlas Lion Mane */}
        <polygon
          points={starPolygonPoints(12, 50, 50, 31.5, 22.5, -90)}
          fill={`url(#${gGoldRing})`}
          stroke="#3B1602"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Lion Ears */}
        <circle cx="34.5" cy="34" r="5" fill={`url(#${gGoldRing})`} stroke="#3B1602" strokeWidth="1.4" />
        <circle cx="65.5" cy="34" r="5" fill={`url(#${gGoldRing})`} stroke="#3B1602" strokeWidth="1.4" />
        {/* Inner Sculpted Face Shield */}
        <path
          d="M34,37 C34,30 66,30 66,37 L67.5,51 C67.5,61 59,69 50,71 C41,69 32.5,61 32.5,51 Z"
          fill={`url(#${gIvory})`}
          stroke="#3B1602"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Brow Furrow */}
        <path
          d="M36,44 L46,47 L50,43.5 L54,47 L64,44"
          fill="none"
          stroke="#451A03"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Fierce Eyes (tinted in core player color for team unity!) */}
        <polygon points="37.5,48.5 45.5,50.5 41,53" fill={pal.deep} stroke="#3B1602" strokeWidth="1" />
        <polygon points="62.5,48.5 54.5,50.5 59,53" fill={pal.deep} stroke="#3B1602" strokeWidth="1" />
        {/* Regal Nose & Muzzle */}
        <polygon points="45.5,55.5 54.5,55.5 50,61" fill="#451A03" />
        <path
          d="M50,61 L50,65.5 M42.5,63.5 Q46.5,67 50,64.5 Q53.5,67 57.5,63.5"
          fill="none"
          stroke="#3B1602"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </>
    );
  }

  // Set 7: Cut Crystal Diamond Octagonal Medallion
  if (shapeStyle === 'crystal_diamond') {
    return (
      <>
        {sharedDefs}
        {octagonalChassis}
        <polygon
          points="50,18 82,50 50,82 18,50"
          fill={`url(#${gBody})`}
          stroke={`url(#${gGoldRing})`}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <polygon points="50,19 50,50 19,50" fill={pal.specular} fillOpacity="0.45" />
        <polygon points="50,19 81,50 50,50" fill={pal.bright} fillOpacity="0.28" />
        <polygon points="81,50 50,81 50,50" fill={pal.shadow} fillOpacity="0.48" />
        <polygon
          points="50,33 67,50 50,67 33,50"
          fill={`url(#${gBody})`}
          stroke={`url(#${gGoldBevel})`}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <polygon points="50,42 58,50 50,58 42,50" fill={`url(#${gGoldRing})`} stroke="#451A03" strokeWidth="1" />
      </>
    );
  }

  // =========================================================================
  // TAB 2: REWARDED ADS ("الإشهارات")
  // =========================================================================

  // Set 8: Heraldic Northern Shield Silhouette ("بيادق درع الشمال")
  if (shapeStyle === 'heraldic_shield') {
    return (
      <>
        {sharedDefs}
        <path
          d={SHIELD_OUTER}
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d={SHIELD_INNER}
          fill={`url(#${gBody})`}
          stroke={pal.shadow}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Left/Right Heraldic Split Shading */}
        <path d="M50,15 L50,84 C39,78 27,68 25,53 L22,23 Z" fill={pal.specular} fillOpacity="0.22" />
        {/* Bold Golden Chevron & Star */}
        <path
          d="M27,47 L50,62 L73,47 L73,56 L50,71 L27,56 Z"
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon
          points="50,24 57.5,33.5 50,43 42.5,33.5"
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.35"
        />
      </>
    );
  }

  // Set 9: Winged Rif Falcon on Inverted Triangular Crest ("بيادق صقر الريف")
  if (shapeStyle === 'rif_falcon') {
    return (
      <>
        {sharedDefs}
        {invertedTriangleChassis}
        {/* Subtle contrast shadow behind golden falcon */}
        <path
          d="M22,29 L43,40 L50,28 L57,40 L78,29 L67,48 L57,54 L54,70 L50,75 L46,70 L43,54 L33,48 Z"
          fill={pal.shadow}
          fillOpacity="0.35"
          transform="translate(0 2)"
        />
        {/* Outstretched Sweeping Golden Falcon Wings & Body */}
        <path
          d="M21,28 L37,33 L45,42 L50,27 L55,42 L63,33 L79,28 L72,41 L64,45 L71,49 L58,54 L54.5,69 L50,75 L45.5,69 L42,54 L29,49 L36,45 L28,41 Z"
          fill={`url(#${gGoldRing})`}
          stroke="#3B1602"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Falcon Crest Head Detail & Eye */}
        <path d="M47.5,33 L54,34 L50,38.5 Z" fill="#3B1602" />
        <circle cx="50" cy="49" r="3.6" fill={pal.mid} stroke="#3B1602" strokeWidth="1.2" />
      </>
    );
  }

  // Set 10: Hexagonal Geometric Prism ("بيادق المنشور السداسي")
  if (shapeStyle === 'hex_prism') {
    return (
      <>
        {sharedDefs}
        <polygon
          points={OUTER_HEX_POINTS}
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <polygon
          points={MID_HEX_POINTS}
          fill="none"
          stroke="#FFF8DC"
          strokeOpacity="0.52"
          strokeWidth="1"
        />
        <polygon
          points={INNER_HEX_POINTS}
          fill={`url(#${gBody})`}
          stroke={pal.shadow}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* 6 Prism Facet Spokes */}
        <line x1="50" y1="12" x2="50" y2="88" stroke={`url(#${gGoldBevel})`} strokeWidth="1.6" strokeOpacity="0.85" />
        <line x1="17" y1="31" x2="83" y2="69" stroke={`url(#${gGoldBevel})`} strokeWidth="1.6" strokeOpacity="0.85" />
        <line x1="83" y1="31" x2="17" y2="69" stroke={`url(#${gGoldBevel})`} strokeWidth="1.6" strokeOpacity="0.85" />
        <polygon
          points={regularPolygonPoints(6, 50, 50, 21.5, -90)}
          fill={`url(#${gBody})`}
          stroke={`url(#${gGoldRing})`}
          strokeWidth="2.7"
          strokeLinejoin="round"
        />
        <polygon points={regularPolygonPoints(6, 50, 50, 14, -90)} fill={`url(#${gSheen})`} />
        <circle cx="50" cy="50" r="5.2" fill={`url(#${gGoldRing})`} stroke="#451A03" strokeWidth="1.1" />
      </>
    );
  }

  // Set 11: Circular Moroccan Crescent & Star ("بيادق الهلال والنجمة")
  if (shapeStyle === 'crescent_star') {
    return (
      <>
        {sharedDefs}
        {circularChassis}
        <circle cx="50" cy="50" r="30.5" fill="none" stroke={`url(#${gGoldBevel})`} strokeWidth="1.8" />
        {/* Crisp Metallic Gold Crescent */}
        <path
          d="M55,27 A23,23 0 1,0 55,73 A17.8,17.8 0 1,1 55,27 Z"
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.65"
        />
        {/* 5-point Metallic Gold Star */}
        <polygon
          points={starPolygonPoints(5, 61, 50, 11.5, 4.8, -90)}
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.25"
        />
      </>
    );
  }

  // =========================================================================
  // TAB 3: GAMEPLAY CHALLENGES ("تحديات اللعب")
  // =========================================================================

  // Set 12 (Daily): Circular Golden Compass Rose ("بيادق البوصلة الدائرية")
  if (shapeStyle === 'compass_rose') {
    return (
      <>
        {sharedDefs}
        {circularChassis}
        <polygon
          points={starPolygonPoints(4, 50, 50, 32, 10.5, -90)}
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon
          points={starPolygonPoints(4, 50, 50, 20.5, 6.8, -45)}
          fill={`url(#${gBody})`}
          stroke={`url(#${gGoldBevel})`}
          strokeWidth="1.8"
        />
        <circle cx="50" cy="50" r="8.5" fill={`url(#${gBody})`} stroke={`url(#${gGoldRing})`} strokeWidth="2.5" />
        <circle cx="50" cy="50" r="3.4" fill="#FFFBEB" />
      </>
    );
  }

  // Set 13 (Daily): Circular Andalusian Lotus Rosette ("بيادق الزهرة الأندلسية")
  if (shapeStyle === 'royal_lotus') {
    return (
      <>
        {sharedDefs}
        {circularChassis}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 50 50)`}>
            <path
              d="M50,18.5 C56.5,29 57,40 50,47 C43,40 43.5,29 50,18.5 Z"
              fill={deg < 180 ? pal.specular : pal.deep}
              fillOpacity={deg < 180 ? 0.36 : 0.32}
              stroke={`url(#${gGoldBevel})`}
              strokeWidth="1.55"
            />
          </g>
        ))}
        <circle cx="50" cy="50" r="12.5" fill={`url(#${gBody})`} stroke={`url(#${gGoldRing})`} strokeWidth="2.6" />
        <circle cx="50" cy="50" r="5" fill={`url(#${gGoldRing})`} stroke="#451A03" strokeWidth="1" />
      </>
    );
  }

  // Set 14 (Daily): Circular Sahara Gazelle Wildlife Emblem ("بيادق غزال الصحراء")
  if (shapeStyle === 'sahara_gazelle') {
    return (
      <>
        {sharedDefs}
        {circularChassis}
        {/* Subtle inner contrast disc */}
        <circle cx="50" cy="50" r="29" fill={pal.shadow} fillOpacity="0.28" />
        {/* Graceful Twin Sweeping Gazelle Horns */}
        <path
          d="M46,43 C42,32 36,24 28,23 C33,28 36,35 39,44 Z"
          fill={`url(#${gGoldRing})`}
          stroke="#3B1602"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M54,43 C58,32 64,24 72,23 C67,28 64,35 61,44 Z"
          fill={`url(#${gGoldRing})`}
          stroke="#3B1602"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Alert Pointed Ears */}
        <path d="M39,46 L27,42 L35,51 Z" fill={`url(#${gGoldBevel})`} stroke="#3B1602" strokeWidth="1.3" />
        <path d="M61,46 L73,42 L65,51 Z" fill={`url(#${gGoldBevel})`} stroke="#3B1602" strokeWidth="1.3" />
        {/* Sculpted Gazelle Head & Neck Crest */}
        <path
          d="M39,44 Q50,39 61,44 L57,62 L50,74 L43,62 Z"
          fill={`url(#${gIvory})`}
          stroke="#3B1602"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        {/* Iconic Gazelle Facial Markings & Eyes */}
        <path d="M43.5,48 L47,58 M56.5,48 L53,58" stroke="#92400E" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="43.5" cy="52" r="2.2" fill="#3B1602" />
        <circle cx="56.5" cy="52" r="2.2" fill="#3B1602" />
        <polygon points="47,66 53,66 50,70.5" fill="#3B1602" />
      </>
    );
  }

  // Set 15 (Weekly): Triangular Shield Atlas Wolf Emblem ("بيادق ذئب الأطلس")
  if (shapeStyle === 'atlas_wolf') {
    return (
      <>
        {sharedDefs}
        {invertedTriangleChassis}
        {/* Fierce Geometric Golden Atlas Wolf Head */}
        <path
          d="M32,27 L41,38 L50,35 L59,38 L68,27 L67,46 L72,51 L62,59 L56,70 L50,75 L44,70 L38,59 L28,51 L33,46 Z"
          fill={`url(#${gGoldRing})`}
          stroke="#3B1602"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Inner Ear Cutouts */}
        <polygon points="35.5,33.5 39.5,39.5 35,41.5" fill={pal.deep} />
        <polygon points="64.5,33.5 60.5,39.5 65,41.5" fill={pal.deep} />
        {/* Angular Cheek & Snout Bridge */}
        <polygon
          points="43,43 50,40 57,43 54,60 50,65 46,60"
          fill={`url(#${gIvory})`}
          stroke="#3B1602"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Piercing Slanted Wolf Eyes */}
        <polygon points="36.5,48.5 45,51.5 40.5,53.5" fill={pal.deep} stroke="#3B1602" strokeWidth="1" />
        <polygon points="63.5,48.5 55,51.5 59.5,53.5" fill={pal.deep} stroke="#3B1602" strokeWidth="1" />
        {/* Nose */}
        <polygon points="46.5,62.5 53.5,62.5 50,67.5" fill="#3B1602" />
      </>
    );
  }

  // Set 16 (Weekly): Octagonal Kasbah Fortress Tower ("بيادق برج القصبة")
  if (shapeStyle === 'kasbah_tower') {
    return (
      <>
        {sharedDefs}
        {octagonalChassis}
        <path
          d="M32.5,29.5 L40,29.5 L40,36 L46,36 L46,29.5 L54,29.5 L54,36 L60,36 L60,29.5 L67.5,29.5 L67.5,44 L63.5,47 L63.5,65.5 L69.5,71.5 L30.5,71.5 L36.5,65.5 L36.5,47 L32.5,44 Z"
          fill={`url(#${gGoldRing})`}
          stroke="#451A03"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <path
          d="M44,71.5 L44,57.5 A6,6 0 1,1 56,57.5 L56,71.5 Z"
          fill={pal.deep}
          stroke="#451A03"
          strokeWidth="1.2"
        />
      </>
    );
  }

  // Set 17 (Weekly): Octagonal Grand Sovereign Starburst ("بيادق السلطان الأسطورية")
  return (
    <>
      {sharedDefs}
      {octagonalChassis}
      <polygon
        points={regularPolygonPoints(8, 50, 50, 31, -67.5)}
        fill="none"
        stroke={`url(#${gGoldRing})`}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <polygon
        points={starPolygonPoints(8, 50, 50, 26, 12.5, -90)}
        fill={`url(#${gGoldRing})`}
        stroke="#451A03"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="50" r="11" fill={`url(#${gBody})`} stroke={`url(#${gGoldBevel})`} strokeWidth="2.1" />
      <polygon points={starPolygonPoints(4, 50, 50, 7, 2.8, -90)} fill="#FFFBEB" />
    </>
  );
}

/**
 * Standalone high-resolution pawn piece component preserving the 4 core player colors.
 */
export const PawnPieceIcon: React.FC<{
  color: PlayerColor;
  shapeStyle?: PawnShapeStyle;
  className?: string;
  uid?: string;
}> = ({ color, shapeStyle = 'faceted_medallion', className = 'w-10 h-10', uid }) => {
  const safeUid = (uid || `${shapeStyle}_${color}`).replace(/[^a-zA-Z0-9_-]/g, '_');
  return (
    <svg
      viewBox="0 0 100 100"
      className={`${className} drop-shadow-[0_4px_8px_rgba(0,0,0,0.68)] select-none`}
      aria-label={CORE_PAWN_COLOR_LABELS_AR[color]}
    >
      {renderPawnSvgInner(color, shapeStyle, safeUid)}
    </svg>
  );
};

/**
 * 2x2 Quad showcase displaying all 4 mandatory core colors:
 * Green (أخضر), Yellow (أصفر), Blue (أزرق), Red (أحمر).
 */
export const PawnSetQuadPreview: React.FC<{
  shapeStyle?: PawnShapeStyle;
  skinId: string;
  className?: string;
}> = ({ shapeStyle = 'faceted_medallion', skinId, className = 'w-[92px] h-[92px]' }) => (
  <div
    className={`relative ${className} rounded-2xl p-1.5 grid grid-cols-2 grid-rows-2 gap-1 place-items-center bg-gradient-to-br from-[#131845] via-[#0B0F30] to-[#080A20] border border-[#D4AF37]/45 shadow-[inset_0_1px_8px_rgba(255,255,255,0.08),0_10px_22px_rgba(0,0,0,0.68)]`}
  >
    {CORE_PAWN_COLORS_ORDER.map((col) => (
      <PawnPieceIcon
        key={col}
        color={col}
        shapeStyle={shapeStyle}
        uid={`card_${skinId}_${col}`}
        className="w-[38px] h-[38px] sm:w-[41px] sm:h-[41px]"
      />
    ))}
  </div>
);
