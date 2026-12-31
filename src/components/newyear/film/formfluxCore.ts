/**
 * FormFlux-inspired real-time WebGL2 micro-glyph & HDR bloom engine.
 *
 * Ports the visual grammar of FormFlux (github.com/Sxnjiq/formflux):
 *   - Luminance-sorted monospace glyph density atlas (" .,:;=-+*#%@...")
 *   - Camera-leaning surface-aligned instanced glyph quads (mix(N, V, 0.38))
 *   - 3-stop material palettes (shadow, body, highlight) with key, rim,
 *     translucency wrap, and anisotropic silk sheen
 *   - Rare twinkle sparks + subtle glyph life ticks
 *   - Separable HDR Gaussian bloom + exponential shoulder filmic tone map
 *   - Subtle vignette & animated film grain
 *
 * Zero external dependencies. Runs at 60 fps on desktop and mobile GPUs.
 */

export const TAU = Math.PI * 2;
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/* ---------- Deterministic math helpers ---------- */

export function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Vec3 = [number, number, number];
export type Mat4 = Float32Array;

export const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function v3Add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
export function v3Sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
export function v3Scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}
export function v3Dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
export function v3Cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
export function v3Len(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}
export function v3Norm(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

export function mat4Perspective(fovRad: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / Math.max(aspect, 0.1);
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

export function mat4LookAt(eye: Vec3, target: Vec3, upHint: Vec3 = [0, 1, 0]): Mat4 {
  const z = v3Norm(v3Sub(eye, target));
  const x = v3Norm(v3Cross(upHint, z));
  const y = v3Cross(z, x);
  const m = new Float32Array(16);
  m[0] = x[0]; m[1] = y[0]; m[2] = z[0]; m[3] = 0;
  m[4] = x[1]; m[5] = y[1]; m[6] = z[1]; m[7] = 0;
  m[8] = x[2]; m[9] = y[2]; m[10] = z[2]; m[11] = 0;
  m[12] = -v3Dot(x, eye);
  m[13] = -v3Dot(y, eye);
  m[14] = -v3Dot(z, eye);
  m[15] = 1;
  return m;
}

export function mat4Mul(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

export function rotateY(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
}
export function rotateX(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
}
export function rotateZ(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
}

/* ---------- Glyph packing API ---------- */

/**
 * Packed instance buffer layout: 16 floats (64 bytes) per micro-glyph:
 *   0..2  pos (xyz)          3  scale
 *   4..6  nrm (xyz)          7  tone (0..1 mixes mid→hi, negative darkens)
 *   8..10 tan (xyz)         11  seed (0..1)
 *  12     part (0..7)       13  gain (brightness multiplier)
 *  14     phase/extra       15  mode/group (scene-specific animation flag)
 */
export const GLYPH_STRIDE = 16;

export class GlyphBuilder {
  private buf: number[] = [];

  push(
    pos: Vec3,
    nrm: Vec3,
    tan: Vec3,
    scale: number,
    part: number,
    tone = 0.5,
    gain = 1.0,
    seed = 0.5,
    phase = 0.0,
    group = 0.0,
  ) {
    this.buf.push(
      pos[0], pos[1], pos[2], scale,
      nrm[0], nrm[1], nrm[2], tone,
      tan[0], tan[1], tan[2], seed,
      part, gain, phase, group,
    );
  }

  get count(): number {
    return this.buf.length / GLYPH_STRIDE;
  }

  build(): Float32Array {
    return new Float32Array(this.buf);
  }
}

/**
 * Dust / glowing spark buffer layout: 8 floats per point:
 *   0..2 pos   3 size   4..6 rgb   7 seed
 */
export const DUST_STRIDE = 8;

export class DustBuilder {
  private buf: number[] = [];

  push(pos: Vec3, size: number, color: Vec3, seed: number) {
    this.buf.push(pos[0], pos[1], pos[2], size, color[0], color[1], color[2], seed);
  }

  get count(): number {
    return this.buf.length / DUST_STRIDE;
  }

  build(): Float32Array {
    return new Float32Array(this.buf);
  }
}

/* ---------- Procedural Spider Lily (Lycoris radiata) builder ---------- */

export interface LilyOptions {
  center: Vec3;
  normal: Vec3;      // direction the lily faces (stem opposite)
  upHint?: Vec3;
  radius: number;
  partPetal: number;
  partStamen: number;
  partCenter?: number;
  petals?: number;
  curl?: number;     // how strongly petals arch backward
  openness?: number; // 0.35 (bud) -> 1.15 (wide open)
  petalDensity?: number;
  stamenDensity?: number;
  toneBias?: number;
  gain?: number;
  phase?: number;
  group?: number;
  includeCoreGlow?: boolean;
}

/**
 * Builds an anatomically faithful FormFlux-style 3D spider lily:
 *   - 6 narrow, undulating, dramatically recurved petals with midrib highlights
 *   - 6 long arching stamens sweeping outward + glowing anther tips
 *   - subtle luminous central receptacle/pistil
 */
export function addSpiderLily(
  gb: GlyphBuilder,
  rng: () => number,
  opts: LilyOptions,
) {
  const N = v3Norm(opts.normal);
  const helper: Vec3 = Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const U = v3Norm(v3Cross(opts.upHint ? v3Norm(opts.upHint) : helper, N));
  const V = v3Cross(N, U);

  const petals = opts.petals ?? 6;
  const r = opts.radius;
  const open = opts.openness ?? 1.0;
  const curl = opts.curl ?? 1.0;
  const pDens = opts.petalDensity ?? 22;
  const sDens = opts.stamenDensity ?? 10;
  const baseGain = opts.gain ?? 1.0;
  const phase = opts.phase ?? 0;
  const group = opts.group ?? 0;
  const toneBias = opts.toneBias ?? 0;
  const baseRot = rng() * TAU;

  const toWorld = (lx: number, ly: number, lz: number): Vec3 => [
    opts.center[0] + U[0] * lx + V[0] * ly + N[0] * lz,
    opts.center[1] + U[1] * lx + V[1] * ly + N[1] * lz,
    opts.center[2] + U[2] * lx + V[2] * ly + N[2] * lz,
  ];
  const dirWorld = (lx: number, ly: number, lz: number): Vec3 => v3Norm([
    U[0] * lx + V[0] * ly + N[0] * lz,
    U[1] * lx + V[1] * ly + N[1] * lz,
    U[2] * lx + V[2] * ly + N[2] * lz,
  ]);

  for (let p = 0; p < petals; p++) {
    const ang = baseRot + (p / petals) * TAU + (rng() - 0.5) * 0.12;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const len = r * (0.9 + rng() * 0.22);
    const maxW = r * (0.145 + rng() * 0.045);
    const twist = (rng() - 0.5) * 0.28;
    const rows = Math.max(3, Math.round(pDens));

    for (let i = 0; i < rows; i++) {
      const t = (i + 0.35 + rng() * 0.3) / rows; // 0 = throat, 1 = curled tip
      // Signature spider-lily profile: slender, flaring slightly, sweeping upward then reflexing back!
      const radial = len * (t * 0.92 + 0.08 * Math.sin(t * Math.PI)) * (0.68 + 0.34 * open);
      const lift = len * (
        0.52 * Math.sin(t * Math.PI * 0.72) * (1.05 - 0.28 * open)
        - 0.62 * curl * Math.pow(t, 2.35)
      );
      const ripple = Math.sin(t * 14.0 + p * 1.7) * r * 0.025 * Math.sin(t * Math.PI);
      const width = maxW * Math.sin(Math.pow(t, 0.7) * Math.PI) * (1.0 + 0.2 * Math.cos(t * 11));
      const cols = t < 0.15 || t > 0.88 ? 2 : 3;

      for (let j = 0; j < cols; j++) {
        const u = cols === 1 ? 0 : (j / (cols - 1)) * 2 - 1;
        const wOff = u * width + ripple * (Math.abs(u) > 0.3 ? Math.sign(u) : 0);
        const edgeCurl = -Math.abs(u) * Math.abs(u) * width * 0.42 + u * width * twist;

        const lx = ca * radial - sa * wOff;
        const ly = sa * radial + ca * wOff;
        const lz = lift + edgeCurl + 0.03 * r * Math.sin(t * 9.0 + u * 2.5);

        const pos = toWorld(lx, ly, lz);
        const tan = dirWorld(ca, sa, Math.cos(t * Math.PI * 0.8) * 0.55 - 1.3 * curl * t * t);
        const nrm = dirWorld(
          -ca * (0.35 + 0.45 * t * curl) - sa * u * 0.45,
          -sa * (0.35 + 0.45 * t * curl) + ca * u * 0.45,
          0.95 - 0.4 * t,
        );
        // Brighter along petal midrib and curled rim tips
        const midGlow = 1.0 - Math.abs(u) * 0.65;
        const tipLift = smoothstep(0.55, 1.0, t) * 0.42;
        const tone = clamp(0.18 + 0.58 * midGlow + tipLift + toneBias, 0, 1);
        const scale = r * (0.048 + 0.034 * midGlow) * (0.78 + 0.32 * (1 - t * 0.45));
        gb.push(pos, nrm, tan, scale, opts.partPetal, tone, baseGain * (0.85 + 0.38 * t), rng(), phase + t * 0.2, group);
      }
    }
  }

  // Long sweeping spider-lily stamens
  const sCount = opts.petals ? Math.min(6, opts.petals) : 6;
  for (let s = 0; s < sCount; s++) {
    const ang = baseRot + ((s + 0.5) / sCount) * TAU + (rng() - 0.5) * 0.18;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const sLen = r * (1.28 + rng() * 0.32);
    const steps = Math.max(4, Math.round(sDens));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const rad = sLen * (0.14 * t + 0.88 * Math.pow(t, 1.35)) * (0.78 + 0.28 * open);
      const lift = sLen * (0.82 * Math.sin(t * Math.PI * 0.58) + 0.12 * t * t);
      const pos = toWorld(ca * rad, sa * rad, lift);
      const tan = dirWorld(ca * 0.8, sa * 0.8, 0.55 - 0.3 * t);
      const nrm = dirWorld(ca * 0.3, sa * 0.3, 0.92);
      const isAnther = k === steps;
      const scale = r * (isAnther ? 0.068 : 0.026 + 0.012 * (1 - t));
      const tone = isAnther ? 1.0 : clamp(0.45 + 0.5 * t + toneBias * 0.5, 0, 1);
      const gain = isAnther ? baseGain * 2.15 : baseGain * (0.9 + 0.4 * t);
      gb.push(pos, nrm, tan, scale, opts.partStamen, tone, gain, rng(), phase + t * 0.35, group);
    }
  }

  // Luminous throat / receptacle
  if (opts.includeCoreGlow !== false) {
    const cp = opts.partCenter ?? opts.partStamen;
    for (let k = 0; k < 6; k++) {
      const a = rng() * TAU;
      const rr = r * 0.1 * Math.sqrt(rng());
      const pos = toWorld(Math.cos(a) * rr, Math.sin(a) * rr, r * 0.04 * rng());
      gb.push(pos, N, U, r * 0.06, cp, 0.95, baseGain * 1.45, rng(), phase, group);
    }
  }
}

/* ---------- Glyph Atlas (FormFlux RAMP + code/floral glyphs) ---------- */

const ATLAS_CHARS = " .,:;=-+*#%@0123456789abcdefxy<>[]{}()"; // 38 crisp chars
export const ATLAS_COUNT = ATLAS_CHARS.length + 1; // +1 for solid micro-dot tile at index 38
export const ATLAS_SOLID = ATLAS_CHARS.length;

function createGlyphAtlas(gl: WebGL2RenderingContext): WebGLTexture {
  const cell = 64;
  const c = document.createElement("canvas");
  c.width = cell * ATLAS_COUNT;
  c.height = cell;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#fff";
  ctx.font = 'bold 48px "DejaVu Sans Mono", "JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < ATLAS_CHARS.length; i++) {
    ctx.fillText(ATLAS_CHARS[i], i * cell + cell * 0.5, cell * 0.53);
  }
  // Solid soft micro-petal / radiant dot tile
  const sx = ATLAS_SOLID * cell + cell * 0.5;
  const g = ctx.createRadialGradient(sx, cell * 0.5, 2, sx, cell * 0.5, cell * 0.44);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.55, "rgba(255,255,255,0.82)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, cell * 0.5, cell * 0.44, 0, TAU);
  ctx.fill();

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

/* ---------- GLSL Shaders ---------- */

export interface MaterialPalette {
  shadow: Vec3;
  body: Vec3;
  highlight: Vec3;
  gloss?: number;
}

/**
 * Mode codes (i_meta.w or u_mode):
 *   u_mode = 0 : flower_eye   (subtle iris pulse & gentle eyelid breathing)
 *   u_mode = 1 : flower_heart (60 bpm anatomical lub-dub heartbeat + inner bloom)
 *   u_mode = 2 : flowers_grew (twin lungs breathing + inner heart faster pulse)
 *   u_mode = 3 : i_found_you  (multi-stage cosmic fly-through controlled by u_stage)
 *   u_mode = 4 : infinite_lily (recursive zoom tunnel layers wrapped modulo depth)
 */
const GLYPH_VS = `#version 300 es
precision highp float;

layout(location=0) in vec2 a_corner;
layout(location=1) in vec4 i_pa;      // pos.xyz, scale
layout(location=2) in vec4 i_na;      // nrm.xyz, tone
layout(location=3) in vec4 i_ta;      // tan.xyz, seed
layout(location=4) in vec4 i_meta;    // part, gain, phase, group

uniform mat4 u_vp;
uniform vec3 u_eye;
uniform vec3 u_key;
uniform vec3 u_pal_s[8];
uniform vec3 u_pal_m[8];
uniform vec3 u_pal_h[8];
uniform float u_gloss[8];
uniform float u_time;
uniform float u_mode;
uniform float u_progress;   // 0..1 inside chapter
uniform float u_pulse;      // interactive tap pulse 0..1
uniform float u_beat;       // precomputed audio/heart pulse 0..1
uniform float u_glyph_mix;  // 0 = pure soft petals, 1 = crisp FormFlux code glyphs
uniform float u_alpha;      // chapter fade 0..1
uniform float u_solid_idx;
uniform float u_atlas_count;
uniform float u_reduced;    // 1 if prefers-reduced-motion

out vec2 v_uv;
flat out float v_ch;
flat out vec4 v_col;

float h1(float x) { return fract(sin(x * 91.3458) * 47453.5453); }

void main() {
  vec3 pos = i_pa.xyz;
  float sc = i_pa.w;
  vec3 N = normalize(i_na.xyz + vec3(1e-6));
  float tone = i_na.w;
  vec3 T = normalize(i_ta.xyz + vec3(1e-6));
  float seed = i_ta.w;
  int part = int(clamp(i_meta.x + 0.5, 0.0, 7.0));
  float gain = i_meta.y;
  float phase = i_meta.z;
  float grp = i_meta.w;
  float motion = 1.0 - 0.65 * u_reduced;
  float alphaMul = u_alpha;
  float extraGlow = 0.0;

  // Scene-specific sculptural animation on the GPU
  if (u_mode < 0.5) {
    // flower_eye: gentle blink/breathe + iris spin + subtle pupil field zoom
    if (grp < 0.5) {
      // eyelids / lashes / crimson eye flowers: subtle organic breath
      float breath = sin(u_time * 1.15 + phase * 1.5) * 0.018 * motion;
      pos.y *= 1.0 + breath * 1.4;
      pos += N * breath * 0.25;
      // micro wave sweeping across spider-lily petals
      float wave = sin(u_time * 2.4 - length(pos.xy) * 3.0 + phase * 4.0) * 0.012 * motion;
      pos += N * wave;
    } else if (grp < 1.5) {
      // blue spider-lily iris: slow hypnotic rotation + breathe with pulse
      float ang = u_time * 0.14 * motion + u_pulse * 0.35;
      float ca = cos(ang), sa = sin(ang);
      pos.xy = mat2(ca, -sa, sa, ca) * pos.xy;
      N.xy = mat2(ca, -sa, sa, ca) * N.xy;
      T.xy = mat2(ca, -sa, sa, ca) * T.xy;
      float r = length(pos.xy);
      float open = 1.0 + 0.055 * sin(u_time * 2.2) * motion + 0.10 * u_pulse;
      pos.xy *= open;
      extraGlow += 0.35 * pow(max(sin(u_time * 2.6 - r * 5.2), 0.0), 6.0);
    } else {
      // recursive pupil night-lily field: gentle spiral fall inward
      float cyc = fract(u_time * 0.14 * motion + seed * 0.02);
      float s = mix(0.28, 1.35, cyc);
      pos.xy *= s;
      pos.z -= (1.0 - cyc) * 0.35;
      float a = cyc * 0.9;
      float ca = cos(a), sa = sin(a);
      pos.xy = mat2(ca, -sa, sa, ca) * pos.xy;
      alphaMul *= smoothstep(0.0, 0.25, cyc) * smoothstep(1.0, 0.65, cyc);
      extraGlow += 0.25;
    }
  } else if (u_mode < 1.5) {
    // flower_heart: 60 BPM anatomical lub-dub heartbeat
    float bt = fract(u_time * 1.0 + 0.15);
    float lub = exp(-pow((bt - 0.10) * 14.0, 2.0));
    float dub = 0.58 * exp(-pow((bt - 0.28) * 17.0, 2.0));
    float hb = clamp((lub + dub) * motion + u_pulse * 0.85, 0.0, 1.4);
    if (grp < 0.5) {
      // outer heart skin + surface spider lilies + coronary veins
      float radial = 1.0 + hb * 0.085 * (0.65 + 0.35 * clamp(-pos.y + 0.5, 0.0, 1.2));
      pos *= radial;
      pos += N * hb * 0.018;
      // slow crimson wave flowing down coronary veins toward tip
      extraGlow += hb * 0.35 + (part == 2 ? 0.55 * pow(max(sin(u_time * 6.283 - pos.y * 5.0), 0.0), 8.0) : 0.0);
    } else {
      // one blue glowing spider lily beating inside the dark chamber
      float innerScale = 1.0 + hb * 0.16;
      pos *= innerScale;
      float a = u_time * 0.28 * motion;
      float ca = cos(a), sa = sin(a);
      pos.xz = mat2(ca, -sa, sa, ca) * pos.xz;
      extraGlow += 0.45 + hb * 0.7;
    }
  } else if (u_mode < 2.5) {
    // flowers_grew: breathing twin lungs (3 breaths / 10 beats) + blue center heart
    float breath = 0.5 - 0.5 * cos(u_time * 1.885 * motion); // ~3.3s calm breath
    float hb = pow(max(sin(u_time * 3.14159 * 1.1), 0.0), 10.0) + u_pulse * 0.8;
    if (grp < 0.5) {
      // lung tissue + bronchial trees + blooming flowers open with each inhale
      float expand = 1.0 + breath * 0.095;
      pos.x *= 1.0 + breath * 0.085;
      pos.y *= 1.0 + breath * 0.055;
      pos.z *= expand;
      pos += N * (breath * 0.032 + 0.008 * sin(u_time * 2.0 + phase * 6.0));
      sc *= 0.90 + 0.22 * breath;
      extraGlow += breath * 0.28 * (part == 1 ? 1.5 : 0.7);
    } else {
      // central beating sapphire heart
      pos *= 1.0 + hb * 0.14;
      extraGlow += 0.5 + hb * 0.75;
    }
  } else if (u_mode < 3.5) {
    // i_found_you: grp encodes sub-scene 0..6 (mind, heart, dna, world, galaxy, hole, eye)
    // u_progress 0..1 sweeps seamlessly through 7 scenes with smooth overlap crossfades!
    float scenePos = u_progress * 7.0;
    float d = abs(scenePos - (grp + 0.5));
    float vis = 1.0 - smoothstep(0.42, 0.72, d);
    if (vis < 0.004) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      v_col = vec4(0.0);
      v_uv = vec2(0.0);
      v_ch = 0.0;
      return;
    }
    alphaMul *= vis;
    float localT = scenePos - grp;
    // subtle push-in camera energy per scene
    float push = 0.94 + 0.12 * clamp(localT, 0.0, 1.0);
    if (grp < 0.5) {
      // brain neural ripple
      float fire = pow(max(sin(u_time * 4.5 + pos.x * 4.0 + phase * 10.0), 0.0), 14.0);
      extraGlow += fire * 0.95;
      pos *= push;
    } else if (grp < 1.5) {
      // heart beat
      float hb = pow(max(sin(u_time * 3.14159 * 1.33), 0.0), 10.0);
      pos *= (1.0 + hb * 0.09) * push;
      extraGlow += hb * 0.5;
    } else if (grp < 2.5) {
      // rotating DNA helix ladder
      float a = u_time * 0.55 * motion + pos.y * 0.25;
      float ca = cos(a), sa = sin(a);
      pos.xz = mat2(ca, -sa, sa, ca) * pos.xz;
      N.xz = mat2(ca, -sa, sa, ca) * N.xz;
      T.xz = mat2(ca, -sa, sa, ca) * T.xz;
      pos *= push;
    } else if (grp < 3.5) {
      // spinning Earth globe — golden beacon stays visible!
      float a = u_time * 0.28 * motion + 0.85;
      float ca = cos(a), sa = sin(a);
      pos.xz = mat2(ca, -sa, sa, ca) * pos.xz;
      N.xz = mat2(ca, -sa, sa, ca) * N.xz;
      T.xz = mat2(ca, -sa, sa, ca) * T.xz;
      pos *= push;
      if (part == 2) {
        extraGlow += 0.9 + 0.8 * sin(u_time * 6.0);
        sc *= 1.35 + 0.35 * sin(u_time * 6.0);
      }
    } else if (grp < 4.5) {
      // rotating spiral galaxy
      float r = length(pos.xz);
      float a = u_time * (0.20 + 0.22 / (0.4 + r)) * motion;
      float ca = cos(a), sa = sin(a);
      pos.xz = mat2(ca, -sa, sa, ca) * pos.xz;
      pos *= push;
      if (part == 2) extraGlow += 0.95;
    } else if (grp < 5.5) {
      // black hole accretion lensing swirl
      float r = length(pos.xy);
      float a = u_time * (0.48 / (0.28 + r * 0.65)) * motion;
      if (part != 1) {
        float ca = cos(a), sa = sin(a);
        pos.xz = mat2(ca, -sa, sa, ca) * pos.xz;
      }
      extraGlow += part == 1 ? 0.55 : 0.25;
      pos *= push;
    } else {
      // final eye with beating crimson heart pupil
      float hb = pow(max(sin(u_time * 3.14159 * 1.33), 0.0), 10.0) + u_pulse * 0.8;
      if (part == 2) {
        pos *= 1.0 + hb * 0.14;
        extraGlow += 0.9 + hb * 0.8;
      }
      pos *= 0.98 + 0.08 * clamp(localT, 0.0, 1.0);
    }
    // subtle drift-in convergence
    float settle = smoothstep(0.0, 0.28, d);
    pos += N * settle * 0.08 * (seed - 0.5);
  } else {
    // infinite_lily: seamless logarithmic recursive fall tunnel
    // grp holds ring layer index 0..3 -> wraps smoothly across depth range
    float tiers = 4.0;
    float fall = u_time * 0.36 * motion + u_pulse * 0.18;
    float u = fract((grp + fall) / tiers); // 0 = far tiny core, 1 = flying past camera
    float scalePow = mix(0.11, 2.55, pow(u, 2.15));
    float z = mix(-5.8, 1.55, pow(u, 1.35));
    float spin = grp * 0.55 + u_time * 0.12 * motion + u * 0.72;
    float ca = cos(spin), sa = sin(spin);
    pos.xy = mat2(ca, -sa, sa, ca) * (pos.xy * scalePow);
    pos.z = pos.z * scalePow + z;
    N.xy = mat2(ca, -sa, sa, ca) * N.xy;
    T.xy = mat2(ca, -sa, sa, ca) * T.xy;
    sc *= mix(0.28, 2.2, pow(u, 1.65));
    alphaMul *= smoothstep(0.0, 0.16, u) * smoothstep(1.0, 0.74, u);
    // hypnotic blue->crimson shift wave per pulse
    float redWave = smoothstep(0.32, 0.68, 0.5 + 0.5 * sin(u_time * 1.4 - u * 4.5));
    extraGlow += 0.22 + 0.38 * redWave * (part == 1 ? 1.4 : 0.6);
    if (part == 0) {
      tone = mix(tone, 0.92, redWave * 0.72);
    }
  }

  // Camera-facing & leaning tangent frame (FormFlux signature!)
  vec3 V = normalize(u_eye - pos);
  if (dot(N, V) < 0.0) { N = -N; T = -T; }
  float facing = clamp(dot(N, V), 0.0, 1.0);
  vec3 N2 = normalize(mix(N, V, 0.42));
  vec3 T2 = normalize(T - N2 * dot(T, N2) + vec3(1e-5, 0.0, 0.0));
  vec3 B2 = normalize(cross(N2, T2));

  // FormFlux lighting: key + soft wrap translucency + tight Fresnel rim + anisotropic silk sheen
  vec3 L = normalize(u_key);
  float nl = dot(N, L);
  float key = max(nl, 0.0) + 0.34 * max(-nl, 0.0);
  float rim = pow(max(1.0 - facing, 0.0), 2.35);
  float across = dot(T, normalize(L + V));
  float shine = pow(max(1.0 - across * across, 0.0), 36.0);
  float lit = (0.30 + 1.05 * key + 0.62 * rim) + u_gloss[part] * shine;
  lit += extraGlow + u_beat * 0.22 + u_pulse * 0.28;

  // Rare twinkling sparkle + occasional live code tick
  float beat = sin(u_time * (1.8 + 3.4 * seed) + seed * 83.0);
  float spark = pow(max(beat, 0.0), 24.0) * step(0.84, h1(seed * 7.13));

  // Luminance picks the FormFlux glyph character (. : ; = + * # % @)
  float rampIdx = clamp((lit * 0.72 - 0.14) * 11.0 + (seed - 0.5) * 2.2, 1.0, 11.0);
  float tick = floor(u_time * 7.5 + seed * 9.0);
  if (h1(tick * 0.17 + seed * 13.0) > 0.985) {
    rampIdx = 12.0 + floor(h1(tick + seed) * 24.0);
  }
  float ch = mix(u_solid_idx, rampIdx, step(0.28, h1(seed * 19.7)) * u_glyph_mix);

  // 3-stop palette shading with slight highlight desaturation toward luminous ivory
  vec3 body = mix(u_pal_m[part], u_pal_h[part], clamp(tone, 0.0, 1.0));
  vec3 color = mix(u_pal_s[part], body, smoothstep(0.06, 0.80, lit));
  color *= (0.34 + 0.96 * lit) * (tone < 0.0 ? (1.0 + max(tone, -0.85)) : 1.0);
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(color, vec3(luma * 1.48), 0.22 * smoothstep(0.95, 1.65, lit));
  color *= mix(clamp(facing * 1.45, 0.36, 1.0), 1.0, 0.45);
  color *= gain * (1.0 + 1.55 * spark);

  float qSize = sc * mix(0.92, 1.18, smoothstep(0.22, 1.25, lit));
  vec3 world = pos + V * 0.006 + (T2 * a_corner.x + B2 * a_corner.y) * qSize;
  gl_Position = u_vp * vec4(world, 1.0);

  v_uv = vec2(a_corner.x + 0.5, 0.5 - a_corner.y);
  v_ch = ch;
  v_col = vec4(color, clamp(alphaMul * smoothstep(0.01, 0.18, facing + 0.14), 0.0, 1.0));
}
`;

const GLYPH_FS = `#version 300 es
precision highp float;

uniform sampler2D u_atlas;
uniform float u_atlas_count;
in vec2 v_uv;
flat in float v_ch;
flat in vec4 v_col;
out vec4 f_out;

void main() {
  float idx = floor(v_ch + 0.5);
  vec2 uv = vec2((idx + clamp(v_uv.x, 0.02, 0.98)) / u_atlas_count, clamp(v_uv.y, 0.02, 0.98));
  float ink = texture(u_atlas, uv).r;
  float alpha = v_col.a * ink;
  if (alpha < 0.008) discard;
  f_out = vec4(v_col.rgb * alpha, 1.0);
}
`;

const DUST_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 a_p;    // xyz, size
layout(location=1) in vec4 a_c;    // rgb, seed
uniform mat4 u_vp;
uniform float u_time;
uniform float u_px;
uniform float u_alpha;
uniform float u_pulse;
out vec3 v_c;
out float v_a;
void main() {
  vec3 p = a_p.xyz;
  float s = a_c.w;
  p.x += sin(u_time * 0.42 + s * 31.0) * 0.09;
  p.y += mod(u_time * 0.055 * (0.6 + s), 1.0) * 0.42 - 0.21;
  p.z += cos(u_time * 0.36 + s * 17.0) * 0.08;
  vec4 clip = u_vp * vec4(p, 1.0);
  float dist = max(clip.w, 0.25);
  gl_Position = clip;
  float tw = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(u_time * (2.2 + 4.5 * s) + s * 91.0), 4.0);
  gl_PointSize = clamp(a_p.w * 28.0 * u_px / dist * (1.0 + 0.3 * u_pulse), 1.2, 16.0);
  v_c = a_c.rgb * (0.85 + 0.45 * u_pulse);
  v_a = u_alpha * tw;
}
`;

const DUST_FS = `#version 300 es
precision highp float;
in vec3 v_c;
in float v_a;
out vec4 f_out;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float m = 1.0 - smoothstep(0.1, 1.0, r);
  m = m * m;
  f_out = vec4(v_c * m * v_a, 1.0);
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
  float wsum = 0.0;
  for (int i = -4; i <= 4; i++) {
    float g = exp(-float(i * i) / 9.0);
    vec4 c = texture(u_tex, v_uv + u_dir * (float(i) * 1.55));
    if (u_cut > 0.0) c = min(max(c - u_cut, 0.0), 5.0);
    sum += c * g;
    wsum += g;
  }
  f_out = sum / wsum;
}
`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 f_out;
uniform sampler2D u_scene;
uniform sampler2D u_b1;
uniform sampler2D u_b2;
uniform float u_time;
uniform float u_glow;
uniform vec3 u_bg_a;
uniform vec3 u_bg_b;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 centered = v_uv - 0.5;
  float radial = dot(centered, centered);
  vec3 bg = mix(u_bg_b, u_bg_a, smoothstep(0.0, 0.68, radial));
  vec3 s = texture(u_scene, v_uv).rgb;
  vec3 g1 = texture(u_b1, v_uv).rgb;
  vec3 g2 = texture(u_b2, v_uv).rgb;
  vec3 c = bg + s + (g1 * 0.44 + g2 * 0.72) * u_glow;

  // FormFlux soft exponential shoulder filmic tone mapping
  float m = max(c.r, max(c.g, c.b));
  if (m > 0.72) {
    c *= (0.72 + 0.34 * (1.0 - exp(-(m - 0.72) / 0.36))) / m;
  }
  c *= 1.0 - 0.48 * radial;
  float n = hash(gl_FragCoord.xy + fract(u_time) * 61.0) - 0.5;
  f_out = vec4(max(c, 0.0) + n * 0.011, 1.0);
}
`;

/* ---------- WebGL2 Compiler & Render Target Helpers ---------- */

export interface CompiledProgram {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

export function compileProgram(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string,
): CompiledProgram {
  const prog = gl.createProgram()!;
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || "Shader compile failed";
      gl.deleteShader(sh);
      throw new Error(log);
    }
    gl.attachShader(prog, sh);
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "Program link failed");
  }
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i);
    if (!info) continue;
    const key = info.name.replace(/\[0\]$/, "");
    uniforms[key] = gl.getUniformLocation(prog, info.name);
  }
  return { program: prog, uniforms };
}

export interface RenderTarget {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

export function createRenderTarget(
  gl: WebGL2RenderingContext,
  w: number,
  h: number,
  hdr: boolean,
): RenderTarget {
  const width = Math.max(2, Math.floor(w));
  const height = Math.max(2, Math.floor(h));
  const tex = gl.createTexture()!;
  const fbo = gl.createFramebuffer()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (hdr) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { tex, fbo, w: width, h: height };
}

export function deleteTarget(gl: WebGL2RenderingContext, t: RenderTarget | null) {
  if (!t) return;
  gl.deleteFramebuffer(t.fbo);
  gl.deleteTexture(t.tex);
}

/* ---------- High-level Sculpture Renderer ---------- */

export interface SceneUpload {
  glyphs: Float32Array;
  dust: Float32Array;
  palettes: MaterialPalette[];
  bgInner: Vec3;
  bgOuter: Vec3;
  glow: number;
  glyphMix: number;
  keyDir?: Vec3;
}

export class FormFluxRenderer {
  private gl: WebGL2RenderingContext;
  private hdr: boolean;
  private atlas: WebGLTexture;
  private glyphProg: CompiledProgram;
  private dustProg: CompiledProgram;
  private blurProg: CompiledProgram;
  private compProg: CompiledProgram;
  private quadBuf: WebGLBuffer;
  private glyphVao: WebGLVertexArrayObject;
  private glyphBuf: WebGLBuffer;
  private glyphCount = 0;
  private dustVao: WebGLVertexArrayObject;
  private dustBuf: WebGLBuffer;
  private dustCount = 0;
  private emptyVao: WebGLVertexArrayObject;
  private sceneRt: RenderTarget | null = null;
  private b1: [RenderTarget, RenderTarget] | null = null;
  private b2: [RenderTarget, RenderTarget] | null = null;
  private w = 2;
  private h = 2;
  private palettesFlatS = new Float32Array(24);
  private palettesFlatM = new Float32Array(24);
  private palettesFlatH = new Float32Array(24);
  private glossFlat = new Float32Array(8);
  private bgInner: Vec3 = [0.025, 0.008, 0.02];
  private bgOuter: Vec3 = [0.003, 0.004, 0.01];
  private glow = 0.85;
  private glyphMix = 0.65;
  private keyDir: Vec3 = [-0.52, 0.84, 0.72];

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    const ext = gl.getExtension("EXT_color_buffer_float");
    this.hdr = !!ext;
    this.atlas = createGlyphAtlas(gl);
    this.glyphProg = compileProgram(gl, GLYPH_VS, GLYPH_FS);
    this.dustProg = compileProgram(gl, DUST_VS, DUST_FS);
    this.blurProg = compileProgram(gl, FULL_VS, BLUR_FS);
    this.compProg = compileProgram(gl, FULL_VS, COMPOSITE_FS);

    this.quadBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW);

    this.glyphVao = gl.createVertexArray()!;
    this.glyphBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.glyphVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.glyphBuf);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, GLYPH_STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }

    this.dustVao = gl.createVertexArray()!;
    this.dustBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.dustVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, DUST_STRIDE * 4, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, DUST_STRIDE * 4, 16);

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
      this.b1 = [
        createRenderTarget(gl, Math.max(2, w >> 2), Math.max(2, h >> 2), this.hdr),
        createRenderTarget(gl, Math.max(2, w >> 2), Math.max(2, h >> 2), this.hdr),
      ];
      this.b2 = [
        createRenderTarget(gl, Math.max(2, w >> 4), Math.max(2, h >> 4), this.hdr),
        createRenderTarget(gl, Math.max(2, w >> 4), Math.max(2, h >> 4), this.hdr),
      ];
    } catch {
      this.hdr = false;
      this.sceneRt = createRenderTarget(gl, w, h, false);
      this.b1 = [
        createRenderTarget(gl, Math.max(2, w >> 2), Math.max(2, h >> 2), false),
        createRenderTarget(gl, Math.max(2, w >> 2), Math.max(2, h >> 2), false),
      ];
      this.b2 = [
        createRenderTarget(gl, Math.max(2, w >> 4), Math.max(2, h >> 4), false),
        createRenderTarget(gl, Math.max(2, w >> 4), Math.max(2, h >> 4), false),
      ];
    }
  }

  upload(scene: SceneUpload) {
    const gl = this.gl;
    this.glyphCount = Math.floor(scene.glyphs.length / GLYPH_STRIDE);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.glyphBuf);
    gl.bufferData(gl.ARRAY_BUFFER, scene.glyphs, gl.STATIC_DRAW);

    this.dustCount = Math.floor(scene.dust.length / DUST_STRIDE);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuf);
    gl.bufferData(gl.ARRAY_BUFFER, scene.dust, gl.STATIC_DRAW);

    this.palettesFlatS.fill(0);
    this.palettesFlatM.fill(0);
    this.palettesFlatH.fill(0);
    this.glossFlat.fill(0.35);
    for (let i = 0; i < Math.min(8, scene.palettes.length); i++) {
      const p = scene.palettes[i];
      this.palettesFlatS.set(p.shadow, i * 3);
      this.palettesFlatM.set(p.body, i * 3);
      this.palettesFlatH.set(p.highlight, i * 3);
      this.glossFlat[i] = p.gloss ?? 0.35;
    }
    this.bgInner = scene.bgInner;
    this.bgOuter = scene.bgOuter;
    this.glow = scene.glow;
    this.glyphMix = scene.glyphMix;
    this.keyDir = scene.keyDir ?? [-0.52, 0.84, 0.72];
  }

  render(opts: {
    eye: Vec3;
    target: Vec3;
    fovDeg: number;
    time: number;
    mode: number;
    progress: number;
    alpha: number;
    pulse: number;
    beat: number;
    reducedMotion: boolean;
  }) {
    if (!this.sceneRt || !this.b1 || !this.b2) return;
    const gl = this.gl;
    const asp = this.w / Math.max(1, this.h);
    const proj = mat4Perspective((opts.fovDeg * Math.PI) / 180, asp, 0.1, 45);
    const view = mat4LookAt(opts.eye, opts.target, [0, 1, 0]);
    const vp = mat4Mul(proj, view);
    const px = this.h / 760;

    // 1. Render scene glyphs + dust additively into HDR target
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneRt.fbo);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    if (this.glyphCount > 0) {
      const { program, uniforms: u } = this.glyphProg;
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlas);
      gl.uniform1i(u.u_atlas, 0);
      gl.uniformMatrix4fv(u.u_vp, false, vp);
      gl.uniform3fv(u.u_eye, opts.eye);
      gl.uniform3fv(u.u_key, this.keyDir);
      gl.uniform3fv(u.u_pal_s, this.palettesFlatS);
      gl.uniform3fv(u.u_pal_m, this.palettesFlatM);
      gl.uniform3fv(u.u_pal_h, this.palettesFlatH);
      gl.uniform1fv(u.u_gloss, this.glossFlat);
      gl.uniform1f(u.u_time, opts.time);
      gl.uniform1f(u.u_mode, opts.mode);
      gl.uniform1f(u.u_progress, opts.progress);
      gl.uniform1f(u.u_pulse, opts.pulse);
      gl.uniform1f(u.u_beat, opts.beat);
      gl.uniform1f(u.u_glyph_mix, this.glyphMix);
      gl.uniform1f(u.u_alpha, opts.alpha);
      gl.uniform1f(u.u_solid_idx, ATLAS_SOLID);
      gl.uniform1f(u.u_atlas_count, ATLAS_COUNT);
      gl.uniform1f(u.u_reduced, opts.reducedMotion ? 1 : 0);
      gl.bindVertexArray(this.glyphVao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.glyphCount);
    }

    if (this.dustCount > 0) {
      const { program, uniforms: u } = this.dustProg;
      gl.useProgram(program);
      gl.uniformMatrix4fv(u.u_vp, false, vp);
      gl.uniform1f(u.u_time, opts.time);
      gl.uniform1f(u.u_px, px);
      gl.uniform1f(u.u_alpha, opts.alpha * 0.9);
      gl.uniform1f(u.u_pulse, opts.pulse);
      gl.bindVertexArray(this.dustVao);
      gl.drawArrays(gl.POINTS, 0, this.dustCount);
    }

    // 2. Separable 2-tier bloom pyramid
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.emptyVao);
    const runBlur = (from: RenderTarget, to: [RenderTarget, RenderTarget], cut: number) => {
      const { program, uniforms: u } = this.blurProg;
      gl.useProgram(program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to[0].fbo);
      gl.viewport(0, 0, to[0].w, to[0].h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, from.tex);
      gl.uniform1i(u.u_tex, 0);
      gl.uniform1f(u.u_cut, cut);
      gl.uniform2f(u.u_dir, 1 / to[0].w, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, to[1].fbo);
      gl.viewport(0, 0, to[1].w, to[1].h);
      gl.bindTexture(gl.TEXTURE_2D, to[0].tex);
      gl.uniform1f(u.u_cut, 0);
      gl.uniform2f(u.u_dir, 0, 1 / to[0].h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return to[1];
    };
    const g1 = runBlur(this.sceneRt, this.b1, this.hdr ? 0.28 : 0.35);
    const g2 = runBlur(g1, this.b2, 0.0);

    // 3. Final composite to default framebuffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    const { program, uniforms: u } = this.compProg;
    gl.useProgram(program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneRt.tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, g1.tex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, g2.tex);
    gl.uniform1i(u.u_scene, 0);
    gl.uniform1i(u.u_b1, 1);
    gl.uniform1i(u.u_b2, 2);
    gl.uniform1f(u.u_time, opts.time);
    gl.uniform1f(u.u_glow, this.glow);
    gl.uniform3fv(u.u_bg_a, this.bgOuter);
    gl.uniform3fv(u.u_bg_b, this.bgInner);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  dispose() {
    const gl = this.gl;
    deleteTarget(gl, this.sceneRt);
    if (this.b1) { deleteTarget(gl, this.b1[0]); deleteTarget(gl, this.b1[1]); }
    if (this.b2) { deleteTarget(gl, this.b2[0]); deleteTarget(gl, this.b2[1]); }
    gl.deleteTexture(this.atlas);
    gl.deleteBuffer(this.quadBuf);
    gl.deleteBuffer(this.glyphBuf);
    gl.deleteBuffer(this.dustBuf);
    gl.deleteVertexArray(this.glyphVao);
    gl.deleteVertexArray(this.dustVao);
    gl.deleteVertexArray(this.emptyVao);
    gl.deleteProgram(this.glyphProg.program);
    gl.deleteProgram(this.dustProg.program);
    gl.deleteProgram(this.blurProg.program);
    gl.deleteProgram(this.compProg.program);
  }
}
