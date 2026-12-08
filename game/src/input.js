// Keyboard and pointer input. Held keys give a steering vector; one-shot
// presses (shoot, pass, start, pause, length choice, mute) are queued as
// bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice. The mouse gives a logical pitch
// position (for aiming and click-to-move) in the same 1280x720 space as
// the world.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;
export const ACTION_MUTE = 16;
export const ACTION_LENGTH_1 = 32;
export const ACTION_LENGTH_2 = 64;
export const ACTION_LENGTH_3 = 128;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const SHOOT = new Set(['Space']);
const PASS = new Set(['KeyX', 'KeyF']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let mouseX = FIELD.width / 2;
  let mouseY = FIELD.height / 2;
  let mouseActive = false;
  let mouseTarget = null;
  let mouseMovedAt = 0;

  function logical(event) {
    const rect = target.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code) || SPRINT.has(event.code)) {
      held.add(event.code);
    } else if (SHOOT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOOT;
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_LENGTH_1;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_LENGTH_2;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_LENGTH_3;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointermove', (event) => {
    const p = logical(event);
    mouseX = p.x;
    mouseY = p.y;
    mouseActive = true;
    mouseMovedAt = performance.now();
  });
  target.addEventListener('pointerdown', (event) => {
    const p = logical(event);
    mouseX = p.x;
    mouseY = p.y;
    mouseActive = true;
    mouseMovedAt = performance.now();
    mouseTarget = { x: p.x, y: p.y };
    actions |= ACTION_CONFIRM;
  });

  function axis(neg, pos) {
    let hasNeg = false;
    let hasPos = false;
    for (const code of held) {
      if (neg.has(code)) hasNeg = true;
      if (pos.has(code)) hasPos = true;
    }
    return (hasPos ? 1 : 0) - (hasNeg ? 1 : 0);
  }

  return {
    /** Steering vector, each component -1, 0 or 1. */
    vector() {
      return { x: axis(LEFT, RIGHT), y: axis(UP, DOWN) };
    },
    sprint() {
      for (const code of held) if (SPRINT.has(code)) return true;
      return false;
    },
    mouse() {
      return { x: mouseX, y: mouseY, active: mouseActive, movedAt: mouseMovedAt };
    },
    takeMouseTarget() {
      const t = mouseTarget;
      mouseTarget = null;
      return t;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
