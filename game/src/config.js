// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
//
// The game is a side-scrolling escape: the turkey runs right through the farmyard, the barn
// and the kitchen while the farmer chases from the left. Distance is the escape meter.
export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Metres the turkey must cover to escape the farm and win. */
export const ESCAPE_DISTANCE = 2000;

/** The turkey: a fixed screen position, the world scrolls past it. */
export const TURKEY = {
  x: 300,
  width: 64,
  height: 56,
  jumpSpeed: 880,
  gravity: 2100,
  slideTime: 0.45,
  invulnerable: 1.6,
};

/** Scroll speed of the world in pixels a second, by stage; sprinting adds SPRINT_BONUS. */
export const RUN = {
  baseSpeed: 300,
  speedPerStage: 45,
  sprintBonus: 150,
  /** Metres covered per pixel of scroll. */
  metresPerPixel: 0.012,
};

export const LIVES = 3;

/**
 * The farmer: how far behind the turkey he starts, in pixels, and how the gap moves.
 * A stumble lets him close in a lot; corn buys a little room; the gap is capped both ways.
 */
export const FARMER = {
  startGap: 170,
  maxGap: 280,
  catchGap: 0,
  stumbleCost: 40,
  cornRoom: 16,
  featherRoom: 26,
  /** Pixels a second he gains while the turkey slides (he hates the dust). */
  slideGain: 4,
};

/** Obstacles. `clear` is how the turkey gets past: jump over, slide under, or either. */
export const OBSTACLE = {
  fence: { width: 26, height: 58, clear: 'jump' },
  pumpkin: { width: 52, height: 44, clear: 'jump' },
  hay: { width: 64, height: 60, clear: 'jump' },
  crate: { width: 62, height: 62, clear: 'jump' },
  knife: { width: 18, height: 96, clear: 'jump', fallSpeed: 1400 },
  flame: { width: 56, height: 0, clear: 'jump', onTime: 1.1, offTime: 0.9 },
  pot: { width: 84, height: 46, clear: 'slide', swing: 62 },
  interval: 1.25,
  intervalScale: 0.9,
  minInterval: 0.85,
};

export const PICKUP = {
  corn: { size: 26, points: 10 },
  feather: { size: 30, points: 50, boostTime: 2.5 },
  pie: { size: 34, points: 25 },
  interval: 2.6,
  intervalJitter: 1.6,
};

/** Stages: where each begins (metres) and what it is called. Speeds grow per stage. */
export const STAGES = [
  { name: 'FARMYARD', from: 0, obstacles: ['fence', 'pumpkin', 'hay'], pickups: ['corn'] },
  { name: 'BARN', from: 600, obstacles: ['fence', 'pumpkin', 'crate', 'hay'], pickups: ['corn', 'feather'] },
  { name: 'KITCHEN', from: 1300, obstacles: ['crate', 'knife', 'flame', 'pot'], pickups: ['corn', 'feather', 'pie'] },
];

/** How many obstacles and pickups can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 48;

export const PALETTE = {
  backdrop: '#1c1410',
  farmSky: ['#f7b267', '#f4845f', '#e3646e'],
  barnSky: ['#e8a04c', '#c96f4a', '#8f4b3c'],
  kitchenSky: ['#7a3b2e', '#5d2a24', '#3f1d1a'],
  groundFarm: '#6b4a2f',
  groundBarn: '#5d3f2a',
  groundKitchen: '#4a2c22',
  grass: '#7fae5a',
  hay: '#e8c15a',
  turkeyBody: '#8a5230',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c'],
  turkeyHead: '#f4e6d0',
  wattle: '#e5534b',
  beak: '#f2a93b',
  farmerShirt: '#4a6fa5',
  farmerHat: '#c9a227',
  farmerSkin: '#e8b98a',
  knifeBlade: '#d7dce3',
  knifeHandle: '#7a4a26',
  flame: '#ff9d2e',
  flameCore: '#ffe066',
  corn: '#f2c94c',
  feather: '#ffd94d',
  pie: '#d98e4a',
  panel: '#241a12',
  panelEdge: '#f2a93b',
  text: '#fff3dd',
  muted: '#d8b48a',
  danger: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'turkey-run.best';
