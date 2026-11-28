// The Great Gobble Escape — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

// Screens the state machine moves between.
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels of scroll per metre of escape: 1400 m of running is about two minutes. */
export const PX_PER_METRE = 25;

/** Where the turkey stands on the screen; the world scrolls past it. */
export const TURKEY_X = 320;

export const TURKEY = {
  width: 84,
  height: 96,
  duckHeight: 54,
  gravity: 2600,
  jumpVelocity: -980,
  /** Dash: a burst of speed with brief invulnerability, then a cooldown. */
  dashTime: 0.45,
  dashCooldown: 0.8,
  dashSpeedBonus: 260,
  dashInvulnerable: 0.45,
  invulnerable: 1.5,
};

export const LIVES = 3;
export const MAX_LIVES = 3;

/**
 * The farmer chases from behind. `gap` is the pixels between him and the turkey:
 * stumbles and hits shrink it, dashes and hiding grow it; at 0 he catches the turkey.
 */
export const FARMER = {
  startGap: 260,
  caughtGap: 0,
  /** Gap lost on a stumble (tripping on a fence) or a knife/fire hit. */
  stumbleGain: 90,
  hitGain: 70,
  dashGain: 45,
  /** Gap regained per second while the turkey hides and the farmer searches. */
  hideGainPerSecond: 55,
  /** In the kitchen the farmer corners the turkey: he closes faster. */
  cornerExtraPerSecond: 26,
  /** Even running clean, the farmer creeps closer (per stage); dash and hide win it back. */
  chaseClosePerSecond: [6, 10, 0],
  /** How close he must be to be drawn on screen (left edge). */
  visibleGap: 460,
  searchTime: 1.2,
};

/** Three stages; distance is in metres, speed in scroll px/s. */
export const STAGES = [
  { name: 'The Farmyard', start: 0, end: 400, speed: 300, spawnGap: 1.05, knifeChance: 0.22, thrownChance: 0.10 },
  { name: 'The Barn', start: 400, end: 900, speed: 360, spawnGap: 0.85, knifeChance: 0.30, thrownChance: 0.16 },
  { name: 'The Kitchen', start: 900, end: 1400, speed: 420, spawnGap: 0.78, knifeChance: 0.32, thrownChance: 0.20 },
];
export const ESCAPE_DISTANCE = 1400;

export const FENCE = { width: 46, height: 74, stumbleSlow: 0.8 };
export const HAY = { width: 96, height: 78 };
export const KNIFE_FALL = {
  width: 26,
  height: 64,
  /** The shadow telegraphs the landing spot before the blade drops. */
  telegraph: 0.85,
  fallSpeed: 900,
};
export const KNIFE_THROW = { width: 58, height: 16, speed: 620 };
export const OVEN_VENT = { width: 90, height: 26, telegraph: 0.6, flameTime: 0.7, flameHeight: 120 };
export const CORN = { size: 30, points: 10 };
export const GOLDEN_CORN = { size: 34, points: 50 };

/** Corn and golden corn per metre, on average; golden corn is rare. */
export const PICKUP = { cornEveryMetres: 14, goldenChance: 0.12 };

/** How many entities can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#2a1a0e',
  skyTop: '#f7a83c',
  skyMid: '#f9c86b',
  skyLow: '#fbe3a1',
  sun: '#fff3c4',
  cloud: '#fff8e6',
  hillFar: '#c98a3d',
  hillNear: '#a86a28',
  ground: '#7a4a21',
  groundTop: '#9c6a33',
  grass: '#7d9b3a',
  barnWall: '#8a4f26',
  barnWood: '#6e3d1d',
  barnRoof: '#5a2e16',
  hay: '#e8b93e',
  hayDark: '#c9972a',
  kitchenWall: '#e8dcc8',
  kitchenTile: '#d8cbb2',
  kitchenFloor: '#b98d5f',
  oven: '#4a4a52',
  ovenDoor: '#2e2e34',
  flame: '#ff7b1c',
  flameCore: '#ffd23e',
  turkeyBody: '#8a5230',
  turkeyDark: '#6e3d1d',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c0392b'],
  turkeyHead: '#e8e2d5',
  turkeyBeak: '#f2a541',
  turkeyWattle: '#e5534b',
  turkeyLeg: '#e8a33c',
  farmerHat: '#5a3a1a',
  farmerShirt: '#4a7ab5',
  farmerOveralls: '#3a5a8c',
  farmerSkin: '#e8b88a',
  farmerBeard: '#d8d8d8',
  fence: '#7a4a26',
  fenceDark: '#5a3418',
  knifeBlade: '#dfe5ec',
  knifeEdge: '#aab4c0',
  knifeHandle: '#3a2a1a',
  corn: '#f2c94c',
  cornHusk: '#5a8c3a',
  golden: '#ffe45c',
  text: '#fff8ec',
  textDark: '#3a2410',
  muted: '#f0d9b0',
  panel: '#3a2410',
  panelEdge: '#e8a33c',
  heart: '#e5534b',
  heartEmpty: '#5a4030',
  button: '#8a5230',
  buttonEdge: '#e8a33c',
  danger: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'great-gobble-escape.best';
