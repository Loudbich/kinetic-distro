import { useEffect, useRef } from 'react';

/**
 * THE RADIO VISUAL — generative, not audio-reactive. This matters.
 * -----------------------------------------------------------------------------
 * The radio plays through SoundCloud's widget, which is a cross-origin iframe.
 * A page can tell that iframe to play, skip and seek, and can ask it what is
 * playing — but it cannot read a single sample of the sound coming out of it.
 * The Web Audio API only analyses audio the page itself controls, which would
 * mean hosting the files here.
 *
 * So this draws from the only things it honestly has: the track's identity,
 * the artist's accent, and elapsed time. It is a signal, not a spectrum, and
 * nothing in the interface calls it one. Pretending a shape is following the
 * music when it is following a clock is the kind of detail people notice
 * exactly once, and then stop trusting everything else on the page.
 *
 * Two layers, both seeded from the track id so a track always looks like
 * itself: a slowly turning reel, and a Lissajous trace whose frequency ratio
 * is the track's own. The trace drifts out of phase as the track plays, so the
 * figure opens up over four minutes and closes again — the one thing on screen
 * that genuinely tracks the music, because it is tied to real position.
 * -----------------------------------------------------------------------------
 */

type Props = {
  /** Track id, or any stable string — the same seed always draws the same figure. */
  seed: string;
  accent: string;
  /** 0–1 through the current track. Opens and closes the figure. */
  progress: number;
  /** Paused freezes the drift but keeps the last frame on screen. */
  playing: boolean;
  className?: string;
};

function makeRng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 100000) / 100000;
  };
}

export default function RadioVisual({ seed, accent, progress, playing, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The draw loop reads these every frame rather than restarting on each
  // change: re-creating the animation on every progress tick would reset the
  // drift once a second and make the figure stutter.
  const live = useRef({ seed, accent, progress, playing });
  useEffect(() => {
    live.current = { seed, accent, progress, playing };
  }, [seed, accent, progress, playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let frame = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const { seed: s, accent: a, progress: p, playing: on } = live.current;
      if (on && !reduced) t += dt;

      // Seeded per track, so the figure is the track's own.
      const r = makeRng(s);
      // An epitrochoid rather than a Lissajous: a Lissajous of two small
      // integers collapses to a thin loop for most seeds, and half the
      // catalogue came out looking like the same ellipse. This has petals,
      // and the count is the track's own.
      const petals = 3 + Math.floor(r() * 7);
      const inner = 0.26 + r() * 0.24;
      const lean = (r() - 0.5) * 0.6;
      // Without this every track opens on the same frame of its figure,
      // because progress is zero on the first frame of all of them.
      const phase0 = r() * Math.PI * 2;
      const rings = 3 + Math.floor(r() * 4);

      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.min(width, height) * 0.36;

      ctx.clearRect(0, 0, width, height);

      /* ---- the reel: concentric rings, turning slowly ------------------- */
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.12 + lean);
      for (let i = 0; i < rings; i++) {
        const rr = radius * (1.25 - i * (0.72 / rings));
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${0.04 + i * 0.012})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      // Three spokes, so the rotation is actually visible on a plain circle.
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * radius * 0.56, Math.sin(ang) * radius * 0.56);
        ctx.lineTo(Math.cos(ang) * radius * 1.25, Math.sin(ang) * radius * 1.25);
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      /* ---- the trace: a Lissajous figure, opening as the track runs ----- */
      // Phase is tied to real position in the track, so the figure genuinely
      // changes with where you are in it, and drift adds the motion between.
      const phase = phase0 + p * Math.PI * 2 + t * 0.25;
      const steps = 480;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(lean * 0.5);
      const R1 = radius * (1 - inner);
      const R2 = radius * inner;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * Math.PI * 2;
        const x = R1 * Math.cos(u) + R2 * Math.cos(petals * u + phase);
        const y = R1 * Math.sin(u) - R2 * Math.sin(petals * u + phase);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = a;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.9;
      ctx.shadowBlur = 18;
      ctx.shadowColor = a;
      ctx.stroke();

      // A second, fainter pass a little out of phase gives the line body
      // without turning it into a blur.
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * Math.PI * 2;
        const x = (R1 * Math.cos(u) + R2 * Math.cos(petals * u + phase + 0.16)) * 0.96;
        const y = (R1 * Math.sin(u) - R2 * Math.sin(petals * u + phase + 0.16)) * 0.96;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.globalAlpha = 0.22;
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();

      /* ---- the scan: one horizontal rule, tracking position ------------- */
      const y = height * (0.12 + p * 0.76);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.strokeStyle = a;
      ctx.globalAlpha = 0.18;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (!reduced) frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
    // Mounted once: everything that changes is read from the ref each frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`block h-full w-full ${className}`}
      // The figure carries no information a reader would miss; the track it
      // belongs to is written out right beside it.
      aria-hidden="true"
    />
  );
}
