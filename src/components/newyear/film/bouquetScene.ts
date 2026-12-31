/**
 * Faithful real-time WebGL2 port of FORM//FLUX `episodes/bouquet.py`
 * (OBJECT_006 // THE DIGITAL BOUQUET) — 15 sculpted multi-colour roses
 * growing on stems from dark soil, unfolding leaves, blooming on golden-angle
 * spirals, gathering into a narrow waist, wrapping in two pleated sheets of
 * kraft paper, tying with a burgundy satin bow, with loose falling blush petals.
 *
 * Uses FormFlux's exact ROSES table, palettes, and light-driven ASCII ramp
 * (".:=+*#%@") so shade picks "."/":" and bright curled petal lips glow "#%@".
 * Runs at 60 fps with zero CPU geometry rebuilds per frame by evaluating
 * growth, gather, bloom, paper wrap, ribbon tie, and falling petals in GLSL.
 */

import {
  clamp,
  compileProgram,
  createRenderTarget,
  deleteTarget,
  GOLDEN_ANGLE,
  mat4LookAt,
  mat4Mul,
  mat4Perspective,
  mix,
  mulberry32,
  smoothstep,
  TAU,
  v3Add,
  v3Cross,
  v3Norm,
  v3Sub,
  type RenderTarget,
  type Vec3,
} from "./formfluxCore";

// Exact FormFlux ramp: shade -> full light
const BOUQUET_RAMP = ".:=+*#%@";

function createRampAtlas(gl: WebGL2RenderingContext): WebGLTexture {
  const cell = 64;
  const c = document.createElement("canvas");
  c.width = cell * BOUQUET_RAMP.length;
  c.height = cell;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#fff";
  ctx.font = 'bold 52px "DejaVu Sans Mono", Menlo, Consolas, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < BOUQUET_RAMP.length; i++) {
    ctx.fillText(BOUQUET_RAMP[i], i * cell + cell * 0.5, cell * 0.53);
  }
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

// Exact ROSES table from formflux/episodes/bouquet.py
type RoseColor = "blush" | "pink" | "pearl" | "crimson";
const COLORS: RoseColor[] = ["blush", "pink", "pearl", "crimson"];
const ROSES: Array<[RoseColor, number, number, number, number, number]> = [
  ["pearl", 0.03, 2.03, 0.385, 1.00, 7.9],
  ["crimson", -0.50, 1.93, 0.360, 0.92, 8.7],
  ["pink", 0.55, 1.90, 0.365, 0.95, 8.3],
  ["blush", -0.21, 1.58, 0.345, 0.90, 9.3],
  ["crimson", 0.32, 1.55, 0.325, 0.80, 9.9],
  ["blush", 0.36, 2.42, 0.360, 0.95, 8.9],
  ["pink", -0.32, 2.45, 0.350, 0.88, 9.5],
  ["pearl", -0.86, 1.62, 0.310, 0.78, 9.7],
  ["pearl", 0.93, 2.20, 0.310, 0.82, 9.2],
  ["blush", -0.88, 2.20, 0.320, 0.84, 10.0],
  ["crimson", 0.05, 2.82, 0.310, 0.72, 10.2],
  ["blush", 0.88, 1.58, 0.290, 0.70, 10.4],
  ["pink", 0.58, 2.84, 0.265, 0.22, 10.0],
  ["pearl", -0.52, 2.86, 0.255, 0.16, 10.3],
  ["crimson", -0.98, 2.60, 0.250, 0.14, 10.1],
];

// Exact FormFlux palettes: 0 blush, 1 pink, 2 pearl, 3 crimson, 4 stem, 5 leaf, 6 paper, 7 ribbon, 8 soil
const PAL_S = new Float32Array([
  0.24, 0.08, 0.14,  0.21, 0.03, 0.10,  0.22, 0.13, 0.17,  0.13, 0.00, 0.03,
  0.04, 0.08, 0.06,  0.03, 0.08, 0.06,  0.20, 0.11, 0.15,  0.13, 0.00, 0.03,
  0.07, 0.04, 0.05,
]);
const PAL_M = new Float32Array([
  0.84, 0.42, 0.52,  0.70, 0.14, 0.34,  0.82, 0.62, 0.66,  0.38, 0.01, 0.06,
  0.22, 0.38, 0.25,  0.12, 0.32, 0.20,  0.64, 0.45, 0.50,  0.34, 0.02, 0.08,
  0.20, 0.12, 0.12,
]);
const PAL_H = new Float32Array([
  1.00, 0.81, 0.84,  0.98, 0.50, 0.65,  1.00, 0.97, 0.94,  0.76, 0.08, 0.15,
  0.62, 0.78, 0.58,  0.48, 0.70, 0.50,  0.98, 0.87, 0.86,  0.78, 0.28, 0.34,
  0.46, 0.32, 0.30,
]);

const WAIST: Vec3 = [0, 0.86, 0];

/**
 * Packed instance: 20 floats (80 bytes):
 *   a_pa  (0..3):  gathered/final pos (xyz), scale
 *   a_pb  (4..7):  initial/field pos (xyz), birth (appear time in seconds 0..15)
 *   a_na  (8..11): normal (xyz), tone (0..1)
 *   a_ta  (12..15):tangent (xyz), seed (0..1)
 *   a_meta(16..19):part (0..8), lift (gain), kind (0=general, 1=rose, 2=paper, 3=ribbon, 4=soil, 5=loose), extra
 */
const STRIDE = 20;

interface Builder {
  data: number[];
  push(
    finalPos: Vec3,
    startPos: Vec3,
    nrm: Vec3,
    tan: Vec3,
    scale: number,
    birth: number,
    tone: number,
    part: number,
    lift: number,
    kind: number,
    extra: number,
    seed: number,
  ): void;
}

function makeBuilder(): Builder {
  const data: number[] = [];
  return {
    data,
    push(fp, sp, n, t, sc, birth, tone, part, lift, kind, extra, seed) {
      data.push(
        fp[0], fp[1], fp[2], sc,
        sp[0], sp[1], sp[2], birth,
        n[0], n[1], n[2], tone,
        t[0], t[1], t[2], seed,
        part, lift, kind, extra,
      );
    },
  };
}

function quadBezier(p0: Vec3, p1: Vec3, p2: Vec3, t: number): Vec3 {
  const mt = 1 - t;
  return [
    mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
    mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
    mt * mt * p0[2] + 2 * mt * t * p1[2] + t * t * p2[2],
  ];
}

/** Sample one exact FormFlux rose using golden-angle petal integration. */
function addFormFluxRose(
  b: Builder,
  rng: () => number,
  center: Vec3,
  lookDir: Vec3,
  size: number,
  fullness: number,
  colorIdx: number,
  openAt: number,
  mobile: boolean,
) {
  const look = v3Norm(lookDir);
  const side = v3Norm(v3Cross(look, [0.05, 0.15, 1.0]));
  const fwd = v3Cross(side, look);
  const spin = rng() * TAU;
  const petalCount = mobile ? 14 : 18;
  const sSteps = mobile ? 4 : 5;
  const vSteps = mobile ? 4 : 5;
  const lift = colorIdx === 3 ? 0.92 : 1.08;

  for (let p = 0; p < petalCount; p++) {
    const k = p / Math.max(1, petalCount - 1);
    const bVal = clamp(fullness, 0.22, 1.0);
    const opening = smoothstep(0.0, 0.55, bVal - 0.45 * (1 - k));
    const lean = mix(0.04, 0.98, Math.pow(k, 1.5)) * mix(0.18, 1.0, opening);
    const turn = p * GOLDEN_ANGLE + spin;
    const spread = mix(1.75, 0.86, Math.pow(k, 0.7));

    for (let si = 0; si < sSteps; si++) {
      const s = (si / Math.max(1, sSteps - 1)) * 2 - 1;
      const around = turn + s * spread;
      const ca = Math.cos(around);
      const sa = Math.sin(around);
      const stepLen = (mix(0.98, 1.06, k) / vSteps) * (1 - 0.34 * Math.pow(Math.abs(s), 2.8));

      let rad = 0;
      let ht = 0;
      for (let vi = 0; vi < vSteps; vi++) {
        const v = vi / Math.max(1, vSteps - 1);
        const cup = 1.45 * Math.exp(-v * mix(15.0, 4.6, Math.pow(k, 0.8)));
        const curl = smoothstep(0.55, 1.0, v) * mix(0.10, 1.75, k) * opening * (0.55 + 0.75 * s * s);
        const shut = 0.62 * smoothstep(0.25, 1.0, v) * Math.sqrt(k) * (1 - opening);
        const angle = lean + (1 - lean / 1.6) * cup + curl - shut;
        rad += Math.sin(angle) * stepLen;
        ht += Math.cos(angle) * stepLen;

        const wave = Math.sin(5 * s + 9 * k + spin) * v * v * v * k;
        const rCur = (rad * (1 + 0.07 * s) + 0.024 * wave * bVal + 0.10 * k * smoothstep(0, 0.3, v) * (1 - opening)) * size;
        const hCur = (ht + 0.03 * wave * bVal - 0.10 * k) * size;

        const lx = rCur * sa;
        const ly = hCur;
        const lz = rCur * ca;
        const fp: Vec3 = [
          center[0] + side[0] * lx + look[0] * ly + fwd[0] * lz,
          center[1] + side[1] * lx + look[1] * ly + fwd[1] * lz,
          center[2] + side[2] * lx + look[2] * ly + fwd[2] * lz,
        ];
        // Bloom unfurls radially outward from bud center
        const sp: Vec3 = [
          center[0] + side[0] * (lx * 0.25) + look[0] * (ly * 0.45) + fwd[0] * (lz * 0.25),
          center[1] + side[1] * (lx * 0.25) + look[1] * (ly * 0.45) + fwd[1] * (lz * 0.25),
          center[2] + side[2] * (lx * 0.25) + look[2] * (ly * 0.45) + fwd[2] * (lz * 0.25),
        ];

        const nLocal = v3Norm([sa * (0.45 + 0.55 * k), 0.72 - 0.4 * v, ca * (0.45 + 0.55 * k)]);
        const nrm = v3Norm([
          side[0] * nLocal[0] + look[0] * nLocal[1] + fwd[0] * nLocal[2],
          side[1] * nLocal[0] + look[1] * nLocal[1] + fwd[1] * nLocal[2],
          side[2] * nLocal[0] + look[2] * nLocal[1] + fwd[2] * nLocal[2],
        ]);
        const tan = v3Norm([
          side[0] * ca - fwd[0] * sa,
          side[1] * ca - fwd[1] * sa,
          side[2] * ca - fwd[2] * sa,
        ]);

        const lip = smoothstep(0.76, 1.0, v) + 0.4 * smoothstep(0.75, 1.0, Math.abs(s));
        const vein = 0.09 * Math.cos(9 * Math.PI * s) * smoothstep(1.0, 0.3, v);
        const base = colorIdx === 2 ? 0.50 : colorIdx === 0 ? 0.26 : 0.08;
        const tone = clamp(base + 0.42 * k * v + 0.48 * lip + vein, 0, 1);
        const birth = clamp(openAt - 6.0 + k * 2.1 + v * 0.65, 0.4, 8.8);
        const glyphSize = size * (mobile ? 0.145 : 0.115) * (0.9 + 0.25 * (1 - k * 0.35));

        b.push(fp, sp, nrm, tan, glyphSize, birth, tone, colorIdx, lift, 1, k, rng());
      }
    }
  }
}

const VS = `#version 300 es
precision highp float;

layout(location=0) in vec2 a_corner;
layout(location=1) in vec4 a_pa;   // finalPos.xyz, scale
layout(location=2) in vec4 a_pb;   // startPos.xyz, birth
layout(location=3) in vec4 a_na;   // normal.xyz, tone
layout(location=4) in vec4 a_ta;   // tangent.xyz, seed
layout(location=5) in vec4 a_meta; // part, lift, kind, extra

uniform mat4 u_vp;
uniform vec3 u_eye;
uniform vec3 u_key;
uniform vec3 u_pal_s[9];
uniform vec3 u_pal_m[9];
uniform vec3 u_pal_h[9];
uniform float u_t;        // 0..15s inside bouquet sequence
uniform float u_alpha;
uniform float u_pulse;
uniform float u_reduced;

out vec2 v_uv;
flat out float v_ch;
flat out vec4 v_col;

float smooth_step(float a, float b, float x) {
  float k = clamp((x - a) / max(b - a, 1e-4), 0.0, 1.0);
  return k * k * (3.0 - 2.0 * k);
}

void main() {
  vec3 fp = a_pa.xyz;
  float sc = a_pa.w;
  vec3 sp = a_pb.xyz;
  float birth = a_pb.w;
  vec3 N = normalize(a_na.xyz + vec3(1e-6));
  float tone = a_na.w;
  vec3 T = normalize(a_ta.xyz + vec3(1e-6));
  float seed = a_ta.w;
  int part = int(clamp(a_meta.x + 0.5, 0.0, 8.0));
  float lift = a_meta.y;
  float kind = a_meta.z;
  float extra = a_meta.w;
  float motion = 1.0 - 0.6 * u_reduced;

  // Map chapter timeline smoothly into FormFlux's 0..15s choreography
  float t = u_t;
  vec3 pos = fp;
  float vis = 1.0;

  if (kind < 0.5) {
    // Stems & leaves: climb from soil, then gently gather to waist at 6.5..10.5s
    float grow = smooth_step(birth, birth + 2.6, t);
    float gather = smooth_step(6.2, 9.6, t);
    vec3 grown = mix(sp, fp, mix(0.25, 1.0, gather));
    pos = mix(vec3(sp.x, -0.08, sp.z), grown, grow);
    float sway = sin(t * 1.15 + extra * 5.0) * 0.028 * smooth_step(0.2, 2.5, fp.y) * (1.0 - 0.55 * gather) * motion;
    pos.x += sway;
    vis = smooth_step(0.02, 0.22, grow);
  } else if (kind < 1.5) {
    // Sculpted roses: swell & bloom outward from bud to full golden-spiral bloom
    float bloom = smooth_step(birth, birth + 3.2, t);
    pos = mix(sp, fp, bloom);
    float breath = sin(t * 1.3 + seed * 6.283) * 0.008 * motion * bloom;
    pos += N * (breath + u_pulse * 0.035);
    sc *= mix(0.22, 1.0, bloom) * (1.0 + u_pulse * 0.14);
    vis = smooth_step(0.0, 0.18, bloom);
  } else if (kind < 2.5) {
    // Kraft paper cone wraps around the bouquet at t = 7.4..10.6s
    float wrap = smooth_step(7.4 + extra * 0.6, 10.6, t);
    float ang = (1.0 - wrap) * (extra > 0.5 ? 0.65 : -0.65);
    float ca = cos(ang), sa = sin(ang);
    vec3 rel = fp - vec3(0.0, 0.86, 0.0);
    rel.xz = mat2(ca, -sa, sa, ca) * rel.xz * mix(0.45, 1.0, wrap);
    rel.y *= mix(0.12, 1.0, wrap);
    pos = vec3(0.0, 0.86, 0.0) + rel;
    vis = smooth_step(0.0, 0.22, wrap);
  } else if (kind < 3.5) {
    // Satin ribbon band & bow pull tight at t = 8.6..11.6s
    float tie = smooth_step(8.6 + extra * 0.3, 11.4, t);
    pos = mix(vec3(0.0, 0.86, 0.16), fp, tie);
    pos.x += sin(t * 1.6 + seed * 4.0) * 0.012 * max(0.0, 0.86 - fp.y) * motion;
    vis = smooth_step(0.0, 0.2, tie);
    sc *= mix(0.4, 1.0, tie);
  } else if (kind < 4.5) {
    // Dark crumbly soil disc fades gently toward outer edge
    float edge = exp(-pow(fp.x / 1.25, 2.0) - pow((fp.z - 0.2) / 1.25, 2.0));
    vis = edge * 0.92;
  } else {
    // Loose blush petals drifting gracefully past the bouquet
    float age = mod(t + extra * 6.0, 9.0);
    pos.x = fp.x + 0.18 * sin(age * 1.5 + seed * 6.28) * motion;
    pos.y = 3.5 - age * 0.42;
    pos.z = fp.z + 0.12 * cos(age * 1.2 + seed * 5.0);
    float spin = age * 1.4 + seed * 6.28;
    float cs = cos(spin), ss = sin(spin);
    T = vec3(cs, 0.25 * ss, ss);
    N = vec3(-ss * 0.5, cs * 0.85, 0.5);
    vis = smooth_step(0.0, 0.9, age) * smooth_step(9.0, 7.2, age);
  }

  vec3 V = normalize(u_eye - pos);
  if (dot(N, V) < 0.0) { N = -N; T = -T; }
  float facing = clamp(dot(N, V), 0.0, 1.0);
  vec3 N2 = normalize(mix(N, V, 0.40));
  vec3 T2 = normalize(T - N2 * dot(T, N2) + vec3(1e-5, 0.0, 0.0));
  vec3 B2 = normalize(cross(N2, T2));

  // FormFlux bouquet lighting: slope picks the exact ramp glyph (.:=+*#%@)
  vec3 L = normalize(u_key);
  float nl = dot(N, L);
  float slope = 0.27 + 0.98 * max(nl, -0.35 * nl);
  float rim = pow(max(1.0 - facing, 0.0), 2.4) * 0.34;
  float lit = (slope + rim) * lift + u_pulse * 0.16;

  // Deterministic ramp character picked by light slope (never flickers!)
  float stepIdx = (slope * lift - 0.18) * 8.2 + (seed - 0.5) * 1.4;
  float ch = clamp(floor(stepIdx), 0.0, 7.0);

  vec3 body = mix(u_pal_m[part], u_pal_h[part], clamp(tone, 0.0, 1.0));
  vec3 col = mix(u_pal_s[part], body, smooth_step(0.06, 0.78, lit));
  col *= (0.32 + 1.02 * lit) * lift;
  float luma = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, vec3(luma * 1.42), 0.2 * smooth_step(0.92, 1.55, lit));
  col *= mix(clamp(facing * 1.5, 0.35, 1.0), 1.0, 0.38);

  vec3 world = pos + V * 0.008 + (T2 * a_corner.x + B2 * a_corner.y) * sc;
  gl_Position = u_vp * vec4(world, 1.0);
  v_uv = vec2(a_corner.x + 0.5, 0.5 - a_corner.y);
  v_ch = ch;
  v_col = vec4(col, clamp(vis * u_alpha * smooth_step(0.02, 0.20, facing + 0.16), 0.0, 1.0));
}
`;

const FS = `#version 300 es
precision highp float;
uniform sampler2D u_atlas;
in vec2 v_uv;
flat in float v_ch;
flat in vec4 v_col;
out vec4 f_out;
void main() {
  float idx = floor(v_ch + 0.5);
  vec2 uv = vec2((idx + clamp(v_uv.x, 0.02, 0.98)) / 8.0, clamp(v_uv.y, 0.02, 0.98));
  float ink = texture(u_atlas, uv).r;
  float a = v_col.a * ink;
  if (a < 0.008) discard;
  f_out = vec4(v_col.rgb * a, 1.0);
}
`;

const FULL_VS = `#version 300 es
out vec2 v_uv;
void main() {
  v_uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(v_uv * 2.0 - 1.0, 0.0, 1.0);
}
`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 f_out;
uniform sampler2D u_tex;
uniform vec2 u_dir;
uniform float u_cut;
void main() {
  vec4 sum = vec4(0.0);
  float ws = 0.0;
  for (int i = -4; i <= 4; i++) {
    float g = exp(-float(i * i) / 9.0);
    vec4 c = texture(u_tex, v_uv + u_dir * (float(i) * 1.55));
    if (u_cut > 0.0) c = min(max(c - u_cut, 0.0), 4.0);
    sum += c * g;
    ws += g;
  }
  f_out = sum / ws;
}
`;

const COMP_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 f_out;
uniform sampler2D u_scene, u_b1, u_b2;
uniform float u_t, u_alpha;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  // Exact burgundy haze behind bouquet from formflux/episodes/bouquet.py paint_haze()
  vec2 d = (v_uv - vec2(0.5, 0.54)) / vec2(0.56, 0.48);
  float far = length(d);
  float haze = pow(clamp(1.0 - far, 0.0, 1.0), 1.65) * 0.85;
  vec3 bg = mix(vec3(0.004, 0.002, 0.004), vec3(0.085, 0.024, 0.048), haze);

  vec3 s = texture(u_scene, v_uv).rgb;
  vec3 b1 = texture(u_b1, v_uv).rgb;
  vec3 b2 = texture(u_b2, v_uv).rgb;
  vec3 c = bg + s + b1 * 0.34 + b2 * 0.52;

  float m = max(c.r, max(c.g, c.b));
  if (m > 0.72) c *= (0.72 + 0.32 * (1.0 - exp(-(m - 0.72) / 0.32))) / m;
  c += (h(gl_FragCoord.xy + fract(u_t) * 41.0) - 0.5) * 0.008;
  f_out = vec4(max(c, 0.0) * u_alpha, 1.0);
}
`;

export class BouquetRenderer {
  private gl: WebGL2RenderingContext;
  private hdr: boolean;
  private atlas: WebGLTexture;
  private prog: ReturnType<typeof compileProgram>;
  private blurProg: ReturnType<typeof compileProgram>;
  private compProg: ReturnType<typeof compileProgram>;
  private quadBuf: WebGLBuffer;
  private instBuf: WebGLBuffer;
  private vao: WebGLVertexArrayObject;
  private emptyVao: WebGLVertexArrayObject;
  private count = 0;
  private sceneRt: RenderTarget | null = null;
  private b1: [RenderTarget, RenderTarget] | null = null;
  private b2: [RenderTarget, RenderTarget] | null = null;
  private w = 2;
  private h = 2;

  constructor(gl: WebGL2RenderingContext, mobile: boolean) {
    this.gl = gl;
    this.hdr = !!gl.getExtension("EXT_color_buffer_float");
    this.atlas = createRampAtlas(gl);
    this.prog = compileProgram(gl, VS, FS);
    this.blurProg = compileProgram(gl, FULL_VS, BLUR_FS);
    this.compProg = compileProgram(gl, FULL_VS, COMP_FS);

    const rng = mulberry32(6006);
    const b = makeBuilder();

    // 1. Build all 15 exact FormFlux roses + stems + leaves
    ROSES.forEach(([colorName, x, y, size, fullness, openHour], i) => {
      const cIdx = COLORS.indexOf(colorName);
      const depth = 1 - ((x / 1.25) ** 2) - (((y - 2.02) / 1.05) ** 2);
      const z = 0.72 * Math.sqrt(Math.max(depth, 0.02)) - 0.12;
      const look = v3Norm([0.85 * x, 0.62 * (y - 1.62), 0.42 + z]);
      const head: Vec3 = [x - look[0] * 0.42 * size, y - look[1] * 0.42 * size, z - look[2] * 0.42 * size];
      const a = 2.4 * i + 0.5;
      const r = 0.10 + 0.30 * Math.sqrt((i + 0.5) / ROSES.length);
      const foot: Vec3 = [0.34 * x + 0.06 * Math.cos(a), -0.05, 0.62 * r * Math.sin(a)];
      const wPt: Vec3 = [
        WAIST[0] + 0.075 * Math.cos(a + 2.6) * Math.sqrt(i / 14),
        WAIST[1],
        WAIST[2] + 0.075 * Math.sin(a + 2.6) * Math.sqrt(i / 14),
      ];
      const wild: Vec3 = [head[0] * 0.96 + (rng() - 0.5) * 0.12, head[1] - 0.08 + (rng() - 0.5) * 0.16, head[2] + (rng() - 0.5) * 0.12];

      // Stem tube points
      const sSegs = mobile ? 14 : 20;
      const girth = 0.016 + 0.032 * size;
      for (let s = 0; s < sSegs; s++) {
        const u = s / (sSegs - 1);
        const fp = quadBezier(foot, wPt, head, u);
        const sp = quadBezier(foot, [wPt[0] * 1.4, wPt[1], wPt[2]], wild, u);
        const ringN = mobile ? 4 : 6;
        for (let k = 0; k < ringN; k++) {
          const ang = (k / ringN) * TAU + u * 2.0;
          const ox = Math.cos(ang) * girth;
          const oz = Math.sin(ang) * girth;
          b.push(
            [fp[0] + ox, fp[1], fp[2] + oz],
            [sp[0] + ox, sp[1], sp[2] + oz],
            [Math.cos(ang), 0.12, Math.sin(ang)],
            [0, 1, 0],
            mobile ? 0.044 : 0.034,
            u * 3.0 + (i % 5) * 0.18,
            0.42 + 0.3 * u,
            4,
            1.02,
            0,
            i,
            rng(),
          );
        }
      }

      // Leaves along stem
      for (const node of [0.30, 0.56, 0.78]) {
        if ((i + Math.round(node * 10)) % 3 === 0) continue;
        const root = quadBezier(foot, wPt, head, node);
        const rootSp = quadBezier(foot, [wPt[0] * 1.4, wPt[1], wPt[2]], wild, node);
        const turn = 2.4 * i + node * 7.0;
        const outDir: Vec3 = [Math.sin(turn), 0.45, Math.cos(turn)];
        const sideDir: Vec3 = [Math.cos(turn), 0, -Math.sin(turn)];
        const lLen = 0.38 * (1 - 0.18 * node);
        for (let li = 0; li < (mobile ? 6 : 9); li++) {
          const u = li / (mobile ? 5 : 8);
          const wide = Math.sin(Math.pow(u, 0.75) * Math.PI) * 0.13;
          for (const sv of [-1, 0, 1]) {
            const off: Vec3 = [
              outDir[0] * u * lLen + sideDir[0] * sv * wide,
              outDir[1] * Math.sin(u * 2.0) * lLen * 0.65 - 0.12 * u * u,
              outDir[2] * u * lLen + sideDir[2] * sv * wide,
            ];
            b.push(
              v3Add(root, off),
              v3Add(rootSp, off),
              v3Norm([outDir[0] * 0.3, 0.9, outDir[2] * 0.3]),
              outDir,
              mobile ? 0.044 : 0.035,
              1.6 + node * 2.2,
              0.45 + 0.42 * (1 - Math.abs(sv)),
              5,
              1.05,
              0,
              i,
              rng(),
            );
          }
        }
      }

      // Sculpted FormFlux rose head!
      addFormFluxRose(b, rng, head, look, size, fullness, cIdx, openHour, mobile);
    });

    // 2. Kraft paper wrap cone (two layered pleated sheets)
    const pCols = mobile ? 32 : 46;
    const pRows = mobile ? 10 : 14;
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < pCols; i++) {
        const a = (i / (pCols - 1)) * 2 - 1;
        const half = Math.PI * (1.06 - 0.10 * layer);
        const turn = a * half + 0.5 * layer;
        const back = (1 + Math.cos(turn)) / 2;
        const tooth = Math.abs((((turn * 1.27 + 0.4 * layer) % 1) + 1) % 1 - 0.5);
        const top = mix(0.36, 1.40, Math.pow(back, 0.8)) - 0.10 * layer + tooth * mix(0.14, 0.40, back);
        for (let j = 0; j < pRows; j++) {
          const v = mix(-0.22, 1.0, j / (pRows - 1));
          const h = v * top;
          let r = 0.115 + 0.98 * Math.pow(Math.max(h, 0), 0.74) + 0.42 * Math.pow(Math.max(-h, 0), 0.9) + 0.018 * (1 - layer);
          const pleat = Math.sin(17 * turn + 3 * layer) + 0.5 * Math.sin(31 * turn);
          r *= 1 + 0.035 * pleat * smoothstep(0, 0.5, Math.abs(h)) + 0.02 * a;
          const pos: Vec3 = [-r * Math.sin(turn), WAIST[1] + h, -0.80 * r * Math.cos(turn)];
          const nrm = v3Norm([-Math.sin(turn), -0.32, -Math.cos(turn)]);
          const tan = v3Norm([-Math.cos(turn), 0, Math.sin(turn)]);
          const tone = clamp(0.45 + 0.48 * smoothstep(0.86, 1.0, v) - 0.35 * smoothstep(0.02, -0.08, v), 0, 1);
          b.push(pos, pos, nrm, tan, mobile ? 0.056 : 0.044, 7.6, tone, 6, 1.05, 2, layer, rng());
        }
      }
    }

    // 3. Satin burgundy ribbon belt, bow loops, tails & knot
    const beltN = mobile ? 36 : 52;
    for (let i = 0; i < beltN; i++) {
      const a = ((i / (beltN - 1)) * 2 - 1) * Math.PI * 1.02;
      for (const v of [-0.8, 0, 0.8]) {
        const r = 0.17 + 0.008 * Math.cos(2.5 * v);
        const pos: Vec3 = [r * Math.sin(a), WAIST[1] + 0.062 * v, 0.86 * r * Math.cos(a)];
        b.push(pos, pos, v3Norm([Math.sin(a), 0, Math.cos(a)]), [Math.cos(a), 0, -Math.sin(a)], 0.038, 8.6, 0.35 + 0.5 * Math.abs(v), 7, 1.25, 3, 0, rng());
      }
    }
    const knot: Vec3 = [0, WAIST[1], 0.18];
    for (const side of [-1, 1]) {
      const loopN = mobile ? 20 : 30;
      for (let i = 0; i < loopN; i++) {
        const u = i / (loopN - 1);
        const out = Math.pow(Math.sin(Math.PI * u), 0.8);
        const wide = 0.03 + 0.082 * Math.pow(Math.sin(Math.PI * u), 1.2);
        for (const v of [-0.75, 0, 0.75]) {
          const lp: Vec3 = [
            knot[0] + side * 0.34 * out + 0.03 * v * out,
            knot[1] + 0.13 * out - 0.08 * Math.sin(2 * Math.PI * u) + wide * v,
            knot[2] + 0.12 * Math.cos(Math.PI * u) + 0.06 * out,
          ];
          b.push(lp, knot, [side * 0.4, 0.35, 0.85], [side, 0, 0], 0.038, 9.0, 0.38 + 0.52 * Math.abs(v), 7, 1.32, 3, 1, rng());
        }
      }
      for (let i = 0; i < loopN; i++) {
        const u = i / (loopN - 1);
        const wide = 0.028 + 0.028 * smoothstep(0, 0.5, u);
        for (const v of [-0.75, 0, 0.75]) {
          const tp: Vec3 = [
            knot[0] + side * (0.05 + 0.25 * u) + wide * v,
            knot[1] - (0.62 + 0.06 * side) * u,
            knot[2] + 0.03 + 0.14 * u,
          ];
          b.push(tp, knot, [side * 0.2, 0.15, 0.95], [0, -1, 0], 0.036, 9.2, 0.40 + 0.5 * Math.abs(v), 7, 1.28, 3, 2, rng());
        }
      }
    }
    for (let i = 0; i < 42; i++) {
      const a = rng() * TAU;
      const phi = Math.acos(2 * rng() - 1);
      const kp: Vec3 = [knot[0] + 0.06 * Math.sin(phi) * Math.cos(a), knot[1] + 0.066 * Math.cos(phi), knot[2] + 0.052 * Math.sin(phi) * Math.sin(a)];
      b.push(kp, knot, v3Norm(v3Sub(kp, knot)), [1, 0, 0], 0.034, 8.9, 0.6, 7, 1.3, 3, 1, rng());
    }

    // 4. Crumbling dark soil disc
    const soilN = mobile ? 360 : 620;
    for (let i = 0; i < soilN; i++) {
      const x = (rng() * 2 - 1) * 1.9;
      const z = (rng() * 2 - 1) * 1.6 + 0.15;
      const y = 0.03 * Math.sin(5.1 * x + 1.3 * z) * Math.sin(4.3 * z) + 0.09 * Math.exp(-((x / 0.75) ** 2) - ((z / 0.5) ** 2)) - 0.08;
      b.push([x, y, z], [x, y, z], [0, 1, 0], [1, 0, 0], 0.055, 0, Math.pow(rng(), 2), 8, 0.95, 4, 0, rng());
    }

    // 5. Loose blush petals rocking downward
    for (let i = 0; i < 9; i++) {
      const x = (0.95 + rng() * 0.65) * (i % 2 === 0 ? 1 : -1);
      const z = -0.35 + rng() * 1.1;
      for (let k = 0; k < 6; k++) {
        const px = x + (k % 3 - 1) * 0.035;
        const pz = z + Math.floor(k / 3) * 0.03;
        b.push([px, 2.5, pz], [px, 2.5, pz], [0, 0.5, 0.85], [1, 0, 0], 0.04, 0, 0.65, 0, 1.18, 5, i / 9, rng());
      }
    }

    const bufData = new Float32Array(b.data);
    this.count = Math.floor(bufData.length / STRIDE);

    this.quadBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);

    this.instBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, bufData, gl.STATIC_DRAW);

    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instBuf);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }
    this.emptyVao = gl.createVertexArray()!;
    gl.bindVertexArray(null);
  }

  resize(width: number, height: number) {
    const w = Math.max(2, Math.floor(width));
    const h = Math.max(2, Math.floor(height));
    if (w === this.w && h === this.h && this.sceneRt) return;
    this.w = w;
    this.h = h;
    const gl = this.gl;
    deleteTarget(gl, this.sceneRt);
    if (this.b1) { deleteTarget(gl, this.b1[0]); deleteTarget(gl, this.b1[1]); }
    if (this.b2) { deleteTarget(gl, this.b2[0]); deleteTarget(gl, this.b2[1]); }
    try {
      this.sceneRt = createRenderTarget(gl, w, h, this.hdr);
      this.b1 = [createRenderTarget(gl, w >> 2, h >> 2, this.hdr), createRenderTarget(gl, w >> 2, h >> 2, this.hdr)];
      this.b2 = [createRenderTarget(gl, w >> 4, h >> 4, this.hdr), createRenderTarget(gl, w >> 4, h >> 4, this.hdr)];
    } catch {
      this.hdr = false;
      this.sceneRt = createRenderTarget(gl, w, h, false);
      this.b1 = [createRenderTarget(gl, w >> 2, h >> 2, false), createRenderTarget(gl, w >> 2, h >> 2, false)];
      this.b2 = [createRenderTarget(gl, w >> 4, h >> 4, false), createRenderTarget(gl, w >> 4, h >> 4, false)];
    }
  }

  render(t: number, alpha: number, pointerX: number, pointerY: number, pulse: number, reducedMotion: boolean) {
    if (!this.sceneRt || !this.b1 || !this.b2) return;
    const gl = this.gl;
    const asp = this.w / Math.max(1, this.h);
    const k = clamp(t / 15.0, 0, 1);

    // Smooth camera arc adapted from SHOTS in formflux/episodes/bouquet.py
    const aimY = mix(0.62, 1.56, smoothstep(0.0, 0.72, k));
    const dist = mix(6.8, 7.8, smoothstep(0.0, 0.9, k)) * (asp < 0.85 ? 1.18 : 1.0);
    const turn = mix(-0.26, 0.14, smoothstep(0.0, 1.0, k)) + pointerX * 0.28;
    const high = mix(0.18, 0.11, smoothstep(0.0, 0.8, k)) + pointerY * 0.14;
    const eye: Vec3 = [Math.sin(turn) * dist, aimY + high * dist * 0.65, Math.cos(turn) * dist];
    const vp = mat4Mul(mat4Perspective((34 * Math.PI) / 180, asp, 0.1, 45), mat4LookAt(eye, [0, aimY, 0], [0, 1, 0]));

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneRt.fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    const { program, uniforms: U } = this.prog;
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.uniform1i(U.u_atlas, 0);
    gl.uniformMatrix4fv(U.u_vp, false, vp);
    gl.uniform3fv(U.u_eye, eye);
    gl.uniform3fv(U.u_key, [-0.40, 0.62, 0.95]);
    gl.uniform3fv(U.u_pal_s, PAL_S);
    gl.uniform3fv(U.u_pal_m, PAL_M);
    gl.uniform3fv(U.u_pal_h, PAL_H);
    gl.uniform1f(U.u_t, t);
    gl.uniform1f(U.u_alpha, alpha);
    gl.uniform1f(U.u_pulse, pulse);
    gl.uniform1f(U.u_reduced, reducedMotion ? 1 : 0);
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);

    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.emptyVao);
    const runBlur = (from: RenderTarget, to: [RenderTarget, RenderTarget], cut: number) => {
      const bp = this.blurProg;
      gl.useProgram(bp.program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to[0].fbo);
      gl.viewport(0, 0, to[0].w, to[0].h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, from.tex);
      gl.uniform1i(bp.uniforms.u_tex, 0);
      gl.uniform1f(bp.uniforms.u_cut, cut);
      gl.uniform2f(bp.uniforms.u_dir, 1 / to[0].w, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, to[1].fbo);
      gl.viewport(0, 0, to[1].w, to[1].h);
      gl.bindTexture(gl.TEXTURE_2D, to[0].tex);
      gl.uniform1f(bp.uniforms.u_cut, 0);
      gl.uniform2f(bp.uniforms.u_dir, 0, 1 / to[0].h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return to[1];
    };
    const g1 = runBlur(this.sceneRt, this.b1, this.hdr ? 0.25 : 0.34);
    const g2 = runBlur(g1, this.b2, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    const cp = this.compProg;
    gl.useProgram(cp.program);
    [this.sceneRt, g1, g2].forEach((rt, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, rt.tex);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(cp.uniforms.u_scene, 0);
    gl.uniform1i(cp.uniforms.u_b1, 1);
    gl.uniform1i(cp.uniforms.u_b2, 2);
    gl.uniform1f(cp.uniforms.u_t, t);
    gl.uniform1f(cp.uniforms.u_alpha, alpha);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose() {
    const gl = this.gl;
    deleteTarget(gl, this.sceneRt);
    if (this.b1) { deleteTarget(gl, this.b1[0]); deleteTarget(gl, this.b1[1]); }
    if (this.b2) { deleteTarget(gl, this.b2[0]); deleteTarget(gl, this.b2[1]); }
    gl.deleteTexture(this.atlas);
    gl.deleteBuffer(this.quadBuf);
    gl.deleteBuffer(this.instBuf);
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.emptyVao);
    gl.deleteProgram(this.prog.program);
    gl.deleteProgram(this.blurProg.program);
    gl.deleteProgram(this.compProg.program);
  }
}
