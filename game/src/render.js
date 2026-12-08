// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 pitch is scaled to fit the window and centred. The crowd
// stands ring the pitch, the scoreboard sits on top, and every panel is
// drawn from the same state the game plays with.
import { AWAY, FIELD, FONT, GOAL, HOME, MATCH, PALETTE, PITCH, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// Seeded crowd dots, fixed for the life of the page: two stands of fans
// whose shirts are mostly the two teams' colours.
function crowdDots(seed) {
  let a = seed | 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const dots = [];
  const colours = [HOME.colour, AWAY.colour, '#ffd166', '#f4f7f2', '#ff8fa3', '#7ee0ff'];
  for (let i = 0; i < 520; i += 1) {
    const top = rnd() < 0.5;
    dots.push({
      x: 40 + rnd() * (FIELD.width - 80),
      y: top ? 14 + rnd() * 62 : FIELD.height - 76 + rnd() * 62,
      r: 3 + rnd() * 3.4,
      colour: colours[Math.floor(rnd() * colours.length)],
      phase: rnd() * 6.28,
    });
  }
  return dots;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const dots = crowdDots(20261207);
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function drawStands(state, now) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.stand;
    context.fillRect(24, 6, FIELD.width - 48, 78);
    context.fillRect(24, FIELD.height - 84, FIELD.width - 48, 78);
    const bounce = state.crowd;
    for (const d of dots) {
      const lift = Math.sin(now / 300 + d.phase) * bounce * 3;
      circle(d.x, d.y + lift, d.r, d.colour);
    }
    // Floodlight glow in the corners.
    context.fillStyle = 'rgba(255,255,220,0.10)';
    context.beginPath();
    context.arc(40, 40, 60, 0, Math.PI * 2);
    context.arc(FIELD.width - 40, 40, 60, 0, Math.PI * 2);
    context.fill();
  }

  function drawPitch() {
    const stripes = 8;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      context.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes, PITCH.height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(FIELD.width / 2, PITCH.y);
    context.lineTo(FIELD.width / 2, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(FIELD.width / 2, FIELD.height / 2, 72, 0, Math.PI * 2);
    context.stroke();
    circle(FIELD.width / 2, FIELD.height / 2, 5, PALETTE.line);
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      context.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 108, 150, PITCH.height - 216);
      context.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 178, 62, PITCH.height - 356);
      // Penalty spot and corner arcs.
      circle(x0 + dir * 104, FIELD.height / 2, 4, PALETTE.line);
    }
    // Goals: white posts and a net behind the line.
    const cy = FIELD.height / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      context.fillStyle = 'rgba(255,255,255,0.16)';
      context.fillRect(Math.min(gx, gx + dir * GOAL.depth), cy - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        context.beginPath();
        context.moveTo(gx + (dir * GOAL.depth * i) / 4, cy - GOAL.halfHeight);
        context.lineTo(gx + (dir * GOAL.depth * i) / 4, cy + GOAL.halfHeight);
        context.stroke();
      }
      context.strokeStyle = '#ffffff';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(gx, cy - GOAL.halfHeight);
      context.lineTo(gx, cy + GOAL.halfHeight);
      context.stroke();
      circle(gx, cy - GOAL.halfHeight, 6, '#ffffff');
      circle(gx, cy + GOAL.halfHeight, 6, '#ffffff');
    }
  }

  function drawPlayer(p, isActive, now) {
    const team = p.team === 'home' ? HOME : AWAY;
    const bob = Math.sin(p.runPhase) * (Math.hypot(p.vx, p.vy) > 40 ? 2.5 : 0.8);
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath();
    context.ellipse(p.x, p.y + PLAYER.radius * 0.85, PLAYER.radius * 0.95, PLAYER.radius * 0.38, 0, 0, Math.PI * 2);
    context.fill();
    if (isActive) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y + bob * 0.4, PLAYER.radius + 7, 0, Math.PI * 2);
      context.stroke();
    }
    // Body: jersey circle, trim ring, head, number.
    circle(p.x, p.y + bob * 0.4, PLAYER.radius, team.colour);
    context.strokeStyle = team.trim;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(p.x, p.y + bob * 0.4, PLAYER.radius - 2, 0, Math.PI * 2);
    context.stroke();
    circle(p.x + p.faceX * 5, p.y + bob * 0.4 - 4, 6, '#f2c9a0');
    text(String(p.num), p.x, p.y + bob * 0.4 + 9, 15, '#ffffff', 'center', true);
    if (p.role === 'GK') text('GK', p.x, p.y - PLAYER.radius - 8, 11, PALETTE.gold, 'center', true);
  }

  function drawBall(state) {
    const b = state.ball;
    const groundY = b.y;
    // Shadow stays on the grass; the ball rises with its height.
    context.fillStyle = 'rgba(0,0,0,0.30)';
    context.beginPath();
    context.ellipse(b.x, groundY + BALL_RADIUS_GROUND, BALL_RADIUS_GROUND * 1.1, BALL_RADIUS_GROUND * 0.45, 0, 0, Math.PI * 2);
    context.fill();
    const by = groundY - b.z;
    circle(b.x, by, 9, PALETTE.ball);
    context.strokeStyle = '#222';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(b.x, by, 9, 0, Math.PI * 2);
    context.stroke();
    circle(b.x - 2, by - 2, 2.6, '#222');
    circle(b.x + 4, by + 3, 1.8, '#444');
    // Motion trail when it travels fast.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 380) {
      context.strokeStyle = 'rgba(255,255,255,0.45)';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(b.x - (b.vx / speed) * 26, by - (b.vy / speed) * 26);
      context.lineTo(b.x - (b.vx / speed) * 6, by - (b.vy / speed) * 6);
      context.stroke();
    }
  }
  const BALL_RADIUS_GROUND = 9;

  function clockText(state) {
    const total = state.matchLength;
    const remaining = Math.max(0, total - state.elapsed);
    const minute = Math.floor((state.elapsed / total) * MATCH.presentedMinutes);
    const second = Math.floor(remaining % 60);
    const shownMinute = Math.min(MATCH.presentedMinutes, minute + 1);
    return `${String(shownMinute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
  }

  function drawScoreboard(state, active) {
    const w = 560;
    const h = 62;
    const x = (FIELD.width - w) / 2;
    const y = 8;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = 'rgba(255,255,255,0.25)';
    context.lineWidth = 1;
    context.strokeRect(x, y, w, h);
    text(HOME.short, x + 18, y + 30, 24, HOME.colour, 'left', true);
    text(String(state.scoreHome), x + 150, y + 34, 30, PALETTE.text, 'center', true);
    text('—', x + w / 2, y + 34, 26, PALETTE.muted, 'center', true);
    text(String(state.scoreAway), x + w - 150, y + 34, 30, PALETTE.text, 'center', true);
    text(AWAY.short, x + w - 18, y + 30, 24, AWAY.colour, 'right', true);
    text(clockText(state), x + w / 2, y + 56, 16, PALETTE.gold, 'center', true);
    // Stamina bar for the controlled player, top-left where it never clips.
    if (active) {
      const bw = 150;
      const bx = 18;
      const by = y + 26;
      context.fillStyle = 'rgba(0,0,0,0.55)';
      context.fillRect(bx - 6, by - 2, bw + 12, 34);
      text('SPRINT', bx, by + 11, 12, PALETTE.text, 'left', true);
      context.fillStyle = 'rgba(0,0,0,0.55)';
      context.fillRect(bx, by + 16, bw, 13);
      context.fillStyle = active.stamina > 30 ? '#7ee787' : '#ff8fa3';
      context.fillRect(bx, by + 16, bw * (active.stamina / 100), 13);
      context.strokeStyle = 'rgba(255,255,255,0.35)';
      context.lineWidth = 1;
      context.strokeRect(bx, by + 16, bw, 13);
    }
    if (state.lastEvent) {
      text(state.lastEvent, FIELD.width / 2, y + h + 26, 18, PALETTE.gold, 'center', true);
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 34 + 64;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8,20,14,0.92)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.gold;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 66, 44, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 118 + index * 34, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 28, 22, PALETTE.gold, 'center', true);
  }

  function drawField(state, active, now) {
    drawStands(state, now);
    drawPitch();
    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) drawPlayer(p, p === active, now);
    drawBall(state);
  }

  /** Paint one frame: the pitch, then the HUD or a panel for the screen. */
  function draw(state, screen, best, active) {
    const now = performance.now();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawField(state, null, now);
      // The cover must already show the scoreboard and clock, so draw it
      // above the title panel (the panel sits lower on the pitch).
      drawScoreboard(state, null);
      drawPanel('DERBY NUSANTARA', [
        'Merapi Reds  vs  Samudra Blues  —  5-a-side soccer',
        'WASD / arrows to run  •  Shift to sprint (stamina)',
        'Space to shoot (aim with the mouse)  •  X to pass',
        'Click the pitch to run there  •  P pause  •  M mute',
        '1 / 2 / 3 — match length: 60 s / 120 s / 180 s',
      ], 'Press Enter or click to kick off', HOME.colour);
      return;
    }
    drawField(state, active, now);
    drawScoreboard(state, active);
    if (state.phase === 'celebrate' && state.celebration) {
      const c = state.celebration;
      const team = c.team === 'home' ? HOME : AWAY;
      const big = 64 + Math.sin(now / 130) * 5;
      text('GOAL!', FIELD.width / 2, FIELD.height / 2 - 130, big, PALETTE.gold, 'center', true);
      text(`${c.scorerName}  #${c.scorerNum}  —  ${team.name}`, FIELD.width / 2, FIELD.height / 2 - 92, 26, '#ffffff', 'center', true);
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The crowd waits. The clock waits.', ''], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const winner = state.scoreHome === state.scoreAway
        ? 'Honours even — a derby draw'
        : `${state.scoreHome > state.scoreAway ? HOME.name : AWAY.name} win the derby`;
      const possTotal = Math.max(1, state.stats.possHome + state.stats.possAway);
      const possHome = Math.round((state.stats.possHome / possTotal) * 100);
      drawPanel('FULL TIME', [
        `${HOME.short} ${state.scoreHome} — ${state.scoreAway} ${AWAY.short}    •    ${winner}`,
        `Shots  ${state.stats.shotsHome} — ${state.stats.shotsAway}      Saves  ${state.stats.savesHome} — ${state.stats.savesAway}`,
        `Possession  ${possHome}% — ${100 - possHome}%`,
      ], 'Press Enter or click for a rematch', AWAY.colour);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, clockText };
}
