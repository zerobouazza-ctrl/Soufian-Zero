import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X, Dices, Check, Clapperboard, Trophy, Sparkles, ImagePlus, RotateCcw, LayoutGrid, Crown } from 'lucide-react';
import {
  DEFAULT_DICE_SKINS,
  type AdsConfiguration,
  type DiceChallengeStats,
  type DiceSkinConfig,
} from '../shared/appConfigTypes';
import { requestVerifiedRewardedAdBreak } from '../utils/h5AdsService';
import { resolveAssetUrl } from '../utils/assetUrl';

export interface UserSkinState {
  unlockedDiceSkins: string[];
  equippedDiceSkinId: string;
  tempDiceSkinId: string | null;
}

export interface DiceSkinModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerId: string;
  roomCode?: string | null;
  playerCoins: number;
  playerGems: number;
  skins: DiceSkinConfig[];
  userSkinState: UserSkinState;
  adsConfig?: AdsConfiguration | null;
  isActiveTurnNow?: boolean;
  onSkinsUpdated: (next: {
    coins?: number;
    gems?: number;
    unlockedDiceSkins: string[];
    equippedDiceSkinId: string;
    tempDiceSkinId: string | null;
  }) => void;
  onEmitSelectSkin?: (skinId: string) => void;
  onSwitchToBoardShop?: () => void;
  onSwitchToPawnShop?: () => void;
  onPauseGameAudio?: () => void;
  onResumeGameAudio?: () => void;
  lang: 'darija' | 'msa';
}

type ShopTab = 'coins' | 'ads' | 'challenges';

const LOCAL_AD_PROGRESS_KEY = 'moroccan_parchisi_dice_ad_progress';
const LOCAL_CHALLENGE_STATS_KEY = 'moroccan_parchisi_challenge_stats';
const LOCAL_CUSTOM_DICE_IMAGES_KEY = 'moroccan_parchisi_custom_dice_images';

const DICE_PREVIEW_IMAGES: Record<string, string> = {
  classic_ebony_gold: './assets/dice/classic_ebony_gold.png',
  northern_zellige: './assets/dice/northern_zellige.png',
  royal_ivory_jade: './assets/dice/royal_ivory_jade.png',
  royal_crystal_gold: './assets/dice/royal_crystal_gold.png',
  black_marble_silver: './assets/dice/black_marble_silver.png',
  boughaz_breeze: './assets/dice/boughaz_breeze.png',
  purple_neon: './assets/dice/purple_neon.png',
  marrakesh_ruby: './assets/dice/marrakesh_ruby.png',
  polished_bronze: './assets/dice/polished_bronze.png',
  tangier_dawn: './assets/dice/tangier_dawn.png',
  silver_moon: './assets/dice/silver_moon.png',
  golden_sultan: './assets/dice/golden_sultan.png',
};

function readCustomDiceImages(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(LOCAL_CUSTOM_DICE_IMAGES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCustomDiceImages(next: Record<string, string>) {
  try {
    window.localStorage.setItem(LOCAL_CUSTOM_DICE_IMAGES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function getUtcDayKey(now = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
}

function getUtcWeekKey(now = new Date()): string {
  const tmp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function emptyChallengeStats(): DiceChallengeStats {
  return {
    dailyDate: getUtcDayKey(),
    dailyPlayed: 0,
    dailyWon: 0,
    weeklyKey: getUtcWeekKey(),
    weeklyPlayed: 0,
    weeklyWon: 0,
  };
}

function readLocalAdProgress(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(LOCAL_AD_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalAdProgress(next: Record<string, number>) {
  try {
    window.localStorage.setItem(LOCAL_AD_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function readLocalChallengeStats(): DiceChallengeStats {
  const dayKey = getUtcDayKey();
  const weekKey = getUtcWeekKey();
  try {
    const raw = window.localStorage.getItem(LOCAL_CHALLENGE_STATS_KEY);
    if (!raw) return emptyChallengeStats();
    const parsed = JSON.parse(raw);
    return {
      dailyDate: dayKey,
      dailyPlayed: parsed?.dailyDate === dayKey ? Math.max(0, Number(parsed.dailyPlayed) || 0) : 0,
      dailyWon: parsed?.dailyDate === dayKey ? Math.max(0, Number(parsed.dailyWon) || 0) : 0,
      weeklyKey: weekKey,
      weeklyPlayed: parsed?.weeklyKey === weekKey ? Math.max(0, Number(parsed.weeklyPlayed) || 0) : 0,
      weeklyWon: parsed?.weeklyKey === weekKey ? Math.max(0, Number(parsed.weeklyWon) || 0) : 0,
    };
  } catch {
    return emptyChallengeStats();
  }
}

function mergeChallengeStats(a: DiceChallengeStats | null, b: DiceChallengeStats | null): DiceChallengeStats {
  const dayKey = getUtcDayKey();
  const weekKey = getUtcWeekKey();
  const aDailyOk = a && a.dailyDate === dayKey;
  const bDailyOk = b && b.dailyDate === dayKey;
  const aWeeklyOk = a && a.weeklyKey === weekKey;
  const bWeeklyOk = b && b.weeklyKey === weekKey;
  return {
    dailyDate: dayKey,
    dailyPlayed: Math.max(aDailyOk ? a!.dailyPlayed : 0, bDailyOk ? b!.dailyPlayed : 0),
    dailyWon: Math.max(aDailyOk ? a!.dailyWon : 0, bDailyOk ? b!.dailyWon : 0),
    weeklyKey: weekKey,
    weeklyPlayed: Math.max(aWeeklyOk ? a!.weeklyPlayed : 0, bWeeklyOk ? b!.weeklyPlayed : 0),
    weeklyWon: Math.max(aWeeklyOk ? a!.weeklyWon : 0, bWeeklyOk ? b!.weeklyWon : 0),
  };
}

/** Glossy 3D Gold Coin SVG icon */
const GlossyGoldCoinIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="dsCoinOuter" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#FFF7B0" />
        <stop offset="35%" stopColor="#FACC15" />
        <stop offset="78%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#92400E" />
      </radialGradient>
      <linearGradient id="dsCoinInner" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    <circle cx="16" cy="16" r="14.5" fill="url(#dsCoinOuter)" stroke="#FEF9C3" strokeWidth="1.2" />
    <circle cx="16" cy="16" r="10.8" fill="url(#dsCoinInner)" stroke="#FDE68A" strokeWidth="0.9" strokeOpacity="0.85" />
    <ellipse cx="12.5" cy="10" rx="5" ry="2.2" fill="#FFFFFF" fillOpacity="0.45" transform="rotate(-24 12.5 10)" />
    <path
      d="M16 9.6 L17.6 13.6 L21.8 14 L18.5 16.8 L19.5 21 L16 18.8 L12.5 21 L13.5 16.8 L10.2 14 L14.4 13.6 Z"
      fill="#FFFBEB"
      fillOpacity="0.82"
    />
  </svg>
);

/** High-resolution 3D dice image renderer with optional per-item image upload overlay */
const DicePreviewImage: React.FC<{
  skin: DiceSkinConfig;
  customImageUrl?: string;
  customizeMode: boolean;
  onTriggerUpload: (skinId: string) => void;
  onResetCustomImage: (skinId: string) => void;
}> = ({ skin, customImageUrl, customizeMode, onTriggerUpload, onResetCustomImage }) => {
  const src = resolveAssetUrl(
    customImageUrl ||
      skin.customTextureUrl ||
      DICE_PREVIEW_IMAGES[skin.id] ||
      './assets/dice/classic_ebony_gold.png'
  );

  return (
    <div className="relative w-[86px] h-[86px] sm:w-[96px] sm:h-[96px] shrink-0 flex items-center justify-center">
      <img
        src={src}
        alt={skin.nameDarija}
        loading="eager"
        decoding="async"
        draggable={false}
        className="w-full h-full object-contain rounded-2xl drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)] select-none transition-transform duration-200 hover:scale-105"
      />
      {customizeMode && (
        <div className="absolute inset-0 rounded-2xl bg-[#090B24]/70 border border-[#C084FC]/80 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1 p-1">
          <button
            type="button"
            onClick={() => onTriggerUpload(skin.id)}
            className="w-full py-1.5 px-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white text-[10.5px] font-black flex items-center justify-center gap-1 shadow-md hover:brightness-110 active:scale-95 transition"
          >
            <ImagePlus className="w-3.5 h-3.5 shrink-0" />
            <span>رفع صورة</span>
          </button>
          {customImageUrl && (
            <button
              type="button"
              onClick={() => onResetCustomImage(skin.id)}
              className="w-full py-1 px-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#E2E8F0] text-[10px] font-bold flex items-center justify-center gap-1 transition"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span>استعادة</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const DiceSkinModal: React.FC<DiceSkinModalProps> = ({
  isOpen,
  onClose,
  playerId,
  roomCode,
  playerCoins,
  skins,
  userSkinState,
  adsConfig,
  isActiveTurnNow,
  onSkinsUpdated,
  onEmitSelectSkin,
  onSwitchToBoardShop,
  onSwitchToPawnShop,
  onPauseGameAudio,
  onResumeGameAudio,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<ShopTab>('coins');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'info' | 'err'; text: string } | null>(null);
  const [adProgress, setAdProgress] = useState<Record<string, number>>(() => readLocalAdProgress());
  const [challengeStats, setChallengeStats] = useState<DiceChallengeStats>(() => readLocalChallengeStats());
  const [customImages, setCustomImages] = useState<Record<string, string>>(() => readCustomDiceImages());
  const [customizeMode, setCustomizeMode] = useState(false);
  const uploadTargetSkinIdRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [watchingAdFor, setWatchingAdFor] = useState<DiceSkinConfig | null>(null);

  const handleTriggerUpload = (skinId: string) => {
    uploadTargetSkinIdRef.current = skinId;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleImageFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = uploadTargetSkinIdRef.current;
    if (!file || !targetId) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const next = { ...customImages, [targetId]: reader.result };
      setCustomImages(next);
      writeCustomDiceImages(next);
      setStatusMsg({ type: 'ok', text: 'تم تحديث صورة النرد بنجاح!' });
    };
    reader.readAsDataURL(file);
  };

  const handleResetCustomImage = (skinId: string) => {
    const next = { ...customImages };
    delete next[skinId];
    setCustomImages(next);
    writeCustomDiceImages(next);
    setStatusMsg({ type: 'ok', text: 'تمت استعادة الصورة الافتراضية للنرد.' });
  };

  // Hydrate server ad & challenge progress whenever modal opens
  useEffect(() => {
    if (!isOpen || !playerId) return;
    let cancelled = false;
    setStatusMsg(null);
    const localAds = readLocalAdProgress();
    const localChallenges = readLocalChallengeStats();
    setAdProgress(localAds);
    setChallengeStats(localChallenges);

    fetch(`/api/skins/state?playerId=${encodeURIComponent(playerId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.success) return;
        if (data.diceAdProgress && typeof data.diceAdProgress === 'object') {
          const mergedAds: Record<string, number> = { ...localAds };
          for (const [k, v] of Object.entries(data.diceAdProgress)) {
            mergedAds[k] = Math.max(Number(mergedAds[k]) || 0, Number(v) || 0);
          }
          setAdProgress(mergedAds);
          writeLocalAdProgress(mergedAds);
        }
        if (data.diceChallengeStats) {
          setChallengeStats(mergeChallengeStats(data.diceChallengeStats, localChallenges));
        }
        if (Array.isArray(data.unlockedDiceSkins)) {
          const mergedUnlocked = Array.from(
            new Set(['classic_ebony_gold', ...userSkinState.unlockedDiceSkins, ...data.unlockedDiceSkins])
          );
          const nextEquipped =
            data.equippedDiceSkinId && mergedUnlocked.includes(data.equippedDiceSkinId)
              ? data.equippedDiceSkinId
              : userSkinState.equippedDiceSkinId;
          onSkinsUpdated({
            coins: typeof data.coins === 'number' ? data.coins : undefined,
            gems: typeof data.gems === 'number' ? data.gems : undefined,
            unlockedDiceSkins: mergedUnlocked,
            equippedDiceSkinId: nextEquipped,
            tempDiceSkinId: data.tempDiceSkinId ?? null,
          });
        }
      })
      .catch(() => {
        // offline fallback already loaded from localStorage
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, playerId]);

  // Merge provided dynamic skins with canonical 12 DEFAULT_DICE_SKINS so all 3 tabs stay populated
  const catalogSkins = useMemo(() => {
    const incomingMap = new Map<string, DiceSkinConfig>();
    for (const s of skins || []) {
      if (s && s.id) incomingMap.set(s.id, s);
    }
    const merged: DiceSkinConfig[] = DEFAULT_DICE_SKINS.map((canonical) => {
      const override = incomingMap.get(canonical.id);
      return override
        ? {
            ...canonical,
            ...override,
            unlockMethod: override.unlockMethod || canonical.unlockMethod,
            requiredAds: override.requiredAds ?? canonical.requiredAds,
            challengePeriod: override.challengePeriod ?? canonical.challengePeriod,
            challengeMetric: override.challengeMetric ?? canonical.challengeMetric,
            challengeTarget: override.challengeTarget ?? canonical.challengeTarget,
          }
        : canonical;
    });
    // Include any extra admin-created skins that are enabled
    for (const s of skins || []) {
      if (
        s.enabled &&
        !merged.some((m) => m.id === s.id) &&
        s.id !== 'atlas_sapphire' &&
        s.id !== 'sultan_amethyst'
      ) {
        merged.push(s);
      }
    }
    return merged.filter((s) => s.enabled);
  }, [skins]);

  const coinSkins = useMemo(
    () =>
      catalogSkins.filter(
        (s) =>
          s.unlockMethod === 'free' ||
          s.unlockMethod === 'coins' ||
          (!s.unlockMethod && (s.availability === 'free' || s.unlockCostCoins > 0))
      ),
    [catalogSkins]
  );

  const adSkins = useMemo(
    () => catalogSkins.filter((s) => s.unlockMethod === 'ads' && (s.requiredAds || 0) > 0),
    [catalogSkins]
  );

  const dailyChallengeSkins = useMemo(
    () => catalogSkins.filter((s) => s.unlockMethod === 'challenge' && s.challengePeriod === 'daily'),
    [catalogSkins]
  );

  const weeklyChallengeSkins = useMemo(
    () => catalogSkins.filter((s) => s.unlockMethod === 'challenge' && s.challengePeriod === 'weekly'),
    [catalogSkins]
  );

  if (!isOpen) return null;

  const isSkinOwned = (skin: DiceSkinConfig) =>
    skin.isDefault ||
    skin.availability === 'free' ||
    skin.unlockMethod === 'free' ||
    userSkinState.unlockedDiceSkins.includes(skin.id);

  const getChallengeCurrent = (skin: DiceSkinConfig): number => {
    if (skin.challengePeriod === 'daily' && skin.challengeMetric === 'matches_played') {
      return challengeStats.dailyPlayed;
    }
    if (skin.challengePeriod === 'daily' && skin.challengeMetric === 'matches_won') {
      return challengeStats.dailyWon;
    }
    if (skin.challengePeriod === 'weekly' && skin.challengeMetric === 'matches_played') {
      return challengeStats.weeklyPlayed;
    }
    if (skin.challengePeriod === 'weekly' && skin.challengeMetric === 'matches_won') {
      return challengeStats.weeklyWon;
    }
    return 0;
  };

  const handleEquipSkin = async (skinId: string) => {
    const matchedSkin = catalogSkins.find((s) => s.id === skinId);
    const ownedLocally =
      userSkinState.unlockedDiceSkins.includes(skinId) ||
      skinId === 'classic_ebony_gold' ||
      Boolean(matchedSkin?.isDefault || matchedSkin?.availability === 'free' || matchedSkin?.unlockMethod === 'free');

    setBusyId(skinId);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/skins/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          skinId,
          roomCode: roomCode || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        if (ownedLocally) {
          const nextUnlocked = Array.from(new Set([...userSkinState.unlockedDiceSkins, skinId]));
          onSkinsUpdated({
            unlockedDiceSkins: nextUnlocked,
            equippedDiceSkinId: skinId,
            tempDiceSkinId: null,
          });
          onEmitSelectSkin?.(skinId);
          setStatusMsg({ type: 'ok', text: 'تم تجهيز تصميم النرد بنجاح! سيشاهده الجميع على الطاولة.' });
          return;
        }
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تجهيز النرد حالياً.' });
        return;
      }
      onSkinsUpdated({
        coins: typeof data.coins === 'number' ? data.coins : undefined,
        gems: typeof data.gems === 'number' ? data.gems : undefined,
        unlockedDiceSkins: Array.from(new Set([...userSkinState.unlockedDiceSkins, ...(data.unlockedDiceSkins || []), skinId])),
        equippedDiceSkinId: data.equippedDiceSkinId || skinId,
        tempDiceSkinId: data.tempDiceSkinId ?? null,
      });
      onEmitSelectSkin?.(skinId);
      setStatusMsg({ type: 'ok', text: 'تم تجهيز تصميم النرد بنجاح! سيشاهده الجميع على الطاولة.' });
    } catch {
      const nextUnlocked = Array.from(new Set([...userSkinState.unlockedDiceSkins, skinId]));
      onSkinsUpdated({
        unlockedDiceSkins: nextUnlocked,
        equippedDiceSkinId: skinId,
        tempDiceSkinId: null,
      });
      onEmitSelectSkin?.(skinId);
      setStatusMsg({ type: 'ok', text: 'تم تجهيز تصميم النرد بنجاح!' });
    } finally {
      setBusyId(null);
    }
  };

  const handleBuyWithCoins = async (skin: DiceSkinConfig) => {
    if (isSkinOwned(skin)) {
      await handleEquipSkin(skin.id);
      return;
    }
    if (playerCoins < skin.unlockCostCoins) {
      setStatusMsg({
        type: 'err',
        text: `رصيد القطع الذهبية غير كافٍ (${playerCoins.toLocaleString()} / ${skin.unlockCostCoins.toLocaleString()}).`,
      });
      return;
    }

    setBusyId(skin.id);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/skins/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          skinId: skin.id,
          currency: 'coins',
          unlockType: 'permanent',
          roomCode: roomCode || undefined,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        if (resp.status === 409 && data?.alreadyOwned) {
          onSkinsUpdated({
            coins: data.coins,
            gems: data.gems,
            unlockedDiceSkins: Array.from(new Set([...userSkinState.unlockedDiceSkins, ...(data.unlockedDiceSkins || []), skin.id])),
            equippedDiceSkinId: skin.id,
            tempDiceSkinId: data.tempDiceSkinId ?? null,
          });
          onEmitSelectSkin?.(skin.id);
          setStatusMsg({ type: 'ok', text: 'هذا التصميم مملوك بالفعل وتم تجهيزه لك!' });
          return;
        }
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر إتمام عملية الشراء.' });
        return;
      }

      onSkinsUpdated({
        coins: data.coins,
        gems: data.gems,
        unlockedDiceSkins: data.unlockedDiceSkins,
        equippedDiceSkinId: data.equippedDiceSkinId,
        tempDiceSkinId: data.tempDiceSkinId ?? null,
      });
      onEmitSelectSkin?.(skin.id);
      setStatusMsg({
        type: 'ok',
        text: `مبروك! تم فتح "${skin.nameDarija}" وتجهيزه دائماً في حسابك.`,
      });
    } catch {
      // Offline graceful deduction fallback
      const nextCoins = Math.max(0, playerCoins - skin.unlockCostCoins);
      const nextUnlocked = Array.from(new Set([...userSkinState.unlockedDiceSkins, skin.id]));
      onSkinsUpdated({
        coins: nextCoins,
        unlockedDiceSkins: nextUnlocked,
        equippedDiceSkinId: skin.id,
        tempDiceSkinId: null,
      });
      setStatusMsg({
        type: 'ok',
        text: `مبروك! تم فتح "${skin.nameDarija}" وتجهيزه في حسابك.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleWatchRewardedAd = async (skin: DiceSkinConfig) => {
    if (watchingAdFor || busyId) return;
    const requiredAds = Math.max(1, skin.requiredAds || 3);
    setStatusMsg(null);
    setBusyId(skin.id);
    setWatchingAdFor(skin);

    try {
      const adResult = await requestVerifiedRewardedAdBreak({
        placementName: `dice_skin_${skin.id}`,
        adsConfig,
        isActiveTurnNow,
        onPauseGameAudio,
        onResumeGameAudio,
      });

      // STRICT COMPLIANCE: Only record progress when Google AdSense confirms a verified 'viewed' callback
      if (!adResult.completed || adResult.status !== 'viewed') {
        setStatusMsg({
          type: 'info',
          text: adResult.message,
        });
        return;
      }

      const resp = await fetch('/api/skins/watch-ad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          skinId: skin.id,
          roomCode: roomCode || undefined,
          verifiedBreakStatus: 'viewed',
        }),
      });
      const data = await resp.json();
      if (resp.ok && data?.success) {
        const nextMap: Record<string, number> = {
          ...adProgress,
          ...(data.diceAdProgress || {}),
          [skin.id]: Number(data.watchedCount) || (adProgress[skin.id] || 0) + 1,
        };
        setAdProgress(nextMap);
        writeLocalAdProgress(nextMap);
        onSkinsUpdated({
          unlockedDiceSkins: data.unlockedDiceSkins || userSkinState.unlockedDiceSkins,
          equippedDiceSkinId: data.equippedDiceSkinId || userSkinState.equippedDiceSkinId,
          tempDiceSkinId: data.tempDiceSkinId ?? null,
        });
        if (data.unlockedNow || nextMap[skin.id] >= requiredAds) {
          setStatusMsg({
            type: 'ok',
            text: `رائع! اكتملت الإشهارات وتم فتح "${skin.nameDarija}" — يمكنك تجهيزه الآن!`,
          });
        } else {
          setStatusMsg({
            type: 'ok',
            text: `تم احتساب الإشهار (${nextMap[skin.id]} / ${requiredAds}) لنرد "${skin.nameDarija}".`,
          });
        }
      } else {
        setStatusMsg({
          type: 'info',
          text: data?.error || 'تعذر تسجيل اكتمال الإعلان حالياً. يرجى المحاولة لاحقاً.',
        });
      }
    } catch {
      setStatusMsg({
        type: 'info',
        text: 'لا يوجد إعلان متاح حالياً. قد تكون خدمة الإعلانات قيد المراجعة أو غير متوفرة مؤقتاً — يرجى المحاولة لاحقاً.',
      });
    } finally {
      onResumeGameAudio?.();
      setWatchingAdFor(null);
      setBusyId(null);
    }
  };

  const handleClaimChallenge = async (skin: DiceSkinConfig) => {
    const current = getChallengeCurrent(skin);
    const target = Math.max(1, skin.challengeTarget || 1);
    if (current < target) return;

    setBusyId(skin.id);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/skins/claim-challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          skinId: skin.id,
          roomCode: roomCode || undefined,
          clientProgress: current,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data?.success) {
        onSkinsUpdated({
          coins: data.coins,
          gems: data.gems,
          unlockedDiceSkins: data.unlockedDiceSkins,
          equippedDiceSkinId: data.equippedDiceSkinId,
          tempDiceSkinId: data.tempDiceSkinId ?? null,
        });
        onEmitSelectSkin?.(skin.id);
        setStatusMsg({
          type: 'ok',
          text: `تهانينا! تم استلام وتجهيز "${skin.nameDarija}" بنجاح.`,
        });
        return;
      }
      throw new Error(data?.error || 'claim_failed');
    } catch {
      const nextUnlocked = Array.from(new Set([...userSkinState.unlockedDiceSkins, skin.id]));
      onSkinsUpdated({
        unlockedDiceSkins: nextUnlocked,
        equippedDiceSkinId: skin.id,
        tempDiceSkinId: null,
      });
      onEmitSelectSkin?.(skin.id);
      setStatusMsg({
        type: 'ok',
        text: `تهانينا! تم استلام وتجهيز "${skin.nameDarija}" بنجاح.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const renderChallengeCard = (skin: DiceSkinConfig) => {
    const owned = isSkinOwned(skin);
    const equipped = userSkinState.equippedDiceSkinId === skin.id;
    const target = Math.max(1, skin.challengeTarget || 1);
    const current = Math.min(target, getChallengeCurrent(skin));
    const pct = Math.min(100, Math.round((current / target) * 100));
    const readyToClaim = !owned && current >= target;
    const isBusy = busyId === skin.id;
    const title = lang === 'darija' ? skin.nameDarija : skin.nameMSA || skin.nameDarija;

    return (
      <div
        key={skin.id}
        className={`relative rounded-[22px] px-4 py-3.5 transition-all duration-200 border ${
          equipped
            ? 'bg-[#191546]/95 border-[#A855F7]/85 shadow-[0_0_24px_rgba(168,85,247,0.28)]'
            : readyToClaim
            ? 'bg-[#151A44]/95 border-[#34D399]/65 shadow-[0_0_20px_rgba(52,211,153,0.18)]'
            : 'bg-[#14173D]/90 border-[#383F7A]/60 hover:border-[#6366F1]/70'
        }`}
      >
        {owned && (
          <div className="absolute -top-2.5 left-4 px-2.5 py-0.5 rounded-full bg-[#064E3B] border border-[#34D399]/80 text-[#6EE7B7] text-[10px] font-black tracking-wide shadow-[0_0_12px_rgba(16,185,129,0.4)]">
            مملوك ✓ OWNED
          </div>
        )}

        <div className="flex items-center gap-3.5">
          {/* Right side (RTL start): High-Resolution 3D Dice Image */}
          <DicePreviewImage
            skin={skin}
            customImageUrl={customImages[skin.id]}
            customizeMode={customizeMode}
            onTriggerUpload={handleTriggerUpload}
            onResetCustomImage={handleResetCustomImage}
          />

          {/* Middle + Left side: Info & Progress / Claim */}
          <div className="flex-1 min-w-0 flex flex-col gap-2.5">
            <div>
              <h3 className="text-[16px] sm:text-[17px] font-black text-white leading-snug truncate">
                {title}
              </h3>
              <p className="text-[12px] text-[#9AA4CC] font-medium leading-relaxed mt-0.5">
                {skin.descriptionDarija}
              </p>
            </div>

            {owned ? (
              <div className="flex items-center justify-start">
                {equipped ? (
                  <button
                    type="button"
                    disabled
                    className="min-h-[44px] px-5 rounded-xl bg-[#064E3B]/55 border border-[#34D399] text-[#6EE7B7] font-black text-[13px] flex items-center gap-2 shadow-[0_0_14px_rgba(16,185,129,0.28)] cursor-default"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>مجهز حالياً</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleEquipSkin(skin.id)}
                    className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] hover:brightness-110 active:scale-[0.98] text-white font-black text-[13px] shadow-[0_0_16px_rgba(168,85,247,0.45)] transition disabled:opacity-50"
                  >
                    {isBusy ? 'جاري التجهيز...' : 'تجهيز'}
                  </button>
                )}
              </div>
            ) : readyToClaim ? (
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleClaimChallenge(skin)}
                  className="min-h-[44px] flex-1 min-w-[136px] px-4 rounded-xl bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399] hover:brightness-110 active:scale-[0.98] border border-[#A7F3D0]/80 text-[#022C22] font-black text-[13.5px] shadow-[0_0_20px_rgba(52,211,153,0.5)] flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{isBusy ? 'جاري الاستلام...' : 'استلام وتجهيز'}</span>
                </button>
                <div
                  dir="ltr"
                  className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#67E8F9] to-[#6EE7B7] border border-[#A7F3D0] text-[#052E16] font-black text-[13.5px] tabular-nums flex items-center justify-center shadow-[0_0_14px_rgba(103,232,249,0.4)]"
                >
                  {current} / {target}
                </div>
              </div>
            ) : (
              <div className="relative h-9 rounded-full bg-[#0C0F2C] border border-[#8B5CF6]/70 overflow-hidden shadow-[inset_0_2px_6px_rgba(0,0,0,0.6),0_0_14px_rgba(139,92,246,0.22)]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#60A5FA] to-[#818CF8] shadow-[0_0_14px_rgba(56,189,248,0.7)] transition-all duration-500"
                  style={{ width: `${Math.max(pct > 0 ? 12 : 0, pct)}%` }}
                />
                <div
                  dir="ltr"
                  className="absolute inset-0 flex items-center justify-center text-[13px] font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] tabular-nums"
                >
                  {current} / {target}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[160] flex items-center justify-center p-3 sm:p-4 bg-[#050718]/85 backdrop-blur-md"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget && !watchingAdFor) onClose();
      }}
    >
      <div
        className="relative w-full max-w-[460px] max-h-[90vh] flex flex-col rounded-[28px] overflow-hidden border border-[#6366F1]/40 shadow-[0_24px_70px_rgba(0,0,0,0.85),0_0_40px_rgba(124,58,237,0.22)]"
        style={{
          background:
            'radial-gradient(circle at 85% 6%, rgba(124,58,237,0.24) 0%, rgba(18,21,58,0.98) 38%, rgba(11,13,38,0.99) 100%)',
        }}
      >
        {/* Top Modal Header */}
        <div className="px-4 sm:px-5 pt-4 pb-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#5B21B6]/90 to-[#312E81]/90 border border-[#C084FC]/50 shadow-[0_0_18px_rgba(168,85,247,0.4)] flex items-center justify-center shrink-0">
              <Dices className="w-5 h-5 text-[#F3E8FF]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[18px] sm:text-[19px] font-black text-white leading-tight truncate">
                تصاميم وأشكال النرد
              </h2>
              <p className="text-[11.5px] text-[#98A2C9] font-medium truncate mt-0.5">
                اختر نردك المفضل — يظهر لجميع اللاعبين على الطاولة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Live Gold Coins Balance Pill */}
            <div
              dir="ltr"
              className="h-9 px-2.5 rounded-full bg-[#1C1E4B]/90 border border-[#F59E0B]/45 flex items-center gap-1.5 shadow-[0_0_12px_rgba(245,158,11,0.16)]"
              title="رصيد القطع الذهبية"
            >
              <GlossyGoldCoinIcon className="w-4 h-4 shrink-0" />
              <span className="text-[12.5px] font-black text-[#FDE68A] tabular-nums">
                {playerCoins.toLocaleString()}
              </span>
            </div>

            {/* Switch to Boards Shop */}
            {onSwitchToBoardShop && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToBoardShop();
                }}
                disabled={Boolean(watchingAdFor)}
                title="تصاميم وأشكال الطاولات"
                aria-label="تصاميم وأشكال الطاولات"
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-[#7C3AED]/30 border border-white/[0.14] hover:border-[#C084FC]/60 text-white/85 flex items-center justify-center transition disabled:opacity-40"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            )}

            {/* Switch to Pawns Shop */}
            {onSwitchToPawnShop && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToPawnShop();
                }}
                disabled={Boolean(watchingAdFor)}
                title="تصاميم وأشكال البيادق"
                aria-label="تصاميم وأشكال البيادق"
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-amber-500/30 border border-white/[0.14] hover:border-amber-300/60 text-amber-200 flex items-center justify-center transition disabled:opacity-40"
              >
                <Crown className="w-4 h-4" />
              </button>
            )}

            {/* Optional Custom Dice Image Upload Toggle */}
            <button
              type="button"
              onClick={() => setCustomizeMode((prev) => !prev)}
              disabled={Boolean(watchingAdFor)}
              title="رفع أو تغيير صور النرد"
              aria-label="رفع أو تغيير صور النرد"
              className={`w-10 h-10 rounded-full border flex items-center justify-center transition ${
                customizeMode
                  ? 'bg-[#7C3AED] border-[#E9D5FF] text-white shadow-[0_0_14px_rgba(168,85,247,0.65)]'
                  : 'bg-white/[0.08] hover:bg-white/[0.15] border-white/[0.14] text-white/80'
              }`}
            >
              <ImagePlus className="w-4 h-4" />
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              disabled={Boolean(watchingAdFor)}
              aria-label="إغلاق"
              className="w-11 h-11 rounded-full bg-white/[0.08] hover:bg-white/[0.15] active:scale-95 border border-white/[0.14] text-white/85 flex items-center justify-center transition disabled:opacity-40"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Hidden file input for attaching custom per-item dice images */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageFileSelected}
          className="hidden"
        />

        {/* 3-Tab Navigation Bar (RTL right-to-left: القطع الذهبية | الإشهارات | تحديات اللعب) */}
        <div className="px-3.5 py-2.5 bg-[#12153A]/95 border-b border-white/[0.07]">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('coins');
                setStatusMsg(null);
              }}
              className={`min-h-[44px] px-2 rounded-full text-[12.5px] sm:text-[13px] font-black flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'coins'
                  ? 'bg-gradient-to-r from-[#5B21B6]/85 via-[#7C3AED]/90 to-[#9333EA]/85 border border-[#D8B4FE] text-white shadow-[0_0_18px_rgba(168,85,247,0.65)]'
                  : 'text-[#9DA6CA] hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <GlossyGoldCoinIcon className="w-4 h-4 shrink-0" />
              <span className="truncate">القطع الذهبية</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('ads');
                setStatusMsg(null);
              }}
              className={`min-h-[44px] px-2 rounded-full text-[12.5px] sm:text-[13px] font-black flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'ads'
                  ? 'bg-gradient-to-r from-[#5B21B6]/85 via-[#7C3AED]/90 to-[#9333EA]/85 border border-[#D8B4FE] text-white shadow-[0_0_18px_rgba(168,85,247,0.65)]'
                  : 'text-[#9DA6CA] hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <Clapperboard className="w-4 h-4 shrink-0" />
              <span className="truncate">الإشهارات</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('challenges');
                setStatusMsg(null);
              }}
              className={`min-h-[44px] px-2 rounded-full text-[12.5px] sm:text-[13px] font-black flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'challenges'
                  ? 'bg-gradient-to-r from-[#5B21B6]/85 via-[#7C3AED]/90 to-[#9333EA]/85 border border-[#D8B4FE] text-white shadow-[0_0_18px_rgba(168,85,247,0.65)]'
                  : 'text-[#9DA6CA] hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <Trophy className="w-4 h-4 shrink-0" />
              <span className="truncate">تحديات اللعب</span>
            </button>
          </div>
        </div>

        {/* Inline Feedback Toast */}
        {statusMsg && (
          <div
            className={`mx-4 mt-3 px-3.5 py-2.5 rounded-xl text-[12.5px] font-bold border leading-relaxed ${
              statusMsg.type === 'ok'
                ? 'bg-[#064E3B]/55 border-[#34D399]/60 text-[#A7F3D0]'
                : statusMsg.type === 'info'
                ? 'bg-[#1E1B4B]/80 border-[#818CF8]/55 text-[#E0E7FF]'
                : 'bg-[#7F1D1D]/55 border-[#F87171]/60 text-[#FECACA]'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
          {/* === TAB 1: GOLD COINS ("القطع الذهبية") === */}
          {activeTab === 'coins' &&
            coinSkins.map((skin) => {
              const owned = isSkinOwned(skin);
              const equipped = userSkinState.equippedDiceSkinId === skin.id;
              const isBusy = busyId === skin.id;
              const title = lang === 'darija' ? skin.nameDarija : skin.nameMSA || skin.nameDarija;

              return (
                <div
                  key={skin.id}
                  className={`relative rounded-[22px] px-4 py-3.5 transition-all duration-200 border ${
                    equipped
                      ? 'bg-[#191546]/95 border-[#A855F7]/85 shadow-[0_0_24px_rgba(168,85,247,0.3)]'
                      : 'bg-[#14173D]/90 border-[#383F7A]/60 hover:border-[#6366F1]/75'
                  }`}
                >
                  {owned && (
                    <div className="absolute -top-2.5 left-4 px-2.5 py-0.5 rounded-full bg-[#064E3B] border border-[#34D399]/80 text-[#6EE7B7] text-[10px] font-black tracking-wide shadow-[0_0_12px_rgba(16,185,129,0.4)]">
                      مملوك ✓ OWNED
                    </div>
                  )}

                  <div className="flex items-center gap-3.5">
                    {/* Right side (RTL start): High-Resolution 3D Dice Image */}
                    <DicePreviewImage
                      skin={skin}
                      customImageUrl={customImages[skin.id]}
                      customizeMode={customizeMode}
                      onTriggerUpload={handleTriggerUpload}
                      onResetCustomImage={handleResetCustomImage}
                    />

                    {/* Middle + Left side: Title, Description, Single Clean Action Button */}
                    <div className="flex-1 min-w-0 flex flex-col gap-2.5">
                      <div>
                        <h3 className="text-[16px] sm:text-[17px] font-black text-white leading-snug">
                          {title}
                        </h3>
                        <p className="text-[12px] text-[#9AA4CC] font-medium leading-relaxed mt-0.5">
                          {skin.descriptionDarija}
                        </p>
                      </div>

                      <div className="flex items-center justify-start">
                        {equipped ? (
                          <button
                            type="button"
                            disabled
                            className="min-h-[44px] px-5 rounded-xl bg-[#064E3B]/55 border border-[#34D399] text-[#6EE7B7] font-black text-[13.5px] flex items-center gap-2 shadow-[0_0_14px_rgba(16,185,129,0.28)] cursor-default"
                          >
                            <Check className="w-4 h-4 stroke-[3]" />
                            <span>مجهز حالياً</span>
                          </button>
                        ) : owned ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleEquipSkin(skin.id)}
                            className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] hover:brightness-110 active:scale-[0.98] text-white font-black text-[13.5px] shadow-[0_0_16px_rgba(168,85,247,0.45)] transition disabled:opacity-50"
                          >
                            {isBusy ? 'جاري التجهيز...' : 'تجهيز'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleBuyWithCoins(skin)}
                            className="min-h-[44px] min-w-[138px] px-5 rounded-xl bg-gradient-to-r from-[#8B5CF6] via-[#A855F7] to-[#C084FC] hover:brightness-110 active:scale-[0.98] text-white font-black text-[15px] shadow-[0_0_18px_rgba(168,85,247,0.55)] flex items-center justify-center gap-2 transition disabled:opacity-50"
                          >
                            <GlossyGoldCoinIcon className="w-5 h-5 shrink-0" />
                            <span dir="ltr" className="tabular-nums">
                              {isBusy ? '...' : skin.unlockCostCoins.toLocaleString()}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

          {/* === TAB 2: REWARDED ADS ("الإشهارات") === */}
          {activeTab === 'ads' && (
            <div className="px-3.5 py-2 rounded-xl bg-[#111538]/90 border border-[#4F46E5]/35 text-[11.5px] font-semibold text-[#A5B4FC] leading-relaxed">
              يُحتسب التقدم تلقائياً بعد اكتمال عرض الإعلان عند توفره من مزود الإعلانات.
            </div>
          )}
          {activeTab === 'ads' &&
            adSkins.map((skin) => {
              const owned = isSkinOwned(skin);
              const equipped = userSkinState.equippedDiceSkinId === skin.id;
              const requiredAds = Math.max(1, skin.requiredAds || 3);
              const watched = owned
                ? requiredAds
                : Math.min(requiredAds, Math.max(0, adProgress[skin.id] || 0));
              const pct = Math.min(100, Math.round((watched / requiredAds) * 100));
              const isBusy = busyId === skin.id;
              const title = lang === 'darija' ? skin.nameDarija : skin.nameMSA || skin.nameDarija;

              return (
                <div
                  key={skin.id}
                  className={`relative rounded-[22px] px-4 py-3.5 transition-all duration-200 border ${
                    equipped
                      ? 'bg-[#191546]/95 border-[#A855F7]/85 shadow-[0_0_24px_rgba(168,85,247,0.3)]'
                      : 'bg-[#14173D]/90 border-[#383F7A]/60 hover:border-[#6366F1]/75'
                  }`}
                >
                  {owned && (
                    <div className="absolute -top-2.5 left-4 px-2.5 py-0.5 rounded-full bg-[#064E3B] border border-[#34D399]/80 text-[#6EE7B7] text-[10px] font-black tracking-wide shadow-[0_0_12px_rgba(16,185,129,0.4)]">
                      مملوك ✓ OWNED
                    </div>
                  )}

                  <div className="flex items-center gap-3.5">
                    {/* Right side: High-Resolution 3D Dice Image */}
                    <DicePreviewImage
                      skin={skin}
                      customImageUrl={customImages[skin.id]}
                      customizeMode={customizeMode}
                      onTriggerUpload={handleTriggerUpload}
                      onResetCustomImage={handleResetCustomImage}
                    />

                    {/* Middle + Left: Info, Progress Bar, Watch Ad / Equip */}
                    <div className="flex-1 min-w-0 flex flex-col gap-2.5">
                      <div>
                        <h3 className="text-[16px] sm:text-[17px] font-black text-white leading-snug">
                          {title}
                        </h3>
                        <p className="text-[12px] text-[#9AA4CC] font-medium leading-relaxed mt-0.5">
                          {skin.descriptionDarija}
                        </p>
                      </div>

                      {owned ? (
                        <div className="flex items-center justify-start">
                          {equipped ? (
                            <button
                              type="button"
                              disabled
                              className="min-h-[44px] px-5 rounded-xl bg-[#064E3B]/55 border border-[#34D399] text-[#6EE7B7] font-black text-[13.5px] flex items-center gap-2 shadow-[0_0_14px_rgba(16,185,129,0.28)] cursor-default"
                            >
                              <Check className="w-4 h-4 stroke-[3]" />
                              <span>مجهز حالياً</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleEquipSkin(skin.id)}
                              className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] hover:brightness-110 active:scale-[0.98] text-white font-black text-[13.5px] shadow-[0_0_16px_rgba(168,85,247,0.45)] transition disabled:opacity-50"
                            >
                              {isBusy ? 'جاري التجهيز...' : 'تجهيز'}
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-end gap-2.5">
                          {/* Progress Bar Column */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between text-[11.5px] font-bold text-[#E2E8F0] mb-1">
                              <span className="tabular-nums">
                                {watched} / {requiredAds} إشهارات
                              </span>
                            </div>
                            <div className="relative h-6 rounded-full bg-[#0C0F2C] border border-[#4338CA]/65 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#22D3EE] via-[#60A5FA] to-[#A855F7] shadow-[0_0_12px_rgba(56,189,248,0.65)] transition-all duration-500"
                                style={{ width: `${pct > 0 ? Math.max(16, pct) : 0}%` }}
                              />
                              <span
                                dir="ltr"
                                className="absolute inset-0 flex items-center justify-center text-[11px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] tabular-nums"
                              >
                                {pct}%
                              </span>
                            </div>
                          </div>

                          {/* Watch Ad Button */}
                          <button
                            type="button"
                            disabled={Boolean(busyId || watchingAdFor)}
                            onClick={() => handleWatchRewardedAd(skin)}
                            className="min-h-[44px] px-3.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] via-[#A855F7] to-[#C084FC] hover:brightness-110 active:scale-[0.98] text-white font-black text-[12.5px] shadow-[0_0_18px_rgba(168,85,247,0.55)] flex items-center justify-center gap-1.5 shrink-0 transition disabled:opacity-50"
                          >
                            <Clapperboard className="w-4 h-4 shrink-0" />
                            <span>شاهد إشهار</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

          {/* === TAB 3: PLAY CHALLENGES ("تحديات اللعب") === */}
          {activeTab === 'challenges' && (
            <div className="space-y-4">
              {/* Daily Challenges Section */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-[14px] font-black text-[#E9D5FF] tracking-wide">
                    تحديات اليوم
                  </h3>
                  <span className="text-[11px] font-bold text-[#8E98C4]">
                    تتجدد يومياً
                  </span>
                </div>
                {dailyChallengeSkins.map(renderChallengeCard)}
              </section>

              {/* Weekly Challenges Section */}
              <section className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-[14px] font-black text-[#E9D5FF] tracking-wide">
                    تحديات الأسبوع
                  </h3>
                  <span className="text-[11px] font-bold text-[#8E98C4]">
                    تتجدد أسبوعياً
                  </span>
                </div>
                {weeklyChallengeSkins.map(renderChallengeCard)}
              </section>
            </div>
          )}
        </div>

        {/* Ad Availability Verification Overlay */}
        {watchingAdFor && (
          <div className="absolute inset-0 z-30 bg-[#07091E]/92 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] border border-[#D8B4FE]/50 shadow-[0_0_28px_rgba(168,85,247,0.55)] flex items-center justify-center mb-4 animate-pulse">
              <Clapperboard className="w-8 h-8 text-white" />
            </div>
            <h3 className="text-base font-black text-white mb-1">
              جاري التحقق من توفر إعلان...
            </h3>
            <p className="text-xs text-[#A5B4FC] font-medium max-w-[260px] leading-relaxed">
              يتم الاتصال بمزود الإعلانات لعرض إعلان خاص بنرد &quot;{watchingAdFor.nameDarija}&quot;
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
