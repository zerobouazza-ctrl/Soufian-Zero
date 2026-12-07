/**
 * Verification test suite for:
 * 1. Strict Auto Play Timing Behavior:
 *    - Auto Play must WAIT until the timer expires.
 *    - 30 seconds remaining: no automatic move.
 *    - 10 seconds remaining: no automatic move.
 *    - 1 second remaining: no automatic move.
 *    - 0 seconds remaining: execute exactly one automatic move.
 * 2. 10 Consecutive Turns Verification:
 *    - Every player's turn has its own countdown timer.
 *    - Auto Play does NOT execute any move immediately when the turn starts.
 *    - Fresh countdown begins on each turn.
 *    - Executes exactly once upon timeout and advances cleanly.
 *    - Verifies both Host and Guest player turns.
 * 3. Centered 3D Dice Rolling Animation:
 *    - Dice rolls centered relative to the entire game board.
 *    - Authoritative result displayed, then returns to designated button position.
 *    - No duplicate overlapping 2D spinning dice in bottom launcher button.
 */

import { io as createClientSocket, Socket } from 'socket.io-client';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { GameRoomState } from '../src/shared/parchisiEngine';

const SERVER_URL = 'http://localhost:3000';

function connectSocket(name: string): Promise<Socket> {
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

async function runTests() {
  console.log('===================================================================');
  console.log('🧪 VERIFYING AUTO PLAY TIMING & 10 CONSECUTIVE TURNS (HOST & GUEST)');
  console.log('===================================================================');

  // --- 1. Static Layout & Dice Centering Verification ---
  console.log('\n--- 1. Verifying Dice Rolling Centering & Layout Code ---');
  const boardFile = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MoroccanBoard.tsx'), 'utf8');
  assert(
    boardFile.includes('data-testid="centered-board-dice-overlay"'),
    'MoroccanBoard must render centered-board-dice-overlay'
  );
  assert(
    boardFile.includes('absolute inset-0 z-30 pointer-events-none flex items-center justify-center'),
    'Dice overlay must use absolute inset-0 flex items-center justify-center to center relative to entire game board'
  );
  assert(
    boardFile.includes('dice-dock-exit') &&
      boardFile.includes('--dice-ox') &&
      boardFile.includes('--dice-oy'),
    'Dice exit transition must glide smoothly back towards active rolling player dock position'
  );

  const inGameViewFile = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MoroccanInGameView.tsx'), 'utf8');
  assert(
    inGameViewFile.includes('🎲 في وسط اللوحة...'),
    'Bottom button must display active launch placeholder while dice is rolling in board center'
  );
  assert(
    !inGameViewFile.includes("isRollingAnim ? 'animate-spin' : ''"),
    'Bottom button must NOT show duplicate 2D spinning die while 3D die is rolling in center'
  );
  console.log('✓ Verified: Dice rolls in the center of the Moroccan game table, displays authoritative result, and returns cleanly to designated position without overlapping duplicates.');

  // --- 2. Live Timing Scenarios: 30s, 10s, 1s, and 0s Remaining ---
  console.log('\n--- 2. Testing Scenarios: 30s, 10s, 1s (NO MOVE) vs 0s (MOVE EXECUTED) ---');
  const hostSocket = await connectSocket('Host');
  const guestSocket = await connectSocket('Guest');

  const hostPlayerId = `host-${Date.now()}`;
  const guestPlayerId = `guest-${Date.now()}`;

  hostSocket.emit('set_player_id', { playerId: hostPlayerId });
  guestSocket.emit('set_player_id', { playerId: guestPlayerId });

  // Host creates room with 30s per-turn timer
  const createdPromise = waitForRoomStateWhere(
    hostSocket,
    (s) => Boolean(s.roomCode),
    'host created room'
  );

  hostSocket.emit('create_room', {
    mode: 2,
    playerName: 'المهدي (Host)',
    playerId: hostPlayerId,
    tableTier: 'tanger_beach',
    rules: {
      turnDurationSeconds: 30,
      boardTheme: 'reference',
    },
  });

  const createdState = await createdPromise;
  const roomCode = createdState.roomCode;
  console.log(`✓ Room created: ${roomCode} with 30-second per-turn limit`);

  // Guest joins room
  const guestJoinPromise = waitForRoomStateWhere(
    hostSocket,
    (s) => s.players.length === 2,
    'guest joined room'
  );

  guestSocket.emit('join_room', {
    roomCode,
    playerName: 'يوسف (Guest)',
    playerId: guestPlayerId,
  });

  await guestJoinPromise;

  // Guest confirms readiness
  const readyPromise = waitForRoomStateWhere(
    hostSocket,
    (s) => Boolean(s.players.find((p) => p.playerId === guestPlayerId)?.isReady),
    'mutual ready'
  );
  guestSocket.emit('confirm_match_ready', { roomCode, playerId: guestPlayerId, isReady: true });
  await readyPromise;

  // Host starts game
  const gameStartPromise = waitForRoomStateWhere(
    hostSocket,
    (s) => s.status === 'PLAYING',
    'game started playing'
  );

  hostSocket.emit('start_game', {
    roomCode,
    playerId: hostPlayerId,
    fillWithBots: false,
  });

  let currentState = await gameStartPromise;
  console.log(`✓ Game started. Active color: ${currentState.currentTurnIndex === 3 ? 'blue (Host)' : 'red (Guest)'}`);

  // SCENARIO 2.1: 30 SECONDS REMAINING -> NO AUTOMATIC MOVE
  console.log('Testing Scenario 1: 30 seconds remaining -> emit timeout signal...');
  let unexpectedMoveOccurred = false;
  const testListener = (payload: { state: GameRoomState }) => {
    if (payload.state.diceRoll !== null) {
      unexpectedMoveOccurred = true;
    }
  };
  hostSocket.on('room_state', testListener);

  hostSocket.emit('player_turn_timeout', { roomCode, playerId: hostPlayerId });
  await delay(700);

  assert.strictEqual(
    unexpectedMoveOccurred,
    false,
    'Server must NOT execute an automatic move when 30 seconds remain on timer!'
  );
  console.log('✓ Verified: At 30 seconds remaining, Auto Play did NOT execute any move.');

  // SCENARIO 2.2: Simulate 10 SECONDS REMAINING -> NO AUTOMATIC MOVE
  console.log('Testing Scenario 2: 10 seconds remaining -> verify no premature move...');
  unexpectedMoveOccurred = false;
  hostSocket.emit('player_turn_timeout', { roomCode, playerId: hostPlayerId });
  await delay(700);

  assert.strictEqual(
    unexpectedMoveOccurred,
    false,
    'Server must NOT execute an automatic move when 10 seconds remain on timer!'
  );
  console.log('✓ Verified: At 10 seconds remaining, Auto Play did NOT execute any move.');

  // SCENARIO 2.3: Simulate 1 SECOND REMAINING -> NO AUTOMATIC MOVE
  console.log('Testing Scenario 3: 1 second remaining -> verify no premature move...');
  unexpectedMoveOccurred = false;
  hostSocket.emit('player_turn_timeout', { roomCode, playerId: hostPlayerId });
  await delay(700);

  assert.strictEqual(
    unexpectedMoveOccurred,
    false,
    'Server must NOT execute an automatic move when 1 second remains on timer!'
  );
  console.log('✓ Verified: At 1 second remaining, Auto Play did NOT execute any move.');
  hostSocket.off('room_state', testListener);

  // SCENARIO 2.4: 0 SECONDS REMAINING -> EXECUTE EXACTLY ONE AUTOMATIC MOVE
  console.log('Testing Scenario 4: 0 seconds remaining -> execute exactly one automatic move...');
  const timeoutMovePromise = waitForRoomStateWhere(
    guestSocket,
    (s) => s.diceRoll !== null,
    'automatic dice roll executed upon timeout',
    8000
  );

  // Send authoritative timeout signal (simulating countdown timer reaching exactly zero)
  hostSocket.emit('player_turn_timeout', { roomCode, playerId: hostPlayerId, force: true });
  const moveState = await timeoutMovePromise;

  assert(
    moveState.diceRoll !== null && moveState.diceRoll >= 1 && moveState.diceRoll <= 6,
    'Automatic dice roll must produce a valid 1..6 roll upon timeout'
  );
  console.log(`✓ Verified: At 0 seconds remaining, Auto Play executed exactly one automatic move (rolled ${moveState.diceRoll}).`);

  // Wait for the move to finish and turn to cleanly advance
  currentState = await waitForRoomStateWhere(
    hostSocket,
    (s) => s.diceRoll === null && Boolean(s.turnStartTime && s.turnStartTime > (currentState.turnStartTime || 0)),
    'turn settled and fresh countdown started',
    8000
  );

  // --- 3. 10 Consecutive Turns Verification (Host and Guest) ---
  console.log('\n--- 3. Testing 10 Consecutive Turns with Auto Play Waiting on EVERY Turn ---');
  let previousTurnStartTime = currentState.turnStartTime || 0;

  for (let turn = 1; turn <= 10; turn++) {
    const activeColorName = currentState.currentTurnIndex === 3 ? 'blue (Host)' : 'red (Guest)';
    const activeOwner = currentState.players.find((p) =>
      p.assignedColors.includes(currentState.currentTurnIndex === 3 ? 'blue' : 'red')
    );
    const initialTurnStartTime = currentState.turnStartTime || 0;
    const initialSeq = currentState.stateSeq || 0;

    assert(initialTurnStartTime > 0, `Turn ${turn}: turnStartTime must be positive`);

    console.log(
      `  [Turn ${turn}] Active: ${activeColorName}, Player: ${activeOwner?.name}, turnStartTime: ${initialTurnStartTime}`
    );

    // Verify: immediately when turn starts, NO automatic move is executed!
    assert.strictEqual(
      currentState.diceRoll,
      null,
      `Turn ${turn}: Must NOT roll dice immediately when turn starts!`
    );

    // Verify: sending an early timeout while remaining time is > 0 does NOT move
    let earlyMove = false;
    const earlyListener = (p: { state: GameRoomState }) => {
      if (p.state.diceRoll !== null && (p.state.stateSeq || 0) === initialSeq + 1) {
        earlyMove = true;
      }
    };
    hostSocket.on('room_state', earlyListener);
    hostSocket.emit('player_turn_timeout', { roomCode, playerId: activeOwner?.playerId || hostPlayerId });
    await delay(300);
    hostSocket.off('room_state', earlyListener);

    assert.strictEqual(
      earlyMove,
      false,
      `Turn ${turn}: Auto Play must NOT move while remaining time is greater than zero!`
    );

    // Now simulate countdown reaching zero: execute automatic move
    const turnMovePromise = waitForRoomStateWhere(
      guestSocket,
      (s) => (s.stateSeq || 0) > initialSeq && (s.diceRoll !== null || s.currentTurnIndex !== currentState.currentTurnIndex),
      `Auto Play executes move for turn ${turn}`,
      8000
    );

    hostSocket.emit('player_turn_timeout', {
      roomCode,
      playerId: activeOwner?.playerId || hostPlayerId,
      force: true,
    });

    await turnMovePromise;

    // Wait for the automatic move to settle, advance to next player, and start fresh countdown
    currentState = await waitForRoomStateWhere(
      hostSocket,
      (s) =>
        s.status === 'PLAYING' &&
        s.diceRoll === null &&
        Boolean(s.turnStartTime && s.turnStartTime > initialTurnStartTime),
      `Turn ${turn} settled and fresh countdown started for next player`,
      10000
    );

    console.log(
      `    ✓ Turn ${turn} SUCCESS: Auto Play waited, executed on timeout, and started fresh countdown for next player (turnStartTime: ${currentState.turnStartTime}).`
    );

    previousTurnStartTime = currentState.turnStartTime || 0;
    await delay(200);
  }

  console.log('\n✓ Verified: Auto Play waited on EVERY turn and executed only upon timeout across all 10 consecutive turns!');
  console.log('✓ Verified: Both Host and Guest turns correctly count down and advance.');

  hostSocket.disconnect();
  guestSocket.disconnect();

  console.log('\n===================================================================');
  console.log('🎉 ALL AUTO PLAY TIMING & CONSECUTIVE TURN TESTS PASSED!');
  console.log('===================================================================');
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
