// The game's rules and state, with no drawing and no browser in it:
// 5-a-side soccer on a pitch: formations, dribbling, passing, shooting,
// tackling, goalkeeping, stamina, the clock and full time. step() advances
// one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens.
import { AWAY, BALL, FIELD, GOAL, HOME, MATCH, PITCH, PLAYER } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_SHOT = 4;
export const EVENT_SAVE = 8;
export const EVENT_KICKOFF = 16;

const HOME_SQUAD = [
  { role: 'GK', num: 1, name: 'Bima', fx: 0.06, fy: 0.5 },
  { role: 'DF', num: 4, name: 'Sinta', fx: 0.24, fy: 0.22 },
  { role: 'DF', num: 5, name: 'Raka', fx: 0.24, fy: 0.78 },
  { role: 'MF', num: 8, name: 'Dewi', fx: 0.46, fy: 0.5 },
  { role: 'FW', num: 9, name: 'Arjuna', fx: 0.66, fy: 0.5 },
];
const AWAY_SQUAD = [
  { role: 'GK', num: 1, name: 'Bayu', fx: 0.94, fy: 0.5 },
  { role: 'DF', num: 3, name: 'Lintang', fx: 0.76, fy: 0.22 },
  { role: 'DF', num: 6, name: 'Wulan', fx: 0.76, fy: 0.78 },
  { role: 'MF', num: 7, name: 'Surya', fx: 0.54, fy: 0.5 },
  { role: 'FW', num: 10, name: 'Kirana', fx: 0.34, fy: 0.5 },
];

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  const s = Math.min(speed, (d / dt) * 0.9);
  p.vx += ((dx / d) * s - p.vx) * Math.min(1, 10 * dt);
  p.vy += ((dy / d) * s - p.vy) * Math.min(1, 10 * dt);
}
function applyVelocity(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x - 4, PITCH.x + PITCH.width + 4);
  p.y = clamp(p.y, PITCH.y - 4, PITCH.y + PITCH.height + 4);
  p.vx *= PLAYER.friction;
  p.vy *= PLAYER.friction;
}

export function createWorld(random) {
  const players = [];
  for (const s of HOME_SQUAD) {
    players.push({ id: `h${s.num}`, team: 'home', ...s, x: 0, y: 0, vx: 0, vy: 0, stamina: 100, tackleCd: 0, shootCd: 0, faceX: 1, faceY: 0, runPhase: random() * 6 });
  }
  for (const s of AWAY_SQUAD) {
    players.push({ id: `a${s.num}`, team: 'away', ...s, x: 0, y: 0, vx: 0, vy: 0, stamina: 100, tackleCd: 0, shootCd: 0, faceX: -1, faceY: 0, runPhase: random() * 6 });
  }
  const ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, carrier: null };
  const state = {
    players,
    ball,
    scoreHome: 0,
    scoreAway: 0,
    elapsed: 0,
    matchLength: MATCH.defaultLength,
    phase: 'kickoff', // kickoff | play | celebrate | over
    phaseTimer: MATCH.kickoffPause,
    kickoffTeam: 'home',
    celebration: null,
    lastEvent: '',
    crowd: 0.25,
    stats: { shotsHome: 0, shotsAway: 0, savesHome: 0, savesAway: 0, possHome: 0, possAway: 0 },
  };

  function homeSpot(p) {
    return { x: PITCH.x + p.fx * PITCH.width, y: PITCH.y + p.fy * PITCH.height };
  }
  function placeForKickoff() {
    for (const p of players) {
      const s = homeSpot(p);
      p.x = s.x;
      p.y = s.y;
      p.vx = 0;
      p.vy = 0;
    }
    const fw = players.find((p) => p.team === state.kickoffTeam && p.role === 'FW');
    fw.x = FIELD.width / 2 - (state.kickoffTeam === 'home' ? 26 : -26);
    fw.y = FIELD.height / 2;
    ball.x = FIELD.width / 2;
    ball.y = FIELD.height / 2;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.carrier = fw;
  }

  function reset(matchLength) {
    state.matchLength = matchLength || MATCH.defaultLength;
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.elapsed = 0;
    state.kickoffTeam = 'home';
    state.celebration = null;
    state.lastEvent = '';
    state.crowd = 0.25;
    state.stats = { shotsHome: 0, shotsAway: 0, savesHome: 0, savesAway: 0, possHome: 0, possAway: 0 };
    for (const p of players) {
      p.stamina = 100;
      p.tackleCd = 0;
      p.shootCd = 0;
    }
    placeForKickoff();
    state.phase = 'kickoff';
    state.phaseTimer = MATCH.kickoffPause;
  }

  function goalX(team) {
    // The goal this team attacks.
    return team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  }
  function ownGoalX(team) {
    return team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
  }
  function activePlayer() {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== 'home' || p.role === 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (ball.carrier && ball.carrier.team === 'home' && ball.carrier.role !== 'GK') return ball.carrier;
    return best;
  }

  function shoot(p, aimX, aimY) {
    if (p.shootCd > 0 || ball.carrier !== p) return false;
    const gx = goalX(p.team);
    const gy = FIELD.height / 2 + (aimY !== undefined ? clamp(aimY - FIELD.height / 2, -GOAL.halfHeight + 14, GOAL.halfHeight - 14) : (random() - 0.5) * 60);
    const dx = gx - ball.x;
    const dy = gy - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * BALL.shootSpeed;
    ball.vy = (dy / d) * BALL.shootSpeed;
    ball.vz = 130 + random() * 160;
    ball.carrier = null;
    p.shootCd = 0.8;
    p.faceX = dx / d;
    p.faceY = dy / d;
    if (p.team === 'home') state.stats.shotsHome += 1;
    else state.stats.shotsAway += 1;
    state.crowd = Math.min(1, state.crowd + 0.25);
    return true;
  }

  function pass(p) {
    if (ball.carrier !== p) return false;
    let best = null;
    let bestScore = -Infinity;
    for (const q of players) {
      if (q.team !== p.team || q === p) continue;
      const forward = (q.x - p.x) * (p.team === 'home' ? 1 : -1);
      const openness = nearestOpponentDist(q.x, q.y);
      const score = forward * 1.4 + openness * 2 - dist(p.x, p.y, q.x, q.y) * 0.35;
      if (score > bestScore) {
        bestScore = score;
        best = q;
      }
    }
    if (!best) return false;
    const leadX = best.x + best.vx * 0.35;
    const leadY = best.y + best.vy * 0.35;
    const dx = leadX - ball.x;
    const dy = leadY - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * BALL.passSpeed;
    ball.vy = (dy / d) * BALL.passSpeed;
    ball.vz = 55;
    ball.carrier = null;
    p.faceX = dx / d;
    p.faceY = dy / d;
    return true;
  }

  function nearestOpponentDist(x, y) {
    let best = Infinity;
    for (const p of players) {
      if (p.team === (ball.carrier ? ball.carrier.team : 'home')) continue;
      best = Math.min(best, dist(p.x, p.y, x, y));
    }
    return best;
  }
  function nearestOpponent(x, y, team) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team === team) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return { player: best, dist: bestD };
  }

  /** How the AI steers a carrier: shoot when close, pass when pressed, else dribble at goal. */
  function aiCarrier(p, dt) {
    const gx = goalX(p.team);
    const gy = FIELD.height / 2;
    const dGoal = dist(p.x, p.y, gx, gy);
    const press = nearestOpponent(p.x, p.y, p.team);
    if (dGoal < 340 && p.shootCd <= 0 && random() < dt * 3.5) {
      shoot(p);
      return;
    }
    if (press.dist < 46 && random() < dt * 3) {
      pass(p);
      return;
    }
    // Dribble straight at goal, sidestepping only when a defender is close.
    let tx = gx;
    let ty = gy + (p.y < gy ? -50 : 50) * 0.35;
    if (press.player && press.dist < 70) {
      ty = p.y + (p.y < press.player.y ? -70 : 70);
      tx = gx;
    }
    moveToward(p, tx, ty, PLAYER.dribbleSpeed, dt);
  }

  function aiPlayer(p, dt) {
    const spot = homeSpot(p);
    const ballX = ball.x;
    const shift = (ballX - FIELD.width / 2) * 0.32;
    if (p.role === 'GK') {
      const gx = ownGoalX(p.team) + (p.team === 'home' ? 26 : -26);
      const targetY = clamp(ball.y, FIELD.height / 2 - 110, FIELD.height / 2 + 110);
      // Rush out when the ball is loose and close to goal.
      if (!ball.carrier && dist(ball.x, ball.y, gx, FIELD.height / 2) < 150) {
        moveToward(p, ball.x, ball.y, PLAYER.walkSpeed * 1.15, dt);
      } else {
        moveToward(p, gx, targetY, PLAYER.walkSpeed, dt);
      }
      return;
    }
    if (ball.carrier && ball.carrier.team === p.team) {
      // Support run: push into space ahead of the ball.
      const ahead = ball.x + (p.team === 'home' ? 130 : -130);
      moveToward(p, clamp(spot.x + shift * 0.6 + (p.role === 'FW' ? 90 : 0), PITCH.x + 30, PITCH.x + PITCH.width - 30), spot.y + (ball.y - FIELD.height / 2) * 0.25, PLAYER.walkSpeed * 0.9, dt);
      if (p.role === 'FW') moveToward(p, ahead, clamp(ball.y + (p.y < ball.y ? -60 : 60), PITCH.y + 30, PITCH.y + PITCH.height - 30), PLAYER.walkSpeed, dt);
      return;
    }
    // Defending: the two nearest outfielders press, the rest hold a line.
    const outfield = players.filter((q) => q.team === p.team && q.role !== 'GK');
    const sorted = [...outfield].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const pressing = sorted[0] === p || sorted[1] === p;
    if (pressing && ball.carrier) {
      // Intercept a point just ahead of the carrier.
      moveToward(p, ball.x + ball.vx * 0.18, ball.y + ball.vy * 0.18, PLAYER.sprintSpeed * 0.92, dt);
    } else if (!ball.carrier) {
      moveToward(p, ball.x, ball.y, PLAYER.sprintSpeed * 0.9, dt);
    } else {
      const gx = ownGoalX(p.team);
      const tx = clamp(spot.x + shift * 0.5 + (gx - spot.x) * 0.12, PITCH.x + 30, PITCH.x + PITCH.width - 30);
      moveToward(p, tx, spot.y + (ball.y - FIELD.height / 2) * 0.3, PLAYER.walkSpeed, dt);
    }
  }

  function tryTackle(defender) {
    if (!ball.carrier || ball.carrier.team === defender.team || defender.tackleCd > 0) return false;
    if (dist(defender.x, defender.y, ball.x, ball.y) > 24) return false;
    defender.tackleCd = 1.4;
    ball.vx = (defender.x - ball.carrier.x) * 4 + (random() - 0.5) * 120;
    ball.vy = (defender.y - ball.carrier.y) * 4 + (random() - 0.5) * 120;
    ball.vz = 20;
    ball.carrier = defender;
    return true;
  }

  function checkGoal() {
    if (ball.z > 34) return null;
    const cy = FIELD.height / 2;
    if (ball.x < PITCH.x - 2 && Math.abs(ball.y - cy) < GOAL.halfHeight) return 'away';
    if (ball.x > PITCH.x + PITCH.width + 2 && Math.abs(ball.y - cy) < GOAL.halfHeight) return 'home';
    return null;
  }

  function goalkeeperSave(scoringTeam) {
    const defending = scoringTeam === 'home' ? 'away' : 'home';
    const gk = players.find((p) => p.team === defending && p.role === 'GK');
    if (!gk) return false;
    if (dist(gk.x, gk.y, ball.x, ball.y) > 46) return false;
    if (random() > 0.5) return false;
    ball.vx = -ball.vx * 0.45;
    ball.vy = (random() - 0.5) * 420;
    ball.vz = 90;
    ball.x = clamp(ball.x, PITCH.x + 6, PITCH.x + PITCH.width - 6);
    if (defending === 'home') state.stats.savesHome += 1;
    else state.stats.savesAway += 1;
    state.lastEvent = `Save! ${gk.name} keeps it out`;
    return true;
  }

  function doGoal(team) {
    if (team === 'home') state.scoreHome += 1;
    else state.scoreAway += 1;
    const scorer = ball.carrier || players.find((p) => p.team === team && p.role === 'FW');
    state.celebration = { team, scorerName: scorer ? scorer.name : '', scorerNum: scorer ? scorer.num : 9 };
    state.phase = 'celebrate';
    state.phaseTimer = MATCH.celebrationSeconds;
    state.crowd = 1;
    state.lastEvent = `GOAL! ${team === 'home' ? HOME.name : AWAY.name}`;
    state.kickoffTeam = team === 'home' ? 'away' : 'home';
    return EVENT_GOAL;
  }

  /**
   * One fixed step. `control` steers the home side's active player:
   * {mx, my, sprint, shoot, pass, mouseX, mouseY, mouseTarget, auto}.
   * With auto set, the home carrier is AI-driven too (screenshot scenes).
   */
  function step(dt, control) {
    let events = 0;
    if (state.phase === 'over') return EVENT_OVER;
    if (state.phase === 'celebrate') {
      state.phaseTimer -= dt;
      state.crowd = Math.max(0.4, state.crowd - dt * 0.15);
      for (const p of players) {
        p.runPhase += dt * 6;
        if (p.team === state.celebration.team) {
          p.y += Math.sin(p.runPhase) * 0.6;
        }
      }
      if (state.phaseTimer <= 0) {
        placeForKickoff();
        state.phase = 'kickoff';
        state.phaseTimer = MATCH.kickoffPause;
        state.celebration = null;
        events |= EVENT_KICKOFF;
      }
      return events;
    }
    if (state.phase === 'kickoff') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = 'play';
      return events;
    }

    state.elapsed += dt;
    if (state.elapsed >= state.matchLength) {
      state.phase = 'over';
      state.lastEvent = state.scoreHome === state.scoreAway
        ? 'Full time — honours even'
        : `Full time — ${state.scoreHome > state.scoreAway ? HOME.name : AWAY.name} win it`;
      return EVENT_OVER;
    }
    state.crowd = Math.max(0.2, state.crowd - dt * 0.03);
    if (ball.carrier) {
      if (ball.carrier.team === 'home') state.stats.possHome += dt;
      else state.stats.possAway += dt;
    }

    const active = activePlayer();
    const carrier = ball.carrier;

    for (const p of players) {
      if (p.tackleCd > 0) p.tackleCd -= dt;
      if (p.shootCd > 0) p.shootCd -= dt;
      p.runPhase += dt * (Math.hypot(p.vx, p.vy) > 40 ? 11 : 3);
      if (p.stamina < 100) p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
    }

    // --- Steering ---
    for (const p of players) {
      if (carrier === p) {
        if (p.team === 'home' && !control.auto) {
          // Human carrier: keys, or click-to-move toward the mouse target.
          let mx = control.mx || 0;
          let my = control.my || 0;
          if (control.mouseTarget && mx === 0 && my === 0) {
            const dx = control.mouseTarget.x - p.x;
            const dy = control.mouseTarget.y - p.y;
            if (Math.hypot(dx, dy) > 18) {
              mx = dx / Math.hypot(dx, dy);
              my = dy / Math.hypot(dx, dy);
            }
          }
          const sprinting = control.sprint && p.stamina > 8;
          const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.dribbleSpeed;
          if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
          const len = Math.hypot(mx, my) || 1;
          p.vx += ((mx / len) * speed - p.vx) * Math.min(1, 12 * dt);
          p.vy += ((my / len) * speed - p.vy) * Math.min(1, 12 * dt);
          if (Math.hypot(mx, my) > 0) {
            p.faceX = mx / len;
            p.faceY = my / len;
          }
          if (control.shoot) shoot(p, control.mouseX, control.mouseY);
          else if (control.pass) pass(p);
        } else {
          aiCarrier(p, dt);
        }
      } else if (p.team === 'home' && p === active && !control.auto && !carrier) {
        // Loose ball: the human chases it with the keys.
        const mx = control.mx || 0;
        const my = control.my || 0;
        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          const speed = control.sprint && p.stamina > 8 ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
          p.vx += ((mx / len) * speed - p.vx) * Math.min(1, 12 * dt);
          p.vy += ((my / len) * speed - p.vy) * Math.min(1, 12 * dt);
          p.faceX = mx / len;
          p.faceY = my / len;
        } else {
          aiPlayer(p, dt);
        }
      } else {
        aiPlayer(p, dt);
      }
    }

    for (const p of players) applyVelocity(p, dt);

    // --- Ball ---
    if (ball.carrier) {
      const c = ball.carrier;
      ball.x = c.x + c.faceX * 21;
      ball.y = c.y + c.faceY * 21;
      ball.z = 0;
      ball.vx = c.vx;
      ball.vy = c.vy;
      // A defender lunging in steals it.
      for (const p of players) {
        if (tryTackle(p)) break;
      }
    } else {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.z += ball.vz * dt;
      ball.vz -= 1500 * dt;
      if (ball.z < 0) {
        ball.z = 0;
        ball.vz = 0;
      }
      const fr = Math.pow(BALL.friction, dt * 60);
      ball.vx *= fr;
      ball.vy *= fr;
      if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
        ball.vx = 0;
        ball.vy = 0;
      }
      // Top and bottom touchlines: the ball stays in play, arcade style.
      if (ball.y < PITCH.y + BALL.radius) {
        ball.y = PITCH.y + BALL.radius;
        ball.vy = Math.abs(ball.vy) * 0.55;
      }
      if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
        ball.y = PITCH.y + PITCH.height - BALL.radius;
        ball.vy = -Math.abs(ball.vy) * 0.55;
      }
      // Goal posts: bounce off the uprights.
      const cy = FIELD.height / 2;
      for (const gx of [PITCH.x, PITCH.x + PITCH.width]) {
        for (const py of [cy - GOAL.halfHeight, cy + GOAL.halfHeight]) {
          const d = dist(ball.x, ball.y, gx, py);
          if (d < BALL.radius + 7 && d > 0.01) {
            const nx = (ball.x - gx) / d;
            const ny = (ball.y - py) / d;
            const dot = ball.vx * nx + ball.vy * ny;
            if (dot < 0) {
              ball.vx -= 2 * dot * nx;
              ball.vy -= 2 * dot * ny;
              ball.vx *= 0.7;
              ball.vy *= 0.7;
            }
          }
        }
      }
      // Behind the goal line, outside the mouth: bounce back in.
      if (ball.x < PITCH.x - GOAL.depth) {
        ball.x = PITCH.x - GOAL.depth;
        ball.vx = Math.abs(ball.vx) * 0.5;
      }
      if (ball.x > PITCH.x + PITCH.width + GOAL.depth) {
        ball.x = PITCH.x + PITCH.width + GOAL.depth;
        ball.vx = -Math.abs(ball.vx) * 0.5;
      }
      // A goal, unless the keeper gets a glove to it.
      const scorer = checkGoal();
      if (scorer) {
        if (goalkeeperSave(scorer)) {
          events |= EVENT_SAVE;
        } else {
          events |= doGoal(scorer);
          return events;
        }
      }
      // Pick-up: a player close to a slow ball takes it.
      if (Math.hypot(ball.vx, ball.vy) < 380 && ball.z < 18) {
        let best = null;
        let bestD = 26;
        for (const p of players) {
          const d = dist(p.x, p.y, ball.x, ball.y);
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
        if (best) {
          ball.carrier = best;
          best.faceX = best.team === 'home' ? 1 : -1;
          best.faceY = 0;
        }
      }
    }
    return events;
  }

  reset(MATCH.defaultLength);
  return { state, reset, step, shoot, pass, activePlayer };
}
