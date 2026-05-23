const SUPABASE_URL = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';

export default async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;
  const fullUrl = `https://${req.headers.host}${path}`;
  
  let title = "Twin World | Neural Interface";
  let description = "Enter the next generation of social manifestation.";
  let image = "https://twinmobile.tech/logo.png";
  let schemeUrl = "twinworld://home";
  let metaData = { type: 'home', id: 'root' };

  const refId = url.searchParams.get('ref');
  let referrerName = "";

  try {
    if (refId) {
      const refResponse = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${refId}&select=username`, {
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` }
      });
      const refData = await refResponse.json();
      if (refData && refData[0]) referrerName = refData[0].username;
    }

    if (path.startsWith('/@')) {
      const username = path.substring(2);
      const response = await fetch(`${SUPABASE_URL}/rest/v1/profiles?username=eq.${username}&select=*`, {
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` }
      });
      const data = await response.json();
      if (data && data[0]) {
        const profile = data[0];
        title = `${profile.full_name || profile.username} (@${profile.username}) | Twin World`;
        description = profile.bio || "Experience this dimension on Twin World.";
        image = profile.avatar_url || image;
        schemeUrl = `twinworld://${profile.username}${refId ? `?ref=${refId}` : ''}`;
        metaData = { type: 'profile', id: profile.username, refId };
      }
    } else if (path.startsWith('/video/')) {
      const videoId = path.substring(7);
      const response = await fetch(`${SUPABASE_URL}/rest/v1/videos?id=eq.${videoId}&select=*,profiles(*)`, {
        headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` }
      });
      const data = await response.json();
      if (data && data[0]) {
        const video = data[0];
        const profile = video.profiles;
        title = `Vibration by @${profile?.username || 'User'} | Twin World`;
        description = "Experience this node in full neural fidelity on Twin World.";
        image = video.thumbnail_url || video.video_url || image;
        schemeUrl = `twinworld://video/${video.id}${refId ? `?ref=${refId}` : ''}`;
        metaData = { type: 'video', id: video.id, refId };
      }
    } else if (path === '/stripe/return' || path.startsWith('/stripe/return')) {
      title = "Stripe Connected | Twin World";
      description = "Returning to Twin World to activate payouts.";
      schemeUrl = "twinworld://stripe/return?status=success";
      metaData = { type: 'stripe', id: 'return', immediateRedirect: true };
    } else if (path === '/stripe/reauth' || path.startsWith('/stripe/reauth')) {
      title = "Continue Stripe Setup | Twin World";
      description = "Opening Twin World to finish bank connection.";
      schemeUrl = "twinworld://stripe/reauth";
      metaData = { type: 'stripe', id: 'reauth', immediateRedirect: true };
    } else if (path === '/privacy') {
      title = "Privacy Protocol | Twin World";
      description = "Neural data protection and manifestation safety standards.";
      metaData = { type: 'legal', id: 'privacy' };
    }
  } catch (err) {
    console.error("Neural Fetch Drift:", err);
  }

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(fullUrl)}&bgcolor=050515&color=00CCFF`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="${image}">
    <meta property="og:type" content="website">
    <meta name="twitter:card" content="summary_large_image">

    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;900&display=swap" rel="stylesheet">
    <style>
        body {
            margin: 0;
            padding: 0;
            background: #050515;
            color: #fff;
            font-family: 'Inter', sans-serif;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            height: 100vh;
            overflow: hidden;
            text-align: center;
        }
        .preview-bg {
            position: absolute;
            top: 0; left: 0; right: 0; bottom: 0;
            background: url('${image}') center/cover no-repeat;
            filter: blur(100px) brightness(0.2);
            z-index: 0;
            opacity: 0.6;
        }
        .container {
            z-index: 10;
            padding: 40px;
            max-width: 500px;
            display: flex;
            flex-direction: column;
            align-items: center;
        }
        .logo-container {
            position: relative;
            margin-bottom: 30px;
        }
        .logo {
            width: 90px;
            height: 90px;
            border-radius: 22px;
            box-shadow: 0 0 40px rgba(0, 204, 255, 0.4);
            z-index: 2;
            position: relative;
        }
        .scan-line {
            position: absolute;
            width: 110%;
            height: 2px;
            background: #00CCFF;
            box-shadow: 0 0 15px #00CCFF;
            left: -5%;
            top: 0;
            z-index: 3;
            animation: scan 3s infinite ease-in-out;
            opacity: 0;
        }
        h1 {
            font-size: 26px;
            font-weight: 900;
            letter-spacing: 6px;
            background: linear-gradient(90deg, #FF3399, #00CCFF);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            margin: 0;
        }
        .status-audit {
            font-size: 11px;
            letter-spacing: 3px;
            color: #00CCFF;
            text-transform: uppercase;
            margin-top: 15px;
            height: 20px;
            font-weight: 700;
        }
        .btn-main {
            display: inline-block;
            padding: 18px 45px;
            border-radius: 35px;
            background: linear-gradient(90deg, #FF3399, #00CCFF);
            color: #fff;
            text-decoration: none;
            font-weight: 900;
            letter-spacing: 2px;
            font-size: 12px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6);
            margin-top: 40px;
            transition: all 0.3s ease;
            text-transform: uppercase;
        }
        .btn-secondary {
            display: inline-block;
            padding: 14px 30px;
            border-radius: 30px;
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.1);
            color: #00CCFF;
            text-decoration: none;
            font-weight: 700;
            letter-spacing: 1px;
            font-size: 10px;
            margin-top: 20px;
            transition: all 0.3s ease;
            text-transform: uppercase;
            cursor: pointer;
        }
        .btn-secondary:hover {
            background: rgba(0, 204, 255, 0.1);
        }
        .qr-section {
            margin-top: 50px;
            padding: 20px;
            background: rgba(255, 255, 255, 0.03);
            border: 1px border rgba(255, 255, 255, 0.05);
            border-radius: 20px;
            display: none; /* Shown via JS on desktop */
            animation: fadeIn 1s ease;
        }
        .qr-code {
            width: 150px;
            height: 150px;
            border-radius: 12px;
            border: 4px solid #050515;
            box-shadow: 0 0 20px rgba(0, 204, 255, 0.2);
        }
        .qr-label {
            font-size: 9px;
            color: rgba(255, 255, 255, 0.4);
            margin-top: 10px;
            letter-spacing: 1px;
        }
        .stores {
            margin-top: 40px;
            display: flex;
            gap: 20px;
            opacity: 0.5;
        }
        .store-badge { height: 35px; }

        @keyframes scan {
            0% { top: 0; opacity: 0; }
            10% { opacity: 1; }
            90% { opacity: 1; }
            100% { top: 100%; opacity: 0; }
        }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
    </style>
</head>
<body>
    <div class="preview-bg"></div>
    <div class="container">
        <div class="logo-container">
            <div class="scan-line" id="scan-line"></div>
            <img src="https://twinmobile.tech/logo.png" alt="Twin World" class="logo">
        </div>
        <h1>TWIN WORLD</h1>
        <div class="status-audit" id="status-text">${metaData.type === 'stripe' ? 'Stripe handshake complete — opening app...' : referrerName ? `Referral by @${referrerName} Verified` : 'Initializing Secure Link...'}</div>
        
        <a href="${schemeUrl}" id="open-btn" class="btn-main">Enter Dimension</a>
        <button id="share-btn" class="btn-secondary">Share Neural Link</button>
        <div id="fallback-msg" style="display:none; margin-top: 20px; font-size: 12px; color: rgba(255,255,255,0.5);">
            App not opening? <a href="${schemeUrl}" style="color: #00CCFF; text-decoration: underline;">Click here</a> or ensure Twin World is installed.
        </div>

        <div class="qr-section" id="qr-section">
            <img src="${qrUrl}" alt="QR Link" class="qr-code">
            <div class="qr-label">SCAN TO SYNC TO MOBILE</div>
        </div>

        <div class="stores">
            <img src="https://tools.applemediaservices.com/api/badges/download-on-the-app-store/black/en-us?size=250x83" class="store-badge" alt="App Store">
            <img src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png" class="store-badge" style="height: 48px; margin-top: -6px;" alt="Play Store">
        </div>
    </div>

    <script>
        const schemeUrl = "${schemeUrl}";
        const statusText = document.getElementById('status-text');
        const scanLine = document.getElementById('scan-line');
        const qrSection = document.getElementById('qr-section');
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) && !/Macintosh/i.test(navigator.userAgent);
        const meta = ${JSON.stringify(metaData)};

        const audits = [
            "Scanning Neural Integrity...",
            "Verifying Spatial Identity...",
            "Decrypting Manifestation...",
            "Syncing Dimension Path..."
        ];

        let auditIndex = 0;
        const runAudit = () => {
            if (auditIndex < audits.length) {
                statusText.innerText = audits[auditIndex];
                scanLine.style.opacity = 1;
                auditIndex++;
                setTimeout(runAudit, 1200);
            } else {
                statusText.innerText = isMobile ? "Neural Link Secured" : "Neural Hub Ready";
                scanLine.style.opacity = 0;
                if (isMobile) {
                    window.location.href = schemeUrl;
                    // Fallback for when the scheme isn't registered
                    setTimeout(() => {
                        document.getElementById('fallback-msg').style.display = 'block';
                        statusText.innerText = "Connection Interrupted";
                    }, 2500);
                } else {
                    qrSection.style.display = 'block';
                }
            }
        };
        
        document.getElementById('share-btn').onclick = () => {
            navigator.clipboard.writeText(window.location.href);
            const originalText = document.getElementById('share-btn').innerText;
            document.getElementById('share-btn').innerText = "LINK COPIED TO VOID";
            setTimeout(() => {
                document.getElementById('share-btn').innerText = originalText;
            }, 2000);
        };

        // Telemetry Heartbeat
        const logTelemetry = async () => {
            try {
                await fetch("${SUPABASE_URL}/rest/v1/web_telemetry", {
                    method: 'POST',
                    headers: { 
                        'apikey': "${SUPABASE_KEY}", 
                        'Authorization': 'Bearer ${SUPABASE_KEY}',
                        'Content-Type': 'application/json',
                        'Prefer': 'return=minimal'
                    },
                    body: JSON.stringify({
                        event: 'page_view',
                        type: meta.type,
                        target_id: meta.id,
                        referrer_id: meta.refId || null,
                        user_agent: navigator.userAgent,
                        is_mobile: isMobile
                    })
                });
            } catch (e) {}
        };

        if (meta.type === 'legal') {
            const container = document.querySelector('.container');
            container.innerHTML = \`
                <div class="logo-container">
                    <img src="https://twinmobile.tech/logo.png" alt="Twin World" class="logo">
                </div>
                <h1 style="margin-bottom: 40px;">PRIVACY PROTOCOL</h1>
                <div style="text-align: left; color: rgba(255,255,255,0.7); font-size: 14px; line-height: 1.8; max-height: 60vh; overflow-y: auto; padding-right: 15px;">
                    <h3>1. NEURAL DATA COLLECTION</h3>
                    <p>We collect manifestation metadata, including video vibrations, neural likes, and financial resonance states, to optimize your experience within the Twin World dimension.</p>
                    
                    <h3>2. SPATIAL SECURITY</h3>
                    <p>Your identity is protected by the Neural Shield. We do not sell your neural fragments to third-party entities. All data is stored in encrypted spatial vaults.</p>
                    
                    <h3>3. BIOMETRIC INTEGRITY</h3>
                    <p>Biometric data used for neural handshakes remains on-device and is never transmitted to our central registry.</p>
                    
                    <h3>4. CONSENT & DELETION</h3>
                    <p>You may purge your neural presence at any time via the Settings > Neural Security interface. Purging is permanent and removes all vibrations from the feed.</p>
                    <br>
                    <p>Last Sync: May 15, 2026</p>
                </div>
                <a href="/" class="btn-secondary" style="margin-top: 40px;">Return to Hub</a>
            \`;
        }

        if (meta.immediateRedirect && isMobile) {
            statusText.innerText = "Opening Twin World...";
            window.location.href = schemeUrl;
            setTimeout(() => {
                document.getElementById('fallback-msg').style.display = 'block';
            }, 2000);
            logTelemetry();
        } else {
            setTimeout(() => {
                if (meta.type !== 'legal') runAudit();
                logTelemetry();
            }, 800);
        }
    </script>
</body>
</html>
  `;

  res.setHeader('Content-Type', 'text/html');
  res.setHeader('Cache-Control', 's-maxage=1, stale-while-revalidate');
  res.send(html);
}
