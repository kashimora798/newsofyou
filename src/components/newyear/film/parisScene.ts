/**
 * Chapter 06: Paris, One Minute Before Midnight (faithful WebGL2 port of paris_new_year.py).
 *
 * Keeps the original's Eiffel Tower beam-by-beam geometry, Haussmann city windows,
 * lamps, plane trees, arch bridge, rotating summit beacon, rippled Seine water
 * reflection, letter-spark fireworks ("happynewyear"), crimson heart shell, HDR
 * separable bloom, tone mapping, vignette & film grain — and dynamically generates
 * crisp golden sky-words spelling the target year and "KRATAGYA & ANSHIKA".
 */

import { compileProgram, createRenderTarget, deleteTarget, type RenderTarget } from "./formfluxCore";

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const WISH = "happynewyear";
const TALL = 1.78;

function createRng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function sampleWordsInSky(lines: string[], mobile: boolean): Float32Array {
  const c = document.createElement("canvas");
  const w = 1024;
  const h = 384;
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const sizes = lines.length === 3 ? [86, 134, 62] : [96, 128];
  const ys = lines.length === 3 ? [88, 206, 312] : [132, 260];
  lines.forEach((line, idx) => {
    ctx.font = `700 ${sizes[idx] ?? 76}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(line, w / 2, ys[idx] ?? h / 2);
  });

  const data = ctx.getImageData(0, 0, w, h).data;
  const step = mobile ? 5 : 4;
  const pts: number[] = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const idx = (y * w + x) * 4;
      if (data[idx] > 140) {
        const nx = (x / w - 0.5) * 1.48;
        const ny = (0.5 - y / h) * 0.56;
        pts.push(nx, ny);
      }
    }
  }
  return new Float32Array(pts);
}

const COMMON = `#version 300 es
precision highp float;
uniform float T, asp, px;
uniform mat3 R;
uniform vec3 eye;
out vec4 col;
const float F = 2.7475;
float ease(float a, float b, float x){ x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
float h1(float x){ return fract(sin(x * 91.345) * 47453.545); }
float put(vec3 p, float size){
  vec3 v = R * (p - eye);
  float z = -v.z;
  gl_Position = vec4(v.x * F / asp, v.y * F, 0., z);
  float b = size * 5. / max(z, 0.25);
  gl_PointSize = max(b, 1.15) * px;
  return min(b * b / 1.32, 1.);
}
`;

const TOWER_VS = COMMON + `
layout(location=0) in vec4 A;
layout(location=1) in vec4 B;
void main(){
  float h = B.w;
  float up = (T + .15) / 3.0 * 1.12;
  float k = ease(h + .10 * B.x - .10, h + .10 * B.x + .16, up);
  float a = B.y * 6.2831 + T * 1.6 + 5. * k;
  vec3 far = vec3(cos(a) * (.10 + .30 * B.z), .25 * B.x - .22, sin(a) * (.10 + .30 * B.z));
  vec3 p = A.xyz + far * pow(1. - k, 2.);
  vec3 c = mix(vec3(1.45, .60, .10), vec3(1.7, 1.05, .42), clamp(A.w, 0., 1.) * B.y) * (.22 + .78 * A.w);
  float show = ease(4.2, 4.6, T);
  float tw = pow(.5 + .5 * sin(T * (5. + 9. * B.x) + B.z * 90.), 26.) * step(.955, B.y) * show;
  c = c * (1. + .30 * show) + vec3(7., 6.4, 5.6) * tw + vec3(1.2, .7, .2) * (1. - k) * k * 2.;
  float s = put(p, 1.75 + 1.6 * tw + .5 * A.w);
  col = vec4(c * s * mix(.0, .54, k * k), 0.);
}`;

const CITY_VS = COMMON + `
layout(location=0) in vec4 A;
layout(location=1) in vec4 B;
void main(){
  float on = ease(0., .5, T - 1.2 - .42 * abs(A.x) - .5 * B.y);
  vec3 c = mix(vec3(.55, .75, 1.3), vec3(1.6, .82, .28), B.x);
  if (B.w > 1.5 && B.w < 2.5) c *= .20;
  if (B.w > 3.5 && B.w < 4.5) c = vec3(.05, .09, .03) + vec3(.16, .085, .02) * B.z;
  if (B.w > 4.5) c *= .55;
  vec3 p = A.xyz;
  if (B.w > 3.5 && B.w < 4.5) p.x += .003 * sin(T * 1.4 + B.y * 20.);
  float lampy = step(2.5, B.w) * step(B.w, 3.5);
  float s = put(p, 1.5 + A.w * (1. + 1.2 * lampy));
  col = vec4(c * s * on * (.80 + .7 * lampy) * (.9 + .1 * sin(T * 3. + B.z * 50.)), 0.);
}`;

const SKY_HELPER = `
layout(location=2) in vec4 P;
layout(location=3) in vec4 Q;
vec3 tint(float h, float t){
  vec3 a, b;
  if (h < .5) { a = vec3(1.8, 1.10, .38); b = vec3(1.5, .48, .07); }
  else if (h < 1.5) { a = vec3(1.8, .55, .85); b = vec3(1.3, .07, .34); }
  else if (h < 2.5) { a = vec3(.55, .95, 1.9); b = vec3(.08, .22, 1.6); }
  else if (h < 3.5) { a = vec3(1.2, .70, 1.9); b = vec3(.52, .12, 1.5); }
  else if (h < 4.5) { a = vec3(1.7, 1.65, 1.6); b = vec3(1.1, 1.1, 1.25); }
  else { a = vec3(1.9, .42, .32); b = vec3(1.5, .04, .06); }
  return mix(a, b, t);
}
vec3 fall(vec3 d, float s, float id, float a){
  if (Q.z > 1.5) {
    float t = id * 6.2831853;
    float x = 16. * pow(sin(t), 3.);
    float y = 13. * cos(t) - 5. * cos(2. * t) - 2. * cos(3. * t) - cos(4. * t);
    d = vec3(x, y + 1.5, 2.6 * sin(id * 170.)) / 16.;
  }
  float long_ = Q.z > .5 && Q.z < 1.5 ? 1. : 0.;
  float r = Q.x * (1. - exp(-a * mix(3.1, 2.1, long_))) * mix(Q.z > 1.5 ? .52 : .16, 1., s) * (Q.z > 1.5 ? 1. : .70 + .38 * h1(id * 57. + Q.w));
  vec3 p = P.xyz + d * r;
  float g = mix(.050, .135, long_);
  p.y -= g * a * a * pow(s, 1.4) * .8 + g * .22 * a * a;
  p.x += .012 * a * a * s;
  return p;
}
float life(float a, float s){
  float long_ = Q.z > .5 ? 1. : 0.;
  return ease(0., .05, a) * exp(-max(a - mix(.95, 1.5, long_), 0.) / mix(.55, .85, long_)) * smoothstep(-.12, .10, s - ease(.7, mix(2.3, 3.6, long_), a) * .92);
}
`;

const SPARK_VS = COMMON + `layout(location=0) in vec4 A; layout(location=1) in vec4 B;` + SKY_HELPER + `
void main(){
  float a = T - P.w;
  vec3 c, p;
  float s = A.w, size = 1.5, b;
  if (B.x < .5) {
    float up = clamp((a + 1.05) / 1.05, 0., 1.);
    float k = 1. - pow(1. - up, 1.9);
    float t = max(k - .20 * s * s * (1.2 - up), 0.);
    p = vec3(P.x * mix(.72, 1., t) + .010 * sin(t * 18. + Q.w * 40.) + (B.z - .5) * .012 * s, P.y * t, P.z);
    p.y -= .05 * s * B.w * up;
    c = vec3(1.7, .95, .38);
    b = step(-1.05, a) * step(a, .06) * pow(1. - s, 1.6) * (.4 + .6 * B.w) * ease(0., .1, up);
  } else {
    p = fall(A.xyz, s, B.y, max(a, 0.));
    p += (vec3(B.z, B.w, h1(B.z * 7.)) - .5) * .034 * (.3 + a * .6);
    c = tint(Q.y, ease(.0, .75, a) * (1. - .4 * s)) + vec3(1.4) * exp(-a * 5.);
    b = step(0., a) * life(a, s) * (.35 + .65 * pow(s, 1.5)) * (.45 + .55 * sin(T * (16. + 14. * B.z) + B.w * 80.));
    size = 1.6 + 2.0 * step(.955, s) * step(.5, B.w);
    b *= 1. + 1.2 * step(.955, s);
  }
  float z = put(p, size);
  col = vec4(c * z * b * 1.25, 0.);
  if (b < .002) gl_Position = vec4(9.);
}`;

const LETTER_VS = COMMON + `layout(location=0) in vec4 A; layout(location=1) in vec4 B; flat out vec3 ink;` + SKY_HELPER + `
void main(){
  float a = max(T - P.w, 0.);
  float side = dot(A.xyz, vec3(R[0][0], R[1][0], R[2][0])) < 0. && Q.z < 1.5 ? -1. : 1.;
  if (Q.z > 1.5) { gl_Position = vec4(9.); col = vec4(0.); ink = vec3(0.); return; }
  vec3 p = fall(A.xyz, A.w, B.y, a);
  vec3 q = fall(A.xyz, A.w + .02, B.y, a);
  vec3 u = R * (p - eye), v = R * (q - eye);
  vec2 d = v.xy / -v.z - u.xy / -u.z;
  ink = vec3(normalize(d + 1e-7) * side, side > 0. ? B.x : B.z);
  float step_ = length(p - fall(A.xyz, A.w + .0833, B.y, a));
  float s = min(step_ * 1.42, .085), z = -u.z;
  put(p, 1.);
  gl_PointSize = s * F * 650. / max(z, 0.25) * px * 1.45;
  float flat_ = smoothstep(.30, .75, length(d) / .02 * .0833 * z / max(step_, 1e-4));
  vec3 c = tint(Q.y, ease(.1, 1.1, a) * .75) + .30 + vec3(1.2) * exp(-a * 5.);
  col = vec4(c * life(a, A.w) * step(P.w, T) * flat_ * (.62 + .38 * sin(T * 9. + B.y * 300. + B.x)) * ease(.05, .25, a) * .92, 0.);
}`;

const WORDS_VS = COMMON + `
layout(location=0) in vec2 A;
uniform float born;
void main(){
  float i = float(gl_VertexID);
  float r1 = h1(i * .137), r2 = h1(i * .731 + 3.), r3 = h1(i * .377 + 9.);
  float a = T - born;
  float k = 1. - exp(-max(a - .10 * r1, 0.) * 2.9);
  float th = r2 * 6.2831;
  vec3 to = vec3(A.x * 2.08, A.y * 2.08 + 2.28, .35);
  vec3 out_ = vec3(cos(th), sin(th) * .8, r3 - .5) * (.25 + .95 * sqrt(r1));
  vec3 p = mix(vec3(0., 2.12, .35) + out_ * k, to, ease(.35, 1.45, a - .25 * r3));
  float drip = step(.88, r1), t = fract(a * (.22 + .2 * r2) + r3);
  p.y -= drip * ease(1.6, 2.4, a) * t * t * .34;
  float fade = mix(1., 1. - t, drip * ease(1.6, 2.4, a));
  vec3 c = mix(vec3(2.6, 2.1, 1.25), vec3(2.2, 1.15, .32), r2) + vec3(1.6) * exp(-max(a, 0.) * 3.);
  float s = put(p, 1.85 + 1.5 * step(.97, r3));
  col = vec4(c * s * fade * step(0., a) * (.64 + .36 * sin(T * (8. + 10. * r1) + r2 * 80.)) * (1. + .5 * step(.97, r3)) * 1.02, 0.);
}`;

const STARS_VS = COMMON + `
layout(location=0) in vec4 A;
void main(){
  vec3 p = vec3((A.x - .5) * 34., .3 + 17. * A.y, -22.);
  put(p, 1.);
  gl_PointSize = (1.1 + 1.6 * pow(A.z, 9.)) * px;
  col = vec4(vec3(.6, .75, 1.1) * (.05 + .6 * pow(A.z, 7.)) * (.7 + .3 * sin(T * (1. + 2. * A.w) + A.x * 90.)), 0.);
}`;

const DOT_FS = `#version 300 es
precision highp float;
in vec4 col;
out vec4 o;
void main(){
  float r = length(gl_PointCoord - .5) * 2.;
  o = vec4(col.rgb * (1. - smoothstep(.25, 1., r)), 1.);
}`;

const GLYPH_FS = `#version 300 es
precision highp float;
in vec4 col;
flat in vec3 ink;
uniform sampler2D font;
out vec4 o;
void main(){
  vec2 g = gl_PointCoord - .5;
  g.y = -g.y;
  vec2 r = vec2(dot(g, ink.xy), dot(g, vec2(-ink.y, ink.x))) * 1.45;
  if (max(abs(r.x), abs(r.y)) > .5) discard;
  o = vec4(col.rgb * texture(font, vec2((r.x + .5 + floor(ink.z + .5)) / 12., .5 - r.y)).r, 1.);
}`;

const FULL_VS = `#version 300 es
out vec2 q;
void main(){
  q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  gl_Position = vec4(q * 2. - 1., 0., 1.);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 q;
out vec4 o;
uniform sampler2D tx;
uniform vec2 dir;
uniform float cut;
void main(){
  vec4 s = vec4(0.);
  float w = 0.;
  for (int i = -4; i <= 4; i++) {
    float g = exp(-float(i * i) / 9.);
    vec4 c = texture(tx, q + dir * (float(i) * 1.65));
    if (cut > 0.) c = min(max(c - cut, 0.), 6.);
    s += c * g;
    w += g;
  }
  o = s / w;
}`;

const SHOW_FS = `#version 300 es
precision highp float;
in vec2 q;
out vec4 o;
uniform sampler2D tx, b1, b2;
uniform float T, asp, shore, alpha;
uniform vec2 tip, heart;
uniform int n;
uniform vec4 G[24];
uniform vec3 K[24];
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
float cloud(vec2 p){ return noise(p) * .5 + noise(p * 2.1 + 7.) * .27 + noise(p * 4.3 + 3.) * .15 + noise(p * 8.7) * .08; }
vec3 air(vec2 q){
  float up = max(q.y - shore, 0.);
  vec3 c = vec3(.0014, .0040, .018) + vec3(.018, .015, .040) * exp(-up * 6.) + vec3(.070, .034, .012) * exp(-up * 17.) * smoothstep(1., 3.4, T);
  float m = cloud(q * vec2(asp, 1.) * 4.2 + vec2(T * .03, -T * .02));
  for (int i = 0; i < n; i++) {
    vec2 d = (q - G[i].xy) * vec2(asp, 1.);
    float r = dot(d, d) / max(G[i].z * G[i].z, 1e-4);
    c += K[i] * G[i].w * (exp(-r * 1.4) * (.25 + 1.5 * m * m) * .14 + exp(-r * 14.) * .10 + exp(-r * .16) * .018);
  }
  vec2 d = (q - tip) * vec2(asp, 1.);
  float on = smoothstep(2.7, 3.2, T);
  for (int k = 0; k < 2; k++) {
    float a = T * .62 + float(k) * 3.14159;
    vec2 v = vec2(cos(a), .06 + .05 * sin(a));
    float l = length(v), al = dot(d, v / l), ac = abs(d.x * v.y - d.y * v.x) / l, w = .004 + al * .055 / max(l, .15);
    if (al > 0.) c += vec3(.85, .80, .72) * on * .13 * exp(-pow(ac / w, 2.)) * exp(-al * 2.4) * smoothstep(0., .02, al) * (.4 + .6 * l);
  }
  d = (q - heart) * vec2(asp, 1.);
  c += vec3(.95, .45, .10) * exp(-dot(d * vec2(2.2, 1.), d * vec2(2.2, 1.)) * 7.) * .034 * smoothstep(0., 3., T);
  return c;
}
vec3 lights(vec2 q){ return texture(tx, q).rgb + texture(b1, q).rgb * .34 + texture(b2, q).rgb * .62 + air(q); }
void main(){
  vec3 c;
  if (q.y >= shore) c = lights(q);
  else {
    float d = (shore - q.y) / max(shore, 0.001), per = 1. / (.05 + d);
    vec2 w = vec2(0.);
    w.x = sin(per * 9. + T * 1.6 + 3. * noise(vec2(q.x * 9., per * 2. + T * .4)))
        + .7 * sin(per * 21. - T * 2.3 + 6. * noise(vec2(q.x * 16., per * 3. - T * .5)))
        + .5 * (noise(vec2(q.x * 60. * (1. - .5 * d), per * 14. + T)) - .5);
    vec2 p = vec2(q.x + w.x * (.0010 + .0085 * d), shore + (shore - q.y) * (1.25 + 2.1 * d) + w.x * (.002 + .016 * d));
    vec3 s = vec3(0.);
    for (int i = -2; i <= 2; i++) s += lights(p + vec2(0., float(i) * (.0015 + .010 * d))) / 5.;
    c = s * vec3(.50, .54, .64) * (1. - .30 * d) * (.80 + .35 * w.x * .5) + vec3(.0008, .0018, .006);
  }
  float m = max(c.r, max(c.g, c.b));
  c *= 1. / (1. + .36 * m);
  c += max(m - 1.8, 0.) * .05;
  c = pow(max(c, 0.), vec3(1. / 2.1));
  c = mix(c * c * 1.10, c, .55);
  c *= 1. - .5 * dot(q - .5, q - .5);
  o = vec4((c + (h(gl_FragCoord.xy + fract(T) * 61.) - .5) * .012) * alpha, 1.);
}`;

const BASE_SHELLS: number[][] = [
  [-0.78, 1.95, -0.3, 4.3, 0.92, 0, 0],
  [0.86, 2.12, -0.5, 5.15, 0.84, 1, 0],
  [-0.98, 1.42, 0.2, 5.85, 0.58, 2, 0],
  [0.92, 1.36, 0.1, 6.35, 0.56, 3, 0],
  [-0.52, 2.35, -0.6, 6.95, 0.82, 5, 0],
  [0.62, 2.32, -0.4, 7.55, 0.80, 0, 1],
  [-0.98, 1.72, 0, 8.35, 0.62, 2, 0],
  [0, 2.42, -0.9, 8.47, 0.66, 4, 0],
  [0.98, 1.72, 0, 8.59, 0.62, 5, 0],
  [0, 2.30, 0.3, 9.85, 0.62, 5, 2],
  [-1.08, 1.30, 0.1, 10.0, 0.46, 3, 0],
  [1.08, 1.30, 0.1, 10.15, 0.46, 2, 0],
  [-1.02, 1.80, -0.4, 11.0, 0.70, 1, 0],
  [1.02, 1.80, -0.4, 11.1, 0.70, 2, 0],
  [0, 2.20, -0.6, 11.2, 0.95, 0, 0],
  [-1.05, 1.10, 0, 12.4, 0.48, 0, 1],
  [1.05, 1.10, 0, 12.85, 0.48, 0, 1],
  [-1.0, 1.25, -0.2, 13.7, 0.46, 1, 0],
  [1.0, 1.25, -0.2, 14.05, 0.46, 3, 0],
];

const HUES: number[][] = [
  [1.5, 0.62, 0.14],
  [1.4, 0.16, 0.46],
  [0.16, 0.38, 1.6],
  [0.70, 0.24, 1.5],
  [1.0, 1.0, 1.15],
  [1.5, 0.10, 0.10],
];

interface Shape {
  vao: WebGLVertexArrayObject;
  buf: WebGLBuffer;
  n: number;
}

export class ParisMidnightRenderer {
  private gl: WebGL2RenderingContext;
  private hdr: boolean;
  private progs: Record<string, ReturnType<typeof compileProgram>>;
  private shapes: Record<string, Shape>;
  private liveBuf: WebGLBuffer;
  private fontTex: WebGLTexture;
  private emptyVao: WebGLVertexArrayObject;
  private S: RenderTarget | null = null;
  private B1: [RenderTarget, RenderTarget] | null = null;
  private B2: [RenderTarget, RenderTarget] | null = null;
  private w = 2;
  private h = 2;
  private extraShells: number[][] = [];
  private shellCursor = 0;

  constructor(gl: WebGL2RenderingContext, year: number, mineName: string, theirName: string, mobile: boolean) {
    this.gl = gl;
    this.hdr = !!gl.getExtension("EXT_color_buffer_float");
    const rnd = createRng(20270101);

    // ---- Eiffel Tower beam by beam (faithful to paris_new_year.py) ----
    const iron: number[] = [];
    const half = (h: number) =>
      h < 0.175
        ? mix(0.19, 0.108, Math.pow(h / 0.175, 0.86))
        : h < 0.35
          ? mix(0.108, 0.06, Math.pow((h - 0.175) / 0.175, 0.86))
          : h < 0.84
            ? 0.0155 + 0.0445 * Math.pow(1 - (h - 0.35) / 0.49, 2.1)
            : 0.015;
    const leg = (h: number) => (h < 0.35 ? mix(0.074, 0.034, h / 0.35) : 0);
    const densScale = mobile ? 0.58 : 0.92;
    const beam = (a: number[], b: number[], glow: number, dens = 620) => {
      const L = Math.hypot(a[0] - b[0], (a[1] - b[1]) * TALL, a[2] - b[2]);
      const n = Math.max(2, Math.ceil(L * dens * densScale * (0.5 + glow)));
      for (let i = 0; i < n; i++) {
        const t = rnd(), j = 0.0011;
        iron.push(
          mix(a[0], b[0], t) * TALL + (rnd() - 0.5) * j,
          mix(a[1], b[1], t) * TALL + (rnd() - 0.5) * j,
          mix(a[2], b[2], t) * TALL + (rnd() - 0.5) * j,
          glow, rnd(), rnd(), rnd(), mix(a[1], b[1], t),
        );
      }
    };
    const column = (cx: (h: number) => number, cz: (h: number) => number, w: (h: number) => number, h0: number, h1: number, rows: number, glow: number) => {
      const c = (h: number, k: number) => [cx(h) + w(h) * [-1, 1, 1, -1][k], h, cz(h) + w(h) * [-1, -1, 1, 1][k]];
      for (let r = 0; r < rows; r++) {
        const a = mix(h0, h1, r / rows), b = mix(h0, h1, (r + 1) / rows);
        for (let k = 0; k < 4; k++) {
          const m = (k + 1) % 4;
          beam(c(a, k), c(b, k), glow, 1450);
          beam(c(a, k), c(b, m), glow * 0.42);
          beam(c(a, m), c(b, k), glow * 0.42);
          beam(c(b, k), c(b, m), glow * 0.5);
        }
      }
    };
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = (s: number) => (h: number) => s * (half(h) - leg(h) / 2);
        column(cx(sx), cx(sz), (h) => leg(h) / 2, 0, 0.165, 9, 0.85);
        column(cx(sx), cx(sz), (h) => leg(h) / 2, 0.19, 0.34, 9, 0.85);
      }
    }
    column(() => 0, () => 0, half, 0.362, 0.835, 30, 0.80);
    for (const [h, e, t] of [[0.165, 1.1, 0.026], [0.34, 1.18, 0.02], [0.835, 1.55, 0.014]]) {
      for (const y of [h, h + t * 0.5, h + t]) {
        const w = half(h) * e;
        for (let k = 0; k < 4; k++) {
          const p = (i: number) => [[-w, y, -w], [w, y, -w], [w, y, w], [-w, y, w]][i % 4];
          beam(p(k), p(k + 1), 1.25, 1600);
        }
      }
    }
    for (const z of [-1, 1]) {
      for (const side of [0, 1]) {
        for (const lift of [0, 0.012]) {
          for (let i = 0; i < 40; i++) {
            const f = (t: number) => {
              const a = Math.PI * t, r = 0.112;
              const u = -Math.cos(a) * r, y = 0.04 + Math.sin(a) * 0.098 + lift, d = z * half(y) * 0.985;
              return side ? [d, y, u] : [u, y, d];
            };
            beam(f(i / 40), f((i + 1) / 40), 0.95, 1400);
          }
        }
      }
    }
    beam([0, 0.85, 0], [0, 1, 0], 1.5, 2400);
    beam([-0.012, 0.87, 0], [0, 0.92, 0], 1.2);
    beam([0.012, 0.87, 0], [0, 0.92, 0], 1.2);

    // ---- Haussmann city, lamps, plane trees & bridge ----
    const city: number[] = [];
    const lamp = (x: number, y: number, z: number, s: number, warm: number, k = 0) =>
      city.push(x, y, z, s, warm, rnd(), rnd(), k);
    for (const row of [0, 1, 2]) {
      for (let x = -6; x < 6; ) {
        const w = 0.2 + 0.22 * rnd(), h = 0.15 + 0.09 * rnd() + row * 0.035, z = -0.5 - row * 0.75 - 0.3 * rnd();
        if (Math.abs(x + w / 2) > 0.52 + row * 0.1) {
          const fl = Math.floor(h / 0.03), cl = Math.floor(w / 0.026);
          for (let i = 0; i < fl; i++) {
            for (let j = 0; j < cl; j++) {
              if (rnd() < 0.6 - row * 0.1) lamp(x + ((j + 0.5) * w) / cl, 0.022 + i * 0.03, z, 0.55 + 0.5 * rnd(), rnd() < 0.85 ? 1 : 0.4, 1);
            }
          }
          const roofN = mobile ? 48 : 80;
          for (let i = 0; i < roofN; i++) {
            const t = rnd(), e = Math.min(t, 1 - t);
            lamp(x + t * w, h + 0.05 * Math.min(e / 0.1, 1), z, 0.3, 0.7, 2);
          }
        }
        x += w + 0.008;
      }
    }
    for (let i = -40; i <= 40; i++) {
      lamp(i * 0.125, 0.058, 0.62, 2.1, 1, 3);
      for (let k = 0; k < 5; k++) lamp(i * 0.125, 0.058 * rnd(), 0.62, 0.28, 1, 2);
    }
    const treeN = mobile ? 2600 : 4800;
    for (let i = 0; i < treeN; i++) {
      const c = Math.floor(rnd() * 34) - 17, x = c * 0.21 + 0.1, a = rnd() * TAU, r = 0.058 * Math.sqrt(rnd());
      if (Math.abs(x) < 0.36) continue;
      lamp(x + r * Math.cos(a), 0.098 + r * Math.sin(a) * 0.8, 0.45 + 0.05 * rnd(), 0.34, 0.15, 4);
    }
    for (let a = -4; a < 4; a++) {
      const brN = mobile ? 420 : 660;
      for (let i = 0; i < brN; i++) {
        const t = rnd(), x = (a + t) * 0.74, y = -0.028 + 0.088 * Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2))) * 0.92;
        lamp(x, i % 3 ? y : 0.08 + 0.01 * (i % 2), 1.18, 0.5, 0.9, 5);
      }
    }
    for (let i = -16; i <= 16; i++) lamp(i * 0.185, 0.135, 1.18, 2.4, 1, 3);

    // ---- Firework rays spelling "happynewyear" ----
    const RAYS = mobile ? 76 : 108;
    const sparkPerRay = mobile ? 95 : 130;
    const spark: number[] = [];
    const letter: number[] = [];
    for (let i = 0; i < RAYS; i++) {
      const y = 1 - (2 * (i + 0.5)) / RAYS;
      const a = i * GOLDEN;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const d = [Math.cos(a) * r, y, Math.sin(a) * r];
      const id = (i + 0.5) / RAYS;
      for (let k = 0; k < sparkPerRay; k++) spark.push(d[0], d[1], d[2], Math.pow(rnd(), 0.62), 1, id, rnd(), rnd());
      if (Math.hypot(d[0], d[1]) > 0.42) {
        for (let j = 0; j < 12; j++) letter.push(d[0], d[1], d[2], (j + 0.5) / 12, j, id, 11 - j, 0);
      }
    }
    for (let k = 0; k < (mobile ? 900 : 1400); k++) spark.push(0, 1, 0, rnd(), 0, 0, rnd(), rnd());

    const starsArr = new Float32Array((mobile ? 1000 : 1300) * 4);
    for (let i = 0; i < starsArr.length; i++) starsArr[i] = rnd();

    const wordsData = sampleWordsInSky(
      ["HAPPY NEW YEAR", String(year), `${mineName.toUpperCase()} & ${theirName.toUpperCase()}`],
      mobile,
    );

    this.progs = {
      tower: compileProgram(gl, TOWER_VS, DOT_FS),
      city: compileProgram(gl, CITY_VS, DOT_FS),
      spark: compileProgram(gl, SPARK_VS, DOT_FS),
      letter: compileProgram(gl, LETTER_VS, GLYPH_FS),
      words: compileProgram(gl, WORDS_VS, DOT_FS),
      stars: compileProgram(gl, STARS_VS, DOT_FS),
      blur: compileProgram(gl, FULL_VS, BLUR_FS),
      show: compileProgram(gl, FULL_VS, SHOW_FS),
    };

    this.liveBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.liveBuf);
    gl.bufferData(gl.ARRAY_BUFFER, 32 * 64, gl.DYNAMIC_DRAW);

    const makeShape = (data: Float32Array | number[], size: number, inst?: boolean): Shape => {
      const arr = data instanceof Float32Array ? data : new Float32Array(data);
      const vao = gl.createVertexArray()!;
      const buf = gl.createBuffer()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      const k = size > 4 ? 2 : 1;
      for (let i = 0; i < k; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size / k, gl.FLOAT, false, size * 4, i * 16);
      }
      if (inst) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.liveBuf);
        for (const i of [2, 3]) {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 2) * 16);
          gl.vertexAttribDivisor(i, 1);
        }
      }
      return { vao, buf, n: Math.floor(arr.length / size) };
    };

    this.shapes = {
      tower: makeShape(iron, 8),
      city: makeShape(city, 8),
      spark: makeShape(spark, 8, true),
      letter: makeShape(letter, 8, true),
      words: makeShape(wordsData, 2),
      stars: makeShape(starsArr, 4),
    };
    this.emptyVao = gl.createVertexArray()!;

    // Glyph strip for "happynewyear"
    const fc = document.createElement("canvas");
    fc.width = 1536;
    fc.height = 128;
    const fx = fc.getContext("2d")!;
    fx.fillStyle = "#fff";
    fx.font = 'bold 116px "DejaVu Sans Mono", Menlo, Consolas, monospace';
    fx.textAlign = "center";
    fx.textBaseline = "middle";
    [...WISH].forEach((ch, i) => fx.fillText(ch, i * 128 + 64, 62));
    this.fontTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.fontTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fc);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindVertexArray(null);
  }

  /** Interactive tap launches a firework shell at the tapped sky point! */
  launchShell(nx: number, ny: number, sceneT: number) {
    const x = clamp(nx * 1.4, -1.2, 1.2);
    const y = clamp(1.25 + (ny * -0.5 + 0.5) * 1.2, 1.15, 2.45);
    const kind = this.shellCursor % 3 === 0 ? 2 : this.shellCursor % 3 === 1 ? 0 : 1;
    const color = this.shellCursor % HUES.length;
    this.shellCursor++;
    this.extraShells.push([x, y, -0.25, sceneT + 0.25, 0.58 + (color % 3) * 0.14, color, kind]);
    if (this.extraShells.length > 8) this.extraShells.shift();
  }

  resize(width: number, height: number) {
    const w = Math.max(2, Math.floor(width));
    const h = Math.max(2, Math.floor(height));
    if (w === this.w && h === this.h && this.S) return;
    this.w = w;
    this.h = h;
    const gl = this.gl;
    deleteTarget(gl, this.S);
    if (this.B1) { deleteTarget(gl, this.B1[0]); deleteTarget(gl, this.B1[1]); }
    if (this.B2) { deleteTarget(gl, this.B2[0]); deleteTarget(gl, this.B2[1]); }
    try {
      this.S = createRenderTarget(gl, w, h, this.hdr);
      this.B1 = [createRenderTarget(gl, w >> 2, h >> 2, this.hdr), createRenderTarget(gl, w >> 2, h >> 2, this.hdr)];
      this.B2 = [createRenderTarget(gl, w >> 4, h >> 4, this.hdr), createRenderTarget(gl, w >> 4, h >> 4, this.hdr)];
    } catch {
      this.hdr = false;
      this.S = createRenderTarget(gl, w, h, false);
      this.B1 = [createRenderTarget(gl, w >> 2, h >> 2, false), createRenderTarget(gl, w >> 2, h >> 2, false)];
      this.B2 = [createRenderTarget(gl, w >> 4, h >> 4, false), createRenderTarget(gl, w >> 4, h >> 4, false)];
    }
  }

  render(T: number, alpha: number, pointerX: number, pointerY: number) {
    if (!this.S || !this.B1 || !this.B2) return;
    const gl = this.gl;
    const asp = this.w / Math.max(1, this.h);
    const px = this.h / 1200;
    const back = smooth(1.0, 6.2, T);
    const turn = -0.34 + 0.46 * smooth(-2, 15, T) + pointerX * 0.16;
    const D = mix(3.55, 5.45, back);
    const look = [0, mix(0.80, 1.15, back), 0];
    const eye = [Math.sin(turn) * D, mix(0.26, 0.36 + pointerY * 0.08, back), Math.cos(turn) * D];

    const nrm = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const f = nrm([eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]]);
    const r = nrm(cross([0, 1, 0], f));
    const u = cross(f, r);
    const R = new Float32Array([r[0], u[0], f[0], r[1], u[1], f[1], r[2], u[2], f[2]]);
    const see = (p: number[]) => {
      const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
      const dot = (a: number[]) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
      const z = Math.max(-dot(f), 0.1);
      return [0.5 + (dot(r) * 2.7475) / asp / z / 2, 0.5 + (dot(u) * 2.7475) / z / 2, z];
    };
    const face = (s: number[]) => [s[0] * r[0] + s[2] * f[0], s[1], s[0] * r[2] + s[2] * f[2]];

    const allShells = BASE_SHELLS.concat(this.extraShells);
    const now = allShells.filter((s) => T > s[3] - 1.05 && T < s[3] + (s[6] ? 6 : 4)).slice(0, 24);
    const liveData = new Float32Array(now.length * 8);
    now.forEach((s, idx) => {
      const fc = face(s);
      const o = idx * 8;
      liveData[o] = fc[0]; liveData[o + 1] = fc[1]; liveData[o + 2] = fc[2];
      liveData[o + 3] = s[3]; liveData[o + 4] = s[4]; liveData[o + 5] = s[5];
      liveData[o + 6] = s[6]; liveData[o + 7] = (s[3] * 7.31) % 1;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.liveBuf);
    if (now.length) gl.bufferSubData(gl.ARRAY_BUFFER, 0, liveData);

    const into = (t: RenderTarget | null) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
      gl.viewport(0, 0, t ? t.w : this.w, t ? t.h : this.h);
    };

    into(this.S);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    for (const k of ["stars", "spark", "letter", "city", "tower", "words"]) {
      const { program, uniforms: U } = this.progs[k];
      gl.useProgram(program);
      gl.uniform1f(U.T, T);
      gl.uniform1f(U.asp, asp);
      gl.uniform1f(U.px, px);
      gl.uniformMatrix3fv(U.R, false, R);
      gl.uniform3fv(U.eye, eye);
      if (U.born) gl.uniform1f(U.born, 9.6);
      if (U.font) {
        gl.activeTexture(gl.TEXTURE5);
        gl.bindTexture(gl.TEXTURE_2D, this.fontTex);
        gl.uniform1i(U.font, 5);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.bindVertexArray(this.shapes[k].vao);
      if (k === "spark" || k === "letter") {
        if (now.length) gl.drawArraysInstanced(gl.POINTS, 0, this.shapes[k].n, now.length);
      } else {
        gl.drawArrays(gl.POINTS, 0, this.shapes[k].n);
      }
    }

    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.emptyVao);
    const runBlur = (from: RenderTarget, to: [RenderTarget, RenderTarget], cut: number) => {
      const { program, uniforms: U } = this.progs.blur;
      gl.useProgram(program);
      into(to[0]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, from.tex);
      gl.uniform1i(U.tx, 0);
      gl.uniform1f(U.cut, cut);
      gl.uniform2f(U.dir, 1 / to[0].w, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      into(to[1]);
      gl.bindTexture(gl.TEXTURE_2D, to[0].tex);
      gl.uniform1f(U.cut, 0);
      gl.uniform2f(U.dir, 0, 1 / to[0].h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return to[1];
    };

    const g1 = runBlur(this.S, this.B1, this.hdr ? 0.34 : 0.4);
    const g2 = runBlur(g1, this.B2, 0);

    into(null);
    const { program, uniforms: U } = this.progs.show;
    gl.useProgram(program);
    [this.S, g1, g2].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(U.tx, 0);
    gl.uniform1i(U.b1, 1);
    gl.uniform1i(U.b2, 2);
    gl.uniform1f(U.T, T);
    gl.uniform1f(U.asp, asp);
    gl.uniform1f(U.alpha, alpha);
    gl.uniform1f(U.shore, see([0, -0.012, 0.66])[1]);
    gl.uniform2fv(U.tip, see([0, TALL * 0.955, 0]).slice(0, 2));
    gl.uniform2fv(U.heart, see([0, 0.7, 0]).slice(0, 2));

    const lit = now.filter((s) => T > s[3]).slice(0, 24);
    gl.uniform1i(U.n, lit.length);
    if (lit.length) {
      const G = new Float32Array(lit.length * 4);
      const K = new Float32Array(lit.length * 3);
      lit.forEach((s, idx) => {
        const q = see(face(s));
        const a = T - s[3];
        G[idx * 4] = q[0];
        G[idx * 4 + 1] = q[1] - 0.012 * a;
        G[idx * 4 + 2] = (s[4] * 1.37) / Math.max(q[2], 0.2);
        G[idx * 4 + 3] = Math.min(a / 0.06, 1) * (Math.exp(-a / 1.1) + 1.5 * Math.exp(-a / 0.16));
        const h = HUES[s[5]] || HUES[0];
        K[idx * 3] = h[0]; K[idx * 3 + 1] = h[1]; K[idx * 3 + 2] = h[2];
      });
      gl.uniform4fv(U.G, G);
      gl.uniform3fv(U.K, K);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose() {
    const gl = this.gl;
    deleteTarget(gl, this.S);
    if (this.B1) { deleteTarget(gl, this.B1[0]); deleteTarget(gl, this.B1[1]); }
    if (this.B2) { deleteTarget(gl, this.B2[0]); deleteTarget(gl, this.B2[1]); }
    Object.values(this.shapes).forEach((s) => {
      gl.deleteBuffer(s.buf);
      gl.deleteVertexArray(s.vao);
    });
    gl.deleteBuffer(this.liveBuf);
    gl.deleteTexture(this.fontTex);
    gl.deleteVertexArray(this.emptyVao);
    Object.values(this.progs).forEach((p) => gl.deleteProgram(p.program));
  }
}
