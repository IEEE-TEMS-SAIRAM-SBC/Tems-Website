// Everything you see: the island, the cars, particles and the chase camera.
import * as THREE from 'three';
import { at, track, ROAD_HALF, COAST } from './track.js';
import { LIVERIES, RIVAL_LIVERIES } from './liveries.js';

const AZURE = '#0a48ad';
const WHITE = '#ffffff';
const SANDSTONE = '#eadbd3';
const INK = '#0b1b3a';

const materials = new Map();
const mat = (color) => {
  if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true }));
  return materials.get(color);
};

function mesh(geometry, color, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geometry, typeof color === 'string' ? mat(color) : color);
  m.position.set(x, y, z);
  parent?.add(m);
  return m;
}
const box = (w, h, d, color, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), color, x, y, z, parent);

// Repeatable scatter so the island looks the same on every visit.
let seed = 7;
const rand = (lo = 0, hi = 1) => {
  seed = (seed * 16807) % 2147483647;
  return lo + (seed / 2147483647) * (hi - lo);
};

/** A flat strip following the track between two sideways offsets. */
function ribbon(from, to, y, colorAt) {
  const positions = [];
  const colors = [];
  const color = new THREE.Color();
  const n = track.points.length;
  for (let i = 0; i < n; i++) {
    const a = track.points[i];
    const b = track.points[(i + 1) % n];
    const quad = [
      [a, from], [a, to], [b, from],
      [b, from], [a, to], [b, to],
    ];
    color.set(colorAt(i));
    for (const [p, d] of quad) {
      positions.push(p.x + p.nx * d, y, p.z + p.nz * d);
      colors.push(color.r, color.g, color.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

/** A round racing number, drawn to a canvas. */
function numberPlate(number, ink) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(64, 64, 60, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = ink;
  g.stroke();
  g.fillStyle = '#0b1b3a';
  g.font = '900 70px Figtree, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(number, 64, 69);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: texture, transparent: true });
}

/** The paint job: patterns sit just proud of the bodywork. */
function paint(chassis, { accent, trim, pattern }) {
  for (const side of [-1, 1]) {
    if (pattern === 'twin') box(0.16, 0.04, 3.3, accent, side * 0.28, 0.89, -0.1, chassis);
    for (let i = 0; i < 4; i++) {
      if (pattern === 'checker') box(0.04, 0.2, 0.4, i % 2 ? accent : trim, side * 1.17, 0.5 + (i % 2) * 0.18, 0.2 - i * 0.4, chassis);
      if (pattern === 'flames') {
        const flame = mesh(new THREE.ConeGeometry(0.11, 1.2 - i * 0.2, 3), i % 2 ? trim : accent, side * 1.17, 0.4 + i * 0.11, -0.3 - i * 0.1, chassis);
        flame.rotation.x = -Math.PI / 2;
      }
    }
    if (pattern === 'stripe') box(0.04, 0.12, 1.7, trim, side * 1.17, 0.55, -0.4, chassis);
  }
  if (pattern !== 'twin') box(0.4, 0.04, 3.3, accent, 0, 0.89, -0.1, chassis);
}

function makeCar(livery) {
  const { body, accent, trim, number } = livery;
  const car = new THREE.Group();
  const chassis = new THREE.Group();
  car.add(chassis);
  box(1.2, 0.5, 3.4, body, 0, 0.62, -0.1, chassis);
  const nose = mesh(new THREE.CylinderGeometry(0.18, 0.55, 1.8, 4), body, 0, 0.6, 2.3, chassis);
  nose.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  box(2.8, 0.12, 0.7, accent, 0, 0.32, 3, chassis);
  box(2.5, 0.08, 0.3, trim, 0, 0.52, 2.75, chassis);
  paint(chassis, livery);
  // Shark fin, air intake, mirrors, exhausts, rain light and aerial.
  box(0.08, 0.7, 1.3, accent, 0, 1.3, -1.35, chassis);
  box(0.36, 0.22, 0.06, INK, 0, 1.18, -0.32, chassis);
  box(0.06, 0.8, 0.06, INK, 0.2, 1.35, 1.1, chassis);
  box(0.3, 0.2, 0.08, '#ff3b30', 0, 0.55, -1.86, chassis);
  const plate = numberPlate(number, trim === WHITE ? INK : trim);
  const onNose = mesh(new THREE.PlaneGeometry(0.62, 0.62), plate, 0, 0.93, 1.35, chassis);
  onNose.rotation.set(-Math.PI / 2, 0, Math.PI);
  const onTail = mesh(new THREE.PlaneGeometry(0.75, 0.75), plate, 0, 1.68, -2.1, chassis);
  onTail.rotation.set(-Math.PI / 2, 0, Math.PI);
  for (const side of [-1, 1]) {
    box(0.34, 0.18, 0.14, accent, side * 0.86, 1.05, 0.55, chassis);
    box(0.3, 0.06, 0.06, INK, side * 0.65, 1, 0.55, chassis);
    const pipe = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 8), '#8d94a8', side * 0.35, 0.75, -1.95, chassis);
    pipe.rotation.x = Math.PI / 2;
    const plateSide = mesh(new THREE.PlaneGeometry(0.42, 0.42), numberPlate(number, INK), side * 1.19, 0.56, -0.95, chassis);
    plateSide.rotation.y = (side * Math.PI) / 2;
    box(0.12, 0.5, 0.8, body, side * 1.4, 0.45, 3, chassis);
    box(0.6, 0.45, 1.7, body, side * 0.85, 0.55, -0.4, chassis);
    box(0.12, 1.1, 0.8, INK, side * 1.05, 1.1, -2.1, chassis);
  }
  box(2.3, 0.14, 0.75, accent, 0, 1.6, -2.1, chassis);
  box(2.3, 0.1, 0.3, trim, 0, 1.33, -2.2, chassis);
  box(0.5, 0.55, 1.1, body, 0, 1.05, -0.9, chassis);
  mesh(new THREE.SphereGeometry(0.34, 10, 8), accent, 0, 1.15, 0.15, chassis);
  box(0.1, 0.06, 0.6, trim, 0, 1.49, 0.15, chassis);
  box(0.5, 0.14, 0.12, INK, 0, 1.18, 0.46, chassis);
  const halo = mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 12, Math.PI), INK, 0, 1.2, 0.3, chassis);
  halo.rotation.x = Math.PI / 2.4;

  const wheels = [];
  const tyre = new THREE.CylinderGeometry(0.55, 0.55, 0.55, 14);
  const hub = new THREE.BoxGeometry(0.6, 0.12, 0.6);
  for (const [x, z, front] of [[-1.25, 1.9, true], [1.25, 1.9, true], [-1.3, -1.45, false], [1.3, -1.45, false]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.55, z);
    const spin = new THREE.Group();
    const t = mesh(tyre, INK, 0, 0, 0, spin);
    t.rotation.z = Math.PI / 2;
    const h = mesh(hub, WHITE, 0, 0, 0, spin);
    h.rotation.z = Math.PI / 2;
    const ring = mesh(new THREE.TorusGeometry(0.38, 0.05, 6, 16), trim, Math.sign(x) * 0.3, 0, 0, spin);
    ring.rotation.y = Math.PI / 2;
    pivot.add(spin);
    car.add(pivot);
    box(Math.abs(x), 0.1, 0.18, INK, x / 2, 0.55, z, car);
    wheels.push({ pivot, spin, front });
  }

  const flame = mesh(
    new THREE.ConeGeometry(0.35, 1.8, 8),
    new THREE.MeshBasicMaterial({ color: '#ffb43a', transparent: true, opacity: 0.9 }),
    0, 0.65, -2.9, chassis
  );
  flame.rotation.x = -Math.PI / 2;
  flame.visible = false;

  const shadow = mesh(
    new THREE.CircleGeometry(2, 20),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.25, depthWrite: false }),
    0, 0.12, 0
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.95, 1.6, 1);
  return { car, chassis, wheels, flame, shadow };
}

function buildIsland(scene) {
  const coast = track.points.map((p) => new THREE.Vector2(p.x + p.nx * COAST, -(p.z + p.nz * COAST)));
  const land = mesh(new THREE.ShapeGeometry(new THREE.Shape(coast)), '#f1d9b5', 0, 0, 0, scene);
  land.rotation.x = -Math.PI / 2;

  scene.add(ribbon(COAST - 6, COAST, 0.02, () => '#d9b98f'));
  scene.add(ribbon(-ROAD_HALF, ROAD_HALF, 0.05, (i) => (i % 2 ? '#59647a' : '#5c677d')));
  const curb = (i) => (Math.floor(i / 3) % 2 ? WHITE : AZURE);
  scene.add(ribbon(ROAD_HALF, ROAD_HALF + 1.4, 0.08, curb));
  scene.add(ribbon(-ROAD_HALF - 1.4, -ROAD_HALF, 0.08, curb));
  for (let i = 0; i < track.points.length; i += 8) {
    const p = track.points[i];
    const dash = box(0.35, 0.02, 3.4, WHITE, p.x, 0.08, p.z, scene);
    dash.rotation.y = p.heading;
  }

  const foam = ribbon(COAST - 0.5, COAST + 2.6, -0.05, () => WHITE);
  foam.material.transparent = true;
  scene.add(foam);

  // Start line and gantry.
  const line = at(0);
  const gantry = new THREE.Group();
  gantry.position.set(line.x, 0, line.z);
  gantry.rotation.y = line.heading;
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 2; j++) box(1.5, 0.02, 1.2, (i + j) % 2 ? WHITE : INK, -8.25 + i * 1.5, 0.1, j * 1.2, gantry);
  }
  for (const side of [-1, 1]) box(0.9, 10, 0.9, WHITE, side * 11, 5, 0, gantry);
  box(23, 2.2, 0.6, AZURE, 0, 9.4, 0, gantry);
  for (let i = -4; i <= 4; i++) box(1, 1, 0.7, i % 2 ? WHITE : SANDSTONE, i * 2.2, 9.4, 0, gantry);
  scene.add(gantry);
}

/** Palms are instanced: one draw call for all trunks and one for all leaves. */
function buildPalms(scene) {
  const spots = [];
  for (let i = 0; i < 110; i++) {
    const seaSide = i % 3 === 0;
    const pos = at(rand(0, track.length), seaSide ? rand(14, COAST - 5) : rand(-45, -22));
    // Skip anything that would land on another stretch of road.
    if (track.points.some((p) => (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2 < 150)) continue;
    spots.push({ ...pos, height: rand(6, 10), lean: rand(-0.15, 0.15), phase: rand(0, 6) });
  }
  const trunk = new THREE.CylinderGeometry(0.22, 0.45, 1, 6).translate(0, 0.5, 0);
  const leaf = new THREE.ConeGeometry(0.9, 4.2, 4).rotateZ(-Math.PI / 2).translate(2.1, 0, 0).scale(1, 0.18, 1);
  const trunks = new THREE.InstancedMesh(trunk, mat('#9c6b45'), spots.length);
  const leaves = new THREE.InstancedMesh(leaf, mat('#2f9e66'), spots.length * 6);
  scene.add(trunks, leaves);
  const o = new THREE.Object3D();
  return (time) => {
    spots.forEach((s, i) => {
      const sway = Math.sin(time * 1.3 + s.phase) * 0.05;
      o.position.set(s.x, 0, s.z);
      o.rotation.set(0, 0, s.lean);
      o.scale.set(1, s.height, 1);
      o.updateMatrix();
      trunks.setMatrixAt(i, o.matrix);
      o.scale.set(1, 1, 1);
      for (let k = 0; k < 6; k++) {
        o.position.set(s.x - Math.sin(s.lean) * s.height, s.height, s.z);
        o.rotation.set(0, (k / 6) * Math.PI * 2 + s.phase, -0.38 + sway * (k % 2 ? 1 : 2), 'YZX');
        o.updateMatrix();
        leaves.setMatrixAt(i * 6 + k, o.matrix);
      }
    });
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
  };
}

function buildScenery(scene) {
  const clear = (x, z, gap) => !track.points.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < gap * gap);

  // A white village with blue domes on the hill in the middle of the island.
  for (let i = 0, built = 0; i < 400 && built < 60; i++) {
    const x = rand(-110, 120);
    const z = rand(-80, 80);
    if (!clear(x, z, 40)) continue;
    built++;
    const w = rand(5, 9);
    const h = rand(4, 9) + Math.max(0, 9 - Math.hypot(x, z) / 9);
    box(w, h, w, WHITE, x, h / 2, z, scene);
    box(1.2, 1.8, 0.1, AZURE, x, 1.4, z + w / 2 + 0.06, scene);
    if (built % 3 === 0) mesh(new THREE.SphereGeometry(w * 0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), AZURE, x, h, z, scene);
  }

  for (let i = 0; i < 70; i++) {
    const pos = at(rand(0, track.length), i % 2 ? rand(-30, -21) : rand(COAST - 2, COAST + 7));
    if (!clear(pos.x, pos.z, 17)) continue;
    const rock = mesh(new THREE.DodecahedronGeometry(rand(0.8, 2.4)), i % 4 ? '#b59a84' : '#8d8f9e', pos.x, 0.2, pos.z, scene);
    rock.rotation.set(rand(0, 3), rand(0, 3), 0);
  }

  for (let i = 0; i < 28; i++) {
    const pos = at((i / 28) * track.length + rand(0, 20), rand(15, COAST - 7));
    if (!clear(pos.x, pos.z, 13)) continue;
    box(0.2, 3.2, 0.2, WHITE, pos.x, 1.6, pos.z, scene);
    mesh(new THREE.ConeGeometry(2.6, 1.1, 8), ['#e8503a', AZURE, '#f5b92e'][i % 3], pos.x, 3.4, pos.z, scene);
    box(1.4, 0.15, 3, i % 2 ? SANDSTONE : WHITE, pos.x + 2, 0.2, pos.z + 1, scene);
  }
}

/** A small pool of puffs for dust, spray and tyre smoke. */
function particles(scene, count = 220) {
  const geometry = new THREE.IcosahedronGeometry(0.35, 0);
  const pool = Array.from({ length: count }, () => {
    const m = mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), 0, 0, 0, scene);
    m.visible = false;
    return { m, life: 0, max: 1, vx: 0, vy: 0, vz: 0 };
  });
  let next = 0;
  return {
    emit(x, y, z, color, spread = 3, rise = 3) {
      const p = pool[next++ % count];
      p.m.position.set(x, y, z);
      p.m.material.color.set(color);
      p.max = p.life = 0.45 + Math.random() * 0.4;
      p.vx = (Math.random() - 0.5) * spread;
      p.vy = Math.random() * rise;
      p.vz = (Math.random() - 0.5) * spread;
    },
    update(dt, eyePosition) {
      for (const p of pool) {
        p.life -= dt;
        p.m.visible = p.life > 0;
        if (!p.m.visible) continue;
        p.vy -= 6 * dt;
        p.m.position.x += p.vx * dt;
        p.m.position.y = Math.max(0.1, p.m.position.y + p.vy * dt);
        p.m.position.z += p.vz * dt;
        const k = p.life / p.max;
        // Puffs fade out near the camera so they never fill the screen.
        const near = Math.min(1, Math.max(0, (p.m.position.distanceTo(eyePosition) - 6) / 8));
        p.m.material.opacity = k * 0.8 * near;
        p.m.scale.setScalar(2 - k);
      }
    },
  };
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#a9d8f5');
  scene.fog = new THREE.Fog('#c7e4f6', 140, 520);
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 1200);

  scene.add(new THREE.HemisphereLight('#ffffff', '#d8b48c', 1.7));
  const sun = new THREE.DirectionalLight('#fff1d6', 1.6);
  sun.position.set(60, 90, 30);
  scene.add(sun);
  mesh(new THREE.SphereGeometry(22, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff3c4', fog: false }), 420, 170, 300, scene);

  const seaGeometry = new THREE.PlaneGeometry(1400, 1400, 90, 90).rotateX(-Math.PI / 2);
  mesh(seaGeometry, '#1673c9', 0, -0.9, 0, scene);
  const seaHeights = seaGeometry.attributes.position;

  buildIsland(scene);
  const swayPalms = buildPalms(scene);
  buildScenery(scene);

  const clouds = Array.from({ length: 12 }, () => {
    const cloud = new THREE.Group();
    for (let i = 0; i < 4; i++) mesh(new THREE.IcosahedronGeometry(rand(7, 13), 1), WHITE, i * 11, rand(-3, 3), rand(-4, 4), cloud);
    cloud.position.set(rand(-500, 500), rand(90, 140), rand(-500, 500));
    scene.add(cloud);
    return cloud;
  });

  const gulls = Array.from({ length: 9 }, (_, i) => {
    const gull = new THREE.Group();
    const wings = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      box(2, 0.08, 0.6, WHITE, side, 0, 0, pivot);
      gull.add(pivot);
      return { pivot, side };
    });
    scene.add(gull);
    return { gull, wings, r: rand(120, 260), y: rand(18, 34), phase: (i / 9) * Math.PI * 2 };
  });

  let player = makeCar(LIVERIES[0]);
  const rivals = RIVAL_LIVERIES.map(makeCar);
  for (const c of [player, ...rivals]) scene.add(c.car, c.shadow);

  const bubble = mesh(
    new THREE.IcosahedronGeometry(3.6, 1),
    new THREE.MeshBasicMaterial({ color: '#7fe9ff', transparent: true, opacity: 0.28, depthWrite: false }),
    0, 0, 0, scene
  );
  bubble.visible = false;

  const rampShape = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(3, 1.3)]);
  const rampGeometry = new THREE.ExtrudeGeometry(rampShape, { depth: 9, bevelEnabled: false })
    .rotateY(-Math.PI / 2)
    .translate(4.5, 0, 0);

  let props = null;
  const buildProps = (race) => {
    for (const r of race.ramps) {
      const pos = at(r.s, r.d);
      const ramp = mesh(rampGeometry, '#c98f5a', pos.x, 0.05, pos.z, scene);
      ramp.rotation.y = pos.heading;
      const stripe = box(9, 0.1, 0.5, WHITE, pos.x, 0.1, pos.z, scene);
      stripe.rotation.y = pos.heading;
    }
    const nitro = race.nitro.map(() => {
      const can = new THREE.Group();
      mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.6, 10), '#19c7d4', 0, 0, 0, can);
      mesh(new THREE.TorusGeometry(1.3, 0.12, 6, 20), WHITE, 0, 0, 0, can);
      scene.add(can);
      return can;
    });
    const balls = race.balls.map(() => {
      const ball = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const slice = new THREE.SphereGeometry(1.25, 4, 10, (i / 6) * Math.PI * 2, Math.PI / 3);
        mesh(slice, [WHITE, '#e8503a', AZURE][i % 3], 0, 0, 0, ball);
      }
      scene.add(ball);
      return ball;
    });
    const crates = race.crates.map(() => {
      const crate = new THREE.Group();
      box(1.8, 1.8, 1.8, '#f5b92e', 0, 0, 0, crate);
      for (const y of [-0.9, 0.9]) box(2, 0.22, 2, WHITE, 0, y, 0, crate);
      mesh(new THREE.OctahedronGeometry(0.7), AZURE, 0, 1.9, 0, crate);
      scene.add(crate);
      return crate;
    });
    const cones = race.cones.map(() => {
      const cone = new THREE.Group();
      box(1.3, 0.16, 1.3, INK, 0, 0.08, 0, cone);
      mesh(new THREE.ConeGeometry(0.55, 1.7, 10), '#ff7a1a', 0, 1, 0, cone);
      mesh(new THREE.CylinderGeometry(0.27, 0.36, 0.3, 10), WHITE, 0, 0.9, 0, cone);
      scene.add(cone);
      return cone;
    });
    for (const o of race.oils) {
      const slick = new THREE.MeshBasicMaterial({ color: '#15121f', transparent: true, opacity: 0.85 });
      for (const [dx, dz, r] of [[0, 0, 2.4], [1.6, 0.9, 1.3], [-1.4, -1.1, 1.1]]) {
        const puddle = mesh(new THREE.CircleGeometry(r, 14), slick, o.x + dx, 0.11 + r * 0.002, o.z + dz, scene);
        puddle.rotation.x = -Math.PI / 2;
      }
      const shine = mesh(new THREE.RingGeometry(0.7, 1, 16, 1, 0, 2.4), '#8a6bd1', o.x, 0.13, o.z, scene);
      shine.rotation.x = -Math.PI / 2;
    }
    const crabs = race.crabs.map(() => {
      const crab = new THREE.Group();
      const shell = mesh(new THREE.SphereGeometry(1.1, 10, 8), '#e8503a', 0, 0.9, 0, crab);
      shell.scale.set(1.25, 0.6, 1);
      const legs = [];
      for (const side of [-1, 1]) {
        mesh(new THREE.SphereGeometry(0.22, 8, 6), INK, side * 0.35, 1.7, 0.7, crab);
        box(0.12, 0.5, 0.12, '#e8503a', side * 0.35, 1.4, 0.7, crab);
        mesh(new THREE.DodecahedronGeometry(0.5), '#ff6a4d', side * 1.6, 1, 0.9, crab);
        for (let i = 0; i < 3; i++) legs.push(box(1, 0.14, 0.16, '#c63d2a', side * 1.4, 0.45, -0.6 + i * 0.5, crab));
      }
      scene.add(crab);
      return { crab, legs };
    });
    props = { nitro, balls, crates, cones, crabs };
  };

  const coconuts = Array.from({ length: 3 }, () => {
    const nut = mesh(new THREE.DodecahedronGeometry(0.95), '#6b4226', 0, 0, 0, scene);
    nut.visible = false;
    return nut;
  });

  const puffs = particles(scene);
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  let clock = 0;
  let shake = 0;
  let chasing = false;

  function placeCar(model, x, y, z, heading, speed, steer, dt) {
    model.car.position.set(x, y, z);
    model.car.rotation.y = heading;
    model.shadow.position.set(x, 0.12, z);
    model.shadow.rotation.z = heading;
    for (const w of model.wheels) {
      w.spin.rotation.x += (speed / 0.55) * dt;
      if (w.front) w.pivot.rotation.y = -steer * 0.45;
    }
    // Lean out of corners and jiggle with the engine.
    model.chassis.rotation.z = steer * Math.min(speed / 46, 1) * 0.08;
    model.chassis.position.y = Math.sin(clock * 40 + x) * 0.015;
  }

  return {
    setLivery(livery) {
      scene.remove(player.car, player.shadow);
      player = makeCar(livery);
      scene.add(player.car, player.shadow);
    },

    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },

    /** mode: 'idle' orbits the island, anything else chases the player. */
    render(race, mode, events, dt) {
      if (!props) buildProps(race);
      clock += dt;
      const p = race.player;

      for (let i = 0; i < seaHeights.count; i++) {
        const x = seaHeights.getX(i);
        const z = seaHeights.getZ(i);
        seaHeights.setY(i, Math.sin(x * 0.07 + clock * 1.6) * 0.3 + Math.cos(z * 0.09 + clock * 1.2) * 0.3);
      }
      seaHeights.needsUpdate = true;
      swayPalms(clock);
      for (const c of clouds) c.position.x = ((c.position.x + dt * 4 + 600) % 1200) - 600;
      for (const g of gulls) {
        const a = clock * 0.18 + g.phase;
        g.gull.position.set(Math.cos(a) * g.r, g.y + Math.sin(a * 5), Math.sin(a) * g.r);
        g.gull.rotation.y = -a;
        for (const w of g.wings) w.pivot.rotation.z = w.side * Math.sin(clock * 7 + g.phase) * 0.5;
      }

      placeCar(player, p.x, p.y, p.z, p.heading + p.slide * 0.012, p.speed, p.steer, dt);
      player.chassis.rotation.x = -p.vy * 0.02;
      player.flame.visible = p.boost > 0 || p.rocket > 0;
      player.flame.scale.set(p.rocket > 0 ? 2.2 : 1, (p.rocket > 0 ? 1.6 : 0.7) + Math.random() * 0.8, p.rocket > 0 ? 2.2 : 1);
      // Spinning on oil, and a bubble that blinks just before it pops.
      if (p.spin > 0) player.car.rotation.y += p.spin * Math.PI * 2;
      bubble.visible = p.shield > 1.5 || (p.shield > 0 && Math.floor(clock * 8) % 2 === 0);
      bubble.position.set(p.x, p.y + 1, p.z);
      bubble.rotation.y = clock * 1.5;

      race.crates.forEach((c, i) => {
        const crate = props.crates[i];
        crate.visible = !c.wait;
        crate.position.set(c.x, 1.7 + Math.sin(clock * 3 + i) * 0.25, c.z);
        crate.rotation.y = clock * 1.6;
      });
      race.cones.forEach((c, i) => {
        props.cones[i].position.set(c.x, c.y, c.z);
        props.cones[i].rotation.x = c.wait ? (5 - c.wait) * 8 : 0;
      });
      race.crabs.forEach((c, i) => {
        const { crab, legs } = props.crabs[i];
        crab.position.set(c.x, c.wait > 3 ? (4 - c.wait) * (c.wait - 3) * 14 : 0, c.z);
        crab.rotation.y = c.heading + Math.PI;
        legs.forEach((leg, k) => (leg.rotation.z = Math.sin(clock * 14 + k * 1.7) * 0.4));
      });
      coconuts.forEach((nut, i) => {
        const shot = race.shots[i];
        nut.visible = Boolean(shot);
        if (shot) nut.position.set(shot.x, 1.6, shot.z);
        nut.rotation.x = clock * 14;
      });

      race.rivals.forEach((r, i) => {
        const pos = at(r.dist, r.d);
        const bend = at(r.dist + 8).heading - pos.heading;
        const steer = -Math.max(-1, Math.min(1, Math.atan2(Math.sin(bend), Math.cos(bend)) * 5));
        // A rival hit by a coconut spins on the spot.
        placeCar(rivals[i], pos.x, 0, pos.z, pos.heading + (r.stun ? r.stun * 9 : 0), r.speed, steer, dt);
      });

      race.nitro.forEach((n, i) => {
        const can = props.nitro[i];
        can.visible = !n.wait;
        can.position.set(n.x, 2 + Math.sin(clock * 3 + i) * 0.3, n.z);
        can.rotation.y = clock * 2.5;
      });
      race.balls.forEach((b, i) => {
        const ball = props.balls[i];
        ball.position.set(b.x, b.y + 1.25, b.z);
        ball.rotation.x = b.wait ? (5 - b.wait) * 9 : 0;
        ball.rotation.y = clock * 0.6;
      });

      const sin = Math.sin(p.heading);
      const cos = Math.cos(p.heading);
      if (p.speed > 12 && p.y <= 0) {
        const wet = p.d > COAST;
        const sand = Math.abs(p.d) > ROAD_HALF + 1;
        const drifting = Math.abs(p.slide) > 3.5;
        if (wet || sand || drifting) {
          const color = wet ? WHITE : sand ? '#e3c08f' : '#d7dbe6';
          for (const side of [-1.3, 1.3]) {
            puffs.emit(p.x - sin * 1.8 + cos * side, 0.4, p.z - cos * 1.8 - sin * side, color, wet ? 9 : 4, wet ? 9 : 3);
          }
        }
      }
      if (p.boost > 0 || p.rocket > 0) puffs.emit(p.x - sin * 3.4, p.y + 0.7, p.z - cos * 3.4, '#ff8a3d', 2, 2);
      for (const e of events) {
        if (e === 'crate') for (let i = 0; i < 18; i++) puffs.emit(p.x, 2, p.z, '#f5b92e', 10, 9);
        if (e === 'crab') shake = 0.7;
        if (e === 'hit') {
          for (const r of race.rivals.filter((rival) => rival.stun > 2)) {
            const pos = at(r.dist, r.d);
            for (let i = 0; i < 26; i++) puffs.emit(pos.x, 1.5, pos.z, '#ffffff', 16, 12);
          }
        }
        if (e === 'land' || e === 'bump' || e === 'scrape') shake = Math.max(shake, e === 'scrape' ? 0.15 : 0.6);
        if (e === 'land') for (let i = 0; i < 24; i++) puffs.emit(p.x, 0.3, p.z, '#e3c08f', 14, 6);
        if (e === 'nitro') for (let i = 0; i < 18; i++) puffs.emit(p.x, 1.5, p.z, '#19c7d4', 10, 9);
        if (e === 'finish') for (let i = 0; i < 90; i++) puffs.emit(p.x, 4, p.z, [AZURE, '#e8503a', '#f5b92e', WHITE][i % 4], 18, 14);
      }
      puffs.update(dt, camera.position);

      if (mode === 'idle') {
        const tour = at(clock * 16, 40);
        const ahead = at(clock * 16 + 45);
        camera.position.set(tour.x, 26, tour.z);
        camera.lookAt(ahead.x, 2, ahead.z);
        chasing = false;
      } else {
        const fast = p.boost > 0 || p.rocket > 0;
        eye.set(p.x - sin * (fast ? 13 : 11), 5.2 + p.y * 0.7, p.z - cos * (fast ? 13 : 11));
        const follow = chasing ? 1 - Math.exp(-dt * 7) : 1;
        chasing = true;
        camera.position.lerp(eye, follow);
        look.set(p.x + sin * 6, 1.6 + p.y * 0.6, p.z + cos * 6);
        camera.lookAt(look);
        shake = Math.max(0, shake - dt * 2);
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
      }
      const fov = p.boost > 0 || p.rocket > 0 ? 80 : 62 + (p.speed / 46) * 8;
      camera.fov += ((mode === 'idle' ? 62 : fov) - camera.fov) * Math.min(1, dt * 5);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },

    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      materials.clear();
      renderer.dispose();
    },
  };
}
