import React, { useState, useEffect } from 'react';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import { soundFX } from '../utils/soundSynthesizer';

export type StoreTabId = 'coins' | 'gems' | 'bundles';

export interface StorePurchasePayload {
  packageId: string;
  tab: StoreTabId;
  gems: number;
  coins: number;
  priceLabel: string;
}

export interface MoroccanStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerCoins: number;
  playerGems: number;
  initialTab?: StoreTabId;
  onPurchase: (payload: StorePurchasePayload) => Promise<{ success: boolean; message?: string }> | void;
  lang?: 'darija' | 'msa' | 'fr';
}

interface StoreCardItem {
  id: string;
  primaryAmount: number;
  primaryDisplay: string;
  gems: number;
  coins: number;
  bonusCoinsDisplay?: string;
  price: string;
  popular?: boolean;
  tierLevel: 1 | 2 | 3 | 4 | 5 | 6;
}

// 1. Tab "الباقات" (Bundles — Gems + Gold Coins, RTL right-to-left order)
const BUNDLE_ITEMS: StoreCardItem[] = [
  { id: 'bundle_50', primaryAmount: 50, primaryDisplay: '50', gems: 50, coins: 1000, bonusCoinsDisplay: '1,000+', price: '€ 2,99', tierLevel: 1 },
  { id: 'bundle_120', primaryAmount: 120, primaryDisplay: '120', gems: 120, coins: 2000, bonusCoinsDisplay: '2,000+', price: '€ 5,99', popular: true, tierLevel: 2 },
  { id: 'bundle_250', primaryAmount: 250, primaryDisplay: '250', gems: 250, coins: 4000, bonusCoinsDisplay: '4,000+', price: '€ 9,99', tierLevel: 3 },
  { id: 'bundle_600', primaryAmount: 600, primaryDisplay: '600', gems: 600, coins: 10000, bonusCoinsDisplay: '10,000+', price: '€ 19,99', tierLevel: 4 },
  { id: 'bundle_1250', primaryAmount: 1250, primaryDisplay: '1,250', gems: 1250, coins: 20000, bonusCoinsDisplay: '20,000+', price: '€ 34,99', tierLevel: 5 },
  { id: 'bundle_2800', primaryAmount: 2800, primaryDisplay: '2,800', gems: 2800, coins: 50000, bonusCoinsDisplay: '50,000+', price: '€ 69,99', tierLevel: 6 },
];

// 2. Tab "الجواهر" (Gems Only, RTL right-to-left order)
const GEM_ITEMS: StoreCardItem[] = [
  { id: 'gems_100', primaryAmount: 100, primaryDisplay: '100', gems: 100, coins: 0, price: '€ 1,99', tierLevel: 1 },
  { id: 'gems_250', primaryAmount: 250, primaryDisplay: '250', gems: 250, coins: 0, price: '€ 4,99', popular: true, tierLevel: 2 },
  { id: 'gems_600', primaryAmount: 600, primaryDisplay: '600', gems: 600, coins: 0, price: '€ 9,99', tierLevel: 3 },
  { id: 'gems_1500', primaryAmount: 1500, primaryDisplay: '1,500', gems: 1500, coins: 0, price: '€ 19,99', tierLevel: 4 },
  { id: 'gems_3500', primaryAmount: 3500, primaryDisplay: '3,500', gems: 3500, coins: 0, price: '€ 39,99', tierLevel: 5 },
  { id: 'gems_8000', primaryAmount: 8000, primaryDisplay: '8,000', gems: 8000, coins: 0, price: '€ 79,99', tierLevel: 6 },
];

// 3. Tab "القطع الذهبية" (Gold Coins Only, RTL right-to-left order)
const COIN_ITEMS: StoreCardItem[] = [
  { id: 'coins_5000', primaryAmount: 5000, primaryDisplay: '5,000', gems: 0, coins: 5000, price: '€ 1,99', tierLevel: 1 },
  { id: 'coins_15000', primaryAmount: 15000, primaryDisplay: '15,000', gems: 0, coins: 15000, price: '€ 4,99', popular: true, tierLevel: 2 },
  { id: 'coins_35000', primaryAmount: 35000, primaryDisplay: '35,000', gems: 0, coins: 35000, price: '€ 9,99', tierLevel: 3 },
  { id: 'coins_80000', primaryAmount: 80000, primaryDisplay: '80,000', gems: 0, coins: 80000, price: '€ 19,99', tierLevel: 4 },
  { id: 'coins_200000', primaryAmount: 200000, primaryDisplay: '200,000', gems: 0, coins: 200000, price: '€ 39,99', tierLevel: 5 },
  { id: 'coins_500000', primaryAmount: 500000, primaryDisplay: '500,000', gems: 0, coins: 500000, price: '€ 79,99', tierLevel: 6 },
];

// Reusable glossy 3D blue diamond primitive
const DiamondFacet: React.FC<{
  x: number;
  y: number;
  scale?: number;
  rotate?: number;
  uid: string;
}> = ({ x, y, scale = 1, rotate = 0, uid }) => (
  <g transform={`translate(${x}, ${y}) rotate(${rotate}) scale(${scale})`}>
    <polygon points="-16,-14 16,-14 26,-2 0,24 -26,-2" fill={`url(#${uid}-body)`} />
    <polygon points="-16,-14 16,-14 10,-2 -10,-2" fill={`url(#${uid}-top)`} />
    <polygon points="-16,-14 -26,-2 -10,-2" fill="#BAE6FD" opacity="0.88" />
    <polygon points="16,-14 26,-2 10,-2" fill="#38BDF8" opacity="0.92" />
    <polygon points="-10,-2 10,-2 0,24" fill={`url(#${uid}-center)`} />
    <polygon points="-26,-2 -10,-2 0,24" fill="#0284C7" opacity="0.9" />
    <polygon points="10,-2 26,-2 0,24" fill="#1D4ED8" opacity="0.92" />
    <polygon points="-10,-2 0,-2 0,24" fill="#E0F2FE" opacity="0.38" />
    <polygon points="-16,-14 -4,-14 -10,-2" fill="#FFFFFF" opacity="0.65" />
    <polygon
      points="-16,-14 16,-14 26,-2 0,24 -26,-2"
      fill="none"
      stroke="#E0F2FE"
      strokeWidth="1.2"
      strokeLinejoin="round"
      opacity="0.92"
    />
    <line x1="-26" y1="-2" x2="26" y2="-2" stroke="#E0F2FE" strokeWidth="0.9" opacity="0.75" />
  </g>
);

// Reusable glossy 3D stacked gold coin disc primitive
const GoldCoinDisc: React.FC<{
  cx: number;
  cy: number;
  rx?: number;
  ry?: number;
  thickness?: number;
  uid: string;
}> = ({ cx, cy, rx = 12, ry = 5.5, thickness = 4.2, uid }) => (
  <g>
    <path
      d={`M ${cx - rx} ${cy} L ${cx - rx} ${cy + thickness} A ${rx} ${ry} 0 0 0 ${cx + rx} ${cy + thickness} L ${cx + rx} ${cy} Z`}
      fill={`url(#${uid}-rim)`}
    />
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${uid}-face)`} stroke="#FEF3C7" strokeWidth="0.9" />
    <ellipse cx={cx} cy={cy} rx={rx * 0.72} ry={ry * 0.65} fill="none" stroke="#B45309" strokeWidth="0.8" opacity="0.65" />
    <ellipse cx={cx - rx * 0.25} cy={cy - ry * 0.22} rx={rx * 0.35} ry={ry * 0.28} fill="#FFFBEB" opacity="0.55" />
  </g>
);

const GoldCoinStack: React.FC<{
  x: number;
  baseY: number;
  count: number;
  rx?: number;
  ry?: number;
  uid: string;
}> = ({ x, baseY, count, rx = 11, ry = 4.8, uid }) => (
  <g>
    {Array.from({ length: count }).map((_, i) => (
      <GoldCoinDisc
        key={i}
        cx={x + (i % 2 === 0 ? 0 : 0.6)}
        cy={baseY - i * 4.5}
        rx={rx}
        ry={ry}
        thickness={4.2}
        uid={uid}
      />
    ))}
  </g>
);

// Upright shiny 3D gold coin (single / front leaning coin)
const UprightGoldCoin: React.FC<{
  cx: number;
  cy: number;
  r?: number;
  uid: string;
}> = ({ cx, cy, r = 16, uid }) => (
  <g>
    <circle cx={cx + 2.2} cy={cy + 1.2} r={r} fill="#92400E" />
    <circle cx={cx + 1.2} cy={cy + 0.6} r={r} fill="#D97706" />
    <circle cx={cx} cy={cy} r={r} fill={`url(#${uid}-upright)`} stroke="#FEF08A" strokeWidth="1.4" />
    <circle cx={cx} cy={cy} r={r * 0.74} fill={`url(#${uid}-inner)`} stroke="#B45309" strokeWidth="1" opacity="0.9" />
    <ellipse cx={cx - r * 0.28} cy={cy - r * 0.3} rx={r * 0.38} ry={r * 0.22} transform={`rotate(-28 ${cx - r * 0.28} ${cy - r * 0.3})`} fill="#FFFFFF" opacity="0.65" />
  </g>
);

// Small inline shiny gold coin icon for bundle bonus row
const MiniGoldCoinIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 drop-shadow-[0_0_5px_rgba(251,191,36,0.65)]" aria-hidden="true">
    <defs>
      <radialGradient id="miniGoldGrad" cx="32%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#FEF9C3" />
        <stop offset="45%" stopColor="#FACC15" />
        <stop offset="85%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#92400E" />
      </radialGradient>
    </defs>
    <circle cx="12.8" cy="12.6" r="9.2" fill="#92400E" />
    <circle cx="12" cy="12" r="9.2" fill="url(#miniGoldGrad)" stroke="#FEF08A" strokeWidth="1.2" />
    <circle cx="12" cy="12" r="6.2" fill="none" stroke="#B45309" strokeWidth="1.1" opacity="0.7" />
    <ellipse cx="9.2" cy="8.8" rx="3.2" ry="1.8" transform="rotate(-30 9.2 8.8)" fill="#FFFFFF" opacity="0.6" />
  </svg>
);

// Shared SVG Gradient Defs for Store Artwork
const StoreArtDefs: React.FC<{ uid: string }> = ({ uid }) => (
  <defs>
    <linearGradient id={`${uid}-body`} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#E0F2FE" />
      <stop offset="45%" stopColor="#38BDF8" />
      <stop offset="100%" stopColor="#1D4ED8" />
    </linearGradient>
    <linearGradient id={`${uid}-top`} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#FFFFFF" />
      <stop offset="55%" stopColor="#BAE6FD" />
      <stop offset="100%" stopColor="#38BDF8" />
    </linearGradient>
    <linearGradient id={`${uid}-center`} x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stopColor="#7DD3FC" />
      <stop offset="55%" stopColor="#0EA5E9" />
      <stop offset="100%" stopColor="#1E40AF" />
    </linearGradient>
    <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stopColor="#92400E" />
      <stop offset="35%" stopColor="#F59E0B" />
      <stop offset="65%" stopColor="#FDE047" />
      <stop offset="100%" stopColor="#92400E" />
    </linearGradient>
    <radialGradient id={`${uid}-face`} cx="35%" cy="30%" r="72%">
      <stop offset="0%" stopColor="#FEF9C3" />
      <stop offset="48%" stopColor="#FACC15" />
      <stop offset="88%" stopColor="#D97706" />
      <stop offset="100%" stopColor="#92400E" />
    </radialGradient>
    <radialGradient id={`${uid}-upright`} cx="32%" cy="28%" r="72%">
      <stop offset="0%" stopColor="#FFFBEB" />
      <stop offset="36%" stopColor="#FDE047" />
      <stop offset="76%" stopColor="#F59E0B" />
      <stop offset="100%" stopColor="#B45309" />
    </radialGradient>
    <linearGradient id={`${uid}-inner`} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#FDE047" />
      <stop offset="50%" stopColor="#F59E0B" />
      <stop offset="100%" stopColor="#D97706" />
    </linearGradient>
    <linearGradient id={`${uid}-pouch`} x1="20%" y1="0%" x2="85%" y2="100%">
      <stop offset="0%" stopColor="#D6A678" />
      <stop offset="45%" stopColor="#9A663B" />
      <stop offset="100%" stopColor="#5C361A" />
    </linearGradient>
    <linearGradient id={`${uid}-wood`} x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#A16236" />
      <stop offset="50%" stopColor="#7C4420" />
      <stop offset="100%" stopColor="#4A2510" />
    </linearGradient>
    <linearGradient id={`${uid}-royal`} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#4338CA" />
      <stop offset="50%" stopColor="#312E81" />
      <stop offset="100%" stopColor="#1E1B4B" />
    </linearGradient>
    <linearGradient id={`${uid}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#F8FAFC" />
      <stop offset="50%" stopColor="#94A3B8" />
      <stop offset="100%" stopColor="#475569" />
    </linearGradient>
  </defs>
);

// Bespoke 3D-style Package Artwork per Tab & Tier
const StorePackageIllustration: React.FC<{
  tab: StoreTabId;
  tierLevel: 1 | 2 | 3 | 4 | 5 | 6;
  uid: string;
}> = ({ tab, tierLevel, uid }) => {
  // === TAB: GEMS ONLY ("الجواهر") ===
  if (tab === 'gems') {
    return (
      <svg
        viewBox="0 0 120 84"
        className="w-20 h-14 sm:w-24 sm:h-16 drop-shadow-[0_0_14px_rgba(56,189,248,0.6)] transition-transform duration-200 group-hover:scale-105"
        aria-hidden="true"
      >
        <StoreArtDefs uid={uid} />
        {tierLevel === 1 && (
          <>
            <DiamondFacet x={48} y={44} scale={0.78} rotate={-14} uid={uid} />
            <DiamondFacet x={74} y={50} scale={0.62} rotate={18} uid={uid} />
          </>
        )}
        {tierLevel === 2 && (
          <>
            <DiamondFacet x={46} y={42} scale={1.02} rotate={-12} uid={uid} />
            <DiamondFacet x={77} y={49} scale={0.8} rotate={16} uid={uid} />
          </>
        )}
        {tierLevel === 3 && (
          <>
            <DiamondFacet x={70} y={28} scale={0.68} rotate={12} uid={uid} />
            <DiamondFacet x={43} y={44} scale={0.98} rotate={-14} uid={uid} />
            <DiamondFacet x={75} y={52} scale={0.84} rotate={14} uid={uid} />
          </>
        )}
        {tierLevel === 4 && (
          <>
            <DiamondFacet x={40} y={30} scale={0.62} rotate={-16} uid={uid} />
            <DiamondFacet x={62} y={26} scale={0.68} rotate={4} uid={uid} />
            <DiamondFacet x={84} y={32} scale={0.6} rotate={18} uid={uid} />
            <DiamondFacet x={31} y={46} scale={0.68} rotate={-20} uid={uid} />
            <DiamondFacet x={89} y={47} scale={0.66} rotate={16} uid={uid} />
            <DiamondFacet x={50} y={46} scale={0.82} rotate={-6} uid={uid} />
            <DiamondFacet x={71} y={50} scale={0.88} rotate={10} uid={uid} />
          </>
        )}
        {tierLevel === 5 && (
          <>
            <DiamondFacet x={38} y={26} scale={0.64} rotate={-12} uid={uid} />
            <DiamondFacet x={60} y={24} scale={0.72} rotate={0} uid={uid} />
            <DiamondFacet x={82} y={26} scale={0.64} rotate={14} uid={uid} />
            <DiamondFacet x={28} y={42} scale={0.72} rotate={-18} uid={uid} />
            <DiamondFacet x={92} y={42} scale={0.72} rotate={18} uid={uid} />
            <DiamondFacet x={47} y={42} scale={0.82} rotate={-8} uid={uid} />
            <DiamondFacet x={73} y={42} scale={0.82} rotate={8} uid={uid} />
            <DiamondFacet x={34} y={55} scale={0.78} rotate={-10} uid={uid} />
            <DiamondFacet x={86} y={55} scale={0.78} rotate={12} uid={uid} />
            <DiamondFacet x={60} y={54} scale={1.04} rotate={0} uid={uid} />
          </>
        )}
        {tierLevel === 6 && (
          <>
            <DiamondFacet x={60} y={19} scale={0.74} rotate={0} uid={uid} />
            <DiamondFacet x={42} y={28} scale={0.68} rotate={-14} uid={uid} />
            <DiamondFacet x={78} y={28} scale={0.68} rotate={14} uid={uid} />
            <DiamondFacet x={28} y={40} scale={0.66} rotate={-22} uid={uid} />
            <DiamondFacet x={52} y={37} scale={0.74} rotate={-4} uid={uid} />
            <DiamondFacet x={70} y={37} scale={0.74} rotate={6} uid={uid} />
            <DiamondFacet x={92} y={40} scale={0.66} rotate={22} uid={uid} />
            <DiamondFacet x={20} y={54} scale={0.64} rotate={-18} uid={uid} />
            <DiamondFacet x={38} y={52} scale={0.78} rotate={-8} uid={uid} />
            <DiamondFacet x={82} y={52} scale={0.78} rotate={10} uid={uid} />
            <DiamondFacet x={100} y={54} scale={0.64} rotate={18} uid={uid} />
            <DiamondFacet x={59} y={55} scale={0.94} rotate={0} uid={uid} />
            <DiamondFacet x={46} y={62} scale={0.66} rotate={-10} uid={uid} />
            <DiamondFacet x={74} y={62} scale={0.66} rotate={10} uid={uid} />
          </>
        )}
      </svg>
    );
  }

  // === TAB: GOLD COINS ONLY ("القطع الذهبية") ===
  if (tab === 'coins') {
    return (
      <svg
        viewBox="0 0 120 84"
        className="w-20 h-14 sm:w-24 sm:h-16 drop-shadow-[0_4px_12px_rgba(245,158,11,0.45)] transition-transform duration-200 group-hover:scale-105"
        aria-hidden="true"
      >
        <StoreArtDefs uid={uid} />
        {tierLevel === 1 && (
          <UprightGoldCoin cx={60} cy={43} r={24} uid={uid} />
        )}
        {tierLevel === 2 && (
          <>
            <GoldCoinStack x={48} baseY={62} count={6} rx={17} ry={6.8} uid={uid} />
            <UprightGoldCoin cx={76} cy={49} r={17} uid={uid} />
          </>
        )}
        {tierLevel === 3 && (
          <>
            <GoldCoinStack x={60} baseY={52} count={5} rx={15} ry={6} uid={uid} />
            <GoldCoinStack x={44} baseY={65} count={4} rx={15} ry={6} uid={uid} />
            <UprightGoldCoin cx={78} cy={52} r={16.5} uid={uid} />
          </>
        )}
        {tierLevel === 4 && (
          <>
            {/* Leather Coin Pouch brimming with gold coins */}
            <GoldCoinStack x={90} baseY={68} count={6} rx={11} ry={4.8} uid={uid} />
            <GoldCoinDisc cx={49} cy={22} rx={9} ry={4.5} uid={uid} />
            <GoldCoinDisc cx={61} cy={20} rx={10} ry={4.8} uid={uid} />
            <GoldCoinDisc cx={55} cy={25} rx={10} ry={4.6} uid={uid} />
            <path
              d="M42,27 C34,39 29,56 36,66 C43,72 67,72 74,66 C81,56 76,39 68,27 C62,31 48,31 42,27 Z"
              fill={`url(#${uid}-pouch)`}
              stroke="#451A03"
              strokeWidth="1.2"
            />
            <path d="M40,32 Q55,38 70,32" fill="none" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M55,35 C59,41 64,43 68,46" fill="none" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
            <GoldCoinStack x={75} baseY={70} count={5} rx={11} ry={4.5} uid={uid} />
            <GoldCoinStack x={26} baseY={64} count={2} rx={10} ry={4.4} uid={uid} />
            <GoldCoinDisc cx={37} cy={69} rx={10} ry={4.4} uid={uid} />
          </>
        )}
        {tierLevel === 5 && (
          <>
            {/* Open Wooden Treasure Chest with Gold Coins */}
            <path d="M36,24 L78,16 L88,33 L46,40 Z" fill={`url(#${uid}-wood)`} stroke="#451A03" strokeWidth="1.2" />
            <path d="M36,24 L78,16 L81,22 L39,30 Z" fill={`url(#${uid}-metal)`} opacity="0.85" />
            {/* Pile of gold inside chest */}
            <GoldCoinDisc cx={52} cy={36} rx={10} ry={4.6} uid={uid} />
            <GoldCoinDisc cx={66} cy={34} rx={10} ry={4.6} uid={uid} />
            <GoldCoinDisc cx={58} cy={40} rx={12} ry={5} uid={uid} />
            <GoldCoinDisc cx={72} cy={39} rx={10} ry={4.6} uid={uid} />
            {/* Chest body */}
            <polygon points="33,40 81,40 77,67 37,67" fill={`url(#${uid}-wood)`} stroke="#451A03" strokeWidth="1.3" />
            <rect x="36" y="40" width="7" height="27" fill={`url(#${uid}-metal)`} opacity="0.9" />
            <rect x="71" y="40" width="7" height="27" fill={`url(#${uid}-metal)`} opacity="0.9" />
            <rect x="52" y="42" width="10" height="12" rx="2.5" fill={`url(#${uid}-metal)`} stroke="#334155" strokeWidth="1" />
            <circle cx="57" cy="48" r="2" fill="#0F172A" />
            {/* Spilled coins */}
            <GoldCoinStack x={26} baseY={66} count={3} rx={9.5} ry={4.2} uid={uid} />
            <GoldCoinStack x={89} baseY={67} count={4} rx={10} ry={4.3} uid={uid} />
            <GoldCoinDisc cx={77} cy={72} rx={9.5} ry={4.2} uid={uid} />
          </>
        )}
        {tierLevel === 6 && (
          <>
            {/* Giant Overflowing Treasure Chest + Massive Gold Coin Stacks */}
            <GoldCoinStack x={98} baseY={66} count={7} rx={10} ry={4.3} uid={uid} />
            <path d="M35,20 L82,13 L92,31 L45,38 Z" fill={`url(#${uid}-wood)`} stroke="#451A03" strokeWidth="1.3" />
            <path d="M35,20 L82,13 L84,18 L37,25 Z" fill={`url(#${uid}-metal)`} />
            {/* Mound of coins overflowing */}
            <GoldCoinDisc cx={50} cy={30} rx={11} ry={4.8} uid={uid} />
            <GoldCoinDisc cx={64} cy={27} rx={12} ry={5} uid={uid} />
            <GoldCoinDisc cx={76} cy={31} rx={10} ry={4.6} uid={uid} />
            <GoldCoinDisc cx={56} cy={35} rx={12} ry={5} uid={uid} />
            <GoldCoinDisc cx={70} cy={36} rx={12} ry={5} uid={uid} />
            {/* Chest front */}
            <polygon points="34,38 86,38 82,66 38,66" fill={`url(#${uid}-wood)`} stroke="#451A03" strokeWidth="1.3" />
            <rect x="37" y="38" width="7" height="28" fill={`url(#${uid}-metal)`} />
            <rect x="76" y="38" width="7" height="28" fill={`url(#${uid}-metal)`} />
            <rect x="55" y="40" width="10" height="12" rx="2.5" fill={`url(#${uid}-metal)`} stroke="#334155" strokeWidth="1" />
            <circle cx="60" cy="46" r="2" fill="#0F172A" />
            {/* Foreground stacks */}
            <GoldCoinStack x={22} baseY={66} count={5} rx={10} ry={4.3} uid={uid} />
            <GoldCoinStack x={36} baseY={72} count={4} rx={10} ry={4.3} uid={uid} />
            <GoldCoinStack x={86} baseY={72} count={6} rx={10.5} ry={4.4} uid={uid} />
            <GoldCoinDisc cx={56} cy={72} rx={10} ry={4.2} uid={uid} />
            <GoldCoinDisc cx={70} cy={73} rx={10} ry={4.2} uid={uid} />
          </>
        )}
      </svg>
    );
  }

  // === TAB: BUNDLES ("الباقات" — Luminous Blue Gems + Glossy Gold Coins) ===
  return (
    <svg
      viewBox="0 0 120 84"
      className="w-20 h-14 sm:w-24 sm:h-16 drop-shadow-[0_0_14px_rgba(56,189,248,0.5)] transition-transform duration-200 group-hover:scale-105"
      aria-hidden="true"
    >
      <StoreArtDefs uid={uid} />
      {tierLevel === 1 && (
        <>
          <DiamondFacet x={60} y={36} scale={1.12} rotate={0} uid={uid} />
          <GoldCoinStack x={32} baseY={62} count={2} rx={11} ry={4.8} uid={uid} />
          <GoldCoinStack x={86} baseY={60} count={2} rx={11} ry={4.8} uid={uid} />
          <GoldCoinDisc cx={73} cy={66} rx={11} ry={4.8} uid={uid} />
        </>
      )}
      {tierLevel === 2 && (
        <>
          <DiamondFacet x={51} y={34} scale={0.96} rotate={-10} uid={uid} />
          <DiamondFacet x={77} y={42} scale={0.78} rotate={15} uid={uid} />
          <DiamondFacet x={43} y={54} scale={0.68} rotate={-16} uid={uid} />
          <GoldCoinStack x={81} baseY={66} count={3} rx={11.5} ry={4.8} uid={uid} />
        </>
      )}
      {tierLevel === 3 && (
        <>
          <DiamondFacet x={44} y={30} scale={0.78} rotate={-14} uid={uid} />
          <DiamondFacet x={67} y={29} scale={0.82} rotate={8} uid={uid} />
          <DiamondFacet x={33} y={47} scale={0.76} rotate={-16} uid={uid} />
          <DiamondFacet x={61} y={48} scale={0.92} rotate={4} uid={uid} />
          <GoldCoinStack x={24} baseY={65} count={3} rx={10.5} ry={4.5} uid={uid} />
          <GoldCoinStack x={95} baseY={64} count={6} rx={10.5} ry={4.5} uid={uid} />
          <GoldCoinStack x={81} baseY={69} count={5} rx={10.5} ry={4.5} uid={uid} />
        </>
      )}
      {tierLevel === 4 && (
        <>
          {/* Pouch brimming with luminous blue diamonds + gold coin stacks */}
          <DiamondFacet x={46} y={22} scale={0.58} rotate={-10} uid={uid} />
          <DiamondFacet x={62} y={20} scale={0.64} rotate={8} uid={uid} />
          <DiamondFacet x={54} y={26} scale={0.66} rotate={0} uid={uid} />
          <path
            d="M39,28 C30,40 27,57 35,66 C43,72 67,72 74,66 C81,57 77,40 68,28 C61,32 47,32 39,28 Z"
            fill={`url(#${uid}-pouch)`}
            stroke="#451A03"
            strokeWidth="1.2"
          />
          <path d="M38,33 Q54,39 70,33" fill="none" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          <DiamondFacet x={24} y={56} scale={0.58} rotate={-18} uid={uid} />
          <DiamondFacet x={36} y={63} scale={0.62} rotate={8} uid={uid} />
          <GoldCoinStack x={94} baseY={67} count={7} rx={10} ry={4.4} uid={uid} />
          <GoldCoinStack x={80} baseY={71} count={5} rx={10} ry={4.4} uid={uid} />
        </>
      )}
      {tierLevel === 5 && (
        <>
          {/* Open Chest glowing with blue diamonds + gold coins */}
          <path d="M36,21 L80,14 L90,32 L46,38 Z" fill={`url(#${uid}-wood)`} stroke="#451A03" strokeWidth="1.2" />
          <path d="M36,21 L80,14 L82,19 L38,26 Z" fill={`url(#${uid}-metal)`} />
          <DiamondFacet x={49} y={32} scale={0.64} rotate={-10} uid={uid} />
          <DiamondFacet x={64} y={30} scale={0.72} rotate={4} uid={uid} />
          <DiamondFacet x={77} y={34} scale={0.6} rotate={14} uid={uid} />
          <polygon points="34,38 84,38 80,66 38,66" fill={`url(#${uid}-wood)`} stroke="#451A03" strokeWidth="1.3" />
          <rect x="37" y="38" width="7" height="28" fill={`url(#${uid}-metal)`} />
          <rect x="74" y="38" width="7" height="28" fill={`url(#${uid}-metal)`} />
          <rect x="54" y="41" width="10" height="12" rx="2.5" fill={`url(#${uid}-metal)`} stroke="#334155" strokeWidth="1" />
          <circle cx="59" cy="47" r="2" fill="#0F172A" />
          <DiamondFacet x={27} y={58} scale={0.58} rotate={-14} uid={uid} />
          <GoldCoinStack x={92} baseY={66} count={6} rx={10} ry={4.3} uid={uid} />
          <GoldCoinStack x={79} baseY={71} count={4} rx={10} ry={4.3} uid={uid} />
        </>
      )}
      {tierLevel === 6 && (
        <>
          {/* Royal Gold-Trimmed Chest bursting with blue diamonds & mountains of gold coins */}
          <path d="M34,19 L84,12 L94,30 L44,37 Z" fill={`url(#${uid}-royal)`} stroke="#F59E0B" strokeWidth="1.8" />
          <DiamondFacet x={46} y={29} scale={0.66} rotate={-12} uid={uid} />
          <DiamondFacet x={60} y={26} scale={0.74} rotate={0} uid={uid} />
          <DiamondFacet x={74} y={29} scale={0.66} rotate={12} uid={uid} />
          <DiamondFacet x={53} y={35} scale={0.62} rotate={-6} uid={uid} />
          <DiamondFacet x={68} y={35} scale={0.62} rotate={8} uid={uid} />
          <polygon points="34,37 86,37 82,66 38,66" fill={`url(#${uid}-royal)`} stroke="#F59E0B" strokeWidth="2" />
          <rect x="37" y="37" width="6" height="29" fill="#F59E0B" opacity="0.92" />
          <rect x="77" y="37" width="6" height="29" fill="#F59E0B" opacity="0.92" />
          <rect x="55" y="40" width="10" height="12" rx="2.5" fill="#FACC15" stroke="#92400E" strokeWidth="1" />
          <circle cx="60" cy="46" r="2" fill="#451A03" />
          <GoldCoinStack x={21} baseY={66} count={5} rx={9.5} ry={4.2} uid={uid} />
          <GoldCoinStack x={33} baseY={72} count={4} rx={9.5} ry={4.2} uid={uid} />
          <GoldCoinStack x={97} baseY={66} count={7} rx={9.5} ry={4.2} uid={uid} />
          <GoldCoinStack x={84} baseY={72} count={5} rx={9.5} ry={4.2} uid={uid} />
          <GoldCoinDisc cx={50} cy={72} rx={9.5} ry={4.1} uid={uid} />
          <GoldCoinDisc cx={68} cy={73} rx={9.5} ry={4.1} uid={uid} />
        </>
      )}
    </svg>
  );
};

// Glossy Red & Gold Gift Box Icon for Special Offer Banner
const RedGiftBoxIcon: React.FC = () => (
  <svg
    viewBox="0 0 64 64"
    className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 drop-shadow-[0_4px_14px_rgba(239,68,68,0.5)]"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="giftRedFront" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F87171" />
        <stop offset="45%" stopColor="#DC2626" />
        <stop offset="100%" stopColor="#991B1B" />
      </linearGradient>
      <linearGradient id="giftGoldBand" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    {/* Ribbon bow */}
    <path d="M32,16 C22,4 11,10 18,18 C22,22 29,20 32,18 Z" fill="url(#giftGoldBand)" stroke="#92400E" strokeWidth="1" />
    <path d="M32,16 C42,4 53,10 46,18 C42,22 35,20 32,18 Z" fill="url(#giftGoldBand)" stroke="#92400E" strokeWidth="1" />
    {/* Box lid */}
    <rect x="8" y="18" width="48" height="12" rx="4" fill="url(#giftRedFront)" stroke="#FCA5A5" strokeWidth="1" />
    {/* Box body */}
    <rect x="11" y="29" width="42" height="27" rx="5" fill="url(#giftRedFront)" stroke="#7F1D1D" strokeWidth="1.2" />
    {/* Gold ribbons & lock */}
    <rect x="27" y="18" width="10" height="38" fill="url(#giftGoldBand)" />
    <rect x="11" y="34" width="42" height="4.5" fill="url(#giftGoldBand)" opacity="0.95" />
    <rect x="27.5" y="31" width="9" height="10" rx="2" fill="#FEF08A" stroke="#92400E" strokeWidth="1" />
    <circle cx="32" cy="36" r="1.6" fill="#78350F" />
  </svg>
);

export const MoroccanStoreModal: React.FC<MoroccanStoreModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'bundles',
  onPurchase,
}) => {
  const [activeTab, setActiveTab] = useState<StoreTabId>(initialTab);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [justBoughtId, setJustBoughtId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setFeedbackBanner(null);
      setJustBoughtId(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeItems: StoreCardItem[] =
    activeTab === 'bundles' ? BUNDLE_ITEMS : activeTab === 'gems' ? GEM_ITEMS : COIN_ITEMS;

  const triggerPurchase = async (payload: StorePurchasePayload) => {
    if (busyId) return;
    setBusyId(payload.packageId);
    try {
      const res = await onPurchase(payload);
      if (res && res.success === false) {
        setFeedbackBanner(res.message || 'تعذر إتمام العملية حالياً.');
      } else {
        if (payload.packageId === 'special_x2_pack') {
          soundFX.playGoalFanfare();
        } else {
          soundFX.playCoinReward();
        }
        setJustBoughtId(payload.packageId);
        const parts: string[] = [];
        if (payload.gems > 0) parts.push(`+${payload.gems.toLocaleString()} جوهرة`);
        if (payload.coins > 0) parts.push(`+${payload.coins.toLocaleString()} قطعة ذهبية`);
        setFeedbackBanner(`تمت الإضافة بنجاح: ${parts.join(' و ')}`);
        setTimeout(() => {
          setJustBoughtId((prev) => (prev === payload.packageId ? null : prev));
        }, 1600);
      }
      setTimeout(() => {
        setFeedbackBanner((prev) => (prev ? null : prev));
      }, 3200);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="متجر الجواهر والعملات"
      onClick={onClose}
      data-testid="moroccan-store-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#030511]/85 backdrop-blur-md animate-in fade-in duration-200 font-display select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[420px] rounded-[28px] bg-[#0B0F26] border border-[#3E3572]/65 shadow-[0_24px_70px_rgba(2,4,18,0.95),0_0_50px_rgba(124,58,237,0.2)] overflow-hidden flex flex-col max-h-[94vh]"
      >
        {/* Subtle ambient purple aura at bottom */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/2 -translate-x-1/2 w-[85%] h-36 rounded-full bg-purple-600/20 blur-3xl"
        />

        {/* 1. MODAL HEADER: Title centered, Back Arrow top-right */}
        <header className="relative z-10 px-4 pt-5 pb-4 border-b border-[#2C2855]/75 flex items-center justify-between">
          {/* Top-right in RTL = first flex child */}
          <button
            type="button"
            onClick={() => {
              soundFX.playSafeSquareChime();
              onClose();
            }}
            data-testid="store-back-btn"
            aria-label="رجوع"
            title="رجوع"
            className="w-11 h-11 rounded-full bg-[#1C2142] hover:bg-[#272D59] border border-white/15 hover:border-purple-400/50 text-slate-200 hover:text-white flex items-center justify-center shadow-[0_4px_14px_rgba(3,5,18,0.65)] active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <ArrowRight className="w-5 h-5 stroke-[2.2]" />
          </button>

          <h2 className="text-lg sm:text-[21px] font-black text-white tracking-tight text-center">
            متجر الجواهر والعملات
          </h2>

          {/* Spacer to keep title optically centered */}
          <div className="w-11 shrink-0" aria-hidden="true" />
        </header>

        {/* 2. TOP 3-TAB NAVIGATION BAR (RTL order from right to left: القطع الذهبية | الجواهر | الباقات) */}
        <nav
          aria-label="أقسام المتجر"
          className="relative z-10 grid grid-cols-3 gap-1.5 px-3 py-2.5 border-b border-[#2C2855]/75 bg-[#090D22]/85"
        >
          {(
            [
              { id: 'coins' as const, label: 'القطع الذهبية' },
              { id: 'gems' as const, label: 'الجواهر' },
              { id: 'bundles' as const, label: 'الباقات' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`store-tab-${tab.id}`}
                aria-selected={isActive}
                onClick={() => {
                  soundFX.playSafeSquareChime();
                  setActiveTab(tab.id);
                }}
                className={`min-h-[40px] px-2 py-2 rounded-xl text-xs sm:text-sm font-black whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#8B2CF5] via-[#A855F7] to-[#C026D3] text-white shadow-[0_0_22px_rgba(168,85,247,0.75)] border border-fuchsia-300/45'
                    : 'text-slate-400 hover:text-slate-200 bg-transparent border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Floating Purchase Feedback Toast inside Store */}
        {feedbackBanner && (
          <div
            role="status"
            data-testid="store-purchase-feedback"
            className="relative z-20 mx-3.5 mt-3 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-xs font-black flex items-center justify-center gap-2 text-center animate-in fade-in duration-150"
          >
            <Check className="w-4 h-4 text-emerald-300 shrink-0 stroke-[3]" />
            <span>{feedbackBanner}</span>
          </div>
        )}

        {/* 3. SCROLLABLE BODY: 3x2 PACKAGE GRID + BUNDLES-ONLY SPECIAL OFFER */}
        <div className="relative z-10 px-3.5 pt-5 pb-5 overflow-y-auto flex flex-col gap-4">
          <div
            key={activeTab}
            data-testid={`store-grid-${activeTab}`}
            className="grid grid-cols-3 gap-2.5 sm:gap-3"
          >
            {activeItems.map((item) => {
              const isBusy = busyId === item.id;
              const isBought = justBoughtId === item.id;

              return (
                <div
                  key={item.id}
                  data-testid={`store-card-${item.id}`}
                  className={`relative rounded-[20px] px-2 pt-3 pb-2.5 flex flex-col items-center justify-between text-center transition-all duration-200 group ${
                    item.popular
                      ? 'bg-[#101334] border border-purple-400/60 shadow-[0_0_26px_rgba(139,92,246,0.38)]'
                      : 'bg-[#111535]/95 border border-[#323060]/80 hover:border-purple-400/50 shadow-[0_8px_20px_rgba(3,5,18,0.55)]'
                  }`}
                >
                  {/* Unified Featured Badge "شائع" */}
                  {item.popular && (
                    <span
                      data-testid="store-popular-badge"
                      className="absolute -top-3 left-1/2 -translate-x-1/2 px-3.5 py-0.5 rounded-full bg-gradient-to-r from-[#8B2CF5] via-[#A855F7] to-[#C026D3] text-white text-[11px] font-black tracking-wide shadow-[0_0_16px_rgba(168,85,247,0.85)] border border-fuchsia-200/50 whitespace-nowrap"
                    >
                      شائع
                    </span>
                  )}

                  {/* 3D Glossy Package Visual */}
                  <div className="mt-1 mb-1.5 flex items-center justify-center min-h-[60px] sm:min-h-[66px]">
                    <StorePackageIllustration
                      tab={activeTab}
                      tierLevel={item.tierLevel}
                      uid={`art-${item.id}`}
                    />
                  </div>

                  {/* Primary Amount (+ Secondary Gold Coin Bonus ONLY on Bundles Tab) */}
                  <div className="flex flex-col items-center justify-center mb-2.5 min-h-[40px]">
                    <span className="text-lg sm:text-[21px] font-black text-white leading-tight tabular-nums tracking-tight">
                      {item.primaryDisplay}
                    </span>

                    {activeTab === 'bundles' && item.bonusCoinsDisplay && (
                      <div className="mt-1 flex items-center justify-center gap-1">
                        <MiniGoldCoinIcon />
                        <span
                          dir="ltr"
                          className="text-[11px] sm:text-xs font-extrabold text-slate-200 tabular-nums"
                        >
                          +{item.coins.toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Glowing Purple Price Action Button */}
                  <button
                    type="button"
                    disabled={Boolean(busyId)}
                    data-testid={`store-buy-${item.id}`}
                    onClick={() =>
                      void triggerPurchase({
                        packageId: item.id,
                        tab: activeTab,
                        gems: item.gems,
                        coins: item.coins,
                        priceLabel: item.price,
                      })
                    }
                    className={`w-full min-h-[36px] py-1.5 px-2 rounded-xl font-black text-xs sm:text-[13px] transition-all duration-150 cursor-pointer flex items-center justify-center gap-1 active:scale-95 ${
                      isBought
                        ? 'bg-emerald-500 text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.7)]'
                        : 'bg-gradient-to-r from-[#8B2CF5] via-[#A855F7] to-[#C026D3] hover:brightness-110 text-white shadow-[0_0_16px_rgba(168,85,247,0.55)] border border-fuchsia-300/35'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isBought ? (
                      <Check className="w-4 h-4 stroke-[3]" />
                    ) : (
                      <span dir="ltr" className="tabular-nums">
                        {item.price}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* 4. SPECIAL OFFER BANNER — ONLY IN "الباقات" (BUNDLES) TAB */}
          {activeTab === 'bundles' && (
            <div
              data-testid="store-special-offer-banner"
              className="relative rounded-[20px] px-3.5 py-3 bg-[#101436] border border-[#443780]/75 shadow-[0_10px_28px_rgba(3,5,18,0.65),inset_0_0_24px_rgba(139,92,246,0.12)] flex items-center justify-between gap-3"
            >
              {/* Right side in RTL: Red Gift Box + Offer Copy */}
              <div className="flex items-center gap-3">
                <RedGiftBoxIcon />
                <div className="flex flex-col text-right">
                  <span className="text-sm sm:text-base font-black text-white leading-snug">
                    عرض خاص محدود
                  </span>
                  <span dir="ltr" className="text-xs font-extrabold text-purple-300 tracking-wide">
                    Bonus +100%
                  </span>
                </div>
              </div>

              {/* Left side in RTL: Glowing Purple "x2 Pack" CTA */}
              <button
                type="button"
                disabled={Boolean(busyId)}
                data-testid="store-x2-pack-btn"
                onClick={() =>
                  void triggerPurchase({
                    packageId: 'special_x2_pack',
                    tab: 'bundles',
                    gems: 500,
                    coins: 10000,
                    priceLabel: 'x2 Pack',
                  })
                }
                className="min-h-[42px] px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#8B2CF5] via-[#A855F7] to-[#C026D3] hover:brightness-110 active:scale-95 text-white font-black text-xs sm:text-sm border border-fuchsia-300/45 shadow-[0_0_22px_rgba(168,85,247,0.7)] transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center justify-center"
              >
                {busyId === 'special_x2_pack' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : justBoughtId === 'special_x2_pack' ? (
                  <Check className="w-4 h-4 stroke-[3]" />
                ) : (
                  <span dir="ltr">x2 Pack</span>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
