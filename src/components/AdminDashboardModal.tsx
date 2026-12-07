import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Dices,
  Crown,
  LayoutGrid,
  Palette,
  Megaphone,
  History,
  Upload,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  X,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Lock,
  Users,
  DoorOpen,
  Coins,
  Gift,
  Search,
  Ban,
  RefreshCw,
} from 'lucide-react';
import {
  DEFAULT_ECONOMY_REWARDS,
  DEFAULT_GAME_SETTINGS,
  type AppDynamicConfig,
  type AppConfigVersionEntry,
  type DiceSkinConfig,
  type PawnSkinSetConfig,
  type BoardDesignConfig,
  type DiceSkinAvailability,
  type AdPlacementMode,
} from '../shared/appConfigTypes';
import type { GameModeType, PlayerColor } from '../shared/parchisiEngine';
import { SAFE_SQUARES } from '../shared/parchisiEngine';
import { RealisticDice3D } from './RealisticDice3D';
import { getTrackSquareGeometry, PAWN_ASSETS } from './MoroccanBoard';
import { adminGoogleSignIn, adminGoogleLogout } from '../utils/adminAuth';
import { resolveAssetUrl } from '../utils/assetUrl';

type AdminTabId =
  | 'players'
  | 'rooms'
  | 'economy'
  | 'dice'
  | 'pawns'
  | 'boards'
  | 'appearance'
  | 'ads'
  | 'invitations'
  | 'history';

interface AdminPlayerRecord {
  id: string;
  name: string;
  email: string;
  avatar: string;
  isFacebookAuth: boolean;
  coins: number;
  gems: number;
  level: number;
  xp: number;
  unlockedDiceSkins: string[];
  equippedDiceSkinId: string;
  tempDiceSkinId: string | null;
  isBanned: boolean;
  banReason: string;
  createdAt: number;
  lastLogin: number;
  onlineStatus: string;
  currentRoomCode: string | null;
}

interface AdminRoomRecord {
  roomCode: string;
  status: 'WAITING' | 'PLAYING' | 'FINISHED';
  mode: 2 | 3 | 4;
  gameModeType: string;
  tableTier: string;
  stakeAmount: number;
  stakePot: number;
  stakeSettled: boolean;
  turnStartTime: number;
  winnerName: string | null;
  spectatorsCount: number;
  queuedCount: number;
  players: Array<{
    playerId: string;
    name: string;
    isHost: boolean;
    isBot: boolean;
    connected: boolean;
    assignedColors: PlayerColor[];
    stakePaid: boolean;
  }>;
}

export interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentConfig: AppDynamicConfig;
  onConfigPublished: (nextConfig: AppDynamicConfig) => void;
  onAuthChange?: (authenticated: boolean, email?: string) => void;
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.readAsDataURL(file);
  });
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  isOpen,
  onClose,
  currentConfig,
  onConfigPublished,
  onAuthChange,
}) => {
  const [authStatus, setAuthStatus] = useState<{
    configured: boolean;
    googleAuthEnabled: boolean;
    passwordLoginEnabled: boolean;
  } | null>(null);
  // In-memory only admin session token (Cookie HttpOnly is also set by backend)
  const [token, setToken] = useState<string>('');
  const [authenticatedEmail, setAuthenticatedEmail] = useState<string>('');
  const [isSessionVerified, setIsSessionVerified] = useState<boolean>(false);
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(false);

  const [emailInput, setEmailInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<AdminTabId>('players');
  const [draft, setDraft] = useState<AppDynamicConfig>(() => structuredClone(currentConfig));
  const [history, setHistory] = useState<Array<Omit<AppConfigVersionEntry, 'config'>>>([]);
  const [saveNote, setSaveNote] = useState<string>('');
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [previewBoardId, setPreviewBoardId] = useState<string>(
    currentConfig.boardDesigns[0]?.id || 'tangier_classic_board'
  );
  const [showGridOverlay, setShowGridOverlay] = useState<boolean>(true);

  // Players & Rooms Management State
  const [playersList, setPlayersList] = useState<AdminPlayerRecord[]>([]);
  const [playerSearchQuery, setPlayerSearchQuery] = useState<string>('');
  const [loadingPlayers, setLoadingPlayers] = useState<boolean>(false);
  const [editingCoinsByPlayer, setEditingCoinsByPlayer] = useState<Record<string, string>>({});
  const [editingGemsByPlayer, setEditingGemsByPlayer] = useState<Record<string, string>>({});
  const [rewardModalPlayer, setRewardModalPlayer] = useState<AdminPlayerRecord | null>(null);
  const [rewardCoinsInput, setRewardCoinsInput] = useState<number>(500);
  const [rewardGemsInput, setRewardGemsInput] = useState<number>(0);
  const [rewardSkinInput, setRewardSkinInput] = useState<string>('');

  const [roomsList, setRoomsList] = useState<AdminRoomRecord[]>([]);
  const [loadingRooms, setLoadingRooms] = useState<boolean>(false);

  const adminHeaders = useCallback(
    (extra?: Record<string, string>): Record<string, string> => {
      const headers: Record<string, string> = { ...(extra || {}) };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      return headers;
    },
    [token]
  );

  const loadPlayers = useCallback(
    async (query = '') => {
      setLoadingPlayers(true);
      try {
        const resp = await fetch(
          `/api/admin/players?q=${encodeURIComponent(query.trim())}`,
          {
            credentials: 'include',
            headers: adminHeaders(),
          }
        );
        if (resp.status === 401 || resp.status === 403) {
          setIsSessionVerified(false);
          setToken('');
          return;
        }
        const data = await resp.json();
        if (data?.success && Array.isArray(data.players)) {
          setPlayersList(data.players);
        }
      } catch {
        setFeedback({ type: 'err', text: 'تعذر تحميل قائمة اللاعبين.' });
      } finally {
        setLoadingPlayers(false);
      }
    },
    [adminHeaders]
  );

  const loadRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const resp = await fetch('/api/admin/rooms', {
        credentials: 'include',
        headers: adminHeaders(),
      });
      if (resp.status === 401 || resp.status === 403) {
        setIsSessionVerified(false);
        setToken('');
        return;
      }
      const data = await resp.json();
      if (data?.success && Array.isArray(data.rooms)) {
        setRoomsList(data.rooms);
      }
    } catch {
      setFeedback({ type: 'err', text: 'تعذر تحميل قائمة الغرف.' });
    } finally {
      setLoadingRooms(false);
    }
  }, [adminHeaders]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsCheckingSession(true);
    Promise.all([
      fetch('/api/admin/auth/status', { credentials: 'include' }).then((r) => r.json()),
      fetch('/api/admin/auth/session', { credentials: 'include' }).then((r) => r.json()),
    ])
      .then(([statusData, sessionData]) => {
        if (cancelled) return;
        setAuthStatus(statusData);
        if (sessionData?.authenticated && sessionData?.isAdmin) {
          setIsSessionVerified(true);
          setAuthenticatedEmail(sessionData.email || '');
          onAuthChange?.(true, sessionData.email);
        } else {
          setIsSessionVerified(false);
          setAuthenticatedEmail('');
          setToken('');
          onAuthChange?.(false);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsCheckingSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, onAuthChange]);

  useEffect(() => {
    if (!isOpen || !isSessionVerified) return;
    fetch('/api/admin/config', {
      credentials: 'include',
      headers: adminHeaders(),
    })
      .then(async (r) => {
        if (r.status === 401 || r.status === 403) {
          setIsSessionVerified(false);
          setToken('');
          setAuthenticatedEmail('');
          onAuthChange?.(false);
          return;
        }
        const data = await r.json();
        if (data?.success && data.config) {
          setDraft(structuredClone(data.config));
          setHistory(data.history || []);
          setIsDirty(false);
        }
      })
      .catch(() => {});
  }, [isOpen, isSessionVerified, adminHeaders, onAuthChange]);

  useEffect(() => {
    if (!isOpen || !isSessionVerified) return;
    if (activeTab === 'players') {
      void loadPlayers(playerSearchQuery);
    } else if (activeTab === 'rooms') {
      void loadRooms();
    }
  }, [isOpen, isSessionVerified, activeTab, loadPlayers, loadRooms, playerSearchQuery]);

  if (!isOpen) return null;

  const updateDraft = (updater: (prev: AppDynamicConfig) => AppDynamicConfig) => {
    setDraft((prev) => updater(structuredClone(prev)));
    setIsDirty(true);
    setFeedback(null);
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setIsAuthenticating(true);
    try {
      const result = await adminGoogleSignIn();
      const resp = await fetch('/api/admin/auth/google', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken: result.idToken,
          accessToken: result.accessToken,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success || !data?.token) {
        await adminGoogleLogout();
        setAuthError(
          data?.error || 'هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.'
        );
        return;
      }
      setToken(data.token);
      setAuthenticatedEmail(data.email || '');
      setIsSessionVerified(true);
      onAuthChange?.(true, data.email);
    } catch (err: any) {
      await adminGoogleLogout();
      if (err?.code === 'auth/popup-closed-by-user') {
        setAuthError('تم إغلاق نافذة تسجيل الدخول بـ Google قبل إتمام التحقق.');
      } else {
        setAuthError('تعذر إتمام التحقق عبر Google. تأكد من السماح بالنوافذ المنبثقة والمحاولة مجدداً.');
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthenticating(true);
    try {
      const resp = await fetch('/api/admin/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.trim(),
          password: passwordInput,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success || !data?.token) {
        setAuthError(data?.error || 'تعذر تسجيل الدخول.');
        return;
      }
      setToken(data.token);
      setAuthenticatedEmail(data.email || emailInput.trim().toLowerCase());
      setIsSessionVerified(true);
      setPasswordInput('');
      onAuthChange?.(true, data.email);
    } catch {
      setAuthError('فشل الاتصال بالخادم أثناء التحقق.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLogoutAdmin = async () => {
    await adminGoogleLogout();
    await fetch('/api/admin/auth/logout', {
      method: 'POST',
      credentials: 'include',
    }).catch(() => {});
    setToken('');
    setAuthenticatedEmail('');
    setIsSessionVerified(false);
    setPasswordInput('');
    onAuthChange?.(false);
  };

  const handleUploadImage = async (
    file: File | undefined,
    category: 'dice' | 'pawn' | 'board' | 'theme',
    key: string,
    onSuccessUrl: (url: string) => void
  ) => {
    if (!file || !isSessionVerified) return;
    setUploadingKey(key);
    setFeedback(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      const resp = await fetch('/api/admin/upload', {
        method: 'POST',
        credentials: 'include',
        headers: adminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          category,
          dataUrlOrBase64: dataUrl,
          mimeType: file.type,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setFeedback({ type: 'err', text: data?.error || 'فشل رفع الصورة.' });
        return;
      }
      onSuccessUrl(data.url);
      setFeedback({ type: 'ok', text: `تم رفع الملف بنجاح (${Math.round(data.bytes / 1024)} KB).` });
    } catch {
      setFeedback({ type: 'err', text: 'حدث خطأ أثناء معالجة أو رفع الصورة.' });
    } finally {
      setUploadingKey(null);
    }
  };

  const handlePublish = async () => {
    if (!isSessionVerified) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const resp = await fetch('/api/admin/config', {
        method: 'PUT',
        credentials: 'include',
        headers: adminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          config: draft,
          note: saveNote.trim() || `تحديث لوحة الإدارة #${(draft.version || 1) + 1}`,
        }),
      });
      if (resp.status === 401 || resp.status === 403) {
        await handleLogoutAdmin();
        return;
      }
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setFeedback({ type: 'err', text: data?.error || 'فشل حفظ ونشر التغييرات.' });
        return;
      }
      setDraft(structuredClone(data.config));
      setHistory(data.history || []);
      setSaveNote('');
      setIsDirty(false);
      onConfigPublished(data.config);
      setFeedback({
        type: 'ok',
        text: `تم حفظ ونشر التغييرات فوراً (الإصدار #${data.config.version}) دون التأثير على المباريات الجارية.`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'تعذر الاتصال بالخادم لنشر الإعدادات.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRollback = async (version: number) => {
    if (!isSessionVerified) return;
    setIsSaving(true);
    setFeedback(null);
    try {
      const resp = await fetch('/api/admin/rollback', {
        method: 'POST',
        credentials: 'include',
        headers: adminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ version }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setFeedback({ type: 'err', text: data?.error || 'فشل استرجاع النسخة.' });
        return;
      }
      setDraft(structuredClone(data.config));
      setHistory(data.history || []);
      setIsDirty(false);
      onConfigPublished(data.config);
      setFeedback({ type: 'ok', text: `تمت استعادة إعدادات الإصدار #${version} وتطبيقها مباشرة.` });
    } catch {
      setFeedback({ type: 'err', text: 'حدث خطأ أثناء الاسترجاع.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePatchPlayer = async (
    playerId: string,
    payload: Record<string, unknown>,
    okMessage: string
  ) => {
    setFeedback(null);
    try {
      const resp = await fetch(`/api/admin/players/${encodeURIComponent(playerId)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: adminHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setFeedback({ type: 'err', text: data?.error || 'فشل تحديث بيانات اللاعب.' });
        return;
      }
      setFeedback({ type: 'ok', text: okMessage });
      await loadPlayers(playerSearchQuery);
    } catch {
      setFeedback({ type: 'err', text: 'تعذر الاتصال بالخادم.' });
    }
  };

  const handleGrantPlayerReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewardModalPlayer) return;
    setFeedback(null);
    try {
      const resp = await fetch(
        `/api/admin/players/${encodeURIComponent(rewardModalPlayer.id)}/reward`,
        {
          method: 'POST',
          credentials: 'include',
          headers: adminHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            coins: Number(rewardCoinsInput || 0),
            gems: Number(rewardGemsInput || 0),
            unlockSkinId: rewardSkinInput || undefined,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setFeedback({ type: 'err', text: data?.error || 'فشل إرسال المكافأة.' });
        return;
      }
      setFeedback({
        type: 'ok',
        text: `تم إرسال المكافأة للاعب ${rewardModalPlayer.name} بنجاح.`,
      });
      setRewardModalPlayer(null);
      await loadPlayers(playerSearchQuery);
    } catch {
      setFeedback({ type: 'err', text: 'تعذر الاتصال بالخادم لإرسال المكافأة.' });
    }
  };

  const handleCloseRoom = async (roomCode: string) => {
    setFeedback(null);
    try {
      const resp = await fetch(`/api/admin/rooms/${encodeURIComponent(roomCode)}/close`, {
        method: 'POST',
        credentials: 'include',
        headers: adminHeaders({ 'Content-Type': 'application/json' }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setFeedback({ type: 'err', text: data?.error || 'فشل إغلاق الغرفة.' });
        return;
      }
      const refundedCount = Array.isArray(data.refundedPlayers) ? data.refundedPlayers.length : 0;
      setFeedback({
        type: 'ok',
        text: `تم إغلاق الغرفة ${roomCode}${
          refundedCount > 0 ? ` وإرجاع الرهان لـ ${refundedCount} لاعب.` : '.'
        }`,
      });
      await loadRooms();
    } catch {
      setFeedback({ type: 'err', text: 'تعذر الاتصال بالخادم لإغلاق الغرفة.' });
    }
  };

  // Auth Gate View — Never exposes expected ADMIN_EMAIL or auto-grants first visitor
  if (!isSessionVerified) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/92 backdrop-blur-md">
        <div
          dir="rtl"
          className="w-full max-w-md bg-[#0F172A] border border-slate-700 rounded-2xl shadow-2xl p-6 flex flex-col gap-5 text-slate-100"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">لوحة الإدارة — PARCHISI CHAMALI</h2>
                <p className="text-xs text-slate-400">
                  وصول محصور لحساب المسؤول المضبوط في ADMIN_EMAIL فقط
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isCheckingSession ? (
            <div className="py-6 text-center text-xs text-slate-400">
              جاري التحقق من جلسة الإدارة...
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {authStatus && !authStatus.configured && (
                <div className="px-3.5 py-3 rounded-xl bg-amber-950/70 border border-amber-500/50 text-amber-200 text-xs leading-relaxed">
                  <div className="font-bold mb-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>لم يتم ضبط متغير ADMIN_EMAIL على الخادم</span>
                  </div>
                  <p className="text-amber-100/90">
                    لا يتم منح صلاحية الإدارة لأي حساب تلقائياً. يرجى ضبط متغير البيئة{' '}
                    <code className="font-mono bg-black/40 px-1 py-0.5 rounded">ADMIN_EMAIL</code>{' '}
                    في إعدادات Secrets / الخادم بالبريد الإلكتروني الخاص بك ثم إعادة المحاولة.
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={isAuthenticating || (authStatus !== null && !authStatus.configured)}
                onClick={handleGoogleLogin}
                className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm flex items-center justify-center gap-3 shadow transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg
                  className="w-5 h-5 shrink-0"
                  viewBox="0 0 48 48"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>{isAuthenticating ? 'جاري التحقق من الحساب...' : 'تسجيل الدخول بحساب Google'}</span>
              </button>

              {authStatus?.passwordLoginEnabled && (
                <form
                  onSubmit={handlePasswordSubmit}
                  className="pt-3 border-t border-slate-800 flex flex-col gap-3"
                >
                  <div className="text-[11px] text-slate-400">أو الدخول برمز الوصول الاحتياطي (ADMIN_PASSWORD):</div>
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="admin@gmail.com"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 focus:border-amber-500 focus:outline-none text-xs text-white font-mono"
                  />
                  <div className="relative">
                    <input
                      type="password"
                      dir="ltr"
                      required
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 focus:border-amber-500 focus:outline-none text-xs text-white font-mono"
                    />
                    <Lock className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5 pointer-events-none" />
                  </div>
                  <button
                    type="submit"
                    disabled={isAuthenticating}
                    className="w-full py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    تسجيل الدخول برمز الوصول
                  </button>
                </form>
              )}

              {authError && (
                <div className="px-3 py-2.5 rounded-xl bg-rose-950/70 border border-rose-500/60 text-rose-200 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const adsPublisherValid = /^ca-pub-\d{10,20}$/.test(draft.ads.adsensePublisherId.trim());
  const previewBoardDesign =
    draft.boardDesigns.find((b) => b.id === previewBoardId) || draft.boardDesigns[0];
  const previewBoardUrl = resolveAssetUrl(
    previewBoardDesign?.boardImageUrl &&
      !(
        previewBoardDesign.id === 'tangier_classic_board' &&
        (previewBoardDesign.boardImageUrl.endsWith('assets/aistudio/moroccan_board.png') ||
          previewBoardDesign.boardImageUrl.endsWith('assets/aistudio/862466679_1430005298608667_1940363463135543086_n_981d44ee.webp'))
      )
      ? previewBoardDesign.boardImageUrl
      : './assets/aistudio/982616266_1794651549397763_437f608e.jpeg'
  );

  const navTabs: Array<{ id: AdminTabId; label: string; icon: React.ReactNode }> = [
    { id: 'players', label: 'اللاعبون والعملات', icon: <Users className="w-4 h-4" /> },
    { id: 'rooms', label: 'الغرف والطاولات', icon: <DoorOpen className="w-4 h-4" /> },
    { id: 'economy', label: 'إعدادات اللعبة والمكافآت', icon: <Coins className="w-4 h-4" /> },
    { id: 'dice', label: 'تصاميم النرد', icon: <Dices className="w-4 h-4" /> },
    { id: 'pawns', label: 'تصاميم البيادق', icon: <Crown className="w-4 h-4" /> },
    { id: 'boards', label: 'تصاميم الرقعة والمحاذاة', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'appearance', label: 'مظهر اللعبة والخلفيات', icon: <Palette className="w-4 h-4" /> },
    { id: 'ads', label: 'إعلانات Google Ads', icon: <Megaphone className="w-4 h-4" /> },
    { id: 'invitations', label: 'الدعوات وأطوار اللعب', icon: <Eye className="w-4 h-4" /> },
    { id: 'history', label: 'سجل النسخ والاسترجاع', icon: <History className="w-4 h-4" /> },
  ];

  const effectiveEconomy = draft.economy || DEFAULT_ECONOMY_REWARDS;
  const effectiveGameSettings = draft.gameSettings || DEFAULT_GAME_SETTINGS;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div
        dir="rtl"
        className="w-full max-w-6xl h-[92vh] bg-[#0F172A] border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100"
      >
        {/* Top Workspace Header */}
        <header className="px-4 sm:px-6 py-3.5 bg-[#1E293B] border-b border-slate-700 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <span>لوحة تحكم الإدارة</span>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  v{draft.version}
                </span>
              </h1>
              <p className="text-[11px] text-slate-400">
                متصل بالحساب المصرح له:{' '}
                <span dir="ltr" className="font-mono text-amber-300">
                  {authenticatedEmail}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={saveNote}
              onChange={(e) => setSaveNote(e.target.value)}
              placeholder="ملاحظة التحديث (اختياري)..."
              className="hidden md:block px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:border-amber-500 focus:outline-none w-52"
            />
            <button
              type="button"
              disabled={isSaving || !isDirty}
              onClick={handlePublish}
              className={`px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
                isDirty
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'جاري النشر...' : isDirty ? 'حفظ ونشر التعديلات' : 'محدّث'}</span>
            </button>
            <button
              type="button"
              onClick={handleLogoutAdmin}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer"
              title="تسجيل خروج المالك"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer"
              title="إغلاق اللوحة"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {feedback && (
          <div
            role="alert"
            className={`mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border shrink-0 ${
              feedback.type === 'ok'
                ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-200'
                : 'bg-rose-950/70 border-rose-500/60 text-rose-200'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Body Sidebar + Main Canvas */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Sidebar Navigation */}
          <aside className="w-full md:w-60 bg-[#131C31] border-b md:border-b-0 md:border-l border-slate-800 p-2.5 flex md:flex-col gap-1.5 overflow-x-auto shrink-0">
            {navTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </aside>

          {/* Main Tab Content */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* TAB 1: DICE SKINS */}
            {activeTab === 'dice' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-white">إدارة تصاميم النرد</h2>
                    <p className="text-xs text-slate-400">
                      أضف تصاميم جديدة، ارفع خامات صور مخصصة، وحدد الأسعار والتوفر (دائم / مؤقت لرمية)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((prev) => {
                        const newSkin: DiceSkinConfig = {
                          id: `custom_dice_${Date.now().toString(36)}`,
                          nameDarija: 'نرد ملكي جديد',
                          nameMSA: 'نرد ملكي مخصص',
                          descriptionDarija: 'تصميم جديد من لوحة المالك',
                          enabled: true,
                          isDefault: false,
                          availability: 'both',
                          unlockCostCoins: 1000,
                          unlockCostGems: 30,
                          allowRewardedTempUnlock: true,
                          faceGradient: 'linear-gradient(135deg, #064E3B 0%, #022C22 100%)',
                          borderColor: '#F59E0B',
                          innerTrimColor: '#FDE68A',
                          pipGradient: 'linear-gradient(45deg, #F59E0B 0%, #FEF08A 100%)',
                          pipBorderColor: '#78350F',
                          rivetColor: '#FDE68A',
                          badgeGlowHex: '#10B981',
                          customTextureUrl: null,
                        };
                        prev.diceSkins.push(newSkin);
                        return prev;
                      })
                    }
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة تصميم نرد</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {draft.diceSkins.map((skin, idx) => (
                    <div
                      key={skin.id}
                      className="p-4 rounded-xl bg-[#1E293B] border border-slate-700 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-16 h-16 rounded-xl bg-slate-950 border border-slate-700 flex items-center justify-center shrink-0">
                            <RealisticDice3D
                              value={6}
                              isRolling={false}
                              isMyTurn={false}
                              disabled
                              onRoll={() => {}}
                              size="compact"
                              skin={skin}
                            />
                          </div>
                          <div>
                            <input
                              type="text"
                              value={skin.nameDarija}
                              onChange={(e) =>
                                updateDraft((prev) => {
                                  prev.diceSkins[idx].nameDarija = e.target.value;
                                  prev.diceSkins[idx].nameMSA = e.target.value;
                                  return prev;
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-sm font-bold text-white w-48"
                            />
                            <div className="text-[11px] font-mono text-slate-400 mt-1">
                              {skin.id}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-1 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={skin.enabled}
                              onChange={(e) =>
                                updateDraft((prev) => {
                                  prev.diceSkins[idx].enabled = e.target.checked;
                                  return prev;
                                })
                              }
                            />
                            <span>مفعل</span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((prev) => {
                                prev.diceSkins = prev.diceSkins.map((s, sIdx) => ({
                                  ...s,
                                  isDefault: sIdx === idx,
                                }));
                                return prev;
                              })
                            }
                            className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                              skin.isDefault
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {skin.isDefault ? 'الافتراضي ✓' : 'تعيين كافتراضي'}
                          </button>
                          {draft.diceSkins.length > 1 && !skin.isDefault && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft((prev) => {
                                  prev.diceSkins.splice(idx, 1);
                                  return prev;
                                })
                              }
                              className="p-1.5 rounded bg-rose-950/60 hover:bg-rose-900 text-rose-300 cursor-pointer"
                              title="حذف التصميم"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">نظام التوفر</label>
                          <select
                            value={skin.availability}
                            onChange={(e) =>
                              updateDraft((prev) => {
                                prev.diceSkins[idx].availability = e.target
                                  .value as DiceSkinAvailability;
                                return prev;
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                          >
                            <option value="free">مجاني للجميع</option>
                            <option value="unlock_permanent">شراء دائم</option>
                            <option value="temporary_one_roll">رمية واحدة فقط</option>
                            <option value="both">دائم + رمية مؤقتة</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">السعر (قطع)</label>
                          <input
                            type="number"
                            min={0}
                            value={skin.unlockCostCoins}
                            onChange={(e) =>
                              updateDraft((prev) => {
                                prev.diceSkins[idx].unlockCostCoins = Number(e.target.value || 0);
                                return prev;
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">السعر (جواهر)</label>
                          <input
                            type="number"
                            min={0}
                            value={skin.unlockCostGems}
                            onChange={(e) =>
                              updateDraft((prev) => {
                                prev.diceSkins[idx].unlockCostGems = Number(e.target.value || 0);
                                return prev;
                              })
                            }
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">لون الإطار</label>
                          <input
                            type="color"
                            value={skin.borderColor}
                            onChange={(e) =>
                              updateDraft((prev) => {
                                prev.diceSkins[idx].borderColor = e.target.value;
                                return prev;
                              })
                            }
                            className="w-full h-8 rounded bg-slate-900 border border-slate-700 cursor-pointer"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-slate-400 block mb-1">صورة خامة مخصصة</label>
                          <label className="w-full h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center gap-1.5 cursor-pointer text-[11px] font-bold">
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {uploadingKey === `dice:${skin.id}`
                                ? 'جاري الرفع...'
                                : skin.customTextureUrl
                                ? 'تغيير الصورة'
                                : 'رفع PNG/JPG'}
                            </span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                void handleUploadImage(file, 'dice', `dice:${skin.id}`, (url) =>
                                  updateDraft((prev) => {
                                    prev.diceSkins[idx].customTextureUrl = url;
                                    return prev;
                                  })
                                );
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 2: PAWN DESIGNS */}
            {activeTab === 'pawns' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-white">تصاميم وأشكال البيادق</h2>
                    <p className="text-xs text-slate-400">
                      ارفع صور بيادق مخصصة لكل لون (الأصفر، الأزرق، الأحمر، الأخضر) وعاينها مباشرة
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((prev) => {
                        const setItem: PawnSkinSetConfig = {
                          id: `custom_pawns_${Date.now().toString(36)}`,
                          nameDarija: 'طقم بيادق مخصص جديد',
                          nameMSA: 'طقم بيادق مخصص',
                          enabled: true,
                          isDefault: false,
                          pawnImages: { ...PAWN_ASSETS },
                        };
                        prev.pawnSkins.push(setItem);
                        return prev;
                      })
                    }
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة طقم بيادق</span>
                  </button>
                </div>

                {draft.pawnSkins.map((pawnSet, pIdx) => (
                  <div
                    key={pawnSet.id}
                    className="p-4 rounded-xl bg-[#1E293B] border border-slate-700 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        value={pawnSet.nameDarija}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.pawnSkins[pIdx].nameDarija = e.target.value;
                            prev.pawnSkins[pIdx].nameMSA = e.target.value;
                            return prev;
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm font-bold text-white"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => {
                              prev.pawnSkins = prev.pawnSkins.map((ps, sIdx) => ({
                                ...ps,
                                isDefault: sIdx === pIdx,
                                enabled: sIdx === pIdx ? true : ps.enabled,
                              }));
                              return prev;
                            })
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            pawnSet.isDefault
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          {pawnSet.isDefault ? 'مفعّل على الرقعة ✓' : 'تفعيل هذا الطقم'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(['yellow', 'blue', 'red', 'green'] as PlayerColor[]).map((col) => (
                        <div
                          key={col}
                          className="p-3 rounded-xl bg-slate-900/90 border border-slate-700 flex flex-col items-center gap-2"
                        >
                          <img
                            src={pawnSet.pawnImages[col]}
                            alt={col}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 object-contain"
                          />
                          <span className="text-xs font-bold uppercase text-slate-300">{col}</span>
                          <label className="w-full py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-center text-[11px] font-semibold cursor-pointer border border-slate-600">
                            {uploadingKey === `pawn:${pawnSet.id}:${col}`
                              ? 'جاري الرفع...'
                              : 'تغيير الصورة'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                void handleUploadImage(
                                  file,
                                  'pawn',
                                  `pawn:${pawnSet.id}:${col}`,
                                  (url) =>
                                    updateDraft((prev) => {
                                      prev.pawnSkins[pIdx].pawnImages[col] = url;
                                      return prev;
                                    })
                                );
                              }}
                            />
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TAB 3: BOARD DESIGNS + 1000x1000 ALIGNMENT PREVIEW */}
            {activeTab === 'boards' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-white">تصاميم الرقعة (Boards)</h2>
                      <p className="text-xs text-slate-400">
                        ارفع خلفية رقعة جديدة وتحقق من مطابقة إحداثيات الـ 68 خانة قبل النشر
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => {
                          const newBoard: BoardDesignConfig = {
                            id: `board_${Date.now().toString(36)}`,
                            nameDarija: 'رقعة جديدة مخصصة',
                            nameMSA: 'رقعة بارشيسي مخصصة',
                            enabled: true,
                            isDefault: false,
                            boardImageUrl:
                              './assets/aistudio/982616266_1794651549397763_437f608e.jpeg',
                            frameAccentColor: '#D4AF37',
                          };
                          prev.boardDesigns.push(newBoard);
                          setPreviewBoardId(newBoard.id);
                          return prev;
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة رقعة</span>
                    </button>
                  </div>

                  {draft.boardDesigns.map((b, bIdx) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-xl bg-[#1E293B] border border-slate-700 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={b.nameDarija}
                          onChange={(e) =>
                            updateDraft((prev) => {
                              prev.boardDesigns[bIdx].nameDarija = e.target.value;
                              prev.boardDesigns[bIdx].nameMSA = e.target.value;
                              return prev;
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm font-bold text-white flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => setPreviewBoardId(b.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-300 cursor-pointer"
                        >
                          معاينة الشبكة
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => {
                              prev.boardDesigns = prev.boardDesigns.map((item, i) => ({
                                ...item,
                                isDefault: i === bIdx,
                              }));
                              return prev;
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            b.isDefault
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {b.isDefault ? 'مفعلة ✓' : 'تفعيل'}
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {uploadingKey === `board:${b.id}` ? 'جاري الرفع...' : 'رفع صورة الرقعة'}
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              void handleUploadImage(file, 'board', `board:${b.id}`, (url) =>
                                updateDraft((prev) => {
                                  prev.boardDesigns[bIdx].boardImageUrl = url;
                                  setPreviewBoardId(b.id);
                                  return prev;
                                })
                              );
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live 1000x1000 Square Alignment Inspector */}
                <div className="p-4 rounded-xl bg-[#1E293B] border border-slate-700 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-300">
                      معاينة تطابق الخانات (1000×1000 Track Grid Preview)
                    </span>
                    <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showGridOverlay}
                        onChange={(e) => setShowGridOverlay(e.target.checked)}
                      />
                      <span>إظهار شبكة التحقق</span>
                    </label>
                  </div>
                  <div className="relative w-full max-w-[380px] aspect-square mx-auto rounded-xl overflow-hidden border border-slate-600 bg-slate-950">
                    <img
                      src={previewBoardUrl}
                      alt="Board preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-fill"
                    />
                    {showGridOverlay && (
                      <svg viewBox="0 0 1000 1000" className="absolute inset-0 w-full h-full pointer-events-none">
                        {Array.from({ length: 68 }, (_, i) => i + 1).map((cell) => {
                          const g = getTrackSquareGeometry(cell);
                          const isSafe = SAFE_SQUARES.includes(cell);
                          return (
                            <g key={cell}>
                              <rect
                                x={g.x}
                                y={g.y}
                                width={g.w}
                                height={g.h}
                                fill={isSafe ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 158, 11, 0.14)'}
                                stroke={isSafe ? '#10B981' : '#F59E0B'}
                                strokeWidth={1.5}
                              />
                              <text
                                x={g.cx}
                                y={g.cy + 4}
                                textAnchor="middle"
                                fontSize={12}
                                fontWeight="bold"
                                fill="#FFFFFF"
                              >
                                {cell}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: GAME APPEARANCE */}
            {activeTab === 'appearance' && (
              <div className="p-5 rounded-xl bg-[#1E293B] border border-slate-700 space-y-4">
                <h2 className="text-base font-bold text-white">تخصيص المظهر والخلفيات</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">اسم الثيم الحالي</label>
                    <input
                      type="text"
                      value={draft.appearance.name}
                      onChange={(e) =>
                        updateDraft((prev) => {
                          prev.appearance.name = e.target.value;
                          return prev;
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">عنوان التاج العلوي</label>
                    <input
                      type="text"
                      value={draft.appearance.headerBadgeTitle}
                      onChange={(e) =>
                        updateDraft((prev) => {
                          prev.appearance.headerBadgeTitle = e.target.value;
                          return prev;
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">اللون الذهبي / الأساسي</label>
                    <input
                      type="color"
                      value={draft.appearance.primaryAccentHex}
                      onChange={(e) =>
                        updateDraft((prev) => {
                          prev.appearance.primaryAccentHex = e.target.value;
                          return prev;
                        })
                      }
                      className="w-full h-10 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">لون الخلفية الثانوي</label>
                    <input
                      type="color"
                      value={draft.appearance.secondaryBgHex}
                      onChange={(e) =>
                        updateDraft((prev) => {
                          prev.appearance.secondaryBgHex = e.target.value;
                          return prev;
                        })
                      }
                      className="w-full h-10 rounded-lg bg-slate-900 border border-slate-700 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">خلفية الشاشة الرئيسية</label>
                    <label className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 inline-flex items-center gap-2 cursor-pointer font-bold">
                      <Upload className="w-4 h-4" />
                      <span>رفع خلفية جديدة للرئيسية</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          void handleUploadImage(file, 'theme', 'theme:home', (url) =>
                            updateDraft((prev) => {
                              prev.appearance.homeBackgroundImage = url;
                              return prev;
                            })
                          );
                        }}
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">خلفية طاولة اللعب</label>
                    <label className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 inline-flex items-center gap-2 cursor-pointer font-bold">
                      <Upload className="w-4 h-4" />
                      <span>رفع خلفية جديدة لطاولة اللعب</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          void handleUploadImage(file, 'theme', 'theme:game', (url) =>
                            updateDraft((prev) => {
                              prev.appearance.gameBackgroundImage = url;
                              return prev;
                            })
                          );
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: GOOGLE ADS SETTINGS */}
            {activeTab === 'ads' && (
              <div className="p-5 rounded-xl bg-[#1E293B] border border-slate-700 space-y-5">
                <div className="flex items-start justify-between gap-4 border-b border-slate-700 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-white">إعدادات Google Advertising (AdSense H5)</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      معطل افتراضياً للأمان. لا يتم تحميل أي سكريبت إعلاني إلا عند التفعيل وإدخال معرف ناشر صحيح (ca-pub-...)
                    </p>
                  </div>
                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 cursor-pointer text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={draft.ads.enabled}
                      onChange={(e) =>
                        updateDraft((prev) => {
                          prev.ads.enabled = e.target.checked;
                          return prev;
                        })
                      }
                    />
                    <span>تفعيل نظام الإعلانات</span>
                  </label>
                </div>

                {draft.ads.enabled && !adsPublisherValid && (
                  <div className="p-3 rounded-xl bg-amber-950/70 border border-amber-500/60 text-amber-200 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      تنبيه أمان: لن يشتغل نظام الإعلانات فعلياً إلا بعد إدخال معرف ناشر AdSense صالح بصيغة{' '}
                      <code className="font-mono">ca-pub-XXXXXXXXXXXXXXXX</code>.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">
                      معرف الناشر AdSense Publisher ID
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.ads.adsensePublisherId}
                      onChange={(e) =>
                        updateDraft((prev) => {
                          prev.ads.adsensePublisherId = e.target.value;
                          return prev;
                        })
                      }
                      placeholder="ca-pub-1234567890123456"
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">
                      معرف القناة Ad Channel ID (اختياري)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={draft.ads.adChannelId}
                      onChange={(e) =>
                        updateDraft((prev) => {
                          prev.ads.adChannelId = e.target.value;
                          return prev;
                        })
                      }
                      placeholder="1234567890"
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">موضع عرض الإعلانات</label>
                    <select
                      value={draft.ads.allowedPlacement}
                      onChange={(e) =>
                        updateDraft((prev) => {
                          prev.ads.allowedPlacement = e.target.value as AdPlacementMode;
                          return prev;
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                    >
                      <option value="lobby_only">في اللوبي فقط (قبل اللعب)</option>
                      <option value="between_matches">في اللوبي وبين المباريات</option>
                      <option value="post_match">بعد انتهاء المباراة فقط</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">
                      فترة الانتظار بين الإعلانات (بالثواني)
                    </label>
                    <input
                      type="number"
                      min={30}
                      max={3600}
                      value={draft.ads.cooldownSeconds}
                      onChange={(e) =>
                        updateDraft((prev) => {
                          prev.ads.cooldownSeconds = Number(e.target.value || 180);
                          return prev;
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1.5">الحد اليومي لكل لاعب</label>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={draft.ads.dailyCapPerPlayer}
                      onChange={(e) =>
                        updateDraft((prev) => {
                          prev.ads.dailyCapPerPlayer = Number(e.target.value || 5);
                          return prev;
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
                    />
                  </div>
                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-200">
                      <input
                        type="checkbox"
                        checked={draft.ads.rewardedAdsEnabled}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.ads.rewardedAdsEnabled = e.target.checked;
                            return prev;
                          })
                        }
                      />
                      <span>تفعيل إعلانات المكافآت (فتح نرد مؤقت بعد التحقق)</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: INVITATIONS & MODES */}
            {activeTab === 'invitations' && (
              <div className="p-5 rounded-xl bg-[#1E293B] border border-slate-700 space-y-5 text-xs">
                <h2 className="text-base font-bold text-white">إعدادات الدعوات وأطوار اللعب</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      key: 'allowMidMatchJoinIfSeatAvailable' as const,
                      label: 'السماح بانضمام صديق أثناء اللعب إذا توفر مقعد شاغر / روبوت',
                    },
                    {
                      key: 'allowSpectatorWhenFull' as const,
                      label: 'السماح بالانضمام كمشاهد عند امتلاء الطاولة',
                    },
                    {
                      key: 'allowNextMatchQueue' as const,
                      label: 'السماح بالانتظار في الطابور للمباراة القادمة',
                    },
                    {
                      key: 'shareableDuringActiveMatch' as const,
                      label: 'إظهار كود الدعوة وأزرار المشاركة داخل الإعدادات أثناء اللعب',
                    },
                  ].map((opt) => (
                    <label
                      key={opt.key}
                      className="p-3 rounded-xl bg-slate-900 border border-slate-700 flex items-center gap-2.5 cursor-pointer font-semibold"
                    >
                      <input
                        type="checkbox"
                        checked={draft.invitations[opt.key]}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.invitations[opt.key] = e.target.checked;
                            return prev;
                          })
                        }
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-200 mb-2">أطوار اللعب المفعلة</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        { id: '1v1_classic', label: '1v1 (8 بيادق)' },
                        { id: '2v2_team', label: '2v2 (فرق)' },
                        { id: '3p_guard', label: '3P + العساس' },
                        { id: '4p_ffa', label: '4P طنجة الأصيل' },
                      ] as Array<{ id: GameModeType; label: string }>
                    ).map((m) => (
                      <label
                        key={m.id}
                        className="p-3 rounded-xl bg-slate-900 border border-slate-700 flex items-center gap-2 cursor-pointer font-bold"
                      >
                        <input
                          type="checkbox"
                          checked={draft.invitations.enabledModes[m.id]}
                          onChange={(e) =>
                            updateDraft((prev) => {
                              prev.invitations.enabledModes[m.id] = e.target.checked;
                              return prev;
                            })
                          }
                        />
                        <span>{m.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: PLAYERS, COINS, REWARDS & SKINS */}
            {activeTab === 'players' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white">إدارة اللاعبين والعملات والمكافآت</h2>
                    <p className="text-xs text-slate-400">
                      تعديل القطع الذهبية والجواهر، إرسال مكافآت، فتح تصاميم النرد، أو تقييد الحسابات المخالفة
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <input
                        type="text"
                        value={playerSearchQuery}
                        onChange={(e) => setPlayerSearchQuery(e.target.value)}
                        placeholder="بحث بالاسم أو المعرف..."
                        className="pl-3 pr-8 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:border-amber-500 focus:outline-none w-52"
                      />
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2 pointer-events-none" />
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadPlayers(playerSearchQuery)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 border border-slate-600 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingPlayers ? 'animate-spin' : ''}`} />
                      <span>تحديث</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {playersList.length === 0 ? (
                    <div className="p-6 rounded-xl bg-[#1E293B] border border-slate-700 text-center text-xs text-slate-400">
                      {loadingPlayers ? 'جاري تحميل قائمة اللاعبين...' : 'لا يوجد لاعبون مطابقون لنتائج البحث.'}
                    </div>
                  ) : (
                    playersList.map((p) => (
                      <div
                        key={p.id}
                        className="p-4 rounded-xl bg-[#1E293B] border border-slate-700 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-slate-900 border border-slate-600 flex items-center justify-center text-lg overflow-hidden shrink-0">
                              {p.avatar?.startsWith('http') || p.avatar?.startsWith('/') ? (
                                <img
                                  src={p.avatar}
                                  alt={p.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span>{p.avatar || '👑'}</span>
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-white">{p.name}</span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    p.onlineStatus === 'offline'
                                      ? 'bg-slate-800 text-slate-400'
                                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  }`}
                                >
                                  {p.onlineStatus === 'offline'
                                    ? 'غير متصل'
                                    : p.currentRoomCode
                                    ? `في غرفة ${p.currentRoomCode}`
                                    : 'متصل'}
                                </span>
                                {p.isBanned && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                    موقوف
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                                {p.id} • Lv.{p.level} ({p.xp} XP)
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setRewardModalPlayer(p);
                                setRewardCoinsInput(500);
                                setRewardGemsInput(0);
                                setRewardSkinInput('');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <Gift className="w-3.5 h-3.5" />
                              <span>منح مكافأة</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handlePatchPlayer(
                                  p.id,
                                  { isBanned: !p.isBanned },
                                  p.isBanned ? `تم رفع الحظر عن ${p.name}.` : `تم حظر اللاعب ${p.name}.`
                                )
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                                p.isBanned
                                  ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/60'
                                  : 'bg-rose-950/60 border-rose-500/50 text-rose-300 hover:bg-rose-900/60'
                              }`}
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{p.isBanned ? 'إلغاء التقييد' : 'تقييد الحساب'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-700/70">
                          <div className="flex items-center gap-2">
                            <span className="text-amber-300 font-bold whitespace-nowrap">القطع الذهبية:</span>
                            <input
                              type="number"
                              min={0}
                              value={editingCoinsByPlayer[p.id] ?? String(p.coins)}
                              onChange={(e) =>
                                setEditingCoinsByPlayer((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              className="w-28 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                void handlePatchPlayer(
                                  p.id,
                                  { coins: Number(editingCoinsByPlayer[p.id] ?? p.coins) },
                                  `تم تحديث رصيد القطع للاعب ${p.name}.`
                                )
                              }
                              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold cursor-pointer"
                            >
                              حفظ
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-sky-300 font-bold whitespace-nowrap">الجواهر:</span>
                            <input
                              type="number"
                              min={0}
                              value={editingGemsByPlayer[p.id] ?? String(p.gems)}
                              onChange={(e) =>
                                setEditingGemsByPlayer((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              className="w-28 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                void handlePatchPlayer(
                                  p.id,
                                  { gems: Number(editingGemsByPlayer[p.id] ?? p.gems) },
                                  `تم تحديث جواهر اللاعب ${p.name}.`
                                )
                              }
                              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold cursor-pointer"
                            >
                              حفظ
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-slate-400">النرد المملوك:</span>
                            {draft.diceSkins.map((sk) => {
                              const owned = p.unlockedDiceSkins.includes(sk.id);
                              return (
                                <button
                                  key={sk.id}
                                  type="button"
                                  disabled={sk.isDefault}
                                  onClick={() => {
                                    const nextSkins = owned
                                      ? p.unlockedDiceSkins.filter((id) => id !== sk.id)
                                      : [...p.unlockedDiceSkins, sk.id];
                                    void handlePatchPlayer(
                                      p.id,
                                      { unlockedDiceSkins: nextSkins },
                                      `تم تحديث تصاميم النرد للاعب ${p.name}.`
                                    );
                                  }}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer disabled:opacity-60 ${
                                    owned
                                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200'
                                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                                  }`}
                                >
                                  {sk.nameDarija}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB: ROOMS MANAGEMENT */}
            {activeTab === 'rooms' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white">إدارة الغرف والطاولات النشطة</h2>
                    <p className="text-xs text-slate-400">
                      مراقبة الغرف الحالية وإغلاق أي غرفة بأمان مع إرجاع الرهانات غير المحسومة للاعبين
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadRooms()}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center gap-1.5 border border-slate-600 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                    <span>تحديث</span>
                  </button>
                </div>

                {roomsList.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#1E293B] border border-slate-700 text-center text-xs text-slate-400">
                    {loadingRooms ? 'جاري تحميل الغرف...' : 'لا توجد غرف مفتوحة حالياً.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {roomsList.map((room) => (
                      <div
                        key={room.roomCode}
                        className="p-4 rounded-xl bg-[#1E293B] border border-slate-700 space-y-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-black text-amber-300">
                              #{room.roomCode}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                room.status === 'PLAYING'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : room.status === 'WAITING'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {room.status}
                            </span>
                            <span className="text-slate-400">
                              {room.gameModeType} • {room.tableTier}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCloseRoom(room.roomCode)}
                            className="px-3 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-500/50 font-bold cursor-pointer"
                          >
                            إغلاق الغرفة بأمان
                          </button>
                        </div>

                        <div className="flex items-center gap-4 text-[11px] text-slate-300 tabular-nums">
                          <span>الرهان: {room.stakeAmount.toLocaleString()}</span>
                          <span>إجمالي الرهان: {room.stakePot.toLocaleString()}</span>
                          <span>المشاهدون: {room.spectatorsCount}</span>
                          {room.winnerName && <span className="text-emerald-300">الفائز: {room.winnerName}</span>}
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-700/70">
                          {room.players.map((pl) => (
                            <span
                              key={pl.playerId}
                              className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] flex items-center gap-1"
                            >
                              <span>{pl.name}</span>
                              {pl.isBot && <span className="text-slate-400">(آلي)</span>}
                              {pl.stakePaid && <span className="text-amber-400">🪙</span>}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: GAME SETTINGS, VIRTUAL COINS & REWARDS */}
            {activeTab === 'economy' && (
              <div className="space-y-5 text-xs">
                <div className="p-5 rounded-xl bg-[#1E293B] border border-slate-700 space-y-4">
                  <h2 className="text-base font-bold text-white">إعدادات العملات والمكافآت الافتراضية</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1.5">
                        رصيد الترحيب للاعب الجديد (قطع ذهبية)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={effectiveEconomy.welcomeCoins}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.economy = {
                              ...(prev.economy || DEFAULT_ECONOMY_REWARDS),
                              welcomeCoins: Number(e.target.value || 0),
                            };
                            return prev;
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1.5">
                        مكافأة الفوز الإضافية (قطع ذهبية)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={effectiveEconomy.matchWinBonusCoins}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.economy = {
                              ...(prev.economy || DEFAULT_ECONOMY_REWARDS),
                              matchWinBonusCoins: Number(e.target.value || 0),
                            };
                            return prev;
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1.5">
                        نقاط الخبرة عند الفوز (XP)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={effectiveEconomy.matchWinXp}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.economy = {
                              ...(prev.economy || DEFAULT_ECONOMY_REWARDS),
                              matchWinXp: Number(e.target.value || 0),
                            };
                            return prev;
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-700 space-y-2">
                    <h3 className="text-sm font-bold text-amber-300">رهانات وجوائز الطاولات (Table Stakes)</h3>
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                      {(['beginner', 'bronze', 'silver', 'gold', 'diamond'] as const).map((tierKey) => {
                        const tierVal = effectiveEconomy.tierOverrides[tierKey];
                        return (
                          <div
                            key={tierKey}
                            className="p-3 rounded-xl bg-slate-900 border border-slate-700 space-y-2"
                          >
                            <div className="font-bold uppercase text-amber-300">{tierKey}</div>
                            <div>
                              <label className="text-[10px] text-slate-400 block">رهان الدخول</label>
                              <input
                                type="number"
                                min={0}
                                value={tierVal.entryCoins}
                                onChange={(e) =>
                                  updateDraft((prev) => {
                                    const baseEco = prev.economy || structuredClone(DEFAULT_ECONOMY_REWARDS);
                                    baseEco.tierOverrides[tierKey].entryCoins = Number(e.target.value || 0);
                                    prev.economy = baseEco;
                                    return prev;
                                  })
                                }
                                className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-400 block">جائزة الفوز</label>
                              <input
                                type="number"
                                min={0}
                                value={tierVal.winPrizeCoins}
                                onChange={(e) =>
                                  updateDraft((prev) => {
                                    const baseEco = prev.economy || structuredClone(DEFAULT_ECONOMY_REWARDS);
                                    baseEco.tierOverrides[tierKey].winPrizeCoins = Number(e.target.value || 0);
                                    prev.economy = baseEco;
                                    return prev;
                                  })
                                }
                                className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white tabular-nums"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-[#1E293B] border border-slate-700 space-y-4">
                  <h2 className="text-base font-bold text-white">إعدادات قواعد اللعب الافتراضية</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1.5">مدة الدور الافتراضية</label>
                      <select
                        value={effectiveGameSettings.defaultTurnDurationSeconds}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.gameSettings = {
                              ...(prev.gameSettings || DEFAULT_GAME_SETTINGS),
                              defaultTurnDurationSeconds: Number(e.target.value) === 15 ? 15 : 30,
                            };
                            return prev;
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
                      >
                        <option value={30}>30 ثانية (كلاسيكي)</option>
                        <option value={15}>15 ثانية (سريع)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1.5">مكافأة الأكل (خطوات)</label>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={effectiveGameSettings.captureBonusSteps}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.gameSettings = {
                              ...(prev.gameSettings || DEFAULT_GAME_SETTINGS),
                              captureBonusSteps: Number(e.target.value || 20),
                            };
                            return prev;
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1.5">مكافأة الوصول للنهاية</label>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={effectiveGameSettings.goalBonusSteps}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.gameSettings = {
                              ...(prev.gameSettings || DEFAULT_GAME_SETTINGS),
                              goalBonusSteps: Number(e.target.value || 10),
                            };
                            return prev;
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="p-3 rounded-xl bg-slate-900 border border-slate-700 flex items-center gap-2 cursor-pointer font-semibold">
                      <input
                        type="checkbox"
                        checked={effectiveGameSettings.threeSixesPenalty}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.gameSettings = {
                              ...(prev.gameSettings || DEFAULT_GAME_SETTINGS),
                              threeSixesPenalty: e.target.checked,
                            };
                            return prev;
                          })
                        }
                      />
                      <span>عقوبة ثلاث ستات متتالية</span>
                    </label>
                    <label className="p-3 rounded-xl bg-slate-900 border border-slate-700 flex items-center gap-2 cursor-pointer font-semibold">
                      <input
                        type="checkbox"
                        checked={effectiveGameSettings.mandatoryCapture}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.gameSettings = {
                              ...(prev.gameSettings || DEFAULT_GAME_SETTINGS),
                              mandatoryCapture: e.target.checked,
                            };
                            return prev;
                          })
                        }
                      />
                      <span>إلزامية الأكل (قانون طنجة)</span>
                    </label>
                    <label className="p-3 rounded-xl bg-slate-900 border border-slate-700 flex items-center gap-2 cursor-pointer font-semibold">
                      <input
                        type="checkbox"
                        checked={effectiveGameSettings.allOutSixMovesTwelve}
                        onChange={(e) =>
                          updateDraft((prev) => {
                            prev.gameSettings = {
                              ...(prev.gameSettings || DEFAULT_GAME_SETTINGS),
                              allOutSixMovesTwelve: e.target.checked,
                            };
                            return prev;
                          })
                        }
                      />
                      <span>الستة تتحول إلى 12 عند خروج البيادق</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 7: VERSION HISTORY & ROLLBACK */}
            {activeTab === 'history' && (
              <div className="p-5 rounded-xl bg-[#1E293B] border border-slate-700 space-y-3">
                <h2 className="text-base font-bold text-white">سجل الإصدارات المحفوظة (Rollback History)</h2>
                <div className="space-y-2">
                  {history.map((entry) => (
                    <div
                      key={entry.version}
                      className="p-3 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white flex items-center gap-2">
                          <span className="font-mono text-amber-400">v{entry.version}</span>
                          <span>— {entry.note}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {new Date(entry.updatedAt).toLocaleString('ar-MA')} • بواسطة {entry.updatedBy}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isSaving || entry.version === draft.version}
                        onClick={() => handleRollback(entry.version)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-amber-300 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{entry.version === draft.version ? 'الحالي' : 'استرجاع'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Grant Reward Modal */}
      {rewardModalPlayer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form
            dir="rtl"
            onSubmit={handleGrantPlayerReward}
            className="w-full max-w-sm bg-[#0F172A] border border-amber-500/50 rounded-2xl p-5 space-y-4 text-xs text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="font-bold text-sm text-amber-300 flex items-center gap-2">
                <Gift className="w-4 h-4" />
                <span>منح مكافأة لـ {rewardModalPlayer.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setRewardModalPlayer(null)}
                className="p-1 rounded bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-slate-300 mb-1">إضافة قطع ذهبية</label>
              <input
                type="number"
                min={0}
                value={rewardCoinsInput}
                onChange={(e) => setRewardCoinsInput(Number(e.target.value || 0))}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1">إضافة جواهر</label>
              <input
                type="number"
                min={0}
                value={rewardGemsInput}
                onChange={(e) => setRewardGemsInput(Number(e.target.value || 0))}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1">فتح تصميم نرد (اختياري)</label>
              <select
                value={rewardSkinInput}
                onChange={(e) => setRewardSkinInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
              >
                <option value="">بدون</option>
                {draft.diceSkins.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nameDarija}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
              >
                إرسال المكافأة فوراً
              </button>
              <button
                type="button"
                onClick={() => setRewardModalPlayer(null)}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
