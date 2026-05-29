import { View } from 'react-native';
import { AGORA_CONFIG } from '../config/agoraConfig';
import { hashUserIdToAgoraUid } from '../utils/agoraUid';
import { normalizeAgoraChannelName } from '../utils/agoraChannel';

// Safe dynamic import — react-native-agora v4.x uses named exports, not Agora.default
let createAgoraRtcEngine, RtcSurfaceView, ChannelProfileType, ClientRoleType, VideoMirrorModeType, VideoSourceType;
try {
  const Agora = require('react-native-agora');
  createAgoraRtcEngine = Agora.createAgoraRtcEngine
    || Agora.default?.createAgoraRtcEngine
    || Agora.default
    || null;
    
  RtcSurfaceView = Agora.RtcSurfaceView || null;
  ChannelProfileType = Agora.ChannelProfileType || {};
  ClientRoleType = Agora.ClientRoleType || {};
  VideoMirrorModeType = Agora.VideoMirrorModeType || {};
  VideoSourceType = Agora.VideoSourceType || {};
} catch (e) {
  console.warn('[AgoraService] SDK not linked — service running in stub mode.');
}

// Defensive RtcSurfaceView stub to prevent render-time prototype crashes
const SafeRtcSurfaceView = (props) => {
  if (RtcSurfaceView) return <RtcSurfaceView {...props} />;
  return <View style={[props.style, { backgroundColor: '#111', justifyContent: 'center', alignItems: 'center' }]} />;
};

/**
 * Agora Neural Service: Real-Time Communication
 * Powering high-fidelity broadcasting and social interactions.
 */

class AgoraService {
  constructor() {
    this.engine = null;
    this.isInitialized = false;
  }

  initialize(appId = AGORA_CONFIG.APP_ID) {
    if (this.isInitialized) return;
    if (!createAgoraRtcEngine || typeof createAgoraRtcEngine !== 'function') {
      console.warn('[AgoraService] No valid engine factory — stub mode active.');
      return;
    }
    try {
      this.engine = createAgoraRtcEngine();
      if (!this.engine) {
        console.warn('[AgoraService] Engine factory returned null/undefined — stub mode active.');
        return;
      }
      this.engine.initialize({ appId });
      this.engine.enableVideo();
      this.engine.enableAudio();
      this.engine.setChannelProfile(ChannelProfileType.ChannelProfileLiveBroadcasting);
      this.isInitialized = true;
      console.log('[Agora] RTC Engine Manifested (v4.x).');
    } catch (e) {
      console.error('[Agora] Initialization Failure:', e);
      this.engine = null;
      this.isInitialized = false;
    }
  }

  setupVideo() {
    if (!this.engine) return;
    this.engine.setVideoEncoderConfiguration({
      dimensions: { width: 720, height: 1280 },
      frameRate: 30,
      bitrate: 2000,
    });
    this.engine.startPreview();
  }

  joinBroadcast(channelName, uid, token = '', isBroadcaster = true) {
    if (!this.engine) this.initialize();
    try {
      if (isBroadcaster) {
        this.setupVideo();
      }
      this.engine.setClientRole(
        isBroadcaster ? ClientRoleType.ClientRoleBroadcaster : ClientRoleType.ClientRoleAudience
      );
      this.engine.joinChannel(token, channelName, uid, {
        clientRoleType: isBroadcaster ? ClientRoleType.ClientRoleBroadcaster : ClientRoleType.ClientRoleAudience,
        publishCameraTrack: isBroadcaster,
        publishMicrophoneTrack: isBroadcaster,
        autoSubscribeAudio: true,
        autoSubscribeVideo: true,
      });
      console.log(`[Agora] Joined Channel: ${channelName} as ${isBroadcaster ? 'Broadcaster' : 'Audience'}`);
    } catch (e) {
      console.error('[Agora] Join Failure:', e);
    }
  }

  leaveChannel() {
    if (this.engine) {
      this.engine.stopPreview();
      this.engine.leaveChannel();
      console.log('[Agora] Channel Departed.');
    }
  }

  setLocalVoicePitch(pitchMultiplier) {
    if (!this.engine) return;
    try {
      const pitch = Math.max(0.5, Math.min(2.0, parseFloat(pitchMultiplier)));
      this.engine.setLocalVoicePitch(pitch);
      console.log(`[AgoraService] Local voice pitch multiplier set to: ${pitch}x`);
    } catch (e) {
      console.warn('[AgoraService] setLocalVoicePitch failed:', e);
    }
  }

  addNetworkListener(callback) {
    if (this.engine) {
      try {
        this.engine.addListener('onNetworkQuality', callback);
      } catch (e) {
        console.warn('[Agora] addNetworkListener stubbed', e);
      }
    }
  }

  removeNetworkListener(callback) {
    if (this.engine) {
      try {
        this.engine.removeListener('onNetworkQuality', callback);
      } catch (e) {
        console.warn('[Agora] removeNetworkListener stubbed', e);
      }
    }
  }

  release() {
    if (this.engine) {
      this.engine.release();
      this.engine = null;
      this.isInitialized = false;
      console.log('[Agora] Engine Released.');
    }
  }
}

export const agoraService = new AgoraService();
export { 
  AGORA_CONFIG, 
  SafeRtcSurfaceView as RtcSurfaceView,
  ChannelProfileType,
  ClientRoleType,
  VideoMirrorModeType,
  VideoSourceType
};

/**
 * Neural Token Fetcher: Retrieves a temporary RTC token for secure channel access.
 * In production, this should call your backend token server.
 * For now, it returns null (which allows Agora to use App ID mode for dev/testing).
 */
export const fetchAgoraToken = async (channelName, uid, role = 'publisher') => {
  try {
    const { supabase } = require('../utils/supabase');
    const safeChannel = normalizeAgoraChannelName(channelName);
    if (!safeChannel) throw new Error('Invalid Agora channel name');
    const numericUid = typeof uid === 'number' ? uid : hashUserIdToAgoraUid(uid);
    const { data, error } = await supabase.functions.invoke('agora-token', {
      body: { channelName: safeChannel, uid: numericUid, role },
    });

    if (error) throw error;
    
    const token = data?.token || '';
    if (__DEV__) {
      console.log(`[Agora] Token: channel=${safeChannel} uid=${numericUid} role=${role} len=${token.length}`);
    }
    return token;
  } catch (e) {
    console.warn('[Agora] Token fetch failed, trying App ID mode:', e?.message);
    return '';
  }
};

/**
 * Neural Connection Auditor: Logs and handles Agora error codes.
 */
export const auditAgoraConnection = (errorCode) => {
  const errorMap = {
    1: 'Failed to leave channel',
    2: 'Invalid argument',
    3: 'SDK not ready',
    17: 'Join channel failed',
    110: 'Token expired',
    111: 'Invalid token',
  };
  const message = errorMap[errorCode] || `Unknown error: ${errorCode}`;
  console.warn(`[Agora] Neural Connection Audit: ${message}`);
};
