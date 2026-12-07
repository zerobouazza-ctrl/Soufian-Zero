import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  PhoneOff,
  Radio,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { Socket } from 'socket.io-client';
import { PlayerSlot } from '../shared/parchisiEngine';

export type VoiceConnectionStatus =
  | 'idle'
  | 'requesting_permission'
  | 'waiting_for_peers'
  | 'connecting'
  | 'connected'
  | 'permission_denied'
  | 'error';

export interface RemoteVoicePeerState {
  socketId: string;
  playerId: string;
  name: string;
  connectionState: RTCPeerConnectionState | 'connecting';
  iceConnectionState: RTCIceConnectionState | 'checking';
  hasRemoteAudio: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
}

export interface RoomVoiceChatController {
  status: VoiceConnectionStatus;
  inVoiceSession: boolean;
  isWebRTCConnected: boolean;
  connectedPeerCount: number;
  isMuted: boolean;
  isSpeakerMuted: boolean;
  isLocalSpeaking: boolean;
  errorMessage: string | null;
  autoplayBlocked: boolean;
  remotePeers: Record<string, RemoteVoicePeerState>;
  speakingPeers: Record<string, { isSpeaking: boolean; isMuted: boolean }>;
  joinVoice: () => Promise<void>;
  leaveVoice: () => void;
  toggleMute: () => void;
  toggleSpeakerMute: () => void;
  retryConnection: () => void;
  resumeRemoteAudio: () => void;
}

const DEFAULT_PUBLIC_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.relay.metered.ca:80' },
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

const MAX_AUTO_RECONNECT_ATTEMPTS = 3;
const DISCONNECTED_RECOVERY_DELAY_MS = 3500;

export function useRoomVoiceChat({
  socket,
  roomCode,
  playerId,
  playerName,
  players,
  isSpectator = false,
}: {
  socket: Socket | null;
  roomCode: string | null;
  playerId: string;
  playerName: string;
  players: PlayerSlot[];
  isSpectator?: boolean;
}): RoomVoiceChatController {
  const [status, setStatus] = useState<VoiceConnectionStatus>('idle');
  const [inVoiceSession, setInVoiceSession] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [isLocalSpeaking, setIsLocalSpeaking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [remotePeers, setRemotePeers] = useState<Record<string, RemoteVoicePeerState>>({});
  const [speakingPeers, setSpeakingPeers] = useState<
    Record<string, { isSpeaking: boolean; isMuted: boolean }>
  >({});

  const inVoiceRef = useRef(false);
  const hasMicStreamRef = useRef(false);
  const isMutedRef = useRef(true);
  const isSpeakerMutedRef = useRef(false);
  const isSpectatorRef = useRef(isSpectator);
  const roomCodeRef = useRef<string | null>(roomCode);
  const playerNameRef = useRef<string>(playerName);
  const playersRef = useRef<PlayerSlot[]>(players);
  const speakingPeersRef = useRef<Record<string, { isSpeaking: boolean; isMuted: boolean }>>({});
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const peerMetaRef = useRef<Map<string, { playerId: string; name: string }>>(new Map());
  const remoteAudioReceivedRef = useRef<Set<string>>(new Set());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const bufferedSignalsRef = useRef<
    Array<{
      callerSocketId: string;
      fromPlayerId: string;
      fromName: string;
      roomCode?: string;
      signal: any;
    }>
  >([]);
  const bufferedPeerJoinsRef = useRef<
    Array<{ roomCode?: string; socketId: string; playerId: string; name: string }>
  >([]);
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());
  const ignoreOfferRef = useRef<Map<string, boolean>>(new Map());
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const speakingIntervalRef = useRef<number | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>([...DEFAULT_PUBLIC_STUN_SERVERS]);
  const iceExpiresAtRef = useRef<number>(0);
  const peerRetryCountRef = useRef<Map<string, number>>(new Map());
  const disconnectTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    isSpectatorRef.current = isSpectator;
  }, [isSpectator]);

  useEffect(() => {
    playerNameRef.current = playerName;
  }, [playerName]);

  useEffect(() => {
    speakingPeersRef.current = speakingPeers;
  }, [speakingPeers]);

  const applyIceServersToActivePeers = useCallback((nextServers: RTCIceServer[]) => {
    if (!Array.isArray(nextServers) || nextServers.length === 0) return;
    iceServersRef.current = nextServers;
    for (const pc of peersRef.current.values()) {
      if (pc.connectionState !== 'closed' && typeof pc.setConfiguration === 'function') {
        try {
          pc.setConfiguration({
            iceServers: nextServers,
            iceCandidatePoolSize: 10,
          });
        } catch {
          // Ignore if browser disallows live setConfiguration without renegotiation
        }
      }
    }
  }, []);

  const fetchTurnCredentialsForRoom = useCallback(
    async (targetRoom: string, forceRefresh = false): Promise<RTCIceServer[]> => {
      if (!targetRoom || !playerId) {
        return iceServersRef.current;
      }
      if (
        !forceRefresh &&
        iceExpiresAtRef.current > Date.now() + 60_000 &&
        iceServersRef.current.length > DEFAULT_PUBLIC_STUN_SERVERS.length
      ) {
        return iceServersRef.current;
      }
      try {
        const resp = await fetch('/api/voice/turn-credentials', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode: targetRoom, playerId }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
            iceExpiresAtRef.current =
              typeof data.expiresAt === 'number' ? data.expiresAt : Date.now() + 3600_000;
            applyIceServersToActivePeers(data.iceServers);
            return data.iceServers;
          }
        }
      } catch {
        // Keep current iceServersRef fallback if network fetch fails momentarily
      }
      return iceServersRef.current;
    },
    [applyIceServersToActivePeers, playerId]
  );

  useEffect(() => {
    roomCodeRef.current = roomCode;
  }, [roomCode]);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  const recomputeOverallStatus = useCallback(() => {
    if (!inVoiceRef.current && remoteAudioReceivedRef.current.size === 0) {
      setStatus('idle');
      return;
    }

    const peerList = Array.from(peersRef.current.entries());
    if (peerList.length === 0) {
      setStatus(hasMicStreamRef.current ? 'waiting_for_peers' : 'idle');
      return;
    }

    let hasEstablishedAudioPeer = false;
    let hasConnecting = false;
    let allFailed = true;

    for (const [sockId, pc] of peerList) {
      const cState = pc.connectionState;
      const iState = pc.iceConnectionState;
      const hasTrack =
        remoteAudioReceivedRef.current.has(sockId) ||
        pc
          .getReceivers()
          .some((r) => r.track && r.track.kind === 'audio' && r.track.readyState === 'live');

      const isPeerTransportConnected =
        cState === 'connected' || iState === 'connected' || iState === 'completed';

      if (isPeerTransportConnected && hasTrack) {
        hasEstablishedAudioPeer = true;
        allFailed = false;
      } else if (
        isPeerTransportConnected ||
        cState === 'connecting' ||
        cState === 'new' ||
        iState === 'checking' ||
        iState === 'new'
      ) {
        hasConnecting = true;
        allFailed = false;
      }
    }

    if (hasEstablishedAudioPeer) {
      setStatus('connected');
      setErrorMessage(null);
    } else if (hasConnecting) {
      setStatus('connecting');
    } else if (allFailed && peerList.length > 0 && hasMicStreamRef.current) {
      setStatus('error');
      setErrorMessage('تعذر استقرار الاتصال الصوتي المباشر مع اللاعب الآخر. اضغط إعادة المحاولة.');
    } else {
      setStatus(hasMicStreamRef.current ? 'waiting_for_peers' : 'idle');
    }
  }, []);

  const syncRemotePeersSnapshot = useCallback(() => {
    const next: Record<string, RemoteVoicePeerState> = {};
    for (const [sockId, pc] of peersRef.current.entries()) {
      const meta = peerMetaRef.current.get(sockId) || {
        playerId: sockId,
        name: 'لاعب',
      };
      const sp = speakingPeersRef.current[meta.playerId];
      const hasRemoteAudio =
        remoteAudioReceivedRef.current.has(sockId) ||
        pc
          .getReceivers()
          .some((r) => r.track && r.track.kind === 'audio' && r.track.readyState === 'live');
      next[sockId] = {
        socketId: sockId,
        playerId: meta.playerId,
        name: meta.name,
        connectionState: pc.connectionState || 'connecting',
        iceConnectionState: pc.iceConnectionState || 'checking',
        hasRemoteAudio,
        isSpeaking: Boolean(sp?.isSpeaking),
        isMuted: Boolean(sp?.isMuted),
      };
    }
    setRemotePeers(next);
    recomputeOverallStatus();
  }, [recomputeOverallStatus]);

  const closeSinglePeer = useCallback(
    (peerSocketId: string) => {
      const pc = peersRef.current.get(peerSocketId);
      if (pc) {
        try {
          pc.onicecandidate = null;
          pc.ontrack = null;
          pc.onnegotiationneeded = null;
          pc.onconnectionstatechange = null;
          pc.oniceconnectionstatechange = null;
          pc.close();
        } catch {}
        peersRef.current.delete(peerSocketId);
      }
      const existingTimer = disconnectTimersRef.current.get(peerSocketId);
      if (existingTimer) {
        window.clearTimeout(existingTimer);
        disconnectTimersRef.current.delete(peerSocketId);
      }
      peerRetryCountRef.current.delete(peerSocketId);
      peerMetaRef.current.delete(peerSocketId);
      remoteAudioReceivedRef.current.delete(peerSocketId);
      pendingCandidatesRef.current.delete(peerSocketId);
      makingOfferRef.current.delete(peerSocketId);
      ignoreOfferRef.current.delete(peerSocketId);

      const audioEl = audioElementsRef.current.get(peerSocketId);
      if (audioEl) {
        try {
          audioEl.pause();
          audioEl.srcObject = null;
          audioEl.remove();
        } catch {}
        audioElementsRef.current.delete(peerSocketId);
      }
      syncRemotePeersSnapshot();
    },
    [syncRemotePeersSnapshot]
  );

  const cleanupAllVoiceResources = useCallback(
    (notifyServer = true) => {
      const activeRoom = roomCodeRef.current;
      if (notifyServer && socket && activeRoom && inVoiceRef.current) {
        socket.emit('voice_speaking_status', {
          roomCode: activeRoom,
          playerId,
          isSpeaking: false,
          isMuted: true,
        });
        socket.emit('voice_leave', {
          roomCode: activeRoom,
          playerId,
        });
      }

      inVoiceRef.current = false;
      hasMicStreamRef.current = false;
      setInVoiceSession(false);
      setIsMuted(true);
      isMutedRef.current = true;
      setIsLocalSpeaking(false);
      setAutoplayBlocked(false);

      if (speakingIntervalRef.current) {
        window.clearInterval(speakingIntervalRef.current);
        speakingIntervalRef.current = null;
      }

      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {}
        });
        localStreamRef.current = null;
      }

      for (const timerId of disconnectTimersRef.current.values()) {
        window.clearTimeout(timerId);
      }
      disconnectTimersRef.current.clear();
      peerRetryCountRef.current.clear();

      for (const sockId of Array.from(peersRef.current.keys())) {
        closeSinglePeer(sockId);
      }
      peersRef.current.clear();
      peerMetaRef.current.clear();
      remoteAudioReceivedRef.current.clear();
      pendingCandidatesRef.current.clear();
      bufferedSignalsRef.current = [];
      bufferedPeerJoinsRef.current = [];
      makingOfferRef.current.clear();
      ignoreOfferRef.current.clear();
      setRemotePeers({});
      setStatus('idle');
    },
    [closeSinglePeer, playerId, socket]
  );

  // Clean up automatically if player leaves the room or roomCode changes
  useEffect(() => {
    if (!roomCode) {
      cleanupAllVoiceResources(false);
      setErrorMessage(null);
    }
  }, [roomCode, cleanupAllVoiceResources]);

  useEffect(() => {
    return () => {
      cleanupAllVoiceResources(true);
    };
  }, [cleanupAllVoiceResources]);

  const attachRemoteAudioStream = useCallback((peerSocketId: string, stream: MediaStream) => {
    remoteAudioReceivedRef.current.add(peerSocketId);
    let audioEl = audioElementsRef.current.get(peerSocketId);
    if (!audioEl) {
      audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.setAttribute('playsinline', 'true');
      audioEl.style.display = 'none';
      document.body.appendChild(audioEl);
      audioElementsRef.current.set(peerSocketId, audioEl);
    }
    // Apply local speaker mute state strictly to local playback element
    audioEl.muted = isSpeakerMutedRef.current;
    audioEl.volume = isSpeakerMutedRef.current ? 0 : 1;

    if (audioEl.srcObject !== stream) {
      audioEl.srcObject = stream;
    }
    audioEl
      .play()
      .then(() => {
        setAutoplayBlocked(false);
      })
      .catch(() => {
        setAutoplayBlocked(true);
      });
  }, []);

  const resumeRemoteAudio = useCallback(() => {
    let allPlaying = true;
    audioElementsRef.current.forEach((audioEl) => {
      audioEl.muted = isSpeakerMutedRef.current;
      audioEl.volume = isSpeakerMutedRef.current ? 0 : 1;
      audioEl.play().catch(() => {
        allPlaying = false;
      });
    });
    if (allPlaying) {
      setAutoplayBlocked(false);
    }
  }, []);

  // Toggle opponent speaker audio locally without affecting local microphone or opponent's state
  const toggleSpeakerMute = useCallback(() => {
    const nextSpeakerMuted = !isSpeakerMutedRef.current;
    isSpeakerMutedRef.current = nextSpeakerMuted;
    setIsSpeakerMuted(nextSpeakerMuted);
    audioElementsRef.current.forEach((audioEl) => {
      audioEl.muted = nextSpeakerMuted;
      audioEl.volume = nextSpeakerMuted ? 0 : 1;
    });
  }, []);

  const flushPendingCandidates = useCallback(
    async (peerSocketId: string, pc: RTCPeerConnection) => {
      const queue = pendingCandidatesRef.current.get(peerSocketId);
      if (!queue || queue.length === 0 || !pc.remoteDescription) return;
      const toAdd = [...queue];
      pendingCandidatesRef.current.set(peerSocketId, []);
      for (const candidate of toAdd) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // Ignore candidate error if already closed
        }
      }
    },
    []
  );

  const sendSdpOffer = useCallback(
    async (
      pc: RTCPeerConnection,
      targetSocketId: string,
      targetPlayerId: string,
      iceRestart = false
    ) => {
      const currentRoom = roomCodeRef.current;
      if (!socket || !currentRoom) return;
      if (makingOfferRef.current.get(targetSocketId)) return;

      try {
        makingOfferRef.current.set(targetSocketId, true);
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          iceRestart,
        });
        if (pc.signalingState !== 'stable') return;
        await pc.setLocalDescription(offer);
        socket.emit('voice_signal', {
          roomCode: currentRoom,
          targetSocketId,
          targetPlayerId,
          fromPlayerId: playerId,
          fromName: playerNameRef.current,
          signal: { type: 'sdp', sdp: pc.localDescription },
        });
      } catch {
        // Ignore transient offer error
      } finally {
        makingOfferRef.current.set(targetSocketId, false);
      }
    },
    [playerId, socket]
  );

  const attachLocalTracksToPc = useCallback((pc: RTCPeerConnection) => {
    const stream = localStreamRef.current;
    if (!stream) return false;
    let addedOrUpdated = false;
    const existingSenders = pc.getSenders();
    for (const track of stream.getAudioTracks()) {
      track.enabled = !isMutedRef.current;
      const audioSender = existingSenders.find((s) => s.track && s.track.kind === 'audio');
      if (audioSender) {
        if (audioSender.track !== track) {
          audioSender.replaceTrack(track).catch(() => {});
          addedOrUpdated = true;
        }
      } else {
        try {
          pc.addTrack(track, stream);
          addedOrUpdated = true;
        } catch {}
      }
    }
    return addedOrUpdated;
  }, []);

  const createPeerConnection = useCallback(
    async (
      targetSocketId: string,
      targetPlayerId: string,
      targetName: string,
      isInitiator: boolean
    ): Promise<RTCPeerConnection | null> => {
      const currentRoom = roomCodeRef.current;
      if (!socket || !currentRoom) return null;

      // Verify targetPlayerId is an authorized human member of this room
      const isAuthorizedRoomMember = playersRef.current.some(
        (p) => !p.isBot && (p.playerId === targetPlayerId || p.socketId === targetSocketId)
      );
      if (!isAuthorizedRoomMember) {
        return null;
      }

      // Close any stale connection to the same playerId with a different socketId
      for (const [existingSockId, meta] of peerMetaRef.current.entries()) {
        if (meta.playerId === targetPlayerId && existingSockId !== targetSocketId) {
          closeSinglePeer(existingSockId);
        }
      }

      const existingPc = peersRef.current.get(targetSocketId);
      if (
        existingPc &&
        existingPc.connectionState !== 'failed' &&
        existingPc.connectionState !== 'closed'
      ) {
        const tracksAdded = attachLocalTracksToPc(existingPc);
        if ((isInitiator || tracksAdded) && existingPc.signalingState === 'stable') {
          await sendSdpOffer(existingPc, targetSocketId, targetPlayerId);
        }
        return existingPc;
      }

      if (
        iceServersRef.current.length <= DEFAULT_PUBLIC_STUN_SERVERS.length &&
        currentRoom
      ) {
        await fetchTurnCredentialsForRoom(currentRoom, false);
      }

      const pc = new RTCPeerConnection({
        iceServers: iceServersRef.current,
        iceCandidatePoolSize: 10,
      });
      peersRef.current.set(targetSocketId, pc);
      peerMetaRef.current.set(targetSocketId, {
        playerId: targetPlayerId,
        name: targetName || 'لاعب',
      });
      if (!pendingCandidatesRef.current.has(targetSocketId)) {
        pendingCandidatesRef.current.set(targetSocketId, []);
      }

      // Add local microphone tracks if already acquired
      attachLocalTracksToPc(pc);

      pc.onicecandidate = (event) => {
        if (event.candidate && roomCodeRef.current) {
          socket.emit('voice_signal', {
            roomCode: roomCodeRef.current,
            targetSocketId,
            targetPlayerId,
            fromPlayerId: playerId,
            fromName: playerNameRef.current,
            signal: { type: 'candidate', candidate: event.candidate },
          });
        }
      };

      pc.ontrack = (event) => {
        const remoteStream = event.streams?.[0] || new MediaStream([event.track]);
        attachRemoteAudioStream(targetSocketId, remoteStream);
        event.track.onunmute = () => {
          attachRemoteAudioStream(targetSocketId, remoteStream);
          syncRemotePeersSnapshot();
        };
        syncRemotePeersSnapshot();
      };

      const clearPeerDisconnectTimer = () => {
        const existingTimer = disconnectTimersRef.current.get(targetSocketId);
        if (existingTimer) {
          window.clearTimeout(existingTimer);
          disconnectTimersRef.current.delete(targetSocketId);
        }
      };

      const attemptPeerRecovery = async () => {
        const activeRoom = roomCodeRef.current;
        const activePc = peersRef.current.get(targetSocketId);
        if (!activeRoom || !activePc || activePc !== pc) return;

        const attempts = peerRetryCountRef.current.get(targetSocketId) || 0;
        if (attempts >= MAX_AUTO_RECONNECT_ATTEMPTS) {
          syncRemotePeersSnapshot();
          return;
        }
        peerRetryCountRef.current.set(targetSocketId, attempts + 1);

        // Fetch fresh temporary TURN credentials before restarting ICE
        const refreshedServers = await fetchTurnCredentialsForRoom(activeRoom, true);
        if (typeof activePc.setConfiguration === 'function') {
          try {
            activePc.setConfiguration({
              iceServers: refreshedServers,
              iceCandidatePoolSize: 10,
            });
          } catch {}
        }
        try {
          activePc.restartIce();
        } catch {}
        await sendSdpOffer(activePc, targetSocketId, targetPlayerId, true);
        syncRemotePeersSnapshot();
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          clearPeerDisconnectTimer();
          peerRetryCountRef.current.set(targetSocketId, 0);
        } else if (pc.connectionState === 'disconnected') {
          clearPeerDisconnectTimer();
          const timerId = window.setTimeout(() => {
            disconnectTimersRef.current.delete(targetSocketId);
            if (
              pc.connectionState === 'disconnected' ||
              pc.connectionState === 'failed' ||
              pc.iceConnectionState === 'disconnected' ||
              pc.iceConnectionState === 'failed'
            ) {
              void attemptPeerRecovery();
            }
          }, DISCONNECTED_RECOVERY_DELAY_MS);
          disconnectTimersRef.current.set(targetSocketId, timerId);
        } else if (pc.connectionState === 'failed') {
          clearPeerDisconnectTimer();
          void attemptPeerRecovery();
        }
        syncRemotePeersSnapshot();
      };

      pc.oniceconnectionstatechange = () => {
        if (
          pc.iceConnectionState === 'connected' ||
          pc.iceConnectionState === 'completed'
        ) {
          clearPeerDisconnectTimer();
          peerRetryCountRef.current.set(targetSocketId, 0);
        } else if (pc.iceConnectionState === 'disconnected') {
          clearPeerDisconnectTimer();
          const timerId = window.setTimeout(() => {
            disconnectTimersRef.current.delete(targetSocketId);
            if (
              pc.iceConnectionState === 'disconnected' ||
              pc.iceConnectionState === 'failed'
            ) {
              void attemptPeerRecovery();
            }
          }, DISCONNECTED_RECOVERY_DELAY_MS);
          disconnectTimersRef.current.set(targetSocketId, timerId);
        } else if (pc.iceConnectionState === 'failed') {
          clearPeerDisconnectTimer();
          void attemptPeerRecovery();
        }
        syncRemotePeersSnapshot();
      };

      syncRemotePeersSnapshot();

      if (isInitiator) {
        await sendSdpOffer(pc, targetSocketId, targetPlayerId);
      }

      return pc;
    },
    [
      attachLocalTracksToPc,
      attachRemoteAudioStream,
      closeSinglePeer,
      fetchTurnCredentialsForRoom,
      playerId,
      sendSdpOffer,
      socket,
      syncRemotePeersSnapshot,
    ]
  );

  // Automatically fetch temporary TURN credentials and join the room's WebRTC signaling channel
  // for human room players (skipping spectators) so audio connects cleanly as soon as mic is active
  useEffect(() => {
    if (!socket || !roomCode || !playerId || isSpectator) return;
    inVoiceRef.current = true;
    void fetchTurnCredentialsForRoom(roomCode, false).finally(() => {
      if (roomCodeRef.current === roomCode && !isSpectatorRef.current) {
        socket.emit('voice_join', {
          roomCode,
          playerId,
        });
      }
    });
  }, [socket, roomCode, playerId, isSpectator, fetchTurnCredentialsForRoom]);

  // Keep refs updated cleanly and stabilize Socket.IO listeners
  const processPeerJoinedRef = useRef<
    (peer: { roomCode?: string; socketId: string; playerId: string; name: string }) => Promise<void>
  >(async () => {});
  const processVoiceSignalRef = useRef<
    (payload: {
      callerSocketId: string;
      fromPlayerId: string;
      fromName: string;
      roomCode?: string;
      signal: any;
    }) => Promise<void>
  >(async () => {});

  // Prune any peer connection whose player left the room + replay any pre-hydration buffered signals
  useEffect(() => {
    const validPlayerIds = new Set(
      players.filter((p) => !p.isBot && p.connected).map((p) => p.playerId)
    );
    for (const [sockId, meta] of peerMetaRef.current.entries()) {
      if (!validPlayerIds.has(meta.playerId)) {
        closeSinglePeer(sockId);
      }
    }

    if (players.length > 0 && bufferedPeerJoinsRef.current.length > 0) {
      const pendingJoins = [...bufferedPeerJoinsRef.current];
      const remainingJoins: typeof pendingJoins = [];
      for (const peer of pendingJoins) {
        const known = players.some(
          (p) => !p.isBot && (p.playerId === peer.playerId || p.socketId === peer.socketId)
        );
        if (known) {
          void processPeerJoinedRef.current(peer);
        } else {
          remainingJoins.push(peer);
        }
      }
      bufferedPeerJoinsRef.current = remainingJoins;
    }

    if (players.length > 0 && bufferedSignalsRef.current.length > 0) {
      const pendingSigs = [...bufferedSignalsRef.current];
      const remainingSigs: typeof pendingSigs = [];
      for (const sig of pendingSigs) {
        const known = players.some(
          (p) => !p.isBot && (p.playerId === sig.fromPlayerId || p.socketId === sig.callerSocketId)
        );
        if (known) {
          void processVoiceSignalRef.current(sig);
        } else {
          remainingSigs.push(sig);
        }
      }
      bufferedSignalsRef.current = remainingSigs;
    }
  }, [players, closeSinglePeer]);

  // Update handler refs smoothly without detaching Socket.IO listeners
  processPeerJoinedRef.current = async (peer) => {
    if (!peer || peer.playerId === playerId) return;
    if (peer.roomCode && roomCodeRef.current && peer.roomCode !== roomCodeRef.current) return;

    const isKnownPlayer = playersRef.current.some(
      (p) => !p.isBot && (p.playerId === peer.playerId || p.socketId === peer.socketId)
    );
    if (!isKnownPlayer) {
      if (bufferedPeerJoinsRef.current.length < 20) {
        bufferedPeerJoinsRef.current.push(peer);
      }
      return;
    }

    const pc = await createPeerConnection(peer.socketId, peer.playerId, peer.name, false);
    if (pc && hasMicStreamRef.current) {
      window.setTimeout(() => {
        const currentPc = peersRef.current.get(peer.socketId);
        if (
          currentPc &&
          currentPc.signalingState === 'stable' &&
          !currentPc.remoteDescription
        ) {
          void sendSdpOffer(currentPc, peer.socketId, peer.playerId);
        }
      }, 900);
    }
  };

  processVoiceSignalRef.current = async ({
    callerSocketId,
    fromPlayerId,
    fromName,
    roomCode: signalRoomCode,
    signal,
  }) => {
    if (signalRoomCode && roomCodeRef.current && signalRoomCode !== roomCodeRef.current) {
      return;
    }

    const isKnownPlayer = playersRef.current.some(
      (p) => !p.isBot && (p.playerId === fromPlayerId || p.socketId === callerSocketId)
    );
    if (!isKnownPlayer) {
      if (bufferedSignalsRef.current.length < 40) {
        bufferedSignalsRef.current.push({
          callerSocketId,
          fromPlayerId,
          fromName,
          roomCode: signalRoomCode,
          signal,
        });
      }
      return;
    }

    const pc = await createPeerConnection(
      callerSocketId,
      fromPlayerId,
      fromName || 'لاعب',
      false
    );
    if (!pc) return;

    try {
      if (signal.type === 'sdp' && signal.sdp) {
        const desc = new RTCSessionDescription(signal.sdp);
        const isMakingOffer = Boolean(makingOfferRef.current.get(callerSocketId));
        const offerCollision =
          desc.type === 'offer' && (isMakingOffer || pc.signalingState !== 'stable');

        const isPolite = String(playerId) > String(fromPlayerId);
        ignoreOfferRef.current.set(callerSocketId, !isPolite && offerCollision);
        if (ignoreOfferRef.current.get(callerSocketId)) {
          return;
        }

        if (offerCollision) {
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch {}
        }

        await pc.setRemoteDescription(desc);
        await flushPendingCandidates(callerSocketId, pc);

        if (desc.type === 'offer') {
          attachLocalTracksToPc(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (roomCodeRef.current && socket) {
            socket.emit('voice_signal', {
              roomCode: roomCodeRef.current,
              targetSocketId: callerSocketId,
              targetPlayerId: fromPlayerId,
              fromPlayerId: playerId,
              fromName: playerNameRef.current,
              signal: { type: 'sdp', sdp: pc.localDescription },
            });
          }
        }

        const audioReceiver = pc
          .getReceivers()
          .find((r) => r.track && r.track.kind === 'audio');
        if (audioReceiver?.track) {
          attachRemoteAudioStream(callerSocketId, new MediaStream([audioReceiver.track]));
        }
        syncRemotePeersSnapshot();
      } else if (signal.type === 'candidate' && signal.candidate) {
        try {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
          } else {
            const q = pendingCandidatesRef.current.get(callerSocketId) || [];
            q.push(signal.candidate);
            pendingCandidatesRef.current.set(callerSocketId, q);
          }
        } catch {}
      }
    } catch {}
  };

  // Stable Socket.IO signaling listeners (attached once per socket + playerId — zero churn on speaking state)
  useEffect(() => {
    if (!socket) return;

    const handleVoiceIceServers = ({
      roomCode: eventRoomCode,
      iceServers,
      expiresAt,
    }: {
      roomCode?: string;
      iceServers?: RTCIceServer[];
      expiresAt?: number;
    }) => {
      if (eventRoomCode && roomCodeRef.current && eventRoomCode !== roomCodeRef.current) {
        return;
      }
      if (Array.isArray(iceServers) && iceServers.length > 0) {
        if (typeof expiresAt === 'number') {
          iceExpiresAtRef.current = expiresAt;
        }
        applyIceServersToActivePeers(iceServers);
      }
    };

    const handleVoicePeers = async ({
      peers,
      iceServers,
      expiresAt,
    }: {
      peers: Array<{ socketId: string; playerId: string; name: string }>;
      iceServers?: RTCIceServer[];
      expiresAt?: number;
    }) => {
      if (Array.isArray(iceServers) && iceServers.length > 0) {
        if (typeof expiresAt === 'number') {
          iceExpiresAtRef.current = expiresAt;
        }
        applyIceServersToActivePeers(iceServers);
      }
      if (!peers || peers.length === 0) {
        syncRemotePeersSnapshot();
        return;
      }
      for (const peer of peers) {
        if (peer.playerId === playerId) continue;
        // The newly joining peer initiates the offer to existing peers in the room
        await createPeerConnection(peer.socketId, peer.playerId, peer.name, true);
      }
    };

    const handleVoicePeerJoined = async (peer: {
      roomCode?: string;
      socketId: string;
      playerId: string;
      name: string;
    }) => {
      await processPeerJoinedRef.current(peer);
    };

    const handleVoicePeerLeft = ({
      playerId: leftPlayerId,
      socketId: leftSocketId,
    }: {
      roomCode?: string;
      playerId?: string;
      socketId?: string;
    }) => {
      if (leftSocketId && peersRef.current.has(leftSocketId)) {
        closeSinglePeer(leftSocketId);
      }
      if (leftPlayerId) {
        for (const [sockId, meta] of peerMetaRef.current.entries()) {
          if (meta.playerId === leftPlayerId) {
            closeSinglePeer(sockId);
          }
        }
        setSpeakingPeers((prev) => {
          const next = { ...prev };
          delete next[leftPlayerId];
          return next;
        });
      }
    };

    const handleVoiceSignal = async (payload: {
      callerSocketId: string;
      fromPlayerId: string;
      fromName: string;
      roomCode?: string;
      signal: any;
    }) => {
      await processVoiceSignalRef.current(payload);
    };

    const handleSpeakingStatus = ({
      playerId: remoteId,
      isSpeaking,
      isMuted: remoteMuted,
    }: {
      playerId: string;
      isSpeaking: boolean;
      isMuted: boolean;
    }) => {
      setSpeakingPeers((prev) => {
        const next = {
          ...prev,
          [remoteId]: { isSpeaking, isMuted: remoteMuted },
        };
        speakingPeersRef.current = next;
        return next;
      });
      syncRemotePeersSnapshot();
    };

    const handleVoiceError = ({
      errorDarija,
      errorMSA,
    }: {
      errorDarija?: string;
      errorMSA?: string;
    }) => {
      if (isSpectatorRef.current) return;
      setErrorMessage(errorMSA || errorDarija || 'تعذر الانضمام إلى المحادثة الصوتية.');
      if (!hasMicStreamRef.current) {
        setStatus('error');
      }
    };

    const handleSocketReconnect = () => {
      if (roomCodeRef.current && !isSpectatorRef.current) {
        inVoiceRef.current = true;
        void fetchTurnCredentialsForRoom(roomCodeRef.current, true).finally(() => {
          if (roomCodeRef.current && !isSpectatorRef.current) {
            socket.emit('voice_join', {
              roomCode: roomCodeRef.current,
              playerId,
            });
          }
        });
      }
    };

    socket.on('voice_ice_servers', handleVoiceIceServers);
    socket.on('voice_peers', handleVoicePeers);
    socket.on('voice_peer_joined', handleVoicePeerJoined);
    socket.on('voice_peer_left', handleVoicePeerLeft);
    socket.on('voice_signal', handleVoiceSignal);
    socket.on('voice_speaking_status', handleSpeakingStatus);
    socket.on('voice_error', handleVoiceError);
    socket.on('connect', handleSocketReconnect);

    return () => {
      socket.off('voice_ice_servers', handleVoiceIceServers);
      socket.off('voice_peers', handleVoicePeers);
      socket.off('voice_peer_joined', handleVoicePeerJoined);
      socket.off('voice_peer_left', handleVoicePeerLeft);
      socket.off('voice_signal', handleVoiceSignal);
      socket.off('voice_speaking_status', handleSpeakingStatus);
      socket.off('voice_error', handleVoiceError);
      socket.off('connect', handleSocketReconnect);
    };
  }, [socket, playerId]);

  const joinVoice = useCallback(async () => {
    setErrorMessage(null);
    if (isSpectatorRef.current) {
      setStatus('error');
      setErrorMessage('وضع المشاهد لا يدعم استخدام الميكروفون. يمكنك فقط متابعة المباراة.');
      return;
    }
    if (!roomCodeRef.current || !socket) {
      setStatus('error');
      setErrorMessage('يرجى الانضمام إلى غرفة لعب أولاً قبل تشغيل الهضرة الصوتية.');
      return;
    }

    // Unlock any blocked incoming audio & AudioContext directly inside user gesture
    resumeRemoteAudio();
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }

    if (
      typeof window !== 'undefined' &&
      window.isSecureContext === false &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      setStatus('permission_denied');
      setErrorMessage(
        'الميكروفون يتطلب اتصالاً آمناً (HTTPS). يرجى فتح اللعبة عبر رابط HTTPS ثم الضغط على إعادة المحاولة.'
      );
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setStatus('error');
      setErrorMessage(
        'المتصفح الحالي لا يدعم الوصول إلى الميكروفون. يرجى فتح اللعبة عبر متصفح حديث (Chrome أو Safari).'
      );
      return;
    }

    setStatus('requesting_permission');

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
      } catch (constraintErr: any) {
        if (
          constraintErr?.name === 'OverconstrainedError' ||
          constraintErr?.name === 'ConstraintNotSatisfiedError'
        ) {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
        } else {
          throw constraintErr;
        }
      }

      localStreamRef.current = stream;
      hasMicStreamRef.current = true;
      inVoiceRef.current = true;
      setInVoiceSession(true);
      setIsMuted(false);
      isMutedRef.current = false;
      stream.getAudioTracks().forEach((t) => {
        t.enabled = true;
      });
      setStatus('waiting_for_peers');

      // Setup local voice activity meter
      try {
        const AudioContextClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (audioCtxRef.current) {
          audioCtxRef.current.close().catch(() => {});
        }
        const audioCtx = new AudioContextClass();
        audioCtxRef.current = audioCtx;
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        if (speakingIntervalRef.current) {
          window.clearInterval(speakingIntervalRef.current);
        }
        let lastSpeaking = false;
        speakingIntervalRef.current = window.setInterval(() => {
          if (!localStreamRef.current || isMutedRef.current) {
            if (lastSpeaking) {
              lastSpeaking = false;
              setIsLocalSpeaking(false);
              if (roomCodeRef.current) {
                socket.emit('voice_speaking_status', {
                  roomCode: roomCodeRef.current,
                  playerId,
                  isSpeaking: false,
                  isMuted: isMutedRef.current,
                });
              }
            }
            return;
          }
          analyser.getByteFrequencyData(dataArray);
          const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
          const nowSpeaking = avg > 16;
          if (nowSpeaking !== lastSpeaking) {
            lastSpeaking = nowSpeaking;
            setIsLocalSpeaking(nowSpeaking);
            if (roomCodeRef.current) {
              socket.emit('voice_speaking_status', {
                roomCode: roomCodeRef.current,
                playerId,
                isSpeaking: nowSpeaking,
                isMuted: isMutedRef.current,
              });
            }
          }
        }, 200);
      } catch {
        // AudioContext meter optional
      }

      // Attach local audio tracks to any already-existing peer connections and renegotiate
      for (const [sockId, pc] of peersRef.current.entries()) {
        const meta = peerMetaRef.current.get(sockId);
        attachLocalTracksToPc(pc);
        if (meta && pc.signalingState === 'stable') {
          await sendSdpOffer(pc, sockId, meta.playerId);
        }
      }

      // Also announce voice_join so any peers in the room connect immediately
      socket.emit('voice_join', {
        roomCode: roomCodeRef.current,
        playerId,
      });
      socket.emit('voice_speaking_status', {
        roomCode: roomCodeRef.current,
        playerId,
        isSpeaking: false,
        isMuted: false,
      });

      recomputeOverallStatus();
    } catch (err: any) {
      hasMicStreamRef.current = false;
      setInVoiceSession(false);
      setIsMuted(true);
      isMutedRef.current = true;
      setStatus('error');

      const errName = err?.name || '';
      if (
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        errName === 'SecurityError'
      ) {
        setStatus('permission_denied');
        setErrorMessage(
          'تم رفض إذن الميكروفون! اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح ثم اضغط إعادة المحاولة.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setStatus('error');
        setErrorMessage('لم يتم العثور على ميكروفون متصل بهذا الجهاز.');
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setStatus('error');
        setErrorMessage(
          'الميكروفون قيد الاستخدام من تطبيق آخر في جهازك. أغلقه ثم اضغط إعادة المحاولة.'
        );
      } else {
        setStatus('error');
        setErrorMessage(
          'تعذر تشغيل الميكروفون. تأكد من عدم استخدامه من تطبيق آخر وحاول مرة أخرى.'
        );
      }
    }
  }, [
    attachLocalTracksToPc,
    playerId,
    recomputeOverallStatus,
    resumeRemoteAudio,
    sendSdpOffer,
    socket,
  ]);

  const leaveVoice = useCallback(() => {
    cleanupAllVoiceResources(true);
    setErrorMessage(null);
  }, [cleanupAllVoiceResources]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current || !hasMicStreamRef.current) {
      void joinVoice();
      return;
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    const nextMuted = !isMutedRef.current;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
    if (nextMuted) setIsLocalSpeaking(false);

    if (socket && roomCodeRef.current) {
      socket.emit('voice_speaking_status', {
        roomCode: roomCodeRef.current,
        playerId,
        isSpeaking: false,
        isMuted: nextMuted,
      });
    }
  }, [joinVoice, playerId, socket]);

  const retryConnection = useCallback(() => {
    if (!hasMicStreamRef.current) {
      void joinVoice();
      return;
    }
    setErrorMessage(null);
    for (const sockId of Array.from(peersRef.current.keys())) {
      closeSinglePeer(sockId);
    }
    setStatus('waiting_for_peers');
    const currentRoom = roomCodeRef.current;
    if (socket && currentRoom) {
      void fetchTurnCredentialsForRoom(currentRoom, true).finally(() => {
        if (roomCodeRef.current === currentRoom) {
          socket.emit('voice_join', {
            roomCode: currentRoom,
            playerId,
          });
        }
      });
    }
  }, [closeSinglePeer, fetchTurnCredentialsForRoom, joinVoice, playerId, socket]);

  const connectedPeerCount = Object.values(remotePeers).filter(
    (p) =>
      (p.connectionState === 'connected' ||
        p.iceConnectionState === 'connected' ||
        p.iceConnectionState === 'completed') &&
      p.hasRemoteAudio
  ).length;

  const isWebRTCConnected = status === 'connected' && connectedPeerCount > 0;

  return {
    status,
    inVoiceSession,
    isWebRTCConnected,
    connectedPeerCount,
    isMuted,
    isSpeakerMuted,
    isLocalSpeaking,
    errorMessage,
    autoplayBlocked,
    remotePeers,
    speakingPeers,
    joinVoice,
    leaveVoice,
    toggleMute,
    toggleSpeakerMute,
    retryConnection,
    resumeRemoteAudio,
  };
}

interface VoiceChatBarProps {
  controller: RoomVoiceChatController;
  players: PlayerSlot[];
  playerId: string;
  compact?: boolean;
}

export const VoiceChatBar: React.FC<VoiceChatBarProps> = ({
  controller,
  players,
  playerId,
  compact = false,
}) => {
  const {
    status,
    inVoiceSession,
    isWebRTCConnected,
    connectedPeerCount,
    isMuted,
    isSpeakerMuted,
    isLocalSpeaking,
    errorMessage,
    autoplayBlocked,
    remotePeers,
    speakingPeers,
    joinVoice,
    leaveVoice,
    toggleMute,
    toggleSpeakerMute,
    retryConnection,
    resumeRemoteAudio,
  } = controller;

  const statusBadgeText = () => {
    if (status === 'requesting_permission') return 'جاري طلب إذن الميكروفون...';
    if (status === 'permission_denied') return 'إذن الميكروفون مرفوض — يرجى السماح';
    if (isWebRTCConnected) return `متصل بالصوت المباشر (${connectedPeerCount})`;
    if (status === 'connecting') return 'جاري ربط الاتصال الصوتي المباشر...';
    if (status === 'waiting_for_peers')
      return 'الميكروفون جاهز — بانتظار انضمام اللاعب الآخر للهضرة';
    if (status === 'error') return 'تعذر الاتصال الصوتي';
    return 'المحادثة الصوتية المباشرة';
  };

  if (compact) {
    return (
      <div className="flex items-center gap-1.5" dir="rtl">
        {/* 1. Local Microphone Control Button */}
        <button
          type="button"
          data-testid="voice-mic-toggle-button"
          onClick={() => {
            if (!inVoiceSession) {
              void joinVoice();
            } else {
              toggleMute();
            }
          }}
          disabled={status === 'requesting_permission'}
          className={`flex-1 h-10 px-3 rounded-2xl backdrop-blur-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-60 ${
            !inVoiceSession || isMuted
              ? 'glass-card hover:border-purple-400/50 text-slate-100'
              : isWebRTCConnected
              ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.3)]'
              : 'bg-purple-500/20 border-purple-400/60 text-purple-100 shadow-[0_0_16px_rgba(139,92,246,0.3)]'
          }`}
          title={!inVoiceSession ? 'تشغيل الميكروفون' : isMuted ? 'تشغيل الميكرو' : 'كتم الميكرو'}
        >
          {!inVoiceSession || isMuted ? (
            <MicOff className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          ) : (
            <Mic
              className={`w-3.5 h-3.5 shrink-0 ${
                isLocalSpeaking
                  ? 'text-emerald-300 animate-pulse'
                  : isWebRTCConnected
                  ? 'text-emerald-400'
                  : 'text-purple-300 animate-pulse'
              }`}
            />
          )}
          <span className="truncate">
            {status === 'requesting_permission'
              ? 'جاري التفعيل...'
              : !inVoiceSession
              ? 'تشغيل الميكرو'
              : isMuted
              ? 'الميكرو مكتوم'
              : isWebRTCConnected
              ? `متصل (${connectedPeerCount})`
              : 'الميكرو شغال'}
          </span>
        </button>

        {/* 2. Separate Speaker / Opponent Audio Mute Button */}
        <button
          type="button"
          data-testid="voice-speaker-mute-button"
          onClick={toggleSpeakerMute}
          className={`h-10 px-3 rounded-2xl backdrop-blur-xl border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all active:scale-95 shrink-0 ${
            isSpeakerMuted
              ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
              : 'glass-card hover:border-purple-400/50 text-slate-200'
          }`}
          title={isSpeakerMuted ? 'إلغاء كتم صوت الخصم' : 'كتم صوت الخصم عندي فقط'}
        >
          {isSpeakerMuted ? (
            <VolumeX className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          )}
          <span className="hidden sm:inline">
            {isSpeakerMuted ? 'صوت الخصم مكتوم' : 'صوت الخصم'}
          </span>
        </button>

        {inVoiceSession && (
          <button
            type="button"
            onClick={leaveVoice}
            className="h-10 w-10 rounded-2xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 flex items-center justify-center cursor-pointer active:scale-95 shrink-0"
            title="إيقاف الهضرة الصوتية"
          >
            <PhoneOff className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="w-full rounded-2xl glass-card p-3 flex flex-col gap-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
              isWebRTCConnected
                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                : inVoiceSession
                ? 'bg-purple-500/20 border-purple-400/60 text-purple-300'
                : 'bg-white/[0.05] border-white/15 text-purple-300'
            }`}
          >
            <Radio
              className={`w-4 h-4 ${
                isWebRTCConnected ? 'animate-pulse text-emerald-400' : ''
              }`}
            />
          </div>
          <div className="flex flex-col text-right">
            <span className="text-xs font-black text-white font-display">
              المحادثة الصوتية المباشرة
            </span>
            <span
              className={`text-[10px] font-bold ${
                isWebRTCConnected
                  ? 'text-emerald-400'
                  : status === 'error'
                  ? 'text-rose-400'
                  : 'text-slate-400'
              }`}
            >
              {statusBadgeText()}
            </span>
          </div>
        </div>

        {/* Independent Microphone & Opponent Speaker Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {!inVoiceSession ? (
            <button
              type="button"
              onClick={() => void joinVoice()}
              disabled={status === 'requesting_permission'}
              className="py-2 px-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:brightness-110 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-1.5 border border-purple-300/40 shadow-[0_4px_14px_rgba(139,92,246,0.4)] cursor-pointer active:scale-95 transition-transform"
            >
              <Mic className="w-4 h-4 stroke-[2.2]" />
              <span>
                {status === 'requesting_permission' ? 'جاري طلب الإذن...' : 'تشغيل الميكرو'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleMute}
              className={`py-1.5 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 border cursor-pointer transition-all ${
                isMuted
                  ? 'bg-purple-500/15 border-purple-400/50 text-purple-200'
                  : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
              }`}
              title={isMuted ? 'تشغيل الميكرو الخاص بك' : 'كتم الميكرو الخاص بك'}
            >
              {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isMuted ? 'تشغيل الميكرو' : 'كتم الميكرو'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleSpeakerMute}
            className={`py-1.5 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 border cursor-pointer transition-all ${
              isSpeakerMuted
                ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                : 'bg-white/[0.05] border-white/15 text-slate-200 hover:border-purple-400/50'
            }`}
            title={
              isSpeakerMuted
                ? 'إلغاء كتم صوت الخصم على جهازك'
                : 'كتم صوت الخصم على جهازك فقط'
            }
          >
            {isSpeakerMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            )}
            <span>{isSpeakerMuted ? 'سماعة الخصم: مكتوم' : 'سماعة الخصم: شغال'}</span>
          </button>

          {inVoiceSession && (
            <>
              <button
                type="button"
                onClick={retryConnection}
                className="p-1.5 rounded-xl bg-white/5 hover:bg-purple-500/20 border border-purple-400/40 text-purple-200 cursor-pointer transition-colors"
                title="إعادة ربط الاتصال الصوتي"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={leaveVoice}
                className="py-1.5 px-2.5 rounded-xl bg-rose-950/90 hover:bg-rose-900 border border-rose-500/70 text-rose-200 font-black text-xs flex items-center gap-1 cursor-pointer"
                title="إيقاف الميكروفون"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>إيقاف</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Autoplay unlock button if mobile Safari blocked remote audio */}
      {autoplayBlocked && (
        <button
          type="button"
          onClick={resumeRemoteAudio}
          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-violet-600 to-purple-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(139,92,246,0.4)] animate-pulse cursor-pointer"
        >
          <Volume2 className="w-4 h-4" />
          <span>اضغط هنا لتفعيل سماع صوت اللاعب الآخر 🔊</span>
        </button>
      )}

      {/* Clear Arabic Error Feedback (e.g., Permission Denied) */}
      {errorMessage && (
        <div
          role="alert"
          className="px-3 py-2 rounded-xl bg-rose-950/90 border border-rose-500/80 text-rose-200 text-xs font-bold flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={retryConnection}
            className="py-1 px-2.5 rounded-lg bg-rose-500/30 border border-rose-400 text-rose-100 text-[11px] font-black shrink-0 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Active Voice Participants Status Pills */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
        {/* Local Player */}
        <div
          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1.5 border ${
            !inVoiceSession || isMuted
              ? 'bg-[#060A1B]/80 border-white/10 text-slate-400'
              : isLocalSpeaking
              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
              : 'bg-purple-500/15 border-purple-400/40 text-purple-200'
          }`}
        >
          {!inVoiceSession || isMuted ? (
            <MicOff className="w-3 h-3 text-rose-400" />
          ) : (
            <Mic
              className={`w-3 h-3 ${
                isLocalSpeaking ? 'text-emerald-400 animate-bounce' : 'text-purple-300'
              }`}
            />
          )}
          <span>
            ميكروفونك ({!inVoiceSession || isMuted ? 'مكتوم' : isLocalSpeaking ? 'تتحدث...' : 'شغال'})
          </span>
        </div>

        {/* Room Human Peers */}
        {players
          .filter((p) => !p.isBot && p.playerId !== playerId)
          .map((p) => {
            const peerEntry = Object.values(remotePeers).find((rp) => rp.playerId === p.playerId);
            const sp = speakingPeers[p.playerId];
            const peerConnected =
              peerEntry &&
              (peerEntry.connectionState === 'connected' ||
                peerEntry.iceConnectionState === 'connected' ||
                peerEntry.iceConnectionState === 'completed') &&
              peerEntry.hasRemoteAudio;
            const peerConnecting =
              peerEntry && !peerConnected && peerEntry.connectionState !== 'failed';

            return (
              <div
                key={p.playerId}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1.5 border ${
                  peerConnected
                    ? sp?.isSpeaking && !isSpeakerMuted
                      ? 'bg-emerald-950/90 border-emerald-400 text-emerald-200 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                      : 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                    : peerConnecting
                    ? 'bg-sky-950/70 border-sky-400/50 text-sky-200'
                    : 'bg-slate-900/70 border-slate-700/60 text-slate-400'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    peerConnected
                      ? 'bg-emerald-400'
                      : peerConnecting
                      ? 'bg-sky-400 animate-ping'
                      : 'bg-slate-600'
                  }`}
                />
                <span>{p.name}:</span>
                <span>
                  {isSpeakerMuted
                    ? 'كتمت صوته عندك 🔇'
                    : peerConnected
                    ? sp?.isMuted
                      ? 'ميكروفونه مكتوم'
                      : sp?.isSpeaking
                      ? 'يتحدث 🔊'
                      : 'متصل بالصوت ✓'
                    : peerConnecting
                    ? 'جاري ربط الصوت...'
                    : 'بانتظار تشغيل الميكرو'}
                </span>
              </div>
            );
          })}
      </div>
    </div>
  );
};
