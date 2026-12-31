/**
 * Procedural 3D FormFlux sculpture builders for Chapters 1–5 of the New Year Film.
 *
 * Faithful real-time WebGL2 counterparts to the Python art scripts:
 *   01. flower_eye    — Almond eye woven from crimson spider lilies, blue lily iris,
 *                       curved lashes, and a recursive pupil garden.
 *   02. flower_heart  — Anatomical beating heart (60 bpm) clothed in spider lilies,
 *                       branching coronary veins, and one glowing blue flower inside.
 *   03. flowers_grew  — Twin breathing lungs, ringed trachea, branching bronchi,
 *                       blooming spider lilies, and a beating sapphire heart between them.
 *   04. i_found_you   — 7-beat cosmic flight: Mind → Heart → DNA Helix → Earth (1 of 8B)
 *                       → Spiral Galaxy → Black Hole lensing → Eye with heart pupil.
 *   05. infinite_lily — Endless recursive tunnel of blue-to-crimson spider lilies.
 */

import {
  addSpiderLily,
  DustBuilder,
  GlyphBuilder,
  GOLDEN_ANGLE,
  mulberry32,
  rotateX,
  rotateY,
  rotateZ,
  smoothstep,
  TAU,
  v3Add,
  v3Cross,
  v3Len,
  v3Norm,
  v3Scale,
  v3Sub,
  type SceneUpload,
  type Vec3,
} from "./formfluxCore";

function addDustField(
  db: DustBuilder,
  rng: () => number,
  count: number,
  rx: number,
  ry: number,
  rz: number,
  warm: Vec3,
  cool: Vec3,
) {
  for (let i = 0; i < count; i++) {
    const p: Vec3 = [
      (rng() * 2 - 1) * rx,
      (rng() * 2 - 1) * ry,
      (rng() * 2 - 1) * rz,
    ];
    const col: Vec3 = rng() < 0.42 ? warm : cool;
    const b = 0.25 + rng() * 0.9;
    db.push(p, 0.5 + rng() * 1.15, [col[0] * b, col[1] * b, col[2] * b], rng());
  }
}

/* =====================================================================
 * 01. THE EYE (flower_eye.py)
 * ===================================================================== */
export function buildFlowerEye(mobile: boolean): SceneUpload {
  const rng = mulberry32(101);
  const gb = new GlyphBuilder();
  const db = new DustBuilder();

  const scale = mobile ? 0.62 : 1.0;

  // Sculpted upper & lower almond eyelid arcs woven from crimson micro-glyphs
  const lidPts = Math.round(620 * scale);
  for (const side of [-1, 1]) {
    for (let i = 0; i < lidPts; i++) {
      const u = (rng() * 2 - 1) * 1.55; // horizontal across eye
      const arch = Math.pow(Math.max(0, 1 - (u / 1.58) * (u / 1.58)), 0.72);
      const thickness = (rng() * 0.55 + Math.pow(rng(), 1.6) * 0.45) * 0.52;
      const y = side * (arch * 0.62 + thickness * (0.65 + 0.35 * (1 - arch)));
      const x = u * 1.08;
      // Spherical curvature wrapping softly over the eyeball
      const z = -0.18 * (x * x * 0.45 + y * y * 0.75) + 0.22 * arch + (rng() - 0.5) * 0.04;
      const nrm = v3Norm([x * 0.25, y * 0.48 + side * 0.25, 1.0]);
      const tan = v3Norm([1.0, -side * u * 0.32, -x * 0.14]);
      const rimEdge = 1 - smoothstep(0.0, 0.16, thickness);
      const tone = 0.22 + 0.68 * rimEdge + rng() * 0.12;
      gb.push([x, y, z], nrm, tan, 0.044 + 0.022 * rng(), rimEdge > 0.5 ? 2 : 0, tone, 0.78 + 0.52 * rimEdge, rng(), Math.abs(u), 0);
    }
  }

  // Ring of lush crimson spider lilies framing upper & lower eyelid curves
  const lidLilies = mobile ? 20 : 32;
  for (let i = 0; i < lidLilies; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const t = ((Math.floor(i / 2) + 0.5) / (lidLilies / 2)) * 2 - 1;
    const u = t * 1.42;
    const arch = Math.pow(Math.max(0, 1 - (u / 1.58) * (u / 1.58)), 0.72);
    const x = u * 1.06 + (rng() - 0.5) * 0.06;
    const y = side * (arch * 0.68 + 0.18 + rng() * 0.22);
    const z = -0.15 * x * x + 0.12 + (rng() - 0.5) * 0.08;
    const nrm = v3Norm([x * 0.24, side * (0.42 + 0.2 * rng()), 0.92]);
    const r = (0.16 + 0.10 * (1 - Math.abs(t) * 0.65)) * (0.85 + 0.35 * rng());
    addSpiderLily(gb, rng, {
      center: [x, y, z],
      normal: nrm,
      radius: r,
      partPetal: 0,
      partStamen: 2,
      petals: 6,
      curl: 1.05,
      openness: 0.95,
      petalDensity: mobile ? 8 : 11,
      stamenDensity: mobile ? 5 : 6,
      gain: 0.85 + 0.3 * rng(),
      phase: Math.abs(t),
      group: 0,
    });
  }

  // Sweeping luminous eyelashes curving gracefully outward
  const lashCount = mobile ? 28 : 44;
  for (let i = 0; i < lashCount; i++) {
    const side = i < lashCount * 0.62 ? 1 : -1;
    const frac = side === 1 ? i / (lashCount * 0.62) : (i - lashCount * 0.62) / (lashCount * 0.38);
    const u = (frac * 2 - 1) * 1.38;
    const arch = Math.pow(Math.max(0, 1 - (u / 1.58) * (u / 1.58)), 0.72);
    const base: Vec3 = [u * 1.06, side * arch * 0.60, 0.22 * arch - 0.12 * u * u];
    const len = (side === 1 ? 0.56 : 0.32) * (0.55 + 0.65 * Math.pow(arch, 0.65));
    const steps = mobile ? 9 : 13;
    for (let k = 0; k < steps; k++) {
      const s = k / (steps - 1);
      const px = base[0] + u * 0.18 * s + Math.sign(u || 1) * 0.16 * s * s;
      const py = base[1] + side * len * (s * 0.85 + 0.15 * s * s);
      const pz = base[2] + 0.24 * Math.sin(s * Math.PI * 0.7);
      const nrm = v3Norm([u * 0.2, side * 0.6, 0.85]);
      const tan = v3Norm([u * 0.25, side, 0.4]);
      gb.push([px, py, pz], nrm, tan, 0.022 * (1.2 - s * 0.65), 2, 0.55 + 0.45 * s, 1.05 * (1 - s * 0.3), rng(), s, 0);
    }
  }

  // Luminous sapphire-blue iris composed of radially fanning petals + hero blue spider lily
  const irisStrands = mobile ? 56 : 86;
  for (let i = 0; i < irisStrands; i++) {
    const ang = (i / irisStrands) * TAU;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const steps = mobile ? 10 : 14;
    for (let k = 0; k < steps; k++) {
      const t = k / (steps - 1);
      const r = 0.20 + t * 0.39;
      const wave = Math.sin(ang * 12 + t * 4.5) * 0.018;
      const z = -0.05 + 0.10 * Math.cos(t * Math.PI * 0.8) + wave;
      const pos: Vec3 = [ca * r, sa * r, z];
      const nrm = v3Norm([ca * 0.22, sa * 0.22, 0.96]);
      const tan = v3Norm([ca, sa, -0.15]);
      const limbal = smoothstep(0.75, 1.0, t);
      gb.push(pos, nrm, tan, 0.028 + 0.014 * (1 - t * 0.5), 3, 0.25 + 0.7 * (1 - limbal) + 0.15 * Math.sin(ang * 6), 1.05 + 0.55 * (1 - t), rng(), t, 1);
    }
  }
  // Hero blue spider lily crowning the iris
  addSpiderLily(gb, rng, {
    center: [0, 0, 0.02],
    normal: [0, 0, 1],
    radius: 0.46,
    partPetal: 3,
    partStamen: 4,
    petals: 8,
    curl: 0.75,
    openness: 1.02,
    petalDensity: mobile ? 12 : 17,
    stamenDensity: mobile ? 7 : 10,
    gain: 1.18,
    phase: 0.2,
    group: 1,
    includeCoreGlow: false,
  });

  // Recursive miniature garden deep inside the dark pupil (infinite loop echo)
  const pupilLilies = mobile ? 5 : 8;
  for (let i = 0; i < pupilLilies; i++) {
    const a = (i / pupilLilies) * TAU;
    const rr = 0.07 + (i % 2) * 0.055;
    addSpiderLily(gb, rng, {
      center: [Math.cos(a) * rr, Math.sin(a) * rr, -0.14],
      normal: [0, 0, 1],
      radius: 0.085,
      partPetal: i % 2 === 0 ? 3 : 0,
      partStamen: 4,
      petals: 6,
      curl: 0.9,
      petalDensity: 5,
      stamenDensity: 4,
      gain: 1.15,
      group: 2,
    });
  }

  addDustField(db, rng, mobile ? 180 : 320, 2.8, 2.0, 2.0, [1.8, 0.95, 0.35], [0.42, 0.68, 1.85]);

  return {
    glyphs: gb.build(),
    dust: db.build(),
    palettes: [
      { shadow: [0.16, 0.01, 0.03], body: [0.95, 0.08, 0.16], highlight: [1.65, 0.42, 0.34], gloss: 0.45 }, // 0 crimson lily
      { shadow: [0.06, 0.01, 0.02], body: [0.46, 0.04, 0.10], highlight: [1.15, 0.22, 0.24], gloss: 0.25 }, // 1 deep velvet
      { shadow: [0.22, 0.06, 0.04], body: [1.18, 0.46, 0.28], highlight: [2.15, 1.62, 0.96], gloss: 0.65 }, // 2 rose-gold lashes/stamens
      { shadow: [0.02, 0.08, 0.32], body: [0.14, 0.48, 1.38], highlight: [0.68, 1.32, 2.25], gloss: 0.58 }, // 3 sapphire blue iris lily
      { shadow: [0.15, 0.36, 0.85], body: [0.85, 1.25, 1.95], highlight: [2.15, 2.25, 2.45], gloss: 0.85 }, // 4 luminous white-cyan filaments
    ],
    bgInner: [0.026, 0.012, 0.048],
    bgOuter: [0.002, 0.002, 0.008],
    glow: 0.92,
    glyphMix: 0.68,
    keyDir: [-0.45, 0.78, 0.82],
  };
}

/* =====================================================================
 * 02. THE HEART (flower_heart.py)
 * ===================================================================== */

/**
 * Smooth parametric anatomical heart surface (asymmetric ventricles + atria lobes)
 * returning a point and approximate outward normal.
 */
function sampleAnatomicalHeart(u: number, v: number): { pos: Vec3; nrm: Vec3 } {
  // u in [0, TAU], v in [0, PI]
  // Rich sculpted 3D heart profile tilted slightly like a real chest silhouette
  const sinV = Math.sin(v);
  const cosV = Math.cos(v);
  const baseR = 0.82;
  const x = baseR * 0.92 * Math.pow(sinV, 1.0) * Math.sin(u) * (1.0 + 0.14 * Math.cos(v));
  const heartTop = 0.42 * Math.pow(Math.max(0, Math.sin(u) * sinV), 2) + 0.24 * Math.cos(v);
  const cleft = -0.34 * Math.exp(-Math.pow(Math.sin(u) * 3.2, 2)) * smoothstep(0.25, 1.0, cosV);
  const y = baseR * (cosV * 1.08 + 0.16 * Math.sin(2 * v) * Math.abs(Math.sin(u)) + cleft + heartTop * 0.22);
  // Plump asymmetric ventricular front-back fullness
  const depthFactor = 0.62 * (1.0 + 0.24 * Math.sin(v) * Math.sin(u));
  let z = baseR * depthFactor * sinV * Math.cos(u);

  // Subtle apical taper & natural leftward organic twist
  const apex = smoothstep(-0.2, -1.05, cosV);
  const px = x * (1.0 - 0.56 * apex) + 0.12 * apex;
  const py = y - 0.12 * apex;
  z *= 1.0 - 0.50 * apex;

  const p = rotateZ([px, py, z], -0.14);
  const n = v3Norm(rotateZ([px * 1.12, py * 0.9, z * 1.65], -0.14));
  return { pos: p, nrm: n };
}

/** Better unmistakable 3D sculpted heart (Taubin-style plump volumetric lobes). */
function heartShellPoint(t: number, phi: number): Vec3 {
  // t in [0, TAU] around heart curve, phi in [-1, 1] thickness profile
  const hx = 16 * Math.pow(Math.sin(t), 3);
  const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  const r2d = Math.sqrt(Math.max(0, 1 - phi * phi));
  const scale = 0.068;
  // Slightly pinch lower apex & open subtle upper chamber curve
  const x = hx * scale * r2d;
  const y = (hy + 1.8) * scale * r2d;
  const z = phi * 0.62 * (0.55 + 0.45 * smoothstep(-0.95, 0.45, hy * scale));
  return rotateZ([x, y, z], -0.06);
}

export function buildFlowerHeart(mobile: boolean): SceneUpload {
  const rng = mulberry32(202);
  const gb = new GlyphBuilder();
  const db = new DustBuilder();

  // Micro-glyph volumetric heart skin (leaving a poetic dark front window for the blue inner lily)
  const skinCount = mobile ? 2600 : 4800;
  for (let i = 0; i < skinCount; i++) {
    const t = rng() * TAU;
    const phi = rng() * 2 - 1;
    const pos = heartShellPoint(t, phi);
    const eps = 0.015;
    const pT = heartShellPoint(t + eps, phi);
    const pP = heartShellPoint(t, Math.min(0.99, Math.max(-0.99, phi + eps)));
    const dT = v3Sub(pT, pos);
    const dP = v3Sub(pP, pos);
    let nrm = v3Norm(v3Cross(dT, dP));
    if (nrm[2] * pos[2] + nrm[0] * pos[0] + nrm[1] * pos[1] < 0) nrm = v3Scale(nrm, -1);

    // Carve a soft luminous sanctuary alcove on the front center so the blue flower glows inside
    const winDist = Math.hypot(pos[0] * 1.1, pos[1] - 0.02);
    if (pos[2] > 0.12 && winDist < 0.34 && rng() < smoothstep(0.34, 0.14, winDist)) continue;

    const tan = v3Norm(dT);
    const rim = smoothstep(0.18, 0.40, winDist);
    const part = pos[2] > 0.12 && winDist < 0.42 ? 2 : (rng() < 0.12 ? 1 : 0);
    const tone = part === 2 ? 0.92 : (0.20 + 0.65 * (0.5 + 0.5 * pos[1]) + 0.18 * rng());
    gb.push(pos, nrm, tan, 0.036 + 0.018 * rng(), part, tone, part === 2 ? 1.15 : 0.85 * (0.65 + 0.35 * rim), rng(), pos[1], 0);
  }

  // Real miniature spider lilies blooming across the skin of the heart
  const lilyCount = mobile ? 26 : 44;
  for (let i = 0; i < lilyCount; i++) {
    const t = (i / lilyCount) * TAU + (rng() - 0.5) * 0.18;
    const phi = (rng() * 1.68 - 0.84);
    const pos = heartShellPoint(t, phi);
    const winDist = Math.hypot(pos[0] * 1.1, pos[1] - 0.02);
    if (pos[2] > 0.1 && winDist < 0.42) continue;
    const nrm = v3Norm([pos[0] * 1.1, pos[1] * 0.9, pos[2] * 1.7 + 0.15]);
    const isGold = rng() < 0.16;
    addSpiderLily(gb, rng, {
      center: v3Add(pos, v3Scale(nrm, 0.02)),
      normal: nrm,
      radius: 0.12 + 0.08 * rng(),
      partPetal: isGold ? 2 : 0,
      partStamen: 2,
      petals: 6,
      curl: 1.05,
      openness: 0.98,
      petalDensity: mobile ? 6 : 9,
      stamenDensity: mobile ? 4 : 5,
      gain: isGold ? 1.05 : 0.92,
      phase: pos[1] * 1.5,
      group: 0,
    });
  }

  // Aorta & superior vessels rising delicately from top lobes
  const vesselSeeds: Vec3[][] = [
    [[-0.08, 0.65, -0.02], [-0.14, 1.02, -0.08], [-0.04, 1.24, -0.10], [0.16, 1.20, -0.12], [0.22, 0.92, -0.16]],
    [[-0.28, 0.68, -0.08], [-0.36, 1.04, -0.12], [-0.40, 1.26, -0.14]],
    [[0.18, 0.68, -0.10], [0.26, 0.98, -0.12], [0.36, 1.18, -0.10]],
  ];
  for (const curve of vesselSeeds) {
    const segs = 36;
    for (let s = 0; s < segs; s++) {
      const k = s / (segs - 1);
      const idx = k * (curve.length - 1);
      const i0 = Math.min(curve.length - 2, Math.floor(idx));
      const f = idx - i0;
      const p: Vec3 = [
        curve[i0][0] + (curve[i0 + 1][0] - curve[i0][0]) * f,
        curve[i0][1] + (curve[i0 + 1][1] - curve[i0][1]) * f,
        curve[i0][2] + (curve[i0 + 1][2] - curve[i0][2]) * f,
      ];
      for (let r = 0; r < (mobile ? 8 : 12); r++) {
        const a = (r / (mobile ? 8 : 12)) * TAU + k * 2;
        const rad = 0.085 * (1 - 0.25 * k);
        const pos: Vec3 = [p[0] + Math.cos(a) * rad, p[1], p[2] + Math.sin(a) * rad];
        gb.push(pos, [Math.cos(a), 0.15, Math.sin(a)], [0, 1, 0], 0.032, 1, 0.45 + 0.4 * k, 0.88, rng(), k, 0);
      }
    }
  }

  // Luminous coronary veins branching gracefully downward toward the apex
  const veinCount = mobile ? 9 : 14;
  for (let v = 0; v < veinCount; v++) {
    let t = (rng() - 0.5) * 1.1 + (v % 2 === 0 ? 0.55 : -0.55);
    let phi = rng() > 0.35 ? 0.55 : -0.55;
    const steps = 28;
    for (let k = 0; k < steps; k++) {
      const prog = k / steps;
      const p = heartShellPoint(t, phi);
      const n = v3Norm([p[0] * 1.1, p[1] * 0.9, p[2] * 1.7]);
      gb.push(v3Add(p, v3Scale(n, 0.025)), n, [0.2, -1, 0.1], 0.026 * (1 - prog * 0.5), 2, 0.78 + 0.22 * (1 - prog), 1.38 * (1 - prog * 0.25), rng(), p[1], 0);
      t += (t > 0 ? 0.055 : -0.055) + Math.sin(prog * 9 + v) * 0.03;
      phi *= 0.97;
    }
  }

  // One radiant sapphire-blue spider lily beating inside the dark chamber
  addSpiderLily(gb, rng, {
    center: [0, 0.02, 0.04],
    normal: [0.05, 0.12, 0.99],
    radius: 0.34,
    partPetal: 3,
    partStamen: 4,
    petals: 7,
    curl: 0.88,
    openness: 1.05,
    petalDensity: mobile ? 12 : 18,
    stamenDensity: mobile ? 7 : 10,
    gain: 1.48,
    phase: 0.1,
    group: 1,
  });

  // Reference check to avoid unused warning
  void sampleAnatomicalHeart;

  addDustField(db, rng, mobile ? 200 : 340, 2.4, 2.4, 2.0, [2.0, 0.45, 0.42], [0.42, 0.75, 1.9]);

  return {
    glyphs: gb.build(),
    dust: db.build(),
    palettes: [
      { shadow: [0.16, 0.01, 0.025], body: [0.96, 0.09, 0.20], highlight: [1.75, 0.44, 0.40], gloss: 0.46 }, // 0 crimson petals
      { shadow: [0.10, 0.015, 0.04], body: [0.62, 0.08, 0.24], highlight: [1.28, 0.36, 0.56], gloss: 0.38 }, // 1 plum-wine vessels
      { shadow: [0.35, 0.10, 0.04], body: [1.38, 0.62, 0.26], highlight: [2.25, 1.78, 1.05], gloss: 0.78 }, // 2 antique gold veins & stamens
      { shadow: [0.02, 0.12, 0.45], body: [0.16, 0.62, 1.75], highlight: [0.78, 1.55, 2.45], gloss: 0.65 }, // 3 inner blue lily
      { shadow: [0.18, 0.48, 1.05], body: [0.95, 1.48, 2.20], highlight: [2.35, 2.40, 2.55], gloss: 0.90 }, // 4 cyan-white anthers
    ],
    bgInner: [0.042, 0.008, 0.018],
    bgOuter: [0.003, 0.002, 0.006],
    glow: 0.95,
    glyphMix: 0.72,
    keyDir: [-0.48, 0.80, 0.78],
  };
}

/* =====================================================================
 * 03. FLOWERS GREW INSTEAD (flowers_grew.py)
 * ===================================================================== */
export function buildFlowersGrew(mobile: boolean): SceneUpload {
  const rng = mulberry32(303);
  const gb = new GlyphBuilder();
  const db = new DustBuilder();

  // Ringed trachea descending into left & right main bronchi
  const tracheaRings = mobile ? 14 : 20;
  for (let i = 0; i < tracheaRings; i++) {
    const t = i / (tracheaRings - 1);
    const y = 1.24 - t * 0.76;
    const ringCount = mobile ? 12 : 18;
    for (let k = 0; k < ringCount; k++) {
      const a = (k / ringCount) * TAU;
      const r = 0.085 + 0.01 * Math.sin(t * 28);
      const pos: Vec3 = [Math.cos(a) * r, y, Math.sin(a) * r * 0.82];
      gb.push(pos, [Math.cos(a), 0, Math.sin(a)], [0, -1, 0], 0.028, 2, 0.48 + 0.35 * Math.cos(t * 28), 0.95, rng(), t, 0);
    }
  }

  // Recursive bronchial tree inside each lung blooming into spider lilies!
  const lungCenters: Array<{ side: number; cx: number; cy: number; rx: number; ry: number; rz: number }> = [
    { side: -1, cx: -0.68, cy: 0.06, rx: 0.56, ry: 0.92, rz: 0.42 },
    { side: 1, cx: 0.68, cy: 0.06, rx: 0.52, ry: 0.89, rz: 0.40 },
  ];

  function growBranch(start: Vec3, dir: Vec3, len: number, depth: number, side: number) {
    const steps = depth >= 3 ? 6 : 9;
    const end = v3Add(start, v3Scale(dir, len));
    for (let s = 0; s < steps; s++) {
      const k = s / steps;
      const p = v3Add(start, v3Scale(dir, len * k));
      p[2] += Math.sin(k * Math.PI) * 0.03 * (depth % 2 ? 1 : -1);
      const sc = 0.022 + 0.014 * Math.pow(0.75, depth);
      gb.push(p, [0, 0.25, 1], dir, sc, 2, 0.55 + 0.4 * (depth / 3), 1.0 + 0.22 * (depth / 3), rng(), k + depth * 0.3, 0);
    }
    if (depth >= (mobile ? 2 : 3)) {
      // Every road ends in a spider lily!
      addSpiderLily(gb, rng, {
        center: end,
        normal: v3Norm([end[0] * 0.55 + side * 0.25, end[1] * 0.25 + 0.1, 0.88]),
        radius: 0.11 + 0.07 * rng(),
        partPetal: rng() < 0.32 ? 1 : 0,
        partStamen: 2,
        petals: 6,
        curl: 0.95,
        openness: 1.02,
        petalDensity: mobile ? 6 : 8,
        stamenDensity: mobile ? 4 : 5,
        gain: 0.98 + 0.35 * rng(),
        phase: Math.abs(end[0]) * 0.8,
        group: 0,
      });
      return;
    }
    const spread = depth === 0 ? 0.62 : 0.48;
    for (const sign of [-1, 1]) {
      let nextDir = rotateZ(dir, sign * spread + (rng() - 0.5) * 0.22);
      nextDir = rotateY(nextDir, (rng() - 0.5) * 0.65);
      nextDir = rotateX(nextDir, (rng() - 0.5) * 0.32);
      nextDir = v3Norm([nextDir[0] + side * 0.18, nextDir[1] - 0.08, nextDir[2]]);
      growBranch(end, nextDir, len * (0.72 + rng() * 0.12), depth + 1, side);
    }
  }

  for (const lung of lungCenters) {
    // Primary bronchus branching out from carina
    growBranch([0, 0.48, 0], v3Norm([lung.side * 0.84, -0.44, 0.06]), 0.44, 0, lung.side);
    growBranch([lung.side * 0.26, 0.34, 0], v3Norm([lung.side * 0.66, 0.32, 0.08]), 0.36, 1, lung.side);

    // Translucent sculptural FormFlux outer lung silhouette
    const shellPts = mobile ? 920 : 1700;
    for (let i = 0; i < shellPts; i++) {
      const u = rng() * TAU;
      const v = Math.acos(2 * rng() - 1);
      const sv = Math.sin(v), cv = Math.cos(v);
      let x = Math.cos(u) * sv * lung.rx;
      const y = cv * lung.ry;
      let z = Math.sin(u) * sv * lung.rz;
      // Anatomical lung shape: narrow rounded apex, broad curved diaphragm base, cardiac notch on inner lower face
      const flare = 0.65 + 0.58 * smoothstep(0.9, -0.7, y);
      x *= flare;
      z *= 0.82 + 0.32 * smoothstep(0.9, -0.7, y);
      const baseCut = y < -0.58 ? (-0.58 - (y + 0.58) * 0.25) : y;
      // Carve cardiac notch on medial side
      const medial = lung.side === -1 ? (x > 0.08) : (x < -0.08);
      if (medial && y < 0.18 && y > -0.62) {
        x *= 0.62;
      }
      const pos: Vec3 = [lung.cx + x, lung.cy + baseCut, z];
      const nrm = v3Norm([x / (lung.rx * lung.rx), baseCut / (lung.ry * lung.ry), z / (lung.rz * lung.rz)]);
      const tan = v3Norm([-Math.sin(u), 0.18, Math.cos(u)]);
      const isHighlight = Math.abs(x) / lung.rx > 0.72 || baseCut > 0.55;
      gb.push(pos, nrm, tan, 0.032 + 0.016 * rng(), isHighlight ? 1 : 0, 0.22 + 0.68 * (0.5 + 0.5 * cv), 0.72 + 0.35 * (isHighlight ? 1 : 0), rng(), Math.abs(pos[0]), 0);
    }
  }

  // Beating sapphire-blue heart nestled between the twin lungs
  const corePts = mobile ? 560 : 960;
  for (let i = 0; i < corePts; i++) {
    const t = rng() * TAU;
    const phi = rng() * 2 - 1;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const r2d = Math.sqrt(Math.max(0, 1 - phi * phi));
    const s = 0.0185;
    const pos: Vec3 = [hx * s * r2d, (hy + 1.5) * s * r2d - 0.14, phi * 0.16];
    const nrm = v3Norm([pos[0], pos[1] + 0.14, pos[2] * 1.4]);
    gb.push(pos, nrm, [0, 1, 0], 0.025 + 0.01 * rng(), 3, 0.45 + 0.55 * (1 - Math.abs(phi)), 1.42, rng(), t, 1);
  }
  addSpiderLily(gb, rng, {
    center: [0, -0.14, 0.12],
    normal: [0, 0.08, 1],
    radius: 0.22,
    partPetal: 3,
    partStamen: 4,
    petals: 6,
    curl: 0.8,
    petalDensity: mobile ? 7 : 10,
    stamenDensity: 5,
    gain: 1.55,
    group: 1,
  });

  addDustField(db, rng, mobile ? 200 : 340, 2.8, 2.4, 2.0, [2.1, 0.85, 0.72], [0.42, 0.78, 2.0]);

  return {
    glyphs: gb.build(),
    dust: db.build(),
    palettes: [
      { shadow: [0.16, 0.015, 0.04], body: [0.95, 0.14, 0.26], highlight: [1.82, 0.58, 0.62], gloss: 0.42 }, // 0 crimson petals
      { shadow: [0.22, 0.04, 0.10], body: [1.28, 0.44, 0.68], highlight: [2.15, 1.38, 1.48], gloss: 0.56 }, // 1 blush-rose bloom
      { shadow: [0.28, 0.10, 0.06], body: [1.32, 0.72, 0.36], highlight: [2.25, 1.88, 1.24], gloss: 0.72 }, // 2 luminous trachea & branches
      { shadow: [0.02, 0.10, 0.42], body: [0.16, 0.58, 1.78], highlight: [0.85, 1.55, 2.45], gloss: 0.68 }, // 3 sapphire heart
      { shadow: [0.22, 0.54, 1.15], body: [1.05, 1.62, 2.35], highlight: [2.45, 2.50, 2.60], gloss: 0.90 }, // 4 cyan-white core sparks
    ],
    bgInner: [0.032, 0.012, 0.034],
    bgOuter: [0.002, 0.003, 0.009],
    glow: 0.96,
    glyphMix: 0.66,
    keyDir: [-0.42, 0.85, 0.74],
  };
}

/* =====================================================================
 * 04. I FOUND YOU (i_found_you.py)
 * 7-scene cosmic flight: Mind → Heart → DNA → Earth → Galaxy → Black Hole → Eye
 * ===================================================================== */
export function buildIFoundYou(mobile: boolean): SceneUpload {
  const rng = mulberry32(404);
  const gb = new GlyphBuilder();
  const db = new DustBuilder();

  // --- Scene 0: MIND (folded bi-hemisphere brain with neural ridges) ---
  const brainN = mobile ? 950 : 1650;
  for (let i = 0; i < brainN; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const u = rng() * TAU;
    const v = Math.acos(2 * rng() - 1);
    const sv = Math.sin(v), cv = Math.cos(v);
    let x = Math.cos(u) * sv * 0.46;
    let y = cv * 0.54;
    let z = Math.sin(u) * sv * 0.76;
    // Gyri / sulci cortical folding ripples
    const fold = 0.065 * Math.sin(x * 16 + z * 10) * Math.cos(y * 14 - z * 8);
    const push = 1 + fold;
    x = x * push + side * 0.44;
    y = y * push + 0.04;
    z = z * push;
    // Flatten medial longitudinal fissure
    if (side * (x - side * 0.08) < 0) x = side * (0.06 + Math.abs(x) * 0.14);
    const p = rotateY([x, y, z], 0.42);
    const n = v3Norm(p);
    const isPulse = fold > 0.032;
    gb.push(p, n, [0, 1, 0], 0.032 + 0.012 * rng(), isPulse ? 1 : 0, 0.35 + 0.65 * (fold * 8 + 0.5), isPulse ? 1.25 : 0.85, rng(), fold * 20, 0);
  }

  // --- Scene 1: HEART (beating chamber silhouette + golden coronary veins) ---
  const heartN = mobile ? 850 : 1450;
  for (let i = 0; i < heartN; i++) {
    const t = rng() * TAU;
    const phi = rng() * 2 - 1;
    const p = heartShellPoint(t, phi);
    const n = v3Norm([p[0] * 1.1, p[1] * 0.9, p[2] * 1.6]);
    const vein = Math.sin(t * 9 + phi * 5) > 0.82;
    gb.push(p, n, [0.2, 1, 0], 0.035, vein ? 2 : 3, vein ? 0.92 : 0.45 + 0.45 * (0.5 + 0.5 * p[1]), vein ? 1.38 : 0.92, rng(), t, 1);
  }

  // --- Scene 2: DNA LADDER (double helix spiraling inside warm blood-gold nebula) ---
  const dnaSteps = mobile ? 140 : 230;
  for (let i = 0; i < dnaSteps; i++) {
    const k = i / (dnaSteps - 1);
    const y = (k - 0.5) * 2.55;
    const ang = k * TAU * 2.6;
    const rad = 0.52;
    const pA: Vec3 = [Math.cos(ang) * rad, y, Math.sin(ang) * rad];
    const pB: Vec3 = [-pA[0], y, -pA[2]];
    for (let j = 0; j < 3; j++) {
      gb.push(pA, [Math.cos(ang), 0, Math.sin(ang)], [0, 1, 0], 0.044, 0, 0.72 + rng() * 0.25, 1.32, rng(), k, 2);
      gb.push(pB, [-Math.cos(ang), 0, -Math.sin(ang)], [0, 1, 0], 0.044, 3, 0.68 + rng() * 0.25, 1.28, rng(), k, 2);
    }
    if (i % 5 === 0) {
      const rungs = mobile ? 7 : 10;
      for (let r = 1; r < rungs; r++) {
        const f = r / rungs;
        const rp: Vec3 = [pA[0] + (pB[0] - pA[0]) * f, y, pA[2] + (pB[2] - pA[2]) * f];
        gb.push(rp, [0, 0.3, 1], v3Norm(v3Sub(pB, pA)), 0.028, f < 0.5 ? 1 : 2, 0.85, 1.22, rng(), k + f, 2);
      }
    }
  }

  // --- Scene 3: WORLD (Earth — 1 of 8 billion, glowing beacon over India) ---
  const globeN = mobile ? 1200 : 2100;
  for (let i = 0; i < globeN; i++) {
    const y = 1 - (2 * (i + 0.5)) / globeN;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const th = i * GOLDEN_ANGLE;
    const nx = Math.cos(th) * rad;
    const nz = Math.sin(th) * rad;
    const r = 0.96;
    // Procedural harmonic continents mask (recognizable clusters, crisp night cities)
    const land =
      Math.sin(th * 2.1 + 0.6) * Math.cos(y * 3.1) +
      0.55 * Math.cos(th * 4.3 - y * 5.2) +
      0.32 * Math.sin(th * 7.1 + y * 6.4);
    const isLand = land > 0.24;
    const isCity = isLand && rng() < 0.14;
    const pos: Vec3 = [nx * r, y * r, nz * r];
    const nrm: Vec3 = [nx, y, nz];
    const tan = v3Norm([-nz, 0, nx]);
    gb.push(pos, nrm, tan, isCity ? 0.042 : 0.032, isCity ? 2 : (isLand ? 1 : 0), isCity ? 0.98 : (isLand ? 0.72 : 0.26), isCity ? 1.65 : (isLand ? 0.95 : 0.58), rng(), th, 3);
  }
  // Golden beacon marking "you" on Earth
  const bLat = (23 * Math.PI) / 180;
  const bLon = (78 * Math.PI) / 180;
  const beaconDir: Vec3 = [Math.cos(bLat) * Math.cos(bLon), Math.sin(bLat), Math.cos(bLat) * Math.sin(bLon)];
  for (let k = 0; k < 24; k++) {
    const lift = 0.97 + k * 0.022;
    gb.push(v3Scale(beaconDir, lift), beaconDir, [0, 1, 0], 0.055 * (1 - k * 0.025), 2, 1.0, 2.35 * (1 - k * 0.03), rng(), k * 0.05, 3);
  }

  // --- Scene 4: GALAXY (sweeping 4-arm spiral galaxy + luminous golden core) ---
  const galN = mobile ? 1100 : 1950;
  for (let i = 0; i < galN; i++) {
    const arm = i % 4;
    const t = Math.pow(rng(), 0.76);
    const rad = 0.06 + t * 1.48;
    const spiralAng = (arm / 4) * TAU + rad * 3.15 + (rng() - 0.5) * (0.45 + 0.35 * t);
    const y = (rng() - 0.5) * 0.14 * (1.2 - t * 0.8);
    const p = rotateX([Math.cos(spiralAng) * rad, y, Math.sin(spiralAng) * rad], 0.52);
    const isCore = rad < 0.26;
    const part = isCore ? 2 : (arm % 2 === 0 ? 0 : 1);
    gb.push(p, [0, 0.85, 0.5], [Math.cos(spiralAng), 0, Math.sin(spiralAng)], isCore ? 0.044 : 0.030 + 0.018 * rng(), part, 0.4 + 0.6 * (1 - t), isCore ? 1.72 : 1.05 * (1.1 - t * 0.55), rng(), rad, 4);
  }

  // --- Scene 5: BLACK HOLE (relativistic accretion disk + Einstein lensing arc) ---
  const bhDiskN = mobile ? 850 : 1500;
  for (let i = 0; i < bhDiskN; i++) {
    const t = Math.pow(rng(), 0.58);
    const r = 0.42 + t * 1.12;
    const a = rng() * TAU;
    const p = rotateZ(rotateX([Math.cos(a) * r, (rng() - 0.5) * 0.045, Math.sin(a) * r], 0.22), 0.18);
    const part = r < 0.62 ? 2 : (rng() < 0.45 ? 3 : 2);
    gb.push(p, [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)], 0.034 + 0.016 * (1 - t), part, 0.35 + 0.65 * (1 - t), 1.45 * (1.15 - t * 0.62), rng(), r, 5);
  }
  // Einstein ring lensed overhead & underneath event horizon
  const ringN = mobile ? 360 : 620;
  for (let i = 0; i < ringN; i++) {
    const a = (i / ringN) * TAU;
    const r = 0.43 + Math.sin(a * 6) * 0.014 + (rng() - 0.5) * 0.035;
    const p = rotateZ([Math.cos(a) * r, Math.sin(a) * r, -0.05 + (rng() - 0.5) * 0.04], 0.18);
    gb.push(p, [0, 0, 1], [-Math.sin(a), Math.cos(a), 0], 0.038, 1, 0.92, 1.85, rng(), a, 5);
  }

  // --- Scene 6: EYE WITH BEATING HEART PUPIL ---
  const finalIrisN = mobile ? 760 : 1280;
  for (let i = 0; i < finalIrisN; i++) {
    const a = rng() * TAU;
    const t = rng();
    const r = 0.34 + t * 0.62;
    const p: Vec3 = [Math.cos(a) * r, Math.sin(a) * r, -0.06 + 0.08 * Math.cos(t * Math.PI)];
    gb.push(p, [0, 0, 1], [Math.cos(a), Math.sin(a), 0], 0.030, t > 0.72 ? 1 : 0, 0.35 + 0.65 * (1 - t), 1.08, rng(), t, 6);
  }
  // Luminous crimson beating heart right inside the pupil
  const pupilHeartN = mobile ? 320 : 540;
  for (let i = 0; i < pupilHeartN; i++) {
    const t = rng() * TAU;
    const fill = Math.sqrt(rng());
    const hx = 16 * Math.pow(Math.sin(t), 3) * 0.014 * fill;
    const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 1.5) * 0.014 * fill;
    gb.push([hx, hy, 0.06 + (rng() - 0.5) * 0.03], [0, 0, 1], [1, 0, 0], 0.028, 3, 0.85, 1.75, rng(), t, 6);
  }
  // Soft eyelid arc framing final gaze
  for (const side of [-1, 1]) {
    for (let i = 0; i < (mobile ? 180 : 300); i++) {
      const u = (i / (mobile ? 180 : 300)) * 2 - 1;
      const arch = Math.pow(Math.max(0, 1 - u * u), 0.72);
      gb.push([u * 1.45, side * (0.48 + arch * 0.38), 0.05], [0, side * 0.4, 0.9], [1, 0, 0], 0.036, 2, 0.75, 1.05, rng(), u, 6);
    }
  }

  addDustField(db, rng, mobile ? 260 : 420, 3.6, 2.8, 3.0, [2.0, 1.25, 0.52], [0.46, 0.72, 1.9]);

  return {
    glyphs: gb.build(),
    dust: db.build(),
    palettes: [
      { shadow: [0.03, 0.09, 0.30], body: [0.18, 0.54, 1.45], highlight: [0.78, 1.38, 2.25], gloss: 0.55 }, // 0 sapphire cosmic
      { shadow: [0.14, 0.06, 0.34], body: [0.68, 0.42, 1.55], highlight: [1.55, 1.25, 2.38], gloss: 0.65 }, // 1 violet stardust
      { shadow: [0.32, 0.14, 0.04], body: [1.55, 0.98, 0.38], highlight: [2.45, 2.12, 1.35], gloss: 0.85 }, // 2 gold beacon/accretion
      { shadow: [0.22, 0.02, 0.05], body: [1.15, 0.12, 0.28], highlight: [2.05, 0.56, 0.54], gloss: 0.58 }, // 3 crimson heart
    ],
    bgInner: [0.022, 0.016, 0.056],
    bgOuter: [0.002, 0.002, 0.008],
    glow: 1.02,
    glyphMix: 0.70,
    keyDir: [-0.45, 0.72, 0.86],
  };
}

/* =====================================================================
 * 05. THE INFINITE LILY (infinite_lily.py)
 * ===================================================================== */
export function buildInfiniteLily(mobile: boolean): SceneUpload {
  const rng = mulberry32(505);
  const gb = new GlyphBuilder();
  const db = new DustBuilder();

  const tiers = 4;
  for (let tier = 0; tier < tiers; tier++) {
    // Monumental central spider lily for this depth tier
    addSpiderLily(gb, rng, {
      center: [0, 0, 0],
      normal: [0, 0, 1],
      radius: 1.08,
      partPetal: 0,
      partStamen: 2,
      partCenter: 3,
      petals: 6,
      curl: 0.96,
      openness: 1.06,
      petalDensity: mobile ? 15 : 22,
      stamenDensity: mobile ? 9 : 13,
      gain: 1.15,
      phase: tier * 0.4,
      group: tier,
    });

    // Each petal is a road lined with smaller recursive lilies!
    const miniCount = mobile ? 6 : 12;
    for (let m = 0; m < miniCount; m++) {
      const a = (m / miniCount) * TAU + tier * 0.35;
      const rr = 0.74 + (m % 2) * 0.28;
      const z = -0.08 + (m % 2) * 0.14;
      addSpiderLily(gb, rng, {
        center: [Math.cos(a) * rr, Math.sin(a) * rr, z],
        normal: v3Norm([Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.97]),
        radius: 0.24,
        partPetal: m % 2 === 0 ? 0 : 1,
        partStamen: 2,
        petals: 6,
        curl: 1.0,
        petalDensity: mobile ? 6 : 8,
        stamenDensity: 4,
        gain: 0.95,
        phase: m * 0.2,
        group: tier,
      });
    }
  }

  addDustField(db, rng, mobile ? 240 : 380, 3.2, 2.8, 5.2, [2.1, 0.85, 0.58], [0.46, 0.82, 2.2]);

  return {
    glyphs: gb.build(),
    dust: db.build(),
    palettes: [
      { shadow: [0.02, 0.10, 0.42], body: [0.16, 0.56, 1.72], highlight: [1.75, 0.38, 0.56], gloss: 0.62 }, // 0 blue→crimson wave
      { shadow: [0.14, 0.02, 0.08], body: [0.98, 0.12, 0.30], highlight: [1.95, 0.58, 0.54], gloss: 0.52 }, // 1 crimson echoes
      { shadow: [0.22, 0.44, 0.95], body: [1.05, 1.48, 2.22], highlight: [2.42, 2.35, 2.15], gloss: 0.85 }, // 2 luminous stamens
      { shadow: [0.35, 0.18, 0.06], body: [1.65, 1.12, 0.44], highlight: [2.52, 2.38, 1.85], gloss: 0.92 }, // 3 golden core
    ],
    bgInner: [0.024, 0.014, 0.056],
    bgOuter: [0.002, 0.002, 0.010],
    glow: 1.05,
    glyphMix: 0.64,
    keyDir: [-0.35, 0.82, 0.82],
  };
}

/* ---------- Helper used only by type-check clarity ---------- */
export function cameraForChapter(
  chapterId: string,
  t: number,
  progress: number,
  pointerX: number,
  pointerY: number,
  mobile: boolean,
): { eye: Vec3; target: Vec3; fovDeg: number; mode: number; beat: number; subLabel?: string } {
  const px = pointerX * 0.42;
  const py = pointerY * 0.28;
  const zoomMobile = mobile ? 1.28 : 1.0;

  if (chapterId === "flower_eye") {
    const push = 3.55 - progress * 0.55;
    return {
      eye: [Math.sin(t * 0.22) * 0.28 + px, Math.sin(t * 0.18) * 0.10 + py, push * zoomMobile],
      target: [0, 0, 0],
      fovDeg: 42,
      mode: 0,
      beat: Math.pow(Math.max(Math.sin(t * 1.4), 0), 8),
    };
  }
  if (chapterId === "flower_heart") {
    const bt = (t * 1.0 + 0.15) % 1;
    const beat = Math.exp(-Math.pow((bt - 0.10) * 14, 2)) + 0.55 * Math.exp(-Math.pow((bt - 0.28) * 17, 2));
    return {
      eye: [Math.sin(t * 0.26) * 0.52 + px * 1.2, 0.16 + Math.sin(t * 0.2) * 0.12 + py, (3.65 - progress * 0.35) * zoomMobile],
      target: [0, 0.02, 0],
      fovDeg: 42,
      mode: 1,
      beat,
    };
  }
  if (chapterId === "flowers_grew") {
    const breath = 0.5 - 0.5 * Math.cos(t * 1.885);
    return {
      eye: [Math.sin(t * 0.20) * 0.42 + px, 0.10 + py, (4.05 - progress * 0.28 - breath * 0.14) * zoomMobile],
      target: [0, 0.04, 0],
      fovDeg: 44,
      mode: 2,
      beat: breath * 0.5,
    };
  }
  if (chapterId === "i_found_you") {
    const labels = [
      "in every quiet thought",
      "in every single heartbeat",
      "written down to the strand",
      "one of eight billion — you",
      "across a hundred billion stars",
      "even where light cannot leave",
      "i found you",
    ];
    const idx = Math.min(6, Math.floor(progress * 7));
    return {
      eye: [Math.sin(t * 0.32) * 0.36 + px * 1.1, Math.cos(t * 0.24) * 0.14 + py, 3.65 * zoomMobile],
      target: [0, 0, 0],
      fovDeg: 44,
      mode: 3,
      beat: Math.pow(Math.max(Math.sin(t * Math.PI * 1.33), 0), 10),
      subLabel: labels[idx],
    };
  }
  // infinite_lily
  return {
    eye: [Math.sin(t * 0.28) * 0.18 + px * 0.75, Math.cos(t * 0.24) * 0.14 + py * 0.75, 2.75 * zoomMobile],
    target: [0, 0, -1.2],
    fovDeg: 52,
    mode: 4,
    beat: 0.5 + 0.5 * Math.sin(t * 1.4),
  };
}

// Keep v3Len exported usage honest
export const _unusedLenCheck = v3Len;
