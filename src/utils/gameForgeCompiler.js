/**
 * Local keyword-based Game Forge compiler (offline fallback).
 */

const GAME_TYPES = new Set(['DODGE', 'COLLECT', 'RACING', 'EXPLORE', 'SRPG']);
const THEMES = new Set(['space', 'retro', 'cyber']);

export function compileGameLocally(query) {
  const q = String(query || '').toLowerCase();
  let theme = 'space';
  let playerIcon = 'rocket';
  let enemyIcon = 'alien';
  let playerColor = '#00CCFF';
  let enemyColor = '#FF3399';
  let type = 'DODGE';
  let speed = 4;
  let bulletsLimit = 6;
  let title = 'Synthetic Cosmos';

  if (q.includes('collect') || q.includes('coin') || q.includes('gold')) {
    type = 'COLLECT';
    theme = 'retro';
    playerIcon = 'pac-man';
    enemyIcon = 'circle-double';
    playerColor = '#FFCC00';
    enemyColor = '#FF9900';
    title = 'Neon Gold Rush';
  }

  if (q.includes('race') || q.includes('car') || q.includes('steer') || q.includes('drive') || q.includes('drift') || q.includes('speed')) {
    type = 'RACING';
    theme = 'cyber';
    playerIcon = 'car-sports';
    enemyIcon = 'cone';
    playerColor = '#00FF99';
    enemyColor = '#FF3399';
    speed = 9;
    title = 'Neon Grid Outrun';
  }

  if (q.includes('open world') || q.includes('sandbox') || q.includes('explore') || q.includes('rpg') || q.includes('world')) {
    type = 'EXPLORE';
    theme = 'retro';
    playerIcon = 'compass-outline';
    enemyIcon = 'crown-outline';
    playerColor = '#00CCFF';
    enemyColor = '#FFCC00';
    speed = 4;
    title = 'Relic Sandbox Explorer';
  }

  if (q.includes('srpg') || q.includes('tactical') || q.includes('turn') || q.includes('combat') || q.includes('strategy')) {
    type = 'SRPG';
    theme = 'space';
    playerIcon = 'shield-crown';
    enemyIcon = 'skull-outline';
    playerColor = '#A855F7';
    enemyColor = '#EF4444';
    speed = 3;
    title = 'Neural Strategic Combat';
  }

  if (q.includes('shooter') || q.includes('bullet') || q.includes('invader')) {
    type = 'DODGE';
    theme = 'space';
    playerIcon = 'alien-outline';
    enemyIcon = 'ufo-outline';
    playerColor = '#7B2FFF';
    enemyColor = '#FF00CC';
    bulletsLimit = 12;
    speed = 5;
    title = 'Cosmic Invaders';
  }

  if (q.includes('fast') || q.includes('crazy')) speed += 4;
  if (q.includes('slow') || q.includes('chill')) speed = Math.max(2, speed - 2);

  let cameraHorizonY = 0.25;
  let cameraOrbitX = 0;
  let cameraRotation = 0;

  if (q.includes('third person') || q.includes('orbit') || q.includes('depth') || q.includes('3d') || q.includes('perspective')) {
    cameraHorizonY = 0.12;
  }

  if (q.includes('left angle') || q.includes('camera left') || q.includes('skew left')) {
    cameraOrbitX = -60;
  }

  if (q.includes('right angle') || q.includes('camera right') || q.includes('skew right')) {
    cameraOrbitX = 60;
  }

  if (q.includes('tilt') || q.includes('skewed') || q.includes('rotation')) {
    cameraRotation = 15;
  }

  const game = {
    title,
    theme,
    playerIcon,
    enemyIcon,
    playerColor,
    enemyColor,
    type,
    speed,
    bulletsLimit,
    activeBullets: bulletsLimit,
    cameraHorizonY,
    cameraOrbitX,
    cameraRotation,
  };

  const reply =
    `Manifestation complete. Dimension calibrated to "${title}" (${type} mode). ` +
    `Physics mapped with speed scale of ${speed}. Drag the player or use the D-pad to test it now!`;

  return { game, reply, source: 'local' };
}

export function normalizeCompiledGame(raw, fallbackQuery = '') {
  const base = compileGameLocally(fallbackQuery).game;
  const src = raw && typeof raw === 'object' ? raw : {};

  const type = GAME_TYPES.has(src.type) ? src.type : base.type;
  const theme = THEMES.has(src.theme) ? src.theme : base.theme;
  const speed = Math.min(12, Math.max(2, Number(src.speed) || base.speed));
  const bulletsLimit = Math.min(20, Math.max(1, Number(src.bulletsLimit) || base.bulletsLimit));

  return {
    title: typeof src.title === 'string' && src.title.trim() ? src.title.trim().slice(0, 80) : base.title,
    theme,
    playerIcon: typeof src.playerIcon === 'string' ? src.playerIcon : base.playerIcon,
    enemyIcon: typeof src.enemyIcon === 'string' ? src.enemyIcon : base.enemyIcon,
    playerColor: typeof src.playerColor === 'string' ? src.playerColor : base.playerColor,
    enemyColor: typeof src.enemyColor === 'string' ? src.enemyColor : base.enemyColor,
    type,
    speed,
    bulletsLimit,
    activeBullets: bulletsLimit,
    cameraHorizonY: Math.min(0.45, Math.max(0.08, Number(src.cameraHorizonY) || base.cameraHorizonY)),
    cameraOrbitX: Math.min(60, Math.max(-60, Number(src.cameraOrbitX) || base.cameraOrbitX)),
    cameraRotation: Math.min(30, Math.max(0, Number(src.cameraRotation) || base.cameraRotation)),
  };
}
