// Race rules and arcade physics. No rendering here, so it can run in Node.
import { at, nearest, track, SAMPLES, ROAD_HALF, COAST, INNER_WALL, SEA_WALL } from './track.js';

export const LAPS = 3;
const TOP = 46;
const BOOST_TOP = 66;
const L = track.length;

export const RIVALS = [
  { name: 'Coral', color: '#e8503a', pace: 47, lane: -4 },
  { name: 'Lemon', color: '#f5b92e', pace: 48.5, lane: 4 },
  { name: 'Sand', color: '#c9a58f', pace: 50, lane: 0 },
];

const RAMPS = [0.22, 0.55, 0.81].map((f) => ({ s: f * L, d: 0 }));
const NITRO = [0.1, 0.3, 0.45, 0.66, 0.9].map((f, i) => ({ s: f * L, d: [-4, 4, 0][i % 3] }));
const BALLS = [0.16, 0.38, 0.6, 0.73, 0.95].map((f, i) => ({ s: f * L, d: [5, -5, 3, -3, 0][i] }));

export const ITEMS = ['shield', 'coconut', 'rocket'];
const CRATES = [0.06, 0.34, 0.5, 0.7, 0.86].map((f, i) => ({ s: f * L, d: [-5, 0, 5, -2, 3][i] }));
const CONES = [[0.13, 5], [0.42, -5], [0.77, 5]].flatMap(([f, d]) =>
  [0, 1, 2].map((k) => ({ s: f * L + k * 5, d: d + (k - 1) * Math.sign(d) * 1.2 }))
);
const OILS = [[0.26, -3], [0.48, 4], [0.69, -4], [0.92, 3]].map(([f, d]) => ({ s: f * L, d }));
const CRABS = [0.19, 0.58, 0.83].map((f, i) => ({ s: f * L, phase: i * 2.1 }));

export function createRace() {
  const start = at(-14, 2.5);
  return {
    time: 0,
    finished: false,
    place: 4,
    player: {
      x: start.x,
      z: start.z,
      y: 0,
      vy: 0,
      heading: start.heading,
      speed: 0,
      slide: 0,
      steer: 0,
      index: nearest(start.x, start.z, SAMPLES - 8),
      dist: -14,
      d: 2.5,
      nitro: 1,
      boost: 0,
      item: null,
      shield: 0,
      rocket: 0,
      spin: 0,
    },
    shots: [],
    crates: CRATES.map((c) => ({ ...c, ...at(c.s, c.d), wait: 0 })),
    cones: CONES.map((c) => ({ ...c, ...at(c.s, c.d), y: 0, vx: 0, vy: 0, vz: 0, wait: 0 })),
    oils: OILS.map((o) => ({ ...o, ...at(o.s, o.d) })),
    crabs: CRABS.map((c) => ({ ...c, ...at(c.s, 0), wait: 0 })),
    rivals: RIVALS.map((r, i) => ({ ...r, dist: -4 - i * 7, speed: 0, d: r.lane, stun: 0 })),
    ramps: RAMPS,
    nitro: NITRO.map((n) => ({ ...n, ...at(n.s, n.d), wait: 0 })),
    balls: BALLS.map((b) => ({ ...b, ...at(b.s, b.d), y: 0, vx: 0, vy: 0, vz: 0, wait: 0 })),
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Advances the race by dt seconds. input = { gas, brake, steer (-1..1), boost }.
 * Returns the list of things that happened, for sounds and effects.
 */
export function step(race, input, dt) {
  const events = [];
  const p = race.player;
  if (!race.finished) race.time += dt;
  const gas = input.gas && !race.finished;
  const grounded = p.y <= 0;

  if (input.boost && p.nitro > 0 && p.boost <= 0 && !race.finished) {
    p.nitro -= 1;
    p.boost = 2.2;
    events.push('boost');
  }
  p.boost = Math.max(0, p.boost - dt);
  p.shield = Math.max(0, p.shield - dt);
  p.rocket = Math.max(0, p.rocket - dt);
  p.spin = Math.max(0, p.spin - dt);
  const safe = p.shield > 0 || p.rocket > 0;

  if (input.use && p.item && !race.finished) {
    if (p.item === 'shield') p.shield = 7;
    else if (p.item === 'rocket') {
      p.rocket = 2.6;
      p.spin = 0;
    } else race.shots.push({ dist: p.dist + 4, d: p.d, life: 3 });
    events.push(p.item);
    p.item = null;
  }

  // Sand is slower than tarmac and water slower still.
  const off = Math.abs(p.d) > ROAD_HALF + 1;
  const wet = p.d > COAST;
  const limit = p.rocket > 0 ? 72 : p.boost > 0 ? BOOST_TOP : wet ? 16 : off ? 28 : TOP;

  if (p.rocket > 0) p.speed += 90 * dt;
  else if (input.brake && !race.finished) p.speed -= 48 * dt;
  else if (p.boost > 0) p.speed += 55 * dt;
  else if (gas) p.speed += 24 * (1 - (p.speed / TOP) * 0.6) * dt;
  else p.speed -= 12 * dt;
  if (grounded && p.speed > limit) p.speed = Math.max(limit, p.speed - 40 * dt);
  p.speed = clamp(p.speed, 0, 72);

  // The rocket drives itself; oil takes the steering away for a moment.
  let wheel = p.spin > 0 ? 0 : input.steer;
  if (p.rocket > 0) {
    const goal = at(p.dist + 8 + p.speed * 0.3);
    const want = Math.atan2(goal.x - p.x, goal.z - p.z);
    wheel = -3 * Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading));
  }
  p.steer += (clamp(wheel, -1, 1) - p.steer) * Math.min(1, dt * 9);
  const grip = clamp(p.speed / 14, 0, 1) * (grounded ? 1 : 0.35);
  p.heading -= p.steer * 2.1 * grip * dt;
  // The tail steps out a little in fast corners, then settles.
  p.slide += (p.steer * p.speed * 0.12 - p.slide) * Math.min(1, dt * 3.5);

  // Right-hand vector is (-cos h, sin h); sliding goes to the outside of a turn.
  p.x += (Math.sin(p.heading) * p.speed + Math.cos(p.heading) * p.slide) * dt;
  p.z += (Math.cos(p.heading) * p.speed - Math.sin(p.heading) * p.slide) * dt;

  if (p.y > 0 || p.vy > 0) {
    p.vy -= 34 * dt;
    p.y += p.vy * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      events.push('land');
    }
  }

  const index = nearest(p.x, p.z, p.index);
  let delta = index - p.index;
  if (delta > SAMPLES / 2) delta -= SAMPLES;
  if (delta < -SAMPLES / 2) delta += SAMPLES;
  const before = p.dist;
  p.index = index;
  const point = track.points[index];
  p.d = (p.x - point.x) * point.nx + (p.z - point.z) * point.nz;
  const along = (p.x - point.x) * point.tx + (p.z - point.z) * point.tz;
  // Progress comes from the position itself, so it stays exact over many laps.
  const lapBase = Math.round((before + delta * track.step - (index * track.step + along)) / L) * L;
  p.dist = lapBase + index * track.step + along;

  const held = clamp(p.d, INNER_WALL, SEA_WALL);
  if (held !== p.d) {
    p.x += point.nx * (held - p.d);
    p.z += point.nz * (held - p.d);
    p.d = held;
    p.speed *= 1 - 1.5 * dt;
  }

  const lapS = ((p.dist % L) + L) % L;
  const crossed = (s) => Math.abs(((lapS - s + L * 1.5) % L) - L / 2);
  if (p.y <= 0 && p.speed > 22 && race.ramps.some((r) => crossed(r.s) < 2 && Math.abs(p.d - r.d) < 5)) {
    p.vy = 8 + p.speed * 0.07;
    p.y = 0.01;
    events.push('jump');
  }

  for (const n of race.nitro) {
    n.wait = Math.max(0, n.wait - dt);
    if (!n.wait && p.y < 2 && Math.hypot(p.x - n.x, p.z - n.z) < 3.4) {
      n.wait = 6;
      p.nitro = Math.min(3, p.nitro + 1);
      events.push('nitro');
    }
  }

  for (const b of race.balls) {
    if (b.wait) {
      b.wait = Math.max(0, b.wait - dt);
      b.vy -= 30 * dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y = Math.max(0, b.y + b.vy * dt);
      if (!b.wait) Object.assign(b, at(b.s, b.d), { y: 0, vx: 0, vy: 0, vz: 0 });
    } else if (p.y < 2 && Math.hypot(p.x - b.x, p.z - b.z) < 3) {
      b.wait = 5;
      b.vx = Math.sin(p.heading) * p.speed * 1.2;
      b.vz = Math.cos(p.heading) * p.speed * 1.2;
      b.vy = 14;
      p.speed *= 0.82;
      events.push('bump');
    }
  }

  const touching = (o, radius) => p.y < 1.5 && Math.hypot(p.x - o.x, p.z - o.z) < radius;

  for (const c of race.crates) {
    c.wait = Math.max(0, c.wait - dt);
    if (!c.wait && !p.item && touching(c, 3.4)) {
      c.wait = 6;
      p.item = ITEMS[Math.floor(Math.random() * ITEMS.length)];
      events.push('crate');
    }
  }

  for (const c of race.cones) {
    if (c.wait) {
      c.wait = Math.max(0, c.wait - dt);
      c.vy -= 30 * dt;
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.y = Math.max(0, c.y + c.vy * dt);
      if (!c.wait) Object.assign(c, at(c.s, c.d), { y: 0, vx: 0, vy: 0, vz: 0 });
    } else if (touching(c, 2.2)) {
      c.wait = 5;
      c.vx = Math.sin(p.heading) * p.speed * 0.8 + (Math.random() - 0.5) * 20;
      c.vz = Math.cos(p.heading) * p.speed * 0.8 + (Math.random() - 0.5) * 20;
      c.vy = 11;
      if (!safe) p.speed *= 0.88;
      events.push('bump');
    }
  }

  for (const o of race.oils) {
    if (!safe && p.spin <= 0 && touching(o, 3)) {
      p.spin = 1;
      p.speed *= 0.75;
      events.push('oil');
    }
  }

  for (const c of race.crabs) {
    c.wait = Math.max(0, c.wait - dt);
    c.d = Math.sin(race.time * 0.9 + c.phase) * (ROAD_HALF - 1);
    Object.assign(c, at(c.s, c.d));
    if (!c.wait && touching(c, 2.4)) {
      c.wait = 4;
      if (!safe) p.speed *= 0.55;
      events.push('crab');
    }
  }

  for (const shot of race.shots) {
    shot.life -= dt;
    shot.dist += 95 * dt;
    // Home in on the closest rival still ahead of the coconut.
    const target = race.rivals
      .filter((r) => r.dist > shot.dist - 3 && !r.stun)
      .sort((a, b) => a.dist - b.dist)[0];
    if (target) shot.d += clamp(target.d - shot.d, -20 * dt, 20 * dt);
    if (target && target.dist - shot.dist < 3) {
      target.stun = 2.2;
      shot.life = 0;
      events.push('hit');
    }
    Object.assign(shot, at(shot.dist, shot.d));
  }
  race.shots = race.shots.filter((shot) => shot.life > 0);

  for (const r of race.rivals) {
    r.stun = Math.max(0, r.stun - dt);
    const gap = r.dist - p.dist;
    // Gentle catch-up keeps the pack close without making it unbeatable.
    const band = gap > 70 ? 0.93 : gap < -30 ? 1.2 : 1;
    const bend = Math.min(at(r.dist + 12).curve * 3, 0.11);
    const target = r.stun ? 12 : r.pace * (1 - bend) * band;
    r.speed += clamp(target - r.speed, -(r.stun ? 90 : 30) * dt, 21 * dt);
    r.dist += r.speed * dt;
    r.d = r.lane + Math.sin(r.dist * 0.02 + r.lane) * 2;

    const pos = at(r.dist, r.d);
    const dx = p.x - pos.x;
    const dz = p.z - pos.z;
    const apart = Math.hypot(dx, dz);
    if (p.y < 1.5 && apart < 3.4 && apart > 0.01) {
      p.x += (dx / apart) * (3.4 - apart);
      p.z += (dz / apart) * (3.4 - apart);
      if (!safe) p.speed *= 1 - 0.8 * dt;
      events.push('scrape');
    }
  }

  const place = 1 + race.rivals.filter((r) => r.dist > p.dist).length;
  if (!race.finished) {
    race.place = place;
    if (Math.floor(p.dist / L) > Math.max(0, Math.floor(before / L)) && p.dist < LAPS * L) events.push('lap');
    if (p.dist >= LAPS * L) {
      race.finished = true;
      events.push('finish');
    }
  }
  return events;
}

export const lapOf = (race) => clamp(Math.floor(race.player.dist / L) + 1, 1, LAPS);
