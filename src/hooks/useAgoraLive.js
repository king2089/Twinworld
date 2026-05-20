import { useEffect, useRef, useState } from 'react';
import { Platform, PermissionsAndroid } from 'react-native';
import { AGORA_CONFIG, fetchAgoraToken, auditAgoraConnection } from '../services/agoraService';

let createAgoraRtcEngine, RtcSurfaceView, VideoRenderMode, ChannelProfileType, ClientRoleType;

try {
  const Agora = require('react-native-agora');
  // react-native-agora v4.x: factory is a named export, not Agora.default
  createAgoraRtcEngine = Agora.createAgoraRtcEngine
    || Agora.default?.createAgoraRtcEngine
    || Agora.default
    || null;
  RtcSurfaceView = Agora.RtcSurfaceView;
  VideoRenderMode = Agora.VideoRenderMode;
  ChannelProfileType = Agora.ChannelProfileType;
  ClientRoleType = Agora.ClientRoleType;
  if (!createAgoraRtcEngine) {
    console.warn('[AgoraLive] createAgoraRtcEngine factory not found — entering simulation mode.');
  }
} catch (e) {
  console.log('--- Agora SDK Not Linked (Simulation Mode Active) ---');
}

export const useAgoraLive = (channelName, userId) => {
  const engine = useRef(null);
  const isReleased = useRef(false);
  const [isJoined, setIsJoined] = useState(false);
  const [remoteUsers, setRemoteUsers] = useState([]);
  const [isSimulation, setIsSimulation] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isSpeakerPhone, setIsSpeakerPhone] = useState(true);
  const [networkQuality, setNetworkQuality] = useState(0); // 0 = Unknown, 1 = Excellent, etc.
  const [rtcStats, setRtcStats] = useState({});
  const [heartbeatActive, setHeartbeatActive] = useState(false);
  const heartbeatTimer = useRef(null);

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        PermissionsAndroid.PERMISSIONS.CAMERA,
      ]);
    }
    // Note: iOS permissions are typically handled via Info.plist and triggered by SDK usage
    // For production, consider using 'react-native-permissions' for a unified flow.
  };

  const initWithSession = async (sessionData) => {
    const { role: sessionRole, rtcToken } = sessionData || {};
    const roleInt = sessionRole === 'audience' ? 2 : 1;
    await init(roleInt, rtcToken);
  };

  const init = async (role = 1, overrideToken = null) => { // 1 = Broadcaster, 2 = Audience
    if (!createAgoraRtcEngine || typeof createAgoraRtcEngine !== 'function') {
      console.warn('[AgoraLive] No valid engine factory — activating simulation mode.');
      setIsSimulation(true);
      setIsJoined(true);
      return;
    }

    // Reset released guard for fresh init (guarded — ref may be frozen in strict mode)
    try { isReleased.current = false; } catch (_) {}

    try {
      await requestPermissions();
      try {
        engine.current = createAgoraRtcEngine();
      } catch (e) {
        console.warn('[AgoraLive] Engine Ref Mutation Guarded');
      }
      
      engine.current.initialize({
        appId: AGORA_CONFIG.APP_ID,
        channelProfile: ChannelProfileType?.ChannelProfileLiveBroadcasting || 1,
      });

      engine.current.registerEventHandler({
        onJoinChannelSuccess: (connection, elapsed) => {
          console.log('--- Successfully Synchronized with Neural Channel ---', connection.channelId);
          setIsJoined(true);
          // Feature: Automated Manifestation Confirmation
          if (engine.current) engine.current.muteLocalVideoStream(false);
        },
        onUserJoined: (connection, remoteUid) => {
          console.log(`--- Remote Manifestation Detected: UID ${remoteUid} ---`);
          setRemoteUsers(prev => [...new Set([...prev, remoteUid])]);
        },
        onUserOffline: (connection, remoteUid) => {
          console.log(`--- Remote Node De-manifested: UID ${remoteUid} ---`);
          setRemoteUsers(prev => prev.filter(id => id !== remoteUid));
        },
        onError: (err) => {
          auditAgoraConnection(err);
        },
        onNetworkQuality: (connection, remoteUid, txQuality, rxQuality) => {
          // Logic: If remoteUid is 0, it's the local user
          if (remoteUid === 0) setNetworkQuality(txQuality);
        },
        onRtcStats: (connection, stats) => {
          setRtcStats(stats);
        }
      });

      // Convert string UUID to numeric UID for Agora compatibility (uint32)
      let numericUid = 0;
      if (userId) {
        if (typeof userId === 'number') {
          numericUid = userId;
        } else {
          // Simple hash of UUID string to numeric UID
          numericUid = Math.abs(userId.split('').reduce((a, b) => {
            a = ((a << 5) - a) + b.charCodeAt(0);
            return a & a;
          }, 0)) % 4294967295;
        }
      }

      engine.current.enableVideo();
      engine.current.startPreview();
      
      // Feature: Sentient Video Calibration
      engine.current.setVideoEncoderConfiguration({
        dimensions: { width: 640, height: 360 },
        frameRate: 15,
        bitrate: 0,
        orientationMode: 0, // ADAPTIVE
      });

      // Explicit local setup for parity
      engine.current.setupLocalVideo({
        uid: numericUid,
        renderMode: 1, // HIDDEN
        mirrorMode: 1, // ENABLED
      });
      
      // Set Client Role
      engine.current.setClientRole(role);

      console.log(`--- Local Node Mapping: ${userId} -> ${numericUid} ---`);
      console.log(`--- Joining Neural Channel: ${channelName} ---`);
      const token = overrideToken || await fetchAgoraToken(channelName, numericUid);
      engine.current.joinChannel(token || '', channelName, numericUid, {
        clientRoleType: role,
        autoSubscribeAudio: true,
        autoSubscribeVideo: true,
        publishCameraTrack: role === 1,
        publishMicrophoneTrack: role === 1,
      });
      
      // Feature: Spatial Audio Foundation
      try {
        engine.current.enableSpatialAudio(true);
      } catch (e) {
        console.warn('--- Spatial Audio Hardware Conflict ---');
      }
      
      // Initial State Manifestation
      if (isVideoOff) engine.current.muteLocalVideoStream(true);
      engine.current.setEnableSpeakerphone(isSpeakerPhone);
      
      // Feature: Studio Grade Resonance
      engine.current.setAudioProfile(4, 3); // MUSIC_HIGH_QUALITY_STEREO, DEFAULT_SCENARIO
      
    } catch (e) {
      console.error('--- Agora Initialization Failed ---', e);
      setIsSimulation(true);
      setIsJoined(true);
    }
  };

  const setSpatialPosition = (uid, azimuth, elevation, distance) => {
    if (engine.current) {
      // Logic: Position the user in 3D space (-180 to 180 azimuth)
      engine.current.updateRemoteSpatialAudioPosition(uid, {
        azimuth,
        elevation,
        distance,
        orientation: [0, 0, 0]
      });
    }
  };

  const toggleVirtualBackground = (enabled, color = '#000000') => {
    if (engine.current) {
      engine.current.enableVirtualBackground(enabled, {
        background_source_type: 1, // Color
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

  // Feature: Neural Handshake Heartbeat
  useEffect(() => {
    if (isJoined && remoteUsers.length === 0) {
      setHeartbeatActive(true);
      heartbeatTimer.current = setTimeout(() => {
        if (remoteUsers.length === 0) {
          console.warn('[NeuralLink] Heartbeat Timeout: No remote manifestation detected.');
          setHeartbeatActive(false);
        }
      }, 45000); // 45s Dimensional Grace Period
    } else {
      setHeartbeatActive(false);
      if (heartbeatTimer.current) clearTimeout(heartbeatTimer.current);
    }
    return () => {
      if (heartbeatTimer.current) clearTimeout(heartbeatTimer.current);
    };
  }, [isJoined, remoteUsers.length]);

  const toggleVideo = (hidden) => {
    const newState = hidden !== undefined ? hidden : !isVideoOff;
    if (engine.current) {
      engine.current.muteLocalVideoStream(newState);
    }
    setIsVideoOff(newState);
  };

  const switchCamera = () => {
    if (engine.current) {
      engine.current.switchCamera();
    }
  };

  const toggleSpeaker = (speakerOn) => {
    const newState = speakerOn !== undefined ? speakerOn : !isSpeakerPhone;
    if (engine.current) {
      engine.current.setEnableSpeakerphone(newState);
    }
    setIsSpeakerPhone(newState);
  };

  const leave = () => {
    if (isReleased.current) return; // Guard against double-release
    const currentEngine = engine.current;
    if (currentEngine) {
      try {
        currentEngine.leaveChannel();
        currentEngine.release();
      } catch (e) {
        console.warn('[AgoraLive] Engine release error (safe to ignore):', e?.message);
      }
      try {
        engine.current = null;
      } catch (e) {
        console.warn('[AgoraLive] Engine Ref Cleanup Guarded');
      }
    }
    try {
      isReleased.current = true;
    } catch (e) {
      console.warn('[AgoraLive] isReleased Ref Mutation Guarded');
    }
    setIsJoined(false);
  };

  useEffect(() => {
    // Reset released guard when hook re-mounts
    try {
      isReleased.current = false;
    } catch (e) {
      console.warn('[AgoraLive] isReleased Ref Re-mount Guarded');
    }
    return () => {
      if (!isReleased.current) leave();
    };
  }, []);

  return {
    engine: engine.current,
    isJoined,
    remoteUsers,
    isSimulation,
    isMuted,
    isVideoOff,
    isSpeakerPhone,
    networkQuality,
    rtcStats,
    heartbeatActive,
    initWithSession,
    init,
    leave,
    toggleAudio,
    toggleVideo,
    switchCamera,
    toggleSpeaker,
    toggleBeauty,
    toggleVirtualBackground,
    RtcSurfaceView,
  };
};
