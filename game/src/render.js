// The renderer: one canvas, scaled to the window, painted from the world state and the
// screen. The HUD is always the same arcade strip: score across the top, lives in the top
// left corner, wave number in the top right corner. Screens: title, play, paused, game over.

import { FIELD, FONT, PALETTE, PLAYER } from './config.js';
import { KIND_MITE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  // The starfield is fixed per page load: three layers drifting down at different speeds.
  const stars = [];
  {
    let s = 1234567;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 130; i += 1) {
      stars.push({ x: rnd() * FIELD.width, y: rnd() * FIELD.height, size: 0.6 + rnd() * 1.8, speed: 12 + rnd() * 46, tw: rnd() * Math.PI * 2 });
    }
  }
  // Two soft nebula blobs, fixed per page load.
  const nebulae = [
    { x: 260, y: 150, r: 330, colour: '27,42,82' },
    { x: 1050, y: 520, r: 380, colour: '58,27,77' },
    { x: 980, y: 110, r: 220, colour: '20,60,66' },
  ];

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    const width = Math.round(FIELD.width * scale);
    const height = Math.round(FIELD.height * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    return scale;
  }

  function drawBackground(time) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, `rgba(${n.colour},0.55)`);
      g.addColorStop(1, `rgba(${n.colour},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const star of stars) {
      const y = (star.y + time * star.speed) % FIELD.height;
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.5 + star.tw));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(star.x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(x, y, angle, colour, trim, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(13, 12);
    ctx.lineTo(5, 8);
    ctx.lineTo(-5, 8);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(5, 6);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    // Engine glow.
    ctx.fillStyle = 'rgba(255, 190, 80, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-4, 10);
    ctx.lineTo(0, 18 + Math.random() * 4);
    ctx.lineTo(4, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawShard(foe) {
    ctx.save();
    ctx.translate(foe.x, foe.y);
    ctx.rotate(foe.angle);
    ctx.fillStyle = PALETTE.shardDark;
    ctx.strokeStyle = PALETTE.shard;
    ctx.lineWidth = 2;
    const r = foe.radius;
    ctx.beginPath();
    // A jagged rock: the seed fixes its outline.
    const points = 7;
    for (let i = 0; i < points; i += 1) {
      const a = (i / points) * Math.PI * 2;
      const wobble = 0.72 + 0.28 * Math.abs(Math.sin(foe.seed * 91 + i * 2.7));
      const px = Math.cos(a) * r * wobble;
      const py = Math.sin(a) * r * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 220, 180, 0.35)';
    ctx.beginPath();
    ctx.arc(-r * 0.25, -r * 0.3, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMite(foe, time) {
    ctx.save();
    ctx.translate(foe.x, foe.y);
    const r = foe.radius;
    ctx.fillStyle = PALETTE.mite;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b0a1c';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    // A pulsing eye.
    const pulse = 0.6 + 0.4 * Math.sin(time * 6 + foe.phase);
    ctx.fillStyle = `rgba(255, 240, 120, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Spikes.
    ctx.strokeStyle = PALETTE.mite;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + foe.phase * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
      ctx.lineTo(Math.cos(a) * (r + 7), Math.sin(a) * (r + 7));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCore(core, time) {
    const bob = Math.sin(time * 3 + core.phase) * 2;
    const glow = ctx.createRadialGradient(core.x, core.y + bob, 0, core.x, core.y + bob, core.radius * 2.6);
    glow.addColorStop(0, 'rgba(242, 201, 76, 0.5)');
    glow.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(core.x - core.radius * 3, core.y + bob - core.radius * 3, core.radius * 6, core.radius * 6);
    ctx.save();
    ctx.translate(core.x, core.y + bob);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = PALETTE.core;
    ctx.fillRect(-core.radius * 0.62, -core.radius * 0.62, core.radius * 1.24, core.radius * 1.24);
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(-core.radius * 0.3, -core.radius * 0.3, core.radius * 0.6, core.radius * 0.6);
    ctx.restore();
  }

  function drawHud(state, best) {
    // Score across the top, centred.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('SCORE', FIELD.width / 2, 12);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 30);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText(`BEST ${String(best).padStart(6, '0')}`, FIELD.width / 2, 64);
    }

    // Lives in the top left corner, as little ships.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('SHIPS', 20, 12);
    for (let i = 0; i < state.lives; i += 1) {
      drawShip(38 + i * 30, 48, 0, PALETTE.player, PALETTE.playerTrim, 0.85);
    }

    // Wave number in the top right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('WAVE', FIELD.width - 20, 12);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(String(state.wave), FIELD.width - 20, 30);

    // The wave banner, fading in the middle of the screen.
    if (state.waveBanner > 0) {
      const alpha = Math.min(1, state.waveBanner);
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.core;
      ctx.font = `800 44px ${FONT}`;
      ctx.fillText(`WAVE ${state.wave}`, FIELD.width / 2, 250);
      ctx.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, hint) {
    ctx.fillStyle = 'rgba(7, 10, 20, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.core;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText(title, FIELD.width / 2, 150);
    let y = 250;
    for (const line of lines) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `400 22px ${FONT}`;
      ctx.fillText(line, FIELD.width / 2, y);
      y += 36;
    }
    if (hint) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 20px ${FONT}`;
      ctx.fillText(hint, FIELD.width / 2, y + 30);
    }
  }

  function draw(state, screen, best) {
    fit();
    const time = state.time;
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * 10 * state.shake, (Math.random() - 0.5) * 10 * state.shake);
    }
    drawBackground(time);

    for (const bolt of state.bolts) {
      if (!bolt.active) continue;
      ctx.fillStyle = PALETTE.bolt;
      ctx.beginPath();
      ctx.ellipse(bolt.x, bolt.y, 3, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const core of state.cores) {
      if (core.active) drawCore(core, time);
    }
    for (const foe of state.foes) {
      if (!foe.active) continue;
      if (foe.kind === KIND_MITE) drawMite(foe, time);
      else drawShard(foe);
    }
    for (const p of state.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // The drone, blinking while invulnerable.
    const player = state.player;
    if (screen !== SCREEN_OVER && !(player.invuln > 0 && Math.floor(time * 12) % 2 === 0)) {
      const tilt = player.vx / PLAYER.speed * 0.35;
      drawShip(player.x, player.y, tilt, PALETTE.player, PALETTE.playerTrim, 1);
    }

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(7, 10, 20, 0.45)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = PALETTE.core;
      ctx.font = `800 76px ${FONT}`;
      ctx.fillText('VOID SALVAGE', FIELD.width / 2, 140);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `400 24px ${FONT}`;
      ctx.fillText('Fly the salvage drone through the debris field.', FIELD.width / 2, 240);
      ctx.fillText('Blast mites and shards, grab the golden cores —', FIELD.width / 2, 276);
      ctx.fillText('cores pay 25, kills pay 10–15, and every wave falls faster.', FIELD.width / 2, 312);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 20px ${FONT}`;
      ctx.fillText('ARROWS or WASD to fly  •  SPACE or CLICK to fire  •  P to pause', FIELD.width / 2, 380);
      if (best > 0) {
        ctx.fillStyle = PALETTE.text;
        ctx.font = `700 22px ${FONT}`;
        ctx.fillText(`BEST  ${String(best).padStart(6, '0')}`, FIELD.width / 2, 430);
      }
      ctx.fillStyle = PALETTE.player;
      ctx.font = `700 26px ${FONT}`;
      const blink = Math.floor(time * 2) % 2 === 0;
      if (blink) ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 500);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The debris waits for no one — except now.'], 'Press P or Space to keep flying');
    } else if (screen === SCREEN_OVER) {
      drawPanel('GAME OVER', [
        `FINAL SCORE  ${String(state.score).padStart(6, '0')}`,
        `WAVE REACHED  ${state.wave}`,
        best > state.score ? `BEST  ${String(best).padStart(6, '0')}` : 'NEW BEST SCORE!',
      ], 'Press Space or click to fly again');
    }
    ctx.restore();
  }

  return { draw };
}
