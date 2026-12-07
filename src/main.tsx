import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

declare const __APP_BUILD_ID__: string;

const CURRENT_BUILD_ID =
  typeof __APP_BUILD_ID__ === 'string' && __APP_BUILD_ID__.trim()
    ? __APP_BUILD_ID__.trim()
    : 'dev';

const BUILD_ID_STORAGE_KEY = 'parchisi_chamali_build_id';

function isNativeWebViewOrCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = window.location?.protocol || '';
  const win = window as any;
  const isCapacitorNative = Boolean(
    win.Capacitor &&
      (typeof win.Capacitor.isNativePlatform === 'function'
        ? win.Capacitor.isNativePlatform()
        : win.Capacitor.isNative)
  );
  const isCordova = Boolean(win.cordova);
  const isFileOrCapacitorScheme =
    proto === 'file:' || proto === 'capacitor:' || proto === 'ionic:' || proto === 'app:';
  return isCapacitorNative || isCordova || isFileOrCapacitorScheme;
}

/**
 * Purges stale CacheStorage buckets (and legacy SWs in native APKs) whenever a new build ships.
 * Strictly preserves all localStorage player progress (Gold Coins, unlocked/equipped pawns, boards, dice, stats).
 */
async function syncBuildCacheAndServiceWorker(): Promise<void> {
  if (typeof window === 'undefined') return;

  let prevBuildId: string | null = null;
  try {
    prevBuildId = window.localStorage.getItem(BUILD_ID_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted WebViews
  }

  const buildChanged = Boolean(prevBuildId && prevBuildId !== CURRENT_BUILD_ID);
  const nativeContainer = isNativeWebViewOrCapacitor();

  if ((buildChanged || nativeContainer) && 'caches' in window) {
    try {
      const cacheNames = await window.caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith('parchisi-') || buildChanged || nativeContainer)
          .map((name) => window.caches.delete(name))
      );
    } catch {
      // Non-fatal
    }
  }

  try {
    window.localStorage.setItem(BUILD_ID_STORAGE_KEY, CURRENT_BUILD_ID);
  } catch {
    // Non-fatal
  }

  if (!('serviceWorker' in navigator)) return;

  if (nativeContainer) {
    // In Android WebView / Capacitor APKs, bundled assets are already local.
    // Unregister any leftover SW so newly installed APK updates NEVER render stale cached screens.
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((reg) => reg.unregister().catch(() => false)));
    } catch {
      // Non-fatal
    }
    return;
  }

  // Standard web hosting: register relative service worker with build version query & bypass HTTP cache
  try {
    const swUrl = `./sw.js?v=${encodeURIComponent(CURRENT_BUILD_ID)}`;
    const reg = await navigator.serviceWorker.register(swUrl, { updateViaCache: 'none' });
    if (buildChanged) {
      reg.update().catch(() => {});
      reg.active?.postMessage({ type: 'CLEAR_OLD_CACHES' });
    }
  } catch {
    // Non-fatal
  }
}

createRoot(document.getElementById('root')!).render(<App />);

if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    void syncBuildCacheAndServiceWorker();
  });
}
