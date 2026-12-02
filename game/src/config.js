// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 460,
  accel: 2600,
  fireCooldown: 0.17,
  invulnerable: 1.6,
};

export const LIVES = 3;

/** Seconds of play per wave; speeds and spawn rates stop growing at the last wave. */
export const WAVE = { seconds: 25, max: 10 };

export const SHARD = {
  minRadius: 13,
  maxRadius: 34,
  speed: 130,
  speedPerWave: 16,
  speedJitter: 60,
  interval: 0.9,
  intervalScale: 0.9,
  minInterval: 0.3,
  points: 15,
};

export const MITE = {
  radius: 14,
  speed: 170,
  speedPerWave: 14,
  interval: 2.4,
  intervalScale: 0.88,
  minInterval: 0.8,
  points: 10,
  sway: 90,
};

export const CORE = {
  radius: 12,
  speed: 120,
  interval: 2.1,
  intervalJitter: 0.9,
  points: 25,
};

export const BOLT = { radius: 5, speed: 780 };

/** How many entities can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#070a14',
  nebulaA: '#1b2a52',
  nebulaB: '#3a1b4d',
  player: '#5ee6c8',
  playerTrim: '#f2c94c',
  bolt: '#ffe066',
  shard: '#c96a4b',
  shardDark: '#7a3b2e',
  mite: '#e5538a',
  core: '#f2c94c',
  coreGlow: '#ffdf6b',
  panel: '#10182b',
  text: '#eef1f5',
  muted: '#8b93a3',
  danger: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'void-salvage.best';
