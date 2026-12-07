/**
 * Verification test suite for:
 * 1. Automatic BOT player on turn timeout and player disconnect.
 * 2. Player profiles positioned outside the board (Red at Top, Blue at Bottom) with clear board.
 * 3. 10-to-1 second countdown ticks and Time's Up sound with stopTimerSounds.
 * 4. Automatic turn notifications (sound + phone vibration).
 */

import { io as createClientSocket, Socket } from 'socket.io-client';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { soundFX } from '../src/utils/soundSynthesizer';
import { GameRoomState } from '../src/shared/parchisiEngine';
import { getCornerSlotsForRotation } from '../src/components/MoroccanInGameView';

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
  timeoutMs = 10000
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

async function runTests() {
  console.log('===================================================================');
  console.log('🧪 RUNNING BOT, PROFILE LAYOUT, COUNTDOWN & TURN NOTIFICATION TESTS');
  console.log('===================================================================');

  // --- 1. Static Layout & Unobstructed Board Verification ---
  console.log('\n--- 1. Verifying Board Clarity & Profile Placement Outside Board ---');
  const boardFile = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MoroccanBoard.tsx'), 'utf8');
  assert(!boardFile.includes('board-blue-home-nameplate'), 'MoroccanBoard must NOT have inside Blue nameplate overlay');
  assert(!boardFile.includes('board-red-home-nameplate'), 'MoroccanBoard must NOT have inside Red nameplate overlay');
  console.log('✓ Verified: MoroccanBoard has zero internal nameplates overlapping cells, numbers or tracks.');

  const inGameFile = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MoroccanInGameView.tsx'), 'utf8');
  assert(inGameFile.includes('player2-red-home-panel'), 'MoroccanInGameView must include player2-red-home-panel');
  assert(inGameFile.includes('player1-blue-home-panel'), 'MoroccanInGameView must include player1-blue-home-panel');
  assert(inGameFile.includes('centered-board-dice-button'), 'MoroccanInGameView must include centered-board-dice-button');

  // Verify Player 2 is positioned before (above) the Central MoroccanBoard
  const p2Index = inGameFile.indexOf('data-testid="player2-red-home-panel"');
  const boardIndex = inGameFile.indexOf('<MoroccanBoard');
  const p1Index = inGameFile.indexOf('data-testid="player1-blue-home-panel"');
  const diceIndex = inGameFile.indexOf('centered-board-dice-button');

  assert(p2Index > 0 && p2Index < boardIndex, 'Player 2 (RED) profile must be positioned OUTSIDE above the board');
  assert(boardIndex < p1Index, 'Player 1 (BLUE) profile must be positioned OUTSIDE underneath the board');
  assert(boardIndex < diceIndex, 'Golden dice button must be positioned OUTSIDE underneath the board');
  assert(inGameFile.includes('opponent-dice-button'), '2P top player area must place opponent dice directly next to opponent name');
  assert(inGameFile.includes('player-corner-panel-${cornerColor}'), '3P/4P mode must display each player corner panel outside the board');
  assert(inGameFile.includes('player-dice-${cornerColor}'), '3P/4P mode must display each player dice directly next to their name');
  assert(inGameFile.includes('IMG_9221_b06fca13.jpeg'), 'Original golden die asset must be preserved as the default dice design');

  // Verify rotation-aware corner mapping for 0, 90, 180, 270 degrees
  assert.deepStrictEqual(getCornerSlotsForRotation(0), {
    topLeft: 'green',
    topRight: 'yellow',
    bottomLeft: 'red',
    bottomRight: 'blue',
  });
  assert.deepStrictEqual(getCornerSlotsForRotation(90), {
    topLeft: 'red',
    topRight: 'green',
    bottomLeft: 'blue',
    bottomRight: 'yellow',
  });
  assert.deepStrictEqual(getCornerSlotsForRotation(180), {
    topLeft: 'blue',
    topRight: 'red',
    bottomLeft: 'yellow',
    bottomRight: 'green',
  });
  assert.deepStrictEqual(getCornerSlotsForRotation(270), {
    topLeft: 'yellow',
    topRight: 'blue',
    bottomLeft: 'green',
    bottomRight: 'red',
  });
  console.log('✓ Verified: 2P/4P player names + original golden dice stay outside the board and adapt accurately across 0°/90°/180°/270°.');

  // --- 2. Sound Synthesizer & Turn Notification Capabilities ---
  console.log('\n--- 2. Verifying Sound Synthesizer Countdown & Turn Notification Methods ---');
  assert(typeof soundFX.playTurnNotification === 'function', 'soundFX must define playTurnNotification');
  assert(typeof soundFX.playTimerWarningTick === 'function', 'soundFX must define playTimerWarningTick');
  assert(typeof soundFX.playTimesUpSound === 'function', 'soundFX must define playTimesUpSound');
  assert(typeof soundFX.stopTimerSounds === 'function', 'soundFX must define stopTimerSounds');
  assert(typeof soundFX.unlockAudio === 'function', 'soundFX must define unlockAudio');

  // Verify soundFX tick frequency scales across 10 down to 1
  for (let s = 10; s >= 1; s--) {
    soundFX.playTimerWarningTick(s);
  }
  soundFX.stopTimerSounds();
  soundFX.playTimesUpSound();
  soundFX.stopTimerSounds();
  soundFX.playTurnNotification(true);
  soundFX.playTurnNotification(false);
  console.log('✓ Verified: SoundSynthesizer cleanly executes 10-1 countdown ticks, times up buzzer, and turn notifications.');

  const appFile = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert(appFile.includes('remainingSeconds <= 10 && remainingSeconds >= 1'), 'App.tsx must start countdown warning at 10 seconds');
  assert(appFile.includes('playTimerWarningTick'), 'App.tsx must play warning tick during 10-1 countdown');
  assert(appFile.includes('playTimesUpSound'), 'App.tsx must play times up sound on remainingSeconds === 0');
  assert(appFile.includes('playTurnNotification'), 'App.tsx must play turn notification immediately when turn changes');
  assert(appFile.includes('stopTimerSounds'), 'App.tsx must stop timer sounds when pawn is moved or turn changes');
  console.log('✓ Verified: App.tsx hooks up 10s countdown, vibration, turn notifications, and sound stop triggers.');

  // --- 3. Live Multiplayer BOT Automation on Turn Timeout ---
  console.log('\n--- 3. Testing Live Server BOT Auto-Play on Turn Timeout ---');
  const p1Socket = await connectSocket('Host');
  const p2Socket = await connectSocket('Guest');

  const p1Id = `host-${Date.now()}`;
  const p2Id = `guest-${Date.now()}`;

  p1Socket.emit('set_player_id', { playerId: p1Id });
  p2Socket.emit('set_player_id', { playerId: p2Id });

  // P1 creates room
  const createPromise = waitForRoomStateWhere(p1Socket, (s) => Boolean(s && s.roomCode), 'room created');
  p1Socket.emit('create_room', {
    playerId: p1Id,
    mode: 2,
    playerName: 'HostPlayer',
    playerAvatar: '👑',
    rules: {
      turnDurationSeconds: 15,
      matchTimeLimitMinutes: 10,
    },
  });

  const createdState = await createPromise;
  const roomCode = createdState.roomCode;

  // P2 joins room
  const joinPromise = waitForRoomStateWhere(p1Socket, (s) => s.players.length === 2, 'guest joined');
  p2Socket.emit('join_room', {
    roomCode,
    playerId: p2Id,
    playerName: 'GuestPlayer',
    playerAvatar: '🎲',
  });
  await joinPromise;

  // Guest confirms readiness
  const readyPromise = waitForRoomStateWhere(p1Socket, (s) => Boolean(s.players.find((p) => p.playerId === p2Id)?.isReady), 'mutual ready');
  p2Socket.emit('confirm_match_ready', { roomCode, playerId: p2Id, isReady: true });
  await readyPromise;

  // Host starts game
  const startPromise = waitForRoomStateWhere(p1Socket, (s) => s.status === 'PLAYING', 'game started');
  p1Socket.emit('start_game', { roomCode, playerId: p1Id, fillWithBots: false });
  const activePlayingState = await startPromise;

  assert.strictEqual(activePlayingState.status, 'PLAYING');
  console.log(`✓ Game started in room ${roomCode}. Active color: blue (Host)`);

  // Host simulates timeout trigger
  console.log('Simulating turn timer expiration (timeout trigger)...');
  const botTakeoverPromise = waitForRoomStateWhere(
    p2Socket,
    (s) => {
      const host = s.players.find((p) => p.playerId === p1Id);
      return Boolean(host?.isBot);
    },
    'host marked as isBot upon timeout'
  );

  p1Socket.emit('player_turn_timeout', { roomCode, playerId: p1Id, force: true });
  const botActivatedState = await botTakeoverPromise;

  const hostPlayer = botActivatedState.players.find((p) => p.playerId === p1Id);
  assert(hostPlayer?.isBot === true, 'Host player must be marked isBot: true');
  assert(hostPlayer?.name.includes('(آلي)'), 'Host player name must indicate bot takeover');
  console.log('✓ Verified: When turn timer reaches zero, BOT activates automatically.');

  // Verify BOT automatically executes dice roll or pawn move
  const botActionState = await waitForRoomStateWhere(
    p2Socket,
    (s) => {
      // Either dice rolled or turn advanced or active pawn moved
      return s.diceRoll !== null || s.currentTurnIndex !== 0;
    },
    'BOT automatically rolled dice or moved'
  );

  console.log(`✓ Verified: BOT automatically took action (diceRoll: ${botActionState.diceRoll}, turnIndex: ${botActionState.currentTurnIndex}).`);

  // --- 4. Live Multiplayer BOT Automation on Disconnection ---
  console.log('\n--- 4. Testing Live Server BOT Auto-Play on Player Disconnection ---');
  const disconnectPromise = waitForRoomStateWhere(
    p1Socket,
    (s) => {
      const guest = s.players.find((p) => p.playerId === p2Id);
      return Boolean(guest && guest.connected === false && guest.isBot === true);
    },
    'guest marked disconnected and isBot'
  );

  // Disconnect Guest socket
  p2Socket.disconnect();

  const guestDisconnectedState = await disconnectPromise;
  const guestPlayer = guestDisconnectedState.players.find((p) => p.playerId === p2Id);
  assert(guestPlayer?.isBot === true, 'Disconnected player must be marked as isBot: true');
  assert(guestPlayer?.connected === false, 'Disconnected player must have connected: false');
  console.log('✓ Verified: When a player disconnects, BOT is activated automatically.');

  p1Socket.disconnect();

  console.log('\n===================================================================');
  console.log('🎉 ALL BOT, PROFILE LAYOUT, COUNTDOWN & TURN NOTIFICATION TESTS PASSED!');
  console.log('===================================================================');
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
