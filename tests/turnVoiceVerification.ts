import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { io as createClient, Socket } from 'socket.io-client';
import {
  generateRoomTurnCredentials,
  buildMeteredIceServers,
} from '../src/shared/turnCredentialsService.ts';

const SERVER_URL = 'http://localhost:3000';

console.log('===================================================================');
console.log('🧪 RUNNING METERED.CA TURN & WEBRTC VOICE CHAT VERIFICATION');
console.log('===================================================================');

async function runTests() {
  // ============================================================================
  // 1. VERIFY REMOVAL OF CLOUDFLARE & VITE_TURN_CREDENTIAL REFERENCES
  // ============================================================================
  console.log('\n--- 1. Verifying Removal of Cloudflare & VITE_TURN_CREDENTIAL References ---');
  const filesToCheck = [
    '.env.example',
    'server.ts',
    'src/shared/turnCredentialsService.ts',
    'src/components/VoiceChatBar.tsx',
  ];

  const forbiddenTokens = [
    'CLOUDFLARE_TURN_KEY_ID',
    'CLOUDFLARE_TURN_API_TOKEN',
    'TURN_SHARED_SECRET',
    'VITE_TURN_CREDENTIAL',
    'VITE_TURN_USERNAME',
    'cloudflare.com',
  ];

  for (const relPath of filesToCheck) {
    const content = fs.readFileSync(path.join(process.cwd(), relPath), 'utf-8');
    for (const token of forbiddenTokens) {
      assert.equal(
        content.includes(token),
        false,
        `File ${relPath} must NOT contain forbidden token "${token}"`
      );
    }
  }
  console.log('✓ All Cloudflare TURN and VITE_TURN_CREDENTIAL references have been removed.');

  // ============================================================================
  // 2. VERIFY METERED.CA ICE SERVERS ARRAY GENERATION
  // ============================================================================
  console.log('\n--- 2. Verifying Complete Metered.ca ICE Servers Array Generation ---');
  const meteredResult = await generateRoomTurnCredentials({
    roomCode: 'TANGER1',
    playerId: 'p1',
    ttlSeconds: 3600,
    env: {
      NODE_ENV: 'test',
      TURN_URL: 'turn:global.relay.metered.ca:443',
      TURN_USERNAME: 'metered_test_user',
      TURN_CREDENTIAL: 'metered_test_credential',
    },
  });

  assert.equal(meteredResult.provider, 'metered_turn');
  assert.equal(meteredResult.turnConfigured, true);
  assert.equal(meteredResult.missingCredentials.length, 0);

  const allUrls = meteredResult.iceServers.flatMap((s) =>
    Array.isArray(s.urls) ? s.urls : [s.urls]
  );
  assert.ok(
    allUrls.includes('stun:stun.relay.metered.ca:80'),
    'Metered ICE servers must include stun:stun.relay.metered.ca:80'
  );
  assert.ok(
    allUrls.includes('turn:global.relay.metered.ca:80'),
    'Metered ICE servers must include turn:global.relay.metered.ca:80 (UDP 80)'
  );
  assert.ok(
    allUrls.includes('turn:global.relay.metered.ca:80?transport=tcp'),
    'Metered ICE servers must include turn:global.relay.metered.ca:80?transport=tcp (TCP 80)'
  );
  assert.ok(
    allUrls.includes('turn:global.relay.metered.ca:443'),
    'Metered ICE servers must include turn:global.relay.metered.ca:443 (UDP 443)'
  );
  assert.ok(
    allUrls.includes('turns:global.relay.metered.ca:443?transport=tcp'),
    'Metered ICE servers must include turns:global.relay.metered.ca:443?transport=tcp (TLS 443)'
  );

  const turnEntries = meteredResult.iceServers.filter((s) => Boolean(s.username && s.credential));
  assert.ok(turnEntries.length >= 4, 'All 4 Metered TURN transports must carry username and credential');
  for (const entry of turnEntries) {
    assert.equal(entry.username, 'metered_test_user');
    assert.equal(entry.credential, 'metered_test_credential');
  }

  // Verify missing credentials check only reports TURN_URL, TURN_USERNAME, TURN_CREDENTIAL
  const missingResult = await generateRoomTurnCredentials({
    roomCode: 'TANGER1',
    playerId: 'p1',
    env: { NODE_ENV: 'test' },
  });
  assert.equal(missingResult.provider, 'stun_only_missing_turn_env');
  assert.equal(missingResult.turnConfigured, false);
  assert.deepEqual(missingResult.missingCredentials, [
    'TURN_URL',
    'TURN_USERNAME',
    'TURN_CREDENTIAL',
  ]);
  console.log('✓ Complete Metered.ca ICE servers array & missing-env diagnostics verified.');

  // ============================================================================
  // 3. LIVE MULTIPLAYER ROOM JOIN, METERED TURN PROVISIONING & SIGNALING
  // ============================================================================
  console.log('\n--- 3. Testing Live Server Metered.ca TURN Provisioning & Cross-Network Voice Relay ---');

  const client1: Socket = createClient(SERVER_URL, {
    path: '/api/socket',
    transports: ['websocket'],
    query: { localOnly: 'true' },
  });
  const client2: Socket = createClient(SERVER_URL, {
    path: '/api/socket',
    transports: ['websocket'],
    query: { localOnly: 'true' },
  });

  try {
    await Promise.all([
      new Promise<void>((res, rej) => {
        client1.once('connect', () => res());
        client1.once('connect_error', rej);
      }),
      new Promise<void>((res, rej) => {
        client2.once('connect', () => res());
        client2.once('connect_error', rej);
      }),
    ]);

    const p1Id = `netA_p1_${Date.now()}`;
    const p2Id = `netB_p2_${Date.now()}`;

    // Player 1 creates a room and receives both room_state and voice_ice_servers
    const p1IceOnCreatePromise = new Promise<any>((resolve) => {
      client1.once('voice_ice_servers', resolve);
    });
    const roomCreatedPromise = new Promise<string>((resolve) => {
      client1.once('room_state', (payload: any) => {
        resolve(payload.state.roomCode);
      });
    });

    client1.emit('create_room', {
      playerId: p1Id,
      playerName: 'لاعب الشبكة A',
      mode: 2,
    });

    const roomCode = await roomCreatedPromise;
    const p1IceEvent = await p1IceOnCreatePromise;
    assert.equal(p1IceEvent.roomCode, roomCode);
    assert.ok(Array.isArray(p1IceEvent.iceServers) && p1IceEvent.iceServers.length > 0);
    console.log(`✓ Player 1 created room ${roomCode} and received Metered ICE servers (provider: ${p1IceEvent.provider}).`);

    // Player 2 joins the room and receives voice_ice_servers
    const p2IceOnJoinPromise = new Promise<any>((resolve) => {
      client2.once('voice_ice_servers', resolve);
    });
    const p2JoinedPromise = new Promise<void>((resolve, reject) => {
      client2.once('room_joined_ack', (ack: any) => {
        if (ack.success) resolve();
        else reject(new Error('Failed to join room'));
      });
    });

    client2.emit('join_room', {
      roomCode,
      playerId: p2Id,
      playerName: 'لاعب الشبكة B',
    });

    await p2JoinedPromise;
    const p2IceEvent = await p2IceOnJoinPromise;
    assert.equal(p2IceEvent.roomCode, roomCode);
    assert.ok(Array.isArray(p2IceEvent.iceServers) && p2IceEvent.iceServers.length > 0);
    console.log(`✓ Player 2 joined room ${roomCode} and received Metered ICE servers.`);

    // Test HTTP POST /api/voice/turn-credentials authorization and live Metered credentials
    const authTurnResp = await fetch(`${SERVER_URL}/api/voice/turn-credentials?localOnly=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode, playerId: p1Id }),
    });
    assert.equal(authTurnResp.status, 200);
    const authTurnData = await authTurnResp.json();
    assert.equal(authTurnData.success, true);
    assert.equal(authTurnData.provider, 'metered_turn', 'Live server must use metered_turn provider');
    assert.equal(authTurnData.turnConfigured, true, 'Live server must report turnConfigured: true');
    assert.equal(authTurnData.missingCredentials.length, 0, 'No missing TURN credentials on live server');

    const liveUrls = authTurnData.iceServers.flatMap((s: any) =>
      Array.isArray(s.urls) ? s.urls : [s.urls]
    );
    assert.ok(liveUrls.includes('stun:stun.relay.metered.ca:80'));
    assert.ok(liveUrls.includes('turn:global.relay.metered.ca:80'));
    assert.ok(liveUrls.includes('turn:global.relay.metered.ca:80?transport=tcp'));
    assert.ok(liveUrls.includes('turn:global.relay.metered.ca:443'));
    assert.ok(liveUrls.includes('turns:global.relay.metered.ca:443?transport=tcp'));

    // Unauthorized outsider must be rejected with 403
    const outsiderResp = await fetch(`${SERVER_URL}/api/voice/turn-credentials?localOnly=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode, playerId: 'outsider_not_in_room' }),
    });
    assert.equal(outsiderResp.status, 403);
    console.log('✓ Live HTTP /api/voice/turn-credentials verified with active Metered.ca credentials.');

    // Both players join voice chat and exchange SDP & Metered TURN relay ICE candidates
    const p1VoicePeersPromise = new Promise<any>((resolve) => {
      client1.once('voice_peers', resolve);
    });
    client1.emit('voice_join', { roomCode, playerId: p1Id });
    const p1PeersPayload = await p1VoicePeersPromise;
    assert.equal(p1PeersPayload.turnConfigured, true);

    const p2VoicePeersPromise = new Promise<any>((resolve) => {
      client2.once('voice_peers', resolve);
    });
    const p1PeerJoinedPromise = new Promise<any>((resolve) => {
      client1.once('voice_peer_joined', resolve);
    });
    client2.emit('voice_join', { roomCode, playerId: p2Id });

    await Promise.all([p2VoicePeersPromise, p1PeerJoinedPromise]);

    const p1SignalReceived = new Promise<any>((resolve) => {
      client1.once('voice_signal', resolve);
    });
    client2.emit('voice_signal', {
      roomCode,
      targetSocketId: client1.id,
      targetPlayerId: p1Id,
      fromPlayerId: p2Id,
      fromName: 'لاعب الشبكة B',
      signal: {
        type: 'candidate',
        candidate: {
          candidate:
            'candidate:4 1 UDP 41885439 159.223.100.10 54321 typ relay raddr 41.140.10.20 rport 61234',
          sdpMid: '0',
          sdpMLineIndex: 0,
        },
      },
    });

    const relayedSignal = await p1SignalReceived;
    assert.equal(relayedSignal.fromPlayerId, p2Id);
    assert.ok(String(relayedSignal.signal?.candidate?.candidate).includes('typ relay'));
    console.log('✓ Cross-network Metered TURN relay ICE candidate signaling verified.');
  } finally {
    client1.disconnect();
    client2.disconnect();
  }

  console.log('\n===================================================================');
  console.log('✅ ALL METERED.CA TURN SERVER & WEBRTC VOICE CHAT TESTS PASSED!');
  console.log('===================================================================');
}

runTests().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
