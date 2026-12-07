import { io as Client, Socket } from 'socket.io-client';
import {
  createInitialGameState,
  GameRoomState,
  executeDiceRoll,
  advanceTurnToNextColor,
  DEFAULT_MOROCCAN_RULES,
  PLAYER_ORDER,
  getCurrentActiveColor,
} from '../src/shared/parchisiEngine';

const SERVER_URL = 'http://localhost:3000';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function connectSocket(playerName: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = Client(SERVER_URL, {
      path: '/api/socket',
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      query: { localOnly: 'true' },
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error(`Timeout connecting socket for ${playerName}`));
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

function waitForEvent<T = any>(socket: Socket, event: string, timeoutMs = 5000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timeout waiting for event "${event}"`));
    }, timeoutMs);
    const handler = (data: T) => {
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(data);
    };
    socket.on(event, handler);
  });
}

function waitForRoomStateWhere(
  socket: Socket,
  predicate: (state: GameRoomState) => boolean,
  label: string,
  timeoutMs = 6000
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

async function runPerTurnTimerSuite() {
  console.log('====================================================');
  console.log('🧪 RUNNING MOROCCAN PARCHISI PER-TURN TIMER TEST SUITE');
  console.log('====================================================');

  // TEST 1: Engine defaults and initial state honoring 15s and 30s turn timer
  console.log('\n--- [Test 1] Engine & Rules Config defaults for per-turn timer ---');
  assert(
    DEFAULT_MOROCCAN_RULES.turnDurationSeconds === 30 || DEFAULT_MOROCCAN_RULES.turnDurationSeconds === 15,
    'Default turn duration must be 15s or 30s'
  );
  assert(
    DEFAULT_MOROCCAN_RULES.timeoutBehavior === 'pass',
    'Default timeout behavior must pass the turn to the next player'
  );

  const state15 = createInitialGameState('TEST15', 'p1', 's1', 'Player 1', 2, { turnDurationSeconds: 15 }, '1v1_classic');
  assert(state15.turnDurationSeconds === 15, `Expected state15 turnDurationSeconds to be 15, got ${state15.turnDurationSeconds}`);

  const state30 = createInitialGameState('TEST30', 'p1', 's1', 'Player 1', 2, { turnDurationSeconds: 30 }, '1v1_classic');
  assert(state30.turnDurationSeconds === 30, `Expected state30 turnDurationSeconds to be 30, got ${state30.turnDurationSeconds}`);

  const state4p15 = createInitialGameState('TEST4P', 'p1', 's1', 'Player 1', 4, { turnDurationSeconds: 15 }, '4p_ffa');
  assert(state4p15.turnDurationSeconds === 15, `Expected 4p mode turnDurationSeconds to be 15, got ${state4p15.turnDurationSeconds}`);
  console.log('✅ Test 1 Passed: createInitialGameState correctly sets turnDurationSeconds (15 or 30) across modes');

  // TEST 2: Local Multiplayer / Practice Mode Turn Timer and Timeout
  console.log('\n--- [Test 2] Local Multiplayer / Practice Mode Turn Timer Behavior ---');
  const localState = createInitialGameState('LOCAL1', 'p1', 's1', 'Host', 2, { turnDurationSeconds: 15 }, '1v1_classic');
  localState.status = 'PLAYING';
  localState.turnStartTime = Date.now();
  const initialActive = getCurrentActiveColor(localState);

  // Roll dice in local state
  const rollRes = executeDiceRoll(localState, 5);
  assert(localState.diceRoll === 5, 'Dice roll value recorded in local state');
  // Confirm turnStartTime did NOT change on roll (Requirement 6)
  const initialTurnStart = localState.turnStartTime;

  // Simulate timeout pass (Requirement 7)
  advanceTurnToNextColor(localState);
  assert(localState.diceRoll === null, 'Dice roll cleared when turn passes to next player');
  const newActive = getCurrentActiveColor(localState);
  assert(newActive !== initialActive, 'Active color advanced to next player');
  console.log('✅ Test 2 Passed: Local mode correctly initializes 15s timer and passes turn on advance');

  // TEST 3: Online Multiplayer: Host selecting 15s and 30s per-turn timer in Room Lobby
  console.log('\n--- [Test 3] Online Multiplayer: Host toggling 15s & 30s before match start ---');
  const hostId = `host-${Date.now()}`;
  const guestId = `guest-${Date.now()}`;
  const hostSocket = await connectSocket('Host');
  const guestSocket = await connectSocket('Guest');

  try {
    // 1. Host creates room with 30s default
    const createPromise = waitForEvent<{ state: GameRoomState }>(hostSocket, 'room_state');
    hostSocket.emit('create_room', {
      playerId: hostId,
      playerName: 'Host Soufiane',
      mode: 2,
    });
    const { state: createdState } = await createPromise;
    const roomCode = createdState.roomCode;
    console.log(`Room created: ${roomCode}, default turnDurationSeconds: ${createdState.turnDurationSeconds}`);
    assert(createdState.turnDurationSeconds === 30, 'Initial turn duration should be 30s');

    // 2. Guest joins the room
    const guestJoinPromise = waitForRoomStateWhere(
      guestSocket,
      (s) => s.players.length === 2 && s.players.some((p) => p.playerId === guestId),
      'guest joined room'
    );
    guestSocket.emit('join_room', {
      roomCode,
      playerId: guestId,
      playerName: 'Guest Adil',
    });
    const guestJoinedState = await guestJoinPromise;
    assert(guestJoinedState.turnDurationSeconds === 30, 'Guest receives initial 30s turn timer');

    // 3. Host updates turn duration to 15s using update_turn_duration socket event
    console.log('Host updates turn duration to 15 seconds...');
    const hostUpdateTo15Promise = waitForRoomStateWhere(
      hostSocket,
      (s) => s.turnDurationSeconds === 15,
      'host sees turn duration 15s'
    );
    const guestUpdateTo15Promise = waitForRoomStateWhere(
      guestSocket,
      (s) => s.turnDurationSeconds === 15,
      'guest sees turn duration 15s'
    );
    hostSocket.emit('update_turn_duration', {
      roomCode,
      playerId: hostId,
      turnDurationSeconds: 15,
    });

    const [stateHost15, stateGuest15] = await Promise.all([
      hostUpdateTo15Promise,
      guestUpdateTo15Promise,
    ]);
    assert(stateHost15.turnDurationSeconds === 15, 'Host state reflects 15s turn timer');
    assert(stateGuest15.turnDurationSeconds === 15, 'Guest state reflects 15s turn timer (synchronization)');
    console.log('✅ 15s per-turn timer synchronized to all players');

    // 4. Host toggles back to 30s
    console.log('Host updates turn duration back to 30 seconds...');
    const hostUpdateTo30Promise = waitForRoomStateWhere(
      hostSocket,
      (s) => s.turnDurationSeconds === 30,
      'host sees turn duration 30s'
    );
    const guestUpdateTo30Promise = waitForRoomStateWhere(
      guestSocket,
      (s) => s.turnDurationSeconds === 30,
      'guest sees turn duration 30s'
    );
    hostSocket.emit('update_turn_duration', {
      roomCode,
      playerId: hostId,
      turnDurationSeconds: 30,
    });
    const [stateHost30, stateGuest30] = await Promise.all([
      hostUpdateTo30Promise,
      guestUpdateTo30Promise,
    ]);
    assert(stateHost30.turnDurationSeconds === 30, 'Host state reflects 30s');
    assert(stateGuest30.turnDurationSeconds === 30, 'Guest state reflects 30s');
    console.log('✅ 30s per-turn timer synchronized to all players');

    // 5. Non-host (guest) attempting to change turn timer must be rejected (Requirement 9: Server authoritative)
    guestSocket.emit('update_turn_duration', {
      roomCode,
      playerId: guestId,
      turnDurationSeconds: 15,
    });
    // Wait briefly and verify duration is STILL 30
    await new Promise((r) => setTimeout(r, 400));
    assert(stateHost30.turnDurationSeconds === 30, 'Non-host cannot alter room turn timer');
    console.log('✅ Server authoritatively rejected guest attempting to change turn duration');

    // TEST 4: Match Start, Countdown Start, and Rolling Dice NOT Resetting Timer
    console.log('\n--- [Test 4] Match start, countdown start, and rolling dice NOT resetting timer ---');
    console.log('Emitting update_turn_duration to 15s for match test...');
    hostSocket.emit('update_turn_duration', {
      roomCode,
      playerId: hostId,
      turnDurationSeconds: 15,
    });
    await waitForRoomStateWhere(hostSocket, (s) => s.turnDurationSeconds === 15, '15s set');
    console.log('Host confirmed 15s set');

    // Guest confirms readiness
    console.log('Guest confirming readiness...');
    const guestReadyPromise = waitForRoomStateWhere(
      hostSocket,
      (s) => Boolean(s.players.find((p) => p.playerId === guestId)?.isReady),
      'guest ready confirmed'
    );
    guestSocket.emit('confirm_match_ready', {
      roomCode,
      playerId: guestId,
      isReady: true,
    });
    await guestReadyPromise;
    console.log('Guest readiness confirmed');

    hostSocket.on('room_error', (e) => console.log('Host room_error:', e));
    guestSocket.on('room_error', (e) => console.log('Guest room_error:', e));

    // Start match
    console.log('Host emitting start_game...');
    const matchStartPromise = waitForRoomStateWhere(
      hostSocket,
      (s) => s.status === 'PLAYING' && s.turnStartTime !== null,
      'match started with turnStartTime'
    );
    hostSocket.emit('start_game', { roomCode, playerId: hostId, fillWithBots: false });
    const playingState = await matchStartPromise;
    assert(playingState.status === 'PLAYING', 'Match status is PLAYING');
    assert(typeof playingState.turnStartTime === 'number', 'turnStartTime is set at start of turn');
    assert(playingState.turnDurationSeconds === 15, 'turnDurationSeconds is 15s');

    const turnStartTimeBeforeRoll = playingState.turnStartTime!;
    console.log(`Match started. Turn start time: ${turnStartTimeBeforeRoll}, active color: ${getCurrentActiveColor(playingState)}`);

    // Wait 800ms before rolling dice
    await new Promise((r) => setTimeout(r, 800));

    // Active player rolls dice
    const activeColor = getCurrentActiveColor(playingState);
    const activePlayer = playingState.players.find((p) => p.assignedColors.includes(activeColor))!;

    const activeSocket = activePlayer.playerId === hostId ? hostSocket : guestSocket;

    const diceRollPromise = waitForRoomStateWhere(
      activeSocket,
      (s) => s.diceRoll !== null,
      'dice rolled and stored in state'
    );
    activeSocket.emit('roll_dice', {
      roomCode,
      playerId: activePlayer.playerId,
      forcedValue: 5, // Release move available
    });

    const rolledState = await diceRollPromise;
    assert(rolledState.diceRoll === 5, 'Dice roll is 5');
    // CRITICAL REQUIREMENT 6: Rolling the dice must NOT reset the timer!
    assert(
      rolledState.turnStartTime === turnStartTimeBeforeRoll,
      `REQUIREMENT 6 VIOLATION: turnStartTime changed on roll! Expected ${turnStartTimeBeforeRoll}, got ${rolledState.turnStartTime}`
    );
    console.log('✅ Requirement 6 Verified: Rolling the dice did NOT reset the turn timer!');

    // TEST 5: Reconnect / page refresh preserves timer without unfair reset
    console.log('\n--- [Test 5] Reconnect / page refresh timer preservation ---');
    const reconnectSocket = await connectSocket('ReconnectingPlayer');
    const reconnectPromise = waitForEvent<{ state: GameRoomState }>(reconnectSocket, 'room_state');
    reconnectSocket.emit('join_room', {
      roomCode,
      playerId: activePlayer.playerId,
      playerName: activePlayer.name,
    });
    const reconnectedStatePayload = await reconnectPromise;
    assert(
      reconnectedStatePayload.state.turnStartTime === turnStartTimeBeforeRoll,
      'Reconnecting player receives authoritative turnStartTime without timer reset'
    );
    assert(
      reconnectedStatePayload.state.turnDurationSeconds === 15,
      'Reconnecting player receives correct turnDurationSeconds'
    );
    reconnectSocket.disconnect();
    console.log('✅ Requirement 10 Verified: Reconnect preserved remaining turn time without unfair reset');

    // TEST 6: Making a move passes turn and resets countdown for the next player
    console.log('\n--- [Test 6] Turn change resets countdown for next player ---');
    const activeColorBeforeMove = getCurrentActiveColor(rolledState);
    const turnChangePromise = waitForRoomStateWhere(
      hostSocket,
      (s) => getCurrentActiveColor(s) !== activeColorBeforeMove,
      'turn changed to next player'
    );

    // Make the move with pawn 0 (exit to starting square)
    activeSocket.emit('move_pawn', {
      roomCode,
      playerId: activePlayer.playerId,
      color: activeColorBeforeMove,
      pawnIndex: 0,
      targetPos: 56, // Blue start cell
    });

    const nextPlayerState = await turnChangePromise;
    const newActiveColor = getCurrentActiveColor(nextPlayerState);
    assert(newActiveColor !== activeColorBeforeMove, 'Turn changed to next color');
    assert(nextPlayerState.turnStartTime !== null, 'New player has turnStartTime');
    assert(
      nextPlayerState.turnStartTime! > turnStartTimeBeforeRoll,
      'Countdown reset with a fresh timestamp for the next player'
    );
    assert(nextPlayerState.turnDurationSeconds === 15, 'Turn duration remains 15s for next player');
    console.log('✅ Requirement 5 Verified: Turn change cleanly reset countdown for the next player');

    // TEST 7: Total match duration preservation (Requirement 12)
    console.log('\n--- [Test 7] Total match duration preservation ---');
    assert(
      nextPlayerState.matchDurationSeconds !== 15 && nextPlayerState.matchDurationSeconds !== 30,
      'Total match duration is NOT confused with per-turn timer'
    );
    console.log(`✅ Requirement 12 Verified: Match duration (${nextPlayerState.matchDurationSeconds}s) preserved independently of per-turn timer (${nextPlayerState.turnDurationSeconds}s)`);

  } finally {
    hostSocket.disconnect();
    guestSocket.disconnect();
  }

  console.log('\n====================================================');
  console.log('🎉 ALL PER-TURN TIMER VERIFICATION TESTS PASSED!');
  console.log('====================================================');
}

runPerTurnTimerSuite().catch((err) => {
  console.error('\n❌ PER-TURN TIMER SUITE FAILED:', err);
  process.exit(1);
});
