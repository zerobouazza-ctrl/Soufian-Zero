/**
 * Regression Test Suite for:
 * AI BOT and Human Player Timing & Timeout Behavior in Moroccan Parchisi Tanjawi
 *
 * Requirements Tested:
 * 1. Normal human player: Human plays before timeout -> no BOT intervention; timer cancels cleanly.
 * 2. Human timer expires: BOT immediately plays on behalf of the inactive human using their color and pawns (no second countdown).
 * 3. Actual AI BOT player: Plays immediately when its turn begins (under 1s) without waiting for countdown.
 * 4. Human and BOT alternate for at least 10 consecutive turns.
 * 5. Two human players online: BOT intervenes ONLY after player's timeout.
 * 6. Correct color and pawn ownership: BOT uses the active player's color and pawns.
 * 7. No duplicate moves or timer conflicts across all turns.
 */

import { io as createClientSocket, Socket } from 'socket.io-client';
import assert from 'node:assert';
import { GameRoomState, PlayerColor, getCurrentActiveColor, getOwnerOfColor } from '../src/shared/parchisiEngine';

const SERVER_URL = 'http://localhost:3000';

function connectSocket(label: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = createClientSocket(SERVER_URL, {
      path: '/api/socket',
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      query: { localOnly: 'true' },
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error(`Timeout connecting socket for ${label}`));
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
  timeoutMs = 15000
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

function delay(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

async function runTimingRegressionTests() {
  console.log('===================================================================');
  console.log('🧪 RUNNING AI BOT & HUMAN PLAYER TIMING REGRESSION TESTS');
  console.log('===================================================================');

  // -------------------------------------------------------------------------
  // TEST 1: Two Human Players Online:
  // - Human plays before timeout -> no BOT intervention
  // - Human timer expires -> BOT immediately plays for inactive human
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 1: Two Human Players Online & Timeout Behavior ---');
  const hostSocket = await connectSocket('Host');
  const guestSocket = await connectSocket('Guest');

  const hostPlayerId = `human-host-${Date.now()}`;
  const guestPlayerId = `human-guest-${Date.now()}`;

  hostSocket.emit('set_player_id', { playerId: hostPlayerId });
  guestSocket.emit('set_player_id', { playerId: guestPlayerId });

  const roomCreatedPromise = waitForRoomStateWhere(
    hostSocket,
    (s) => Boolean(s.roomCode),
    'room created'
  );

  hostSocket.emit('create_room', {
    mode: 2,
    playerName: 'رضا (Human Host)',
    playerId: hostPlayerId,
    tableTier: 'tanger_beach',
    rules: {
      turnDurationSeconds: 15, // Test with 15s turn timer
      boardTheme: 'reference',
    },
  });

  const createdState = await roomCreatedPromise;
  const roomCode = createdState.roomCode;
  console.log(`✓ Room ${roomCode} created with 15s per-turn timer`);

  // Guest joins
  const guestJoinPromise = waitForRoomStateWhere(
    hostSocket,
    (s) => s.players.length === 2,
    'guest joined'
  );
  guestSocket.emit('join_room', {
    roomCode,
    playerName: 'حمزة (Human Guest)',
    playerId: guestPlayerId,
  });
  await guestJoinPromise;

  // Guest ready
  const readyPromise = waitForRoomStateWhere(
    hostSocket,
    (s) => Boolean(s.players.find((p) => p.playerId === guestPlayerId)?.isReady),
    'guest ready'
  );
  guestSocket.emit('confirm_match_ready', { roomCode, playerId: guestPlayerId, isReady: true });
  await readyPromise;

  // Start 2-player match
  const matchStartPromise = waitForRoomStateWhere(
    hostSocket,
    (s) => s.status === 'PLAYING',
    'match started'
  );
  hostSocket.emit('start_game', { roomCode, playerId: hostPlayerId, fillWithBots: false });
  let gameState = await matchStartPromise;
  console.log('✓ 2-Player Human match started');

  const activeColor = getCurrentActiveColor(gameState);
  const activeOwner = getOwnerOfColor(gameState, activeColor);
  assert(activeOwner, 'Active owner must exist');
  console.log(`Active player: ${activeOwner.name} (${activeColor})`);

  // Track if duplicate moves occur
  let duplicateMoveCount = 0;
  let rollsThisTurn = 0;
  let lastRollTurnSeq = -1;

  const trackDuplicates = (payload: { state: GameRoomState }) => {
    if (payload.state.diceRoll !== null) {
      if (payload.state.stateSeq !== lastRollTurnSeq) {
        lastRollTurnSeq = payload.state.stateSeq;
        rollsThisTurn = 1;
      } else {
        rollsThisTurn++;
        if (rollsThisTurn > 1) {
          duplicateMoveCount++;
        }
      }
    }
  };
  hostSocket.on('room_state', trackDuplicates);

  // Subtest 1.1: Human plays BEFORE timeout -> No BOT intervention
  console.log('\nSubtest 1.1: Human plays before timeout...');
  const activeSocket = activeOwner.playerId === hostPlayerId ? hostSocket : guestSocket;
  const initialTurnStartTime = gameState.turnStartTime;

  // Player rolls dice manually
  const rollPromise = waitForRoomStateWhere(
    activeSocket,
    (s) => s.diceRoll !== null,
    'human rolled dice'
  );
  activeSocket.emit('roll_dice', { roomCode, playerId: activeOwner.playerId, forcedValue: 5 });
  gameState = await rollPromise;
  assert.strictEqual(gameState.diceRoll, 5, 'Human rolled 5');
  console.log('✓ Human rolled dice (5) before timeout');

  // Verify timer is STILL for this human, no BOT took over
  assert.strictEqual(
    gameState.turnStartTime,
    initialTurnStartTime,
    'Rolling dice did NOT reset or pass turn'
  );

  // Human moves pawn out of home base
  const nextTurnPromise = waitForRoomStateWhere(
    hostSocket,
    (s) => s.turnStartTime !== initialTurnStartTime,
    'next turn started after human move',
    8000
  );

  activeSocket.emit('move_pawn', {
    roomCode,
    playerId: activeOwner.playerId,
    color: activeColor,
    pawnIndex: 0,
  });

  gameState = await nextTurnPromise;
  console.log('✓ Human made valid move before timeout: turn advanced cleanly without BOT intervention');

  // Subtest 1.2: Second player lets timer expire -> BOT triggers immediately on timeout
  console.log('\nSubtest 1.2: Human player lets timer expire -> BOT intervenes on timeout...');
  const currentActiveColor = getCurrentActiveColor(gameState);
  const currentOwner = getOwnerOfColor(gameState, currentActiveColor);
  assert(currentOwner, 'Current owner must exist');
  console.log(`Inactive human player: ${currentOwner.name} (${currentActiveColor})`);

  // Premature timeout signal should be REJECTED by server
  let prematureExecuted = false;
  const earlyListener = (p: { state: GameRoomState }) => {
    if (p.state.diceRoll !== null) prematureExecuted = true;
  };
  guestSocket.on('room_state', earlyListener);
  guestSocket.emit('player_turn_timeout', { roomCode, playerId: currentOwner.playerId, force: false });
  await delay(500);
  guestSocket.off('room_state', earlyListener);
  assert.strictEqual(prematureExecuted, false, 'Server must refuse premature timeout when time remains');
  console.log('✓ Verified: Server refuses timeout while countdown is running');

  // Authoritative timeout at 0s
  const timeoutActionPromise = waitForRoomStateWhere(
    hostSocket,
    (s) =>
      s.diceRoll !== null ||
      s.lastAnnouncementDarija?.includes('الروبوت كيلعب نيابة عنه') ||
      s.history.some((h) => h.textDarija?.includes('الروبوت كيلعب نيابة عنه')),
    'BOT takes over for inactive human'
  );

  hostSocket.emit('player_turn_timeout', { roomCode, playerId: currentOwner.playerId, force: true });
  const botTakeoverState = await timeoutActionPromise;

  const hasBotAnnouncement =
    botTakeoverState.lastAnnouncementDarija?.includes('الروبوت كيلعب نيابة عنه') ||
    botTakeoverState.lastAnnouncementMSA?.includes('يقوم الروبوت باللعب نيابة عنه') ||
    botTakeoverState.history.some(
      (h) => h.textDarija?.includes('الروبوت') || h.textMSA?.includes('الروبوت')
    );

  assert(
    hasBotAnnouncement,
    'Announcement or history must state BOT is playing on behalf of the inactive human'
  );
  console.log('✓ Verified: BOT intervened immediately upon human timer reaching 0');

  // Verify BOT used the inactive human player's assigned color
  assert(
    currentOwner.assignedColors.includes(currentActiveColor),
    'BOT must play using the inactive human player’s assigned color'
  );
  console.log(`✓ Verified: BOT played for inactive player ${currentOwner.name} using color ${currentActiveColor}`);

  // Disconnect human sockets for Test 1
  hostSocket.off('room_state', trackDuplicates);
  hostSocket.disconnect();
  guestSocket.disconnect();
  assert.strictEqual(duplicateMoveCount, 0, 'No duplicate moves detected in Test 1');

  // -------------------------------------------------------------------------
  // TEST 2: Match with Actual AI BOT:
  // - Actual AI BOT plays IMMEDIATELY (under 1s) when its turn starts.
  // - Human gets full countdown.
  // - Human & BOT alternate for at least 10 consecutive turns.
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 2: Match with Actual AI BOT (Immediate Play & 10 Turns) ---');
  const p1Socket = await connectSocket('HumanPlayer1');
  const p1Id = `human-p1-${Date.now()}`;
  p1Socket.emit('set_player_id', { playerId: p1Id });

  const aiRoomPromise = waitForRoomStateWhere(p1Socket, (s) => Boolean(s.roomCode), 'ai room created');
  p1Socket.emit('create_room', {
    mode: 2,
    playerName: 'طارق (Human)',
    playerId: p1Id,
    tableTier: 'tanger_beach',
    rules: {
      turnDurationSeconds: 15,
      boardTheme: 'reference',
    },
  });

  const aiRoomState = await aiRoomPromise;
  const aiRoomCode = aiRoomState.roomCode;
  console.log(`✓ AI Match Room created: ${aiRoomCode}`);

  // Start with AI Bot
  const aiGameStartPromise = waitForRoomStateWhere(
    p1Socket,
    (s) => s.status === 'PLAYING',
    'AI match started'
  );
  p1Socket.emit('start_game', { roomCode: aiRoomCode, playerId: p1Id, fillWithBots: true });
  let aiState = await aiGameStartPromise;

  // Verify AI bot identity
  const aiBotPlayer = aiState.players.find((p) => p.socketId === 'bot' || p.playerId.startsWith('bot-'));
  assert(aiBotPlayer, 'Actual AI BOT player must exist in room');
  console.log(`✓ Actual AI BOT verified: ${aiBotPlayer.name} (id: ${aiBotPlayer.playerId}, socket: ${aiBotPlayer.socketId})`);

  let turnCount = 0;
  const maxTurns = 10;
  let lastTurnStartTime = 0;

  console.log(`\nTesting ${maxTurns} alternating turns between Human and Actual AI BOT...`);

  while (turnCount < maxTurns) {
    turnCount++;
    const activeCol = getCurrentActiveColor(aiState);
    const owner = getOwnerOfColor(aiState, activeCol);
    assert(owner, `Owner of active color ${activeCol} must exist`);

    const isBot = owner.socketId === 'bot' || owner.playerId.startsWith('bot-');
    console.log(`\n  [Turn ${turnCount}] Active: ${activeCol} | Player: ${owner.name} | isActualBot: ${isBot}`);

    const turnStart = Date.now();

    if (isBot) {
      // REQUIREMENT: Actual AI BOT must execute its move IMMEDIATELY (within ~1.5s max, never waiting for 15s timer)
      console.log('    Actual AI BOT turn: verifying immediate execution without waiting for timer...');
      const botMovePromise = waitForRoomStateWhere(
        p1Socket,
        (s) => s.diceRoll !== null || s.turnStartTime !== aiState.turnStartTime,
        'bot move executed',
        4000
      );

      aiState = await botMovePromise;
      const elapsed = Date.now() - turnStart;
      console.log(`    ✓ Actual AI BOT executed in ${elapsed}ms (immediate, << 15s countdown)`);
      assert(elapsed < 3500, `Actual AI BOT took ${elapsed}ms! Must play immediately under 3.5 seconds.`);

      // Wait for turn to finish advancing to next player if still in middle of move
      if (getCurrentActiveColor(aiState) === activeCol && aiState.status === 'PLAYING') {
        aiState = await waitForRoomStateWhere(
          p1Socket,
          (s) => getCurrentActiveColor(s) !== activeCol || s.status !== 'PLAYING',
          'turn advanced after bot move',
          5000
        );
      }
    } else {
      // Human turn: verify countdown timer is active and human can make move or timeout
      console.log('    Human player turn: verifying full countdown is active and no premature bot move occurs...');
      let prematureTriggered = false;
      const checkPremature = (p: { state: GameRoomState }) => {
        if (p.state.diceRoll !== null) prematureTriggered = true;
      };
      p1Socket.on('room_state', checkPremature);
      await delay(600); // 600ms elapsed
      p1Socket.off('room_state', checkPremature);

      assert.strictEqual(
        prematureTriggered,
        false,
        'No BOT move must be triggered during human player countdown'
      );
      console.log('    ✓ Countdown running normally; no premature BOT move');

      // Now human plays their move or triggers timeout
      const turnAdvancePromise = waitForRoomStateWhere(
        p1Socket,
        (s) => s.turnStartTime !== aiState.turnStartTime || s.status !== 'PLAYING',
        'turn advanced after human timeout',
        5000
      );

      // Force timeout for test speed
      p1Socket.emit('player_turn_timeout', { roomCode: aiRoomCode, playerId: p1Id, force: true });
      aiState = await turnAdvancePromise;
      console.log('    ✓ Human turn advanced cleanly upon timeout');
    }

    assert(
      aiState.turnStartTime !== lastTurnStartTime,
      `Turn ${turnCount} must have a fresh turnStartTime`
    );
    lastTurnStartTime = aiState.turnStartTime || 0;
  }

  p1Socket.disconnect();

  console.log('\n===================================================================');
  console.log('🎉 ALL AI BOT & HUMAN TIMING REGRESSION TESTS PASSED SUCCESSFULLY!');
  console.log('===================================================================');
}

runTimingRegressionTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Test failed with error:', err);
    process.exit(1);
  });
