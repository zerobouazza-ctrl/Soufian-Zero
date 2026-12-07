export const DEFAULT_DEPLOYED_PUBLIC_URL =
  'https://ais-pre-pgjnqoxdcfw3ijl2wjjkjq-599030948704.europe-west3.run.app';

/**
 * Resolves the canonical deployed public URL for sharing.
 * Never returns a Google AI Studio editor/preview frame URL (aistudio.google.com),
 * localhost URL, or ais-dev-* container URL.
 */
export function getDeployedPublicBaseUrl(customOrigin?: string, customEnvUrl?: string): string {
  const envCandidate =
    customEnvUrl !== undefined
      ? customEnvUrl
      : typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_PUBLIC_APP_URL
      ? String((import.meta as any).env.VITE_PUBLIC_APP_URL)
      : '';

  const cleanEnv = envCandidate.trim().replace(/\/+$/, '');
  if (
    cleanEnv &&
    cleanEnv.startsWith('http') &&
    !cleanEnv.includes('aistudio.google.com') &&
    !cleanEnv.includes('localhost') &&
    !cleanEnv.includes('127.0.0.1')
  ) {
    return cleanEnv.replace('//ais-dev-', '//ais-pre-');
  }

  const rawOrigin =
    customOrigin !== undefined
      ? customOrigin
      : typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';

  const cleanOrigin = rawOrigin.trim().replace(/\/+$/, '');
  if (
    !cleanOrigin ||
    cleanOrigin.includes('aistudio.google.com') ||
    cleanOrigin.includes('localhost') ||
    cleanOrigin.includes('127.0.0.1')
  ) {
    return DEFAULT_DEPLOYED_PUBLIC_URL;
  }

  return cleanOrigin.replace('//ais-dev-', '//ais-pre-');
}

/**
 * Normalizes a room code if valid; returns null for placeholders or empty strings.
 */
export function sanitizeShareRoomCode(roomCode?: string | null): string | null {
  if (!roomCode) return null;
  const trimmed = String(roomCode).trim().toUpperCase();
  if (!trimmed || trimmed === '—' || trimmed === '-' || trimmed === 'LOBBY' || trimmed === 'LOCAL') {
    return null;
  }
  return trimmed.replace(/\s+/g, '').slice(0, 8);
}

/**
 * Builds the shareable public game URL.
 * Includes `?room=<CODE>` when the player is inside a multiplayer room.
 */
export function buildShareableGameUrl(
  roomCode?: string | null,
  customOrigin?: string,
  customEnvUrl?: string
): string {
  const baseUrl = getDeployedPublicBaseUrl(customOrigin, customEnvUrl);
  const cleanRoom = sanitizeShareRoomCode(roomCode);
  if (cleanRoom) {
    return `${baseUrl}/?room=${encodeURIComponent(cleanRoom)}`;
  }
  return `${baseUrl}/`;
}

export interface ShareGamePayload {
  title: string;
  text: string;
  url: string;
  fullMessage: string;
  roomCode: string | null;
  whatsappUrl: string;
  messengerWebUrl: string;
  facebookShareUrl: string;
  telegramUrl: string;
}

/**
 * Builds structured share texts and deep links for Web Share API, WhatsApp, Messenger, and Copy Link.
 */
export function buildShareGamePayload(
  roomCode?: string | null,
  customOrigin?: string,
  customEnvUrl?: string
): ShareGamePayload {
  const cleanRoom = sanitizeShareRoomCode(roomCode);
  const url = buildShareableGameUrl(cleanRoom, customOrigin, customEnvUrl);

  const title = cleanRoom
    ? `بارشيسي شمالي — دعوة لغرفة اللعب (${cleanRoom})`
    : 'بارشيسي شمالي (PARCHISI CHAMALI) — البرشي المغربي الأصيل';

  const text = cleanRoom
    ? `🎲🇲🇦 أجي تلعب معايا بارشيسي شمالي أونلاين! كود الغرفة: ${cleanRoom}\nادخل مباشرة للغرفة من هاد الرابط:`
    : '🎲🇲🇦 أجي تلعب معايا بارشيسي شمالي المغربي الأصيل أونلاين مع الأصدقاء!';

  const fullMessage = `${text}\n${url}`;

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(fullMessage)}`;
  const facebookShareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`;
  const messengerWebUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;

  return {
    title,
    text,
    url,
    fullMessage,
    roomCode: cleanRoom,
    whatsappUrl,
    messengerWebUrl,
    facebookShareUrl,
    telegramUrl,
  };
}
