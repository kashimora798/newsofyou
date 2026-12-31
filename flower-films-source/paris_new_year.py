#!/usr/bin/env python3
"""
paris, one minute before midnight
=================================
the eiffel tower, the seine, and fireworks where every spark is a letter.
no photos, no video: only points of light, drawn while you watch.

    python paris_new_year.py         opens a window and there it is

    F or a double click: full screen          Esc: back

It needs Python 3.8 or newer and a browser, nothing else. Nothing gets installed.

How it works: the scene is JavaScript and WebGL, which talk to the graphics card.
Python puts it in a page together with the words in the sky and opens it.

Free to run, to learn from and to change (CC BY-NC 4.0): say where it comes from,
and please do not sell it.
"""
import array, base64, json, os, shutil, subprocess, sys, webbrowser, zlib
from pathlib import Path

HOME = Path.home() / ".python-flowers" / "paris"                      # the page is kept here


def page():
    """the scene, the words in the sky and the letters, in one page"""
    a = array.array("h", zlib.decompress(base64.b85decode("".join(WORDS.split()))))
    if sys.byteorder == "big":
        a.byteswap()
    words = json.dumps([v / 10000 for v in a], separators=(",", ":"))
    HOME.mkdir(parents=True, exist_ok=True)
    out = HOME / "paris.html"
    out.write_text(SHELL.replace("/*LETTERS*/", "".join(LETTERS.split())).replace("/*WORDS*/", words)
                   .replace("/*SCENE*/", SCENE), encoding="utf-8")
    return out.as_uri()


def window(url):
    """a window of its own if there is Chrome or Edge, otherwise a tab in your browser"""
    folders = [os.environ.get(k, "") for k in ("ProgramFiles", "ProgramFiles(x86)", "LocalAppData")]
    spots = [f + p for f in folders if f for p in (r"\Google\Chrome\Application\chrome.exe", r"\Microsoft\Edge\Application\msedge.exe")]
    spots.append("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
    spots += [shutil.which(n) or "" for n in ("google-chrome", "chromium", "chromium-browser", "microsoft-edge")]
    for spot in spots:
        if spot and Path(spot).exists():
            return subprocess.Popen([spot, "--app=" + url, "--window-size=760,960"], stdout=-3, stderr=-3)
    webbrowser.open(url)


# ======================================================================================
#  the scene. this is what you watch, drawn by your graphics card
# ======================================================================================
SCENE = r'''// ------------------------------------------------------------
//  paris, one minute before midnight
//  a tower, a river, and a sky made of words
// ------------------------------------------------------------
const cv = document.getElementById('gl');
const gl = cv.getContext('webgl2', {antialias: false, alpha: false, preserveDrawingBuffer: true});
gl.getExtension('EXT_color_buffer_float');
const TAU = Math.PI * 2, GOLDEN = Math.PI * (3 - Math.sqrt(5)), WISH = 'happynewyear';
const rnd = (s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296))(20270101);
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const smooth = (a, b, x) => (x = clamp((x - a) / (b - a), 0, 1), x * x * (3 - 2 * x));

// ---- the tower, drawn the way it was built: beam by beam
const TALL = 1.78, iron = [];
const half = h => h < .175 ? mix(.190, .108, Math.pow(h / .175, .86))
  : h < .35 ? mix(.108, .060, Math.pow((h - .175) / .175, .86))
  : h < .84 ? .0155 + .0445 * Math.pow(1 - (h - .35) / .49, 2.1) : .0150;
const leg = h => h < .35 ? mix(.074, .034, h / .35) : 0;
function beam(a, b, glow, dens = 620) {
  const L = Math.hypot(a[0] - b[0], (a[1] - b[1]) * TALL, a[2] - b[2]), n = Math.ceil(L * dens * (.5 + glow));
  for (let i = 0; i < n; i++) { const t = rnd(), j = .0011;
    iron.push(mix(a[0], b[0], t) * TALL + (rnd() - .5) * j, mix(a[1], b[1], t) * TALL + (rnd() - .5) * j, mix(a[2], b[2], t) * TALL + (rnd() - .5) * j, glow, rnd(), rnd(), rnd(), mix(a[1], b[1], t)); }
}
function column(cx, cz, w, h0, h1, rows, glow) {             // four edges and their crosses
  const c = (h, k) => [cx(h) + w(h) * [-1, 1, 1, -1][k], h, cz(h) + w(h) * [-1, -1, 1, 1][k]];
  for (let r = 0; r < rows; r++) { const a = mix(h0, h1, r / rows), b = mix(h0, h1, (r + 1) / rows);
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4;
      beam(c(a, k), c(b, k), glow, 1500); beam(c(a, k), c(b, m), glow * .42); beam(c(a, m), c(b, k), glow * .42); beam(c(b, k), c(b, m), glow * .5); } }
}
for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
  const cx = s => h => s * (half(h) - leg(h) / 2);
  column(cx(sx), cx(sz), h => leg(h) / 2, 0, .165, 9, .85); column(cx(sx), cx(sz), h => leg(h) / 2, .19, .34, 9, .85);
}
column(() => 0, () => 0, half, .362, .835, 30, .80);
for (const [h, e, t] of [[.165, 1.10, .026], [.340, 1.18, .020], [.835, 1.55, .014]])       // three terraces
  for (const y of [h, h + t * .5, h + t]) { const w = half(h) * e;
    for (let k = 0; k < 4; k++) { const p = i => [[-w, y, -w], [w, y, -w], [w, y, w], [-w, y, w]][i % 4]; beam(p(k), p(k + 1), 1.25, 1700); } }
for (const z of [-1, 1]) for (const side of [0, 1]) for (const lift of [0, .012])            // the great arches
  for (let i = 0; i < 46; i++) { const f = t => { const a = Math.PI * t, r = .112; const u = -Math.cos(a) * r, y = .040 + Math.sin(a) * .098 + lift, d = z * half(y) * .985; return side ? [d, y, u] : [u, y, d]; };
    beam(f(i / 46), f((i + 1) / 46), .95, 1500); }
beam([0, .85, 0], [0, 1, 0], 1.5, 2600); beam([-.012, .87, 0], [0, .92, 0], 1.2); beam([.012, .87, 0], [0, .92, 0], 1.2);

// ---- the city: windows, lamps, plane trees, and a bridge
const city = [], lamp = (x, y, z, s, warm, k = 0) => city.push(x, y, z, s, warm, rnd(), rnd(), k);
for (const row of [0, 1, 2]) for (let x = -6; x < 6;) {
  const w = .20 + .22 * rnd(), h = .15 + .09 * rnd() + row * .035, z = -.5 - row * .75 - .3 * rnd();
  if (Math.abs(x + w / 2) > .52 + row * .1) {
    const fl = Math.floor(h / .030), cl = Math.floor(w / .026);
    for (let i = 0; i < fl; i++) for (let j = 0; j < cl; j++) if (rnd() < .60 - row * .1) lamp(x + (j + .5) * w / cl, .022 + i * .030, z, .55 + .5 * rnd(), rnd() < .85 ? 1 : .4, 1);
    for (let i = 0; i < 90; i++) { const t = rnd(), e = Math.min(t, 1 - t); lamp(x + t * w, h + .05 * Math.min(e / .10, 1), z, .30, .7, 2); }   // zinc roofs
  }
  x += w + .008;
}
for (let i = -40; i <= 40; i++) { lamp(i * .125, .058, .62, 2.1, 1, 3); for (let k = 0; k < 6; k++) lamp(i * .125, .058 * rnd(), .62, .28, 1, 2); }
for (let i = 0; i < 5200; i++) { const c = Math.floor(rnd() * 34) - 17, x = c * .21 + .1, a = rnd() * TAU, r = .058 * Math.sqrt(rnd()); if (Math.abs(x) < .36) continue; lamp(x + r * Math.cos(a), .098 + r * Math.sin(a) * .8, .45 + .05 * rnd(), .34, .15, 4); }
for (let a = -4; a < 4; a++) for (let i = 0; i < 700; i++) { const t = rnd(), x = (a + t) * .74, y = -.028 + .088 * Math.sqrt(1 - Math.pow(2 * t - 1, 2)) * .92; lamp(x, i % 3 ? y : .080 + .010 * (i % 2), 1.18, .50, .9, 5); }
for (let i = -16; i <= 16; i++) lamp(i * .185, .135, 1.18, 2.4, 1, 3);

// ---- every firework is a sentence, thrown from its middle
const RAYS = 108, spark = [], letter = [];
for (let i = 0; i < RAYS; i++) {
  const y = 1 - 2 * (i + .5) / RAYS, a = i * GOLDEN, r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r], id = (i + .5) / RAYS;
  for (let k = 0; k < 130; k++) spark.push(...d, Math.pow(rnd(), .62), 1, id, rnd(), rnd());
  if (Math.hypot(d[0], d[1]) > .42) for (let j = 0; j < 12; j++) letter.push(...d, (j + .5) / 12, j, id, 11 - j, 0);
}
for (let k = 0; k < 1500; k++) spark.push(0, 1, 0, rnd(), 0, 0, rnd(), rnd());                // the rocket that carries it

const COMMON = `#version 300 es
precision highp float;
uniform float T, asp, px, focus; uniform mat3 R; uniform vec3 eye;
out vec4 col; const float F = 2.7475;
float ease(float a, float b, float x){ x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
float h1(float x){ return fract(sin(x * 91.345) * 47453.545); }
float put(vec3 p, float size){ vec3 v = R * (p - eye); float z = -v.z; gl_Position = vec4(v.x * F / asp, v.y * F, 0., z);
  float b = size * 5. / z; gl_PointSize = max(b, 1.15) * px; return min(b * b / 1.32, 1.); }
`;
const TOWER = COMMON + `
layout(location=0) in vec4 A; layout(location=1) in vec4 B;                // place, glow; dice, height
void main(){ float h = B.w, up = (T + .15) / 3.0 * 1.12, k = ease(h + .10 * B.x - .10, h + .10 * B.x + .16, up);
  float a = B.y * 6.2831 + T * 1.6 + 5. * k; vec3 far = vec3(cos(a) * (.10 + .30 * B.z), .25 * B.x - .22, sin(a) * (.10 + .30 * B.z));
  vec3 p = A.xyz + far * pow(1. - k, 2.);
  vec3 c = mix(vec3(1.45, .60, .10), vec3(1.7, 1.05, .42), clamp(A.w, 0., 1.) * B.y) * (.22 + .78 * A.w);
  float show = ease(4.2, 4.6, T), tw = pow(.5 + .5 * sin(T * (5. + 9. * B.x) + B.z * 90.), 26.) * step(.955, B.y) * show;   // midnight
  c = c * (1. + .30 * show) + vec3(7., 6.4, 5.6) * tw + vec3(1.2, .7, .2) * (1. - k) * k * 2.;
  float s = put(p, 1.75 + 1.6 * tw + .5 * A.w); col = vec4(c * s * mix(.0, .54, k * k) , 0.); }`;
const CITY = COMMON + `
layout(location=0) in vec4 A; layout(location=1) in vec4 B;
void main(){ float on = ease(0., .5, T - 1.2 - .42 * abs(A.x) - .5 * B.y); vec3 c = mix(vec3(.55, .75, 1.3), vec3(1.6, .82, .28), B.x);
  if (B.w > 1.5 && B.w < 2.5) c *= .20; if (B.w > 3.5 && B.w < 4.5) c = vec3(.05, .09, .03) + vec3(.16, .085, .02) * B.z; if (B.w > 4.5) c *= .55;
  vec3 p = A.xyz; if (B.w > 3.5 && B.w < 4.5) p.x += .003 * sin(T * 1.4 + B.y * 20.);
  float lampy = step(2.5, B.w) * step(B.w, 3.5); float s = put(p, 1.5 + A.w * (1. + 1.2 * lampy)); col = vec4(c * s * on * (.80 + .7 * lampy) * (.9 + .1 * sin(T * 3. + B.z * 50.)), 0.); }`;
const SKY = `
layout(location=2) in vec4 P;            // where it opens, and when
layout(location=3) in vec4 Q;            // reach, colour, kind, seed
vec3 tint(float h, float t){ vec3 a, b;
  if (h < .5) { a = vec3(1.8, 1.10, .38); b = vec3(1.5, .48, .07); } else if (h < 1.5) { a = vec3(1.8, .55, .85); b = vec3(1.3, .07, .34); }
  else if (h < 2.5) { a = vec3(.55, .95, 1.9); b = vec3(.08, .22, 1.6); } else if (h < 3.5) { a = vec3(1.2, .70, 1.9); b = vec3(.52, .12, 1.5); }
  else if (h < 4.5) { a = vec3(1.7, 1.65, 1.6); b = vec3(1.1, 1.1, 1.25); } else { a = vec3(1.9, .42, .32); b = vec3(1.5, .04, .06); }
  return mix(a, b, t); }
vec3 fall(vec3 d, float s, float id, float a){
  if (Q.z > 1.5) { float t = id * 6.2831853, x = 16. * pow(sin(t), 3.), y = 13. * cos(t) - 5. * cos(2. * t) - 2. * cos(3. * t) - cos(4. * t); d = vec3(x, y + 1.5, 2.6 * sin(id * 170.)) / 16.; }
  float long_ = Q.z > .5 && Q.z < 1.5 ? 1. : 0., r = Q.x * (1. - exp(-a * mix(3.1, 2.1, long_))) * mix(Q.z > 1.5 ? .52 : .16, 1., s) * (Q.z > 1.5 ? 1. : .70 + .38 * h1(id * 57. + Q.w));
  vec3 p = P.xyz + d * r; float g = mix(.050, .135, long_); p.y -= g * a * a * pow(s, 1.4) * .8 + g * .22 * a * a; p.x += .012 * a * a * s; return p; }
float life(float a, float s){ float long_ = Q.z > .5 ? 1. : 0.; return ease(0., .05, a) * exp(-max(a - mix(.95, 1.5, long_), 0.) / mix(.55, .85, long_)) * smoothstep(-.12, .10, s - ease(.7, mix(2.3, 3.6, long_), a) * .92); }
`;
const SPARK = COMMON + `layout(location=0) in vec4 A; layout(location=1) in vec4 B;` + SKY + `
void main(){ float a = T - P.w; vec3 c, p; float s = A.w, size = 1.5, b;
  if (B.x < .5) { float up = clamp((a + 1.05) / 1.05, 0., 1.), k = 1. - pow(1. - up, 1.9), t = max(k - .20 * s * s * (1.2 - up), 0.);      // climbing
    p = vec3(P.x * mix(.72, 1., t) + .010 * sin(t * 18. + Q.w * 40.) + (B.z - .5) * .012 * s, P.y * t, P.z) ; p.y -= .05 * s * B.w * up; c = vec3(1.7, .95, .38); b = step(-1.05, a) * step(a, .06) * pow(1. - s, 1.6) * (.4 + .6 * B.w) * ease(0., .1, up); }
  else { p = fall(A.xyz, s, B.y, max(a, 0.)); p += (vec3(B.z, B.w, h1(B.z * 7.)) - .5) * .034 * (.3 + a * .6); c = tint(Q.y, ease(.0, .75, a) * (1. - .4 * s)); c += vec3(1.4) * exp(-a * 5.);
    b = step(0., a) * life(a, s) * (.35 + .65 * pow(s, 1.5)) * (.45 + .55 * sin(T * (16. + 14. * B.z) + B.w * 80.)); size = 1.6 + 2.0 * step(.955, s) * step(.5, B.w); b *= 1. + 1.2 * step(.955, s); }
  float z = put(p, size); col = vec4(c * z * b * 1.25, 0.); if (b < .002) gl_Position = vec4(9.); }`;
const LETTER = COMMON + `layout(location=0) in vec4 A; layout(location=1) in vec4 B; flat out vec3 ink;` + SKY + `
void main(){ float a = max(T - P.w, 0.), side = dot(A.xyz, vec3(R[0][0], R[1][0], R[2][0])) < 0. && Q.z < 1.5 ? -1. : 1.;
  if (Q.z > 1.5) { gl_Position = vec4(9.); col = vec4(0.); ink = vec3(0.); return; }
  vec3 p = fall(A.xyz, A.w, B.y, a), q = fall(A.xyz, A.w + .02, B.y, a), u = R * (p - eye), v = R * (q - eye);
  vec2 d = v.xy / -v.z - u.xy / -u.z; ink = vec3(normalize(d + 1e-7) * side, side > 0. ? B.x : B.z);
  float step_ = length(p - fall(A.xyz, A.w + .0833, B.y, a)), s = min(step_ * 1.42, .085), z = -u.z; put(p, 1.); gl_PointSize = s * F * 650. / z * px * 1.45;
  float flat_ = smoothstep(.30, .75, length(d) / .02 * .0833 * z / max(step_, 1e-4));
  vec3 c = tint(Q.y, ease(.1, 1.1, a) * .75) + .30 + vec3(1.2) * exp(-a * 5.); col = vec4(c * life(a, A.w) * step(P.w, T) * flat_ * (.62 + .38 * sin(T * 9. + B.y * 300. + B.x)) * ease(.05, .25, a) * .92, 0.); }`;
const WORDS = COMMON + `
layout(location=0) in vec2 A; uniform float born, seedless;
void main(){ float i = float(gl_VertexID), r1 = h1(i * .137), r2 = h1(i * .731 + 3.), r3 = h1(i * .377 + 9.), a = T - born;
  float k = 1. - exp(-max(a - .10 * r1, 0.) * 2.9), th = r2 * 6.2831; vec3 to = vec3(A.x * 2.22, A.y * 2.22 + 2.285, .35);
  vec3 out_ = vec3(cos(th), sin(th) * .8, r3 - .5) * (.25 + .95 * sqrt(r1)); vec3 p = mix(vec3(0., 2.12, .35) + out_ * k, to, ease(.35, 1.45, a - .25 * r3));
  float drip = step(.88, r1), t = fract(a * (.22 + .2 * r2) + r3); p.y -= drip * ease(1.6, 2.4, a) * t * t * .34; float fade = mix(1., 1. - t, drip * ease(1.6, 2.4, a));
  vec3 c = mix(vec3(2.6, 2.1, 1.25), vec3(2.2, 1.15, .32), r2) + vec3(1.6) * exp(-max(a, 0.) * 3.);
  float s = put(p, 1.9 + 1.7 * step(.97, r3)); col = vec4(c * s * fade * step(0., a) * (.62 + .38 * sin(T * (8. + 10. * r1) + r2 * 80.)) * (1. + .5 * step(.97, r3)) * 1.05, 0.); }`;
const STARS = COMMON + `
layout(location=0) in vec4 A; void main(){ vec3 p = vec3((A.x - .5) * 34., .3 + 17. * A.y, -22.); put(p, 1.); gl_PointSize = (1.1 + 1.6 * pow(A.z, 9.)) * px;
  col = vec4(vec3(.6, .75, 1.1) * (.05 + .6 * pow(A.z, 7.)) * (.7 + .3 * sin(T * (1. + 2. * A.w) + A.x * 90.)), 0.); }`;
const DOT = `#version 300 es
precision highp float; in vec4 col; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; o = vec4(col.rgb * (1. - smoothstep(.25, 1., r)), 1.); }`;
const GLYPH = `#version 300 es
precision highp float; in vec4 col; flat in vec3 ink; uniform sampler2D font; out vec4 o;
void main(){ vec2 g = gl_PointCoord - .5; g.y = -g.y; vec2 r = vec2(dot(g, ink.xy), dot(g, vec2(-ink.y, ink.x))) * 1.45;
  if (max(abs(r.x), abs(r.y)) > .5) discard; o = vec4(col.rgb * texture(font, vec2((r.x + .5 + floor(ink.z + .5)) / 12., .5 - r.y)).r, 1.); }`;
const FULL = `#version 300 es
out vec2 q; void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(q * 2. - 1., 0., 1.); }`;
const BLUR = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform sampler2D tx; uniform vec2 dir; uniform float cut;
void main(){ vec4 s = vec4(0.); float w = 0.; for (int i = -9; i <= 9; i++) { float g = exp(-float(i * i) / 26.); vec4 c = texture(tx, q + dir * float(i)); if (cut > 0.) c = min(max(c - cut, 0.), 6.); s += c * g; w += g; } o = s / w; }`;
const SHOW = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform sampler2D tx, b1, b2; uniform float T, asp, shore; uniform vec2 tip, heart; uniform int n; uniform vec4 G[24]; uniform vec3 K[24];
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
float cloud(vec2 p){ return noise(p) * .5 + noise(p * 2.1 + 7.) * .27 + noise(p * 4.3 + 3.) * .15 + noise(p * 8.7) * .08; }
vec3 air(vec2 q){ float up = max(q.y - shore, 0.); vec3 c = vec3(.0014, .0040, .018) + vec3(.018, .015, .040) * exp(-up * 6.) + vec3(.070, .034, .012) * exp(-up * 17.) * smoothstep(1., 3.4, T);
  float m = cloud(q * vec2(asp, 1.) * 4.2 + vec2(T * .03, -T * .02)); 
  for (int i = 0; i < n; i++) { vec2 d = (q - G[i].xy) * vec2(asp, 1.); float r = dot(d, d) / (G[i].z * G[i].z); c += K[i] * G[i].w * (exp(-r * 1.4) * (.25 + 1.5 * m * m) * .14 + exp(-r * 14.) * .10 + exp(-r * .16) * .018); }
  vec2 d = (q - tip) * vec2(asp, 1.); float on = smoothstep(2.7, 3.2, T);                              // the beacon, turning
  for (int k = 0; k < 2; k++) { float a = T * .62 + float(k) * 3.14159; vec2 v = vec2(cos(a), .06 + .05 * sin(a)); float l = length(v), al = dot(d, v / l), ac = abs(d.x * v.y - d.y * v.x) / l, w = .004 + al * .055 / max(l, .15);
    if (al > 0.) c += vec3(.85, .80, .72) * on * .13 * exp(-pow(ac / w, 2.)) * exp(-al * 2.4) * smoothstep(0., .02, al) * (.4 + .6 * l); }
  d = (q - heart) * vec2(asp, 1.); c += vec3(.95, .45, .10) * exp(-dot(d * vec2(2.2, 1.), d * vec2(2.2, 1.)) * 7.) * .034 * smoothstep(0., 3., T);
  return c; }
vec3 lights(vec2 q){ return texture(tx, q).rgb + texture(b1, q).rgb * .34 + texture(b2, q).rgb * .62 + air(q); }
void main(){ vec3 c; if (q.y >= shore) c = lights(q); else {                                           // the seine
    float d = (shore - q.y) / shore, per = 1. / (.05 + d); vec2 w = vec2(0.);
    w.x = sin(per * 9. + T * 1.6 + 3. * noise(vec2(q.x * 9., per * 2. + T * .4))) + .7 * sin(per * 21. - T * 2.3 + 6. * noise(vec2(q.x * 16., per * 3. - T * .5))) + .5 * (noise(vec2(q.x * 60. * (1. - .5 * d), per * 14. + T)) - .5);
    vec2 p = vec2(q.x + w.x * (.0010 + .0085 * d), shore + (shore - q.y) * (1.25 + 2.1 * d) + w.x * (.002 + .016 * d));
    vec3 s = vec3(0.); for (int i = -2; i <= 2; i++) s += lights(p + vec2(0., float(i) * (.0015 + .010 * d))) / 5.;
    c = s * vec3(.50, .54, .64) * (1. - .30 * d) * (.80 + .35 * w.x * .5) + vec3(.0008, .0018, .006); }
  float m = max(c.r, max(c.g, c.b)); c *= 1. / (1. + .36 * m); c += max(m - 1.8, 0.) * .05; c = pow(max(c, 0.), vec3(1. / 2.1)); c = mix(c * c * 1.10, c, .55);
  c *= 1. - .5 * dot(q - .5, q - .5); o = vec4(c + (h(gl_FragCoord.xy + fract(T) * 61.) - .5) * .012, 1.); }`;

function program(v, f) {
  const p = gl.createProgram();
  [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
    if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) + s.slice(0, 900)); gl.attachShader(p, h); });
  gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return {p, u};
}
const P = {tower: program(TOWER, DOT), city: program(CITY, DOT), spark: program(SPARK, DOT), letter: program(LETTER, GLYPH), words: program(WORDS, DOT), stars: program(STARS, DOT), blur: program(FULL, BLUR), show: program(FULL, SHOW)};
const buffer = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); return b; };
const live = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, live); gl.bufferData(gl.ARRAY_BUFFER, 32 * 64, gl.DYNAMIC_DRAW);
function shape(data, size, inst) { const a = gl.createVertexArray(); gl.bindVertexArray(a); buffer(data); const k = size > 4 ? 2 : 1;
  for (let i = 0; i < k; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size / k, gl.FLOAT, false, size * 4, i * 16); }
  if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, live); for (const i of [2, 3]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 2) * 16); gl.vertexAttribDivisor(i, 1); } } return {a, n: data.length / size}; }
const V = {tower: shape(iron, 8), city: shape(city, 8), spark: shape(spark, 8, 1), letter: shape(letter, 8, 1), words: shape(WORDS_IN_THE_SKY, 2), stars: shape(Array.from({length: 5200}, rnd), 4)}, empty = gl.createVertexArray();
{ const c = document.createElement('canvas'); c.width = 1536; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = 'bold 122px "DejaVu Sans Mono",monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; [...WISH].forEach((l, i) => x.fillText(l, i * 128 + 64, 60));
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0); }

// x, y, z, midnight + seconds, reach, colour (gold rose blue violet white red), kind (0 burst, 1 willow, 2 heart)
const SHELLS = [[-.78, 1.95, -.3, 4.3, .92, 0, 0], [.86, 2.12, -.5, 5.15, .84, 1, 0], [-.98, 1.42, .2, 5.85, .58, 2, 0], [.92, 1.36, .1, 6.35, .56, 3, 0], [-.52, 2.35, -.6, 6.95, .82, 5, 0], [.62, 2.32, -.4, 7.55, .80, 0, 1],
  [-.98, 1.72, 0, 8.35, .62, 2, 0], [0, 2.42, -.9, 8.47, .66, 4, 0], [.98, 1.72, 0, 8.59, .62, 5, 0], [0, 2.30, .3, 9.85, .62, 5, 2], [-1.08, 1.30, .1, 10.0, .46, 3, 0], [1.08, 1.30, .1, 10.15, .46, 2, 0],
  [-1.02, 1.80, -.4, 11.0, .70, 1, 0], [1.02, 1.80, -.4, 11.1, .70, 2, 0], [0, 2.20, -.6, 11.2, .95, 0, 0], [-1.05, 1.10, 0, 12.4, .48, 0, 1], [1.05, 1.10, 0, 12.85, .48, 0, 1], [-1.0, 1.25, -.2, 13.7, .46, 1, 0], [1.0, 1.25, -.2, 14.05, .46, 3, 0], [-.95, 1.08, 0, 15.1, .46, 0, 1], [1.0, 1.1, 0, 15.5, .44, 5, 0]];
const HUES = [[1.5, .62, .14], [1.4, .16, .46], [.16, .38, 1.6], [.70, .24, 1.5], [1.0, 1.0, 1.15], [1.5, .10, .10]];

let W, H, S, B1, B2;
function target(w, h) { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return {t, f, w, h}; }
function fit() { W = cv.width = Math.round(innerWidth * devicePixelRatio); H = cv.height = Math.round(innerHeight * devicePixelRatio); S = target(W, H); B1 = [0, 1].map(() => target(W >> 2, H >> 2)); B2 = [0, 1].map(() => target(W >> 4, H >> 4)); }
fit(); onresize = fit;
const into = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : W, t ? t.h : H); };
function blur(from, to, cut) { const u = P.blur.u; gl.useProgram(P.blur.p); into(to[0]); gl.bindTexture(gl.TEXTURE_2D, from.t); gl.uniform1f(u.cut, cut); gl.uniform2f(u.dir, 1 / to[0].w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  into(to[1]); gl.bindTexture(gl.TEXTURE_2D, to[0].t); gl.uniform1f(u.cut, 0); gl.uniform2f(u.dir, 0, 1 / to[0].h); gl.drawArrays(gl.TRIANGLES, 0, 3); return to[1]; }

function draw(T) {
  const asp = W / H, px = H / 1300, back = smooth(1.0, 6.2, T), turn = -.34 + .46 * smooth(-2, 15, T);
  const D = mix(3.55, 5.35, back), look = [0, mix(.80, 1.12, back), 0], eye = [Math.sin(turn) * D, mix(.26, .34, back), Math.cos(turn) * D];
  const n = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, X = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const f = n(eye.map((e, i) => e - look[i])), r = n(X([0, 1, 0], f)), u = X(f, r), R = [r[0], u[0], f[0], r[1], u[1], f[1], r[2], u[2], f[2]];
  const see = p => { const v = p.map((q, i) => q - eye[i]), d = a => a[0]*v[0] + a[1]*v[1] + a[2]*v[2], z = -d(f); return [.5 + d(r) * 2.7475 / asp / z / 2, .5 + d(u) * 2.7475 / z / 2, z]; };
  // the show stands in front of whoever is watching: turn it with the camera
  const face = ([x, y, z]) => [x * r[0] + z * f[0], y, x * r[2] + z * f[2]];
  const now = SHELLS.filter(s => T > s[3] - 1.05 && T < s[3] + (s[6] ? 6 : 4)), data = now.flatMap(s => [...face(s), s[3], s[4], s[5], s[6], (s[3] * 7.31) % 1]);
  gl.bindBuffer(gl.ARRAY_BUFFER, live); if (now.length) gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(data));
  into(S); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  for (const k of ['stars', 'spark', 'letter', 'city', 'tower', 'words']) { const {p, u} = P[k]; gl.useProgram(p); gl.uniform1f(u.T, T); gl.uniform1f(u.asp, asp); gl.uniform1f(u.px, px); gl.uniformMatrix3fv(u.R, false, R); gl.uniform3fv(u.eye, eye);
    if (u.born) gl.uniform1f(u.born, 11.2); if (u.font) gl.uniform1i(u.font, 5); gl.bindVertexArray(V[k].a);
    if (k === 'spark' || k === 'letter') { if (now.length) gl.drawArraysInstanced(gl.POINTS, 0, V[k].n, now.length); } else gl.drawArrays(gl.POINTS, 0, V[k].n); }
  gl.disable(gl.BLEND); gl.bindVertexArray(empty); const g1 = blur(S, B1, .34), g2 = blur(g1, B2, 0), {p, u: U} = P.show;
  into(null); gl.useProgram(p); [S, g1, g2].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); }); gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(U.tx, 0); gl.uniform1i(U.b1, 1); gl.uniform1i(U.b2, 2); gl.uniform1f(U.T, T); gl.uniform1f(U.asp, asp); gl.uniform1f(U.shore, see([0, -.012, .66])[1]);
  gl.uniform2fv(U.tip, see([0, TALL * .955, 0]).slice(0, 2)); gl.uniform2fv(U.heart, see([0, .7, 0]).slice(0, 2));
  const lit = now.filter(s => T > s[3]).slice(0, 24); gl.uniform1i(U.n, lit.length);
  if (lit.length) { gl.uniform4fv(U.G, lit.flatMap(s => { const q = see(face(s)), a = T - s[3]; return [q[0], q[1] - .012 * a, s[4] * 1.37 / q[2], (Math.min(a / .06, 1)) * (Math.exp(-a / 1.1) + 1.5 * Math.exp(-a / .16))]; })); gl.uniform3fv(U.K, lit.flatMap(s => HUES[s[5]])); }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
'''.rstrip('\n')

SHELL = r'''<!DOCTYPE html><html><head><meta charset="utf-8"><title>paris, one minute before midnight</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}canvas{width:100%;height:100%;display:block}</style></head>
<body><canvas id="gl"></canvas>
<script>const WORDS_IN_THE_SKY = /*WORDS*/;</script>
<script type="text/plain" id="scene">/*SCENE*/</script>
<script>
new FontFace('DejaVu Sans Mono', 'url(data:font/ttf;base64,/*LETTERS*/)', {weight: 'bold'}).load().then(f => {
  document.fonts.add(f);
  const s = document.createElement('script'); s.textContent = document.getElementById('scene').textContent + ';window.ready = true';
  document.body.append(s);
  const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  ondblclick = full; onkeydown = e => { if (e.key === 'f' || e.key === 'F') full(); };
  { const t0 = performance.now(); (function tick() { draw((performance.now() - t0) / 1000 % 16 + .35); requestAnimationFrame(tick); })(); }
});
</script></body></html>
'''

# ---- the words in the sky, as points -------------------------------------------------------
WORDS = r"""
c-kC$1$z`%`}fF^nb}RUNpN>BuBAAXqQ%{%c#-1n?(Xiz?ZJb)1a~NINjBLXJF=Pg{NE3dYbP`3-
1ko(`^wQga44Rk=Rpcw1*a=HQCZl47V$qPKU2bN8=a_~hRtziat;7qN*NNfpJhPjyr*tk*d6vq1z}cJ+`2^HSrKhCGw?_>TwW>9P&bi-
q?G>{Z_d{${rMlt4ZQ)2HB;Cnw>-KVcac_%UqkCkJDt9y6D@C-
fz5pHK%&%_9Ssa%n~=_`ir*g`$pyD5G32`Q%r``ug$KyZ?a}fwx1H^WSIqrL;XzQss;3=J+fP_@Q?@iF%(h6gU~be+0yrIZQO40IoJIQJRMt;{(J(0(qRT
>?d7>5v%E`lFYqcxxYFuXD+!k!Uy`A@sZ9{U<uB1AC2;agBY*@-t_8Xl98=BGZSF=IHFpkm#JUc9+zM`#+ZY-
$&56<OV)uALK&FA+>7`0=goteIEumEdf?}V%5ymU)o7J0?mDyQZ3j*qXP)guo<d2oU3=I7L++ON27>~}UKluTNawrnNuul}&tk%#EGcaR@bN14k|A9?{c3
8}1A_z&@9xnKojHG7$Mmn7n)Xgh2GC;K*WW|iVy<p%0mTtl6%K1aFzr`f~UW+Wc}gn50<=_WfH8fR725~2^#`ARl4D0u_zYup51jof^*^49$t7(uq9G%rb
d0Vm>dFp(sa?EWxIRqCNyaVH7${LWl?uRTTD#2R{;Y-
C?$18|71kmuSh{C8Pdr3by`9tI1;ZE0t(fgSWd;J%@ud@rvE23kp2mj>WMW*gWSo3N()kuH@l!Q<gItiJy{`Hp-
M@wQR^^nJLzlnKiE2c@<@Ph_3T!L`&BQaUv|uP8<ASX!RsB@S(DPu4$47a=!y(-XlCyt}f>Eg0j{2+K>0`z-8`EHE~<B-
<6en4On@1NH3QXk_wNmW}nnccmJvi&~5R%B!&~_91+Pui^6nf+bU{@qwfW%g(;RM$Ue1HHwWqRQI!Y?t9dq_9tc03h#k;%H9_m&NnCDq(AUT`ps4&dGyih
+(1KSIz@~%!GGC*;dwlrE<|@CkD+3})3A1u_O<e|?)r9Bk`Fp3<#%c{kAS6t`Q$HYI9|nvs>huh`Vh7R#7c=2+N(iZoF`Hnt@0+b^SG$g3@36QJPJGVBI#
>z(YR6MROkcg28;2T%1zqSI!ssDC4B?swr)l%PFti$NFHB2J!T!CW7VtZYg%zST<+{Vlnc;G@mbkAc@#VqtiorbNnTX+GcufP2SvE0Jo0+Lrr`>a7r|)W5
@nDl@Q+|UY|eX!cd|cmL-
Z;bW}}ls)Kp91)_e~;q&<)qM>Qv{_+qsz{06+_R0@3$$OpAA2EO9>k<tJ)^6dku;fwrrFe{&><x?k;6Xd<}JFA!87;WK~z#!!-
%xQjv*AXGJ?fT>|UPW0RnF*oor#`X@ol?%A<9c0qPHze_^Sz+7QUf-
z|AlvgE7(VIwwn9fu==#PxOqiMru4Vyt<#P=@=Ya=T!^NpRcEuTNBE?1j)eVP$pX&_|1Mp}Z}3i}h8D7H@?bszw8ZhL=SV)f9%i$?;6(eaxc5PJ%Gs{}u9
ia;eV0fynM4)mAz^Y}GF&m>FTNpsm|g;;I|Y1|<&|Rc9m4ythI8<9N^UTjOw=th-5$-
Jfpsv|dWmZAI;^#Ip3alAsts@g%E8*h8&WPSvp6MHKyIE5GEgY>1%cwPm$3!%Y2R#dH*P80P*mi9)*t%MsNVDltOyhFQC`g7f%m|@(R6PK{7<?n2dv+4Q+
As?aMpppLxuT3X*nt`sm?UqNSfok_dU=zgXP{4@Q1P-egQM-8gG%6?q*|cRUIWK|H5}8S^g2M&s=2CnxTuNFRMli7=>6q-
a#H}wBz}$f+#*xjQ@+yb4PE;cH(<doOvI({1zV})n?D#5d70V%#g7Z{O5F~g}_%<9q;x&S<AKh_AI@-
y8w<N;(a0RtwNv4e*6gyk;b#=$PD$THHwu>Z;2Q2d1|rreW)%O2S%lvQ1*YI&81&h4Q)DJ>;_=SdPc_B%gKebtK_+=<7skb=evAcX`Ox<U5oxkf3q;YOxI
{*;lE@lggA#@N!>xN5=UwY2fGzub$&-
(q|T;^!Dh^L5quZviMq;Vl_TNbBT;;l(k0xAeN;+dXg#LW@L#;D`^q@u)?&kP1zICA00gB1N^(%;d!;y~COXQG@}m5L@rtE~D?`I8jK8EEAfM4-
xsY`g=8+1Tf7@O7yYz?Pq+1uAw?7#x;bB(L*v}S+*OGd2A$vGEMH;1F#h0zKsAljBOYm)FT)qiooqvfc=I|2z1N_e&&BpT^N)EFEk5a$Wkvy4qNj^mj>1|
;#d7}KrosD{?jc4om6!nQ)lNFUK+jWh3pmAUbJ@5X-
O1Q`AF+=BX^zN{1Y&07d`5R34UE%M2J^40%8f+B1+eUen!D@T>I~`1x#&##Gv4)_%6U@WQ(dtM}^wfE6?3QzZJ1~Vbm0rQ+o@>T3mt0g=Kw@|DEs)y62ik
n)TjV<o`&uy-KVa3BW7P8vi~Qf2X$uR`(#A_xOuhvVL?x1j>=JnhOY<}6yVOygz-Uq#nx7A+<9&5#b6N*tdn(!L4AKdrydEE=^o+gE+Tr1>M6ej2VqeGaP
&&-vU&|{5Qu(j&F+A??MoQs@2>IrbyWs_Fs|}0|@(=Z8a(y-zw?W6iL$F+WPF^dQ&^G0cyUIF<2Jwc9WH+a?ZArT?jd1+I!)%AWhc{1islzX-
7kp#s($FnlffdHlW=6U_^pP})-b>SyztXDo0LJzhOxz1FUt~MD$R3c_WH_!J&KNl;_jlUs9axq4OZ2-mj82eGs5Y9$W=SciT-q5Llor8iW(S_pAH}+wn_-
FABr-<zqoR5-
HceV<cGn&HkL?))P(fBp%EE5oL1=I6Rq|P$?mm(?!ThA5*x#|5W?iE(ky`3la})X@Ujw(LA7lwr<g>{w*b!}@(pb!_9`aE)mk;1RDnYyPU4_Xj-PJK?_yM
bgwu|;4t(7d~8M?-cL=wO>DG%BK6X^}_2kz+X_4V^w+fDcuxg9q^0x!-
UI~TN#XbmfCXM~zoh0f#oK|^x_I?iI`UixpUm%Ny5j6Kh;IWu)=chzn5uPn<NJsZf!h@7BQh%d;Bp;>S_UjrV<N8mR8H`tTXleIDHqHaz$ZKxi{?t0Uq%W
buk1mQQ*3uXlU;UsAz{Ds`2`}s<xnemYgl|A_rT15i*6WgIH?1eYa#zt;<2`!cjI}gSGu^G;%-%xF{d}Oh{4EDG3Yio=fY`*a~?<idpd$1{-
$+E!KF~iyazz&e#E{rC|{XuK%F080bcam8J+S?m~55kf3SGE?PmFCKSD$D36y*(K1^GDjKyKn%HQi$&y?-N+aHYUGfclAZ|FEp7S0-NwQ@`F^8>N-
30OSHH&!$}F(p{4Y5O02t=PQkOKRIjd+7H$AHN=$msf3iBtc{(NX2<COO!$dfWFQHG#GGiGjpgoed+OIg(OQFpEoOGGM*XLm#)FIG>O;b;jx$14Uf&4@-
<chR=<T`90u<4|<7nFm3^nwFmEoA}tH{C-sgWc&x(i7KaFLB90OL`|#0u{Ck7{l0Iu-Sfs2Po&=CdzoXnm5oyavwTT8pgixlHhpSC^kg0VRL&kenK9QOUh
+8EACG7Th-9$a9#GpKaAW6P2#hh<-SVxQvR!y%_=GXusZrW(^sJle7e~I-
6#EUVSYkB1?J=Z@_zf8^oEV_%2|g0Ce6ZY$~WK&R#Y1US0(SEEBJEt2F?zP0>;*eo$Aw8Nj)On;57d%evD@ZUz957FEOM3(v#uNkU^*8RWLzWiRR0BK^gN
loTwe6f9XHzWuB^b;7!zj>~6r+4}<yEZf%=a+0HKwW)j#-
_UlswYCa1S#5oy+$D`j^Tlgo=5xJM7(fa;)o)HgLPI?=`b5wvb{*`T&u+m>G#bUiT=3i2A8pV4n<+TOSBn~jdO!^JxqI<|aTn4=&)ultY6mVHf_6{$@QFv
^+hRZo+e4klg`U#a%`Y1)f<mj;AQaK`b<&P@l6XaQ1HswBg2B)Xpp;xRT+BEy1@e1ZdU#$ytzVVUVcPG%=_C9bLQg%vSr;I02_=?#L9x_^^_UJfWoLrDjN
Rik|X}9@VzNprg`k@W{DL<I3@;<zi+Cm-37Qtwq&lt-(CckHKun@gv_&K#k()OV>WMSMRGE2_ko<J)-<S<+xQTkc?s4i2sg5%a-
+9~h~{|IX!KPZh0#{W(~ILXHP=+exx_wz<E1^KY>1y0Pr@IbNW>-s9uf>HI!-
}p3pZ+R#eh43y+W?REuXeD(7K44AI)|gA^0_;bX5Ri@d9`w1?*gk6))ArksiEZ9M1MGkGtD&E~uQv}5j<)G1-XC-
gq_RnY<<w`d(W<B!>1?$LysA1VPb{ImLIZdYXB8NSAED1?61;_XNd=wLzD-sv`xW$t6(ZeXy55p}2!95OgS4f-
(QGHI%U4K`%x<wuNxJ>FHXkYMroaMMNCkLNYobJy0j!jES3Rh@s9z)k>);4qC4H2$p<b|=a+hvMx<<ap3dkFJL^k_|(Y?Vrbg+~k&(Wj6bpJcj7dN7Q5D&
SOU=?8)){ImJc~eqoGjkbFgI)O@y%SpM=0TfD4%|wo<Z19F&8U4<S_mxQ`C_RVNMsMJ+gd#qz*)SSur#U5>Jh-
=?KQM1*n%&~cU){_MU(hKwVOOjnX0W)(})L-
;hO4m+=s7^=5$|Br`>TEniKyX$xHygPa441<Q_<j39+yAKU^vBFFPAq31?^tYKP!u`bn_X*0H~kLe_0q$vbAP@g?$p);3(v3erMKIkkn|k!7W~NJFu|n&H
nJr(P$&d&@vottEaS=EiL}f}e|eL3;aYMdsm6XaO(7nuZSY4$+V3RJsfurK?~w!8@lZ+ejsIGA~IUgR_xQaD&`RX(Ihb7l)s)iIGNNztl{wu4F?0YJ-
$O%qlh${qDV!dcp+!0@b7YaAmue(b0=C&v`}d7HS6cT%SPNsCQ9a_AhYJ7O!n`fbDfw`0mR6K>y^n^oW+3?KPI*4?e>3vWePj>m{o!rP!b3S+JbYBkD+{a
2KNsX{7y-yN9=uKavF|NV`a11wt&vX{=W#9obiR7`qaCne+h%@fw~X;&WW1svU>SG@Hx|UT1oQf+pk?+Y@()e)HYudt&DC$!rVR7~Pw83zw(E`4pCi-
5|TYR(8?wOVSy|NaOJ<?{8lknI&*bK7W2Ht7qY@a4L%!x5+5}if3i5P;1;&Sqtm3K`|rQOsB2hL<zx!wC!XtPn9R?VRdZUKz0S!7CT#lWAPcOB|Qg;6-
3w53*n0By(GK8(b>d950b8sf2>hj&XAAZ_lm;N$u@n@OQ=hX`>d+k98b3I;v=L2eiwU%Ja)$GIZ;t*7y8BPEM;e1rBAR9OGSI_+r}NZkM<F>v7@~lt;4fX
iaf)y%)O{_y!n4B2`^wy;j3UOY>c|G>egX=#N7^$(BDxKCVa9n8HJ4gcqMPDyu;OD2fj?%n_dq73I2kk%|@sq9-
+*X&nU_0J7>mu{2Zt7h_yopR(bq`odJ{`r&GKHGgYaL=fZpR-
_TbwNU;5!@+`NG`WapY$MJ0`4Rtd*qP^NBCC(dcZbV(#9ll#xfwIzrVF;f{M3Ur|ZnT<88it-TAm$arSPrEH$(Had_P{v{-
Vw2R@MY<?z@$TszUUvhrCQLi**f@*cC%V&i%Buq63>x_2(84TZBZ7~%PWqadNuJqR!PZ${^euYBj>5FAZ$k~;nhkPJEPGLcT+N20}$5w@XFdvsk@Paa@o5
<15=7L;j#)MepoNOk>8`k@ssqiIHQ)PjF(!#577<SKH5aQO$aYKceMuaD?RJovHJu%(}YL?#GHdhwfJu|vwl@5a)Y?5{RU53HQ6Hkh3)cIgJfUpNWkf#eF
<jfagk^^lr6)R<q3*|OTsw{aj#fCkbx&DCA0%Hij{yL1qLk&pMoR|U>)U=dL#7$vGpdPaC!nd4VL4~ZbzdGzUm#(vw&D}Hp_*pv7dN?RA27rjz})ZDu4%k
iynYC@CCFPjqysyzGVj`8#S~07~7m-nw*-Kc6V>WU!|8Im;Hei0u}Lfr!(DaFGM4aC1`hAJoV5OI4r!BR7W3$eio0;=p|8#SJ5mhJ%dYA-
;x?is?#=d6Wo!<LDi=CgHV;QH3^-
L`NFp|U8yW*asNwy44bOEXiuC4CBx#}?>2!g#M%6XUL#xaLq)Z>YNy4nsZR$IIdYqQlNQUF)f$*2{f{p8YMG~FF7rQ?+U`SnlzTsI8EdFyL8<7z+*4qce4
!(xo|(uOn^#fxzzaSi7)52@RZy6`C8JCaEC`lmL9+`ktQN;_?Jqnr_?DiKW9Th9leBZ5k`2TH?FFBkY^z!s?~=6vCZLJ(bGxxxowb9X!9?RDXeep;yc-
W2$$rYxYV(oGGxsa1NynmrtYv%wmQ{*zj^aOXb^OwUp%?TPUdPW0Ox@L6if`+s;Y_^@Xd+j2v&8i!L!@QsJ}rx@Xh-C%<TQE!<Ha5cYNdE}wp8HRA4%N>-
?_n}Lb0@fe<~kOiql&tfwYxf`+Bet8x!+4YiG=1tNam?9=^+tz!B_4_!Y0LK7*OS5`4@)!%A4Sa0H%U7x*Yf_*+oLyZ|4Id1T{T$_hO{dmQS^X3?K$hx(A
+NUwowdNZJAXJzkTCs@mVN@q!j(Jg^Z{_;0vVlK!flb_KF>_2qMc!IVByRsQ-bGXf(PKKI`5Yhj~&WPW7qvXVQc}7?lKUM|=9*LbYfcoSvuz~i5K9NSVMC
BDMtIlNKc#`_3a>;!hxgh4kQ@X-
^3Ti|(CWhC*^drJHTeDbgXN&KjU{*Fyc>>NxZ=^ewBXo_>u=|odpuL1qF{1;^ZoFf+3=N0vJ>+`w5a!2qXe;fM`cC0+hw`_31F38@TZi}P57ihx5bT#Jq}
B{^U;Eqh<VkAB&}{x%qEZ{RKg@1i0vpu^{E1Zu6JJO6A^aRXmG3(l!dD25nas0Ulj#L>EV@BLpp97+wGP){%|pY;%H$T5vvtZe+?1wBrjv!e!I|MTa7}85
ih!K3fpWmvWpDidI$3958QKDmphMJu$iv_~cF)*?Ymhr6DBXiStjTz}(#SnZYmr=X6+1fhDrp`b$$Fd1Aa*Z;XURY5<Ir~g(HZPJz}nC<$q&fov=gL){y^
EQ=Ku?p({#O5inXwt(PVQr&1x^zKc(IydF+$qPj4nXCZ@z1X&gPOj7PKejpPApD4($U;&IX__|U6w79xXK<J1kLsV<=@q&h5UZ(!9UO~I+;xip-
f6}ObKJ0HYzbd+nT>)fw&tyCJGvu@~_{61blIj6o$>&ePQohB32{^V;~HnuO;VwZg_Sq9mZr-YY+wKxkbkIO}tnfGXQmILJtOk)Xb6PV$x#1(NW>&61&9W
2vs=uJ@_y%C#@qa#^hBUq0=Qy<~uN(Is%b%NP=BxWxE#Vi@wmC}@zgIi%vcmxbZZM^KJM!U$zAyX>g5pr+$H{S!iLKl206sCWQGhG^&;yF-
+E(+|SP35}EoY-n)^8aa;=n9wQLsp+aaXN`-
;CtM^8DzDv;y=d?^D>P0f8p2kVdRQ;+AKo~bDgXKjRGNZPa32AD=!s%Bb(F(A7|slj){%bgw@~`oEmePO%8WsBlV?fb8CvW!#V7WQGTcww2yRv_Eh#OrJR
#e0bbW0MT5a8K3aVUhe<ct-*!KA-
a4<pu@{gg<SKxQL0Tpsr`^<oXrp{gVeTPR8|S2%)Za;U(20LY9|HAAc79zRLt&^St7}h%ho!NWDd%%WIjem=?KAoe#?Z|4BS_QwV8DwiUzI0t1~06pIGK#
KfemD*6lcW<y<w-
c2n~QyY$eVk{Zu<MDSVEM)wjYLIJfjnTEv>_v!Mhx!`CDyToOp3$HZwJMV69Gk_4@^ZLA?4CjA00fSLHIQe4UEo}nZ0Ytw<9jk~00q#>}pZFYe`RlZ&Ng^
vL?xM{S)e~5ST-k47qW_+sB38?AK@oV{+n(RBl4r>3v+tMoeq`xz{8&jTV)-
$u*rVq9P0l3es21^S3zD8N%>Uf^g6>ef!d8cM#uc4P#k<~N~!C^`X_Zr(nEh_MVr`e7CHaTlAGE#!6WLl^&n=P38yQnkdu=Lp~WlUgmQ!kN^{F;K%8@fDD
nLSdAVWA$vL42z`SomIlrY)gYj68I#zaH;p=7QCv+jzL$h-
6Xb(RB1@B%r4%8KUNs1?B;`*hm1QjI|&!*nt0&UJ7@QOn@Df0U)<pnZ~&DjUV`wBuPchLE2yNl5rMIkW1UkodaN}U4^#*F|cA_9-
GIq%N>PR@Y2~29<y6gH~R>w6rYnlR53b}vXLoLGt;NfgJZPu>RyY|Q{E)&DGbqOzH?xN(w7>(ad@L!l@(2fbY>twJ#7s{WmC`cWrEia(oU<%fdqoZ4v+T|
;8^P%DoNjiIQ_9|1d8#G0#72}Lo!p{hnI)GkrCz}=vKH@WU+kMt&9utMd1W;Ah{+@)c%9NsuR#Yvl9N6^gC%EUz*9jR|MIoaSn4We4uv3k9@0HU$mV6q2H
#=eaHg#KxXUXSu?N!f3PF`COL)A_;Rr~>OpuT;=)U?1RkrMRV$++-Yq1_mHnrM`ce$HAwE9IU!OfpT}tXmo#<*`xyX9{R7sYW$iq^ig}?a{^-
1rHuS%~SPawYIq4La+Ch~6HA?u7@4h)K|Nw%9yP&>6ht}ef|Uh-RFUrZ-)W|PR)a4YbSw27+na3zh_)VA2?Vb7G-%n00JZ^P#q#ar;-
dQNaDZ42Ec)Z}Y&Us}@6&4&5Ek<K)yw$QEs=Yvy#OG}i!&J=x1>@qUVBVeYyOIa!~QE@#YG~-?DfbTWU6jPi<$S^q5wP<a%DEf_mS1zT^BMqe0w3S&3-
E>>A7wkO9A&=#?(r4lJzTxzy=eK2fxIG#kqXqCr?--w;{G!xz_S3zvCEv`J=}|(n-
=*fze<;=QPp^z!6rT=uVRh+Ja#j5fjNnxEr#hG@xKN~K<fu9z*5EIETUaJChlOK5lhaBX=-
_0agTMnknOA1TwSsbAJ((W18~J7@FQK`uQmB)iBDmvzK2$EJObxA~!_^I>oV3pQ+w6jdyH$jC_8J|+zwiuZ5-
8{#@s(vOA@lw*KYDfT`}R)G!V~#z=RRm;oFN6(=41=0!>g-d^d@o|{x05Pz3A(tJv>iphtHEsNtEnN|A`dcQu+rc(&q9`p+D#3-
}NzQF3yK?_*2+@^)#rA%SrczewzW*#6HzP%ghqEGf7|_1n(%FI+k~r+QEM24Bk->)AxF2R4%#*9V2I_x9!g?O&!3G!G~;&z!-
0pn`9|p&l>w<>H6>sFcNZjNjpdTgi7-
xxUJfb{XmszKaxo;#2Bt3C!oRJTssUq3dWdG`ykZ_)aHwMKedZ*EB#IJyJw=8vMj&@nspkd>qkjte>`)YoqBz#45h|ZR6f*?CxtT!AHN>Wh>p;j(mzhG;4
N00b|#bYC8dW{9QEdpl!b5v83<LHU*0c2j3mIRat3z{>_&4LyWxLYRzT?$bUiwb)zY^sMf^qSA}cS_^p=WYKh)z%60GB_^Zk^U!>!2Sx3zh2hVg=xl^Wp$
H!sSBdnrfLcfqRaFg6YE<E!QUY9U_>o<-
T`95Tl9*Mf_j4*ekc+`no4*g9mj&?$=ukLbOV1O`Q(!w1eHIt5h69cWm1q+w9l&TA~Q*TBZsM%+t!4{MNjAOOb0<wCzM8Z(MbbMosm-
O{irzbw?RC3q!#%}%=qVR2}ahf<2%0T<!pq<XLbm<P8x1NFjIPh1)8^y1MI{+^sA=W!L`=N>WA^(e8YzwuVm9+unYnrY@j1D!#>zu*GAk0i1(R=gGlWhqH
-0b_YvHP)HHC!>cRCW}y8D<>)qceDI<Dou?11YOMTbV6D?IykKls}Y{YU2ltB)|yG@_+leB=-
;r1(8)ilnfUZb0~ky@NOBo<zz=(*@ekVPbrpEkw7#LY{2P00W!Fncf0)$;E}!m}gje8W_QY2yvfQq1%!w|>q&S(9l(%e&*9K;d*~`9=csM2Sifj~K{Y2aY
5&5#xT=_r+pAsJ9F?k5ODxE~L$j4v;o2t}va|oP2M!O~}sRd|Q9|!siu398^3(4t1xKF<34v^-Wy#xlhu3O-
Mv5Mpnx@t+ewp$UWd4HgSUP*s`o}>=}^CBm~JMb7MTmAGhvL&|%UHGTSS;*}rWQ_Tku1^=*vUHBMcMG!>v=o^Tdc;<zWMzx(>YzBD3Y)Tuw3iYKGJ@0OK1
$=)(F)kc9KpYMRpI}X*X~xYo>kFU%vMX~c}wpBxGZt=0%!_{^Axp?t??0X7t9R$;RYhFL8Wr?E=i#Aq-
|teS_ul{rjYJtEur_8=C(Es_6xS+2i1mnk(~gFtGnr1Un)Cmf5GQbb$Pkk8P<XQ*j8K|9+bX1^U-
SWH+3^DL&}Mnb`(8jiFBP=86~GbgTLAt*hd&(hrRN)VW+?Y;m7Q5Y9d(^(CIlNCvK!vgEPF1<|A_!++kg%9lbGDIsB2_auUcg-
yWf|ER%1^ubqv!1Z^Ey&AJ9hvklf1^eXKyx-EJh?PY{mSlK~;pki#0^$F)w_PdHvn2y)}RQz!zXeV@$W=L;|Y_F3OrC)*B*dT3mq$GGi$HKSHIp0!a9C$9
y)+-~9f0M2$25%{U<^i};?Aq4o7go*ys6u*gMBQ|-S$c(%yqWl(vq<kF?)pRhU$B6@WtHrA@ONfnZqC9Pl<V#Z$&a(CE9g%-
lRFR$#xc=5$ns!odP|jfZYv2r1ATFpz;XWBO9s=_D=;B?inuow&`fg|oDdwvN4qcS8+2A+!`03uG5{ko6}&a?!F(cLvOC-}^4*u2Es{<-wpAGp(mM(K-
I@;#JSOv!pRv_3137iDuZ28ZUKmq{19v{noZ6c=kiyWUS5eTnl5a3V<hk`)OXP?6S7RgJAnjuPybk69IjftCuELkB-srnp6VKtp)sPg=n_EH;CXL8EH8bA
`Yw%dPl)Y4{<-GRpfCkb>aEkY5@lt|WNZM(hGq1y9WIp>-9!ncq%jhiUH0T>R#Rd^bd#c&-
3+t%%f!&bz8zyL>4q})6eaRJcA3l@D&~9nbbRfzo*wPR7kKm|3tj{cqJllO7J|gs%WcW|oe7eh|@F5+GM_FfZJ-sp8FY+qPy9;-
xjwSt~v(QuKJyg@GCvs1->2I+=*=@1Eh6XaRE&3}MmVT#U;qVrV)P*b5IN_U4Cbz8Tc$&Q#wo|6Mzs4OR3+Wv+H1w1C$wJiC-
b?CPj8?#p$a@qN4yb~6hC5PVhro4dID3kwdM!vpd<)tv$i~Qf<Q?>?lxS7NlUPAcz~Puf?7i49$CFx<2chHSng0t}=ncldMcTt{7^=s7z33-
zlsT7Qq?f~QNN#zPyV|~iPKd8whjhp7Q9iZ>4fNK*;&?|eJ3}a)eAmlUl9Z7SSAN0;atlxn4_64B&n+}kE+MicodJOR;%d<*!J=$vv`1NRApcdV;X-
~<8HDvnVsI>7&F6|dR4i1i!RSHSO}2}@2O;6dw2=N_9mx?85m|@zmZ7%>-
Eb!7p0AYeEgq5FhIY|wu)E=+w2kn*yQp929&{ewb?)hlw0%keIuPzhy8O3N(FL&!NDI3nzbWR$Ub(q)AgL>9CXci8^UX5%_Ssu`Y48$`gCDFkk&$>wYq{B
t>Cwe#Ug;fZ1%qUnG6r4~nJ`bOhOfqLp%K$U#N3W2S-JGpBJ)J0_HJkV1AY^nr#GI<`l`$5SkjWu^6rBdUT^ys*ES;7BDkLAmcP>vXiD^-
!YBDnZzsM~efR^W%6ZlEa2F{f)RGeR0rp+Eakt$Ga4TufmvN21_ctbM#SDL=&jXvudGL)VtHbQd#scpdewUn16}vgyZ*cZ+Fq;0K$DQt!_nF~ud>;IZesV
XXN5=m^as9ax3(tdt!LwA?hT^L59@{HbMThkpU>_WghD9%=UqCOYd81)!XdllR>dm$a&vZ{DI~*>&hAGlQ7Hd7j(Lu!f+xJ-2;9b_*%V=$34tb-
<45$7=>!n1oJn|(guUd#?^mf7aMsxN=>SK-ZO`y%}>TDms59%39k&*rmB{~Vdx%N*`i!OsXw9nFfslS{#Jr8ObJD1%F4I;b9F>=LJv7Ri`vUX>FUH^w<wN
BAS^fn3U)8NP8T>|A!@-=CwbsQaH&7>UygTIFNjA^JPSxw@CI!{-|(CYF!xxVmM=2->U9pxNcPKv^yI+-
7c>PzyoL3o5#6*gu9=dm*KKG+>sRcoQuLNgythLE*<fZ9$V)6F_SQ<U6pBJHgeQO>||LSIT$FMwa%DRiDOn`Cp^`MjtEvP){}Y>{Gce)Tw_B75^#Dvz-
J3~xk~lnKXB!%GA|9ZtGK1CCPwSr$GA?gdNI%(1!I4tcI}E#*7=j}x`4F@uzg>C7%Tf9iLn$x3SI0%;_*bI!w$>;z7fj)_^9#LCN`Jl&Zgm$0khamstQC!
8)PxP|Sj0GRb68@=f`dpIic!QX?Vf!y$3%np7dw2*8<r{zKNKkn1Cz2v6;Ug#sU$()!ryqkR&Hd30qPpnVq5B!Erj!hs%A`x|rw86O@HI3ws^x)gU2e2ZL
NC!IeKqa?=@mP6AUc{7+<W0^;Q^5q>z#58gz<X$_R0r<!{=<!guRSX?j5l{S`HqS2aU_^TUI?Z3k$hd5pZ1a7bC<xLa14HC*Yq8NTVO7K6n&%@LCMZ_S~~
EAW34a0?sTA;q$6~$l?Mf_+4M~8R&vBS=&NKb1Fg+5=ydvLSi<heJ1WEBT`cjf)-;+A{f|7h>-
q|T8St~zO?jiv;{9<^ILPj9$l6Sfz)ARB?xz+~E~xcbGyFoTYd=<|p;2%md+$|pn!4C$8zp(7{zAP7hm+k(aWqbP?hJsN>BY2r>`+<(x;%C|8Nzm<_9Bfr
1J9TGDVbri9l(`^rWX}lFXqTK;msCc<J|UeAe=|Kqj%o#;?5%_v)VhhIcq7+auj`*k`-
+u31}Frr@f$ir2+H>+Dlp|f1?e}f8cl2()+6PfGecNsG7MBti(;EQ}`9DARn?L&K12<R2Q;Vt%YwI6?i^63YHVOq3obO&SyvI(c<sx$v5nWhCqE<9XLwL3
@^sK<6luG<!_Prt&!S>?_;&)qt0)%k>JEFVIdgp312aCQhgqEiVT2H$W(iTm`C*u3lxX#@mc;B=b-
ZmNAYrIdzXFMNT+Q`(bVH)j$IG7f%Tau9g(qoSIXgg#hWOl>3&i`y#Hg)vq&rSUCgHz#v`znHI^rOYaw;gd^K1GZJJ!i-
DOUNcimyMpMApkhZM$hj97e0+8|GmJGme6JlHE-0gM-U$?R@e-
_A7{NHypex(n?lvp^xRorH`;P(b8SnrazT#d?I!ks#?OvY38pn_bZAh%U)<fyW9e`&b5g2v30vNgo`aQjVQc0X||JBZ^!>ZDOrPqa)KmduN^|1y8Xa+G2X
#u}PEIX6&~>FOlhcOcpu|z->y=AiI!JG9<I8^v>v{Q~?f<r$W^-
&_dKv>Z^QLx29KwGgFhvyGR@w8CRHoQ`(_6A%!jumZ5XhS@6H`c#)YJF3%RTrGr!i9WaieGTs4^b!aG+4@h*ZeFcnHi{b_FDJm8_j+}rVYbNJ#roiP$<5b
Qohb@}?m<_{!^1f0I=Z9SpNbYNTkIArCa(kKw&tf~$4$=uRV|mDUk0X|3L~FfhXZ0<6m4+E3l}R;z1T3%}K8n`S>WRGY)bMn0QTw43M)mn|+zRE6^afq^O
zcm;%Bk>sO31C%ll%|XiN~<L$>mr_T7tmj#`K)M!bnE1_=NBtRz=A`5UfBSSa(1*_m&=yx5?X3S-
HCSh7EmH=~wcd%nlS{<&^<&g`TJ?dS%etI0BNTqSi%6)^FN}$a-$^(eW1b!Q3J@(1V-
8(JmJm4wk_rx<So`{bsaazD3|5G!u>qmuA@e4OYQ3y^3}jbjO~`*F<iC5>bbU;`H(z3JoREavynmWDN)_{b*TvjQXE`6D%ch@NDoSY2h^0(v9le1l?%2xB
;}DeG;7TdYb1W&(VIN9rQ3(lFI@)r^3Btn9&Y3U~}M6>kKL`&d%Ai|L8F73>+%5<5R&ohy|Z(7R<|Q2(>%~P9;V8V&$$<naFBh)>fBkK9PMmpna6TJL_p)
hS5jgNIF52l<UbU>~3%geJe6Ady+VL;A_fDs~-
sA?^uEx3)7vyjeX=QYvjvIN83@x5U>a2GR}dbvGMGo{wqjD*&~nX08|K1KpjJ8=&$&eR|%eB>uDpQPH&}?{k_@CpuvwDnQ>6RArk(5`4ROM8VpyH$zVLL<
ZjXz({p5$@I!YR#c_9%mo5mjXVqdpvTS$@`l9cmRlHZ$G5r;I4gcV^j3Po|T0zHKvr!ckW_MK$i}OtpsLe;CInpMQO7_@`QDL(y&x-
E|PCCq}&7O)}$41{yw2tQy8Ic9C?a8xnV?gw$l$f7jc_|TR0Rv!G5WsiIKyrxnmA|2bUSY6>43LhZ;aV~IE6s&eSQeJ2C-
E?$;TBLjx{s+3eZ@`0?VXJq@)`0Wl7TM-_wi199Vnsw0rSd_;B<jcdnd19d6OBbhkGjx<<;_7<0DkfD$sA=q)=Jt?1C0MroIFl-GIQyO~p<;gu0~fKvmVY
_!2G}8S8(~o-&V2O<GGDr|#j=>R?nVP>8nU09H01fdO`A=8ELPHp#DylS-
h!<vU7ct)e_t+d>17gT1Jrq)9RGZzTyHR2I{+!nHadISG@T_P*Qb6Q67R1LlW2f_DD?tg!G*%9FNuzQ`ShkVsjWD}ftqK}+hX^j3^N(u!n-
1l@%h^{X`6D{E$vFIaV1G@b191bf|ca1Q^6=LIfkV*8E#BG+##4XBfxnS%%dFLB;Tr`QYZo#=N|N`C?G$Ss}iB0GE5y$FHH_#P=5Ws`Q90hvp&a%tC*HY<
0G%-
qk52{pC~S{Kg8i`oT5gQS>@%`UtfsxRk+wP^<KSDVBgCE4BO`Y?2roOH{g$=WblSUv<lpce8`$rOHOJP(Pi%XK;g#)gWsGrlT(A&nxfxh`;24cbxYe;>lf
_)BZ6Hr{LmORzS$kNXy8<?YxYWq`X!=u^FYXK8QcAgre3LjUuQ+lf{)*28XK>{pu8SE6&WJK}>EgtoGnR|jt$)qmYDcB$_cIh(SUmF4g0c{~NTGfu-
r0>9P{XJd=Cpxjl-PcEY3tetlPck{lO!(bLTOL(HI$qO_tY7Chc`+$@~d89e%?@<J76u$XyI5GXTP%hfwiFCZkr6CIC*TVhz3jZ|*l2k9jo|gQ9UbIeYSE
W*NXRU^uHGQ67S9j3{>ycJk_|$@$vkiK7bUO5jbc-p=Pl)-
l0Gx%#_+~y(*$YyF%UF5!HHp{m%RQu9te5WqzF>FtHI1ppy!1|RV5lDJ6*|kR+9yaP{U^BTSlUUeC7wdAfg`X2w%i?PCzuJ^@O5fcp>ORs8j76!V5uLN&+
`feE?S(+sdyI3haZr{2!MZw9*{!*3*@eFBX@h#aD^Dad#mg59e5e$wfl&?{555lRD&-
>TS#Gdt6q*o<4;6_=Wrl0gCjUQeGBd)e3zag;T4j~C_RnEq+TdO;#nN}h+|-
koFuP;ol$jZ4XiA*`qSZJ^o8<2cwQ=Ek;uPD@vg$KRnS<g9wz(b`A!m?1ow(v6Q_@d=Y8v#r{4n->w+D-JUAQj(;}(Yc@y6ytl0^qyz66o>}l+>5}-
}2cKABuQnr|5?1#vN9mQRQmr}|;lfD#|c4})Sy?vk({1c`qMNuSpgmrQTYFptF){|!vxmyJ-PHrGDN*9=2bZG=DS8X<!?vj35fpmfzd)v)JFbiH})WAu~5
cFqUn(&7Ta9wX9^6T|T4K!JJ`t{lWG+k*6O2Ksc1^*J0S7i9^(E{dk*b6G`RO|q<iB5(Cd{rXI&aY=<YsucwA-
a`a0J8kWD$h%)4Ot@6>{z{)G{lMvB(ZS#S3WoVOXQh&(mTFgY_@MM9U>;=DRT<F?d;dDJ5#~Ov;pj2DUSO{7ur!e3uC>{CWoo)xLbx1lm-
(7(n3l%ku{0tXOuSd7o#{IWi}N4#!&ksZ_LU#-
F*A#B9hF$fp%mV?PWGcca4Ya5NyQzlG;M;PU7R?BQ#pR2&Xv>v@22q8kar?);C>v&9{j5r&D2mudEftZo(nbIk?dKpLs&MYqh5zMY5?N{lkBUz85*1d{!C
loAD37s!n8!)IM-1l;~pNzy3g`_yUu_LGLWiC6b)gmD%9FnvK6m8%Vp6OmLvuk8Z-
P=u4?BADMiL?T#Bm1NKim7uEF&pn|+$*dvt$F51giv&L#0auB78*4r~D4}A`z*k!y?^lJu?iL_7bE1@UsV>Rs>%=K9ur?<lr$S4{n?c^=SF48FQRODQSv0
u~%v{&*%_M4KT_L7@89fXruUA##*=Fb1M!ql<)O_*f8*G|(N+N1PJ@R`Wp2fae(_0SP6DG$}J;j%DQ$wb@R>-3xK1)0t^%5hE~K9*17^I-
<6^4#KnUxP934d2@I+4wygPxjNNa7nmo<RWZ@OQF(iC8>?KNe!G9P64f)z=P4!avTW1<k9Kz_=E8pjE!l_3u+nFAL4%fqg|p0q_gHN*b(jWt!HbK0c)z1A
ScsP(4T>;be*m8sca*eVW+}j@?v*EcoO(cS*b2@M*4=kE8qwDwv%9v!ex|QZdu9aoK@n`K)M9h5YJdb-ef%&dQNx!F|FZm!bXr^XtMMx-Dn-tu1VEd3ouL
M)62_~z;HZEw4W|n6=*JSm3+5uXxZe$$}%Odn?NXwv2Ni?))u@_>5U$z4W^y6Ve)lr2%8Jbqm{fDSRiG>yVY9ku-*<7Gw;G2Rw6D2EKn-
M*<~B^h0zJr_O6@7vBL|qR2Tya@XhuQHs72Gi%Gk113X?Th6eNaz$UgB{>Qq|>Lg#NBfl0}$LIP-@#5ZC>y~>A=GB|1r<9X4SKuz&FZ{tD?p3-
n@(N^3FNZU0ljPEI0oq@gOrO9g>ZXK5`v(g*`i(lu=*&{=vRWJdKp6#(kRt+*oVNO~D&{G;*}8*T;WOx>n1#OzPF6hjEjg8zjUG`Zk_FKhXm(>EI4osH`_
szM4Z(BtmEM)^P}{*~UQ_Fs?*U(7#p@Yu$=GT<XUl}n6zlI1NwU_0zTzzOO^ar2<VKW480sEUc_)$Gi}l)>Bb4QImFTRTN{-
Na(g3ubUt*)|w{R;Tt5%F|N`rhZ+Y;zTo6>n?UixHw!^$W+O@nDIvmLDmF7an*gWSSYP#T&p8yv8_QCmnNOhRR}`fxitOL7Dz^1Wth6x0%6nbb5kOx`Vz7
0IO8q9>K?&Y`{iSI8sZpAjv36^UW3wR_>7;2bxVN~9%C#W9gYrw+ZYU4Sj<1+r5eM#AFz%@^CxRu92k>NYepFqOTH#ENE1M`((!Q!y+_NlqhQ1^Ns>F*f7
7c2y&fwU9oInnV1~Vu9x}$pe*w?tMFJ<Q1O{zC|x#y`_=#laoj1(8n`}d$NIiuKGZKLl5#Y>TK%*&Pnc(g1%Bh_s$M#f&08e$j3UHC;4nU!T3e|YHw|%+L
u1UYh-RO5*`*1otJt-mmV$j?dq^29b{d`+ePk0lUBeh@?f`e<dE7YT|<w8*XTmI2Q}?8Ja<Y-
c2uq<yxt7*Cu@!7DgV((+AN`!*Ft5K824=48Tuf&n0?gS!@jT{PQ_#RYdgfIOAXlz;~#t*AA{?N&GvfF?dgg`v-
u>Pmv@)vvuz|^8j4qY)9lgGT<5%Aflh}R;b?7vTu3sU>4N7q5YPS>pU0-
fWv7PR(jv|iFfXXGu;_A(CtuO(U^%`e+?p?krJ2qq;QKruH+>s;cMe591LHS#7XBvOH}aRzv{bXH=qO0=4||+GFcN@Yg}%}W{v<!m<G5^WPWC?i9cXTx0W
Eb1dWHx|vNsx|1y{bxKY$xy1&%|Ng_oFU_eIH)BCoLbo8QsIfS(?cqeRCwOQfn>*-
(=aJ!@@11*}{20&A^2WB2H6k%iAD&2~E44Mo3gI6owXka%nKtu&erOItyA6OC?)F2r`FWuW`D>%xUxOs@skvXr!2tTMTSV#3daBf*trV$=Msh17+13GIY_
fmX9mfK^%#d5PS`UTbd!A6SAkRr{j0v@7uSW>r+f>@K>kFHuKaonN!w(^K+n`V!Yy$B4}6-QYnQ@3hsbl6tgJWGr~9=Yq$yc4`BA4-UHoJ)=$VY-gj^GO(
3)a3get5yNlW$BgLMAnk+8!?(DpaM#bV2Cxi!m(+&V5nZ0wdPg`<>dMAT^KlMqHI9oNLAELHVQGI2RsgI4i_AGxCw0(3ScO&aT_i9TuoiKD(c<b#JW@&*J
LZkxTl;A>c35azm(WK&3!F*IXr1^`mcyY&T3nb;fR%A4beMman)4O{A6=93qbFi^?iHQQ@o1XV#~jax*qMd<Ra5(nR>^6u3Qr3^<&~Jm1Du80TWPWKL%ys
Qc8>cz{SDkJG~C=~691+xgtOFQC|x;6dW)1!Ug6=zXd%fj=1N`MADwZZ(G_$iTpGU2i<lYtZfgQ<DLSWB-~-
%Fpp_%)8?awp&c@UCuo5oL8;DL^eQ&k39@kS_$+mUP>Q6m&m$=65criT2!;x9)24%gg*!%SAg7Nlq_5xpAKKiRdoso(UE!X?10g;su`E)i~DF|Oja-
$CDGrt~aPhQH!gr<6rIp~hSu8V{w+f_6~p9{ZgEiN9kSVn=lZn3xEl&=+Ck@ktU@OPt2_&arHa1MJKGo1TT0WQuw{S|4lA?D95kq2lgItZJ!#>yA_CT<eA
Pj16WWShAFUj9ElTPrJfOP;}2gon_a$rc?L6VES&FEJ*sr`-
jU$DtE+TT+mWl`ZvOmw<{QDSAgb%u?x1q5emqG?DF}gO>3e%4pYd22%xW#s$?IaCp=R($BB+FnUX};DXXEcQ{?EOaaYdFSO5Uji$z_bhEVzUG|vO1&?N5J
#qJ`NOcP>X>oitR#@$WwrRh@X0!wJX-D}0Z6rKu??Bn?>G)qMo*fb1V>ACyl1XH-
*2*dNXJt2S=xigMy<O(Hz+a?|+t7DI>=Z1t=)9x>%MiO$^!BEL)7}@WIP0w46rOt??J-S~uc&o#jR-
T3!P#m*Rx6Sl*05WG+i<vO86Tl4>H+V@EEl=TMM^ZeLpw>k@mco?_+Z^egJV9hI61SDBvQfaoaMTi)`|txbb`Zsc(34lYNoHpt%bH$!dXD><4JUFXatW))
$GeEW%J^?(&9o}8)W7YeEm<+mAJ+>s=tW4@{yj^*1-
9xE~zGT`){Ie@rcb(YQewZJf$&_MW+5ft$;>5ziT4FA>Pv~a*p0d@AT^IUZ^Z<?VG_Z`7;a}bwtmrIUFRlaDG@H!8qrMcG{T1FT^e(l5OGNK_<A%{>lt9g
`d~Hh^|zkyd{u<g~?M;k4yn?Wv)K)4x7_svI~Fmqg2ip0t@Z@+7^5WZWa6gnmyb%&1$4!=O(Cc4@JX#+xR@uf6Ym4;n|LJC)j?iIG-
v{gBQsRv{2UE^1h||PWr`chKKQ;ys146d{uXmk>L_7QS{jMp{8uSo(P8;b$OC|9Tnm$luLLvpC~+xx6)IogqUZ0r5bWI{~M}_4s^HhbK+-
*5%hYQ$=ZMPP<k!cP#wye^3ihX^wY3nWDt}{2DC_fPe0gkxSjNnK9_H}&)pot%e*Fb(RG;J><61fO(B)l{^%Hf!Disjk-X_;g(scKNzliFcJwjnD%V$TCs
*d%f)2e9mf<~^mDbQsr~`tP==QYTBBPj!j_Dk9gp=^oKmnSN+=mU&uaX}OvCmRX<!*W(tjTArRiV9nlGrh6f;;{QrI0_|P4sQrd?q{}GDJI0C&qN;HNp#d
hz*f9NvlLJc|AL)<RKr;WO`4|>~!}gz*h>Uwd0S{-
jPC}g20(WvFI6krOldNNmxgy|84#sMQ0h_#?eLLrJ31X$+m2V8fp`VnVFL|+;Gw`G|b#k0}V4XQ^U;6Ol_E{;aCPqyQ=|dzx(~|)8=s<Y39zk=e&o$<c4<
$+sfAK?ZFdJ6#PG9As;#@4QAZf0sNL-iMBVd(vtQf^2Uym8`eR+AY|C8k|9!NX^7pyx0&rVH^Up?YB))mtrc=Mc=Dl{sEz%z)+Lk?74;2gzHo2zNoo~7Ej
9|LcVD%qJ<u4DUWskf53rf?LwlMtU+*ZVJLkw+JVqa)T-P<FRbV)c(<j2`VyY@2br?1VXf@?pc1a~CTc+#?Ck3B~mPQ-
i6lR{$>SxFa)fMH*8vM*Ttq*2{^f8oSuRI2|#4=wS%o6ErwnWX-XF&dYC!K>kK+3t1St?RTI~eDRyXGpA(e44SriOTs)|k|j7b*K<@3ZH@W@v@mI;0rO;p
MQ0-b&fQf1(O2qIW@$qkp1v@-
nA?>OI~n&{4=@EQ`1Y?e0<oa+u_n=7ZXOgsS4bbXB?_)wOOKM60Ug)&33bL<a)NY^FbrU+2TvOGa^9dnwuhyo&xxPVJI$O&u<N)>=RwCbRV)wncs|J?KMj
d~J3%QW*Va?#5+6-#W)u(NXSicB*+5bnrHwV&Kbo>l?$*xoT*P^c#0&j#8{TsG#NGs)2lL7wE7xMQyd5xGhhQP9b~9-zWhH5oX#Y-
Z7Ay7l(IENok9HGxi>^N6L#1&To2csg;wRlu~H)3_9nwv0Fh-
y15{HSlTyQf_m70))B3ayciw!l;#z|W4|@{p2xV?QCKGGQr%(?t*`7qxwW>{SCLDe=h!26vFeLaN_o7G{=#eGZjdRy?0GD%Ivc?Y@&tS1xABO&3C&Xbp^>
67&#IQ957gas1MbLM8TI(%NIAU8xTD4;R%gG$&M6VkVB72^;JvBle8KtHS?P5ssJB-J2NNRCm9p%fy$!cl-
?3ZLKAfEH@I|)AeBt|(U15LX)!~YGZR!qI1QeWfhj?p+o3a4zD<75}^sn_ZFC8h34yg$Daw_TryxaI|d7^gEYQpvS1$0|#Q&Gt)_%SDJWDdgqH*kcXRIBo
Vpp)&BwmFm76uqvyAQS?BQ!c4|h_ev=6v>O{DMRQyqm9}iT9IUo^NLH6fOa%?F^fhxibi&#+tDl90?4%Z!GG{;9OZ|DJ%QNp2K0jJY!AE`t4Q6P0`@rGBv
^^<O)Vl4$z}JY`dHf%?5vHCb|L+>>zbPOHxKys@PFY>8<1FzZ;BfzYAd6(41p-$i$NpOE|c!&He3L5a|XLlo&>(I#Zm+IL3)oO5gB&{kDqNlqJ{1Lw7#+-
yfW@rF+q8c*2x`IHB=i-
k~%R7XBH*Q5jdZg9gUY0?7p6V$XL}YUW>tEtW$t(G_T^?k*S*QsUxyP>T7o)t1#PHsx=7?=a<ZW#E?s|3eIk=lYJSlgt<IEz6q@hYDQtd&TsNwY`?!1f5f
|Lf2!ShbLkN}7HNbIf?t;Cdx#%DqvJ#gu4^~>33#KnBd5@-
)DzTezhIxGUFeP|sBS<<S<`TWITv!(9ncPz$@`e8tOA+`K7)zD5|LBkdMG{g5%yS597I>J@9qz1J!Gl|Dn-z%&{%Sqf20k(KQW2-
qP@+{kf1v!Paxa)X6J}uLe|i$C5hAG6CWObopw+vX;<Z;VM{H5g3(T>xaA^$LNQiD9m}4_E@zKGhbwG8r^n-nNK`YhSK-
y#4bh2ri}Q%PQVscS@&j5!M3j&6DQC1lAFu3;@T>|?KsC%6+5n`B=CHR8(e|XUvP#Wk=0|%ZUD@T_GDzqTmdmq_^iE5M^yCE6%-a_JZqJY-
A&v_{>bJg9J3LI90kd$jC>ZmU4zMR`f8l}R1I%zQtn7M8y$8&<g|U{JPZU#tzasp~p_CQ;bjlaFZxGsQ-
@qO1HKs3eNHdip+DE&FmK6F&tH%1E0$LGpAT5^D-
5;F=;VihSorz_URneV{W+#*~^sJQ39q~}xO@s7Aq%Zo&V7F?N;^*L$3<7cKo^C5e>;*=ra4mFFUKlPA=r6v8f9L1bM`)P!M9)cFG%V0Tgkwsw>Zl;<&p+X
*h(Y?thcYM(ZHQR`+HPLuU&xdG;m#oQf$LByd_`*uzmM+VcT5D&aQ#TS_6hQOKY5?iJ$4&hF495Ugi7P7QX@7;szY+5xx6F1qT<wY9I+(&Na5f?HJ!_GN5
m=PXMQ@(qHRIPO!1V6425mkZuXQO<i(XX;ZE=~m(oy7V>&yr9#56`qD#sOB;xjo`F42(9${^B=n+0+y&_k|pL|T(JX#zwTN{jAxN+PNemA`s>mqH!dE$%k
Fk6Rq0uN)Zbb@E4Ci!6hB0l@q@-E`JI?7v_?Q|}9>IBB|(lFUO(I%)b&~9$=LCU<iue=s17Ac)_hK<H!<f6Vttcdf%yyUOQ<{0ha9kCDccImo-
30s_ggU&INQA#jD{Ass9N${D@7a0S2g-dKNEsyqwqfAo%P_smmw0C|FZ^#CrH{qJNT5LDA*0_!ahdG-
WcaaZ>A5O>0wUyG|TH<GSy;aR>LTXvR>6yh7?W*}Z>25zVzkoKmD=?RSGLPWre5{rw<vK%&-@r!~FK3VBMvpz0#9O_fS|If--zu$<C#DqO2Sih?ILRP2CV
!xUW^1&M&()sCmgAjcN3&@x1&4V#rHA`e`%Udclk97J8!9DE2QzDVtSxM~{}Y=-lKIlq_3T;PD)CN%-
4hFtR_H088f}ke+5c!i<7?6g{e^r_nCj^Cocx0#(WHdcpyv0)S!sYSr%l0O(1H(=J<dY)IU8Z^)PvT2-3#-
j*C?f4wnhUvC2#ml+9BF0J;aKqt)p$J%DY0g^&z`WXF3nH65&_cG1{7}0{!nRX{nZ^O?WL&R16|(lr8>`yfiScYA0Cq70`8lkLJhA!`D!(xln6Q7qS2BbG
(#XKOBQsqaZ7xrx}IuJ`v<s^#16QQ6Idh6?tu7v&@p7qZHTz&o|CcEij7y4f~<9MkmcxPt(Kx5qy_CPgx1s)t{ZiT1spdeh>24cRa=UF7kzQBUSsye~JY_
18U~ELsiI?)fM~X^Q0wO8Emah1%1KNheQ5yl$eTwXejJWD)^c+zg<&rNv5Df+^@|s^5Hk;TrocIl$J|W_}t{Vw0;26)8O|!B<g7M@H)4t^@ZKjwvq=<K4V
toC~6?@gDJMXUftK8mvosn4Lt2tZ6D-
RT7{$LSJ7Sh#$L+`EeoGPOZkF2h`Vy7Kwt4Ij+2+lUUjwkL~EZ~i7mjx>3s7gzb^)86cQ~nVV_Wfbc%FRi?AS_M8YI0u9!AnpyyT;&qZyQcNA^xW)1aF|0
aba-
?Uq5Ysl2B59jvQ6EA{ES}$jTKFd>#<>UwHY2g!d<xx(e=Oa0xltoEqi1maSzJvQl8;WzuH^^YNi8L0ajr?j3W3XbQ7AUW_o;H`CS$_Gc_A}fiSpx&<XWwV
`U-
+ojJ7PhS?k}`F@P;FIc<6?a3K~d9@>UKi)$Dz^26%7o`_J+Ab_@PQ{x_UUzUw?m|428mnz%#YE31s&p)dBI=5@nnN&E;oZC1mFeXZD4xdI#GYsbdwvlO3v
+*+Lw4}7qJT3xHQekxc?3=3CAd5wB#jeXwqxy?x<H8bykv+`Y$0ICiCg{bsFxuYE=3q)t-Z;~K<vCF98B-
2fysjO9a26&o}XjcsdNy<f*!HM_4Ev+`umZ2r)RBb-liGO$7k@bd9FZm9!iI}-
H#Ui;B?j}`IGqZfw9DE1ZYp=qGv|Zwv+KBB%&q0mf$&%?Zmmsgwm=%s+1^)!mOrffgDMmZBR$6V5L8-)SWhS1chG7>rnw-
+6YrVl=eNMls_K(Qub2I^E)61)S<QM1<We^)+j-
g)fzmV8iB476%V=b%{)><#Bws9|_EQxd2WE{(%g4ceo@bSEAdp<#3P0z+;WvwD@P#1GH<nS7Y^Lt_<Rh<Cc9=DY@mPX>OBtiNlXIIy!Ph_{`@9Igi6#wWJ
4V95rvjIjKeub1|&8(GJCBV)Lm5+2t{RrvYIc%uEJR{Z(qK6Yaql~lQl{vx-dn@uBG23V#v65wwucC@@c4Xm2^?#*&;YE=-
+CpQk`XF){AMrQlEh0j@=}txm<Y8!+vlFNy+2kblkhJtoV}tw|1@~X!?c>+d%;sh7ztp09I-R3+WvV{LxS$4{(&iMKlb!BR>my_`-
%AseJ7}mFrXHrRVZU?Tw~j3goMg|9%d8{{)BOek<)yNiZ(!{cna37Jxi-
QYrT=4nBmp1H^X@Whw%nDCfH@<l)&!N|kLhWtvUQ8iBp)MFFipM6+xo6k*}O=ndhQ6nKT*{29^|FtIp1L4fthYKoIDA1x7(6jO;3hwZvkgSd?Py4$illp-
k_4QFI-qUOOEp|bS*B;()C?vR?JzN-
=4%i;w$cl)NbOU@bm7leLWiyD62+9Co({p<Ce8^S##JXU^Z?egYjs16Wk*eBaVJq*~Hhg6Sf{n1fTJ+KrTMavjz6--
%$hO6Z^}`r`L!dNLR7hcqr_ws(?l=nN77U@x6Ht*e~D2ZCn9ayy?E*m>N5T<qbDS1=S+lPfWs$0rclMKc8qHp!4+4?17vTt_z?3WdBPz>z<J3sdrfuaKl@
Y#twVpc-
^@6;sr1ro*GqnA=v*;Cz;iVz7_qbtY<BQm3X@McRB#}FH3!Mc}J}fakVlmQSOC4Kt{f0^bF*P2MV9>H!({};w3yGdWx4;G6hz$rJ?)y5ASSHj88lHA&+%U
$<B9*v)mKX5Q!bbcEVnlIv=!?#x(fUoR``Kn?>g7$K~sCZP0Y{Mykh^6~9CFY%Tcu`vi`Ojm{_id$1+i4&V7ZqO}+-
Rl=F{)ubKwvg?|TY6(eQ8!b%E;0%#AzBS-
K91?<r6^(@IVw(PjWikt)_WE>n3>&3?)032Lp`zffxXyowE{4y@J+v*M4O<8MoN%1YGbJR`S6VJ~3~zOpf~Wg;{06vX`+1DsS}v+BC0il$cb%`7y>^N|N<
O9}rrqX}T8qx3(?mg-vn;2$rz@%kzLed#YB;-RpOTrjbc<P|{I9@I{+zCi96?)@c>Yr)UV9)@WnfA}p2J_34@-
^GBrJ;)D1>42DrG@!_>c&~mOoaUmEx5@;r{M!7lbpi29YBdRlniY2KnExuHb>M?{>E)hpVAA##*gEsVk}joAI?6tNaQ4qHVaVNH+txzAdwMo(I~WzU^$5`
YXLaYLMLV75EyXF)%|Fk;5vbkD#fzn|)PF56{Avz&E-L_7M-YG3-#_46E&$mIwR-BO=XUvOma_&^mEK{mPy69{fL+PDg`ARz)d+PX#X0&3K;s0q!7=xkLL
)>53bXxxB5q7`=2$*a6RSa0HcP71<8h-}Oarqtnnb|0&4n6E?~D?n#vXa$+NAwD$UC`5T|eRzNPMzg=1+>02QocG8`oHb=LCf!Q796Sq?z(cPv@wo-
?d$9trCe#+ZI-u-!MIle?X;%o<>xSDW^zJ=7uLHROdk-uyE^+8H3Y2eE2CHZ2H7sIS?WVEwXU*uj5(d2o|$CL0oww+XSrfN+fsd86;&c>w=WbgE|s3~ucK
k~auGkvt0C+Z~?m32;Gn928A$JiCVS6l7wK(APHyxm=`l@A#RL00h-
3iF)2zivs6JUFzPtqaGZTKZb`llTdFtW)fWyFvSiQ&BgvMB1&)r?%Z)Yl#~{*1ia@pajFeDqFP?kO}=p>ypmyb~0DnPIT=QJz@9MRyoJ?^=^6lD6Z&UmM1
8;LTTuo7_a^vjAu=qy^t7wiLwO?L~em^@sqQ`$gD@i#mG9eA)=!rI1N5a)I`!rZMs(%t@&`Qk^kJSurG^?oYX>2FHcR-X-bket}md8nMx1zUhER(6B1aP$
R%~WK8iI6<QA>;T5=<`3~$fZ)1{sak>;MKT1WFddcsbUv7{6_0$Gs>aNg{ZHaS<rKcj5UF#RXE`!|Sj>IL(x<^?v<D_lh0>2JexhqnRICN~>RU*j8U2eKg
$5XI>~?47%iv;s2EAFLi-BX!1ZdQL{Q8E8P<8-6u%9sL@;fWHIF;twgmv)mjcvVu=1R)X^`_>zmjBD%!QixL%|mK6PjiyH;id-
y1y;y=WG3@!kE#UfH5Zar`=Z=!O*Y1|6gsm*p-&)i^Zu7wbaB?sL&#iRDoU$CF$OY$;%2~U<jS-
TYh8cj>jHbZB}t$X@f^dHLte$07rethz8;NPVmlqPmYoM`7`4Zu6u-*<`KN&kga4<~v`%Ui9Fsq@8Hlp8%US5a>`w~>m^%Vq7VT5qM6HqdCzz^|pbPKsw-
YHrp^>{a)=v$W0bFIG-
|3q6B9{{l59|D5U*+ua6MEwwXu(+|Ur@{HrRG8#$BPvM`V<w&BkiRB7Q=m5RJGbBD_f8oXGQt~2tRd0dHN;BAcH;=tW%1heIv(=)0;FN^-
8^!&7St;u<J0z8nKhYFz2|kSuimM_;tP=aA*0LgRlVbx_dG^RsZI2tU`q+cO4c7yGReGaBY6<#G+s9sL4Nxloq#boIJK*Wezri_FRP0k)!9-
G@9YFho)8Nf}m~{sS{}Mcyt_{`(r`9tT4#%O}>ATr3$Wga6DyiA+FM6eff9P+~xr9smtf5ji^u_m<KUL<i%5Xlt4hmWsvMue5ay-aRk*ug3pNksuR%!}6Y
md=nbsv4_=0{!K8K|505#JBK;#SryJ<WN`7J>J3TJlC3W5)86&Rfs@g!8N**+UcT1e5rG;F;}pq?K|NMZv4KIQ?Hrz$aIe*5pONf4t6qjmyfd#gEEpm7BM
;OnO!13I4>|YuktmY?rx82Nt8GhL1uTsg(D=$dx!9vX3)NH|S-
bt^3AY>j)c1*HcsPuf7*=wFT}zZD`m<40ev4AekS6eS9U)ZLK!2B=^X3!i~LOM0@Zac8tu2eOxnE%gOI)46_vTHKB_`;LUJO(V!KC4e~a56P-
(ssu{%xIf^oQb8yrDkxh>;M?3R{c!T!0mdCw>#*1X$#65=An)UDxa&@2~H>7*;Zu&el8s!ZC&1}f69hAPI56T48&HRkBqB*20Fvi--o9&UH!z?6&#c%#tm
QCI(&$fQxImt0O-
kGJHr3eM=e&SMe5W0n{LmsFRkU)yc{X93sF)NGF&;E`Bc#84~PvL{n2{y}U$uA*AoRa#m**qgl!*h6ZdV$^X7ZBg2i@X`IbXqBQSz&$!b%Ou*pR^BJZXh0
ZmhxC%NEjbiT0ow-zp~tV#x{XR@(8I2dQKN~MAlR}RGSrY%aH=oG4u*wg>2wwQUd1HyL^D$%KQy|mdk50_)Q);vy3ZFW3z!gRc^y8pe&-
Cd?hju+xBiM+}2Jo+>akiK1a*y^HF~OmiVP<j$xmt|0s+uPKo13>@BpMzax)RcBoI%O?C#(*X8<T^{e!Z_5t-
R#LL6`r<Pg>X8H@ku40+gj@*RIV=;0~!D$P{Q4^Dr)=Wr*)DJ&~mv8ULAXLFz$eHgS+SPo(lTtRZ>qbuPE^Q}<=$+)+-
iNHG|1DciOQ1YTcPATnNPV{ixs{%Yjf###YxUPk8}iuw&zhz`Os>J6@V&}$YbSiS5Rg>*No67TxD2*lkKkRyVR9`G9;3I?J;=!9H$TC?agTQ)J#JLucOWC
Z-{{WI<8|nk*v$Rm|L~+#!sCMu#dsM#DfJ>n&{cXlIfm7i#yFdeSl%|#$0voKqZgz^q_qh-11ky7_syc&wDIUQXbe@nGiWVO-
pFzD13e!2Bx?C$#2xvxa+UxsSZe5O(sw9x@i}>6+9x_3@|ahp9I!!|Ok;(_oB2-B*P*Py2z|u!;=(K-RSw7dyR-iKRyiS3RqLScVE16>v`yPh7CV(#3cM&
*>Q$6a+GCBfW2k4mSJbkT$z<ys>8$^X-
bmkZKHnmi$u~ksEWdtH4%qRuB3r3;qgkXe=ojE#Q}eYJ#5d4AH52+>dduDi`=b@14CtHj6Kh9~q5bhIcpFcqNMm`Qy_{|&5<UxDvow61J)plsHsp0`0hY>
sMBnX)WDI;ut^iMkc?w4g1K;EzdWp(uduVTIPw2gTGkgb^iL6%I(jB-upB}ye8HBAg-FnI<K+@o9f<qS>GCwBXt3S%8<hLwL9>Bab#%_%gov>&W?$3JbDR
QE`LFtA5q_crjbzeFwkLD+}Rmxk<lAg)46K(*fxejd={K{1(>n~zk@O%DmtUrmBo+X#3jmRpgYS=P&$2;_Z(GX|XJClvZPHm;!Is7y-4E6Tj<huN$7%m-
S9$zbw3>rm0*mM0DSjb))75NIQlF=(wW4BU^ur;9?xQV9&bHkT;f7o~JihacjDm~F&<qFU#lh`V`C$M9uvQ3_3ek}e1?-
$rkAIQVm+|VdwsbkPr|3rBG^pUFoqrHy#gIEdvjwjw)bWXGm3Wh&2LdWv`+EcQFJaXH?F6Wbxf;vdMSPAEWmdTToHB(B{m&r|-Ca-
c{DA_m?xq(y?FP^IZqAcnmJT{>Vn<XZT*?LQPVnTr4w4VXtuz_<kau5$U4ID`M#>;~SkzXF6R#3ici=17a&At~r3#r4tg-
>c_!UVm*&)_%RnP&67glxqubiwGUHCBd&!}>v`wR}uHW?Z05SwlzSVSH75DtK%ELR|t=#3Q2#x*<A>Q;@StN$x=xMQ4$Ufg~V>Wo0A$J9#bd1=bl&2PYJ`
nt^S<mkuCT?82g?=NfpD&w&bD%k@Hn{f06HZ3=GTJ4jinn&_lXfIIrWyVQPRnXET_H?NpW#h;{&=x7bmM+0ZiispsvR$jKtSA|vf7vN3NV0Ml?#w%f$X#@
)LB<mHM9ekjTG+v{np&{%)G92{*UgCIjizaE~=yP=i>I(l=Njak^0?hmStQKkkx{K-
G#d`CS=ttgMpC8JNQ>?OlcHCLM881TBj0tK<Uv_pJIs{tV+i4AZ7MVjTfiF3MA9kMWb1a8dMW@Mb`7dpYvX4Eo>g&z*vFJjm6YPv<3f)?RlZ`^Gi%s+j{`
{<-ZIXr3@{o{Usw;uff6CW^|K*O;v~WrDb=-
1ML+yr};n~uja0PgY{;L)T9%BplWAHTW3l@S$?p<mYmNRlrZJYXvwN{=wq3~YN;9FZqtut&S{#80)6yf7R{W%0b!x_BEtw%6S0Ift3DG!Q4{o&1S=r=<b*
eiLIb_R&f`|X}I$yw&P$}6)y!E4|+b>ZL3i|(U#d=Kn`F4&nor>thiRZ>d*h4ewya4*y#&f%K*fhl4Go9T9i<lhN(B{?su`woicfdyim(nMPo@bM)|2GkB
xH3>>4ZIt}UF;l|KtL7z-
{6~4w&`GTWZ%9_9HstwzPx)!^=I1cq0^4D$M^ZYeHIU4^268e16x3zPd3I6%z`h5oN1D1zw4+vk^2V5hmeVF8r_8OgZbq~M_9PA6gH|=Thd;-
MX(ng0*lGebOf5#z3?Hv+#p@!b6L{8kD??-I(GBDxYU?e>J<fAN^*xGWB(v34HT>3t*~;|%><^fU&yot{yR*)$=(N_WDMhuPV&SZIv9$-
@Je%BBp<2dx6^rITGE`WzP+wMB+YA}a_gb70Ro>W$Jaf|Yn~_eayS*7_3$EffaUms!a;<^<Cjzf3?`g-AI(Qo@DF&$N(%*7_JV8DJIoJ$R9zNV$hceJYY-
rpWz7Teit<^F(NxBuf46|ET$Sr;jW<l@lJ0e6&q2<~IZLMBKeJkHmxqg&wXN|}%@NfSSs3i($ThV{%WB6NoiflKl;#BfnIgh-gP~3T5gtsE??DymjWQY%w
A*hCT9t|n~p*vPdqX&K>O|XvWM?IWhG%B!8@O|5>-PV58a-xG|jhGxcrTt`YWaaU6(NzBh4OTs5tozY=8y!ma%g5D=zK=9-sA=S_l$(ukFIh9WPtFl)A-
?f{<N@LPD1T(GdN9%(c5@HW7_ZKHcuGZ%iBIb1)a|?&I-wQuhuBs-
+1ze@C$F7a=6doK?+abTCqhl|U85Ab6^M&e1TX8yP&&F1m<8;U1kskY(zihlC0(o)nXS{{U`j-
*JmcAN<pd4N8eQx9tQez%+L?Czf5utuXRT#<A+xy8o}`sl+9E@7Q91Ecn<{nW^%RUs^EG6@{|0Xwyd%cPdifljA3V>oRw1tAO7LDDuRdTi?IXgK_M>mE#~
BNEQB}EM_#!@r%7tVcB^~8~B;uCTZ>qD*(IN_7<kP_p+9a`*SMvBG4?|PPcJSOZ0G{bGXNG<~STW+dM?)tt<Vob}%4WV%M$yis7di~H)xGdpx=*ViS5|lU
B;MW12C=-
Jq?xuz{A$JE<!XTE2EON!xZlJRPixjeK4a%{JE9xvF6bE8jN^g#T{_T{?}WXzEOkSD`AqsHC5`js?R2U<iq%em4I41hPe@nsAK<tC(f@_^P!^-
<<|n>BbcX#0oiBfTZt!w;chU^>v~BS&U1E&nWwZqHmpzGZkh)vD$sC-_KS)EO-OvK1WOxXCKi|i^qczD>G%3Nuvdi=3<G~i%OA&$Daw0G3=`PlYy8_ZR_`
7_7jj(s}gQCA0gYGabls%H&TPLytyk@z@6>T5^*P)t%COY|nG?Y%;g^mJ8XI3~Sl3DAa4rfy6g}4Wd#85hA6=9#66<9%;^{>hVUO{f{9!GC2NvzUm$|a>W
DC~STe+sOn2T&Vw%$J|nk1Hg+-iv$#D@LEioT1m{SZ6_?GN*ykyb<IJ&*(K#Mb=2~>)4*h(nw{XCl7m!chLq`D?Q0ShWVX&j2QdSU+O`&1z0v#v<fK$RF-
D&GYYp3>WxnVvuzK)D>9%s`;2}D{3Crrl~`#wqch8G)a3M$ymf39)=#~RlVD$$C1D&)2h;K9&|~KHJrR}UIAyNX7aaPD<bGV9$VRt!DAwzXbSH1!{E;c@-
I$?toBtv^EKRq1;{1F&wRlh6l!2}%H?h5BHmQelLodKQJVZ*BR>?U<ijt%ZMlVCJ@$Zt4jWZ?O)0dMK4aPDmN+H+WPuEKI$rSwF^=QwuBx!G`OKMj!QXJ(
GcR$GiJWFJMK~EAMGQ%6@Z7JkoQvLL}G?_gD=lVRUnpIW3hQ^05nr>`En;@U|Ev%4VZHo_ZZqgMlD4u~P{403bvc)~;gZ;T!`_%WqNvwm;`>L@Vz7#G%E9
?RtCKG%=@I%QJ*!lE|pk=ou8`Re5ka1J9?2YDakwZO|rm~Q@%j4BWkl9-
!UxeI&CC|~SxkEyk^spj_bDF=w?qgO$2Dqp9lXLcPJW3xZTl!(8Bp*kA7E3foy2RI|=VB$j$JjStDV~<l7m^XV*<HvhDxL%~&6-
8(f@TwMZz7B1@(aJw5jO)Cd{G{S6z2z2MS4sUrH-LR-c8(!G$JL%B-
T6b75|nnndNh;>(5ALxod2BR+CgxdYcPSJG&10D5j`kX}R+WFQuyzs<4frSWvot1P=Xrx&j{&J<|VWDbYD(AkM*-nq|m#GD|5X^(D#XM3PZ18-
AeH;sdSf<Qnj&)8TBH3o}NN6k%^!eZ7s5hdJ)1&@rGAUv%0VLsGl*4$2J_BRZ>jA{VtRX^4%q7YkpsHZelwP!3WX`k7jjjKILyX|Ly5Q}@H3HxK?t`%k-
!i$^H=gOs;hi>2w0X?ki^)<UX5zNrsD%bAJpCQJbmZGXCzP9<mcgRGaHL!J=az!#!c_%X799~%Tdj1P6^6<8X$-
7UEjTc$0AH~bn%c)U^Hz}qXYZzInP=lw`BMRHRw&>?g>t?BR0@<*zn8RmUFLE8(y$4BImeghb!wUl3+Y5E$ezq2<KkMD^#(4n+~J!6zCw5a~vKEwB!#mO}
|w@LtGsiNMH<TlQ!)jfV;SyT1=>Ky#q+<|ZKM6??wK-nwk)Zjqvpm@j|!8vxq-
Ufcl4fK2P2Q5L`5K0UG!rCY=ST3<w*$*DLCcsqq*XYa(8D|xLd>@)4;V2#8mBG{ShuntriA)5(MWa9u8moU%GR1DDx1p<N60wwFlI;8*8Vioi-Keqnpk(G
kI|0;^Hu6VnBV_)p)F~pPeT80<ehg;^O4=i|hnM66^_EMie@pd2>-
h*<@9ugda)BREo1$Nh{%U9MXkj})8r^)0_=gmqaG{&#wEmCWnl(aLU#QmB3m}sAt2hmB;^#^$T9=grrRh2P!-pVKomp!sJlbd2Z0v#_jkn?YY-LJKK7@_b
Gulsh7ymt$PW(zAQd*%wz>AV3k_c18Y|mZsb7X?HlMj@y8)@j2GhNFHB#}RZe`|-7f~b>wNXr!+h*LtJPzQIBl?M9a)6hXYS!~uKzyzEbcTnUfNHmG-BC5
J|Ldmj<ddMA7Cc{yeE0<``@Jh5u^5Z{94PdekL=EXIP^|sZx6~~>ljjRPXSiB<X)CYiZik%a2=;@qQOyEc6Xi)tJ${~4_pXEnp%mQN*O}M0V^J5BnLLq>;
4D5<3<2`>FX|`MG&ETZz(B2xeMZZA{k*5tz{(P0T1hzTXUf2|h?XEz)CTmf^HR@B`txjpv#5TK`9OOT@*wR`?6}pW^0;Q;9<9uC>+y65|C487ndSOS6M5x
Z=||Z_^$ZP@{gOwN=5vkp+WNpCUK_XNF0it%8-
LNG)<1ZXFZus{CwR80vf>KYsv5mfTe*l*(u|^!wjb0(FF!5yunb*^v?fVxpPR)VtUV#0BE`WEn<zh&szLSv-
n!u3?T@#MbM{AbEBJj+MdPtIQU+Z~SjR%}cQgRf9e$&hRzXR^G2VD_iE<i}M%kLb5A4_0uvVaLjRIev3A@}z#u&9N<UnM4Sz9UIX?dc_n2LFP7bLs$kmr0
7O&~AemWe7HO;R7SwxH4fs{DxZ%P%1J5LJG5|E~m1Ko32K#ChXi6yaaB1MqfEh{(YESOl-
N74Bw{%Ik%8vEPF=_%Mk&8({bAsyToMR1ZDYOQ{7x=elIvL956k{wg$q6=J#`gwC4EG2`GxIR{m8E_?C=r)z9%F7}lT!jL#{ZP3C7=<Sp~funq2u#2`+YE
DAd5@WtIPS2FOmT$4%>s@?Yw2>!;i}~7#ztv9YGOir?WGtfZ>{QwX^xh#vQY%2;({bepO@`N0^Keb`wQ`FVj#SqEf%&VZue|tw=5K=Y!4sA(r*WW}khI@W
XK4fU1+``k<s5ceO03ZJR?IKTpvTfZUKpQe$$D1)i`0;n@n&bOw93SX{^0F_tDHq@;Y?P>Kv!9S>;`Y!W;2D)O>M&3+nMxs+InrK{6RgLT20iTd!S#XsL?
O6DgToC7yC83mmGF?*tTyNKa7S@l`Q2t8p?8p;gqv~^3;t+u&aE=m+?`ztWlWfkQ3QP@NrC0hHFW_>wHG&8GGSLV$Y%t$N}0*OiXxB-
+Ko0&gm*}CP&Fo5rHzrZGoPd;v|ncf_IKT#`8Hnw4{Ux1=hMnB4tE3+?3Z12h8qbwNmT<Z|6WuE{l?KFQ1nWb>?{%xYYW=UTR#6E(PZ9WF-
U6$=gRSgD)!+e@g1X?_!pys4r4yLiVPk^O>GjGVwWbd$p&$8s^qLniqfI%N5Xl=_$yXo`TouG4kEqBo;xw!DrROGr(K4fUU;qp0_;U?M1&yBdtMt7PU5Cg
cz{g3(Bhfi<OA?r(foM)BoZ-
m386IkY~q`acKwh?OoIlG_tekqt(LL1=?acrKeU@{gb59w$LxP!+sX(i>BEB;x$HX%?wT#*__^DzBJF7=)TZ)7>f4TU4#;#Ps`TMvl95aD1x86k5jwyna)
PNZm<J5!ozk=>7!OHIu5^cgt1AC<FD;k{CGTgmiQ^!DRv*5k&*-
+kwg}hrrS#7E`Mv?!8yUFn3az~KcgJHrsn~j2^w0J@Ho$JT4(TnmO|~#H(0Y@7(ZxJ$SR;>4e}RaKdF7$VX;@MDs@IH?fz)6)&TNlE0pTe3vHx3+$t7+1?
`MoR4KkTp9NX9+0p<$)$VD|OrA#9iZ|L(Y$zM7a{6%ZuVSORgH{V{W~b8I@psV1bu<tWPkpEP>S$L|6K$k@?2ouMJ}g}fzTqC=wyV-
;Xj{8WJF6v`mUf)Bi=M<!i7nziHtxr}5|7yd{8@r^PETPESQovecavzRp5Vozk8phGD<A2eL4yF_dqEl}my0g}6G&&WAbJ%Qg_-
{iu+R?!XKsr(Ku@cFlv@k{BKjw~U&;}t);!4Cy{B88&H6*~M#^Wl&?ZApVm9z|4YdR)j``7$P&-
!MvygB($ythqk+04_W^wtAy~n;O4yNa2W70kBj%PKSZKv{?u>Xt1CxJe4kUxrsv_J3|(ItKjN3<g!4Sc6zMg_R>4umHs-
=&45cwP>6(+j}&G$2CJXxQVtaZICxvOoMCS7l{XaAO&Z*<K@;W=8j-!}bE+3-pjq(0JL({>^wV%*dPc!%XvLW4VEolWL71uY-BCA<9xz0@zdE%?~);d8bW
BrEnoO6RjXm;J#`p2g5H|cOxTf83}5Se3R&G9V<0}0sCHhEmuWR?XL0<Tg%?z7V!NW3M|EW@q2k5d6soUei`l;&V%N|o@0@_Kcpw#VQ0i+ej)WO|CTygoQ
uZ5?(t`90&o!D0ylE4`6DUjT_Ey<dUMP^L@rULb&KB)EZe2*4!<b(LlhNK&N(N2Ga(C-
Neg%`zzjHExb!x8rR3sS&D}^SkC6g@+DqKWJsFJ$ugnMSn7l*nC$%9x)Gc@v5Z^rB{d9(O9jI~dP$zqv7We<YK4-mN)i{TGrdI+!@)!O^-
@?A6ABUy`6YaH2nKSeP>T3H1xdk)aL-
5GF4KCsZ63?+ZXfvX|KPUs%>mF#Ix)^**w+5TB2bRo#0_yxOeY>0zT&?Z%ZKaBqMMRtmh)b2k9^mOiYlc=c^%QUK+|zey|7ul2pTu9_a^9nK372w{L;H2a
seT{5k~=fxR)kE#%}_(V1WI*VIb+e!+;wWQ(J2l1L&)B4b%q<S$SPDEZ<MAeBk4|c3@;BJ$l}^S)RRvlYyE_mBdgJDW4ii?ex^B6kMeu=M(X#iqbn00(Q0
Zv=t;Xy%iC+|d1;rGOLS9rLfgc7ryRTM6g5`THGBrV{ae{z$RXX}8-
R_TQ(muh)oUngl|=krd=&B0AymX<XjNzmDr=8G@p^BykaABO0yFbK@Gq8D|6#d+OZPx(fse`UU`9yN&Ko0mVq9Bp#TATXRb$zuFuYO1Bhgn6gZJ4D)=_%v
RQ7fQUhW@o*S)jDC_gJ^-N4hO1)(rB6%N&#s&`UO@cU9lIh)^43$WSfzTaiJ&5T@Di_t>RH8Cb-
F&`=Wop`qwTAEOZd8HnFmcCqhp(FquJ;1lP{jFmX5!>V`=(s^yP0(>~slSPJq_ucKZ;>oK16mEeALF70(cRcqe1bj`m5WY<zQvy8cl8V#L`t#zc0(5L)DX
2112$6^_BoJ`=af=d3a~AE0t@K>e1p5tfjQ4EP1e)Nw2T{P<%Z4oj`VnbP1IBu#H^#MLH~c@-
n6@0K{gLqF>}Dj$782)KiHE7ll7<oEyG)Bf0KUhJWJKaiY~w*$%Chf*~Uw{#owOA#w?(Dq&{e?F`pLHGLS&>61qg6#Z-SSb|4rPkJ6X(zW$dyn^hYZkn-
}n{?Tk4FzcU(%OESvXdCEZIuWo$ExZA>kj9ce;Ax%%I&u+vr1qnIR9_j$&i_p3^kHg6ru$rQ>NgYr`dab)+7+^aoZy+_p0l3u-
{@Z8H9nM{$Y+fVJcDnu_>T9X%q)ezNWTc2pW%F@x)t?Ps=+KUQ~+xa9gj97bJRA#^WUtliRZMGab4{s-
N*mQh~07bk#*qx&MB33dXW||FCIswzzf(VJRJ=Nerc!JAU$Gq)Or{{t2e>(bj>|(9kTQ4!+9(4F>`H^=R71Ep7EyXuUI?&m>dP}=OW-
oRYScYkEP+Fk>%=Q`!G$Wwb2LZhE-jz58D3|+!MU6wc*_sG1js%Ded_zaSSr?z4ZZVHClkg<F>#Zs)}v_9lJhSZk|I8;x%#2^Z}o~2k^QZ@n@h><Oc?Fc9
aZ1Urn4AcZ&A}26K749pCO7!BhBRWf<&dTFLe7j<IK0v-Fj~NgNB^0xjihc6E5oo>IJqs{W=-
)Lxit{!dLqm!Q*QaA+EvlwOaowzHC&aS!>Y;5==As>1xrV>ZCA0<*gc6QqoK%zlSQxLe2`qagD`VtxeN;RDbe+D_Y}J#hXpdIk4^BXnR`124)V`vB~`t7?
<vK8j9$XMW#%p4(p=d<>^U)xt+SdaS{UlRC;)$WWe)hGBa%mJPI5av+I=Ywk9-q&-$qxd9OA3-SqaTev+(p`xIc_0npQgI2sz#GC;%$l2lV#s}>R-
z`@J&sb5<L-IcGC$La!@+6q~rUY)V(#%UovDdVU?KMWphI){!kcvv(`AcA3wx-{~YuN*DGy1YNZdI#Q@Sw;AO_-0<-*cM&33@`8atAsQPn-LJPta3p4qBY
YT8T8<GM1u_>``a}$r9+u&q7PjvlNebs0(>K_<jr8VPI0s1g>Epafrl6O2Di6eB5)<KKcL`P}0M<`9`KgLr5J@3sO*lPCVEd{0KC*9p+|S-
OeDg(cHLOFqJk}Yr`2ZRP>UXT81@-
^^dtl>&Fl0X8aRi^{zyHJ!K>1SOI+oE+c(YPNUhOf8f2jhZmMLHcHf2yZfHfZ{id`<<3KU{quQD+ys7Jnrrp4zi7`$VcGHZ<-
%CPhehY36Ql|3vg*6nVtepkQj_@zZ4vnl9jE#EHSIiP86Vh<AWybgD;YRJ&sl~s&ROnhEw!==D1~qdxFh40rf9NkIx9&7@<Pok=7aO3O=PH+U-
V&>;jH>u|0ti9#yRT}KGF{1_w2Y@5Pg?NIJUjhlkQo-
|1?~N!;W#u^gx37AldGl$dqt)<Oy96=?O#Gci;~OA*(VD_)AIF5z@oxz&GJ_{2cT`=hVjoHS`BLyHQ9zME(%Had+vgyH}eGgwnM}EKVe+<R@+mdxpN1_17
ZW_GljTLu45cPbcAY7Dw7^1(9jbL&4Y)yl-%thM-%kGWkMJ@_4y%@CDtd%|+j>Oe_I%@Rb68iGLlHZR3>wo$!@bu!kBQz-wP7wTzfx9EEPOpyH8kvocD4Z
DBez=!G_t7EUp}q1!mr82s03<+$*Ak_g1+hwyt$<WqsOmqGr^p356SC*}{NW~89@2JI3J?c!#~@F$iSx+&HN_KSZ)g-
D_JZnPKdL7S8LcwGE*UYFd$Q=QhHsx*z8(p=QrKZ(zWdHodqg*38NK08tY^$5=3g`InJH+28hCMImw_dtg7sYkdILl2-
6tA;yCYvUWhMuvXDdBOi$NzTr0zzn^ZjubU{33AXmVe|%8<IzwXJlt3geNQ{^Rjn>+0GW=z#Y5!>btPLJo0XgRJT32@N4unE_$%z8w*+%XiUY44__=&2?o
Ee)pC~5MR^11^5D~kXC!@Aq8)J9mFX3IA#s8j8!d0aQ_H1*F)r$W``iK<!6|Um!_k0hI5L@X>?T2tp6pQMzcj=AcZglt!`!-
*#<{`fZ;>0mATd5abVqOGa?0jf+tqSzoQe>Uf&;2`e5xVo*0`qBOFsDW&lMf6(Myu_7*yqVcb~tBgLw*n1+t;b}?09k3s-
^#|4HVbGbKX+9q<ZZxw4#+8cqli~hxBp4U79bX*!wgyWKY`ra)RIS2_F}G9d<I^(M;cING?AIMg$e@!240$HyIcu)x`w&vzC;$iB1MZw0Q{QFTTq_a$m!a
dKR;NR(buEXMALwkq%j>UF@X0-Oj1xVr@c)*db35@n32zzihQ<1I0!8poNT)K>^*lKhe?NTXdvx54s2*Ya@cCfiw5UozKrv8*O1-
$SL<a@Y95OMLdS~z2f1zo+(l}zRr%C&B8zNfV@?0?Vi#a!@F-8ehqY2U-&M(Q7S@?vbFCkyg2`Y3A3Q|AI}MG&r8T-ct2q1V;w?w@)-
Gw0^UIWm$b;L=ME<?-CskC$q2NP4W%1Hw^2XnOC08TD>Bl_%mgOQKhjA4SSleO4d=u;&BD-
ww+=N_Ep*FWpe+bK(c<i_dM9gwUI}*7W5sTfjXyvyqE`_09-=$qr-OdC3rz*@U3ptJI+z?U3k$T*y`)L;NxWrhW?s}<!VZPDpz_e7^3~`IT5AJT&uoGU#Z
?z8f`d6wme54#2G|Xn_d00fc8uw$5wP|;ix_2xX9de>oh7NPp<dYU1yB1G^h3CS=dRn<{>3~>ubFr7D03OV==6l1joaLGXN0bi9O7KK4IZXfRd%}_Ew2_s
QsJ|fnU~cwIomxQteSdV&qgvy@{xAX$FUkZFDgiv(9h-
@^vLRO><ZrHf1pmdfra_>cmy5{OWWrK?k#XYTZtCDhV+!@2I_ROTwUuA`<jl%TiQrmX6L;f=wEn`I0fGMEY?ACSgC{KptmRqpmTqsqIfj+y92c`s2zBi{!
z-&fznn~)tiOKX=70@vWVx?Z?a>Mg*lVjjBWS-
4t|CstP`{Y@0T{>oo<cLN=UjX{^_)rSx)4QE<n@bE79s?68PgMGb?2qFrkXzgOY4NR%BdVde2%zUiFr;DE!IU%l1q4<$v&Vk--
!|r+AC2J2myOzNzdf^bD0X526<46mTGp0&RIF&F#HL^~jG}4#*z<nm&vX@84o1I)F!!rs5n9N`1Wjf#&|J($VJZZ*2v%=X3*~&P%N-
UIQFQ?CGypkvFDn1U-KS%PjS><HM<*hEf?w8SP~+L<;0Z;v>6(8NAGR51i-
D^ob_4x>8@~74+{VL4RszNd1Mp8)yt`Kwnuy_#Ss7S`EqW&+%UN7&@TlsGHHO*i=^EIpN9RUClZ{cen)IypLFf^d@ca6mt(c3!ZT$JPPQYyKt76uJkZ?6;
7K9NyZWRp#2;huxqQ2_lu5!Q=%)%23-WloyPhFxjOK0dPAQLf!^yg@!P0lKQXC%AH}E>_&||Qz3lb|H84oGDK$_J_^g$TsSmyCI`D&Tv-
_Yq&j>AH6aDA;UHypiqn(qLirGqA8MXL-cn!Y*cf~#UJD$td(5;e#E5I)MmEGG+vU2Ftys>cCHYY!kC+<z@wo^XkG8^Q4^3?H77w7%)LUNNeEQRfoz#yoh
OmgOd{-
N+zbOO4Cng$<$AMduOR5&*Z>Fd>!p26&+)DbxA`_1R66WMb%oX$Zb@vOMX{5^DOy@Xw6va3S=yeCQ5Mv^|p|GUkHv+;H(?1Cfjx)F=M#I9sftEG{klz|TS
Lae6yL+Gnk5><=zN3)#FMqc|0s+xF`RiRy&O0R1(;u1tx&}k$3N1*)8)-J;|_&$&aw8)3NFByfC>?q$3{WhPRoSsb3^ZvK|d$>9H-
KHv^*<Sn{GH;zi>B=P9DE<I1Ag{GD;ALpB{Q~BV{MrwOtsI67aF{$(9ztK_9`M91H7{s)(`WIQ;Yuv0+JpuCo47$Xq3)1%znWZzwFO4RD>rEWM}I+&)fqg
a{F~e_+!U!mgZPO~)}E#Nc@JP{y<m;eXUK(g2A_VX^lNORT?DsvR>Q24OPz%3;I+UsTqqw8mjxXqm))F?#BD^Ipb|+<FDCAUdvQ1QJpb8<Wz(ehINrRB{O
CA)3=Y4gJfHlDR3}wrm1ULtpf}1yTF2;)Vzu#f588?|1$Wb)^a_?zZQcUT<f@)Aq96T{oe5V#i(sG9LN6;HKo!tES`3|)UxZ(%L&Y_#8?-
o13Ez?s@tGU>2P@gg0={Tf4=E|~dnK<o7t52Doh9n|$Yy0Istm6C5ZcV5MoaWgd5trB#)~;-5;+Tmrn0c-
8Uq=FG<%fRU*Eto0(;B0QfO}LE4~iBtX=#A*eB2Lk?a_H6@voq-0^y9cm~f8oRg{S5zYX=hu`Ft$}1$}V%7pO6~{_f-GKcNItEXRU)3?;;`}Np&o=9CRaN
>E#VY$@mTC+AKd-
b=d^>3uS&N{<57nhpwJk<K?PAR#NvJbBn0Azog?ZsMbbfvJwWEGK6E+ZE*%9+Lw3}R~3DD8w!1pU;z1H_*gN^W}(6ivDZVHV127wr!+1Rg6R0hFW5XH6C1
+;u@KQ<}g6`Q0VNR{YHaul|Lg=1H<sFbE;x1SrmjK9@5ApKOcV(~1ez2`3e(`_gfAVrKST4jD8|7)$*hk}MxSlPhFLPog0JlpOb-
Gc78<LuQAD7U~yG6H2qb@*<UwkY`II`PLr1Fel-K-JR5gI8{!S`{Zq6XG9p4_@tF3tkl+Xh{1M9|yfhuf#L(iB$4-
<dY#A5soRw${AcOk>~*y+;7@#e;58P_*HvF7O+qFw8#(`&jrhmw!=QNud`oQV4htmZ$vBPWA<8{F>;^vMLq0x+FU29CqRxq3wR@*r>&p^!S@jazQGzLH%^
ahDaIP(S@Xa$u^#duH6iJ_(W(S=pR@8kxwYz158}=6Qu^T5bjk+~uz|qDT%~w<SwUfkx{8#N$A-
&7=A|t7=<ca2=>WAH+DEz)!%9QV#8>Sgbj2?YFNW{IUbs)^fxf*8g`_#ksSq@ngj+$L;W1wpI0@|ymGMZ(jeb@ap*L0<n}Y^%N1BeB$pxIz7)cv=cDWwD0
@~asPlwO}G#-@|X@Lu(tKGm{jvMgrdW<?(c@SPI*`e&A?h#^Uz-LHH>7YH?ENL(2FJ!7#QMg(@P(;k8r)UZ=@)w25K#H+@XtET;GDy2ZFGA1o5Bv$9rtF}
%<z%Oi=dgBGA&^KIM(2tR+LF}b;NHK)8!9iE0-Vy6R7q3{%!QrqaB?j58yf+=<(p-
L<+1bfduSJG16>WxfMK;s`c4lk)$q0W26Ts&PA163wH5X_=!@KsE}KWSoU|T4Wah&=jMKm;7|w&9&(PnJ&XMg$*I-
T=;+C*3r{)$To%x;uYHNH*dV~K3$9cVIHhfg-<1|P(L9@o?<?G$mc5!r`X5-^&T~%e*lbf*^+eAy;ouQk+dRg&*m0Vol1-x?PRPY^;K;A%4-
*24BOVuWJ8f}U)@x}H9EuZI!C}7T`HB}c_x$m3;ki>l(nS*O8yV(ZRoRiRgt(R{%?VZ?+zl{{d>A+q2SFO))1ulax%*Xqn6@0n=goWKUp+#y-
ayoJVw}GDb8^Gl6oi>+lf{w&Z;7dD?CW+1RGHrI?j!=!MN(OzQoY9>d+8H{73j`;M-
(ddQDpz+lMdzWo&`~kTGmiBEPJCY9J^sb&qxW#%hc+1h(W{|z$P2o}Kr5NeBQ@2Q_8}hf)d1&Oak>t6-
KE@WNK@zI<1%>P6K}I;;L@FD=Z4R?ZS8X3YuR~q+|ykW8p-
PFZnzRJ=taCaY6BUThP+E8sNO@*&~!OP8Dh@kmUlbN4Bf?>pmTSFT*Dr&{(`P}<}!~lNa+Bdizbj;%@u79Sy*mukZQ7swV7W=6L2%~|9+ZOTtg~?o@%L(2
RVd%fr*gONETI~`*N2071dA%gbxQY^9|yo`W$x$V(u3{1D|p`*_Y_R&}N(%GlgD^!R(qE)^<w|=rUjz#Q6T@Gegs%6BP6B>SmfLdJTo*%0$Z84*mo7LCxU
3+Z6iPpE)zNy>vdU3Ez|9scF2rxCsqlP0%U%u)RS(jUsS1egHB+Q<_N}(vL#EsHwIPbrQwwLgq;D*Yq`kzQohyI-U&d1ZslY#7v-
Hv`g%1WIHNI@c%eE%P=Xft&Nr(sjBXo=^0!C!6mp$AOr~RE+N5!6D+v9TX1)G2oT)e-
Q9*T+EUd=y6fBb`<Le?&;8NUU3Jdh@4FV9^iDvIt0Z3^&WFoce?W(EoSKdPtrgWm&cEtrEF-
1KFkpq2fxOgNYnZg)8xo1%!77HD8PB!F<X<@oW%T?gE5+94esxdyL;^5{^oewZ&t|otA2=_yHs7SYQ+@C`|D!Dg+uSa7fIbl#W;K-
J8D8+_w2@LKcn1#zl0zkYQYh9AaLY`kKhq9mYxp8w8_36JSl3WXYYSe)o{Q|s=YYukl-Rlt$7I;cH=19;bDmKjsh?o`l-o+hl>eYR^iW=Re&vqR-tGf``)
ja|D(+4S^|#g&zj1|6xBkU@t(<&AXc5=|Pw);3>^ijlzz0qO!@v<eAh+nBp?fve?TqV!8wsh$u}yw+o29-
HwPRnh!*KR`F9+#A+e7$J+7n2O8Axehtz9*%aij~j$lYe|P+!}vB2Cd2<0`%iGubUkzp|EgKWPym%HTg}asCHR_m_vc((l?Gwx6DjdCX2E|0up=+3`qrkF
7~c;4guPxrjBCL&3i}+2`Ruf;V!s)rrI;Z)L~4N7xkKD4t&%g#MBjfmc1y%<F!Iy#82is=GJ%SwDa_+KkjTrqeujEpWV_Lf^SF;auGw$T4w|Wfq(v!T+$I
u9x#kGq)z>amr}fF$*lmRYhTH*-
u&7@L_9*oyX&`F7eXQourkfGhl;?{L1%YqB|+L9vn6QIS0(jauuq~a?x$P2Wus=18Z_GPNL1!xz=Wuko*U9ep1c<`4+y#+=FgpA4L!!|LUv8F0uK*LASI_
kd}TG$}VH#M}a2@YgOT_vY6H-H+WChF}{T;Y(CU7I#bXpB^}$qfPL-R0vyIpYQaE3F-
?7;Jw#8C2Dyy__!`jYt|)U7uCj%;G)rn9oPKIKojX<e>*#L0C3+v#0q^BG+E?zPA(8}l+?qfQdZ?78>FQSQiaFZ3)OhIR?$Nm2)@T__Ap2P<$zdM<6#O8k
fO4=D&w`uBAn2I|*$l{)4b#h$yXFQa#d5Sz&CYq~4(kIf@tdIr<}<scQQG?+e8KR&W%psDe&60CvO{X(8M&=J!!v>B(<Wd<GMX>6hJnf8*nS4jt*YoV*`;
m)r`(wI7kq=8FElB1*|-QZ<7OlWFKsnvD}mp-Qz@es&}Y#c_Go$lIGycOpj;_q$SPp7bz;TD_x25%(QaaXg5JpQ(89EgZ(196haC(L#QmK<MrO@}mK%xc2
)8`_4-
wp7>?84RJopDEipg*etKvN^c6xyP&p**(R;)~hc}Q*Zf_~JP%{S@{CUx7@0(MV)7Sa$|PzkDu+jO>jh=${H!^uXXhDHswrb|OMxOg8&GLe$b4In&bmt7!@
S|GHYkM~sJ3(0w97~~F-egPkMzr(#k^T-+SO#dziYu7`%*~8gwJU1F>%^(pu2+q3$aaF3PJ`|&r{Z0!NHvXv(AitGB-YX@-
C&2Zx4RSkALPJOe|06cWt}B<y2fz}_>=}t&el4_wj0OHljnGY+J?@|g=!4i+c~jdGKZfN87H%{(J8&ak;#=BoOw`?>iL{Zds+NN^I>PmxG<GHO9c~R=jO(
I^+Cu3Qvi<wn8GVB24HKv@@b0atoeJ;74m&J=mhXW1y~ha{eceUqg1RG|ma;<Ji`yvs(q;-
HsVq!_ZgaO;ur1s*&jZWkD*PsA0{82x?*RJ|#Yh$SiWBTx=5W$W85-
YF^Z?5Hqtpk`nOndz0UvRpwNso`m+3z#RYJeY4KgwH2+aSl(aF#^IGVPVRd&Vzt8W&(E9arN_GxqvW^GNaV`4x`Pv{gK5sAJhqDtC*_67_&N5cQ%mwW|V0
gU#9U@z2Ge@S|JZ-}3hC2yZ_j!ls{<yQU!`^S5WWl}ELY2NqjqE!tzA$vR-f$H=t^up%itz@@yTqH!YBCc+M_IM6%hHseHJ-vBZufl(Fn_vrELvJlpmWld
t{^W_^75RwQM)u>c#x7o(=8J@l_1fK}KOmR;x19rc`hA=(DAl8gc6M_aPvYbUNZ78lztR+OLOta<4LSX7thRm_FH}wRGB|_Iq+#uzRtD!K)1d7;6}7~v=p
--@GP>T-MS-=bm5JBzq*2{A%zW_!*%a1<t%qD#PqCTYF}Lu(&V3^{@N*lR-}rj70A!AG%VFUoI6pMqr^{X1IcPr@g$!LcnMMDsq=nv-
w%Rzp3ubs9;B3D`z66TkzjP!i?kyZyVTZs4dCECqxcX4<R*^-|&XX*#KE_p%Gvi-
^G4`HZ1?SH~{+%KRJ?1uwJOzS56Js~+$NQ))!ikzc++Cc8Ny8EFMxKPec60Hs?a-
U@mR`s|OqTafV;)wT2r?ZjYND78EP*3zBkSRx%$vGZ!QZ`&j#MFMt@hAX`TMYq;j&^ryd{@<9`TR76E^&xMLp#YoXM&WS=vY7?&v6!f#&az%PJGo7qg50S
YBV>%>Fayi@o4c9Ybcz1W_GZq2lBWDb34kKjJdrT%q8>&ZKsclf!rMXRRyqJNHaijb}qb>*>k#=P-Z1FZwx&o)JbsUuboKzvC-
$T5TF$49<&lz;;T7UHyqrM)NFiT-JcIsDtK%`9?WNe%2-;kRvjbJwUU)8TgOk`_>wB1wUs#K?MVXpK+Jt6i+VM#{5^G8`Ftda0XuB9U!-
aexw$=15Z^cpIF`GX6Rh5v@Oy;<}PastkkG)1k0&a41Z_WfvG}uAXROWqe9h<Z^>VIfAHLxN>e<PtcI!JXWlM)4cF8+i8Q;l$Mn6Bzbbc08UH}hiByr6FC
p?OoEwi%ohUf8poVDO`F<G&16*U{mb)mJE1U&WBSp&&hKAJ0MLd9W+B^LkKWq252FCXnlKjF|=@mcWC|e4~+Qy_H*t8q)3?j&u=?-
2mE!@ICj^z&3rq4*o{lz<l%~8vOC#st0Vhra;fOk45c$~MR8<jEO`HIPK1ojLI_&eH{zw!SnuE({M4&2Y)kQd@4@GTYtGkkCcKR-
p&$jz8VY@2<{s%_UY9{_QF8fzhQc}qk#(2vSrZoS|wZ7RP2{N~k2!w+pl^Wvp=tk{4C(qwiJoCD8*z0)E+A0LPJ;5N|`bO-eB2S!$c(`GD5!Z&y;{|CMVe
7%>WX=I;W*@{}*Y4H%FkAgeN!vNt+z~48@TMpdeMe&^Ek)jWDF7BrufDUXAJQ}i9YuN?#8Q9fh{gc@+_7x2U=ijaH7~TlJuXWuHc(1e8tf+P2B4qIAx=Me
G?j@Bx7ubHcfL&JoQ|2d+Svk1__C-
<D0yu58jjGz5@CdO|zL7)2Z~5=AqbmlD?dhSy=1AX4w$(VU1)}ZYjFgcI=P!O1j|7iiFDEZND;CkaT5J6&Pma&djSRo?I{s;5W^^hrh|f5eV~X+@Nw3&%u
7-PgvPC`y3ZjLOKYb>jLu+O>+hlI%gK-7CBMI@}(!cPoaWQam|Da!iJ<m5_7`AlhhhiXeF%@RgOJUc((NiB-Nu!i1bUnTcXXcfpxN=Fp)utF*^<e0(III;
TvtoOLzi}`51eB0ZdS`(kQ{p7t240P=r8?`Z7y3T5mNanBn%#I6@IL<uZ;Va;H2D)A%l`mx$xhg<`|Tj9M@p%KOcN*@OX=oNGQAq!hL;7ukam_3^^)(fGx
VYyfn6X4&QaHBe}hNXE4P_V&^GHAlAjB7l5B=MQ526$zRxd(mKdH$5%~gK>o?6pVmDhZTiA)_Q|J`OXytgP$UC&#8Y$`nm&ys3A}|S+pF)nfsBFiB%#hyQ
-G{p+++e+MMmibK5zFN^nB}JOX0(p-v)M_{VQ*ta*lgY^`3p~sT_BeDIm0lQZe{;Pb3hNMjx!dm^<3c(Z~?Mi?S*dqFYn9$#l`7jQX~>YS-jOny4uq*)cv
6l&96?g7h%Oyofg*ehbx40d7gOIiPNE9X|~Ycv=jJLQXs?KKCo64vh#^L)?FZKf1?*Y`Q@YNN<2^7f;WRh@)$6a%$Nr3nYkNh075c$x_D}P=gYZqiQ-NAA
~1Cxqdnrgh%(-
+k!`@vTNEe>ox}~n&AyAG7|lTH>N&|?wUbsuIgY;%8~BW|2Um_c$I8d{fgRPKMp1U34f3uP^I)D|5^lrQQ*QIAKnkdwev%KuEpSn?&b<u#*?-
lB;Z6PlvbEjYZ0R{o59k%;Ixy$fi#8;4aZvmy=CU`=Lu+`7B~oCX-
B(=?H^ry4z1|Xh2gA&5(4qc@KZ>1k6=n0}*YLj$5^d~RxGU+4Jup#e=S^olp|dz1coTk7O+5;Cy$<v>TN@u0#UL;CM%~3{_}>6$rXDFncDOZswtVMyv!6M
)t(%StET=4ytdJYu?P(b~W@YBgX=U9_?=QB1V|lHb*@-s}N*P`*P62apHtZADMZ;(=c-KbB0s4RDYQ6`(K-
~hZ`EZiLe+TdI$2d588(zH!dF&>WFCwenga3tJ;Op!*>~w##uUchfG>|`1PP>eT+B48ya2F5KXRrr&F!<<d@Y(VE#R?!Me1iUQlMIc-CeKxo3eAQ}G!t1F
+a1{4l}V@Q4`iJ6jXem@6U_6AtOkC^|7DNgLIdPDZH`lwqTvOpI*(H_IxW=%usg0|E8>r`{cs)}0Ds5PzKSA;(I4M4UqFw1Jo52}kZnJ~8L<Ca&^)|hLQ`
HDI-q|-
Mzf<Vq&@TWj!4=@?H5{ObPp8}HQ{X7GOm{BA6$aR%ERa#cnAM9U+c@{2Vi{9b({DUna3JN`g=Wm12EVsTX*5^s^UdP7j<v^D$$D`Ak_lZ#7}k|QVrT)ZS+
rMfUT2N>MfWu{2^zhALc*N6=FF!*rNX2d_EEEdFVVMK*k>ro`{qfn+*eMcN+95GkRXoU&H6|_s(`W6J!Q@<Xe)%y&J3pXT+|MULPw~qY74AQY*S2Ur+ys<
#A(!qvR5~D?Ulsq0wlnQ`cNAHL*ZH18$eP_!JoT4v=NaHtl10wfPKX4xdK#=xsSyX2u0#uCS-
Df$WCHK!-8K&Ok5VvT`N3N*$+j<RKal^Vc`_bE{VJ0!Yz(LnV~oLelBQ8wSV9R%tEdefV8;gI)el5^k^2zvxx<SomVJ5M37jMbz*%l--mH4mC#8W#C`V7F
&c@cd{DGgGYIy^W4)R@I$0Kcob&E?T{UkKk`M<a##fxa==PtE%nD_Zpt7rla`Onr&E=4);?6-
9weq4bNI2;Bz_69oOS4Z$V}HJbLd<xRy`N0MsJ8<U^q@zo;#m`LG=<3fq(y+H_h;gx3g!lx!!$Z8}vh#3m46REY?2g#>6vK)QnU{i$l%n*GNm~j@Ixz2A;
xdB`e(jzoISLW1x_C176reCp+5=fMi34l@X9gUxlBm&G{JZ3FPUI8f)RR?WSbs58c=HXE{)}9iQhB{OVJKvvCcR=^M<VsI8o)=7GD(F^z}k(1IijZRq|S_
e6A!yu{mS2^r(G_Uy!8`E|pqozzR?q2Sv&8-9ZqST*QRtRk>=T6;EWiKuKi-
E0v(h6~Xx?yK}q{Hy*uy^Y`FYmiZC4%~!uI1_DebXM=Brg0O+(eu&kcvPei-r^iZ@65LB7!hg{V8o9{oAF6-
>5PkM139bae3F&UJ^}Y!O*stA8Ov@B{nw|aA=0fYXsA2^e31fh0X+<?sp6hqN*h`?cvr5lzOV!~19c+5s7+vw1AG|SF14XtpVX7ZxxWVId4Ff6li#wFPJ%
U1&4P9tN7RqLSdjtxM|)D2h~dDw-(y`6+w|77QtUZ?(7T8YbRUGa8-
s9dHv_O`6ZtVRfmOz5L;&3J2f&#bj&_80*2ho|`cC|7E)oCZ0iFO#U!0L7Y1lGt^>62`)KGtIYPeDO2LFTZBCS~-@w0GYqCZV-
8&_9u501voeLq9@Dmy+7)1GPeO1jJ*$GW-mY3<YoavSu8^Ha%gChryh!sPcvXaxU0{FvVjKH(v~DQwmY@<;LW8S}J`WN?nMdcc_s(hBrmBrAEuU(;*hWHg
dj!M|%g_%M|_4>gmQ&hVP=5X(?s?>DyJ79zX-
+1N)<k`A83kmbu5>gDYvT)UL#es~i3(HbxEx~akAsV(JcGy#0~a32oWvATNV`JE78^qpJQKp?#|0Z+&mj|<-A+Ts$-gEoqTyo-_vH}+o^En~;=;XYMVGj1
ydV@vZFz(|=R--
}Gid!T>!NtS_L^7Y^r*h`nwzK7i41t%MCsTbm#wK}W<9j*NAzb`aMmX0tg0|VQSf<|WDCQY?7sg1eUJ5KZsyphL}D?rA2nLP`hy&>~QGSJtA|D`_A-
Z^iqo8Um*V|_x~&CB>kv?LuP9bv}(BtAGhO`Y73d6o7-
0Uasq^hfc@Ygnp(7wb<xu@E?+ruaVd0JM2;y5~a`SQ~P{d5hNZ@eJFa#4YfGehto{4a_6Zum297DMLJ&LJ#pqJ_Oedo#mtAvApY>1s<ESc2V%cp9FJZFz%
`7q!!`Jln>6UXfqm)D<3Hgl!HOxR3y-E;wH@`3x^`4v)Y8Ow&%)b3=5D=bIU2{Y3eN~Ht9j|medlHqY04z9P2D1AHlIYgwIksIhVyvev2Js-RukGBJiD?c
uR?udIBy3x!324t4s;(5vGCl7^fNBkr&BkfpcOm$s(?+C(w1}VW_?HH|icajrN)^(KWlQCtrA#IXbc)tp!VRF5{+}!v3L$VMpzU9PTA}l26uu!7U+wkby1
ZrGRHWH84Vy0Uko%s7iO3Q+d<anf!BTf%(E5B)Z_ca0@>H6wBC1XD2t0syh&}i<x_1Puz}8CZj{m$rt6AvPIn;eiv{>zDOH6*FMO0(~)!rICFJnC2gpOc_
}LgzUG#*n?!fwHSzC7b>CTWAueMi)>h<$loS!bt)w^nh%X9s;WJ4Sb-D5b%>tg(b#_-
)2Yk=N)Na~$_F`5YW(hpRS!=f=^g2tSwzNDSp{Cixz+u_fK1J4mH8$k=AihPj(FyKIT0iAE&qVLa#85*zMs4Km^lxFc!Y9m?R$h7@vWG`aAJC3Qs&!>E?W
E@pI5d0fufPr3C-
e(#3JlKw#5B}e*@(CK#<2G8hd{|tn0};tl$p2$b*&t{2pAJ$J<H{GryOqr+@RetecA5Nb+Bp7XB}lGaoCNw$3UL#d)W`wAw@(Re>VO*a4m8KkDw*485-
a}AP#Dsu?h38+t5pS75)xS(vG4y^c;-
_K7AAUFKVma)~*Cs5;Z*5+F)<8e$bnfcKQxrH%*4$@%PqCNYZW#z5<5ib=(PjM=AUU`2f7g*G|Mt1~;2()Kl}r?>iQleg!?R=o{akVlW#jf276uGPRcu%p
i}hT?7Ynbs7roLcQ%e_<OUYUe*KJJYc>jfG_)w@dAhvGxT))vsi=L(?jHv8qsIcZP5GN6Zir33zS9MU^f;|{0wQQ_yoJR*hOwBC+TA)iLV5=2J+OzjmV?W
6=SwiTK&_!iR&=Vd&S-YGq=J|Yjtp0`~ZIlo`Dpq%MJm-Zy9|fjI=}I7HbXc>7FDnuLQ*Asl=nLM=z9OcAH?Ph&TRcF$}j6|L|U<fjrI21Ix((=Ic?c)4G
v&U?F@59qs+VnjFgu=oR_hNL}pFlki3DAgh^vkau(@dD=!U;b(!V;uAbex&uRJiMm{0E%veI%Ie@Kv>tir7&lQ*Lr<I==#nggZj&b>OSB$6tYhf+%wgT+b
S=r-hrL&Sa7u*Jfw%Kj%<^xNFZ{j4GFn#OuN075fljv_&V^n`s8uCn<#qpQc@?*YIn5m&wVQ#ZY?rp&M<Gj*$a-51NE@(x-
GlGKP0~aCk2V6I=K#DOcH6JRdl0b0glSbIMezyr5R8Fwv3po8#j)qu3vhR(1@GiPD^0z!Xbemi%UfJ5giLM;HCer(9fG^o6uem7uP*?DkF+k!l@2gf6SDK
=;Er`Du-yV%MO)=E-U;*f!Act223g1T{3G~VGg@~%H+dG1pALs}$`}7EaR%3*N7Q4w$F7gl0!vYQc-
I>&$OEVWm||bB^0W$g8?T9y_$1r+zdgNrK<%xJ6BF&c!1&4%nGtMFR?;b2f18=bLZ2bq_80i7PdRzX6zTC);!*tqO0fn?4}VYhh~vB~DWR^@KcWaPjJ>|F
_~<Do2ZC!NlYW9svwkD{;C|oUf1P&*gKk>nCb<)83~c8^NCpm}srDuby%t&DT&<@Bdy-t_1oSn2ano@DS(g-
b2ifne<<N62AIeF}>r;RY+{f62I@1CAV)_(Vd}U$w*Tc?gm7(L@$3O;|Vf7S?!2wV!cmqwPTU`YR8@JsmHinL6G36yMY9``KsYk)#osIvCcA>Jsz1%9!vE
|TXwA9mDX+u>vrPkmoIJ!H<z!@CBVO2CYoE17vjg?%&H9F}dwDx=mILV$_@5v^0zjocT4!AF4QO39>f_N?i`*Js*;CX_)sf!_rv=n`H&hlhWC;1O_>>N)c
LFFg)kr>E}$#(i=+C(O3e<OdA!MV(a3dmSd91Vb}-
DNRf%@^JY&%^v^6&(xyu7Z$3D;zHADIAR8G{{Qi@dkMrZ=J|IdPVxwGx!g2iB*itA~$(<^5QUY?*|_A?`V_A7KU(jV-
a2<6<h}Ra*m7fe`+(n*%x8I*s67dU125=ybD53!UX^6GPhXJwuiC=c&fAlqwcFn4?H;e0q6Qw+!Hu5N$zs{bie_Fbx~&-
<mms7EJJ0KAA$P&MTsh9wZEOiEK8^!Jr+AyEVc%+cb;M*;^{9wC+z28c~54EH^njasg@6N0f(Gqk6+297B=##5l9%!q9w>kaSz?5FJ!t}oM#A8F%91%*Ol
A22kGx-&ajPlwSlof_Nfblllez**fq14kWYcCxC5NYmj-Nc(*IaaiBA_JU{BM^=*z<#=B$b<GQ$K$vtEL~@UYWb-
%BQtUxB&4P1JGc1*=jfhl3;fKYbUP&k@-
!x~t8}ZhRoUCEx772ltE_Xh2}7SZX|1J8JLw2>3meOvuk8WWD>BH9)kFddL!ZpXH7_BNXp{A|)=f{KZUUR6m3V$m=p=IMEspET0tcv2#5)%^|Cak&uH&fu
-UCaJa7M1L54zM6VwFB4?O|xdcwmBm0bePwGahW{`YHXfFw+j{tY~Gx}7_=6gN8MOpA*on(F4MEstG+|KqX`?R<dy@FnvWpM|kJFdku8@-
Kx)HA3jy$n3pul4}cNiEN}$g=uiy*FOSGf;*n%XXeQ{C9gRWRQZWs5aI)Z#+^n$V7C^`VRcjIb;{qSC#<p@gq264AHZbf}WG$?wH3@VWKw$wZ&z_KX}rap
dGBXYzeW{9?(I}8q6YZ+dmi&fk!$GxEr0oXArjP(}`*Wdkf54?*hN*HGH;fA+vDA9spTj_-
(^?Dp}tpIwX5#L)?}3R8vBoU>=iGISP*Dv23z)8THjhg?mA#+i$iLDf&g2lfGrK;V-
C_)eLg9o2Zw5Qd_Cdox|3C*)32TE%k2)Z_qe=7P75vf%#s}vzmH>-
T21XETV(E3_o|Sm^Gc5Mi^L*iue(Gloxh$D~K=X&FL?w7G9m&LVN*t)N|#4HV2$Mf*qvy%^GN=J&)eu<w%g-K-rXWxQFE<??W?<G&n2eSG(!mV9wrM+Zz_
Cbwxp7+t0Kb!ZYzbPNO%p!NB_e5SmMyc~iwVx4He*NYXp_9`diU5cIS)c&4lY253I>sdqHXVQ(@w$*dwj+=(iY`{FX}6B2;~K2-
??Takm1N30?=dj!raMw8Ehv9b=HBrd9Z!PWV@JOi1eI^nQ2j%Q}o6Jq&ZUqkpzb7_^l-^3^VI_z3iu}4Spdw8yAGxDjKBD3|{tT0}L9-
zZOYHhFo#KuFOF%IRGzbN~`4qQu{<Nqo`&J!!m*OzSw7bE4(hIo!^2KV9RKse42tY{zPFVgeMo@yg|6`p|q_xD^ui{gWU8>pTqm1YLFpATjNUuX$P3V+l~
`p2-_(Q*`7J=kN&*XGm?Ix|A$$#m-yS^{%6RX4<8&u6&@xPDE*uWQ>|tv{pRk)!Yn`cqCvH>}+>LwFe96(^+?ye^)npAq};Rqlno-
7(K>vB)Ye%hBAjZ`7nuVmJ#V=N7#^xgr^%JNDjFmTyGxwl;Ez=1L4b?On_i*#kivgj{CR=xfaj7GIUF2{xc9fpv1Yr%@zU`N)r^J`<<SzeE@76j=vnk{V<
?KB~RqOO-
`<HF(EAz%HsN__cPXKjJs_r{ai{WT^foQU`NxWv!WWB^pIrlqz_nxkcZhZgSdsM#{{g?WCdjh>V2#e7M#J?+=YKsypM++t565h{I>=xhbYv3H*$#pkHy%2
K`Dtdlo66619oFKj|hr?h7$!d-1~BIemV5GC%Luw7;cSmzkVd#u|GW8l!9%3Epmz{Pd1GI+{x6C1;a`l5;@^d#?zR{$eb6&JuuU^isy?-
oO=hC_D<^1g>iyEgQ<EFCwS(B{*!9(oOpU_Mlk$HB^9~5Md>IN;Of*$f=(7u7-
vecsi7LncqJjd=)R*#o#5<*6M<;86VZ2(1tuA$BUl9{=AJkN*@VHyraq$To=FQpENuCr`d$xO+C*4j%39LpySlnx1KGeg(K@?`-
qD2F|y**SQ~jq8$blK<A#w%_A6>ruFQ*@BhDn>5{a;%zv$+|=d7jjy{d(eg7Y{Fo#OuQuKI~o5Us3><OQnBFOdbfvObs2iOmNLh%Ig*?+>yw9!*D^0ldQM
Kxe1^!Z-
LwG6bHkjGh~^8ky+k5Tj|bx*65L^Qc2pv?ulu5@UTY%Hbq*KD1B_)OXV5);VD4?xvAIitGq|f~NX%;usow9(>7vj$XvC#3S`Q<SUN`?}BaoB;19g0_KR;n
z${pll=$qvoGPMz$kvMXT(1zoME*?IYnFWV<G6j?E;tAd!=t^S#mMiS)CScudjh@^&Km-
q<U2&K^td10;1k+G7fla$DL$0UHzW_LsqcL8GaDIz!SL{J%$@9{X{7sme+R|(~a)MP?qo%&jxdm&h-;=YHTxJ%)W<)&<J}CmPSR*C_j)z?q=K>D7c1-
LgUC#Z348O*3uu~{Bb7L$M=epe44oc8}7s43p=N0b@CWq(DN8AQUAik2k%mFE)UYLQe?#G3+ay-
$pdH*Foavgmf>$bUh%sU>wFBn6DeSb%*k^a94}!HjEx#htg#2W&Q}uh@Hl-YWFxAHwb0GXgwLV*kk|Z?oL1IBzId5)!6@LnF1_mJ(3A9uyj4P&^>8cO_wB
jt1~9g2g<8=}o~{&yw|O#)6Xd+NJIsKJ204DrBdJ4VPhcarfGj}~)|GTYf3vGfZtBt%bgWq(QN15c(}%Mk=^1UDHV7;?6@(I5uAfv2kxA~G;1gh^KTyo@X
*Y9lBe|`Fbwv9?H{mzE0r_N<MtMBD+3mOzkzk+-KFYHIAK@R;$L`6xs737$%3Ii~HPdRQ1bA9}OE!+)a&i2>;yCnyPO($8y3#F_CU&4s-
kJiem%#ojEk6R^{2Z8%L(ze_L)six6z)l0rxKjG>Hw#~b^c{zSz>ByIAh%AWx}gG4`An2)8{~U>@Io(ES;C^D!m1%sE<kxndn)_Yp}UuJWSVqHNW6C<~zP
nF9oNcyJ)TdE9`jtl9f>p-3D`q3D70Y;AL<_ZG>x}r6@Nz><6o-w9je~W?;jOUx67~CiIbiuj~s}^JU|el5fK@X)mkC!QUlHsfyb?cs6z{-
><#n<y;${L7SXPaL@Z>PUNMaBeRocp_{B{V!5$aA4z8^cg!99i+$VL4)4MpwqmrPN951|j;yu+Mo7I78V%jtbmyZL2y6sq&QxA3&Ek*Troqm@vw2}1r<ao
^vv~I$Y8uQ>8fg)H8~CT0{at~bmK6R=|C_d@wpg#<Ag9Pee8R44v^DBOhc7nV#0NZ-
<o9A3Hpo6;2uwHk>brfPL_F`#t|TR~>B&R*sN^tYH)1f@idmdKO_Xpe(p}N<xGWnlGLm1!43`Hgi&z}%+ao90PfRz^4DVD1@*Zk+XAh8J{tUn4FR-
5!U^VzNrLcX<$<LRPUT$h~5&0aL0O8;qUQd}NHhUiPSbLmE3~wQs^xNe7(C_4R>`y`gPSs3sVV1S~^R=)`C&0SAXXeEHBQ7?;ATuf04rf=s@~l=5vO}$`u
MDT)yYP9Rf*x-fyAS_E*~DYa66hWoFWN%3BN2Rq57or*0$fyXR)ly8+^2`Y2(D%%sD-pwDB=^WX5b+t(i?*hc?`=3PJ%9C1LX2vupb~%aKKyvhR;&s95@s
Pqx0w~>}_9zX(glf4ce1b%W7}rGYmybbbHbfcn##lcj`-MIsO5BiWR_ZhMkshBmEu^0S4VudlB0ieTT-
VSAZ+Ai|2QetbUHmrh^xIh5smDqjs<tCNP!@h$5M_k?_qQ4qndD)CwLGxA<Ua!p6xYxmU*1dSW-OED2hPk2?oF)6$FZH)uYF1OVi5vq~OFLVhzNI%OoFe!
)p(G9>pJI5D1p+XFvMZw<_@3&E%G+qzD-0C6)HU2AO-4<IM-G5%k6i=2`LSywUNeFp!JQ|M?<A~@*&rb&TQvb28*zZ>dl)bstr9pjqbH*y(Iv-
?8sYi6jdewA&ZKA@j^>Hfe4;K}ZxowS3fs1gZw)Y|Z8PCFhpo5Cmi7%vKBMR}Dc!2{_BSvh4C9Uk1xb0^GU2O`bM1MMyT2WastpfC6}G}=gDJ%~>&s9uk*
#bHv<wZJyq%PfONSaszS=eQ>a?AfGs7p+RJ3NA4h{LjzOI^bb-Pwfp%?7=h>a1tlWYuW-l9Ur&1(30xR&<$Yob^#xIK5s2~)bo*7_NVZ_l-YQWcO5&dcx=
V<2Gs+1;~l&LI(#G8b|s>e4CIc)&;?pyW2t^UwUSJWOvV$;ZqSSTgS=IhaChh}^b4+lC+J%|G+KmE&uuo7{{+3ohpec54^LHFYKpQ44YB<|+BhORVDMLw+
Tus8BOf0*iq=Hx!~V2^Y^4kjHT$3Q(VHL|u@vZoMWLg3QFO2&E33ufD%yOMAD&00?M~KIu|svjhf(+BB;J>eVj0w`z+p_{Gr&f>9d>`?(~EJetPJ*X<|92
k2{_LeBn>H~v^9x*vpahX^SORLE*3Hs{UM3p1)l@gz)`qIpH!x+L+nXpnK?l$5B4S%=>+kbS0b4pvpr8QBny)qkdV7h3)oZ1PyTm2#(1bU@vaeX>=V?N%=
zh1b0c8v=lz}Xo+;{eZG>c^i~cun2N}Ev#y~9@Qn1rQy0I;}AHN0PS}@v&RQmxbz;m(I+I~GJUCEY2e#dQ+FY(&y>(INH|JYiqjeO<1Eebd%tpfHOnkDuy
yJEc1|L2~(VU`yYbOFzyzIYt;hOdJEJ43j+XF4m$>uc%G@5!e`Mqt+sj-AgfQ~}(95BLILKAw$qAlL1lWCxmsZyUeEPPMok8w`S{W0B@_6N3qnji{E-
BXb5CikQd}Xq|zNEtolSn>@mC&S+zYz5$oer}75w$6!3{%w2n+@e1a!HSLn}|NEP0GrVoUi>~z4K3a#-
jpWrl4xHBge7i+ie~@3L3u&rZkKa{xif^Pop9FKfX!0VSH^Xec)P949$L$qatmkMH>_GmPi`pJD4|-<{!9n_4_z!lNJz|OUvYC$mRJQS|o;^STbG4VAa-x
m9EObpo*e(1XxH&y#TXzQf8k%cvz_a1JJRSWKC@jjDIrYJ0kNZYu(<?^LV-
8#FoN(@JmimIje1jc@S*OIYq7HQ4_SnF`fQ0Q^@IUlQjgiCUXDu~2mtIkuIZ2VybRf;6A9uEzZ_FvMe>;ZqD3itBw6|<wsI+k1)4&jFCN7v=`69Vr<a4J5
ho`m|Z-9R^6WGt|z}V|0Pw*6YM@$7v!|Bi>KE*kRjw^BMtYBsG2-u;$LThM%m`W$Il08W+BYz5&rP6MI9tPXe3f6nE#&<=G_uS=o)l}!Ie>JcS6Pck-
v}b~gdN{Zk#%m5*rcS^E)EW9Y?HleI97mRb>vAReC@q#io>}v03ptmkr++7pnVInx`dChj%)uuhNApg*AO079H`ovCh2&%6qe}Q!Z6mJYEfzs)OTG};3%%
5+<AWZF&AoJ_J)Ov)pJWV{#c#bwSxaB4d=RQ9W`bw=YPc*k4l_mG!L}=)yw`@w`>1qiD)b2(Vkh(hEf184Tn6iOPpvkuCUZb$FA-
+xm2eN`B0o)jh$I<5qsHhK^QX^Yy@9El4?6F^CFF)@>+fbad!hVHci>a$nZ%>i`@D7h2@&$Nk`rid(#XC`3+af=gADKhdj%OKiom334CbCyQf2o@H^>8w^
zCOylx*P-Fe@LXP3Mo`zVh0$Ui4BP1?Njgp9T4)g|rY+mAAptRy?VNwy+-
BeSQKm<9TAHvZ~~%{9=|RwX{{Z7BD!M$wgunu#mHACBp@vqjbXgZ0^$5@Yld8L3kS2iyCRo&3L{CPZ!ITQzS*`0Ix-~H!p~@z-
DJ2Ft^n3dY%v5!FhsS9B;2=uJuu_b*ltlL#FAaS(9H0#7f&A$KT+I{D}Mx7q$kl{Jzd|OuQ;{ng?-
=_R@I<XV>?kcu_<B*IuZ7L`BF0c@Wpct7+fJChH(N86RRk=Zq)OX<>%b2eREJ+zC@(LLU7a(ZTDpM!6a488ZMHJJ(2ieIdT8TvR73$8eTFW6?=g(!Yhj6S
LEOqE0YFWHwpomJPS(x6w7)3wB30fPr@_eUO-|&gK_sO+HzG1DYix1pc0L<gPoKEWs~44fzA*4>DM;<MC>ba25Ye@t+a{MmEc+5F23^-
Cg*e+FTz<_u)(Mw%C|30JzV2A(xR+?+zZ#*1<z~ray*b>t7L6lGG`_C1MD;`4+l`?WT}Do@N&%e*_xA1ig+-aaTi6^Q62&*U-
;_8zStfB)TTQ<IR9Ml@0GgtIbj*UHzt&LS?Df8jf`5H<pu(gZ{xrvC~>W%d62)-
oRhXNU`}l|1CBI&XGMxvb+X){>P4MG3z(#@&vjmeG|Lklrmcdhm)_)pPmYk6W(K_^JP4n(Frn%O&|+@4KiQNl^$f9Gr_1CxGK*oe>jP0N7+DnMlpa%anC&
z+(YikdA@pLAh0I$@pDXLkNG%mkZouZ?WkDz1LR&b;|G0#bp)@{_F|a)!#?;4G)GV1bK2D~khER6@#6NWUHAb$h5e(%@p;kabdTqSd}`Jr`+)V@S0iYJJy
VvYxg*#49A;{#&<cMV%n4TGQ84?ik^Hxa+6_DfV5UFYw-Y>h89Z%8O>j@X7q`Ksq(Z{#Y@ncgL-
%WaL&c0y%52~pU3Rj&3uq;qiKIY9tU@zl3HiV>L>&EkatT4yo}u%QLMx@MgTLQ$KG04l8MP(OC}3AkCi7S;AXgp(4^9pC8K|U_C3J)h=;)c%@kzc;$s-
FG6Tx1(3msE`M2WhNuLY{2`Qjq_Geb2o*V@WTD^vJM*pZ!t-0N>}|EL|^fhm5<=ZA`j>1J2)C~le@7Y6Q!HXH>)r^Gc+Cdr(0)?JuxrGtO;C&-
u|4vnWn>{F;3-
Y9w@hTh9!=yGHqnS(#$1aBJ41%BB&G%Ux1UpXZlgTW!gee8xXoIdiLuPYlVm+0F}iZ7{MkO$85XO&_+MU>axMwj81?i5^_ne>q2@>R)KMJdPuJitH0Ex!b
XGb~<24k%N>F?>}~`Ok327J)cf1x<u~MkCQd-GVP`Uw{Kn<!aAs$whX}t1WdZdn(diz8`@5<A=G_PBt%L5Z|WUBTu8iT7jG6_TX+($a@iHtEbpa=pP2P7;
;WLXR~0=c|eYo&3GDn3)K37Fx#vN%-HkBG<=aoQR9%G9*elBOZ*uz2W$}~15a3Y%+PjuPA?QYkZWKgO$e8@9;dVrg%q#oLz>I|;Q4-NuEaz2-
t4rQ8O?NDPf4S?+Q1U*hA~Ndhlv~k-
n~8G1?vU#xlu|hEIhp;p5(232P%YH>BE2v94|Yf1#AZKyW^BU`S)}H2%}GuC+ZHo&036pv@`K(8ET3&B@_I1ifA>|A$l=ozVlZ9jkYvT@EYJjo2?awGx;M
iDrEtDFPgx#>9n}ck_6VLkQvS*Bd?JeE6_RUM01derb7N!yEzf(lXcWzPxw=_i}U_hY(3;rW9>s`Gjs+LDdp(4)UI$>D4_3z8BbyPtC#}Dx4ho3;D_ulOM
n+U8!_Y!aD*Sj`FI8Bn3t7(G%fG~D2+Mo{~&*u#h64_TF-
G|GeyfScXEvXM{mBWNfNJZ*5={)?iyS=?Jc|$s?s#Y(h`igh@$L8&8_P=kLMU2?t9Jpt7f=b;1x`6I{|~Rr8dT`61oujjr_oVp(ZK}Eu|v5K?kZSFw5Fa`
l$$b%hzDaHilksv)M=K?X<~E7(-
y@@C#j~pT)nscS2R=AzoEfHL8>9ZV4|3x=`UrFQs>=0I>3gf>*e`dS9KVc*Bd;x`>2tni;_3y(~Eke+@fP3wZIl$Rs@9TEq^-
Uu1R7L;8QDab&Qf^F)}>T;PvcBye50u-jgybJQ<xy3oUW_<{8D;Hv~uudyH30g6Hx^7KE;tw@Xiz=|n*a1F@rw{$O}B-
k~k`ZDle+#9HL@^*gEw*&6U=YgxZ7QJ+Gn0}{|`LoqZl!QM2Ew?))Rd;bmTgIw8vyA{agfrV~%wO@}tbtMv66JH$VTz6SxUEBHoKJ`#zvyd@LR-
~Yydw0Us{)g>Pv|Wj<aLFQ{wI!lLh@7mAqKS$R4aW8PxI7=8)E?f=ne{H@VAt+WEvlmUPA1lIccM~*`fvbgX8&h%<X@yH(F=jKz7$RD^xu4|HsOwWs-
R#<8VW?82uNxghFsX@as!i2hT9R1@5akfj@P~$fOmu^FlhVMR-
5>EgmVOLubPk#4Pa4+_T0=&0QWWZ+|48XreYd_zdUOenLZ|r|1M{JIWTNbf!K_w1(YvWpAa(&-
j0A`N>XurCab#=%8^^=@_~j$OAr=1hF@~i_f)J$TR32N`zV9bC}Zfv`>(pW*jjChrj{eL0*ShVq^H{XlMZH7ukhs&_^sj?iHVk{-
HgAhkVN467tNCnC)!z6!09AUwk9QTW2TV6&gT))yvSUT0{Oq9jWzkf1!D`j?lOBi_5$;c}_Zt6yH?XB#n|H_AlWkuNI|atMGbiDf^xKBG{QNL${z&TFKhU
ZURRjpR$X#Abs3RN*%s2P!DD_5BOv_n>-
8Oz#V|lzRUdwxFt8t5^|na&Ru~7>A=6bWAO1nGuhal46d`Cp?}qVP7S4gu!PwV7`v&cB`Km5G#)88{cq$n@dW*YyNT04OKTR|#9xIbn>8bUq0hmlkRZE+e
$wVU%hd_m2Xz%!B6IXk;9A`aMv-
_mleX5+L{KK_RQnL_uD;Q0p^@}2=vEewj-*MUSh?9*gsez$+}wYHzm`o!ZfiAimB)}Hhxdq975A|gkbLG{eqXKWY)#Gwbd`zhD=-9`@(nn}w^w|TV-QZr1
`ar2;^Iu=3}g+5I~n*n-xt=$evM~B$LuEXfPaVgVJo0?Jt4Z5-
Ln|{ry0qiwEtMo2qEL)Ox4t`DRY~((Q{`%Y=*nh;?Rw1=;QFN?BQgGHt?^|Gpegju>(e;?je7JQ>HF|<=ln5Ur_C5+|%>vetaV&VUqI{6%b$O1`-
?L<SG6PHpgsaK05-u?M(^e`B*Cri1*Q8&G1LQQnt|BD}FqjoN^z4o28ch0QuNU_CHU}YW)&RFdu+Ja}-
}5Ka~{%)=71{E?KMi`GdI9at(Vza;cv~f8r7No15F-
3z^8`dNp9e*9rAw3GxA0QO4quz>cVn%S0PfOK#KrKomO%9?SwkTRb+N0o(4mwKirV`;mXo4*H+5IZhpOIQaY;hZ@s(BR{YW{kVb~6WZw<Ft)S#=t}T4ADT
9weFhtK4etP;y077X`YQ5R>bf;UWsPajSGbnGN$gddYA1nY{~$P&7bM%<`Oa{oyy#%e*I$C)I2`7l4Ps;RbAiBR`-
TMEEupQz1uhu*QLaPJf(w9}6&CgF@@5IQJ$8YDQQK(6v!^DDnsJrIWMzDCj+vd*^F)9P&&l7R{`6sTeOVV@q@S(o@{W>KYvpDNeb92z&XM8h2YV(t0_?kC
`c76YoZC8Ub)*fzA9=@<H8MxZ3r&Po+CT6vK82r%kIqo*k^PI6Q|)9=kE}(+DhtW0WBP#TRJtns0hJ~j_*4gZGs|V#j!0oVoi2x&$5wqQA4ssh)|?++48D
kIq;)u6BwAf4LXXAgXn(v7xa#<S?|nH^y8(L+BYFy736`b(O)qH#9h6}(yQmg=hs(!wV2MBun&hu5(t%1{&AKic`CXnw25N<EhwTWS=G7q+6tcI-
+o`Lh&uJxpuz!d7VKzJ$b{ShBV{q4FM8?KW;4|V{%gvCN1=#@G;q3Edvc8GuRzA7MZY3qS8rmv<25aG&xIC*uo4ORNDCclV{1KJbtB{o>Gj#UL;KJ&kIE#
G>I)sz>VmT9y2_MDz$Y9nEI2H$!be>J!WluLdqZnwPXu%L0OoDus=dNrIzPHi-8?u-741H1BhSFG5JPSA`O(8e@Exb)!f-
Y|M@Lm4YJPYrFGO#tvEq@Ny!wVrtTwTw~`;dR}jX*g(5By7`%<23eaQl9Q{BL9b@A6u>D%l3Jm<7fdTtboj8vBB(#+3xdN^iU*&@fU2dIaqvb<j)bWz`~k
a4Fw6Sxq;HU&~87+BV)7n!&Gt)3cR2QO}BdW9&JJ7LjB&NcEt4s4?(3{{Rk82X@R~Pp*pQq(_6Dc|boXqxd4e0BqWeN`B3!PXdSYI64~6DHF7dsF6GZZSE
SZqX(D<a;iLucaw(TT$-pzTqU>={JOV{?AqY)C}93qGWP2I(nhgS@;o1hE>q^K&K|&D>X_-UTl9{Wp6>9UwbjmQT96WJ1um)CkfGWS7WDlnO4{;6wl87;O
=+gGo;P;R8Ydxd*quM6RYS`O*d6uyOao_3Qh2#+uixUG*(3KOZD+KFEcIFFrEWt*#5wZBx0E%E`y_t%oIuIIgzpaT$bNE_=&v-
!)8od=Hjvdl5<blfQsJJC&%*B{LC-
m99M7lblQcS?JaPWA6umxgsJ8<?;wLw=Sz2#rw~#vUB8pS!`vD{RfN@UiOdEk?=o+gUE`?7T8})bQ&wQfV4o$Mpn#CYv(I&N(%oFJ?*MWPi5p4thu2-
_9vYqTUmZ@o^P9#rqebFOw9_L5JDB}mnGj|X)C3=hRJU3Vg?`Zi4OuVbJ?_@+B;|x#}aXsTW?`I{DlgexrHaarSnJ7<aV_0prj!%yi!QGsNY-jQX{zV;xZ
aTxQ4R{-yu9T+BWgN<-9m2!(<LopqU<kNvEC-*lX&%xZ8rQU=%1zNaLuSad#w)dXRim%n9Qc1jaAxR<HuS>m5q{U*?I-
x0`bv8YERx>taykj^WL>~#S6QtoCjhH<DNitpQay4v5Yf-WyybVh6>6{Dz_EM_D=UBDFX6eDGkG*`pfsbgc12ND--p2&A&bdeVpw33*rxr=uEXE=V3NxoI
^E2dN<MkSKSy>|u9Dhu4a5j=&G$&I#`j@e4hKKeE90wPi2Ub<QcFvqd!Vhp&3unulCBO`C5Oxu*fnn;mE)(g`*ab$2Xn&J>aY6p;6K<7b|xS3D!vRjWuEA
8lEK?q^tInwUEw{r*KW&9Z*y@a{Ur;BpOTjTgM1q*46~b9zAk(Wm(^E_rX<x}#Xhj0)1CKqcLk@o)q}-
+EBV0m3IgJ!=uz@haTd;?b>IXY7sw}OnhVi9=x}C<>BszGA9)_O(SE0<xhT}jIIBm<KlX9-
7ySC?DPWzjdZ2|o58LhGyoy$ppI3Y8^}#LE3I8YR#8hJ&l*_?!iey`LN}=ISD+J%82Hv3}pHmB!4HObPS#|cFKcgD(*82h{vV6E5&KdiJRkMGf!}T9UkS<
WxD+sy^%fU-ngx53$Fi1C$OrgxQp%GDQ!gu(I7>owk-y6-)9Q+-0tX8JB6~}-
aF&Yno48&GvmRv5gJF&)_be~)oI!W$Dd(h3{oMgUMiIlX#Y3nJ)L+BE|ms)^t5KGh+kgse^M~f~>1gAJzt;K<eEbIJgoPfS^Bl{?;L2|hlQ}3|VhEHtbHa
=_L6V1a{t+M<Rdu`;_TqCDm%k3KaRk`IvwTh%wpircVy-
L2+>ahZFmwpMKSO=xDn4(q>PmbRr#({gNcDRJ6wo+fzM2B%5Hye;sF7o60Nr8za_gl^71<yE9mM+8p`akkw$;J3r;QoAt8Q2k8h5YMO=NE&ENF-
T^b+E(DmQa<?wI<2s@x53%UJUoMMi4hTjAo4dCZEOCm)Cvu#b&FT>}?GscdaV2vVRXB2Q1UNz{o7Ym(fMQK>QZ?Q<`QeRL@EEKz2kOO$*}%;6XZQ))#w{F
0+B2<A{TkdaNDqN#<2(#uP;iu@}>yl>W4;XFI(Y97Iyoci|3haazm>sr6`(Jx~(lEpXOM^hNnK@S}XkMv@GnM>s3YIQ#1Hq?COf)lKUI+^1jZPr-
h?GU|jMC2Mk*yOfTE-E9`g{ri0*p)dCodSnNoJ!k1_;M|gtE>+hVN!+78(k_wPaF=U~a^v2-
0U4lN#I^7&UzjE01n~l9li!2Gs{n9Z8|oTe7)?jNh>CcQvJXe%R!AAB$os?H;)zm;^tbEC+PDs#5nD>Yjv<l*yju;`arS9nS-
v>>isbR$5|87rundM@{VTO37yKJ341U(XD4~O4XFEGNB!+vd@sYrEy$7C!{_0e_t~#8Lc1EIVbU5#!RblPm>|PhTUW$2^XR`;3)y5zCP~|7u7v@Xc9LsVT
ujTg<2ko-@$wOuZlCBYw*Dj9VTGL5>AU#-
tieiyom*sJGTN%A6GJE*3c}Bgd=LkHLKWIzCXCep}(0ZeT%K1>brUJ{oA`m#L^3&2Uf5fF}Zg2HS3!W37;HhxFD<;+|c}aiTHqw9(U}w^M@=$0knJfb2o0
AppT1hM;+%H!__WngEpRw5bOdOtyPAPYtT)_9=rYv`g!=8@Qaq>Iyh8+MuKreEOHvmWUQBxB$%x3&S$_J6^c5uKqFI|F^Mri?-1SjM(!IQibc-
6YARkW6FpI{lVjV~}@7Gn<;Gx0Ru(tvrrJsC2Rhj1%(RQQWv{C>y-v#}Di2)j&LySIY1qEqPcK+{Mb@Z|hvjKpW1i>P9tXyi}wT1g1TMiL<>cP3m6Cn-
<BXunAd8+Z9-O~bpx&u|-Kn!ZJ3Q7zPvHkYNfJ4ULS)5A$Ye{*ot9%DtkZ6XmlR;TQHeh@mIxkLe@oiZgf&^W3Z&R)h;1x-
f#&|cqW))v@E_wagB6*ArP*=c6`nhE5&Moy%66c2!GTwJk{AG-
ZR?6qhq@cE|&UI`nrhdH$=z+xJOQ~iWb)>h-;fj6vXbR!+5)nz5syxK?gsy01gKCiD%2!FJ{fdAo;7%3c<60~t|aDG-
yZVP@0O}`L-UPR*+em`6UeBKk>(Mmf~j2z>)$qM`vc-ot(5;ByHweBnfEe^RJXcN-
S>N9N>IfGlF!6+_mtKh~ytqA0~FL=K)BQBL^jFgf@X)o?YO<cmAP7BcLksoLw@Td(ZFO^K8GfJ<}>Tq#<5y-Ij?Q_s;T4YsWS!6d}-
T0y}#(%+G`H6ji{T|4`^Mjvyty&m$)Y8H|?bT)#;IsXcazS)7%jiGY>mf5;1X5&UNaN55syf$LJJTWyfS{8n_E(-
Dw`)Ob8f|44v?l08^psb4t#EHE5q3R0)jp5{ILQkr-
T3EdUh3oPpzpCN_%+;}G={X*I^0oyA12o4$VBkt)?+brpSs5`&59`1g4^XonI|C&KMTyJMr=3AXa1$%3{>FXV2)gawvtC6U-
n0MF8|5?$r@|e>Mh7JF7tn5<9RcDn0atT<up%>X%8OPWo{EW32jhz1naT21VszbnW=~PHZZP^H*<?b_;0&{nPhV)g$_$?A)8xG*uT*0s_tG3?Kb}ab4Qre
O)D<*#Z+e9U|*hH?$90^M|HniAH7hIhx0mLWw+SXJk_~rtsz<YBhd+M4lEEhFn!xXqWF8g3mxXG0KDPcBnN&0cbL~~0QARBXg9+*$ODlMKB-
%FUU*s#3=c{E%)OCOXesVO?~$AC1U&?O<ZNJEFDojiR1h6~{lpcek~T3thED=E!nbfLuA8<?*7lx&9r#t@iEP%hiNoYE_yL+4ZGdZBTq~@2@CWcqzJoj8L
vZ9}02aVg=R8WJwSXM4M1K^G$0eN=sGGCE_++*r7tR0U=&a-0Mz%IAni)xU5+`NaGSe2e%*=2LTV`h7GN-
U*W@hF#WoBk(ZsQ~dNgi<go&Em3zrBUjmS)a*-{<jY@nC|_6nI8Mu|8TlHVr2<BfAWin&x^YxhUj)^CfW>j*PK?=?|4r>LT{ZPB4Gk-
*7oJiXAkbs8<p22$Fwrj=IuZDet)3y+_o5?AF($oqW4X=d-
OXBn*^=KEU5vOExPXt*7{exkKygnhD$lMa*P9^szLzuzeN8N9U~Tw0u)}4s4L?c4OD<NTRhlu`SIS9id@4<Y1|$eH`|$LzLB80;^1>62F*k=KxO?$Rk2tw
#3P1EC6T6OS7L?XLh3_!9%eo@|Dc-
0Y4Nv4DZl!9FJ#2fc&YwVh<q)^38Z|#qeRusL)1p0biQbhM)AM1=o9#@CI`n84sW9Pb>qurA|kCLd9@UuA(Ms=d@woKY4~UV1Mz<VL(o|M#4O2B4j#ylN4
noBt!4|I<uc~d)avVt~OEX%KlKEsi(oi&=2M+|5N+$c95lMZBz8k(+1el8PQN*6BZNnYips4b>FU_HB+y_9cOANHLfhv0u^~T`!S#39wO?~AUyyUky<dnD
j51?_BFTiS#VA{8<n0_l!iJ<xCm3jQ-RM_i;l4F!+G^4kQXm#8<U&z(!@vSC)MHuU=Fn#oKU+o2@Td$<(GJ)xR-Q`*SBVpnkgB?(`dn-
1lDRlMFs@qPdGW3XDtnz&H(@JSNX11#MPhG)O)ZWQZ)N0-
NMtLmvjLbBTFMYwXAYM6<bqT3vG#5N;mNN4st(I^1%)0KFSfSC92_6{z9LuDBd~j1~l+Gy7Gh{0@vY}=q>Wc=%TPVAXkT8kYp6+HBu)4>(-)uJ%%Ww-
;z?5?qFHyLdr;%eOz7`Ive{4&c-opsO{HgN6MmpIIVonRZ)~wQ}FaaGPvkt_-3_>IIHdiPl}6NG>$-TPKYMtw(vQv4OvRhW7us{Uuw+rvnAw$uQMNLZ-OV
lb}B({UvY0@1>7rv`r4b$R6B$JG#;HZpU`~n#=!6_<a`905cVt=XCQZUTfV7HmCGqzeBJms$aQ~&2~Tc!K_0DdRgZZFgU4b4`)#iiRh(PePvEgnp(nIwss
E5Tug=ohd-VuwMY^eN!82Bgb)dc2N8nqZj4sPtC*|Rj;r~;~&TCv&(xV;v9c2V$@Q#@Mz`NB^yMZ%>bse6y<_P-IJSSH0zre4Th2(IT6F=0^<RScxw<iw~
S3~!;XTc7nc2r;5A3jGK)kPD3Nl`%z)~J+L?AO~UYk>ln9U9I*Ba*Y#UJr)*Rp>`>F52pR(qDiRrhjk)D#lx($&pd8c^}U1$+^|tzG>i086WwdTsyQ$T|+
y^Q~^Fh6Qi~NDy<(V%v%`gftCG3c^t_MY>o=7c<77q8@LMF6`OvKx=Q~Dy>z|6epF3u#D@aiE@bV~(<gmlr_fcFoR|bzIt3{0mqZ@VWS*kjqf-
J=S{r<d{;($FVS(Mi$jwYDps%ch`UCS|GqT;@$J;}8>oMHjrV%6^b^XN(x^@6b`i0!X{$zBd#dzLu8d2C&ldaOda$QfXAmBP3A!4;+)=RP~xDjkZxwNPDS
l2Fnuv%OjB1Vcc%$7c&c;KNFRr~TO%D2#bn4^5qsp2NhB43p;v_(vBK2zEj%;Kpp4#R}^B4k9Rz)botxXN?st<`9|Do>T`IFG^;P_6JXbViPKlG%BBN4Q0
Ax)E9;?Z~W<$s52Or?B4;tHUQzBfU5fOd{G(-
z~a6xw)t!pO8ldFSDJYKY8IG6`H~{JJ=s@ifkeAz<D6h3qS4jW@mXrwksx^SOCn2CXmz4k$N2GHERH!^f9@u<|cFDJ@C=@68txd^fAC+dkb8nMbI&75AD0
h*u&S#K0BNH0%VAa*y&S$qVlc|V!c0x50@J%qipzTSP5ic>IEE%dC#YWhN3CNAL$PKuCF9rxF_m__6NMcI~c_8(;8$eYzp&6&8CI@^H}!~)3z9=7<MjbZR
mYgLn(q<r76$fn~UfIbO*H|8*mG<kY6@u)1Ao-sNqpUg+Fzp*p|@WzhMQzQIc0YRdl@{D=jSvmX~soDj1S|I3K?){Y2~3L%dleLvS-N0A*-
@uMXW|XKY;@u#xUfj^calYveX?-
R`Jm`0mKYAd)U<{ct~i*>eHhg5#ONr;)eTDBezKrhSOKv5%m;cm*#mkMRs;cbzCy21m>HBN<T0y2c06zM@C$ak^N!g6akGvXN4GTuP)<vzm{1Yv&Qn{dDH
zJs~^$2F`#5!h`L}#vgJ?`592v&W9%A>fpd^PJiJ=QnYB0Bv^8A4G!Wa;gMh%8SlSDUk66A+O9EVo<0R#jJw3*y$bW#Gqr!|JFOya1#QO}cxPmbMWqc&D}
Qkj8`qsq<o}bq$!2H-FjLN;D{zk;h(3CNN*i2-w~No}H#Hksjk`%-(IDC-
LQtPTGZvq6h$c&4_&VGi%&`T@d$p)ojoU`b@rn45-38vE_h}_%8uLK5NVYFRZZ_FjPB-xbq6_!R-
PE#>_G>2(1RimF*1$Dg+_!p?|3Q*<vG`lt1m}KPUS<!s@1gB#W^oiXMt|$u<!w47@PRQ_m6g^jhZE4kaFSNQ0j@4p#T;<4oV6>Pjo5jhX97=7TL<sFEWEE
dlTU_ER7U?9`YO_s<cUm#F3!|oD!HfZan9;B$yRBzK0t}`|IP2%k3~x(D=-
B<(@k*CxX&Nbpg09NS{j;eje>?=UdYin!MgAad*hi$^NFc)H>(eRDSSXv+(V8j`<TQAke_rM0iq;LZ>=E@{3&!F_=#G%N`%kale7g&3-
n9bjf=*re3cBB04v6*Y-
)J0l0!Re&*VVUcDBZKV!5n|M6r>%K>Vw!PFmL(d#?Fh$ZAb`mR66h%|iYK;)7L&eNT*K*}MyZL*xmkhZ$}O>LE8`zKUq@qlF`LP@C{V?O>=oo{)Nw98@p!
*Qpr2l<zoJI5YA2H;O~hE81W-7Tvv>SPDO+#JY8UUwZE}SAk+Eg@P|)C(x5pklw@-A-
~d@&kbPM8@A%Pa6@zka!?uFSw*@O;Kj;6)NXbs`YPbi9MUiC225ebMh00y={=-FW~0`?7-
}2Wilr61AxCk}xg0u$c;FN7gul@t@>Y31^jwIPHaJTjq>PGGg-_adt+zfx?XKUDcZ2I@v$83aC)^s<2B+~m;6X+yv1*#s(|8x;pfafkaS=2NdKQ=Q>OdmR
4Sr4AnPW8dCef=&zqurmq{r^v^b1dt20|xm6Wm!2LT9b8oq(s2eBhD(%}x7_)*LrO*`!Upo4yw4`z0e+;qKo<&Ze~iw;gy4#44*3Iqf^e7e@ZH(@8&qAM`
oONV%DsQ=22!n*I1qX$HS<z2%#EF33jt(4Ej^9u1Dp7vzpo(*A7hH?P91WE_cgA7N+6MQMaxNE}lJLeH)f^T4xs1<dDvz%%DFyg`QmyEH2+K^vjgY<Xlt&
<bVZBN)~@qh+X{@d?cV*JLH=QRIg+ZMH}`t7)WtutTIcxdHvV&9PzFVisXX!IS(eG=<&Lx}t&BP`n~K259qFon;Y^oe(z%dYARla^Qaak_^>{XVF0TApS$
2iw^sq@Kp1z*4A5?6^ERQ7AzF51HS1A!Jf>*T_UUSWvP+pH?3-qpf@A`vwPcD5Ov1DX5kjv1FV+z(9xWRa<V_|WY$Ic%-
Z12kyPV7U7@!EXL@UP4Z6F!e;Ci;a+BJ?#vKEn<$~J(#CF=8`a(Cg)2Jt8d#3|^>xi@pdd;uQy?86$OUt_wDT=PbYNm<fJ49DeBqk5P<BT$XOX=(}=4o(6
CCSsBYHXAmk1m3{{a;r+dt!elxvbNqt(>S{1p{7R?@U%KwmYq-
{)cAqDgz<6Rn=Wq^n}w~hrn6b^Gl)=WO|Nh14$u$IqQ|Y9r9v7r4Qg?56kI+mvN5Hj#<MWK!UQS(g2kRMObOMq+Nkl;u}y`{4-
f*3UF{XLauj&J>UFB8Bvqg@|WxquI7HoPO}F3N)kftpes8}=?Qa|Ve$gkPBvRO$`E^-)=Mw1?C{NGRn2yMJp9boK)y97FA3H5G-
pMDLU74dB>WJ5p7$aP&_>voOh9*0AG<91u2jI^nTaix@iop>TAe<lZucOb0cNfH%_MppMPSyTC|{x{0dr_Je+wkLQt}Qpx7G=|n(sO6F_DnEqZnW$O*60J
8&XmE3Ap_BlVqvBG%}bJoJsn_Zeo%auYJYwG{XN@exTQMx7<K`?BZ;X^q7Bytm8&C6-Pt<WS)B~&j-}H?(zhd$bU-
<AshEJAd3R_Ewmn5nrlQWp~^YbZoq_@tawB1UFWolsWb2uDKGq8+q2c=2>)yVN5YOV-
)ig8_GHeRSlb{|J%<)?KACa!I|E7y1InbmA6RvFv{P&aFN{dkKeStDKk9)Gi6`=ZQ{qJ4Tiz&Z<}hG?_Ruc4y0Ji{l)cdj0e|BOS{1AWXUGqD5gVr8HhSZ
>F}wJ}@DuR9te_)+Ti6hi#r?$+?Wa)}jg+@4U7eDy&TI@#YtKe0b~>TrdBO%_Y$`l!eb8%8)E}uV)Dz!H&4rdK3u%7mn>kN9DjzU6YvueVyGZ_ISHPZo8)
X;clIQaDd^G;5bVhZhT(A!r0tAr<#7<d8d*B?AlEyq_$)BBSb{4a@`xw{UrTH!+z!n%sQ66b3uL{ij;?6!z51!&><nN9Fy@7@H8F2`==C$nrH-
Jc8$Nr`j@b+d;z&Vp0N3)k^2#=@nJODeSYiJi5qk8#dG8WZxzhNI@r_x8!h%ew77^bK2Z{<Fo4|%AaN<JD4P30BfNtT0@RL;oN)nhysU9(%^AK-Tv$?+m8
{F09k#A;Er0nVxX*TdNcXV}Bwv5m$pjYjG>ictfjwORxGEuk1q%&{(#s=&GUB0Z)3t=(joWPtbbHn6x#XbaIhULJVTg<RjrWEu}mBgj_)AN~fJMXm$)dl-
7n8xmcD&m6uDJj4c&ova`8ofBRjU-ft4vUG)9O#Bn>(6y;$dG$qjZ{$<lBUUB6QLV2OWl`2<mQh7)o!w9Cs+d|k<*Sp`E@DRD&e1^1gtg#Mwjjvy#?%1r9
7=-
oKquM`=F>fJ541Pf9b1OUI*3PVWxKp#2TGzMz`8qtGBO!jopU2|tvBc={{pT*&8mx|fa%~OcBC%k4LjO%jS|*1v;gunC!?#t9b}7W5?O*`BpDqF)kf7^H?
*ZmUHLH2HlSNnkp~Cc1A}Rjo?rhZb7`WS2fV2TAPdwwQUg(VCVfl(M!nG4=oslhHkgxWR=W|)0lc5x%1$@~4rght8Tfa28r}+A`)u|?*!@(|X9q&!G~`#C
TgS;&$nuqSrP7SxOz8sudu5}mI-dX1R>rQPeY6wk3(S}Epnq6Ld$%@5v$eElbDYm!Ko15cX<)8KU7+LtLffPjCE280Qt@C0a2b3B2i~~knS34^PVYlrGu5
9&b>+Upu@WAnc0vDobMS8NLa=`wuAMZ-Xgv57S0|6q7PWx*;U5n7%K@wdt|gYID(FBmqeb~s^aq+qNU#Ho*Xt^e{Mq?3s|Vg^AD{>2L(n2F%fI3MqOulGc
i90v3Hp9n+*`zI;~-
ldn4p!BGpaY~M*2;u3JkT=sEJgAoKx!IWIHBYN(|Ko0*5@esKqvb%ciH)j(>H28~r_)7tyoJ6)5~PjLu*SeghuTEXrlqM>ZGUe_U$|jORWm<Sp=DKY~^Xj
ucbTDqaqJ)^}Yw!^d2I^7P=V%Lsp;H%UKv7V`wJLjOShU_SOxPDK&(v1l8LK{oM;TCT2;7kB`lnRINGS(Et5V3_^=;MrpeiUqFetcJg?IP3gnPKSPT9%Y&
qXMW%pJmq-
@?>SZhk_vNRwlq?D7F;WRp*ihy#txPV&oDCcwy@jWZ*J6l`WBQFA&v{#;H$h9#IXzcLw^pQ1b2luz%~C0HnUws36IgwGRMgbw9p#jLLzW~q%)|nJp)aY<5
{x13BBvvL<jk5ft4+<n#GjSbg8lRm$EL@IW9jt205e={@Z+iYDDWG??Z>Y=h>UYZ*;0&3(a@1QPx=rJVG~lqu*nh0wsVi6)$HAMDvMuA~5g%6a#D^Fof%C
+2pE9N9!<a2&S`g@D7OQ;EpxRk=p(NVyr#N>}r?ek~R?<dVf(0T$vw{+`&~bUcM9dv3ckwd_TD^LskJ&TPlTzC!b}%fQR^p(@}2#-LEI;FY-U-
f^#Uj1#jiocwRLVd#`L~9Y{qH;l1RZ$$xRfo<tHMTm8j~7^R)vS`8jWhJ$Io4D>t(!S`$gejMScd%(}U8*kSZXn%osr>7UX6*27va%Tw_a|*bA;v`W|6jA
ntj<N)NL{6V(A7sdigp1gI-GF{%(0)Y&;JNGzGq0!7MfhIVfbfn;V|$PE3)Ld4mCn*fr#<|h*=Yw{DzFmfB7LAGyj^689MaB6t;7r1n2rW^RDItkrbw|)8
LJAp4xFvZY#EZlWhaMcs_FSwdewXc8K+0|3Ti8E!yU0C<X2}$R$F<Y_ZXuPt(Lg2{gytWCpcB)l**y>@)f(PT*c<D8R8|z$~EtGzCxYH>H~wY6P^Za!Ea_
^`H)o!$cOWN1$kL@E2=<#(d3k?w2_@fpQ-Ia2_eL<C)ML8ajtNGY;p&u4;M!#$QPw2-
r~*2_5pYK82Fn%0^I7Uensu?uE3tz1;G4zS34DI#%bufcA8X@z6btg@8f2(-
$?;}7W`APQr#IUG_^3Cw>)@1n+)E$7oMNM<2%f}@^AIC_ckzG`_eyw*%=3%wrt?!$R~9PQm_~3Y9lh&SC^Ngje%GAKfWz7ifwUS6~teV9k=E{r>LfAW|hG
Qlz&3yQ*S~2akC3%8)7s0rQ9X8*;0F!xN3dGYk<j9NG(JNX^*p*7a;%t98LZ2oK7<VfA|gUlKP+jX9f~-
cE}UAArWxDj?kWw6Tr1=Yxw9HI7>W9J%CaY7531s@4A7$plG<O<b!8MMr##r!5@>Y;Vft&+@|AFuG4PN;ZIJk!e^3Z%6sUZKb0E5c@MZuxF_&RAJK!5zMI
V^LJIhX`o^=9YVt2R5S51|_+LYJ`6hY`KfC#Hwb^9PNuH=TLq}8>e*s;Y-
8ew=s26E^`;lG)?4jH7Tw$33(v75*hFHb)&fqC*m7JaxA*Dn?bqC$!_lo;yomiY~@Eb-
~&YdCVf<zZ<6)MX2+Bt}A`^<r^g5iYVB{(V63bxcXKwtD88B3CRL14Z6fPUOY3875Vba1{xM>TW?opc>!wK&F6DYZo|^CvH$ouzrLAd$!^(KfjQ%ZlfV;m
{nuX}nc`z%KS-U@R~hRw$d4R-qe^MI1wJ;@pvn!G-d7Wp1RS-7<#r3F-r$8AHw(&T1aAMjq||#c$F-
={;})hh3e;GdUNVC!<iBa2b(3B~0BxEb`k5qy<XT7`&8i0{>PHH33}61$k}vM>Z=E9X<#g!%@%#xoLUy2Hs2To$)tv>q+8BWVj7mKT$ER0C-
Xxkto>5l;uzGR%0UctgZlSJS)%WT2J1{&z+fiN%SOGgOqWvqlH5cv}YcRg#zuvz0{7>uUuzo)r$0#*u(q8+~QTiNmEHJ!JnYYA_Xm{4}k|c#p$hQg?Z;Ta
aR-$HAT5&o6&yOcv4u>(RA+tJ_DHOv-JO=Bg!Mhz>B%xJ(t!b^LSs~Cw~C{)_&lSulMd?bAf@<-
~F2ZW%n@h2iu1OF@1r9YX~Cs3%<imd7ao7G`;)+rVlRIKQ3k~^!949l*c{>&xQr$KmXSaya6(_uTp0tLT`d?s1JCZhsqWCF|rLjoU?)%!CyF+bag5N`Lzm
}5Xym8!0zF4q$Rp5Y03!W3Glu~vt4p+JFE<517L&a7_VW*HChQtGwjW%KhGV?;94FYhP#-@d4g*-+iQ=58{sjQ=yBk)JH)(Yxmj-iaNq@AlZV)Oa47f;-
y=itaqu?xaK{0qHC8*I%)-
BoL)r!ThrJJS7ALI5`UHB4=%L%Lw_$J$s?~sB)R$IHLs>76!SkWrD35YTv(?h%Ij||)I^XsCk#T6Ck}Z^0xYP^!Zk9!EEUs8x@MvWm+ipE2bEM9!W87KVo
?pff0<e!KrEq#<mNM42m)!#2(Y@3kXno8;;lSK&V#-ch*t3Zh<t8*Sk7$4R&-
2lc8GGyZvu0`t??E%!0N)BWK^hHrfE++VNJGw&*U~LMK%VX^!^XPfX|n4#1yVv}pagF0&?L0UDhs5(qx1nh^BdCT>_DKssOtQL9g;!*vb&N>_<Upm{wR(D
A>FT?(gurKFbA84H-Ss1x;mJ(04nhlU{kM&y}{qJUHXJzT5Pz>LDoEn$Y2!K7P*(xKJf2&IB-{FWPXy@gocll1}H)`$-
Uq(JTCNJ^Fc20x9<SU9vOxVe>Z*&7~<by4|f@yR8hnTzY=4)8M@@sVHcdtqV+yeZ77znSat1zq(w|MQ9BuC)^d7fIJgHxffdMa4B%zSZ<v|%ghq8l`36Ls
#gIput&PwcyYI8*sw$G%1brxpVHod1ruzZ=73qYQKu4vF+z3^413BA{=vzEH!S(V0J(nx1bK&{ua{Rc0zJ@Ii{GccFe9CJ1ka7vmOw}T@;lB9+7l78uJJ{
pKc#qMa(j#X)%&kwkAfv+ykQCw8wy59Grr;FVotFxZ2rhw!_7SOuy_aqwSNL7tk^O@2cxkyQJ7K)l{)Kb&gK#}8yS9l$;G!Hi_i1@OC&cEszU+##&h>AkT
kxb*MDCor9gR~)p#n}$0H`7LkI*y|O!f4kW1`CBIdI#)qb8(`NWt;)9ANaEgns!h(NImXdh;^w?mSAIP-
3OG;C1@M>cFJ08_JAl$DXALq?&rgzn)$qRdI4CJ@1z~oOE=b6&s{%att{ZsjU=66(PetE&4N@&txV<YqhLZj+FA8Vt=Uu`67?WSs*NK4qihal-KAWWO+Hh
0B`UN>h+i;UP66=m%*8KmM0sJgvz5;HZu-
O4M}!Og=}z%|KAA~h%U{Z;6Hc~`#4V*IL4QUWwg$<n(y+KfYf?Raw}DZIe!;%9vG<?Bj4<V5STiheY8?&lIsaD@CS$~$_Rb1($`a$Z}cUA%eaBOM0v{Q`D
elYO$FX~YdlUWM)D|=fo~JTa+75|jlYbDj=^w$XerV`Z^_XM1E13rDQ0H!6(}8xrMLK~D+6!Bw`ny}d*G?b<3%d;I##mL`YyeXdOPw>+iFcF3xVU;CVD7)
5`sn)UL1KSy|Y?G4x)~Mnqe@FV{TtEt;ESJopKH4ZtxjEZuYPEz+b~$tGQl7{$;F0z2qooI{sHqPni7hzukiWKCNrEqv^txwE9MzRyf!oJP$f8C#Ctklv7
Tx3GSxr`XK0@UBq2Oe(e%@DlPNwW#54RejxY`tqEKa$&e497HMjg1J*^==oxG$&%vhamr={eRq$INyi5ERw|&{bIiM@Kq;bLRq^77#hw(*vcX^U0C-
a6c;C4}C=%>gBt)8`#v;a=;JLuU?@DX<2cbiWLR1e?xKM;AH;;w-AAO6lv!wTz<<oEEd87J<s+K`!zPJIshiz@uPbpaof9tKCyGx(zYw-
)bD!{@mV^2W{=8W!tCc5x3(h%2BY-VN@|?Ua1(9PEpEfFyw*(}CIN59q~ZFfwVWWRS>(x}iL3Lw*mKwR7Pd*w-A$E2iWV9i9FfPtA!od)x8PkcWB=-
l<>q0`c0lmQ}(}c?nA<y?k@nQY*}kMxCbDJ(uX3a1ngQ_=jzSF3z4%2{<RcrN>Yv*4}PJQ{))d)~>HL)i#0Kd?4BH>~N*%Ut#}Sfs6}eVH;s?nIG;@4xIh
Ug@<Z~<+f~w>yCC^Bq@+SP%64oNqg2zuNZn@L<fF}0BHs3#2086aEvVfXj;!TOMHYKczz&R{3G4wJGArKJ#f)i0>;DSa2g=L4upJVDJ?VKN~%LHC=aT^W&
@KvA1)wTm?iM4;51w>^*Jt(nj3o3XYoteuSADSs5b-
sSf8K^S1~Rq>(C|I8+ui%lm_e=dxc|Vk9{a=2E7)2l0i;~Ohj){T_P*xtr!vyES4qwlkABZ$p<QHG#<GZOaaTvmzd?k9iwsTSw&;ae^6fbMRQ5F?H$Gy^g
?dpd`Y(03v>wfByCZ7rI?mp0(Y5f9na$)%R7TRJZo?xdKcQLUG$x&?dd8kc^>eEUXcEUdYc*JhEhX(VKt)f(r&=OYiyk-3-
u{#$6$5zNdBnJOs*iVE3NPnxW})6*41H@ACHN2hcfU_`dnTfGQc--9?sG=jW5b7=@r`RZNXMS7yiC=z&LH((Vi!#vS#iV@U9(#Cdjt)jBEsILLqj^?y9Aw
zo6rILOUKftF?>l)9xhQ;2q2{_%(1>CxWl02|T+;CeLA~AcwqJYC_V3-
(obJJGXcbLmnrcdD!2FZlMK9nWVP7vF99J8*^SnJ15N2z;mjBPl0FZmiPo59s%Fm2htQ?Ds~@j1MlxU;o7)qnjHK?WSwUDSBn4g?{~aCdGn}c^owT&`z8I
OtVhH6fZ%KNPHV}2qBSU&JqVbt?dUY<Nar@jsKp_VcF)y<|E*V-
i@P(0)BDr$SHYrq1hA#Lh7Q0T3$m^vf&J;U*4G+EaSBf(XH;Hj*F<|&veUBp+Fo)8pQZPWa;&ntl4L`dwV!N0ItBOp4M|1$JoOo?6DY`+gsZ_juWqo0QCA
IUzcdBhGFz-
?BoDdBqtGF3dZely3LMkcfM<Mda2pCsSFHyIWfg$6J;PCqv?*KoQE)BJh8<Y0$Rcvj|37e0lmb_2d2L1LFCZNpK@H$}Q#Lr5Rr71W3u_*l><_Vy@?vz;qe
G(iKJ!JYql)x8E=jZUL$1RdJLN<UeYm<wjltW26R*1;2{00nQ>cab6uX7?Axpq0kP{vCFA?4BUc5leCEn1zo7YNxjb=%NWwTG=`t&ysrzU9ek<wO2=_%i4
U%>V3M5BVZ$xgu>qqclZ>1S*DW=Y_Pd{5>2UA4GxDeye%Ywg`7!G*hwZ)HO$WO%gF#s@fq9Yqc0arU{SntYx5Q_HJW0v^~-
d24bp@x(r+Erb()Bv4ih7&025)ItlqPgx--g&Yof(4_EmBnO*`7m#NfE{(yn)U~J|_}!OD-
<?ElJ^2is;{4vOtOo3y=1PrOlfY{F+F1lH*m!w?cOb80GujvSV5&bSkAqgk%+PDLK>n(Fqsp<D(XW|`77{RF^47dLDh^D!a&}LYHn<P9jXB0MqEAfMvk)Q
K{I=DbHB(lAyE`}fs+8pW^$a{SJg2_`m#jUxjq4jd)kUJUxULUZmH|KPfNMB!5t)GoD^=)kTn=XL4UDm={Ye)%vz*Z$k@wy{e7{sfRCWE-
I)Z~@7I+4M5X7d5#sZ~2K?k7&bsJcGw_F!RFUTegQFGz6p@qgBww-2(EYiZ_rFdZrQiFfOy`W)|T{8%@c+e<mX>hcCntm4_)Sa>Q=^1cc6b%fgj@1x-
0tdk&ttKfPqw;vC7&L;~ME)=v(AHKty`Wi$cY%iW;@|@`!E1wSaiN@+I@(0nd3aaWR}zggY&39(=7Q~Nl3iU_NPzBydCgNW>!foeS6kN!u{%&&T;=QJL8;
})g}`9(T<)t(wuhN17D023<Mg{VO#jpFX=F-yMZf92l*OqOc!aBis-^Kaq@Pp>ddSy(_4pjE4>=1Sl3eyw;~!+Q3BlT^GCXg%Jk?q6o5r%z7T|E2?lh+-
=tRg7y!5XVT|IgEamhhF^&;vj&s#P_9tL-!+BjF-2wKgqq75boQTCYMFbAEChN9}o1snQT?#lF*J=i=GJC|<J18graEjq$(qKUoFsA-
<%g{9@dM@X+$W$%d-
XshLb+0+vyJAIe@jE;;93+AM6DM$7BtH?_$6l#PDkbZnpFeknMS)8$GCoZS7M9;~6Tv9xe7vlYJ>+8s00{J&qeTHsIY1yB&C;ZAkMGJKzzoz_P3w`5x4d|
P`bS@YVT_@Q%xC39+t1Gj#xmtZ-uWb}J)xB_+dSDCz{{IkHPkDkp78pN%>oa|+_5oJUZ_-wpfrrEIR}ao?smd}Mb}nnv;hETg4@Nohq{vjMHog|R3i$z>-
Uar<DLhRsWZYHWOE=|3(k#d@e03T*>-
D!dP52*poA@C!IwyH9yKH`<J$?VMcH|pwid88oya3%&!Hj}hlLEM})SV0j*ZdazQlAZO@OP+jqyf6^Tgn>&|MyRKD{)&X18m8*%5I~LHb7HRM*MGNCoa#*
1p<&CTBx54JQGJk>2YniN6tru&}GkA_++Qb5y_|AjqORR0OzNkT7cw)U#|h=P97^AX?=GBZ7lT(76-
2G57byplNZ^w{KeRDHi2#rf^Pt_1b@(W<c;Vex>^hL3Rvf9tt+IDd?2LxiI`v};3xsE4)g%O3qE2h0naP@8)ud0%dgyP=ninXTdpu29lewtl%us%;nVoHy
atU1UV9_3jfB7k{a?qql{y7H8&`Nf*E}(ZS0)?1!+9;3>)#Ho)*`?lh?7nu*gK<Q;ODBN97c6QKsSQ-
$6&ujXGl}!9;AR619awLz)hMR*w6O>JE<!?v76z8(h1rNerm5muYptCTDswMv(oDKU<dsV^vq1~zyxFG)8EoLWWguAwmOsK7Av%o;QIV!*VYEYou(G5z;~
<j_{xB!9R(k69=$bL2{ZQ2!2*c+zS10!H@pB`<jtw&phqW+5y8jM`5d7h_0459{o7e<=sEu(TUI9f4{;TIEt{qG@EjWEDww3hUbiwYrtKu1{et}@hoqBuf
8>yIp52W7O=szSkz4r&43C=DU(wlFS2<R#t}PY2BUytYKzS}Tp63W|h41Svmd|*s)I*c`tI!~{I(h?J175CHwwKfil`wBuU4Sp1MK8)9&<XGzUTr1dch*&
d_<ON6{<-uHfj<}I2+f!kyat>*ha-)YG#)7TV9v7;{=Hq0O6m^$i0r{;;PFh0zXRN9J8-
|6qq}hSTf}qI4CFBUEIadC_#(I^8wPIhp0M}vMBS%Z)E@MLCmml67T7b6YF-
J#3=8%Nr*KaBsg&D#ZzRIp>=loZMw2@DrnH{!Be(1du2<nv(8sS~O*96oJt2?NRaq5EXQpWBAa9jByh;>MGm)}tTi_|S69tXuN)!0A=Aw1+7ch-
)@V4f^?IYR%{1%PyOoQHbVFUOjky&Jgk}2R5e)j_SIZP2qjb@_*_ki|y64e5;W?H<14FkX0z+g;RxEs@W@*P(r*_BLSX={z%1EaP-
>*;&JE=g6bvLT80kQ{mgo?VY=M_NveCi_F@(4n~Z^saPLZY}=dxuXZN4ZdV5B9%}h`5%~m=H<HC5yb+hzom9k`yd*rIgOp_aoj#~OR9`-
l0rfOCdFeQUH;VGX-SdRwoJ0J`=0;Yw&%$ywGo=G@0WKPGk8qwdRi3rBaV9?tuE&Xl~B5CcO&)DJ|SzbTw}T7E+S^be7l1*+8J-
`N0lM3ddtD?HnObbq?d8pNI2L>LHJJ=MH6E&i^h3Hb>ljCtB=E0yn&nwj>`AqjaE_p7iHxw^fT(8yn)&ax!_)q!CR6&V&m`>y&RfE92^HcuzYULGNoJ+Bg
4zIWr5gmPr6ylg0o5k=@a@C!TV6(rECNSXkqA}zr$2c>k13gsV>I5R<XS7f%Zdx$_@s1u$e50l=Xk+-
{Gv775FQ^*eEg&cJvp`f}$W2^qc<%y^a3!3TD<mgK=QEd=-VXecIE=d2-bG=t>RlBKM_d&T#i+o;ExcI*vtfqP5(Z1PsM>_C{0?I#un-
6lsb)z*z_M$<FEt^3XV^Z3K4dQQ)7C1DD7d`=gleT-
8>%M)K)oG)u8eBO2X6%l&P{jMR+eZL%rWsup+|kAj~vir<3XSAOXq(umc99@k~azj8hR$l@iHJz(kGNSoMw#71YWG2T2ypZgl}z2J@M2xr*mXef{6+4SN-
ap_35!2G;!xKbn+$!xB~b;NDCQ_zFYD)re?e+RKtpU7UuCBR&#zxoKAC!c-m=sV>fybZG1OITWR3X~)_&<6Y{c^+_7;>`T+1fB!E)VhgLte+>I=K-
EZfs`|%k7owEYaS6_C9m^@beF@yxww83<~jIbbkb9hRR`YX449dp2e(fgTZKkyy~vWlb+J{irYr~c^LlBe?4?DJq$DZ#f^~2f&hTb@M@mTU%<9HmgxU5n0
%sHWZVZH+-xk&&YB|j*mF03&TY5q7h*~<!blnegCp-
#Ra80Qz_9$%}yMjNLs)}{a9hwgK2^Hk7_P^o+FJ#XZ!(0c+Vzh)8aJtd<jt=`xLz<{u)jaSX`zHV4DEd*>)Z3gDPO}{Hm*><Hz>b-
!_XjV~Lv?^1fHz$m<-2r3{u;c(D%*XG$?_0oV<-
(?0||=hz{h(mGOP9M7REWzOWoseNLoJO@xFg}Vb}+`f_M2}+5>Sy+=B^IN8S&uV8zpLaI62q1AU{|VSi2jFZjbIi;+tG)b}W@@=&X7zUQrgm$O^CY^Ap^L
QdizZH^gDGW#b}+aD5}=t^Khy+8w!tMWPE_UrC0Aqs~NsE_3JS_C|sudFY|+`uhb27GcAoYCNeJ*`bmX1s5pI=kV2!Bq7i%V}p3M%*4qJZEAXwee)Bebsy
>H+QB0%e8ta){H?v=x2X*?hY0SPqTlB!+uJe0Lx^f(gn|TrfEqck2c9}tOdwf<zX-$`NFTz)o=pd68J(d;G&Tzdk*kEI`br$$>i}*<9`?rSrIt_odY-PZE
)nZr7P)lJQjT4&1n9V<#Y^cf(w%z(i&iB7EoGh)x-bOeu0fM;3^z$mRyDbotu{7)p3kJR*a9%%X+Fuc=MPM&@ZT^<uzuj>0sWOjgNs-#w6ClNW-
I3E{f&0g3qWAVaGC(fz6c^jvGcl(OY06=|D7V4)6%7!F|24c10?VGh48@lWnP~b(efL{${5_S@0YAE7}pBgVF*kKQpsQ(Wo2r1$Y#<n(<^H_@4cNt*DG%O
pQg~v@}sg=mf~K?Z@Dm5bLy&{&{pGd=Dmw)_g)FRSQaAB?_ef?5?Tgx^YEQY>$~m`KY~PA+(W%rGC`G&qZ?q#us_0y$t5ed-
)om4=jgN#4!AwUW{xfH{wdL|L&+KLRooB{g=87Sfk0l5`3FfpREJGQ$2iLT54s|HGG|`QA_Dgw3z)vdZMqum(0TI(lw9|*reXTnMEPxN%U8C26BWg%oq5R
?1Gu!1Sv&b16i)E$j_Fdk*o$vQ6Hi*#z~cvUwBodQ}7#mKu3#`+EaO)lV6DfF8c)em{Z=k1N`O@skc!Ly9PfHzKIMm6pXN8S_0UcCS(Z@p~b*%%A&0#<)x
B=kMt<3MvSEIe3-cgrS-pNM~Nrg1G}Yuas60B+*D+7{N{S!L{>|A9{Ls-6rKrw(ZkYnv@0Z`J;n)C2=X(J;T%|<r{ZbKR{ER_VtK=}!Q-
|<8Ks@pW;u?lJKP~#*;CC#`?UEWY72dC$3UjN4AWCMonvI-&&hNVtM8SL0`K*`k{wtti}@p?9drs5u@-
q@ezwl|D$Q`x#g5_M9Bf_|5BVQ@51=qj;>`ocY2KuZY?<91cg2I{SpOVeKeUW3(ciMZN*laKTE$zY{*8O2Ny|MpCV5k9lGkDA%iHtt8)XA(9_nsZlXeDc;
2|h0J*zcHE)VIotIis=D{_G1)D>9djo^M#1dm4Np{H{k{3!k9Si6Tj-
`*CtjveK5<Xaw_|Ec8Bz+XsOIO*7ml)dy1whMMs@Y(Rs=OrSWw227#T}Bl?!OpF(@U~>Xd7@S*bucbuWhIBesv1w9^VQ%McoDq7t|2(L0e|z4;4b0lLFFK
=PcERA1STp}I6V!Kx{pM_zW&jCMvueKvyvFbS!6z0Vysa2hsUCM`bD{P;4eO0Ig4)FpZQ2xbtd8sbTLlHTLDMBfL&hXvPP1{aAz3|B!|)7OniT09(D-
5q(}HFZK6Mm*a(hZP46wY#ciYx<{MrI{ILz8$I>j+%lr;5o=33TeJt$+@`e`&!3mqkK4=WG2cxxk1o9fK&_3|!<w`9~UI2$+NN72_ND9gCAPZKMzatft1E
@Y)NoK<wY=Ea1tEIPM%TgIyk?i9qlqXby&Sn+Jg}jmHI%@+B!U|p(Y3-
@O_oIShm%fyZlJ=vS>OMLzsTFT5#o&G@53fN#@qTOpIwlq7yOYcDe&G(<5#S<(qZjZu$&2|BR{>r-
kdyx#d1&<l!ul!cxZHu)1heqa$On9yW}=m00#^wS^HpP~l-
{@{^b>FM8SFOeO3JZD`eQW#*vk!21*r`y7wjc2dAspJ$piRKS{k<2r^RVt9E`MOv{x*Jb9^bfOR{*Z-
H2xlt0+FWAFY%7C?BA6KhzwItMOO3f%h0MVXo3D!+T*Y+`jKhe~OHDfAn4ct~Fvh^s$pLNqNsT|3dl}QgD`M6RiMk+TYemt#;fTIyhw$J!F(*no<Ey3!3r
<<zfjb*JwGXmR<$ePFHYC{y{7f$51rR6xEFuj{HgLc#<F~>1Ju{p+;S4805kBX|Sskr{JGDy?Yh=8Op)FyT(JucZJnl?xc*5y-
&O7nba5I;^ciGYq+9`fa|=2|Kpp)d&-
tQ$L)ZR?HL~E$;Z~ktmCab6~*7~ne>y^k#&OIc@eX(_DV8Cz5GYm6xGD>R$5@V*8~62V$=!db?L1zSQI9yak?dJwt(ylbkTIrdDzqM6knuxRLoUF^c7hkJ
L?VBRI;N>z*p`IotnFzTwqb!tL?Csf@QvrTsc(Hgv38<1>Nka^d9d8CxN@>44^XY(T0Opw=$j$=cH&}9_G*E@d(ib_Kv0O(YzPTg$vmsvK(@Z$#A|oMYf4
}X}i4L=cW0)%UJK^jNCMTX%6Yk`nzSeE8GhYlFQheg0oP9m0&y$8YBZ`jJ_BR`7`h>G;=DtHo(mI6imFkvmE*?eGTdfJ&>~ASx|&A%}&9I;uz%Y?viOt1&
4SL+(<)!a-xKH3Cnw%tFBz+0-SqyJGG37#!=O+v_ccWqa?}k)&Xsemd<{{Ryr!|rQ5^VZL{Y1{@aD@&{}~Pwl8EpN6H=1bo-uG3ID~Lm;-QQFo-
?%U8lt%U)JA0f;J{ek;%!;_@bEU;*7QyeMOJqUG;$uG7I9Wq0i=L=#$ve5HM%vMacb;r;pgd)lyn{z4s7b=bl8%xU2EG_777dt0QN8@oc{51l8eQQyZxJ?
V%^J-8!TXb?!n|ceFa-KZlW+tsVd_f-8_NT!w5_?!g`GqY{Is8b$D>z$uN8g|vBGcQzIGLiy-
2?sd&)3nVbeL4Tdn%=(U~rgRpt@zSKGA!7rF_$E|M)PS?_#BfI~lRLYp6B6cX$bDvj>31by5^Ro|NV&2Re}SHuYW+=?sGo5o?|bMA&9D=775qoc&T4<utN
VY@Qn-tF2Km$T$_r#fk7s3rv$V31RV<x!h*>_uOUlcvfOMIAwNgMY-i=+cQ+Oxie=w^k8%l=V&Oz{hJz~e`M>Jjh$DCUk>WI!-gZ09ZtmH-
1CaTCKLQ7N6!Mx)fi*+rbb0BvzL-
`Z<&6vLl6=PFGDXoOff#cQ{ZPBO7D7Z;G26URs(2;nE?!gq}Z)hiP6}du|IS~5Xo79u^bodOMe?oLN&x=lpo*GhH(~Zt(qp7kc6vWMyM)nv4(^Xu?GlNe;
-+4uA1n%wl^sBL9+Cg4#m#_^Z8`&?9jtsI_c|Nk1Dc!+x8H0q+#R@|%qmS4iVqg!I0!-
Vd>;gR&d8@7UCa}}ujriO9jurE4<QLEeUeG)Uq^*J|OUzJSJ=jn@jI7kU<8N@zKW^s&#?Vf1Uo26#@~O^i{T(#rVx`TnMX4=p*ANk~erew#F~LDnf8vMj;
wG~X{W~y+4)Z3{hVX2h5&HyqwdIt8(M{PqZ3*PGqRDLG(%>|RIveBFXz*XuGxOo~keAp9c^ozL*v#)=1Wm^+$}6kB(b;%RU#JsMCHQZX*mblB`qTY|UzsG
G4vq$kMLOjiTNJmH0Tl}UfX~Jw6TX_RtGoa(jPBqQ(1LlydhoE;8=OTVd<U&V!`L?5NM7geN*lT@p4;9+#)J2!n(L8v8Rn+X^^-`Xo<J_X4`)M5S-
rSlRJZ$~DR?XTUwDr?Q{ur_s1tCeyK1|@7dw|<llS2;TPSB|OT0gLR%wr20p=bl@>=J%v`Bs}+v;c7pIn82eIK5dEf4p^@1<t;9&(@WH3tGSdA43vZYM7Y
zQAjt!*bs!fOE*jLv>hb)Yc6>apj^DWHsn%{f*k%{1<tgCbXj~nf{iutMF?pPwaib%S^|A#eSk4*jn06PPW#0{^gsDN?MdZmcNHt@gZP|oRmgdGw5zQ2N>
kF=^pk)%5S;(5WSJyPQ~zNk2hzEZpkBgdFaBHat?vd;~MQ5-HJW-jE0l{UcABgnJ$evCpv=r{0nerGPz&!uPi5?B`<PPpv{~CCZr>MLDn&tfJTR>YbMz!e
+xY4pAs?bbuO|RNzuHrQW!7d?d8t)JKV?LNE{IL)!E>42Jb4DozK(*8HDL%6>dZ-
D?8(Qv61L0T|yS29{xQ%G3h2>0(p~9uA|WRM&Vn01)C9_z)I+w(G;E^DI}V8ORY-
=`|q)Q!MEa*J_;R=dIdhf%Y3q37McpDq(wjtdTzg^C%|EG$;n~Npj8l0+`x*5(`i0mQ?W_@CsdJxy;&M%o#w5T(~$votbK*aW-
DGaHlFw8ewtq0#OlQK17GM|?G|tk+~I|yXk@8%kiXXwNjsKV%w})oQA&s4RyI=X(_*9krdrZoU|uiOuKP+e#hIxshVJ6YxLs_&)6&??s_U-cS>D0!C9*jU
^l6>~{8wlJ?f_Pl^kSnNzz^g;xP{2>ea=3mjz!(<8sv9!YcVY@2ipn#js@l~NX}o9%6JCyUjdcr(EDo=nge2?B<*CN3)4fAYiD4Yc3RPJU+)H9C7h&AO&Z
RV0;j~@s2%hkxWvkaN2BgWM#w&tmp=0a?6v0)e%gPY4K|9ZQ(W6wewv1#u(z7~q*b`E-
CEOV2E5xno}R<G<;?m*b%o~`I|>uW#_lBk*zvfldtb04MhVsqc6RgN^dKS+$tE*VOO#4j733-
`yD9#2gR<;e7nI)!DNWp2*e>G@iw*vTdT4FPHp!7+z#jfhuriJ(xtY)YW@dGjWdE8qAaQq}rbr#xR%xL8r+mO(BX13Lg1$;V<0`md_qc}H<@s_}22Vlx(L
|gO(Nl+zvr;FybnpyHh2DNs)=6I@U9fgR_VzDhj8YCVIjtEd>7`jtahOvTl4n@$$YEe&=M~ws5KnNHyN1KI;a|FrJOYN`Tj&ET$zi_T_X|$(i6Sw&H}3`C
>vXsi>J!%pdcmjp@W4Hq;(sMJ#HC{q=Py<gI>L*v9_~d;h(*pjNXT~v%Wh4U$@4{=(*ISX;tY07-
HqPEUZajP!&Sw2qmHmHu_*A{b`mM_K=YYaRQ@QRg>7d8`hjMP>P55j!njkY5ZWVuRn`K>WhXf-mIP-(f8?Du&CW&|*-
wpdBpN+Pj$(h9zad9<SGzztPiAe9+Z_XK!}rPz?<Ag^|Dx~go_Z$NW|+^x-
C3##&*PyuoAr)VhHY6fdWD~nl4uz_5lxGoP0!j1+C_Vmb_f{aH`OjA0UV+|jOFN!R7IYeCYjxo4nY57JLNt_T!yXZR~*MaL`tJ+fy?w|@)$mr{S9}@`cey
N1HKvwS>>R6*BtyrrRZlio2>`SVpC<Eygt;%=>~qCI5tjuK$3#T@g;msx}7+LmJ_4oU9i^(M1X!I?+?9<WOo{y{plPu1a&ny>f#>5j|C=b^@2dilUIcj^+
w2WXJYx}C2~!XkLNX`_=eCcZDLSESG|cmS8QimCwK?dHd590azUks`jpp@hoP-fTc8V<*R81Ov{B$C|0!qImK#}l{(y_`Fu!X7Q_uupE7pg6^%WqZY=-
mx?MU8WqTG_DTK9=ZpCr-;GqY^)yyz~?4Z2bm12eNOy9Hgo176B<!T0oIr~&`io@CZD-_n1;Yq$X|<9i_E_(WR7Z`qApv9t+J3?}1Rq%h8^btKavbCt)LL
EGaRau2DNb2j-
7?LkM9EWq2o?c2|asb%pvbsNfL7UK;31!s*l=vi<g860U%P5|ShsC0o5ZLPQ?4^%b)59C6mkgeJYtb?``eFCoHakU=m2)pr?d?W4eJI&UKqN2OL5N-
AS#fmuFTs`%DC;^huIl%8QDR7PdspTTaqzp<~^A2uhHwBLHSkx-EJ?{v9((>{E+hwd!4o9Vcm424?HRiDB1FV@_;1637`<b8jbY(q&?0YtJgzbiW%23=Hd
@V<m8;RZN?7$hiLmmKRy8e)xn=g`dqHV|Pp>apZ1LvrIg6*PBVOQz}4wy-vi{as~sF$$S=5}^+!zhNciM{f1X`b8*cxPP$Zno20LTbT=G9%nUv#Bb0GJc9
DaMoT1Ir;O_9<+!q7Rv)6`rN;dM$rF6S$zz+7Ar{?;O@B#U0@&erb>EuBheoif^T5+SrlA`^W;+6Nav<Ta1HJ;U2GmMB|VA^A>~cNx64zUB~oE03D_cAoo
B9^z(WcLtKvIR7F}g!0&3<*dOwn4_crd)nRo*@nU>S)${no^@H(~|IoW7yHU5Rip}F2c?0-%R$XWi)3K9Z*kV{%M+r-
gUdz=zFhx_v?EMgad#BMpQxyLV>$qVJC@ZCwPp1{-
ni<t+W^*w;x*<8M^&eRf6(ZCcMYu3^B_+N;=^53k2{S(zuUH}Q9GHaW>gOvaSeV*7l)Zz2A0qRT|A1JBSw7Y8)P-
$>qq&jX^323$z*!1uW?Ot>guj|pm!#xe*d3zl;%~_Zx_hQebyV8E(P8SOw)AFm!(fCLY*c~RpY-
@^kg=b`6LVb`6zoOqsCUQY}iiSGN=&IzOd>42%J^Ej20q8%t#AEp)Td4PT8o9p9L!2kUA-
I23N4nfe(ldnO%_{0%TEcSi+?EdmwE#C(?*VJErWzlp$OhvkkzevGRLA~G$|yRV;rsGbZ4El9PNJ>!WoU<3B21oL-vC}Empz=^1@G<#e=f+M?$sJf9r<VG
LMsEd$ijahmpcb9V!g#{yvzCD{-)xTIgLzIm(hkWhkFhTnGMP5#0RG&tLV4E19(GoTyE9^x}a^+L~(9iF-
9As)NfX@(Vcjd%(M<W>O7<0p`2ZsN1z`*MQZ{arnT~QrH-_VPm<EH3i2f+87~z$2`D~gEF<ERlt$XC1%cz3Ab(MM!(3=FylHBLy1IUaz-lQ*C_UuDY?m|C
;Njgkztdj$y&3sI&jDJ?wHtCOW9Y@$TfB(71Mt5(iXrAXFs;<4?W_RlpdBM0!X@xS(h5$j7kCl60S{oUbUQef^m9!ipOgYTpV!4M`}*^$(r(f=^%}kxI40
V968T$sin0wo1INioyvfy_EdkR0PuM-
>GapbK`K7gtg_b8|*g}aX=sn*VUeL8g^Z;gRBVZs{{zJ49@R#%2rHze&AH1s)QlmmY&3C{tI`2;aZ)^*3A$$Yd%6`~^b|M2~++t0H2O@Gg)ESttcdcv8cJ
1H^kg=;_pCS1?PvG}%gWBoc<mvJ+yD1uj`q24WW+`Nkf!l^p$xnV0O}*o4&!@92w6xMk^I46ICjq48vdc3sX(BZRKj#>CP7y>o#Aoo)cMaBLkBvf*x-
+E>_6+(s(w4lpf0NA0JUC#zS92-VA=BU?%|m0@@=#-#0XM+c!?W?7@Dbcuy@PU-qjYX6)cEY?VvS?E3$k_OC)}?bxikCB$FWz*_jwnk5nTnTno0I<Qk<)}
4S9-pgCC`gx(~&>j*5fOL91Z5fL-
!KEpO<QE4$H7?HyU5y>qo;`6CUi&2T2~3GSyF>IrmR)P}d>D76jjYu|`7VqUDnYelC*f@CW6#&7agY!=D~&kYHBM4ps&kU4n7pZit-
J!+%0&$*+YmhQ{1f(uFO@Mg3%@CLZk<@hvkQ<SpDi*&9k;8D5B3h_F`V`meND+f4fw+b^*lUH&-g&e~;yw-
kzu6Rb$#lSxsBmH6*T{7>Ka*3u(raXP%JN;?R1o!tV8fH()hqw-GGO!9mz=-}}^v8{rjqIe=-)L@MB3}O`(K6E2>gV4>m-
`m5dTJ+J!aoeUm54k6*2iC{FuQ0K<q5_d?JJ`E75^=lHJWHSVfSjOhr~2sS=Ci9;Yz*)b~(8@e}wNv?j?4m2gq6U#Mpyw!|d{^Zzesje^ZOgZBR2aOsAt)
_+P0ADMl0cec<FSh<ZpXnD?QlwG)+y{6V%x=j0j5d-ODRBy9oC=l`SVtis#4wlF$yU^J3#*-
08^hK8A$nVFf|q+xEDnVFh29EZ^XhncZqXwq0#ENMnMAnES=)~9^6EzO*>_y4c8&b5!t7M~yqw-
+t)?ciT@B0sr0GYOlDQ=T4THSjgxhBA|fN@d{O=aI*vr>%M5!il6ck~u5~)k7Vehs?ETjNJu&3qE(eRyM;-Xer`$TVsyrq=*k6M3+cMwP=D5x?H-
<9#>oZM$gJ$V|Va(b}}t!ET>a(ZmIxRq_pbNH8NTrf*k1Yb}{*D_@O?Z?<QY>o7f_H$J%aApnV|sSqUA+Zrq1Yg6!QMb$Ku@?9)HULujtmpY(U!)nkDt@d
(cc4{~od9on)IJaO;EAf8~K<fVM;WKYx>c6mHBGFsEJ<SLOr)&ozA*GhND4kT-fLPgcVe6_fWmRL2(fVj%QM+smcyU}BGidM?Li4z_7+10dEb`HE-^-
yj)A-
Kz!n0AK`bN+`0nm=)}(wMBK&qVoXVVXCRjnslO;40Eqz5rHZeE5(|ggO0RN<WoqSRaTN(Dsg7xHRPXZ$cm7iItuYlrz!rXkClxKCux_ZHM4*z7yV!p3oyg
!(hGyW_Bm~Q8cEv#n;#eyu9Wng`Br!dyh{XP~X{YfVmwqi_3e;D(gSEk4NBrGdgk!l1|k)5(mjg@E?tdwt=4ZMtL0iv8R7NW~HJ#Eun4U<A7;=g?Qx~y(K
MeW)_pQ|6m52MVx`|bS0P<G}WKM{cI2KFGk?+KEIp>j-W2~0COi!5|h|aT9JH>W+K1HqUsjhIHoKc>+8vet7r9p!C5v^sNj6qkLSSIsI^g3Es$`W6;F-
uM(_+MY8MjCU4ODs6v=jaLps&{w>S%_!MbiF(}k0CLmk48#*bwz_ARf8o}qQdG9Y;_jMfC!1_d@;BV~z*Wxe<!$SL)+7eOW_AzX+zWtUwoS+9hX&{OyWSl
WFduYVmur(X=EZ*ZGHE<Da|PfD@e;!ipYuTi?;bM{$LI#3zw2qqfZF#IKT6!0GVQP5t~z40bL?r(xTz&ToJl_0~dwZ>RdD*6Y^!|IT?(OTp!E3O@d{!}@N
Qwxhi`cJmd$f2dC+<@*(UOOYq>f5uK;*r0EyanHZ0*;0HVRuXLbaDJk;F{bmABg2@uHX*T8Nc<8km=#`-PpN^-v-
)Cclsduk7pZCMdM%+9Uo3m(u)oxpE40xMw!(X`VXa--92~)6;qF>KMg0`xq~DEUX?1q37Zoi5X^rJJ%Qi;2dv00@dsHXbOKF+yik)+K{G+=68sOcd9__%<
X3Q36XkOtrzl}q@NO&sWIbZ<CuiX9vC*Ex%4y+HQsfz#WY!~bF(29I_%rY`F3|hYJ=$zItL`L^z&da&+T34JocBh66a9#;bj-
p90u|u?7sqSs^WpRJoIQk&)}3J3;K6c^oxVr1Tzmy_2W{mS5-#wQ`dmES<z?mM4)8n|1&01smc!Uh)BP;QbGeY%94&zV2{a-
X;ybfEb`D<LtIFm^cU;Xr$`Y-*j*jXvwGcS2%Id2{mC$u_t9Af4us%Txn`wrtDL<<GVAuR!nF#)!I^ecEFC%g*-
A@Ju>f#<~4X{G)pc&C9s?Yw<`yIs?*p#uaD<oG`{4T9G?+I+?FM4Sl&^oejN)P)L(1h$rA}*!=jTfhF=P`O7G05xZ?OpF#9b-
7J1<$e<2_5<O;9~wEEmquyc|sfLp=@v{;1PjbYUmaJrq7VWT~|eI{X5J%Pm0XeLtJ09B@eup*&eH#*b20w3Th9nPN0XJ6)foJq4w1$rz<0xY7av$Xhrscz
Wzf8*n;eyyr;LEd<q%O=P<AIsBKYkSwJi0>m;%9SZx?OY8Hd!Q7e5SAMX2A%3vjPJou^ZsvA(qD2O(Q>tL{+5#%wH_c3ns<?I^xpFcWcs7w2Yc2vK(*02G
<1E}j&z{L;(Thav*6FrXB`f|xRbfMB1oHy-Y#(EaI_7^;TL}@*%coR)$U*kSDo2-
x<Vhf0qzU@+R4VF#}FH})UFD+^r_mm{%d&(M~A1y`DT2_+b4*Ck%T5YTY{4VfV9;$hQy<unFITFQZlykvE{Taz-BH<06#qG=kz~a7*CXtP}uHGNst><MsX
BrxVbK$?`Wli(W6^Y)@d>hR7HW;tf9*zlkB>16sffsDFa|a*j3G<(61H@%=LpBWOKxHD`$Vl=5Kh?(KhIUu6G+l&mCkxp1XfJ#Xe4S%qZheuw#^wBLVXFF
wol5O5szrZTV0@!zp^x8Hi-r<`UvS#jNz_u>lIdC&d>y)9li6ajJMAb>Z{*fzns*>a-
T|EDcX0!85Y+?@^ylb&dtS;s*4{r?Z17g%(?lYQs+oC$wV&ix3Ib<i3~&J&^E}Xro#|}E*ZHf2_p)7RCaprUgOBYl<o>SHaloCJs{a+;YhQ{WQWv<Kn*E9
YVkbCundRjMwu?Sz2>#7hBolD<Q-Z4bIjY*{)EVdl{)<G+OC$@h6~>s`P@?gZAA`^NGH~E-
w{MHf{s*$TyD8lIXR?}X7)edI&pZ2pb?KfB?$);G4}J=Wyb5gmS{wE4u`EMs6)`qamFPg{&B>M_ViXB~Ah&RVU=I`t<;Qj4Z(Y~FQ62@35pvwnPWYOOdEj
ebqPX~5V-qeMY=!b@!}K)T0XytrcmdufmVqbh8k&uM@O*|PR%_Lr*J&sCOy-gOHEO08T~RsuuNBL`!h0{tHH96ve~MJdxKGs|lehW`If_hG)5kh^oZ5w(z
94&v3yP!Ka=y%iV0Q6S{!2SaN|Qu^Ko7oAnZhf(Glj?dvh%~S4MZDYk$v&(5q)3|aRvA=7sV%*J~Eo9smsLx(G~b>FY$!9)k4?G<Mpf!Ee{F2z1D6r8lD_
ap=Wr+D$B>JOG0zCtDzgtWX{B4wWm>3eIO^x<LDus2H&_gY?oL9+ofAzM*PSt;{?^CrRkZ$=XRC7z#i<io3OgE&sa&<ec=f{L$$!=@I9F7Sf*69rpSFd7?
6R(yj<L7Ipr(wQ*k#GkC*rcv+3*?Sw%RFR_ZHj@6Rj1L4M4mWPmtr?_oRqZWLp_5sy(7+zRF@8Q?ZuEZ6|$;s4Q~_100+^9`O?3SX6C!PKy>@;2=|(8?C!
yLK1Z!!t!B0QWl^eD90fS>#qY2kZuF&~L7Rka@q3szWBK7-
VbO*n3SKyM$`S@S*M*yf#UNEiRbolzz~2uBklr7eqVEsq$VhpJ~|hSwmo4^o9B62(QNP01NcDsNdf*`g<TT@QGgqi|ts)fB2<YfG)8|i6ho+It{!(C4AGl
gHb$7xe}}swF2AVZiB(USR!3vQQEyrTxZ|eH-B-
s>rQ01NhxhB_}s$5pN_h$65Ppl*}38qSqGXzW<+=6f5RUMl2VDHSG2aN%KITdauKTZ!l!xEKS?q_0$1WIJuDV$%{_N`1Q<8zAd|EoIH6f%IeQmdUMvNxT!
vshBhCIO@5|v@Uuzp*7PyOjkYHM2pAvnn5zx?FEQ@0cypdz<P0^Qhv=C$`aCb~?q&`4)7xm~Q?K%HSW`+Mi6G&gdQwzw-
%AfR9TCymseq`%#I(|z%ZufT|65G86<t2YqW(svME8ByGL#v3=V2;s1{Sw?M>q>9%isLh|0SmxQ!UwjooRM|7D=kJkfJ-SSbX!Y7mT(Mkx7MZtlUu8bThs
dd&)D6(nrAfsC%D`3!#fT<-
TmbyjfK_(H#>RSepW!cqSpp?<TGt8@lZIyz`vUbHx{{B3+PhJ#qFFg*yr#}G6h<zY5pwXN%m@71lamkw2NKIe#wYFM%cmo&gsD6ov44pizD~&_jqudqr)g
$v~!@m)&&=`M^iQa2HO>e4zDqWyL>CaeOWlz!chcWjc&1%;J=dPL2a~i9WCfk&?$BeC;}tMWMGL+cg=z6S+ig+-
(S2uFJydj&XcZm%Xl?o8eK^`%V)S4IUJt@&K%GU3H&3%p+qqgcKcI&3F2s=E%kZp$YE)ws0&kW_$<nU;j$zg-iRl8y8-
*^08g=wpbv0%%4~mu87P9Ya0G7z*K}KR4GHQeQ8inV1&U@>;P25Q>k!dAcez{d!(Dc)c`ED$cJ)bIN69CmMmba)t!Kx8@^;pd0(*pPdXvx&GsZg)e8L52t
TROx7t>&8o(u0Y-l-
+xGRg;FH1z95<#2yZp2TyI%j^m}6lqOc1<nIk<7r?v%;;wNZ=>hd0W#6OMHEv@*yW>@a82m%+X;;!FOZWYr~S(=TlL5nc|czbjm5e~Z|;GUXcIIOydW#V`
f(X(gujqlsi(N#S|}3rs(2K5vl{baM)m08z<%J-&GHlxr);p6_&Mu{D$DLxVN%(gfNMwEQ4P*3@o^@Q=PGDT6F##n5+(|eOU&vUBOo^bPPzkx0#A88-0X-
^Ui}@s!3T{vfxy9iSFNoNiw;L8?26`Sa}n|-l;ug$)s_;b=o*}{8>;=(d$bxo0NL3e(0Lf-
n+|QfGx&qaS&DZ9Kag^eO?GisE$|P_vS3nAZ^#HZxworTP=BzP)PMwe^T0CskK-8n#hwmL&i$f-?=HB<%i)1YqOFj*ujw8Ot+U0fQfQdj9)7-
_MnSN1+=UtNU2P)d|FV(G@|5+^Sm$pLUJ|;4hf~7ygA?p<_&QEa>m?Ri>*x&+6CadmG61t<gn#nt{wV7W9;s}ygEk=DHz4Qk5zQdyecch(^Ewvj#q?`zKF
s^4g0Icx&Lf{|J~rIGA*6q>d@R!A9lqb?GjKLcA?u@Gz~Ok4Po@=s=$9DojHheo@K1S2??(<t8=&jh0KU`TG*-E;CgS|+J-
d=J(z>k7#={bZK=&^v&@#{9{f^zt2@KQwLMR=yFW@X`6<X|5L^E#|`KNiCr4Rq62Ssk)R9OMd7)ZybRT5>K-
{tdgF0!9IQ_BFyaulhn_9fqybe{FRaG)Rl>Uhcq_{xCc&@C2tn!~?UL%t>F)!tfL@(e!9nXP5?EGvg6*w^F^#pZ9d>7)(L1U-
)#TGY`9<zRl8&Q{|VbdF2Vg=A;S66Uriv(Df=zGbMWspbnVp_Rj*Xw7gv)vsOyAMZboE~JsV&~5-
v?G|DqJ1k#|bCLOYH{^{zDp$33bO$c(c&UdxJH^4&BVw*~6gW<+L=l)aMU9uxAMGoPs5RxHn1igiu?0JgqI5$bjr5OM!up1ja5VLTm`+YA!@*0O7rwXLGN
6<36155SHIw5X2wg0rwZa=v&Cp@9vSY6v5`9sPNIfdNNJ82bZfR%4#K>oyhb{qL*;S?mr#S<G##9%Fa52|$wq839e1Rx=2X~+(@2{f1ev4D1G=FAn<jWzy
H6~mfRRHE?8F(k;a(+UKX)k^<c7+(>KE<wj4Y?g=4X62NqpH7%*kRPx4~qBb7vN4+rB#4`pA#oLrs3K&AOFjkuXV>?p=Y+2ObOiJ>7YkfBlLq)SMl(ZP&d
*l^%?BX$H=-$W?Cqk-`e1NBg^uWkYp;PjSE!5W7I5KVIB6uz7(024ddC3W9k`5kL`0>VDUv{cfvOQFNRqg35zS9dwg(UDeq}!lDUmEEdcYyj-
;&$z9XxoU7Y)($>0r4<b#1lzYKcWbCvaClI{@slr^{!k<pd1rrhK1%l$C(?w?kaAK+=Yhj%z%>R04u@dF8^tu>$j`F|cHSF|0xp)XNfg&lCJnhu?|%Np3Y
$q&KK=dBwo5&ph#N^BfT3^bxYl#DQy86DaNXZ7-
UHJ#5N)9hwx(uHOr6x^F(&jvBjvkVxzXZUJkhk7tL5A`HXlr3?2WlofcyLerqWqh(|9Bpkqa{k6w@_n$My2g%$w&GL9UA4bz1#3jM(ayd_@&ccNM+Wi$Q>
r<xA-ib3=xXIo{1o;w{GPOqEQKy$N#l}oL#-@dt5=;%MG|?ej1{wJE>cx&(1LhTpfG97{$dl<oAv@@zgmm^3u&Z-kP-SQmx7bGmT*JHVve@l+=udkXQ5a8
UA9s!V`r8baNpR%{1AO8#*mvhooGtV_+N=6V5Zk|ZkCD0CcTnlD9)6wCa-
U2C7mD__6ARco<Rjdp%az?c6xg?mCaCwh<a%^_%`K;=ngL4ZP>$NfW_(*dB8RH8CUYhgj3-
heUoN{dq!um2Q9!@*41<RFN+4|Rg}S~$OHCe`55~9yHRzR+tlW-
`~lg3{HaXy4&Vor<iKrOKb*nkX9PIVH(;jWg*$kPzLibYHlZ^5VR{Wti$fd+x?}YbYIv?3z<1+fcm(&;*19uX5kH3RW!}&_z6-
o;kKkEeDR|8&!A|fBsrSJ#P)wcX2;*P0ANm%^ICALmO~nJ~Uu0!;VW2dyVg8i|utJlA!yG;(Ki8G!fx+<kDHSyNIQ{|5duMsUpB>;iya@PvN&F$|OTVEg?
2-CGuGSSQ65E_N^JRv9_!|DFm<!a^OE?x7b<6N(tOD2WOxiT|8;+0>;m<ge-
5Whho6EU%3e4t<#U#%cem|Ouda>m+U9cyZ3dh0cWGYUER^fD3f~Nq}wmuz1w)&p)vDPwUaJ*X%@^lo<l~?FjZ7C||fqS~Wh;_ny$aLCH+exb_FZELNY~T-
IIIVQPg%sTp;0;Z+_n^Y*;>7ysG`l{qY1hU-WqE>N@L~q-7S#hMfMd4QHC)aJkAe>Ta_Bv`;mM9L%IzFZt3qZdt2QZAU;hY=sk*ceFtDArCf1}41j;e+l-
M2gQZEPX)uWJ){fF&vmJ*{KjYY^^nT>H>WOHekaCz|SdML2==vi%(Qik7wztK?lGhPe2Y$xGXaa4UC+6;NA>+yMcJ;x`$OMgHrqSCUFtGn1{<|V(y&gF_d
2A79E2N5g5j@X3fjgAh?ArIO6KsMUg`%V;1%`4VB{d};N6gueGgMT+8I1w^pr=d@9(V1Bk^yKHowe6u6`V{ucyOc+v)B9iCL$Sn{UH<CGrMI@{;@Rp#E|v
G9H~mZ0lfA@f^EIi853m6VXW3TmDnA?{q$>DYQ0!hd3Fjv}^iiw{G|E?oU|vMWYt1}Yco=WN<&?WPyU?)Wz9=nXhD(}@$Thh^Um1=idCjc2v3kTR4O7!U*
fyFzRMZK-RgzKtrm1Q}t5x)vRTD_0Bh(EcurY_eE0?T5$Vva>!$~ewN$$2U$PFqF&VtNt25^}^PfOxMoO}65Uj{h^Gg3Z2QS8&(2^zY>J3A_(5}uR%vb&@
3`G&|h1ZjJK88p)F#KyZih?Dvd))+dNStBdx0kt59ts_O?2v0Na;ciw{QV3iaGZLJ9vt80$3Y_k_Fr$1zvZ@Ebv1`EXp?5^$4jRHMlwai@y9LZyyWptUrf
pW@Lp!2Xt=gg1_z3wuD)d~mOY|uAiW}+(v5P3KU&7Mg6hDmnQ(lDhMl$Ti%Li`Awjm2O4Q@qWQ<k#Z+Dgb{z9z-
=O*qv%S#C=3vgWC&{66rShS1MIu^nQkLf7+KY#H%^7<_>*mTzOz&{E?gKkF<5j)+&{N!n;Qn;t{iv;lf~cQ*M4^qUamEsfv{winn4^C4$i5BX3F<DuHbho
B1`P|NxHi}7d~tw;ys8Yb*P!KyPwR@KkTw^~4XZCz7#gSBrHS>|Z13-
fO}N@S)t+%EBdLd!V38wl_YIuBecUT3=Sv&ef?EWRyk>s`&WS}&lR(w_AQj&;V_`NeCqqV%Md5f_!L_A7N~um}(q#ziLMjGir=Ije|q&W*C1Z-
h7to+5{R-
q`GKAgjxrdRuV|RVIbR8uKYIn6n0E%HG;9>R?qW!>otkzFVjyif+DpOf`DY8Tu*O5*)%VF`rJQueCnViLM+x#OB!XMuqq+z~laxmeY6BNboVA3g5+ntP*f
ydqSgV6N+_b33G7Kq`=)`cr*dp$KR+>3!-}T8}LqHcJF(_qO!Q&P&pFlPX7PQ8lhebJjE>(56MB>k>ubfBcAml-r#5+n~=(u$Da}JQ@Zg-Vzvf0KKT=76Y
t1qq3h+Dtv1jt$1%Q>PXeFJb9_U0)A!I}-
(<Hj+M5T2kX7``+7i?*R0cnRUG4z?P62*c)X7>&6Twn?mSvC@9ffy7#^44pqr1mdleL0t5Q5B8qwq1kHF+WxD?5z>!RCYeE-
w}6fjc^n)83(cq9Ojlx&p6syirJ>YW`rQSw7qdNbnx&A?>s)p&d#;JY8=oR@&3xM7c@5gS(2JN&zc_Q9(_VIrM1sIrZ87<TUn@WTWTQ`^sRgwiUuT+&;KZ
E)>a*wtTk$B)Yyp4!3u}oUIp5HV&(|yxk$Mnac8$jL<88!7@iS(xKk${Ivo-3wt&?53~AJj-n#FoU9g78SCWx%mR_acnx$Vz5-
+Gkw`|x)m`>sIQJB?&XB!YahMUt)3LB)DI0<$FU;zT!FM~^`Xp*c{ek?hPcjoZ%-
?yx@v7kpxEk+fV0Z^~wHKgi_BL`xDW#Qmdqp$I4b}tWBHSCmojO{r9lMEVaXCfKgjO&OUnsf-hoacP--v=|>7KIym=<sGs`^GY(_afEsQ+n$gD=?|E7cfG
z^GzZF$ZdQ^grBR*-
@B6J%uiZh+QTIU<+^eu7ifKWPf`K@f*?2frXliAA&!<y?+calQn!M`W@N8d>j|koo$bUU9zmtZEXkH>#rgQ8uuZ4@eKEMPUJr4kZ`QJQPsfzQ&ryr-
Q&zale)qh#nlkUoYjCE`76m9>crJxE@wR@8%~WIE(4J(Xj$4rw%qD(JOIAKGBZ72=4dXau@mG6|3Ids<ri`C4BVq%1<pq<;BWdPu^IA2713hZi=L26?EqZ
|F5Gy1A1h}6?zl>tsd-oioQuqoj~%^OD;q;@E?>A?v}#}`a1(6hKb6P@>KgD&$3@(5#$3T+IxD9I%9Di9c(W;-
Gd1WCET**;8Q4Y#siT2%x)(*PIzV<EM~67##Xhl@7xg59F?xaADnFyD+Ky0($Y!F&?GqEp0(=Iz+2gF-
#!RcIvE4CEuN7TFSJ~@WvNu(<v;=(%=l*rTC~O9I-a*dM(9Ous?^)SJ7WJ8S&%IK-
27XyOS6gvUD+PU}9bgSPA;Y1?JfFn)Pi;_WBWp+NLZ1CdaJeIM$myJ?c88SYX|1f%DKH?_%eV7;_&5C$EoPnP2NQ<!;V|RBr+mistpRil@H=|3zr<QE6|>
b!a1WS==ITGOPrTL|(+EidXTmE#28-Jv%=CZIXm^r0E0&;SITroPvyeGf9%BP!O1slKT8n5xU|1lY!~`lpvgA^5N@xWR`|E}g<W-
Mpkdp*QS#|dvNcaCum;0W`VbSGu33QG=iA($<w1IO0Kf0m%7`s?Qu|<DJQq;M64YhA*3B4v8Mic3K`LBqHJSLm1Agu#w=BMD4>1nQGg@J!J0WT+C?YXF>`
=ThPjYbR2S!AKPN8B=8TAckF{_>e+nb1XE)+~;1INtD{<Xv<MIMimVZ-bZpU)Ua+goT)<#)Nh|nz_=;Xvzd$Fx?zJJaiqm($~>vj;gq`%%(N4x4<SU4i8E
D${&IE`y_NqXTdJ7kJyQN#Sdp^td7PqNN_eZhvJ2CQ{+hLk&9?kZFUqImcZR?lzN??^_}7<ZjxB2CWTr@w_E9y5rKx<SA1HXu6MF2>^Itzi2H^304e1Ts>
)YmH~0_F(D`sCxJGv=DR>AQjx)<-^%Y)a@061bx7MExmHVM{Zp$-
hGrVVusNbwC{5^f?%og6{bIDm&Zt*G@F(>JT#52n+n+L{|T%^5h3><^2tPL&#yY@@&9)bqXnf>)~?1ACX7eQhx8}#D(IVS4OBJJrG*kh!K;_3?E+b$qZJ_
c{)6WD5&2)mI_f$4mXS{>~UzC!n$O~e96Ku@&G(D59y)@qqhYq}{KPxeLs_Fs}G?H?qFisFh2L%RYE;lF3_6Lv>gE!5o^2+a|hY#%1!>L|TlkEZ8ESY7-
W<t6uU*4TrrlD?l_P{-QG1B3WlbdClco!ADw1+C-m$`{+2$iK16`SEahk_<mrK{FqAtKML9;B-
Fnmf<(NXLw=98Qs>dvh0CY_!X+k8`6E+P3=3`25GV*fmL{>!_TriUh;T5fc|e)ce$F#^YI_VBKUjPGCHY;XjfSewqswNF`|z#QvDr%=ZW@xq8K^C-
5>#z2hRWRp$k(ZycUnN1NcHj!2?7Ux=-
}sQP|xqH4#saHVU|84mC5e#O=rnv{IQ&wgh_{t(Z+3iZKkwEM<LR&oCZlATJ%8MKjq<`@mkIRBaXsIEura#NfZMx}>rivd%=8f?o%E4Q2-
*r?$cU?Q~{H3BfICrThw6yB+d_yl8$yWsN*)1!D*A1?P}Az-?#-
`H*yaL+%V;5@levmF%qnIfkFSx4S!EX`IyFC?0mjd7SUoCX)6vqgD$#dF|{x<cI5bHVKWU3&JgcWL;UlPs6gE_=|3HR7T%WGB8a@IG6u|P|QX6Em;kY(+f
@&OlniDHO66Moj%u}B6EA(e67}mcZ)sDtH!iriT>VUJyggn#}cU57^!^@=caD)mQ;2hkQ-pmJ5*`RqtLAZ#}AwxDmXE}!XRY}=e8u=(e;+Cgc)OQqrX1IJ
}4grbD1yPcVVv8MnvNJ$|=w~tOrj_84i<>qb3n>UtP$j<9z;MB8QFTAd<o|s#)|rz~z4dmae71^#2cdWk4GsCG`cgC1mu<$cfqn>ErLA{ksHaYbid3d+f2
O47KH5r6xTlQqg@eLd&b}(OR(|Y*K1tkzn1&Z|uvAh8jQ)2^@CbII%-
59?TKjfX}yokuPK}V2dmvIq_KhRX>e#n+;LTNCw&@+z@z%ujK)44(S6Y`h~J7>Y-)}R!ketpN9S>xxjsy3ZB}0a8GCr9H=AS=d2k%N+Y5Ns$$p2CFN-
0irx>*^VH>M{p;nc*u{K2beH3xow~qkVw{I=#%4Vgw{u6JAvX@T%mEQ=_C!9Og$~vR1JP*&HGqimB*nut;H)p8<CXhyljT@tFbRdeqgAxAmdSfW^uiAb(4
v4N^AG87^`gy;r|SFgc~TS3`@P|<*}&>TD}y(?HSn7YiLSH`*~v!u&&plVOV(ifJ*wb(AWqRGWF53|iTaKm_3dGY!JXF>T*;3dA5e9Dj>zj9!PdDau@)+@
9?iQ%b6sHpM+=h2kskW|Z^%%64}D;jcI?J$Sw>ei*eBEu>COk}aO_C2hi#S4bgH;V5>zEL&3Oa(f_owyh)er$uAdfL#p3uxxkO}B=W2a{%-
UJO)+XhLNDGc|{-(Couh@P%%M;>tlrup3-H965+u$wqRbL6-#PRAt{zQ88!|)8asGnm?!LPXzQsze;g<yBO84tG?)7jt_-
5>Zt^3!hOiMn2MJHOC}&>?VIUCANkYT${h2dk}o#Z7{L0vW!lT&=o7e<t+i>Ct<11dk-Qj49g3z(H^owJ_F){^MTqAJ`0&9k<A6wTS;Kxb5GW+x<I)tzX2
a<T$a7{wMOnscwMwIpl}=>lRv`j<Q!mcj%m!OLS$Ujg@$RIEwp9sm%i?S1q)G7WOxVKFnl8HGbD!zR}>AI)x+tGx$CpgIB2ygYb8vPVKIKH~tjspwzV*YV
-K`KxtA;#2K5+UhFn-2|EY3vHD^({RY0ArNE~uZf3)Z`a@j`Gp}2QrYpuwbuY{@`YBUzDZ3a!kZU;|OmnVx;&5X85wSKn-
`U?$pU<^7vHXe)SD{<URaXagP(7e`G^gX=>=ojj|BEQ9AymW>zy)2a*iie6`3^dP{ej6*0^XND^bfELU!<pyg5lq^Rp@(U20krk$~UYGei%&*^j3G<v!fO
5%)z6ul^=>n)86D>XsC$uL|Go@;onnM^6Y`?@VR|~{_>X$Pq6Qc@iYxzip?%uvN5m1JmPrh8b1hUl3{T<<T}q;n1Kh`ZM6Y!23}j}R>O4np<eUnGH6ItqA
f!&&2;cN92{;0XG9-<tBoNU0%7z=xFu@qPh+k1rm#D03!F6>-Q&27Zh-@BO7twGl^UxRfYp0OZ5&#jR)`-GF=|y~r+OBWR*T(5g#w-
0+%B7W?L*|WmWMc9nk;NLlMa|^%>>h4oKg?=gR%I7)&O7dl$FoqKKUqil28L#@ny$Il+I|V=RoP?YR4ztORMtzWV`x7hU66B!PmB`kk1JvcrooZ-
)(KB7MZCI19L62a`OFYTLe)jhTcP$GmF)obO;V`PB*iHJ8YM8l%j>MXd~DOy*8cTxTD`lOA?QiRwARL1oFnN6sL_-c#d+Je|1k6wbZ)cx-
ZX7aQ!Syxx;2SR-s|R$Ig5})!0Ojld-Pf#UXPDy#&mzYx1b54`&Xhti~V6+~`p75H$wB*_PBzqIhV&c^~Ek>9r}r#o-
I+|L5~Q;6DD{^urlkgIU6*&@b8&UN7{*Oz<sZ3yh!oC+MZ;jxNOyfc>{G*qf(C_Ml9W0AvDJsEho?A$M>VCxVZoOmMj~Y!rl<;V~Z8`mh-
ED;UY{uo~ha{Q}(3-}P>M2{4ITMt9&CM-#o9BL*n;0=%^<+3py`tLPoYQ}B_Ea;!v^^%Y_VaH-
zQ{d#HG9VP0&;C03b{VffVI(9v1Lgk~=)Gqq}UAk_iS1=2>1nY;8c>{Rql_*f-oFheVB}9Ti7rzBY-SI37^u))DyLK{3QgYBl;Md<^`ROPvIn<Bk=3gO)m
&*3BA>cdR4l@%A^6~A#>t<6W+`@f`S2Pt|3N@#_d^dPTSxK*fKeJ}xGPtArJkQ9^@_V5f<cppp(!)KZk2*oSA1*_Rs=KY*Opzmuu`r!mh3cETN!I_*qFnX
DOC9U*beuxA+5=G@a2M7zM)9w(8*gn6XP1Fouq`;<kr*gRM+Miz)}s%2*B8k|e?QbTb}&y-9^-
MOvN9iXusiIv(EYnAcCl*ooL+`@hX!!#=z6@+>@W6uhVl(sH~zrd!P|Il@e9DA@&`WROX^QMYiPXltz!eK>;W!y+IQX!s1(~%lf)Z6o9qXU*-
W}31Q1tC((S^KXL$*jzvhYg2B)`Qv`mm^JQB!4S^x*XY3PobA-)OBeD{m2usi+NyIRBs-V2Cji`;UqRz-ba6^s8O;>b0AOv$7<;--
mb(IIx}z$>uA*N61d3ib*(VfTO=Gt|1uD?5*)QT8b|K6Qy$i*w6qq6R-
0Fi4cvq_O&LJcwqJU!^PDPy8SwaRXvV4Tr+T$yfb0KARR|ZPXXm7e1J{&0KJDOeEa1Su_qU<;!7r+EY!l=D44Vht_i90gm@n{Ut7G<s<{Fa}=|2q6)AV5}
f^M#7cB@a!dx6SqyI;ey4X=nvz}iG!cYN<t)g^w4?<{8t`sw`$o#Ek$dR9x2~Aun1@2%hH?g44`**+->5J<0+w|HUt^fK=B0amulP>SLotFjk}Ff&h_=u-
>g9Fw8Zcw{+qHtB&?U4f{v}(iRteto$D$d);7j#J#B&U6sL)gMJ-
8tLw(7vMwH)L~E5PjXr97on<rAUf{=~maW+rR!6(z4aPD5;%f1TLkID~WfZixP7MC8MhL^0AuTyb1ysa77`)f|kw!*{K#(SavBYla5_+iI46o`?1I^b`Co
s>eSQ=V5z3Q`rcfDqv5s8Q?9t$rQag>*~G^-
rAmcAys8pdkU!wyr^!*X1$;~B2?10QKi6Zbjdu2%926RdahXRvpRt<2C`+q!P=y~4Ap?M?t6DE>^LsS_dGMs<Cus41b+N2m?d|%d!hzp8U9x*C=LKab{LK
$D{P%s^gR_9JQZcUI#%oK{~@m@OySc^A+~tdiCkJfy_vniT!<KIY)&MdP!VwdmNvKe+j1xE9i5;Y4;IjEcz>59FGY1Npgm_}!W8#VXKDtxTPNBtXhwfgel
snF-SB6^>v;j=9^~u)!^?2?crVKdnf8jl_41KbOvL&|$XE7rk{cLS!1ZD2>>RWO^lUQG!)%#ILKD@NytzJHG<2uqv*mVuUECHiTISLp#*Pysslfdq?>Go2
;2ic%<~H}EGvElyE+bk!aIc!Kio&ZYw7zdVn+mg|Ij9<*9>Meg%*9fI7kDD{DHGKC+F5>xZG(AxZM&wK96e{<Qf}cB)(E3gXp`B^zKuIUce}9cqP`ASBjr
4PNDI#+xr2|KE3`rQCuF5Z;sf+3sil^MPRJ!SQ6B>y!=8`|K8fI*3-_WQ-mBu0!-wky_TfWx0G}Vt9C)Esfa%^{$m`CBZC`V`R-
LZhPJ0Agf{x}gV55|kZM1(veMMR%BOQmPqH^)=SOoUCrL3>e=iKk?qWnQGLgykiH6U`Z11N_x3`DHg+H8F&JBTJwhrguw<Q&VV@+?ME{~sdcKPk!qZNh7C
t$eztyrLfDDJs$}vOrZ+o#JVv1wI{|>Kx|JjXv6kP@8BcYnRzrg2r14$0g)ZH-
%b<TA3?@6Hs@%7WzfY$a(<Jv#og(B|&~>6m3J6Iwt5%?7#UCD;<f$?Zknw2Tf5|>Qf>?oD)M^6g(?aNL%G1umiFMTc9s;9C|Ldide|dk8t{-
>oX5MQs%0e#1lF>x)Lqb<HZ%TGc6t|K-
cJL{Or#kY(V@janfBxREQ?v{Pq*$6P$Ba2A?{=xVwwd>^|8MKbsX%df;z%On41FAFUd#Pp50(00iI7ZL_S*2fn6E(BUbaFqyrUJ<u4nCW=PK1b$J5(#r9j
!~mEF9>Nyf<?51GG)8Y7_m3#1H4jFtW)8o1rhE_i(f@*pJXvw5f3gXzv~gXpp-dKYj7#`5D^4XT7Ow4j4*P@(A`aNf{gqnuq&h;|Yplj6*=KUivjRRNErL
&!!Z1fo(9S5`c?R7j4yv6)=hRgwPqbVhdxD2Oi+Ay@dMbHpT|tfgTiIv(S9-
($TlgO%m!4kh7ka`!0h^@`Sf9s>m+Tg+?#d<t)(0N2ZW)6E$DoJYQ#_#6z+XNAv)Ic#hx%J+C0<F1E5d?lxkX0ip!=Zl9YdFqmWs|3jJdL)@|^Ze%geVxp
R+nJ&#Gt}z^~AlC#GCt(_^3U%X}QB;J@n)+?617k!HbMw4(VIR{+m?2`xwHlD3|`4L65pX=eTmxVqKkN?rl(9Z72GU?M(DvKg=WUS$M#*fIRN){K~;ijIu
teK;@o15ert(I+m0Jg3zl=e!Ef?DWt>N(tHA+{<no)AbJ_iEF~nXMoW|uP48vea2Gl0d1=n0+(ZV2O&+&nq-smTKxZgpWd?ZBVeKHrd#-
+x#nYq*$QxsJV86*3ENAZ<3ETJ)ghs-
^o`a}VEj96$E(ABaG;tEJ$031KmC63T6wE%jY|)1!%yUyEGItEy~@MXL1G2WD_@FF3NcFR7uDi?BCSkj1HXDHFn*WXHyjDtX|z&2Kn{BhC88>=rDov$qw}
ny(M>c69B^;o5iZ2fv1|5v;?$ajUc?vUv1S{z7GEXV%{HVj>jzKqtzv%M7x6IK)GlGy=8e4<_y(nwwUV5|BLWU`Nl9Z3fE&dlnQ26sgR4YS{P)>nIvy;13
67uqfjp0v!dc=&<P9!nAK|@Fb!y3<TDia=ct$tTGqO6otd^0tl_}cNG+@0uj^b2xaB!tBJv4vE(7CXk`)pn(4Ff|Ubv_)YlhECU-glhdlAnN#N2gRj|AMM
>j4#ub=3`PGcwFnmc0SSnL#zpoKvR7aWfyz3h{&_xBQ2$Fw@cH^d>pgDt?@cggq}ck@f$}R%Be2Ws_9$kujy?59BjJvp>L2|%b<@idw`GgD{yt)&{)i*Ch
;l8QeSHsa*W24%`;@TJ%lVs7|joc%aKaVEsEezXaHVHis-pW-^c(uh_#2=P<xTg=KxdX8ae@Irsm>0ZAu%3--
#WXEBM0PsBXk9Vy?3;&Rz7W4F*c_7znxB!A4aa&!_F^W_%tTDtVm8)zkK8s{_AB^M$tu@1YmKg6L0AD<h2O`cG5kWq|iKJ^|cH!2Wwqma_f&E^th`1d;)i
F@A_BDjFFkY_$j2+esqr!$}+!myIsK02;zu!Fg-3^@MK^wBc9OCMeZ^34I{-
!<T$7SUob2jfU^>TK#VphVDc)qYIbTpC~V6^!(ahwnTk^zr*}ag|xvDm_Ic!dy6SBoByf4)@y_!jzru-
el%hKBOYjPfFp1Wvg;qz^}4AS<rhMC`E+d((t!h=36H}!?PPPm{S}^J`|$y14e^f{s3yS-tYn}xKM6+p3i=kj4$fM`?Q5crb^;tyF8;_K<6OdrVIE(Em!^
;LaOH4dlbSQs)A>Rsi$7rg)E~C;rv4!G9y-DbhjlDWUABo*@mE+fxP$8`nXE+kMAL9C=^`6tw#atU&OFR&`c{bFV*X?<^KWq-xbMHxURrgW8<^0&d1hCvC
`=b(9A=QyuPwW#UgO2!{NN#_!^M7HlzqtnB^yl<gROqXzPP)xr(T}+hP&qgr8-
#7Ub7SKOnfc0MZSmH!dYvEwijAti@{wpRQ(q81VXs5>amxySbEx?Y?g^V$}@nQV^^rVu)|Zyi|C2K+`vxK#MKziXqO$|t@)xTWLk0u|2B>~F9Hp$fjR@SO
S@nvJ0{YVmPP-
f15PUEtF1yS;sRocBQNk*)`{$54Y^|uB!|sE(JC>7e+;fSi)!yfE^7|VVGalDnTN?7r6YadY#6>4xqylX+J|$()1C*@n<pG!^rg;ZkrJ(77fXH3J1PBxBl
S0svwElh3*Ei-o(SLJ+Xflon^qs^1|H)`(y>@gs-r}@kiRF3{3ZEM-jV$qcN^%Q%XJqxU$B-
p*bZjis%bN@W0TDC5kKerE@nh0qVZ}wdpFERpIWmVmxQehl7^^e?W6l?Z`kI(=9$&@IEi+mZOwT&-
W6t@(Ja}<ky+f*^WdYbxYXEtkyjmWpMvuNll5hHpPT0c_T)}?aq){!mnqcLubDOELC;lD#e}vRbo&mHq3TLwGjE{%9eNYYiZ7@mL!P*2;w<cs-
bA<4Q}JmcueKhRq~}=(a?>ZxrR<I)11g0UL67s1zB)S9&KM|&o9L@VyWnzm-o0I5;KW?BY8mew^Vvvn-p>${O@J;<ZYK?AHk0sjJBDO-UStcwc>B;FBf&3
EUI9U;1#pY&g~Di$5NsV)mF_fN$ripQ=bLVtm}UXjK>$%{RCKp@4zC68<38ZIY=qC@B6eN#qESuT8JUaAz)rTSkyD!jdC!2iINt*2xhkI3kUtuP*1MPU$|
M9FfF8mXH&Pr2HrpvM3-
_`s!_&HuIKZyb!&Fm;$9)j@(o)4S^%OcOnyO1;9s?u%Pe*!@4o58TGLwt^A9+&W0nD=xI0^SKr;5A!VSFjDA5YPnus&okn*`^8%V3wA6}rwVhAxBKvpCKq
){@-vKXnlq&F0BN&_zFLv{mCF2e(hVtMn8V(v1S5$js<4b0#X`sE>OZW$_(zFug%KNB{518jfF(KOqB}-=UHeJzmzq`{-
u(WAV567fu@o_+h$I>8)izCB<&YKx}3i12fUY=o%}|cay7-S=s>ojlw{a3X`eYq~H-
_ojfZ>>$(_3e?~iNzlQ$8)yN<24XjtB6deRT^D`p1x{(iunL(_4?ca(P!SuJ6yok;NKcui)C*%UxM2Z0RhSpK6;uXn3$6Z$5`G%gMLzH+lgSCQAO~LTL`r
pwUfzFOB`aQV-Wzf37P393k<1ZI3;vOLrf=y)RKpf8RYQwYR&bTi4jfyZrI|e5jYr(nxhdBe+cBhH<zLWA(I7BK(S6G$h0KJWGtvJW}%JgB3JEdk3_hpiv
(bJSS<WE^)SpwR=amKk|yyL9VU8C+C@|YRVbB0EmZ)roCFFvQJk=7Gt^1lN|b`hQ+_Oel-4x+B2h&?=&u%DYD`BYEN3rRFa-sX>@*X`@>++w7og~(xkU^f
H*lF#mSd_J#)Kc*dEyOrYVaPaZ0`?-
=0H@fq@=m+}DtFzxxEM5xt|Hfd`ZUIx$4KlmP9{ZJTb<D?o*jCX2@8TaEImyjvL!4QZF}lmvS{e3;3=EG(R{~e@L;6v9=Xc3iPfb4AZi$MKz0t0!8|4Q2=
PqEw+;ZeV546i{cC<sFI{5~C!<=L{+6tYz^7Ni4pp}<P^f&q$)ZgNC0&fkxHbJ(5XJ9+&19!HTn(A528o;!_WGI^x2O?|_xyy#a%;+7S&Tm7XC=voAiMNx
u;m;BN7FRy(kWJt$76!`JSUfu=m0dG0v&C@Nc|sutVJ#7>y~{*;$5VYiEvcX8(`h&GMkL4P5&Imw_=sRVXTgO0;0#z8g<Bcy1&-
i~&^i8(N6>9JO&pf_^fC53Rs~$OU4el=R34UZ0$Irb@C0Sod-
DShoj+Aw!AWrkAxC<X74R1gkJ7t|C3K$BAOGN&<axc1zMf??7vQISCmXF)q;_NqoKh}ElW9}ZAgv-
_rA`U8H<yTC%vGWrdrt;aP(LX1!E$|sZ8XDTv-~LzKt^L3FsNscD{>2|q;%F>v1{NnZ5-2&^>+TpatIf%?wZdYL(ig`YcBh!bg-JcI?0B>gPNn}vFq4_9o
->EI3!xa`hi~18A@4Fkye&|tvsy)cA<f642uWfZ^S<8^pj`NDpab2?GXCS@eeM?Qh3yPg>_9!<6B_v*iwrLeTpu!x9WN51?!+Ar_xjul;gEaF`4)%_Z^l^
OAIv*WC(Y(PSM5AD>AQD1lZx{$WZe=j<*jPRmllFiw*_XQ7Lj$y8~^>ZM+q$C&tG{`7_uXI?3_qB>9It4f*zO>hEY5JI4mb9B0F#$SxeynN1HiH~Qi^bOH
3@*5L0rKd|SU2KMoTcm~k)i*OUTL1m#Y;0=7nv-kll`L9Ma0Gm7b+<n!mu*KS8{0;8)(AieEIuA-SIw>$0m~3BxQL6_#qVAAM8ks=(HQ!^I&niGu`DwaMZ
4X|ETO<XqW0!CXc*5~$KJ_Eew8qmb%0^tn8cZJ<hxxCLO&XRN^aMvey*6az9))j`DuGWZ7|Z!OyN%h?mr1SxW^QR;6LE;HmYcleWsGAgHq{KFeUOjL=N||
2s`Ta#+M0}XZIK!6KDc5uJ^dqWqXlUQW(>d5oPm&d<0X6{e$79FJ?A-07@x$9WKH-DcE)Q1tE4dL0~?kJFh6>xSI18ErGgx*w0}r#Z82;kPJvl|zb~J7D8
{O190}rsb(KwsdBiqEej%@;cj1)qlstu<Vt!IFTGiJ}{4mS#<wR9i$dQ_DJk>t{i|eb>OI=~a>2EYAON?dw9%S-f+V{+YMvU%^J;27%3*d(-
V$8uA$PT5wn%g%QGTuj_o0HExt_@;Iu1{=S;0DRS)|2~+Pwk<^!bE9w;APrTaa$Z!Q}{4)EujHF>{!8bgjHGG&fr)B+?c|^RX^eQ7Z`{Cu^+*1<{IciZpB
Y<YGge<1sRo@_C$G@W`HipFZxMvqg1fE7^PsxoL+GW2jtM>wBx#8&e5k^Hw^@TM~gd+&YtSLTEef8y;u_+tfs<~W*Sex=g}hgmNpWz80ULwMeQ%W8F&Y-
`986H@sC(dM<THMrbSO+4h)R+;)b=E*EZfMKcQ*p1vd2s;Am?hm-(lbf&H}0IF(>KG$N9LY)`ZJuZ)SP`nSFl_6HGbH@%B{%eTJSVj(zpm-
9z>Iy)d53MbCzS|rlJY`Csn3+^B;`C7RwTEIMFYWzmF%zIm;qhEnkcoF4uJ_Bas5Ur<{0eYjU&`F=bt}7-Tz>-
9wx&YhJUUnAcH#_XE&unihyBHWu)(eUUK_?(TyceFi-?F>F!Z;J03;jEVjD=qRW~&GJ0Hk`qep`IBO7OSzky20FuNMw&F-
xWX1^%Zd96LYKoa#Guw0w<jpr62}9T)5X`O!;op3BDOizIM2Q|%clCN{G|aXUn^?=SW~b+?!a^U5M5gX|C8qCWaydf1Vb<fQ+Ir?j8?A2842bc@}WF8NIl
AzgV6M!bV?PgxsEqJ#N4bsJAI50ZSLhR%692FuH5R9U3s&A{n!2fEzH!6CL+o6H{A|Co6pBR7nMfoqp7bl*HmBJsn3TRFr?QwCX!91rnLbR4Aw4Kr)}H_^
aG;L$ASTpVV|h=JWbbdM*5GGcJjMW3QM_(M!OUMjd9dZ8281IK+lg}LZanMW^ZkHlM)k?JYvf4>xMIFsGw7iT@`@xK?hwFdBeUcm?9%w&VzTDDd?5veoq7
0q=N3N}Wo*hw<b(^V|76GeA_SFsrws~6J*Umng+a+%9vHg;T=2bX&Q6%oy7eHjXMC(o@x#zyZfe#tvU>d<3$!EU3RZwdcNen?=cx~zm1yplGCSA+NdE9r)
(Kro7c$C?(AXq5k{*cV*wh&VR$Wvr0QA5Eew;659tu2YBDNpz&g<Z-^$tQ2^+vjCl{Xu2Yze=rYUAD1ZO=ylv5&Vs}33iLRhE0-
Fv`aYRkdaNWzLADP4OgkV9`<>%;N`LsNTBt?gbMMyb<K}@9;oprD`Y7!pe-oQQ^h-O*HyUsC?U4P<Z#Orqfak9o@FJs-xt$+<Mp@u7@B{`0#`><yw&2G3%
V>fZnB~FH7{GH`1v$obnGMEW#Gz0h@(6MlH^~dNE9tJ@jod&t-
9Gl4{Du~j_Uc8LbsY|<G@ZRj?4{eap=vv@5lob~f~spCbVE1bp<*>|D_2_BF^^W1``yo2J8}n3?RUkSNKblEZH9h>$@2`hfkor@FdFVI?|9EMce-
+X0vMxo|75uiI<md>)yx68(Y?5hXiaD0O9J6>j%562u%&Z%D)ht1RW>Fy$hpT9lU(Q60Ou>YDmuU#&3e$VRUDUArUr*VW;ByFCe+BKg|i3WneDY<q3z(Dn
WSV8MMEC5jmyJwYSTmQ0^ou-pOVW~5o4^{SeHt&ayq!gSce6kq1_Kvv@`METB*<gEeW|z$w!kl>^Is>Np+228;lO>4N9?B9}7De>4=YS%|?4a@vLGbei`i
H=!1{(cxxwRV2Zo~4BhUo<zlJ63a>WiXct*ye9hWIE3vMkpLA<Y;9mMFx<9bd>LEI+<wGZcHn<ITgPJ`MA5y2HmAp3_XWUi~`p=3>kwSQvo)bS+&a0hC%c
z5_0xwb$ndvMN{(;`0LDmr344t5Tz;l<0W>ikcWs*Jp&45)rneT`h2fdWy!7~h=5z@qecy^21DVx|j`vYkjZ4r28ZvmeASk?vZ;%ig#^HM;=I;2z;j`)kr
)cOR^at`L~{c@z<m{x=?cDCSrBN6(dpYc+$$R85bNMkWH@}2bfxr4RDO?d_V3*YSc&c~rqcx3oBYD!eG&fEkkf|<~G8j1_Sz50T4IQYZo;#`h8I9186|C6
Q(Q{=&0{3}FPxJ!(&YYGd_;Zar^ID<v_-DnVOiKPk5ibyQEf&T^9#WL<PT6r~a7Vj1(Ap5Y<1ML0isX!6P^?Kc(c`{^cpBcx1tG^omg?ET=)=AO<HIWfz0
5p%<haY<nuruz%>@=8VU1}8xw;Ndvr}5T~?)pc4xqJg`ts#MWWPW^8_C)!E%#a<mYGw+YpL*F(oaK0$-
UTubz>t7lXj#%f>I92dJyKX{<N61<!H;kO*Fyda{S=*~YqDSP7BZX#<T$*6=Rnit?@AmU31^}MO0H0*;0=_{O~P3nS;XJYX1ow&cN%G#fYG^#6i(R2hNiU
^)38mv;PD#_pAT#wFc^u~ZYlZ5HSmq>gc*ShAH;QI5AdRa&!`bj6dg4qv=pxspMX@+*SM#5^_NG@Sbdq|ydc&o3Vp?vvoNrO))~dMx88odXz-Acf!||214
n@Tet@14XZcUq;kHp5g@%P~Tvh2p_t+cIC;KU>rR=~zm33AfvnzCzG@cHagVE3nUdHnpDBG`qVcb;|0}9(ChmJC*W`em>CTA^YJ~}=80-
TOLgVi)QYpefCYJdy+kn)l34qkT7^sM9Ot;t5opIcZCXIoy-E=)^;ulcvwe|S>d0hp{MfWKoCuj`q?%Y}pb5~Wt~MDUg~tLH9D&?bl0LHGU-(n-
lA;d2!_>^K)47+4?327QY|vL1be>uNbkG&EdPbiP7&0w=)(l+&DQ&x4a|!JsJ(wYL&xRnqSAw$OQBVVxzl%;{tUd8guN6S^n*5iJAX(<a;xaxfHn0o6&8V
?R0tY~dH^BDGW<$HQKDrd^KaV#86v$WnSjsf9}dt#gySB{RsqyjK+Vx50woC;eS#${ejZ+`kLj&v*-
a3Yz7wjAqA7Vu$_J!rh}i>Bh8bJiXmmYyy}1D{omKEM><={D1s!F#Vj@!uX`pftF0$%}<GI=qYU`kEzG>3&PJ905|86>k#Wp??v;)H-
Ixsuh77_h&U(rh)3!^`2RK3y>UO~k^fP2mSIvHTNrMus_veZSs(=WV8K~j7x&;U!JXjl?(Xg$+}+(53tXI_yE{A5-
BU8#_vFWYp8U8^*swF*Rp)%)`$EHQdSnlp8A}8hZskYex^R9-
AoY^7vsd8Znkcp5!{mi(B^6BIl3<g96ZkXVb5<<w0=*=)gdS{Pew9>GncSQ$WO1}KuZkNP=fI$LM+<n8*-
yP2VoF6m(SAaF_&r}F<>I^jxmYJ@BEF|q5GPZB(`&Be5qp(c7hNSkA$QVJ>Beq?xhW>3K)0G|53KI2X}GwjfRYF&o07-
`Cshdgl=bm3;9sZV90+j*nC<lg8~DoL0RG?kx4!Q=A4SqdO3EF>o82pRDK!_b<>o@ac;aAwy+P#FyOXQ>0kl(O5=S8+HpQw$*4xMUJ(#^r2e(*rr4duC*~
A5|Lkr*zE|-
Q|Z4{xV$4}{0gh_&wthEbmV#!txc15XzJIUkK=XTI6>)*nFGC)o6Py&5~1|lZ@&mD9LGBkUv!`Ky<)zr{A=$`Gy$>BuYS3an;jQYX{5kH=*mPW5}f?_#0m
`0jLn!?=pQo4n#1Rg5=8k#BMAv5*6c2smQ7N`%&7I2SNRR2;}vl`kW`kP)4-
Gu$~d}#wNW1ohu+dR^NmLl)LQ7|)IDfUY`nQ?0!YG`WclP^CjDE$ak2wyf6l!a_3JkP>%!0F+Q7QNz9_!Y@(UxRG>Cuy?MAd((c0k7I2YZ`W?%yLb;2m9%
J&9^6K7j5NF$~dKYcmm|FM!Cbm2fK^rPCZ6}G^Wgp)Iv3YjnfJ@f!<3Hb%b`}@i4(1VOQ6{!njS^4|EUyw;DaiC-
GPD7G@Wl?ArPfsl4@(XIIX|9AO;|m-W-mq0L~YdT3qOw~_+veJ~Fj4h}m{+;&>f{1fjYL!}PM_jts!Ow7W`Vn^H>zK^_gr#izu(|8h|pcWxWZVKj&P2{V$
4F3k^lstAhV=;fDEst<5I&xpzoKl$gpl@(}cW-EtZQ;z&$870)3S9RPF#XTaOa3qzP;%p~BEnxPD$ndGLsG$!wJYWT>&z~oyVS3(jN3$4`BM2gFsQW%)nJ
38%CQQbsjPSSH{L}(hj%*BMsIMk&QbG-
{^9dzqV*2gX?{9csRwS~cDz37&Ub|SqUtF<c+qsT=@y4;@!(JWGs4wrPDb#~X64u8ZqR&?ZK<k^XBW*bf`Y%gT+}7;PTNAdng_Igb`q)R8A<%|<FFc=%sz
^Ld0VNaGZwnmt(9v))6!A4&~Ww^8iKd^L-
~JJ9IGU6mq$b<XbX(D>MKu^$UUd1ISCh#703)+_uLZ+W?g>W^pG>&PRzkqAtSex8E&ffOwBK9ht7!iq?(#Sew7oP+xi1dL1(=Ss2zI996p+rj2=mMfO+Dm
+beX=F6p849vz1B$=i(z&~pDpB#_*Z?Gi-
~d>#22IAiB^cZA@3#yjX0Pz$m~N&#!vyx?Wp#oWZ}SoQERu~d}QVEznlj=9c#Eg9Yl8R4w>K<aL#h$^DIl*l^9ZRV@VT1dxP_*(J-
HZTy&O3KUatCAmgGft?1$Q%3$H&qS;FYc!&najkYZ-Ci*-
)?L+jQK>nNpqN^4CEE?P`99wq8zd=>Cvf~#U$k7Tj}<*e$q$ew~|<MZx!extVSasm(UgZLJQpeWHHN5=i|fjL*P;Vke7s~V^8EI<Q-
0VinFD`9_$g!JFCFiJ-^z3t)c;#s|1}wsjEdra$IzY`a-
+G`)s*yANy{u)ha|Dp}pX<J>?d+`#>M%3ZBQ$q{X3e&{`PkZbG>t+thR3Bvz0$MzQWutvfJ&Cc*UMN~9kyOS@pKk0UFTj_7sxCC;w4$HkN9u-
i&&S_S4|H^C!XAhK3_>Adp{LKH2CJ<Dr|`|@#M#iWOQUsqre^-jLcZ;+LwCqE3X*guS3sV}H&?c|-|Y5&8z!dnJ!(}iLp><;EAW5Ah|-6G_-
;1!rl?SXE5ONOL4<Z}x<i{$~}49NmB^g-g6v{ckR*pmw&bhft2fg!dWFf0yIn^Q?whm${y&orylp2x_etbp%6Oh<o(E<_Vv!|1D4)-
FQhi^07g>#KZo`9n9>*)B=e2i%VDfF$M|^p+n5M%8ya+LK#tPJgreL)tMNDs7izGl>T#j{Wc;=d@>%1e#~-
J2(#%_E%bE@&~RV{=`F&jjHn>b~jHpV5{eati_1HV_FQF`l;Z|{0n>-nW3ZlBdDR3l5FjfHd(v<ujvA?b6zG_aee%od;sqjSwwNUmsJ&iu-AG7<g7N)MD4
u1Qh5iw=Rv{syq#5qd=P8ZzQNfV_+`NvaTZJ9d^BNan;hPQsa6^p@<eNdXvrJI>|q<@>e7j!+h9#Nrgel4&nS@$Goudf@xVp!;Z@?xAOrIb?w^viitG$!!
iAmO`a$1eo`{a2<vM}P#u{yA_^XyH@?9Ma+msQ3O=5KV*1U%`2hTG{(bpa(#*&rFY~>^DRkj%G$#;GyaDn9~5%3MhY5N@N*=nyxmuQNX;H}DTC*6ea^ISX
zwdWhsW{_p6m*^1n63%ap!TIcA+F|!B$rpmNFb^vCaqh@oeW5G^lfMDliDb_mI?`{mN#3PAtMV%zV7Y9JxU0FI!R%AIC>EXiKbRwQA#?FSUJ-
UpBZFPF*x1+XK)4)F3Ukyf?mMjrd7>Wn1YDK>MCmC^JESFS0^G4Cr0pf8?E7q!<AN7GmbVeFG$QqPu7p~^)HBVxWp&Xl&viJ-_LX8%mM~k30)zTnNW|^IF
?J!dha9AdFsps0#i3h~1Hi@((=X~)lmOnBXTkI08`t>o;B{USXJz%t0%ZVM!D}WLWrpXQ_8u=3xuTkjeO5u^wekzEW0X~!$?2U5K*+kv>gjd7#Y9Ws?mTk
xnt9?n(CYG6C5PC}UXyg{WvRGw6v)`M=qtP;oEgO{Lr^EV4m2C)sEg%(aJSCJZooTSu`lv&ZVggUeTmxnivk5AsKnVCKFj*T3<RiU><rE4y~EoX29J_Xuu
^JI`a&9HUBTDfjNxC+EWm-
>6Z(V_)i(ThZ4>x9ii7v64*thjO9y&q1D|RJZier()iE|J9=ry7?#@~xn#hZK|KVAADv9$=<rC>0yw#l+QtjgWwi+u&!hLy({|EE3OsKr#!YA$rF790RtO
<|i@8xN%7#YAX+RZ#)LUYMue>yQTZZORdeyznTj&?*Sst4W*ZD1zcD()K3U^j$$PZ7sV-Ahw~nIrk^|LK3yE$o@EEnfhsy2W-
?au`YYINePrn~7)(><6dI#o09_p3T6yz{M~S8UP#lcxf82+L!R>;F&y#8Jz?CHtc3XDm*LGc#v&SFQNvbH6$-jp@{RRXS~7S&u`9$YMszzeK<-
Ar6&#3{R-
Wkc4ATJ0BewT3||C4rJs9%?_LkD0?J$2sFnN%WIgNfBibYP9l7Dp$+&+rs|wHFUiP2#G%!n^@Y>K{?<>}L1Un7A>wMZMxcLpUf3pV?0?)g|pc(n>J<jv1H
Q1(Lu}DrW7ve@A-Y|I)D~RDdAr-Q>+N!<|8bVdX7_E#((1zd)-
Wiw;{egF;DmR@|N^v~TR|N<Kv$gW{HQy^yD+$iicldRwn41Vhljou*aKB5Y7KTm7O%3d0@+-Nr(-^pI-?;(vtYU0zpf>L$UsuP<Ym_VhIgWzE*-
>>SZ4I6Ms?u+$tGSvlb1#zzQg$3`Yvd4yvsmZ^s|mleN%ky!TH0VS`JNURhxs|rdy#`|0<ORVTm^gKu2Ncv&?r(l+z~ZGAG8ml;&6A01RKcX<;~<*)%BF%
gMpee7dmw9#UV8w+{5XWfF?mFrFtkV#=^5uwYKA*s?8^<*Vrm}5B`<b3pJ4nSq;o8{F44r?WLZfZ>5EDL!0s0Nk3>p^dx%4tWKs`=kyo$7!l+7LjQAZZe(
TjVcsEZa9}pws&LqVC6XuUI<q>`SM4|8Ou<P{%E=bfoRNaaikc7HBG{7#=CXO@gW|D2Fa{Q%tI*Js0$aIBK8h7gCrVl^Jd|(3m6d*4B&i>3AL*~1`;T#eh
lp?HDA5btL8JBC&@(%VPQuTcjb8;~K|19WaPnWq6yRmU<2*yiVWqe1Rag7ggU5O#y9>|CCM+*fluF@S&L-`$^jyMm-
T6vlNsd@7#)HFgCd{_$iLksRc_`28sY?3eXRH$RqEds6wEu-y;o>mM&*8oV&tnOoqzyy);{Kr5r1?&Ic$0O-
i{LKyfwl~P)5^eH;A$Wda@tGi9$*Z=05{M>xI-
K?XTVOouDssNfLG$9?jd#*KLWnZo!EY&KJ;K_KwfH`{eujKtZ8rMhuX&77s{kBVn3xbXt+I|J`4`j9@*vSS~V}Qt`DG6JSXWTez1r;7_8*IGz|RD7WM?=f
P0VRvflxN>pm%G9)}4*3mM~stTHb`MgkXSZ|Wj?6xrY$>Q7_i+C!S-
Ki=m>ZH&Fktfh<#2UHXF0LE!uY(ai~4_YjsdJ22g;c#wh6qqVDy3<Hj=@8o?PY*YNPD+!g>)<&XPoF@yVvT!NYZ85h4gl9!5A-
+p2Xl(wJbR!!Fj^Vr&(5bq*D|8SlcbP~pWCik5U&%_Xf8Veth?plpNa=p;V!qCRbC8K9zdoT*@^g+{L?<buAxFPCuvcz-QV@w{GEJM8xAgWzp{h|l9#g~=
mX89lwz;g3F6qllJV>xTHSqM9ha)0>w#xNN%w#*24~|}*e!Rab4f`stDhh}BBRww{2i|0?gXFdUT_DOk#>aEr~-PQtyl?m5aqN8-
Uc3#t8nj|XLrG~{pVS(xTgF<$_RcbsR?^*e&r>g$GKbjB8^Et%$Ax1ajM}*<wRe8DCGoKw8vTnnARMC+)YQwUf&46Kz^yElHg7z`}`N#SV(x*Q5`xes-DP
Z*28&~6HYUCAeo_FKsT*XdOKXt?Fb%~G~n?0z+-
$6f~`4$hqqUH5Hf7ZtQPWX*^;CA&6xTycU#Lc@~vp3CntLjRD^9#J7WmAXzofErR>4w;(;qW83Tg^lKPN^-
m?5R4;7{83%n$1C$D6bQr9KF;S17Y$zHmEq$=CdJ=8}$rnSjuZ6#^zEy_=LGx9ZQ+fhSceATeW;G1?GQa~E)e00}Be{2g+G0NaAkXb7%mk8&M>IYeara(H
c$3HvYJY|$!;r#k4f@6#GVs>@ZGO!!w7PqOIe1aY{D-
vjEvtsx*%_bkUYv@npRwRUS;<@x*=n5JwM>`F{Cpkub>AVW{CT(noKXGP)g=B~rPt&v+;FYMOUzDfVM~t;-
D5>g6rANc>v?Vk~6iM4fF2OwHjUL5w8VVmNy@HJIe6m)}Cz^)lz<W2BeNJzuK+{+Ryd5B)dzJX?5_;HZgWtlt?+H$oHv?bk6nJjqfRy$ZIBQ3m&-
rw4jd|1z*yPtx5YB4{!5h{K9Fecl4PJ~OHqdnFZ=yeJtHEFo4CpGT4f~2;%l-T=I|muL&#?b$WOk!Bq!sL^CkyKz+n0}z{Y#K^-
RRxm7|81(Q4c&28>AoHNH>L!0wUKhd?2X}KI5p!3~g21ao!c!#bZ!Wlrd%un+{WFE$%A4MpU>lT*vRBlXD^Pub3Ox3_iE8%TM0Vz6QHNmM5dQOmd?<Qohh
8?-1J6eME`}m-3bNJaB+7N3)#L#(2m-
wSyT$ZrT}N<1>_A&>tA&_d^S;6zLrm<|EAl;1GUIe~2y0HuW+(0KK`wW|{x)r;uIMaAoMNoi+aA%_M<ed74F{;kI-dGBwxWy|fw5KNFzev>XiuuX=NqAf9
Xg%5$6|-
u@!5o6{NvUb#oXHt0|2$^Ps7#e(QNc!|pMsBkUMD0iQA3jDyeXh~Kg`4Ib+HzY~`^Bw3cdMb|xmThixKV;|+u>jm~IhzEY%lxXJu2zPG%lY2(e8y@uFE~5
a;2Ee#)K`AMSAj2tuF5A;4H#^7@jHH5{%!!r0sQ6{!yS2^kQ^BiyM-
4IJ`l%ZTM1ol&&%52MGT){j=wTLiO29#@UAXEzR@FUF0nRl1HItk;y3WF?gYc@{|q0B<9%rr@QhY~nRm3ckkr@5q28gak%hrO7+8zJQ8E-
IK&H><EHwVaGvI`|1~*|9=z8dWd!yUJMzAay2hZzDkPjUR{?wCvp7ug|i7LVNd>31cKaw)Sr}V&cR1c&VM`_)|MbTVyymmA7HC=9<fnN7;Et52WuZ?`vnz
(<X{?H+6VYWwgqx$ngkk32KAIlrT5&TH4!TS@hn2>gYl!+cr?^xfA{mdo3;12POkC)R&eW0V&k!T;BWpZjYiDU_MBqY#LtAlY)?}sX<4iPNLhEGfnX}hz?
u(fh*JIvvdj9S2qZ-
W|p*Yk5uMPrFlkG3~jY1NejtRnb%|F&g(Jvuv^;?4<O_dlccoMWD{=5)LnoImTq@notiv7t63$AF~~4{VAI@_M_WIZLbMeZlUqfpln0H`Y4rvV-
^!cc7D`&onnfFDN7au3keIV84EV{7<ydC#l}3ay+X&h*xs<=%dIWIPne<J*`iy7M#ag!r#qXqdR*DyvAywdE$<}L3^lPflSO{(N$Zojf`k$H~1m`7sv%3j
4qHb_u}QsF(4i<lDo4*v?ov`Zz_jb8|5il8t4Fx>m879YK`|oma$~=Lwb{_XqTPM<8>>ci`Entah_;fed$FRnu#1tIz&Gi9J29V$Xs}MiI~guA}~-
+*dNWl(hO@ZeFO{M60+s?u-k;dzYXreFZN?`6u91Zg8Q^(o+s=%twXvf*VTMpE}knsbV6UKj5A}&R>=O8jXK1-
<IQvdcHAtU!DOs99({mZ=UO*t1t4<^1~~ndD53V39);cjiL062%A6|2qnE%g`o&u)k_lJf!;PNmQg?xt0?xj&c71c1TO~Bmdyeijvw|P}peW9x^ai2s*ob
TvRnpqyGfD~IqixiFl_s;_JvBvRd7*sQ*OiZoT_Ea^QV~;~2s6Jk$`bGa9!tu?CgQ)q;cO@??d|-AcRQ6sXZX{!{pg_BsMZY?#EXLu_;ql>2lc8-Gj%_<-
Ibxnu43I$Jot2|9Bv$akPfz2g7I_}Eknvg-qOS5alod3BzI!9v;m^5>jn#IyJ!-Jwja#{JC<ncmj5HG3|-
7<dkk+M%EdCEiDbWh0{d{Q$YpH_oF@*^%fV#v*<7skNp1~{9Ywq0_wW{R-#JR(i=|`3$V;h<oCBB`n~l}%E4=SNg40^#i|BFaihKy41}5-
Gv^u6HFA2H&+D?Cc6F8*LAd}xny-
)iGE{kHxH(6C+`7Fl)>ApEsAp8%s_ikvnfC)Jfen;P=9g3cOiVlcd58mvCDACGecwpanIqE*GCpF*(_mWj84j%x{(k+v)Ps&r=l;p%0{gih1Tok>*&sLvw
k93DL@e$ZSv<<!yeW2r>QEG@PxK~1T^s91RyR+z)Jdrho?pZC!gPiwF;@tu(STvp`R>?<!mbl3+maZwwZ+4=Gg(+-
fIX>r1^^CSJ(V|g*gI~{J@!onuKp!zRI*B%m97gfdfzUAcj4uIB-
|u#D^F8>bhQeK7kAF1WIcJNO_E6Hm^H5Z!*~x2f4}QkS;f(w%YXOXy7r=h`E<W;WVT5aj_pz&B+VZ(4>>JWa)HdA8vkAP={a7J7!h0G1{3YUzk`zvFe&(%
7*~nP83UP2(c_*q(ZUlp>n*{R<=!f-
E8ftC8GjSG=6ra;Hw1JP4tHF6Nn={b!RE<HMy;oU&Ivg*<KhY)J!_6BdF`r*%1JibrvbZ0Qg7bQf)TyF{JrTj*xRPX?<CCq@dRy-
u)&acHCUlfHL0=*!?mhJ<>pXM%oeZZo5Tk&T>xOUPFWxiEa%P)#<f2MP=YZZQN@Z8!hBq631nX5gRd@f@E`vX4p?ggG!~3iF;prw8i8MCT*r08bd)r~~0a
TJc+dUz5ZlzJYL<xt-=#`M)*MPrpCA$J4(&5+yk;G1sBIp(>Dosa6fmN|Mtq(bvmX56T4`)3|e%M8pKnt{++F7?W>Sp%m52f3d3U`;f(oEJ82xF6cJ%Ro-
&2jCz`UkvLREny|gVqR^KGIzjcQcbON*{b9oW%Y$iu1vd%y<aS=Jrw6X>F-
O@~U5HdmJxqR<|I3xH;^gzqtR>N@xU}4Jtv7{v7aM6X2HI0cb1V!l&>A!=eiCjkECY^gNKB%d1nt&t4+(+<s~H5KEN}s3kHe!z;i6m1tek221Bc>(t5Uh|
-3}hCg}s!S|>!ugFH*8p;R^v8;R*>JfUXMSxv|f&tMDd;uCzlAn_2(#NEsbdPcjGK~Z92dyh>rmSIk1M}%|MdSIsvM8UrhW-fG!pGrva}>+qt+`4U*xkhs
yQJP<-y{Ffi>qyo<7i}>4>(Izk?Khx9@LpF!Ux1L?+e;NAE#CTigi8(I%VK=SOM&&^5zbpZm(75q~zdf6ruewD_C99T#ANVx;NAjI4r-
j#=rzR>G{Tbfva|Bkc*Du9Xp}GH$)kV6Ver91%0`M--w6Y&1g6`_@qy`ow7{M=llczZ7t;a=%RTVn2Yt$82JIXSNAcKd_}Xse4Y(99@+G@QWLm8N8z1r!>
FJ9Bi&DLcy94rA`>|9c56j7a3h4*;k{y&s@w6Xw)@0-iqquMVE+CeWWMT)+)7#C6QA}p<wND8>O<gL3=Tiku$iCtRX3wiMoBeBDWT<7-
lHt)dDJBs0n2d=$!;%T6-
aLBs?r1{r^JYT`g65=vc#%{qxmUoJm2D94f)UyS}}K{_KSBTA7<3lnu&4hE_;!f<xKPh(06)RAB9fGAy&v<X5erg<0t)_4hSyOn!#q(MKAbj$-
!5Qa_Bz~Rd?ra+T3n!PE3Bt`}?wszhVCK#W|_fQRh%s*@|Y9HcG5if<K8ZAZl0}V3t`KheGdJUS5SXF_X|lttC3|e9+doYeHq9GjkC7?GwmAu=xH<Cy=gE
7jW2)OqRqbU__MyBEIU8$wZ?)3k3foU>@R+rD@h*n7W;Tz57u5*I69C#S%jKv6Q+<6bL>MJMF);H8NJax-UY<q}pr&cvn+h-
8pRiW`sj6i0ysEhKLia0XUq8dlxg6b_2smX1g!+9{0eUA|I*7E+t)}d#!Qg8Sv;nuvXOew&CwR%|+3)Tevm!sPxbj#$}3{S=C7GsE5=Cyq2oql=Eq?S*ED
0e2Co^*Ha!tW_+8P2mIr^?Rf2~BeCY;QfOtk0ea}0&jvx}XB)Wr5@gBVV7*{Jxh;E@9qejaK6F6d%`z&lVg9$1Uo^Mz^2P_{T<j&_@=x_t6HS!$Qda1?`?
WPGRe45e3%4?tX*1O?s8%3~9ZQ{0Z^!sqBTrv&Ow5qJ3n6}h$N0N>ObmoGc@bloI-3lXVo)zuP9Lf!0P8x+$irjeqId^j%CAR$=m3nAG<mPp9eDp)%y-
O<{UWwoqsU<6t9nS@>a=$=+OwR6+B;(;&!psLJ!Azk#5vfyu#VfH?5JkiX1pnM7VT2b1Dp3S?W=y}>wN=60fd2HlbK&l3u%EkhfbvVNIf)#G?1pTpqs<)X
&g`|lhq>DerUu4%QsitF#6hGQY_`m<Olwiygl5v&l{8JVNc0OLr-
TC4pv01pc__KTSZE{9jtQ76K$wsLcZt#Dvd7CM=95U=WrA<6|d=+v=>@eQzZqX%14^uvb?%fA0G;*2hME~_5--h+u?7e3DCp08@+jwF9t-
_Tj?{fKeY0!Cs#cI(Fa@?UxG`uEw+wNkjio+;9ONue%ESRQ%F54oBkb`nAPlsR5B;iH_*@dA9Mzj#6S&8mH1L4QS-
+wpm8WCuM!mt8Ir~HD?H=;!Skq4NQ*?%;lS2;POEw^!`~$b3($R3KdvK<_+5S&{IC_k1F?o>qop9BQbtSCu6ygTw=h%PWsV^=BYm~G@=x?I{8Za1&j{}i9
fAE+fbSs}aV0Q{H6n$Ty;5e;QR;2=@Reh7y83Llu}CWzsiRfq$!G>JqV}-j`ocKQpN4N~Wz~wT7UUNS8_`;dxf<qC-
&HE#cUI!;@;Tr@zM>NF#yTkd%x$;<=?{0my!v1%fj@v`P8D~S#=L#$Xk)dOpf{Fhx$CTUwvXM6<Utpu<$Q7KJ9<v4FSjQv`C{-%Mx-
2aQPh(6(pRXzi70d~aGGgq0obR+lMVW8xkD%(eTmH}vcdjaNqx)9OPe6WYl@}PQtNYCck}>yB^_ZWat3(!UA%?G7E(u@hWF6-
aQb{B4YQtGBXB3kca^kNv$a|Y9|`p!xnsj@0em+i<abuXd`e>@i$qHhpsQMIp~Z#yOq9%P04uG4TAn;3`ABWxx5L~D1?5rd6zM3gsNTiHfcG%NJWXq+{SR
#=UO7j=&sE6o`rLb=a=_ZCm>S?;BY)x+(kfm9c32_BVqcW$_>S8S`B*cwlVppG0Dm11MS$`DL0<xXv4zeBx;3RE7up!k?KbpTU=}^(o6Rz*J=x7Ppiz@tq
LF%tKd^h_#n2V*;hficIWIi-pl^-j!LZ9c<79V7hju$ZwDd}LR6*92C+2y`o=1_z8n}*<53-
=&$MOU(!7L@aK3P4FN3yplFHnbbiV|#?blZ7HD+9~Fp85^krW4}oQ9`TYAwb)>qU|P0G^EKW8#6>MelThyovK#h1=IIqAArBzhE_!T=xMEg>Kxj`JgXHY)
s^E$PV~;6N9)ire1kcUkHv*um?vnK*v{w58GumLN31h<Ygvqb=nH3B<+R)QiRT0`x9d66iO<c>4ZVc3pN;?){uSi}ourQecNgQ6%`UjF(h7Pd-
O*RLG513Owv^Pv>tZJGU*#G=EGmx5M>fIE=M~SY_f_M;Py9ulEZzd=`Ehs?FA+RTzbW}~ZKs)D+kS+<lB-frTu$0%9*4PMPBB4E#mx5$JL&zx9?137-
PSL>gVkGKLVw^GFlJ5y&SYlO#G`}f#QpF<v@KX)?D1t2QLxj^;j?&Waa3ij06F6}vERY(=BkmbCBw}6sr=drzznRW)dZefEkq7l9_NkvN^?V}ag9@xEx|{
?b#%n@($`Q_f?du;`i5sk@5upNjZLu>V`b7t`qgNNmYO^HEVrz^SRW{l0EWP9w3{a+_vQbib;U4aJjz1m^Uv^Ho*d{Pav*~hfLTEXzJ^o+R@9s1Dk8J;)`
^KqV5ec$`vu<pBb*}alRuWHBO8>4aq)DrryyH}U`qg5?3u}<SU#yKFK(Adi@~3GSsINVC>0>h*@bR2r|_|4g47rIsj~b78s+y<t*CdLIj>kv(Lgzv+?daX
d0j(WGarR#v7l7Nn!;ad_ed60RUabn@=Ro9j6}7CvM}5UHHW#)8en$(boaxbaYCZ<`%o_y#|@Mq3#T?rkGH|j=z;#3$&j<iK%y1HndeE0eZccY@}ptk=-
F-j!YYw?aAQ@$U$njKr_mpE3N^-
th_EZpUGTIHLwA8h+nn5VGXsbJ2Z|HftfypfXd9*|k<YWwh(*#&vRSoRXa54|ES3iX`xLPc+W6Pm3jE1>pp~Q0V+pVD#F%4v0y(BUvc8jf@JvoaQ$<<22-
28kgqC`h`V>S9ahp^H=ZGBjgw7V%phI0r9SR=3!g5i2sXWBaohq}c>2k0l?xfHKR1u$-=CMxJI(-oQf2p+}JfWpfN0<-
iS4V=6<#ITNcft7s)r6dySCo#cPJ0GSvCk=LYy-~hRX8;vxH~}Gg4&*cp+kF<d*mO|cGb^QAP@FKn&(_Y&G}_8;?|C2K_*LrR^1=8t+|jUMk=8!u;-
f$_uKVAgh>p}&^{>BQU72Dm}6|EC2>KC;2E@)ue~^t3=FtP6pq4PruvGAE-
)vU5h%ifo<00I*+r=Q(`jh8(5^=AqVGvd=qj35Sk_u?oRo>TBID4Bn8jeQw((;W;Yhp34+h`R2XS+0B-
l~>AzwpV+&%WKaBg%8cEiI+7omHT`3A3Gm%vY1A?;s0Q?Cd<qCCcSI796T{SQxv&O=4G>z=olm=yzy`B3i~+SU9QA$^y88B-}O+>ZB8-p9hQ>)s3d+J-
V!{*AoE8P$Ub%S)^c$#20ye?)o4Ls}=7Tg!BhLY-nB)3aGzH|J>mA+H__Jfai8E8^}tVj1h{KHw=Hk`D2$kT=N)WV9!cy~tyJK)1<q<uhd6-
?~?|LD0wO4%w7xQX#oD|BXyF-)YrgzE(v%R@z5OXg%0+TEJUTe1$vqai2%LiQL4u#cuJ`sEu-
K7qlAS86ShE@;^!4$ob$<=)aGW3&cF7vSXWzLIz3<F5oqRA+R#06`Nzf#C^T{Y1WwQbb{m4y|K;svdCLBn$`p+-
y77(Zftn$WD=GevE0%Nt+W0&YZm*R|3O{~RkT!opbqFkXbxNAm-*YI%-
|=ziaMn!K()FjY6MasGkTIlldO>$vCV|f{>N+x{KIi_1L!E%k#Ynft1eeihxm$%$D)AtCKysn04aAl`0g#chWKpM(DV>Nn!SYWpv&QWUzz#g4BpUs1c}W|
&=x<7UI)HXVaIw}nfFjVU}VgMcOeTL7aPbx7V%5Mryii?A=k0o?8E0mcXS84M8C$&VKwzhB!=hGo!BR0i5d<0)Ccq<obM9#X6TOkC$QzNs@zJU?W6a=4se
lZYSiS9y|Ju6IGhskO*fzMNL}l#$~TL~Jd^et@W}o~g`%oP)_U);&hAd_TX4H}(0T>Q;h@$NHr_+szu?^UnBIw;Mmu9Oibkj*&IHcXbMQUz`GG%TETNC^C
{YRgSEHr8PCt-z6!CN<S<=5`)S&S5Ob{vNVzC!;r|>*7RvUM;XkxIU?lx<>{EPD&&46;M(JWJ7FF)%YN7IK7dGg7<6|6MZ>bWz4*nb^5n_a-
{(Hgp$JD}QrLHi$e<S=OtG>1;Swf$CW=W7eOwh|ol3ABh>5+_<;2@9vg$7q7+Za>ocx?xR=>HzJjS!yTQuN<|%;uYZAY8E&sKEt#jEFDyOD4$^7-
h~wqJE4nunQEaG;=b`GQ((sbR1{U$(X42S6~m9Z9nsg|QSm02SsM<Yht%*TK2v|FPPCo_sT=cq^gP`Jd-
4x~H?%Y98965v<HhAvt1WA*$HTuVUSEd(N*=>*%8i-DJFwg8b99UrBwfgCyh^P`-
b$72YqCc>k=6|*fv>b9U#%S>pQT0Qxw|c#9_^3|u`LF{r+o*ZiE@~4au#}GV@rq<wu^d7<H@vODY)b1NAKBr{1=&xOyO7Z##Q1Mf>Xt9$YZYp)=_u3$A5-
C=HBG4Y$*75^RdH_`57pJ@-b}-
Z0!>QC*fS{mrmG6fZ09}XxnGl86GRYbWP`LZ0X2=wBF$7G1LNS5AXoaZ~$g{o^;vS(!hFl7S$vd)OkQF|BOE9ADBtI@XO9oV_6`Ij}F#m6ZsF^R4=Zq18+
{DbT_Hb%*T$K<)Fn~R{6w_vgY;=>`QAvvf33{W~n`zFZCkVfpvIPn&<?iL~D+{l(Ym7UVFPChMTH;0d_nq?D5(l=w{D>IY~iqeJq1{`M&U<cmue>&*P=?7
&M6&G-WiHcOo-@;#MR?@O9o-F6-tdnIhexgEI)yZO}bPTaMDC7s{;&LkrDA{Bo!ZsqR$Lk3c50uyTeCw+7%;hnS=AMk%Lf2h9Zx+hve2-
GT+mmI{27xOe=H_b1;0^PAiBCs_3=P?7YGH44swtjjXHMCy5P!E{0QNpCVMZ3yAuT$-
hCR?h*~qp5r>T+S+?Z#Ls`M<?J}88Z%gCPR2dFarHhVz6bUvAocw2uU^B#k8;%t7OxL<IA*W%z4Oo&%*VA!M*~z(?5d~wc%m`3pw3^oLrsXLS;$3zLtEA?
7?%*iP{6Nk5&YxdNzK9EC6=v4f_#&C$B*TwcA>0Czq}yH(`?^_3^((4=rLW0_X8JUIOLgqiMXL=5R5S2XTGi!{&2WqaC5<(3vS{BzRhjn)Xk=jdiBIp?@+
M&e+{)H8vA1!098~)l$%RO2y41?d%m=edE3IQ*;%5cs6i07tu#M_i1`uO+>6K`gn0&dlKl!r+Zc2o(yN3fU#G@K4qMD%cDYCOUQ6-VY0FZ-
L<FTlVl;0BXhLu{1PNGDxs2mAnk8}2hFJ?WKVS>tXJrNk|lre?WJ9%MfjxiP2X>3WBuXGzR~wDZQz~_os%~?=kW(o6nG<F%mySLsHdIaJ9JX?;|-
y~crLlFxB$HEhw@AHP~3R>TPQ}fk!)I0K4|+$eslolpZPR{bR`YYXsbS+20On5=#!kG9mEfJ5?T&(hwYK>=rY{r^C&OCxATp!0^asn$UY<W0$Xk-
L4P?DK80txUvQa7Pb@?Q#ZsrCYG}9Qw}#1&om18-
ekSD)UQlVGMa2SB68gYRq+0Brl|^@>wop&xyXJ}N!uruapuwJr)eYs2RCg0XPl7qL{9rvk25hXnZgj}wX(Qf9o1821d*`)17BZ<Z_H)uh8gCqgxjNj~jiK
r+XPF0@_v}}#KTL{-
<HFipv<}V+o0J4}Gkj7LX>&uj<(c7$9=}NSWP$s^XfoTAC=&k5`AeOg#m*hN6nyp9HE>@6^Dv8NHLVb7roACcS>`}aU?R39X4)~JOBFyllQZ%br~{LtMv9
-1VH#j<B%}W0-as1gxO!c?B(+8l)gItxw#0*A$;fs2PsPA<MKLpxUxod=rW&N5cr7B(Th34CLWeJn67UF}0T0$c(Bhko2gC2-20vh1;0^fip0-
`f<m?uPC<J7$ap+&`wUGh3hD*|3p^sJ-HqkekH-fCAt5rwE%wN$E`-et&2b2KJx0>Ouo-
E<^=3eKqr%zmfQ|Jf`)jP|w^99%N7H2oozTiHdZ&VAk5S^eUye^=N9Og50o@|#YO1qp<&JX<tbXk2t8QjP<U<Yoa$NE~x#D#$gP!cV0C)#oDYwbHdO&&*1
<96YUe3t(q+w8P5GJ+eRl06Olx+C~B=y8S9&1dalpM4dwA|vQvs;S-
hi69t5@fv~bn#MLUjAt@C;ZkAZ8O7JqB=;a{AJs_AL;I<!mn56wrtysQAls4jn5MG|LDyxz(@m{O8%Xf`j{48**a4<_J@Js_S-
e%$aqjb_W3pQjrI6h~HNTJF;m`6~U@v!v`xi)7#8uK0mxjGpVc>(cg)Hl<*ivFe(g`{kxQtp#tni7`${^)$mIYV@hopskt=(QMWDBSYT-
jUJB>h|@23-e^_Ydiil0|o<E}^v|QF%iX!&7h;vn-nLhC}J_-)_gyNyy2JgM7kd)HBou4UOu`+lt+gWR8~O|6>lo4x%*l7-
uM*nXctQ*`X8jj}In2tO;sm!)*q*bh}_?z6GowcSV0~QM#$@vE}F&@NqOHZV_z^e4C2U`%i*y(tG^~N>D3cFQKTXk{7QHr02uPXXwODAa_DPkjHqa4za6&
pJOa8;cg;z@JF|V(^`8O)U<2H7Cu70jQ#~?Iv^ML4*wnKXXUW|B-th5EHlRj=V|YF0-J7T7Ms;IELTX1ytC@@+V&{83%#OhWP#crp5M>y4W1im-?iGx-
%bKFeoI5gte;JdCiJ2<g?_|$<(>)wGDl^%6*(Vn&HegAB_HnRo&p!`D|ePX-I%M*iE773z)bvl+&XG_qaznQ9hquB)~88DP)~gm++T7sPv9Qh#S%5{-
AN0&?XBN|qgY@6!BWX?Xc)VAUhI4^9Za6(tQ{m*_=4w*l)!rU@&Xy7Jo-
H<KX`63lP8d)ey#OI?I7FM4zh#&)#)6^Rf65%G3^t2%5tGkYy~NY>|kH*02_t_V0}sP6@}DkYo6PzugQ2Ps;j(K>&ktV9cFjDL^=~X5v(D4r=3O(%>G*D<
i4zg(vLk!`2qaDGjxe{2xvkB!x!Bqs44qKUL@ZF*6&z40G?@4z;oV)6XlvpPc4ghF3*;GhsW5NQ3&?TgUpZkyLkn=T%FNQ&kL3l4d?m8zncqaBCaH(@Hu@
N>K(`<N|Iu@o;8zHG>4%eNm3Gdg7REl&mRRLWfg9MRPe2=u}-
teY#$B!!@P)e+FlhHChh}2Jr6kMHo^C(3uO5|MB1S{Sb?5FHn!4yMzeV`vx)F*P6%vdDV`FM>E667F<o<*k(FZ|)G+H27(_RiOCf_hkTyw;7Y*RfQs3ADN
$Zusx(lJ`z&3U?EiX#P<B?;AaZalyWZ#FogMGL8I_Dp~TWno^&KE0+z*}yNd`U5BWxfwMkZWa_$^)O_t2GeUgv^7X%jz!p%ohe$rWqJW|4~+>Sd9QL_a7i
FR*A@gC2WQ7Bp<G~McJJSp2jhw*bO!ty@HO#5+I-
^hMMDM9)p!)|I_}qW{@84ad_vCBb`Dm(PgbQdO=(qNM`(6z=U~c8_i8?4BNjuN?YY`t&Bc}EQNjeg_L>xknNBsz)O?NvAibk!^fg1*jki@{Zp!Y!&{g3ha
P3&<P5xkQCW@GPHR`J^?DgH2Tih@^YqY_xgtBjEXWF!$WL&m>?gmJiV`*ahnWZRqBo#p(nh<ZHMVvAhcn2?Xl_LP)Si46WCd>p!N2Mxk_zY|=}Y$EJ^Z28
Jt#*$dAG1h`ewAvc|%trogA|QYzg>M-v;NhH`ri1@giw<xGry%mWHOoBq1L1GFzeRtjP<lMWNPsJ%2_|f?KM3%qf-
_R?%xc9vJi0SV{XT${mG(kK7w&C410weYbKItz=KN{-m~g11Z3rZwVQi1nBI&vhHbHf!}i0+(4RJEAaN{`!pte!5Eghp5_E^U^m~NtUEZlw$Lf!FWiS-
Rz7MzeVX!Jy^W40#X%bJB0a6VW8l8k7Q_r?B%lJxVYj#n_v{7Ui#)G66jh8|LRBGU^}t%nO7WJ!7ThA&l-t-XoPF9yU;zFC_n5~{E_gTB7QdlGC@=8*`;u
wkFKUe25HP=ht8=vdly(jzu}I_&s;#akzVI8AQ|m+g5?1qu2D1P7z@L0Kf%ou&PV>AI>G*3p3ETlwAR7lpB5^^PfzBx3wCZ*})E4+V*8_yNM2)$Wwj0HI`
jAa1$nyjbiJ4MA_8=`6%40Pke;F-#g7+P;`sd+!uovgRVwBx~(05>N)tCIJmvSmRn>1oOq^mLpe@6!UHOnoZkxjQ-
C>DA>Lp>8%Z1^qPr>)jjD2b3~{nMEo+fKZNJ^eVefS*vyffstYRz4-b{_^|_EY1rqCF|r-
@N*9kOdF7{4?E^5&ig_C|99|^REycf#)Z0~sqRqiOdR9=p(~<A?yE!8i(s1l#%F;k`ksA|bjA~;-
{TS?@0?RHfnRAWi?I)SW9uUav_{Z5oZ(%@zJ*qivd{~=jXL7v(dTGi^gB)?D^MeFPBj%B)#s3J+HT~9Iqp5M4CG@^<#tXM$>8lE!~8z5pZ0S@S_ZV9os_2
GdiVrA6}w1idLPyS_*Apx8F0t>fp%k8-mVUV?_UE}f;i#`Y78EWZN^dHAa=3W@{Pf-
;wpNHO1N=oyOj*wx^qB>D+cegddgn#Ek2e{h0B`%?FIYO+j@4jjyy<}J=cIHbl<A(c|l|K8Pa1s(0vTK!_~w?YPt(h;kfoROUw=WmT0IxDvoZ)9u%VqlBP
&gok5<iu=9T=Zi}w!WjtPtb@!3CkRQZAScC~Pt7*2S8SE)M1ZTyhKmqXVq^LzjRiz1DAe{jRU<6$Ajm?&{zcqk70utYOL`b%@WR%IxM}C;w>B!h4Jf7^N_
ss$1q|ycM@`dOx`ZluLNpEa5V_7WG*p|?DTrrSWv^9#bX3R@xnrmsbz&_dp&YBBSAJW-q4m>Ns;SNdPmn17HEPC?wp@sN^#BdYZ3ifyJw5C#CR0QU+*-
0Os8nuId3&^a!Swf@-7w-&s`d$t%fn;l0sV3|qpaY2B!L%Z`-
B4?qJd8`h2K)<Ytj2{(uqM(~XTDUQoRfaDW<r<YpA;m<!Zz+xq#(Gt;(<ZFmUV(I+;oQZ3eeSiX!z9%un*5nI6Z;x;{3{{uwh(NBJd<>X#a}0L%S#k|A(C
Q$-GcpK0Z(CfmZ1AR6EIF1C_Vhc<5Oki=Id)OUqf3`bFCe)2+Y3fjD0sPd)+1@OP_>z7aZ+oq@prk?&Nl7+YyKUmLMgY6Wf1uktCNo<{-
6uvqvc7;p=!SHqK-#|+UaFqw(d?xL2VPWX-MaW3k%TtnMN4@UmN3t?_rBIXG=&Py9uea2?FzEEMiy_ROq6Wt?T+)f-;KAHo`S9!HID%gX+l*;38zN-
8=5NTq-87eECoQmoue1o)5tINgIzM*M28rt<Q&6^~r?Lh^=Rrfla$R--M(H!qYHUe1lP3*zAFiqeKkq3Cc4^Vl!LleQbJQ}6Jxl~iKN+-
4W;8cDdX7??F+eNPA4D4;{BN`9H+8N;5ig>{-
CmyNafZx?b8VYBoZ@f1ti{3^xq>c1DDsxJJy>364`j#6X0}DkhJCl$j5&ld%$kW{W_6*rkdZ{Z>9Q_IR&^ewb=5_)*CsN87rB0SpoES*1*-
0hX9baDlixH;|b9#E#;+k^Rum}CFltzhmM`$DD*M3-=fUH_ZOp5u=R!eXB?ciK-
!d*Z*hfc9V%1L#E6rz6P0nIJvV)0HZeG2P|4jb>ZWWJnL2tPMpITg*Pb{5Ze`=HrN{ueDpDYy&qyLwDs_J<y?u22`C8IhHc$F0U%_ztmouq*1xPg2c}=Wo
PL^@G0|oVO2R+k(k&B$nKjnu}-NBK$6iSC7db><_;2>_@N;5X{T!AK`X>UAibgH%-
{_mNKi;H;|{9Z<G{2nG~9=bylCU(&62nMk(*vClQDCBp>B9lB4)YqorDnw&N*wrbs9BhIUj6gj3}tuvk8j4q5kDS7;ziN&d>4B}eErcsFNF-A!Amm%-
XFSeyv>MHP2Ac?*u#+1hpT&B7w1wixY`M>_v#UC9FA#Kk%bJk<j(ovlwoH|15~WL!@U0MB%v`H&8lXN8w0>mrY53Mm8pkylPX^G<k`X5&vhI&LnXV3g$>(
_Z1ffhiUx@0NknPg(|BMOxb{@UNal;+Mc)#?1+$v^5{k^q1htN+~ipT#(Ncb2Y!cR@)01-
@R^~P?EG#F0Kz{`^^|!&fAQQ^8NwmpJ8;E`ZvlQI;RErX03K0jm|em)Bf^Pxp3S$?hPL^dx}0v0mx9^vTu=A;B9{wn8tq>wb@;%j=VDxL4Qkkt>%F-
qGH@w{?@+;SV$DIwj-s1p*yH$)MUOh+!`&4Tg=1CcpQ?(DieXYG~VrQZD%9s3*cmbPdY-
28o%&2MkQ7TpA|p#E9yX{7Ty|4LVe94+Ba~r=5`8u`rr(_B0N8$Lp|6=r6bGZoDms;Wt8NeBD<u=G&SuvbWLBc=CVsN$5RWu6_4G9u?|0j%A*tBf;@Yqv=
|iWiypEDcrq|XvY=DM8{TV1;GVIKMeuUTgNviPT3xbGT4L;BAFO1fAb758K*!>id5M-&7x8HDaeoC0?NGFrzopM<ahN~-
1Mj##HX^%OGGw}Z^ow)b$QnAW9kB25htL^V8@GyAPdN|S^o6`3Z9|qxlxBcNbpyQz<0OGpBSF`v|4?eVH?(e1=jqs(4D3DHhGO*J(P`K<4#c0_;YtI|47X
q(Aa8RENSmX80ooe!syk`2HXA-`?|ds*OLaWG1OJXTIEx&o%w@;mj+AIDgwK5f5-Cgh!N@u^7CyUEq_U`tzKk80CRwi`o$)BL9j%C)MDJOh_#-
<j+2Gy9nre-Kr`brH^LC_zcn0>vUqF=ilwx<|B-
UN+O*i8*($Bz9{<|H(Kx}0T(SBCdEf;#M|E@Mne}~m`?}on0^R;*WY@(Tb0)C#ltcSS;n7Lc%4X3F&5KLrO<S*(+FoVUbpV(@>F4`UOgIA`6Xy%>CY{;bd
g6FgB*+6_oBKrv)m`0}1TE`9G1A#66)_<85(Wa19{;IrX+7#frZ*bda2gEgbs1uXs$FKQF#lz|V*SQ`!4mbJso(W>6P4F4@Da@FKbPC=HDM{PdFTft$Z-
K*y&e6_Tb@h4R#|Z~5F&O>B(v#&t;2b4J0FQo#-cg=trvWeK7%wL`Pz*km+;s<$l`3>r#53O3*NU$&2Z~bgT(C@AYc3xGf9eO)+{mXIff3-
*{fqu;&!?@uIYkBSv*x5*$L;}{YcN=<eBR4EyYzq^LSddCScBEXeAW^AX}7@>HZ6TM{tz6s$C7tISFk3ys66<rHc!hBXVF=(6Q2$)>zsO9^>dmJ{%JFG6>
@7;@j3d0EJn%rxL73X>_T*i9*vty$0RRhzsvK~Jyr(2J+FicOXHk;Zu(GX@Hpg?Qxzf&3mr~w%VKa}R99LO!a))V2X#2#77UNjwxZYSLLh1Cs-
?U^={;}2g;#;eW-HzlJVM!l!TdSq4*O~sAZ^TMz>c4%XHQ>+9kHevwaj(e5v43`Dh2@E;tx^>o{3sis+eQV(N{qqYD>%_z7euCjqLltXO5TKp@QT(<N?;h
PCgHK1h?^cmf7kDeOquST6y5PR$ti@iA81XVRVMH6DNWvqgFUGFAT1-H$dCT1!spyFunK_EoP&YQ|uOafX;jS^Mcl3vKktBiOKoJT9^-QO)G>-
7+KY#=6cjkZV@gDezT`Z;Cx9+q$Au~b|F2d`Xz9MZu6f6pI&dYRo||TNS@0wN2Y80iC-L-BkC#OK0h$d(Yi(wZQy;&R|83|vhN?Bk-
S4KAYa{Fx#WbURO?mrOZq|%Xm#vyC{yelel9p(_+>(O7+a_jC?-bPrTA8<f!tkOWhL2kG|+8>7HW-2Y0-dR^pD|dJmdIP1ihMcFW3N7kNkm-
@k@ctG;Ez<g*}!iPhU}?jzz<y@3;-5!g@iEc3g5(rovqRt#KPBkC1`_2YUgy=Z+V>`3n+~eoYQR79o!1lQoe!@HhM9t{{gbk3CHMtM<}+qI!@KDF)fi@-
#0zJFaO>AOrErnqagBe({{}1JuYe^eKUYB4e6K&LxAt!x_r*K`*mcq$Aqnp4VQ5isO6!g8YD!X!OA4rOHMf?X5M7^fCKsN5ElPD-
^@LkrmoWy+7)YZT3?Hv}c~`{1RmL?@5i&9HSb{isFPBoFbb0m$D}KA!N3PqK)o3t)e{=x>3vd3h6bTYKCcrP+a7VeNJ3QThLj32>Kd$Al?#5JqqsX31k^g
@zrDD;2d<+{S4c*Y4n27BK={eR#>dl&e{ifF8G-
rOUKc2vjVvVY_v~uUZzJM0mCFGbKT;hmtYwBCA0x`z_ZZ>zDvFZKAy=+3p5h$E<T=1O%&PHh;;xD4fSC;q#2F_4BctTImJ;j3VaAm?-
4LWdnrX*0Bnchq!Mlt+ADU+O~cEu9~}l)NP+MjIGr!yv#n@j3UtX<MR%u5fTLc>?PC?dUump-
S#DyShyJ$8vXbU5<xAv^@VqYs*`L3G4VeKP3ti|W?V0>V+lDgWGUS5Tp0b<ohuqj@-#N}h(^)y#Ay0?BdbQv~{>8dNdaILZJ^YWmkGE%se4Tg?F-
Ob8XW`oL{ED(MIw4nPAJtYUuU?k;tSR`s?-
8r$y)O<%8sR<CB(T}nHGA6CcroR@L&8;AeP@uK4syKLtVVDbJV;xIe*)oXrPR}tk7WTypD$@P>}Hm*d(v5)DVQ~K%AAPXvMH#d{QxILjiFD1^~AwgTReuo
ZDy2<)pBv@LUIY#2xtVYy(ig2(jTU-
7GIJ!h}4do!`H#Hy(v9Fhr{<0Lqg=1xUVdSNlNj+c<_RbByQS1q=Xh~LE4PGS4`Yf{U2`<Mfr5;3(xNsAhV<#Vg#7%ssq=)vorxnUS+hsZb>v%9_Qp{wZU
{$LZ6}R34bxZqaDO2?NhqrMx>gwnb(p3mF@!Xrv`W7y<HaOge6(L-okEaV%WCQ;6?G5b6!`af3(8tc-
~a5V*lj^wQ8ONbUM32i=YroZ+~J%p!ZrE5+lQ+Hj2qoX1+tpPX3Vcv9mD~SR?N-)(h@0zX}&V_XUB>6QsMuPyRO^fGWBHZ7<9k_FG5zXR`}QW4p-
Rw0l|*ACcc#VI7%U_;2ikHZW8HoQ8_h*S)0GhQ3`N(gD|sswuue|K^swn5{{^$Zny7jKJqSTHdKd?5)~LV3^0tf7t!g6TX4&B(Dr$8$y3|OE44b3qI4P;O
jo6k3dzFG1`z|Gwqo9yO;({%*v1fegV6Yy8JTz-K}L^gtYcj&j%)qTkM|d;|-)=p?mi$TV!8@@6-
kI!+vE>j;>8ba3fzAj^_`<r_su|1iDP=t;wmdGor_63i+X&Nrza2ls9a6RBqND_&wi!>BMzwI_?>LhjvJJkhX(P>>#*r?*mtB2D`ZE1s0gcY$cgOra&*@6
))xN&^o3R<Qt@{<WG7NvSGuNVDvziBkHJV6e@yS02!tMnZaLp;gcwLV$FbOpH)JrR|?R`wT$rYd`J7z|5J39;c+8b6ctsKq;A`7JIu`4Ff-
GHnH*+jm@qRlO~7HEFf%hVbK*8Ms8!I`zWKYm-+nW;ELFXC?>VuoXlSkWS9BL{VxQv#FBtQL;79!(!oLF9NH-O_n;P`<A+PfZQWw8`i#ZNg(ayl0dzLkrw
o7`-+NLf;=dAwtCfqBlN-
N1nr+nz9y%N~M`AK?fG;0%RDN1XdM2z(}k4NY6ciFas$|^P`3^Q{~*)(vRt#fSuV$V!An4cy$p|=&MlwwEeLaG~Ml{k18UjhDVtkDrAByAAqNjXRw4d<Ql
6ky==p?@M2<~SG74<NwKN}0w+hL&p!#6ztdDG+|_AESMuD$Fxi@Tp2}dpo2F>V-<_pT$CT9v&dJilW+cIFVNO%-~U$!~c+g@-
}qYjI}QE^l;|t;_1Xofj2tAoDZGjL~t3$JL90Mcgwd|)bcFnIY~TjMIZ2R#B*T%*W@F8W%)K*RQv@V+)R)YsD%cyVxf_G7CE1?N*WLxDI&F<QdaTFxJ_rG
I7rPV@C^Di`G*v#{xSEH#mZb1>HbU|vI%SvZqiO_O0JW3=%4UVbQ6f<ZGbxRKGo5BM-AbdgGX5l<zKYI+GTcBPM{_J0?Y%P(52u}c>w%NXhNf6$y0z3yaK
wiU4g@wSFH8y=Z11Ql%Kz(4n0WPpmgM$q}g-
*&*>N|N^k5`4R}djwS4Lk(idj!$@*os3Y;@1q<hll=(+S9c;Ai$HpBL)d+>{UBgMuo<zN!L|ADTZR(cRfHvh+3BsS(Voy{nBsEI4PngzRK1Rb8#k~QPcwJ
R0@0yDI7Bk!}kfem6d{eT(#b1ipv22OIfGK_egX=Er+pFgtq@YJ+(#s%WsQ6f1!4Bt|lh?V5E5+Rifh~RZRkAJ6q!RPJ`yvOOG7yMDr#20&H-
U)gu|JuJ$XW(2o;LK~|`%OQookV@;r;hPg3%5Z-;SHEbbD*s-
H(sRHvzCj!IH$ajrh$Cc3#Ve@VOBsH6WR>9;iQz_FlC)V)<WMqi@B9fjI6|ZyEc>N?(uXNze&%d6#O38m=jqYy?ty2-WYs$<)m?;`Et5YJKh-
G^iL6c$s|z%tefAkkk9xDQXua-P`Ze)>xtGv_3+eicXBCk5UJi>^n~@Dbis?H!6bvUp1356Kgt8GQ|2+CATE#!vN!lP0DVWIW3-
A`mhhT(RHMK>@rup%^@Q_7RW=3Z<bPXBz|%31tV*iGi&&LWo9JD9p`45Tb`@r&obkcp6p_ObeQ9TC9KMqitn#u3X6gjGOSwn8+da`*YlQh1I303BR%xkr8
ukyH;VCYum$q~=7dp3N!u_>RdMv+WH%HIGGgd}4<&&H>f%af(?S;x>NTrE0@T~U2`%nk@y!BE^hi90v?4UG&bTZzk73J$_y6*+effou69q{91fl|&BFW#q
2WPQUbvS3!`561HKW_$cExWRH;t+fx3=j@tNi1j9&!X2G?Xbb62T6iSZ#d#mhsTCxK{ZTuo4kn+X*U|mJM!``_cqz3oU1x64s>2TAkaEVZDt}TlqfvYu+D
LY)S)d)zKr@uJ+Iz8<Yh<rnm=Uzz&V%D!Z&`{F$*O8`sG9DA<Ze7<3gYn&*z=t5M)5|0e^9&BJ-
C+MOdV_GM|YhQ+EUyZjYzBjjFpLOpIkycj919fk$$=>xQ*138U`PlC4dCI4wX-
x4=LS@;h5xwbRKZ;K8VZeVP8LBYSx5(faTN#MoBA@mhICAs^h^k@y4ZrQzn&MgUrBKh2Sgrr&HWD7f#@_c`^K*FCcYMZlDwN@HXf9{GY^JW3C!&IO;;_3!
>Up*3Q$Mdpt_`npP1N72lQ7!4Cwe+PqloC{|6Ws|^zu<l14X76_Q=VK9z8!KJ_*eFS~eHfn_=JCNB*g!EC0*z7CFD~SFq=uKf@(jvroq+D_Oph)zN#DSZo
CNG8K(PWsd?GIf^$;ifp;92t+qLB3r2vo<R%XEQ~P!H{rep9(ix}uxlKCj@^3asFB+44v~J7Fc_MRIj@7^_0xdkcaOCJ+0{?`Z4f3P53Kh7x_t>0?x0R7|
~#ANzms$&s^JlVC1#2Cr}$lRE4;WNBLaezKad_q=Sc=1+V-
=^37jy#+_;HkXGVOD#xvQXe1|`M_oNg&vAr1`OdHB!B8bbSH2FeN=m+B2L!eQ+bMg9aTj0fSFnky4YW$Hj2USZ#1v_i%0|(LK^7V6yTNhx=A_tV%3jJC{6
4&!9VPt{7#!ir;txTKzL^_XA$xvS$IS2w=~L11-{bw=-%`NFr#Nc??(b(fDc;0!-
0d+#@1jy)r;LT=i=+uRM$C}jsK7S#bWJTrfH^X8Ne?&%V~|ys}33l&+?1_MQ4Duo?oxUCMb-33oK^>m<?A%2DQ011^x856FH^t)^RbJ-(*1c2-
VONz_$Y(K{`+DgpPPdvc!EJIDs(RNoWjSxG}+r$~gO|zq**@*~~^O+w8Y;R~5s%d$2Oe?j|h<dPi5TN7SV`gVRa0z23MA?3NDxW^9O2i^a#JV|4=iQE8_P
q>WCizhz<<g`D1fG8}jwzfe8v5V{aPjeyR}(xn1vMUCK}6#|5q67qD?h<$XO0UpHwvrEiz+FlLdfyv4AGg`-
ohRWzQ#WVF|u%&(`RLrO&e#rqmNO{f56B1ge_cp4lqx7?Ar`jG}Po4w2r19WPnI^v=LquQtg>JTH(U$=)t8bpCuS7KT<wk(}VxKXanqoHWlb87)icRpl7y
#Y;V)`Xk3z%cY;2BD>3!<1{Uc5DFJumm4M;5*}ujy}60F6Xfk`B{N;<)-
#$w_ttvu_x`NDmmJXoRs80WF7>fc`=cbp=ZbY+;R*JLsX+#kIs9jT%~0Ngvp6wgm3)8m$evN!qi|!4+&Pu!XC;h7bkZ3E6>IGY1IcCA6*DOdx8MfN#(;r=
T@0Hj1NA*gT~a<g2__**@1SUKB;~K|yfr!2Rn3F!YBjsptTis%!@TM^(rH?TyL8nt}T<n--6Xre1{H`W!70*fsa?O3_Cjqf`QGcOUSG)t48cEqV*JW8j{4
P1$6}x=XWv(F^n=Fc0VRR2A8z5`pSQWzC9uCk{$`x!38BGRjv%ll?{5Wx1*S+M2F?;WM>gay(NMNBKeqlFzb18$y=&Bt1&T`OC4wRx~)PFNv<oNc&!3EO{
7uX#}0E=)M`!M!TDf$k0zx&#Z(8V4v_ohHyB}#SJ^8Md)Xx-
O4SS^LcC#X~t?x^8yO=m^<rFR5g?#oX>ZOl?q*_3(cSCfl`8wh1vB$<)^(nwFha8D)7XFW9$Vk7>*4!6UF`W=ve5RFn&?$8U2dK;qBrXWdFh8j52`V8C$(
j_h5B>l&dX!2@K$_VwaYaR%d@pIU$SPS2TdW)M+G8X>k73L+My^m9vr7F|l8a66wRoVT-vG5vM-MXzeq41Rje~vZMC%=40RFsp`;RAN&iRfofJzdl4+iJ0
`v0tBiOS=f6Uy(?LXcVX{<yjE(@OXScCRoo&`2L(m0!3}&76$zRe3E0_M;I_S!xCGuT*PbGty3U`J79DCo;aH&2Y9@&wNG!<4l_9$Bq*_P%0R^hhb9$f^_
a(<Rk?*YyEsm{XSGIWg<mySS7#SG^MHp*7i<3C=$ofYN|x6P5XV7MYGZPh{hB$@5TU#0Jaf$e;e)D8O7UkuE$=~T%J?$JWv^ZV)g!T*MR#53qa4MWq&#*j
~+<at2<^L^;nI^-km;oCnFeYCFeJw`X))m)2bM-
>u1plka(={voal8u)JXWo40WuQu61bhLDh)7(64*_RM5La;Kh6kbcPHwAP@)B^I5!TUDj+e)sIB;p@by6wjvre1i6SmWD{<D0M$gZZyF?N`@1~S%i^wfQf
meTvN{nF6jcV3dc6pzIbWjXtx2`y+BWe-h76oTBuO6VVNNh#0IkX-7Uh^=(AItRE+9(9E8F-vD+oW+iE)xp2%A<>y1bmo$Z)-
3ajzbzXsZpjT3PqSXYwsYiZ>|R*HMc`dMLA`;uC0*tjrF#4Xcrk_s-XoXDsBVCB%QvGhehMtYA=V6PNiWb?>yug9i9qR7cjJjlH+ld_LbF0w=?&Ny-
>`b(82?BbB~=Ih+gjjOU(>cL4*N%)4OG4(sIY%DWDy#%%Ao|;dZ{1gaz>bGx`AOi56|@e;+ktdxdiXXw61NU2_6MR?~H60n1@RNv-
>AFmmkOq^aEyTuF!Wf+5VSZ4`$}sp;>f8YDFIErt*$=*2V$<`Mh(^`b#e$k5r0iEv2D>Ly7008&sL)v2SU%JeIwH_viJ5Ewq7qH|-
q$jA+=vG1eFIE7Hw>k=sf^btdnr<g+7U7qb}qy4KsDS4*pcJ6BtT&Phk*QpRWX3~-#Dho7N&(kC8m-
DWM7!)gm}Bglljl&Uy2$TZ+*k6^QC1t~K4G4$D3>6hSJw^dE!O45Q!t;IpGXV73KUO>&mFF6+jZ&?jm2Da(P!zWNj&tY0MGA&z<dx<|G({+V>lv<k5E4DY
{^}hS?dl-%W2{s_{`YyGN+*i%wa<k?BwKNm#`Cb7b$8S}4b-
+tR4w!+sjl)V+xej}3c<D$m!})?^`C^v~>{~t2tCR|C4(vrotBL$8DUFVa!CE`WPga*6qf$7BC=HI`^F~WnMI4p~N~QQ`9}Xvj2dJDi4*a#_P#(zCb~C?l
?kPi?N6(};gNyX$@;%f$P!C5&--X`Gdz^`%Le--
G;&1#d(J|je>IsF!bAN00g`bmViwi0X*TH+h82KbA3vcHC!~+4D`<>BNGsDg6MStdlV1^hC485Z8yVwb{mO0L0ZMd-qHZ1c|Cg3o9l1`zUfvNaS%4z;eKd
WLh65JO#LR&(IT{%PZ#a7HkW%Ni}>T$E|;E_%UzG3lj{z?GH<`(HJ4)JkvS7$|FzMRMMk-
6eJ<j?;H6aQt>+)y_2D|A&003WJ>)K%<YmB5+24q5|6gE#TQWH0RwE|t5+eRN#8LXSyUaYFmF6>wHs8mvhM$+ML<z{lJodF2yIUdR$!!1>P?{(-
|zdi|laLdNzIqmPzd>r5ob)z<<(QuokR*G)Y}`Ro)!Jz;NLC3%jJNcr$(t0FZc8?w_lJMWR=&^|Dm_#rLe@#=G}zq$hlv|G^7T!-
4G0vTNT6RPPtOxM9Kpo=t`Pop`-U|>rR@Wuk+?kk*WcAK?~4r)1YNY3%>;;W<9b4vw=1Gt9&wnw0r-
dpUb<<chuhvQG68A%fHVyS;Au&lp{E@}_HP2K@NUw7ys8o~2PZ9_BsFX#%$9LKoch*dFFVKP^pL@Ph+bF`TF7kcDh`A(P#4~5R|a+C&0qY3`p;&j4d%4`=
NF84w4<}{uT9b;qRT>c|EKt}_6V<tRD+vVTZMPSr!<xl9cz#L{qzNEV?TXe>8(rAAUt$^8|b^)*5Wt@&*25&)JD6dXZTap`cY0U!}*hjdo(>=Tk^|SY)df
=Akz*SEVJYPjPQbhQ$dROWm3b?%DInJhBg<16+NCGQSt$781RJeoap~~`!P;IbO<Z@pY`Q07ZHt_D<hP_PZsG?#deW11Q7YS#FK4)2{0V?2|M0LN9mPM6F
HTb`&8dZ{yfcf2MDF-=6vdQhuD(D~R{Qn`g`01ha0QAiEhSwlpOiwo1Sk21%R`TA!O4<*z^xdJx?3X-V-
Q)~IJ3WWk6p<jRxy*11@RdAj9`HVGgL}_?xT&1f7sEVu1-
KjQ8%5OldJ{Cyn4x}#E=vP?l6``1#4C@VA5D!TC(Xe`_qP|em1sVLJem$Jiot#_bRB2W$H2lb278(rrb|4bi|I4hcs|`XU(7>KP!VNms4RBLIrU@eG2^m!
RlFA;@fx|SosY*PZxhG)Dmf6PgyVtBnVa0EvqVSjAaOy;U<w7&DSHN7f@i+R;(})%5807uqS(l02Danfp$D%2g|fTandQ(NYmq1t7$_=g@3qyzDx7%pK-
=b{R!BL^#!8O^@4#wXjfS)`o*L|QxB|XRqSUn7beJo-)JZ;Q75FZ)2!08&W~;TON&A_H+jyn3DA>}dqQ*xIrSL+4-v4y^n5`o#g-
4wwzKS>{lYPZ`73{A}v5(mv-Uja%ZNT4f$}@yc4LoI4%^m247!Ut`ujC$<&zJ+>(5v7%JSL?E^P-
#V4L{2YswK%0R1$TEU3^POmEOX+!|goh=qdFSPX|n@2JSBWF3k61QWufcz>JCvwty7sSo?;@qQ~^>>L^bO-
i2kSZ{4ftlhhDC7%IwQfl|_6aOJtgLmj~_blrSJk30KNM^aJ>!1I?6SkkM2e7TzT1u{pFmLd!VoZNvpJk2R3F9`Zlwm?4S9NgOC(Fvs)iVMUc42`olF#9S
KY)|5xy6B#CJU9|^!_(BNoPx`GQqn8d4ieY{ot9)STSkkk>%cpctTrQ8z}wjX?KdnINj~xq_5$|UGnfWp-Uvx2CoN<NrlJEhQBl~3lw#}*WE?svRoUZE3v
)5pYoqiu;ZkZEz6^5g-L>WD8L&1c0}FGswuh`Vhw-
$*2P8B6<?GIPbW_cVdT1Ce_f4SfX&Y!)b*0<bR9e><to~2FXw^$R%CcCQ&9{CE8HnmQ!8J5o!kv>(_vYstVfI=#buFq3X>VbsC;Qa>v=cBpmz$$R9^g06*
C(Mta60+|Y>$_A9BTy$o?O5=p#IJxGvAK4_%Jx<uk&frP;xb?IqPdILbkgWy%3l{DtlV6s@{_9h^Gxd56|#v;5%=Htm0SY1s>-
;#fK;L5&M!#^Apw}vzamr<}U-$XSl~!MCBlll7^@CpzuoLB6_F8{FJ}Y`ighj3I8Uosn#7uN_(xfKoPDJC=%|N98Wh|>CGguLTw-LiMir~GSTS4k2>=M*Y
RL3={{+LIKV&SyR?NiiJW!)<bL2t{4&>)3|1adR)pj{>MD{Ym=0$EMom8Jsg{?2!SD65N_Pskex)FO2;I-
Cz%`x=e)ux{G|ne#D)XQ(|HjNhPLiT*CCiP=iZw7@xhRi=pV_hCelFogsE&6Q{~@M}Un#LH6L5B>!dcjictJA&OZ&1K(0W3S`G?Ysui#^Vx6o8u9jd_Y0A
sTUWN!A!<E?j)A729dh-k?Ql=a-_ORY5e@T3o{skEPr^j%@;1ILitNJL-dY4#+kD8C4t!;{K4x;gj}lCiV!dU+W${nKd`;8>mXd}C*#$I!>}V$=tm&r71#
ir#8P+)+M*rl=E9iSS9-+;?NkjhS?;&&N9XYjf=J3Id+y%;5s+>flF~Ue2s$NmfJ^$Y<|&CIpE-M7jq5nNRsni@-
N=i0oG@g106EZHxORy7}<nAo4Eh2z`K#;l7a$4Y}*nZIFlQ>bpbp%15mT`w}|?M6t`@iu$I<qs++zMKWq38pF(}Qn-
^gLtQ{xqiK8?ZGzr}xM9J2aGT84tkIomF?}w{i)%{}PEj<HbXBI3DIyfiCmN`k@u}z~6bLYU8nCn42R*tEHv$8<!CR`ka7QwpZ`2#0qTt+pXWT;@z?Ad;K
MpJqrhZ8-Xb@jOv!pwC9Pm+2h>J>HV=CIq7V8i36=$xyi-<C^@P)_?-
{J4H;D56LtBL+3c$ZuOdgukny+m4LNkMuAulH8xUA#s3!T++@)<W}$U5KyqXA~nLk8!{sBL;Xdw5O9<L?8?_jE7oXS+xi>Q)Mf^*#&lx=cDh?LAqC6PA$m
zSK?#A#j!6&XPr`-@l!BI>kCYYHDa>1Q!N2z)yrtK$e>J;k&5iRt{gx!_~mLJ{?7M6XZ*dA%)Zmsc2(C-rs^%6QY6M%jY#N-
`8%N%tIvOsH%=s)!seppVSxZ4L#6-+dl)#l&+uX3z#PhV8_Q5CY$gt99Y|^UvT{Xgz^Wvd5jDg}KFk=X9fhpTd;cR*O?B8VR0w=34MVT3dai%GKY1&-
FC7HV$T5Cad&SzIx>7s-f)&w6(TlV%H0aa#uF-5trBL_C$84B6PFn<L#|o}_A{y?diy^1_$-
9}qSG$v4Rwpr2V(1HeC%y!d5QQvEX{mJ}g|uK*oE^a|<_LVox`6Zhs&OP`2t}%`$ZN7(L?$1gd*Du1L%wab*Q?4;AP2uKdJFiJdf*|_8ny-
>K>bNEu}ZW7XV7`6r1b!&hgokk{M0$eO3@{e_4!qA6Y)P_?PT(~#Rl*x_~-
#r!um|o0;~SGQ5#<i#z2;+8f30>kesO*$Q|06^p_3>b}Mh}IB*wUNqA0grPhXB!gX3&n#@9AVyzn30j&4AB0f1pZz=cCNvAz|ZB7+;qNe~2>L)2`Br6`s?
e>MA{CfD3wuAF!dTp$@YHZRrsNGSl)r;(Qccjnk`fO{$G75WsxwLmP?dM4=dbtOQcjhYmGQ1Q$0_Q{vDNiW-
f0p0qv(Vv;0H)|_Z6WMkmdbC?U0@QAGoNd5@GZC@pH**&?>u*ORXQ`E;oIK&qAqZ89)&U+IaoQk6Bkm?1H<|WyN-6ioQno-
lci2yf<;exoPV@d(KL}Be24FNW#O{NxN?H)xFEYjuIUlV8EpY64qei^Q5$$Q=p)~>N3!|;Tw0>K1jVa=wEC=s-V2zHv0T?n!z?=rxYUomxx`y&MjZ}pz-L
Kyxs^5>a@Y%0@Z6vc<dSlav=OFjyhxWE3wh#wcxLoJe3rG=^oUH#hKLRHTrj^;PAUm5rsDiT>TZ-Z;v-
!JjKx9tF#3<nRsiS|wMb{&9X#Bn!g+v~d{S#fhC#O=33m>7A?H7hONapPDxi)u#<JW>24E}+x{m0qrP#m^fJyO>RLL$L<>7Vwhj?4o13f~Og`Wj*0i}q2M
BanII)ZbATcB3p|7%2F;m)44d>AnP{sG=V2cC_bp*pZ-
o*9)=AED0C&^CszOI?`hme)>;^z!N8{=ib`DUV@&!RNG)y+RxCWHc$XL7!>$ppWDTwQ?xEo<~X0KJ!EJ?x;lY!;Me|v#-
$W@QCH$u{tg74Hd9n>AjNzaJKZaH;CXiB!U&O7O*&TH{NEhhIu><W{?{3vubTI&-ay<^Y-Q7^AdGo&gTdNePagBVCLj+ge$z-
pI`JxZge7|KRr*fsBa*nnG{NOtuo5u8&VN+3w)!ep<md^I>sjuM|=*AG4|PIQ7-
(Cm}ng_?guLx5j=<%>!+0!Nj=!VEE{PC&c%{&_x~1DA$7J`=?(6UYcP9y>8c#w1DW(V;KY}b?!i6amv%R0DXk+Ot3OnMJ}8G#C7g!6fHZsqAaFH@XCh;$z
ZMlnqF>mrHp3|}LBCFbNs98o8LXOGm!$)T#%elNwDiY@o0Ed!jM4>^Pwz#J^82)xcQD&zPS=7k+ur3p3VUIg$)drijZufs0<Y8)V6B|jE25q}J1YcxnMCM
*rm+)Eul0)zvOc1i@FOiF>rLyzJmQu14|K9J@>`zg?4)@c-
xH^`cGf=go!S#<Xz|KFs*U>jn}jD=t#~c1rRZk$6n$t8awX6X@zksE_g%sC+Bs0RsB^rjaw@bjsXdD@uW-
o@YLayi$A$jVjyh|s6kLyc)KP!|ngZ?{KW}0!HU4r9hrf$k+6er?Sr2)~^r^FOH{V!M7T&!R?c%7DITL3=rTB)ZyWkT(Azp#uv9esl-s;WFPD3-eJ-
#8Xc^ir%;n7-_<WizH^vS2IUe+;u2~`N*X5rv^Ef=XCX1;a&K=KXhH{--
~Agk)BUr=4T7&13+<!E`Z+(3#zAzX=fjH$?+l)W(fKjlnu9&4wR?RJCc<FurjiJY|x>-
W4NK2tqKOFJckso>tM5?l!H&!oUb^aRg<UE3;pns<YlmP@)rdZs=^+qEs)16Qwb0c)m~>%UG{_={FOFc(;1Yv?v9nduaI1pETd37(X;Mt4+P`OE$s$V!$6
T}BW2s`}Er0QvTDBq}O~mxP`2h(J}wfy!fqT58RKBbX`tM5B5;rFisvdQ@sIp4nI7=dfQ~@)l;>t?u*z>|FmuG=(=-Be_u^77c=VLviq`-?pCP4=jl`1-
5NVxXZ0l8Gi4pEe=DUW`ammcLVpaBk;YR2j-
BR`Yon_Q|g*oNVI@&#$jn!aFh*aIQdhkp^EW%r#JdLTodxK8Q2$3XMPv@c<t@;tSYp6TL7FPH|Y;Iw?eF;s}0K*OiyM?FTr|If_U7;!|Re}v1Up|J8vpS%
&3fBI_m<xtZ!Ph+zMvXdz4wxn`ta$10Shv1P6~*7xgNyZ63xyt*x%-
DL42ysd{LuL(ufprX;OiSKVNKM!zG{u%mW+{2Dq#H|1ICG;m%u27`7vyo(t@jtdjVxfy<l{lV>eP5V92ZFb{E-
Xx~Wv1(6IQf<U<(V|v;F(ncjb%ZHlo~V3hu$zpm%>2GpU`<wV(U9)4<t_FxeqL@YeX^FS#Yi)yrCq}Oiq_eUP(vlf-fEqrOJKhKi&?m#+|O>wXONGf1TBG
NS6@o?t=fUQtdy0`*k#@W{&IW#ElLurBi4h5;ubuSjoH8Ax%eB6<Nf7J%BpZ(T=744R8j=+Tzi9yHK1)k*~oC~lF<=57DM?~GQ-
Y<zXPYePx4KA4Q<4$rKf>dCmUKU=d-
*P(TBO#6Y$)lfq`|v_t|M24Bpl~b~z(I_*Z{x15lj$2f0Hf^c=hc{)rBvL|_M(ac!axktF)KtBa#4X`#1qK<lPdw*Lnl<iGuK+6l-
wb&VRsS6VZ`G5<u$;a|fCdT!HKzEozIXX#7QT)G7ggv6A-w23r<e~?}WTUyW!2k+`mCns2m-
0~VUnvF5?L9XSsNREsH?%8>ihZX}LR~h=*zQA@Gv(>SDGfoPf(!N=vX+1fsGQc0pW{XT(`oK|`oVe6iIKhdAo%RRc5plvdkbm%dwZE-
9q68a@_Sx^Ws`L%sr4*!@!DY7^yfj6X!Z?eyop*CxhI>&-ln0#c)xn>6%wI7)k~c-
qJfHZaa0^^Stw6IueqpF<1^Y$wqT!x*v@!oivp}Z5mD(H}E}z9Bc`(`u_sYX;4$Q<af(NLT-H7Lajp`;|NY1THH}~_`W|B4_)x`ac0(_LyCvZ`mQ4-
+XFcx=q9`k4HBXHppWUMWMtX3mbnA^T<qNJG%dNF;V`BGWGEKTH%cqcqAs)R@fo+4j(AddAzevo9t6`;3gLv}MM_|^EWZsWgQa+r(H+EZYUi~)je8S^Fgn
yHXf@5$}~6MGSSo3~h{OcAk{_BAT7H^3o1ZPdr>NLe<C^bu}#6&vY#NH(blX*IN;G=sfbs<aew^C6vS9HT(75*6i>@^LV4WDKp-
{9=vL2HsU8EtlwG_QWm7doeq(iM0&mXRFl%z=8c4x`<lisev{49Q0>%|HsE8uknF|+N@@<y&eb6wmPzxE_F@^%ki7Iwlg-
UT9dV$j)La-3h>6Pwq8Wq%vfMQ8?5Jnto#yQ+EUDCuEo3s^lH-cw&amBUn^|B=92=gSqZfjbDKa(l%55W@j#`VcNnlIU80e+KJ-nT;cbAku+QI2yp9<KeA
jDaE-5FKb}=o9Pho$%YKE_f#v&{5<^sTrU1k2!s?l*+(X*j=tGMWyIGfKj=W7}1O0Apqo-}r51kOr|eBAPjtHBODyZMnnv$~mvvObi}qlpIQ9r^>zFu9-
;ctA;EO_HhuNAVGgk%mCeIG|M`Tue9j(r37>(hW5y`GO%fN6La$u>ClF>=l;FrI8QPZD|9UqRdN(VC((&v@;ZXM6N76DfKX#rSwL-oS5K1;864ld=|x1&c
eG|RrJ6!J^=1#`NURbHEKi31z&;v<f-~MaIH7`0!-
Gbi_gGJP6~Rp>Y<IUj@md>SI%se^7iK^!0|dd$%39j0^UtB$gq<`?cr2B+V_;#uuHoB^;`TM_%?LNHGG5_M?0A0nQS<D8Qz9yw2NI2f5Kamwz90g8sHdPE
k7kcl-!X6*?eUrWQR9vfA~0Mk11#iXo>cL-
Q#5S4=av#^Yjoqy60&|*Xg6xhf*fo0~nYOL<co@%rY7@cJbQ4+K&fkT_p#yPEpf@+uEkZN6!RD{1EXuxPjdZrD0LZQPe#44><2@sGUU#<rMUABfw(Qoj)c
AtO{Bd@G#a*9w9cP_PAaEg&*n}p{<iSyk0p?<MrdpLvUo#q}t+f)G=X1?4hQ2E1RKK<{i}?EM8Ayad5+4;*-R9^CNu#8Tg68lX^wqtDg~v)dfl~+CZ-
+KeM=b6rPJ$iG%q%;N`3XHfE;e8$4ECA3P-
X@~P?yas@n@TYv@C2d4ZUqn;KdpYbirg86ASc&`j&)qSsdcB`DI4o<)*GT5o%9>AIfnARVRK*9e=#;HMY2&c0@!v3W+>@G_?Gf5-
#hTQ|JO|n)Nr42MeB@%zKWeL;hQs5vo2<HHPY$+=PF!SHy8>kB8ASS^K_73nq(u-;GKl%`LhwHa6SSh_c?at=~2D24HMsLGQ@Q#H1Y^LM3>Z;B7L-
dKwaBgXRNIj{yd|&PdeE?gl$t4*x$sfb2TC2q*GKTemjQilk-aMJ@hQ!SbIw^4?FXGw(NyhP{sTip?6DPF?Nt?w{a|dqfDIp5WacT?5qsEY3%2x0SWeB8W
wSkn-
0Q%_9p{xDPRfWZZ2k)Us&?;(`$pyG)>AWT$1hd~D<aHjfVsK+gr)>6B67AIocsWUQGFdxORyU`gz&BM0vZFQN9qNk8%ezYf^n;uQl4X0bhn$usy1t8(uw$
I4EVuKzli6>0P8ejIB&C8HE0<E<fOl)FzY)yv0x(56f{NN-
%qn=HGaIjQW`$pAhy6{pU*WcRZ>TBDmpU4!;>O`?dXjol9Y(+66|jFE#a4JOa+mcPEO~E9wNyk*BVL&=Z4Or81@Sx&u#lvRNcbY*_uq&cKy0~Y{DOPcHnc
{xRWrkO>Jys7!u}MV+nq1GHe3oyD{pBwvjA^q)iS4xGvcwNTc_Zh(ZRZ4B;f_}CTj%$5x5C0?ie6g=Fqdk47#UP2+xb?N)N)B{Hi=4^eV!k2t3jST;~O(_
EBkho25dYZXsA2BlPWR8(`93qLYZiz5*lH5vzj#GipIztSj*D&V~xI`7oD@asAeE$t~>OQQKjru$BE_)2I`c@n+{^unRQM_Gs0R-
&sVu1^R)L?TwK>H5>UAxPvC(PT~--
C`SV`W00{8wN#7oNpc7Fht<LzrEak2+Rs@+b~Y9^rZ+up=__E=7}{%1O8&|7D_ko8`|M)I2eyu$;IG&a{WBd59K7}NRB=zc<SNY1z-
HitltWogisA<HWTh|k5&N6N=|}KC<N-
%#bALP#F5fs3cq}s767umwY^zyaG=g)^c=u@j(kwx0g{tVI!*{g=r5FF0@RL%+SQ%?9`xsirK7yToi(HcB1P@b?bde7Ele8~ltWroVgD04y@m#wVFOpgpZ
^nhCJ>d@MJ-MKy!LwNxBdi__H^Y6MWvELqv%XdyZ8Z(_!=s(H!FX#b-
WoZBT@`DgTU;6ZIB$7DvJ2POR?|n&)owtlhR0d$#72ELlZ4D~yIyhTS_3}bv7sF9*5P!{2~;Su6q_AtsHY8%BFWBBR3g+%Ul(zXPBdPC1#<{*A~%P7`7$)
upHsW%oC<73Rq=NJE65{N60s5W=tZ23@3r!}2B>$K3txi!|0J;z_T-t-43>tUL9)fMEA<}!S2@Odg*U_f&TDZ0bap40NB=>-
;X}ZA&0`MN213T=Z_!IB;3`FezSW$DhJn+14osN0@T%rcx-cda8>q|5VIUIU2iEEu=rvye_s|egSDm4(x8L*M%#m6JbK3)4G<X!JiW0D=KFu}RktTw(WEZ
UtBtJq{g6+1YT?tizecLf$B6I}4Mvmx7G_95%)%JfD%RFZxW3S_A>VvFg39&o0&Zy>35?0J7wp5+S|MCGtgA9}E;>Nt4wT*lwlciz7etH$Y1V@qW&I)flt
16Xd50us@0q*brdbZHN!4t8^+npVdj)TYWBARPv0Ov+y_Jdv_G~ost>$C$0YWeUic>mn-
$7;*@64^2kipPiKUGTSMxL5F#tTGq{BGFgYhO7Xm%(j#rJg3u<Oo7()QfD@5;myP!Cmo{IV#d=0a7X(dn(j)`%b*R0&U?Xou(DJhl~ar1X{ZX!^IEV^q=c
%dg>fTr#|;CnZW&0Sr3WXQY|Uaf<vI3L$mXvIZPgkB{Uj{qw@O*lL}RbT%%B%$iVg7&tnxSVX1KS!548zwX5Y-
^<dnHv46)+LeD;*4k^Xbo#ggjqrT+k}nH};B_+7b_I5>Ca4|ag==5zi5{2ot|b^<S50={UJ`N`do9%rld2EYs}8rc~B+c8)cqqKjG^E7ub4IXSg2S&BS6-
x0RLga~7JkE<tfitoh&Z2Zjz0_>DGw|d74PVAvN!~C8ckP^{3gUY7Pr4U=$NhK)bQbOhpNu=mt36~xV`{VZ0TZuEZ9t|)*P-
29@V5}|g?`wR_;KGIu}AHL^0*s`5<U(rr-<-bvpII~Rx~9N&Z$-
}QO??7M38gNAK)aq!8<W5)XKF@pM#!<1{%Muo8}mJm!=y3qB?;q=zZ`#VWAhs08xWiS4M=I#xw^0-
UR3dyrFI647MlGUpo_7fj3O8Knmf9>_*}}{yJD2=;cV>9C(Vqr>Me$zpNS36JFB14!yP4^gM7vGSKZjm&FZ78N(~1ODHAqKm1*<qNLO6i_t#9(yDLKKk^7
|7<7fpc@pRc;~#oY?~MlPGn9><Pjsugg7%Z*12vovfl;JgIKBTQZ3p|FCR%HlGkrzZrP=Ic=!otOsji!;4>iZ%4&~zSkmSq@9JFt+vr=FDO8tm#o8#ytZ)
4WidQFys+xdd|oDNl(-BUUf+Hd@XB;gcN)MxXdL7OD9{<;$t1#Wl6)<R3P>>eCG0<3`{kv=vb{9+wqZc(qRQ1}-3u-
2+yajcD81=QzwXy}ZqljYE^`bw4qHg2!Y;-nLb0G};P<zZ@56H=*%#WAJ6+MZ_yo_23JtKAyjqN~D}wV*j(yuzFKdC^r%qh_P`WBz7Cp)-
BnEQ1FctyMoTsPEyT@V7k@9NwjQee<~X$@?$ci%#)>VJ>FrO|<m*3p*xyhyrGIJ_I_!m6YvT3mjq{eA!tEc+O_BC_EI{^#!FZRuTQP+*U4S%|Iq<h!!$rK
GUxFC$c9@hDrTDN&~eND=z9Q(b`F52`{+E7VtTA5fP!at}%WhfcwwNsAX}_)NJ@PDG^@l+zU($r^Ro59+n9WB(gq=l?i6oM?u!PYhV`^37gnR{fR8eCzXT
HtJvTv%N7UAk!b!3Pm=C(Ih;#<BoAXR<&R2=PSuYw+1Ye8kv&C!!JXrfw!#{ytw0XX5M7%Jm^luN8OI6+wrX*{n>+(}3iHF8BXdA#w-
Y|nCn;CJ=XOqUjD3(|e#D#DnOygYBXzOn^I;Lq>F}5)Y)DcuUef4>QX{t0KS}$=wU{03rCt-wgD$+sI)lpa2k5&LE6%}J<1iUSWN>6|&@-
!XuAgG6RE}f{pA|<Eno=1^?X_WtyTnQhtiD&|TeP5Eq7U#fo?I;1)f3*eW5`q|yLCc37tG_V*T#pAYtL<9YKM!%-LVai58Oi$;f!Jxo-
6(VBFHShU0cb<;|J_5;?N3j3f;bC^n|w1J(8Nxhi{Suvq9@MJ|Z6pT}xTZ9>cu36ZD1JivG%r$VcoQd{Yanep=jp2yCq+yvskCA3%#xDdjoP#-
D>PvK5+4<|<>oIe}1jkzRCq12eM#yvrlPeO#?s$omd>DZ_XjdyH92S{|C06vwB+jHsz@sIRReuEzd!;QIh3fp!|4VZ=^L7ixR_X;2}(o_x`NL>u9&E(QUE
^_-fSR|EP*9bmd7sW)kdKp&h<dJ%Xo?NV+9E3wnQ5Upk%Col(Ki=-GZalB-EAYb_zHtDlCL9l7l+-
5&$>THqE$QxJ>$VfkvSJ)}|FIK=miC_2Tftyq@ydf!;S60^8pJ^MkLv1JOC0=Lcq{)G6uxSWbHN<awHLC(Sf`MTWgOZl=1YcHRnb*ZK@D<*6)eq<L{$|Ia
*U|-cn`y&Yv;x5d^acIk*X8BfQ7{!=mKOnSVhTE?%w+!>b5Ks8o~Z6q?0IN}3%hQLl`(VK8DLG?zE7gJG%Rpa*~T`qBlJ0(F`Dq-bef%=A9J;12K2s&vj~
+?pTT>45PPiORTscHI8lv)cS3}C=Q}K_n1hfUvy+~OY<ENOFMTk&<2F1yngp|kc6>Q`hBAxn?%{kEsUq&`>($>0h1norEhU<f<TjbbHdv#yRj>t|sP|$W>
@3i_x=DJI0VoNKTZw8Fl9=>|O%0^S%y$63HP?Y{+m(HHW(S5V1-17|5UnMV;J-
}Emw8w4OjbK`K4AilU|nfCrz(2tdj+`!@Fgk(*#mcTN~E(0C;~tUUdA@F$<###I6d86c}{rW#{%d1KAtR&#c<jYn8ske<!}ApwakHTVxTK?_=C}q-
J(~un@)7#gp`|102V<%%h4j#^!OxjrfryIR0pqfZeWvk^?#&e%+uhd^V8qp-D}F1(^XmlRNP+R`WEpJX3n1ACec^@?Kwr?LXPf+l-
pk6zpo{v<|3B^gYa)Tpq#OC=v~~4Xcg$ko<RfgOS?VW4SCH(_6!`Q=h-SS4Q7q53@*jb!Q&Ba;3O6aKke^8;VUersBI{TEDo%J-
T0vr!`Fc;#cP*CtCE`Y{mMynJ?e+p1kcC}rGh=rNQVc(4#RC*#$MP*l=Y3^la(5pX2r76{w&(|gcmd}kOwjKv9>)h9Iy0ugg(SOxczlS>!D3if<@?&bOtZ
%S<Nbg$M?11JW=fj>^s8hX(h#s$dPO=@R2qHS*(sU3I(GY3*v6fdU(S03d+OkLAUR@ycwuEDazKA5pcgBrQD>IX#40$A>32w>#&ALqZQ!UU1}!;U-By8-
fbbTvAaNu_qgX8_1Mc@MYaE-9-;z}+4k{^p%ASqf0li|72+@J7kv_JL<+&JbffuQD*$tdMh3>;xQ-
&!Nch`|QR9`{td3L@z0i7)uu+Dc@$3YaRCU<r_}FQ69GoWiC~E^HNCU|1{bm#N8c{8{gLm?APHSs0_V7aRgg=nh1qZ>u!7K1=*NNFi9ci{a5`5$B<gn7h{
YzB#ZxP#Ju3FVMiTA{(fg6Fte}NMLCEwypU~4-%wFF-6jfJfFbTR_ohdtrU{Z*c&jR^-
(R!=upRvk=dhA!(pjP0t|yie``Bk>>A4^H2B(!lqE`^X=~bWei(VwNyL0d0nqRelC%+wIVZX)jF;ZVFFB-Dwum(VK&Rm4nK7|9Ad8xSjR3b^(v~yLb(rw}
*O)x`>R%tL3@Yj&O7IBr%S2+y<sAkI0=sE1b*S7TDT_`5n&_UK(6n`2(*-Wyk~>F^Tk&+*{qH-
%&EVGm9U<IbR&}o&FVQBVzqC=tR$b`X#EESmsy4l35;cy|G%-
l<+gYUFjrpE1vLeb+VO9l(&+2TXjDq$#aI>{#l|l_${)Lr_MHUj5pVJvEja*Vv;l88m8``>tS|xGt`OIfGp%I-cG(?wB<R&v&C_dRy#!>Q(w#_7B=gX-Qd
tllETvB&=ljKT;1-
SR9ZyK%@mJXh!e2P=EsA@T+23E@OI$J3enwC9KRkI34G((#z^BFtpQA9$qK`k&BW#8lPFVog*cbeleLgq26KSxVLf(*`zBAJU({K!$!~%SM|YtLWJRdxE;
hPuh}N+4vV{yY$*%e_x>~G(oa}SR5jNHSCvr$7c>1se=i;*b9yCbqdseZrFmK{?Doi@JOP8h0)<)pc?==V0ci_n^09?@o;5x@f_u}8AN5MFwm6jcz+Rkb$
&o3r3FJ!ou1u8*zp}4%+Dy!d@D}>_oq4GXxRP+Wb?mFWG1p+@<$ZtBAXgjjUh(v!Utzv$1ilv59z-
8$|J6##WPcT+4T9?e{DeI^TJD(Q8{|MOSmBiHaXtgzmSFlgHf-FFb!rSweG%k2j)YM`$ht~zRMkJh#lERzuc*xUuS!J{#X#ndgceGxM<4T<Ck<fu9y~q29
9S+RL!y~V-RbhljL^PrW8P^8rcUcDiPVrf67yGrhT0*Fkc}L7sPeY$OQPc*GZjrzt)}A(Tw4g^#haY<u@d{EMvdLHtr`Y+9$qK^XVP-gg2kCS05dK4kkUO
jz$qJU}TB*@^O{l-
CFwG^Nx+l>zfzu+aE+Jl{9pv|~8c)pZWRzYIwKkrh9!dgy3A>1y_5nmAH}ihdV*XotsI;;Mpv7W?hQhbSV`CV&sv99EB%xn6IC5PT#539%Jht`8Pw6|D5z
8SJcBXN@{X8#hBC{q>7ln+8N_SmR3M*sm?arWp!poqdW=A|)&SU>}lC;I%+~SQo56;+f@JFx!KOdUsN(gz-0ktJ%sw{3K*{rZ1^O<n=O%WwUQQu0s#JmD-
hb$HXu3nquLv%mv1=pB2wN?6aIV;W1FTg+B73nlz6V8DvlJ?<%)R7Hm|I&BzO0|MEPJCujDD1z+k6IhWgpg?r4kU^l&_90>`G*Zw?l3!i9%d8`S#)wv_Kv
Ikj#Zsj4MgH22^m;BBOl8MeBdOQL0s`Hrr*g*wlzAA&LQ`t9l?hDxV2s@=~_gNCa<Pn5-
{tiB&d~XMe<3#L3<OVK368PDv(^96IqbgFj814v0Hl<E`jd@MYfjFO?4|{wd2-
PGlM=wy5@V$Zl<&chhQY%<g~S%@CuYysS@%;jpS97N1^@J9sWJFE9wOQo44pKs}<FVFV^qC9P1PP6*Gm6^p<Du*a6^h>}LI)F@fD|1&S2w<U@Wxa7veI2i
Z3C0k08PNjmi}c^eu+Ix`$-
uBC@>_o=A4;wo;$cZOBGO&+IgR8{ofJL#2cF9(hrsxFNTrVHLi_gMw~P`C}AYV20OvwzTOZ3~J+*VzWSw)I?2v7_{P(hGS`s3<*)&$~NOJ3(Tbjr`gyzK>
=NoY9JSTCxB6%JAmU4(Q?j#M|i8pp)1F7}xt~BjC(yR$ZX!0`r+HRkj+{u<R)oJ`U&8K9<VngXiHUJQF3wLpeL_kG~imJT@gOd!yDNwdGk>m#D?u3Z*f#3
Z%pY9%&nmM%vV19=sL4BO9$pR06Jvg+B4V@D6UuC*Yyd0w5+o(MAOGLw2V#>IYfPJ?3iK06IOpVc+4lX3{H$$ufk-YLO@nY6<U-
$C2eAvuW#ff&KbayF!{-
FR&a+G7aB8HW<##FXZP+Z}>Tvke|qr<{X@b{f}mZ27RBzR=gi?Nvf+UxSiB4G#+SmJf)!66@8r^F$G`f`@t%~9&enK4_DCcfImAU9%1IkS;$?!0xxyi)9?
I_a}cHh4af{MlRt87tA_s}J!+TWB~yX30>9~zN=@x+%5|1q$w3#v*}IUuGbpSz+9<69@`VnVAIK(BpTsIR>;UTrd;Erpjd({A74|FjaJ9%g^l<nkDglOK;
w{Y@h2GM)61L#0s9dy@kPDq4X>?$9gDYf%K2cS?0s02MC>LBmSPr@yr(;>sA$I~@OVYwV<um`vZ?FY;w(}RT=Gv*(zydrIw<fcIc|Jlrk<gc}5W_VIQnV5
3W%f@>A`AMX#owu!$n8`Yxf&d0ymkFAT$g@lGs!siG&Mi@6BQAD;jhg$c@5Eseqh7h-+}Y6k=KMC*GhVZo;S*|x8@NN>siLr$|{(g-
|&m(K5d(KCa)X#AId7-W$D1xF$CNf_w)=}%hXu1Bql&lgzKU+kkoR5{f%OJeddR5?nt_t#6gRAj(-
BLqfP^M)KrGGGh%;mEG{2imzMQSr2m6&e<D0zTT)Kai^?ahhM5!9Qk(NyPArNfv+z0nChMmiqW}3Gr-j>V<E8Sz_n8F@yLom>${qFt-nk#uWzeVIgo^lX(
gol=907CG`y>H3mRG@C@)kq<G0mg{p`W~V3IuHNw^PMB1zCsJ)=ZqLuSc`-0jh%Q{1}SF|Hy-3>Y^%Lfr^?-kC%=@y5}9wBHwb=3ipbD+@i7=-
j`#Qq4>O1*B!&$#xXYEfhK|4jdj6Q#88-#cSxK7XX1LSdD2@(>~oM1nMwPL2Qc&419Rq0;B0B3^-
jseN+|p7FmTkTsYlsupiUw_5MPs`#T&)4+u4(#3${?aO>qJDaD=j0-
l$%KUF0=+q`C&}U=N`mSvsmL^pUHIJmHKe&NYQZTd_u6xRV!9hOi633K<uANK1MaKvS(hI6BUTvL`naYkXV5<2(bN!Sreo&uqTl$e`_v9sst^KRgZiWIFp
3_&r<Z4<bkMHA(aMaUiE>3I9)|;01JSxGFG*hQs{eUuUyetL%Y!UMJWjp457y2yg{l<elV4-WtHX&qbz1P2dGQv&3&-
8~B>{XNTn#+IZ^}y=YA}%PT*?FS(j5GyK3PISae#zafEZX(uAr@lWB2=n_qfDhi?&7p>HoAm+EMfpn5R0B+>N!3DMgWedGC$4M>tX1bmhadB;%Qj!*t{lT
+IzZfyxS~Zqd9|z~cyPkB=msRk~s7xY<l92|YT8iV^5RzM5WV5t$=&RkBUjXJ(+vIh0ka-
h5iHKrdqy%0e<^kL_=79;X5B5T~?2Z38zZ<H;vf%elW9vIE9pGpb_z>qu4G`dt5et*DizbGI!=YzJY<QxO={xk^%*q<NbBhRY`6X$uv|wsoG@TY_$EYC+>
-(j~+A>l~?j-wNeMHt&iR=J#WLkN!)yK1uj-yRQbka#4@4qch1lqHs@@!TKvJKNc1KDNsHNB@TM8lk2!6lGE?dNO`WJn#0Z^N@T0eTk2{LjT!KAjD*i*c7
)9j63rT+-c`r<3}iChogn!Yc!l$h9yBL)t`0+;309A|*T<XOgP&*Pd*Awyz#Pgl?hzkmVl`ag;tX*7IICBkzZb;OgKc>}LOFbs-
1#PCbdvl1um%@Es<q6HpuAP=AtM!H!@$^V&(;S?>*gBU}o%voe@KC6tcXr`b4VqCFJYXP$s0iiNkR70_$sPtAvFYYosTd1)xdm5U_;A9|$K1m-
69NJ&UH@AJK<-BO0}BB2}RBe+X=P$x7N?m1`SCs~ucrIvgPrL%r&5kcq!`u-NMfB^gP8Rm&P%G03N+EKeF&T5=fb4fRW`<I@aP54EVl|6JJczl+~jn!-
cT`aT>JOX+*-
=TfF(e;a+huz_PDUzkJU$Ft!CLp)A7t_7*JPhf<+ERXg$%=FRNvObHN^#0)H>IBv_R+mgzu<T6UvxSpi5v1)xh_n5I%}Ju@9V__<ub|$>mtm#zCv#!4e0|
m805M_+u=gI19Ugjf;Xc~z=O(@`AR$BpA1sZpl)QlR8Ng&xs>Z{uy;D2WH;f7!G(q;nd*BnOq~p_$3JkMuI|~+H^H2#8=cLs0{^`qdPVPxBm6wq&^tq75x
xpSF`lZa{_@%(Qc>Lo>5!soLz+c;NABQ*Vpn8;j_^}-9{NxNlqK+-
o=0ii29O%Ip&aHL9)a(pUf!;(yt{(v9hf10NmJx}&YM720zGl@hOLh1O%FlVdIHYNUVu}HN^4L*D+*tMJ6}mrmzRz{%4_Ja<Qyn7<lbrMt(1n<3MJAh(AP
g6GnHj`1_xGy5pH&B4!Au%R=$Tyu>9d!YF&{Bm>NUC(QyX(VULnuJ%BTktYVoOMx#+b`Ve}&j15I|?Iq|TuykX15?Ze>V11*y@xtarKHeUS&Y5lDTk%X@?
!Cl>GK7AK90ljh)ux*jfHN%^wjf_C!4CJU@r6>YKfA$dkO-K=q!0c8=YygIrMcGPsGB@JkVpooqgZ<}NWEd)VOK*t^j1JQ9cE-
_1J&V>;9aSYg@oNgs}IWPuLuVEyri1mRjy&CMYlrN_4>Bk)!6$G2u}ThySIaM4?I8xpl>q8{70MX&BK4D3}(xnwt<e(|MHQ*Djg?157hNs7CAx*VxGT~Hd
JY5AGV6R3TRig!D>x%3isxD-1FJGq{&Ru%Ate!gS;|u8AT-TrI&~bbjEL?*dPLLITM#dnT&0rGDc5uw|$q|TU}t^_&nkS9i^X^kCJF;37yAl{XzcOxl9W9
+w-
i@i7?@=n=g7lKO^dhIB>PP)oZvYeG9(zPtc<OP2Twv#4@<EJd<&#FXZXgLvEiLnJ@{a$6vw6^MzChUxjD94(z7e;G9yFwHBujPZoETLF}UcH^0m#(pfs(n
~Zh*8}J@JlPOX&=qcB<y7N!=I~H%&#38XoISFp+H^E8#f>I8gkB`v???ARSxK{sT-^DJ-
4Q_(0$!G*zXkY+jG1v3*z%=H{b^M!6)J?0ndD$6=nge^vFAYM?)cHK#cue<04yFfbj@H7t{6XXpU@H0WHE%IqLCZ`Y`*l_oA95~0^Zqm$3C@zYEVpq_otc
son7b{}9y*P@mkX$4QnK<_{(fSmH2`0NjM@JyIuG_Lsx1sp+q0*noE*T=As__7&^rhLq=@E*E(QtpUPz>wO9@D*(xn6;5<mq6H53s<S|CbC5WV!8NR^gC&
N(x4cA3mw{(|JmGnv_Yt?zr^R>6&|Bb>=M1EY5=sR`M)E6}4~4fNd6>SHsP&k1!z@0p`%TgX@4HFlE?+7>A(q6N)~IYR={8FB-
9!>5&{xB~d%pG(u}LZ_pa5J0pV_#m28q^tYAQD~x_rpxXwE{0a|k&(NJ26M7FyA5w4BwFKxomdvk8}5Pw@{w7@p(jO|zbbtQ+3Cl+M>Y#_)*y2#9SxbS7i
By7OX;q9Jlul~A;*;uX%U>w$CLHAM2%N7$ech`9<OIhUqC+Uh~3Dvt*cr?_mHeHTYX)eY)@d3_^Hm7<WdMhm1Xfl=>7a{59f=WFO|*SWPAh8MwUIm>>S!g
A2L^&&zDI90)9Hv{?rJHUxK%5AUf?^Nw4@XQwuFb@7wJZ2|6Da1B2P}h`GG4usb9HVf?J{zIsqT$1YfnwBx1M*yLb)ng^+|Uj;Ap8rGyD`aX#YRd%nskCi
6D-
v|bWii0QeDf&4XvdLT$GV#a8Qg#$h78iij4ik4}zvu!b%<tC54TZTV4G#^*LS`<X_mA98W@$Od1(s;?KOGOfihQ)VF^z?}{SM%%CIf+2)zan4dWqEBd0z<
!$1C&Ea`3s_AO*rTXC}K(o_MXD4IZ+mp*$oz_4#o7AX<W-
NFTCo>Oi{;ZG9!t{Ne)gdN7qm`(KbVS_7%Om?4gqdy>^+6L};b#2g^;eV`sgh5nZGbnpS`SaA#G!aZiZbIly6et>Gg1Sf&#$cusD^sP8eSrL;%=0i5$18?
#{={$`Fw!@bWj_9iOLt#3cSm<lC2cGF_(sieG$q2T^Q1G#c;iPvMp&3y<X@OyrFx*FF$JFWqE#OZ1O_t*2D5vdX#!K~)IEx?WX|Nrd9gbz=A$hSDSQmSxJ
bDi92Gw{!ad25%n&})hCr9<C6WMnp3$k^uIW@IPFmrS9D(bf$(KvUV!hlhj0$K5A;Z5+SJdTF>M^Q68(9E+Koha0E*2^u>esQBS!s`^OZyv)XfmdWjFxE}
*`Dkrr0#5?dVm9nJTLa_dx|zbx!ERV#^VQnwM%2a3!o$iQvcBOOKvzn|XM{E2_^d+<t$0*D@PbljohjNm3UgEO822gC!fo_)FE8Yig5mXa2YLrQcvZA#9N
zhAtU8F_us=5Z#z*S6!dl3izK3dw3(@|vT67LMjwgV#=_c6EE)}<<S>^5N4WX)aTdzkKl7nj7S26s&ew0l2@^M;34At!o`bc>her0XZGk|m1I53NEupMBF
9aBo_DYdo{iORL>v`P4kQOOvmjF4JF2m6M4#(RXP!1wWU`-
u8la4}2AQStyV80JMRCx^<eK))tY+{7LW(?g@w95aJnWEV(0!|MCdkC~;_Rj$xq5H)i74sV_kg}-1k)w{xTdmOmZ+bcCAekFB;?xCLcFL+ZZ0(ed9*h-
;^x(YH5x8U!;0^G!(YWL(>fdjM!+@<1;#_VLw6L!z4%04R{1>KK#)JYNh$QWGcJr3_?U4jcpXQL)N0BNN=aw2LJnF`NxOFAdo$Nw-
QxeJ_ts!|Zei-W@jp%w6a#j(TXEocXRPW~~vEsuljZI*sm>A|ij-FzABdtV`4;OU_%Mk_{zDpGo&G5_293+N}&>`?Fy>y00JonWr4(qlMR`BT}dtpkVJS$
@yK=GoAfG}Fq(ZP__8-+ayO4Ck*@@I#(J=g3LtM_mqCtZuls*&BUD_o-urVPq(q9gakEBfo}T^@sdEa>#mMYd7>yB57gxeIiy-
+sQKv@JI9;Z42E9f}p=bBUI!K4c!)AqWa<|u$!yFbm&e_rxQp&G)gUUP3*Zut)mx6J{}8xJwICm%$m!1zqCsp#V4U^>O{MY)b{P;Z-
Or|q2wt!C~YUTWN;7&OG6VSgi8E<X?M99iFadARLlpYX80NKs+Ndt#S!*4w3xNB>Zq51bGb%-
j|~E^${@KRZR8EL)&%3+IM~szwX)PF|MY5+h=xS;<G(<DS>b8G%ZWpkm26TEr?7<JbKo<cXOrDY%GY93ry;6|<_f!=T4L9572zPh92`SuNGZe-
G`SIZL0{VC#IeutOxVN!PZ%jRg;RKzTo2Cx>$yPdkv1^LNDPfYeN@OWSF}XGgi6tQR#!BfQyhgB(JXKS6$B=61ZUCNFjc;d7O8bA&Z=9TNy-
l~oSiogfKhP)DUL`YHF$Gr7I1Vwg)i<dUd2s_8UudtT!Bg5)Jl+_OsDT@!`;!!+>&Xun|TB$`k>82KF1tp;!V6SaHojRIG0P<ZOBzr=bDrRv+k>QUs9|#2
V-ms{|J?kLT4w<5&iPr;6vpw<aDo_{eTsGnoX5c(H-G3YH$CIba^vf2=DpI*eCV3>S~GNNjXxEBjeCXTF%$-
{k8x`yEouWa7Ud1@8=?Gvi`zI#5>#?sFN_#x+%<|^Z&V{mi45s2|m`w3IRo#(-SmFYbTq~kKReEz1jo}jJDo_is|Tz+237&pR*EiskByDM0Yq7A=zq>cY-
U)r(PQR1ia)u&@CkczVX%37}f}XEM@3%aMt)Q>;e2NKfIk<-
b;HGaFYKBo>zLA*!{+hQ_mZ%xf<H5RI)Sm4)z0moZJ}8{4IJa{1$5}tP7EdPNdjgZdOyb(0bmK&{rj`c^$}&>|%$gFQyTb_&H%h<N#7vX^lPLF`w3kNXgO
dVV~0i^|xf^k|Z=q>PVxEM<@gi%LKAhIU_qLnI>v6W-L9-?hCtcA6}pCzzxFn%-YT_qa(CVO>_r;R9=N$LY2UQv=;S<Sk9-
BM{GA<3g?%ea<;S={!_u0Tp9xzoF7;<dk-
F9=jgk&pG5<BP5ELs;3b+gD||}vV7iqAo~fI*<bDyZte#XJ<96oTI2ek?cgh<xFQ~gw;X~B0XDWZ<9z5QFj22l&3&CCfw)H(d>2F8JcmbFUMWEWyoS&rLC
XaRS^TG2oRD4Aq1g4P1;1f>cTWNN%jS{q)v8Mh`z@Is(obhVd`}NbxT{juIkRkZV0yZl+&;Is~pq3ItU4bPt7>#1n<sy`V=cvuWfqYn54csP|ZlEdJ@X%v
rVBk%zMFbcM2<(7A8@N07>2Hz014UhvpYsInYE1sLJc*r(n!|GCHu!fDPH(tA?PqHS@ap*rFrKv2LSmgtJ86b|18kttvM;>W{7UbmoM5?hGxVlPBQBC51o
oZkebU&TYE+m5`Aq&lK9A?ph1LV@8~qKsQr+uafxP`i0l)(KRizuE<PwVIv+N~=2|oFPvJnpiZ-
>S905AQX@RM+z<VHW^_k=wbWtp^CtHF)~OE_6trMxaTp~sA)%ATlsz>H}L41qj;0euAT*@sL7Ud(>G4Y?%cg!h3fZ;*YP%z^$+3wfIQ*g0iv2hTt(p2Rv>
v(<&-Z2Lz&o!--GN>qF<&vY8lY`TJ65gOCZFprua;B-
hu3NDl0RQqV2P#t=@Tclek8GLA6OOB8~AP>?(dL&o1X5bfAJAESToL1ULVZXgjxuoWK#YzDlO6#FX&IWB&Su5Jt_>Mi$b)~FgCVm3kkT6NZKLtCxBf#6*&
WGJmc&wX`Q)x9;gf;{kK!UkgX$1YQrP4UEPsp)q%G*dhhL$GGR-VySV0|i7#7ceXW#F^Nhe}x^x3l7T!$P9{tI}0@rc|!9hraNZhT8cP>FPjBp5_cv9)Uw
xF#PNd*--OK`qQG~+H@z}4>%A!o|cWK56b7W|KJO1W=IF-&lM%HLR4|EAG5?*XPWS#HH2rdKD-CpZ_ngc1sVAMKiegAk@^V<!X`Oi84B!q$60CA6>2!S&f
B`*_mXcRLGsf6!rW<YrmbUA*a196XbVk;*}zrDq5aD1?p(AX;x1{UFOY`YQO1kFcHYW;A#V!a;&;Vn@*w{N`a(LOF2qNK1h-
HLzB&Z?iEik3@{~kD9%+$v9;cZF&?!8nOthNfg0hvYK!H7f$z^ucZHf-Up1uWYi=K)1V4C<ke%o83AZWUtMLX4v-
X{A=u!CEjtW~oNAI%dV*^5yYStQ=H!BmK%%<IZlVDlm8l(__4lD*1$!>sNc+3N#xzFR1_gRI_Sy%k#&y`D*x2GcEeKXMu91s_y&QMaH>`Ze6AN`y;dRbM6
7h7H97mMRuob7+R-3(pZhv!B2`bvZm^Q=}vGsgNO7^EKgHflJU|+kmpcy-LMlP6lx68~A$hSliM5QhTs`{R!-
}^U!qbTX5AY_&?Ff{EGH2>H~?!lIS+PmNFCf<R1g$`M*G@|3h8D18khv0Gjwq@#RpNO028;YF{UoPhxPfZYX}%Q5^sr<9;O@>3cjtZvsL3M^Y6nDbHlXN`
_EH$;2Cg3Y-
>BM>~Og+cz+tOb)yRXWk<7xmn8J_1c5`^f~%4aFR854P~Ct99SVI*laOQDu6!ES+f^k=6i=ml51?3RDw2E%)@6PCHXI7ojS?NhYm$9i)MzFPP36L{Sdxsp
JSWxIw3vkA@u_v_1!=fnhf`#@56)Dt3U=`9`zSp3i*)wz!a369p=Auodw{$w?uwJEd`25sd~x#Mu^90r9pZguMwQG%CxSySEO<hx(fc)bagH7rdP<_jRoi
uc=*0nYYI(6y-`A_1>I(*(m3S=xDI>pM0yO3i{8kxpu<0awWZC(!@#wetuD7EbF>gZqwU{x=H{x+lrFp*^!_brAJDZLp=LCZ+_U~o*MoO{Jh`u47D`bU-w
Yt0dT>fhW<|z5aCEJtwV>DiUF1=cAnQO@8Gz<N&v<CWVs^w?Vs?ave|}jM59$M<n~($(u3O4BU>97gn2LU}MnE$%6ID_gA||AUzbZdKdxDo@tGL2Rg!lCX
ypIKePnD<65IM}@mPIdNtIK-v!FG3b8Svdl(J|U-
bAl_D&ZU}@p@m{9)6KrItUmr3O%q~Of6P#l8GePP+HJso_ks@>yE&<0i3!3OyOZw{y{29e#~PbiJY@Sd390eG(K1jz_-eAG$q{3T@hXX1>OwLOx*V<Gj#Z
DH$A7w}+7@4xo}vaU6mGyAw1dTi>*ZyM#80qql`jMLfdQ7ST23SSM0kt$flON#FOq+PrsQ$uA}+6}fz}(>!HxMbdPYZ(E|3X5=H0St!?T4M><-
BYTw30d?eeG7Uf%Da?G;az7Ip#c>5hYM<rHO&I7)dgCvy>4`1h<1`oAF)+th3iXQq{EDuX#xc(Y066y7(w6)O@RlLGM1tkS!)RoEx^(0yzMX0YKAGS5am)
xYhz#yQA?zN!BtwTEZ$Rwy5K5Cdp8zFoZOh2SUrCJdq%Q4?{p+{+tc^)^HN2zZfx^=^T?pr2J(rqP{3J^F_&YMsI-
^*M57wVFDWchKqr^*vEN7_3hJ1P1#^@<_G#KK_43J>|U
"""

# ---- a few letters of DejaVu Sans Mono Bold (free font, Bitstream Vera licence) -------------
LETTERS = """
AAEAAAARAQAABAAQR0RFRgARAAkAABDMAAAAFkdQT1NEdkx1AAAQ5AAAACBHU1VCUDNj+AAAEQQAAABCT1MvMmtkcS0AAAcMAAAAVmNtYXAB/AJPAAAHZA
AAAGxjdnQgtEmxKgAADXQAAAGEZnBnbXE0OWoAAAfQAAAAq2dhc3AABwAHAAAQwAAAAAxnbHlmij5yYgAAARwAAAVMaGVhZCNzS1QAAAacAAAANmhoZWEJ
uAHoAAAG6AAAACRobXR4BnECzgAABtQAAAAUbG9jYQVrBpIAAAaIAAAAFG1heHAEBwPzAAAGaAAAACBuYW1lIh47KAAADvgAAAGocG9zdP/bAFsAABCgAA
AAIHByZXBMUZ8zAAAIfAAABPgAAgBe/+MEVAR7AAoAJQCFQC8JBgAZHxcODAYLAGcXBmcRH2ggihxnI4kRcheFDAAjHBcDAxgNCRYLLh8DFhQpJhD87Mz8
7DIyERc5OTEAL+Tk9Oz07BDuEO45ERI5ERI5ERI5MEAtNB4wHzAgNCF1AnIVchaIAIgBiAqBFYEWoACgAaAJoAqmFKYVoBWgFqAXoBgWXQEiBhUUFjMyNj
0BJREhNQ4BIyImNTQ2ITM1NCYjIgYHNT4BMyAWArykglpNdIABI/7dNaZkv9X+AQrLZ2RpxWthyHABEd0CDlRmTFqvnRRx/YF9SlDKtcS7MUdJNTr6KCbe
AAACAFz/4wR9BHsAFAAbAExAIwwVDRSLABWPDRFoAHkDDY4YaAmJA3IcFRYADC4OFhsWBikcEPzs7PzE7DEAEOT07OwQ5u4Q7hDuERI5MEALzwzPDc8Ozx
XPGwVdJQ4BIyAAERAAMzIAERUhHgEzMjY3Ay4BIyIGBwROZtR2/uf+1wEe9/kBE/0JAZqZZcRr+AJzcGV4CzcqKgEtARsBEgE+/tn+9HeEgjo/AWl0d3tx
AAEArAAABC8GFAATAC5AGA4RCQMAAQZoEYkMdAoBAhYANw0JFgs1FBD87DL87DEALzzs9OwROTk5ETkwAREhETQmIyIGFREhESERPgEzMhYEL/7dRU5QWv
7dASMflmqfogLX/SkCqnlojX39fwYU/aRdZtMAAQCsAAAELwR7ABMAMEAZCQMBDgwAAQZoEYkMkAoBAhYANw0JFgs1FBD87DL87DEALzzk9OwRORE5ETk5
MAERIRE0JiMiBhURIREhFT4BMzIWBC/+3UVOT1v+3QEjH5Zqn6IC1/0pAqp6aY5+/X8EYKhdZtMAAAIAlv5WBHcEewAQABwAOUAfABoOBRQDGmgOFGgIiQ
5yAZEDkB0RFgsyFwQAFgIwHRD87DIy/OwxABDk5OT07BDuERI5ERI5MCURIREhFT4BMzISERACIyImATQmIyIGFRQWMzI2Abr+3AEkLpZlwNTXx1qPAWJs
X19ubl9fbJ79uAYKqGFi/sz+6P7k/tBdAfGiuLiiori4AAABASMAAAR/BHsAFAApQBQOFAMJCgAUA2gRiQyQCg0JFgALFRDUxOwyMQAv5PTs1MQRORESOT
ABLgEjIgYHDgEVESERIRU+ATMyFhcEfzCBTV2LJhgT/tsBJSuydzxzNAMrLCxBPiZsbv38BGCuYGkdHAABAAAAAATRBGAADAC/QEAFBgUJCgkECgkDCgsK
AgECCwsKBgcIBwUEBQgIBwIDAgwADAEADCUKBQIDCAMGAJALCAwLCgkIBgUEAwIBCwcAL8wXOTEALzz0PMQRFzkwS1NYBwXJBxAIyQcQCMkHEAXJBxAIyQ
cQBckHBckHEAjJWSKyaAkBAV1AQBQKAR8AHwEfAh8DGgkbChwLHwwpASYGJwgpDDkBNgZrCWMLdwB4B3UIeQyHAIgHhgiJDJcAlwGYBpgHlgiZDB5dAF0R
MxsBMxsBMwMhCwEh9IV57XeH9Mv+6oiH/uoEYPymAjX9ywNa+6ACRv26AAEAO/5YBJgEYAAPAHdAQQoLCgAPBgcIAwUJAAAPDg8ADw0MDQAADw0ODQoLCg
wLCwolDQsJEAALBY8DkQ4LkBAODQwKCQYDAAgPBA8xCy8QEPzsxBEXOTEAEOQy9OwRORE5EjkwS1NYBxAFyQcQCMkHEAjJBxAFyQcQBckRFzkHCMlZIgUO
ASsBNTMyNj8BASEBEyECxzuldvJ3WlQrFv5WATQBAPUBNHmekd89bzwEQf0pAtcAAQAAAAkCJAArAGUABgACABAAQAAIAAADrwEkAAUABAAAAAAAfADUAQ
4BSQGWAc8CSwKmAAEAAAACXrhzfeBIXw889QAfCAAAAAAA4PrROQAAAADg+tE5/G382QXbCFQAAQAIAAIAAAAAAAAE0QBoAF4AXACsAKwAlgEjAAAAOwAB
AAAHbf4dAAAE0fxt/vgF2wABAAAAAAAAAAAAAAAAAAAAAQABBNECvAAFAAAFMwWZAAABHgUzBZkAAAPXAGYCEgAAAgsHCQMGBAICBAAAAAEAAAAAAAAAAA
AAAABQZkVkACAAYQB5BhT+FAGaB20B4wAAAAEAAAAAAAAAAAACAAAAAwAAABQAAwABAAAAFAAEAFgAAAASABAAAwACAGEAZQBoAG4AcAByAHcAef//AAAA
YQBlAGgAbgBwAHIAdwB5////oP+d/5v/lv+V/5T/kP+PAAEAAAAAAAAAAAAAAAAAAAAAAAC3BwYFBAMCAQAsIBCwAiVJZLBAUVggyFkhLSywAiVJZLBAUV
ggyFkhLSwgEAcgsABQsA15ILj//1BYBBsFWbAFHLADJQiwBCUj4SCwAFCwDXkguP//UFgEGwVZsAUcsAMlCOEtLEtQWCCwwEVEWSEtLLACJUVgRC0sS1NY
sAIlsAIlRURZISEtLEVELSywAiWwAiVJsAUlsAUlSWCwIGNoIIoQiiM6ihBlOi0AuAKAQHS+/gO7uwO6uwO5+gO3+gO2tUcFtrsDtUcDtDIDs5YDsjIDsW
QDsJYDr64TBa9rA64TA6wTA6v+A6qpDQWq+gOpDQOop4wFqP4DqMAEp6ZZBaeMA6eABKalJgWmWQOmQASlJgOk/gOjMgOiFQOhoEcFof4Dobj/0UD/BKCf
QQWgRwOfQQOenTIFnmsDnTIDnP4Dm/oDmvoDmf4DmBIDlyUDlhgDk/4Dkv4Dkf4DkP4Dj2UQBY99A46NFAWOFgONjBAFjRQDjBADi2YeBYsyA4oMA4mIuw
WJ/gOIh10FiLsDiIAEh4YlBYddA4dABIYlA4WEDwWFGQOEDwODlgOC/gOBZRAFgTIDgH8TBYBkA38TA36WA31kA3xTA3tmHgV7MgN6ZRAFejIDeRgDeGYe
BXhkA3f+A3b+A3RzDQVzDQNycS4Fcv4DcS4DcGYeBXB9A28YA25tuwVu/gNtbF0FbbsDbYAEbGklBWxdA2xABGtrA2ppJQVquwNpQP8lA2hmHgVoZANnZh
4FZ2QDZmUQBWYeA2UQA2T+A2P+A2L+A2F9A2D+A15kA1xbFAVc/gNbFANaMgNZLRIFWRYDWBYDVwASBVf+A1YyA1X+A1RTCwVUEANTCwNSURYFUpYDUVAQ
BVEWA1AQA0/+A05NZAVOlgNNZANM/gNL/gNKSRMFSpYDSRMDSPoDR/oDRn0DRUQTBUV9A0QTA0MYA0EOAz8yAz4RAz08DgU9/gM8OwsFPA4DOwsDOjkXBT
qWAzk4CwU5FwM5gAQ4CwM4QAQ3NhgFNzcDNi0SBTYYAzU0GAU1SwM0MxQFNBgDMxQDMjEYBTJkAzEtEgUxGAMwLxhAFgUwRAMvGAMuLRIFLh4DLSwRBS0S
Ay24AkBACQQsKw8FLBEDLLgCAEAJBCsqDgUrDwMruAHAQAkEKgYKBSoOAyq4AYBAVwQpSwMoDwMnSwMmJBgFJiQDJSQYBSVLAyQAEgUkGAMjFAMiHBQFIj
IDISA0BSE+AyAAEgUgNAMfGxQFHxoDHhsUBR7+Ax0cFAUdMgMcFAMbGhMFGxQDG7gCgEAJBBoZEQUaEwMauAJAQAkEGQgPBRkRAxm4AgBAVwQYFAMXSwMW
ABIFFpYDFTcDFDcDEwEeBRP6AxIyAxEQMgUR+gMQABIFEDIDDw5YBQ99Aw4AEgUOWAMNCA8FDR4DDAsPBQweAwsPAwoAEgUIBwwFCA8DCLgBwEAJBAcGCg
UHDAMHuAGAQAkEBgUJBQYKAwa4AUC0BAUJAwW4AQBAGQQElgMDAg0FAx4DAg0DAQASBQEeAwASAwG4AWSFjQErKysrKysrKysrKysrKysrKysrKysrKysr
KysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKy
srKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKwArKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysr
KysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysrKysdATMBIwGuAY
0AtgACAAIAAgACAO4BTgBcAHsD2wEjAScBIwEZASMBCABcBAwBIwDNAFwAAgACAAIAXAB3BBkDvAEjATMAiQBiASMA/gEjAFwAAgBiAAIAAgACAAIEDABi
AJYEDAPhAGIAhQCkA80DgwACAAIA8AKPAs0CjwACAQAAogACAIMArgC6AKYAmAC8ALAA9AElAKIAwwElATEAngEvASMA8AACAS8B1QEKATkAYgPNAFIAtg
CiAKQAxQEAAaQBBgBzBAAF1QDDAOEA0wDuBdUFmACiBdUF1QXwAHEBBAAAAB0GuAYUByMA7gFvAPoAVgESAPoAwQDpAmQDXAOcAUgAvgZmApoCwwRgBGAE
YAR7AAAA7gJcAnsCmgDhBGABqgDfBhQAogCDAJoAbwACBBIAzQM3BEwA+ADRAAAAAAAnAAIAqgM1BY0FjQWNBY0BJQEIANMF1QI9AHsAogCkBfAAjwNEAD
0AAAAhAM8HogYOAS8HfwXuANEAcwAAFAAA5gAAAAcAWgADAAEECQAAAL4AAAADAAEECQABACAAvgADAAEECQACAAgA3gADAAEECQADACoA5gADAAEECQAE
ACoA5gADAAEECQAFABgBEAADAAEECQAGACYBKABDAG8AcAB5AHIAaQBnAGgAdAAgACgAYwApACAAMgAwADAAMwAgAGIAeQAgAEIAaQB0AHMAdAByAGUAYQ
BtACwAIABJAG4AYwAuACAAQQBsAGwAIABSAGkAZwBoAHQAcwAgAFIAZQBzAGUAcgB2AGUAZAAuAAoARABlAGoAYQBWAHUAIABjAGgAYQBuAGcAZQBzACAA
YQByAGUAIABpAG4AIABwAHUAYgBsAGkAYwAgAGQAbwBtAGEAaQBuAAoARABlAGoAYQBWAHUAIABTAGEAbgBzACAATQBvAG4AbwBCAG8AbABkAEQAZQBqAG
EAVgB1ACAAUwBhAG4AcwAgAE0AbwBuAG8AIABCAG8AbABkAFYAZQByAHMAaQBvAG4AIAAyAC4AMwA3AEQAZQBqAGEAVgB1AFMAYQBuAHMATQBvAG4AbwAt
AEIAbwBsAGQAAwAAAAAAAP/YAFoAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAIACAAC//8AAwABAAAADAAAAAAAAAACAAEAAQAIAAEAAAABAAAACgAcAB4AAU
RGTFQACAAEAAAAAP//AAAAAAAAAAEAAAAKAD4AQAAGREZMVAAmYXJhYgAwY3lybAAwZ3JlawAwbGFvIAAwbGF0bgAwAAQAAAAA//8AAAAAAAAAAAAAAAA=
"""


if __name__ == "__main__":
    if "-h" in sys.argv or "--help" in sys.argv:
        print(__doc__)
    else:
        window(page())
        print("paris is open. happy new year")
