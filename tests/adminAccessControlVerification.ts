import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';

import { startServer, appConfigStore, rooms, getOrCreateUserProfile, processPaidTableEntry } from '../server.ts';

async function run() {
  console.log('🧪 Running Independent ADMIN_EMAIL & Admin Dashboard Access Control Verification...');

  const usersPath = path.join(process.cwd(), '.data', 'users.json');
  const roomsPath = path.join(process.cwd(), '.data', 'rooms.json');
  const configPath = path.join(process.cwd(), '.data', 'appConfig.json');
  const historyPath = path.join(process.cwd(), '.data', 'appConfigHistory.json');

  const usersBackup = fs.existsSync(usersPath) ? fs.readFileSync(usersPath, 'utf-8') : null;
  const roomsBackup = fs.existsSync(roomsPath) ? fs.readFileSync(roomsPath, 'utf-8') : null;
  const configBackup = fs.existsSync(configPath) ? fs.readFileSync(configPath, 'utf-8') : null;
  const historyBackup = fs.existsSync(historyPath) ? fs.readFileSync(historyPath, 'utf-8') : null;

  const originalAdminEmail = process.env.ADMIN_EMAIL;
  const originalAdminPass = process.env.ADMIN_PASSWORD;

  const { httpServer } = await startServer({ port: 0, skipVite: true });
  const port = (httpServer.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Default ADMIN_EMAIL resolves strictly to zerobouazza@gmail.com when env var is unset,
    //    never exposes email hints, blocks open setup, and rejects xuongthit643@gmail.com & other accounts
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;

    assert.equal(
      appConfigStore.getAuthorizedAdminEmail(),
      'zerobouazza@gmail.com',
      'Default backend authorized admin email must be zerobouazza@gmail.com'
    );

    const statusDefault = await (await fetch(`${baseUrl}/api/admin/auth/status`)).json() as any;
    assert.equal(statusDefault.configured, true);
    assert.equal('ownerEmailHint' in statusDefault, false, 'Must not expose any email hint');

    const openSetupAttempt = await fetch(`${baseUrl}/api/admin/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'firstvisitor@gmail.com', password: 'password123' }),
    });
    assert.equal(openSetupAttempt.status, 403, 'First visitor setup must be blocked (403)');

    // Reject xuongthit643@gmail.com completely when using default zerobouazza@gmail.com
    const rejectPreviousEmail = appConfigStore.authorizeVerifiedGoogleEmail('xuongthit643@gmail.com', true);
    assert.equal(rejectPreviousEmail.ok, false);
    assert.equal(rejectPreviousEmail.status, 403, 'xuongthit643@gmail.com must be rejected with 403');
    assert.equal(rejectPreviousEmail.code, 'FORBIDDEN_ADMIN_EMAIL');

    // Allow zerobouazza@gmail.com
    const allowDefaultOwner = appConfigStore.authorizeVerifiedGoogleEmail('zerobouazza@gmail.com', true);
    assert.equal(allowDefaultOwner.ok, true);
    assert.equal(allowDefaultOwner.email, 'zerobouazza@gmail.com');
    assert.ok(allowDefaultOwner.token);

    // Verify zerobouazza@gmail.com token grants full access to /api/admin/auth/session
    const defaultSessResp = await fetch(`${baseUrl}/api/admin/auth/session`, {
      headers: { Authorization: `Bearer ${allowDefaultOwner.token}` },
    });
    const defaultSessJson = (await defaultSessResp.json()) as any;
    assert.equal(defaultSessJson.authenticated, true);
    assert.equal(defaultSessJson.isAdmin, true);
    assert.equal(defaultSessJson.email, 'zerobouazza@gmail.com');

    // Invalid ADMIN_EMAIL env value returns 503 safely
    process.env.ADMIN_EMAIL = 'not-a-valid-email';
    const googleInvalidCfg = await fetch(`${baseUrl}/api/admin/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: 'fake-token' }),
    });
    assert.equal(googleInvalidCfg.status, 503, 'Google login with invalid ADMIN_EMAIL must return 503');
    delete process.env.ADMIN_EMAIL;

    const unauthRoutes = [
      { method: 'GET', url: '/api/admin/config' },
      { method: 'GET', url: '/api/admin/players' },
      { method: 'GET', url: '/api/admin/rooms' },
      { method: 'POST', url: '/api/admin/rooms/ABCDE/close' },
      { method: 'PATCH', url: '/api/admin/players/test-p1' },
    ];
    for (const r of unauthRoutes) {
      const resp = await fetch(`${baseUrl}${r.url}`, { method: r.method });
      assert.equal(resp.status, 401, `${r.method} ${r.url} must reject unauthenticated calls with 401`);
    }
    console.log('✅ 1. Default zerobouazza@gmail.com authorization, xuongthit643@gmail.com rejection & 401 protection verified.');

    // 2. Configure independent custom Gmail in ADMIN_EMAIL (env override works without code edits)
    const customAdminGmail = 'my.independent.parchisi.admin@gmail.com';
    process.env.ADMIN_EMAIL = customAdminGmail;

    // Verify regular players & unrelated Google accounts are strictly rejected (403)
    const rejectPlayer = appConfigStore.authorizeVerifiedGoogleEmail('random.player@gmail.com', true);
    assert.equal(rejectPlayer.ok, false);
    assert.equal(rejectPlayer.status, 403);
    assert.equal(rejectPlayer.code, 'FORBIDDEN_ADMIN_EMAIL');

    // Verify xuongthit643@gmail.com is ALSO rejected when overridden
    const rejectNonAdmin = appConfigStore.authorizeVerifiedGoogleEmail('xuongthit643@gmail.com', true);
    assert.equal(rejectNonAdmin.ok, false);
    assert.equal(rejectNonAdmin.status, 403);

    // Verify unverified email claim is rejected
    const rejectUnverified = appConfigStore.authorizeVerifiedGoogleEmail(customAdminGmail, false);
    assert.equal(rejectUnverified.ok, false);
    assert.equal(rejectUnverified.status, 401);

    // Verified custom ADMIN_EMAIL succeeds & issues valid session token
    const allowOwner = appConfigStore.authorizeVerifiedGoogleEmail(customAdminGmail, true);
    assert.equal(allowOwner.ok, true);
    assert.equal(allowOwner.email, customAdminGmail);
    assert.ok(allowOwner.token);
    const adminToken = allowOwner.token!;

    // Wrong email signed token must fail on protected routes (403)
    const forgedWrongEmailToken = appConfigStore.signAdminSessionToken('other.user@gmail.com', 'google');
    const wrongEmailCfgResp = await fetch(`${baseUrl}/api/admin/config`, {
      headers: { Authorization: `Bearer ${forgedWrongEmailToken}` },
    });
    assert.equal(wrongEmailCfgResp.status, 403, 'Token signed for non-ADMIN_EMAIL must return 403');

    // Authorized token works on /api/admin/auth/session
    const sessResp = await fetch(`${baseUrl}/api/admin/auth/session`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const sessJson = (await sessResp.json()) as any;
    assert.equal(sessJson.authenticated, true);
    assert.equal(sessJson.isAdmin, true);
    assert.equal(sessJson.email, customAdminGmail);
    console.log('✅ 2. Independent ADMIN_EMAIL env override & non-admin 403 enforcement verified.');

    // 3. Test Players, Coins, Rewards, Skins, Ban & Preserve existing players
    const p1 = getOrCreateUserProfile('admin-test-player-1', 'ياسين', '👑');
    const p2 = getOrCreateUserProfile('admin-test-player-2', 'مريم', '💎');
    const p2InitialCoins = p2.coins;
    const p2InitialSkins = [...p2.unlockedDiceSkins];

    const listResp = await fetch(`${baseUrl}/api/admin/players?q=admin-test-player`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(listResp.status, 200);
    const listJson = (await listResp.json()) as any;
    assert.ok(listJson.players.some((p: any) => p.id === p1.id));

    // Grant reward to p1
    const rewardResp = await fetch(`${baseUrl}/api/admin/players/${p1.id}/reward`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        coins: 1500,
        gems: 250,
        unlockSkinId: 'royal_ivory_jade',
      }),
    });
    assert.equal(rewardResp.status, 200);
    const rewardJson = (await rewardResp.json()) as any;
    assert.equal(rewardJson.player.coins, 5200 + 1500);
    assert.ok(rewardJson.player.unlockedDiceSkins.includes('royal_ivory_jade'));

    // p2 untouched
    assert.equal(p2.coins, p2InitialCoins);
    assert.deepEqual(p2.unlockedDiceSkins, p2InitialSkins);

    // Ban & unban p1
    const banResp = await fetch(`${baseUrl}/api/admin/players/${p1.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isBanned: true, banReason: 'test ban' }),
    });
    assert.equal(banResp.status, 200);
    const bannedEntry = processPaidTableEntry({
      playerId: p1.id,
      mode: 2,
      tableTierId: 'beginner',
    });
    assert.equal(bannedEntry.success, false);
    assert.equal(bannedEntry.error, 'PLAYER_BANNED');

    await fetch(`${baseUrl}/api/admin/players/${p1.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isBanned: false }),
    });
    console.log('✅ 3. Admin Player management, Coins/Gems/Skins rewards & Ban enforcement verified.');

    // 4. Test Room Creation, Inspection & Safe Admin Close with Coin Refund
    const paidEntry = processPaidTableEntry({
      playerId: p1.id,
      playerName: 'ياسين',
      mode: 2,
      tableTierId: 'beginner',
      transactionId: `admin-close-test-${Date.now()}`,
    });
    assert.equal(paidEntry.success, true);
    const roomCode = paidEntry.roomCode!;
    const coinsBeforeClose = p1.coins;

    const roomsResp = await fetch(`${baseUrl}/api/admin/rooms`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(roomsResp.status, 200);
    const roomsJson = (await roomsResp.json()) as any;
    assert.ok(roomsJson.rooms.some((rm: any) => rm.roomCode === roomCode));

    const closeResp = await fetch(`${baseUrl}/api/admin/rooms/${roomCode}/close`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(closeResp.status, 200);
    const closeJson = (await closeResp.json()) as any;
    assert.equal(closeJson.roomCode, roomCode);
    assert.equal(p1.coins, coinsBeforeClose + 500, 'Closing unsettled room must refund stake coins');
    assert.equal(rooms.has(roomCode), false);
    console.log('✅ 4. Admin Room inspection & Safe Room Close with stake refund verified.');

    // 5. Changing ADMIN_EMAIL immediately invalidates old session tokens
    process.env.ADMIN_EMAIL = 'new.changed.owner@gmail.com';
    const staleTokenResp = await fetch(`${baseUrl}/api/admin/config`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(staleTokenResp.status, 403, 'Changing ADMIN_EMAIL must immediately reject previous owner tokens');
    console.log('✅ 5. Dynamic ADMIN_EMAIL rotation invalidates previous tokens immediately.');
  } finally {
    if (originalAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = originalAdminEmail;
    if (originalAdminPass === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = originalAdminPass;

    // Restore original persisted files cleanly so test data never pollutes .data/
    if (usersBackup !== null) fs.writeFileSync(usersPath, usersBackup, 'utf-8');
    else if (fs.existsSync(usersPath)) fs.unlinkSync(usersPath);

    if (roomsBackup !== null) fs.writeFileSync(roomsPath, roomsBackup, 'utf-8');
    else if (fs.existsSync(roomsPath)) fs.unlinkSync(roomsPath);

    if (configBackup !== null) fs.writeFileSync(configPath, configBackup, 'utf-8');
    if (historyBackup !== null) fs.writeFileSync(historyPath, historyBackup, 'utf-8');

    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }

  console.log('🎉 All Admin Access Control & Management tests passed!');
  process.exit(0);
}

run().catch((err) => {
  console.error('❌ Admin access control verification failed:', err);
  process.exit(1);
});
