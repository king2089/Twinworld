// Dynamic HTML5 WebGL Phaser 3 Sandbox Engine Template
// Supports on-the-fly script evaluation and bi-directional React Native WebView communication

export const GAME_FORGE_HTML_TEMPLATE = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <script src="https://cdnjs.cloudflare.com/ajax/libs/phaser/3.60.0/phaser.min.js"></script>
  <style>
    body, html {
      margin: 0;
      padding: 0;
      background-color: #050514;
      overflow: hidden;
      width: 100%;
      height: 100%;
      user-select: none;
      -webkit-user-select: none;
    }
    #game-container {
      width: 100vw;
      height: 100vh;
    }
    canvas {
      display: block;
      width: 100% !important;
      height: 100% !important;
    }
  </style>
</head>
<body>
  <div id="game-container"></div>
  <script>
    // Secure React Native bridge messenger
    function sendToReactNative(data) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify(data));
      }
    }

    // Dynamic Script compiler listener
    window.addEventListener('message', (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'LOAD_DYNAMIC_GAME') {
          // Clear container for fresh instance compilation
          document.getElementById('game-container').innerHTML = '';
          
          // Inject dynamic scene code string
          const script = document.createElement('script');
          script.text = message.code;
          document.head.appendChild(script);

          // Configure Phaser 3 Physics engine context
          const config = {
            type: Phaser.AUTO,
            width: window.innerWidth,
            height: window.innerHeight,
            parent: 'game-container',
            backgroundColor: '#050514',
            physics: {
              default: 'arcade',
              arcade: {
                gravity: { y: message.gravity || 400 },
                debug: false
              }
            },
            scene: [CustomAIScene] // CustomAIScene declared dynamically inside the injected AI script!
          };

          const game = new Phaser.Game(config);
          sendToReactNative({ type: 'ENGINE_INITIALIZED' });
        }
      } catch (err) {
        sendToReactNative({ type: 'ENGINE_ERROR', error: err.message });
      }
    });
  </script>
</body>
</html>
`;
