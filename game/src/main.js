// Tumbleyard main: the game loop, the state machine, the HUD wiring and
// the bridge between input, world, physics, render and audio.

import { WORLD, CHALLENGE, SLINGSHOT } from './config.js';
import { stepWorld, bodySpeed } from './physics.js';
import {
  createWorld, resetWorld, spawnCrate, spawnPlank, spawnWheel, spawnBomb,
  launchBall, detonate, dustPuff, updateParticles, updateBombs, scoreRubble,
  checkEnd, clearSpawned, removeBody, starInPit,
} from './world.js';
import { drawScene } from './render.js';
import {
  unlockAudio, setMuted, isMuted, playThud, playCrack, playLaunch,
  playBoom, playPop, playClick, playWin, playLose,
} from './audio.js';
import { createInput, launchVelocity } from './input.js';
import { shotFromUrl, setupShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const game = {
  world: createWorld(),
  state: 'title',
  tool: 'ball',
  input: null,
  lastTime: 0,
  best: 0,
  muted: false,
};

try {
  game.best = parseInt(localStorage.getItem('tumbleyard-best') || '0', 10) || 0;
} catch (e) {
  game.best = 0;
}

function $(id) {
  return document.getElementById(id);
}

function showOverlay(id) {
  for (const name of ['overlay-title', 'overlay-pause', 'overlay-win', 'overlay-lose']) {
    $(name).classList.toggle('hidden', name !== id);
  }
  if (!id) {
    for (const name of ['overlay-title', 'overlay-pause', 'overlay-win', 'overlay-lose']) {
      $(name).classList.add('hidden');
    }
  }
}

function setStatus(text) {
  statusEl.textContent = text;
  const hud = $('hud-status');
  if (hud) hud.textContent = text;
}

game.status = function (text) {
  game.world.message = text;
  setStatus(text);
};

game.unlockSound = function () {
  unlockAudio();
};

game.canPlay = function () {
  return game.state === 'playing';
};

game.canGrab = function (body) {
  if (game.world.mode === 'challenge' && body.kind === 'star') return false;
  return body.kind !== 'ball' || game.world.mode === 'sandbox';
};

game.setTool = function (tool) {
  game.tool = tool;
  if (game.input) game.input.tool = tool;
  document.querySelectorAll('.tool').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  });
  playClick();
};

game.setModeButtons = function () {
  $('mode-challenge').classList.toggle('active', game.world.mode === 'challenge');
  $('mode-sandbox').classList.toggle('active', game.world.mode === 'sandbox');
  $('balls-stat').style.display = game.world.mode === 'challenge' ? '' : 'none';
};

game.startMode = function (mode) {
  resetWorld(game.world, mode);
  game.state = 'playing';
  game.setModeButtons();
  showOverlay(null);
  updateHud();
  setStatus(game.world.message);
};

game.showTitle = function () {
  game.state = 'title';
  showOverlay('overlay-title');
};

game.restart = function () {
  game.startMode(game.world.mode);
  playClick();
};

game.togglePause = function () {
  if (game.state === 'playing') {
    game.state = 'paused';
    showOverlay('overlay-pause');
  } else if (game.state === 'paused') {
    game.state = 'playing';
    showOverlay(null);
  }
};

game.toggleSound = function () {
  game.muted = !game.muted;
  setMuted(game.muted);
  $('btn-sound').textContent = game.muted ? 'X' : '\u266A';
};

game.clearSpawned = function () {
  if (!game.canPlay()) return;
  clearSpawned(game.world);
  game.status(game.world.mode === 'sandbox' ? 'Yard cleared. Build something new.' : 'Yard cleared. The tower is back.');
  playPop();
};

game.tryLaunch = function (vx, vy) {
  if (game.world.mode === 'challenge' && game.world.ballsLeft <= 0) {
    game.status('Out of balls! Press R to try again.');
    return false;
  }
  if (game.world.activeBall && bodySpeed(game.world.activeBall) > 240) {
    game.status('Wait for your ball to settle before throwing the next one.');
    return false;
  }
  launchBall(game.world, vx, vy);
  playLaunch();
  updateHud();
  return true;
};

game.placeTool = function (tool, x, y) {
  const world = game.world;
  if (tool === 'crate') {
    spawnCrate(world, x, y);
    playPop();
  } else if (tool === 'plank') {
    spawnPlank(world, x, y);
    playPop();
  } else if (tool === 'wheel') {
    const w = spawnWheel(world, x, y);
    w.av = 2;
    playPop();
  } else if (tool === 'bomb') {
    if (world.mode === 'challenge' && world.ballsLeft <= 0) {
      game.status('A bomb costs a ball, and you are out. Press R to try again.');
      return;
    }
    spawnBomb(world, x, y);
    if (world.mode === 'challenge') {
      world.ballsLeft--;
      world.ballsUsed++;
    }
    playPop();
    updateHud();
  }
};

game.eraseBody = function (body) {
  if (body.kind === 'star') {
    game.status('The star cannot be erased. Knock it into the pit instead.');
    return;
  }
  if (removeBody(game.world, body)) {
    dustPuff(game.world, body.x, body.y, 10);
    playPop();
  }
};

game.winGame = function (staged) {
  if (game.state !== 'playing') return;
  game.state = 'won';
  const world = game.world;
  const bonus = world.ballsLeft === Infinity ? 0 : world.ballsLeft * CHALLENGE.ballBonus;
  const total = world.score + CHALLENGE.starBonus + bonus;
  world.score = total;
  if (total > game.best) {
    game.best = total;
    try { localStorage.setItem('tumbleyard-best', String(total)); } catch (e) { /* storage unavailable */ }
  }
  $('win-score').textContent = total;
  $('win-text').textContent = staged
    ? 'The star rolled home.'
    : `Star bonus ${CHALLENGE.starBonus} + ${bonus} for balls left over.`;
  showOverlay('overlay-win');
  if (!staged) playWin();
  updateHud();
  setStatus('You win! The star is in the pit.');
};

game.loseGame = function () {
  if (game.state !== 'playing') return;
  game.state = 'lost';
  showOverlay('overlay-lose');
  playLose();
  setStatus('Out of balls. The star is still standing.');
};

function updateHud() {
  const world = game.world;
  $('hud-score').textContent = world.score;
  $('hud-best').textContent = game.best;
  $('hud-balls').textContent = world.ballsLeft === Infinity ? '∞' : world.ballsLeft;
  $('gravity-val').textContent = `${world.gravityScale.toFixed(1)}x`;
  $('wind-val').textContent = world.wind > 0 ? `+${world.wind}` : `${world.wind}`;
}

function onImpact(speed, x, y) {
  const strength = Math.min((speed - 140) / 900, 1);
  playThud(strength);
  if (speed > 620) {
    playCrack();
    dustPuff(game.world, x, y, 6);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - game.lastTime) / 1000 || 0.016, 0.05);
  game.lastTime = now;
  const world = game.world;

  if (game.state === 'playing') {
    world.time += dt;
    const windAccel = world.wind * 2.2;
    stepWorld(world.bodies, dt, world.gravityScale, windAccel, onImpact);
    updateBombs(world, dt, (bomb) => {
      playBoom();
      updateHud();
    });
    updateParticles(world, dt);
    scoreRubble(world);
    if (world.activeBall && (world.activeBall.dead || world.activeBall.y > WORLD.height + 80)) {
      world.activeBall = null;
    }
    const end = checkEnd(world);
    if (end === 'won') game.winGame(false);
    else if (end === 'lost') game.loseGame();
    if (world.score > game.best) game.best = world.score;
  } else if (game.state === 'title') {
    world.time += dt;
    stepWorld(world.bodies, dt, world.gravityScale, 0, null);
    updateParticles(world, dt);
  }

  const view = {
    aiming: game.input ? game.input.aiming : false,
    aimPoint: game.input ? game.input.aimPoint : { x: SLINGSHOT.x, y: SLINGSHOT.y },
    launchVel: game.input && game.input.aiming ? launchVelocity(game.input.aimPoint) : null,
    ballReady: game.state === 'playing' && (!game.world.activeBall || bodySpeed(game.world.activeBall) < 240),
    ghost: null,
  };
  if (game.input && game.state === 'playing' && !game.input.aiming && !game.input.grabbed) {
    const m = game.input.mouse;
    const inside = m.x > 0 && m.x < WORLD.width && m.y > 0 && m.y < WORLD.groundTop + 40;
    if (inside && game.input.tool !== 'ball') {
      view.ghost = { x: m.x, y: m.y, tool: game.input.tool, ok: m.y < WORLD.groundTop - 20 };
    }
  }
  drawScene(ctx, world, view);
  updateHud();
}

function wireUi() {
  document.querySelectorAll('.tool').forEach((btn) => {
    btn.addEventListener('click', () => game.setTool(btn.dataset.tool));
  });
  $('mode-challenge').addEventListener('click', () => { game.startMode('challenge'); playClick(); });
  $('mode-sandbox').addEventListener('click', () => { game.startMode('sandbox'); playClick(); });
  $('btn-pause').addEventListener('click', () => game.togglePause());
  $('btn-resume').addEventListener('click', () => game.togglePause());
  $('btn-restart').addEventListener('click', () => game.restart());
  $('btn-sound').addEventListener('click', () => game.toggleSound());
  $('btn-clear').addEventListener('click', () => game.clearSpawned());
  $('play-challenge').addEventListener('click', () => { unlockAudio(); game.startMode('challenge'); playClick(); });
  $('play-sandbox').addEventListener('click', () => { unlockAudio(); game.startMode('sandbox'); playClick(); });
  $('btn-again').addEventListener('click', () => game.restart());
  $('btn-retry').addEventListener('click', () => game.restart());
  $('btn-win-sandbox').addEventListener('click', () => game.startMode('sandbox'));
  $('btn-lose-sandbox').addEventListener('click', () => game.startMode('sandbox'));
  $('gravity').addEventListener('input', (e) => {
    game.world.gravityScale = parseInt(e.target.value, 10) / 100;
    updateHud();
  });
  $('wind').addEventListener('input', (e) => {
    game.world.wind = parseInt(e.target.value, 10);
    updateHud();
  });
}

// Boot: build the yard, wire the controls, and run. A ?shot= URL stages a
// screenshot scene instead of the title screen.
resetWorld(game.world, 'challenge');
game.input = createInput(canvas, game);
wireUi();
updateHud();
game.setModeButtons();
game.lastTime = performance.now();
requestAnimationFrame(frame);

const { shot, seed } = shotFromUrl();
if (shot) {
  const waitMs = setupShot(game, shot, seed);
  window.__tumbleyardShot = { shot, waitMs };
} else {
  game.showTitle();
}

window.__tumbleyard = game;
window.__tumbleyardWorld = game.world;
