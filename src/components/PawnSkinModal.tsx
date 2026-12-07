import React, { useEffect, useMemo, useState } from 'react';
import { X, Crown, Check, Clapperboard, Trophy, Sparkles, ZoomIn, Dices, LayoutGrid } from 'lucide-react';
import {
  DEFAULT_PAWN_SKINS,
  type AdsConfiguration,
  type DiceChallengeStats,
  type PawnShapeStyle,
  type PawnSkinSetConfig,
} from '../shared/appConfigTypes';
import { requestVerifiedRewardedAdBreak } from '../utils/h5AdsService';
import {
  CORE_PAWN_COLORS_ORDER,
  CORE_PAWN_COLOR_LABELS_AR,
  PawnPieceIcon,
  PawnSetQuadPreview,
} from './PawnPieceArtwork';

export interface UserPawnState {
  unlockedPawnSkins: string[];
  equippedPawnSkinId: string;
}

export interface PawnSkinModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerId: string;
  playerCoins: number;
  pawns: PawnSkinSetConfig[];
  userPawnState: UserPawnState;
  adsConfig?: AdsConfiguration | null;
  isActiveTurnNow?: boolean;
  onPawnsUpdated: (next: {
    coins?: number;
    gems?: number;
    unlockedPawnSkins: string[];
    equippedPawnSkinId: string;
  }) => void;
  onSwitchToDiceShop?: () => void;
  onSwitchToBoardShop?: () => void;
  onPauseGameAudio?: () => void;
  onResumeGameAudio?: () => void;
  lang: 'darija' | 'msa';
}

type PawnShopTab = 'coins' | 'ads' | 'challenges';

const LOCAL_PAWN_AD_PROGRESS_KEY = 'moroccan_parchisi_pawn_ad_progress';
const LOCAL_CHALLENGE_STATS_KEY = 'moroccan_parchisi_challenge_stats';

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

function readLocalPawnAdProgress(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(LOCAL_PAWN_AD_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalPawnAdProgress(next: Record<string, number>) {
  try {
    window.localStorage.setItem(LOCAL_PAWN_AD_PROGRESS_KEY, JSON.stringify(next));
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
      <radialGradient id="psCoinOuter" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#FFF7B0" />
        <stop offset="35%" stopColor="#FACC15" />
        <stop offset="78%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#92400E" />
      </radialGradient>
      <linearGradient id="psCoinInner" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    <circle cx="16" cy="16" r="14.5" fill="url(#psCoinOuter)" stroke="#FEF9C3" strokeWidth="1.2" />
    <circle cx="16" cy="16" r="10.8" fill="url(#psCoinInner)" stroke="#FDE68A" strokeWidth="0.9" strokeOpacity="0.85" />
    <ellipse cx="12.5" cy="10" rx="5" ry="2.2" fill="#FFFFFF" fillOpacity="0.45" transform="rotate(-24 12.5 10)" />
    <path
      d="M16 9.6 L17.6 13.6 L21.8 14 L18.5 16.8 L19.5 21 L16 18.8 L12.5 21 L13.5 16.8 L10.2 14 L14.4 13.6 Z"
      fill="#FFFBEB"
      fillOpacity="0.82"
    />
  </svg>
);

export const PawnSkinModal: React.FC<PawnSkinModalProps> = ({
  isOpen,
  onClose,
  playerId,
  playerCoins,
  pawns,
  userPawnState,
  adsConfig,
  isActiveTurnNow,
  onPawnsUpdated,
  onSwitchToDiceShop,
  onSwitchToBoardShop,
  onPauseGameAudio,
  onResumeGameAudio,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<PawnShopTab>('coins');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'info' | 'err'; text: string } | null>(null);
  const [adProgress, setAdProgress] = useState<Record<string, number>>(() => readLocalPawnAdProgress());
  const [challengeStats, setChallengeStats] = useState<DiceChallengeStats>(() => readLocalChallengeStats());
  const [zoomPawnSet, setZoomPawnSet] = useState<PawnSkinSetConfig | null>(null);
  const [watchingAdFor, setWatchingAdFor] = useState<PawnSkinSetConfig | null>(null);

  useEffect(() => {
    if (!isOpen || !playerId) return;
    let cancelled = false;
    setStatusMsg(null);
    const localAds = readLocalPawnAdProgress();
    const localChallenges = readLocalChallengeStats();
    setAdProgress(localAds);
    setChallengeStats(localChallenges);

    fetch(`/api/pawns/state?playerId=${encodeURIComponent(playerId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.success) return;
        if (data.pawnAdProgress && typeof data.pawnAdProgress === 'object') {
          const mergedAds: Record<string, number> = { ...localAds };
          for (const [k, v] of Object.entries(data.pawnAdProgress)) {
            mergedAds[k] = Math.max(Number(mergedAds[k]) || 0, Number(v) || 0);
          }
          setAdProgress(mergedAds);
          writeLocalPawnAdProgress(mergedAds);
        }
        if (data.diceChallengeStats) {
          setChallengeStats(mergeChallengeStats(data.diceChallengeStats, localChallenges));
        }
        if (Array.isArray(data.unlockedPawnSkins)) {
          const mergedUnlocked = Array.from(
            new Set([
              'tangier_jewel_crowns',
              ...userPawnState.unlockedPawnSkins,
              ...data.unlockedPawnSkins.filter((p: unknown): p is string => typeof p === 'string'),
            ])
          );
          const candidateEquipped =
            typeof data.equippedPawnSkinId === 'string' && mergedUnlocked.includes(data.equippedPawnSkinId)
              ? data.equippedPawnSkinId
              : mergedUnlocked.includes(userPawnState.equippedPawnSkinId)
              ? userPawnState.equippedPawnSkinId
              : 'tangier_jewel_crowns';
          onPawnsUpdated({
            coins: typeof data.coins === 'number' ? data.coins : undefined,
            gems: typeof data.gems === 'number' ? data.gems : undefined,
            unlockedPawnSkins: mergedUnlocked,
            equippedPawnSkinId: candidateEquipped,
          });
        }
      })
      .catch(() => {
        // offline fallback hydrated from localStorage
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, playerId]);

  // Merge provided dynamic pawn skins with canonical 11 DEFAULT_PAWN_SKINS
  const catalogPawns = useMemo(() => {
    const incomingMap = new Map<string, PawnSkinSetConfig>();
    for (const p of pawns || []) {
      if (p && p.id) incomingMap.set(p.id, p);
    }
    const merged: PawnSkinSetConfig[] = DEFAULT_PAWN_SKINS.map((canonical) => {
      if (canonical.id === 'tangier_jewel_crowns') {
        const override = incomingMap.get(canonical.id);
        return {
          ...canonical,
          pawnImages: {
            ...canonical.pawnImages,
            ...(override?.pawnImages || {}),
          },
        };
      }
      const override = incomingMap.get(canonical.id);
      return override
        ? {
            ...canonical,
            ...override,
            isDefault: false,
            shapeStyle: canonical.shapeStyle || override.shapeStyle,
            unlockMethod: override.unlockMethod || canonical.unlockMethod,
            unlockCostCoins: override.unlockCostCoins ?? canonical.unlockCostCoins,
            requiredAds: override.requiredAds ?? canonical.requiredAds,
            challengePeriod: override.challengePeriod ?? canonical.challengePeriod,
            challengeMetric: override.challengeMetric ?? canonical.challengeMetric,
            challengeTarget: override.challengeTarget ?? canonical.challengeTarget,
          }
        : canonical;
    });
    for (const p of pawns || []) {
      if (p.enabled && !merged.some((m) => m.id === p.id)) {
        merged.push(p);
      }
    }
    return merged.filter((p) => p.enabled);
  }, [pawns]);

  const coinPawns = useMemo(
    () =>
      catalogPawns.filter(
        (p) =>
          p.unlockMethod === 'free' ||
          p.unlockMethod === 'coins' ||
          (!p.unlockMethod && (p.isDefault || (p.unlockCostCoins || 0) > 0))
      ),
    [catalogPawns]
  );

  const adPawns = useMemo(
    () => catalogPawns.filter((p) => p.unlockMethod === 'ads' && (p.requiredAds || 0) > 0),
    [catalogPawns]
  );

  const dailyChallengePawns = useMemo(
    () => catalogPawns.filter((p) => p.unlockMethod === 'challenge' && p.challengePeriod === 'daily'),
    [catalogPawns]
  );

  const weeklyChallengePawns = useMemo(
    () => catalogPawns.filter((p) => p.unlockMethod === 'challenge' && p.challengePeriod === 'weekly'),
    [catalogPawns]
  );

  if (!isOpen) return null;

  const isPawnOwned = (pawnSet: PawnSkinSetConfig) =>
    pawnSet.isDefault ||
    pawnSet.unlockMethod === 'free' ||
    userPawnState.unlockedPawnSkins.includes(pawnSet.id);

  const getChallengeCurrent = (pawnSet: PawnSkinSetConfig): number => {
    if (pawnSet.challengePeriod === 'daily' && pawnSet.challengeMetric === 'matches_played') {
      return challengeStats.dailyPlayed;
    }
    if (pawnSet.challengePeriod === 'daily' && pawnSet.challengeMetric === 'matches_won') {
      return challengeStats.dailyWon;
    }
    if (pawnSet.challengePeriod === 'weekly' && pawnSet.challengeMetric === 'matches_played') {
      return challengeStats.weeklyPlayed;
    }
    if (pawnSet.challengePeriod === 'weekly' && pawnSet.challengeMetric === 'matches_won') {
      return challengeStats.weeklyWon;
    }
    return 0;
  };

  const handleEquipPawn = async (pawnSet: PawnSkinSetConfig) => {
    setBusyId(pawnSet.id);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/pawns/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, pawnId: pawnSet.id }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        if (isPawnOwned(pawnSet)) {
          onPawnsUpdated({
            unlockedPawnSkins: userPawnState.unlockedPawnSkins,
            equippedPawnSkinId: pawnSet.id,
          });
          setStatusMsg({ type: 'ok', text: `تم تجهيز "${pawnSet.nameDarija}" بنجاح! ستظهر فوراً على الطاولة.` });
          return;
        }
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تجهيز البيادق حالياً.' });
        return;
      }
      onPawnsUpdated({
        coins: data.coins,
        gems: data.gems,
        unlockedPawnSkins: data.unlockedPawnSkins,
        equippedPawnSkinId: data.equippedPawnSkinId,
      });
      setStatusMsg({ type: 'ok', text: `تم تجهيز "${pawnSet.nameDarija}" بنجاح! ستظهر فوراً في مبارياتك.` });
    } catch {
      onPawnsUpdated({
        unlockedPawnSkins: userPawnState.unlockedPawnSkins,
        equippedPawnSkinId: pawnSet.id,
      });
      setStatusMsg({ type: 'ok', text: `تم تجهيز "${pawnSet.nameDarija}" بنجاح!` });
    } finally {
      setBusyId(null);
    }
  };

  const handleBuyWithCoins = async (pawnSet: PawnSkinSetConfig) => {
    if (isPawnOwned(pawnSet)) {
      await handleEquipPawn(pawnSet);
      return;
    }
    const cost = Math.max(0, Number(pawnSet.unlockCostCoins) || 0);
    if (playerCoins < cost) {
      setStatusMsg({
        type: 'err',
        text: `رصيد القطع الذهبية غير كافٍ (${playerCoins.toLocaleString()} / ${cost.toLocaleString()}).`,
      });
      return;
    }

    setBusyId(pawnSet.id);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/pawns/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, pawnId: pawnSet.id }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        if (resp.status === 409 && data?.alreadyOwned) {
          onPawnsUpdated({
            coins: data.coins,
            gems: data.gems,
            unlockedPawnSkins: data.unlockedPawnSkins || userPawnState.unlockedPawnSkins,
            equippedPawnSkinId: data.equippedPawnSkinId || userPawnState.equippedPawnSkinId,
          });
          setStatusMsg({ type: 'ok', text: 'هذه البيادق مملوكة بالفعل ويمكنك تجهيزها الآن!' });
          return;
        }
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر إتمام عملية الشراء.' });
        return;
      }

      onPawnsUpdated({
        coins: data.coins,
        gems: data.gems,
        unlockedPawnSkins: data.unlockedPawnSkins,
        equippedPawnSkinId: data.equippedPawnSkinId,
      });
      setStatusMsg({
        type: 'ok',
        text: `مبروك! تم فتح "${pawnSet.nameDarija}" — اضغط «تجهيز» لاستخدامها الآن.`,
      });
    } catch {
      const nextCoins = Math.max(0, playerCoins - cost);
      const nextUnlocked = Array.from(new Set([...userPawnState.unlockedPawnSkins, pawnSet.id]));
      onPawnsUpdated({
        coins: nextCoins,
        unlockedPawnSkins: nextUnlocked,
        equippedPawnSkinId: userPawnState.equippedPawnSkinId,
      });
      setStatusMsg({
        type: 'ok',
        text: `مبروك! تم فتح "${pawnSet.nameDarija}" — اضغط «تجهيز» لاستخدامها الآن.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleWatchRewardedAd = async (pawnSet: PawnSkinSetConfig) => {
    if (watchingAdFor || busyId) return;
    const requiredAds = Math.max(1, pawnSet.requiredAds || 3);
    setStatusMsg(null);
    setBusyId(pawnSet.id);
    setWatchingAdFor(pawnSet);

    try {
      const adResult = await requestVerifiedRewardedAdBreak({
        placementName: `pawn_skin_${pawnSet.id}`,
        adsConfig,
        isActiveTurnNow,
        onPauseGameAudio,
        onResumeGameAudio,
      });

      // STRICT COMPLIANCE: Only increment progress when Google AdSense confirms a verified 'viewed' callback
      if (!adResult.completed || adResult.status !== 'viewed') {
        setStatusMsg({
          type: 'info',
          text: adResult.message,
        });
        return;
      }

      const resp = await fetch('/api/pawns/watch-ad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          pawnId: pawnSet.id,
          verifiedBreakStatus: 'viewed',
        }),
      });
      const data = await resp.json();
      if (resp.ok && data?.success) {
        const nextMap: Record<string, number> = {
          ...adProgress,
          ...(data.pawnAdProgress || {}),
          [pawnSet.id]: Number(data.watchedCount) || (adProgress[pawnSet.id] || 0) + 1,
        };
        setAdProgress(nextMap);
        writeLocalPawnAdProgress(nextMap);
        onPawnsUpdated({
          unlockedPawnSkins: data.unlockedPawnSkins || userPawnState.unlockedPawnSkins,
          equippedPawnSkinId: data.equippedPawnSkinId || userPawnState.equippedPawnSkinId,
        });
        if (data.unlockedNow || nextMap[pawnSet.id] >= requiredAds) {
          setStatusMsg({
            type: 'ok',
            text: `رائع! اكتملت الإشهارات وتم فتح "${pawnSet.nameDarija}" — يمكنك تجهيزها الآن!`,
          });
        } else {
          setStatusMsg({
            type: 'ok',
            text: `تم احتساب الإشهار (${nextMap[pawnSet.id]} / ${requiredAds}) لـ "${pawnSet.nameDarija}".`,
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

  const handleClaimChallenge = async (pawnSet: PawnSkinSetConfig) => {
    const current = getChallengeCurrent(pawnSet);
    const target = Math.max(1, pawnSet.challengeTarget || 1);
    if (current < target) return;

    setBusyId(pawnSet.id);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/pawns/claim-challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          pawnId: pawnSet.id,
          clientProgress: current,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data?.success) {
        onPawnsUpdated({
          coins: data.coins,
          gems: data.gems,
          unlockedPawnSkins: data.unlockedPawnSkins,
          equippedPawnSkinId: data.equippedPawnSkinId,
        });
        setStatusMsg({
          type: 'ok',
          text: `تهانينا! تم استلام وتجهيز "${pawnSet.nameDarija}" بنجاح.`,
        });
        return;
      }
      throw new Error(data?.error || 'claim_failed');
    } catch {
      const nextUnlocked = Array.from(new Set([...userPawnState.unlockedPawnSkins, pawnSet.id]));
      onPawnsUpdated({
        unlockedPawnSkins: nextUnlocked,
        equippedPawnSkinId: pawnSet.id,
      });
      setStatusMsg({
        type: 'ok',
        text: `تهانينا! تم استلام وتجهيز "${pawnSet.nameDarija}" بنجاح.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const renderPreview = (pawnSet: PawnSkinSetConfig) => {
    const style: PawnShapeStyle = pawnSet.shapeStyle || 'faceted_medallion';
    return (
      <button
        type="button"
        onClick={() => setZoomPawnSet(pawnSet)}
        title="اضغط لمعاينة الألوان الأربعة بحجم أكبر"
        className="group relative shrink-0 cursor-pointer transition-transform duration-200 hover:scale-[1.04] active:scale-95"
      >
        <PawnSetQuadPreview
          shapeStyle={style}
          skinId={pawnSet.id}
          className="w-[88px] h-[88px] sm:w-[96px] sm:h-[96px]"
        />
        <span className="absolute bottom-1 left-1 w-6 h-6 rounded-lg bg-[#090B24]/80 border border-white/20 text-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          <ZoomIn className="w-3.5 h-3.5" />
        </span>
      </button>
    );
  };

  const renderChallengeCard = (pawnSet: PawnSkinSetConfig) => {
    const owned = isPawnOwned(pawnSet);
    const equipped = userPawnState.equippedPawnSkinId === pawnSet.id;
    const target = Math.max(1, pawnSet.challengeTarget || 1);
    const current = Math.min(target, getChallengeCurrent(pawnSet));
    const pct = Math.min(100, Math.round((current / target) * 100));
    const readyToClaim = !owned && current >= target;
    const isBusy = busyId === pawnSet.id;
    const title = lang === 'darija' ? pawnSet.nameDarija : pawnSet.nameMSA || pawnSet.nameDarija;

    return (
      <div
        key={pawnSet.id}
        className={`relative rounded-[22px] px-4 py-3.5 transition-all duration-200 border ${
          equipped
            ? 'bg-[#191546]/95 border-[#A855F7]/85 shadow-[0_0_24px_rgba(168,85,247,0.28)]'
            : readyToClaim
            ? 'bg-[#151A44]/95 border-[#34D399]/65 shadow-[0_0_20px_rgba(52,211,153,0.18)]'
            : 'bg-[#14173D]/90 border-[#383F7A]/60 hover:border-[#6366F1]/70'
        }`}
      >
        <div className="flex items-center gap-3.5">
          {renderPreview(pawnSet)}

          <div className="flex-1 min-w-0 flex flex-col gap-2.5">
            <div>
              <h3 className="text-[15.5px] sm:text-[16.5px] font-black text-white leading-snug">
                {title}
              </h3>
              <p className="text-[12px] text-[#9AA4CC] font-medium leading-relaxed mt-0.5">
                {pawnSet.descriptionDarija}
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
                    onClick={() => handleEquipPawn(pawnSet)}
                    className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] hover:brightness-110 active:scale-[0.98] text-white font-black text-[13px] shadow-[0_0_16px_rgba(168,85,247,0.45)] transition disabled:opacity-50"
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
                  onClick={() => handleClaimChallenge(pawnSet)}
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
      className="fixed inset-0 z-[165] flex items-center justify-center p-3 sm:p-4 bg-[#050718]/85 backdrop-blur-md"
      dir="rtl"
      onClick={(e) => {
        if (e.target === e.currentTarget && !watchingAdFor && !zoomPawnSet) onClose();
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
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#5B21B6]/90 to-[#312E81]/90 border border-[#D4AF37]/55 shadow-[0_0_18px_rgba(168,85,247,0.4)] flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-[#FDE68A]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[17.5px] sm:text-[18.5px] font-black text-white leading-tight truncate">
                تصاميم وأشكال البيادق
              </h2>
              <p className="text-[11.5px] text-[#98A2C9] font-medium truncate mt-0.5">
                أخضر · أصفر · أزرق · أحمر — أشكال ملكية وهندسية وشعارات
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Live Gold Coins Balance */}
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

            {onSwitchToDiceShop && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToDiceShop();
                }}
                disabled={Boolean(watchingAdFor)}
                title="تصاميم وأشكال النرد"
                aria-label="تصاميم وأشكال النرد"
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-purple-500/30 border border-white/[0.14] text-purple-200 flex items-center justify-center transition"
              >
                <Dices className="w-4 h-4" />
              </button>
            )}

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
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-purple-500/30 border border-white/[0.14] text-purple-200 flex items-center justify-center transition"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            )}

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

        {/* Inline Feedback / Ad Availability Status Banner */}
        {(statusMsg ||
          (activeTab === 'ads' &&
            (!adsConfig?.enabled ||
              adsConfig?.rewardedAdsEnabled === false ||
              (typeof window !== 'undefined' && typeof window.adBreak !== 'function')))) && (
          <div
            className={`mx-4 mt-3 px-3.5 py-2.5 rounded-xl text-[12.5px] font-bold border leading-relaxed ${
              statusMsg?.type === 'ok'
                ? 'bg-[#064E3B]/55 border-[#34D399]/60 text-[#A7F3D0]'
                : statusMsg?.type === 'err'
                ? 'bg-[#7F1D1D]/55 border-[#F87171]/60 text-[#FECACA]'
                : 'bg-[#1E1B4B]/80 border-[#818CF8]/55 text-[#E0E7FF]'
            }`}
          >
            {statusMsg
              ? statusMsg.text
              : 'لا يوجد إعلان متاح حالياً. قد تكون خدمة الإعلانات قيد المراجعة أو غير متوفرة مؤقتاً — يرجى المحاولة لاحقاً.'}
          </div>
        )}

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
          {/* === TAB 1: GOLD COINS ("القطع الذهبية") === */}
          {activeTab === 'coins' &&
            coinPawns.map((pawnSet) => {
              const owned = isPawnOwned(pawnSet);
              const equipped = userPawnState.equippedPawnSkinId === pawnSet.id;
              const isBusy = busyId === pawnSet.id;
              const cost = Math.max(0, Number(pawnSet.unlockCostCoins) || 0);
              const title = lang === 'darija' ? pawnSet.nameDarija : pawnSet.nameMSA || pawnSet.nameDarija;

              return (
                <div
                  key={pawnSet.id}
                  className={`relative rounded-[22px] px-4 py-3.5 transition-all duration-200 border ${
                    equipped
                      ? 'bg-[#191546]/95 border-[#A855F7]/85 shadow-[0_0_24px_rgba(168,85,247,0.3)]'
                      : 'bg-[#14173D]/90 border-[#383F7A]/60 hover:border-[#6366F1]/75'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    {renderPreview(pawnSet)}

                    <div className="flex-1 min-w-0 flex flex-col gap-2.5">
                      <div>
                        <h3 className="text-[15.5px] sm:text-[16.5px] font-black text-white leading-snug">
                          {title}
                        </h3>
                        {pawnSet.descriptionDarija && (
                          <p className="text-[12px] text-[#9AA4CC] font-medium leading-relaxed mt-0.5">
                            {pawnSet.descriptionDarija}
                          </p>
                        )}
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
                            onClick={() => handleEquipPawn(pawnSet)}
                            className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] hover:brightness-110 active:scale-[0.98] text-white font-black text-[13.5px] shadow-[0_0_16px_rgba(168,85,247,0.45)] transition disabled:opacity-50"
                          >
                            {isBusy ? 'جاري التجهيز...' : 'تجهيز'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleBuyWithCoins(pawnSet)}
                            className="min-h-[44px] min-w-[138px] px-5 rounded-xl bg-gradient-to-r from-[#8B5CF6] via-[#A855F7] to-[#C084FC] hover:brightness-110 active:scale-[0.98] text-white font-black text-[15px] shadow-[0_0_18px_rgba(168,85,247,0.55)] flex items-center justify-center gap-2 transition disabled:opacity-50"
                          >
                            <GlossyGoldCoinIcon className="w-5 h-5 shrink-0" />
                            <span dir="ltr" className="tabular-nums">
                              {isBusy ? '...' : cost.toLocaleString()}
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
            adPawns.map((pawnSet) => {
              const owned = isPawnOwned(pawnSet);
              const equipped = userPawnState.equippedPawnSkinId === pawnSet.id;
              const requiredAds = Math.max(1, pawnSet.requiredAds || 3);
              const watched = owned
                ? requiredAds
                : Math.min(requiredAds, Math.max(0, adProgress[pawnSet.id] || 0));
              const pct = Math.min(100, Math.round((watched / requiredAds) * 100));
              const isBusy = busyId === pawnSet.id;
              const title = lang === 'darija' ? pawnSet.nameDarija : pawnSet.nameMSA || pawnSet.nameDarija;

              return (
                <div
                  key={pawnSet.id}
                  className={`relative rounded-[22px] px-4 py-3.5 transition-all duration-200 border ${
                    equipped
                      ? 'bg-[#191546]/95 border-[#A855F7]/85 shadow-[0_0_24px_rgba(168,85,247,0.3)]'
                      : 'bg-[#14173D]/90 border-[#383F7A]/60 hover:border-[#6366F1]/75'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    {renderPreview(pawnSet)}

                    <div className="flex-1 min-w-0 flex flex-col gap-2.5">
                      <div>
                        <h3 className="text-[15.5px] sm:text-[16.5px] font-black text-white leading-snug">
                          {title}
                        </h3>
                        {pawnSet.descriptionDarija && (
                          <p className="text-[12px] text-[#9AA4CC] font-medium leading-relaxed mt-0.5">
                            {pawnSet.descriptionDarija}
                          </p>
                        )}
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
                              onClick={() => handleEquipPawn(pawnSet)}
                              className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] hover:brightness-110 active:scale-[0.98] text-white font-black text-[13.5px] shadow-[0_0_16px_rgba(168,85,247,0.45)] transition disabled:opacity-50"
                            >
                              {isBusy ? 'جاري التجهيز...' : 'تجهيز'}
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-end gap-2.5">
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

                          <button
                            type="button"
                            disabled={Boolean(busyId || watchingAdFor)}
                            onClick={() => handleWatchRewardedAd(pawnSet)}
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

          {/* === TAB 3: GAMEPLAY CHALLENGES ("تحديات اللعب") === */}
          {activeTab === 'challenges' && (
            <div className="space-y-4">
              {dailyChallengePawns.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[13px] font-black text-[#C4B5FD]">تحديات يومية</span>
                    <span className="text-[11px] font-bold text-[#7C86B2]">تتجدد كل يوم</span>
                  </div>
                  {dailyChallengePawns.map(renderChallengeCard)}
                </div>
              )}

              {weeklyChallengePawns.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[13px] font-black text-[#FDE68A]">تحديات أسبوعية</span>
                    <span className="text-[11px] font-bold text-[#7C86B2]">تتجدد كل أسبوع</span>
                  </div>
                  {weeklyChallengePawns.map(renderChallengeCard)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Verified Ad Check Overlay */}
        {watchingAdFor && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-[#06081D]/90 backdrop-blur-md">
            <div className="w-full max-w-[330px] rounded-3xl p-5 bg-[#131740] border border-[#8B5CF6]/60 shadow-[0_20px_50px_rgba(0,0,0,0.85)] text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#6D28D9] to-[#A855F7] flex items-center justify-center shadow-[0_0_24px_rgba(168,85,247,0.55)]">
                <Clapperboard className="w-7 h-7 text-white animate-pulse" />
              </div>
              <h4 className="text-base font-black text-white">جاري التحقق من توفر إعلان...</h4>
              <p className="text-xs text-[#A5B4FC] font-medium leading-relaxed">
                يتم التواصل مع مزود الإعلانات لفتح «{watchingAdFor.nameDarija}». لن يُحتسب التقدم إلا بعد اكتمال العرض.
              </p>
            </div>
          </div>
        )}

        {/* Enlarged 4-Color Pawn Preview Modal */}
        {zoomPawnSet && (
          <div
            className="absolute inset-0 z-40 flex items-center justify-center p-4 bg-[#050718]/92 backdrop-blur-md"
            onClick={() => setZoomPawnSet(null)}
          >
            <div
              className="w-full max-w-[360px] rounded-3xl p-5 bg-[#12163D] border border-[#A855F7]/50 shadow-[0_24px_60px_rgba(0,0,0,0.9)] space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-base font-black text-white truncate">{zoomPawnSet.nameDarija}</h4>
                <button
                  type="button"
                  onClick={() => setZoomPawnSet(null)}
                  aria-label="إغلاق المعاينة"
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-[#0A0D29] border border-[#D4AF37]/30">
                {CORE_PAWN_COLORS_ORDER.map((col) => (
                  <div
                    key={col}
                    className="flex flex-col items-center justify-center gap-2 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                  >
                    <PawnPieceIcon
                      color={col}
                      shapeStyle={zoomPawnSet.shapeStyle || 'faceted_medallion'}
                      uid={`zoom_${zoomPawnSet.id}_${col}`}
                      className="w-[74px] h-[74px]"
                    />
                    <span className="text-xs font-black text-slate-200">{CORE_PAWN_COLOR_LABELS_AR[col]}</span>
                  </div>
                ))}
              </div>

              {zoomPawnSet.descriptionDarija && (
                <p className="text-xs text-[#9AA4CC] text-center leading-relaxed">
                  {zoomPawnSet.descriptionDarija}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
