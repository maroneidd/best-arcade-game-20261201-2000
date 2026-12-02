// The world: one salvage drone in a debris field. Shards (tumbling rock) and mites (small
// hunter drones) fall from the top; cores drift down and are worth the most, so the risk is
// flying up into the debris to grab them. Bolts fly up. A wave lasts WAVE.seconds; each new
// wave spawns faster and falls faster, up to WAVE.max. Three lives; a hit costs one and grants
// a short invulnerability window. The world never reads input itself: step takes the steering
// vector and whether to fire, so the screenshot autopilot can drive it like a player.

import { BOLT, CORE, FIELD, LIVES, MITE, PLAYER, POOL_SIZE, SHARD, WAVE } from './config.js';

export const KIND_SHARD = 'shard';
export const KIND_MITE = 'mite';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;
export const EVENT_PICKUP = 8;
export const EVENT_KILL = 16;

function makePool() {
  const pool = [];
  for (let i = 0; i < POOL_SIZE; i += 1) pool.push({ active: false });
  return pool;
}

export function createWorld(random) {
  const state = {
    score: 0,
    lives: LIVES,
    wave: 1,
    time: 0,
    waveBanner: 0,
    player: { x: FIELD.width / 2, y: FIELD.height - 110, vx: 0, vy: 0, invuln: 0, cooldown: 0 },
    bolts: makePool(),
    foes: makePool(),
    cores: makePool(),
    particles: makePool(),
    shardTimer: 0.6,
    miteTimer: 1.6,
    coreTimer: 1.2,
    shake: 0,
    over: false,
  };

  function spawn(pool, fields) {
    for (let i = 0; i < pool.length; i += 1) {
      if (!pool[i].active) {
        Object.assign(pool[i], { active: true }, fields);
        return pool[i];
      }
    }
    return null;
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      spawn(state.particles, {
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        life: 0.45 + random() * 0.35, age: 0, colour, size: 2 + random() * 3,
      });
    }
  }

  function waveScale() {
    return Math.min(state.wave, WAVE.max);
  }

  function spawnShard() {
    const r = SHARD.minRadius + random() * (SHARD.maxRadius - SHARD.minRadius);
    spawn(state.foes, {
      kind: KIND_SHARD, x: r + random() * (FIELD.width - 2 * r), y: -r - 10,
      vx: (random() - 0.5) * 70, vy: SHARD.speed + (waveScale() - 1) * SHARD.speedPerWave + (random() - 0.5) * SHARD.speedJitter,
      radius: r, spin: (random() - 0.5) * 3, angle: random() * Math.PI * 2,
      phase: random() * Math.PI * 2, seed: random(),
    });
  }

  function spawnMite() {
    spawn(state.foes, {
      kind: KIND_MITE, x: MITE.radius + random() * (FIELD.width - 2 * MITE.radius), y: -MITE.radius - 10,
      vx: 0, vy: MITE.speed + (waveScale() - 1) * MITE.speedPerWave,
      radius: MITE.radius, spin: 0, angle: 0,
      phase: random() * Math.PI * 2, seed: random(),
    });
  }

  function spawnCore() {
    spawn(state.cores, {
      x: CORE.radius + random() * (FIELD.width - 2 * CORE.radius), y: -CORE.radius - 10,
      vx: (random() - 0.5) * 30, vy: CORE.speed,
      radius: CORE.radius, phase: random() * Math.PI * 2,
    });
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.time = 0;
    state.waveBanner = 0;
    state.player.x = FIELD.width / 2;
    state.player.y = FIELD.height - 110;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.invuln = 0;
    state.player.cooldown = 0;
    for (const pool of [state.bolts, state.foes, state.cores, state.particles]) {
      for (const item of pool) item.active = false;
    }
    state.shardTimer = 0.6;
    state.miteTimer = 1.6;
    state.coreTimer = 1.2;
    state.shake = 0;
    state.over = false;
  }

  /**
   * Advance one fixed step. `steer` is {x, y} in -1..1, `fire` whether a bolt is wanted.
   * `demo` runs the ambient drift behind the title screen (no spawns, no collisions).
   * Returns a bitmask of EVENT_* flags.
   */
  function step(dt, steer, fire, demo) {
    let events = 0;
    const player = state.player;
    state.time += dt;
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.shake > 0) state.shake -= dt;

    // Wave clock: a new wave every WAVE.seconds, announced with a banner.
    const wave = Math.min(Math.floor(state.time / WAVE.seconds) + 1, WAVE.max);
    if (wave !== state.wave) {
      state.wave = wave;
      state.waveBanner = 2.2;
      events |= EVENT_WAVE;
    }

    // The drone accelerates toward the steering input and glides to a stop.
    player.vx += steer.x * PLAYER.accel * dt;
    player.vy += steer.y * PLAYER.accel * dt;
    player.vx *= Math.pow(0.0015, dt);
    player.vy *= Math.pow(0.0015, dt);
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.speed) {
      player.vx = (player.vx / speed) * PLAYER.speed;
      player.vy = (player.vy / speed) * PLAYER.speed;
    }
    player.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, player.x + player.vx * dt));
    player.y = Math.min(FIELD.height - PLAYER.radius, Math.max(PLAYER.radius, player.y + player.vy * dt));
    if (player.invuln > 0) player.invuln -= dt;

    // Firing: one bolt per cooldown while the trigger is held.
    player.cooldown -= dt;
    if (fire && player.cooldown <= 0 && !demo) {
      player.cooldown = PLAYER.fireCooldown;
      spawn(state.bolts, {
        x: player.x, y: player.y - PLAYER.radius - 6, vx: 0, vy: -BOLT.speed, radius: BOLT.radius,
      });
    }

    if (!demo) {
      // Spawns quicken with the wave.
      const w = waveScale();
      state.shardTimer -= dt;
      if (state.shardTimer <= 0) {
        spawnShard();
        state.shardTimer = Math.max(SHARD.minInterval, SHARD.interval * Math.pow(SHARD.intervalScale, w - 1)) * (0.7 + random() * 0.6);
      }
      state.miteTimer -= dt;
      if (state.miteTimer <= 0) {
        spawnMite();
        state.miteTimer = Math.max(MITE.minInterval, MITE.interval * Math.pow(MITE.intervalScale, w - 1)) * (0.8 + random() * 0.5);
      }
      state.coreTimer -= dt;
      if (state.coreTimer <= 0) {
        spawnCore();
        state.coreTimer = CORE.interval + random() * CORE.intervalJitter;
      }
    }

    // Bolts fly up and die off the top.
    for (const bolt of state.bolts) {
      if (!bolt.active) continue;
      bolt.y += bolt.vy * dt;
      if (bolt.y < -20) bolt.active = false;
    }

    // Foes fall; mites sway side to side, shards tumble.
    for (const foe of state.foes) {
      if (!foe.active) continue;
      foe.phase += dt;
      if (foe.kind === KIND_MITE) foe.x += Math.sin(foe.phase * 2.2) * MITE.sway * dt;
      foe.x += foe.vx * dt;
      foe.y += foe.vy * dt;
      foe.angle += foe.spin * dt;
      if (foe.y - foe.radius > FIELD.height + 20 || foe.x < -60 || foe.x > FIELD.width + 60) foe.active = false;
    }

    // Cores drift down, bobbing.
    for (const core of state.cores) {
      if (!core.active) continue;
      core.phase += dt;
      core.x += Math.sin(core.phase * 2) * 18 * dt + core.vx * dt;
      core.y += core.vy * dt;
      if (core.y - core.radius > FIELD.height + 20) core.active = false;
    }

    // Sparks fade.
    for (const p of state.particles) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.02, dt);
      p.vy *= Math.pow(0.02, dt);
    }

    if (demo) return events;

    // Bolts against foes: a hit pays the foe's points and bursts it.
    for (const bolt of state.bolts) {
      if (!bolt.active) continue;
      for (const foe of state.foes) {
        if (!foe.active) continue;
        const dx = bolt.x - foe.x;
        const dy = bolt.y - foe.y;
        const reach = bolt.radius + foe.radius;
        if (dx * dx + dy * dy < reach * reach) {
          bolt.active = false;
          foe.active = false;
          const points = foe.kind === KIND_MITE ? MITE.points : SHARD.points;
          state.score += points;
          burst(foe.x, foe.y, foe.kind === KIND_MITE ? '#e5538a' : '#c96a4b', 14, 260);
          events |= EVENT_KILL;
          break;
        }
      }
    }

    // The drone against cores: a grab pays the core's points.
    for (const core of state.cores) {
      if (!core.active) continue;
      const dx = player.x - core.x;
      const dy = player.y - core.y;
      const reach = PLAYER.radius + core.radius + 4;
      if (dx * dx + dy * dy < reach * reach) {
        core.active = false;
        state.score += CORE.points;
        burst(core.x, core.y, '#f2c94c', 10, 180);
        events |= EVENT_PICKUP;
      }
    }

    // The drone against foes: a hit costs a life, unless invulnerable.
    if (player.invuln <= 0) {
      for (const foe of state.foes) {
        if (!foe.active) continue;
        const dx = player.x - foe.x;
        const dy = player.y - foe.y;
        const reach = PLAYER.radius + foe.radius - 4;
        if (dx * dx + dy * dy < reach * reach) {
          foe.active = false;
          state.lives -= 1;
          state.shake = 0.35;
          player.invuln = PLAYER.invulnerable;
          player.vx = 0;
          player.vy = 0;
          burst(player.x, player.y, '#5ee6c8', 22, 340);
          events |= EVENT_HIT;
          if (state.lives <= 0) {
            state.over = true;
            events |= EVENT_OVER;
          }
          break;
        }
      }
    }

    return events;
  }

  return { state, reset, step };
}
