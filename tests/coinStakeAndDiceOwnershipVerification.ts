import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { io as createClient, Socket } from 'socket.io-client';
import { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';

import {
  startServer,
  appConfigStore,
  rooms,
  getOrCreateUserProfile,
  chargeRoomStakeForPlayer,
  refundRoomStakeForPlayer,
  settleRoomCoinStakes,
  processPaidTableEntry,
} from '../server.ts';
import {
  COLOR_CONFIG,
  PLAYER_ORDER,
  getEffectiveColorConfig,
  createInitialGameState,
  executePawnMove,
  resolveMatchByTimeLimit,
  GameRoomState,
} from '../src/shared/parchisiEngine.ts';
import { DiceSkinModal } from '../src/components/DiceSkinModal.tsx';
import { VictoryModal } from '../src/components/MoroccanModals.tsx';

function waitForEvent<T = any>(socket: Socket, event: string, timeoutMs = 4500): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timed out waiting for socket event "${event}"`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

function waitForRoomCondition(
  socket: Socket,
  predicate: (state: GameRoomState) => boolean,
  timeoutMs = 5000,
  label = 'room_state condition'
): Promise<GameRoomState> {
  return new Promise((resolve, reject) => {
    let lastSummary = 'no state received';
    const t = setTimeout(() => {
      socket.off('room_state', handler);
      reject(new Error(`Timed out waiting for "${label}" (last: ${lastSummary})`));
    }, timeoutMs);
    const handler = ({ state }: { state: GameRoomState }) => {
      if (state) {
        lastSummary = `status=${state.status}, players=${state.players?.length}, seq=${state.stateSeq}, settled=${state.stakeSettled}, dice=${state.diceRoll}, ann=${state.lastAnnouncementDarija}`;
      }
      if (state && predicate(state)) {
        clearTimeout(t);
        socket.off('room_state', handler);
        resolve(state);
      }
    };
    socket.on('room_state', handler);
  });
}

async function run() {
  console.log('🧪 Running Virtual Coin Stake & Permanent Dice Ownership Verification...');

  const dataDir = path.join(process.cwd(), '.data');
  const usersFile = path.join(dataDir, 'users.json');
  const roomsFile = path.join(dataDir, 'rooms.json');
  const usersBackup = fs.existsSync(usersFile) ? fs.readFileSync(usersFile, 'utf-8') : null;
  const roomsBackup = fs.existsSync(roomsFile) ? fs.readFileSync(roomsFile, 'utf-8') : null;

  let srv = await startServer({ port: 0, skipVite: true });
  let port = (srv.httpServer.address() as AddressInfo).port;
  let baseUrl = `http://127.0.0.1:${port}`;
  const openSockets: Socket[] = [];

  try {
    // =========================================================================
    // PART 1: VIRTUAL COIN STAKE SYSTEM (E2E SOCKET + REST + ALL 4 MODES)
    // =========================================================================
    console.log('\n--- Part 1: Coin Stake Deduction, Validation & Multi-Mode Settlement ---');

    // 1A. Live Socket.IO 1v1 Paid Match: Deduction on Create & Join, Insufficient Coins Rejection, & Goal Win Payout
    const pHostId = `stake-host-${Date.now()}`;
    const pGuestId = `stake-guest-${Date.now()}`;
    const pPoorId = `stake-poor-${Date.now()}`;

    const hostProfile = getOrCreateUserProfile(pHostId, 'Host Champion', '👑');
    hostProfile.coins = 5000;
    const guestProfile = getOrCreateUserProfile(pGuestId, 'Guest Challenger', '⭐');
    guestProfile.coins = 4000;
    const poorProfile = getOrCreateUserProfile(pPoorId, 'Low Coin Player', '🪙');
    poorProfile.coins = 200;

    const hostSock = createClient(baseUrl, { path: '/api/socket', transports: ['websocket'], query: { localOnly: 'true' } });
    const guestSock = createClient(baseUrl, { path: '/api/socket', transports: ['websocket'], query: { localOnly: 'true' } });
    const poorSock = createClient(baseUrl, { path: '/api/socket', transports: ['websocket'], query: { localOnly: 'true' } });
    openSockets.push(hostSock, guestSock, poorSock);

    await Promise.all([
      waitForEvent(hostSock, 'connect'),
      waitForEvent(guestSock, 'connect'),
      waitForEvent(poorSock, 'connect'),
    ]);

    // Host creates a 1,000-coin stake 1v1 room
    const roomCreatedP = waitForRoomCondition(hostSock, (s) => Boolean(s.roomCode));
    hostSock.emit('create_room', {
      playerId: pHostId,
      playerName: 'Host Champion',
      mode: 2,
      gameModeType: '1v1_classic',
      tableTier: 'bronze',
      stakeAmount: 1000,
    });
    const createdRoom = await roomCreatedP;
    const roomCode = createdRoom.roomCode;
    assert.equal(hostProfile.coins, 4000, 'Host deducted 1,000 coins cleanly on room create (5000 -> 4000)');
    assert.equal(createdRoom.stakeAmount, 1000, 'Room stakeAmount persisted on state');

    // Low-coin player attempts to join -> MUST be rejected with 0 deduction & never negative balance
    const poorErrP = waitForEvent(poorSock, 'table_entry_error');
    poorSock.emit('join_room', {
      roomCode,
      playerId: pPoorId,
      playerName: 'Low Coin Player',
    });
    const poorErr = await poorErrP;
    assert.equal(poorErr.error, 'INSUFFICIENT_COINS', 'Low-coin player rejected with INSUFFICIENT_COINS');
    assert.equal(poorProfile.coins, 200, 'Low-coin player coins untouched (200) and never negative');

    // Guest with 4,000 coins joins -> deducted 1,000 coins cleanly
    const guestJoinedP = waitForRoomCondition(hostSock, (s) => s.players.length === 2);
    guestSock.emit('join_room', {
      roomCode,
      playerId: pGuestId,
      playerName: 'Guest Challenger',
    });
    await guestJoinedP;
    assert.equal(guestProfile.coins, 3000, 'Guest deducted 1,000 coins cleanly on room join (4000 -> 3000)');

    // Retry / duplicate join by Guest MUST NOT deduct again
    const retryJoinP = waitForRoomCondition(guestSock, (s) => s.roomCode === roomCode);
    guestSock.emit('join_room', {
      roomCode,
      playerId: pGuestId,
      playerName: 'Guest Challenger',
    });
    await retryJoinP;
    assert.equal(guestProfile.coins, 3000, 'Duplicate join attempt did NOT double-deduct guest coins');

    // Guest confirms match readiness (required for 1v1_classic)
    const guestReadyP = waitForRoomCondition(
      hostSock,
      (s) => Boolean(s.players.find((p) => p.playerId === pGuestId)?.isReady),
      5000,
      'guest ready'
    );
    guestSock.emit('confirm_match_ready', { roomCode, playerId: pGuestId, isReady: true });
    await guestReadyP;

    // Start the match & set up exact 1-move victory for Host to settle live via Socket move_pawn
    const startedP = waitForRoomCondition(hostSock, (s) => s.status === 'PLAYING', 5000, 'start_game PLAYING');
    hostSock.emit('start_game', { roomCode, playerId: pHostId, fillWithBots: false });
    await startedP;

    const liveState = rooms.get(roomCode)!;
    // Host has blue & yellow in 1v1_classic; put 7 of host pawns in their goal (homePitch), and 1 blue pawn 1 step away (homePitch - 1) to win!
    const blueTurnIdx = PLAYER_ORDER.indexOf('blue');
    liveState.currentTurnIndex = blueTurnIdx >= 0 ? blueTurnIdx : 0;
    liveState.diceRoll = 1;
    liveState.pendingBonus = 0;
    for (const c of liveState.players[0].assignedColors) {
      const goalPos = getEffectiveColorConfig(liveState, c).homePitch;
      liveState.pawns[c] = liveState.pawns[c].map((_, idx) =>
        c === 'blue' && idx === 0 ? goalPos - 1 : goalPos
      );
    }

    const finishedP = waitForRoomCondition(hostSock, (s) => s.status === 'FINISHED' && Boolean(s.stakeSettled));
    hostSock.emit('move_pawn', {
      roomCode,
      playerId: pHostId,
      color: 'blue',
      pawnIndex: 0,
      targetPos: COLOR_CONFIG.blue.homePitch,
    });
    const finishedRoom = await finishedP;
    assert.equal(finishedRoom.winnerPlayerId, pHostId, 'Host won the 1v1 match');
    assert.equal(finishedRoom.stakeSettled, true, 'Stake marked settled on finished room');
    assert.equal(hostProfile.coins, 6000, 'Winner received full 2,000 pot (4,000 + 2,000 = 6,000; +1,000 net profit)');
    assert.equal(guestProfile.coins, 3000, 'Loser lost 1,000 stake (4,000 - 1,000 = 3,000)');

    // Duplicate settlement attempt MUST be ignored cleanly
    const secondSettle = settleRoomCoinStakes(liveState);
    assert.equal(hostProfile.coins, 6000, 'Duplicate settleRoomCoinStakes call did not double-reward winner');
    assert.equal(secondSettle?.totalPot, 2000, 'Settlement summary preserved cleanly');

    // Attempt rematch when guest coins temporarily insufficient -> must block cleanly without charging host
    guestProfile.coins = 500; // < 1000
    const rematchErrP = waitForEvent(hostSock, 'room_error');
    hostSock.emit('restart_game', { roomCode, playerId: pHostId });
    await rematchErrP;
    assert.equal(hostProfile.coins, 6000, 'Host NOT charged when rematch aborted due to guest low balance');

    // Restore guest coins to 3,000 -> rematch succeeds and collects fresh 1,000 stake from both
    guestProfile.coins = 3000;
    const rematchOkP = waitForRoomCondition(hostSock, (s) => s.status === 'PLAYING' && s.stakeSettled === false);
    hostSock.emit('restart_game', { roomCode, playerId: pHostId });
    const rematchedRoom = await rematchOkP;
    assert.equal(hostProfile.coins, 5000, 'Host charged 1,000 fresh stake on rematch');
    assert.equal(guestProfile.coins, 2000, 'Guest charged 1,000 fresh stake on rematch');
    assert.equal(rematchedRoom.stakePot, 2000, 'Fresh 2,000 pot created for rematch');

    // 1B. WAITING Room Leave Refund
    const pLeaveHost = `leave-host-${Date.now()}`;
    const pLeaveGuest = `leave-guest-${Date.now()}`;
    getOrCreateUserProfile(pLeaveHost).coins = 5000;
    getOrCreateUserProfile(pLeaveGuest).coins = 5000;
    const leaveRoom = createInitialGameState('WAIT01', pLeaveHost, 's1', 'Leave Host', 2);
    assert.equal(chargeRoomStakeForPlayer(leaveRoom, pLeaveHost, 1500).ok, true);
    leaveRoom.players.push({
      playerId: pLeaveGuest,
      socketId: 's2',
      name: 'Leave Guest',
      assignedColors: ['red', 'green'],
      connected: true,
      isHost: false,
      capturesCount: 0,
    });
    assert.equal(chargeRoomStakeForPlayer(leaveRoom, pLeaveGuest, 1500).ok, true);
    assert.equal(getOrCreateUserProfile(pLeaveGuest).coins, 3500);
    const refunded = refundRoomStakeForPlayer(leaveRoom, pLeaveGuest);
    assert.equal(refunded, 1500, 'Leaving WAITING room refunded full 1,500 coins');
    assert.equal(getOrCreateUserProfile(pLeaveGuest).coins, 5000, 'Leaver coins fully restored to 5,000');

    // 1C. 2v2_team Mode Settlement (Pot split cleanly between both winning partners)
    const teamIds = ['t-blue', 't-red', 't-green', 't-yellow'].map((s) => `${s}-${Date.now()}`);
    teamIds.forEach((id) => {
      getOrCreateUserProfile(id).coins = 5000;
    });
    const teamRoom = createInitialGameState('TEAM01', teamIds[0], 's0', 'TeamBlue', 4, undefined, '2v2_team');
    const teamColors = ['red', 'green', 'yellow'] as const;
    teamColors.forEach((col, i) => {
      teamRoom.players.push({
        playerId: teamIds[i + 1],
        socketId: `s${i + 1}`,
        name: `P-${col}`,
        assignedColors: [col],
        connected: true,
        isHost: false,
        capturesCount: 0,
      });
    });
    teamIds.forEach((id) => {
      assert.equal(chargeRoomStakeForPlayer(teamRoom, id, 1000).ok, true);
    });
    teamRoom.status = 'PLAYING';
    teamRoom.winnerPlayerId = teamIds[0]; // Team Blue & Green win
    teamRoom.winnerColors = ['blue', 'green'];
    teamRoom.status = 'FINISHED';
    const teamSummary = settleRoomCoinStakes(teamRoom)!;
    assert.equal(teamSummary.totalPot, 4000, '2v2 pot equals 4,000');
    assert.equal(getOrCreateUserProfile(teamIds[0]).coins, 6000, '2v2 Partner 1 (blue) received 2,000 (net +1,000)');
    assert.equal(getOrCreateUserProfile(teamIds[2]).coins, 6000, '2v2 Partner 2 (green) received 2,000 (net +1,000)');
    assert.equal(getOrCreateUserProfile(teamIds[1]).coins, 4000, '2v2 Opponent 1 (red) lost 1,000 stake');
    assert.equal(getOrCreateUserProfile(teamIds[3]).coins, 4000, '2v2 Opponent 2 (yellow) lost 1,000 stake');

    // 1D. 3p_guard Mode Settlement: Human Win vs Guard-Bot Win
    const gHumans = ['g-h1', 'g-h2', 'g-h3'].map((s) => `${s}-${Date.now()}`);
    gHumans.forEach((id) => {
      getOrCreateUserProfile(id).coins = 5000;
    });
    const gRoomHumanWin = createInitialGameState('GRD01', gHumans[0], 's0', 'GH1', 3, undefined, '3p_guard');
    gRoomHumanWin.players.push(
      { playerId: gHumans[1], socketId: 's1', name: 'GH2', assignedColors: ['red'], connected: true, isHost: false, capturesCount: 0 },
      { playerId: gHumans[2], socketId: 's2', name: 'GH3', assignedColors: ['green'], connected: true, isHost: false, capturesCount: 0 },
      { playerId: 'guard-bot', socketId: 'bot', name: 'العساس', assignedColors: ['yellow'], connected: true, isHost: false, isBot: true, capturesCount: 0 }
    );
    gHumans.forEach((id) => assert.equal(chargeRoomStakeForPlayer(gRoomHumanWin, id, 1000).ok, true));
    gRoomHumanWin.status = 'FINISHED';
    gRoomHumanWin.winnerPlayerId = gHumans[1];
    gRoomHumanWin.winnerColors = ['red'];
    settleRoomCoinStakes(gRoomHumanWin);
    assert.equal(getOrCreateUserProfile(gHumans[1]).coins, 7000, '3p_guard human winner received all 3 human stakes (+2,000 net)');
    assert.equal(getOrCreateUserProfile(gHumans[0]).coins, 4000, '3p_guard loser 1 lost 1,000');
    assert.equal(getOrCreateUserProfile(gHumans[2]).coins, 4000, '3p_guard loser 2 lost 1,000');

    // Guard-bot wins: humans lose stake cleanly, guard doesn't pay out to losers
    const gRoomBotWin = createInitialGameState('GRD02', gHumans[0], 's0', 'GH1', 3, undefined, '3p_guard');
    gRoomBotWin.players.push(
      { playerId: gHumans[1], socketId: 's1', name: 'GH2', assignedColors: ['red'], connected: true, isHost: false, capturesCount: 0 },
      { playerId: gHumans[2], socketId: 's2', name: 'GH3', assignedColors: ['green'], connected: true, isHost: false, capturesCount: 0 },
      { playerId: 'guard-bot', socketId: 'bot', name: 'العساس', assignedColors: ['yellow'], connected: true, isHost: false, isBot: true, capturesCount: 0 }
    );
    gHumans.forEach((id) => assert.equal(chargeRoomStakeForPlayer(gRoomBotWin, id, 500).ok, true));
    gRoomBotWin.status = 'FINISHED';
    gRoomBotWin.winnerPlayerId = 'guard-bot';
    gRoomBotWin.winnerColors = ['yellow'];
    settleRoomCoinStakes(gRoomBotWin);
    assert.equal(getOrCreateUserProfile(gHumans[0]).coins, 3500, 'When guard-bot wins, human stakes remain forfeited cleanly');

    // 1E. 4p_ffa Settlement (including a disconnected human whose slot turned bot)
    const ffaIds = ['ffa1', 'ffa2', 'ffa3', 'ffa4'].map((s) => `${s}-${Date.now()}`);
    ffaIds.forEach((id) => {
      getOrCreateUserProfile(id).coins = 5000;
    });
    const ffaRoom = createInitialGameState('FFA01', ffaIds[0], 's0', 'F1', 4, undefined, '4p_ffa');
    (['red', 'green', 'yellow'] as const).forEach((col, i) => {
      ffaRoom.players.push({
        playerId: ffaIds[i + 1],
        socketId: `s${i + 1}`,
        name: `F${i + 2}`,
        assignedColors: [col],
        connected: i !== 1, // ffaIds[2] disconnected and was taken over by bot
        isBot: i === 1,
        isHost: false,
        capturesCount: 0,
      });
    });
    ffaIds.forEach((id) => assert.equal(chargeRoomStakeForPlayer(ffaRoom, id, 1000).ok, true));
    ffaRoom.status = 'FINISHED';
    ffaRoom.winnerPlayerId = ffaIds[3];
    settleRoomCoinStakes(ffaRoom);
    assert.equal(getOrCreateUserProfile(ffaIds[3]).coins, 8000, '4p_ffa winner won full 4,000 pot (+3,000 net profit)');
    assert.equal(getOrCreateUserProfile(ffaIds[2]).coins, 4000, 'Disconnected 4p_ffa player still settled properly');

    // 1F. Time-limit Draw Refund
    const drawP1 = `draw-p1-${Date.now()}`;
    const drawP2 = `draw-p2-${Date.now()}`;
    getOrCreateUserProfile(drawP1).coins = 5000;
    getOrCreateUserProfile(drawP2).coins = 5000;
    const drawRoom = createInitialGameState('DRAW01', drawP1, 's0', 'D1', 2, undefined, '1v1_classic');
    drawRoom.players.push({
      playerId: drawP2,
      socketId: 's1',
      name: 'D2',
      assignedColors: ['red', 'green'],
      connected: true,
      isHost: false,
      capturesCount: 0,
    });
    assert.equal(chargeRoomStakeForPlayer(drawRoom, drawP1, 2000).ok, true);
    assert.equal(chargeRoomStakeForPlayer(drawRoom, drawP2, 2000).ok, true);
    drawRoom.status = 'PLAYING';
    resolveMatchByTimeLimit(drawRoom);
    assert.equal(drawRoom.isDraw, true, 'Equal score triggers time-expired draw');
    const drawSummary = settleRoomCoinStakes(drawRoom)!;
    assert.equal(drawSummary.isRefunded, true, 'Draw refunds coin stakes');
    assert.equal(getOrCreateUserProfile(drawP1).coins, 5000, 'Draw refunded full 2,000 to P1');
    assert.equal(getOrCreateUserProfile(drawP2).coins, 5000, 'Draw refunded full 2,000 to P2');

    // =========================================================================
    // PART 2: PERMANENT OWNERSHIP OF PURCHASED DICE SKINS
    // =========================================================================
    console.log('\n--- Part 2: Permanent Ownership & Persistence of Purchased Dice Skins ---');

    const buyerId = `dice-buyer-${Date.now()}`;
    const buyerProfile = getOrCreateUserProfile(buyerId, 'Dice Collector', '👑');
    buyerProfile.coins = 10000;
    buyerProfile.gems = 500;

    // Choose two real enabled paid skins from config
    const cfg = appConfigStore.getPublicConfig();
    const paidSkins = cfg.diceSkins.filter((s) => s.enabled && s.availability !== 'free' && s.unlockCostCoins > 0);
    assert.ok(paidSkins.length >= 1, 'At least one paid dice skin exists in dynamicConfig');
    const targetSkin = paidSkins[0];
    const secondSkin = paidSkins[1] || targetSkin;

    // 2A. Buy permanent skin once -> coins deducted ONCE, ownership saved
    const unlockResp = await fetch(`${baseUrl}/api/skins/unlock?localOnly=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: buyerId,
        skinId: targetSkin.id,
        currency: 'coins',
        unlockType: 'permanent',
      }),
    });
    assert.equal(unlockResp.status, 200, 'First permanent purchase succeeds with HTTP 200');
    const unlockJson = (await unlockResp.json()) as any;
    const expectedAfterFirstBuy = 10000 - targetSkin.unlockCostCoins;
    assert.equal(unlockJson.coins, expectedAfterFirstBuy, `Purchase deducted ${targetSkin.unlockCostCoins} coins exactly once`);
    assert.ok(unlockJson.unlockedDiceSkins.includes(targetSkin.id), 'Purchased skin added to unlockedDiceSkins');
    assert.equal(unlockJson.equippedDiceSkinId, targetSkin.id, 'Purchased skin automatically equipped');

    // 2B. Attempt duplicate permanent purchase -> MUST return 409 alreadyOwned and deduct ZERO coins
    const dupPermResp = await fetch(`${baseUrl}/api/skins/unlock?localOnly=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: buyerId,
        skinId: targetSkin.id,
        currency: 'coins',
        unlockType: 'permanent',
      }),
    });
    assert.equal(dupPermResp.status, 409, 'Duplicate permanent purchase rejected with HTTP 409');
    const dupPermJson = (await dupPermResp.json()) as any;
    assert.equal(dupPermJson.alreadyOwned, true, 'Response includes alreadyOwned: true');
    assert.equal(buyerProfile.coins, expectedAfterFirstBuy, 'ZERO coins deducted on duplicate permanent buy');

    // 2C. Attempt temp purchase of already permanently-owned skin -> MUST also return 409 with ZERO deduction
    const dupTempResp = await fetch(`${baseUrl}/api/skins/unlock?localOnly=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: buyerId,
        skinId: targetSkin.id,
        currency: 'coins',
        unlockType: 'temp',
      }),
    });
    assert.equal(dupTempResp.status, 409, 'Temp purchase on already-owned skin rejected with HTTP 409');
    assert.equal(buyerProfile.coins, expectedAfterFirstBuy, 'ZERO coins deducted on duplicate temp buy');

    // 2D. Switch to free default skin, then re-select owned skin -> works for FREE
    await fetch(`${baseUrl}/api/skins/select?localOnly=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: buyerId, skinId: 'classic_ebony_gold' }),
    });
    assert.equal(buyerProfile.equippedDiceSkinId, 'classic_ebony_gold');

    const reselectResp = await fetch(`${baseUrl}/api/skins/select?localOnly=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: buyerId, skinId: targetSkin.id }),
    });
    assert.equal(reselectResp.status, 200, 'Re-selecting owned skin succeeds');
    const reselectJson = (await reselectResp.json()) as any;
    assert.equal(reselectJson.equippedDiceSkinId, targetSkin.id, 'Owned skin re-equipped cleanly');
    assert.equal(reselectJson.coins, expectedAfterFirstBuy, 'Zero extra cost when re-equipping owned skin');

    // 2E. Logout & Re-login -> ownership MUST persist
    const logoutResp = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: buyerId }),
    });
    assert.equal(logoutResp.status, 200);

    const afterLogoutMe = await fetch(`${baseUrl}/api/auth/me?playerId=${encodeURIComponent(buyerId)}`);
    const afterLogoutJson = (await afterLogoutMe.json()) as any;
    assert.ok(
      afterLogoutJson.user?.unlockedDiceSkins?.includes(targetSkin.id),
      'Purchased dice ownership survives logout & re-login fetch'
    );

    // 2F. Full server restart (simulated app close & reopen) -> reload from disk and verify persistence
    openSockets.forEach((s) => s.disconnect());
    openSockets.length = 0;
    await new Promise<void>((resolve) => srv.httpServer.close(() => resolve()));

    srv = await startServer({ port: 0, skipVite: true });
    port = (srv.httpServer.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;

    const restartedStateResp = await fetch(`${baseUrl}/api/skins/state?localOnly=true&playerId=${encodeURIComponent(buyerId)}`);
    const restartedStateJson = (await restartedStateResp.json()) as any;
    assert.ok(
      restartedStateJson.unlockedDiceSkins.includes(targetSkin.id),
      'Purchased dice ownership persists across full server restart / app reopen'
    );
    assert.equal(
      restartedStateJson.equippedDiceSkinId,
      targetSkin.id,
      'Equipped owned dice skin persists across full server restart / app reopen'
    );

    const restartedBalResp = await fetch(`${baseUrl}/api/user/balance?localOnly=true&playerId=${encodeURIComponent(buyerId)}`);
    const restartedBalJson = (await restartedBalResp.json()) as any;
    assert.equal(restartedBalJson.coins, expectedAfterFirstBuy, 'Coin balance persists across server restart');

    // 2G. New match & restart_game -> owned dice skin stays equipped inside active game room
    const buyerSock = createClient(baseUrl, { path: '/api/socket', transports: ['websocket'], query: { localOnly: 'true' } });
    openSockets.push(buyerSock);
    await waitForEvent(buyerSock, 'connect');

    const buyerRoomP = waitForRoomCondition(buyerSock, (s) => Boolean(s.roomCode));
    buyerSock.emit('create_room', { playerId: buyerId, playerName: 'Dice Collector', mode: 2 });
    const buyerRoom = await buyerRoomP;
    assert.equal(
      buyerRoom.players[0].equippedDiceSkinId,
      targetSkin.id,
      'Owned dice skin automatically active when creating new match'
    );

    const startedBuyerP = waitForRoomCondition(buyerSock, (s) => s.status === 'PLAYING');
    buyerSock.emit('start_game', { roomCode: buyerRoom.roomCode, playerId: buyerId, fillWithBots: true });
    await startedBuyerP;

    // Rematch -> skin ownership & equipped status remain intact
    const rematchedBuyerP = waitForRoomCondition(
      buyerSock,
      (s) => s.status === 'PLAYING' && s.lastAnnouncementDarija.includes('تعاود الماتش')
    );
    buyerSock.emit('restart_game', { roomCode: buyerRoom.roomCode, playerId: buyerId });
    const rematchedBuyerRoom = await rematchedBuyerP;
    assert.equal(
      rematchedBuyerRoom.players[0].equippedDiceSkinId,
      targetSkin.id,
      'Owned dice skin remains equipped on rematch / new match'
    );

    // =========================================================================
    // PART 3: UI COMPONENT VERIFICATION (OWNED BADGE + STAKE SETTLEMENT)
    // =========================================================================
    console.log('\n--- Part 3: UI Markup Verification (OWNED Badge & Stake Settlement) ---');

    const modalHtml = renderToStaticMarkup(
      React.createElement(DiceSkinModal, {
        isOpen: true,
        onClose: () => {},
        playerId: buyerId,
        playerCoins: expectedAfterFirstBuy,
        playerGems: 500,
        skins: cfg.diceSkins,
        userSkinState: {
          unlockedDiceSkins: ['classic_ebony_gold', targetSkin.id],
          equippedDiceSkinId: 'classic_ebony_gold',
          tempDiceSkinId: null,
        },
        onSkinsUpdated: () => {},
        lang: 'darija',
      })
    );
    assert.ok(
      modalHtml.includes(`dice-skin-owned-badge-${targetSkin.id}`),
      'DiceSkinModal renders OWNED badge for purchased skin even when another skin is currently equipped'
    );
    assert.ok(modalHtml.includes('OWNED'), 'DiceSkinModal renders explicit OWNED indicator');
    assert.ok(modalHtml.includes('تجهيز مجاناً (OWNED)'), 'Owned unequipped skin shows free Equip button instead of purchase button');
    if (secondSkin.id !== targetSkin.id) {
      assert.ok(
        !modalHtml.includes(`dice-skin-owned-badge-${secondSkin.id}`),
        'Unpurchased skin does not display OWNED badge'
      );
    }

    const victoryHtml = renderToStaticMarkup(
      React.createElement(VictoryModal, {
        isOpen: true,
        onClose: () => {},
        winnerName: 'Host Champion',
        isLocalWinner: true,
        stakeSettlement: {
          totalPot: 2000,
          stakePerPlayer: 1000,
          payoutPerWinner: 2000,
          winnerPlayerIds: [pHostId],
          loserPlayerIds: [pGuestId],
          isDraw: false,
          isRefunded: false,
          settledAt: Date.now(),
          deltasByPlayerId: {
            [pHostId]: 1000,
            [pGuestId]: -1000,
          },
        },
        myPlayerId: pHostId,
        onRematch: () => {},
        lang: 'darija',
      })
    );
    assert.ok(victoryHtml.includes('victory-stake-settlement'), 'VictoryModal renders coin stake settlement badge');
    assert.ok(victoryHtml.includes('+1,000'), 'VictoryModal renders exact +1,000 net profit for winner');

    console.log('\n🎉 ALL VIRTUAL COIN STAKE & PERMANENT DICE OWNERSHIP TESTS PASSED!');
  } finally {
    openSockets.forEach((s) => s.disconnect());
    await new Promise<void>((resolve) => srv.httpServer.close(() => resolve()));

    if (usersBackup !== null) {
      fs.writeFileSync(usersFile, usersBackup, 'utf-8');
    } else if (fs.existsSync(usersFile)) {
      fs.unlinkSync(usersFile);
    }
    if (roomsBackup !== null) {
      fs.writeFileSync(roomsFile, roomsBackup, 'utf-8');
    } else if (fs.existsSync(roomsFile)) {
      fs.unlinkSync(roomsFile);
    }
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Verification failed:', err);
    process.exit(1);
  });
