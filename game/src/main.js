// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over.
//
// ?seed=N fixes the tower jitter. ?shot=collapse|sandbox|win|title (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, BODY_STYLE, DROPS_PER_RUN, STEP } from './config.js';
import { createRandom } from './random.js';
import { bodyAt } from './physics.js';
import {
  EVENT_BOOM,
  EVENT_LOSE,
  EVENT_POP,
  EVENT_SCORE,
  EVENT_THUD,
  EVENT_WIN,
  MODE_CHALLENGE as WORLD_CHALLENGE,
  MODE_SANDBOX as WORLD_SANDBOX,
  clearLoose,
  createWorld,
  goalText,
  resetWorld,
  stepWorld,
  switchMode,
} from './world.js';
import { ACTION_CLEAR, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import {
  isMuted,
  playBoom,
  playClick,
  playLose,
  playPop,
  playScore,
  playThud,
  playWin,
  setMuted,
} from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const dropsEl = document.getElementById('drops');
const goalEl = document.getElementById('goal');
const modeLabelEl = document.getElementById('mode-label');
const messageEl = document.getElementById('message');
const gravityEl = document.getElementById('gravity');
const gravityValueEl = document.getElementById('gravity-value');
const windEl = document.getElementById('wind');
const soundBtn = document.getElementById('sound-btn');
const titleOverlay = document.getElementById('title-overlay');
const pausedOverlay = document.getElementById('paused-overlay');
const overOverlay = document.getElementById('over-overlay');
const overTitle = document.getElementById('over-title');
const overText = document.getElementById('over-text');
const overScore = document.getElementById('over-score');
const overBest = document.getElementById('over-best');

const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// Ghost preview: the shape the pointer would spawn, for the toolbar's tool.
// While a ball is being aimed, the ghost sits at the launch point.
function ghostFor(input) {
  const tool = input.state.tool;
  if (!['ball', 'crate', 'plank', 'wheel'].includes(tool)) return null;
  const style = BODY_STYLE[tool];
  const aiming = tool === 'ball' && input.state.dragging;
  return {
    kind: style.kind,
    x: aiming ? input.state.dragStartX : input.state.pointerX,
    y: aiming ? input.state.dragStartY : input.state.pointerY,
    r: style.r,
    hw: style.w / 2,
    hh: style.h / 2,
    angle: 0,
  };
}

// The slingshot arrow while a ball is being aimed: from the launch point,
// away from the drag, with a length that shows the throw's power.
function aimFor(input) {
  const s = input.state;
  if (s.tool !== 'ball' || !s.dragging) return null;
  const dx = s.dragStartX - s.pointerX;
  const dy = s.dragStartY - s.pointerY;
  if (Math.hypot(dx, dy) < 12) return null;
  return { x0: s.dragStartX, y0: s.dragStartY, dx, dy };
}

function runShot(name) {
  const scene = stageShot(name, world);
  updateHud(readBest());
  setOverlays(scene.screen);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, {
      pointerInside: false,
      ghost: null,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function updateHud() {
    scoreEl.textContent = String(world.score);
    bestEl.textContent = String(best);
    dropsEl.textContent = world.mode === WORLD_SANDBOX ? '∞' : String(world.drops);
    goalEl.textContent = goalText(world);
    modeLabelEl.textContent = world.mode === WORLD_SANDBOX ? 'SANDBOX' : 'CHALLENGE';
    if (world.messageTimer > 0 && world.message) {
      messageEl.textContent = world.message;
      messageEl.hidden = false;
    } else {
      messageEl.hidden = true;
    }
    document.querySelectorAll('.tool').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === input.state.tool);
    });
    document.getElementById('mode-challenge').classList.toggle('active', world.mode === WORLD_CHALLENGE);
    document.getElementById('mode-sandbox').classList.toggle('active', world.mode === WORLD_SANDBOX);
    gravityValueEl.textContent = `${world.gravityScale.toFixed(2).replace(/0$/, '')}×`;
  }

  function setOverlays(next) {
    titleOverlay.hidden = next !== SCREEN_TITLE;
    pausedOverlay.hidden = next !== SCREEN_PAUSED;
    overOverlay.hidden = next !== SCREEN_OVER;
    if (next === SCREEN_OVER) {
      overTitle.textContent = world.won ? 'Star secured!' : 'Out of balls!';
      overText.textContent = world.won
        ? `The star crate landed in the goal pit, with ${world.drops} ball${world.drops === 1 ? '' : 's'} to spare.`
        : 'The tower still stands and the star never reached the pit.';
      overScore.textContent = String(world.score);
      overBest.textContent = String(best);
    }
  }

  function showScreen(next) {
    screen = next;
    setOverlays(next);
  }

  function startGame(mode) {
    if (mode && mode !== world.mode) switchMode(world, mode);
    else resetWorld(world, world.mode);
    accumulator = 0;
    input.takeClicks();
    showScreen(SCREEN_PLAY);
    announce(
      world.mode === WORLD_SANDBOX
        ? 'Sandbox. Build anything.'
        : `Challenge. Topple the star into the pit. ${DROPS_PER_RUN} balls.`,
    );
  }

  function endGame() {
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    showScreen(SCREEN_OVER);
    if (world.won) {
      playWin();
      announce(`Star secured. Score ${world.score}. Best ${best}.`);
    } else {
      playLose();
      announce(`Out of balls. Score ${world.score}. Best ${best}.`);
    }
  }

  function handleEvents(events) {
    if (events & EVENT_SCORE) playScore();
    if (events & EVENT_BOOM) playBoom();
    if (events & EVENT_POP) playPop();
    if (events & EVENT_THUD) playThud(0.4);
    if (events & EVENT_WIN) endGame();
    else if (events & EVENT_LOSE) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      setMuted(!isMuted());
      soundBtn.textContent = isMuted() ? 'Sound: off' : 'Sound: on';
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    if (actions & ACTION_CLEAR && screen === SCREEN_PLAY) {
      clearLoose(world);
      playClick();
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      showScreen(SCREEN_PAUSED);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      showScreen(SCREEN_PLAY);
      announce('Playing.');
    }
  }

  // The grab tool holds a piece on a spring to the pointer.
  function handleGrab() {
    const s = input.state;
    if (screen !== SCREEN_PLAY || s.tool !== 'grab') {
      world.dragBody = null;
      return;
    }
    if (s.pointerDown) {
      if (!world.dragBody) {
        const b = bodyAt(world.bodies, s.pointerX, s.pointerY);
        // The star crate cannot be carried in a challenge: it has to be
        // knocked into the pit, not dragged there.
        if (b && !(b.star && world.mode === WORLD_CHALLENGE)) world.dragBody = b;
      }
      if (world.dragBody) {
        world.dragX = s.pointerX;
        world.dragY = s.pointerY;
      }
    } else {
      world.dragBody = null;
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The yard idles behind the title: clouds drift, nothing falls.
      world.time += STEP;
      return;
    }
    handleGrab();
    const events = stepWorld(world, { clicks: input.takeClicks(), launches: input.takeLaunches() });
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    updateHud();
    renderer.draw(world, screen, {
      pointerInside: input.state.pointerInside && screen === SCREEN_PLAY,
      ghost: screen === SCREEN_PLAY ? ghostFor(input) : null,
      aim: screen === SCREEN_PLAY ? aimFor(input) : null,
    });
  }

  // Toolbar wiring.
  document.querySelectorAll('.tool').forEach((btn) => {
    btn.addEventListener('click', () => {
      input.setTool(btn.dataset.tool);
      playClick();
    });
  });
  gravityEl.addEventListener('input', () => {
    world.gravityScale = Number(gravityEl.value);
  });
  windEl.addEventListener('change', () => {
    world.windOn = windEl.checked;
  });
  document.getElementById('mode-challenge').addEventListener('click', () => {
    if (screen !== SCREEN_TITLE) startGame(WORLD_CHALLENGE);
    else switchMode(world, WORLD_CHALLENGE);
    playClick();
  });
  document.getElementById('mode-sandbox').addEventListener('click', () => {
    if (screen !== SCREEN_TITLE) startGame(WORLD_SANDBOX);
    else switchMode(world, WORLD_SANDBOX);
    playClick();
  });
  document.getElementById('clear-btn').addEventListener('click', () => {
    if (screen === SCREEN_PLAY) {
      clearLoose(world);
      playClick();
    }
  });
  document.getElementById('restart-btn').addEventListener('click', () => {
    if (screen !== SCREEN_TITLE) startGame();
  });
  document.getElementById('pause-btn').addEventListener('click', () => {
    if (screen === SCREEN_PLAY) showScreen(SCREEN_PAUSED);
    else if (screen === SCREEN_PAUSED) showScreen(SCREEN_PLAY);
  });
  soundBtn.addEventListener('click', () => {
    setMuted(!isMuted());
    soundBtn.textContent = isMuted() ? 'Sound: off' : 'Sound: on';
  });
  document.getElementById('start-challenge').addEventListener('click', () => startGame(WORLD_CHALLENGE));
  document.getElementById('start-sandbox').addEventListener('click', () => startGame(WORLD_SANDBOX));
  document.getElementById('resume-btn').addEventListener('click', () => showScreen(SCREEN_PLAY));
  document.getElementById('again-btn').addEventListener('click', () => startGame());

  // Leaving the tab pauses a running game rather than letting pieces fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) showScreen(SCREEN_PAUSED);
  });

  setOverlays(SCREEN_TITLE);
  announce('Tumbleyard. Build it, break it, topple the star. Press Space or click Start to play.');
  requestAnimationFrame(frame);
}

function updateHud(best) {
  scoreEl.textContent = String(world.score);
  bestEl.textContent = String(best);
  dropsEl.textContent = world.mode === WORLD_SANDBOX ? '∞' : String(world.drops);
  goalEl.textContent = goalText(world);
  modeLabelEl.textContent = world.mode === WORLD_SANDBOX ? 'SANDBOX' : 'CHALLENGE';
  document.getElementById('mode-challenge').classList.toggle('active', world.mode === WORLD_CHALLENGE);
  document.getElementById('mode-sandbox').classList.toggle('active', world.mode === WORLD_SANDBOX);
}

function setOverlays(screen) {
  titleOverlay.hidden = screen !== SCREEN_TITLE;
  pausedOverlay.hidden = screen !== SCREEN_PAUSED;
  overOverlay.hidden = screen !== SCREEN_OVER;
  if (screen === SCREEN_OVER) {
    overTitle.textContent = world.won ? 'Star secured!' : 'Out of balls!';
    overText.textContent = world.won
      ? `The star crate landed in the goal pit, with ${world.drops} balls to spare.`
      : 'The tower still stands and the star never reached the pit.';
    overScore.textContent = String(world.score);
    overBest.textContent = String(readBest());
  }
}

if (shot) runShot(shot);
else runGame();
