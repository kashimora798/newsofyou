#!/usr/bin/env python3
"""
i found you
===========
a brain, a heart, the blood, the whole world, the galaxy, a black hole, and at the end
an eye. it looks for one person in all of them. almost eight million points of light, with
the music of the clip.
no photos, no video, no 3D program: everything is calculated while you watch.

    python i_found_you.py            opens a window and there it is

    F or a double click: full screen       M: music on / off       Esc: close

It needs Python 3.10 or newer, 64 bit, and nothing else: the first time, it gets
what is missing by itself (a few minutes, once for all my scripts, in a folder
called .python-flowers in your home folder).

How it works: Python grows the shapes, writes the music and moves the camera and the light. The drawing
itself, millions of small strokes for every picture, would take Python hours, so that
part is written in C (the long text called PAINTER). It is turned into machine code
once, at the first start. Then every core of your computer draws: the first round takes
a moment, after that it just plays.

Free to run, to learn from and to change (CC BY-NC 4.0): say where it comes from,
and please do not sell it.
"""
import base64, ctypes, hashlib, importlib.util, io, os, shutil, subprocess, sys, threading, time, zlib
from pathlib import Path

HERE = Path(__file__).resolve()
ARGS = sys.argv[1:]
WINDOWS = os.name == "nt"
NEEDS = dict(numpy="numpy", scipy="scipy", cv2="opencv-python-headless", PIL="pillow", skimage="scikit-image",
             trimesh="trimesh", global_land_mask="global-land-mask", geonamescache="geonamescache")
HOME = Path.home() / ".python-flowers" / "you"                        # the painter, the shapes and the music, kept for next time
TITLE, WAIT = "i found you", "growing a brain, a heart and a galaxy"
SCENE, SECONDS, FPS = (1080, 1306), 19.5, 30
FRAMES = int(SECONDS * FPS)
FINE = 2
GROWN = HOME / "shapes"


def say(text):
    print(text, file=sys.stderr, flush=True)


# ---- getting ready ------------------------------------------------------------------
SHARED = Path.home() / ".python-flowers" / "{}.{}".format(*sys.version_info)      # one place for all my scripts. delete it any time


def own_compiler():
    """gcc or clang, if this computer has one that works"""
    if WINDOWS or sys.platform == "darwin" and subprocess.call(["xcode-select", "-p"], stdout=-3, stderr=-3):
        return None
    for name in ("gcc", "clang"):
        if shutil.which(name) and subprocess.call([name, "--version"], stdout=-3, stderr=-3) == 0:
            return name


def prepare():
    """get what is missing, once for all my scripts, in a folder of its own, and go on from there"""
    version = "{}.{}".format(*sys.version_info)
    if sys.version_info < (3, 10) or sys.maxsize < 2**32:
        sys.exit(f"this needs Python 3.10 or newer, 64 bit, and this one is {version}. you can get it from python.org")
    try:
        import tkinter
    except ImportError:
        sys.exit("this Python cannot open windows. on Ubuntu or Debian: sudo apt install python3-tk\n"
                 "on a Mac with Homebrew: brew install python-tk. or take Python from python.org")
    wanted = dict(NEEDS)
    if not own_compiler():
        wanted["ziglang"] = "ziglang"                                 # a small C compiler that pip can install
    if all(importlib.util.find_spec(name) for name in wanted):
        return
    exe = SHARED / ("Scripts/python.exe" if WINDOWS else "bin/python")
    if Path(sys.prefix).resolve() == SHARED.resolve():
        sys.exit(f"something is broken in {SHARED}\ndelete that folder and run me again")
    note = SHARED / "installed.txt"
    have = note.read_text().split() if note.exists() and exe.exists() else []
    get = [pip for pip in wanted.values() if pip not in have]
    if get:
        say(f"first time only: getting {', '.join(get)}\nthis takes a few minutes, next time it starts right away\n")
        if not exe.exists() or subprocess.call([str(exe), "-m", "pip", "--version"], stdout=-3, stderr=-3):
            if subprocess.call([sys.executable, "-m", "venv", "--clear", str(SHARED)]):
                sys.exit("could not make a private environment. on Ubuntu or Debian first run: sudo apt install python3-venv")
        for i, pip in enumerate(get):
            say(f"[{i + 1}/{len(get)}] {pip}")
            if subprocess.call([str(exe), "-m", "pip", "install", "--disable-pip-version-check", "--only-binary=:all:", pip]):
                sys.exit(f"\ncould not get {pip}. is the internet on? then run me again, it goes on from here.\n"
                         f"if it still fails, your Python ({version}) may be too new for {pip}: install Python 3.13 from\n"
                         f"python.org next to it and start me with:  py -3.13 {HERE.name}")
            with note.open("a") as f:
                f.write(pip + "\n")
        say("\neverything is here, starting\n")
    try:
        sys.exit(subprocess.call([str(exe), str(HERE), *ARGS]))
    except KeyboardInterrupt:
        sys.exit()


# ---- the window ----------------------------------------------------------------------
def crew():
    """how many can draw at once: one per core, as long as the memory is enough for all of them"""
    try:
        if WINDOWS:
            m = (ctypes.c_uint64 * 8)(64)                             # MEMORYSTATUSEX: its size and the load, then the total
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
            total = m[1] or 8 * 2**30
        else:
            total = os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES")
    except (OSError, ValueError, AttributeError):
        total = 8 * 2**30
    return max(1, min(os.cpu_count() or 4, 12, int((total / 2**30 - 2.5) / 0.75)))


class Reel:
    """the pictures of one round, drawn by every core of the computer at once"""

    def __init__(s, wide, high):
        s.size, s.pictures, s.ready, s.wrong, s.crew = (wide, high), {}, 0, False, []
        s.todo, s.lock, s.closed = iter(range(FRAMES)), threading.Lock(), False
        threading.Thread(target=s.draw, args=(crew() - 1,), daemon=True).start()

    def draw(s, others):
        env = dict(os.environ, OMP_NUM_THREADS="1", OPENBLAS_NUM_THREADS="1", MKL_NUM_THREADS="1")
        calm = dict(creationflags=subprocess.BELOW_NORMAL_PRIORITY_CLASS) if WINDOWS else {}
        p = subprocess.Popen([sys.executable, str(HERE), "--draw", *map(str, s.size)], env=env, stdin=-1, stdout=-1, **calm)
        s.crew.append(p)
        try:
            if p.stdout.read(1) != b"!":                              # it says ! when the shapes have grown
                raise OSError
            for _ in range(others):
                threading.Thread(target=s.draw, args=(0,), daemon=True).start()
            while not s.closed:
                with s.lock:
                    i = next(s.todo, None)
                if i is None:
                    return p.stdin.close()
                p.stdin.write(b"%d\n" % i)
                p.stdin.flush()
                size = int.from_bytes(p.stdout.read(4), "little")
                data = p.stdout.read(size)
                if not size or len(data) < size:
                    raise OSError
                s.pictures[i] = data
            p.kill()
        except OSError:
            s.wrong = not s.closed

    def close(s):
        s.closed = True
        for p in s.crew:
            p.kill()


class Music:
    """the song of the clip. it starts again with every round, so it never runs away from the picture"""

    def __init__(s):
        s.on, s.running, s.file = True, None, GROWN / "music.wav"

    def play(s):
        s.stop()
        if not s.on or not s.file.exists():
            return
        try:
            if WINDOWS:
                import winsound
                winsound.PlaySound(str(s.file), winsound.SND_FILENAME | winsound.SND_ASYNC | winsound.SND_NODEFAULT)
            else:
                for tool in ("afplay", "pw-play", "paplay", "aplay"):
                    if shutil.which(tool):
                        s.running = subprocess.Popen([tool, str(s.file)], stdin=-3, stdout=-3, stderr=-3)
                        break
        except Exception:                                             # no loudspeakers: then without music
            s.on = False

    def stop(s):
        try:
            if WINDOWS:
                import winsound
                winsound.PlaySound(None, 0)
            elif s.running:
                s.running.kill()
                s.running.wait()
        except Exception:
            pass
        s.running = None

    def switch(s, event=None):
        s.on = not s.on
        if not s.on:
            s.stop()


def window():
    """play the round again and again. a window of another size gets a new round, drawn while the old one plays"""
    import tkinter as tk
    from concurrent.futures import ThreadPoolExecutor
    import cv2, numpy as np
    from PIL import Image, ImageTk

    if WINDOWS:
        try:                                                          # sharp, also on screens set to 125% or 150%
            if ctypes.windll.gdi32.GetDeviceCaps(ctypes.windll.user32.GetDC(0), 117) <= 1440:
                ctypes.windll.shcore.SetProcessDpiAwareness(1)
        except Exception:
            pass
    root = tk.Tk()
    root.title(f"{TITLE}      F: full screen      M: music on / off      Esc: close")
    high = min(root.winfo_screenheight() - 120, SCENE[1])
    wide = round(high * SCENE[0] / SCENE[1])
    root.geometry(f"{wide}x{high}+{(root.winfo_screenwidth() - wide) // 2}+20")
    root.configure(bg="black")
    view = tk.Canvas(root, bg="black", highlightthickness=0)
    view.pack(fill="both", expand=True)
    image = view.create_image(0, 0, anchor="nw")
    words = view.create_text(wide // 2, high // 2, text=WAIT + ("" if GROWN.exists() else "\n\nthe first time this takes two minutes or so"),
                             justify="center", fill="#6d7fb8", font=("Courier", 14))
    bar = view.create_rectangle(0, 0, 0, 0, fill="#3c6cff", width=0)
    helpers, ahead = ThreadPoolExecutor(3), {}
    s = dict(now=None, next=None, at=0.0, last=time.perf_counter(), first=None, shown=None, space=(0, 0), moved=0.0, screen=None, round=0)
    music = Music()

    def unpack(reel, i, space):
        """one picture, as big as fits"""
        img = cv2.imdecode(np.frombuffer(reel.pictures[i], np.uint8), cv2.IMREAD_COLOR)
        k = min(space[0] / img.shape[1], space[1] / img.shape[0])
        if abs(k - 1) > 0.004:
            img = cv2.resize(img, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)
        return Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))

    def put(reel, i):
        key = (id(reel), i, s["space"])
        img = (ahead.pop(key, None) or helpers.submit(unpack, reel, i, s["space"])).result()
        if s["screen"] is None or (s["screen"].width(), s["screen"].height()) != img.size:
            s["screen"] = ImageTk.PhotoImage(img)
            view.itemconfig(image, image=s["screen"])
            view.coords(image, (s["space"][0] - img.width) // 2, (s["space"][1] - img.height) // 2)
        else:
            s["screen"].paste(img)
        soon = [(id(reel), (i + k) % FRAMES, s["space"]) for k in (1, 2, 3)]
        for old in [k for k in ahead if k not in soon]:
            del ahead[old]
        for k in soon:
            if k not in ahead and k[1] in reel.pictures:
                ahead[k] = helpers.submit(unpack, reel, k[1], k[2])

    def fitting(space):
        """how big to draw for this space"""
        k = min(1, SCENE[1] / space[1], 1920 / space[0])
        return max(round(space[0] * k), 200), max(round(space[1] * k), 200)

    def tick():
        now, space = time.perf_counter(), (view.winfo_width(), view.winfo_height())
        if space != s["space"] and min(space) > 50:
            s.update(space=space, moved=now, shown=None if s["shown"] is None else -1)
            view.coords(words, space[0] // 2, space[1] // 2)
        if s["now"] is None and s["space"][0]:
            s["now"] = Reel(*fitting(s["space"]))
        elif s["now"] and s["now"].ready == FRAMES and now - s["moved"] > 0.7:
            want = fitting(s["space"])
            if s["next"] and s["next"].size != want:
                s["next"].close()
                s["next"] = None
            if s["next"] is None and s["now"].size != want:
                s["next"] = Reel(*want)
        for reel in (s["now"], s["next"]):
            while reel and reel.ready in reel.pictures:
                reel.ready += 1
            if reel and reel.wrong:
                return root.destroy()
        if s["next"] and s["next"].ready == FRAMES:                   # the bigger round is finished: change over
            s.update(now=s["next"], next=None, shown=-1)
        reel, i = s["now"], s["shown"]
        n = reel.ready if reel else 0
        if n and i is None:
            view.delete(words)
            s["first"], i = now, -1
        if n == FRAMES:                                               # all drawn: play, forever
            s["at"] += (now - s["last"]) * FPS
            if int(s["at"]) // FRAMES != s["round"]:                  # a new round, the song from the top
                s["round"] = int(s["at"]) // FRAMES
                music.play()
        elif n:                                                       # the first round goes as fast as this computer draws
            s["at"] = min(s["at"] + (now - s["last"]) * min(FPS, n / (now - s["first"] + 1)), n - 1)
        if n and int(s["at"]) % FRAMES != i:
            i = int(s["at"]) % FRAMES
            put(reel, i)
        busy = s["next"] or reel
        done = len(busy.pictures) / FRAMES if busy else 1
        view.coords(bar, 0, space[1] - 3, space[0] * done if done < 1 else 0, space[1] if done < 1 else space[1] - 3)
        s.update(last=now, shown=i)
        root.after(3, tick)

    def full(event=None):
        root.attributes("-fullscreen", not root.attributes("-fullscreen"))

    def escape(event):
        full() if root.attributes("-fullscreen") else root.destroy()

    for key in ("f", "F", "<F11>", "<Double-Button-1>"):
        root.bind(key, full)
    root.bind("<Escape>", escape)
    root.bind("m", music.switch)
    root.bind("M", music.switch)
    root.lift()
    root.attributes("-topmost", True)
    root.after(800, lambda: root.attributes("-topmost", False))
    root.focus_force()
    root.after(30, tick)
    say("the window is open. F or a double click: full screen. M: music on or off. Esc closes it")
    try:
        root.mainloop()
    except KeyboardInterrupt:
        pass
    music.stop()
    reels = [r for r in (s["now"], s["next"]) if r]
    wrong = any(r.wrong for r in reels)
    for r in reels:
        r.close()
    helpers.shutdown(wait=False)
    if wrong:
        sys.exit("something went wrong while drawing, the message is above")


def painter():
    """turn the C text into machine code, once, and load it"""
    name = "painter-" + hashlib.sha1(PAINTER.encode()).hexdigest()[:10]
    lib = HOME / (name + (".dll" if WINDOWS else ".so"))
    if not lib.exists():
        HOME.mkdir(parents=True, exist_ok=True)
        src = HOME / (name + ".c")
        src.write_text(PAINTER, encoding="utf-8", newline="\n")
        tool = [own_compiler()] if own_compiler() else [sys.executable, "-m", "ziglang", "cc", "-fno-sanitize=undefined"]
        tmp = HOME / f"{name}-{os.getpid()}{lib.suffix}"
        say("preparing the painter (once)")
        order = [*tool, "-O3", "-ffast-math", "-w", "-shared", src.name, "-o", tmp.name, *([] if WINDOWS else ["-fPIC", "-lm"])]
        for tune in (["-march=native"], ["-mcpu=native"], []):       # as fast as this computer allows
            made = subprocess.run(order + tune, cwd=HOME, capture_output=True, text=True, errors="replace")
            if made.returncode == 0:
                break
        else:
            sys.exit("the painter did not compile:\n" + made.stderr[-2000:])
        os.replace(tmp, lib)
    return ctypes.CDLL(str(lib))


# ======================================================================================
#  the painter. it knows how to draw a point of light, and the glow around it
# ======================================================================================
PAINTER = r'''#ifdef _WIN32
#define API __declspec(dllexport)
#else
#define API
#endif
#include <math.h>
#include <stddef.h>
#include <stdint.h>
typedef float F;
static F G[1025];
static int ready = 0;
static void init() {
    if (!ready) {
        for (int i = 0; i <= 1024; i++)
            G[i] = expf(-2.3f * i / 1024.f * 2.25f);
        ready = 1;
    }
}
static F DISC = 5;
// from this radius on a point is a soft disc, out of focus. it depends on how big the picture is
API void size(F s) { DISC = 2.5f * s; }
#define C 11
// p: x y x0 y0 r zinv R G B occluder(px, 0 none) ghost(<0: never hidden)
API void prez(const F *p, int n, F *zb, int w, int h, F ds) {
    for (int i = 0; i < n; i++) {
        const F *q = p + i * C;
        F o = q[9];
        if (o <= 0)
            continue;
        F x = q[0] * ds, y = q[1] * ds, r = o * ds;
        int x0 = ceilf(x - r - .5f), x1 = floorf(x + r + .5f), y0 = ceilf(y - r - .5f), y1 = floorf(y + r + .5f);
        if (x0 < 0)
            x0 = 0;
        if (y0 < 0)
            y0 = 0;
        if (x1 >= w)
            x1 = w - 1;
        if (y1 >= h)
            y1 = h - 1;
        for (int Y = y0; Y <= y1; Y++)
            for (int X = x0; X <= x1; X++)
                if (zb[Y * w + X] < q[5])
                    zb[Y * w + X] = q[5];
    }
}
API void splat(const F *p, int n, F *out, int W, int H, const F *zb, int w, int h, F ds, F bias, F leak) {
    init();
    for (int i = 0; i < n; i++) {
        const F *q = p + i * C;
        F x = q[0], y = q[1], r = q[4];
        if (!(r > 0))
            continue;
        F f = 1;
        if (q[10] >= 0) {
            int X = x * ds, Y = y * ds;
            if (X >= 0 && Y >= 0 && X < w && Y < h && q[5] < zb[Y * w + X] * (1 - bias))
                f = leak;
        }
        F dx = q[2] - x, dy = q[3] - y, len = sqrtf(dx * dx + dy * dy);
        F R = r < .72f ? .72f : r;
        F e = r < R ? (r / R) * (r / R) : 1;
        e *= f;
        if (e < 1e-4f)
            continue;
        int ns = 1;
        if (len > 1.2f) {
            ns = ceilf(len / (.85f * R));
            if (ns > 44)
                ns = 44;
            e *= powf(ns, -.74f);
        }
        F cr = q[6] * e, cg = q[7] * e, cb = q[8] * e;
        if (cr + cg + cb < 6e-4f)
            continue;
        F K = 1.5f * R, iR = 1024.f / (K * K);
        int big = R > DISC;
        for (int s = 0; s < ns; s++) {
            F t = ns > 1 ? (s + .5f) / ns : 0, px = x + dx * t, py = y + dy * t;
            int x0 = ceilf(px - K), x1 = floorf(px + K), y0 = ceilf(py - K), y1 = floorf(py + K);
            if (x1 < 0 || y1 < 0 || x0 >= W || y0 >= H)
                continue;
            if (x0 < 0)
                x0 = 0;
            if (y0 < 0)
                y0 = 0;
            if (x1 >= W)
                x1 = W - 1;
            if (y1 >= H)
                y1 = H - 1;
            for (int Y = y0; Y <= y1; Y++) {
                F *o = out + ((size_t)Y * W + x0) * 3;
                F yy = (Y - py) * (Y - py);
                for (int X = x0; X <= x1; X++, o += 3) {
                    F d2 = yy + (X - px) * (X - px);
                    F a;
                    if (big) {
                        F d = sqrtf(d2);
                        a = (R - d) / (.22f * R) + .5f;
                        if (a <= 0)
                            continue;
                        if (a > 1)
                            a = 1;
                        a *= .75f + .35f * d / R;
                    } else {
                        int k = d2 * iR;
                        if (k > 1023)
                            continue;
                        a = G[k];
                    }
                    o[0] += cr * a;
                    o[1] += cg * a;
                    o[2] += cb * a;
                }
            }
        }
    }
}
API void finish(const F *in, const F *gl, const F *gr, int W, int H, int fade, F expo, uint8_t *out) {
    static F L[4097];
    for (int i = 0; i <= 4096; i++)
        L[i] = 255 * powf(i / 4096.f, 1 / 2.15f);
    for (int y = 0; y < H; y++) {
        F fd = 1;
        if (y > H - fade) {
            fd = (H - y) / (F)fade;
            fd = fd * fd * (3 - 2 * fd);
        }
        F v = (y / (F)H - .5f);
        for (int x = 0; x < W; x++) {
            size_t k = (size_t)y * W + x;
            F u = (x / (F)W - .5f);
            F vg = (1 - .55f * (u * u + v * v)) * fd * expo;
            for (int j = 0; j < 3; j++) {
                F c = (in[k * 3 + j] + gl[k * 3 + j]) * vg;
                c = c < 0 ? 0 : 1 - expf(-c);
                c = c * c * (.55f) + c * .45f + .0f;
                if (c > 1)
                    c = 1;
                F g = L[(int)(c * 4096)] + gr[k] + .5f;
                out[k * 3 + j] = g < 0 ? 0 : g > 255 ? 255 : (uint8_t)g;
            }
        }
    }
}
'''


if "-h" in ARGS or "--help" in ARGS:
    sys.exit(say(__doc__))
prepare()
if "--draw" not in ARGS:                                              # the window comes first. everything below is what it shows
    sys.exit(window())

import cv2
import numpy as np
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFilter, ImageFont

if not GROWN.exists():                                                 # only needed the first time
    import geonamescache, trimesh
    from global_land_mask import globe
    from scipy import sparse
    from scipy.interpolate import CubicSpline
    from scipy.io import wavfile
    from scipy.signal import butter, fftconvolve, sosfilt
    from skimage.measure import marching_cubes

WINDOW = tuple(int(a) for a in ARGS[ARGS.index("--draw") + 1 :][:2])     # how big the picture is
W, TOP = WINDOW[0] * FINE, WINDOW[1] * FINE                            # drawn bigger, then reduced: finer than the screen
S = min(W / 1080, TOP / 1306)
cv2.setNumThreads(1)


SHAPES = "heart blood ladder galaxy world hole iris lashes brain".split()

# ======================================================================================
#  the shapes: everything i am, as points of light
# ======================================================================================
rng = None
DICE = dict(
    heart=0, blood=4524000, hole=0
)  # how the dice lay for the clip. so every single point is where it was there
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
step = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))

# ---- my mind -------------------------------------------------


def folds(mesh, steps=4200, seed=1):
    # two chemicals chase each other and leave a maze behind,
    # the same way a cortex folds
    e = mesh.edges_unique
    n = len(mesh.vertices)
    i, j = np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]]
    A = sparse.csr_matrix((np.ones(len(i), np.float32), (i, j)), (n, n))
    A = sparse.diags(1 / np.asarray(A.sum(1)).ravel()).astype(np.float32) @ A
    r = np.random.default_rng(seed)
    u = np.ones(n, np.float32)
    v = r.normal(size=n).astype(np.float32)
    for _ in range(9):
        v = A @ v
    v = (v > np.percentile(v, 66)) * np.float32(0.45)
    for _ in range(steps):
        uvv = u * v * v
        u += 0.88 * (A @ u - u) - uvv + 0.0370 * (1 - u)
        v += 0.44 * (A @ v - v) + uvv - 0.0970 * v
    v = (v - np.percentile(v, 4)) / np.ptp(np.percentile(v, [4, 96]))
    return np.clip(v, 0, 1)


def ball(p, c, r):
    q = (p - np.array(c)) / np.array(r)
    k = np.linalg.norm(q, axis=1)
    return k * (k - 1) / (np.linalg.norm(q / np.array(r), axis=1) + 1e-9)


def melt(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def hemisphere(p):
    d = ball(p, (0.25, 0.14, -0.04), (0.52, 0.64, 0.95))
    d = melt(d, ball(p, (0.22, 0.00, 0.55), (0.42, 0.42, 0.46)), 0.16)
    d = melt(d, ball(p, (0.21, -0.05, -0.73), (0.41, 0.37, 0.38)), 0.16)
    t = ball(p, (0.46, -0.35, 0.13), (0.27, 0.24, 0.60))
    crease = 0.075 * np.exp(-(((d - t) / 0.055) ** 2))  # the long side fissure
    d = melt(d, t, 0.03) + crease
    return -melt(-d, p[:, 0] - 0.016, 0.05)


def cortex(side, seed):
    m = trimesh.creation.icosphere(subdivisions=7)
    f = folds(m, seed=seed)
    V, T, a = trimesh.remesh.subdivide(m.vertices, m.faces, vertex_attributes={"f": f})
    m, f = trimesh.Trimesh(unit(V), T, process=False), a["f"]
    c = np.array([0.33, -0.02, 0.02])
    r = np.full(len(m.vertices), 1.7)
    for _ in range(60):
        r -= np.clip(hemisphere(c + m.vertices * r[:, None]), -0.02, 0.2) * 0.8
    inner = step(0.02, 0.10, (c + m.vertices * r[:, None])[:, 0])
    r += 0.078 * (np.clip(f / 0.8, 0, 1) ** 0.6 - 0.70) * inner
    p = (c + m.vertices * r[:, None]) * [side, 1, 1]
    return p, m.faces, f


def scatter(p, faces, n, *extra):
    a, b, c = p[faces[:, 0]], p[faces[:, 1]], p[faces[:, 2]]
    N = np.cross(b - a, c - a)
    area = np.linalg.norm(N, axis=1)
    vn = np.zeros_like(p)
    for k in range(3):
        np.add.at(vn, faces[:, k], N)
    k = rng.choice(len(faces), n, p=area / area.sum())
    s, t = np.sqrt(rng.random(n)), rng.random(n)
    w = np.stack([1 - s, s * (1 - t), s * t], 1)
    mix = lambda v: np.einsum("ij,ij...->i...", w, v[faces[k]])
    return [mix(p), unit(mix(vn))] + [mix(e) for e in extra]


def grow_brain(n=900000):
    out = []
    for side, seed in ((1, 3), (-1, 8)):
        p, t, f = cortex(side, seed)
        q, nn, g = scatter(p, t, n * 43 // 100, f)
        out.append((q, nn if side > 0 else -nn, g, np.zeros(len(q))))
    m = trimesh.creation.icosphere(subdivisions=7)
    d = m.vertices
    a = np.arctan2(d[:, 1], -d[:, 2] + 0.25)  # little brain
    f = 0.5 + 0.5 * np.sin(34 * a + 2.2 * np.sin(5 * d[:, 0]))
    p = d * [0.52, 0.27, 0.36] * (1 + 0.055 * (f[:, None] - 0.5)) + [0, -0.50, -0.62]
    q, nn, g = scatter(p, m.faces, n * 10 // 100, f)
    out.append((q, nn, g, np.ones(len(q))))
    k = n * 4 // 100
    s, a = rng.random(k), rng.random(k) * 2 * np.pi  # the stem
    r = 0.118 - 0.055 * s + 0.02 * np.exp(-(((s - 0.22) / 0.13) ** 2))
    nn = np.stack([np.cos(a), 0 * a, np.sin(a)], 1)
    q = np.stack([0 * s, -0.70 - 0.95 * s, -0.22 - 0.20 * s + 0.10 * s * s], 1)
    out.append((q + nn * r[:, None], nn, 0.5 + 0.5 * np.sin(a * 14), 2 + 0 * s))
    return [np.concatenate(c).astype(np.float32) for c in zip(*out)]


# ---- my heart ------------------------------------------------


def tilt(p, c, a):
    q = p - np.array(c)
    ca, sa = np.cos(a), np.sin(a)
    return np.stack([q[:, 0] * ca + q[:, 1] * sa, q[:, 1] * ca - q[:, 0] * sa, q[:, 2]], 1)


def vessel(p, path, r0, r1):
    d = np.full(len(p), 9.0)
    path = np.array(path, float)
    for i in range(len(path) - 1):
        a, b = path[i], path[i + 1]
        t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        r = r0 + (r1 - r0) * (i + t) / (len(path) - 1)
        d = melt(d, np.linalg.norm(p - a - t[:, None] * (b - a), axis=1) - r, 0.02)
    return d


def bend(points, n=12):
    k = np.linspace(0, 1, len(points))
    return CubicSpline(k, np.array(points))(np.linspace(0, 1, n))


def chambers(p):
    left = ball(tilt(p, (0.13, -0.18, -0.04), 0.42), (0, 0, 0), (0.48, 0.64, 0.46))
    right = ball(tilt(p, (-0.10, -0.13, 0.13), 0.62), (0, 0, 0), (0.44, 0.58, 0.38))
    d = melt(left, right, 0.05) + 0.040 * np.exp(-(((left - right) / 0.06) ** 2))
    top = melt(
        ball(p, (-0.46, 0.27, 0.02), (0.26, 0.33, 0.29)), ball(p, (0.30, 0.33, -0.17), (0.30, 0.25, 0.27)), 0.08
    )
    top = melt(top, ball(p, (0.40, 0.27, 0.10), (0.15, 0.11, 0.13)), 0.05)
    d = melt(d, top, 0.04) + 0.030 * np.exp(-(((d - top) / 0.05) ** 2))
    aorta = bend(
        [
            (-0.02, 0.22, 0.06),
            (-0.13, 0.66, 0.10),
            (-0.08, 1.00, 0.03),
            (0.12, 1.13, -0.09),
            (0.32, 1.00, -0.22),
            (0.37, 0.62, -0.30),
        ]
    )
    lung = bend([(0.02, 0.20, 0.34), (0.06, 0.55, 0.27), (0.20, 0.76, 0.08), (0.50, 0.84, -0.12)])
    d = melt(d, vessel(p, aorta, 0.145, 0.110), 0.05)
    d = melt(d, vessel(p, lung, 0.135, 0.095), 0.04)
    d = melt(d, vessel(p, bend([(-0.47, 0.40, 0.0), (-0.45, 0.8, -0.03), (-0.43, 1.2, -0.05)]), 0.10, 0.09), 0.04)
    d = melt(d, vessel(p, bend([(-0.42, 0.05, -0.14), (-0.42, -0.3, -0.2), (-0.40, -0.62, -0.2)]), 0.09, 0.08), 0.04)
    for a, b in (
        ((-0.07, 1.08, 0.0), (-0.17, 1.52, 0.03)),
        ((0.07, 1.16, -0.06), (0.05, 1.56, -0.05)),
        ((0.20, 1.12, -0.14), (0.27, 1.52, -0.16)),
    ):
        d = melt(d, vessel(p, [a, b], 0.052, 0.042), 0.03)
    return d


def grow_heart(n=620000):
    ax = [np.linspace(-0.95, 0.85, 150), np.linspace(-1.1, 1.62, 226), np.linspace(-0.75, 0.75, 125)]
    g = np.stack(np.meshgrid(*ax, indexing="ij"), -1).reshape(-1, 3)
    v = chambers(g).reshape([len(a) for a in ax])
    p, t, _, _ = marching_cubes(v, 0, spacing=[a[1] - a[0] for a in ax])
    p = p + [a[0] for a in ax]
    m = trimesh.smoothing.filter_taubin(trimesh.Trimesh(p, t), iterations=12)
    q, nn = scatter(np.asarray(m.vertices), np.asarray(m.faces), n)
    fibre = np.sin(58 * (q[:, 1] * 0.8 + q[:, 0] * 0.5) + 9 * np.sin(3 * q[:, 0] + 2 * q[:, 1]))
    keep = [q.astype(np.float32), nn.astype(np.float32), fibre.astype(np.float32), np.zeros(n, np.float32)]
    vein = coronaries()
    return [np.concatenate([a, b.astype(np.float32)]) for a, b in zip(keep, vein)]


def coronaries():
    # little rivers that never leave the surface
    r = np.random.default_rng(4)

    def slope(p, h=0.004):
        return unit(np.stack([chambers(p + h * e) - chambers(p - h * e) for e in np.eye(3)], 1))

    walk = [
        ((0.12, 0.22, 0.40), (0.25, -1, 0.0), 0.021, 150),
        ((-0.30, 0.10, 0.40), (-0.5, -1, 0), 0.019, 120),
        ((0.36, 0.16, 0.22), (0.5, -1, -0.1), 0.016, 110),
    ]
    out = []
    while walk:
        p, d, rad, steps = walk.pop()
        p, d = np.array([p], float), unit(np.array([d], float))
        for k in range(steps):
            g = slope(p)
            p = p - g * chambers(p)[:, None] * 0.9
            d = unit(d - g * (d * g).sum() + r.normal(0, 0.10, (1, 3)) + [[0.004, -0.012, 0]])
            m, a = 46, r.random(46) * 2 * np.pi
            u = np.cross(d, g)
            nn = np.cos(a)[:, None] * g + np.sin(a)[:, None] * u
            w = rad * (1 - 0.72 * k / steps)
            out.append(
                (p + d * r.random((m, 1)) * 0.011 + nn * w + g * w * 0.5, nn, np.ones(m), np.ones(m) * k / steps + 1)
            )
            p = p + d * 0.010
            if rad > 0.008 and k > 8 and r.random() < 0.032:
                s = r.choice([-1, 1])
                walk.append((p[0], (d * 0.75 + u * s * 0.8)[0], rad * 0.62, int(steps * 0.55)))
    return [np.concatenate(c) for c in zip(*out)]


# ---- my blood ------------------------------------------------


def helix(path, radius=0.16, twist=9.5, n=420000):
    # a thread that remembers how to build me
    path = np.asarray(path, float)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    T = unit(np.gradient(path, axis=0))
    U = np.zeros_like(T)
    U[0] = unit(np.cross(T[0], [0.3, 0.8, 0.5]))
    for i in range(1, len(T)):
        U[i] = unit(U[i - 1] - T[i] * (U[i - 1] @ T[i]))
    V = np.cross(T, U)
    at = lambda s, A: np.stack([np.interp(s, L, A[:, k]) for k in range(3)], 1)

    def rail(s, side, r=radius):
        a = twist * s + side * 2.45
        return at(s, path) + r * (np.cos(a)[:, None] * at(s, U) + np.sin(a)[:, None] * at(s, V))

    out = []
    for side in (0, 1):  # two rails
        s = rng.random(n // 3) * L[-1]
        d = unit(rng.normal(size=(len(s), 3)))
        bead = 0.55 + 0.45 * np.abs(np.sin(s * 62))
        out.append((rail(s, side) + d * radius * 0.16 * bead[:, None], d, s / L[-1], 0 * s + side))
    step_ = 2 * np.pi / twist / 10.5  # ten and a half letters per turn
    k = np.floor(rng.random(n // 3) * L[-1] / step_)
    t = rng.random(len(k))
    a, b = rail(k * step_, 0), rail(k * step_, 1)
    d = unit(rng.normal(size=(len(k), 3)))
    gap = np.abs(t - 0.5) > 0.035
    q = a + (b - a) * t[:, None] + d * radius * 0.055
    out.append((q[gap], d[gap], (k * step_ / L[-1])[gap], (2 + t)[gap]))
    return [np.concatenate(c).astype(np.float32) for c in zip(*out)]


def spiral():
    s = np.linspace(0, 1, 900)  # a staircase seen from inside
    a = 2 * np.pi * 3.35 * s**0.92 + 1.1
    r = 0.58 + 1.55 * s**1.5
    return np.stack([r * np.cos(a), r * np.sin(a) * 1.04, -3.4 + 4.3 * s**1.25], 1)


def grow_blood():
    return helix(spiral(), 0.150, 11.5, 660000)


def grow_ladder():
    s = np.linspace(-1, 1, 600)
    return helix(
        np.stack([1.15 * s + 0.10 * np.sin(3 * s), 1.75 * s, -1.25 * s + 0.12 * np.cos(2.5 * s)], 1),
        0.30,
        5.2,
        620000,
    )


# ---- everyone ------------------------------------------------


def grow_world(n=900000):
    i = np.arange(n) + 0.5  # one dot for ten thousand people
    y, a = 1 - 2 * i / n, i * np.pi * (3 - 5**0.5)
    p = np.stack([np.sqrt(1 - y * y) * np.sin(a), y, np.sqrt(1 - y * y) * np.cos(a)], 1)
    lat, lon = np.degrees(np.arcsin(p[:, 1])), np.degrees(np.arctan2(p[:, 0], p[:, 2]))
    land = globe.is_land(np.clip(lat, -89.9, 89.9), np.clip(lon, -179.9, 179.9))
    c = [
        (x["latitude"], x["longitude"], x["population"]) for x in geonamescache.GeonamesCache().get_cities().values()
    ]
    c = np.array(c)
    la, lo = np.radians(c[:, 0]), np.radians(c[:, 1])
    city = np.stack([np.cos(la) * np.sin(lo), np.sin(la), np.cos(la) * np.cos(lo)], 1)
    return p.astype(np.float32), land, city.astype(np.float32), c[:, 2].astype(np.float32)


# ---- everything ----------------------------------------------


def grow_galaxy(n=1100000):
    r = 0.10 + 1.75 * rng.random(n) ** 1.15  # two arms, wound by time
    arm = rng.integers(0, 2, n) * np.pi + (rng.random(n) < 0.22) * np.pi / 2
    wide = rng.normal(size=n) * rng.random(n) ** 0.5
    a = arm - np.log(r / 0.10) / np.tan(np.radians(17)) * 1.0 + wide * (0.34 + 0.10 / r)
    lane = wide  # inner edge of an arm is dust
    y = rng.normal(size=n) * (0.012 + 0.030 * np.exp(-r * 2.5))
    k = n // 6  # the old stars in the middle
    b = np.abs(rng.normal(size=k)) ** 1.5 * 0.17
    d = unit(rng.normal(size=(k, 3))) * b[:, None] * [1.5, 0.62, 1]
    p = np.stack([r * np.cos(a), y, r * np.sin(a)], 1)
    return (
        np.concatenate([p, d]).astype(np.float32),
        np.r_[r, b].astype(np.float32),
        np.r_[lane, 0 * b].astype(np.float32),
        np.r_[0 * r, 1 + 0 * b].astype(np.float32),
    )


# ---- where even light can't leave -----------------------------


def light_paths(steps=900):
    # follow light backwards, from the eye to the edge of the hole
    b = np.r_[np.linspace(0.02, 2.55, 160), 2.598 + np.geomspace(1e-4, 40, 640)]
    f = np.linspace(0, 3 * np.pi, steps)
    h, u, w = f[1], 0 * b, 1 / b
    r = np.full((steps, len(b)), 1e4)
    acc = lambda u: -u + 1.5 * u * u
    for i in range(1, steps):
        k1, l1 = w, acc(u)
        k2, l2 = w + h / 2 * l1, acc(u + h / 2 * k1)
        k3, l3 = w + h / 2 * l2, acc(u + h / 2 * k2)
        k4, l4 = w + h * l3, acc(u + h * k3)
        u = np.clip(u + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4), -1, 1.5)
        w = np.clip(w + h / 6 * (l1 + 2 * l2 + 2 * l3 + l4), -9, 9)
        r[i] = np.where(u > 1e-4, 1 / np.maximum(u, 1e-4), 1e4)
    R = np.geomspace(1.5, 30, 260)  # how far off centre you see it
    return R, f, np.stack([np.interp(R, np.maximum.accumulate(q), b) for q in r]).astype(np.float32)


def grow_hole(arcs=15000, k=84):
    r = 3 + 8.6 * rng.random(arcs) ** 1.35
    r += 0.05 * np.sin(r * 23)
    a, L = rng.random(arcs) * 2 * np.pi, 0.10 + 1.1 * rng.random(arcs) ** 2.4
    t = rng.random((arcs, k))
    glow = rng.random(arcs) ** 2.6
    R = r[:, None] + rng.normal(size=(arcs, k)) * 0.012 * r[:, None] ** 0.8
    A = a[:, None] + t * L[:, None]
    Y = rng.normal(size=(arcs, k)) * 0.012 * r[:, None]
    return [x.astype(np.float32).ravel() for x in (R, A, Y, glow[:, None] * t**1.4 + 0 * R)]


# ---- your eyes -----------------------------------------------


def lid(x, up):
    k = np.clip(1 - np.abs((x + 0.06 * up) / 2.12) ** (2.15 if up > 0 else 2.5), 0, 1)
    return (0.90 * k**0.92 if up > 0 else -0.99 * k**0.80) + 0.045 * x


def grow_iris(n=900000):
    r = 0.345 + 0.665 * rng.random(n) ** 0.92
    f = rng.integers(0, 760, n)
    g = np.random.default_rng(2)
    a0, w1, w2, lum = g.random(760) * 2 * np.pi, g.random(760) * 6.3, g.random(760), g.random(760)
    a = a0[f] + 0.035 * np.sin(9 * r + w1[f]) + 0.02 * np.sin(23 * r + 2 * w1[f]) * (r > 0.55)
    a += rng.normal(size=n) * (0.0016 + 0.0035 * r)
    reach = 0.62 + 0.42 * w2[f]  # not every fibre gets to the edge
    b = (0.25 + lum[f] ** 2 * 1.6) * np.where(r < reach, 1, 0.25)
    p = np.stack([r * np.cos(a), r * np.sin(a)], 1)
    return p.astype(np.float32), r.astype(np.float32), a.astype(np.float32), b.astype(np.float32)


def hair(root, to, bow, n):
    t = rng.random((len(root), n)) ** 0.85
    p = root[:, None] + (to - root)[:, None] * t[..., None]
    p = p + bow[:, None] * (np.sin(np.pi * t) * 0.5)[..., None]
    return p.reshape(-1, 2), t.ravel()


def grow_lashes():
    out = []
    for up, m, size in ((1, 210, 0.62), (-1, 120, 0.30)):
        x = np.linspace(-1.93, 2.0, m) + rng.normal(size=m) * 0.012
        root = np.stack([x, lid(x, up)], 1)
        clump = 0.16 * np.sin(x * 21) + rng.normal(size=m) * 0.07
        d = np.stack([(x * 0.52 + clump), up * (1 - 0.10 * x * x)], 1)
        L = (
            size
            * (0.72 + 0.28 * (x + 2) / 4)
            * (0.72 + 0.4 * rng.random(m))
            * np.clip(1.25 - np.abs(x / 2.1) ** 5, 0.3, 1)
        )
        to = root + unit(d) * L[:, None]
        p, t = hair(root, to, np.stack([np.sign(x) * 0.10 * L, -up * 0.34 * L], 1), 900)
        out.append((p, t, np.full(len(p), up)))
    x = np.sort(rng.random(520)) * 3.9 - 1.95  # the brow
    y = (
        1.60
        + 0.20 * np.sin((x + 1.9) * 0.85)
        + rng.normal(size=520) * 0.085 * np.clip(1.4 - np.abs(x + 0.3) * 0.5, 0.3, 1)
    )
    root = np.stack([x, y], 1)
    d = unit(np.stack([1 + 0 * x, 0.55 - 0.42 * (x + 1.9) / 2 + 0.2 * rng.normal(size=520)], 1))
    p, t = hair(root, root + d * (0.30 + 0.12 * rng.random((520, 1))), d[:, ::-1] * [0.05, -0.05], 420)
    out.append((p, t, np.full(len(p), 2)))
    return [np.concatenate(c).astype(np.float32) for c in zip(*out)]


# ---- growing them, once ---------------------------------------
def grow():
    """calculate every shape once and keep it: this is most of the first minute"""
    global rng
    for old in HOME.glob("growing-*"):  # from a start that was stopped halfway
        shutil.rmtree(old, ignore_errors=True)
    part = HOME / f"growing-{os.getpid()}"
    part.mkdir(parents=True, exist_ok=True)
    for name in SHAPES:
        say(f"growing the {name} (once)")
        if name in DICE:  # the others go on with the same dice
            rng = np.random.Generator(np.random.PCG64(11).advance(DICE[name]))
        for i, a in enumerate(globals()["grow_" + name]()):
            np.save(part / f"{name}{i}.npy", a)
    for i, a in enumerate(light_paths()):
        np.save(part / f"paths{i}.npy", a)
    say("writing the music (once)")
    music(part / "music.wav")
    for wait in range(40):
        try:
            return os.replace(part, GROWN)
        except PermissionError:  # a virus scanner is still looking at it
            time.sleep(0.5)
    sys.exit("could not keep the shapes. close other copies of me and start again")


@lru_cache(None)
def load(name):
    return [
        np.asarray(np.load(GROWN / f"{name}{i}.npy", mmap_mode="r"))
        for i in range(9)
        if (GROWN / f"{name}{i}.npy").exists()
    ]


# ---- the music. 80 beats a minute, D major, one heart ---------


def music(file):
    R = 48000
    END = 19.5
    N = int(END * R)
    T = np.arange(N) / R
    g = np.random.default_rng(3)
    B = 0.75
    CUTS = [3.0, 5.25, 7.5, 9.0, 11.25, 13.5, 15.75]

    def bp(x, a, b, o=2):
        return sosfilt(butter(o, [a, b], "band", fs=R, output="sos"), x)

    def lp(x, a, o=2):
        return sosfilt(butter(o, a, "low", fs=R, output="sos"), x)

    def hp(x, a, o=2):
        return sosfilt(butter(o, a, "high", fs=R, output="sos"), x)

    sm = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))
    hz = lambda n: 440 * 2 ** ((n - 69) / 12)
    dry = np.zeros((N, 2))
    wet = np.zeros((N, 2))

    def add(x, t, gain=1.0, pan=0.0, rv=0.0):
        i = int(t * R)
        if i < 0:
            x = x[-i:]
            i = 0
        n = min(len(x), N - i)
        if n <= 0:
            return
        a = (pan + 1) * np.pi / 4
        s = np.stack([x[:n] * np.cos(a), x[:n] * np.sin(a)], 1) * gain * 1.414
        dry[i : i + n] += s
        wet[i : i + n] += s * rv

    def felt(n_, d=3.2, v=1.0):  # a soft piano, played close
        f = hz(n_)
        n = int(d * R)
        t = np.arange(n) / R
        o = np.zeros(n)
        for k in range(1, 9):
            fk = f * k * np.sqrt(1 + 0.00035 * k * k)
            if fk > 9000:
                break
            for det in (-0.0006, 0.0005):
                o += (
                    np.sin(2 * np.pi * fk * (1 + det) * t + k)
                    * np.exp(-t * (0.75 + 0.55 * k) * (f / 262) ** 0.35)
                    * (0.55 * v) ** (k - 1)
                    / k**0.35
                    * 0.5
                )
        ham = bp(g.normal(size=n), 250, 1600) * np.exp(-t / 0.012) * 0.10
        return (o + ham) * sm(0, 0.004, t) * (1 - sm(d - 0.3, d, t))

    def pad(notes, t0, t1, v, bright=900, air=0.3):  # strings made of slightly wrong saws
        d = t1 - t0 + 1.1
        n = int(d * R)
        t = np.arange(n) / R
        e = sm(0, 0.55, t) * (1 - sm(d - 1.1, d, t))
        for i, m in enumerate(notes):
            f = hz(m)
            for k in range(4):
                det = 1 + (k - 1.5) * 0.0026 + 0.0011 * np.sin(2 * np.pi * (0.21 + 0.07 * k) * t + i + k)
                s = (np.cumsum(f * det) / R + 0.31 * k + 0.17 * i) % 1 * 2 - 1
                add(lp(s, bright) * e, t0 - 0.25, v / len(notes) ** 0.6 * 0.115, (k - 1.5) * 0.55, 0.5)
            add(bp(g.normal(size=n), f * 3.96, f * 4.04, 1) * e, t0 - 0.25, air * 0.05, (-1) ** i * 0.6, 0.7)

    def sub(m, t0, d, v):
        n = int(d * R)
        t = np.arange(n) / R
        f = hz(m)
        add(
            np.tanh(
                1.5
                * (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t))
            )
            * sm(0, 0.05, t)
            * (1 - sm(d - 0.35, d, t)),
            t0,
            v,
        )

    def thump(f0, f1, d):
        n = int(d * R)
        t = np.arange(n) / R
        f = f1 + (f0 - f1) * np.exp(-t / 0.028)
        p = 2 * np.pi * np.cumsum(f) / R
        return (
            np.tanh(1.7 * np.sin(p) * np.exp(-t / (d * 0.26)) * sm(0, 0.003, t))
            + 0.45 * np.sin(3.02 * p) * np.exp(-t / 0.045)
            + bp(g.normal(size=n), 180, 900) * np.exp(-t / 0.014) * 0.7
        )

    def heart(t, v=1.0):
        add(thump(118, 50, 0.40), t, 0.62 * v, -0.05, 0.08)
        add(thump(148, 60, 0.30), t + 0.20, 0.42 * v, 0.08, 0.10)

    def whoosh(t1, d, v, hi=6500):  # the camera leaving
        n = int((d + 0.35) * R)
        t = np.arange(n) / R
        u = np.clip(t / d, 0, 1)
        e = u**2.6 * (1 - sm(d, d + 0.35, t))
        for p in (-0.7, 0.7):
            x = g.normal(size=n)
            y = bp(x, 180, 700) * (1 - u) + bp(x, 700, 2600) * u * (1.4 - u) + bp(x, 2600, hi) * u**3 * 0.8
            add(y * e, t1 - d, v, p, 0.35)
        f = 90 * 2 ** (u * 2.6)
        add(np.sin(2 * np.pi * np.cumsum(f) / R) * e, t1 - d, v * 0.45, 0, 0.3)

    def land(t0, v, m=38):  # and arriving
        n = int(1.8 * R)
        t = np.arange(n) / R
        f0 = hz(m - 12)
        f = f0 + 80 * np.exp(-t / 0.06)
        add(
            np.tanh(1.8 * np.sin(2 * np.pi * np.cumsum(f) / R)) * np.exp(-t / 0.42) * sm(0, 0.002, t),
            t0,
            0.55 * v,
            0,
            0.1,
        )
        x = g.normal(size=n)
        add(bp(x, 90, 1800) * np.exp(-t / 0.07), t0, 0.30 * v, 0, 0.7)
        add(hp(x, 5000) * np.exp(-t / 0.35), t0, 0.035 * v, 0.3, 0.8)

    def tick(t0, p, n_=98):
        n = int(0.09 * R)
        t = np.arange(n) / R
        add(
            np.sin(2 * np.pi * hz(n_) * t) * np.exp(-t / 0.012)
            + 0.4 * np.sin(2 * np.pi * hz(n_ + 7) * t) * np.exp(-t / 0.006),
            t0,
            0.050,
            p,
            0.5,
        )

    # harmony: one chord per place
    CH = {
        0: ([50, 57, 62, 66, 69], 38),
        3.0: ([47, 54, 59, 62, 66], 35),
        5.25: ([43, 55, 59, 62, 66], 31),
        7.5: ([45, 52, 57, 61, 64], 33),
        9.0: ([50, 57, 62, 66, 69, 74], 38),
        11.25: ([43, 50, 59, 62, 66, 69, 74], 31),
    }
    K = sorted(CH) + [13.5]
    for i, k in enumerate(K[:-1]):
        c, b = CH[k]
        v = (0.35, 0.55, 0.75, 0.85, 1.15, 1.5)[i]
        pad(c, k, K[i + 1], v, (700, 850, 1000, 1150, 1500, 2100)[i], (0.3, 0.3, 0.4, 0.5, 0.8, 1.1)[i])
        sub(b, k + (0.35 if k == 0 else 0), K[i + 1] - k, (0.03, 0.08, 0.10, 0.12, 0.17, 0.22)[i])
    # the melody everyone hums afterwards
    MEL = [
        (0.0, 78),
        (0.75, 74),
        (1.5, 81),
        (2.25, 78),
        (3.0, 78),
        (3.75, 74),
        (4.5, 76),
        (5.25, 79),
        (6.0, 78),
        (6.75, 74),
        (7.5, 76),
        (8.25, 73),
        (9.0, 81),
        (9.75, 78),
        (10.5, 86),
        (11.25, 85),
        (12.0, 83),
        (12.75, 81),
    ]
    for i, (t0, m) in enumerate(MEL):
        add(
            felt(m, 3.2, 0.9),
            t0 + 0.006 * g.normal() if i else 0.0,
            (0.42 if t0 < 3 else 0.42 + 0.14 * (t0 / 13)),
            0.12,
            0.55,
        )
        add(felt(m - 12, 2.8, 0.6), t0 + 0.012, 0.13, -0.15, 0.4)
    for k in K[:-1]:  # and what runs under it
        c = CH[k][0]
        nx = K[K.index(k) + 1]
        s = np.arange(k, nx - 0.01, B / 4)
        amp = 0.05 + 0.09 * min(k / 11.25, 1)
        for j, t0 in enumerate(s):
            m = c[1:][[0, 2, 1, 3, 2, 1, 3, 2][j % 8] % (len(c) - 1)] + 12
            add(
                felt(m, 1.3, 0.75),
                t0 + 0.004 * g.normal(),
                amp * (1.15 if j % 4 == 0 else 0.8),
                0.55 * np.sin(j * 1.3),
                0.55,
            )
    for t0, v in ((3.0, 1.0), (3.75, 1.0), (4.5, 1.05)):
        heart(t0, v)
    for k in (5.25, 6.0, 6.75, 7.5, 8.25, 9.0, 9.75, 10.5, 11.25, 12.0, 12.75):
        heart(k, 0.34)
    for t0, d, v in (
        (3.0, 0.60, 0.16),
        (5.25, 0.55, 0.15),
        (7.5, 0.60, 0.17),
        (9.0, 0.50, 0.18),
        (11.25, 0.60, 0.20),
        (13.5, 0.70, 0.26),
    ):
        whoosh(t0, d, v)
    for t0, v, m in ((3.0, 0.55, 35), (5.25, 0.6, 31), (7.5, 0.6, 33), (9.0, 0.8, 38), (11.25, 1.0, 31)):
        land(t0, v, m)
    TG = {
        0: (0.95, 5),
        3.0: (0.80, 4),
        5.25: (0.55, 2),
        7.5: (0.45, 3),
        9.0: (0.75, 2),
        11.25: (0.80, 1),
        13.5: (0.60, 1),
    }
    for a, (o, n) in TG.items():
        for i in range(n):
            tick(a + o + 0.09 * i, (-0.6, 0.6, 0.5, -0.5, 0.2)[i], (98, 93, 100, 95, 102)[i])
    first = dry.copy()
    fw = wet.copy()
    dry[:] = 0
    wet[:] = 0
    # inside the hole: everything is pulled down, and then there is nothing
    n = int(2.25 * R)
    t = np.arange(n) / R
    land(13.5, 1.15, 26)
    for p, f0 in ((-0.5, 73.42), (0.5, 73.9), (0, 36.71)):
        f = f0 * (1 - 0.42 * sm(0.2, 2.2, t))
        s = (np.cumsum(f) / R) % 1 * 2 - 1
        add(np.tanh(2 * lp(s, 260)) * sm(0, 0.1, t) * (1 - sm(1.75, 2.10, t)), 13.5, 0.17, p, 0.5)
    x = g.normal(size=n)
    add(bp(x, 70, 420) * sm(0, 0.2, t) * (1 - sm(1.7, 2.1, t)), 13.5, 0.22, 0, 0.4)
    f = 1760 * 2 ** (-2.4 * sm(0, 2.1, t))
    add(np.sin(2 * np.pi * np.cumsum(f) / R) * sm(0, 0.3, t) * (1 - sm(1.5, 2.1, t)), 13.5, 0.022, 0.3, 0.9)
    hole = dry.copy()
    hw = wet.copy()
    dry[:] = 0
    wet[:] = 0
    # the eye. one note. then the heart again
    for t0, m, v in (
        (15.75, 78, 0.40),
        (15.75, 62, 0.16),
        (16.5, 74, 0.34),
        (17.25, 81, 0.40),
        (18.0, 86, 0.46),
        (18.0, 78, 0.24),
        (18.0, 62, 0.22),
    ):
        add(felt(m, 3.6, 0.95), t0, v, 0.05, 0.75)
    pad([50, 57, 62, 66, 69, 73, 76], 17.0, 19.6, 1.35, 1700, 1.0)
    sub(38, 17.9, 1.6, 0.15)
    for t0, v in ((17.25, 0.8), (18.0, 1.0), (18.75, 1.05)):
        heart(t0, v)
    whoosh(19.5, 0.75, 0.10)
    last = dry.copy()
    lw = wet.copy()

    def hall(d, dark, seed):
        n = int(d * R)
        t = np.arange(n) / R
        q = np.random.default_rng(seed)
        h = (
            np.stack([hp(lp(q.normal(size=n), dark), 160) for _ in range(2)], 1)
            * np.exp(-t / (d * 0.20))[:, None]
            * sm(0, 0.018, t)[:, None]
        )
        return h / np.sqrt((h**2).sum(0))

    def room(x, d, dark, seed):
        h = hall(d, dark, seed)
        return np.stack([fftconvolve(x[:, c], h[:, c])[:N] for c in range(2)], 1)

    swallow = (1 - sm(13.5, 13.95, T))[:, None]  # the hole eats the music, echo and all
    out = (
        (first + room(fw, 3.2, 6500, 1) * 0.75) * swallow
        + hole
        + room(hw, 3.0, 2500, 4) * 0.7 * (1 - sm(15.35, 15.72, T))[:, None]
        + last
        + room(lw, 4.0, 7000, 2) * 0.95
    )
    out = hp(out.T, 28).T
    deep = lp(out.T, 150, 3).T
    rest = out - deep
    gh = (
        np.stack([bp(np.tanh(5 * deep[:, c] / np.abs(deep).max()), 190, 1000) for c in (0, 1)], 1)
        * np.abs(deep).max()
    )
    out = deep * 0.75 + rest * 1.35 + gh * 0.30
    out = out / np.percentile(np.abs(out), 99.93) * 1.0
    out = np.tanh(out * 0.95)
    k = int(0.004 * R)
    env = np.abs(out).max(1)
    w = np.maximum.reduceat(np.r_[env, np.zeros((-N) % k)], np.arange(0, N + (-N) % k, k))
    gn = np.minimum(1, 0.86 / np.maximum(w, 1e-6))
    gn = np.minimum(gn, np.r_[gn[1:], 1])
    out *= np.interp(np.arange(N), np.arange(len(gn)) * k, gn)[:, None]
    out = out / np.abs(out).max() * 0.89
    out[-int(0.03 * R) :] *= np.linspace(1, 0, int(0.03 * R))[:, None]
    wavfile.write(file, R, (out * 32767).astype(np.int16))


if not GROWN.exists():
    grow()


# ======================================================================================
#  the camera and the light
# ======================================================================================
lib = painter()
lib.size(ctypes.c_float(S))
c_ = lambda a: a.ctypes.data_as(ctypes.c_void_p)
fl = ctypes.c_float
ss = step
GW, GH = round(W / S / 4), round(
    TOP / S / 4
)  # the soft light is calculated small. a wide window shows more, it does not stretch
SIDE, OVER = (GW - 270) / 2, (GH - 326) / 2
GRID = np.mgrid[0:GH, 0:GW] - np.array([OVER, SIDE])[:, None, None]


def widen(a):
    l, t = int(SIDE), int(OVER)
    return cv2.copyMakeBorder(a, t, GH - 326 - t, l, GW - 270 - l, cv2.BORDER_REFLECT_101)


DEEP, MID, ICE, RED = [
    np.array(c, np.float32) for c in ((0.012, 0.075, 0.42), (0.05, 0.26, 1.0), (0.44, 0.80, 1.30), (1.5, 0.05, 0.07))
]
FLY = None  # how the camera is moving right now


class Cam:
    def __init__(s, eye, at, F=1500.0, roll=0, focus=None, blur=0, _raw=False):
        s.eye = np.array(eye, float)
        s.at = np.array(at, float)
        s.prev = None
        if FLY and not _raw:
            now, was = (FLY(s.eye.copy(), s.at.copy(), roll, q) for q in (0, 1))
            f0 = np.linalg.norm(s.eye - s.at)
            s.eye, s.at, roll = now
            f1 = (focus or f0) * np.linalg.norm(s.eye - s.at) / f0
            s.prev = Cam(was[0], was[1], F, was[2], f1, 0, True)
            focus = f1
        b = unit(s.eye - s.at)
        r = unit(np.cross([0, 1, 0], b))
        u = np.cross(b, r)
        c, d = np.cos(roll), np.sin(roll)
        s.R = np.stack([r * c + u * d, u * c - r * d, b])
        s.F = F * S
        s.focus = focus or np.linalg.norm(s.eye - s.at)
        s.blur = blur * S

    def __call__(s, p):
        q = (np.asarray(p) - s.eye) @ s.R.T
        z = np.maximum(-q[:, 2], 1e-3)
        return W * 0.5 + q[:, 0] * s.F / z, TOP * 0.5 - q[:, 1] * s.F / z, z


def stamp(cam, p, size, col, occ=0.0, ghost=0, prev=None, near=0.12):
    """points -> rows for the renderer. size in world units"""
    x, y, z = cam(p)
    n = len(x)
    a = np.zeros((n, 11), np.float32)
    r = np.broadcast_to(size, (n,)) * cam.F / z
    if cam.blur:
        c = np.abs(1 / z - 1 / cam.focus) * cam.focus * cam.blur
        R = np.sqrt(r * r + c * c)
        k = np.maximum(r, 0.6 * S) / np.maximum(R, 0.6 * S)
        col = np.broadcast_to(col, (n, 3)) * (k**1.7)[:, None]
        r = R
    a[:, 0], a[:, 1] = x, y
    if prev is None and cam.prev is not None:
        x1, y1, z1 = cam.prev(p)
        a[:, 2], a[:, 3] = x + (x1 - x) * 0.6, y + (y1 - y) * 0.6
        a[:, 4][z1 < near] = 0
    elif prev is None:
        a[:, 2], a[:, 3] = x, y
    else:
        x1, y1, z1 = prev
        a[:, 2], a[:, 3] = x1, y1
    a[:, 4] = r
    a[:, 5] = 1 / z
    a[:, 6:9] = col
    a[:, 9] = np.broadcast_to(occ, (n,)) * cam.F / z
    a[:, 10] = ghost
    a[:, 4][z < near] = 0
    return a


def cloud(seed, sc=3.0, sh=(0, 0)):
    g = np.random.default_rng(seed)
    o = np.zeros((326, 270), np.float32)
    a = 1.0
    for k in range(6):
        n = int(sc * 2**k) + 3
        m = cv2.resize(g.random((n, n)).astype(np.float32), (270, 326), interpolation=cv2.INTER_CUBIC)
        o += a * m
        a *= 0.55
    return (o - o.min()) / np.ptp(o)


def sky(seed=1, amt=1.0, centre=(0.5, 0.45), tint=MID):
    yy, xx = GRID
    c = widen(cloud(seed) ** 2.6 * cloud(seed + 50, 2.0) ** 1.2)
    d = np.exp(-(((xx / 270 - centre[0]) / 0.55) ** 2 + ((yy / 326 - centre[1]) / 0.5) ** 2))
    return (
        (c * (0.10 + 0.90 * d) * 0.55 * amt)[..., None] * tint * np.array([0.7, 0.75, 0.62], np.float32)
        + np.array([0.0012, 0.0022, 0.0075], np.float32)
        + (d * 0.018 * amt)[..., None] * tint
    )


def develop(rows, bg, leak=0.05, bias=0.012, expo=1.5, bloom=(0.20, 0.26, 0.34), seed=0, extra=None, hush=None):
    ds = 0.25
    w, h = int(W * ds), int(TOP * ds)
    zb = np.zeros((h, w), np.float32)
    for r in rows:
        lib.prez(c_(r), len(r), c_(zb), w, h, fl(ds))
    o = np.zeros((TOP, W, 3), np.float32)
    if extra is not None:
        o += extra
    for r in rows:
        lib.splat(c_(r), len(r), c_(o), W, TOP, c_(zb), w, h, fl(ds), fl(bias), fl(leak))
    q = cv2.resize(o, (GW, GH), interpolation=cv2.INTER_AREA)
    k = np.clip(q - 0.10, 0, 6)
    cov = cv2.GaussianBlur(
        cv2.resize((zb > 0).astype(np.float32), (GW, GH), interpolation=cv2.INTER_AREA), (0, 0), 5
    )[..., None]
    bg = bg * (1 - 0.8 * cov)
    gl = (
        cv2.GaussianBlur(k, (0, 0), 1.5) * bloom[0]
        + cv2.GaussianBlur(k, (0, 0), 6) * bloom[1]
        + cv2.GaussianBlur(k, (0, 0), 24) * bloom[2]
    )
    if hush is not None:
        gl = gl * cv2.GaussianBlur(np.broadcast_to(hush, (GH, GW, 1)).astype(np.float32), (0, 0), 1.2)[..., None]
    gl = gl + bg.astype(np.float32)
    gl = cv2.resize(gl.astype(np.float32), (W, TOP), interpolation=cv2.INTER_CUBIC)
    gr = np.random.default_rng(seed).normal(0, 0.9, (TOP, W)).astype(np.float32)
    u = np.empty((TOP, W, 3), np.uint8)
    lib.finish(c_(o), c_(gl), c_(gr), W, TOP, int(120 * S) if W < TOP else 1, fl(expo), c_(u))
    return u, (o, zb)


def ramp(h, b=1.0):
    h = np.clip(np.asarray(h, np.float32), 0, 1)[:, None]
    return np.where(h < 0.5, DEEP + (MID - DEEP) * h * 2, MID + (ICE - MID) * (h * 2 - 1)) * np.asarray(
        b, np.float32
    ).reshape(-1, 1)


down = lambda y: TOP * 0.5 + (y - 0.5) * 1306 * S  # a height in the clip -> a height in this window


# ---- a few letters of JetBrains Mono (free font, SIL Open Font License 1.1) ---------------
FONT = r"""
c-oCQ33waTneWZ$vV6+2tT;YpMUoHMk|j%HTefaXz9Y+aA`9EHY$rZQoWya6fh47Ln}!m?hLUtkT5#yH-+tLF<)a1?${D^7Qnt`8WjA2b1-
c}3St#8P=mL#L`@flyEr*t_$8YA%JO2B6BZLt`IdBsp6!f<Sa6g_vsCWmAhJ&Haeg2!e_QCse@Lm?|8}Od{^4zEJ{tmoXZSFH!lyeasLIsb&`)FUkr~m
5suS*ds$$<Bf@tyJAQmgdu5!#po?;lRa_wFXxU_anMvdJAcZ=X53X&504>+`#&w#6rOzbc$TXu}4Ww@<-
9;_k#LfPWO;H%;xFUwHgig|EPT2=+AZ*fk!1`>yxyL`b~=^NTy<3%gMqx50aa&^sI7xy}CamRAuf1nwy3?p=H56H~|v`2A#l_uRJKQ<9_K2KuhSyA)B#
0_*hDGW3B;tJ12}8njZS)u7iKBoe9RnVX-
!!TcMu_gq6xE=A?$P|GX&3m0(KyY4NSnOj^4(FnMqasfgvDny$AhQeyeSLI102Ae&f>u3#Di``bQ*J^Fa&hRfM_EdG-
n+8nvqrSrjT<z_y12;AKyiNP5<%vN{M+MHtwObs{p}JmQQ*&pJ(`Iu58Z<<1fGZuT1WfrV#VQH~0X_6|aI&#+GB`f&?d<f9Q_J=-
ANw2MxINV2#ad4X!YBq%GO4#v8iAovahD>7A7;<sX7)wut?(yd_9<8wN&JzLQ12lvLgI409^l*U97-
)9DwhD}e1g^nd=Wme*&Dan;$H7)ebnP{_<RnB=icAfkIF4E5AN`eSga!+r_bwTA9MQs&S?0oJ7xte#2Ws@@kBV{E-
hTc(GQ~052$7KB5qjG;}H7@teu9n9}8=3u+FAYX%$x0^obMr@QD*)${r4{yc~u_XfN=nhLvI-sz$XpiaS7i3*2lJZY<0yxLIW_Wg}SW5=y0rF1$^N>8%
U@L5XNse|JH9?<RcTik{lDp}kkfZU+Srxgd~>0+n7b8KMk>pbB0>*yxQ}tuZfuceq@RCbxT4B$g2m`<N$Y>Ge5rhtubCvX47`Nlg>G%t+BRQM6W}NE*@
5fBPpGX2O5`xFZ;J9H*9Tqh3$k#=edZwzoLjl29}NB@3xjph%TkIu*`uJ!AH6?+<2<?mN=p_ct5?NF%O}nLPG6Y-eA_-
w8H30z_(Uz;_OH1y%7}8?3zk>-
7e37aK1EwO|{0`D!&!GB&qOHsENd&lNNo$2)s%qn^=u3>MPlG1pAAhZ?rY%~2=gb}~k9W~q8dyJKtJjf3`<21|`Mt4uxH(Hyl9><q`tTi~fEsrkf3{J}
-)4p91jPOFJOCbbIm5tZ@;l8yu$x9^BLTAG`qH_G?Ksoa&{HwOaE<T<t*_7(ti7wjb-Ok0&;2~LVpl8&0|&|12dGGtLwdT0L@hS&xzrv1ZCS}ewx7E_J
kEqk1lScI`yMEk&S-pe;tWo1>F@~NVAeLbaD8}%6(dZT(}nNVE;n9YEhXh=z0L27Edonfprgd#o)Nh@A^X=+cJQX*ES?HzyVwaJ5NN-
^{g;W<3@hQg4ZZcx0z-
p?NSox%Ws75@cL!DlHOr+JVTFvLRzJ`{<|!^bnSC@MSS*zjenz&~eSFVM<l+5&838TMna8V@H&Gb%y`h^*yAwN|T*)2md=X;}pd&@y?PsoQvUU)wq{F>
t1(q0TFgrp<4S%|^1bhZ%SHA8YDe^1-g|2xDa`wZZ<ee)jNmc5@);w)9x4Yi-
0z!LGp9P(G19(VSY#xizGcdJdaPz{HytAj4h$aBgliO6BGD`T8a%_B49Ejf}@5Z+EGtspZ9kDrd)R?DWWNkKcXL?GHFlIynm-
;3AqC6$^g5YP9+!WUv>;%EhvAyM5dno2R3+r@;{jI2t_AohP1q5*&AX#MbC@e&6YDs*jME0Fd#uR32<R=?1HT3skGpTH_%jyltWn_{gK8(cIjyzQOHo0
6yfiBd24t9ZuE3#TEUu%GKV(k<T%LcuXKIGgz#4Jr^J+%^C;FBqj|udPrRMkl1j>+fwhAM$`6Hc$_U>ESA^DTqoTl_4Om}xXsh5)3x?upUx8qc#4U<nu
RE;<bBS{S%QiK3lGKR#l>*j>C>f}ci+W73dcO1;o{<0m>uV0WEVtrGb%wwuput-
*%%@OZK`Z+#51+@I=P(wNtJ=hRfK#4V`BrpkU}wdL$8jLjmxzZ)>i~3z<PF#%#X|lnzN@@UhLR{bphuzk<c`e5GGNNiv#&w%mY#dGlHxlgyo^AQrXkmH
x_l-8$8tV(zMDG+#X?%;VFkF;AS60i3Az|-
mB>}N)LX3kOcK)a~4EKVJvMm0|ADC7tUbO`7pjc%o@YoUf}*Bx3`4fJHT6C7yc=XWhN!UZ3h7ieAC%_6}uO<E%o_Y@MGbXFXD4Tp043?0G}E8n4nd~qB
Dz==bxHhyb;pl^nbEnvhRHM8LTf6at8RkhRaGE_<Yb9-fwQJIFFV3vY+S!Cj3!&<@s_0mkGVFCm-}=;ANE*mEo&0TkUu^=VsMa)mjRxl-
8>H#=hdB!qT?VqM{;7@7+*q_dD%y?{Tvu_{ZgXT{%01f2`G!=bCQJLRR~$s?n!t#^ooP;XL4T@POKs{JZ7>LjFy0GoyFZ2APq+JG@>;lg}puFTRIQzu$
xG8}hpEaeKKNmo*bzoQJ6qRJ!UED!B~I#V56jS%+l^Jh;!_H(t}*;OhsEzPZukX=J?KC2E<t@Xpw2*N}zt>CaOm67MJ102d!O{=AD^$Iyci^}_zX_*j?
=g0CfgBN_E#J4qB=(SM#AH!#{IX!<(ItF!`W#jc2|xVvlXWYpEvNF?tWykY0Crohw6c?6eVKc{3McVjaD=Ywsf768^{EL~RtXmMdfU!6EAu^Fpu^`_d6
-pwN;`pu*AsKi{Ux0))dI|h5>V=}GVSX^GcNn0t+$Z8LC^me#5mg@E8W$@b7*0nWR1IVc7q1GlAZsS6dl?z3A#LB0Fn@^pJUcTIXva1#Q!lzD!*{5CM)
yhEs7b=75*j&`jG<c%(P#NG6_CaTBtCKwAdsgcXJ?Dj~iS*-hL${>oip06{{WqMW^z1QBi$c+&!E=z-llhnP|I}S;+qE>G-
052*A%>PxR2to~r3GRJbQ-&c#vLL#MajfYfP7276{@v-e0Z(5vWyQDHRR+p6tRB;*!WY7{_AQ8%L`A;?38AT=uGMC^b;3mZjxq-McK0bxDcnGN#7`wZA
?GIe#%~5N-
s`JD^6b`oP!@|gm}fIFo7TK{l&y>(hQL(L$VNO|7YpnDG_^CVamxdDRBRaeyze5;w08UxrQ~WD6WU<^f>z>ZjItw!cq2cn4F+OkkMp9Jzf3RD{6+XNVr
oLHu^}O_W8%iy}7-;nY2QUrVyGOk{)*Rj?X>^>94!H1-o0|&OX=D{c(8_SyxofQ%e;=<dpMKU20>9i$q_1@u6EE3{x%lPTWck4p0HZx-
6h{BU#7T?SkuQom8^4mTFW(Z#UNan%wPCs&Sjo8?X0vF5&K>k6L2JmOz^e2FN++mYyfM_!|&v)?_3TYHI$t$Pl?nZ9?S18mLL4tu5sA)cF|u2L9Fy6E`
svawyhYTHBiHo&M+};po%pbEEaH5gWiJXXa1&(-Hu(VJlV<?(lu=<5)AsUiw3H@h<$&th?e-
J~j^sbyzt^3+LXekw>ak!YPrj$m|?FxN2}t9u>P8m&@feG-
XD`_%`+uT~yTR8XTXK5A{@={LY}$Us;at4S%xHWXHS4gWypV@&lecz@tJMf$MtCCDek-1&t>U61XNX-Beoo#KbQ}N^fOz#N0F)bocbQp~)RH0cNHS8`v
efsH9<gATZ+y4Fm!Mr128q>K7U43+#`a8tC&_%zhZfFRf5Vc03bVIYgo`Z-
G}pul6;H*7Um?$_&>ZcX*vkI5LST2D{@%v&(LGnJVL<w*A{$g0<D7p*G8q3*vuU-
)Ln`P;QDiJR>@j%3o=2Xf#*&^J;Z5@8EREWvdRTOophdA#5~;8(f2xro7fFyPHT1h|B}K<0NKP8n`sHjs{wpBC(%wl5z~1o2FWM*<}g>!(Bv9ldZvNhh
sVjqGR90BdY=fiM<K-_zm<!Vl(1(ex|Rf(L<9Pb%xqngU$$RA4-hk{pkDP!AK42dnk1K?TeUUe@-OI!GUa(PGS;Hfkdx^s;jNl5y-+5-
&a{)UP&4|l<W~`X8_YT0UAvrIKibXPv#qvV9o&M3QbjYSzcLnm4>5%YO2zdRacj3st^~AM<5!HAqPT?fq?^^0S<EpMh&Ms1`hxH_X{aG=`m_49P*?vp_
Y<GT6lY`&7QeQmqjbhb*e~7L{(FjEf#0UBC-sLIH$5kHCQs3S7%m=vUS=Frj5x^D<x8iQk^+s=~3!58B$7|E-
mXTlNJ<ah?I3Ubu6Z~)hR_8g$3Mjx|ot>Xmq(fmY&?&+Fa5I&&d;9A&CuE22vf@tWvJ2v|Q6N<ZBh9?b8j!H;v8e0=h+LYyG;#O^X*jaKRt{z-
bqWL^>1qP?@xo(;WncPCOoCe>6*<z1B}=&nJ%HD|8#lvtpsVVpLfaDL?Yn_{y>S+rKjerv_`xy`X*d#M0OUv+9BDfkT^@x)1ebldmtZ{{eo#+UBH44AC
2GB?N$EuV=&x$Bp5`?e{MXX7?THUfO&JHmheJ7+X5=D#89r;vRefXp{2Q7dZ;P^4Y0VKwaqCrzEJMld$4WVFg!(TNNiyo%(DxL}!F}4vyk-
{0lrs_)~({AH{B59^&>kCw@p3CEn*ahnZ&l&O~P?jC)WFVug)ZzRtE<Sg0_1_Swj@&&FN|y#W8D`b1|a8h-
%$r95mgv;p{f7RC?b`$C~V02*>m@IWl>BUJ-q(}DOv06Lo(7TT2>Sz5UQKCC?K+4^^BnG}_o_Jio93ABEfPG{4p#9);maWO>`=<Lh<R&4iNnz*#O7ig-
1Ol^kvU`Ecb<WK(Wsa=00t=F%9!LzEA>+8$bfkUmHoBO+F9l;`HliAbS>M=KEZIJ8R?a_%FhXdkDgQ2pbqGBodtqAUq-
X3twcCle5PjA}Xwa~TMWKadfjXf3fQ|#G^y`8wqQoqY&tT8Q^YJgG(BCQ=LHISM`%@f6>##1d%8Xt7Q($!i63A+r$JVM>o@GuOP7S;5^*VEeQ24iVqWx
h&zHaN0p-
?*zIR_@CGUTLXG9_c=4YtNQfwQVxD8LGN$#Z~!vx{U=*8$bHSOQ*NSLp2ruBCgOJtf&F0C%~Ep1z&)QFcDq#gDcb>crTqsYyz)~TN=Gy1C6?)ytqWGEh
#Q1s}b6ajzg|lf)gKkTl=GdbMmJ_ThT4(7<wLELLZ_(;f=Tp@4_eXzu~Kti1JW7sP9r2sQ;xm(S!8e^jZ1?QKo2vs9Izf^@z5MZWEmoEsN!1w|JlUr1+
Bf6Ny4%l#EM`NzO_xNNK5B>Xyz*4@;kvek`M9eX=96`(<Zkzm|QH)}3}B?as7+N_#o&t+Wr*zK{bDd4b$056Z{o=hCV4>~uXxF=ZDO7B(J?WjB8&qv_u
flHYpmAMPX1_xrxQ{6%A;nu^fB<<7J`M~I4`C^QSSVQ53pV$dSO`!uw@!kUOMPg)x^Mi?)ERsl^5%_GbYq_pOgy#v=Zf~y3YH)VcESiehv&!jxH0<Foh
knkk*1cY}2!!PthLjO%@4++mR0vyshp`90ad<EJ`Xh#K_k-
$$Xy)^>v1c>emkvV;heVwfQqLD3y@%45?EJ{R0@ZXZ}*kBvvSB_5piARtHyGf!THMa1#Zg&S9X3=w~3?1Nc(ATgrxrX~r0KbS3xSS@z_E8?(G4~XqH^}
cjFfW3dxD0ZU9+^-
hL>DjABJHRPDysoBh;D$d_c8b?KLb{MAd%o8lC>2OiJFib)&^j04+?|b^K0X<_C{{49x@vo6}Vj}@oeIm#8Zi%C7w*2PrRSF3fH5FpC*<P|GLT(oR0x&
1Nyo@H$?Fk6a?IUpw<QXz8Q5u)!vRsgs0Bo#J3+2-9=WWqwf-KMMQQ_ar~1$hHpJj34IE_qr4&XX@GN8=!=jMmkWI{+K79Ez64d_DZURRXW)B;zGw{&&
W7>(g?<i_<1@$y=knd?W;6#<oJ3P-
9wcZ1K1nM>{V=i(o*i(X2iebo{HD<?{JK$wx?$%mv@+1e96V=W%{aH;gZ9C53dZKRl@%P^dBC$5Bx8bW5}=S3`_LGwg<ZSQP8j_vmOnR^#9R5bRE1$~6
5#KExjEpb7Fr!#4%p@8?tckx&2@Xfp7-@@x4;|Wd77IqOTqj9$F~*UlDcSz7Kia^kWrYEQXKa1-a@Q)8_8l{@mVs0!LGBpnG9i!0-
M9|B^5&zuY$W8F7mrW0o)7W!thnP817|oVK{?n;jRZMV>lC6!@UN0!2&ip*l7vE{y<kh<Qox3OClu($T=URxcRId@%dS_;ks3;bi#g0@O|QA)c(n-c>-
d3KE4AJ4kU0Ys^ZpASOk%XL>`1M2vQKnD8Yx|J!dTv{U6H0Lof
"""
LETTERS = zlib.decompress(base64.b85decode("".join(FONT.split())))


@lru_cache(None)
def letters(size):
    return ImageFont.truetype(io.BytesIO(LETTERS), max(size * S, 4))


def tag(img, xy, at, a, b, you=False, alpha=1.0):
    # a thin line from the point to a small label at `at` (1080-wide px)
    im = Image.fromarray(img).convert("RGBA")
    f1, f2 = letters(29 if you else 22), letters(18)
    col = (255, 104, 112) if you else (232, 242, 255)
    x, y = xy
    tx, ty = (at[0] + SIDE * 4) * S, (at[1] + OVER * 4) * S
    t = ImageDraw.Draw(im)
    wd = max(t.textlength(a, font=f1), t.textlength(b, font=f2))
    h1 = (33 if you else 26) * S
    box = [tx - 12 * S, ty - h1 - 8 * S, tx + wd + 12 * S, ty + 30 * S]
    sh = Image.new("L", (im.size[0] // 4, im.size[1] // 4))
    ImageDraw.Draw(sh).rounded_rectangle([q / 4 for q in box], 4 * S, fill=int(205 * alpha))
    sh = sh.filter(ImageFilter.GaussianBlur(3 * S)).resize(im.size)
    im = Image.composite(Image.new("RGBA", im.size, (2, 5, 14, 255)), im, sh)
    ov = Image.new("RGBA", im.size)
    d = ImageDraw.Draw(ov)
    A = int(255 * alpha)
    near = tx - 8 * S if x < tx + wd / 2 else tx + wd + 8 * S
    far = tx + wd + 8 * S if near < tx else tx - 8 * S
    d.line([x, y, near, ty, far, ty], fill=col + (int(185 * alpha),), width=max(1, round(1.4 * S)), joint="curve")
    R = 5 * S
    if not you:
        d.ellipse([x - R, y - R, x + R, y + R], outline=col + (A,), width=max(1, round(1.4 * S)))
    d.text((tx, ty - h1 - 3 * S), a, col + (A,), font=f1)
    d.text((tx, ty + 5 * S), b, (166, 188, 226, int(235 * alpha)), font=f2)
    return np.asarray(Image.alpha_composite(im, ov).convert("RGB")).copy()


# ======================================================================================
#  the scenes
# ======================================================================================
@lru_cache(None)
def dice(n, k=3, seed=5):
    return np.random.default_rng(seed).random((k, n)).astype(np.float32)


def dots(cam, n, box, seed, size=0.0016, b=0.5, hue=0.6):  # dust that hangs in the light
    r = np.random.default_rng(seed).random((n, 5))
    p = (r[:, :3] - 0.5) * np.array(box)
    return stamp(
        cam, p, size * (0.5 + 1.2 * r[:, 3] ** 6), ramp(hue * (0.5 + r[:, 4]), b * (0.15 + r[:, 3] ** 8 * 2.2))
    )


def red(cam, p, k=1.0, size=0.012):  # you
    p = np.asarray(p, float).reshape(1, 3)
    blur, cam.blur = cam.blur, 0
    x, y, z = cam(p)
    cam.blur = blur
    return glow(np.array([x[0], y[0]]), size * cam.F / z[0] / S, k)


def glow(c, r, k=1.0):  # soft light, pixels
    g = np.random.default_rng(1)
    n = 5200
    u = g.random(n)
    d = r * 5.2 * u**1.7
    a = g.random(n) * 6.2832
    xy = np.asarray(c) + np.stack([np.cos(a), np.sin(a)], 1) * d[:, None] * S
    f = np.exp(-((u * 2.1) ** 2))
    A = np.zeros((n + 1, 11), np.float32)
    A[:n, :2] = xy
    A[:n, 4] = np.clip(d * 0.22, 0.9, 4.0) * S
    A[:n, 6:9] = np.array([0.62, 0.022, 0.034], np.float32) * (f * k * 0.42)[:, None]
    A[n, :2] = c
    A[n, 4] = r * 0.62 * S
    A[n, 6:9] = np.array([9, 2.6, 2.4]) * k
    A[:, 2:4] = A[:, :2]
    A[:, 5] = 1
    A[:, 10] = -1
    return A


def curve(cam, P, n, size, col, seed=0):  # threads: P (m,k,3)
    m, k, _ = P.shape
    r = np.random.default_rng(seed)
    i = r.integers(0, m, n)
    t = r.random(n) * (k - 1)
    j = np.minimum(t.astype(int), k - 2)
    f = (t - j)[:, None]
    p = P[i, j] * (1 - f) + P[i, j + 1] * f
    return stamp(cam, p, size, col(i, t / (k - 1), r.random(n)))


# ---------------------------------------------------------------- 1. mind


def body(
    cam,
    P,
    N,
    G,
    hue,
    k=1.0,
    size=0.0022,
    occ=0.016,
    key=(-0.8, 0.62, 0.45),
    R=None,
    expo=1.0,
    off=(0, 0, 0),
    scale=1.0,
):
    r1, r2, _ = dice(len(P))
    p = P * scale + np.array(off)
    v = unit(cam.eye - p)
    nv = (N * v).sum(1)
    d = np.clip(N @ (unit(np.array(key)) @ cam.R), 0, 1)
    d2 = np.clip(N @ (unit(np.array([0.9, -0.25, 0.1])) @ cam.R), 0, 1)
    rim = np.clip(1 - np.abs(nv), 0, 1) ** 2.6
    crest = ss(0.25, 0.85, G)
    edge = np.exp(-(((G - 0.40) / 0.11) ** 2))
    front = ss(-0.05, 0.30, nv)
    b = (
        (0.10 + 1.25 * d**1.2 * crest + 0.50 * d2 * crest + 0.95 * rim + 0.60 * edge * (0.30 + d + rim))
        * (0.30 + 0.70 * crest)
        * (0.2 + 0.8 * front)
    )
    b = b * (0.6 + 0.9 * r2**3) + r1**60 * 12 * (r2 > 0.3) * (0.15 + d + 0.5 * rim) * front
    return stamp(
        cam,
        p,
        size * scale * (1 + 1.5 * r1**30),
        ramp(np.clip(hue + 0.35 * d * crest + 0.25 * rim, 0, 1), b * 0.9 * k),
        occ=occ * scale,
    )


T_ = 0.0


def mind(t=0, a=1.15, dist=3.55, born=1.0):
    P, N, G, K = load("brain")
    cam = Cam([dist * np.sin(a), 0.75, dist * np.cos(a)], [0, -0.10, -0.03])
    hue = (
        0.10
        + 0.72 * ss(-0.45, 0.75, P[:, 2] + 0.45 * P[:, 1] + 0.25 * np.sin(3 * P[:, 1] + 2 * P[:, 2]))
        - 0.2 * (K == 1)
    )
    fade = np.where(P[:, 1] < -1.0, np.clip((1.62 + P[:, 1]) / 0.62, 0, 1), 1)
    if born < 1:
        q1, q2, q3 = dice(len(P))
        e = np.clip(born * 1.55 - 0.55 * q3, 0, 1)
        e = 1 - (1 - e) ** 3
        far = unit(np.stack([q1 - 0.5, q2 - 0.5, q3 - 0.5], 1))
        th = (1 - e) * 2.4
        c_1, s_1 = np.cos(th), np.sin(th)
        P = P + (far * 1.7 + N * 1.0) * ((1 - e) ** 1.7)[:, None]
        P = np.stack([P[:, 0] * c_1 + P[:, 2] * s_1, P[:, 1], -P[:, 0] * s_1 + P[:, 2] * c_1], 1).astype(np.float32)
        fade = fade * (0.35 + 0.65 * e)
    rows = [body(cam, P, N, G, hue, k=1.25 * fade, occ=0.016 * (born > 0.8))]
    # thoughts travelling between folds
    r = np.random.default_rng(3)
    f = np.flatnonzero((G > 0.7) & (K == 0) & ((N * unit(cam.eye - P)).sum(1) > 0.35))
    i = r.choice(f, (150, 2))
    A, B = P[i[:, 0]], P[i[:, 1]]
    ok = np.linalg.norm(A - B, axis=1) < 1.1
    A, B = A[ok], B[ok]
    s = np.linspace(0, 1, 24)[None, :, None]
    mid = unit((A + B) / 2) * (
        np.linalg.norm((A + B) / 2, axis=1, keepdims=True) + 0.22 * np.linalg.norm(A - B, axis=1, keepdims=True)
    )
    C = (1 - s) ** 2 * A[:, None] + 2 * s * (1 - s) * mid[:, None] + s**2 * B[:, None]
    rows.append(
        curve(
            cam,
            C,
            60000,
            0.0011,
            lambda i, t, q: ramp(
                0.8 + 0 * t, 0.30 * np.exp(-(((t - ((i * 0.618 + T_ * 0.55) % 1)) / 0.16) ** 2)) + 0.05
            )
            * born**3,
        )
    )

    P = load("brain")[0]
    f = np.flatnonzero(G > 0.8)
    you = f[np.argmin(((P[f] - np.array([0.62, 0.36, 0.30])) ** 2).sum(1))]
    Y = P[you] + N[you] * 0.02
    rows.append(red(cam, Y, 1.0 * born**2, 0.016))
    lit = np.linalg.norm(P - Y, axis=1)
    j = np.flatnonzero((lit < 0.34) & (G > 0.3))
    c = RED * (np.exp(-((lit[j] / 0.13) ** 2)) * 1.1 * G[j] * born**3)[:, None]
    rows.append(stamp(cam, P[j] + N[j] * 0.002, 0.0024, c))
    rows.append(dots(cam, 9000, (6, 5, 6), 1))
    return (
        cam,
        rows,
        dict(bg=sky(3, 0.8, (0.35, 0.35)), expo=1.75),
        [
            (Y, "you", "the first hello"),
            (P[f[(np.abs(P[f] - np.array([0.55, 0.05, 0.80]))).sum(1).argmin()]], "your laugh", "saved forever"),
            (P[f[(np.abs(P[f] - np.array([0.60, 0.42, -0.55]))).sum(1).argmin()]], "our song", "played 812 times"),
            (P[f[(np.abs(P[f] - np.array([0.70, -0.40, 0.35]))).sum(1).argmin()]], "how you say my name", "3:12 am"),
            (
                P[f[(np.abs(P[f] - np.array([0.55, -0.18, -0.70]))).sum(1).argmin()]],
                "that night in the rain",
                "august",
            ),
        ],
    )


# ---------------------------------------------------------------- 2. heart


def heart(t=0, beat=0.0, a=0.10):
    P, N, Fb, K = load("heart")
    P = P + N * (0.030 * beat * (P[:, 1] < 0.55))[:, None]
    cam = Cam([4.3 * np.sin(a), 0.42, 4.3 * np.cos(a)], [0, 0.50, 0], F=1500, blur=9.0)
    r1, r2, _ = dice(len(P))
    v = unit(cam.eye - P)
    nv = (N * v).sum(1)
    d = np.clip(N @ (unit(np.array([-0.75, 0.70, 0.55])) @ cam.R), 0, 1)
    d2 = np.clip(N @ (unit(np.array([0.95, 0.05, 0.0])) @ cam.R), 0, 1)
    rim = np.clip(1 - np.abs(nv), 0, 1) ** 2.3
    front = ss(-0.05, 0.3, nv)
    vein = K > 0.5
    fib = 0.72 + 0.28 * Fb
    up = ss(0.35, 1.0, P[:, 1])
    b = (0.08 + 1.0 * d**1.5 * fib + 0.9 * rim) * (0.2 + 0.8 * front) * (0.6 + 0.9 * r2**3) + r1**60 * 9 * (
        r2 > 0.3
    ) * (0.2 + d) * front
    warm = (
        np.array([1.35, 0.055, 0.06], np.float32) * (b * (1.0 + 0.2 * fib))[:, None]
        + np.array([1.2, 0.42, 0.36], np.float32) * (d**4 * 0.55 * front + 0.25 * rim * d)[:, None]
    )
    cool = ramp(0.45 + 0.4 * d, b * 0.85 + 0.5 * d2 * front)
    mixk = np.clip(up * 0.75 + d2 * 0.55 * (1 - d), 0, 1)[:, None]
    c = warm * (1 - mixk) + cool * mixk
    c = np.where(
        vein[:, None],
        np.array([1.9, 0.55, 0.42], np.float32) * ((0.25 + 1.4 * d + 0.6 * rim) * front * 0.75)[:, None],
        c,
    )
    rows = [stamp(cam, P, 0.0024 * (1 + 1.4 * r1**30), c * (1.15 + 0.55 * beat), occ=0.017)]
    Pb, Nb, Gb, Kb = load("brain")
    s = slice(None, None, 3)
    y, z = 0.55, 0.0
    ca, sa = np.cos(-0.55), np.sin(-0.55)
    Q = Pb[s] @ np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]]) * 0.80
    M = Nb[s] @ np.array([[ca, 0, -sa], [0, 1, 0], [sa, 0, ca]])
    off = np.array([0, 2.62, -0.35])
    hue = 0.15 + 0.6 * ss(-0.5, 0.7, Q[:, 2] + 0.4 * Q[:, 1])
    keep = Kb[s] < 1.5
    rows.append(body(cam, Q[keep] + off, M[keep], Gb[s][keep], hue[keep], k=0.85, size=0.0030, occ=0.022))
    r = np.random.default_rng(6)
    m = 64
    A = np.stack([r.normal(0, 0.05, m), 2.28 + 0 * r.random(m), -0.42 + r.normal(0, 0.05, m)], 1)
    ends = np.array([[-0.17, 1.52, 0.03], [0.05, 1.56, -0.05], [0.27, 1.52, -0.16], [-0.43, 1.2, -0.05]])
    B = ends[r.integers(0, 4, m)] + r.normal(0, 0.03, (m, 3))
    u = np.linspace(0, 1, 40)[None, :, None]
    w = r.normal(0, 0.22, (m, 1, 3)) * [1, 0.3, 1]
    C = (
        A[:, None] * (1 - u)
        + B[:, None] * u
        + w * np.sin(np.pi * u)
        + 0.05 * np.sin(u * 9 + r.random((m, 1, 1)) * 6) * np.sin(np.pi * u)
    )

    def tone(i, t, q):
        p = np.exp(-(((t - (i * 0.618 + 0.2 + T_ * 1.1) % 1) / 0.07) ** 2))
        return (
            ramp(0.75 - 0.2 * t, 0.22 + 1.5 * p) * (1 - ss(0.45, 1.0, t))[:, None]
            + np.array([1.3, 0.10, 0.10], np.float32) * ((0.25 + 1.5 * p) * ss(0.35, 0.95, t))[:, None]
        )

    rows.append(curve(cam, C, 150000, 0.0018, tone))
    Y = np.array([0.05, -0.12, 0.44])
    rows.append(red(cam, Y, 1.2, 0.02))
    rows.append(dots(cam, 8000, (6, 6, 6), 2))
    yy, xx = GRID
    glow = np.exp(-(((xx / 270 - 0.5) / 0.30) ** 2 + ((yy / 326 - 0.66) / 0.25) ** 2))[..., None] * np.array(
        [0.13, 0.006, 0.010]
    )
    return (
        cam,
        rows,
        dict(bg=sky(7, 0.75, (0.5, 0.2)) + glow, expo=1.5),
        [
            (Y, "you", "since day one"),
            (np.array([-0.17, 1.45, 0.05]), "72 bpm", "before you"),
            (np.array([0.42, -0.35, 0.30]), "118 bpm", "when you text"),
            (np.array([-0.45, 0.25, 0.28]), "do not open", "since 2019"),
        ],
    )


# ---------------------------------------------------------------- 3. blood


def strand(cam, D, k=1.0, size=0.0021, hue=(0.25, 0.85)):
    P, N, U, K = D
    r1, r2, r3 = dice(len(P))
    v = unit(cam.eye - P)
    nv = (N * v).sum(1)
    d = np.clip(N @ (unit(np.array([-0.6, 0.7, 0.4])) @ cam.R), 0, 1)
    rim = np.clip(1 - np.abs(nv), 0, 1) ** 2
    rail = K < 1.9
    h = np.where(K < 0.5, hue[1], np.where(rail, hue[0], 0.45 + 0.4 * np.abs((K - 2.5) * 2)))
    b = (
        np.where(rail, 0.12 + 1.15 * d + 0.55 * rim, (0.10 + 0.6 * d) * (0.5 + 1.2 * np.abs((K - 2.5) * 2) ** 2))
        * (0.55 + 0.9 * r2**3)
        + r1**70 * 14
    )
    return stamp(cam, P, size * (1 + 1.8 * r1**36), ramp(h + 0.2 * d, b * k), occ=0.010)


def blood(t=0):
    D = load("blood")
    P = D[0]
    cam = Cam([0.05, 0.02, 1.75], [0, 0, -3], F=1080, roll=0.55 + 0.1 * t, focus=2.7, blur=13)
    fog = np.exp(-np.clip(1.0 - P[:, 2], 0, 9) * 0.40)
    rows = [strand(cam, D, k=1.25 * fog, size=0.0023)]
    r = np.random.default_rng(8)
    path = spiral()
    n = 900
    i = r.integers(0, 900, n)
    A = path[i]
    th = r.normal(0, 0.5, n)
    R = np.linalg.norm(A[:, :2], axis=1, keepdims=True)
    o = unit(A * [1, 1, 0])
    q = np.stack([-o[:, 1], o[:, 0], 0 * o[:, 0]], 1)
    B = (
        A
        + o * (0.25 + 1.6 * r.random((n, 1)) ** 2) * R
        + q * th[:, None] * 0.5
        + np.stack([0 * th, 0 * th, 0.7 * r.random(n)], 1)
    )
    u = np.linspace(0, 1, 14)[None, :, None]
    C = A[:, None] + (B - A)[:, None] * u
    rows.append(
        curve(
            cam, C, 200000, 0.0010, lambda i, t, q: ramp(0.45 + 0.4 * (i % 3 == 0), 0.34 * (1 - t) ** 1.3 * (0.3 + q))
        )
    )
    n = 700
    i = r.integers(0, 820, n)
    A = path[i]
    B = path[np.minimum(i + r.integers(70, 240, n), 899)]
    C = A[:, None] + (B - A)[:, None] * u
    rows.append(curve(cam, C, 150000, 0.0009, lambda i, t, q: ramp(0.35 + 0.4 * (i % 4 == 0), 0.16 * (0.3 + q))))
    rows.append(dots(cam, 24000, (5, 5, 7), 3, 0.0018, 0.9))
    U = D[2]
    AL = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    Y = path[583]
    k = np.exp(-(((U - AL[583] / AL[-1]) / 0.013) ** 2))
    j = np.flatnonzero(k > 0.02)
    rows[0][:, 6:9] *= (1 - 0.92 * k)[:, None]
    rows.append(stamp(cam, P[j], 0.0027, RED * (k[j] * 1.1)[:, None]))
    rows.append(red(cam, Y, 1.0, 0.02))
    f = np.exp(-(((GRID[1] / 270 - 0.5) / 0.16) ** 2 + ((GRID[0] / 326 - 0.5) / 0.13) ** 2))[..., None] * np.array(
        [0.10, 0.20, 0.42]
    )
    return (
        cam,
        rows,
        dict(bg=sky(12, 0.9) + f, expo=1.75, leak=0.25),
        [(Y, "you", "in every cell"), (path[455], "your eyes", "copied 3 billion times")],
    )


def ladder(t=0):
    D = load("ladder")
    P = D[0]
    cam = Cam([0.0, -0.05, 3.15], [0, 0, 0], F=1500, focus=2.95, blur=17, roll=0)
    rows = [strand(cam, D, k=0.62 * np.exp(-np.clip(P[:, 1], 0, 9) * 0.45), size=0.0024)]
    r = np.random.default_rng(8)
    n = 520
    s = r.random(n) * 2 - 1
    A = np.stack([1.15 * s + 0.10 * np.sin(3 * s), 1.75 * s, -1.25 * s + 0.12 * np.cos(2.5 * s)], 1)
    B = A + unit(r.normal(size=(n, 3)) * [1, 0.5, 1]) * (0.35 + 0.9 * r.random((n, 1)))
    u = np.linspace(0, 1, 14)[None, :, None]
    C = A[:, None] + (B - A)[:, None] * u
    rows.append(
        curve(
            cam, C, 90000, 0.0010, lambda i, t, q: ramp(0.45 + 0.4 * (i % 3 == 0), 0.30 * (1 - t) ** 1.2 * (0.3 + q))
        )
    )
    U, K = D[2], D[3]
    k = np.exp(-(((U - 0.52) / 0.020) ** 2))
    j = np.flatnonzero(k > 0.03)
    rows[0][:, 6:9] *= (1 - 0.92 * k)[:, None]
    rows.append(stamp(cam, P[j], 0.0028, RED * (k[j] * 1.0 * (0.5 + 0.5 * (K[j] > 1.9)))[:, None]))
    s = 0.04
    Y = np.array([1.15 * s + 0.10 * np.sin(3 * s), 1.75 * s, -1.25 * s + 0.12 * np.cos(2.5 * s)])
    rows.append(red(cam, Y, 1.0, 0.022))
    rows.append(dots(cam, 14000, (5, 5, 5), 3, 0.0018, 0.8))
    return (
        cam,
        rows,
        dict(bg=sky(21, 1.0), expo=1.7, leak=0.12),
        [
            (Y, "you", "written in"),
            (np.array([-0.55, -0.62, 0.5]), "my father", "brown eyes"),
            (np.array([0.62, 1.02, -0.6]), "my mother", "the smile"),
        ],
    )


# ---------------------------------------------------------------- 4. everyone


def world(t=0, lon=-8.0, lat=30.0):
    P, land, city, pop = load("world")
    a, b = np.radians(-lon), np.radians(lat)
    Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]])
    M = Rx @ Ry
    cam = Cam([0, 0, 3.75], [0, 0, 0], F=1500)
    q = P @ M.T
    r1, r2, _ = dice(len(P))
    v = unit(cam.eye - q)
    nv = (q * v).sum(1)
    vis = nv > -0.02
    rim = np.clip(1 - np.abs(nv), 0, 1) ** 3
    d = np.clip(q @ unit(np.array([-0.6, 0.6, 0.6])), 0, 1)
    L = land.astype(bool)
    b = (
        np.where(L, (0.16 + 0.75 * d) * (0.4 + 1.1 * r2**2) + r1**80 * 8, 0.028 + 0.05 * d + 0.9 * rim**1.4 * r2)
        * ss(-0.02, 0.16, nv + 0.02)
        + rim * 0.35 * r2
    )
    back = np.where(L, 0.10 * r2, 0.012) * (nv < 0)
    rows = [
        stamp(
            cam,
            q,
            np.where(L, 0.0022, 0.0016),
            ramp(np.where(L, 0.45 + 0.4 * d, 0.30 + 0.5 * rim), np.where(vis, b, back)),
        )
    ]
    c = city @ M.T
    vc = (c * unit(cam.eye - c)).sum(1)
    s = np.clip(pop / 8e6, 0, 1.6) ** 0.5
    r = np.random.default_rng(3)
    i = np.repeat(np.arange(len(c)), np.clip((s * 260).astype(int), 2, 420))
    p = c[i] + r.normal(size=(len(i), 3)) * (0.0035 + 0.014 * s[i])[:, None]
    p = unit(p) * 1.002
    rows.append(
        stamp(cam, p, 0.0015, ramp(0.95 + 0 * s[i], (0.10 + 0.55 * r.random(len(i)) ** 3) * ss(0.0, 0.2, vc[i])))
    )
    big = np.flatnonzero(pop > 1.6e6)
    me = np.argmin(
        (
            (
                city
                - np.array(
                    [
                        np.cos(np.radians(48.86)) * np.sin(np.radians(2.35)),
                        np.sin(np.radians(48.86)),
                        np.cos(np.radians(48.86)) * np.cos(np.radians(2.35)),
                    ]
                )
            )
            ** 2
        ).sum(1)
    )
    n = 340
    A = c[r.choice(big, n)]
    B = c[r.choice(big, n)]
    A[:110] = c[me]
    dd = np.linalg.norm(A - B, axis=1)
    ok = (dd < 1.7) & (dd > 0.08)
    A, B = A[ok], B[ok]
    isme = np.arange(n)[ok] < 110
    u = np.linspace(0, 1, 40)[None, :, None]
    C = unit(A[:, None] * (1 - u) + B[:, None] * u) * (
        1 + 0.30 * np.linalg.norm(A - B, axis=1)[:, None, None] * u * (1 - u) * 2.0
    )
    rows.append(
        curve(
            cam,
            C,
            300000,
            0.0010,
            lambda i, t, q: np.where(
                isme[i][:, None], np.array([1.2, 0.10, 0.13], np.float32) * ((1 - t) ** 1.5 * 1.1 + 0.06)[:, None], 0
            )
            + ramp(
                0.7 + 0 * t,
                (0.12 + 0.9 * np.exp(-(((t - ((i * 0.618 + T_ * 0.5) % 1)) / 0.08) ** 2)))
                * np.where(isme[i], 0.55, 0.8)
                * (0.4 + q)
                * 0.6,
            ),
        )
    )
    Y = c[me] * 1.004
    rows.append(red(cam, Y, 1.5, 0.020))
    rows.append(dots(cam, 12000, (9, 9, 9), 5, 0.0020, 0.7))
    yy, xx = GRID
    ox, oy, oz = cam(np.zeros((1, 3)))
    D_ = np.linalg.norm(cam.eye)
    R_ = np.hypot((xx + SIDE) * 4 - ox[0] / S, (yy + OVER) * 4 - oy[0] / S) / (
        cam.F / S / np.sqrt(max(D_ * D_ - 1, 0.02))
    )
    halo = (
        np.exp(-np.clip(R_ - 1, 0, 9) / 0.10) * (R_ > 0.97) * 0.10
        + np.exp(-np.clip(R_ - 1, 0, 9) / 0.35) * (R_ > 0.97) * 0.03
    )
    return (
        cam,
        rows,
        dict(bg=sky(31, 0.55) + halo[..., None] * np.array([0.18, 0.50, 1.2]), expo=1.7, leak=1.0),
        [
            (Y, "you", "1 of 8 billion"),
            (
                c[
                    np.argmin(
                        np.abs(
                            city - city[big[np.argmax(pop[big] * (c[big][:, 2] > 0.3) * (c[big][:, 0] < -0.3))]]
                        ).sum(1)
                    )
                ],
                "8 billion others",
                "not you",
            ),
        ],
    )


# ---------------------------------------------------------------- 5. everything


def galaxy(t=0):
    P, r, lane, core = load("galaxy")
    a = 0.35 * t
    w = a / (r + 0.25)
    c_1, s_ = np.cos(w), np.sin(w)
    p = np.stack([P[:, 0] * c_1 - P[:, 2] * s_, P[:, 1], P[:, 0] * s_ + P[:, 2] * c_1], 1)
    cam = Cam([0.35, 1.55, 2.75], [0.0, -0.02, 0.0], F=1330, roll=-0.30, focus=3.1, blur=6)
    r1, r2, r3 = dice(len(P))
    arm = np.exp(-((lane / 0.55) ** 2))
    dust = 1 - 0.75 * np.exp(-(((lane + 0.42) / 0.16) ** 2)) * ss(0.18, 0.4, r)
    b = np.where(
        core > 0.5,
        0.07 + 0.20 * np.exp(-r * 5.0),
        (0.05 + 0.62 * arm) * dust * np.exp(-r * 0.75) * (0.35 + 1.3 * r2**2),
    )
    b = b + r1**90 * 14 * np.where(core > 0.5, 0.25, arm * 0.9 + 0.12)
    h = np.where(core > 0.5, 1.0, np.clip(1.02 - 0.62 * r + 0.18 * (r3 - 0.5) - 0.10 * lane, 0.08, 1))
    b = b * np.clip(np.linalg.norm(cam.eye) / 2.6, 0.03, 1) ** 1.5
    rows = [stamp(cam, p, 0.0019 * (1 + 2.4 * r1**46), ramp(h, b * 0.75))]
    yw = a / 1.25
    Y = np.array([0.8 * np.cos(yw) - 0.6 * np.sin(yw), 0, 0.8 * np.sin(yw) + 0.6 * np.cos(yw)])
    rows.append(red(cam, Y, 1.5, 0.018))
    rows.append(dots(cam, 26000, (12, 12, 12), 6, 0.0030, 0.8))
    yy, xx = GRID
    f = np.exp(-(((xx / 270 - 0.5) / 0.20) ** 2 + ((yy / 326 - 0.5) / 0.09) ** 2))[..., None] * np.array(
        [0.16, 0.30, 0.55]
    )
    f = f * np.clip(np.linalg.norm(cam.eye) / 2.6, 0.1, 1)
    return cam, rows, dict(bg=sky(41, 0.8) + f * 0.6, expo=1.75, leak=1.0), [(Y, "you", "star 200,000,000,001")]


# ---------------------------------------------------------------- 6. where even light can't leave


def gravity(cam_scale, centre, incl, roll, r, a, y):
    R, f, B = load("paths")
    o = np.array([0, np.sin(incl), np.cos(incl)])
    e = np.stack([r * np.cos(a), y, r * np.sin(a)], 1)
    L = np.linalg.norm(e, axis=1)
    cosp = np.clip(e @ o / L, -1, 1)
    psi = np.arccos(cosp)
    perp = e - (e @ o)[:, None] * o
    ex = np.array([1.0, 0, 0])
    ey = np.cross(o, ex)
    s = np.stack([perp @ ex, perp @ ey], 1)
    s /= np.linalg.norm(s, axis=1, keepdims=True) + 1e-9
    lr = (np.log(np.clip(L, 1.5, 29.9)) - np.log(R[0])) / (np.log(R[-1]) - np.log(R[0])) * (len(R) - 1)
    out = []
    c, d = np.cos(roll), np.sin(roll)
    for ang, sg in ((psi, 1), (2 * np.pi - psi, -1), (2 * np.pi + psi, 1)):
        k = ang / f[1]
        i = np.clip(k.astype(int), 0, len(f) - 2)
        j = np.clip(lr.astype(int), 0, len(R) - 2)
        u, v = k - i, lr - j
        b = (B[i, j] * (1 - u) + B[i + 1, j] * u) * (1 - v) + (B[i, j + 1] * (1 - u) + B[i + 1, j + 1] * u) * v
        q = s * (sg * b)[:, None]
        q = np.stack([q[:, 0] * c - q[:, 1] * d, q[:, 0] * d + q[:, 1] * c], 1)
        out.append(np.stack([centre[0] * W + q[:, 0] * cam_scale * S, down(centre[1]) - q[:, 1] * cam_scale * S], 1))
    return out, o


def flat(xy, r, col, dx=None):
    a = np.zeros((len(xy), 11), np.float32)
    a[:, 0:2] = xy
    a[:, 2:4] = xy if dx is None else xy + dx
    a[:, 4] = r * S
    a[:, 5] = 1
    a[:, 6:9] = col
    a[:, 10] = -1
    return a


def hole(t=0, scale=74.0, incl=np.radians(10.5), roll=0.20, centre=(0.5, 0.47)):
    r, a, y, g = load("hole")
    w = 1.9 * np.sqrt(0.5 / r**3) * 6
    A = a + w * t
    img, o = gravity(scale, centre, incl, roll, r, A, y)
    A2 = A - w * 0.035
    prev, _ = gravity(scale, centre, incl, roll, r, A2, y)
    r1, r2, _ = dice(len(r))
    v = np.sqrt(0.5 / (r - 1))
    side = np.cos(A) * np.cos(incl)
    red_ = np.sqrt(np.clip(1 - 1.5 / r, 0, 1))
    D = red_ / (1 + v * side * 0.85)
    heat = np.exp(-(r - 3) / 3.1)
    b = (0.10 + 1.0 * g) * heat * D**2.6 * (0.5 + 0.9 * r2) + r1**90 * 9 * heat * D
    h = np.clip(0.30 + 0.75 * heat * D + 0.2 * g, 0, 1)
    rows = []
    for k, (q, p) in enumerate(zip(img, prev)):
        rows.append(flat(q, 0.85 * (1 + 1.3 * r1**40), ramp(h, b * (1.05, 0.55, 0.16)[k]), dx=p - q))
    Yr = np.array([9.3])
    n = 260
    tail = np.linspace(0, 1, n) ** 1.2
    ta = 1.02 - tail * 0.62
    q, _ = gravity(scale, centre, incl, roll, Yr[0] + 0 * ta, ta, 0 * ta + 0.12)
    rows.append(
        flat(q[0], 2.1 * (1 - 0.7 * tail), np.array([1.8, 0.12, 0.14], np.float32) * ((1 - tail) ** 2)[:, None])
    )
    y0 = q[0][:1]
    rows.append(glow(y0[0], 8.5, 1.1))
    sky_ = [
        np.random.default_rng(4 if k == m == 0 else 500 + 9 * k + 70 * m).random((5200, 4)) + [k, m, 0, 0]
        for k in range(-3, 4)
        for m in range(-3, 4)
        if abs(k) * 1080 < 540 + W / S / 2 and abs(m) * 1306 < 653 + TOP / S / 2
    ]
    u = np.concatenate(sky_)
    sx = (u[:, 0] - centre[0]) * 1080 / scale
    sy = (u[:, 1] - centre[1]) * 1306 / scale
    br = np.hypot(sx, sy)
    k = br > 3.0
    e = br + 1.3 / np.maximum(br - 1.6, 0.3)
    rows.append(
        flat(
            np.stack([centre[0] * W + sx / br * e * scale * S, down(centre[1]) + sy / br * e * scale * S], 1)[k],
            (0.45 + 0.9 * u[:, 2] ** 9)[k],
            ramp(0.5 + 0.5 * u[:, 3], 0.05 + 1.1 * u[:, 2] ** 9)[k],
        )
    )
    yy, xx = GRID
    X, Y_ = (xx / 270 - centre[0]) * 1080 / scale, (yy / 326 - centre[1]) * 1306 / scale
    rr = np.hypot(X, Y_)
    c, d = np.cos(roll), np.sin(roll)
    u1, v1 = X * c - Y_ * d, X * d + Y_ * c
    f = (np.exp(-((u1 / 6.5) ** 2) - (v1 / 1.9) ** 2) * 0.16 + np.exp(-(((rr - 3.2) / 1.5) ** 2)) * 0.05) * (rr > 2.5)
    return (
        None,
        rows,
        dict(
            bg=(sky(51, 0.6) + f[..., None] * np.array([0.30, 0.55, 1.1])) * (rr > 2.45)[..., None],
            expo=1.45,
            leak=1.0,
            hush=(
                np.clip((rr - 2.35) / 0.35, 0.10, 1)[..., None]
                if False
                else (np.where(rr < 2.55, 0.12, 1.0))[..., None]
            ),
        ),
        [(y0[0], "you", "even here")],
    )


# ---------------------------------------------------------------- 7. your eyes


def eye(t=0, scale=318.0, centre=(0.5, 0.475), open_=1.0, pupil=1.0, beat=1.0):
    global edge
    p, r, a, b = load("iris")
    pr = 0.345 * pupil
    p = p * ((pr + (r - 0.345) * (1 - pr) / 0.655) / r)[:, None]
    rest = lid
    edge = lambda x, u: (lambda m: m + (rest(x, u) - m) * open_)(rest(x, 1) * 0.22 + rest(x, -1) * 0.78)
    px = lambda q: np.stack([centre[0] * W + q[:, 0] * scale * S, down(centre[1]) - q[:, 1] * scale * S], 1)
    inside = lambda q: (q[:, 1] < edge(q[:, 0], 1)) & (q[:, 1] > edge(q[:, 0], -1))
    r1, r2, r3 = dice(len(p))
    lit = 0.55 + 0.55 * np.clip(-(p[:, 0] * -0.5 + p[:, 1] * 0.85), 0, 1)
    coll = np.exp(-(((r - 0.545 - 0.022 * np.sin(a * 19) - 0.015 * np.sin(a * 47)) / 0.028) ** 2))
    crypt = 1 - 0.75 * ss(0.55, 0.9, np.sin(a * 23 + 3 * np.sin(a * 5)) * np.sin(r * 26 + 4 * np.sin(a * 7)))
    limb = 1 - ss(0.90, 1.0, r) * 0.88
    inner = ss(0.345, 0.385, r)
    top = 1 - 0.72 * ss(0.30, -0.04, edge(p[:, 0], 1) - p[:, 1])
    bb = (b * crypt * 0.75 + coll * 0.9) * limb * inner * lit * top * (0.5 + r2) + r1**90 * 7 * limb
    h = np.clip(1.12 - 1.02 * (r - 0.345) / 0.66 + 0.25 * coll + 0.15 * (b - 1), 0.04, 1)
    k = inside(p)
    rows = [flat(px(p[k]), 0.80 * (1 + 1.1 * r1[k] ** 40), ramp(h[k], bb[k] * 0.46))]
    g = np.random.default_rng(12)
    n = 260000
    q = np.stack([g.uniform(-2.15, 2.15, n), g.uniform(-1.05, 1.0, n)], 1)
    R_ = np.hypot(q[:, 0], q[:, 1])
    k = inside(q) & (R_ > 1.0)
    q, R_ = q[k], R_[k]
    up = edge(q[:, 0], 1) - q[:, 1]
    lo = q[:, 1] - edge(q[:, 0], -1)
    shade = ss(0, 0.42, up) * ss(0, 0.15, lo) * np.exp(-(((np.abs(q[:, 0]) - 1.0) / 0.75) ** 2))
    vein = np.exp(-((np.sin(q[:, 1] * 9 + 3 * np.sin(q[:, 0] * 4) + q[:, 0] * 2) / 0.10) ** 2)) * 0.5
    rows.append(
        flat(
            px(q),
            0.8,
            ramp(0.55 + 0.35 * shade, (0.07 + 0.32 * shade + 0.12 * vein * shade) * (0.3 + g.random(len(q)))),
        )
    )

    def H(x, y):
        u, l = y - edge(x, 1), edge(x, -1) - y
        ball = 0.95 * np.sqrt(np.clip(1 - (x / 2.5) ** 2 - (y / 1.75) ** 2, 0, 1))
        crease = -0.17 * np.exp(-(((u - 0.40 - 0.05 * np.cos(x * 1.2)) / 0.055) ** 2)) * (np.abs(x) < 2.4)
        bag = -0.10 * np.exp(-(((l - 0.46 - 0.10 * x * x * 0.3) / 0.10) ** 2))
        brow = 0.50 * np.exp(-(((y - 1.72 - 0.1 * x) / 0.42) ** 2))
        nose = 0.55 * ss(-1.1, -2.3, x)
        wr = 0.010 * np.sin(38 * (l + 0.12 * x * x)) * np.exp(-(((l - 0.22) / 0.22) ** 2)) + 0.006 * np.sin(
            46 * (u - 0.03 * x)
        ) * np.exp(-(((u - 0.20) / 0.13) ** 2))
        return ball + crease + bag + brow + nose + wr

    def skin(q, g):
        U, Lo = edge(q[:, 0], 1), edge(q[:, 0], -1)
        out = (q[:, 1] > U) | (q[:, 1] < Lo)
        q = q[out]
        U, Lo = U[out], Lo[out]
        du = q[:, 1] - U
        dl = Lo - q[:, 1]
        e = 0.006
        hx = (H(q[:, 0] + e, q[:, 1]) - H(q[:, 0] - e, q[:, 1])) / (2 * e)
        hy = (H(q[:, 0], q[:, 1] + e) - H(q[:, 0], q[:, 1] - e)) / (2 * e)
        nn = unit(np.stack([-hx, -hy, np.ones(len(q))], 1))
        d = np.clip(nn @ unit(np.array([-0.55, 0.62, 0.55])), 0, 1)
        d2 = np.clip(nn @ unit(np.array([0.85, -0.25, 0.25])), 0, 1)
        rim = np.exp(-((np.where(du > 0, du, dl) / 0.030) ** 2))
        far = np.exp(-((np.hypot(q[:, 0] * 0.75, q[:, 1]) / 1.75) ** 4))
        w = g.random(len(q))
        rows.append(
            flat(
                px(q),
                0.78,
                ramp(
                    0.22 + 0.6 * d,
                    (0.02 + 0.42 * d**2.2 + 0.16 * d2**2 + 0.75 * rim * (0.3 + d)) * far * (0.25 + 1.2 * w**2)
                    + (w**90) * 3 * far,
                ),
            )
        )

    n = 1000000
    skin(np.stack([g.uniform(-1.8, 1.8, n), g.uniform(-2.2, 2.1, n)], 1), g)
    wide = W / 2 / scale / S
    if wide > 1.8:  # a wide window sees more of the face
        g_ = np.random.default_rng(41)
        n = 700000
        q = np.stack([g_.uniform(1.8, 3.2, n) * g_.choice([-1, 1], n), g_.uniform(-2.2, 2.1, n)], 1)
        skin(q[np.abs(q[:, 0]) < wide + 0.05], g_)
    q, tt, up = load("lashes")
    q = q.copy()
    w = dice(len(q), 3, 7)[0]
    for u_, sel in ((1, up == 1), (-1, (up != 1) & (up != 2))):
        q[sel, 1] = edge(q[sel, 0], u_) + (q[sel, 1] - rest(q[sel, 0], u_)) * (
            (-0.85 + 1.85 * open_) if u_ > 0 else 1
        )
    brow = up == 2
    k = np.where(brow, 0.42 * np.exp(-((q[:, 0] / 1.7) ** 4)), np.where(up > 0, 1.25, 0.62)) * (1 - tt) ** 0.55
    dark = np.where((up > 0) & ~brow, 1, 1)
    rows.append(
        flat(
            px(q),
            np.where(brow, 1.0, 1.25) * (1 - 0.55 * tt),
            ramp(np.where(brow, 0.35, 0.62) + 0.25 * (1 - tt), k * (0.25 + 0.9 * w) * 0.62),
        )
    )
    # the light in them
    m = 26000
    s, u = g.random(m), g.random(m)
    th = np.radians(118 + 44 * s)
    rr = 0.70 + 0.20 * u
    q = np.stack([rr * np.cos(th), rr * np.sin(th)], 1)
    rows.append(
        flat(
            px(q),
            1.0,
            np.array([1.0, 1.35, 1.8], np.float32)
            * (open_ > 0.55)
            * (0.34 * ss(0, 0.15, s) * ss(1, 0.85, s) * ss(0, 0.2, u) * ss(1, 0.7, u))[:, None],
        )
    )
    Y = np.array([[0, 0.0]])
    c = px(Y)
    n = 5200
    g = np.random.default_rng(77)
    th = g.random(n) * 2 * np.pi
    x = 16 * np.sin(th) ** 3
    y = 13 * np.cos(th) - 5 * np.cos(2 * th) - 2 * np.cos(3 * th) - np.cos(4 * th)
    f = g.random(n) ** 0.30
    q = np.stack([x * f, (y + 2) * f], 1) / 16 * 0.115 * pupil * beat
    zz = float(np.clip(scale / 360, 1, 3.2))
    k = inside(q)
    rows.append(
        flat(
            px(q),
            0.85 * zz,
            np.array([1.5, 0.075, 0.09], np.float32)
            * (0.25 + 0.9 * f**6 * (0.4 + g.random(n)))[:, None]
            * (1 + 0.5 * (zz - 1)),
        )[k]
    )
    yy, xx = GRID
    X, Y_ = (xx / 270 - centre[0]) * 1080 / scale, -(yy / 326 - centre[1]) * 1306 / scale
    rr = np.hypot(X, Y_)
    f = np.exp(-(((rr - 0.68) / 0.24) ** 2)) * 0.05 * ((Y_ < edge(X, 1)) & (Y_ > edge(X, -1)))
    return (
        None,
        rows,
        dict(
            bg=np.array([0.0010, 0.002, 0.006], np.float32)
            + cv2.GaussianBlur(f.astype(np.float32), (0, 0), 3)[..., None] * np.array([0.2, 0.6, 1.3]),
            expo=1.6,
            leak=1.0,
            hush=np.where((rr < pr + 0.015) & (Y_ < edge(X, 1)) & (Y_ > edge(X, -1)), 0.15, 1.0)[..., None],
        ),
        [],
    )


ALL = dict(mind=mind, heart=heart, blood=blood, ladder=ladder, world=world, galaxy=galaxy, hole=hole, eye=eye)


# ======================================================================================
#  the flight through all of them
# ======================================================================================
END, TICK = SECONDS, 1 / 60
CUT = dict(mind=0, heart=3.0, blood=5.25, ladder=7.5, world=9.0, galaxy=11.25, hole=13.5, eye=15.75)
KEYS = list(CUT)
OUT = dict(zip(KEYS, KEYS[1:] + [None]))
stop = lambda k: CUT[OUT[k]] if OUT[k] else END
AT = dict(
    mind=[(92, 214), (60, 1092), (800, 196), (690, 1160), (716, 1000)],
    heart=[(90, 1090), (74, 250), (770, 1080), (60, 560)],
    blood=[(70, 392), (806, 800)],
    ladder=[(760, 770), (620, 1080), (330, 180)],
    world=[(72, 150), (56, 1120)],
    galaxy=[(596, 214)],
    hole=[(790, 850)],
    eye=[],
)
e_in = lambda x: np.clip(x, 0, 1) ** 3
e_out = lambda x: 1 - (1 - np.clip(x, 0, 1)) ** 3
e_io = lambda x: float(ss(0, 1, x))
lerp = lambda a, b, t: a + (b - a) * t
BPM = [3.0, 3.75, 4.5, 5.0]  # when the heart strikes


def beat(t):
    return sum(
        np.exp(-max(t - b - 0.03, 0) / 0.13) * ss(0, 0.03, t - b)
        + 0.6 * np.exp(-max(t - b - 0.23, 0) / 0.11) * ss(0, 0.03, t - b - 0.20)
        for b in BPM
    )


TG = dict(mind=0.95, heart=0.80, blood=0.55, ladder=0.45, world=0.75, galaxy=0.80, hole=0.60, eye=9)
Yc = {}


def aim(k):
    global FLY
    if k not in Yc:
        FLY = None
        Yc[k] = np.asarray(ALL[k]()[3][0][0], float)
    return Yc[k]


ME = np.array(
    [
        np.cos(np.radians(48.86)) * np.sin(np.radians(2.35)),
        np.sin(np.radians(48.86)),
        np.cos(np.radians(48.86)) * np.cos(np.radians(2.35)),
    ]
)


def lon(t):
    return -16 + 8.5 * (t - CUT["world"])


def onglobe(t, lat=30.0):
    a, b = np.radians(-lon(t)), np.radians(lat)
    Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    Rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]])
    return Rx @ Ry @ ME


def fly(k, t):
    """camera for scene k at absolute time t: returns eye, at, roll given the resting pose"""
    a, b = CUT[k], stop(k)
    u = (t - a) / (b - a)
    Y = onglobe(t) if k == "world" else aim(k) if k in ("mind", "heart", "ladder", "galaxy", "blood") else None

    def orbit(e, c, y, p=0):
        d = e - c
        cy, sy = np.cos(y), np.sin(y)
        d = np.array([d[0] * cy + d[2] * sy, d[1] + p * np.linalg.norm(d), -d[0] * sy + d[2] * cy])
        return c + d

    def f(e, c, roll):
        if k == "mind":
            q = e_in((t - (b - 0.55)) / 0.55)
            e = orbit(e, c, lerp(0.42, -0.10, e_out(u * 1.05)), 0.02 * np.sin(t))
            e = c + (e - c) * lerp(1.32, 1.0, e_out(t / 1.5))
            e = lerp(e, Y + (e - Y) * 0.045, q)
            c = lerp(c, Y, e_io((t - (b - 0.75)) / 0.7))
            roll += 0.5 * q
        elif k == "heart":
            q = e_in((t - (b - 0.45)) / 0.45)
            p = e_io((t - a) / 1.05)
            up = np.array([0, 1.95, 0])
            e = orbit(e, c, lerp(0.35, -0.14, u))
            z = lerp(0.52, 1.0, p)
            e = c + (e - c) * z + up * (1 - p)
            c = c + up * (1 - p)
            e = lerp(e, Y + (e - Y) * 0.05, q)
            c = lerp(c, Y, e_io((t - (b - 0.6)) / 0.55))
            roll += -0.4 * q
        elif k == "blood":
            q = e_in((t - (b - 0.55)) / 0.55)
            g = e_out((t - a) / 0.8)
            d = np.array([0, 0, lerp(1.9, 0, g) - 0.55 * u - 2.6 * q])
            e = e + d
            c = c + d
            roll += lerp(-1.1, 0.0, g) + 0.28 * u + 0.9 * q
        elif k == "ladder":
            q = e_in((t - (b - 0.42)) / 0.42)
            e = orbit(e, c, lerp(0.55, -0.12, e_out(u * 1.1)))
            e = c + (e - c) * lerp(1.75, 1.0, e_out((t - a) / 0.7))
            e = lerp(e, Y + (e - Y) * 0.05, q)
            c = lerp(c, Y, e_io((t - (b - 0.55)) / 0.5))
            roll += lerp(0.5, 0, e_out((t - a) / 0.8))
        elif k == "world":
            p = e_out((t - a) / 1.05)
            q = e_in((t - (b - 0.50)) / 0.50)
            e = lerp(Y * 1.10 + np.array([0.03, -0.02, 0]), e, p)
            c = lerp(Y, c, e_io((t - a) / 0.8))
            e = c + (e - c) * (1 + 6.5 * q)
            roll += lerp(-0.7, 0, p)
        elif k == "galaxy":
            p = e_out((t - a) / 1.15)
            q = e_in((t - (b - 0.60)) / 0.60)
            core = np.array([0.0, 0.02, 0.0])
            e = lerp(Y + np.array([0.03, 0.10, 0.16]), e, p)
            c = lerp(Y, c, e_io((t - a) / 0.9))
            e = orbit(e, c, 0.16 * u)
            e = lerp(e, core + (e - core) * 0.06, q)
            c = lerp(c, core, e_io((t - (b - 0.7)) / 0.6))
            roll += 0.35 * q
        return e, c, roll

    return f


def flat_move(k, t):  # scale about the centre for the two flat scenes
    a, b = CUT[k], stop(k)
    if k == "hole":
        return (
            lerp(150, 74, e_out((t - a) / 1.0))
            * (1 + 0.10 * (t - a) / (b - a))
            * lerp(1, 2.6, e_in((t - (b - 0.50)) / 0.50))
        )
    s1 = 74 * 1.10 * 2.6 * 2.6 / 0.345
    return (
        lerp(s1, 318, 1 - (1 - np.clip((t - a) / 1.35, 0, 1)) ** 4)
        * (1 + 0.055 * np.clip((t - a - 1.2) / 2.5, 0, 1))
        * lerp(1, 8.5, e_in((t - (END - 0.75)) / 0.75))
    )


def render(k, t, seed):
    global FLY, T_
    a, b = CUT[k], stop(k)
    dt = TICK
    F0, F1 = fly(k, t), fly(k, t - dt)
    FLY = (lambda e, c, r, q: (F0, F1)[q](e, c, r)) if k not in ("hole", "eye") else None
    T_ = t
    kw = dict(
        mind=dict(t=t, born=float(np.clip((t + 0.80) / 1.85, 0, 1))),
        heart=dict(beat=float(beat(t))),
        blood={},
        ladder={},
        world=dict(lon=lon(t)),
        galaxy=dict(t=0.55 * (t - a)),
        hole=dict(t=0.9 * (t - a), scale=float(flat_move("hole", t))),
        eye=dict(
            scale=float(flat_move("eye", t)),
            open_=float(1 - 0.99 * np.exp(-((abs(t - 17.55) / 0.085) ** 2.6))),
            pupil=float(1 + 0.34 * ss(17.66, 18.35, t) + 0.01 * np.sin(9 * t)),
            beat=float(
                1
                + 0.16
                * sum(
                    np.exp(-max(t - q - 0.03, 0) / 0.12) * ss(0, 0.03, t - q)
                    for q in (17.25, 18.0, 18.2, 18.75, 18.95)
                )
            ),
        ),
    )[k]
    cam, rows, o, tags = ALL[k](**kw)
    if k in ("hole", "eye"):
        s0, s1 = flat_move(k, t), flat_move(k, t - dt)
        c = np.array([W * 0.5, down(0.47 if k == "hole" else 0.475)])
        m = 1 - s1 / s0
        if abs(m) > 1e-4:
            for r in rows:
                r[:, 2:4] = r[:, 2:4] - (r[:, 0:2] - c) * (m * 0.6)
    fast = (
        0
        if cam is None or cam.prev is None
        else np.linalg.norm((cam.eye - cam.prev.eye)) / np.linalg.norm(cam.eye - cam.at)
    )
    FLY = None
    ex = (
        1.0
        if cam is None
        else float(
            np.clip(np.linalg.norm(cam.eye - cam.at) / 3.0, 0.05, 1)
            ** (0.62 if k in ("ladder", "galaxy") else 0.22 if k != "world" else 0)
        )
    )
    for g in rows:
        g[:, 6:9] *= np.float32(ex / (1 + 7 * fast))
    u, _ = develop(rows, seed=seed, **o)
    u = u.copy()
    on = ss(a + TG[k], a + TG[k] + 0.2, t) * (1 - ss(b - 0.52, b - 0.38, t)) if k != "eye" else 0
    if on > 0.01:
        for i, ((p, x, y), at) in enumerate(zip(tags, AT[k])):
            w = on * ss(0, 0.14, t - (a + TG[k]) - 0.09 * i)
            if w < 0.01:
                continue
            if cam is None:
                xy = np.array(p)
            else:
                X, Y_, z = cam(np.asarray(p, float).reshape(1, 3))
                xy = (float(X[0]), float(Y_[0]))
            u = tag(u, xy, at, x, y, x == "you", float(w))
    return u


@lru_cache(1)
def last(k):
    return render(k, stop(k) - TICK, 3)  # how a scene ends


def shot(t):
    k = [q for q in KEYS if CUT[q] <= t + 1e-6][-1]
    u = render(k, t, int(t * 60))
    a = CUT[k]
    # melt one into the other
    if a > 0 and t < a + 0.13:
        pk = KEYS[KEYS.index(k) - 1]
        v = last(pk)
        w = float(1 - ss(0, 0.13, t - a))
        u = np.clip(u.astype(np.float32) * (1 - 0.75 * w) + v.astype(np.float32) * w * 0.9, 0, 255).astype(np.uint8)
    fl = 0.55 * np.exp(-(t - a) / 0.07) if a > 0 else 0
    if fl > 0.02:
        u = np.clip(u.astype(np.float32) * (1 + fl), 0, 255).astype(np.uint8)
    return u


# ---- drawing, one picture after another, for the window --------------------------------
if __name__ == "__main__":
    out, sys.stdout = sys.stdout.buffer, sys.stderr
    if not WINDOWS:
        os.nice(5)                                                    # the window goes first
    out.write(b"!")
    out.flush()
    for line in sys.stdin:
        i = int(line)
        data = cv2.imencode(".jpg", cv2.resize(shot(i / FPS), WINDOW, interpolation=cv2.INTER_AREA)[..., ::-1], [1, 96, 7, 0x111111])[1].tobytes()
        out.write(len(data).to_bytes(4, "little") + data)
        out.flush()
