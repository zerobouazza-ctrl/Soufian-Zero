import { io as Client, Socket } from 'socket.io-client';
import fs from 'fs';
import path from 'path';
import {
  createInitialGameState,
  resolveMatchByTimeLimit,
  GameRoomState,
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

function waitForEvent<T = any>(socket: Socket, event: string, timeoutMs = 4000): Promise<T> {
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
  timeoutMs = 4000
): Promise<GameRoomState> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('room_state', handler);
      reject(new Error(`Timeout waiting for room_state (${label})`));
    }, timeoutMs);
    const handler = (payload: { state: GameRoomState }) => {
      if (payload?.state && predicate(payload.state)) {
        clearTimeout(timer);
        socket.off('room_state', handler);
        resolve(payload.state);
      }
    };
    socket.on('room_state', handler);
  });
}

async function runTests() {
  console.log('=== Starting Voice Chat, Layout & Pre-Game Match Timer Verification ===\n');

  // ---------------------------------------------------------------------------
  // 1. Deterministic Engine Verification for resolveMatchByTimeLimit (Win + Draw)
  // ---------------------------------------------------------------------------
  console.log('1. Testing deterministic resolveMatchByTimeLimit (Winner & Draw cases)...');
  const tieState = createInitialGameState('TIETST', 'p1', 's1', 'سفيان', 2, undefined, '1v1_classic');
  tieState.players.push({
    playerId: 'p2',
    socketId: 's2',
    name: 'عادل',
    avatar: '🦅',
    assignedColors: ['red', 'green'],
    connected: true,
    isHost: false,
    isReady: true,
    capturesCount: 0,
  });
  tieState.status = 'PLAYING';
  const tieResolution = resolveMatchByTimeLimit(tieState);
  assert(tieResolution.isDraw === true, 'Initial symmetric board must resolve as an official draw when time expires');
  assert(tieResolution.winnerPlayerId === null, 'Draw resolution must have winnerPlayerId === null');
  assert(tieResolution.breakdown.length === 2, '1v1 breakdown must include both players');

  // Give Player 1 a capture bonus (+20 points) and advance a BLUE pawn
  const winState = createInitialGameState('WINTST', 'p1', 's1', 'سفيان', 2, undefined, '1v1_classic');
  winState.players.push({
    playerId: 'p2',
    socketId: 's2',
    name: 'عادل',
    avatar: '🦅',
    assignedColors: ['red', 'green'],
    connected: true,
    isHost: false,
    isReady: true,
    capturesCount: 0,
  });
  winState.status = 'PLAYING';
  winState.players[0].capturesCount = 1; // +20 points
  winState.pawns.blue[0] = 29; // 7 steps ahead of Blue start (22)
  const winResolution = resolveMatchByTimeLimit(winState);
  assert(winResolution.isDraw === false, 'Asymmetric board with +20 capture bonus must not be a draw');
  assert(winResolution.winnerPlayerId === 'p1', 'Player 1 must win when leading in capture points and progress');
  assert(winResolution.winnerName === 'سفيان', 'Winner name must be Player 1');
  console.log('   ✅ Deterministic resolveMatchByTimeLimit passed (Draw & Winner verified).\n');

  // ---------------------------------------------------------------------------
  // 2. Live Socket.IO Pre-Game Match Time Settings & Mutual Confirmation Flow
  // ---------------------------------------------------------------------------
  console.log('2. Testing Live Pre-Game Match Time Settings, Guest Readiness & Timer Lock...');
  const hostSocket = await connectSocket('HostPlayer');
  const guestSocket = await connectSocket('GuestPlayer');

  try {
    const hostId = `host_${Date.now()}`;
    const guestId = `guest_${Date.now()}`;

    const createdRoomPromise = waitForRoomStateWhere(hostSocket, (s) => Boolean(s.roomCode), 'create_room');
    hostSocket.emit('create_room', {
      playerId: hostId,
      playerName: 'سفيان المضيف',
      avatar: '🦁',
      mode: 2,
      gameModeType: '1v1_classic',
    });
    const createdState = await createdRoomPromise;
    const roomCode = createdState.roomCode;
    assert(createdState.matchDurationSeconds === 600, 'Default match duration should be 600s (10 minutes)');

    // Guest joins room
    const guestRoomPromise = waitForRoomStateWhere(
      guestSocket,
      (s) => s.players.some((p) => p.playerId === guestId),
      'guest join_room'
    );
    guestSocket.emit('join_room', {
      roomCode,
      playerId: guestId,
      playerName: 'عادل الضيف',
      avatar: '🦅',
    });
    const afterJoinState = await guestRoomPromise;
    const guestSlot = afterJoinState.players.find((p) => p.playerId === guestId);
    assert(Boolean(guestSlot), 'Guest must be present in room players');
    assert(guestSlot?.isReady === false, 'Newly joined human guest must have isReady === false until they confirm');

    // Host attempts to start match BEFORE guest confirms readiness -> must be rejected with room_error
    const errorBeforeReadyPromise = waitForEvent<{ errorDarija: string; errorMSA: string }>(hostSocket, 'room_error');
    hostSocket.emit('start_game', {
      roomCode,
      playerId: hostId,
      fillWithBots: false,
    });
    const errBeforeReady = await errorBeforeReadyPromise;
    assert(
      errBeforeReady.errorMSA.includes('تأكيد') || errBeforeReady.errorDarija.includes('يأكد'),
      'Server must block starting the match before the guest confirms the match time settings'
    );

    // Host selects 15 minutes (900s) -> both players see 900s
    const timeUpdated900Promise = waitForRoomStateWhere(
      guestSocket,
      (s) => s.matchDurationSeconds === 900,
      'update_match_time 900s'
    );
    hostSocket.emit('update_match_time', {
      roomCode,
      playerId: hostId,
      matchDurationSeconds: 900,
    });
    const state900 = await timeUpdated900Promise;
    assert(state900.matchDurationSeconds === 900, 'Both players must receive updated 900s (15 min) duration');
    assert(state900.status === 'WAITING', 'Selecting match duration must NOT auto-start the match');

    // Guest confirms readiness
    const guestReadyPromise = waitForRoomStateWhere(
      hostSocket,
      (s) => s.players.find((p) => p.playerId === guestId)?.isReady === true,
      'confirm_match_ready true'
    );
    guestSocket.emit('confirm_match_ready', {
      roomCode,
      playerId: guestId,
      isReady: true,
    });
    const readyState = await guestReadyPromise;
    assert(
      readyState.players.find((p) => p.playerId === guestId)?.isReady === true,
      'Guest isReady must be true after confirm_match_ready'
    );

    // Host changes time again to custom 120 seconds (2 min) -> must reset guest readiness to false so host cannot secretly change time
    const timeChanged120Promise = waitForRoomStateWhere(
      guestSocket,
      (s) => s.matchDurationSeconds === 120,
      'update_match_time 120s'
    );
    hostSocket.emit('update_match_time', {
      roomCode,
      playerId: hostId,
      matchDurationSeconds: 120,
    });
    const state120 = await timeChanged120Promise;
    assert(state120.matchDurationSeconds === 120, 'Match duration must update to 120s');
    assert(
      state120.players.find((p) => p.playerId === guestId)?.isReady === false,
      'Changing match duration must reset guest readiness to false to prevent unapproved changes'
    );

    // Guest confirms readiness again
    const guestReadyAgainPromise = waitForRoomStateWhere(
      hostSocket,
      (s) => s.players.find((p) => p.playerId === guestId)?.isReady === true,
      'confirm_match_ready second time'
    );
    guestSocket.emit('confirm_match_ready', {
      roomCode,
      playerId: guestId,
      isReady: true,
    });
    await guestReadyAgainPromise;

    // Now Host starts match -> transitions to PLAYING with locked server timer
    const startedPromise = waitForRoomStateWhere(
      guestSocket,
      (s) => s.status === 'PLAYING',
      'start_game PLAYING'
    );
    hostSocket.emit('start_game', {
      roomCode,
      playerId: hostId,
      fillWithBots: false,
    });
    const playingState = await startedPromise;
    assert(playingState.status === 'PLAYING', 'Match status must be PLAYING after both players confirmed and host started');
    assert(typeof playingState.matchStartedAt === 'number', 'matchStartedAt must be set by server');
    assert(typeof playingState.matchEndsAt === 'number', 'matchEndsAt must be set by server');
    assert(typeof playingState.serverTimestamp === 'number', 'serverTimestamp must be stamped on room_state');
    assert(
      playingState.matchEndsAt! - playingState.matchStartedAt! === 120 * 1000,
      'Server match timer window must equal exactly 120,000 ms'
    );

    // Attempt to change match time DURING active match -> must be rejected (locked)
    const lockErrorPromise = waitForEvent<{ errorDarija: string; errorMSA: string }>(hostSocket, 'room_error');
    hostSocket.emit('update_match_time', {
      roomCode,
      playerId: hostId,
      matchDurationSeconds: 1800,
    });
    const lockErr = await lockErrorPromise;
    assert(Boolean(lockErr.errorMSA), 'Time setting must be locked once match has started');

    // Verify reconnection preserves matchStartedAt and matchEndsAt without resetting or extending timer
    const originalEndsAt = playingState.matchEndsAt;
    const prevSeq = playingState.stateSeq || 0;
    const reconnectedStatePromise = waitForRoomStateWhere(
      guestSocket,
      (s) => (s.stateSeq || 0) >= prevSeq,
      'reconnected join_room'
    );
    guestSocket.emit('join_room', {
      roomCode,
      playerId: guestId,
      playerName: 'عادل الضيف',
      avatar: '🦅',
    });
    const reconnectedState = await reconnectedStatePromise;
    assert(
      reconnectedState.matchEndsAt === originalEndsAt,
      'Reconnection must preserve the exact matchEndsAt timestamp without resetting or extending the timer'
    );
    console.log('   ✅ Pre-game match time settings, mutual readiness, timer lock & reconnection sync passed.\n');

    // ---------------------------------------------------------------------------
    // 3. Live Two-Way WebRTC Signaling Verification Between Player 1 & Player 2
    // ---------------------------------------------------------------------------
    console.log('3. Testing Two-Way WebRTC Voice Signaling (Offer, Answer, ICE & Speaking Status)...');

    const hostPeersPromise = waitForEvent<{ peers: any[] }>(hostSocket, 'voice_peers');
    hostSocket.emit('voice_join', {
      roomCode,
      playerId: hostId,
      name: 'سفيان المضيف',
      avatar: '🦁',
    });
    const hostInitialPeers = await hostPeersPromise;
    assert(Array.isArray(hostInitialPeers.peers), 'Host must receive voice_peers list upon joining voice');

    const hostPeerJoinedPromise = waitForEvent<any>(hostSocket, 'voice_peer_joined');
    const guestPeersPromise = waitForEvent<{ peers: any[] }>(guestSocket, 'voice_peers');
    guestSocket.emit('voice_join', {
      roomCode,
      playerId: guestId,
      name: 'عادل الضيف',
      avatar: '🦅',
    });
    const [peerJoinedNotice, guestInitialPeers] = await Promise.all([hostPeerJoinedPromise, guestPeersPromise]);
    assert(peerJoinedNotice.playerId === guestId, 'Host must be notified when Guest joins voice channel');
    assert(
      guestInitialPeers.peers.some((p) => p.playerId === hostId),
      'Guest must receive Host in voice_peers list'
    );

    // Player 1 -> Player 2 WebRTC Offer
    const guestReceiveOfferPromise = waitForEvent<any>(guestSocket, 'voice_signal');
    hostSocket.emit('voice_signal', {
      roomCode,
      targetPlayerId: guestId,
      fromPlayerId: hostId,
      fromName: 'سفيان المضيف',
      fromAvatar: '🦁',
      signal: {
        type: 'offer',
        sdp: { type: 'offer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' },
      },
    });
    const receivedOffer = await guestReceiveOfferPromise;
    assert(receivedOffer.fromPlayerId === hostId, 'Guest must receive offer from Host');
    assert(receivedOffer.signal?.type === 'offer', 'Signal type must be offer');

    // Player 2 -> Player 1 WebRTC Answer
    const hostReceiveAnswerPromise = waitForEvent<any>(hostSocket, 'voice_signal');
    guestSocket.emit('voice_signal', {
      roomCode,
      targetPlayerId: hostId,
      fromPlayerId: guestId,
      fromName: 'عادل الضيف',
      fromAvatar: '🦅',
      signal: {
        type: 'answer',
        sdp: { type: 'answer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' },
      },
    });
    const receivedAnswer = await hostReceiveAnswerPromise;
    assert(receivedAnswer.fromPlayerId === guestId, 'Host must receive answer from Guest');
    assert(receivedAnswer.signal?.type === 'answer', 'Signal type must be answer');

    // Bidirectional ICE Candidate exchange
    const guestReceiveIcePromise = waitForEvent<any>(guestSocket, 'voice_signal');
    hostSocket.emit('voice_signal', {
      roomCode,
      targetPlayerId: guestId,
      fromPlayerId: hostId,
      fromName: 'سفيان المضيف',
      fromAvatar: '🦁',
      signal: {
        type: 'candidate',
        candidate: { candidate: 'candidate:1 1 UDP 2122260223 192.168.1.10 54321 typ host', sdpMid: '0', sdpMLineIndex: 0 },
      },
    });
    const receivedIce = await guestReceiveIcePromise;
    assert(receivedIce.signal?.type === 'candidate', 'Guest must receive ICE candidate from Host');

    // Simultaneous Speaking & Mute Status updates
    const guestReceiveHostSpeakingPromise = waitForEvent<any>(guestSocket, 'voice_speaking_status');
    hostSocket.emit('voice_speaking_status', {
      roomCode,
      playerId: hostId,
      isSpeaking: true,
      isMuted: false,
    });
    const hostSpeakingEvent = await guestReceiveHostSpeakingPromise;
    assert(hostSpeakingEvent.playerId === hostId && hostSpeakingEvent.isSpeaking === true && hostSpeakingEvent.isMuted === false, 'Guest must receive live speaking status from Host');

    const hostReceiveGuestSpeakingPromise = waitForEvent<any>(hostSocket, 'voice_speaking_status');
    guestSocket.emit('voice_speaking_status', {
      roomCode,
      playerId: guestId,
      isSpeaking: true,
      isMuted: false,
    });
    const guestSpeakingEvent = await hostReceiveGuestSpeakingPromise;
    assert(guestSpeakingEvent.playerId === guestId && guestSpeakingEvent.isSpeaking === true && guestSpeakingEvent.isMuted === false, 'Host must receive simultaneous live speaking status from Guest');

    console.log('   ✅ Two-Way WebRTC Voice Signaling & Simultaneous Speaking Status passed.\n');
  } finally {
    hostSocket.disconnect();
    guestSocket.disconnect();
  }

  // ---------------------------------------------------------------------------
  // 4. Static Verification of UI Layout, Individual Mute Controls & Home Nameplates
  // ---------------------------------------------------------------------------
  console.log('4. Verifying UI Components (Individual Mute Controls, Centered Dice, Blue/Red Home Nameplates)...');
  const voiceChatCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/VoiceChatBar.tsx'), 'utf8');
  assert(voiceChatCode.includes('isSpeakerMuted'), 'VoiceChatBar must implement independent isSpeakerMuted state');
  assert(voiceChatCode.includes('toggleSpeakerMute'), 'VoiceChatBar must provide toggleSpeakerMute handler');
  assert(voiceChatCode.includes('voice-mic-toggle-button'), 'VoiceChatBar must render dedicated microphone button');
  assert(voiceChatCode.includes('voice-speaker-mute-button'), 'VoiceChatBar must render dedicated opponent speaker mute button');
  assert(voiceChatCode.includes('/api/voice/turn-credentials') && voiceChatCode.includes('voice_ice_servers'), 'VoiceChatBar must configure STUN + backend-provisioned TURN servers for cross-network WebRTC');
  assert(voiceChatCode.includes('hasRemoteAudio'), 'VoiceChatBar must verify remote audio track before claiming active connection');

  const boardCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MoroccanBoard.tsx'), 'utf8');
  assert(!boardCode.includes('board-blue-home-nameplate') && !boardCode.includes('board-red-home-nameplate'), 'MoroccanBoard must keep the Parchisi board completely clear and unobstructed without overlapping inside nameplates');

  const inGameCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MoroccanInGameView.tsx'), 'utf8');
  assert(inGameCode.includes('centered-board-dice-button'), 'MoroccanInGameView must render larger centered dice directly underneath the board');
  assert(inGameCode.includes('player1-blue-home-panel'), 'MoroccanInGameView must render Player 1 BLUE panel under BLUE home column');
  assert(inGameCode.includes('player2-red-home-panel'), 'MoroccanInGameView must render Player 2 RED panel under RED home column');
  assert(inGameCode.includes('match-timer-badge'), 'MoroccanInGameView must display server-synchronized match timer badge');

  const lobbyCode = fs.readFileSync(path.resolve(process.cwd(), 'src/components/MoroccanUnifiedViews.tsx'), 'utf8');
  assert(lobbyCode.includes('إعدادات وقت اللعب'), 'RoomLobbyView must display "إعدادات وقت اللعب" section');
  assert(lobbyCode.includes('match-time-settings-section'), 'RoomLobbyView must include match-time-settings-section testid');
  assert(lobbyCode.includes('guest-confirm-ready-button'), 'RoomLobbyView must include guest readiness confirmation button');

  console.log('   ✅ UI Layout & Component Verification passed.\n');
  console.log('🎉 ALL VOICE CHAT, LAYOUT & MATCH TIMER VERIFICATION TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('❌ Verification failed:', err);
  process.exit(1);
});
