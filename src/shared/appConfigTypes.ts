import type { GameModeType, PlayerColor } from './parchisiEngine';

export type DiceSkinAvailability = 'free' | 'unlock_permanent' | 'temporary_one_roll' | 'both';

export type DiceSkinUnlockMethod = 'free' | 'coins' | 'ads' | 'challenge';

export interface DiceSkinConfig {
  id: string;
  nameDarija: string;
  nameMSA: string;
  descriptionDarija?: string;
  enabled: boolean;
  isDefault: boolean;
  availability: DiceSkinAvailability;
  unlockMethod?: DiceSkinUnlockMethod;
  unlockCostCoins: number;
  unlockCostGems: number;
  requiredAds?: number;
  challengePeriod?: 'daily' | 'weekly';
  challengeMetric?: 'matches_played' | 'matches_won';
  challengeTarget?: number;
  allowRewardedTempUnlock: boolean;
  faceGradient: string;
  borderColor: string;
  innerTrimColor: string;
  pipGradient: string;
  pipBorderColor: string;
  rivetColor: string;
  badgeGlowHex: string;
  customTextureUrl?: string | null;
}

export type PawnShapeStyle =
  | 'faceted_medallion'
  | 'zellige_octagram'
  | 'royal_crown'
  | 'fassi_ivory'
  | 'triangular_prism'
  | 'atlas_lion'
  | 'crystal_diamond'
  | 'heraldic_shield'
  | 'rif_falcon'
  | 'hex_prism'
  | 'crescent_star'
  | 'compass_rose'
  | 'sahara_gazelle'
  | 'royal_lotus'
  | 'kasbah_tower'
  | 'atlas_wolf'
  | 'sovereign_starburst';

export interface PawnSkinSetConfig {
  id: string;
  nameDarija: string;
  nameMSA: string;
  descriptionDarija?: string;
  enabled: boolean;
  isDefault: boolean;
  shapeStyle?: PawnShapeStyle;
  unlockMethod?: DiceSkinUnlockMethod;
  unlockCostCoins?: number;
  requiredAds?: number;
  challengePeriod?: 'daily' | 'weekly';
  challengeMetric?: 'matches_played' | 'matches_won';
  challengeTarget?: number;
  pawnImages: Record<PlayerColor, string>;
}

export interface BoardDesignConfig {
  id: string;
  nameDarija: string;
  nameMSA: string;
  descriptionDarija?: string;
  enabled: boolean;
  isDefault: boolean;
  unlockMethod?: DiceSkinUnlockMethod;
  unlockCostCoins?: number;
  requiredAds?: number;
  challengePeriod?: 'daily' | 'weekly';
  challengeMetric?: 'matches_played' | 'matches_won';
  challengeTarget?: number;
  boardImageUrl: string;
  frameAccentColor: string;
  overlayTint?: string;
}

export interface GameAppearanceConfig {
  id: string;
  name: string;
  homeBackgroundImage: string;
  gameBackgroundImage: string;
  primaryAccentHex: string;
  secondaryBgHex: string;
  headerBadgeTitle: string;
  iconStyle: 'royal_gold' | 'emerald_zellige' | 'indigo_kasbah';
}

export type AdPlacementMode = 'lobby_only' | 'between_matches' | 'post_match';

export interface AdsConfiguration {
  enabled: boolean;
  adsensePublisherId: string;
  adChannelId: string;
  rewardedAdsEnabled: boolean;
  allowedPlacement: AdPlacementMode;
  cooldownSeconds: number;
  dailyCapPerPlayer: number;
  rewardType: 'temp_dice_skin' | 'cosmetic_coins';
  rewardedDiceSkinId: string;
  rewardedCoinsAmount: number;
}

export interface InvitationSettingsConfig {
  allowMidMatchJoinIfSeatAvailable: boolean;
  allowSpectatorWhenFull: boolean;
  allowNextMatchQueue: boolean;
  shareableDuringActiveMatch: boolean;
  enabledModes: Record<GameModeType, boolean>;
}

export interface TableTierOverrideConfig {
  entryCoins: number;
  winPrizeCoins: number;
  starReward: number;
}

export interface EconomyRewardsConfig {
  welcomeCoins: number;
  welcomeGems: number;
  dailyRewardCoins: number;
  matchWinBonusCoins: number;
  matchWinXp: number;
  tierOverrides: Record<'beginner' | 'bronze' | 'silver' | 'gold' | 'diamond', TableTierOverrideConfig>;
}

export interface GameDefaultSettingsConfig {
  defaultTurnDurationSeconds: 15 | 30;
  threeSixesPenalty: boolean;
  mandatoryCapture: boolean;
  allOutSixMovesTwelve: boolean;
  captureBonusSteps: number;
  goalBonusSteps: number;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}

export interface AppDynamicConfig {
  version: number;
  updatedAt: number;
  diceSkins: DiceSkinConfig[];
  pawnSkins: PawnSkinSetConfig[];
  boardDesigns: BoardDesignConfig[];
  appearance: GameAppearanceConfig;
  ads: AdsConfiguration;
  invitations: InvitationSettingsConfig;
  economy?: EconomyRewardsConfig;
  gameSettings?: GameDefaultSettingsConfig;
}

export interface AppConfigVersionEntry {
  version: number;
  updatedAt: number;
  note: string;
  updatedBy: string;
  config: AppDynamicConfig;
}

export const DEFAULT_DICE_SKINS: DiceSkinConfig[] = [
  // === TAB 1: GOLD COINS ("القطع الذهبية") ===
  {
    id: 'classic_ebony_gold',
    nameDarija: 'نرد الأبنوس والذهب الأصيل',
    nameMSA: 'نرد الأبنوس والذهب الأصيل',
    descriptionDarija: 'النرد الملكي التقليدي بنقوش طنجة الذهبية',
    enabled: true,
    isDefault: true,
    availability: 'free',
    unlockMethod: 'free',
    unlockCostCoins: 0,
    unlockCostGems: 0,
    allowRewardedTempUnlock: false,
    faceGradient: 'linear-gradient(135deg, #1C140E 0%, #0E0A06 52%, #050302 100%)',
    borderColor: '#D4AF37',
    innerTrimColor: '#FDE68A',
    pipGradient: 'linear-gradient(45deg, #B45309 0%, #F59E0B 50%, #FEF08A 100%)',
    pipBorderColor: '#78350F',
    rivetColor: '#FDE68A',
    badgeGlowHex: '#F59E0B',
    customTextureUrl: null,
  },
  {
    id: 'northern_zellige',
    nameDarija: 'نرد الزليج الشمالي',
    nameMSA: 'نرد الزليج الشمالي',
    descriptionDarija: 'نقوش الزليج التقليدي بألوان الشمال والذهب',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'coins',
    unlockCostCoins: 1200,
    unlockCostGems: 0,
    allowRewardedTempUnlock: false,
    faceGradient: 'linear-gradient(135deg, #F8FAFC 0%, #DBEAFE 48%, #1D4ED8 100%)',
    borderColor: '#D4AF37',
    innerTrimColor: '#2563EB',
    pipGradient: 'linear-gradient(45deg, #1E3A8A 0%, #2563EB 55%, #F59E0B 100%)',
    pipBorderColor: '#1E3A8A',
    rivetColor: '#FACC15',
    badgeGlowHex: '#3B82F6',
    customTextureUrl: null,
  },
  {
    id: 'royal_ivory_jade',
    nameDarija: 'نرد العاج والزمرد الفاسي',
    nameMSA: 'نرد العاج والزمرد الفاسي',
    descriptionDarija: 'لمعة العاج الأبيض مع حواف الزمرد الفاسي الملكي',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'coins',
    unlockCostCoins: 1800,
    unlockCostGems: 0,
    allowRewardedTempUnlock: false,
    faceGradient: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 45%, #047857 100%)',
    borderColor: '#D4AF37',
    innerTrimColor: '#10B981',
    pipGradient: 'linear-gradient(45deg, #B45309 0%, #F59E0B 55%, #FEF08A 100%)',
    pipBorderColor: '#78350F',
    rivetColor: '#10B981',
    badgeGlowHex: '#10B981',
    customTextureUrl: null,
  },
  {
    id: 'royal_crystal_gold',
    nameDarija: 'نرد الكريستال والذهب الملكي',
    nameMSA: 'نرد الكريستال والذهب الملكي',
    descriptionDarija: 'بلورات كريستالية متلألئة مطعمة بالذهب الملكي',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'coins',
    unlockCostCoins: 3500,
    unlockCostGems: 0,
    allowRewardedTempUnlock: false,
    faceGradient: 'linear-gradient(135deg, #F8FAFC 0%, #CBD5E1 48%, #64748B 100%)',
    borderColor: '#F59E0B',
    innerTrimColor: '#FEF3C7',
    pipGradient: 'linear-gradient(45deg, #D97706 0%, #FDE047 60%, #FFFFFF 100%)',
    pipBorderColor: '#92400E',
    rivetColor: '#FEF08A',
    badgeGlowHex: '#FBBF24',
    customTextureUrl: null,
  },
  {
    id: 'black_marble_silver',
    nameDarija: 'نرد الرخام الأسود والفضة',
    nameMSA: 'نرد الرخام الأسود والفضة',
    descriptionDarija: 'رخام أسود مصقول بعروق فضية لامعة وفخامة عصرية',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'coins',
    unlockCostCoins: 5000,
    unlockCostGems: 0,
    allowRewardedTempUnlock: false,
    faceGradient: 'linear-gradient(135deg, #1E293B 0%, #0F172A 52%, #020617 100%)',
    borderColor: '#CBD5E1',
    innerTrimColor: '#F8FAFC',
    pipGradient: 'linear-gradient(45deg, #64748B 0%, #E2E8F0 55%, #FFFFFF 100%)',
    pipBorderColor: '#334155',
    rivetColor: '#E2E8F0',
    badgeGlowHex: '#CBD5E1',
    customTextureUrl: null,
  },

  // === TAB 2: REWARDED ADS ("الإشهارات") ===
  {
    id: 'boughaz_breeze',
    nameDarija: 'نرد نسيم البوغاز',
    nameMSA: 'نرد نسيم البوغاز',
    descriptionDarija: 'نقوش نسيم البحر بألوان البوغاز الهادئة',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    unlockCostGems: 0,
    requiredAds: 3,
    allowRewardedTempUnlock: true,
    faceGradient: 'linear-gradient(135deg, #7DD3FC 0%, #0EA5E9 52%, #0369A1 100%)',
    borderColor: '#BAE6FD',
    innerTrimColor: '#E0F2FE',
    pipGradient: 'linear-gradient(45deg, #E0F2FE 0%, #FFFFFF 60%, #FDE68A 100%)',
    pipBorderColor: '#0284C7',
    rivetColor: '#E0F2FE',
    badgeGlowHex: '#38BDF8',
    customTextureUrl: null,
  },
  {
    id: 'purple_neon',
    nameDarija: 'نرد النيون البنفسجي',
    nameMSA: 'نرد النيون البنفسجي',
    descriptionDarija: 'توهج النيون البنفسجي الساحر في ظلام اللعبة',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    unlockCostGems: 0,
    requiredAds: 5,
    allowRewardedTempUnlock: true,
    faceGradient: 'linear-gradient(135deg, #170B2B 0%, #0B0617 55%, #05020A 100%)',
    borderColor: '#C084FC',
    innerTrimColor: '#E879F9',
    pipGradient: 'linear-gradient(45deg, #A855F7 0%, #E879F9 55%, #FFFFFF 100%)',
    pipBorderColor: '#7E22CE',
    rivetColor: '#E879F9',
    badgeGlowHex: '#A855F7',
    customTextureUrl: null,
  },
  {
    id: 'marrakesh_ruby',
    nameDarija: 'نرد ياقوت مراكش الناري',
    nameMSA: 'نرد ياقوت مراكش الناري',
    descriptionDarija: 'ياقوت أحمر متوهج مطعم بالذهب من عبق مراكش',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    unlockCostGems: 0,
    requiredAds: 10,
    allowRewardedTempUnlock: true,
    faceGradient: 'linear-gradient(135deg, #991B1B 0%, #5B0A0A 55%, #1F0404 100%)',
    borderColor: '#F59E0B',
    innerTrimColor: '#FDE047',
    pipGradient: 'linear-gradient(45deg, #F59E0B 0%, #FDE047 55%, #FFFFFF 100%)',
    pipBorderColor: '#78350F',
    rivetColor: '#FDE047',
    badgeGlowHex: '#EF4444',
    customTextureUrl: null,
  },

  // === TAB 3: PLAY CHALLENGES ("تحديات اللعب") ===
  {
    id: 'polished_bronze',
    nameDarija: 'نرد البرونز المصقول',
    nameMSA: 'نرد البرونز المصقول',
    descriptionDarija: 'العب 3 مباريات اليوم',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    unlockCostGems: 0,
    challengePeriod: 'daily',
    challengeMetric: 'matches_played',
    challengeTarget: 3,
    allowRewardedTempUnlock: false,
    faceGradient: 'linear-gradient(135deg, #D69E7A 0%, #9A5B36 55%, #5C2E14 100%)',
    borderColor: '#F0C09E',
    innerTrimColor: '#FDE6D4',
    pipGradient: 'linear-gradient(45deg, #5C2E14 0%, #9A5B36 50%, #F0C09E 100%)',
    pipBorderColor: '#3B1A08',
    rivetColor: '#F0C09E',
    badgeGlowHex: '#D97706',
    customTextureUrl: null,
  },
  {
    id: 'tangier_dawn',
    nameDarija: 'نرد الفجر الطنجاوي',
    nameMSA: 'نرد الفجر الطنجاوي',
    descriptionDarija: 'اربح 5 مباريات اليوم',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    unlockCostGems: 0,
    challengePeriod: 'daily',
    challengeMetric: 'matches_won',
    challengeTarget: 5,
    allowRewardedTempUnlock: false,
    faceGradient: 'linear-gradient(135deg, #FBBF24 0%, #EA580C 48%, #1D4ED8 100%)',
    borderColor: '#F59E0B',
    innerTrimColor: '#FEF08A',
    pipGradient: 'linear-gradient(45deg, #F59E0B 0%, #FEF08A 60%, #FFFFFF 100%)',
    pipBorderColor: '#92400E',
    rivetColor: '#FEF08A',
    badgeGlowHex: '#F59E0B',
    customTextureUrl: null,
  },
  {
    id: 'silver_moon',
    nameDarija: 'نرد القمر الفضي',
    nameMSA: 'نرد القمر الفضي',
    descriptionDarija: 'العب 15 مباراة هذا الأسبوع',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    unlockCostGems: 0,
    challengePeriod: 'weekly',
    challengeMetric: 'matches_played',
    challengeTarget: 15,
    allowRewardedTempUnlock: false,
    faceGradient: 'linear-gradient(135deg, #F1F5F9 0%, #94A3B8 55%, #475569 100%)',
    borderColor: '#E2E8F0',
    innerTrimColor: '#FFFFFF',
    pipGradient: 'linear-gradient(45deg, #1E293B 0%, #475569 55%, #94A3B8 100%)',
    pipBorderColor: '#0F172A',
    rivetColor: '#F8FAFC',
    badgeGlowHex: '#94A3B8',
    customTextureUrl: null,
  },
  {
    id: 'golden_sultan',
    nameDarija: 'نرد السلطان الذهبي',
    nameMSA: 'نرد السلطان الذهبي',
    descriptionDarija: 'اربح 25 مباراة هذا الأسبوع',
    enabled: true,
    isDefault: false,
    availability: 'unlock_permanent',
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    unlockCostGems: 0,
    challengePeriod: 'weekly',
    challengeMetric: 'matches_won',
    challengeTarget: 25,
    allowRewardedTempUnlock: false,
    faceGradient: 'linear-gradient(135deg, #FEF08A 0%, #D97706 52%, #78350F 100%)',
    borderColor: '#FEF08A',
    innerTrimColor: '#FFFBEB',
    pipGradient: 'linear-gradient(45deg, #92400E 0%, #F59E0B 50%, #FEF9C3 100%)',
    pipBorderColor: '#451A03',
    rivetColor: '#FEF9C3',
    badgeGlowHex: '#FACC15',
    customTextureUrl: null,
  },
];

export const DEFAULT_PAWN_SKINS: PawnSkinSetConfig[] = [
  // === TAB 1: GOLD COINS ("القطع الذهبية") — 7 PAWN SETS ===
  {
    id: 'tangier_jewel_crowns',
    nameDarija: 'بيادق طنجة الدائرية الملكية',
    nameMSA: 'بيادق طنجة الدائرية الملكية',
    descriptionDarija: 'ميداليات دائرية كلاسيكية بإطار ذهبي مصقول وجوهرة نجمية بالألوان الأربعة الأساسية',
    enabled: true,
    isDefault: true,
    shapeStyle: 'faceted_medallion',
    unlockMethod: 'free',
    unlockCostCoins: 0,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'zellige_octagram_pawns',
    nameDarija: 'بيادق الزليج المثمّن',
    nameMSA: 'بيادق الزليج المثمّن',
    descriptionDarija: 'قطع مثمّنة الأوجه مستوحاة من الزليج المغربي الشمالي بنجمة ذهبية متشابكة',
    enabled: true,
    isDefault: false,
    shapeStyle: 'zellige_octagram',
    unlockMethod: 'coins',
    unlockCostCoins: 1200,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'royal_crown_pawns',
    nameDarija: 'بيادق التاج الملكي الذهبي',
    nameMSA: 'بيادق التاج الملكي الذهبي',
    descriptionDarija: 'ميداليات دائرية بإطار ذهبي فاخر مرصّعة بشعار التاج الملكي لكل لون أساسي',
    enabled: true,
    isDefault: false,
    shapeStyle: 'royal_crown',
    unlockMethod: 'coins',
    unlockCostCoins: 1600,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'fassi_ivory_pawns',
    nameDarija: 'بيادق فاس العاجية والزمرد',
    nameMSA: 'بيادق فاس العاجية والزمرد',
    descriptionDarija: 'تصميم فاسي دائري بحلقة عاجية مزخرفة بالذهب تبرز نقاء الألوان الأربعة الأساسية',
    enabled: true,
    isDefault: false,
    shapeStyle: 'fassi_ivory',
    unlockMethod: 'coins',
    unlockCostCoins: 2000,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'triangle_pyramid_pawns',
    nameDarija: 'بيادق المثلث الذهبي',
    nameMSA: 'بيادق المثلث الذهبي',
    descriptionDarija: 'بيادق مثلّثة الشكل بإطار ذهبي حاد وأوجه كريستالية ثلاثية واضحة على الطاولة',
    enabled: true,
    isDefault: false,
    shapeStyle: 'triangular_prism',
    unlockMethod: 'coins',
    unlockCostCoins: 2200,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'atlas_lion_pawns',
    nameDarija: 'بيادق أسد الأطلس',
    nameMSA: 'بيادق أسد الأطلس',
    descriptionDarija: 'ميداليات دائرية مهيبة يتوسطها شعار أسد الأطلس الذهبي المنحوت فوق الألوان الأربعة',
    enabled: true,
    isDefault: false,
    shapeStyle: 'atlas_lion',
    unlockMethod: 'coins',
    unlockCostCoins: 2600,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'crystal_diamond_pawns',
    nameDarija: 'بيادق الألماس المقطوع',
    nameMSA: 'بيادق الألماس المقطوع',
    descriptionDarija: 'بيادق مثمّنة بنقش ألماسي هندسي متعدّد الزوايا وإطار ذهبي مصقول',
    enabled: true,
    isDefault: false,
    shapeStyle: 'crystal_diamond',
    unlockMethod: 'coins',
    unlockCostCoins: 2800,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },

  // === TAB 2: REWARDED ADS ("الإشهارات") — 4 PAWN SETS ===
  {
    id: 'shield_chamali_pawns',
    nameDarija: 'بيادق درع الشمال',
    nameMSA: 'بيادق درع الشمال',
    descriptionDarija: 'بيادق على شكل درع شمالي بحواف ذهبية معدنية وشارة فروسية بارزة',
    enabled: true,
    isDefault: false,
    shapeStyle: 'heraldic_shield',
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    requiredAds: 3,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'rif_falcon_pawns',
    nameDarija: 'بيادق صقر الريف',
    nameMSA: 'بيادق صقر الريف',
    descriptionDarija: 'بيادق مثلّثة مقلوبة بشعار صقر الريف الذهبي المجنّح وتباين عالٍ للألوان الأربعة',
    enabled: true,
    isDefault: false,
    shapeStyle: 'rif_falcon',
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    requiredAds: 5,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'hex_prism_pawns',
    nameDarija: 'بيادق المنشور السداسي',
    nameMSA: 'بيادق المنشور السداسي',
    descriptionDarija: 'بيادق سداسية الأضلاع بخطوط هندسية حادة ولمسات ذهبية متألقة',
    enabled: true,
    isDefault: false,
    shapeStyle: 'hex_prism',
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    requiredAds: 5,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'crescent_star_pawns',
    nameDarija: 'بيادق الهلال والنجمة',
    nameMSA: 'بيادق الهلال والنجمة',
    descriptionDarija: 'ميداليات دائرية بإطار ذهبي مزخرفة بهلال ونجمة مغربية فوق الألوان الأربعة',
    enabled: true,
    isDefault: false,
    shapeStyle: 'crescent_star',
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    requiredAds: 10,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },

  // === TAB 3: GAMEPLAY CHALLENGES ("تحديات اللعب") — 3 DAILY + 3 WEEKLY ===
  {
    id: 'daily_compass_pawns',
    nameDarija: 'بيادق البوصلة الدائرية',
    nameMSA: 'بيادق البوصلة الدائرية',
    descriptionDarija: 'تحدي يومي: العب 3 مباريات اليوم لفتح بيادق البوصلة البحرية الدائرية',
    enabled: true,
    isDefault: false,
    shapeStyle: 'compass_rose',
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    challengePeriod: 'daily',
    challengeMetric: 'matches_played',
    challengeTarget: 3,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'daily_lotus_pawns',
    nameDarija: 'بيادق الزهرة الأندلسية',
    nameMSA: 'بيادق الزهرة الأندلسية',
    descriptionDarija: 'تحدي يومي: اربح مباراتين اليوم لفتح بيادق الوردة الأندلسية الدائرية بالذهب',
    enabled: true,
    isDefault: false,
    shapeStyle: 'royal_lotus',
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    challengePeriod: 'daily',
    challengeMetric: 'matches_won',
    challengeTarget: 2,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'daily_gazelle_pawns',
    nameDarija: 'بيادق غزال الصحراء',
    nameMSA: 'بيادق غزال الصحراء',
    descriptionDarija: 'تحدي يومي: العب 5 مباريات اليوم لفتح بيادق غزال الصحراء الذهبية الدائرية',
    enabled: true,
    isDefault: false,
    shapeStyle: 'sahara_gazelle',
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    challengePeriod: 'daily',
    challengeMetric: 'matches_played',
    challengeTarget: 5,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'weekly_atlas_wolf_pawns',
    nameDarija: 'بيادق ذئب الأطلس',
    nameMSA: 'بيادق ذئب الأطلس',
    descriptionDarija: 'تحدي أسبوعي: العب 10 مباريات هذا الأسبوع لفتح بيادق ذئب الأطلس المثلّثة',
    enabled: true,
    isDefault: false,
    shapeStyle: 'atlas_wolf',
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    challengePeriod: 'weekly',
    challengeMetric: 'matches_played',
    challengeTarget: 10,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'weekly_fortress_pawns',
    nameDarija: 'بيادق برج القصبة',
    nameMSA: 'بيادق برج القصبة',
    descriptionDarija: 'تحدي أسبوعي: العب 15 مباراة هذا الأسبوع لفتح بيادق برج القصبة المثمّنة',
    enabled: true,
    isDefault: false,
    shapeStyle: 'kasbah_tower',
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    challengePeriod: 'weekly',
    challengeMetric: 'matches_played',
    challengeTarget: 15,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
  {
    id: 'weekly_sovereign_pawns',
    nameDarija: 'بيادق السلطان الأسطورية',
    nameMSA: 'بيادق السلطان الأسطورية',
    descriptionDarija: 'تحدي أسبوعي: اربح 10 مباريات هذا الأسبوع لفتح بيادق السلطان المثمّنة المشعّة',
    enabled: true,
    isDefault: false,
    shapeStyle: 'sovereign_starburst',
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    challengePeriod: 'weekly',
    challengeMetric: 'matches_won',
    challengeTarget: 10,
    pawnImages: {
      red: './assets/aistudio/pawn_red_tangier.png',
      green: './assets/aistudio/pawn_green_tangier.png',
      blue: './assets/aistudio/pawn_blue_tangier.png',
      yellow: './assets/aistudio/pawn_yellow_tangier.png',
    },
  },
];

export const DEFAULT_BOARD_DESIGNS: BoardDesignConfig[] = [
  // === TAB 1: GOLD COINS ("القطع الذهبية") ===
  {
    id: 'tangier_classic_board',
    nameDarija: 'الطاولة الكلاسيكية الأصلية',
    nameMSA: 'الطاولة الكلاسيكية الأصلية',
    descriptionDarija: 'طاولة البارشيسي الطنجاوي الأصلية بترقيم 1 إلى 67 وخانات الأمان الكلاسيكية',
    enabled: true,
    isDefault: true,
    unlockMethod: 'free',
    unlockCostCoins: 0,
    boardImageUrl: './assets/aistudio/982616266_1794651549397763_437f608e.jpeg',
    frameAccentColor: '#D4AF37',
    overlayTint: 'none',
  },
  {
    id: 'northern_zellige_board',
    nameDarija: 'طاولة الزليج الشمالي',
    nameMSA: 'طاولة الزليج الشمالي',
    descriptionDarija: 'فسيفساء الزليج المغربي الشمالي بنقوش هندسية ملكية وإطار ذهبي',
    enabled: true,
    isDefault: false,
    unlockMethod: 'coins',
    unlockCostCoins: 1500,
    boardImageUrl: './assets/aistudio/IMG_9903_24f511f1.jpeg',
    frameAccentColor: '#3B82F6',
    overlayTint: 'none',
  },
  {
    id: 'royal_ebony_gold_board',
    nameDarija: 'طاولة الأبنوس والذهب الملكي',
    nameMSA: 'طاولة الأبنوس والذهب الملكي',
    descriptionDarija: 'فخامة الأبنوس الأسود المصقول المطعم بإطارات الذهب الملكي',
    enabled: true,
    isDefault: false,
    unlockMethod: 'coins',
    unlockCostCoins: 2500,
    boardImageUrl: './assets/aistudio/IMG_9904_303772bf.jpeg',
    frameAccentColor: '#EAB308',
    overlayTint: 'none',
  },
  {
    id: 'neon_night_board',
    nameDarija: 'طاولة النيون الليلي',
    nameMSA: 'طاولة النيون الليلي',
    descriptionDarija: 'أجواء الليل المتوهجة بخطوط النيون البنفسجية والزجاج المضيء',
    enabled: true,
    isDefault: false,
    unlockMethod: 'coins',
    unlockCostCoins: 4000,
    boardImageUrl: './assets/aistudio/IMG_9905_cc8a8285.jpeg',
    frameAccentColor: '#A855F7',
    overlayTint: 'none',
  },

  // === TAB 2: REWARDED ADS ("الإشهارات") ===
  {
    id: 'tangier_luxury_wood',
    nameDarija: 'طاولة الخشب الطنجاوي الفاخر',
    nameMSA: 'طاولة الخشب الطنجاوي الفاخر',
    descriptionDarija: 'تصميم خشبي أنيق مستوحى من طاولات البارشيسي الكلاسيكية.',
    enabled: true,
    isDefault: false,
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    requiredAds: 3,
    boardImageUrl: './assets/aistudio/IMG_9913_d0deb7c2.jpeg',
    frameAccentColor: '#D97706',
    overlayTint: 'none',
  },
  {
    id: 'cafe_hafa_tangier',
    nameDarija: 'طاولة مقهى الحافة • طنجة',
    nameMSA: 'طاولة مقهى الحافة • طنجة',
    descriptionDarija: 'تصميم مستوحى من مقهى الحافة التاريخي بجمال البحر والحرية.',
    enabled: true,
    isDefault: false,
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    requiredAds: 3,
    boardImageUrl: './assets/aistudio/IMG_9906_05d86e69.jpeg',
    frameAccentColor: '#38BDF8',
    overlayTint: 'none',
  },
  {
    id: 'talassemtane_park',
    nameDarija: 'طاولة منتزه تلاسمطان الطبيعي',
    nameMSA: 'طاولة منتزه تلاسمطان الطبيعي',
    descriptionDarija: 'تصميم يعكس طبيعة شفشاون الخلابة وغابات جبال الأطلس الساحرة.',
    enabled: true,
    isDefault: false,
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    requiredAds: 5,
    boardImageUrl: './assets/aistudio/IMG_9907_f508b05f.jpeg',
    frameAccentColor: '#10B981',
    overlayTint: 'none',
  },
  {
    id: 'casablanca_neon_future',
    nameDarija: 'طاولة نيون الدار البيضاء المستقبلية',
    nameMSA: 'طاولة نيون الدار البيضاء المستقبلية',
    descriptionDarija: 'توهج مستقبلي يجمع بين النيون العصري وعراقة الدار البيضاء.',
    enabled: true,
    isDefault: false,
    unlockMethod: 'ads',
    unlockCostCoins: 0,
    requiredAds: 10,
    boardImageUrl: './assets/aistudio/IMG_9908_94f0067a.jpeg',
    frameAccentColor: '#EC4899',
    overlayTint: 'none',
  },

  // === TAB 3: PLAY CHALLENGES ("تحديات اللعب") ===
  {
    id: 'boughaz_sea_board',
    nameDarija: 'طاولة بحر البوغاز',
    nameMSA: 'طاولة بحر البوغاز',
    descriptionDarija: 'العب 3 مباريات اليوم',
    enabled: true,
    isDefault: false,
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    challengePeriod: 'daily',
    challengeMetric: 'matches_played',
    challengeTarget: 3,
    boardImageUrl: './assets/aistudio/IMG_9909_097cc276.jpeg',
    frameAccentColor: '#22D3EE',
    overlayTint: 'none',
  },
  {
    id: 'tangier_dawn_board',
    nameDarija: 'طاولة الفجر الطنجاوي',
    nameMSA: 'طاولة الفجر الطنجاوي',
    descriptionDarija: 'اربح 5 مباريات اليوم',
    enabled: true,
    isDefault: false,
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    challengePeriod: 'daily',
    challengeMetric: 'matches_won',
    challengeTarget: 5,
    boardImageUrl: './assets/aistudio/IMG_9910_676157f7.jpeg',
    frameAccentColor: '#F59E0B',
    overlayTint: 'none',
  },
  {
    id: 'white_marble_gold_board',
    nameDarija: 'طاولة الرخام الأبيض والذهب',
    nameMSA: 'طاولة الرخام الأبيض والذهب',
    descriptionDarija: 'العب 15 مباراة هذا الأسبوع',
    enabled: true,
    isDefault: false,
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    challengePeriod: 'weekly',
    challengeMetric: 'matches_played',
    challengeTarget: 15,
    boardImageUrl: './assets/aistudio/IMG_9911_6cc0fccc.jpeg',
    frameAccentColor: '#FDE047',
    overlayTint: 'none',
  },
  {
    id: 'golden_sultan_board',
    nameDarija: 'طاولة السلطان الذهبي',
    nameMSA: 'طاولة السلطان الذهبي',
    descriptionDarija: 'اربح 25 مباراة هذا الأسبوع',
    enabled: true,
    isDefault: false,
    unlockMethod: 'challenge',
    unlockCostCoins: 0,
    challengePeriod: 'weekly',
    challengeMetric: 'matches_won',
    challengeTarget: 25,
    boardImageUrl: './assets/aistudio/IMG_9912_f2d0b35c.jpeg',
    frameAccentColor: '#FACC15',
    overlayTint: 'none',
  },
];

export const DEFAULT_ECONOMY_REWARDS: EconomyRewardsConfig = {
  welcomeCoins: 5200,
  welcomeGems: 25000,
  dailyRewardCoins: 500,
  matchWinBonusCoins: 0,
  matchWinXp: 50,
  tierOverrides: {
    beginner: { entryCoins: 500, winPrizeCoins: 1000, starReward: 2 },
    bronze: { entryCoins: 2000, winPrizeCoins: 4000, starReward: 3 },
    silver: { entryCoins: 5000, winPrizeCoins: 10000, starReward: 5 },
    gold: { entryCoins: 10000, winPrizeCoins: 20000, starReward: 8 },
    diamond: { entryCoins: 20000, winPrizeCoins: 40000, starReward: 11 },
  },
};

export const DEFAULT_GAME_SETTINGS: GameDefaultSettingsConfig = {
  defaultTurnDurationSeconds: 30,
  threeSixesPenalty: true,
  mandatoryCapture: true,
  allOutSixMovesTwelve: true,
  captureBonusSteps: 20,
  goalBonusSteps: 10,
  maintenanceMode: false,
  maintenanceMessage: '',
};

export const DEFAULT_APP_DYNAMIC_CONFIG: AppDynamicConfig = {
  version: 1,
  updatedAt: Date.now(),
  diceSkins: DEFAULT_DICE_SKINS,
  pawnSkins: DEFAULT_PAWN_SKINS,
  boardDesigns: DEFAULT_BOARD_DESIGNS,
  appearance: {
    id: 'imperial_kasbah',
    name: 'ليالي القصبة الطنجاوية',
    homeBackgroundImage: './assets/aistudio/857939468_2031558694177631_4684240194088144716_n_15c2e58f.webp',
    gameBackgroundImage: './assets/aistudio/870733450_1629121265346285_3734640220246527656_n_a56188da.webp',
    primaryAccentHex: '#F59E0B',
    secondaryBgHex: '#16052b',
    headerBadgeTitle: 'PARCHISI CHAMALI',
    iconStyle: 'royal_gold',
  },
  ads: {
    enabled: false,
    adsensePublisherId: '',
    adChannelId: '',
    rewardedAdsEnabled: false,
    allowedPlacement: 'between_matches',
    cooldownSeconds: 180,
    dailyCapPerPlayer: 5,
    rewardType: 'temp_dice_skin',
    rewardedDiceSkinId: 'marrakesh_ruby',
    rewardedCoinsAmount: 150,
  },
  invitations: {
    allowMidMatchJoinIfSeatAvailable: true,
    allowSpectatorWhenFull: true,
    allowNextMatchQueue: true,
    shareableDuringActiveMatch: true,
    enabledModes: {
      '1v1_classic': true,
      '2v2_team': true,
      '3p_guard': true,
      '4p_ffa': true,
    },
  },
  economy: DEFAULT_ECONOMY_REWARDS,
  gameSettings: DEFAULT_GAME_SETTINGS,
};

export interface DiceChallengeStats {
  dailyDate: string;
  dailyPlayed: number;
  dailyWon: number;
  weeklyKey: string;
  weeklyPlayed: number;
  weeklyWon: number;
}

