// Tumbleyard tuning: world size, physics constants, level layout, scoring.
export const WORLD = {
  width: 1280,
  height: 720,
  groundTop: 620,
  pitLeft: 1000,
  pitRight: 1170,
  pitFloor: 692,
};

export const PHYSICS = {
  gravity: 1500,
  airDrag: 0.12,
  angularDrag: 0.25,
  maxSpeed: 2400,
  substeps: 4,
  positionCorrection: 0.25,
  slop: 0.5,
  sleepSpeed: 9,
  sleepAngular: 0.12,
  sleepTime: 0.7,
};

export const SLINGSHOT = {
  x: 170,
  y: 500,
  maxPull: 190,
  power: 6.4,
  ballRadius: 26,
};

export const CHALLENGE = {
  balls: 5,
  starBonus: 500,
  ballBonus: 50,
  rubblePoints: 25,
};

export const LEVEL = {
  platformX: 640,
  platformY: 500,
  platformW: 360,
  platformH: 24,
  crate: 54,
  plankW: 150,
  plankH: 18,
  wheelR: 26,
  starSize: 58,
};

export const COLORS = {
  crate: '#b5773a',
  crateDark: '#8a5424',
  crateLight: '#d99a55',
  plank: '#c98f4e',
  wheel: '#2e3440',
  wheelHub: '#ffd34d',
  ball: '#3a414d',
  ballShine: '#7d8aa0',
  bomb: '#22242a',
  star: '#ffd34d',
  starDark: '#e0a51c',
  ground: '#6d8a4f',
  dirt: '#7a5a38',
  platform: '#a9713d',
};
