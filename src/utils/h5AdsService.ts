import type { AdsConfiguration } from '../shared/appConfigTypes';

declare global {
  interface Window {
    adsbygoogle?: any[];
    adBreak?: (config: any) => void;
    adConfig?: (config: any) => void;
    __parchisiAdsInitializedClient?: string;
    __parchisiAdConfigDone?: boolean;
  }
}

const ADSENSE_ID_REGEX = /^ca-pub-\d{10,20}$/;
const DEFAULT_WEB_ADSENSE_CLIENT_ID = 'ca-pub-1362695218184173';

export function getConfiguredAdSenseClientId(ads?: AdsConfiguration | null): string {
  const fromConfig = typeof ads?.adsensePublisherId === 'string' ? ads.adsensePublisherId.trim() : '';
  if (ADSENSE_ID_REGEX.test(fromConfig)) {
    return fromConfig;
  }
  const fromEnv =
    typeof import.meta !== 'undefined' && typeof (import.meta as any).env?.VITE_ADSENSE_CLIENT_ID === 'string'
      ? String((import.meta as any).env.VITE_ADSENSE_CLIENT_ID).trim()
      : undefined;
  if (fromEnv !== undefined) {
    return ADSENSE_ID_REGEX.test(fromEnv) ? fromEnv : '';
  }
  return DEFAULT_WEB_ADSENSE_CLIENT_ID;
}

export function isAdsConfigReady(ads?: AdsConfiguration | null): boolean {
  if (!ads) return false;
  return Boolean(
    ads.enabled &&
      typeof ads.adsensePublisherId === 'string' &&
      ADSENSE_ID_REGEX.test(ads.adsensePublisherId.trim())
  );
}

let scriptLoadPromise: Promise<boolean> | null = null;

function initH5AdGlobals() {
  window.adsbygoogle = window.adsbygoogle || [];
  window.adBreak =
    window.adBreak ||
    function (o: any) {
      try {
        window.adsbygoogle!.push(o);
      } catch {
        // Prevent uncaught TagError in console if H5 ad breaks are not yet active
      }
    };
  window.adConfig =
    window.adConfig ||
    function (o: any) {
      try {
        window.adsbygoogle!.push(o);
      } catch {
        // Prevent uncaught TagError in console during AdSense onboarding/review
      }
    };
}

export function ensureAdSenseH5Script(ads?: AdsConfiguration | null): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }
  const pubId = getConfiguredAdSenseClientId(ads);
  if (!ADSENSE_ID_REGEX.test(pubId)) {
    return Promise.resolve(false);
  }

  initH5AdGlobals();

  if (window.__parchisiAdsInitializedClient === pubId && typeof window.adBreak === 'function') {
    return Promise.resolve(true);
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<boolean>((resolve) => {
    try {
      // Check for ANY existing AdSense script (including the static <head> tag) to prevent duplicate injection
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
      );

      if (existingScript) {
        window.__parchisiAdsInitializedClient = pubId;
        if (!window.__parchisiAdConfigDone) {
          window.__parchisiAdConfigDone = true;
          try {
            window.adConfig?.({ preloadAdBreaks: 'on', sound: 'on' });
          } catch {
            // Safe no-op if H5 config is not yet active
          }
        }
        resolve(true);
        return;
      }

      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        pubId
      )}`;
      if (ads?.adChannelId?.trim()) {
        script.setAttribute('data-ad-channel', ads.adChannelId.trim());
      }

      script.onload = () => {
        window.__parchisiAdsInitializedClient = pubId;
        if (!window.__parchisiAdConfigDone) {
          window.__parchisiAdConfigDone = true;
          try {
            window.adConfig?.({
              preloadAdBreaks: 'on',
              sound: 'on',
            });
          } catch {
            // Safe no-op if H5 config is not yet active
          }
        }
        resolve(true);
      };
      script.onerror = () => {
        scriptLoadPromise = null;
        resolve(false);
      };
      document.head.appendChild(script);
    } catch {
      scriptLoadPromise = null;
      resolve(false);
    }
  });

  return scriptLoadPromise;
}

export interface VerifiedAdBreakOutcome {
  completed: boolean;
  status: 'viewed' | 'dismissed' | 'unavailable' | 'blocked_in_turn';
  message: string;
}

/**
 * Policy-compliant Google AdSense H5 Rewarded Ad Break trigger.
 * - Never simulates or fakes ad completion.
 * - Never encourages users to click ads.
 * - Resolves completed=true ONLY when Google AdSense fires `adViewed` or `adBreakDone({ breakStatus: 'viewed' })`.
 * - Returns a clean Arabic fallback message when no ad is available yet (e.g. during AdSense onboarding/review).
 */
export async function requestVerifiedRewardedAdBreak(params: {
  placementName: string;
  adsConfig?: AdsConfiguration | null;
  isActiveTurnNow?: boolean;
  onPauseGameAudio?: () => void;
  onResumeGameAudio?: () => void;
}): Promise<VerifiedAdBreakOutcome> {
  if (params.isActiveTurnNow) {
    return {
      completed: false,
      status: 'blocked_in_turn',
      message: 'لا يمكن عرض الإعلانات أثناء دور اللعب النشط. يمكنك المحاولة بين الأدوار أو من القائمة الرئيسية.',
    };
  }

  const scriptReady = await ensureAdSenseH5Script(params.adsConfig);
  if (!scriptReady || typeof window.adBreak !== 'function') {
    return {
      completed: false,
      status: 'unavailable',
      message: 'لا يوجد إعلان متاح حالياً. قد تكون خدمة الإعلانات قيد المراجعة أو محجوبة على هذا المتصفح — يرجى المحاولة لاحقاً.',
    };
  }

  return new Promise<VerifiedAdBreakOutcome>((resolve) => {
    let settled = false;
    let adStartedPlaying = false;

    const finish = (outcome: VerifiedAdBreakOutcome) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(loadTimeoutId);
      params.onResumeGameAudio?.();
      resolve(outcome);
    };

    // If AdSense H5 SDK is still under onboarding/review or has no fill, adBreak may never invoke callbacks.
    // Wait up to 6.5s for an ad to start before returning a clean unavailable fallback (never granting fake credit).
    const loadTimeoutId = window.setTimeout(() => {
      if (!adStartedPlaying) {
        finish({
          completed: false,
          status: 'unavailable',
          message: 'لا يوجد إعلان متاح حالياً. قد تكون خدمة الإعلانات قيد المراجعة أو غير متوفرة مؤقتاً — يرجى المحاولة لاحقاً.',
        });
      }
    }, 6500);

    try {
      window.adBreak!({
        type: 'reward',
        name: params.placementName,
        beforeAd: () => {
          adStartedPlaying = true;
          window.clearTimeout(loadTimeoutId);
          params.onPauseGameAudio?.();
        },
        afterAd: () => {
          params.onResumeGameAudio?.();
        },
        beforeReward: (showAdFn: () => void) => {
          adStartedPlaying = true;
          window.clearTimeout(loadTimeoutId);
          showAdFn();
        },
        adDismissed: () => {
          finish({
            completed: false,
            status: 'dismissed',
            message: 'تم إغلاق الإعلان قبل اكتمال المشاهدة — لم يتم احتساب التقدم.',
          });
        },
        adViewed: () => {
          finish({
            completed: true,
            status: 'viewed',
            message: 'تم التحقق من اكتمال مشاهدة الإعلان بنجاح.',
          });
        },
        adBreakDone: (placementInfo: any) => {
          const bStatus = placementInfo?.breakStatus;
          if (bStatus === 'viewed') {
            finish({
              completed: true,
              status: 'viewed',
              message: 'تم التحقق من اكتمال مشاهدة الإعلان بنجاح.',
            });
          } else if (bStatus === 'dismissed') {
            finish({
              completed: false,
              status: 'dismissed',
              message: 'تم إغلاق الإعلان قبل اكتمال المشاهدة — لم يتم احتساب التقدم.',
            });
          } else {
            finish({
              completed: false,
              status: 'unavailable',
              message: 'لا يوجد إعلان متاح حالياً. قد تكون خدمة الإعلانات قيد المراجعة أو غير متوفرة مؤقتاً — يرجى المحاولة لاحقاً.',
            });
          }
        },
      });
    } catch {
      finish({
        completed: false,
        status: 'unavailable',
        message: 'لا يوجد إعلان متاح حالياً. يرجى المحاولة مرة أخرى لاحقاً.',
      });
    }
  });
}

export interface RewardedAdOutcome {
  ok: boolean;
  error?: string;
  rewardType?: 'temp_dice_skin' | 'cosmetic_coins';
  skinId?: string;
  coinsAwarded?: number;
  user?: {
    coins: number;
    gems: number;
    unlockedDiceSkins: string[];
    equippedDiceSkinId: string;
    tempDiceSkinId: string | null;
  };
}

export async function runServerVerifiedRewardedAd(params: {
  adsConfig: AdsConfiguration;
  playerId: string;
  skinId?: string;
  roomCode?: string;
  isActiveTurnNow?: boolean;
  onPauseGameAudio?: () => void;
  onResumeGameAudio?: () => void;
}): Promise<RewardedAdOutcome> {
  // CRITICAL SAFETY: Never trigger rewarded ads during an active player's turn
  if (params.isActiveTurnNow) {
    return {
      ok: false,
      error: 'لا يمكن عرض الإعلانات أثناء دور اللعب النشط. متاح فقط في اللوبي أو بين المباريات.',
    };
  }

  if (!isAdsConfigReady(params.adsConfig) || !params.adsConfig.rewardedAdsEnabled) {
    return {
      ok: false,
      error: 'نظام المكافآت الإعلانية غير مفعل حالياً.',
    };
  }

  // 1. Obtain signed anti-replay session from our server
  const sessionResp = await fetch('/api/ads/reward-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerId: params.playerId,
      skinId: params.skinId,
    }),
  });
  const sessionData = await sessionResp.json();
  if (!sessionResp.ok || !sessionData?.success || !sessionData?.session) {
    return {
      ok: false,
      error: sessionData?.error || 'تعذر تحضير جلسة الإعلان.',
    };
  }

  const session = sessionData.session;

  // 2. Ensure official AdSense H5 script is initialized
  const scriptReady = await ensureAdSenseH5Script(params.adsConfig);
  if (!scriptReady || typeof window.adBreak !== 'function') {
    return {
      ok: false,
      error: 'خدمة Google Ads غير جاهزة في هذا المتصفح حالياً.',
    };
  }

  // 3. Present Google H5 Rewarded Ad Break
  const breakResult = await new Promise<{ status: 'viewed' | 'dismissed' | 'unavailable'; reason?: string }>(
    (resolve) => {
      let settled = false;
      const doneOnce = (status: 'viewed' | 'dismissed' | 'unavailable', reason?: string) => {
        if (settled) return;
        settled = true;
        params.onResumeGameAudio?.();
        resolve({ status, reason });
      };

      const timeoutId = window.setTimeout(() => {
        doneOnce('unavailable', 'انتهت مهلة تحميل الإعلان من المزود.');
      }, 25000);

      try {
        window.adBreak!({
          type: 'reward',
          name: 'reward_dice_skin',
          beforeAd: () => {
            params.onPauseGameAudio?.();
          },
          afterAd: () => {
            params.onResumeGameAudio?.();
          },
          beforeReward: (showAdFn: () => void) => {
            showAdFn();
          },
          adDismissed: () => {
            window.clearTimeout(timeoutId);
            doneOnce('dismissed', 'تم إغلاق الإعلان قبل اكتمال المشاهدة.');
          },
          adViewed: () => {
            window.clearTimeout(timeoutId);
            doneOnce('viewed');
          },
          adBreakDone: (placementInfo: any) => {
            window.clearTimeout(timeoutId);
            const bStatus = placementInfo?.breakStatus;
            if (bStatus === 'viewed') {
              doneOnce('viewed');
            } else if (bStatus === 'dismissed') {
              doneOnce('dismissed', 'لم تكتمل مشاهدة الإعلان.');
            } else {
              doneOnce(
                'unavailable',
                'لا يوجد إعلان متاح حالياً من Google AdSense لهذا الجهاز.'
              );
            }
          },
        });
      } catch {
        window.clearTimeout(timeoutId);
        doneOnce('unavailable', 'تعذر تشغيل الإعلان.');
      }
    }
  );

  if (breakResult.status !== 'viewed') {
    return {
      ok: false,
      error: breakResult.reason || 'لم تكتمل مشاهدة الإعلان لمنح المكافأة.',
    };
  }

  // 4. Verify & consume session on server
  const verifyResp = await fetch('/api/ads/verify-reward', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: session.sessionId,
      playerId: params.playerId,
      nonce: session.nonce,
      signature: session.signature,
      breakStatus: 'viewed',
      roomCode: params.roomCode,
    }),
  });
  const verifyData = await verifyResp.json();
  if (!verifyResp.ok || !verifyData?.success) {
    return {
      ok: false,
      error: verifyData?.error || 'تعذر التحقق من مكافأة الإعلان.',
    };
  }

  return {
    ok: true,
    rewardType: verifyData.rewardType,
    skinId: verifyData.skinId,
    coinsAwarded: verifyData.coinsAwarded,
    user: verifyData.user,
  };
}
