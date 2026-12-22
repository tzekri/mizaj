import { useEffect, useRef } from 'react';

/** Durée de rotation de la cage, puis de la sortie de la boule gagnante. */
export const SPIN_MS = 8_000;
export const EXIT_MS = 1_500;

/** Boules montrées dans la cage (tous les tickets participent, même au-delà). */
const BALLS = 42;
const COLORS = ['#e9b530', '#c1272d', '#1f8a55', '#2f74c0', '#e0702a', '#7b4bb3'];
/** Rayon d'une boule, la sphère ayant un rayon de 1. */
const R = 0.145;
const GRAVITY = 6;
const STEP = 1 / 120;

// Point de vue : cage vue de trois quarts et légèrement d'en haut
const YAW = -0.42, PITCH = 0.14, CAMERA = 5;
const [CY, SY, CP, SP] = [Math.cos(YAW), Math.sin(YAW), Math.cos(PITCH), Math.sin(PITCH)];

type Ball = { x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; n: string; color: string };
type Point = { x: number; y: number; z: number; k: number };

/** Repère de la cage (x : l'axe, y : le haut, z : vers le public) → écran, k étant l'échelle à cette profondeur. */
function project(x: number, y: number, z: number): Point {
  const x1 = x * CY + z * SY, z1 = -x * SY + z * CY;
  const y1 = y * CP - z1 * SP, z2 = y * SP + z1 * CP;
  const k = CAMERA / (CAMERA - z2);
  return { x: x1 * k, y: -y1 * k, z: z2, k };
}

const smooth = (p: number) => p * p * (3 - 2 * p);
const clamp = (p: number) => Math.max(0, Math.min(1, p));
/** Vitesse de la cage (rad/s) : elle se lance, tourne, puis ralentit jusqu'à l'arrêt. */
const speed = (ms: number) => 2.4 * smooth(clamp(ms / 900)) * smooth(clamp((SPIN_MS - ms) / 2_000));

/** Quelques numéros en jeu, tous différents, sans le gagnant (il ne se voit pas avant de sortir). */
function sample(first: number, last: number, win: number): number[] {
  const out = new Set<number>();
  const size = Math.min(BALLS, last - first);
  while (out.size < size) {
    const n = first + Math.floor(Math.random() * (last - first + 1));
    if (n !== win) out.add(n);
  }
  return [...out];
}

function move(balls: Ball[], omega: number) {
  for (const b of balls) {
    b.vy -= GRAVITY * STEP;
    b.x += b.vx * STEP; b.y += b.vy * STEP; b.z += b.vz * STEP;
    b.a += b.vx * STEP * 2.5;
  }
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const p = balls[i], q = balls[j];
      const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= 4 * R * R) continue;
      const d = Math.sqrt(d2) || 1e-6;
      const nx = dx / d, ny = dy / d, nz = dz / d, push = (2 * R - d) / 2;
      p.x -= nx * push; p.y -= ny * push; p.z -= nz * push;
      q.x += nx * push; q.y += ny * push; q.z += nz * push;
      const v = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny + (q.vz - p.vz) * nz;
      if (v < 0) {
        const k = v * 0.75;
        p.vx += k * nx; p.vy += k * ny; p.vz += k * nz;
        q.vx -= k * nx; q.vy -= k * ny; q.vz -= k * nz;
      }
    }
  }
  const max = 1 - R;
  for (const b of balls) {
    const d = Math.hypot(b.x, b.y, b.z);
    if (d <= max) continue;
    const nx = b.x / d, ny = b.y / d, nz = b.z / d;
    b.x = nx * max; b.y = ny * max; b.z = nz * max;
    const vn = b.vx * nx + b.vy * ny + b.vz * nz;
    if (vn > 0) { b.vx -= 1.4 * vn * nx; b.vy -= 1.4 * vn * ny; b.vz -= 1.4 * vn * nz; }
    // Le grillage entraîne la boule : elle monte derrière puis retombe vers le public
    b.vx -= 0.1 * b.vx;
    b.vy += 0.1 * (-omega * b.z - b.vy);
    b.vz += 0.1 * (omega * b.y - b.vz);
  }
}

function drawBall(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, angle: number, text: string, shade = 0) {
  g.fillStyle = color;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  if (text) {
    g.fillStyle = '#fffdf8';
    g.beginPath(); g.arc(x, y, r * 0.64, 0, 7); g.fill();
    g.save();
    g.translate(x, y); g.rotate(Math.sin(angle) * 0.6);
    g.fillStyle = '#0b2545';
    g.font = `700 ${r * Math.min(0.74, 1.95 / text.length)}px Poppins, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 0, r * 0.05);
    g.restore();
  }
  // Volume : ombre sur le bord, reflet brillant en haut à gauche
  const dark = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.35, x, y, r);
  dark.addColorStop(0, 'rgba(0,0,0,0)'); dark.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = dark;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  const shine = g.createRadialGradient(x - r * 0.38, y - r * 0.5, 0, x - r * 0.38, y - r * 0.5, r * 0.45);
  shine.addColorStop(0, 'rgba(255,255,255,0.95)'); shine.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = shine;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  if (shade > 0) { // au fond de la cage : plus sombre
    g.fillStyle = `rgba(7, 24, 46, ${shade})`;
    g.beginPath(); g.arc(x, y, r + 0.5, 0, 7); g.fill();
  }
}

/** Boulier de tombola en 3D : la sphère tourne, les boules se mélangent, puis une boule tombe dans la coupelle. */
export default function RaffleDrum({ first, last, win }: { first: number; last: number; win: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext('2d')!;
    const logo = new Image();
    logo.src = '/brand/logo-mark.png';
    const balls: Ball[] = sample(first, last, win).map((n, i) => ({
      x: ((i % 4) - 1.5) * 0.31, y: -0.5 + Math.floor(i / 12) * 0.31, z: ((Math.floor(i / 4) % 3) - 1) * 0.31,
      vx: Math.random() * 0.2 - 0.1, vy: 0, vz: Math.random() * 0.2 - 0.1, a: Math.random() * 6, n: String(n), color: COLORS[i % COLORS.length],
    }));
    for (let i = 0; i < 90; i++) move(balls, 0); // déjà posées au fond de la cage au départ
    const started = performance.now();
    let before = started, late = 0, angle = 0, frame = 0;

    const draw = (now: number) => {
      const ms = now - started;
      late = Math.min(late + (now - before) / 1000, 0.05); // onglet en pause : on ne rattrape pas tout d'un coup
      before = now;
      const omega = speed(ms);
      for (; late >= STEP; late -= STEP) { move(balls, omega); angle += omega * STEP; }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr);
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
      const s = Math.min(h / 2.72, w / 3.15);
      const cx = w / 2, cy = (h - 2.72 * s) / 2 + 1.07 * s;
      const at = (x: number, y: number, z: number) => { const p = project(x, y, z); return { ...p, x: cx + p.x * s, y: cy + p.y * s }; };
      g.clearRect(0, 0, w, h);
      g.lineCap = 'round'; g.lineJoin = 'round';

      const metal = (x0: number, x1: number) => {
        const m = g.createLinearGradient(x0, 0, x1, 0);
        m.addColorStop(0, '#8a6212'); m.addColorStop(0.3, '#f8dc7c'); m.addColorStop(0.5, '#fff3c4'); m.addColorStop(0.7, '#d9a43a'); m.addColorStop(1, '#7a5510');
        return m;
      };
      const line = (color: string | CanvasGradient, width: number, ...pts: { x: number; y: number }[]) => {
        g.strokeStyle = color; g.lineWidth = width;
        g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
      };

      // Grillage : barreaux d'un pôle à l'autre (ils tournent) et anneaux autour de l'axe
      const back = new Path2D(), front = new Path2D();
      const wire = (pts: Point[]) => {
        for (let i = 1; i < pts.length; i++) {
          const path = pts[i].z + pts[i - 1].z < 0 ? back : front;
          path.moveTo(pts[i - 1].x, pts[i - 1].y); path.lineTo(pts[i].x, pts[i].y);
        }
      };
      for (let i = 0; i < 18; i++) {
        const a = angle + (i * Math.PI) / 9;
        wire(Array.from({ length: 25 }, (_, j) => { const t = (j / 24) * Math.PI, q = Math.sin(t); return at(-Math.cos(t), q * Math.cos(a), q * Math.sin(a)); }));
      }
      for (const x of [-0.92, -0.72, -0.38, 0, 0.38, 0.72, 0.92]) {
        const q = Math.sqrt(1 - x * x);
        wire(Array.from({ length: 49 }, (_, j) => { const t = (j / 24) * Math.PI; return at(x, q * Math.cos(t), q * Math.sin(t)); }));
      }

      const left = at(-1.12, 0, 0), right = at(1.12, 0, 0);
      const foot = cy + 1.32 * s; // haut du socle
      const post = (p: { x: number; y: number }, dir: number) => {
        const x = p.x + dir * 0.03 * s;
        line('rgba(0,0,0,0.35)', s * 0.1, { x: x + s * 0.02, y: p.y }, { x: x + s * 0.02, y: foot });
        line(metal(x - s * 0.05, x + s * 0.05), s * 0.085, { x, y: p.y }, { x, y: foot });
      };
      // Fond : ombre au sol, montant éloigné, intérieur de la sphère, grillage arrière
      const ground = g.createRadialGradient(cx, 0, 0, cx, 0, s * 1.5);
      ground.addColorStop(0, 'rgba(0,0,0,0.55)'); ground.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(0, cy + 1.62 * s); g.scale(1, 0.09); g.fillStyle = ground; g.beginPath(); g.arc(cx, 0, s * 1.5, 0, 7); g.fill(); g.restore();
      post(left, -1);
      const inside = g.createRadialGradient(cx - s * 0.3, cy - s * 0.4, s * 0.1, cx, cy, s * 1.02);
      inside.addColorStop(0, 'rgba(58, 110, 170, 0.45)'); inside.addColorStop(1, 'rgba(8, 26, 50, 0.75)');
      g.fillStyle = inside;
      g.beginPath(); g.arc(cx, cy, s * 1.02, 0, 7); g.fill();
      g.strokeStyle = '#7d5c1a'; g.lineWidth = s * 0.011; g.stroke(back);

      // Boules, du fond vers l'avant
      balls.map((b) => ({ b, p: at(b.x, b.y, b.z) })).sort((u, v) => u.p.z - v.p.z)
        .forEach(({ b, p }) => drawBall(g, p.x, p.y, R * s * p.k, b.color, b.a, b.n, clamp((0.35 - p.z) * 0.38)));

      // Devant : grillage, reflet de la sphère, axe et manivelle
      g.strokeStyle = metal(cx - s, cx + s); g.lineWidth = s * 0.016; g.stroke(front);
      const glow = g.createRadialGradient(cx - s * 0.42, cy - s * 0.55, 0, cx - s * 0.42, cy - s * 0.55, s * 0.75);
      glow.addColorStop(0, 'rgba(255,255,255,0.2)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = glow;
      g.beginPath(); g.arc(cx, cy, s * 1.02, 0, 7); g.fill();
      for (const [a, b] of [[at(-0.98, 0, 0), left], [at(0.98, 0, 0), right]]) line(metal(a.x - s * 0.1, a.x + s * 0.1), s * 0.11, a, b);
      post(right, 1);
      const arm = (r: number, x: number) => at(x, r * Math.cos(angle), r * Math.sin(angle));
      line('#d9a43a', s * 0.05, at(1.12, 0, 0), at(1.3, 0, 0), arm(0.36, 1.3));
      line('#8f1a20', s * 0.1, arm(0.36, 1.34), arm(0.36, 1.52));

      // Socle au logo Kidima
      const bw = s * 1.3, bh = s * 0.3;
      const base = g.createLinearGradient(0, foot, 0, foot + bh);
      base.addColorStop(0, '#1d4a80'); base.addColorStop(0.15, '#143a68'); base.addColorStop(1, '#081a33');
      g.fillStyle = base; g.strokeStyle = metal(cx - bw, cx + bw); g.lineWidth = s * 0.028;
      g.beginPath(); g.roundRect(cx - bw, foot, bw * 2, bh, s * 0.07); g.fill(); g.stroke();
      g.fillStyle = '#f2c14e'; g.textBaseline = 'middle'; g.textAlign = 'center';
      g.font = `700 ${s * 0.115}px Poppins, sans-serif`;
      g.fillText('KIDIMA', cx - bw * 0.6, foot + bh * 0.54);
      g.fillText('TOMBOLA', cx + bw * 0.6, foot + bh * 0.54);
      // Coupelle au centre, où arrive la boule
      const cup = s * 0.24;
      g.fillStyle = '#061428'; g.strokeStyle = metal(cx - cup, cx + cup); g.lineWidth = s * 0.03;
      g.beginPath(); g.arc(cx, foot + bh * 0.4, cup, 0, 7); g.fill(); g.stroke();

      const out = clamp((ms - SPIN_MS) / (EXIT_MS * 0.75));
      if (out > 0) {
        // La boule gagnante (sans montrer son numéro) tombe et rebondit
        const top = cy + s * 0.9, end = foot + bh * 0.4;
        const drop = out < 0.45 ? (out / 0.45) ** 2 : 1 - 0.3 * Math.sin(((out - 0.45) / 0.55) * Math.PI);
        drawBall(g, cx, top + (end - top) * drop, s * 0.19, '#f2c14e', 0, '');
      } else if (logo.complete && logo.naturalWidth) {
        g.save();
        g.beginPath(); g.arc(cx, foot + bh * 0.4, cup * 0.93, 0, 7); g.clip();
        g.drawImage(logo, cx - cup * 0.93, foot + bh * 0.4 - cup * 0.93, cup * 1.86, cup * 1.86);
        g.restore();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [first, last, win]);

  return <canvas ref={canvas} className="raffle-drum" aria-hidden />;
}
