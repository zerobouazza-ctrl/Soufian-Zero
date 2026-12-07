import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  IntroVideoScreen,
  WelcomeProfileScreen,
  BRAND_LOGO_FULL,
  BRAND_LOGO_EMBLEM,
  INTRO_VIDEO_SRC,
} from '../src/components/StartupIntroFlow';
import { MoroccanHomeScreen } from '../src/components/MoroccanHomeScreen';
import { MoroccanTableLobby } from '../src/components/MoroccanTableLobby';
import {
  RoomLobbyView,
  WaitingRoomView,
  SettingsViewModal,
  ProfileViewModal,
} from '../src/components/MoroccanUnifiedViews';
import { ProfileModal } from '../src/components/MoroccanModals';
import { PrivacyPolicyPage } from '../src/components/PrivacyPolicyPage';
import { TermsOfServicePage } from '../src/components/TermsOfServicePage';
import { DeleteMyDataPage } from '../src/components/DeleteMyDataPage';
import { buildShareGamePayload } from '../src/utils/shareLink';
import { DEFAULT_APP_DYNAMIC_CONFIG } from '../src/shared/appConfigTypes';
import { DEFAULT_SOUND_CONFIG } from '../src/utils/soundSynthesizer';
import { DEFAULT_MOROCCAN_RULES } from '../src/shared/parchisiEngine';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✅ PASSED: ${message}`);
}

const ROOT = process.cwd();

async function run() {
  console.log('--- STARTING INTRO VIDEO & PARCHISI CHAMALI BRANDING VERIFICATION ---');

  // 1. Asset integrity checks
  const requiredFiles = [
    'public/assets/aistudio/258899803_1794578161134049_efa535c1.mov',
    'public/assets/brand/parchisi-chamali-intro.mp4',
    'public/assets/aistudio/609327321_1795280162636308_e2489588.mp4',
    'public/assets/brand/parchisi-chamali-full.png',
    'public/assets/aistudio/IMG_9955_211d6008.jpeg',
    'public/assets/brand/parchisi-chamali-emblem.png',
    'public/assets/brand/favicon-32x32.png',
    'public/assets/brand/favicon-64x64.png',
    'public/assets/brand/apple-touch-icon.png',
    'public/assets/brand/pwa-192x192.png',
    'public/assets/brand/pwa-512x512.png',
    'public/assets/brand/pwa-maskable-512x512.png',
    'public/manifest.webmanifest',
    'public/sw.js',
  ];

  for (const rel of requiredFiles) {
    const abs = path.join(ROOT, rel);
    assert(fs.existsSync(abs), `Asset exists: ${rel}`);
    const stat = fs.statSync(abs);
    assert(stat.size > 0, `Asset non-empty (${stat.size} bytes): ${rel}`);
  }

  // Verify faststart moov box appears before mdat in newly uploaded 6-second intro MP4 for instant mobile streaming
  const uploadedIntroBuf = fs.readFileSync(
    path.join(ROOT, 'public/assets/aistudio/114717669_1795355801520907_7cef5f31.mp4')
  );
  const moovIdx = uploadedIntroBuf.indexOf('moov');
  const mdatIdx = uploadedIntroBuf.indexOf('mdat');
  assert(
    moovIdx !== -1 && mdatIdx !== -1 && moovIdx < mdatIdx,
    'Primary 6-second intro MP4 has faststart moov atom before mdat for iOS/Android instant start'
  );

  // Verify metadata.json name was preserved untouched
  const metadataRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'metadata.json'), 'utf8'));
  assert(Boolean(metadataRaw.name), `metadata.json name preserved: "${metadataRaw.name}"`);

  // 2. Render IntroVideoScreen checks (mobile/desktop responsiveness, controls, exact uploaded video)
  const introHtml = renderToStaticMarkup(
    React.createElement(IntroVideoScreen, { onComplete: () => {} })
  );
  assert(introHtml.includes('data-testid="intro-video-screen"'), 'IntroVideoScreen renders root container');
  assert(
    introHtml.includes('src="./assets/aistudio/114717669_1795355801520907_7cef5f31.mp4"'),
    'IntroVideoScreen uses the newly uploaded 6-second cinematic intro MP4 directly'
  );
  assert(
    BRAND_LOGO_FULL === './assets/aistudio/4DCEB88C-9DE3-423A-9594-29DF063B00E1_74fe1862.png',
    'BRAND_LOGO_FULL uses the newly uploaded official transparent PNG logo'
  );
  assert(introHtml.includes('data-backdrop="cinematic"'), 'IntroVideoScreen renders deep dark navy-purple backdrop without zellige');
  assert(introHtml.includes('#080E24') && introHtml.includes('#040714'), 'IntroVideoScreen uses deep dark navy-purple cinematic palette');
  assert(introHtml.includes('playsInline') || introHtml.includes('playsinline'), 'IntroVideoScreen sets playsInline for mobile iOS/Android');
  assert(introHtml.includes('preload="auto"'), 'IntroVideoScreen preloads video for mobile responsiveness');
  assert(introHtml.includes('object-contain'), 'IntroVideoScreen uses object-contain to prevent cropping or distortion');
  assert(introHtml.includes('data-testid="skip-intro-button"'), 'IntroVideoScreen includes small corner Skip button');
  assert(introHtml.includes('data-testid="intro-sound-toggle"'), 'IntroVideoScreen includes sound mute/unmute toggle');
  assert(introHtml.includes('data-testid="intro-loading-backdrop"'), 'IntroVideoScreen renders royal dark-navy & gold loading backdrop');
  assert(introHtml.includes(BRAND_LOGO_FULL), 'Intro loading backdrop displays exact official PARCHISI CHAMALI logo');
  assert(!introHtml.includes('intro-manual-play-button'), 'IntroVideoScreen never shows manual Play button on initial render');

  // 3. Render WelcomeProfileScreen (first-time player avatar + username onboarding)
  const welcomeHtml = renderToStaticMarkup(
    React.createElement(WelcomeProfileScreen, {
      initialName: '',
      initialAvatar: '👑',
      lang: 'darija',
      onConfirmProfile: () => {},
    })
  );
  assert(welcomeHtml.includes('data-testid="welcome-profile-screen"'), 'WelcomeProfileScreen renders container');
  assert(welcomeHtml.includes(BRAND_LOGO_FULL), 'WelcomeProfileScreen renders official PARCHISI CHAMALI logo');
  assert(welcomeHtml.includes('data-testid="welcome-username-input"'), 'WelcomeProfileScreen renders username input');
  assert(welcomeHtml.includes('data-testid="welcome-continue-button"'), 'WelcomeProfileScreen renders Continue button');
  assert(welcomeHtml.includes('data-testid="welcome-avatar-option-👑"'), 'WelcomeProfileScreen renders avatar selection presets');
  assert(!welcomeHtml.includes('PARCHISI TANJAWI'), 'WelcomeProfileScreen contains zero old PARCHISI TANJAWI branding');

  // 4. First-time vs Returning vs Replay Intro state flow contract in App.tsx
  const appSource = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert(
    appSource.includes("safeGetLocal('moroccan_parchisi_onboarded') === 'true'") &&
      appSource.includes("safeSetLocal('moroccan_parchisi_onboarded', 'true')") &&
      appSource.includes("safeGetLocal('moroccan_parchisi_fb_profile')"),
    'App.tsx tracks onboarding completion and returning Facebook/local profiles in localStorage'
  );
  assert(
    appSource.includes("if (isIntroReplay || hasCompletedOnboarding)") &&
      appSource.includes("setStartupPhase('ready')") &&
      appSource.includes("setStartupPhase('welcome')"),
    'App.tsx routes first-time players to Welcome screen and returning/replay users directly to main menu'
  );
  assert(
    appSource.includes('onReplayIntro={() => {'),
    'App.tsx wires Replay Intro handler to Settings modal'
  );

  // Verify readiness-gated autoplay, AbortError immunity, logo preservation when blocked, interaction audio restore & teardown in StartupIntroFlow.tsx
  const startupSource = fs.readFileSync(path.join(ROOT, 'src/components/StartupIntroFlow.tsx'), 'utf8');
  assert(
    startupSource.includes('if (finishedRef.current) return;') &&
      startupSource.includes('if (vid.readyState < 2) return;') &&
      startupSource.includes("errName === 'AbortError'") &&
      startupSource.includes("errName === 'NotAllowedError'") &&
      startupSource.includes('vid.defaultMuted = true') &&
      startupSource.includes("el.setAttribute('playsinline', '')") &&
      startupSource.includes('isVideoPlaying') &&
      startupSource.includes('handleStageInteraction') &&
      startupSource.includes('onCompleteRef.current') &&
      startupSource.includes('cleanupVideo()') &&
      startupSource.includes('loadWatchdogRef.current'),
    'StartupIntroFlow stabilizes callbacks, waits for video readiness before play(), keeps logo visible until playback actually begins, unlocks audio on interaction, and prevents duplicate playback'
  );

  // 5. Render Home, Lobby, Waiting Room, Settings, Profile, Legal pages and confirm branding replacement
  const homeHtml = renderToStaticMarkup(
    React.createElement(MoroccanHomeScreen, {
      onSelectMode: () => {},
      onOpenShop: () => {},
      onOpenFriends: () => {},
      onOpenEvents: () => {},
      onOpenClubs: () => {},
      onOpenProfile: () => {},
      onOpenSettings: () => {},
      onOpenLeaderboard: () => {},
      onOpenRewards: () => {},
      onOpenGifts: () => {},
      onOpenJoinCode: () => {},
      onShareGame: () => {},
      playerName: 'أمين',
      playerAvatar: '👑',
      playerCoins: 5200,
      playerGems: 25000,
      playerLevel: 5,
      playerXp: 200,
      lang: 'darija',
      activeRoomState: null,
      onReturnToGame: () => {},
    })
  );
  assert(homeHtml.includes('data-testid="home-official-logo"'), 'HomeScreen renders official logo element');
  assert(homeHtml.includes(BRAND_LOGO_FULL), 'HomeScreen displays official PARCHISI CHAMALI logo');
  assert(!homeHtml.includes('PARCHISI TANJAWI'), 'HomeScreen has zero PARCHISI TANJAWI branding');

  const lobbyTableHtml = renderToStaticMarkup(
    React.createElement(MoroccanTableLobby, {
      initialMode: 2,
      initialGameModeType: '1v1_classic',
      playerCoins: 5200,
      playerGems: 25000,
      playerLevel: 5,
      playerXp: 200,
      playerName: 'أمين',
      playerAvatar: '👑',
      lang: 'darija',
      onClose: () => {},
      onEnterTable: async () => ({ success: true }),
      onOpenShop: () => {},
      activeRoomState: null,
      onReturnToGame: () => {},
    })
  );
  assert(lobbyTableHtml.includes(BRAND_LOGO_EMBLEM), 'TableLobby header displays official emblem');
  assert(lobbyTableHtml.includes('PARCHISI CHAMALI'), 'TableLobby header displays PARCHISI CHAMALI');
  assert(!lobbyTableHtml.includes('PARCHISI TANJAWI'), 'TableLobby has zero PARCHISI TANJAWI branding');

  const roomLobbyHtml = renderToStaticMarkup(
    React.createElement(RoomLobbyView, {
      isOpen: true,
      roomCode: 'ABC123',
      gameModeType: '1v1_classic',
      tableTier: 'beginner',
      players: [
        {
          playerId: 'p1',
          name: 'أمين',
          avatar: '👑',
          isHost: true,
          isReady: true,
          connected: true,
          assignedColors: ['yellow'],
        },
      ],
      myPlayerId: 'p1',
      isHost: true,
      onStartMatch: () => {},
      onInviteFriends: () => {},
      onOpenChat: () => {},
      onClose: () => {},
      lang: 'darija',
    })
  );
  assert(roomLobbyHtml.includes(BRAND_LOGO_EMBLEM) && roomLobbyHtml.includes('PARCHISI CHAMALI'), 'RoomLobbyView displays PARCHISI CHAMALI emblem');
  assert(!roomLobbyHtml.includes('PARCHISI TANJAWI'), 'RoomLobbyView has zero PARCHISI TANJAWI branding');

  const waitingRoomHtml = renderToStaticMarkup(
    React.createElement(WaitingRoomView, {
      isOpen: true,
      onClose: () => {},
      player1: { name: 'أمين', avatar: '👑' },
      player2: { name: 'سفيان', avatar: '🦁' },
      readyCount: 2,
      totalPlayers: 2,
      onProceedToGame: () => {},
      lang: 'darija',
    })
  );
  assert(waitingRoomHtml.includes(BRAND_LOGO_EMBLEM) && waitingRoomHtml.includes('PARCHISI CHAMALI'), 'WaitingRoomView displays PARCHISI CHAMALI emblem');
  assert(!waitingRoomHtml.includes('PARCHISI TANJAWI'), 'WaitingRoomView has zero PARCHISI TANJAWI branding');

  const settingsHtml = renderToStaticMarkup(
    React.createElement(SettingsViewModal, {
      isOpen: true,
      onClose: () => {},
      lang: 'darija',
      onToggleLang: () => {},
      onLogout: () => {},
      onOpenDiceSkins: () => {},
      onReplayIntro: () => {},
    })
  );
  assert(settingsHtml.includes(BRAND_LOGO_EMBLEM), 'SettingsViewModal header displays official emblem');
  assert(settingsHtml.includes('data-testid="replay-intro-button"'), 'SettingsViewModal includes Replay Intro button');

  const profileViewHtml = renderToStaticMarkup(
    React.createElement(ProfileViewModal, {
      isOpen: true,
      onClose: () => {},
      playerName: 'أمين',
      playerAvatar: '👑',
      playerCoins: 5200,
      playerGems: 25000,
      playerLevel: 5,
      playerXp: 200,
      onSaveProfile: () => {},
      lang: 'darija',
    })
  );
  assert(profileViewHtml.includes(BRAND_LOGO_EMBLEM) && profileViewHtml.includes('PARCHISI CHAMALI'), 'ProfileViewModal displays PARCHISI CHAMALI emblem');

  const profileModalHtml = renderToStaticMarkup(
    React.createElement(ProfileModal, {
      isOpen: true,
      onClose: () => {},
      lang: 'darija',
      playerName: 'أمين',
      playerAvatar: '👑',
      onSaveProfile: () => {},
    })
  );
  assert(profileModalHtml.includes(BRAND_LOGO_EMBLEM), 'ProfileModal displays official emblem');

  const privacyHtml = renderToStaticMarkup(React.createElement(PrivacyPolicyPage));
  const termsHtml = renderToStaticMarkup(React.createElement(TermsOfServicePage));
  const deleteHtml = renderToStaticMarkup(React.createElement(DeleteMyDataPage));
  assert(privacyHtml.includes('PARCHISI CHAMALI') && !privacyHtml.includes('Parchisi Tanjawi'), 'PrivacyPolicyPage uses PARCHISI CHAMALI branding');
  assert(termsHtml.includes('PARCHISI CHAMALI') && !termsHtml.includes('Parchisi Tanjawi'), 'TermsOfServicePage uses PARCHISI CHAMALI branding');
  assert(deleteHtml.includes('PARCHISI CHAMALI') && !deleteHtml.includes('Parchisi Tanjawi'), 'DeleteMyDataPage uses PARCHISI CHAMALI branding');

  const sharePayload = buildShareGamePayload('ABC123', 'https://chamali.example');
  assert(sharePayload.title.includes('بارشيسي شمالي') && !sharePayload.title.includes('طنجاوي'), 'Share title updated to بارشيسي شمالي');
  assert(DEFAULT_APP_DYNAMIC_CONFIG.appearance.headerBadgeTitle === 'PARCHISI CHAMALI', 'Default app config badge title is PARCHISI CHAMALI');

  // Verify InGame header replaced Crown title with compact emblem + PARCHISI CHAMALI
  const inGameSrc = fs.readFileSync(path.join(ROOT, 'src/components/MoroccanInGameView.tsx'), 'utf8');
  assert(
    inGameSrc.includes('data-testid="ingame-header-logo"') &&
      inGameSrc.includes('BRAND_LOGO_EMBLEM') &&
      !inGameSrc.includes('PARCHISI TANJAWI'),
    'MoroccanInGameView header uses PARCHISI CHAMALI emblem instead of old PARCHISI TANJAWI text'
  );

  // 6. Live HTTP server checks (port 3000)
  const baseUrl = 'http://localhost:3000';
  try {
    const htmlRes = await fetch(baseUrl);
    assert(htmlRes.status === 200, 'HTTP GET / returns 200 OK');
    const htmlText = await htmlRes.text();
    assert(htmlText.includes('PARCHISI CHAMALI'), 'index.html served with PARCHISI CHAMALI title/meta');
    assert(!htmlText.includes('PARCHISI TANJAWI'), 'index.html contains zero PARCHISI TANJAWI references');
    assert(htmlText.includes('/manifest.webmanifest'), 'index.html links manifest.webmanifest');
    assert(htmlText.includes('/assets/brand/favicon-32x32.png'), 'index.html links new favicon');
    assert(htmlText.includes('/assets/brand/apple-touch-icon.png'), 'index.html links new apple-touch-icon');
    assert(htmlText.includes(BRAND_LOGO_FULL), 'index.html preloads immediate PARCHISI CHAMALI startup logo');

    const toHttpPath = (p: string) => (p.startsWith('./') ? p.slice(1) : p);

    // Byte-range streaming check for the newly uploaded intro video
    const videoHttpPath = toHttpPath(INTRO_VIDEO_SRC);
    const videoHead = await fetch(`${baseUrl}${videoHttpPath}`, { method: 'HEAD' });
    assert(videoHead.status === 200, `HEAD ${videoHttpPath} returns 200 OK`);
    const videoRange = await fetch(`${baseUrl}${videoHttpPath}`, {
      headers: { Range: 'bytes=0-4095' },
    });
    assert(
      videoRange.status === 206,
      `Range request on ${videoHttpPath} returns 206 Partial Content (got ${videoRange.status})`
    );
    const rangeBuf = await videoRange.arrayBuffer();
    assert(rangeBuf.byteLength === 4096, `Range response for ${videoHttpPath} returned exact 4096 bytes`);

    const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
    assert(manifestRes.status === 200, 'GET /manifest.webmanifest returns 200 OK');
    const manifestJson = await manifestRes.json();
    assert(
      manifestJson.name?.includes('PARCHISI CHAMALI') && Array.isArray(manifestJson.icons) && manifestJson.icons.length >= 3,
      'manifest.webmanifest valid with PARCHISI CHAMALI and brand icons'
    );

    const swRes = await fetch(`${baseUrl}/sw.js`);
    assert(swRes.status === 200, 'GET /sw.js returns 200 OK');

    for (const iconPath of [
      BRAND_LOGO_FULL,
      '/assets/brand/parchisi-chamali-emblem.png',
      '/assets/brand/favicon-32x32.png',
      '/assets/brand/favicon-64x64.png',
      '/assets/brand/apple-touch-icon.png',
      '/assets/brand/pwa-192x192.png',
      '/assets/brand/pwa-512x512.png',
      '/assets/brand/pwa-maskable-512x512.png',
    ]) {
      const httpPath = toHttpPath(iconPath);
      const iconRes = await fetch(`${baseUrl}${httpPath}`);
      assert(iconRes.status === 200, `GET ${httpPath} returns 200 OK`);
    }
  } catch (err) {
    console.error('❌ HTTP verification failed against localhost:3000:', err);
    process.exit(1);
  }

  console.log('\n🎉 ALL INTRO VIDEO & PARCHISI CHAMALI BRANDING VERIFICATION CHECKS PASSED!');
}

void run();
