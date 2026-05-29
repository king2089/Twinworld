import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, PermissionsAndroid } from 'react-native';
import { AGORA_CONFIG, fetchAgoraToken, auditAgoraConnection } from '../services/agoraService';
import { hashUserIdToAgoraUid } from '../utils/agoraUid';
import { normalizeAgoraChannelName, agoraChannelNameError } from '../utils/agoraChannel';

let createAgoraRtcEngine;
let RtcSurfaceView;
let ChannelProfileType;
let ClientRoleType;
let VideoSourceType;
let AudioSessionOperationRestriction;

try {
  const Agora = require('react-native-agora');
  createAgoraRtcEngine = Agora.createAgoraRtcEngine
    || Agora.default?.createAgoraRtcEngine
    || Agora.default
    || null;
  RtcSurfaceView = Agora.RtcSurfaceView;
  ChannelProfileType = Agora.ChannelProfileType;
  ClientRoleType = Agora.ClientRoleType;
  VideoSourceType = Agora.VideoSourceType;
  AudioSessionOperationRestriction = Agora.AudioSessionOperationRestriction;
  if (!createAgoraRtcEngine) {
    console.warn('[AgoraLive] createAgoraRtcEngine not found — simulation mode.');
  }
} catch (e) {
  console.log('[AgoraLive] SDK not linked — simulation mode.');
}

const PROFILE_COMMUNICATION = ChannelProfileType?.ChannelProfileCommunication ?? 0;
const PROFILE_LIVE = ChannelProfileType?.ChannelProfileLiveBroadcasting ?? 1;
const ROLE_BROADCASTER = ClientRoleType?.ClientRoleBroadcaster ?? 1;
const ROLE_AUDIENCE = ClientRoleType?.ClientRoleAudience ?? 2;
const REMOTE_SOURCE = VideoSourceType?.VideoSourceRemote ?? 9;
const LOCAL_SOURCE = VideoSourceType?.VideoSourceCamera ?? 0;

/** Agora RN 4.x returns one global engine — never release() between calls. */
function getRtcEngine() {
  if (!createAgoraRtcEngine || typeof createAgoraRtcEngine !== 'function') {
    return null;
  }
  try {
    const eng = createAgoraRtcEngine();
    if (!eng || typeof eng.joinChannel !== 'function') return null;
    return eng;
  } catch (e) {
    console.warn('[AgoraLive] getRtcEngine:', e?.message);
    return null;
  }
}

export const useAgoraLive = (channelName, userId, options = {}) => {
  const { isPeerCall = false, audioOnly = false } = options;
  const optionsRef = useRef({ isPeerCall, audioOnly });
  optionsRef.current = { isPeerCall, audioOnly };

  const engine = useRef(null);
  const isReleased = useRef(false);
  const engineInitialized = useRef(false);
  const initSeqRef = useRef(0);
  const localUidRef = useRef(0);
  const safeChannelName = normalizeAgoraChannelName(channelName);
  const channelRef = useRef(safeChannelName);
  const tokenRoleRef = useRef('publisher');

  useEffect(() => {
    channelRef.current = safeChannelName;
  }, [safeChannelName]);

  const [isJoined, setIsJoined] = useState(false);
  const [localUid, setLocalUid] = useState(0);
  const [remoteUsers, setRemoteUsers] = useState([]);
  const [isSimulation, setIsSimulation] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(audioOnly);
  const [isSpeakerPhone, setIsSpeakerPhone] = useState(true);
  const [networkQuality, setNetworkQuality] = useState(0);
  const [rtcStats, setRtcStats] = useState({});
  const [connectionState, setConnectionState] = useState('idle');
  const [joinError, setJoinError] = useState(null);
  const [heartbeatActive, setHeartbeatActive] = useState(false);
  const heartbeatTimer = useRef(null);

  const ensureLocalAudio = useCallback(() => {
    const eng = engine.current;
    if (!eng) return;
    try {
      eng.muteLocalAudioStream(false);
      eng.setEnableSpeakerphone(true);
      eng.setDefaultAudioRouteToSpeakerphone?.(true);
      eng.adjustPlaybackSignalVolume?.(100);
      eng.adjustRecordingSignalVolume?.(100);
    } catch (e) {
      console.warn('[AgoraLive] Local audio route:', e?.message);
    }
  }, []);

  const renewRtcToken = useCallback(async () => {
    const ch = channelRef.current;
    const uid = localUidRef.current;
    const eng = engine.current;
    if (!ch || !uid || !eng) return;
    try {
      const newToken = await fetchAgoraToken(ch, uid, tokenRoleRef.current);
      if (newToken) {
        eng.renewToken(newToken);
        console.log('[AgoraLive] RTC token renewed');
      }
    } catch (e) {
      console.warn('[AgoraLive] Token renew failed:', e?.message);
    }
  }, []);

  const ensureRemoteAudio = useCallback((remoteUid) => {
    const eng = engine.current;
    if (!eng || remoteUid == null) return;
    try {
      eng.muteRemoteAudioStream(remoteUid, false);
      eng.muteRemoteVideoStream(remoteUid, false);
    } catch (e) {
      console.warn('[AgoraLive] Remote audio unmute:', e?.message);
    }
  }, []);

  const bindRemoteVideo = useCallback((remoteUid) => {
    const eng = engine.current;
    if (!eng || !remoteUid || optionsRef.current.audioOnly) return;
    try {
      eng.setupRemoteVideo({
        uid: remoteUid,
        sourceType: REMOTE_SOURCE,
        renderMode: 1,
      });
    } catch (e) {
      console.warn('[AgoraLive] setupRemoteVideo:', e?.message);
    }
  }, []);

  const publishTracks = useCallback((overrides = {}) => {
    const eng = engine.current;
    const { isPeerCall: peer, audioOnly: audio } = optionsRef.current;
    if (!eng || !peer) return;
    const publishCamera =
      overrides.publishCamera !== undefined ? overrides.publishCamera : !audio;
    try {
      eng.updateChannelMediaOptions({
        publishMicrophoneTrack: true,
        publishCameraTrack: publishCamera,
        autoSubscribeAudio: true,
        autoSubscribeVideo: true,
      });
    } catch (e) {
      console.warn('[AgoraLive] updateChannelMediaOptions:', e?.message);
    }
  }, []);

  const enableLocalVideo = useCallback(() => {
    const eng = engine.current;
    if (!eng) return false;
    try {
      optionsRef.current.audioOnly = false;
      eng.enableVideo();
      eng.startPreview();
      const uid = localUidRef.current;
      if (uid) {
        eng.setupLocalVideo({
          uid,
          sourceType: LOCAL_SOURCE,
          renderMode: 1,
          mirrorMode: 1,
        });
      }
      eng.muteLocalVideoStream(false);
      setIsVideoOff(false);
      publishTracks({ publishCamera: true });
      return true;
    } catch (e) {
      console.warn('[AgoraLive] enableLocalVideo:', e?.message);
      return false;
    }
  }, [publishTracks]);

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        PermissionsAndroid.PERMISSIONS.CAMERA,
      ]);
      const mic = granted[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
      if (mic !== PermissionsAndroid.RESULTS.GRANTED) {
        console.warn('[AgoraLive] Microphone permission denied');
      }
    }
  };

  const initWithSession = async (sessionData) => {
    const { role: sessionRole, rtcToken } = sessionData || {};
    const roleInt = sessionRole === 'audience' ? ROLE_AUDIENCE : ROLE_BROADCASTER;
    await init(roleInt, rtcToken);
  };

  const enterSimulationMode = (reason) => {
    if (__DEV__ && reason) console.warn('[AgoraLive] Simulation mode:', reason);
    setIsSimulation(true);
    setIsJoined(true);
    setConnectionState('simulation');
    setJoinError(null);
    if (optionsRef.current.isPeerCall) {
      setTimeout(() => {
        setRemoteUsers((prev) => (prev.length ? prev : [888888]));
      }, 1200);
    }
  };

  const init = async (role = ROLE_BROADCASTER, overrideToken = null) => {
    const { isPeerCall: peer, audioOnly: audio } = optionsRef.current;
    const seq = ++initSeqRef.current;

    if (!safeChannelName) {
      setJoinError('Missing or invalid channel name');
      return;
    }

    const rtcEngine = getRtcEngine();
    if (!rtcEngine) {
      enterSimulationMode('native module unavailable');
      return;
    }

    try { isReleased.current = false; } catch (_) {}
    setJoinError(null);
    setConnectionState('initializing');

    try {
      await requestPermissions();
      if (seq !== initSeqRef.current) return;

      engine.current = rtcEngine;

      // Leave previous channel only — release() kills the v4 singleton
      try {
        rtcEngine.leaveChannel();
      } catch (_) {}

      if (seq !== initSeqRef.current) return;

      const numericUid = hashUserIdToAgoraUid(userId);
      localUidRef.current = numericUid;
      setLocalUid(numericUid);

      const channelProfile = peer ? PROFILE_COMMUNICATION : PROFILE_LIVE;

      if (!engineInitialized.current) {
        const initCode = rtcEngine.initialize({
          appId: AGORA_CONFIG.APP_ID,
          channelProfile,
        });
        if (initCode !== 0) {
          throw new Error(`Agora initialize failed (${initCode})`);
        }
        engineInitialized.current = true;
      } else {
        try {
          rtcEngine.setChannelProfile?.(channelProfile);
        } catch (_) {}
      }

      if (seq !== initSeqRef.current) return;

      if (Platform.OS === 'ios' && AudioSessionOperationRestriction) {
        try {
          rtcEngine.setAudioSessionOperationRestriction(
            AudioSessionOperationRestriction.AudioSessionOperationRestrictionNone ?? 0
          );
        } catch (_) {}
      }

      rtcEngine.registerEventHandler({
        onJoinChannelSuccess: (connection) => {
          console.log('[AgoraLive] Joined channel:', connection?.channelId || channelName);
          setIsJoined(true);
          setConnectionState('joined');
          ensureLocalAudio();
          publishTracks();
          if (!audio && rtcEngine) {
            rtcEngine.muteLocalVideoStream(false);
          }
        },
        onUserJoined: (_connection, remoteUid) => {
          console.log('[AgoraLive] Remote user joined:', remoteUid);
          setRemoteUsers((prev) => [...new Set([...prev, remoteUid])]);
          ensureRemoteAudio(remoteUid);
          bindRemoteVideo(remoteUid);
        },
        onUserOffline: (_connection, remoteUid) => {
          setRemoteUsers((prev) => prev.filter((id) => id !== remoteUid));
        },
        onError: (err) => {
          console.error('[AgoraLive] Engine error:', err);
          auditAgoraConnection(err);
          if (err === 110 || err === 111) {
            renewRtcToken();
          }
          setJoinError(String(err));
        },
        onTokenPrivilegeWillExpire: () => {
          console.log('[AgoraLive] Token expiring — renewing');
          renewRtcToken();
        },
        onRequestToken: () => {
          renewRtcToken();
        },
        onConnectionStateChanged: (_connection, state, reason) => {
          console.log('[AgoraLive] Connection state:', state, 'reason:', reason);
          setConnectionState(`state_${state}`);
        },
        onNetworkQuality: (_connection, remoteUid, txQuality) => {
          if (remoteUid === 0) setNetworkQuality(txQuality);
        },
        onRtcStats: (_connection, stats) => setRtcStats(stats),
      });

      rtcEngine.enableAudio();

      const publishMic = peer || role === ROLE_BROADCASTER;
      const publishCamera = (peer || role === ROLE_BROADCASTER) && !audio;

      if (!audio) {
        rtcEngine.enableVideo();
        rtcEngine.startPreview();
        rtcEngine.setVideoEncoderConfiguration({
          dimensions: { width: 640, height: 360 },
          frameRate: 15,
          bitrate: 0,
          orientationMode: 0,
        });
        rtcEngine.setupLocalVideo({
          uid: numericUid,
          sourceType: LOCAL_SOURCE,
          renderMode: 1,
          mirrorMode: 1,
        });
      } else {
        setIsVideoOff(true);
        try {
          rtcEngine.enableVideo();
          rtcEngine.muteLocalVideoStream(true);
        } catch (_) {}
      }

      if (!peer) {
        rtcEngine.setClientRole(role);
      }

      const tokenRole = !peer && role === ROLE_AUDIENCE ? 'audience' : 'publisher';
      tokenRoleRef.current = tokenRole;
      if (__DEV__) {
        console.log(`[AgoraLive] Join ${safeChannelName} uid=${numericUid} peer=${peer} audio=${audio}`);
      }

      const token = overrideToken || await fetchAgoraToken(safeChannelName, numericUid, tokenRole);

      if (seq !== initSeqRef.current) return;

      const eng = engine.current;
      if (!eng || typeof eng.joinChannel !== 'function') {
        throw new Error('RTC engine unavailable after token fetch');
      }

      const joinResult = eng.joinChannel(token || '', safeChannelName, numericUid, {
        clientRoleType: peer ? ROLE_BROADCASTER : role,
        autoSubscribeAudio: true,
        autoSubscribeVideo: true,
        publishCameraTrack: publishCamera,
        publishMicrophoneTrack: publishMic,
      });

      if (joinResult !== 0) {
        const msg = agoraChannelNameError(joinResult);
        console.warn('[AgoraLive] joinChannel returned:', joinResult, msg);
        setJoinError(msg);
      }

      eng.setEnableSpeakerphone(true);
      eng.setDefaultAudioRouteToSpeakerphone?.(true);
      eng.setAudioProfile(peer ? 1 : 4, peer ? 0 : 3);

      ensureLocalAudio();
      setConnectionState('joining');
    } catch (e) {
      if (seq !== initSeqRef.current) return;
      console.error('[AgoraLive] Init failed:', e);
      setJoinError(e?.message || 'init failed');
      enterSimulationMode(e?.message);
    }
  };

  const setSpatialPosition = (uid, azimuth, elevation, distance) => {
    if (!optionsRef.current.isPeerCall && engine.current) {
      try {
        engine.current.updateRemoteSpatialAudioPosition(uid, {
          azimuth,
          elevation,
          distance,
          orientation: [0, 0, 0],
        });
      } catch (_) {}
    }
  };

  const toggleVirtualBackground = (enabled, color = '#000000') => {
    if (engine.current) {
      engine.current.enableVirtualBackground(enabled, {
        background_source_type: 1,
        color: parseInt(color.replace('#', ''), 16),
      }, {});
    }
  };

  const toggleBeauty = (enabled) => {
    if (engine.current) {
      engine.current.setBeautyEffectOptions(enabled, {
        lighteningContrastLevel: 1,
        lighteningLevel: 0.7,
        smoothnessLevel: 0.5,
        rednessLevel: 0.1,
      });
    }
  };

  const toggleAudio = (muted) => {
    const newState = muted !== undefined ? muted : !isMuted;
    if (engine.current) {
      engine.current.muteLocalAudioStream(newState);
    }
    setIsMuted(newState);
  };

  useEffect(() => {
    if (isJoined && remoteUsers.length === 0) {
      setHeartbeatActive(true);
      heartbeatTimer.current = setTimeout(() => setHeartbeatActive(false), 45000);
    } else {
      setHeartbeatActive(false);
      if (heartbeatTimer.current) clearTimeout(heartbeatTimer.current);
    }
    return () => {
      if (heartbeatTimer.current) clearTimeout(heartbeatTimer.current);
    };
  }, [isJoined, remoteUsers.length]);

  const toggleVideo = (hidden) => {
    const turningOff = hidden !== undefined ? hidden : !isVideoOff;
    const eng = engine.current;

    if (turningOff) {
      if (eng) {
        try {
          eng.muteLocalVideoStream(true);
        } catch (_) {}
      }
      setIsVideoOff(true);
      if (optionsRef.current.isPeerCall) {
        publishTracks({ publishCamera: false });
      }
      return;
    }

    if (!eng) {
      setIsVideoOff(false);
      return;
    }

    if (optionsRef.current.audioOnly || isVideoOff) {
      enableLocalVideo();
      return;
    }

    try {
      eng.muteLocalVideoStream(false);
      if (optionsRef.current.isPeerCall) {
        publishTracks({ publishCamera: true });
      }
    } catch (_) {}
    setIsVideoOff(false);
  };

  const switchCamera = () => {
    const eng = engine.current;
    if (!eng || isVideoOff || optionsRef.current.audioOnly) return false;
    try {
      eng.switchCamera();
      return true;
    } catch (e) {
      console.warn('[AgoraLive] switchCamera:', e?.message);
      return false;
    }
  };

  const toggleSpeaker = (speakerOn) => {
    const newState = speakerOn !== undefined ? speakerOn : !isSpeakerPhone;
    const eng = engine.current;
    if (eng) {
      try {
        eng.setEnableSpeakerphone(newState);
        eng.setDefaultAudioRouteToSpeakerphone?.(newState);
        if (!newState) {
          eng.setDefaultAudioRouteToSpeakerphone?.(false);
        }
      } catch (e) {
        console.warn('[AgoraLive] toggleSpeaker:', e?.message);
      }
    }
    setIsSpeakerPhone(newState);
  };

  const leave = (final = false) => {
    initSeqRef.current += 1;
    const currentEngine = engine.current || getRtcEngine();
    if (currentEngine) {
      try {
        currentEngine.leaveChannel();
      } catch (e) {
        console.warn('[AgoraLive] leaveChannel:', e?.message);
      }
      if (final) {
        try {
          currentEngine.release();
        } catch (e) {
          console.warn('[AgoraLive] release:', e?.message);
        }
        engineInitialized.current = false;
        engine.current = null;
      }
    }
    try { isReleased.current = true; } catch (_) {}
    setIsJoined(false);
    setRemoteUsers([]);
    setConnectionState('idle');
  };

  useEffect(() => {
    try { isReleased.current = false; } catch (_) {}
    return () => {
      leave(true);
    };
  }, []);

  return {
    engine: engine.current,
    isJoined,
    localUid,
    remoteUsers,
    isSimulation,
    isMuted,
    isVideoOff,
    isSpeakerPhone,
    networkQuality,
    rtcStats,
    connectionState,
    joinError,
    heartbeatActive,
    initWithSession,
    init,
    leave,
    toggleAudio,
    toggleVideo,
    enableLocalVideo,
    switchCamera,
    toggleSpeaker,
    toggleBeauty,
    toggleVirtualBackground,
    RtcSurfaceView,
    VideoSourceType,
  };
};
