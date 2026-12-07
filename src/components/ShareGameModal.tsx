import React, { useState } from 'react';
import { Share2, Copy, Check, X, MessageCircle, Send, ExternalLink } from 'lucide-react';
import { buildShareGamePayload } from '../utils/shareLink';
import { soundFX } from '../utils/soundSynthesizer';

interface ShareGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomCode?: string | null;
  lang?: 'darija' | 'msa' | 'fr';
}

export async function triggerNativeOrModalShare({
  roomCode,
  onOpenFallbackModal,
  onCopiedToast,
}: {
  roomCode?: string | null;
  onOpenFallbackModal: () => void;
  onCopiedToast?: (msg: string) => void;
}): Promise<void> {
  const payload = buildShareGamePayload(roomCode);

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      return;
    } catch (err: any) {
      // If user explicitly cancelled the native share sheet, do not force fallback modal
      if (err?.name === 'AbortError') {
        return;
      }
    }
  }

  // Fallback when native Web Share API is unavailable or blocked by iframe permissions
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload.url);
      if (onCopiedToast) {
        onCopiedToast(
          payload.roomCode
            ? `✅ تم نسخ رابط دعوة الغرفة (${payload.roomCode})! شاركه مع صديقك.`
            : '✅ تم نسخ رابط اللعبة العام! شاركه مع أصدقائك.'
        );
      }
    }
  } catch {
    // Ignore clipboard error and show modal
  }

  onOpenFallbackModal();
}

export const ShareGameModal: React.FC<ShareGameModalProps> = ({
  isOpen,
  onClose,
  roomCode,
}) => {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [nativeError, setNativeError] = useState<string | null>(null);

  if (!isOpen) return null;

  const payload = buildShareGamePayload(roomCode);
  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(payload.url);
      setCopiedUrl(true);
      soundFX.playSafeSquareChime();
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Fallback textarea copy
      try {
        const el = document.createElement('textarea');
        el.value = payload.url;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        setCopiedUrl(true);
        soundFX.playSafeSquareChime();
        setTimeout(() => setCopiedUrl(false), 2500);
      } catch {}
    }
  };

  const handleCopyRoomCode = async () => {
    if (!payload.roomCode) return;
    try {
      await navigator.clipboard.writeText(payload.roomCode);
      setCopiedCode(true);
      soundFX.playSafeSquareChime();
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {}
  };

  const handleNativeShareClick = async () => {
    setNativeError(null);
    if (!supportsNativeShare) {
      await handleCopyUrl();
      return;
    }
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        await handleCopyUrl();
        setNativeError('تم نسخ الرابط تلقائياً! يمكنك لصقه وإرساله مباشرة.');
      }
    }
  };

  const messengerHref = `fb-messenger://share/?link=${encodeURIComponent(payload.url)}`;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-[#040714]/80 backdrop-blur-md animate-in fade-in duration-200"
      dir="rtl"
    >
      <div className="relative w-full max-w-md glass-panel rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col p-4 sm:p-5 text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-600 to-purple-500 text-white flex items-center justify-center shadow-[0_4px_14px_rgba(139,92,246,0.4)] border border-purple-300/40">
              <Share2 className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white font-display">
                شارك اللعبة
              </h3>
              <p className="text-[11px] font-bold text-slate-400">
                {payload.roomCode
                  ? `رابط دعوة مباشر للغرفة ${payload.roomCode}`
                  : 'شارك رابط اللعبة العام مع أصدقائك'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full glass-card text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Room Code Badge (when inside a room) */}
        {payload.roomCode && (
          <div className="mt-3 p-3.5 rounded-2xl glass-card border-purple-400/40 flex items-center justify-between gap-2">
            <div className="flex flex-col text-right">
              <span className="text-[10px] font-bold text-purple-300">
                كود الغرفة الحالي (يدخل الصديق مباشرة لنفس الغرفة):
              </span>
              <span className="text-xl font-mono font-black text-white tracking-[0.22em] mt-0.5 tabular-nums">
                {payload.roomCode}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyRoomCode}
              className="py-2 px-3 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/50 text-purple-200 text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              {copiedCode ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCode ? 'تم نسخ الكود' : 'نسخ الكود'}</span>
            </button>
          </div>
        )}

        {/* Public Share URL Box + Copy Fallback */}
        <div className="mt-3 p-3.5 rounded-2xl glass-card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-slate-200">
              {payload.roomCode ? 'رابط الدعوة المباشر للغرفة:' : 'رابط اللعبة العام:'}
            </span>
            <span className="text-[10px] font-bold text-emerald-400">رابط عام مباشر ✓</span>
          </div>
          <div
            dir="ltr"
            className="w-full py-2 px-2.5 rounded-xl bg-[#060A1B]/80 border border-white/10 text-purple-200 font-mono text-[11px] truncate select-all"
          >
            {payload.url}
          </div>
          <button
            type="button"
            onClick={handleCopyUrl}
            className={`w-full py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow ${
              copiedUrl
                ? 'bg-emerald-600 text-white border border-emerald-400/50'
                : 'bg-gradient-to-r from-violet-600 to-purple-500 hover:brightness-110 text-white border border-purple-300/40'
            }`}
          >
            {copiedUrl ? <Check className="w-4 h-4 stroke-[3]" /> : <Copy className="w-4 h-4 stroke-[2.5]" />}
            <span>{copiedUrl ? 'تم نسخ الرابط بنجاح!' : 'نسخ الرابط'}</span>
          </button>
        </div>

        {/* Native Web Share API Button (Mobile Browsers) */}
        {supportsNativeShare && (
          <button
            type="button"
            onClick={handleNativeShareClick}
            className="mt-3 w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-violet-600 via-purple-500 to-indigo-500 hover:brightness-110 text-white font-black text-sm flex items-center justify-center gap-2 border border-purple-300/40 shadow-[0_6px_22px_rgba(139,92,246,0.4)] cursor-pointer active:scale-95 transition-transform"
          >
            <Share2 className="w-4 h-4 stroke-[2.5]" />
            <span>مشاركة سريعة عبر تطبيقات الهاتف</span>
          </button>
        )}

        {nativeError && (
          <p className="mt-2 text-[11px] font-bold text-emerald-300 text-center">{nativeError}</p>
        )}

        {/* Direct App Share Links: WhatsApp, Messenger, Facebook, Telegram */}
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <a
            href={payload.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-2xl bg-[#128C7E]/90 hover:bg-[#15a392] text-white font-black text-xs flex items-center justify-center gap-2 border border-emerald-300/30 shadow cursor-pointer active:scale-95 transition-transform no-underline"
          >
            <MessageCircle className="w-4 h-4 fill-white/20" />
            <span>واتساب (WhatsApp)</span>
          </a>

          <a
            href={messengerHref}
            onClick={() => {
              navigator.clipboard?.writeText(payload.url).catch(() => {});
            }}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-2xl bg-[#006AFF]/90 hover:bg-[#0078ff] text-white font-black text-xs flex items-center justify-center gap-2 border border-sky-300/30 shadow cursor-pointer active:scale-95 transition-transform no-underline"
          >
            <Send className="w-4 h-4" />
            <span>مسنجر (Messenger)</span>
          </a>

          <a
            href={payload.facebookShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-2xl bg-[#1877F2]/90 hover:bg-[#166fe5] text-white font-black text-xs flex items-center justify-center gap-2 border border-blue-300/30 shadow cursor-pointer active:scale-95 transition-transform no-underline"
          >
            <ExternalLink className="w-4 h-4" />
            <span>فيسبوك (Facebook)</span>
          </a>

          <a
            href={payload.telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-2xl bg-[#229ED9]/90 hover:bg-[#27aae8] text-white font-black text-xs flex items-center justify-center gap-2 border border-cyan-200/30 shadow cursor-pointer active:scale-95 transition-transform no-underline"
          >
            <Send className="w-4 h-4" />
            <span>تيليغرام (Telegram)</span>
          </a>
        </div>
      </div>
    </div>
  );
};
