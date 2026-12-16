import { useEffect, useRef, useState } from 'react';
import { createRace, step, lapOf, LAPS } from './sim.js';
import { track } from './track.js';
import { createSound } from './sound.js';
import { LIVERIES } from './liveries.js';
import './race.css';

const BEST_KEY = 'beach-gp-best';
const ORDINAL = ['1st', '2nd', '3rd', '4th'];
const KEYS = {
  ArrowUp: 'gas', KeyW: 'gas',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'boost',
  KeyE: 'use', ShiftLeft: 'use', ShiftRight: 'use',
};
const ITEM_NAMES = { shield: 'Shield', coconut: 'Coconut', rocket: 'Rocket' };
const CAR_KEY = 'beach-gp-car';
const SOUNDS = {
  nitro: 880, boost: 220, jump: 440, bump: 110, lap: 660, finish: 990,
  crate: 740, shield: 520, coconut: 300, rocket: 180, oil: 140, crab: 90, hit: 600,
};

const format = (seconds) =>
  `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;

const loadBest = () => {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
};

const loadCar = () => {
  try {
    return LIVERIES.find((l) => l.id === localStorage.getItem(CAR_KEY)) ?? LIVERIES[0];
  } catch {
    return LIVERIES[0];
  }
};

const mapPoints = track.points
  .filter((_, i) => i % 6 === 0)
  .map((p) => `${-p.x},${-p.z}`)
  .join(' ');

export default function RaceGame() {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const held = useRef(new Set());
  const game = useRef({ race: createRace(), phase: 'idle', countdown: 0, touch: false, sound: null });
  const [hud, setHud] = useState({ phase: 'idle', place: 4, lap: 1, time: 0, speed: 0, nitro: 1, count: 0, dots: [] });
  const [status, setStatus] = useState('loading');
  const [best, setBest] = useState(loadBest);
  const [muted, setMuted] = useState(false);
  const [car, setCar] = useState(loadCar);
  const carRef = useRef(car);
  const sceneRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    let scene = null;
    let frame = 0;
    let visible = false;
    let disposed = false;
    let loading = false;
    let last = performance.now();
    let hudClock = 0;

    const resize = new ResizeObserver(() => scene?.resize(canvas.clientWidth, canvas.clientHeight));
    resize.observe(canvas);

    const advance = (dt) => {
      const g = game.current;
      const keys = held.current;
      let events = [];
      if (g.phase === 'countdown') {
        const before = Math.ceil(g.countdown);
        g.countdown -= dt;
        if (g.countdown <= 0) {
          g.phase = 'racing';
          g.sound?.beep(880, 0.5);
        } else if (Math.ceil(g.countdown) !== before) g.sound?.beep(440);
      } else if (g.phase === 'racing' || g.phase === 'done') {
        events = step(
          g.race,
          {
            gas: keys.has('gas') || g.touch,
            brake: keys.has('brake'),
            steer: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
            boost: keys.has('boost'),
            use: keys.has('use'),
          },
          dt
        );
        keys.delete('boost'); // one press, one burst
        keys.delete('use');
        for (const e of events) if (SOUNDS[e]) g.sound?.beep(SOUNDS[e], e === 'finish' ? 0.8 : 0.15);
        if (events.includes('finish')) {
          g.phase = 'done';
          if (g.race.place === 1) {
            setBest((previous) => {
              const next = previous ? Math.min(previous, g.race.time) : g.race.time;
              try {
                localStorage.setItem(BEST_KEY, next);
              } catch {
                // Private browsing: the record just isn't kept.
              }
              return next;
            });
          }
        }
      }
      g.sound?.engine(g.race.player.speed, g.phase === 'racing' && visible);
      return events;
    };

    const publish = () => {
      const g = game.current;
      const { player, rivals } = g.race;
      setHud({
        phase: g.phase,
        place: g.race.place,
        lap: lapOf(g.race),
        time: g.race.time,
        speed: Math.round(player.speed * 5.2),
        nitro: player.nitro,
        item: player.item,
        count: g.phase === 'countdown' ? Math.ceil(g.countdown) : g.phase === 'racing' && g.race.time < 0.8 ? 'GO!' : 0,
        dots: [...rivals.map((r) => ({ ...trackDot(r.dist), color: r.color })), { x: -player.x, y: -player.z, color: '#fff' }],
      });
    };

    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      if (!visible || !scene) return;
      if (game.current.phase === 'paused') return;
      const events = advance(dt);
      scene.render(game.current.race, game.current.phase === 'idle' ? 'idle' : 'chase', events, dt);
      hudClock += dt;
      if (hudClock > 0.08 || events.length) {
        hudClock = 0;
        publish();
      }
    };

    // Three.js is only downloaded once the game is close to the screen.
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) {
          game.current.sound?.engine(0, false);
          held.current.clear();
        }
        if (visible && !scene && !loading) {
          loading = true;
          import('./scene.js')
            .then(({ createScene }) => {
              if (disposed) return;
              scene = createScene(canvas);
              sceneRef.current = scene;
              scene.setLivery(carRef.current);
              scene.resize(canvas.clientWidth, canvas.clientHeight);
              scene.render(game.current.race, 'idle', [], 0.016);
              setStatus('ready');
            })
            .catch(() => !disposed && setStatus('failed'));
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(root);
    frame = requestAnimationFrame(tick);

    const release = () => held.current.clear();
    window.addEventListener('blur', release);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener('blur', release);
      game.current.sound?.close();
      game.current.sound = null;
      sceneRef.current = null;
      scene?.dispose();
    };
  }, []);

  const start = (event) => {
    const g = game.current;
    g.race = createRace();
    g.phase = 'countdown';
    g.countdown = 3;
    g.touch = event.nativeEvent.pointerType === 'touch';
    g.sound ??= createSound();
    g.sound.mute(muted);
    g.sound.beep(440);
    held.current.clear();
    rootRef.current.focus({ preventScroll: true });
    setHud((h) => ({ ...h, phase: 'countdown', count: 3 }));
  };

  const chooseCar = (livery) => {
    setCar(livery);
    carRef.current = livery;
    sceneRef.current?.setLivery(livery);
    try {
      localStorage.setItem(CAR_KEY, livery.id);
    } catch {
      // Private browsing: the choice just isn't kept.
    }
  };

  const togglePause = () => {
    const g = game.current;
    if (g.phase === 'racing') {
      g.phase = 'paused';
      g.sound?.engine(0, false);
    } else if (g.phase === 'paused') g.phase = 'racing';
    else return;
    held.current.clear();
    setHud((h) => ({ ...h, phase: g.phase }));
    rootRef.current.focus({ preventScroll: true });
  };

  const toggleMute = () => {
    game.current.sound?.mute(!muted);
    setMuted(!muted);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else rootRef.current.requestFullscreen?.();
    rootRef.current.focus({ preventScroll: true });
  };

  const onKey = (down) => (event) => {
    if (down && (event.code === 'Escape' || event.code === 'KeyP')) return togglePause();
    const action = KEYS[event.code];
    const { phase } = game.current;
    // Keys scroll the page as usual unless a race is on.
    if (!action || phase === 'idle' || phase === 'done') return;
    if (event.target.tagName === 'BUTTON' && event.code === 'Space') return;
    event.preventDefault();
    if (!down) held.current.delete(action);
    else if (!event.repeat) held.current.add(action);
  };

  const pad = (action, label, name) => (
    <button
      type="button"
      className={`pad pad-${action}`}
      aria-label={name}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        game.current.touch = true;
        held.current.add(action);
      }}
      onPointerUp={() => held.current.delete(action)}
      onPointerCancel={() => held.current.delete(action)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );

  const playing = hud.phase === 'countdown' || hud.phase === 'racing';

  return (
    <div id="race" className="race" ref={rootRef} tabIndex={0} onKeyDown={onKey(true)} onKeyUp={onKey(false)} aria-label="Beach Grand Prix racing game">
      <canvas ref={canvasRef} />

      {hud.phase !== 'idle' && (
        <div className="hud" aria-hidden="true">
          <div className="hud-box hud-place"><strong>{ORDINAL[hud.place - 1]}</strong><span>of 4</span></div>
          <div className="hud-box hud-lap"><strong>Lap {hud.lap}/{LAPS}</strong><span>{format(hud.time)}</span></div>
          <svg className="hud-map" viewBox="-250 -200 500 400">
            <polygon points={mapPoints} />
            {hud.dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={i === 3 ? 18 : 13} fill={d.color} />)}
          </svg>
          <div className="hud-box hud-speed">
            <strong>{hud.speed}</strong><span>km/h</span>
            <div className="nitro">{[0, 1, 2].map((i) => <i key={i} className={i < hud.nitro ? 'on' : ''} />)}</div>
          </div>
          {hud.item && <div className="hud-box hud-item"><strong>{ITEM_NAMES[hud.item]}</strong><span>press E</span></div>}
        </div>
      )}

      {hud.count !== 0 && <p key={hud.count} className="count">{hud.count}</p>}

      <div className="tools">
        {(hud.phase === 'racing' || hud.phase === 'paused') && (
          <button type="button" onClick={togglePause}>{hud.phase === 'paused' ? 'Resume' : 'Pause'}</button>
        )}
        <button type="button" onClick={toggleMute}>{muted ? 'Sound off' : 'Sound on'}</button>
        <button type="button" onClick={toggleFullscreen}>Full screen</button>
      </div>

      {playing && (
        <div className="pads">
          <div>{pad('left', '◀', 'Steer left')}{pad('right', '▶', 'Steer right')}</div>
          <div>{pad('brake', 'Brake', 'Brake')}{pad('use', 'Item', 'Use power-up')}{pad('boost', 'Boost', 'Use nitro boost')}</div>
        </div>
      )}

      {(hud.phase === 'idle' || hud.phase === 'done' || hud.phase === 'paused') && (
        <div className="menu">
          {hud.phase === 'done' ? (
            <>
              <h3>{hud.place === 1 ? 'You won!' : `You finished ${ORDINAL[hud.place - 1]}`}</h3>
              <p>Race time {format(hud.time)}{best ? ` · Best win ${format(best)}` : ''}</p>
            </>
          ) : hud.phase === 'paused' ? (
            <h3>Paused</h3>
          ) : (
            <>
              <h3>Beach Grand Prix</h3>
              <p>{LAPS} laps, 3 rivals, one coastline.{best ? ` Best win ${format(best)}.` : ''}</p>
              <p className="help">Arrows or WASD to drive · Space nitro · E power-up · P pause</p>
            </>
          )}
          {hud.phase !== 'paused' && (
            <div className="garage" role="group" aria-label="Choose your car">
              {LIVERIES.map((l) => (
                <button key={l.id} type="button" aria-pressed={car.id === l.id} onClick={() => chooseCar(l)}>
                  <i style={{ background: `linear-gradient(90deg, ${l.body} 0 40%, ${l.accent} 40% 60%, ${l.body} 60% 85%, ${l.trim} 85%)` }} />
                  {l.name}
                </button>
              ))}
            </div>
          )}
          {status === 'failed' ? (
            <p>This browser can&rsquo;t run the 3D game.</p>
          ) : hud.phase === 'paused' ? (
            <button type="button" className="btn primary" onClick={togglePause}>Resume</button>
          ) : (
            <button type="button" className="btn primary" onClick={start} disabled={status !== 'ready'}>
              {status !== 'ready' ? 'Loading…' : hud.phase === 'done' ? 'Race again' : 'Start race'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function trackDot(dist) {
  const i = Math.floor(((((dist / track.step) % track.points.length) + track.points.length) % track.points.length));
  const p = track.points[i];
  return { x: -p.x, y: -p.z };
}
