// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh world, both teams driven by the game's
// own AI (control.auto), so the frame is what a real match looks like and
// the same seed always gives the same frame.
import { MATCH, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 34;

const AUTO_CONTROL = { mx: 0, my: 0, sprint: false, shoot: false, pass: false, auto: true };

/**
 * Set `world` to the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 * The goal scene plays until a goal is scored, so the frame catches the
 * celebration banner and the changed scoreboard.
 */
export function stageShot(name, world) {
  world.reset(MATCH.defaultLength);
  if (name !== 'play' && name !== 'end' && name !== 'goal') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, AUTO_CONTROL);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // Celebrations and kickoffs eat steps without moving the clock, so the
  // end scene gets a generous step budget and is forced to full time only
  // if the clock genuinely would not get there in that budget.
  const limit = name === 'end' ? MATCH.defaultLength * 2 + 60 : name === 'goal' ? MATCH.defaultLength + 8 : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, AUTO_CONTROL);
    if (name === 'goal' && events & 1) break; // EVENT_GOAL
    if (events & EVENT_OVER) break;
  }
  if (name === 'end' && world.state.phase !== 'over') {
    world.state.elapsed = world.state.matchLength;
    world.state.phase = 'play';
    world.step(STEP, AUTO_CONTROL);
  }
  if (name === 'end') return { screen: SCREEN_OVER, best: Math.max(world.state.scoreHome, world.state.scoreAway) };
  return { screen: SCREEN_PLAY, best: Math.max(world.state.scoreHome, world.state.scoreAway) };
}
