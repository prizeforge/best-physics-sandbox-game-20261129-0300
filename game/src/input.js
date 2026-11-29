// Pointer and keyboard input. The game reads the frame's clicks and ball
// launches from here and the live pointer for grabbing and ghost previews;
// toolbar buttons and keys only change which tool is selected.
//
// The ball is a slingshot: press and drag to aim, release to throw; a
// press without a drag just drops the ball. Every other tool acts on the
// press itself.
import { TOOLS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_CLEAR = 16;

const LAUNCH_POWER = 4;
const LAUNCH_MAX = 550;
const DRAG_MIN = 12;

export function createInput(canvas) {
  const state = {
    tool: 'ball',
    pointerX: 0,
    pointerY: 0,
    pointerDown: false,
    pointerInside: false,
    dragStartX: 0,
    dragStartY: 0,
    dragging: false,
    clicks: [], // { x, y, tool } consumed once per step
    launches: [], // { x, y, vx, vy } consumed once per step
    actions: 0,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const p = canvasPoint(event);
    state.pointerX = p.x;
    state.pointerY = p.y;
    state.pointerDown = true;
    state.pointerInside = true;
    state.dragStartX = p.x;
    state.dragStartY = p.y;
    state.dragging = true;
    // Only the ball waits for the release; every other tool acts at once.
    if (state.tool !== 'ball') {
      state.clicks.push({ x: p.x, y: p.y, tool: state.tool });
    }
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(event);
    state.pointerX = p.x;
    state.pointerY = p.y;
    state.pointerInside = true;
  });
  canvas.addEventListener('pointerup', () => {
    if (state.dragging && state.tool === 'ball') {
      const dx = state.dragStartX - state.pointerX;
      const dy = state.dragStartY - state.pointerY;
      const dist = Math.hypot(dx, dy);
      if (dist > DRAG_MIN) {
        const clamp = (v) => Math.max(-LAUNCH_MAX, Math.min(LAUNCH_MAX, v));
        state.launches.push({
          x: state.dragStartX,
          y: state.dragStartY,
          vx: clamp(dx * LAUNCH_POWER),
          vy: clamp(dy * LAUNCH_POWER),
        });
      } else {
        state.clicks.push({ x: state.dragStartX, y: state.dragStartY, tool: 'ball' });
      }
    }
    state.pointerDown = false;
    state.dragging = false;
  });
  canvas.addEventListener('pointerleave', () => {
    state.pointerInside = false;
    state.pointerDown = false;
    state.dragging = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const tool = TOOLS.find((t) => t.key === event.key);
    if (tool) {
      state.tool = tool.id;
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') {
      state.actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') {
      state.actions |= ACTION_PAUSE;
    } else if (event.key === 'r' || event.key === 'R') {
      state.actions |= ACTION_RESTART;
    } else if (event.key === 'm' || event.key === 'M') {
      state.actions |= ACTION_MUTE;
    } else if (event.key === 'c' || event.key === 'C') {
      state.actions |= ACTION_CLEAR;
    }
  });

  return {
    state,
    setTool(id) {
      state.tool = id;
    },
    takeClicks() {
      const out = state.clicks;
      state.clicks = [];
      return out;
    },
    takeLaunches() {
      const out = state.launches;
      state.launches = [];
      return out;
    },
    takeActions() {
      const out = state.actions;
      state.actions = 0;
      return out;
    },
  };
}
