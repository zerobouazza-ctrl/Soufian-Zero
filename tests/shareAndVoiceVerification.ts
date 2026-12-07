import { io as ioClient, Socket } from 'socket.io-client';
import {
  buildShareableGameUrl,
  buildShareGamePayload,
  getDeployedPublicBaseUrl,
  sanitizeShareRoomCode,
} from '../src/utils/shareLink';

const SERVER_URL = 'http://localhost:3000';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function createTestSocket(): Socket {
  return ioClient(SERVER_URL, {
    path: '/api/socket',
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    query: { localOnly: 'true' },
  });
}

async function waitForConnect(socket: Socket, label: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} connect timeout`)), 5000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function runTests() {
  console.log('=== TEST 1: Share Game Link Public URL & Invitation Generation ===');

  const baseUrl = getDeployedPublicBaseUrl();
  assert(
    baseUrl === 'https://ais-pre-pgjnqoxdcfw3ijl2wjjkjq-599030948704.europe-west3.run.app',
    `Expected deployed public URL, got ${baseUrl}`
  );
  assert(!baseUrl.includes('aistudio.google.com'), 'Must never use AI Studio editor URL');
  assert(!baseUrl.includes('ais-dev-'), 'Must never use dev container URL');

  const generalUrl = buildShareableGameUrl(null);
  assert(generalUrl === `${baseUrl}/`, `Expected general share URL ${baseUrl}/, got ${generalUrl}`);

  const roomShareUrl = buildShareableGameUrl(' ab12cd ');
  assert(
    roomShareUrl === `${baseUrl}/?room=AB12CD`,
    `Expected room share URL ${baseUrl}/?room=AB12CD, got ${roomShareUrl}`
  );

  // Verify parsing from URL search string (as used when friend opens invitation link)
  const parsedUrl = new URL(roomShareUrl);
  const invitedRoomParam = sanitizeShareRoomCode(parsedUrl.searchParams.get('room'));
  assert(invitedRoomParam === 'AB12CD', `Expected parsed room code AB12CD, got ${invitedRoomParam}`);

  const payloadWithRoom = buildShareGamePayload('AB12CD');
  assert(payloadWithRoom.roomCode === 'AB12CD', 'Payload should contain normalized roomCode');
  assert(payloadWithRoom.url.includes('?room=AB12CD'), 'Payload URL should include ?room=AB12CD');
  assert(payloadWithRoom.text.includes('AB12CD'), 'Payload text should mention room code');

  console.log('✓ Share link generation & public URL checks passed.');

  console.log('=== TEST 2: Two-Device Room Creation, Share Link Lookup, and Joining ===');
  const hostSocket = createTestSocket();
  const friendSocket = createTestSocket();
  const outsiderSocket = createTestSocket();

  const HOST_ID = 'host-test-1';
  const FRIEND_ID = 'friend-test-2';
  const OUTSIDER_ID = 'outsider-test-3';

  try {
    await Promise.all([
      waitForConnect(hostSocket, 'Host'),
      waitForConnect(friendSocket, 'Friend'),
      waitForConnect(outsiderSocket, 'Outsider'),
    ]);

    // Host creates a room
    const roomCreatedPromise = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('room_state timeout on create_room')), 5000);
      hostSocket.once('room_state', (payload) => {
        clearTimeout(timer);
        resolve(payload.state || payload);
      });
    });

    hostSocket.emit('create_room', {
      playerId: HOST_ID,
      playerName: 'HostPlayer',
      mode: 2,
    });

    const createdState = await roomCreatedPromise;
    const roomCode: string = createdState.roomCode;
    assert(Boolean(roomCode && roomCode.length >= 4), `Valid room code created: ${roomCode}`);

    // Host generates invitation link inside the room
    const inviteLink = buildShareableGameUrl(roomCode);
    const inviteParsed = new URL(inviteLink);
    const friendExtractedCode = sanitizeShareRoomCode(inviteParsed.searchParams.get('room'));
    assert(friendExtractedCode === roomCode, `Friend extracted code ${friendExtractedCode} matches ${roomCode}`);

    // Friend checks room status via HTTP /api/room/:code (simulating opening the invite link)
    const lookupRes = await fetch(`${SERVER_URL}/api/room/${friendExtractedCode}?localOnly=true`);
    assert(lookupRes.ok, `Expected HTTP 200 for /api/room/${friendExtractedCode}, got ${lookupRes.status}`);
    const lookupJson: any = await lookupRes.json();
    assert(lookupJson.exists === true && lookupJson.roomCode === roomCode, `Room lookup code ${lookupJson.roomCode} matches ${roomCode}`);

    // Friend clicks "انضم للغرفة" -> emits join_room with the roomCode
    const bothUpdatedPromise = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('join_room state update timeout')), 5000);
      friendSocket.on('room_state', (payload) => {
        const s = payload.state || payload;
        if (s.roomCode === roomCode && s.players.filter((p: any) => !p.isBot).length === 2) {
          clearTimeout(timer);
          resolve(s);
        }
      });
    });

    friendSocket.emit('join_room', {
      roomCode: friendExtractedCode,
      playerId: FRIEND_ID,
      playerName: 'FriendPlayer',
    });

    const joinedState = await bothUpdatedPromise;
    assert(joinedState.roomCode === roomCode, 'Friend joined the exact same room without creating a new room');
    assert(
      joinedState.players.filter((p: any) => !p.isBot).length === 2,
      'Both Host and Friend are in the room'
    );
    console.log(`✓ Room creation, share link lookup, and friend joining verified for room ${roomCode}.`);

    console.log('=== TEST 3: Direct Voice Chat Authorization & WebRTC Signaling ===');

    // 3a. Outsider (not in the room) tries to join voice chat -> must be rejected with voice_error
    const outsiderErrorPromise = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('outsider voice_error timeout')), 5000);
      outsiderSocket.once('voice_error', (err) => {
        clearTimeout(timer);
        resolve(err);
      });
    });

    outsiderSocket.emit('voice_join', { roomCode, playerId: OUTSIDER_ID });
    const outsiderErr = await outsiderErrorPromise;
    assert(Boolean(outsiderErr.errorDarija), `Outsider rejected with Arabic feedback: ${outsiderErr.errorDarija}`);
    console.log('✓ Unauthorized player blocked from joining room voice chat.');

    // 3b. Host clicks "دخل للهضرة" -> emits voice_join
    const hostPeersPromise = new Promise<any[]>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('host voice_peers timeout')), 5000);
      hostSocket.once('voice_peers', ({ peers }) => {
        clearTimeout(timer);
        resolve(peers);
      });
    });

    hostSocket.emit('voice_join', { roomCode, playerId: HOST_ID });
    const initialPeersForHost = await hostPeersPromise;
    assert(
      Array.isArray(initialPeersForHost) && initialPeersForHost.length === 0,
      `Host initially sees 0 voice peers before Friend clicks "دخل للهضرة", got ${initialPeersForHost.length}`
    );

    // 3c. Friend clicks "دخل للهضرة" -> emits voice_join
    const friendPeersPromise = new Promise<any[]>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('friend voice_peers timeout')), 5000);
      friendSocket.once('voice_peers', ({ peers }) => {
        clearTimeout(timer);
        resolve(peers);
      });
    });

    const hostNotifiedPeerJoinedPromise = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('host voice_peer_joined timeout')), 5000);
      hostSocket.once('voice_peer_joined', (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

    friendSocket.emit('voice_join', { roomCode, playerId: FRIEND_ID });
    const [peersForFriend, joinedPeerOnHost] = await Promise.all([
      friendPeersPromise,
      hostNotifiedPeerJoinedPromise,
    ]);

    assert(
      peersForFriend.some((p: any) => p.socketId === hostSocket.id && p.playerId === HOST_ID),
      `Friend received Host (${hostSocket.id}) in voice_peers`
    );
    assert(
      joinedPeerOnHost.socketId === friendSocket.id && joinedPeerOnHost.playerId === FRIEND_ID,
      `Host received voice_peer_joined for Friend (${friendSocket.id})`
    );
    console.log('✓ Both players joined voice chat and discovered each other.');

    // 3d. Outsider attempts to inject a spoofed WebRTC signal to Host -> must be blocked
    const outsiderSignalErrPromise = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('outsider signal voice_error timeout')), 5000);
      outsiderSocket.once('voice_error', (err) => {
        clearTimeout(timer);
        resolve(err);
      });
    });

    outsiderSocket.emit('voice_signal', {
      roomCode,
      targetSocketId: hostSocket.id,
      fromPlayerId: OUTSIDER_ID,
      fromName: 'Outsider',
      signal: { type: 'offer', sdp: { type: 'offer', sdp: 'fake-sdp' } },
    });

    const outsiderSigErr = await outsiderSignalErrPromise;
    assert(Boolean(outsiderSigErr.errorDarija), `Outsider WebRTC signal blocked: ${outsiderSigErr.errorDarija}`);
    console.log('✓ Unauthorized WebRTC signaling blocked.');

    // 3e. Friend & Host exchange WebRTC offer, answer, and ICE candidates
    const hostReceiveOfferPromise = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('host receive offer timeout')), 5000);
      hostSocket.once('voice_signal', (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

    friendSocket.emit('voice_signal', {
      roomCode,
      targetSocketId: hostSocket.id,
      fromPlayerId: FRIEND_ID,
      fromName: 'FriendPlayer',
      signal: { type: 'offer', sdp: { type: 'offer', sdp: 'v=0-mock-offer-sdp' } },
    });

    const offerPayload = await hostReceiveOfferPromise;
    assert(offerPayload.callerSocketId === friendSocket.id, 'Offer came from Friend socket');
    assert(offerPayload.fromPlayerId === FRIEND_ID, 'Offer came from Friend playerId');
    assert(offerPayload.signal.type === 'offer', 'Offer signal type preserved');

    const friendReceiveAnswerPromise = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('friend receive answer timeout')), 5000);
      friendSocket.once('voice_signal', (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

    hostSocket.emit('voice_signal', {
      roomCode,
      targetSocketId: friendSocket.id,
      fromPlayerId: HOST_ID,
      fromName: 'HostPlayer',
      signal: { type: 'answer', sdp: { type: 'answer', sdp: 'v=0-mock-answer-sdp' } },
    });

    const answerPayload = await friendReceiveAnswerPromise;
    assert(answerPayload.callerSocketId === hostSocket.id, 'Answer came from Host socket');
    assert(answerPayload.fromPlayerId === HOST_ID, 'Answer came from Host playerId');
    assert(answerPayload.signal.type === 'answer', 'Answer signal type preserved');

    const friendReceiveCandidatePromise = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('friend receive candidate timeout')), 5000);
      friendSocket.once('voice_signal', (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

    hostSocket.emit('voice_signal', {
      roomCode,
      targetSocketId: friendSocket.id,
      fromPlayerId: HOST_ID,
      fromName: 'HostPlayer',
      signal: {
        type: 'candidate',
        candidate: {
          candidate: 'candidate:1 1 UDP 2122252543 192.168.1.2 54321 typ host',
          sdpMid: '0',
          sdpMLineIndex: 0,
        },
      },
    });

    const candidatePayload = await friendReceiveCandidatePromise;
    assert(candidatePayload.callerSocketId === hostSocket.id, 'ICE candidate came from Host socket');
    assert(candidatePayload.signal.type === 'candidate', 'ICE candidate type preserved');
    console.log('✓ Two-way WebRTC offer, answer, and ICE candidate signaling verified.');

    // 3f. Speaking status & mute/unmute synchronization
    const friendReceiveSpeakingPromise = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('friend receive speaking status timeout')), 5000);
      friendSocket.once('voice_speaking_status', (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

    hostSocket.emit('voice_speaking_status', {
      roomCode,
      playerId: HOST_ID,
      isSpeaking: true,
      isMuted: false,
    });
    const speakingPayload = await friendReceiveSpeakingPromise;
    assert(
      speakingPayload.playerId === HOST_ID && speakingPayload.isSpeaking === true && speakingPayload.isMuted === false,
      'Speaking & mute status broadcast verified'
    );

    // 3g. Friend leaves voice chat -> Host receives voice_peer_left
    const hostPeerLeftPromise = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('host voice_peer_left timeout')), 5000);
      hostSocket.once('voice_peer_left', (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });

    friendSocket.emit('voice_leave', { roomCode, playerId: FRIEND_ID });
    const leftPayload = await hostPeerLeftPromise;
    assert(
      leftPayload.playerId === FRIEND_ID && leftPayload.socketId === friendSocket.id,
      `Host notified that Friend (${leftPayload.playerId}) left voice chat`
    );
    console.log('✓ Voice leave & peer cleanup verified.');

    console.log('\nALL SHARE GAME LINK & DIRECT VOICE CHAT TESTS PASSED SUCCESSFULLY!');
  } finally {
    hostSocket.disconnect();
    friendSocket.disconnect();
    outsiderSocket.disconnect();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
