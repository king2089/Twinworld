/**
 * HeyGen Live Avatar WebRTC Service
 * API keys stay on the server — tokens are minted via Supabase Edge Functions.
 */

import { supabase } from '../utils/supabase';

const FALLBACK_AVATAR_ID = '7b888024-f8c9-4205-95e1-78ce01497bda';

const mapAvatarIdToUuid = (id) => {
  const mapping = {
    Benjamin_Setting_Sitting_Front: '7b888024-f8c9-4205-95e1-78ce01497bda',
    '7b888024-f8c9-4205-95e1-78ce01497bda': '7b888024-f8c9-4205-95e1-78ce01497bda',
  };
  return mapping[id] || id || FALLBACK_AVATAR_ID;
};

export const heygenService = {
  /**
   * Requests a Live Avatar session token from the heygen-liveavatar-token edge function.
   */
  fetchAccessToken: async (avatarId = FALLBACK_AVATAR_ID, { selfId } = {}) => {
    try {
      const resolvedAvatarId = mapAvatarIdToUuid(avatarId);
      const { data, error } = await supabase.functions.invoke('heygen-liveavatar-token', {
        body: { avatarId: resolvedAvatarId, selfId },
      });

      if (error) {
        throw new Error(error.message || 'LiveAvatar token request failed');
      }
      if (data?.error) {
        throw new Error(data.error);
      }

      return data?.session_token || null;
    } catch (e) {
      console.error('[HeyGen Service] Failed to fetch access token:', e.message);
      return null;
    }
  },

  /**
   * Generates a premium self-contained HTML page loading HeyGen Live SDK
   * and initializing WebRTC player connection for embedding inside a WebView.
   */
  generateStreamingHTML: (accessToken, avatarId = 'Benjamin_Setting_Sitting_Front', voiceId = 'b1702f37c35749769fb6ee88730b9f87') => {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
        <title>HeyGen Interactive Portal</title>
        <style>
          body, html {
            margin: 0;
            padding: 0;
            width: 100%;
            height: 100%;
            background-color: #030206;
            display: flex;
            justify-content: center;
            align-items: center;
            overflow: hidden;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          }
          #avatar-container {
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            position: relative;
          }
          #avatar-video {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            object-fit: cover;
            z-index: 1;
            background-color: #030206;
          }
          .hud-overlay {
            position: absolute;
            bottom: 30px;
            left: 20px;
            right: 20px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 15px;
            z-index: 10;
          }
          .status-badge {
            background: rgba(0, 255, 204, 0.15);
            border: 1px solid #00FFCC;
            color: #00FFCC;
            padding: 8px 16px;
            border-radius: 20px;
            font-size: 10px;
            font-weight: 900;
            letter-spacing: 2px;
            text-transform: uppercase;
            box-shadow: 0 0 15px rgba(0, 255, 204, 0.2);
            backdrop-filter: blur(10px);
            text-align: center;
          }
          .controls {
            display: flex;
            gap: 12px;
          }
          button {
            background: rgba(255, 255, 255, 0.08);
            border: 1px solid rgba(255, 255, 255, 0.15);
            color: #fff;
            padding: 12px 24px;
            border-radius: 16px;
            font-weight: 800;
            font-size: 13px;
            cursor: pointer;
            backdrop-filter: blur(12px);
            transition: all 0.2s ease;
          }
          button:active {
            transform: scale(0.96);
            background: rgba(255, 255, 255, 0.15);
          }
          .manifest-btn {
            background: linear-gradient(135deg, #00FFCC 0%, #00CCFF 100%);
            border: none;
            color: #030206;
            padding: 16px 32px;
            border-radius: 30px;
            font-size: 14px;
            font-weight: 900;
            letter-spacing: 2px;
            text-transform: uppercase;
            box-shadow: 0 0 30px rgba(0, 255, 204, 0.4);
            cursor: pointer;
            transition: all 0.3s ease;
            text-align: center;
          }
          .manifest-btn:active {
            transform: scale(0.95);
            box-shadow: 0 0 15px rgba(0, 255, 204, 0.2);
          }
          .spinner {
            border: 3px solid rgba(0, 204, 255, 0.1);
            width: 48px;
            height: 48px;
            border-radius: 50%;
            border-left-color: #00CCFF;
            animation: spin 1s linear infinite;
            position: absolute;
            z-index: 5;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          .lobby-container {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 20px;
            z-index: 100;
            text-align: center;
          }
        </style>
        <script>
          class EventEmitter {
            constructor() {
              this._events = {};
            }
            on(event, callback) {
              if (!this._events[event]) this._events[event] = [];
              this._events[event].push(callback);
              return this;
            }
            off(event, callback) {
              if (!this._events[event]) return this;
              this._events[event] = this._events[event].filter(cb => cb !== callback);
              return this;
            }
            removeListener(event, callback) {
              return this.off(event, callback);
            }
            emit(event, ...args) {
              if (!this._events[event]) return false;
              this._events[event].forEach(cb => {
                try {
                  cb.apply(this, args);
                } catch (e) {
                  console.error('Error in event listener:', e);
                }
              });
              return true;
            }
            once(event, callback) {
              const wrapper = (...args) => {
                this.off(event, wrapper);
                callback.apply(this, args);
              };
              this.on(event, wrapper);
              return this;
            }
            removeAllListeners(event) {
              if (event) {
                delete this._events[event];
              } else {
                this._events = {};
              }
              return this;
            }
          }
          window.events$1 = { EventEmitter };
        </script>
        <script src="https://cdn.jsdelivr.net/npm/@heygen/liveavatar-web-sdk@0.0.18/dist/index.umd.js"></script>
      </head>
      <body>
        <div id="avatar-container">
          <video id="avatar-video" autoplay playsinline></video>
          <div id="loading" class="spinner" style="display: none;"></div>
          
          <div id="lobby-container" class="lobby-container">
            <button class="manifest-btn" onclick="initiateConnection()">Manifest Twin</button>
            <div class="status-badge" style="background: rgba(255,255,255,0.05); border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.5);">Portal Standby</div>
          </div>

          <div class="hud-overlay" id="hud-overlay" style="display: none;">
            <div id="status" class="status-badge">Establishing SDK...</div>
            <div class="controls">
              <button onclick="triggerVoiceGreeting()">Speak Greeting</button>
              <button onclick="terminatePortal()" style="border-color: rgba(255,51,153,0.3); color: #FF3399;">Close Portal</button>
            </div>
          </div>
        </div>

        <script>
          let session = null;

          async function initiateConnection() {
            document.getElementById('lobby-container').style.display = 'none';
            document.getElementById('loading').style.display = 'block';
            document.getElementById('hud-overlay').style.display = 'flex';
            
            await startHeyGenSession();
          }

          async function startHeyGenSession() {
            try {
              document.getElementById('status').innerText = 'MANIFESTING CORE...';
              
              const sessionToken = '${accessToken}';
              const userConfig = {
                voiceChat: true,
              };

              const { LiveAvatarSession } = window.LiveAvatarSDK;
              session = new LiveAvatarSession(sessionToken, userConfig);

              session.on('session.state_changed', (state) => {
                console.log('[LiveAvatar SDK] State changed:', state);
              });

              session.on('session.stream_ready', () => {
                console.log('[LiveAvatar SDK] Stream ready, attaching to video element');
                const videoElement = document.getElementById('avatar-video');
                session.attach(videoElement);
                
                videoElement.play().catch(e => {
                  console.error('[LiveAvatar SDK] Play blocked:', e);
                });

                document.getElementById('loading').style.display = 'none';
                document.getElementById('status').innerText = 'TWIN ACTIVE (VOICE SYNC)';
              });

              session.on('session.disconnected', (reason) => {
                console.log('[LiveAvatar SDK] Session disconnected:', reason);
                document.getElementById('status').innerText = 'PORTAL CLOSED';
              });

              session.on('error', (err) => {
                console.error('[LiveAvatar SDK] Session error encountered:', err);
                document.getElementById('status').innerText = 'PORTAL COLLAPSED';
                document.getElementById('status').style.borderColor = '#FF3399';
                document.getElementById('status').style.color = '#FF3399';
                document.getElementById('loading').style.display = 'none';
              });

              document.getElementById('status').innerText = 'ESTABLISHING WEBRTC...';
              
              await session.start();

            } catch (err) {
              console.error('[HeyGen Portal] Initialization failed:', err);
              document.getElementById('status').innerText = 'PORTAL BLOCK';
              document.getElementById('loading').style.display = 'none';
            }
          }

          window.triggerVoiceGreeting = async () => {
            if (!session) return;
            try {
              document.getElementById('status').innerText = 'TWIN SPEAKING...';
              session.repeat('Manifestation complete! Speak to me through your microphone or ask me anything!');
              
              setTimeout(() => {
                if (document.getElementById('status').innerText === 'TWIN SPEAKING...') {
                  document.getElementById('status').innerText = 'TWIN ACTIVE (VOICE SYNC)';
                }
              }, 4000);
            } catch (e) {
              console.error('[HeyGen Speak] Speak task failed:', e);
            }
          };

          window.terminatePortal = async () => {
            if (session) {
              try {
                await session.stop();
              } catch (e) {
                console.warn('[LiveAvatar SDK] Stop error:', e);
              }
            }
            window.parent.postMessage({ type: 'PORTAL_TERMINATE' }, '*');
          };
        </script>
      </body>
      </html>
    `;
  },
};
