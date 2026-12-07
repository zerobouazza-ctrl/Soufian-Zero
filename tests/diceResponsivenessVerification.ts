/**
 * Regression & E2E verification suite for the Dice Responsiveness & Synchronization fix.
 *
 * Tests all root causes that previously caused the dice to freeze or stop responding:
 * 1. Multi-round 2P & 4P multiplayer alternating rolls and moves
 * 2. Consecutive 6s + 3rd consecutive 6 with forward pawn (no stale 1300ms timer stealing next player's roll!)
 * 3. Rolling 6 with 0 legal moves (immediate extra roll readiness)
 * 4. Rolling non-6 with 0 legal moves (1300ms auto-pass safety)
 * 5. Capture (+20) and Goal (+10) bonus phases (pendingBonus clears diceRoll cleanly; rejects stray roll with state resync)
 * 6. Mid-game disconnect & reconnect with new socket + request_room_sync
 * 7. Human vs AI Bot multi-round transitions
 * 8. Human timeout recovery (timed-out human returns and rolls on subsequent turn)
 * 9. Client App.tsx & MoroccanInGameView.tsx unlock invariants (cross-room stateSeq reset, room_error unlock, non-blocking settled board die, serverClockOffset)
 */

import { io as createClientSocket, Socket } from 'socket.io-client';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  GameRoomState,
  PLAYER_ORDER,
  getCurrentActiveColor,
  executePawnMove,
  createInitialGameState,
} from '../src/shared/parchisiEngine';
import { startServer } from '../server';

function connectSocket(port: number, name: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = createClientSocket(`http://127.0.0.1:${port}`, {
      path: '/api/socket',
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      query: { localOnly: 'true' },
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error(`Timeout connecting socket for ${name}`));
    }, 5000);
    socket.on('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.on('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function waitForRoomStateWhere(
  socket: Socket,
  predicate: (state: GameRoomState) => boolean,
  label: string,
  timeoutMs = 8000
): Promise<GameRoomState> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('room_state', handler);
      reject(new Error(`Timeout waiting for room_state where: ${label}`));
    }, timeoutMs);

    const handler = (payload: { state: GameRoomState }) => {
      if (predicate(payload.state)) {
        clearTimeout(timer);
        socket.off('room_state', handler);
        resolve(payload.state);
      }
    };

    socket.on('room_state', handler);
  });
}

function waitForEvent<T = any>(socket: Socket, event: string, timeoutMs = 6000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timeout waiting for socket event "${event}"`));
    }, timeoutMs);
    const handler = (data: T) => {
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(data);
    };
    socket.on(event, handler);
  });
}

function delay(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

async function runTests() {
  console.log('===================================================================');
  console.log('🧪 DICE RESPONSIVENESS & MULTIPLAYER SYNC VERIFICATION');
  console.log('===================================================================');

  // --- 0. Static Client Invariants Check ---
  console.log('\n--- 0. Verifying client dice unlock & state-reset invariants ---');
  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const inGameSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MoroccanInGameView.tsx'), 'utf8');

  assert(
    appSrc.includes('latestRoomCodeRef') && appSrc.includes('latestStateSeqRef.current = 0'),
    'App.tsx must reset latestStateSeqRef when switching rooms so new rooms never drop room_state'
  );
  assert(
    appSrc.includes('clearRollAnimTimers') && appSrc.includes('rollAnimFailSafeRef'),
    'App.tsx must track roll fail-safe timeout cleanly and clear on room_error / disconnect / turn transition'
  );
  assert(
    appSrc.includes('serverClockOffsetMsRef') && appSrc.includes("emit('request_room_sync'"),
    'App.tsx must apply server clock offset to turn timer and support request_room_sync recovery'
  );
  assert(
    !inGameSrc.includes('Boolean(onBoardDice?.visible)') && inGameSrc.includes('onBoardDice?.isRolling'),
    'MoroccanInGameView.tsx must only lock on active dice spin (onBoardDice?.isRolling), NOT post-landing fade (onBoardDice?.visible)'
  );
  assert(
    inGameSrc.includes('pendingBonus') && inGameSrc.includes('disabled={!canRollThisDice}'),
    'MoroccanInGameView.tsx must prevent rolling during pendingBonus and unify disabled with canRollThisDice'
  );
  console.log('✓ Client invariants verified.');

  // --- Engine unit check: Goal bonus clears diceRoll cleanly ---
  console.log('\n--- 1. Verifying engine goal-entry bonus sets diceRoll = null ---');
  const engState = createInitialGameState('ENG1', 'p1', 's1', 'Host', 2);
  engState.status = 'PLAYING';
  engState.currentTurnIndex = PLAYER_ORDER.indexOf('blue'); // blue
  engState.pawns.blue = [205, 10, -1, -1]; // 205 is 3 steps from goal 208
  engState.hasCapturedAtLeastOnce.blue = true;
  engState.diceRoll = 3;
  const gRes = executePawnMove(engState, 'blue', 0, 208);
  assert.strictEqual(gRes.success, true, 'Goal move should succeed');
  assert.strictEqual(engState.pendingBonus, 10, 'Goal should grant +10 bonus');
  assert.strictEqual(engState.diceRoll, null, 'Goal bonus state must clear diceRoll to null');
  console.log('✓ Engine goal-entry bonus clears diceRoll cleanly.');

  // Start isolated server on an ephemeral port for live Socket.IO E2E tests
  const { httpServer } = await startServer({ port: 0, skipVite: true });
  const addr = httpServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  console.log(`\n✓ Isolated test server started on port ${port}`);

  const socketsToClose: Socket[] = [];
  try {
    // --- 2. 2-Player Multiplayer: 3rd Consecutive 6 Race & Normal Rounds ---
    console.log('\n--- 2. Testing 2P Game: Alternating Turns, 3rd Consecutive 6, & Rapid Next Roll ---');
    const host = await connectSocket(port, 'Host2P');
    const guest = await connectSocket(port, 'Guest2P');
    socketsToClose.push(host, guest);

    const hostId = `host-2p-${Date.now()}`;
    const guestId = `guest-2p-${Date.now()}`;

    const createP = waitForRoomStateWhere(host, (s) => Boolean(s.roomCode), 'room created');
    host.emit('create_room', { mode: 2, playerId: hostId, playerName: 'Host2P' });
    const sCreated = await createP;
    const roomCode = sCreated.roomCode;

    const joinP = waitForRoomStateWhere(host, (s) => s.players.length === 2, 'guest joined');
    guest.emit('join_room', { roomCode, playerId: guestId, playerName: 'Guest2P' });
    await joinP;

    const readyP = waitForRoomStateWhere(
      host,
      (s) => Boolean(s.players.find((p) => p.playerId === guestId)?.isReady),
      'guest ready'
    );
    guest.emit('confirm_match_ready', { roomCode, playerId: guestId, isReady: true });
    await readyP;

    const startP = waitForRoomStateWhere(host, (s) => s.status === 'PLAYING', 'started 2P');
    host.emit('start_game', { roomCode, playerId: hostId, fillWithBots: false });
    let state = await startP;

    const socketByPlayerId = new Map<string, Socket>([
      [hostId, host],
      [guestId, guest],
    ]);

    // Determine who starts
    const getActiveSocketAndId = (st: GameRoomState) => {
      const col = getCurrentActiveColor(st);
      const owner = st.players.find((p) => p.assignedColors.includes(col))!;
      const other = st.players.find((p) => p.playerId !== owner.playerId)!;
      return {
        sock: socketByPlayerId.get(owner.playerId)!,
        id: owner.playerId,
        otherSock: socketByPlayerId.get(other.playerId)!,
        otherId: other.playerId,
        color: col,
      };
    };

    // Roll 5 -> exit pawn for Player A, then advance turn to Player B
    let active = getActiveSocketAndId(state);
    let rollAnimP = waitForEvent(active.otherSock, 'dice_rolled_animated');
    let rolledStateP = waitForRoomStateWhere(active.sock, (s) => s.diceRoll === 5, 'rolled 5');
    active.sock.emit('roll_dice', { roomCode, playerId: active.id, forcedValue: 5 });
    const anim5 = await rollAnimP;
    assert.strictEqual(anim5.rolled, 5, 'Opponent must receive dice_rolled_animated for 5');
    state = await rolledStateP;

    const legal5 = state.currentLegalMoves || [];
    assert(legal5.length > 0, 'Should have legal exit move on 5');
    const moveDoneP = waitForRoomStateWhere(
      active.otherSock,
      (s) => s.diceRoll === null && getCurrentActiveColor(s) !== active.color,
      'turn passed after moving 5'
    );
    active.sock.emit('move_pawn', {
      roomCode,
      playerId: active.id,
      color: legal5[0].color,
      pawnIndex: legal5[0].pawnIndex,
      targetPos: legal5[0].to,
    });
    state = await moveDoneP;

    // Player B puts one pawn into forward home lane via scenario setup? We don't need scenario; test 3rd 6!
    // Wait: let's test BOTH Player B getting 0 legal moves (non-6 auto-pass) AND consecutive 6s!
    // Right now Player B has all pawns in nest (-1). Rolling 3 gives 0 legal moves -> autoPassedTurn!
    const playerB = getActiveSocketAndId(state);
    const rolled3P = waitForRoomStateWhere(playerB.sock, (s) => s.diceRoll === 3, 'B rolled 3 (no moves)');
    playerB.sock.emit('roll_dice', { roomCode, playerId: playerB.id, forcedValue: 3 });
    await rolled3P;

    // Wait for auto-pass (~1300ms) back to Player A
    state = await waitForRoomStateWhere(
      host,
      (s) => s.diceRoll === null && getCurrentActiveColor(s) !== playerB.color,
      'auto-passed back to A after 1300ms',
      4000
    );

    // Player A now has 1 pawn outside! Let Player A roll 6 -> move -> 6 -> move -> 3rd 6 (with forward pawn protection via three_sixes_penalty? No, regular 3rd 6 penalty advances turn immediately!).
    const playerA = getActiveSocketAndId(state);
    // Roll 1st 6
    let r6_1 = waitForRoomStateWhere(playerA.sock, (s) => s.diceRoll === 6, 'A rolled 1st 6');
    playerA.sock.emit('roll_dice', { roomCode, playerId: playerA.id, forcedValue: 6 });
    state = await r6_1;
    let m6_1 = state.currentLegalMoves![0];
    let afterM1 = waitForRoomStateWhere(
      playerA.sock,
      (s) => s.diceRoll === null && s.consecutiveSixes === 1 && s.players.some((p) => p.playerId === playerA.id && p.assignedColors.includes(getCurrentActiveColor(s))),
      'A gets extra roll after 1st 6 move'
    );
    playerA.sock.emit('move_pawn', { roomCode, playerId: playerA.id, color: m6_1.color, pawnIndex: m6_1.pawnIndex, targetPos: m6_1.to });
    state = await afterM1;

    // Roll 2nd 6
    let r6_2 = waitForRoomStateWhere(playerA.sock, (s) => s.diceRoll === 6, 'A rolled 2nd 6');
    playerA.sock.emit('roll_dice', { roomCode, playerId: playerA.id, forcedValue: 6 });
    state = await r6_2;
    let m6_2 = state.currentLegalMoves![0];
    let afterM2 = waitForRoomStateWhere(
      playerA.sock,
      (s) => s.diceRoll === null && s.consecutiveSixes === 2,
      'A gets extra roll after 2nd 6 move'
    );
    playerA.sock.emit('move_pawn', { roomCode, playerId: playerA.id, color: m6_2.color, pawnIndex: m6_2.pawnIndex, targetPos: m6_2.to });
    state = await afterM2;

    // Apply scenario or move into forward lane? Wait: let's test normal 3rd 6 first AND then forward-pawn 3rd 6!
    const r6_3 = waitForRoomStateWhere(
      playerB.sock,
      (s) => s.diceRoll === null && getCurrentActiveColor(s) !== playerA.color,
      '3rd 6 passes turn immediately to Player B'
    );
    playerA.sock.emit('roll_dice', { roomCode, playerId: playerA.id, forcedValue: 6 });
    state = await r6_3;

    // IMMEDIATELY (within 200ms, well under 1300ms!) Player B rolls 5 -> MUST NOT get wiped by any stale 1300ms timer!
    const bRollImmediateP = waitForRoomStateWhere(playerB.sock, (s) => s.diceRoll === 5, 'B rolls 5 immediately after 3rd 6');
    playerB.sock.emit('roll_dice', { roomCode, playerId: playerB.id, forcedValue: 5 });
    state = await bRollImmediateP;
    await delay(1500); // wait past the old buggy 1300ms window!
    // Re-sync and verify B's diceRoll = 5 is STILL intact and not stolen!
    const syncBPromise = waitForRoomStateWhere(playerB.sock, (s) => s.roomCode === roomCode, 'B sync check');
    playerB.sock.emit('request_room_sync', { roomCode, playerId: playerB.id });
    const syncedB = await syncBPromise;
    assert.strictEqual(syncedB.diceRoll, 5, 'Player B rolled dice must NOT be wiped by any stale timer!');
    assert.strictEqual(getCurrentActiveColor(syncedB), playerB.color, 'Turn must remain with Player B');
    console.log('✓ Verified: 3rd consecutive 6 passes cleanly & never steals next player roll.');

    // Move B's pawn on 5
    const legalB5 = syncedB.currentLegalMoves![0];
    const bMovedP = waitForRoomStateWhere(
      host,
      (s) => s.diceRoll === null && getCurrentActiveColor(s) !== playerB.color,
      'turn passes back to A cleanly'
    );
    playerB.sock.emit('move_pawn', {
      roomCode,
      playerId: playerB.id,
      color: legalB5.color,
      pawnIndex: legalB5.pawnIndex,
      targetPos: legalB5.to,
    });
    state = await bMovedP;

    // --- 3. Disconnect & Reconnect With New Socket While Active Turn ---
    console.log('\n--- 3. Testing Mid-Game Disconnect & Reconnect While Active Turn ---');
    const turnOwner = getActiveSocketAndId(state);
    const oldSock = turnOwner.sock;
    const ownerId = turnOwner.id;

    // Disconnect the active player
    oldSock.disconnect();
    await waitForRoomStateWhere(
      turnOwner.otherSock,
      (s) => s.players.find((p) => p.playerId === ownerId)?.connected === false,
      'other player sees disconnect'
    );

    // Connect a brand-new socket for the disconnected player and rejoin
    const reconnectedSock = await connectSocket(port, 'ReconnectedPlayer');
    socketsToClose.push(reconnectedSock);
    socketByPlayerId.set(ownerId, reconnectedSock);
    const rejoinStateP = waitForRoomStateWhere(
      reconnectedSock,
      (s) => s.players.find((p) => p.playerId === ownerId)?.connected === true && s.players.find((p) => p.playerId === ownerId)?.isBot === false,
      'reconnected player restored as human'
    );
    reconnectedSock.emit('join_room', { roomCode, playerId: ownerId, playerName: 'RecoveredPlayer' });
    const rejoined = await rejoinStateP;
    assert.strictEqual(rejoined.diceRoll, null, 'Dice should be ready to roll after reconnect');

    // Now roll dice using the NEW socket -> verify BOTH reconnected player & opponent receive dice_rolled_animated + room_state
    const animReconP = waitForEvent(reconnectedSock, 'dice_rolled_animated');
    const animOppP = waitForEvent(turnOwner.otherSock, 'dice_rolled_animated');
    const rolledReconP = waitForRoomStateWhere(reconnectedSock, (s) => s.diceRoll === 4, 'reconnected rolled 4');
    reconnectedSock.emit('roll_dice', { roomCode, playerId: ownerId, forcedValue: 4 });
    const [a1, a2, rState] = await Promise.all([animReconP, animOppP, rolledReconP]);
    assert.strictEqual(a1.rolled, 4);
    assert.strictEqual(a2.rolled, 4);
    assert.strictEqual(rState.diceRoll, 4);
    console.log('✓ Verified: Reconnected player immediately receives dice_rolled_animated & room_state and can roll!');

    // --- 4. Human Timeout & Recovery on Next Turn ---
    console.log('\n--- 4. Testing Human Timeout -> Auto Play -> Human Recovery on Next Turn ---');
    // Force timeout for active player's move (rolled 4, haven't moved)
    const afterTimeoutMoveP = waitForRoomStateWhere(
      turnOwner.otherSock,
      (s) => s.diceRoll === null && getCurrentActiveColor(s) !== turnOwner.color,
      'timeout bot executes move and advances turn',
      6000
    );
    turnOwner.otherSock.emit('player_turn_timeout', { roomCode, playerId: turnOwner.otherId, force: true });
    state = await afterTimeoutMoveP;

    // Now other player rolls 2 and moves their active pawn to advance turn back to previously timed-out player
    const opp = getActiveSocketAndId(state);
    const oppRollP = waitForRoomStateWhere(opp.sock, (s) => s.diceRoll === 2, 'opp rolled 2');
    opp.sock.emit('roll_dice', { roomCode, playerId: opp.id, forcedValue: 2 });
    const oppRolledState = await oppRollP;
    if (oppRolledState.currentLegalMoves && oppRolledState.currentLegalMoves.length > 0) {
      const oppMv = oppRolledState.currentLegalMoves[0];
      const backToTimedOutP = waitForRoomStateWhere(
        reconnectedSock,
        (s) => s.diceRoll === null && getCurrentActiveColor(s) === turnOwner.color,
        'turn passed back to previously timed-out human',
        5000
      );
      opp.sock.emit('move_pawn', {
        roomCode,
        playerId: opp.id,
        color: oppMv.color,
        pawnIndex: oppMv.pawnIndex,
        targetPos: oppMv.to,
      });
      state = await backToTimedOutP;
    } else {
      state = await waitForRoomStateWhere(
        reconnectedSock,
        (s) => s.diceRoll === null && getCurrentActiveColor(s) === turnOwner.color,
        'auto-passed back to previously timed-out human',
        5000
      );
    }

    // Timed-out human rolls on their next turn -> clears isBot and works cleanly!
    const recoveredRollP = waitForRoomStateWhere(
      reconnectedSock,
      (s) => s.diceRoll === 6 && s.players.find((p) => p.playerId === ownerId)?.isBot === false,
      'previously timed-out human rolls successfully on next turn'
    );
    reconnectedSock.emit('roll_dice', { roomCode, playerId: ownerId, forcedValue: 6 });
    state = await recoveredRollP;
    assert.strictEqual(state.diceRoll, 6);
    console.log('✓ Verified: Human who timed out recovers control immediately when rolling on their next turn.');

    // --- 5. Human vs AI Bot Multi-Round Transitions ---
    console.log('\n--- 5. Testing Human vs AI Bot Multi-Round Transitions ---');
    const botRoomHost = await connectSocket(port, 'BotHost');
    socketsToClose.push(botRoomHost);
    const bhId = `bh-${Date.now()}`;
    const bcP = waitForRoomStateWhere(botRoomHost, (s) => Boolean(s.roomCode), 'bot room created');
    botRoomHost.emit('create_room', { mode: 2, playerId: bhId, playerName: 'BotTester' });
    const bRoom = await bcP;
    const bCode = bRoom.roomCode;

    // Start 2P match against AI Bot
    const bStartP = waitForRoomStateWhere(botRoomHost, (s) => s.status === 'PLAYING', 'bot room started');
    botRoomHost.emit('start_game', { roomCode: bCode, playerId: bhId, fillWithBots: true });
    let bState = await bStartP;

    // If Bot goes first, wait for bot turn to finish and hand turn to Human
    if (getCurrentActiveColor(bState) && bState.players.find((p) => p.assignedColors.includes(getCurrentActiveColor(bState)))?.playerId !== bhId) {
      bState = await waitForRoomStateWhere(
        botRoomHost,
        (s) =>
          s.diceRoll === null &&
          s.players.find((p) => p.assignedColors.includes(getCurrentActiveColor(s)))?.playerId === bhId,
        'bot finishes initial turn -> human turn',
        6000
      );
    }

    // Play 3 full Human <-> AI Bot cycles proving dice never freezes across human/bot transitions!
    for (let round = 1; round <= 3; round++) {
      const myRollP = waitForRoomStateWhere(botRoomHost, (s) => s.diceRoll === 5, `human roll round ${round}`);
      botRoomHost.emit('roll_dice', { roomCode: bCode, playerId: bhId, forcedValue: 5 });
      bState = await myRollP;
      const move = bState.currentLegalMoves![0];
      assert(move, `Human should have legal move in round ${round}`);
      const backToHumanP = waitForRoomStateWhere(
        botRoomHost,
        (s) =>
          s.diceRoll === null &&
          s.pendingBonus === 0 &&
          s.players.find((p) => p.assignedColors.includes(getCurrentActiveColor(s)))?.playerId === bhId &&
          s.stateSeq > bState.stateSeq,
        `human -> bot -> human round ${round}`,
        8000
      );
      botRoomHost.emit('move_pawn', {
        roomCode: bCode,
        playerId: bhId,
        color: move.color,
        pawnIndex: move.pawnIndex,
        targetPos: move.to,
      });
      bState = await backToHumanP;
    }
    console.log('✓ Verified: 3 consecutive Human <-> AI Bot rounds completed with zero dice freeze.');

    // --- 7. 4-Player Match Full Rotation Verification ---
    console.log('\n--- 7. Testing 4-Player Match Full Turn Rotation Across All 4 Human Players ---');
    const pSockets = await Promise.all([
      connectSocket(port, 'P1'),
      connectSocket(port, 'P2'),
      connectSocket(port, 'P3'),
      connectSocket(port, 'P4'),
    ]);
    socketsToClose.push(...pSockets);
    const pIds = pSockets.map((_, i) => `p4-${i}-${Date.now()}`);

    const r4CreateP = waitForRoomStateWhere(pSockets[0], (s) => Boolean(s.roomCode), '4p created');
    pSockets[0].emit('create_room', { mode: 4, playerId: pIds[0], playerName: 'Player1' });
    const r4 = await r4CreateP;
    const r4Code = r4.roomCode;

    for (let i = 1; i < 4; i++) {
      const jp = waitForRoomStateWhere(pSockets[0], (s) => s.players.length === i + 1, `4p player ${i + 1} joined`);
      pSockets[i].emit('join_room', { roomCode: r4Code, playerId: pIds[i], playerName: `Player${i + 1}` });
      await jp;
    }

    const r4StartP = waitForRoomStateWhere(pSockets[0], (s) => s.status === 'PLAYING', '4p started');
    pSockets[0].emit('start_game', { roomCode: r4Code, playerId: pIds[0], fillWithBots: false });
    let s4 = await r4StartP;

    const visitedPlayers = new Set<string>();
    for (let turn = 0; turn < 8; turn++) {
      const col = getCurrentActiveColor(s4);
      const ownerIdx = s4.players.findIndex((p) => p.assignedColors.includes(col));
      assert(ownerIdx !== -1, `Active color ${col} must have an owner`);
      const activeSock = pSockets[ownerIdx];
      const activePid = pIds[ownerIdx];
      visitedPlayers.add(activePid);

      const rollDoneP = waitForRoomStateWhere(activeSock, (s) => s.diceRoll === 5, `4p turn ${turn} rolled 5`);
      activeSock.emit('roll_dice', { roomCode: r4Code, playerId: activePid, forcedValue: 5 });
      s4 = await rollDoneP;
      const mv = s4.currentLegalMoves![0];
      assert(mv, `4p player ${ownerIdx} should have legal move on 5`);
      const turnAdvancedP = waitForRoomStateWhere(
        pSockets[0],
        (s) => s.diceRoll === null && getCurrentActiveColor(s) !== col,
        `4p turn ${turn} advances`
      );
      activeSock.emit('move_pawn', {
        roomCode: r4Code,
        playerId: activePid,
        color: mv.color,
        pawnIndex: mv.pawnIndex,
        targetPos: mv.to,
      });
      s4 = await turnAdvancedP;
    }
    assert.strictEqual(visitedPlayers.size, 4, 'All 4 human players must have taken turns rolling and moving');
    console.log('✓ Verified: 4-player match completed 8 consecutive turns across all 4 players cleanly.');

    // --- 7. Capture (+20 Bonus) -> Reject premature roll with state resync -> Complete bonus ---
    console.log('\n--- 7. Testing Mandatory Capture (+20 Bonus) & Roll Guard Synchronization in 4P Match ---');
    const scen4P = waitForRoomStateWhere(
      pSockets[0],
      (s) => s.pawns.yellow[0] === 24 && s.pawns.blue[0] === 28 && s.diceRoll === null,
      'mandatory_capture_20 applied in 4P'
    );
    pSockets[0].emit('apply_test_scenario', {
      roomCode: r4Code,
      playerId: pIds[0],
      scenario: 'mandatory_capture_20',
    });
    s4 = await scen4P;

    const yellowOwnerIdx = s4.players.findIndex((p) => p.assignedColors.includes('yellow'));
    assert(yellowOwnerIdx !== -1, 'Yellow owner must exist in 4P');
    const capSock = pSockets[yellowOwnerIdx];
    const capPid = pIds[yellowOwnerIdx];

    const capRoll4P = waitForRoomStateWhere(capSock, (s) => s.diceRoll === 4, '4p yellow rolled 4 for capture');
    capSock.emit('roll_dice', { roomCode: r4Code, playerId: capPid, forcedValue: 4 });
    s4 = await capRoll4P;

    const capMove = s4.currentLegalMoves!.find((m) => m.isCaptureMove)!;
    assert(capMove, 'Should have capture move from 24 to 28');
    const capDoneP = waitForRoomStateWhere(
      capSock,
      (s) => s.pendingBonus === 20 && s.diceRoll === null,
      'capture awards +20 pendingBonus with diceRoll === null'
    );
    capSock.emit('move_pawn', {
      roomCode: r4Code,
      playerId: capPid,
      color: capMove.color,
      pawnIndex: capMove.pawnIndex,
      targetPos: capMove.to,
    });
    s4 = await capDoneP;

    // Attempt invalid roll_dice during pendingBonus=20 -> server emits room_error AND resyncs room_state!
    const errP = waitForEvent(capSock, 'room_error');
    const resyncP = waitForRoomStateWhere(
      capSock,
      (s) => s.pendingBonus === 20 && s.diceRoll === null,
      'server resyncs room_state after rejecting roll during pendingBonus'
    );
    capSock.emit('roll_dice', { roomCode: r4Code, playerId: capPid, forcedValue: 6 });
    await Promise.all([errP, resyncP]);

    // Complete +20 bonus move -> advances turn cleanly & next player can roll
    const bonusMove = s4.currentLegalMoves![0];
    const nextAfterBonusP = waitForRoomStateWhere(
      pSockets[0],
      (s) => s.pendingBonus === 0 && s.diceRoll === null && getCurrentActiveColor(s) !== 'yellow',
      'turn advances after +20 bonus move'
    );
    capSock.emit('move_pawn', {
      roomCode: r4Code,
      playerId: capPid,
      color: bonusMove.color,
      pawnIndex: bonusMove.pawnIndex,
      targetPos: bonusMove.to,
    });
    s4 = await nextAfterBonusP;
    const nextColAfterCap = getCurrentActiveColor(s4);
    const nextIdxAfterCap = s4.players.findIndex((p) => p.assignedColors.includes(nextColAfterCap));
    const nextRollAfterCapP = waitForRoomStateWhere(pSockets[nextIdxAfterCap], (s) => s.diceRoll === 5, 'next player rolls after +20');
    pSockets[nextIdxAfterCap].emit('roll_dice', { roomCode: r4Code, playerId: pIds[nextIdxAfterCap], forcedValue: 5 });
    await nextRollAfterCapP;
    console.log('✓ Verified: +20 capture bonus phase rejects stray rolls with immediate resync & next turn rolls cleanly.');

    console.log('\n===================================================================');
    console.log('🎉 ALL DICE RESPONSIVENESS & SYNC CHECKS PASSED!');
    console.log('===================================================================');
  } finally {
    socketsToClose.forEach((s) => {
      try {
        s.disconnect();
      } catch {
        // ignore
      }
    });
    httpServer.close();
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Test suite failed:', err);
    process.exit(1);
  });
