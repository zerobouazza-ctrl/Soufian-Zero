import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Volume2, VolumeX, Play, SkipForward, Sparkles, Camera, Check, Download } from 'lucide-react';
import { AVATAR_PRESETS } from './MoroccanModals';

// Official transparent PNG logo and newly uploaded 6-second cinematic intro video for PARCHISI CHAMALI — TANGIER
export const OFFICIAL_LOGO_SRC = './assets/aistudio/4DCEB88C-9DE3-423A-9594-29DF063B00E1_74fe1862.png';
export const BRAND_LOGO_FULL = OFFICIAL_LOGO_SRC;
export const BRAND_LOGO_HERO_FRAME = OFFICIAL_LOGO_SRC;
export const BRAND_LOGO_EMBLEM = OFFICIAL_LOGO_SRC;
export const INTRO_VIDEO_SRC = './assets/aistudio/114717669_1795355801520907_7cef5f31.mp4';
export const INTRO_VIDEO_FALLBACK_SRC = './assets/aistudio/114717669_1795355801520907_7cef5f31.mp4';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export const PWAInstallButton: React.FC<{ lang?: 'darija' | 'msa' | 'fr' }> = ({ lang = 'darija' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="p-3 rounded-2xl glass-card border-purple-400/35 hover:border-purple-400/70 flex items-center justify-between text-xs sm:text-sm font-bold text-slate-100 cursor-pointer transition-colors"
      >
        <span className="flex items-center gap-2.5">
          <Download className="w-4 h-4 text-purple-300" />
          <span>{lang === 'fr' ? 'Installer l’application' : 'تثبيت التطبيق على جهازك'}</span>
        </span>
        <span className="px-2 py-0.5 rounded-md bg-purple-500/25 border border-purple-400/40 text-purple-200 text-[10px] font-black">
          PWA
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="p-3 rounded-2xl glass-card border-purple-400/35 hover:border-purple-400/70 flex items-center justify-between text-xs sm:text-sm font-bold text-slate-100 cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <Download className="w-4 h-4 text-purple-300" />
            <span>{lang === 'fr' ? 'Installer sur iPhone / iPad' : 'تثبيت على iPhone / iPad'}</span>
          </span>
          <span className="px-2 py-0.5 rounded-md bg-purple-500/25 border border-purple-400/40 text-purple-200 text-[10px] font-black">
            iOS
          </span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[220] flex items-center justify-center bg-[#040714]/80 p-4 backdrop-blur-md">
            <div
              className="w-full max-w-sm rounded-3xl glass-panel border-purple-400/40 p-5 shadow-2xl text-right"
              dir="rtl"
            >
              <div className="flex items-center gap-2.5 mb-3">
                <img
                  src={BRAND_LOGO_EMBLEM}
                  alt="PARCHISI CHAMALI — TANGIER"
                  className="h-8 w-auto max-w-[76px] object-contain shrink-0"
                />
                <h4 className="text-sm font-black text-white">تثبيت PARCHISI CHAMALI</h4>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                1. اضغط على زر <strong>المشاركة (Share)</strong> أسفل متصفح Safari.
                <br />
                2. مرر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 text-white font-black text-xs cursor-pointer shadow-[0_6px_18px_rgba(139,92,246,0.35)]"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

/**
 * Clean Deep Dark Navy-Purple Ambient Backdrop (No traditional zellige patterns)
 */
const NeonNavyBackdrop: React.FC<{ idSuffix?: string }> = ({ idSuffix = 'intro' }) => (
  <div
    aria-hidden="true"
    data-backdrop={idSuffix}
    className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_24%,rgba(99,102,241,0.22),transparent_58%),radial-gradient(circle_at_20%_85%,rgba(124,58,237,0.14),transparent_55%)]"
  />
);

export interface IntroVideoScreenProps {
  videoSrc?: string;
  onComplete: (reason: 'ended' | 'skipped' | 'error' | 'timeout') => void;
}

export const IntroVideoScreen: React.FC<IntroVideoScreenProps> = ({
  videoSrc = INTRO_VIDEO_SRC,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const mountedRef = useRef(true);
  const finishedRef = useRef(false);
  const playAttemptInFlightRef = useRef(false);
  const playbackConfirmedRef = useRef(false);
  const fallbackAttemptedRef = useRef(false);
  const userMutedExplicitlyRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);
  const loadWatchdogRef = useRef<number | null>(null);
  const endWatchdogRef = useRef<number | null>(null);

  const [activeVideoSrc, setActiveVideoSrc] = useState(videoSrc);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);

  const clearTimers = useCallback(() => {
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (loadWatchdogRef.current !== null) {
      window.clearTimeout(loadWatchdogRef.current);
      loadWatchdogRef.current = null;
    }
    if (endWatchdogRef.current !== null) {
      window.clearTimeout(endWatchdogRef.current);
      endWatchdogRef.current = null;
    }
  }, []);

  const cleanupVideo = useCallback(() => {
    clearTimers();
    const vid = videoRef.current;
    if (vid) {
      try {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      } catch {
        // ignore cleanup errors on detached media element
      }
    }
  }, [clearTimers]);

  const triggerFinish = useCallback(
    (reason: 'ended' | 'skipped' | 'error' | 'timeout') => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      if (loadWatchdogRef.current !== null) {
        window.clearTimeout(loadWatchdogRef.current);
        loadWatchdogRef.current = null;
      }
      if (endWatchdogRef.current !== null) {
        window.clearTimeout(endWatchdogRef.current);
        endWatchdogRef.current = null;
      }

      setIsFadingOut(true);
      fadeTimerRef.current = window.setTimeout(() => {
        cleanupVideo();
        onCompleteRef.current(reason);
      }, 380);
    },
    [cleanupVideo]
  );

  // Synchronously apply DOM muted/playsInline attributes on attach (ensures iPhone Safari & Android Chrome autoplay compatibility)
  const attachVideoRef = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el) {
      el.defaultMuted = true;
      el.muted = true;
      el.playsInline = true;
      el.autoplay = true;
      el.setAttribute('muted', '');
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', 'true');
      el.setAttribute('x5-playsinline', 'true');
      el.setAttribute('autoplay', '');
    }
  }, []);

  const markPlaybackActive = useCallback(() => {
    if (!mountedRef.current || finishedRef.current) return;
    if (loadWatchdogRef.current !== null) {
      window.clearTimeout(loadWatchdogRef.current);
      loadWatchdogRef.current = null;
    }
    playbackConfirmedRef.current = true;
    setAutoplayBlocked(false);
    setIsVideoPlaying(true);

    // 6-second intro completion safeguard: guarantees transition to home if a mobile WebView misses onEnded
    if (endWatchdogRef.current === null) {
      const vid = videoRef.current;
      const expectedMs =
        vid && Number.isFinite(vid.duration) && vid.duration > 0
          ? Math.ceil(vid.duration * 1000) + 1400
          : 7800;
      endWatchdogRef.current = window.setTimeout(() => {
        if (mountedRef.current && !finishedRef.current) {
          triggerFinish('ended');
        }
      }, expectedMs);
    }
  }, [triggerFinish]);

  const attemptAutoPlay = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid || !mountedRef.current || finishedRef.current) return;
    // Wait strictly until media metadata + at least current frame are loaded
    if (vid.readyState < 2) return;

    if (!vid.paused && !vid.ended) {
      markPlaybackActive();
      return;
    }
    if (playAttemptInFlightRef.current || playbackConfirmedRef.current) return;

    playAttemptInFlightRef.current = true;
    try {
      // Muted autoplay does not depend on audio permission on iPhone Safari or Android Chrome
      vid.defaultMuted = true;
      vid.muted = true;
      vid.playsInline = true;
      vid.setAttribute('muted', '');
      vid.setAttribute('playsinline', '');
      await vid.play();
      if (!mountedRef.current || finishedRef.current) return;
      markPlaybackActive();
    } catch (err) {
      if (!mountedRef.current || finishedRef.current) return;
      const errName = (err as { name?: string } | null)?.name || '';
      if (errName === 'AbortError') {
        return;
      }
      if (errName === 'NotAllowedError') {
        // Keep the official PARCHISI CHAMALI logo splash visible behind minimal Tap-to-Start fallback
        setAutoplayBlocked(true);
      } else if (errName === 'NotSupportedError') {
        if (!fallbackAttemptedRef.current && activeVideoSrc !== INTRO_VIDEO_FALLBACK_SRC) {
          fallbackAttemptedRef.current = true;
          setActiveVideoSrc(INTRO_VIDEO_FALLBACK_SRC);
        } else {
          triggerFinish('error');
        }
      }
    } finally {
      playAttemptInFlightRef.current = false;
    }
  }, [activeVideoSrc, markPlaybackActive, triggerFinish]);

  useEffect(() => {
    mountedRef.current = true;
    const vid = videoRef.current;

    if (vid) {
      vid.defaultMuted = true;
      vid.muted = true;
      vid.playsInline = true;
      vid.setAttribute('muted', '');
      vid.setAttribute('playsinline', '');
      vid.setAttribute('webkit-playsinline', 'true');
      if (vid.readyState >= 2) {
        void attemptAutoPlay();
      }
    }

    // Mobile stall safeguard: if media fails to start playing after 8s, continue gracefully without trapping player
    loadWatchdogRef.current = window.setTimeout(() => {
      const currentVid = videoRef.current;
      if (
        mountedRef.current &&
        !finishedRef.current &&
        !playbackConfirmedRef.current &&
        (!currentVid || currentVid.paused)
      ) {
        triggerFinish('timeout');
      }
    }, 8000);

    return () => {
      mountedRef.current = false;
      cleanupVideo();
    };
    // Empty deps: ensure cleanupVideo() ONLY executes on real component unmount, preventing duplicate sessions or src wiping
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVideoReady = useCallback(() => {
    if (!mountedRef.current || finishedRef.current) return;
    const vid = videoRef.current;
    if (!vid || vid.readyState < 2) return;
    void attemptAutoPlay();
  }, [attemptAutoPlay]);

  const handleVideoError = useCallback(() => {
    if (!mountedRef.current || finishedRef.current) return;
    if (!fallbackAttemptedRef.current && activeVideoSrc !== INTRO_VIDEO_FALLBACK_SRC) {
      fallbackAttemptedRef.current = true;
      playAttemptInFlightRef.current = false;
      playbackConfirmedRef.current = false;
      setActiveVideoSrc(INTRO_VIDEO_FALLBACK_SRC);
      return;
    }
    triggerFinish('error');
  }, [activeVideoSrc, triggerFinish]);

  const handleTapToStart = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || finishedRef.current) return;
    setAutoplayBlocked(false);
    // Restore audio on explicit user gesture
    if (!userMutedExplicitlyRef.current) {
      vid.muted = false;
      setIsMuted(false);
    }
    vid.play().then(markPlaybackActive).catch(() => {
      vid.muted = true;
      setIsMuted(true);
      vid.play().then(markPlaybackActive).catch(() => {
        triggerFinish('error');
      });
    });
  }, [markPlaybackActive, triggerFinish]);

  // Restore audio smoothly after an explicit tap anywhere on the intro stage while muted autoplay runs
  const handleStageInteraction = useCallback(() => {
    if (finishedRef.current) return;
    if (autoplayBlocked) {
      handleTapToStart();
      return;
    }
    const vid = videoRef.current;
    if (vid && isMuted && !userMutedExplicitlyRef.current) {
      vid.muted = false;
      setIsMuted(false);
    }
  }, [autoplayBlocked, handleTapToStart, isMuted]);

  const toggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const vid = videoRef.current;
    const nextMuted = !isMuted;
    userMutedExplicitlyRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (vid) {
      vid.muted = nextMuted;
      if (!nextMuted && vid.paused && vid.readyState >= 2) {
        vid.play().then(markPlaybackActive).catch(() => {});
      }
    }
  };

  return (
    <div
      data-testid="intro-video-screen"
      onClick={handleStageInteraction}
      className={`fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-gradient-to-b from-[#080E24] via-[#060A1B] to-[#040714] transition-opacity duration-500 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      } ${autoplayBlocked ? 'cursor-pointer' : ''}`}
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      {/* Deep Dark Navy-Purple Ambient Backdrop */}
      <NeonNavyBackdrop idSuffix="cinematic" />
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_46%,rgba(99,102,241,0.22),rgba(8,14,36,0.6)_48%,rgba(4,7,20,0.96)_88%)]" />

      {/* Subtle Glass Hairline Framing on Desktop / Tablet Viewports */}
      <div className="hidden sm:block absolute inset-4 rounded-3xl border border-white/10 pointer-events-none" />

      {/* Immediate Official PARCHISI CHAMALI Splash Screen While Video Initializes (or if Autoplay Blocked) */}
      <div
        data-testid="intro-loading-backdrop"
        className={`absolute inset-0 z-10 flex flex-col items-center justify-center p-6 transition-opacity duration-500 pointer-events-none ${
          isVideoPlaying ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="relative flex flex-col items-center gap-5">
          {/* Sapphire + Neon Purple Ambient Halo */}
          <div className="absolute -inset-8 rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.3),transparent_70%)] blur-xl animate-pulse" />
          <img
            src={BRAND_LOGO_HERO_FRAME}
            alt="PARCHISI CHAMALI — TANGIER"
            className="relative w-72 sm:w-96 md:w-[440px] max-w-[88vw] h-auto object-contain select-none drop-shadow-[0_14px_34px_rgba(30,58,138,0.65)]"
          />
          {!autoplayBlocked && (
            <div className="relative w-40 h-[3px] rounded-full bg-white/10 overflow-hidden border border-purple-400/25">
              <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-purple-400 to-violet-500 animate-[pulse_1.4s_ease-in-out_infinite]" />
            </div>
          )}
        </div>
      </div>

      {/* Cinematic Video Stage: Full-screen centered 9:16 playback with exact aspect ratio and zero distortion */}
      <div className="relative z-20 w-full h-full flex items-center justify-center">
        <div className="relative h-full w-full flex items-center justify-center">
          <div className="hidden md:block absolute inset-y-4 inset-x-3 rounded-3xl bg-gradient-to-b from-purple-500/15 via-transparent to-purple-500/15 blur-xl pointer-events-none" />
          <video
            ref={attachVideoRef}
            data-testid="intro-video-element"
            src={activeVideoSrc}
            autoPlay
            muted={isMuted}
            playsInline
            preload="auto"
            disablePictureInPicture
            onLoadedMetadata={handleVideoReady}
            onLoadedData={handleVideoReady}
            onCanPlay={handleVideoReady}
            onPlaying={markPlaybackActive}
            onTimeUpdate={(e) => {
              const vid = e.currentTarget;
              if (!playbackConfirmedRef.current && vid.currentTime > 0 && !vid.paused) {
                markPlaybackActive();
              }
            }}
            onEnded={() => triggerFinish('ended')}
            onError={handleVideoError}
            className={`relative w-full h-full max-w-full max-h-full object-contain transition-opacity duration-300 ${
              isVideoPlaying ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </div>
      </div>

      {/* Minimal Tap-to-Start Fallback ONLY If Browser Strictly Blocks Autoplay */}
      {autoplayBlocked && !isFadingOut && (
        <div className="absolute inset-x-0 bottom-10 z-30 flex justify-center px-4 pointer-events-none">
          <button
            type="button"
            data-testid="intro-manual-play-button"
            onClick={(e) => {
              e.stopPropagation();
              handleTapToStart();
            }}
            className="pointer-events-auto px-5 py-2.5 rounded-full glass-panel border-purple-400/60 hover:bg-purple-500/20 text-white font-bold text-xs sm:text-sm shadow-[0_8px_28px_rgba(139,92,246,0.4)] flex items-center gap-2 cursor-pointer animate-pulse"
          >
            <Play className="w-3.5 h-3.5 fill-purple-300 text-purple-300" />
            <span>اضغط للبدء · Tap to Start</span>
          </button>
        </div>
      )}

      {/* Subtle Corner Controls */}
      <div
        className="absolute top-4 left-4 right-4 z-40 flex items-center justify-between pointer-events-none"
        style={{ top: 'max(1rem, env(safe-area-inset-top, 1rem))' }}
      >
        <button
          type="button"
          data-testid="skip-intro-button"
          onClick={(e) => {
            e.stopPropagation();
            triggerFinish('skipped');
          }}
          className="pointer-events-auto px-3.5 py-2 rounded-full glass-card hover:border-purple-400/60 text-slate-100 text-[11px] font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
        >
          <span>تخطي</span>
          <span className="text-purple-300 text-[10px]">Skip</span>
          <SkipForward className="w-3 h-3 text-purple-300 rtl:rotate-180" />
        </button>

        <button
          type="button"
          data-testid="intro-sound-toggle"
          onClick={toggleSound}
          className="pointer-events-auto w-10 h-10 rounded-full glass-card hover:border-purple-400/60 text-purple-200 flex items-center justify-center shadow-md transition-all active:scale-95 cursor-pointer"
          title={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-purple-300" />}
        </button>
      </div>
    </div>
  );
};

export interface WelcomeProfileScreenProps {
  initialName: string;
  initialAvatar: string;
  lang: 'darija' | 'msa';
  onConfirmProfile: (data: { name: string; avatar: string }) => void;
}

export const WelcomeProfileScreen: React.FC<WelcomeProfileScreenProps> = ({
  initialName,
  initialAvatar,
  lang,
  onConfirmProfile,
}) => {
  const [nameInput, setNameInput] = useState(initialName || '');
  const [selectedAvatar, setSelectedAvatar] = useState(initialAvatar || '👑');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isExiting, setIsExiting] = useState(false);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorText(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorText('يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP.');
      return;
    }
    if (file.size > 500 * 1024) {
      setErrorText('حجم الصورة كبير جداً (الحد الأقصى 500 كيلوبايت).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = ev.target?.result as string;
      if (!src) return;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = Math.min(128, Math.max(img.width, img.height));
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, size, size);
          setSelectedAvatar(canvas.toDataURL('image/jpeg', 0.85));
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned) {
      setErrorText(
        lang === 'darija'
          ? 'المرجو إدخال اسمك باش تبدأ اللعب!'
          : 'يرجى إدخال اسم اللاعب للمتابعة.'
      );
      return;
    }
    setErrorText(null);
    setIsExiting(true);
    window.setTimeout(() => {
      onConfirmProfile({ name: cleaned, avatar: selectedAvatar });
    }, 320);
  };

  return (
    <div
      data-testid="welcome-profile-screen"
      dir="rtl"
      className={`fixed inset-0 z-[190] flex items-center justify-center p-4 overflow-y-auto bg-gradient-to-b from-[#080E24] via-[#060A1B] to-[#040714] transition-opacity duration-500 animate-in fade-in ${
        isExiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <NeonNavyBackdrop idSuffix="welcome" />

      <div className="relative z-10 w-full max-w-md my-auto rounded-3xl glass-panel border-purple-400/30 p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col items-center gap-4">
        {/* Official PARCHISI CHAMALI Full Logo */}
        <div className="flex flex-col items-center text-center">
          <img
            src={BRAND_LOGO_FULL}
            alt="PARCHISI CHAMALI — TANGIER"
            className="w-56 sm:w-64 max-w-[82vw] h-auto object-contain select-none drop-shadow-[0_10px_28px_rgba(30,58,138,0.6)]"
          />
          <p className="mt-1.5 text-xs sm:text-sm font-bold text-slate-300">
            {lang === 'darija'
              ? 'مرحباً بك! اختر صورتك واسمك للانطلاق'
              : 'مرحباً بك! اختر صورتك الرمزية واسمك للبدء'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
          {/* Selected Avatar Preview + Upload */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="relative">
              <div className="w-20 h-20 rounded-full p-0.5 bg-gradient-to-tr from-violet-600 via-purple-400 to-indigo-400 shadow-[0_0_24px_rgba(139,92,246,0.45)]">
                <div className="w-full h-full rounded-full bg-[#060A1B] flex items-center justify-center overflow-hidden border border-white/15">
                  {selectedAvatar.startsWith('data:') ||
                  selectedAvatar.startsWith('http') ||
                  selectedAvatar.startsWith('/') ? (
                    <img src={selectedAvatar} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-4xl select-none">{selectedAvatar}</span>
                  )}
                </div>
              </div>
              <label
                className="absolute -bottom-1 -left-1 w-8 h-8 rounded-full bg-purple-500 hover:bg-purple-400 text-white border-2 border-[#080E24] flex items-center justify-center shadow cursor-pointer transition-transform active:scale-90"
                title="رفع صورة شخصية"
              >
                <Camera className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Avatar Presets Grid */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 w-full pt-1">
              {AVATAR_PRESETS.map((preset) => {
                const isSelected = selectedAvatar === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`welcome-avatar-option-${preset}`}
                    onClick={() => setSelectedAvatar(preset)}
                    className={`relative h-10 rounded-xl flex items-center justify-center text-xl transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-purple-500/25 border-purple-400 scale-105 shadow-[0_0_14px_rgba(139,92,246,0.45)]'
                        : 'glass-card hover:border-purple-400/50'
                    }`}
                  >
                    <span>{preset}</span>
                    {isSelected && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-purple-500 text-white flex items-center justify-center shadow">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Username Input */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="welcome-username-input"
              className="text-xs font-black text-slate-200"
            >
              اسم اللاعب
            </label>
            <input
              id="welcome-username-input"
              data-testid="welcome-username-input"
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (errorText) setErrorText(null);
              }}
              maxLength={24}
              placeholder={lang === 'darija' ? 'اكتب اسمك هنا (مثال: سفيان)' : 'أدخل اسمك في اللعبة...'}
              className="w-full px-4 py-3 rounded-2xl bg-[#060A1B]/80 border border-white/15 focus:border-purple-400 focus:outline-none text-white text-sm font-bold placeholder:text-slate-500 shadow-inner"
            />
            {errorText && (
              <span className="text-xs font-bold text-rose-400">{errorText}</span>
            )}
          </div>

          {/* Continue Button */}
          <button
            type="submit"
            data-testid="welcome-continue-button"
            className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-violet-600 via-purple-500 to-indigo-500 hover:brightness-110 text-white font-black text-base border border-purple-300/40 shadow-[0_8px_28px_rgba(139,92,246,0.45)] flex items-center justify-center gap-2 cursor-pointer transition-transform hover:scale-[1.01] active:scale-95"
          >
            <span>متابعة · Continue</span>
            <Sparkles className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
