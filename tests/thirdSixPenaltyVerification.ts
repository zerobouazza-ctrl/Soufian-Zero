import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { AddressInfo } from 'node:net';
import { io as createClient, Socket } from 'socket.io-client';

process.env.NODE_ENV = 'test';

import { startServer, rooms } from '../server.ts';
import {
  COLOR_CONFIG,
  PLAYER_ORDER,
  SAFE_SQUARES,
  createInitialGameState,
  executeDiceRoll,
  executePawnMove,
  getCurrentActiveColor,
  hasPawnInSafeSquare,
  GameRoomState,
} from '../src/shared/parchisiEngine.ts';

function waitForEvent<T = any>(socket: Socket, event: string, timeoutMs = 6000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error(`Timed out waiting for socket event "${event}"`)),
      timeoutMs
    );
    socket.once(event, (data: T) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

function waitForRoomCondition(
  socket: Socket,
  predicate: (state: GameRoomState) => boolean,
  timeoutMs = 6000,
  label = 'room_state condition'
): Promise<GameRoomState> {
  return new Promise((resolve, reject) => {
    let lastSummary = 'none';
    const t = setTimeout(() => {
      socket.off('room_state', handler);
      reject(new Error(`Timed out waiting for "${label}" (last: ${lastSummary})`));
    }, timeoutMs);
    const handler = ({ state }: { state: GameRoomState }) => {
      if (state) {
        lastSummary = `status=${state.status}, turn=${getCurrentActiveColor(state)}, dice=${state.diceRoll}, sixes=${state.consecutiveSixes}, seq=${state.stateSeq}`;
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
  console.log('🧪 Running Third Consecutive 6 Mandatory Rule Regression Tests...');

  // =========================================================================
  // PART 1: ENGINE UNIT REGRESSION TESTS — CASE A (PAWN IN SAFE SQUARE)
  // =========================================================================
  console.log('\n--- Part 1: At Least One Pawn in a Safe Square (Existing Rule Preserved) ---');

  // 1A. All 4 colors: Last moved pawn on a safe square -> protected, stays on board, dice & sixes reset
  for (const color of PLAYER_ORDER) {
    const state = createInitialGameState(`SAFE_LAST_${color}`, 'p1', 's1', 'Host', 4, {
      threeSixesPenalty: true,
      extraTurnOnSix: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = PLAYER_ORDER.indexOf(color);
    state.hasReleasedPawnAtLeastOnce[color] = true;

    const safeCell = COLOR_CONFIG[color].startCell; // Always in SAFE_SQUARES
    assert.ok(SAFE_SQUARES.includes(safeCell), `${safeCell} is a safe square`);
    state.pawns[color] = [safeCell, 10, -1, -1];
    state.consecutiveSixes = 2;
    state.lastMovedPawn = { color, pawnIndex: 0 };

    assert.equal(hasPawnInSafeSquare(state, color), true, `${color} detected pawn in safe square`);
    const roll3 = executeDiceRoll(state, 6);
    assert.equal(roll3.threeSixesPenaltyTriggered, true, `${color} 3rd six processed penalty flow`);
    assert.equal(roll3.autoPassedTurn, true, `${color} 3rd six passed turn`);
    assert.equal(state.pawns[color][0], safeCell, `${color} pawn on safe square ${safeCell} NOT returned to base`);
    assert.equal(state.pawns[color][1], 10, `${color} other pawn remains untouched`);
    assert.equal(state.consecutiveSixes, 0, `${color} consecutiveSixes reset to 0`);
    assert.equal(state.diceRoll, null, `${color} diceRoll reset to null (idle)`);
    assert.deepEqual(state.currentLegalMoves, [], `${color} currentLegalMoves cleared`);
    assert.notEqual(
      getCurrentActiveColor(state),
      color,
      `${color} turn passed to next player`
    );
  }

  // 1B. Pawn 0 on safe square, Pawn 1 on ordinary square (lastMovedPawn = Pawn 1) -> existing rule returns Pawn 1 only
  {
    const state = createInitialGameState('SAFE_OTHER_PAWN', 'p1', 's1', 'Host', 4, {
      threeSixesPenalty: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = 0; // yellow
    state.pawns.yellow = [34, 40, -1, -1];
    state.consecutiveSixes = 2;
    state.lastMovedPawn = { color: 'yellow', pawnIndex: 1 };

    const roll3 = executeDiceRoll(state, 6);
    assert.equal(roll3.autoPassedTurn, true);
    assert.equal(state.pawns.yellow[0], 34, 'Safe pawn at 34 stays protected');
    assert.equal(state.pawns.yellow[1], -1, 'Last moved unsafe pawn 1 returned to base under existing rule');
    assert.equal(state.consecutiveSixes, 0, 'consecutiveSixes reset to 0');
    assert.equal(state.diceRoll, null, 'diceRoll reset to null');
  }

  // 1C. Forward corridor (home lane) immunity preserved as before
  {
    const state = createInitialGameState('SAFE_FORWARD_LANE', 'p1', 's1', 'Host', 4, {
      threeSixesPenalty: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = 3; // blue
    const laneCell = COLOR_CONFIG.blue.homeLaneStart + 2;
    state.pawns.blue = [laneCell, 10, -1, -1];
    state.consecutiveSixes = 2;
    state.lastMovedPawn = { color: 'blue', pawnIndex: 1 };

    const roll3 = executeDiceRoll(state, 6);
    assert.equal(roll3.threeSixesPenaltyTriggered, false, 'Forward corridor pawn grants immunity');
    assert.equal(roll3.autoPassedTurn, true, 'Turn advances with no extra roll');
    assert.equal(state.pawns.blue[0], laneCell, 'Home-lane pawn remains intact');
    assert.equal(state.pawns.blue[1], 10, 'Other pawn untouched due to forward-corridor immunity');
    assert.equal(state.consecutiveSixes, 0, 'consecutiveSixes reset to 0');
    assert.equal(state.diceRoll, null, 'diceRoll reset to null');
  }

  console.log('✅ Part 1 passed: Safe-square & forward-corridor existing behavior preserved.');

  // =========================================================================
  // PART 2: ENGINE REGRESSION TESTS — CASE B (NO PAWN IN ANY SAFE SQUARE)
  // =========================================================================
  console.log('\n--- Part 2: No Pawns in Any Safe Square Across All 4 Game Modes ---');

  // 2A. All 4 colors & 4v4 / 2v2 / 3p_guard modes: real 3-consecutive-6 sequence on ordinary squares
  const modeConfigs: Array<{ label: string; mode: 2 | 3 | 4; modeType: GameRoomState['gameModeType'] }> = [
    { label: '4p_ffa', mode: 4, modeType: '4p_ffa' },
    { label: '2v2_team', mode: 4, modeType: '2v2_team' },
    { label: '3p_guard', mode: 3, modeType: '3p_guard' },
    { label: '1v1_classic', mode: 2, modeType: '1v1_classic' },
  ];

  for (const mc of modeConfigs) {
    const state = createInitialGameState(`NO_SAFE_${mc.label}`, 'p1', 's1', 'Host', mc.mode, {
      threeSixesPenalty: true,
      extraTurnOnSix: true,
      allOutSixMovesTwelve: true,
    }, mc.modeType);
    const testColor = mc.modeType === '3p_guard' ? 'yellow' : 'blue';
    const startPos = testColor === 'yellow' ? 24 : 7;
    const secondPawnPos = testColor === 'yellow' ? 26 : 10;
    const step1Pos = startPos + 6;
    const step2Pos = startPos + 12;

    state.status = 'PLAYING';
    state.currentTurnIndex = PLAYER_ORDER.indexOf(testColor);
    state.hasReleasedPawnAtLeastOnce[testColor] = true;

    // Place pawns strictly on ordinary (non-safe) squares
    assert.equal(SAFE_SQUARES.includes(startPos), false);
    assert.equal(SAFE_SQUARES.includes(secondPawnPos), false);
    assert.equal(SAFE_SQUARES.includes(step1Pos), false);
    assert.equal(SAFE_SQUARES.includes(step2Pos), false);
    state.pawns[testColor] = [startPos, secondPawnPos, -1, -1];
    if (mc.modeType === '1v1_classic') {
      state.pawns.yellow = [-1, -1, -1, -1];
    }

    assert.equal(hasPawnInSafeSquare(state, testColor), false, `[${mc.label}] No pawn in safe square`);

    // 1st six: move testColor[0] startPos -> step1Pos
    const r1 = executeDiceRoll(state, 6);
    assert.equal(r1.threeSixesPenaltyTriggered, false);
    assert.equal(state.consecutiveSixes, 1);
    const m1 = executePawnMove(state, testColor, 0, step1Pos);
    assert.equal(m1.success, true);
    assert.equal(m1.extraRollGranted, true);

    // 2nd six: move testColor[0] step1Pos -> step2Pos (still ordinary, non-safe square)
    const r2 = executeDiceRoll(state, 6);
    assert.equal(r2.threeSixesPenaltyTriggered, false);
    assert.equal(state.consecutiveSixes, 2);
    const m2 = executePawnMove(state, testColor, 0, step2Pos);
    assert.equal(m2.success, true);
    assert.equal(m2.extraRollGranted, true);

    // 3rd six: NO pawns in safe square -> testColor[0] MUST return to base (-1) & NOT stay on board!
    const r3 = executeDiceRoll(state, 6);
    assert.equal(r3.threeSixesPenaltyTriggered, true, `[${mc.label}] 3rd six penalty triggered`);
    assert.equal(r3.autoPassedTurn, true, `[${mc.label}] turn auto-passed`);
    assert.equal(state.pawns[testColor][0], -1, `[${mc.label}] penalized pawn returned to base (-1), NOT left on board`);
    assert.equal(state.pawns[testColor][1], secondPawnPos, `[${mc.label}] unrelated pawn remains at ${secondPawnPos}`);
    assert.equal(state.consecutiveSixes, 0, `[${mc.label}] consecutiveSixes reset to 0`);
    assert.equal(state.diceRoll, null, `[${mc.label}] diceRoll reset to null (idle)`);
    assert.deepEqual(state.currentLegalMoves, [], `[${mc.label}] currentLegalMoves cleared`);
    assert.equal(state.lastMovedPawn, null, `[${mc.label}] lastMovedPawn cleared`);
    assert.notEqual(getCurrentActiveColor(state), testColor, `[${mc.label}] turn passed cleanly`);
  }

  // 2B. Fallback when lastMovedPawn is null (e.g., 6s rolled without move or unset) -> never leave pawn on board!
  {
    const state = createInitialGameState('NO_SAFE_NULL_LAST', 'p1', 's1', 'Host', 4, {
      threeSixesPenalty: true,
    });
    state.status = 'PLAYING';
    state.currentTurnIndex = 0; // yellow
    state.pawns.yellow = [26, -1, -1, -1];
    state.consecutiveSixes = 2;
    state.lastMovedPawn = null;

    const roll3 = executeDiceRoll(state, 6);
    assert.equal(roll3.threeSixesPenaltyTriggered, true);
    assert.equal(state.pawns.yellow[0], -1, 'Even with lastMovedPawn=null, unprotected pawn MUST return to -1');
    assert.equal(state.consecutiveSixes, 0);
    assert.equal(state.diceRoll, null);
    assert.equal(getCurrentActiveColor(state), 'green');
  }

  // 2C. 1v1_classic cross-color fallback: active color is blue (all -1), yellow has pawn on ordinary square 26, lastMovedPawn=null
  {
    const state = createInitialGameState('NO_SAFE_1V1_CROSS', 'p1', 's1', 'Host', 2, {
      threeSixesPenalty: true,
    }, '1v1_classic');
    state.status = 'PLAYING';
    state.currentTurnIndex = 3; // blue
    state.pawns.blue = [-1, -1, -1, -1];
    state.pawns.yellow = [26, -1, -1, -1];
    state.consecutiveSixes = 2;
    state.lastMovedPawn = null;

    const roll3 = executeDiceRoll(state, 6);
    assert.equal(roll3.threeSixesPenaltyTriggered, true);
    assert.equal(state.pawns.yellow[0], -1, '1v1 cross-color unprotected pawn returned to -1, not left on board');
    assert.equal(state.consecutiveSixes, 0);
    assert.equal(state.diceRoll, null);
  }

  // 2D. 3p_guard Guard-bot off safe squares -> returns guard pawn to starting home square [12, 29, 46, 63]
  {
    const state = createInitialGameState('NO_SAFE_GUARD', 'p1', 's1', 'Host', 3, {
      threeSixesPenalty: true,
    }, '3p_guard');
    state.status = 'PLAYING';
    state.currentTurnIndex = 3; // blue (guardColor)
    state.pawns.blue = [14, 31, 48, 65]; // all 4 off safe squares
    state.consecutiveSixes = 2;
    state.lastMovedPawn = { color: 'blue', pawnIndex: 1 };

    const roll3 = executeDiceRoll(state, 6);
    assert.equal(roll3.threeSixesPenaltyTriggered, true);
    assert.equal(state.pawns.blue[1], 29, 'Guard pawn returned to its starting home square 29');
    assert.equal(state.consecutiveSixes, 0);
    assert.equal(state.diceRoll, null);
  }

  console.log('✅ Part 2 passed: No-safe-square penalty returns pawn to base and resets dice/counter across all modes.');

  // =========================================================================
  // PART 3: LIVE SOCKET.IO SERVER TESTS (HUMAN + BOT, BOTH CASES)
  // =========================================================================
  console.log('\n--- Part 3: Live Socket.IO Server Verification (Human & Bot) ---');

  const dataDir = path.join(process.cwd(), '.data');
  const usersFile = path.join(dataDir, 'users.json');
  const roomsFile = path.join(dataDir, 'rooms.json');
  const usersBackup = fs.existsSync(usersFile) ? fs.readFileSync(usersFile, 'utf-8') : null;
  const roomsBackup = fs.existsSync(roomsFile) ? fs.readFileSync(roomsFile, 'utf-8') : null;

  const srv = await startServer({ port: 0, skipVite: true });
  const port = (srv.httpServer.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const openSockets: Socket[] = [];

  try {
    // 3A. Human vs Human (1v1_classic): No safe pawn -> 3rd 6 returns pawn to base, resets dice & counter, next player can roll
    const p1Sock = createClient(baseUrl, { path: '/api/socket', transports: ['websocket'], query: { localOnly: 'true' } });
    const p2Sock = createClient(baseUrl, { path: '/api/socket', transports: ['websocket'], query: { localOnly: 'true' } });
    openSockets.push(p1Sock, p2Sock);

    await Promise.all([waitForEvent(p1Sock, 'connect'), waitForEvent(p2Sock, 'connect')]);

    const p1Id = `three6-h1-${Date.now()}`;
    const p2Id = `three6-h2-${Date.now()}`;

    const createdP = waitForRoomCondition(p1Sock, (s) => Boolean(s.roomCode), 5000, 'room created');
    p1Sock.emit('create_room', { playerId: p1Id, playerName: 'H1', mode: 2, gameModeType: '1v1_classic' });
    const created = await createdP;
    const rc = created.roomCode;

    const joinedP = waitForRoomCondition(p1Sock, (s) => s.players.length === 2, 5000, 'p2 joined');
    p2Sock.emit('join_room', { roomCode: rc, playerId: p2Id, playerName: 'H2' });
    await joinedP;

    const readyP = waitForRoomCondition(p1Sock, (s) => Boolean(s.players[1]?.isReady), 5000, 'p2 ready');
    p2Sock.emit('confirm_match_ready', { roomCode: rc, playerId: p2Id, isReady: true });
    await readyP;

    const playingP = waitForRoomCondition(p1Sock, (s) => s.status === 'PLAYING', 5000, 'game started');
    p1Sock.emit('start_game', { roomCode: rc, playerId: p1Id, fillWithBots: false });
    await playingP;

    const live = rooms.get(rc)!;
    live.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
    live.pawns.blue = [7, 10, -1, -1];
    live.pawns.yellow = [-1, -1, -1, -1];
    live.hasReleasedPawnAtLeastOnce.blue = true;

    // Roll 1 (6) -> move blue[0] 7 -> 13
    const rolled1P = waitForRoomCondition(p1Sock, (s) => s.diceRoll === 6 && s.consecutiveSixes === 1, 5000, 'roll 1 = 6');
    p1Sock.emit('roll_dice', { roomCode: rc, playerId: p1Id, forcedValue: 6 });
    await rolled1P;

    const moved1P = waitForRoomCondition(p1Sock, (s) => s.pawns.blue[0] === 13 && s.diceRoll === null, 5000, 'move 1 done');
    p1Sock.emit('move_pawn', { roomCode: rc, playerId: p1Id, color: 'blue', pawnIndex: 0, targetPos: 13 });
    await moved1P;

    // Roll 2 (6) -> move blue[0] 13 -> 19
    const rolled2P = waitForRoomCondition(p1Sock, (s) => s.diceRoll === 6 && s.consecutiveSixes === 2, 5000, 'roll 2 = 6');
    p1Sock.emit('roll_dice', { roomCode: rc, playerId: p1Id, forcedValue: 6 });
    await rolled2P;

    const moved2P = waitForRoomCondition(p1Sock, (s) => s.pawns.blue[0] === 19 && s.diceRoll === null, 5000, 'move 2 done');
    p1Sock.emit('move_pawn', { roomCode: rc, playerId: p1Id, color: 'blue', pawnIndex: 0, targetPos: 19 });
    await moved2P;

    // Roll 3 (6) -> triggers penalty: pawn returns to -1, counter resets to 0, dice returns to idle (null), turn passes to P2!
    const anim3P = waitForEvent(p1Sock, 'dice_rolled_animated');
    const penDoneP = waitForRoomCondition(
      p2Sock,
      (s) =>
        s.pawns.blue[0] === -1 &&
        s.consecutiveSixes === 0 &&
        s.diceRoll === null &&
        getCurrentActiveColor(s) !== 'blue' &&
        getCurrentActiveColor(s) !== 'yellow',
      5000,
      '3rd six penalty synced to P2'
    );
    p1Sock.emit('roll_dice', { roomCode: rc, playerId: p1Id, forcedValue: 6 });
    const [anim3, afterPen] = await Promise.all([anim3P, penDoneP]);
    assert.equal(anim3.rolled, 6, 'Animated roll event reported 6');
    assert.equal(afterPen.pawns.blue[0], -1, 'Live server returned penalized pawn to -1');
    assert.equal(afterPen.consecutiveSixes, 0, 'Live server reset consecutiveSixes to 0');
    assert.equal(afterPen.diceRoll, null, 'Live server reset diceRoll to null (idle)');
    assert.equal(afterPen.currentLegalMoves?.length ?? 0, 0, 'Live server cleared currentLegalMoves');

    // Verify P2 can immediately roll the dice normally after P1's 3rd-6 penalty!
    const p2RollP = waitForRoomCondition(p2Sock, (s) => s.diceRoll === 4, 5000, 'P2 normal roll after penalty');
    p2Sock.emit('roll_dice', { roomCode: rc, playerId: p2Id, forcedValue: 4 });
    const p2Rolled = await p2RollP;
    assert.equal(p2Rolled.diceRoll, 4, 'Dice is idle and clickable for next player immediately after penalty');

    // 3B. Live Human safe-square test: pawn on safe square 34 stays protected on 3rd 6
    live.currentTurnIndex = PLAYER_ORDER.indexOf('blue');
    live.diceRoll = null;
    live.pendingBonus = 0;
    live.pawns.blue = [34, 10, -1, -1];
    live.consecutiveSixes = 2;
    live.lastMovedPawn = { color: 'blue', pawnIndex: 0 };

    const safePenP = waitForRoomCondition(
      p2Sock,
      (s) =>
        s.consecutiveSixes === 0 &&
        s.diceRoll === null &&
        getCurrentActiveColor(s) !== 'blue' &&
        getCurrentActiveColor(s) !== 'yellow',
      5000,
      'safe-square 3rd six synced'
    );
    p1Sock.emit('roll_dice', { roomCode: rc, playerId: p1Id, forcedValue: 6 });
    const afterSafePen = await safePenP;
    assert.equal(afterSafePen.pawns.blue[0], 34, 'Live server kept pawn on safe square 34 protected');
    assert.equal(afterSafePen.consecutiveSixes, 0);
    assert.equal(afterSafePen.diceRoll, null);

    // 3C. Bot vs Human (4p_ffa): Bot rolls 3rd 6 with NO pawn in safe square -> returns pawn to base, resets dice & counter
    const botRoomSock = createClient(baseUrl, { path: '/api/socket', transports: ['websocket'], query: { localOnly: 'true' } });
    openSockets.push(botRoomSock);
    await waitForEvent(botRoomSock, 'connect');

    const bHostId = `three6-bhost-${Date.now()}`;
    const bCreatedP = waitForRoomCondition(botRoomSock, (s) => Boolean(s.roomCode), 5000, 'bot room created');
    botRoomSock.emit('create_room', { playerId: bHostId, playerName: 'BHost', mode: 4, gameModeType: '4p_ffa' });
    const bCreated = await bCreatedP;
    const bRc = bCreated.roomCode;

    const bStartP = waitForRoomCondition(botRoomSock, (s) => s.status === 'PLAYING', 5000, 'bot match started');
    botRoomSock.emit('start_game', { roomCode: bRc, playerId: bHostId, fillWithBots: true });
    await bStartP;

    const botLive = rooms.get(bRc)!;
    // Set Yellow bot (turn index 0) with 2 sixes already, ordinary pawn at 26 (no safe pawns), next is Green (index 1)
    botLive.currentTurnIndex = 0; // yellow bot
    botLive.diceRoll = null;
    botLive.pendingBonus = 0;
    botLive.pawns.yellow = [26, -1, -1, -1];
    botLive.consecutiveSixes = 2;
    botLive.lastMovedPawn = { color: 'yellow', pawnIndex: 0 };

    // Execute bot's 3rd 6 via server engine roll + verify state & timer transition
    const origRandom = Math.random;
    Math.random = () => 0.99; // roll 6
    try {
      const rBot = executeDiceRoll(botLive);
      assert.equal(rBot.rolled, 6);
      assert.equal(rBot.threeSixesPenaltyTriggered, true, 'Bot 3rd six triggers penalty');
      assert.equal(botLive.pawns.yellow[0], -1, 'Bot unprotected pawn returned to base (-1)');
      assert.equal(botLive.consecutiveSixes, 0, 'Bot consecutiveSixes reset to 0');
      assert.equal(botLive.diceRoll, null, 'Bot diceRoll reset to null (idle)');
      assert.equal(botLive.currentTurnIndex, 1, 'Turn passed from bot to next player');
    } finally {
      Math.random = origRandom;
    }

    console.log('✅ Part 3 passed: Live Socket.IO Human & Bot third-6 flows verified.');
    console.log('\n🎉 ALL THIRD CONSECUTIVE 6 REGRESSION TESTS PASSED!');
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
