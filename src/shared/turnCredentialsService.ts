export interface IceServerEntry {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface TurnCredentialsResult {
  iceServers: IceServerEntry[];
  provider: 'metered_turn' | 'stun_only_missing_turn_env';
  turnConfigured: boolean;
  ttl: number;
  expiresAt: number;
  missingCredentials: string[];
}

export const DEFAULT_STUN_SERVERS: IceServerEntry[] = [
  { urls: 'stun:stun.relay.metered.ca:80' },
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

/**
 * Builds the complete Metered.ca TURN ICE server entries (UDP 80, TCP 80, UDP 443, and TLS 443)
 * from the supplied TURN_URL, TURN_USERNAME, and TURN_CREDENTIAL.
 */
export function buildMeteredIceServers(
  rawUrlInput: string | string[],
  username: string,
  credential: string
): IceServerEntry[] {
  const rawList = Array.isArray(rawUrlInput)
    ? rawUrlInput
    : rawUrlInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  const hosts = new Set<string>();
  const customTurnUrls = new Set<string>();
  const stunUrls = new Set<string>(['stun:stun.relay.metered.ca:80']);

  for (const item of rawList) {
    if (!item) continue;

    if (/^stuns?:/i.test(item)) {
      stunUrls.add(item);
      continue;
    }

    const schemeHostMatch = item.match(/^(?:turns?:)?([^:?/]+)(?::(\d+))?(?:\?transport=(udp|tcp))?$/i);
    if (schemeHostMatch && schemeHostMatch[1]) {
      hosts.add(schemeHostMatch[1].trim());
      if (/^turns?:/i.test(item)) {
        customTurnUrls.add(item);
      }
    } else if (/^turns?:/i.test(item)) {
      customTurnUrls.add(item);
    }
  }

  if (hosts.size === 0) {
    hosts.add('global.relay.metered.ca');
  }

  const iceServers: IceServerEntry[] = [
    ...Array.from(stunUrls).map((u) => ({ urls: u })),
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  const addedTurnUrls = new Set<string>();
  const addTurnEntry = (url: string) => {
    if (addedTurnUrls.has(url)) return;
    addedTurnUrls.add(url);
    iceServers.push({
      urls: url,
      username,
      credential,
    });
  };

  // Standard complete Metered.ca TURN server endpoints (UDP 80, TCP 80, UDP 443, TLS 443)
  for (const host of hosts) {
    addTurnEntry(`turn:${host}:80`);
    addTurnEntry(`turn:${host}:80?transport=tcp`);
    addTurnEntry(`turn:${host}:443`);
    addTurnEntry(`turns:${host}:443?transport=tcp`);
  }

  // Also include any additional explicit TURN URLs passed in TURN_URL
  for (const url of customTurnUrls) {
    addTurnEntry(url);
  }

  return iceServers;
}

/**
 * Generates the Metered.ca WebRTC ICE/TURN server configuration on the backend
 * when a player joins a room.
 *
 * Uses server-side environment variables:
 * - TURN_URL
 * - TURN_USERNAME
 * - TURN_CREDENTIAL
 */
export async function generateRoomTurnCredentials({
  ttlSeconds = 3600,
  env = process.env,
}: {
  roomCode?: string;
  playerId?: string;
  ttlSeconds?: number;
  env?: NodeJS.ProcessEnv;
}): Promise<TurnCredentialsResult> {
  const safeTtl = Math.max(60, Math.min(ttlSeconds, 86400));
  const expiresAt = Date.now() + safeTtl * 1000;

  const turnUrl = (env.TURN_URL || '').trim();
  const turnUsername = (env.TURN_USERNAME || '').trim();
  const turnCredential = (env.TURN_CREDENTIAL || '').trim();

  const missingCredentials: string[] = [];
  if (!turnUrl) missingCredentials.push('TURN_URL');
  if (!turnUsername) missingCredentials.push('TURN_USERNAME');
  if (!turnCredential) missingCredentials.push('TURN_CREDENTIAL');

  if (missingCredentials.length === 0) {
    const iceServers = buildMeteredIceServers(turnUrl, turnUsername, turnCredential);
    return {
      iceServers,
      provider: 'metered_turn',
      turnConfigured: true,
      ttl: safeTtl,
      expiresAt,
      missingCredentials: [],
    };
  }

  return {
    iceServers: [...DEFAULT_STUN_SERVERS],
    provider: 'stun_only_missing_turn_env',
    turnConfigured: false,
    ttl: safeTtl,
    expiresAt,
    missingCredentials,
  };
}
