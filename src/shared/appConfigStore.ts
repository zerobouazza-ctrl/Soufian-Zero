import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  DEFAULT_APP_DYNAMIC_CONFIG,
  DEFAULT_BOARD_DESIGNS,
  DEFAULT_DICE_SKINS,
  DEFAULT_PAWN_SKINS,
  DEFAULT_ECONOMY_REWARDS,
  DEFAULT_GAME_SETTINGS,
  type AppDynamicConfig,
  type AppConfigVersionEntry,
  type BoardDesignConfig,
  type DiceSkinConfig,
  type PawnSkinSetConfig,
} from './appConfigTypes.ts';

function normalizeAssetPath(url?: string | null): string {
  const s = typeof url === 'string' ? url.trim() : '';
  if (!s) return '';
  if (s.startsWith('/assets/')) return `.${s}`;
  if (s.startsWith('assets/')) return `./${s}`;
  return s;
}

export interface AdminAuthState {
  hmacSecret: string;
}

export interface AdRewardSession {
  sessionId: string;
  playerId: string;
  nonce: string;
  skinId: string;
  createdAt: number;
  expiresAt: number;
  signature: string;
  used: boolean;
}

export interface PlayerAdUsageTracker {
  lastRewardAt: number;
  dailyDate: string;
  dailyCount: number;
}

const IMAGE_MAGIC_CHECKERS: Record<string, (buf: Buffer) => boolean> = {
  'image/png': (b) => b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  'image/jpeg': (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/webp': (b) =>
    b.length >= 12 &&
    b.subarray(0, 4).toString('ascii') === 'RIFF' &&
    b.subarray(8, 12).toString('ascii') === 'WEBP',
};

const EXT_BY_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

export class AppConfigStore {
  private dataDir: string;
  private uploadsDir: string;
  private configFile: string;
  private historyFile: string;
  private authFile: string;

  private currentConfig: AppDynamicConfig;
  private versionHistory: AppConfigVersionEntry[] = [];
  private authState: AdminAuthState;
  private adSessions = new Map<string, AdRewardSession>();
  private playerAdUsage = new Map<string, PlayerAdUsageTracker>();

  constructor(baseDataDir: string) {
    this.dataDir = baseDataDir;
    this.uploadsDir = path.join(baseDataDir, 'uploads');
    this.configFile = path.join(baseDataDir, 'appConfig.json');
    this.historyFile = path.join(baseDataDir, 'appConfigHistory.json');
    this.authFile = path.join(baseDataDir, '.admin_auth.json');

    this.ensureDirs();
    this.authState = this.loadOrInitAuthState();
    this.currentConfig = this.loadConfig();
    this.versionHistory = this.loadHistory();
  }

  private ensureDirs() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
  }

  private loadOrInitAuthState(): AdminAuthState {
    try {
      if (fs.existsSync(this.authFile)) {
        const parsed = JSON.parse(fs.readFileSync(this.authFile, 'utf-8')) as Partial<AdminAuthState> & {
          ownerEmail?: string;
          passwordHash?: string;
        };
        if (parsed && parsed.hmacSecret) {
          const cleanState: AdminAuthState = {
            hmacSecret: String(parsed.hmacSecret),
          };
          // Strip legacy hardcoded ownerEmail / local passwordHash if present
          if ('ownerEmail' in parsed || 'passwordHash' in parsed) {
            this.saveAuthState(cleanState);
          }
          return cleanState;
        }
      }
    } catch (err) {
      console.warn('[AppConfigStore] Could not read admin auth file:', err);
    }

    const fresh: AdminAuthState = {
      hmacSecret: crypto.randomBytes(32).toString('hex'),
    };
    this.saveAuthState(fresh);
    return fresh;
  }

  private saveAuthState(state: AdminAuthState) {
    try {
      fs.writeFileSync(this.authFile, JSON.stringify({ hmacSecret: state.hmacSecret }, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[AppConfigStore] Could not save admin auth file:', err);
    }
  }

  private loadConfig(): AppDynamicConfig {
    try {
      if (fs.existsSync(this.configFile)) {
        const parsed = JSON.parse(fs.readFileSync(this.configFile, 'utf-8')) as Partial<AppDynamicConfig>;
        return this.sanitizeConfig(parsed);
      }
    } catch (err) {
      console.warn('[AppConfigStore] Could not load appConfig.json, using defaults:', err);
    }
    const initial = structuredClone(DEFAULT_APP_DYNAMIC_CONFIG);
    this.saveConfigFile(initial);
    return initial;
  }

  private loadHistory(): AppConfigVersionEntry[] {
    try {
      if (fs.existsSync(this.historyFile)) {
        const parsed = JSON.parse(fs.readFileSync(this.historyFile, 'utf-8'));
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [
      {
        version: this.currentConfig.version,
        updatedAt: this.currentConfig.updatedAt,
        note: 'الإصدار الافتراضي الأولي',
        updatedBy: 'system',
        config: structuredClone(this.currentConfig),
      },
    ];
  }

  private saveConfigFile(cfg: AppDynamicConfig) {
    this.ensureDirs();
    fs.writeFileSync(this.configFile, JSON.stringify(cfg, null, 2), 'utf-8');
  }

  private saveHistoryFile() {
    this.ensureDirs();
    fs.writeFileSync(this.historyFile, JSON.stringify(this.versionHistory.slice(0, 30), null, 2), 'utf-8');
  }

  public sanitizeConfig(partial: Partial<AppDynamicConfig>): AppDynamicConfig {
    const base = structuredClone(DEFAULT_APP_DYNAMIC_CONFIG);
    const merged: AppDynamicConfig = {
      version: typeof partial.version === 'number' ? partial.version : base.version,
      updatedAt: typeof partial.updatedAt === 'number' ? partial.updatedAt : Date.now(),
      diceSkins: (() => {
        const incoming = Array.isArray(partial.diceSkins) ? partial.diceSkins : [];
        const incomingById = new Map(incoming.map((s) => [String(s.id || '').trim(), s]));
        const canonicalIds = new Set(base.diceSkins.map((s) => s.id));
        const mergedCanonical = base.diceSkins.map((defSkin) => {
          const saved = incomingById.get(defSkin.id);
          return {
            ...defSkin,
            ...(saved?.customTextureUrl ? { customTextureUrl: saved.customTextureUrl } : {}),
            enabled: saved ? saved.enabled !== false : defSkin.enabled,
          };
        });
        const customExtras = incoming
          .filter((s) => {
            const sid = String(s.id || '').trim();
            return sid && !canonicalIds.has(sid) && sid !== 'atlas_sapphire' && sid !== 'sultan_amethyst';
          })
          .map((s) => ({
            ...base.diceSkins[0],
            ...s,
            id: String(s.id || '').trim() || `skin_${Date.now()}`,
            nameDarija: String(s.nameDarija || 'نرد مخصص').trim(),
            nameMSA: String(s.nameMSA || s.nameDarija || 'نرد مخصص').trim(),
            enabled: s.enabled !== false,
            isDefault: Boolean(s.isDefault),
            unlockCostCoins: Math.max(0, Number(s.unlockCostCoins || 0)),
            unlockCostGems: Math.max(0, Number(s.unlockCostGems || 0)),
          }));
        return [...mergedCanonical, ...customExtras];
      })(),
      pawnSkins: (() => {
        const incoming = Array.isArray(partial.pawnSkins) ? partial.pawnSkins : [];
        const incomingById = new Map<string, PawnSkinSetConfig>();
        for (const p of incoming) {
          if (p && typeof p.id === 'string' && p.id.trim()) {
            incomingById.set(p.id.trim(), p);
          }
        }
        const canonicalIds = new Set(base.pawnSkins.map((p) => p.id));
        const mergedCanonical = base.pawnSkins.map((canonical) => {
          const override = incomingById.get(canonical.id);
          if (canonical.id === 'tangier_jewel_crowns') {
            return {
              ...canonical,
              enabled: true,
              isDefault: true,
              unlockMethod: 'free' as const,
              unlockCostCoins: 0,
            pawnImages: {
              red: normalizeAssetPath(override?.pawnImages?.red || canonical.pawnImages.red),
              green: normalizeAssetPath(override?.pawnImages?.green || canonical.pawnImages.green),
              blue: normalizeAssetPath(override?.pawnImages?.blue || canonical.pawnImages.blue),
              yellow: normalizeAssetPath(override?.pawnImages?.yellow || canonical.pawnImages.yellow),
            },
          };
        }
        return override
          ? {
              ...canonical,
              ...override,
              id: canonical.id,
              enabled: override.enabled !== false,
              isDefault: false,
              shapeStyle: canonical.shapeStyle || override.shapeStyle,
              unlockMethod: override.unlockMethod || canonical.unlockMethod,
              unlockCostCoins: Math.max(0, Math.floor(Number(override.unlockCostCoins ?? canonical.unlockCostCoins ?? 0))),
              requiredAds: override.requiredAds ?? canonical.requiredAds,
              challengePeriod: override.challengePeriod ?? canonical.challengePeriod,
              challengeMetric: override.challengeMetric ?? canonical.challengeMetric,
              challengeTarget: override.challengeTarget ?? canonical.challengeTarget,
              pawnImages: {
                red: normalizeAssetPath(override?.pawnImages?.red || canonical.pawnImages.red),
                green: normalizeAssetPath(override?.pawnImages?.green || canonical.pawnImages.green),
                blue: normalizeAssetPath(override?.pawnImages?.blue || canonical.pawnImages.blue),
                yellow: normalizeAssetPath(override?.pawnImages?.yellow || canonical.pawnImages.yellow),
              },
            }
          : canonical;
      });
      const customExtras = incoming
        .filter((p) => {
          const pid = String(p?.id || '').trim();
          return pid && !canonicalIds.has(pid);
        })
        .map((p) => ({
          ...base.pawnSkins[0],
          ...p,
          id: String(p.id || '').trim() || `pawns_${Date.now()}`,
          enabled: p.enabled !== false,
          isDefault: Boolean(p.isDefault),
          shapeStyle: p.shapeStyle || 'faceted_medallion',
          pawnImages: {
            red: normalizeAssetPath(p.pawnImages?.red || base.pawnSkins[0].pawnImages.red),
            green: normalizeAssetPath(p.pawnImages?.green || base.pawnSkins[0].pawnImages.green),
            blue: normalizeAssetPath(p.pawnImages?.blue || base.pawnSkins[0].pawnImages.blue),
            yellow: normalizeAssetPath(p.pawnImages?.yellow || base.pawnSkins[0].pawnImages.yellow),
          },
        }));
      return [...mergedCanonical, ...customExtras];
      })(),
      boardDesigns: (() => {
        const incoming = Array.isArray(partial.boardDesigns) ? partial.boardDesigns : [];
        const incomingById = new Map<string, BoardDesignConfig>();
        for (const b of incoming) {
          if (b && typeof b.id === 'string' && b.id.trim()) {
            incomingById.set(b.id.trim(), b);
          }
        }
        const canonicalIds = new Set(base.boardDesigns.map((b) => b.id));
        const mergedCanonical = base.boardDesigns.map((canonical) => {
          const override = incomingById.get(canonical.id);
          if (canonical.id === 'tangier_classic_board') {
            return {
              ...canonical,
              enabled: true,
              isDefault: true,
              unlockMethod: 'free' as const,
              unlockCostCoins: 0,
              boardImageUrl: canonical.boardImageUrl,
            };
          }
          return override
            ? {
                ...canonical,
                ...override,
                id: canonical.id,
                enabled: override.enabled !== false,
                isDefault: false,
                unlockMethod: override.unlockMethod || canonical.unlockMethod,
                unlockCostCoins: Math.max(0, Math.floor(Number(override.unlockCostCoins ?? canonical.unlockCostCoins ?? 0))),
                requiredAds: override.requiredAds ?? canonical.requiredAds,
                challengePeriod: override.challengePeriod ?? canonical.challengePeriod,
                challengeMetric: override.challengeMetric ?? canonical.challengeMetric,
                challengeTarget: override.challengeTarget ?? canonical.challengeTarget,
                boardImageUrl: normalizeAssetPath(override.boardImageUrl || canonical.boardImageUrl),
              }
            : canonical;
        });
        const customExtras = incoming
          .filter((b) => {
            const bid = String(b?.id || '').trim();
            return bid && !canonicalIds.has(bid) && bid !== 'tangier_walnut_wood';
          })
          .map((b) => ({
            ...base.boardDesigns[0],
            ...b,
            id: String(b.id || '').trim() || `board_${Date.now()}`,
            enabled: b.enabled !== false,
            isDefault: false,
            boardImageUrl: normalizeAssetPath(b.boardImageUrl || base.boardDesigns[0].boardImageUrl),
          }));
        return [...mergedCanonical, ...customExtras];
      })(),
      appearance: {
        ...base.appearance,
        ...(partial.appearance || {}),
        homeBackgroundImage: normalizeAssetPath(
          partial.appearance?.homeBackgroundImage || base.appearance.homeBackgroundImage
        ),
        gameBackgroundImage: normalizeAssetPath(
          partial.appearance?.gameBackgroundImage || base.appearance.gameBackgroundImage
        ),
      },
      ads: {
        ...base.ads,
        ...(partial.ads || {}),
        adsensePublisherId: String(partial.ads?.adsensePublisherId || '').trim(),
        adChannelId: String(partial.ads?.adChannelId || '').trim(),
        cooldownSeconds: Math.max(30, Math.min(3600, Number(partial.ads?.cooldownSeconds ?? base.ads.cooldownSeconds))),
        dailyCapPerPlayer: Math.max(1, Math.min(25, Number(partial.ads?.dailyCapPerPlayer ?? base.ads.dailyCapPerPlayer))),
        // Safety gate: Ads must remain disabled unless valid publisher ID is configured
        enabled:
          Boolean(partial.ads?.enabled) &&
          /^ca-pub-\d{10,20}$/.test(String(partial.ads?.adsensePublisherId || '').trim()),
      },
      invitations: {
        ...base.invitations,
        ...(partial.invitations || {}),
        enabledModes: {
          ...base.invitations.enabledModes,
          ...(partial.invitations?.enabledModes || {}),
        },
      },
      economy: {
        welcomeCoins: Math.max(0, Math.floor(Number(partial.economy?.welcomeCoins ?? DEFAULT_ECONOMY_REWARDS.welcomeCoins))),
        welcomeGems: Math.max(0, Math.floor(Number(partial.economy?.welcomeGems ?? DEFAULT_ECONOMY_REWARDS.welcomeGems))),
        dailyRewardCoins: Math.max(0, Math.floor(Number(partial.economy?.dailyRewardCoins ?? DEFAULT_ECONOMY_REWARDS.dailyRewardCoins))),
        matchWinBonusCoins: Math.max(0, Math.floor(Number(partial.economy?.matchWinBonusCoins ?? DEFAULT_ECONOMY_REWARDS.matchWinBonusCoins))),
        matchWinXp: Math.max(0, Math.floor(Number(partial.economy?.matchWinXp ?? DEFAULT_ECONOMY_REWARDS.matchWinXp))),
        tierOverrides: {
          beginner: {
            entryCoins: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.beginner?.entryCoins ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.beginner.entryCoins))),
            winPrizeCoins: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.beginner?.winPrizeCoins ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.beginner.winPrizeCoins))),
            starReward: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.beginner?.starReward ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.beginner.starReward))),
          },
          bronze: {
            entryCoins: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.bronze?.entryCoins ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.bronze.entryCoins))),
            winPrizeCoins: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.bronze?.winPrizeCoins ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.bronze.winPrizeCoins))),
            starReward: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.bronze?.starReward ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.bronze.starReward))),
          },
          silver: {
            entryCoins: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.silver?.entryCoins ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.silver.entryCoins))),
            winPrizeCoins: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.silver?.winPrizeCoins ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.silver.winPrizeCoins))),
            starReward: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.silver?.starReward ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.silver.starReward))),
          },
          gold: {
            entryCoins: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.gold?.entryCoins ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.gold.entryCoins))),
            winPrizeCoins: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.gold?.winPrizeCoins ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.gold.winPrizeCoins))),
            starReward: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.gold?.starReward ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.gold.starReward))),
          },
          diamond: {
            entryCoins: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.diamond?.entryCoins ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.diamond.entryCoins))),
            winPrizeCoins: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.diamond?.winPrizeCoins ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.diamond.winPrizeCoins))),
            starReward: Math.max(0, Math.floor(Number(partial.economy?.tierOverrides?.diamond?.starReward ?? DEFAULT_ECONOMY_REWARDS.tierOverrides.diamond.starReward))),
          },
        },
      },
      gameSettings: {
        defaultTurnDurationSeconds:
          partial.gameSettings?.defaultTurnDurationSeconds === 15 ? 15 : 30,
        threeSixesPenalty:
          partial.gameSettings?.threeSixesPenalty ?? DEFAULT_GAME_SETTINGS.threeSixesPenalty,
        mandatoryCapture:
          partial.gameSettings?.mandatoryCapture ?? DEFAULT_GAME_SETTINGS.mandatoryCapture,
        allOutSixMovesTwelve:
          partial.gameSettings?.allOutSixMovesTwelve ?? DEFAULT_GAME_SETTINGS.allOutSixMovesTwelve,
        captureBonusSteps: Math.max(
          0,
          Math.min(40, Math.floor(Number(partial.gameSettings?.captureBonusSteps ?? DEFAULT_GAME_SETTINGS.captureBonusSteps)))
        ),
        goalBonusSteps: Math.max(
          0,
          Math.min(40, Math.floor(Number(partial.gameSettings?.goalBonusSteps ?? DEFAULT_GAME_SETTINGS.goalBonusSteps)))
        ),
        maintenanceMode: Boolean(partial.gameSettings?.maintenanceMode),
        maintenanceMessage: String(partial.gameSettings?.maintenanceMessage || '').trim().slice(0, 300),
      },
    };

    // Guarantee at least one enabled default for dice, pawns, and board
    if (!merged.diceSkins.some((s) => s.isDefault && s.enabled)) {
      const firstEnabled = merged.diceSkins.find((s) => s.enabled) || merged.diceSkins[0];
      if (firstEnabled) {
        firstEnabled.enabled = true;
        firstEnabled.isDefault = true;
      }
    }
    if (!merged.pawnSkins.some((p) => p.isDefault && p.enabled)) {
      const firstEnabled = merged.pawnSkins.find((p) => p.enabled) || merged.pawnSkins[0];
      if (firstEnabled) {
        firstEnabled.enabled = true;
        firstEnabled.isDefault = true;
      }
    }
    if (!merged.boardDesigns.some((b) => b.isDefault && b.enabled)) {
      const firstEnabled = merged.boardDesigns.find((b) => b.enabled) || merged.boardDesigns[0];
      if (firstEnabled) {
        firstEnabled.enabled = true;
        firstEnabled.isDefault = true;
      }
    }

    return merged;
  }

  public getPublicConfig(): AppDynamicConfig {
    return structuredClone(this.currentConfig);
  }

  public getDefaultDiceSkinId(): string {
    const def = this.currentConfig.diceSkins.find((s) => s.isDefault && s.enabled);
    return def?.id || this.currentConfig.diceSkins.find((s) => s.enabled)?.id || 'classic_ebony_gold';
  }

  public getDiceSkinById(skinId?: string | null): DiceSkinConfig | undefined {
    const cleanId = String(skinId || '').trim();
    if (!cleanId) return undefined;
    return (
      this.currentConfig.diceSkins.find((s) => s.id === cleanId && s.enabled) ||
      this.currentConfig.diceSkins.find((s) => s.id === cleanId) ||
      DEFAULT_DICE_SKINS.find((s) => s.id === cleanId)
    );
  }

  public getDefaultBoardDesignId(): string {
    const def = this.currentConfig.boardDesigns.find((b) => b.isDefault && b.enabled);
    return def?.id || this.currentConfig.boardDesigns.find((b) => b.enabled)?.id || 'tangier_classic_board';
  }

  public getBoardDesignById(boardId?: string | null): BoardDesignConfig | undefined {
    const cleanId = String(boardId || '').trim();
    if (!cleanId) return undefined;
    return (
      this.currentConfig.boardDesigns.find((b) => b.id === cleanId && b.enabled) ||
      this.currentConfig.boardDesigns.find((b) => b.id === cleanId) ||
      DEFAULT_BOARD_DESIGNS.find((b) => b.id === cleanId)
    );
  }

  public getDefaultPawnSkinId(): string {
    const def = this.currentConfig.pawnSkins.find((p) => p.isDefault && p.enabled);
    return def?.id || this.currentConfig.pawnSkins.find((p) => p.enabled)?.id || 'tangier_jewel_crowns';
  }

  public getPawnSkinById(pawnId?: string | null): PawnSkinSetConfig | undefined {
    const cleanId = String(pawnId || '').trim();
    if (!cleanId) return undefined;
    return (
      this.currentConfig.pawnSkins.find((p) => p.id === cleanId && p.enabled) ||
      this.currentConfig.pawnSkins.find((p) => p.id === cleanId) ||
      DEFAULT_PAWN_SKINS.find((p) => p.id === cleanId)
    );
  }

  public updateConfig(
    nextPartial: Partial<AppDynamicConfig>,
    note: string,
    updatedBy: string
  ): AppDynamicConfig {
    const nextVersion = (this.currentConfig.version || 1) + 1;
    const sanitized = this.sanitizeConfig({
      ...this.currentConfig,
      ...nextPartial,
      version: nextVersion,
      updatedAt: Date.now(),
    });
    this.currentConfig = sanitized;
    this.saveConfigFile(sanitized);

    this.versionHistory.unshift({
      version: sanitized.version,
      updatedAt: sanitized.updatedAt,
      note: note?.trim() || `تحديث رقم ${sanitized.version}`,
      updatedBy,
      config: structuredClone(sanitized),
    });
    if (this.versionHistory.length > 30) {
      this.versionHistory = this.versionHistory.slice(0, 30);
    }
    this.saveHistoryFile();
    return this.getPublicConfig();
  }

  public getVersionHistory(): Array<Omit<AppConfigVersionEntry, 'config'>> {
    return this.versionHistory.map(({ version, updatedAt, note, updatedBy }) => ({
      version,
      updatedAt,
      note,
      updatedBy,
    }));
  }

  public rollbackToVersion(targetVersion: number, updatedBy: string): AppDynamicConfig | null {
    const entry = this.versionHistory.find((v) => v.version === targetVersion);
    if (!entry) return null;
    return this.updateConfig(
      entry.config,
      `استرجاع النسخة #${targetVersion}`,
      updatedBy
    );
  }

  // -----------------------------------------------------------
  // Uploaded Assets Storage & Validation (.data/uploads)
  // -----------------------------------------------------------
  public saveUploadedAsset(params: {
    dataUrlOrBase64: string;
    mimeType?: string;
    category: 'dice' | 'pawn' | 'board' | 'theme';
  }): { ok: true; url: string; filename: string; bytes: number } | { ok: false; error: string } {
    let rawMime = (params.mimeType || '').toLowerCase().trim();
    let b64Payload = params.dataUrlOrBase64 || '';

    const dataUrlMatch = b64Payload.match(/^data:([^;]+);base64,(.+)$/i);
    if (dataUrlMatch) {
      rawMime = dataUrlMatch[1].toLowerCase().trim();
      b64Payload = dataUrlMatch[2];
    }

    if (!EXT_BY_MIME[rawMime] || !IMAGE_MAGIC_CHECKERS[rawMime]) {
      return {
        ok: false,
        error: 'نوع الملف غير مدعوم. المسموح فقط: PNG, JPEG, WEBP.',
      };
    }

    const buffer = Buffer.from(b64Payload, 'base64');
    if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
      return {
        ok: false,
        error: 'حجم الصورة يجب أن يكون أقل من 2 ميغابايت.',
      };
    }

    if (!IMAGE_MAGIC_CHECKERS[rawMime](buffer)) {
      return {
        ok: false,
        error: 'محتوى الصورة غير صالح أو تالف.',
      };
    }

    const ext = EXT_BY_MIME[rawMime];
    const safeCat = params.category.replace(/[^a-z]/g, '') || 'asset';
    const filename = `${safeCat}_${Date.now()}_${crypto.randomBytes(5).toString('hex')}${ext}`;
    const fullPath = path.join(this.uploadsDir, filename);

    this.ensureDirs();
    fs.writeFileSync(fullPath, buffer);
    return {
      ok: true,
      filename,
      url: `/api/assets/uploads/${filename}`,
      bytes: buffer.length,
    };
  }

  public resolveUploadFilePath(filename: string): string | null {
    const clean = path.basename(filename || '');
    if (!clean || clean !== filename || !/^[a-zA-Z0-9._-]+$/.test(clean)) {
      return null;
    }
    const target = path.join(this.uploadsDir, clean);
    if (!target.startsWith(this.uploadsDir) || !fs.existsSync(target)) {
      return null;
    }
    return target;
  }

  // -----------------------------------------------------------
  // Server-Side Owner Admin Authentication (Independent ADMIN_EMAIL)
  // -----------------------------------------------------------
  public getAuthorizedAdminEmail(): string | null {
    const defaultAdminEmail = 'zerobouazza@gmail.com';
    const envRaw = process.env.ADMIN_EMAIL;
    const raw = (envRaw !== undefined && envRaw.trim() !== '' ? envRaw : defaultAdminEmail)
      .trim()
      .toLowerCase();
    if (!raw || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      return null;
    }
    return raw;
  }

  private getEnvAdminPassword(): string {
    return (process.env.ADMIN_PASSWORD || process.env.ADMIN_ACCESS_TOKEN || '').trim();
  }

  public isAdminEmailConfigured(): boolean {
    return Boolean(this.getAuthorizedAdminEmail());
  }

  public isOwnerPasscodeConfigured(): boolean {
    return Boolean(this.getAuthorizedAdminEmail() && this.getEnvAdminPassword());
  }

  public getAuthStatus(): {
    configured: boolean;
    googleAuthEnabled: boolean;
    passwordLoginEnabled: boolean;
  } {
    const adminConfigured = this.isAdminEmailConfigured();
    return {
      configured: adminConfigured,
      googleAuthEnabled: true,
      passwordLoginEnabled: Boolean(adminConfigured && this.getEnvAdminPassword()),
    };
  }

  private timingSafeEqualHex(a: string, b: string): boolean {
    const ba = Buffer.from(a);
    const bb = Buffer.from(b);
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  }

  public setupInitialOwnerPasscode(_email: string, _password: string): { ok: false; error: string } {
    return {
      ok: false,
      error:
        'تم تعطيل الإعداد المفتوح للمدير. يرجى ضبط ADMIN_EMAIL في متغيرات البيئة وتسجيل الدخول بحساب Gmail المصرح له.',
    };
  }

  public authorizeVerifiedGoogleEmail(
    verifiedEmail: string,
    emailVerified: boolean
  ): {
    ok: boolean;
    status?: number;
    code?: string;
    error?: string;
    token?: string;
    email?: string;
  } {
    const authorizedEmail = this.getAuthorizedAdminEmail();
    if (!authorizedEmail) {
      return {
        ok: false,
        status: 503,
        code: 'ADMIN_EMAIL_NOT_CONFIGURED',
        error:
          'لم يتم ضبط البريد الإلكتروني للإدارة (ADMIN_EMAIL) في إعدادات الخادم بعد.',
      };
    }

    const cleanVerified = (verifiedEmail || '').trim().toLowerCase();
    if (!emailVerified || !cleanVerified) {
      return {
        ok: false,
        status: 401,
        code: 'EMAIL_NOT_VERIFIED',
        error: 'تعذر التحقق من ملكية البريد الإلكتروني لدى Google.',
      };
    }

    if (cleanVerified !== authorizedEmail) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN_ADMIN_EMAIL',
        error: 'هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.',
      };
    }

    return {
      ok: true,
      email: authorizedEmail,
      token: this.signAdminSessionToken(authorizedEmail, 'google'),
    };
  }

  public loginOwner(
    email: string,
    passwordOrToken: string
  ): { ok: boolean; status?: number; code?: string; error?: string; token?: string; email?: string } {
    const authorizedEmail = this.getAuthorizedAdminEmail();
    if (!authorizedEmail) {
      return {
        ok: false,
        status: 503,
        code: 'ADMIN_EMAIL_NOT_CONFIGURED',
        error: 'لم يتم ضبط البريد الإلكتروني للإدارة (ADMIN_EMAIL) على الخادم بعد.',
      };
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPass = (passwordOrToken || '').trim();
    if (cleanEmail !== authorizedEmail) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN_ADMIN_EMAIL',
        error: 'حساب غير مصرح له بالدخول للوحة الإدارة.',
      };
    }

    const envSecret = this.getEnvAdminPassword();
    if (!envSecret) {
      return {
        ok: false,
        status: 403,
        code: 'PASSWORD_LOGIN_DISABLED',
        error: 'الدخول بكلمة المرور غير مفعل على الخادم. يرجى تسجيل الدخول عبر Google.',
      };
    }

    if (this.timingSafeEqualHex(cleanPass, envSecret)) {
      return { ok: true, email: authorizedEmail, token: this.signAdminSessionToken(authorizedEmail, 'password') };
    }
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      error: 'كلمة المرور أو رمز الوصول غير صحيح.',
    };
  }

  public signAdminSessionToken(email: string, provider: 'google' | 'password' = 'google'): string {
    const cleanEmail = (email || '').trim().toLowerCase();
    const payload = Buffer.from(
      JSON.stringify({
        email: cleanEmail,
        role: 'owner',
        provider,
        exp: Date.now() + 12 * 60 * 60 * 1000,
      })
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', this.authState.hmacSecret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  public verifyAdminSessionToken(
    token?: string | null
  ): { valid: boolean; email?: string; reason?: 'NO_TOKEN' | 'INVALID_TOKEN' | 'ADMIN_EMAIL_NOT_CONFIGURED' | 'FORBIDDEN_ADMIN_EMAIL' } {
    const authorizedEmail = this.getAuthorizedAdminEmail();
    if (!authorizedEmail) {
      return { valid: false, reason: 'ADMIN_EMAIL_NOT_CONFIGURED' };
    }
    if (!token || typeof token !== 'string') return { valid: false, reason: 'NO_TOKEN' };
    const parts = token.split('.');
    if (parts.length !== 2) return { valid: false, reason: 'INVALID_TOKEN' };
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', this.authState.hmacSecret).update(payload).digest('base64url');
    if (!this.timingSafeEqualHex(sig, expectedSig)) return { valid: false, reason: 'INVALID_TOKEN' };
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      const tokenEmail = String(parsed.email || '').trim().toLowerCase();
      if (parsed.role === 'owner' && typeof parsed.exp === 'number' && parsed.exp > Date.now()) {
        if (tokenEmail !== authorizedEmail) {
          return { valid: false, reason: 'FORBIDDEN_ADMIN_EMAIL' };
        }
        return { valid: true, email: authorizedEmail };
      }
    } catch {}
    return { valid: false, reason: 'INVALID_TOKEN' };
  }

  // -----------------------------------------------------------
  // Server-Side Ad Reward Verification (Anti-Fraud / Replay Safe)
  // -----------------------------------------------------------
  public createAdRewardSession(playerId: string, requestedSkinId?: string): {
    ok: boolean;
    error?: string;
    session?: Omit<AdRewardSession, 'used'>;
    cooldownRemainingSec?: number;
  } {
    const ads = this.currentConfig.ads;
    if (!ads.enabled || !ads.rewardedAdsEnabled || !/^ca-pub-\d{10,20}$/.test(ads.adsensePublisherId)) {
      return {
        ok: false,
        error: 'الإعلانات غير مفعلة أو معرف الناشر غير مكتمل بعد.',
      };
    }

    const today = new Date().toISOString().slice(0, 10);
    const usage = this.playerAdUsage.get(playerId);
    if (usage) {
      const elapsedSec = Math.floor((Date.now() - usage.lastRewardAt) / 1000);
      if (elapsedSec < ads.cooldownSeconds) {
        return {
          ok: false,
          error: `يرجى الانتظار ${ads.cooldownSeconds - elapsedSec} ثانية قبل طلب مكافأة إعلانية جديدة.`,
          cooldownRemainingSec: ads.cooldownSeconds - elapsedSec,
        };
      }
      if (usage.dailyDate === today && usage.dailyCount >= ads.dailyCapPerPlayer) {
        return {
          ok: false,
          error: 'تم الوصول للحد اليومي للمكافآت الإعلانية.',
        };
      }
    }

    const skinId = requestedSkinId || ads.rewardedDiceSkinId || this.getDefaultDiceSkinId();
    const sessionId = `ad_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    const nonce = crypto.randomBytes(12).toString('hex');
    const expiresAt = Date.now() + 5 * 60 * 1000;
    const rawToSign = `${sessionId}|${playerId}|${nonce}|${skinId}|${expiresAt}`;
    const signature = crypto.createHmac('sha256', this.authState.hmacSecret).update(rawToSign).digest('hex');

    const record: AdRewardSession = {
      sessionId,
      playerId,
      nonce,
      skinId,
      createdAt: Date.now(),
      expiresAt,
      signature,
      used: false,
    };
    this.adSessions.set(sessionId, record);

    return {
      ok: true,
      session: {
        sessionId: record.sessionId,
        playerId: record.playerId,
        nonce: record.nonce,
        skinId: record.skinId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        signature: record.signature,
      },
    };
  }

  public verifyAndConsumeAdRewardSession(params: {
    sessionId: string;
    playerId: string;
    nonce: string;
    signature: string;
    breakStatus: string;
  }): {
    ok: boolean;
    error?: string;
    rewardType?: 'temp_dice_skin' | 'cosmetic_coins';
    skinId?: string;
    coinsAwarded?: number;
  } {
    const ads = this.currentConfig.ads;
    if (!ads.enabled || !ads.rewardedAdsEnabled) {
      return { ok: false, error: 'نظام المكافآت الإعلانية غير مفعل.' };
    }
    if (params.breakStatus !== 'viewed') {
      return { ok: false, error: 'لم تكتمل مشاهدة الإعلان لمنح المكافأة.' };
    }
    const record = this.adSessions.get(params.sessionId);
    if (!record) {
      return { ok: false, error: 'جلسة الإعلان غير صالحة أو منتهية.' };
    }
    if (record.used) {
      return { ok: false, error: 'تم استخدام هذه الجلسة الإعلانية من قبل.' };
    }
    if (record.playerId !== params.playerId || record.nonce !== params.nonce) {
      return { ok: false, error: 'بيانات التحقق غير مطابقة للجلسة.' };
    }
    if (Date.now() > record.expiresAt) {
      this.adSessions.delete(params.sessionId);
      return { ok: false, error: 'انتهت صلاحية جلسة الإعلان.' };
    }
    const rawToSign = `${record.sessionId}|${record.playerId}|${record.nonce}|${record.skinId}|${record.expiresAt}`;
    const expectedSig = crypto.createHmac('sha256', this.authState.hmacSecret).update(rawToSign).digest('hex');
    if (!this.timingSafeEqualHex(params.signature || '', expectedSig)) {
      return { ok: false, error: 'توقيع الجلسة الإعلانية غير صالح.' };
    }

    // Enforce minimum realistic view elapsed time (at least 2 seconds) to prevent instant synthetic requests
    if (Date.now() - record.createdAt < 2000) {
      return { ok: false, error: 'مدة مشاهدة الإعلان قصيرة جداً للتحقق.' };
    }

    record.used = true;
    const today = new Date().toISOString().slice(0, 10);
    const prev = this.playerAdUsage.get(params.playerId);
    const nextCount = prev && prev.dailyDate === today ? prev.dailyCount + 1 : 1;
    this.playerAdUsage.set(params.playerId, {
      lastRewardAt: Date.now(),
      dailyDate: today,
      dailyCount: nextCount,
    });

    return {
      ok: true,
      rewardType: ads.rewardType,
      skinId: record.skinId,
      coinsAwarded: ads.rewardType === 'cosmetic_coins' ? ads.rewardedCoinsAmount : 0,
    };
  }
}
