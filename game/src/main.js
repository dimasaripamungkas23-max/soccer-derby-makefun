// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the match. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, MATCH, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_GOAL, EVENT_KICKOFF, EVENT_OVER, EVENT_SAVE, EVENT_SHOT } from './world.js';
import {
  ACTION_CONFIRM, ACTION_LENGTH_1, ACTION_LENGTH_2, ACTION_LENGTH_3, ACTION_MUTE,
  ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

window.__errors = [];
window.addEventListener('error', (event) => window.__errors.push(String(event.message || event.error)));
window.__soccer = { state: world.state, world };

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
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    // Keep repainting the same staged frame: headless Chrome only presents
    // a frame the compositor has produced recently, so a one-off paint can
    // be captured as blank. Repainting keeps the frame live for the shot.
    renderer.draw(world.state, scene.screen, scene.best, world.activePlayer());
    painted += 1;
    if (painted >= 2) window.__shotReady = true;
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let matchLength = MATCH.defaultLength;
  let accumulator = 0;
  let last = performance.now();
  let mouseTarget = null;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.whistle(1);
    world.reset(matchLength);
    mouseTarget = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Kick off. Merapi Reds against Samudra Blues, ${matchLength} seconds.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(3);
    const margin = Math.abs(world.state.scoreHome - world.state.scoreAway);
    if (margin > best) {
      best = margin;
      saveBest(best);
    }
    announce(world.state.lastEvent);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_LENGTH_1) matchLength = MATCH.lengths[0];
    else if (actions & ACTION_LENGTH_2) matchLength = MATCH.lengths[1];
    else if (actions & ACTION_LENGTH_3) matchLength = MATCH.lengths[2];
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      // Attract mode: the two teams play each other behind the title.
      world.step(STEP, { mx: 0, my: 0, sprint: false, shoot: false, pass: false, auto: true });
      if (world.state.phase === 'over') world.reset(matchLength);
      return;
    }
    const target = input.takeMouseTarget();
    if (target) mouseTarget = target;
    const vector = input.vector();
    const control = {
      mx: vector.x,
      my: vector.y,
      sprint: input.sprint(),
      shoot: Boolean(actions & ACTION_SHOOT),
      pass: Boolean(actions & ACTION_PASS),
      mouseX: input.mouse().x,
      mouseY: input.mouse().y,
      mouseTarget,
      auto: false,
    };
    const events = world.step(STEP, control);
    if (events & EVENT_GOAL) {
      audio.goalCheer();
      announce(world.state.lastEvent);
    } else if (events & EVENT_SAVE) {
      audio.save();
    } else if (events & EVENT_KICKOFF) {
      audio.whistle(1);
    }
    if (events & EVENT_OVER) endGame();
    audio.setCrowd(world.state.crowd);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, screen === SCREEN_PLAY ? world.activePlayer() : null);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Derby Nusantara. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
