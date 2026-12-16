import { useEffect, useRef, useState } from 'react';

// Domey's deadline dash: a small endless runner. Domey is a little blue-domed
// house who hops over bugs, alarm clocks and paperwork.
const W = 600;
const H = 220;
const GROUND = 180;
const GRAVITY = 1900;
const JUMP = -640;
const AZURE = '#0A48AD';
const INK = '#0B1B3A';
const SAND = '#EADBD3';
const CLOUD = '#D0D5E8';
const BEST_KEY = 'domey-best';

const KINDS = {
  bug: { w: 34, h: 22 },
  clock: { w: 32, h: 36 },
  papers: { w: 30, h: 44 },
};

const loadBest = () => {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
};

const newWorld = () => ({ y: GROUND, vy: 0, t: 0, speed: 270, gap: 420, obstacles: [], score: 0 });

function box(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
}

function drawDomey(ctx, y, t, grounded) {
  const x = 60;
  const step = grounded ? Math.sin(t * 18) * 5 : 0;
  ctx.fillStyle = INK;
  ctx.fillRect(x + 8 + step, y - 9, 5, 9);
  ctx.fillRect(x + 23 - step, y - 9, 5, 9);
  box(ctx, x, y - 34, 36, 27, 7, '#fff');
  ctx.beginPath();
  ctx.arc(x + 18, y - 34, 16, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = AZURE;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x + 18, y - 53, 2.5, 0, Math.PI * 2);
  ctx.arc(x + 21, y - 22, 3, 0, Math.PI * 2);
  ctx.arc(x + 30, y - 22, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawObstacle(ctx, { kind, x }) {
  const { w, h } = KINDS[kind];
  const y = GROUND - h;
  if (kind === 'papers') {
    for (let i = 0; i < 4; i++) box(ctx, x + (i % 2) * 3, y + i * 11, w - 3, 11, 2, i % 2 ? CLOUD : '#fff');
  } else if (kind === 'clock') {
    ctx.beginPath();
    ctx.arc(x + 6, y + 6, 6, 0, Math.PI * 2);
    ctx.arc(x + w - 6, y + 6, 6, 0, Math.PI * 2);
    ctx.fillStyle = SAND;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 20, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 10);
    ctx.lineTo(x + w / 2, y + 20);
    ctx.lineTo(x + w / 2 + 8, y + 24);
    ctx.stroke();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(x + 9 + i * 8, y + 10);
      ctx.lineTo(x + 6 + i * 11, y + h);
    }
    ctx.stroke();
    box(ctx, x + 6, y + 2, w - 8, h - 8, 9, SAND);
    box(ctx, x, y + 6, 12, 10, 5, INK);
  }
}

function draw(ctx, world) {
  ctx.clearRect(0, 0, W, H);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.fillStyle = CLOUD;
  for (let i = 0; i < 4; i++) {
    const x = ((i * 190 - world.t * 40) % 760 + 760) % 760 - 80;
    ctx.beginPath();
    ctx.arc(x, GROUND, 46, Math.PI, 0);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(0, GROUND);
  ctx.lineTo(W, GROUND);
  ctx.stroke();
  ctx.fillStyle = AZURE;
  for (let i = 0; i < 12; i++) {
    const x = ((i * 55 - world.t * world.speed) % 660 + 660) % 660 - 30;
    ctx.fillRect(x, GROUND + 14, 20, 3);
  }
  world.obstacles.forEach((o) => drawObstacle(ctx, o));
  drawDomey(ctx, world.y, world.t, world.y >= GROUND);
}

/** Advances the world by dt seconds and returns true if Domey hit something. */
function update(world, dt) {
  world.t += dt;
  world.speed = Math.min(560, world.speed + dt * 7);
  world.score += dt * 10;
  world.vy += GRAVITY * dt;
  world.y = Math.min(GROUND, world.y + world.vy * dt);
  if (world.y === GROUND) world.vy = 0;

  world.gap -= world.speed * dt;
  if (world.gap <= 0) {
    const names = Object.keys(KINDS);
    world.obstacles.push({ kind: names[Math.floor(Math.random() * names.length)], x: W + 10 });
    world.gap = world.speed * (0.85 + Math.random() * 0.8);
  }
  world.obstacles.forEach((o) => (o.x -= world.speed * dt));
  world.obstacles = world.obstacles.filter((o) => o.x > -50);

  // Hitboxes are a little smaller than the drawings so near misses feel fair.
  return world.obstacles.some(
    (o) => o.x + 4 < 92 && o.x + KINDS[o.kind].w - 4 > 66 && world.y > GROUND - KINDS[o.kind].h + 6
  );
}

export default function Game() {
  const canvasRef = useRef(null);
  const worldRef = useRef(newWorld());
  const [state, setState] = useState('idle');
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(loadBest);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    canvas.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
    draw(canvas.getContext('2d'), worldRef.current);
  }, []);

  useEffect(() => {
    if (state !== 'running') return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let visible = true;
    const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    observer.observe(canvas);
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      // Capping dt stops a background tab from teleporting obstacles into Domey.
      const dt = Math.min((now - last) / 1000, 0.033);
      last = now;
      if (visible) {
        const world = worldRef.current;
        const hit = update(world, dt);
        draw(ctx, world);
        const points = Math.floor(world.score);
        setScore(points);
        if (hit) {
          setState('over');
          setBest((previous) => {
            const next = Math.max(previous, points);
            try {
              localStorage.setItem(BEST_KEY, next);
            } catch {
              // Private browsing: the best score just isn't kept.
            }
            return next;
          });
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [state]);

  const start = () => {
    worldRef.current = newWorld();
    setScore(0);
    setState('running');
    canvasRef.current.focus({ preventScroll: true });
  };

  const jump = () => {
    if (state !== 'running') return start();
    const world = worldRef.current;
    if (world.y >= GROUND) world.vy = JUMP;
  };

  const onKeyDown = (event) => {
    if (event.code !== 'Space' && event.code !== 'ArrowUp') return;
    event.preventDefault();
    if (!event.repeat) jump();
  };

  const pad = (n) => String(n).padStart(4, '0');

  return (
    <div className="game">
      <div className="game-head">
        <h3>Domey&rsquo;s deadline dash</h3>
        <p><strong>{pad(score)}</strong> <span>Best {pad(best)}</span></p>
      </div>
      <div className="game-stage">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          role="img"
          aria-label="Mini game: Domey jumps over bugs, clocks and paperwork. Press space, the up arrow or tap to jump."
          onKeyDown={onKeyDown}
          onPointerDown={(event) => {
            event.preventDefault();
            jump();
          }}
        />
        {state !== 'running' && (
          <div className="game-overlay">
            <p>{state === 'over' ? `Deadline hit! You scored ${score}.` : 'Space or tap to jump.'}</p>
            <button type="button" className="btn primary" onClick={start}>
              {state === 'over' ? 'Try again' : 'Play'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
