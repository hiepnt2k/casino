import { LETTERS, column } from '@/lib/bingo/engine';
import { BALL_COLORS } from './Ball';

/** A glass globe of numbered balls, blown about while a draw runs. The globe has radius 1. */

const BALL = 0.135;
const GRAVITY = 5.2;

interface Body {
  number: number;
  p: [number, number, number];
  v: [number, number, number];
  tilt: number;
}

const between = (a: number, b: number) => a + Math.random() * (b - a);

function paint(number: number, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const [light, main, dark] = BALL_COLORS[column(number)];
  const r = size / 2;
  const body = ctx.createRadialGradient(r * 0.68, r * 0.52, 0, r, r, r);
  body.addColorStop(0, light);
  body.addColorStop(0.45, main);
  body.addColorStop(1, dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(r, r, r - 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8f4ea';
  ctx.beginPath();
  ctx.arc(r, r, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17181d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${r * 0.36}px sans-serif`;
  ctx.fillText(LETTERS[column(number)], r, r * 0.68);
  ctx.font = `800 ${r * 0.62}px sans-serif`;
  ctx.fillText(String(number), r, r * 1.17);
  return canvas;
}

export class Globe {
  private balls: Body[] = [];
  private sprites = new Map<number, HTMLCanvasElement>();
  private spriteSize = 0;

  /** Keeps the balls that are still inside. Missing ones drop in from the top. */
  setInside(numbers: number[]) {
    const wanted = new Set(numbers);
    this.balls = this.balls.filter((ball) => wanted.delete(ball.number));
    for (const number of wanted) {
      this.balls.push({
        number,
        p: [between(-0.45, 0.45), between(0.1, 0.75), between(-0.45, 0.45)],
        v: [0, 0, 0],
        tilt: between(-0.7, 0.7),
      });
    }
  }

  /** Moves everything on by `dt` seconds. */
  step(dt: number, blowing: boolean) {
    const { balls } = this;
    for (const { p, v } of balls) {
      v[1] -= GRAVITY * dt;
      if (blowing) {
        // A jet from below that fades with height and away from the middle, and some turbulence.
        const jet = Math.exp(-(p[0] * p[0] + p[2] * p[2]) * 4) * Math.max(0, 0.5 - p[1]);
        v[1] += 34 * jet * dt;
        for (let k = 0; k < 3; k++) v[k] += between(-22, 22) * dt;
      }
      const drag = Math.exp(-(blowing ? 0.9 : 2.6) * dt);
      for (let k = 0; k < 3; k++) {
        v[k] *= drag;
        p[k] += v[k] * dt;
      }
    }
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        const [x, y, z] = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]];
        const gap = x * x + y * y + z * z;
        if (gap >= 4 * BALL * BALL || gap < 1e-9) continue;
        const d = Math.sqrt(gap);
        const n = [x / d, y / d, z / d];
        const push = (2 * BALL - d) * 0.45;
        const speed = (b.v[0] - a.v[0]) * n[0] + (b.v[1] - a.v[1]) * n[1] + (b.v[2] - a.v[2]) * n[2];
        const kick = speed < 0 ? speed * (blowing ? 0.85 : 0.55) : 0;
        for (let k = 0; k < 3; k++) {
          a.p[k] -= n[k] * push;
          b.p[k] += n[k] * push;
          a.v[k] += n[k] * kick;
          b.v[k] -= n[k] * kick;
        }
      }
    }
    const wall = 0.97 - BALL;
    for (const { p, v } of balls) {
      const d = Math.hypot(p[0], p[1], p[2]);
      if (d <= wall) continue;
      const out = (v[0] * p[0] + v[1] * p[1] + v[2] * p[2]) / d;
      for (let k = 0; k < 3; k++) {
        const n = p[k] / d;
        p[k] = n * wall;
        if (out > 0) v[k] -= n * out * (blowing ? 1.6 : 1.15);
      }
    }
    for (const ball of balls) ball.tilt += ball.v[0] * dt * -1.6;
  }

  settle() {
    for (let i = 0; i < 160; i++) this.step(1 / 60, false);
  }

  draw(canvas: HTMLCanvasElement) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.round(Math.min(canvas.clientWidth, canvas.clientHeight) * ratio);
    const ctx = canvas.getContext('2d');
    if (!ctx || size === 0) return;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    ctx.clearRect(0, 0, size, size);
    const middle = size / 2;
    const radius = middle * 0.96;
    const spriteSize = Math.ceil(radius * BALL * 2 * 1.2);
    if (spriteSize !== this.spriteSize) {
      this.sprites.clear();
      this.spriteSize = spriteSize;
    }

    const back = ctx.createRadialGradient(middle, middle * 0.8, 0, middle, middle, radius);
    back.addColorStop(0, 'rgba(120,150,190,0.16)');
    back.addColorStop(0.8, 'rgba(40,55,80,0.35)');
    back.addColorStop(1, 'rgba(170,200,235,0.38)');
    ctx.fillStyle = back;
    ctx.beginPath();
    ctx.arc(middle, middle, radius, 0, Math.PI * 2);
    ctx.fill();

    // Far balls first, a little smaller and darker.
    for (const ball of [...this.balls].sort((a, b) => a.p[2] - b.p[2])) {
      let sprite = this.sprites.get(ball.number);
      if (!sprite) this.sprites.set(ball.number, (sprite = paint(ball.number, spriteSize)));
      const [x, y, z] = ball.p;
      const near = 1 + z * 0.14;
      const r = radius * BALL * near;
      ctx.save();
      ctx.translate(middle + x * radius * (0.96 + z * 0.04), middle - y * radius * (0.96 + z * 0.04));
      ctx.rotate(ball.tilt);
      ctx.drawImage(sprite, -r, -r, r * 2, r * 2);
      ctx.globalAlpha = Math.max(0, 0.34 - z * 0.42);
      ctx.fillStyle = '#070a12';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Glass: a bright rim and two reflections.
    const glass = ctx.createRadialGradient(middle, middle, radius * 0.78, middle, middle, radius);
    glass.addColorStop(0, 'rgba(255,255,255,0)');
    glass.addColorStop(1, 'rgba(220,235,255,0.42)');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(middle, middle, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = radius * 0.05;
    ctx.beginPath();
    ctx.arc(middle, middle, radius * 0.86, Math.PI * 1.1, Math.PI * 1.36);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(middle, middle, radius * 0.88, Math.PI * 0.12, Math.PI * 0.3);
    ctx.stroke();
  }
}
