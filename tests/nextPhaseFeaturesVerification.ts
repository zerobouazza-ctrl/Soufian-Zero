import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { io as createClient, Socket } from 'socket.io-client';
import { AddressInfo } from 'node:net';

// Prevent startServer auto-boot before we invoke it explicitly
process.env.NODE_ENV = 'test';

import { startServer, appConfigStore, rooms } from '../server.ts';

function waitForEvent<T = any>(socket: Socket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timed out waiting for socket event "${event}"`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

async function run() {
  console.log('🧪 Running Next Phase Features End-to-End Backend Verification...');

  const snapshotConfig = appConfigStore.getPublicConfig();
  const adminAuthPath = path.join(process.cwd(), '.data', '.admin_auth.json');
  const adminAuthBackup = fs.existsSync(adminAuthPath) ? fs.readFileSync(adminAuthPath, 'utf-8') : null;

  const { httpServer, io } = await startServer({ port: 0, skipVite: true });
  const port = (httpServer.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const createdUploadFiles: string[] = [];

  try {
    // 1. Verify /api/config returns persistent default dynamicConfig & ads disabled by default
    const cfgResp = await fetch(`${baseUrl}/api/config`);
    assert.equal(cfgResp.status, 200);
    const cfgJson = (await cfgResp.json()) as any;
    assert.ok(cfgJson.dynamicConfig, 'dynamicConfig should be returned by /api/config');
    assert.equal(cfgJson.dynamicConfig.ads.enabled, false, 'Ads MUST be disabled by default');
    assert.ok(cfgJson.dynamicConfig.diceSkins.length >= 4, 'Default dice skins loaded');
    console.log('✅ 1. /api/config defaults verified (Ads strictly disabled by default).');

    // 2. Owner Admin Auth protection & independent ADMIN_EMAIL verification
    const unauthAdminResp = await fetch(`${baseUrl}/api/admin/config`);
    assert.equal(unauthAdminResp.status, 401, 'Unauthenticated access to /api/admin/config must return 401');

    // Open self-setup must be permanently disabled (first visitor cannot hijack admin access)
    const disabledSetup = await fetch(`${baseUrl}/api/admin/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'attacker@example.com', password: 'password123' }),
    });
    assert.equal(disabledSetup.status, 403, 'Open admin setup must be disabled with 403');

    const prevAdminEmail = process.env.ADMIN_EMAIL;
    const ownerEmail = (prevAdminEmail || 'owner.custom.admin@gmail.com').trim().toLowerCase();
    process.env.ADMIN_EMAIL = ownerEmail;

    const authStatusResp = await fetch(`${baseUrl}/api/admin/auth/status`);
    const authStatus = (await authStatusResp.json()) as any;
    assert.equal(authStatus.configured, true);
    assert.equal('ownerEmailHint' in authStatus, false, 'Must not leak ownerEmailHint');

    // Wrong email must fail
    const wrongEmailLogin = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'attacker@gmail.com', password: 'any_password' }),
    });
    assert.equal(wrongEmailLogin.status, 403);

    const adminToken = appConfigStore.signAdminSessionToken(ownerEmail, 'google');
    console.log('✅ 2. Owner Admin Auth isolation, disabled setup, & 401/403 protection verified.');

    // 3. Admin Upload (valid PNG magic bytes vs invalid payload) & Config Update + Rollback
    // Minimal 1x1 valid PNG
    const validPngBase64 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

    const invalidUpload = await fetch(`${baseUrl}/api/admin/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        category: 'dice',
        dataUrlOrBase64: 'data:image/png;base64,not_a_real_png',
      }),
    });
    assert.equal(invalidUpload.status, 400, 'Spoofed PNG payload must be rejected by magic bytes validator');

    const uploadResp = await fetch(`${baseUrl}/api/admin/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        category: 'dice',
        dataUrlOrBase64: validPngBase64,
      }),
    });
    assert.equal(uploadResp.status, 200);
    const uploadJson = (await uploadResp.json()) as any;
    assert.ok(uploadJson.url.startsWith('/api/assets/uploads/'));
    createdUploadFiles.push(uploadJson.filename);

    const servedAsset = await fetch(`${baseUrl}${uploadJson.url}`);
    assert.equal(servedAsset.status, 200, 'Uploaded asset must be served over /api/assets/uploads/:filename');

    // Attempt to enable ads WITHOUT a valid ca-pub ID -> safety gate must keep enabled=false!
    const badAdsPut = await fetch(`${baseUrl}/api/admin/config`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        note: 'Test ads safety gate',
        config: {
          ads: {
            ...snapshotConfig.ads,
            enabled: true,
            adsensePublisherId: 'invalid-pub-id',
          },
        },
      }),
    });
    const badAdsJson = (await badAdsPut.json()) as any;
    assert.equal(badAdsJson.config.ads.enabled, false, 'Safety gate must force ads.enabled=false if publisher ID invalid');

    // Valid Ads config update
    const validAdsPut = await fetch(`${baseUrl}/api/admin/config`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        note: 'Enable rewarded ads with valid publisher ID',
        config: {
          ads: {
            ...snapshotConfig.ads,
            enabled: true,
            rewardedAdsEnabled: true,
            adsensePublisherId: 'ca-pub-1234567890123456',
            cooldownSeconds: 30,
          },
        },
      }),
    });
    const validAdsJson = (await validAdsPut.json()) as any;
    assert.equal(validAdsJson.config.ads.enabled, true);
    const prevVersion = snapshotConfig.version;

    // Rollback to snapshot version
    const rollbackResp = await fetch(`${baseUrl}/api/admin/rollback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ version: prevVersion }),
    });
    assert.equal(rollbackResp.status, 200);
    const rollbackJson = (await rollbackResp.json()) as any;
    assert.equal(rollbackJson.config.ads.enabled, snapshotConfig.ads.enabled);
    console.log('✅ 3. Admin Upload, Magic-Bytes Rejection, Ads Publisher Safety Gate & Rollback verified.');

    // 4. Phase 6 Server-Side Ad Reward Verification (anti-replay, min-duration, cooldown)
    // Re-enable valid ads momentarily for reward session test
    await fetch(`${baseUrl}/api/admin/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        config: {
          ads: {
            ...snapshotConfig.ads,
            enabled: true,
            rewardedAdsEnabled: true,
            adsensePublisherId: 'ca-pub-1234567890123456',
            cooldownSeconds: 30,
            rewardType: 'temp_dice_skin',
            rewardedDiceSkinId: 'sultan_amethyst',
          },
        },
      }),
    });

    const adPlayerId = `test-ad-player-${Date.now()}`;
    const sesResp = await fetch(`${baseUrl}/api/ads/reward-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: adPlayerId, skinId: 'sultan_amethyst' }),
    });
    assert.equal(sesResp.status, 200);
    const { session } = (await sesResp.json()) as any;

    // Immediate synthetic verify (<2s) or wrong breakStatus must fail
    const tooFastResp = await fetch(`${baseUrl}/api/ads/verify-reward`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...session, breakStatus: 'dismissed' }),
    });
    assert.equal(tooFastResp.status, 400);

    // Wait 2.1s for realistic view elapsed check
    await new Promise((r) => setTimeout(r, 2100));
    const okAdResp = await fetch(`${baseUrl}/api/ads/verify-reward`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...session, breakStatus: 'viewed' }),
    });
    assert.equal(okAdResp.status, 200);
    const okAdJson = (await okAdResp.json()) as any;
    assert.equal(okAdJson.user.tempDiceSkinId, 'sultan_amethyst');

    // Replay attack must fail
    const replayResp = await fetch(`${baseUrl}/api/ads/verify-reward`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...session, breakStatus: 'viewed' }),
    });
    assert.equal(replayResp.status, 400);
    console.log('✅ 4. Ad Reward Verification (signed nonce, breakStatus, min elapsed, anti-replay) verified.');

    // Restore original config before Socket.IO multiplayer checks
    appConfigStore.updateConfig(snapshotConfig, 'Restore test baseline', 'test');

    // 5. Phase 2 & 3 Socket.IO Multiplayer:
    //    - Dice Skin unlock (permanent + temp 1-roll consumption)
    //    - Mid-match invite join into bot seat without interrupting turn
    //    - Full room spectator & next-match queue promotion on restart
    const hostId = `host-${Date.now()}`;
    const guestId = `guest-${Date.now()}`;
    const friend3Id = `friend3-${Date.now()}`;

    const hostSock = createClient(baseUrl, { path: '/api/socket', transports: ['websocket'], query: { localOnly: 'true' } });
    const guestSock = createClient(baseUrl, { path: '/api/socket', transports: ['websocket'], query: { localOnly: 'true' } });
    const friend3Sock = createClient(baseUrl, { path: '/api/socket', transports: ['websocket'], query: { localOnly: 'true' } });

    await Promise.all([
      waitForEvent(hostSock, 'connect'),
      waitForEvent(guestSock, 'connect'),
      waitForEvent(friend3Sock, 'connect'),
    ]);

    // Unlock permanent skin & temp 1-roll skin for host via API
    const permUnlock = await fetch(`${baseUrl}/api/skins/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: hostId,
        skinId: 'atlas_sapphire',
        currency: 'coins',
        unlockType: 'permanent',
      }),
    });
    assert.equal(permUnlock.status, 200);

    const tempUnlock = await fetch(`${baseUrl}/api/skins/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: hostId,
        skinId: 'sultan_amethyst',
        currency: 'coins',
        unlockType: 'temp',
      }),
    });
    assert.equal(tempUnlock.status, 200);
    const tempJson = (await tempUnlock.json()) as any;
    assert.equal(tempJson.tempDiceSkinId, 'sultan_amethyst');

    const createAck = waitForEvent<{ state: any }>(hostSock, 'room_state');
    hostSock.emit('create_room', {
      playerId: hostId,
      playerName: 'HostPlayer',
      mode: 2,
    });
    const { state: createdState } = await createAck;
    const roomCode = createdState.roomCode;
    assert.ok(roomCode);
    assert.equal(createdState.players[0].equippedDiceSkinId, 'atlas_sapphire');
    assert.equal(createdState.players[0].tempDiceSkinId, 'sultan_amethyst');

    // Start game with bot seat in 2P mode so match is PLAYING with a replaceable bot seat
    const startAck = waitForEvent<{ state: any }>(hostSock, 'room_state');
    hostSock.emit('start_game', { roomCode, playerId: hostId, fillWithBots: true });
    const { state: startedState } = await startAck;
    assert.equal(startedState.status, 'PLAYING');

    // Roll dice with host -> should broadcast temporary 1-roll skin 'sultan_amethyst', then clear tempDiceSkinId!
    const hostDiceAnimPromise = waitForEvent<any>(hostSock, 'dice_rolled_animated');
    hostSock.emit('roll_dice', { roomCode, playerId: hostId, forcedValue: 4 });
    const hostDiceAnim = await hostDiceAnimPromise;
    assert.equal(hostDiceAnim.diceSkinId, 'sultan_amethyst', 'First roll must broadcast 1-roll temp skin');

    // Verify user profile tempDiceSkinId was consumed & next roll uses equipped 'atlas_sapphire'
    const skinsAfterRoll = await (await fetch(`${baseUrl}/api/skins/state?playerId=${hostId}`)).json() as any;
    assert.equal(skinsAfterRoll.tempDiceSkinId, null, '1-roll temp skin must auto-clear after roll');
    assert.equal(skinsAfterRoll.equippedDiceSkinId, 'atlas_sapphire');

    // Friend (guestSock) enters code MID-MATCH -> seamlessly replaces bot seat without resetting board/turn!
    const roomBeforeJoin = rooms.get(roomCode)!;
    const turnSeqBeforeJoin = roomBeforeJoin.currentTurnIndex;
    const diceBeforeJoin = roomBeforeJoin.diceRoll;

    const guestJoinedAck = waitForEvent<any>(guestSock, 'room_joined_ack');
    guestSock.emit('join_room', {
      roomCode,
      playerId: guestId,
      playerName: 'LateFriend',
    });
    const guestAck = await guestJoinedAck;
    assert.equal(guestAck.success, true);
    assert.equal(rooms.get(roomCode)!.currentTurnIndex, turnSeqBeforeJoin, 'Mid-match join must not reset active turn');
    assert.equal(rooms.get(roomCode)!.diceRoll, diceBeforeJoin, 'Mid-match join must not clear active roll');
    assert.equal(rooms.get(roomCode)!.players.some((p) => p.playerId === guestId && !p.isBot), true);

    // Now room has 2/2 human players (FULL). 3rd friend tries to join -> receives room_join_options!
    const optionsPromise = waitForEvent<any>(friend3Sock, 'room_join_options');
    friend3Sock.emit('join_room', {
      roomCode,
      playerId: friend3Id,
      playerName: 'ThirdFriend',
    });
    const joinOpts = await optionsPromise;
    assert.equal(joinOpts.canSpectate, true);
    assert.equal(joinOpts.canQueueNextMatch, true);

    // Friend 3 chooses Queue for Next Match
    const qAckPromise = waitForEvent<any>(friend3Sock, 'queued_for_next_match');
    friend3Sock.emit('join_next_match_queue', {
      roomCode,
      playerId: friend3Id,
      playerName: 'ThirdFriend',
    });
    const qAck = await qAckPromise;
    assert.equal(qAck.success, true);
    assert.equal(qAck.position, 1);
    assert.equal(qAck.queuedCount, 1);
    assert.equal(rooms.get(roomCode)!.queuedPlayers?.length, 1);

    // If guest disconnects/becomes bot and host restarts game -> ThirdFriend gets promoted!
    guestSock.emit('leave_room', { roomCode, playerId: guestId });
    await new Promise((r) => setTimeout(r, 150));

    const promotedPromise = waitForEvent<any>(friend3Sock, 'room_joined_ack');
    hostSock.emit('restart_game', { roomCode, playerId: hostId });
    const promotedAck = await promotedPromise;
    assert.equal(promotedAck.promotedFromQueue, true, 'Queued player must be promoted into open seat on rematch');

    hostSock.disconnect();
    guestSock.disconnect();
    friend3Sock.disconnect();
    rooms.delete(roomCode);

    console.log('✅ 5. Phase 2 Dice Skins + Phase 3 Mid-Match Join, Full-Room Options, Spectator & Queue Promotion verified.');
    console.log('🎉 ALL NEXT PHASE BACKEND VERIFICATION CHECKS PASSED!');
  } finally {
    if (adminAuthBackup !== null) {
      try { fs.writeFileSync(adminAuthPath, adminAuthBackup, 'utf-8'); } catch {}
    } else if (fs.existsSync(adminAuthPath)) {
      try { fs.unlinkSync(adminAuthPath); } catch {}
    }
    // Cleanup uploaded test files
    for (const f of createdUploadFiles) {
      const p = path.join(process.cwd(), '.data', 'uploads', f);
      if (fs.existsSync(p)) {
        try { fs.unlinkSync(p); } catch {}
      }
    }
    io.close();
    httpServer.close();
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Verification failed:', err);
    process.exit(1);
  });
