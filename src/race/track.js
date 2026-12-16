// The circuit: a closed Catmull-Rom loop around an island, resampled into
// evenly spaced points. "d" is the sideways offset from the centre line, with
// positive values towards the sea.
const CONTROL = [
  [0, -150], [110, -140], [190, -70], [170, 20], [200, 110], [110, 165],
  [10, 125], [-80, 170], [-180, 110], [-160, 10], [-200, -80], [-110, -150],
];

export const ROAD_HALF = 9;
export const COAST = 28; // where the sand meets the water
export const INNER_WALL = -18;
export const SEA_WALL = 34; // cars may wade a little before being stopped
export const SAMPLES = 600;

function spline(t) {
  const n = CONTROL.length;
  const i = Math.floor(t) % n;
  const u = t - Math.floor(t);
  const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((k) => CONTROL[(i + k + n) % n]);
  return [0, 1].map(
    (a) =>
      0.5 *
      (2 * p1[a] +
        (p2[a] - p0[a]) * u +
        (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * u * u +
        (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * u * u * u)
  );
}

function build() {
  const fine = [];
  for (let i = 0; i <= 3000; i++) fine.push(spline((i / 3000) * CONTROL.length));
  const lengths = [0];
  for (let i = 1; i < fine.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  }
  const length = lengths[lengths.length - 1];

  const points = [];
  for (let i = 0, j = 0; i < SAMPLES; i++) {
    const s = (i / SAMPLES) * length;
    while (lengths[j + 1] < s) j++;
    const u = (s - lengths[j]) / (lengths[j + 1] - lengths[j]);
    points.push({
      x: fine[j][0] + (fine[j + 1][0] - fine[j][0]) * u,
      z: fine[j][1] + (fine[j + 1][1] - fine[j][1]) * u,
    });
  }

  points.forEach((p, i) => {
    const a = points[(i - 1 + SAMPLES) % SAMPLES];
    const b = points[(i + 1) % SAMPLES];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    p.tx = (b.x - a.x) / l;
    p.tz = (b.z - a.z) / l;
    p.heading = Math.atan2(p.tx, p.tz);
  });

  // Pick the normal that points away from the island.
  const outward = points.reduce((sum, p) => sum + p.tz * p.x - p.tx * p.z, 0) > 0 ? 1 : -1;
  points.forEach((p, i) => {
    p.nx = p.tz * outward;
    p.nz = -p.tx * outward;
    const next = points[(i + 4) % SAMPLES];
    const turn = next.heading - p.heading;
    p.curve = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) / ((4 * length) / SAMPLES);
  });

  return { points, length, step: length / SAMPLES };
}

export const track = build();

/** World position at distance s along the lap, offset d towards the sea. */
export function at(s, d = 0) {
  const { points, step } = track;
  const f = (((s / step) % SAMPLES) + SAMPLES) % SAMPLES;
  const i = Math.floor(f);
  const a = points[i];
  const b = points[(i + 1) % SAMPLES];
  const u = f - i;
  const turn = Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading));
  return {
    x: a.x + (b.x - a.x) * u + a.nx * d,
    z: a.z + (b.z - a.z) * u + a.nz * d,
    heading: a.heading + turn * u,
    curve: a.curve,
    nx: a.nx,
    nz: a.nz,
  };
}

/** Index of the sample closest to (x, z), searching around a known index. */
export function nearest(x, z, from) {
  let best = from;
  let bestDistance = Infinity;
  for (let k = -20; k <= 20; k++) {
    const i = (from + k + SAMPLES) % SAMPLES;
    const p = track.points[i];
    const distance = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  }
  return best;
}
