import { useEffect, useRef, useState } from 'react';
import { Platform, PermissionsAndroid } from 'react-native';
import { AGORA_CONFIG, fetchAgoraToken, auditAgoraConnection } from '../services/agoraService';

let createAgoraRtcEngine, RtcSurfaceView, VideoRenderMode, ChannelProfileType, ClientRoleType;

try {
  const Agora = require('react-native-agora');
  createAgoraRtcEngine = Agora.default;
  RtcSurfaceView = Agora.RtcSurfaceView;
  VideoRenderMode = Agora.VideoRenderMode;
  ChannelProfileType = Agora.ChannelProfileType;
  ClientRoleType = Agora.ClientRoleType;
} catch (e) {
  console.log('--- Agora SDK Not Linked (Simulation Mode Active) ---');
}

export const useAgoraLive = (channelName, userId) => {
  const engine = useRef(null);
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

  const init = async (role = 1) => { // 1 = Broadcaster, 2 = Audience
    if (!createAgoraRtcEngine) {
      setIsSimulation(true);
      setIsJoined(true);
      return;
    }

    try {
      await requestPermissions();
      engine.current = createAgoraRtcEngine();
      
      engine.current.initialize({
        appId: AGORA_CONFIG.APP_ID,
        channelProfile: ChannelProfileType?.ChannelProfileLiveBroadcasting || 1,
      });

      engine.current.registerEventHandler({
        onJoinChannelSuccess: (connection, elapsed) => {
          console.log('--- Successfully Synchronized with Neural Channel ---', connection.channelId);
          setIsJoined(true);
        },
        onUserJoined: (connection, remoteUid) => {
          setRemoteUsers(prev => [...new Set([...prev, remoteUid])]);
        },
        onUserOffline: (connection, remoteUid) => {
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

      engine.current.enableVideo();
      engine.current.startPreview();
      
      // Set Client Role
      engine.current.setClientRole(role);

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

      console.log(`--- Joining Neural Channel: ${channelName} with UID: ${numericUid} ---`);
      const token = await fetchAgoraToken(channelName, numericUid);
      engine.current.joinChannel(token, channelName, numericUid, {});
      
      // Feature: Spatial Audio Foundation
      engine.current.enableSpatialAudio(true);
      
      // Initial State Manifestation
      if (isMuted) engine.current.muteLocalAudioStream(true);
      if (isVideoOff) engine.current.muteLocalVideoStream(true);
      engine.current.setEnableSpeakerphone(isSpeakerPhone);
      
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
    if (engine.current) {
      engine.current.leaveChannel();
      engine.current.release();
      engine.current = null;
    }
    setIsJoined(false);
  };

  useEffect(() => {
    return () => leave();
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
    init,
    leave,
    toggleAudio,
    toggleVideo,
    switchCamera,
    toggleSpeaker,
    RtcSurfaceView,
  };
};
