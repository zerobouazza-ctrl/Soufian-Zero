import assert from 'node:assert/strict';
import { io as createClient, Socket } from 'socket.io-client';
import { startServer } from '../server.ts';

function connectClient(baseUrl: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = createClient(baseUrl, {
      path: '/api/socket',
      transports: ['websocket', 'polling'],
      query: { localOnly: 'true' },
      forceNew: true,
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error('Socket connect timeout'));
    }, 5000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function waitForEvent<T = any>(
  socket: Socket,
  event: string,
  predicate?: (payload: T) => boolean,
  timeoutMs = 5000
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timeout waiting for event "${event}"`));
    }, timeoutMs);
    const handler = (payload: T) => {
      if (!predicate || predicate(payload)) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(payload);
      }
    };
    socket.on(event, handler);
  });
}

async function runTests() {
  console.log('===================================================================');
  console.log('🧪 VOICE CHAT END-TO-END SIGNALING, TURN & RECONNECT VERIFICATION');
  console.log('===================================================================');

  const started = await startServer({ port: 0, skipVite: true });
  const addr = started.httpServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : 3000;
  const baseUrl = `http://127.0.0.1:${port}`;

  const sockets: Socket[] = [];
  try {
    const host = await connectClient(baseUrl);
    const guest = await connectClient(baseUrl);
    const intruder = await connectClient(baseUrl);
    const spectator = await connectClient(baseUrl);
    sockets.push(host, guest, intruder, spectator);

    // 1. Create room and join Guest
    const roomCreatedPromise = waitForEvent<{ state: { roomCode: string } }>(host, 'room_state');
    host.emit('create_room', {
      playerId: 'voice-host',
      playerName: 'Host Voice',
      avatar: '👑',
      mode: 2,
    });
    const created = await roomCreatedPromise;
    const roomCode = created.state.roomCode;
    assert.ok(roomCode && roomCode.length >= 4, 'Room code must be assigned');

    const guestJoinedPromise = waitForEvent<{ state: { players: any[] } }>(
      guest,
      'room_state',
      (p) => p.state.players.some((pl) => pl.playerId === 'voice-guest')
    );
    guest.emit('join_room', {
      roomCode,
      playerId: 'voice-guest',
      playerName: 'Guest Voice',
      avatar: '🦁',
    });
    await guestJoinedPromise;

    // Join third client as spectator (room is full at mode: 2)
    const specJoinedPromise = waitForEvent(spectator, 'spectator_joined');
    spectator.emit('join_spectator', {
      roomCode,
      playerId: 'voice-spectator',
      playerName: 'Spectator',
    });
    await specJoinedPromise;

    // 2. Verify /api/voice/turn-credentials enforces room membership
    const deniedResp = await fetch(`${baseUrl}/api/voice/turn-credentials?localOnly=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode, playerId: 'voice-intruder' }),
    });
    assert.equal(deniedResp.status, 403, 'Non-member must receive 403 from /api/voice/turn-credentials');

    const hostTurnResp = await fetch(`${baseUrl}/api/voice/turn-credentials?localOnly=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode, playerId: 'voice-host' }),
    });
    assert.equal(hostTurnResp.status, 200, 'Host must receive 200 from /api/voice/turn-credentials');
    const hostTurnData = (await hostTurnResp.json()) as any;
    assert.ok(Array.isArray(hostTurnData.iceServers) && hostTurnData.iceServers.length >= 1, 'ICE servers returned');

    // 3. Verify Spectators cannot hijack voice_join
    const specErrPromise = waitForEvent(spectator, 'voice_error');
    spectator.emit('voice_join', { roomCode, playerId: 'voice-spectator' });
    await specErrPromise;

    // 4. Verify Host & Guest voice_join handshake (voice_peers + voice_peer_joined)
    const hostPeersPromise = waitForEvent<{ peers: any[]; iceServers?: any[] }>(host, 'voice_peers');
    host.emit('voice_join', { roomCode, playerId: 'voice-host' });
    const hostPeersPayload = await hostPeersPromise;
    assert.equal(hostPeersPayload.peers.length, 0, 'Host joins first so peers list is empty');

    const guestPeersPromise = waitForEvent<{ peers: any[] }>(guest, 'voice_peers');
    const hostNotifiedPromise = waitForEvent<{ playerId: string; socketId: string; name: string }>(
      host,
      'voice_peer_joined'
    );
    guest.emit('voice_join', { roomCode, playerId: 'voice-guest' });
    const [guestPeersPayload, hostNotified] = await Promise.all([
      guestPeersPromise,
      hostNotifiedPromise,
    ]);

    assert.equal(guestPeersPayload.peers.length, 1, 'Guest must see Host in voice_peers');
    assert.equal(guestPeersPayload.peers[0].playerId, 'voice-host');
    assert.equal(hostNotified.playerId, 'voice-guest');

    // 5. Verify full SDP Offer / Answer / ICE Candidate relay
    const offerSignal = { type: 'offer', sdp: 'v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\n' };
    const hostReceivesOffer = waitForEvent<any>(
      host,
      'voice_signal',
      (s) => s.fromPlayerId === 'voice-guest' && s.signal?.type === 'offer'
    );
    guest.emit('voice_signal', {
      roomCode,
      targetSocketId: host.id,
      targetPlayerId: 'voice-host',
      signal: offerSignal,
      fromPlayerId: 'voice-guest',
      fromName: 'Guest Voice',
    });
    const relayedOffer = await hostReceivesOffer;
    assert.equal(relayedOffer.signal.sdp, offerSignal.sdp);

    const answerSignal = { type: 'answer', sdp: 'v=0\r\no=- 456 2 IN IP4 127.0.0.1\r\n' };
    const guestReceivesAnswer = waitForEvent<any>(
      guest,
      'voice_signal',
      (s) => s.fromPlayerId === 'voice-host' && s.signal?.type === 'answer'
    );
    host.emit('voice_signal', {
      roomCode,
      targetSocketId: guest.id,
      targetPlayerId: 'voice-guest',
      signal: answerSignal,
      fromPlayerId: 'voice-host',
      fromName: 'Host Voice',
    });
    const relayedAnswer = await guestReceivesAnswer;
    assert.equal(relayedAnswer.signal.sdp, answerSignal.sdp);

    const iceCandidate = {
      type: 'candidate',
      candidate: { candidate: 'candidate:1 1 udp 2122260223 192.0.2.1 54321 typ host', sdpMid: '0', sdpMLineIndex: 0 },
    };
    const hostReceivesIce = waitForEvent<any>(
      host,
      'voice_signal',
      (s) => s.fromPlayerId === 'voice-guest' && s.signal?.type === 'candidate'
    );
    guest.emit('voice_signal', {
      roomCode,
      targetSocketId: host.id,
      targetPlayerId: 'voice-host',
      signal: iceCandidate,
      fromPlayerId: 'voice-guest',
      fromName: 'Guest Voice',
    });
    const relayedIce = await hostReceivesIce;
    assert.equal(relayedIce.signal.candidate.sdpMid, '0');

    // 6. Verify intruder cannot inject voice_signal into the room
    let hostGotIntruderSignal = false;
    host.on('voice_signal', (s) => {
      if (s.fromPlayerId === 'voice-intruder') hostGotIntruderSignal = true;
    });
    const intruderErrPromise = waitForEvent(intruder, 'voice_error');
    intruder.emit('voice_signal', {
      roomCode,
      targetSocketId: host.id,
      targetPlayerId: 'voice-host',
      signal: offerSignal,
      fromPlayerId: 'voice-intruder',
      fromName: 'Intruder',
    });
    await intruderErrPromise;
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(hostGotIntruderSignal, false, 'Intruder voice_signal must NEVER be relayed');

    // 7. Verify speaking status broadcast
    const guestSpeakingPromise = waitForEvent<any>(
      guest,
      'voice_speaking_status',
      (p) => p.playerId === 'voice-host' && p.isSpeaking === true && p.isMuted === false
    );
    host.emit('voice_speaking_status', {
      roomCode,
      playerId: 'voice-host',
      isSpeaking: true,
      isMuted: false,
    });
    await guestSpeakingPromise;

    // 8. Verify reconnect updates socketId and allows fresh signaling
    guest.disconnect();
    await new Promise((r) => setTimeout(r, 100));
    const guestReconnected = await connectClient(baseUrl);
    sockets.push(guestReconnected);

    const rejoinStatePromise = waitForEvent(guestReconnected, 'room_state');
    guestReconnected.emit('join_room', {
      roomCode,
      playerId: 'voice-guest',
      playerName: 'Guest Voice',
      avatar: '🦁',
    });
    await rejoinStatePromise;

    const rejoinVoicePeersPromise = waitForEvent<{ peers: any[] }>(guestReconnected, 'voice_peers');
    guestReconnected.emit('voice_join', { roomCode, playerId: 'voice-guest' });
    const rejoinPeers = await rejoinVoicePeersPromise;
    assert.equal(rejoinPeers.peers.length, 1, 'Reconnected guest must still see Host in voice_peers');

    // 9. Verify voice_leave triggers voice_peer_left on Host
    const hostPeerLeftPromise = waitForEvent<{ playerId: string }>(
      host,
      'voice_peer_left',
      (p) => p.playerId === 'voice-guest'
    );
    guestReconnected.emit('voice_leave', { roomCode, playerId: 'voice-guest' });
    await hostPeerLeftPromise;

    console.log('✓ Full WebRTC voice chat signaling, TURN access control, reconnect, and leave verified!');
    console.log('===================================================================');
    console.log('✅ ALL VOICE CHAT END-TO-END TESTS PASSED');
    console.log('===================================================================');
  } finally {
    for (const s of sockets) {
      try {
        s.disconnect();
      } catch {}
    }
    started.httpServer.close();
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ voiceChatEndToEndVerification FAILED:', err);
    process.exit(1);
  });
