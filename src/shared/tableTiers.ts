/**
 * Moroccan Parchisi Tanjawi - Table Tiers Configuration
 * Authoritative tier configurations, gem entry fees, and win rewards.
 */

export type TableTierId = 'beginner' | 'bronze' | 'silver' | 'gold' | 'diamond';
export type GameVariant = 'classic' | 'spanish' | 'rapido';

export interface TableTierConfig {
  id: TableTierId;
  name: string;
  nameDarija: string;
  nameMSA: string;
  entryCoins: number;
  entryGems: number;
  winPrizeCoins: number;
  winPrizeGems: number;
  starReward: number;
  flameReward?: number;
  multiplier?: string;
  badgeText?: string;
  theme: {
    accent: string;
    border: string;
    glow: string;
    cardBg: string;
    archGrad: string;
    chestAccent: string;
    pillBg: string;
  };
  descriptionDarija: string;
  descriptionMSA: string;
}

export const TABLE_TIERS: TableTierConfig[] = [
  {
    id: 'beginner',
    name: 'TRAINEE',
    nameDarija: 'مبتدئ (طنجاوي)',
    nameMSA: 'مبتدئ (طنجاوي أصيل)',
    entryCoins: 500,
    entryGems: 500,
    winPrizeCoins: 1000,
    winPrizeGems: 900,
    starReward: 2,
    theme: {
      accent: '#EAB308',
      border: '#D97706',
      glow: 'rgba(234, 179, 8, 0.4)',
      cardBg: 'from-[#221035] via-[#1A0A2D] to-[#120520]',
      archGrad: 'from-[#78350F] via-[#D97706] to-[#FDE68A]',
      chestAccent: '#0D9488',
      pillBg: 'from-[#059669] to-[#10B981]',
    },
    descriptionDarija: 'طابلة للمبتدئين للتجربة والتعلم برهان 500 قطعة ذهبية.',
    descriptionMSA: 'طاولة مثالية للمبتدئين برهان 500 قطعة ذهبية وجوائز مضاعفة.',
  },
  {
    id: 'bronze',
    name: 'BRONZE',
    nameDarija: 'برونزي (طنجة الأصيل)',
    nameMSA: 'برونزي (كأس طنجة)',
    entryCoins: 2000,
    entryGems: 2000,
    winPrizeCoins: 4000,
    winPrizeGems: 3600,
    starReward: 3,
    theme: {
      accent: '#F59E0B',
      border: '#B45309',
      glow: 'rgba(245, 158, 11, 0.45)',
      cardBg: 'from-[#2A143D] via-[#1C0D2F] to-[#130722]',
      archGrad: 'from-[#92400E] via-[#F59E0B] to-[#FEF3C7]',
      chestAccent: '#0284C7',
      pillBg: 'from-[#059669] to-[#10B981]',
    },
    descriptionDarija: 'مواجهة برونزية حماسية برهان 2,000 قطعة ذهبية وجوائز 4K.',
    descriptionMSA: 'منافسة برونزية برهان 2,000 قطعة ذهبية وجائزة 4K كوينز.',
  },
  {
    id: 'silver',
    name: 'SILVER',
    nameDarija: 'فضي (الملكي)',
    nameMSA: 'فضي (البطولة الملكية)',
    entryCoins: 5000,
    entryGems: 5000,
    winPrizeCoins: 10000,
    winPrizeGems: 9000,
    starReward: 5,
    theme: {
      accent: '#E2E8F0',
      border: '#94A3B8',
      glow: 'rgba(226, 232, 240, 0.45)',
      cardBg: 'from-[#1E193C] via-[#16122E] to-[#0F0B20]',
      archGrad: 'from-[#475569] via-[#CBD5E1] to-[#F8FAFC]',
      chestAccent: '#06B6D4',
      pillBg: 'from-[#059669] to-[#10B981]',
    },
    descriptionDarija: 'طابلة فضية للمحترفين برهان 5,000 قطعة ذهبية وجوائز 10K.',
    descriptionMSA: 'طاولة فضية للمحترفين برهان 5,000 قطعة ذهبية وجائزة 10K كوينز.',
  },
  {
    id: 'gold',
    name: 'GOLD',
    nameDarija: 'ذهبي (السطوة)',
    nameMSA: 'ذهبي (سطوة الملوك)',
    entryCoins: 10000,
    entryGems: 10000,
    winPrizeCoins: 20000,
    winPrizeGems: 18000,
    starReward: 8,
    flameReward: 20,
    multiplier: 'X1.3',
    badgeText: 'HOT',
    theme: {
      accent: '#FBBF24',
      border: '#D97706',
      glow: 'rgba(251, 191, 36, 0.55)',
      cardBg: 'from-[#321245] via-[#240C33] to-[#150522]',
      archGrad: 'from-[#B45309] via-[#FBBF24] to-[#FFFBEB]',
      chestAccent: '#A855F7',
      pillBg: 'from-[#059669] to-[#10B981]',
    },
    descriptionDarija: 'طابلة ذهبية كبرى برهان 10,000 قطعة ذهبية ومضاعف 1.3X.',
    descriptionMSA: 'طاولة ذهبية كبرى برهان 10,000 قطعة ذهبية ومضاعف أرباح 1.3X.',
  },
  {
    id: 'diamond',
    name: 'DIAMOND',
    nameDarija: 'الماس (النخبة)',
    nameMSA: 'الماس (نخبة الأبطال)',
    entryCoins: 20000,
    entryGems: 20000,
    winPrizeCoins: 40000,
    winPrizeGems: 36000,
    starReward: 11,
    flameReward: 25,
    multiplier: 'X1.3',
    badgeText: 'SUPER UNDO',
    theme: {
      accent: '#38BDF8',
      border: '#0284C7',
      glow: 'rgba(56, 189, 248, 0.6)',
      cardBg: 'from-[#0F2342] via-[#0B172E] to-[#070E1E]',
      archGrad: 'from-[#0369A1] via-[#38BDF8] to-[#E0F2FE]',
      chestAccent: '#38BDF8',
      pillBg: 'from-[#059669] to-[#10B981]',
    },
    descriptionDarija: 'أعلى مستوى برهان 20,000 قطعة ذهبية وجوائز 40K ونجوم مضاعفة.',
    descriptionMSA: 'طاولة الماس للنخبة برهان 20,000 قطعة ذهبية وجوائز أسطورية.',
  },
];

export function getTierConfig(tierId: TableTierId | string): TableTierConfig {
  const found = TABLE_TIERS.find((t) => t.id === tierId);
  return found || TABLE_TIERS[0];
}

export interface GemStakeTierConfig {
  id: string;
  tableTierId: TableTierId;
  stakeGems: number;
  displayValue: string;
  winPrizeGems: number;
  titleAr: string;
}

export const GEM_STAKE_TIERS: GemStakeTierConfig[] = [
  { id: 'gems_500', tableTierId: 'beginner', stakeGems: 500, displayValue: '500', winPrizeGems: 1000, titleAr: 'طاولة المبتدئين' },
  { id: 'gems_2000', tableTierId: 'bronze', stakeGems: 2000, displayValue: '2,000', winPrizeGems: 4000, titleAr: 'طاولة البرونز' },
  { id: 'gems_5000', tableTierId: 'silver', stakeGems: 5000, displayValue: '5,000', winPrizeGems: 10000, titleAr: 'طاولة الفضة' },
  { id: 'gems_10000', tableTierId: 'gold', stakeGems: 10000, displayValue: '10,000', winPrizeGems: 20000, titleAr: 'طاولة الذهب' },
  { id: 'gems_25000', tableTierId: 'diamond', stakeGems: 25000, displayValue: '25,000', winPrizeGems: 50000, titleAr: 'طاولة الألماس' },
  { id: 'gems_50000', tableTierId: 'diamond', stakeGems: 50000, displayValue: '50,000', winPrizeGems: 100000, titleAr: 'طاولة النخبة' },
  { id: 'gems_100000', tableTierId: 'diamond', stakeGems: 100000, displayValue: '100,000', winPrizeGems: 200000, titleAr: 'طاولة الأساتذة' },
  { id: 'gems_500000', tableTierId: 'diamond', stakeGems: 500000, displayValue: '500,000', winPrizeGems: 1000000, titleAr: 'طاولة الملوك' },
  { id: 'gems_1m', tableTierId: 'diamond', stakeGems: 1000000, displayValue: '1M', winPrizeGems: 2000000, titleAr: 'طاولة المليون' },
  { id: 'gems_5m', tableTierId: 'diamond', stakeGems: 5000000, displayValue: '5M', winPrizeGems: 10000000, titleAr: 'طاولة الأساطير' },
  { id: 'gems_10m', tableTierId: 'diamond', stakeGems: 10000000, displayValue: '10M', winPrizeGems: 20000000, titleAr: 'الطاولة الإمبراطورية' },
];

