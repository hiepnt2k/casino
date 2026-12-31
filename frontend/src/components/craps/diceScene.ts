import type { Dice } from '@/lib/craps/engine';

/** Draws two dice on a transparent canvas: rounded, glossy, with drilled pips and a soft shadow. */

const VERTEX = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

// One unit is the edge of a die. The table is the plane y = 0 and +z points at the player.
const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uScale;
uniform float uSamples;
uniform mat3 uTurn[2];
uniform vec3 uPos[2];

const float R = 0.105;
const float DIST = 11.0;
const vec3 KEY = vec3(-0.46, 0.80, 0.38);

float box(vec3 p) {
  vec3 q = abs(p) - (0.5 - R);
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - R;
}

void near(vec2 uv, vec2 c, inout vec2 best) {
  if (length(uv - c) < length(best)) best = uv - c;
}

// Offset from the closest pip. Opposite faces add up to seven.
vec2 pip(vec3 p) {
  vec3 a = abs(p);
  vec2 uv;
  float v;
  if (a.y > a.x && a.y > a.z) { uv = p.xz; v = p.y > 0.0 ? 1.0 : 6.0; }
  else if (a.z > a.x) { uv = p.xy; v = p.z > 0.0 ? 2.0 : 5.0; }
  else { uv = p.zy; v = p.x > 0.0 ? 3.0 : 4.0; }
  const float s = 0.235;
  vec2 best = vec2(9.0);
  if (mod(v, 2.0) > 0.5) near(uv, vec2(0.0), best);
  if (v > 1.5) { near(uv, vec2(s, s), best); near(uv, vec2(-s, -s), best); }
  if (v > 3.5) { near(uv, vec2(s, -s), best); near(uv, vec2(-s, s), best); }
  if (v > 5.5) { near(uv, vec2(s, 0.0), best); near(uv, vec2(-s, 0.0), best); }
  return best;
}

vec3 faceVector(vec3 p, vec2 d) {
  vec3 a = abs(p);
  if (a.y > a.x && a.y > a.z) return vec3(d.x, 0.0, d.y);
  if (a.z > a.x) return vec3(d.x, d.y, 0.0);
  return vec3(0.0, d.y, d.x);
}

float march(vec3 o, vec3 d) {
  float b = dot(o, d);
  float h = b * b - dot(o, o) + 0.72;
  if (h < 0.0) return -1.0;
  h = sqrt(h);
  float t = max(-b - h, 0.0);
  float end = -b + h;
  for (int i = 0; i < 48; i++) {
    float s = box(o + d * t);
    if (s < 0.0012) return t;
    t += s;
    if (t > end) break;
  }
  return -1.0;
}

float shadow(vec3 o, vec3 d) {
  float b = dot(o, d);
  float h = b * b - dot(o, o) + 1.6;
  if (h < 0.0) return 1.0;
  float t = max(-b - sqrt(h), 0.02);
  float light = 1.0;
  for (int i = 0; i < 22; i++) {
    float s = box(o + d * t);
    light = min(light, 0.5 + 4.0 * s / (0.35 + t));
    if (light < 0.02) return 0.0;
    t += max(s, 0.04);
    if (t > 5.0) break;
  }
  light = clamp(light, 0.0, 1.0);
  return light * light * (3.0 - 2.0 * light);
}

vec3 shade(vec3 p, mat3 turn, vec3 ray, float lit) {
  vec3 key = normalize(KEY);
  vec3 q = p;
  vec3 local = normalize(sign(q) * max(abs(q) - (0.5 - R), 0.0) + 1e-5);
  vec2 off = pip(p);
  float d = length(off);
  float blur = 1.2 / uScale;
  float inPip = 1.0 - smoothstep(0.088 - blur, 0.088 + blur, d);
  // The pips are drilled in, so their walls lean towards the middle.
  local = normalize(local - inPip * faceVector(p, off) * 5.5);
  vec3 n = turn * local;
  vec3 view = -ray;
  float facing = max(dot(n, view), 0.0);
  float diffuse = max(dot(n, key), 0.0) * lit;
  vec3 bounce = reflect(ray, n);
  float fresnel = 0.05 + 0.95 * pow(1.0 - facing, 5.0);

  // Light passes through the red a little: it glows near the edges and away from the lamp.
  float edge = smoothstep(0.30, 0.5, max(min(abs(p.x), abs(p.y)), max(min(abs(p.y), abs(p.z)), min(abs(p.x), abs(p.z)))));
  vec3 red = mix(vec3(0.50, 0.006, 0.018), vec3(0.80, 0.022, 0.035), edge);
  vec3 body = red * (0.20 + 1.0 * diffuse + 0.16 * max(n.y, 0.0));
  body += vec3(0.20, 0.004, 0.008) * (0.5 - dot(turn * p, key));
  vec3 ivory = vec3(0.93, 0.89, 0.80) * (0.34 + 0.78 * diffuse);
  ivory *= 1.0 - 0.35 * smoothstep(0.055, 0.088, d);
  vec3 color = mix(body, ivory, inPip);

  float lamp = pow(max(dot(bounce, key), 0.0), 70.0) * 1.3 + pow(max(dot(bounce, key), 0.0), 9.0) * 0.10;
  float room = smoothstep(-0.1, 0.9, bounce.y) * 0.55;
  color += vec3(1.0, 0.95, 0.86) * (lamp * lit + room * fresnel) * (1.0 - 0.7 * inPip);
  // A faint band of light across each polished face.
  vec3 w = turn * p;
  float band = smoothstep(0.42, 0.0, abs(w.x * 0.8 + w.y * 0.5 - w.z * 0.35 + 0.16));
  color += vec3(1.0, 0.8, 0.75) * band * 0.022 * (1.0 - inPip);
  return color;
}

vec4 sampleAt(vec2 px) {
  vec2 uv = (px - 0.5 * uRes) / uScale;
  const float pitch = 0.93;
  vec3 back = vec3(0.0, sin(pitch), cos(pitch));
  vec3 up = vec3(0.0, cos(pitch), -sin(pitch));
  vec3 eye = vec3(0.0, 0.42, 0.0) + back * DIST;
  vec3 ray = normalize(vec3(uv.x, 0.0, 0.0) + up * uv.y - back * DIST);

  float bestT = 1e5;
  int hit = -1;
  for (int i = 0; i < 2; i++) {
    float t = march((eye - uPos[i]) * uTurn[i], ray * uTurn[i]);
    if (t > 0.0 && t < bestT) { bestT = t; hit = i; }
  }
  vec3 key = normalize(KEY);
  if (hit >= 0) {
    vec3 at = eye + ray * bestT;
    if (hit == 0) {
      float lit = shadow((at - uPos[1]) * uTurn[1], key * uTurn[1]);
      return vec4(pow(shade((at - uPos[0]) * uTurn[0], uTurn[0], ray, lit), vec3(0.4545)), 1.0);
    }
    float lit = shadow((at - uPos[0]) * uTurn[0], key * uTurn[0]);
    return vec4(pow(shade((at - uPos[1]) * uTurn[1], uTurn[1], ray, lit), vec3(0.4545)), 1.0);
  }

  vec3 ground = eye - ray * (eye.y / ray.y);
  float light = 1.0;
  float glow = 0.0;
  for (int i = 0; i < 2; i++) {
    vec3 o = (ground - uPos[i]) * uTurn[i];
    float gap = max(box(o), 0.0);
    light *= mix(0.42, 1.0, shadow(o, key * uTurn[i])) * (1.0 - 0.45 * exp(-gap * 9.0));
    glow += exp(-gap * 6.0);
  }
  float dark = 1.0 - light;
  // Some red shines through onto the felt.
  return vec4(vec3(0.20, 0.0, 0.0) * min(glow, 1.0) * dark, dark);
}

void main() {
  vec4 sum = vec4(0.0);
  if (uSamples < 1.5) sum = sampleAt(gl_FragCoord.xy);
  else {
    sum += sampleAt(gl_FragCoord.xy + vec2(-0.125, -0.375));
    sum += sampleAt(gl_FragCoord.xy + vec2(0.375, -0.125));
    sum += sampleAt(gl_FragCoord.xy + vec2(-0.375, 0.125));
    sum += sampleAt(gl_FragCoord.xy + vec2(0.125, 0.375));
    sum *= 0.25;
  }
  gl_FragColor = sum;
}`;

/** Row by row. */
type Matrix = [number, number, number, number, number, number, number, number, number];

const multiply = (a: Matrix, b: Matrix) =>
  a.map((_, i) => {
    const row = Math.floor(i / 3) * 3;
    const col = i % 3;
    return a[row] * b[col] + a[row + 1] * b[col + 3] + a[row + 2] * b[col + 6];
  }) as Matrix;

function turnX(angle: number): Matrix {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [1, 0, 0, 0, c, -s, 0, s, c];
}
function turnY(angle: number): Matrix {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [c, 0, s, 0, 1, 0, -s, 0, c];
}
function turnZ(angle: number): Matrix {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

const QUARTER = Math.PI / 2;

/** Brings a value to the top. Matches the faces in the shader. */
const ON_TOP: Record<number, Matrix> = {
  1: turnX(0),
  2: turnX(-QUARTER),
  3: turnZ(QUARTER),
  4: turnZ(-QUARTER),
  5: turnX(QUARTER),
  6: turnX(Math.PI),
};

/** Where each die comes to rest and how long it rolls. The right one trails, so they never touch. */
const RESTS = [
  { x: -0.82, z: 0.1, yaw: 0.44, ms: 1400 },
  { x: 0.82, z: -0.1, yaw: 0.2, ms: 1560 },
];

const ROUNDING = 0.105;
export const THROW_MS = 1560;

/** Position and turn of a die `ms` after the throw, rolling in from `reach` edges to the right. */
function pose(index: number, value: number, ms: number, reach: number) {
  const { x, z, yaw, ms: length } = RESTS[index];
  const t = Math.min(ms / length, 1);
  // Quarter turns still to go. Rolling one edge length takes one quarter turn.
  const left = reach * (1 - t) ** 1.35;
  const turn = multiply(multiply(turnY(yaw), turnZ(-left * QUARTER)), ON_TOP[value]);
  // Height at which the lowest corner just touches the felt.
  const touching = (0.5 - ROUNDING) * (Math.abs(turn[3]) + Math.abs(turn[4]) + Math.abs(turn[5])) + ROUNDING;
  const air = Math.max(0, 1 - t / 0.62);
  const hop = 1.2 * air ** 1.4 * Math.abs(Math.cos((t / 0.62) * 2.5 * Math.PI + index * 0.5));
  return {
    turn,
    position: [x + left, touching + hop, z - Math.sin(yaw) * 1.2 * (1 - Math.exp(-left / 1.2))],
  };
}

export interface DiceScene {
  draw: (dice: Dice, ms: number) => void;
}

/** Null where WebGL is missing. */
export function createDiceScene(canvas: HTMLCanvasElement): DiceScene | null {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [res, scale, samples, turns, positions] = [at('uRes'), at('uScale'), at('uSamples'), at('uTurn'), at('uPos')];

  return {
    draw(dice, ms) {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (width === 0 || height === 0) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const edge = Math.min(width / 3.7, height / 1.9, 100);
      // Far enough to start outside the canvas.
      const reach = Math.max(4.4, width / 2 / edge + 1.5);
      const poses = dice.map((value, i) => pose(i, value, ms, reach));
      gl.viewport(0, 0, w, h);
      gl.uniform2f(res, w, h);
      gl.uniform1f(scale, edge * ratio);
      gl.uniform1f(samples, ratio < 1.75 ? 4 : 1);
      // WebGL reads matrices column by column.
      gl.uniformMatrix3fv(turns, false, poses.flatMap(({ turn: m }) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]));
      gl.uniform3fv(positions, poses.flatMap(({ position }) => position));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
