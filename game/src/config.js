// Tuning and shared constants for Tumbleyard.
// One place for every number a designer would tweak: the world size, the
// gravity range, the tools, the materials and the challenge rules.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;
export const GRAVITY = 980; // px/s^2 at gravity x1
export const MAX_BODIES = 140;
export const BEST_KEY = 'tumbleyard.best';

// The ground line and the walls that keep the yard in frame.
export const GROUND_Y = 648;
export const WALL_L = 8;
export const WALL_R = VIEW_W - 8;

// The wooden platform the tower stands on, and the glowing goal pit.
export const PLATFORM = { x: 150, y: 556, w: 320, h: 24 };
export const PIT = { x: 700, y: GROUND_Y, w: 240, h: 34 };

// Challenge rules: wrecking balls per run, and what each feat is worth.
export const DROPS_PER_RUN = 10;
export const SCORE_PIECE_FALL = 10;
export const SCORE_STAR = 500;
export const SCORE_DROP_BONUS = 25;
export const BOMB_RADIUS = 240;
export const BOMB_POWER = 700;

// Tools, in toolbar order. Keys 1-7 select them.
export const TOOLS = [
  { id: 'ball', key: '1', name: 'Wrecking Ball', hint: 'Click to drop a heavy steel ball' },
  { id: 'crate', key: '2', name: 'Crate', hint: 'Click to stack a wooden crate' },
  { id: 'plank', key: '3', name: 'Plank', hint: 'Click to place a wooden plank' },
  { id: 'wheel', key: '4', name: 'Wheel', hint: 'Click to roll in a wheel' },
  { id: 'bomb', key: '5', name: 'Bomb', hint: 'Click to blow things apart' },
  { id: 'grab', key: '6', name: 'Grab', hint: 'Drag pieces around with the mouse' },
  { id: 'erase', key: '7', name: 'Erase', hint: 'Click a piece to remove it' },
];

// Materials: density, bounce and grip, plus the colours the renderer uses.
export const MATERIALS = {
  wood: { density: 0.0016, rest: 0.12, fric: 0.55, fill: '#b07a3e', dark: '#7d5222', light: '#d9a05b' },
  steel: { density: 0.005, rest: 0.32, fric: 0.28, fill: '#8d99a8', dark: '#5b6673', light: '#c8d2de' },
  rubber: { density: 0.0012, rest: 0.62, fric: 0.9, fill: '#33373d', dark: '#1d2024', light: '#565d66' },
  gold: { density: 0.005, rest: 0.2, fric: 0.45, fill: '#f2b705', dark: '#b8860b', light: '#ffe066' },
  stone: { density: 0.0026, rest: 0.08, fric: 0.7, fill: '#9a938a', dark: '#6e675f', light: '#c2bbb2' },
};

// How a body looks: the renderer keys off these, never off raw numbers.
export const BODY_STYLE = {
  crate: { kind: 'box', w: 62, h: 62, mat: 'wood' },
  plank: { kind: 'box', w: 132, h: 20, mat: 'wood' },
  ball: { kind: 'circle', r: 30, mat: 'steel' },
  wheel: { kind: 'circle', r: 34, mat: 'rubber' },
  star: { kind: 'box', w: 58, h: 58, mat: 'gold' },
};
