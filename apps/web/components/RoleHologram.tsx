"use client";

import { useEffect, useRef } from "react";

/**
 * 3D particle sculpture that morphs with the selected portal role.
 * Plain canvas 2D with its own perspective projection, so no 3D library is needed.
 * Purely decorative.
 */
export type HoloShape = "patient" | "doctor" | "hospital" | "admin";

type P3 = [number, number, number];

const COUNT = 1500;
const COLOR_VAR: Record<HoloShape, string> = {
  patient: "--primary",
  doctor: "--info",
  hospital: "--warning",
  admin: "--danger",
};

// Small seeded generator: the shapes look the same on every visit.
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function heart(r: () => number): P3[] {
  return Array.from({ length: COUNT }, (_, i): P3 => {
    const t = r() * Math.PI * 2;
    // classic heart curve; k < 1 fills the two domed faces, k = 1 draws the bright rim
    const k = i % 3 === 0 ? 1 : Math.sqrt(r());
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const z = (r() < 0.5 ? -1 : 1) * 0.42 * Math.sqrt(1 - k * k);
    return [(x * k) / 14, (-y * k - 2.5) / 14, z];
  });
}

/** Points on the outline of a flat polygon pushed into depth (front face, back face, side walls). */
function extrude(poly: [number, number][], depth: number, r: () => number, n: number): P3[] {
  const lengths = poly.map((p, i) => {
    const q = poly[(i + 1) % poly.length];
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  const total = lengths.reduce((s, l) => s + l, 0);
  return Array.from({ length: n }, (): P3 => {
    let t = r() * total;
    let i = 0;
    while (t > lengths[i] && i < poly.length - 1) t -= lengths[i++];
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const k = t / lengths[i];
    const side = r();
    const z = side < 0.36 ? -depth : side < 0.72 ? depth : (r() * 2 - 1) * depth;
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, z];
  });
}

const crossPoly = (w: number, h: number, cx = 0, cy = 0): [number, number][] =>
  (
    [
      [-w, -h], [w, -h], [w, -w], [h, -w], [h, w], [w, w],
      [w, h], [-w, h], [-w, w], [-h, w], [-h, -w], [-w, -w],
    ] as [number, number][]
  ).map(([x, y]) => [x + cx, y + cy]);

function medicalCross(r: () => number): P3[] {
  return extrude(crossPoly(0.36, 1.08), 0.3, r, COUNT);
}

function hospital(r: () => number): P3[] {
  const box = (x0: number, x1: number, y0: number, y1: number): [number, number][] => [
    [x0, y0], [x1, y0], [x1, y1], [x0, y1],
  ];
  const out: P3[] = [
    ...extrude(box(-0.52, 0.52, -0.62, 1), 0.4, r, 520),
    ...extrude(box(-1.2, -0.52, -0.05, 1), 0.32, r, 260),
    ...extrude(box(0.52, 1.2, -0.05, 1), 0.32, r, 260),
    ...extrude(crossPoly(0.08, 0.24, 0, -0.98), 0.08, r, 200),
  ];
  const windows: [number, number][] = [];
  for (const x of [-0.25, 0.25]) for (const y of [-0.35, 0.02, 0.39]) windows.push([x, y]);
  for (const x of [-0.86, 0.86]) for (const y of [0.25, 0.64]) windows.push([x, y]);
  while (out.length < COUNT) {
    const [x, y] = windows[out.length % windows.length];
    out.push([x + (r() - 0.5) * 0.2, y + (r() - 0.5) * 0.18, Math.abs(x) < 0.5 ? 0.4 : 0.32]);
  }
  return out;
}

function shield(r: () => number): P3[] {
  const poly: [number, number][] = [
    [0, -1.15], [0.5, -0.92], [1, -0.86], [0.95, 0.05], [0.66, 0.66],
    [0, 1.18], [-0.66, 0.66], [-0.95, 0.05], [-1, -0.86], [-0.5, -0.92],
  ];
  const out = extrude(poly, 0.22, r, 1120);
  const tick: [P3, P3][] = [
    [[-0.46, -0.02, 0.24], [-0.12, 0.34, 0.24]],
    [[-0.12, 0.34, 0.24], [0.5, -0.36, 0.24]],
  ];
  while (out.length < COUNT) {
    const [a, b] = tick[r() < 0.35 ? 0 : 1];
    const k = r();
    out.push([
      a[0] + (b[0] - a[0]) * k + (r() - 0.5) * 0.08,
      a[1] + (b[1] - a[1]) * k + (r() - 0.5) * 0.08,
      a[2] + (r() - 0.5) * 0.08,
    ]);
  }
  return out;
}

const BUILDERS: Record<HoloShape, (r: () => number) => P3[]> = {
  patient: heart,
  doctor: medicalCross,
  hospital,
  admin: shield,
};

export function RoleHologram({ shape, className = "" }: { shape: HoloShape; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shapeRef = useRef<HoloShape>(shape);
  const redrawRef = useRef<() => void>(() => {});

  useEffect(() => {
    shapeRef.current = shape;
    redrawRef.current();
  }, [shape]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shapes = {} as Record<HoloShape, P3[]>;
    (Object.keys(BUILDERS) as HoloShape[]).forEach((k) => (shapes[k] = BUILDERS[k](rng(7))));
    const points = shapes[shapeRef.current].map((p) => [...p] as P3);

    let w = 0;
    let h = 0;
    let frame = 0;
    let px = 0;
    let py = 0;
    let colors = {} as Record<HoloShape, string>;
    let dark = true;

    const readTheme = () => {
      const css = getComputedStyle(document.documentElement);
      dark = document.documentElement.getAttribute("data-theme") !== "light";
      (Object.keys(COLOR_VAR) as HoloShape[]).forEach(
        (k) => (colors[k] = css.getPropertyValue(COLOR_VAR[k]).trim() || "#10b981"),
      );
    };

    const draw = (ms: number) => {
      const t = reduced ? 0 : ms / 1000;
      const current = shapeRef.current;
      const target = shapes[current];
      const color = colors[current];
      const ease = reduced ? 1 : 0.075;

      ctx.clearRect(0, 0, w, h);
      const unit = Math.min(w, h) * 0.3;
      const cx = w / 2;
      const cy = h / 2 - unit * 0.08;

      // swing instead of spin, so every shape stays readable
      const yaw = Math.sin(t * 0.45) * 0.7 + px * 0.5;
      const pitch = -0.08 + py * 0.3;
      const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
      const cpit = Math.cos(pitch), spit = Math.sin(pitch);
      const project = (x: number, y: number, z: number) => {
        const x1 = x * cyaw + z * syaw;
        const z1 = -x * syaw + z * cyaw;
        const y1 = y * cpit - z1 * spit;
        const z2 = y * spit + z1 * cpit;
        const s = 4 / (4 - z2); // larger z is nearer the viewer
        return [cx + x1 * s * unit, cy + y1 * s * unit, z2, s] as const;
      };

      // soft glow and floor rings
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, unit * 1.9);
      glow.addColorStop(0, color);
      glow.addColorStop(1, "transparent");
      ctx.globalAlpha = dark ? 0.16 : 0.1;
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      for (let ring = 0; ring < 3; ring++) {
        const radius = 0.55 + ((ring / 3 + t * 0.12) % 1) * 1.1;
        ctx.globalAlpha = 0.4 * (1 - (radius - 0.55) / 1.1);
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
          const a = (i / 64) * Math.PI * 2;
          const [sx, sy] = project(Math.cos(a) * radius, 1.38, Math.sin(a) * radius);
          if (i) ctx.lineTo(sx, sy);
          else ctx.moveTo(sx, sy);
        }
        ctx.stroke();
      }

      // two tilted orbits, each with a travelling light
      [0.5, -0.65].forEach((tilt, o) => {
        const orbit = (a: number) =>
          project(Math.cos(a) * 1.62, Math.sin(a) * 1.62 * Math.sin(tilt), Math.sin(a) * 1.62 * Math.cos(tilt));
        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const [sx, sy] = orbit((i / 90) * Math.PI * 2);
          if (i) ctx.lineTo(sx, sy);
          else ctx.moveTo(sx, sy);
        }
        ctx.stroke();
        const [sx, sy, , s] = orbit(t * (o ? -0.9 : 0.7) + o * 2);
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2 * s, 0, Math.PI * 2);
        ctx.fill();
      });

      // the sculpture
      const beat = current === "patient" ? 1 + 0.055 * Math.pow(Math.max(0, Math.sin(t * 5.2)), 8) : 1;
      const scan = ((t * 0.55) % 1.6) * 2 - 1.5; // moving light band
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      ctx.fillStyle = color;
      for (let i = 0; i < COUNT; i++) {
        const p = points[i];
        const q = target[i];
        p[0] += (q[0] - p[0]) * ease;
        p[1] += (q[1] - p[1]) * ease;
        p[2] += (q[2] - p[2]) * ease;
        const [sx, sy, z, s] = project(p[0] * beat, p[1] * beat, p[2] * beat);
        const lit = Math.abs(p[1] - scan) < 0.09 ? 0.45 : 0;
        ctx.globalAlpha = Math.min(1, Math.max(0.12, 0.55 + z * 0.35) + lit);
        const size = (lit ? 2.4 : 1.7) * s;
        ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    };

    const loop = (ms: number) => {
      draw(ms);
      frame = requestAnimationFrame(loop);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) draw(0);
    };

    const move = (e: PointerEvent) => {
      px = (e.clientX / window.innerWidth) * 2 - 1;
      py = (e.clientY / window.innerHeight) * 2 - 1;
    };

    readTheme();
    resize();
    const themeWatch = new MutationObserver(() => {
      readTheme();
      if (reduced) draw(0);
    });
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const sizeWatch = new ResizeObserver(resize);
    sizeWatch.observe(canvas);

    if (reduced) {
      redrawRef.current = () => draw(0);
    } else {
      window.addEventListener("pointermove", move);
      frame = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(frame);
      themeWatch.disconnect();
      sizeWatch.disconnect();
      window.removeEventListener("pointermove", move);
      redrawRef.current = () => {};
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
