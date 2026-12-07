import React, { useEffect, useMemo, useState } from 'react';
import { X, LayoutGrid, Check, Clapperboard, Trophy, Sparkles, ZoomIn, Dices, Crown } from 'lucide-react';
import {
  DEFAULT_BOARD_DESIGNS,
  type AdsConfiguration,
  type BoardDesignConfig,
  type DiceChallengeStats,
} from '../shared/appConfigTypes';
import { requestVerifiedRewardedAdBreak } from '../utils/h5AdsService';
import { resolveAssetUrl } from '../utils/assetUrl';

export interface UserBoardState {
  unlockedBoardDesigns: string[];
  equippedBoardDesignId: string;
}

export interface BoardSkinModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerId: string;
  playerCoins: number;
  boards: BoardDesignConfig[];
  userBoardState: UserBoardState;
  adsConfig?: AdsConfiguration | null;
  isActiveTurnNow?: boolean;
  onBoardsUpdated: (next: {
    coins?: number;
    gems?: number;
    unlockedBoardDesigns: string[];
    equippedBoardDesignId: string;
  }) => void;
  onSwitchToDiceShop?: () => void;
  onSwitchToPawnShop?: () => void;
  onPauseGameAudio?: () => void;
  onResumeGameAudio?: () => void;
  lang: 'darija' | 'msa';
}

type BoardShopTab = 'coins' | 'ads' | 'challenges';

const LOCAL_BOARD_AD_PROGRESS_KEY = 'moroccan_parchisi_board_ad_progress';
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

function readLocalBoardAdProgress(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(LOCAL_BOARD_AD_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalBoardAdProgress(next: Record<string, number>) {
  try {
    window.localStorage.setItem(LOCAL_BOARD_AD_PROGRESS_KEY, JSON.stringify(next));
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
      <radialGradient id="bsCoinOuter" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#FFF7B0" />
        <stop offset="35%" stopColor="#FACC15" />
        <stop offset="78%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#92400E" />
      </radialGradient>
      <linearGradient id="bsCoinInner" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    <circle cx="16" cy="16" r="14.5" fill="url(#bsCoinOuter)" stroke="#FEF9C3" strokeWidth="1.2" />
    <circle cx="16" cy="16" r="10.8" fill="url(#bsCoinInner)" stroke="#FDE68A" strokeWidth="0.9" strokeOpacity="0.85" />
    <ellipse cx="12.5" cy="10" rx="5" ry="2.2" fill="#FFFFFF" fillOpacity="0.45" transform="rotate(-24 12.5 10)" />
    <path
      d="M16 9.6 L17.6 13.6 L21.8 14 L18.5 16.8 L19.5 21 L16 18.8 L12.5 21 L13.5 16.8 L10.2 14 L14.4 13.6 Z"
      fill="#FFFBEB"
      fillOpacity="0.82"
    />
  </svg>
);

export const BoardSkinModal: React.FC<BoardSkinModalProps> = ({
  isOpen,
  onClose,
  playerId,
  playerCoins,
  boards,
  userBoardState,
  adsConfig,
  isActiveTurnNow,
  onBoardsUpdated,
  onSwitchToDiceShop,
  onSwitchToPawnShop,
  onPauseGameAudio,
  onResumeGameAudio,
  lang,
}) => {
  const [activeTab, setActiveTab] = useState<BoardShopTab>('coins');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'info' | 'err'; text: string } | null>(null);
  const [adProgress, setAdProgress] = useState<Record<string, number>>(() => readLocalBoardAdProgress());
  const [challengeStats, setChallengeStats] = useState<DiceChallengeStats>(() => readLocalChallengeStats());
  const [zoomBoard, setZoomBoard] = useState<BoardDesignConfig | null>(null);
  const [watchingAdFor, setWatchingAdFor] = useState<BoardDesignConfig | null>(null);

  // Hydrate server board ownership, ad progress, and challenge stats whenever modal opens
  useEffect(() => {
    if (!isOpen || !playerId) return;
    let cancelled = false;
    setStatusMsg(null);
    const localAds = readLocalBoardAdProgress();
    const localChallenges = readLocalChallengeStats();
    setAdProgress(localAds);
    setChallengeStats(localChallenges);

    fetch(`/api/boards/state?playerId=${encodeURIComponent(playerId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.success) return;
        if (data.boardAdProgress && typeof data.boardAdProgress === 'object') {
          const mergedAds: Record<string, number> = { ...localAds };
          for (const [k, v] of Object.entries(data.boardAdProgress)) {
            mergedAds[k] = Math.max(Number(mergedAds[k]) || 0, Number(v) || 0);
          }
          setAdProgress(mergedAds);
          writeLocalBoardAdProgress(mergedAds);
        }
        if (data.diceChallengeStats) {
          setChallengeStats(mergeChallengeStats(data.diceChallengeStats, localChallenges));
        }
        if (Array.isArray(data.unlockedBoardDesigns)) {
          const mergedUnlocked = Array.from(
            new Set([
              'tangier_classic_board',
              ...userBoardState.unlockedBoardDesigns.filter((b) => b !== 'tangier_walnut_wood'),
              ...data.unlockedBoardDesigns.filter((b: unknown): b is string => typeof b === 'string' && b !== 'tangier_walnut_wood'),
            ])
          );
          const candidateEquipped =
            typeof data.equippedBoardDesignId === 'string' &&
            data.equippedBoardDesignId !== 'tangier_walnut_wood' &&
            mergedUnlocked.includes(data.equippedBoardDesignId)
              ? data.equippedBoardDesignId
              : userBoardState.equippedBoardDesignId !== 'tangier_walnut_wood' &&
                mergedUnlocked.includes(userBoardState.equippedBoardDesignId)
              ? userBoardState.equippedBoardDesignId
              : 'tangier_classic_board';
          onBoardsUpdated({
            coins: typeof data.coins === 'number' ? data.coins : undefined,
            gems: typeof data.gems === 'number' ? data.gems : undefined,
            unlockedBoardDesigns: mergedUnlocked,
            equippedBoardDesignId: candidateEquipped,
          });
        }
      })
      .catch(() => {
        // offline fallback already hydrated from localStorage
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, playerId]);

  // Merge provided dynamic boards with canonical 11 DEFAULT_BOARD_DESIGNS
  const catalogBoards = useMemo(() => {
    const incomingMap = new Map<string, BoardDesignConfig>();
    for (const b of boards || []) {
      if (b && b.id) incomingMap.set(b.id, b);
    }
    const merged: BoardDesignConfig[] = DEFAULT_BOARD_DESIGNS.map((canonical) => {
      if (canonical.id === 'tangier_classic_board') {
        return canonical;
      }
      const override = incomingMap.get(canonical.id);
      return override
        ? {
            ...canonical,
            ...override,
            isDefault: false,
            unlockMethod: override.unlockMethod || canonical.unlockMethod,
            unlockCostCoins: override.unlockCostCoins ?? canonical.unlockCostCoins,
            requiredAds: override.requiredAds ?? canonical.requiredAds,
            challengePeriod: override.challengePeriod ?? canonical.challengePeriod,
            challengeMetric: override.challengeMetric ?? canonical.challengeMetric,
            challengeTarget: override.challengeTarget ?? canonical.challengeTarget,
            boardImageUrl: override.boardImageUrl || canonical.boardImageUrl,
          }
        : canonical;
    });
    for (const b of boards || []) {
      if (
        b.enabled &&
        !merged.some((m) => m.id === b.id) &&
        b.id !== 'tangier_walnut_wood'
      ) {
        merged.push(b);
      }
    }
    return merged.filter((b) => b.enabled);
  }, [boards]);

  const coinBoards = useMemo(
    () =>
      catalogBoards.filter(
        (b) =>
          b.unlockMethod === 'free' ||
          b.unlockMethod === 'coins' ||
          (!b.unlockMethod && (b.isDefault || (b.unlockCostCoins || 0) > 0))
      ),
    [catalogBoards]
  );

  const adBoards = useMemo(
    () => catalogBoards.filter((b) => b.unlockMethod === 'ads' && (b.requiredAds || 0) > 0),
    [catalogBoards]
  );

  const dailyChallengeBoards = useMemo(
    () => catalogBoards.filter((b) => b.unlockMethod === 'challenge' && b.challengePeriod === 'daily'),
    [catalogBoards]
  );

  const weeklyChallengeBoards = useMemo(
    () => catalogBoards.filter((b) => b.unlockMethod === 'challenge' && b.challengePeriod === 'weekly'),
    [catalogBoards]
  );

  if (!isOpen) return null;

  const isBoardOwned = (board: BoardDesignConfig) =>
    board.isDefault ||
    board.unlockMethod === 'free' ||
    userBoardState.unlockedBoardDesigns.includes(board.id);

  const getChallengeCurrent = (board: BoardDesignConfig): number => {
    if (board.challengePeriod === 'daily' && board.challengeMetric === 'matches_played') {
      return challengeStats.dailyPlayed;
    }
    if (board.challengePeriod === 'daily' && board.challengeMetric === 'matches_won') {
      return challengeStats.dailyWon;
    }
    if (board.challengePeriod === 'weekly' && board.challengeMetric === 'matches_played') {
      return challengeStats.weeklyPlayed;
    }
    if (board.challengePeriod === 'weekly' && board.challengeMetric === 'matches_won') {
      return challengeStats.weeklyWon;
    }
    return 0;
  };

  const handleEquipBoard = async (board: BoardDesignConfig) => {
    setBusyId(board.id);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/boards/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, boardId: board.id }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        if (isBoardOwned(board)) {
          onBoardsUpdated({
            unlockedBoardDesigns: userBoardState.unlockedBoardDesigns,
            equippedBoardDesignId: board.id,
          });
          setStatusMsg({ type: 'ok', text: `تم تجهيز "${board.nameDarija}" بنجاح! ستظهر فوراً على الطاولة.` });
          return;
        }
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر تجهيز الطاولة حالياً.' });
        return;
      }
      onBoardsUpdated({
        coins: data.coins,
        gems: data.gems,
        unlockedBoardDesigns: data.unlockedBoardDesigns,
        equippedBoardDesignId: data.equippedBoardDesignId,
      });
      setStatusMsg({ type: 'ok', text: `تم تجهيز "${board.nameDarija}" بنجاح! ستظهر فوراً في مبارياتك.` });
    } catch {
      onBoardsUpdated({
        unlockedBoardDesigns: userBoardState.unlockedBoardDesigns,
        equippedBoardDesignId: board.id,
      });
      setStatusMsg({ type: 'ok', text: `تم تجهيز "${board.nameDarija}" بنجاح!` });
    } finally {
      setBusyId(null);
    }
  };

  const handleBuyWithCoins = async (board: BoardDesignConfig) => {
    if (isBoardOwned(board)) {
      await handleEquipBoard(board);
      return;
    }
    const cost = Math.max(0, Number(board.unlockCostCoins) || 0);
    if (playerCoins < cost) {
      setStatusMsg({
        type: 'err',
        text: `رصيد القطع الذهبية غير كافٍ (${playerCoins.toLocaleString()} / ${cost.toLocaleString()}).`,
      });
      return;
    }

    setBusyId(board.id);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/boards/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId, boardId: board.id }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        if (resp.status === 409 && data?.alreadyOwned) {
          onBoardsUpdated({
            coins: data.coins,
            gems: data.gems,
            unlockedBoardDesigns: data.unlockedBoardDesigns || userBoardState.unlockedBoardDesigns,
            equippedBoardDesignId: data.equippedBoardDesignId || userBoardState.equippedBoardDesignId,
          });
          setStatusMsg({ type: 'ok', text: 'هذه الطاولة مملوكة بالفعل ويمكنك تجهيزها الآن!' });
          return;
        }
        setStatusMsg({ type: 'err', text: data?.error || 'تعذر إتمام عملية الشراء.' });
        return;
      }

      onBoardsUpdated({
        coins: data.coins,
        gems: data.gems,
        unlockedBoardDesigns: data.unlockedBoardDesigns,
        equippedBoardDesignId: data.equippedBoardDesignId,
      });
      setStatusMsg({
        type: 'ok',
        text: `مبروك! تم فتح "${board.nameDarija}" — اضغط «تجهيز» لاستخدامها الآن.`,
      });
    } catch {
      const nextCoins = Math.max(0, playerCoins - cost);
      const nextUnlocked = Array.from(new Set([...userBoardState.unlockedBoardDesigns, board.id]));
      onBoardsUpdated({
        coins: nextCoins,
        unlockedBoardDesigns: nextUnlocked,
        equippedBoardDesignId: userBoardState.equippedBoardDesignId,
      });
      setStatusMsg({
        type: 'ok',
        text: `مبروك! تم فتح "${board.nameDarija}" — اضغط «تجهيز» لاستخدامها الآن.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleWatchRewardedAd = async (board: BoardDesignConfig) => {
    if (watchingAdFor || busyId) return;
    const requiredAds = Math.max(1, board.requiredAds || 3);
    setStatusMsg(null);
    setBusyId(board.id);
    setWatchingAdFor(board);

    try {
      const adResult = await requestVerifiedRewardedAdBreak({
        placementName: `board_skin_${board.id}`,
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

      const resp = await fetch('/api/boards/watch-ad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          boardId: board.id,
          verifiedBreakStatus: 'viewed',
        }),
      });
      const data = await resp.json();
      if (resp.ok && data?.success) {
        const nextMap: Record<string, number> = {
          ...adProgress,
          ...(data.boardAdProgress || {}),
          [board.id]: Number(data.watchedCount) || (adProgress[board.id] || 0) + 1,
        };
        setAdProgress(nextMap);
        writeLocalBoardAdProgress(nextMap);
        onBoardsUpdated({
          unlockedBoardDesigns: data.unlockedBoardDesigns || userBoardState.unlockedBoardDesigns,
          equippedBoardDesignId: data.equippedBoardDesignId || userBoardState.equippedBoardDesignId,
        });
        if (data.unlockedNow || nextMap[board.id] >= requiredAds) {
          setStatusMsg({
            type: 'ok',
            text: `رائع! اكتملت الإشهارات وتم فتح "${board.nameDarija}" — يمكنك تجهيزها الآن!`,
          });
        } else {
          setStatusMsg({
            type: 'ok',
            text: `تم احتساب الإشهار (${nextMap[board.id]} / ${requiredAds}) لطاولة "${board.nameDarija}".`,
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

  const handleClaimChallenge = async (board: BoardDesignConfig) => {
    const current = getChallengeCurrent(board);
    const target = Math.max(1, board.challengeTarget || 1);
    if (current < target) return;

    setBusyId(board.id);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/boards/claim-challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          boardId: board.id,
          clientProgress: current,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data?.success) {
        onBoardsUpdated({
          coins: data.coins,
          gems: data.gems,
          unlockedBoardDesigns: data.unlockedBoardDesigns,
          equippedBoardDesignId: data.equippedBoardDesignId,
        });
        setStatusMsg({
          type: 'ok',
          text: `تهانينا! تم استلام وتجهيز "${board.nameDarija}" بنجاح.`,
        });
        return;
      }
      throw new Error(data?.error || 'claim_failed');
    } catch {
      const nextUnlocked = Array.from(new Set([...userBoardState.unlockedBoardDesigns, board.id]));
      onBoardsUpdated({
        unlockedBoardDesigns: nextUnlocked,
        equippedBoardDesignId: board.id,
      });
      setStatusMsg({
        type: 'ok',
        text: `تهانينا! تم استلام وتجهيز "${board.nameDarija}" بنجاح.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const renderThumbnail = (board: BoardDesignConfig) => (
    <button
      type="button"
      onClick={() => setZoomBoard(board)}
      title="اضغط لمعاينة الطاولة بحجم كامل"
      className="group relative w-[88px] h-[88px] sm:w-[96px] sm:h-[96px] shrink-0 rounded-2xl overflow-hidden border border-white/20 shadow-[0_10px_22px_rgba(0,0,0,0.65)] bg-[#0A0D24] cursor-pointer transition-transform duration-200 hover:scale-[1.04] active:scale-95"
    >
      <img
        src={resolveAssetUrl(board.boardImageUrl)}
        alt={board.nameDarija}
        loading="eager"
        decoding="async"
        draggable={false}
        className="w-full h-full object-cover select-none"
      />
      <span className="absolute bottom-1 left-1 w-6 h-6 rounded-lg bg-[#090B24]/75 border border-white/20 text-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <ZoomIn className="w-3.5 h-3.5" />
      </span>
    </button>
  );

  const renderChallengeCard = (board: BoardDesignConfig) => {
    const owned = isBoardOwned(board);
    const equipped = userBoardState.equippedBoardDesignId === board.id;
    const target = Math.max(1, board.challengeTarget || 1);
    const current = Math.min(target, getChallengeCurrent(board));
    const pct = Math.min(100, Math.round((current / target) * 100));
    const readyToClaim = !owned && current >= target;
    const isBusy = busyId === board.id;
    const title = lang === 'darija' ? board.nameDarija : board.nameMSA || board.nameDarija;

    return (
      <div
        key={board.id}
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
          {renderThumbnail(board)}

          <div className="flex-1 min-w-0 flex flex-col gap-2.5">
            <div>
              <h3 className="text-[15.5px] sm:text-[16.5px] font-black text-white leading-snug">
                {title}
              </h3>
              <p className="text-[12px] text-[#9AA4CC] font-medium leading-relaxed mt-0.5">
                {board.descriptionDarija}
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
                    onClick={() => handleEquipBoard(board)}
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
                  onClick={() => handleClaimChallenge(board)}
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
        if (e.target === e.currentTarget && !watchingAdFor && !zoomBoard) onClose();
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
              <LayoutGrid className="w-5 h-5 text-[#F3E8FF]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[17.5px] sm:text-[18.5px] font-black text-white leading-tight truncate">
                تصاميم وأشكال الطاولات
              </h2>
              <p className="text-[11.5px] text-[#98A2C9] font-medium truncate mt-0.5">
                اختر طاولتك المفضلة — تظهر مباشرة في جميع مبارياتك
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

            {/* Quick switch to Dice Shop */}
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

            {/* Quick switch to Pawns Shop */}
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
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-amber-500/30 border border-white/[0.14] text-amber-200 flex items-center justify-center transition"
              >
                <Crown className="w-4 h-4" />
              </button>
            )}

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
          {/* === TAB 1: GOLD COINS ("القطع الذهبية") — 4 BOARDS === */}
          {activeTab === 'coins' &&
            coinBoards.map((board) => {
              const owned = isBoardOwned(board);
              const equipped = userBoardState.equippedBoardDesignId === board.id;
              const isBusy = busyId === board.id;
              const cost = Math.max(0, Number(board.unlockCostCoins) || 0);
              const title = lang === 'darija' ? board.nameDarija : board.nameMSA || board.nameDarija;

              return (
                <div
                  key={board.id}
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
                    {renderThumbnail(board)}

                    <div className="flex-1 min-w-0 flex flex-col gap-2.5">
                      <div>
                        <h3 className="text-[15.5px] sm:text-[16.5px] font-black text-white leading-snug">
                          {title}
                        </h3>
                        {board.descriptionDarija && (
                          <p className="text-[12px] text-[#9AA4CC] font-medium leading-relaxed mt-0.5">
                            {board.descriptionDarija}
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
                            onClick={() => handleEquipBoard(board)}
                            className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#A855F7] hover:brightness-110 active:scale-[0.98] text-white font-black text-[13.5px] shadow-[0_0_16px_rgba(168,85,247,0.45)] transition disabled:opacity-50"
                          >
                            {isBusy ? 'جاري التجهيز...' : 'تجهيز'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleBuyWithCoins(board)}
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
            adBoards.map((board) => {
              const owned = isBoardOwned(board);
              const equipped = userBoardState.equippedBoardDesignId === board.id;
              const requiredAds = Math.max(1, board.requiredAds || 3);
              const watched = owned
                ? requiredAds
                : Math.min(requiredAds, Math.max(0, adProgress[board.id] || 0));
              const pct = Math.min(100, Math.round((watched / requiredAds) * 100));
              const isBusy = busyId === board.id;
              const title = lang === 'darija' ? board.nameDarija : board.nameMSA || board.nameDarija;

              return (
                <div
                  key={board.id}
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
                    {renderThumbnail(board)}

                    <div className="flex-1 min-w-0 flex flex-col gap-2.5">
                      <div>
                        <h3 className="text-[15.5px] sm:text-[16.5px] font-black text-white leading-snug">
                          {title}
                        </h3>
                        {board.descriptionDarija && (
                          <p className="text-[12px] text-[#9AA4CC] font-medium leading-relaxed mt-0.5">
                            {board.descriptionDarija}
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
                              onClick={() => handleEquipBoard(board)}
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
                            onClick={() => handleWatchRewardedAd(board)}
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

          {/* === TAB 3: PLAY CHALLENGES ("تحديات اللعب") — 4 BOARDS === */}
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
                {dailyChallengeBoards.map(renderChallengeCard)}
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
                {weeklyChallengeBoards.map(renderChallengeCard)}
              </section>
            </div>
          )}
        </div>

        {/* Full-Board Lightbox Preview */}
        {zoomBoard && (
          <div
            className="absolute inset-0 z-40 bg-[#050718]/92 backdrop-blur-md flex flex-col items-center justify-center p-5 gap-3"
            onClick={() => setZoomBoard(null)}
          >
            <div
              className="relative w-full max-w-[360px] aspect-square rounded-2xl overflow-hidden border-2 border-[#C084FC]/70 shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={resolveAssetUrl(zoomBoard.boardImageUrl)}
                alt={zoomBoard.nameDarija}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="text-center">
              <h4 className="text-base font-black text-white">{zoomBoard.nameDarija}</h4>
              {zoomBoard.descriptionDarija && (
                <p className="text-xs text-[#A5B4FC] mt-0.5">{zoomBoard.descriptionDarija}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setZoomBoard(null)}
              className="min-h-[44px] px-6 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-black transition"
            >
              إغلاق المعاينة
            </button>
          </div>
        )}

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
              يتم الاتصال بمزود الإعلانات لعرض إعلان خاص بـ &quot;{watchingAdFor.nameDarija}&quot;
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
