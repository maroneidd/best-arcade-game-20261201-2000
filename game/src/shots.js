// The screenshot scenes behind ?shot=title|play|wave|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot, so
// the frame is what a real game looks like and the same seed always gives the same frame.
// The autopilot flies toward the lowest core when the way is clear, otherwise keeps clear
// of the nearest foe and fires the whole time.

import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 22;
const WAVE_SECONDS = 58;
const END_LIMIT_SECONDS = 600;
/** How far ahead, in seconds, the autopilot checks each way it could move. */
const HORIZON_GOOD = 0.8;
const HORIZON_END = 0.22;
const SAMPLE = 1 / 30;

/** Seconds until moving with `steer` runs the drone into a foe; Infinity when it never does. */
function timeToHit(state, steer, horizon) {
  const player = state.player;
  let x = player.x;
  let y = player.y;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, x + steer.x * PLAYER.speed * t * 0.2));
    y = Math.min(FIELD.height - PLAYER.radius, Math.max(PLAYER.radius, y + steer.y * PLAYER.speed * t * 0.2));
    for (const foe of state.foes) {
      if (!foe.active) continue;
      const fy = foe.y + foe.vy * t;
      const dx = foe.x - x;
      const dy = fy - y;
      const reach = foe.radius + PLAYER.radius;
      if (dx * dx + dy * dy < reach * reach) return t;
    }
  }
  return Infinity;
}

/** The steering the autopilot wants: toward the lowest core, or up the middle; then the safest near it. */
function autopilot(state, horizon) {
  const player = state.player;
  let core = null;
  for (const item of state.cores) {
    if (item.active && (core === null || item.y > core.y)) core = item;
  }
  const targetX = core === null ? FIELD.width / 2 : core.x;
  const targetY = core === null ? FIELD.height - 200 : core.y;
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const wanted = {
    x: Math.abs(dx) > 12 ? Math.sign(dx) : 0,
    y: Math.abs(dy) > 12 ? Math.sign(dy) : 0,
  };
  const candidates = [
    wanted,
    { x: wanted.x, y: 0 },
    { x: 0, y: wanted.y },
    { x: -wanted.x, y: 0 },
    { x: 0, y: -1 },
    { x: 0, y: 1 },
    { x: 0, y: 0 },
  ];
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (const c of candidates) {
    const t = timeToHit(state, c, horizon);
    if (t > bestTime) {
      bestTime = t;
      best = c;
    }
  }
  return best;
}

/**
 * Set `world` to the named scene (title, play, wave or end; any other name is title) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 1240 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_GOOD;
  for (let i = 0; i < limit / STEP; i += 1) {
    if (world.step(STEP, autopilot(world.state, horizon), true, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: Math.max(1240, world.state.score) };
}
