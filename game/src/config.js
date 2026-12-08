// Every tuning number and colour in one place. The pitch is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720 };
export const PITCH = { x: 96, y: 96, width: 1088, height: 528 };
export const GOAL = { halfHeight: 62, depth: 26 };
export const STEP = 1 / 60;

export const HOME = {
  key: 'home',
  name: 'MERAPI REDS',
  short: 'MER',
  colour: '#e63946',
  trim: '#ffd166',
  attackX: 1, // attacks the right-hand goal
};
export const AWAY = {
  key: 'away',
  name: 'SAMUDRA BLUES',
  short: 'SAM',
  colour: '#2a6fdb',
  trim: '#7ee0ff',
  attackX: -1, // attacks the left-hand goal
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 315,
  dribbleSpeed: 205,
  accel: 2600,
  friction: 0.86,
  staminaDrain: 26,
  staminaRegen: 13,
};

export const BALL = {
  radius: 9,
  friction: 0.985,
  stopSpeed: 6,
  passSpeed: 520,
  shootSpeed: 760,
  maxSpeed: 900,
};

export const MATCH = {
  // Real seconds per match for each length choice (1 = sprint, 2 = classic, 3 = epic).
  lengths: [60, 120, 180],
  defaultLength: 120,
  // A 120 s match is presented as a 90-minute game on the clock.
  presentedMinutes: 90,
  celebrationSeconds: 2.6,
  kickoffPause: 0.9,
};

export const PALETTE = {
  backdrop: '#0d1f16',
  stand: '#14291f',
  pitchA: '#2fae5f',
  pitchB: '#2a9e55',
  line: 'rgba(255,255,255,0.85)',
  panel: 'rgba(10,24,18,0.88)',
  text: '#f4f7f2',
  muted: '#b9c9bd',
  gold: '#ffd166',
  ball: '#f8f9fa',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'derby-nusantara.best';
