#!/usr/bin/env python3
"""
flowers grew instead
====================
two lungs made of spider lilies. they breathe, and with every breath the flowers open.
between them beats a blue heart. fall into the windpipe and only the heart is left, in
the dark. then roads grow out of it, they split a thousand times, and at the end of
every road there is a flower again, until they are two lungs that breathe. it never ends.
no photos, no video, no 3D program: every petal is calculated while you watch.

    python flowers_grew.py           opens a window and there it is

    F or a double click: full screen          Esc: close

It needs Python 3.10 or newer, 64 bit, and nothing else: the first time, it gets
what is missing by itself (a few minutes, once for all my scripts, in a folder
called .python-flowers in your home folder).

How it works: Python plants the flowers and moves the camera and the light. The drawing
itself, millions of small strokes for every picture, would take Python hours, so that
part is written in C (the long text called PAINTER). It is turned into machine code
once, at the first start. Then every core of your computer draws: the first round takes
a moment, after that it just plays.

Free to run, to learn from and to change (CC BY-NC 4.0): say where it comes from,
and please do not sell it.
"""
import ctypes, hashlib, importlib.util, os, shutil, subprocess, sys, threading, time
from pathlib import Path

HERE = Path(__file__).resolve()
ARGS = sys.argv[1:]
WINDOWS = os.name == "nt"
NEEDS = dict(numpy="numpy", scipy="scipy", cv2="opencv-python-headless", PIL="pillow", skimage="scikit-image")
HOME = Path.home() / ".python-flowers" / "lungs"                      # the painter and the grown lungs, kept for next time
TITLE, WAIT = "flowers grew instead", "planting the flowers"
SCENE, SECONDS, FPS = (1080, 1306), 10, 30
FRAMES = SECONDS * FPS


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
class Reel:
    """the pictures of one round, drawn by every core of the computer at once"""

    def __init__(s, wide, high):
        s.size, s.pictures, s.ready, s.wrong, s.crew = (wide, high), {}, 0, False, []
        s.todo, s.lock, s.closed = iter(range(FRAMES)), threading.Lock(), False
        threading.Thread(target=s.draw, args=(min(os.cpu_count() or 4, 12) - 1,), daemon=True).start()

    def draw(s, others):
        env = dict(os.environ, OMP_NUM_THREADS="1", OPENBLAS_NUM_THREADS="1", MKL_NUM_THREADS="1")
        calm = dict(creationflags=subprocess.BELOW_NORMAL_PRIORITY_CLASS) if WINDOWS else {}
        p = subprocess.Popen([sys.executable, str(HERE), "--draw", *map(str, s.size)], env=env, stdin=-1, stdout=-1, **calm)
        s.crew.append(p)
        try:
            if p.stdout.read(1) != b"!":                              # it says ! when the flowers are planted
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
    root.title(f"{TITLE}      F: full screen      Esc: close")
    high = min(root.winfo_screenheight() - 120, SCENE[1])
    wide = round(high * SCENE[0] / SCENE[1])
    root.geometry(f"{wide}x{high}+{(root.winfo_screenwidth() - wide) // 2}+20")
    root.configure(bg="black")
    view = tk.Canvas(root, bg="black", highlightthickness=0)
    view.pack(fill="both", expand=True)
    image = view.create_image(0, 0, anchor="nw")
    words = view.create_text(wide // 2, high // 2, text=WAIT + ("" if HOME.exists() else "\n\nthe first time this takes a minute"),
                             justify="center", fill="#6d7fb8", font=("Courier", 14))
    bar = view.create_rectangle(0, 0, 0, 0, fill="#3c6cff", width=0)
    helpers, ahead = ThreadPoolExecutor(3), {}
    s = dict(now=None, next=None, at=0.0, last=time.perf_counter(), first=None, shown=None, space=(0, 0), moved=0.0, screen=None)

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
    root.lift()
    root.attributes("-topmost", True)
    root.after(800, lambda: root.attributes("-topmost", False))
    root.focus_force()
    root.after(30, tick)
    say("the window is open. F or a double click: full screen. Esc closes it")
    try:
        root.mainloop()
    except KeyboardInterrupt:
        pass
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
#  the painter. it knows how to draw a lily, a road, the skin and the light
# ======================================================================================
PAINTER = r'''#include <math.h>
#include <stdlib.h>
#include <string.h>
#ifdef _WIN32
#define API __declspec(dllexport)
#else
#define API
#endif
typedef float F;
#define V 12
#define B 32
#define NU 25
#define NS 17
static F PET[V][B][36][NU][9], STA[V][B][36][NS][3];
static F eye[3], Rm[9], FL, cx, cy, LT[3], NEARZ;
static int W, H;
static F *C, *Z;
API void init(const F *p, const F *s) {
    memcpy(PET, p, sizeof PET);
    memcpy(STA, s, sizeof STA);
}
API void begin(F *c, F *z, int w, int h, const F *cam) {
    C = c;
    Z = z;
    W = w;
    H = h;
    memcpy(eye, cam, 12);
    memcpy(Rm, cam + 3, 36);
    FL = cam[12];
    cx = cam[13];
    cy = cam[14];
    memcpy(LT, cam + 15, 12);
    NEARZ = cam[18];
}
static inline F sm(F a, F b, F x) {
    x = (x - a) / (b - a);
    x = x < 0 ? 0 : x > 1 ? 1 : x;
    return x * x * (3 - 2 * x);
}
static inline int prj(const F *p, F *o) {
    F a = p[0] - eye[0], b = p[1] - eye[1], c = p[2] - eye[2];
    F z = -(Rm[6] * a + Rm[7] * b + Rm[8] * c);
    if (z < NEARZ)
        return 0;
    F k = FL / z;
    o[0] = cx + k * (Rm[0] * a + Rm[1] * b + Rm[2] * c);
    o[1] = cy - k * (Rm[3] * a + Rm[4] * b + Rm[5] * c);
    o[2] = z;
    return 1;
}
typedef struct {
    F x, y, z, c[3], u, v, s[3];
} P3;
static int SILK;
static F SJ, SW;
static void tri(const P3 *a, const P3 *b, const P3 *c) {
    F x0 = fminf(a->x, fminf(b->x, c->x)), x1 = fmaxf(a->x, fmaxf(b->x, c->x)), y0 = fminf(a->y, fminf(b->y, c->y)),
      y1 = fmaxf(a->y, fmaxf(b->y, c->y));
    if (x1 < 0 || y1 < 0 || x0 > W - 1 || y0 > H - 1)
        return;
    F A = (b->x - a->x) * (c->y - a->y) - (b->y - a->y) * (c->x - a->x);
    if (fabsf(A) < 1e-6f)
        return;
    F ia = 1 / A;
    int X0 = x0 < 0 ? 0 : (int)ceilf(x0 - .5f), X1 = x1 > W - 1 ? W - 1 : (int)floorf(x1 + .5f),
        Y0 = y0 < 0 ? 0 : (int)ceilf(y0 - .5f), Y1 = y1 > H - 1 ? H - 1 : (int)floorf(y1 + .5f);
    F iz0 = 1 / a->z, iz1 = 1 / b->z, iz2 = 1 / c->z;
    F e = -1e-4f;
    for (int y = Y0; y <= Y1; y++) {
        F py = y;
        F w1r = ((py - a->y) * (a->x - c->x)), w2r = ((py - a->y) * (b->x - a->x));
        for (int x = X0; x <= X1; x++) {
            F px = x - a->x;
            F w1 = (px * (c->y - a->y) + w1r) * ia;
            F w2 = (w2r - px * (b->y - a->y)) * ia;
            F w0 = 1 - w1 - w2;
            if (w0 < e || w1 < e || w2 < e)
                continue;
            F iz = w0 * iz0 + w1 * iz1 + w2 * iz2, z = 1 / iz;
            size_t i = (size_t)y * W + x;
            if (z >= Z[i])
                continue;
            Z[i] = z;
            F *o = C + i * 3;
            for (int k = 0; k < 3; k++)
                o[k] = (w0 * a->c[k] * iz0 + w1 * b->c[k] * iz1 + w2 * c->c[k] * iz2) * z;
            if (SILK) {
                F q0 = w0 * iz0 * z, q1 = w1 * iz1 * z, q2 = w2 * iz2 * z, u = q0 * a->u + q1 * b->u + q2 * c->u,
                  v = q0 * a->v + q1 * b->v + q2 * c->v;
                F hw = SW / z, g = 0;
                for (int l = 0; l < 4; l++) {
                    static const F fr[4] = {23, 61, 157, 389}, am[4] = {.55f, .42f, .34f, .26f},
                                   sh[4] = {9, 14, 10, 7};
                    F wp = v * fr[l] + (2.2f + l) * sinf(u * (6 + 5 * l) + SJ + l) + .5f * sinf(u * (37 + 20 * l));
                    F cyc = fr[l] / hw;
                    F q = 1 - (cyc - .25f) * 1.6f;
                    if (q <= 0)
                        break;
                    if (q > 1)
                        q = 1;
                    F n_ = .5f + .5f * sinf(u * (31 + 17 * l) + v * (7 + l * 9) + l * 2 + SJ);
                    g += am[l] * q * n_ * powf(.5f + .5f * cosf(wp), sh[l]);
                }
                for (int k = 0; k < 3; k++)
                    o[k] += g * (q0 * a->s[k] + q1 * b->s[k] + q2 * c->s[k]);
            }
        }
    }
}
// a soft-edged stroke; over=1 covers, over=0 only adds light
static void seg(const F *a, const F *b, F ha, F hb, const F *ca, const F *cb, F op, int over) {
    F dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    F hm = fmaxf(ha, hb) + 1;
    F x0 = fminf(a[0], b[0]) - hm, x1 = fmaxf(a[0], b[0]) + hm, y0 = fminf(a[1], b[1]) - hm,
      y1 = fmaxf(a[1], b[1]) + hm;
    if (x1 < 0 || y1 < 0 || x0 > W - 1 || y0 > H - 1 || L2 > 4e7f)
        return;
    int X0 = x0 < 0 ? 0 : (int)x0, X1 = x1 > W - 1 ? W - 1 : (int)x1, Y0 = y0 < 0 ? 0 : (int)y0,
        Y1 = y1 > H - 1 ? H - 1 : (int)y1;
    F iL = L2 > 1e-9f ? 1 / L2 : 0;
    int steep = fabsf(dy) > fabsf(dx);
#define PX(x, y)                                                                                                     \
    {                                                                                                                \
        F t = ((x - a[0]) * dx + (y - a[1]) * dy) * iL;                                                              \
        t = t < 0 ? 0 : t > 1 ? 1 : t;                                                                               \
        F ex = x - a[0] - dx * t, ey = y - a[1] - dy * t;                                                            \
        F h = ha + (hb - ha) * t, d = sqrtf(ex * ex + ey * ey), cv = h + .5f - d;                                    \
        if (cv > 0) {                                                                                                \
            if (cv > 1)                                                                                              \
                cv = 1;                                                                                              \
            F z = a[2] + (b[2] - a[2]) * t;                                                                          \
            size_t i = (size_t)(y) * W + (x);                                                                        \
            if (z < Z[i] * 1.0005f) {                                                                                \
                cv *= op;                                                                                            \
                F *o = C + i * 3;                                                                                    \
                if (over) {                                                                                          \
                    for (int k = 0; k < 3; k++)                                                                      \
                        o[k] += ((ca[k] + (cb[k] - ca[k]) * t) - o[k]) * cv;                                         \
                    if (cv > .5f)                                                                                    \
                        Z[i] = z;                                                                                    \
                } else                                                                                               \
                    for (int k = 0; k < 3; k++)                                                                      \
                        o[k] += (ca[k] + (cb[k] - ca[k]) * t) * cv;                                                  \
            }                                                                                                        \
        }                                                                                                            \
    }
    if (L2 > 400) {
        if (steep) {
            F q = dx / dy;
            for (int y = Y0; y <= Y1; y++) {
                F xc = a[0] + (y - a[1]) * q, w = hm * sqrtf(1 + q * q) + 1;
                int l = (int)(xc - w), r = (int)(xc + w) + 1;
                if (l < X0)
                    l = X0;
                if (r > X1)
                    r = X1;
                for (int x = l; x <= r; x++)
                    PX(x, y)
            }
        } else {
            F q = dy / dx;
            for (int x = X0; x <= X1; x++) {
                F yc = a[1] + (x - a[0]) * q, w = hm * sqrtf(1 + q * q) + 1;
                int l = (int)(yc - w), r = (int)(yc + w) + 1;
                if (l < Y0)
                    l = Y0;
                if (r > Y1)
                    r = Y1;
                for (int y = l; y <= r; y++)
                    PX(x, y)
            }
        }
    } else
        for (int y = Y0; y <= Y1; y++)
            for (int x = X0; x <= X1; x++)
                PX(x, y)
}
static void dot(F x, F y, F z, const F *c, F g) {
    int ix = (int)floorf(x), iy = (int)floorf(y);
    F fx = x - ix, fy = y - iy;
    for (int j = 0; j < 2; j++)
        for (int i = 0; i < 2; i++) {
            int X = ix + i, Y = iy + j;
            if (X < 0 || Y < 0 || X >= W || Y >= H)
                continue;
            size_t q = (size_t)Y * W + X;
            if (z > Z[q] * 1.0005f)
                continue;
            F w = (i ? fx : 1 - fx) * (j ? fy : 1 - fy) * g;
            for (int k = 0; k < 3; k++)
                C[q * 3 + k] += c[k] * w;
        }
}
API void glow(const F *p, int n) {
    for (int m = 0; m < n; m++) {
        const F *q = p + m * 7;
        F s[3];
        if (!prj(q, s))
            continue;
        F r = q[3] * FL / s[2];
        if (r < 1.3f) {
            dot(s[0], s[1], s[2], q + 4, r * r * 1.6f + .05f);
            continue;
        }
        if (r > 90)
            r = 90;
        int X0 = s[0] - r * 2.2f, X1 = s[0] + r * 2.2f, Y0 = s[1] - r * 2.2f, Y1 = s[1] + r * 2.2f;
        if (X0 < 0)
            X0 = 0;
        if (Y0 < 0)
            Y0 = 0;
        if (X1 >= W)
            X1 = W - 1;
        if (Y1 >= H)
            Y1 = H - 1;
        for (int y = Y0; y <= Y1; y++)
            for (int x = X0; x <= X1; x++) {
                size_t i = (size_t)y * W + x;
                if (s[2] > Z[i])
                    continue;
                F d = ((x - s[0]) * (x - s[0]) + (y - s[1]) * (y - s[1])) / (r * r);
                F w = expf(-d * 1.6f);
                for (int k = 0; k < 3; k++)
                    C[i * 3 + k] += q[4 + k] * w;
            }
    }
}
// instance: pos3 R9 scale variant bloom deep3 lite3 tip3 gain gold dark stem fade seed swayx swayy   = 30
#define NI 30
static F FG;
static inline F haze(F d) { return expf(-fmaxf(d - 4.2f, 0) * FG) * sm(.03f, .30f, d); }
static void ribbon(const F *I, const F (*Q)[9], int un, int vn, F dark, F fade, F rpx, int j, const F *bg) {
    const F *M = I + 3;
    F sc = I[12];
    const F *dp = I + 15, *lt = I + 18, *tp = I + 21;
    F gain = I[24];
    P3 row[2][100];
    int ok[2][100];
    F fvs[2][100];
    int st = (NU - 1);
    F el[2][3], er[2][3], ecl[2][3], ecr[2][3];
    int eo[2] = {0, 0};
    for (int a = 0; a <= un; a++) {
        F u = (F)a / un, f = u * st;
        int i = f;
        if (i > st - 1)
            i = st - 1;
        F t = f - i;
        F c[3], n[3], s[3], cs[9];
        const F *A = Q[i], *D = Q[i + 1];
        F t2 = t * t, t3 = t2 * t;
        const F *A0 = Q[i ? i - 1 : 0], *D1 = Q[i + 2 <= st ? i + 2 : st];
        for (int k = 0; k < 9; k++) {
            F m0 = (D[k] - A0[k]) * .5f, m1 = (D1[k] - A[k]) * .5f;
            cs[k] =
                (2 * t3 - 3 * t2 + 1) * A[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * D[k] + (t3 - t2) * m1;
        }
        memcpy(c, cs, 12);
        memcpy(n, cs + 3, 12);
        memcpy(s, cs + 6, 12);
        int r = a & 1;
        F wl = sqrtf(s[0] * s[0] + s[1] * s[1] + s[2] * s[2]);
        for (int b = 0; b <= vn; b++) {
            F v = 2.f * b / vn - 1, v2 = v * v;
            F ph = u * 30 + j * 1.7f + I[29] * 0 + (v > 0 ? 1.3f : 0);
            F rf = (.026f * sinf(ph) + .014f * sinf(ph * 2.3f + 1)) * v2 * fabsf(v) * sm(.05f, .3f, u) +
                   .30f * wl * (v2 - .5f);
            F q[3], w[3];
            for (int k = 0; k < 3; k++)
                q[k] = c[k] + s[k] * v + n[k] * rf;
            F tl = (.052f * cosf(ph) * v2 + .6f * v) * .9f;
            F nn[3];
            for (int k = 0; k < 3; k++)
                nn[k] = n[k] - s[k] / (wl + 1e-6f) * tl;
            F wn[3];
            for (int k = 0; k < 3; k++) {
                w[k] = I[k] + sc * (M[k * 3] * q[0] + M[k * 3 + 1] * q[1] + M[k * 3 + 2] * q[2]);
                wn[k] = M[k * 3] * nn[0] + M[k * 3 + 1] * nn[1] + M[k * 3 + 2] * nn[2];
            }
            F o[3];
            P3 *p = &row[r][b];
            ok[r][b] = prj(w, o);
            p->x = o[0];
            p->y = o[1];
            p->z = o[2];
            F vx = eye[0] - w[0], vy = eye[1] - w[1], vz = eye[2] - w[2], vl = 1 / sqrtf(vx * vx + vy * vy + vz * vz);
            F nl2 = 1 / sqrtf(wn[0] * wn[0] + wn[1] * wn[1] + wn[2] * wn[2]);
            F fc = fabsf(wn[0] * vx + wn[1] * vy + wn[2] * vz) * vl * nl2,
              ld = (wn[0] * LT[0] + wn[1] * LT[1] + wn[2] * LT[2]) * nl2;
            F lam = .30f + .42f * fmaxf(ld, 0) + .34f * fmaxf(-ld, 0);
            F hx = (vx * vl + LT[0]), hy = (vy * vl + LT[1]), hz = (vz * vl + LT[2]),
              hl = 1 / sqrtf(hx * hx + hy * hy + hz * hz + 1e-9f);
            F sp = powf(fabsf(wn[0] * hx + wn[1] * hy + wn[2] * hz) * nl2 * hl, 28) * .55f;
            F ed = sm(.74f, 1, fabsf(v)), vein = powf(.5f + .5f * cosf(v * 19 + sinf(u * 9 + j) * .5f), 7) * (1 - ed),
              mid = expf(-v2 * 60);
            F k1 = .10f + .50f * ed + .30f * u * u + .26f * vein + .22f * mid;
            F k2 = .60f * sm(.66f, 1, u) * (.35f + .65f * ed) + .30f * ed * ed;
            F fr = (1 - fc);
            fr = fr * fr;
            F rd = sqrtf(q[0] * q[0] + q[1] * q[1] + (q[2] - .1f) * (q[2] - .1f));
            F back = ((w[0] - I[0]) * vx + (w[1] - I[1]) * vy + (w[2] - I[2]) * vz) * vl / sc;
            F ao = (.16f + .84f * sm(.25f, 1.05f, rd)) * (.34f + .66f * sm(-.9f, .5f, back));
            if (dark > .02f)
                ao = ao * (1 - dark) + dark * (.45f + .55f * ao);
            F ed2 = sm(.955f, 1, fabsf(v));
            F dn = (1 - dark * (.90f - .40f * ed2)) * ao;
            F fv = sc > 2.5f ? haze(1 / vl) * I[28] : fade;
            for (int k = 0; k < 3; k++) {
                F cc = dp[k] + (lt[k] - dp[k]) * k1;
                cc += (tp[k] - cc) * k2;
                cc = cc * lam * 1.35f + lt[k] * fr * .55f + (lt[k] * .4f + .25f) * sp;
                cc *= gain * dn;
                p->c[k] = bg[k] + (cc - bg[k]) * fv;
            }
            fvs[r][b] = fv;
            p->u = u;
            p->v = v;
            for (int k = 0; k < 3; k++)
                p->s[k] = (lt[k] * .62f + tp[k] * .16f) * gain * dark * fv * (.25f + .9f * lam) * ao;
        }
        SILK = dark > .02f && sc > 2.5f;
        SJ = j * 1.3f;
        SW = FL * sc * .112f;
        if (a)
            for (int b = 0; b < vn; b++) {
                int r0 = r ^ 1;
                if (ok[r0][b] && ok[r0][b + 1] && ok[r][b] && ok[r][b + 1]) {
                    tri(&row[r0][b], &row[r0][b + 1], &row[r][b]);
                    tri(&row[r0][b + 1], &row[r][b + 1], &row[r][b]);
                }
            }
        if (rpx > 26) {
            for (int e = 0; e < 2; e++) {
                int b = e ? vn : 0, r0 = r ^ 1;
                F h = fmaxf(.45f, .0034f * sc * FL / row[r][b].z);
                if (h > 4.6f)
                    h = 4.6f;
                F cc[2][3];
                for (int q = 0; q < 2; q++)
                    for (int k = 0; k < 3; k++) {
                        F g = (lt[k] * .75f + tp[k] * .55f) * gain * (.55f + .6f * u) * (1 - .35f * dark);
                        cc[q][k] = bg[k] + (g - bg[k]) * fvs[q ? r : r0][b];
                    }
                if (a && ok[r0][b] && ok[r][b]) {
                    F p0[3] = {row[r0][b].x, row[r0][b].y, row[r0][b].z * .9985f},
                      p1[3] = {row[r][b].x, row[r][b].y, row[r][b].z * .9985f};
                    seg(p0, p1, h, h, cc[0], cc[1], .92f, 1);
                }
            }
        }
    }
    SILK = 0;
}
API void lilies(const F *In, int n, const F *bg, F fog) {
    FG = fog;
    for (int m = 0; m < n; m++) {
        const F *I = In + (size_t)m * NI;
        F sc = I[12];
        F o[3], hc[3] = {I[0] + sc * .3f * I[5], I[1] + sc * .3f * I[8], I[2] + sc * .3f * I[11]};
        F a = hc[0] - eye[0], b = hc[1] - eye[1], c = hc[2] - eye[2];
        F zc = -(Rm[6] * a + Rm[7] * b + Rm[8] * c);
        if (zc < -2.4f * sc)
            continue;
        F dist = sqrtf(a * a + b * b + c * c);
        F zz = zc > .3f * sc ? zc : .3f * sc;
        F sx = cx + FL / zz * (Rm[0] * a + Rm[1] * b + Rm[2] * c),
          sy = cy - FL / zz * (Rm[3] * a + Rm[4] * b + Rm[5] * c), R = FL / zz * 2.7f * sc;
        if (sx + R < 0 || sy + R < 0 || sx - R > W || sy - R > H)
            continue;
        F rp = FL * 1.25f * sc / fmaxf(dist, .2f * sc);
        F fade = expf(-fmaxf(dist - 4.2f, 0) * fog) * sm(.10f, .75f, dist) * I[28];
        if (sc < 2.5f && fade < .012f)
            continue;
        F gain = I[24];
        int va = I[13], bl = I[14] * (B - 1) + .5f;
        if (bl < 0)
            bl = 0;
        if (bl > B - 1)
            bl = B - 1;
        const F *M = I + 3;
        if (rp < 1.5f) {
            if (prj(hc, o)) {
                F g[3];
                for (int k = 0; k < 3; k++)
                    g[k] = (I[15 + k] * .4f + I[18 + k] * .42f + I[21 + k] * .12f) * gain * fade;
                dot(o[0], o[1], o[2], g, rp * rp * 1.5f);
            }
            continue;
        }
        // stem
        if (I[27] > 0) {
            F p0[3], p1[3], q0[3], q1[3];
            for (int k = 0; k < 3; k++) {
                p0[k] = I[k];
                p1[k] = I[k] - M[k * 3 + 2] * sc * I[27];
            }
            if (prj(p0, q0) && prj(p1, q1)) {
                F h = .040f * sc * FL / q0[2], h1 = .046f * sc * FL / q1[2];
                F g[3] = {.018f, .085f, .050f}, g1[3];
                for (int k = 0; k < 3; k++) {
                    g[k] = g[k] * .7f + I[18 + k] * .045f * gain;
                    g[k] = bg[k] + (g[k] - bg[k]) * fade;
                    g1[k] = g[k] * .35f;
                }
                F op = h < .5f ? h / .5f : 1;
                seg(q0, q1, fmaxf(h, .35f), fmaxf(h1, .35f), g, g1, op, 1);
                if (h > 2) {
                    F d[2] = {q1[0] - q0[0], q1[1] - q0[1]};
                    F l = 1 / sqrtf(d[0] * d[0] + d[1] * d[1] + 1e-6f);
                    F ox = -d[1] * l * h * .62f, oy = d[0] * l * h * .62f;
                    F e0[3] = {q0[0] + ox, q0[1] + oy, q0[2] * .99f}, e1[3] = {q1[0] + ox, q1[1] + oy, q1[2] * .99f};
                    F r[3];
                    for (int k = 0; k < 3; k++)
                        r[k] = (I[18 + k] * .22f + .02f) * fade * gain;
                    F r1[3] = {r[0] * .3f, r[1] * .3f, r[2] * .3f};
                    seg(e0, e1, h * .22f, h1 * .22f, r, r1, .8f, 1);
                }
            }
        }
        // petals
        if (rp < 13) {
            int st = rp < 5 ? 6 : 4;
            for (int j = 0; j < 36; j++) {
                const F(*Q)[9] = PET[va][bl][j];
                F pv[3];
                int hv = 0;
                F cv_[3] = {0, 0, 0};
                for (int i = 0; i < NU; i += st) {
                    F w[3], q[3];
                    const F *A = Q[i];
                    for (int k = 0; k < 3; k++)
                        w[k] = I[k] + sc * (M[k * 3] * A[0] + M[k * 3 + 1] * A[1] + M[k * 3 + 2] * A[2]);
                    if (!prj(w, q)) {
                        hv = 0;
                        continue;
                    }
                    F wn = 0;
                    for (int k = 0; k < 3; k++)
                        wn += (M[k * 3] * A[3] + M[k * 3 + 1] * A[4] + M[k * 3 + 2] * A[5]) * LT[k];
                    F u = (F)i / (NU - 1);
                    F bk = ((w[0] - I[0]) * (eye[0] - I[0]) + (w[1] - I[1]) * (eye[1] - I[1]) +
                            (w[2] - I[2]) * (eye[2] - I[2])) /
                           (dist * sc);
                    F lam = (.45f + .5f * fabsf(wn)) * (.30f + .70f * sm(-.9f, .5f, bk)), cc[3];
                    for (int k = 0; k < 3; k++) {
                        F g = I[15 + k] + (I[18 + k] - I[15 + k]) * (.38f + .4f * u * u);
                        g += (I[21 + k] - g) * .28f * u * u;
                        g *= lam * gain * 1.15f;
                        cc[k] = bg[k] + (g - bg[k]) * fade;
                    }
                    F h = .085f * sc * FL / q[2];
                    F op = h < .45f ? h / .45f : 1;
                    h = fmaxf(h, .45f);
                    if (hv)
                        seg(pv, q, h, h, cv_, cc, op * .95f, 1);
                    memcpy(pv, q, 12);
                    memcpy(cv_, cc, 12);
                    hv = 1;
                }
            }
        } else {
            int un = rp < 40     ? 8
                     : rp < 130  ? 14
                     : rp < 400  ? 36
                     : rp < 1500 ? 120
                     : rp < 6000 ? 200
                                 : 300,
                vn = rp < 40     ? 2
                     : rp < 130  ? 4
                     : rp < 500  ? 8
                     : rp < 2500 ? 14
                     : rp < 6000 ? 40
                                 : 96;
            for (int j = 0; j < 36; j++)
                ribbon(I, PET[va][bl][j], un, vn, I[26], fade, rp, j, bg);
        }
        // stamens
        int ss = rp < 6 ? 8 : rp < 30 ? 4 : rp < 200 ? 2 : 1;
        if (rp > 2.2f)
            for (int j = 0; j < 36; j++) {
                const F(*Q)[3] = STA[va][bl][j];
                F pv[3], cp[3];
                int hv = 0;
                F q[3];
                for (int i = 0; i < NS; i += ss) {
                    int sub = rp > 500 && i + 1 < NS ? 4 : 1;
                    for (int g = 0; g < sub; g++) {
                        F t = (F)g / sub;
                        const F *A = Q[i], *D = Q[i + 1 < NS ? i + 1 : i];
                        F w[3];
                        for (int k = 0; k < 3; k++) {
                            F l = 0;
                            for (int d = 0; d < 3; d++)
                                l += M[k * 3 + d] * (A[d] + (D[d] - A[d]) * t);
                            w[k] = I[k] + sc * l;
                        }
                        if (!prj(w, q)) {
                            hv = 0;
                            continue;
                        }
                        F u = (i + t) / (NS - 1), cc[3];
                        F bead = .55f + .45f * sinf(u * 90 + j * 2 + I[29]);
                        if (sc > 2.5f) {
                            F e_[3] = {w[0] - eye[0], w[1] - eye[1], w[2] - eye[2]};
                            fade = haze(sqrtf(e_[0] * e_[0] + e_[1] * e_[1] + e_[2] * e_[2])) * I[28];
                        }
                        for (int k = 0; k < 3; k++) {
                            F g_ = (I[18 + k] * .65f + I[21 + k] * .55f * u) * gain * (.6f + .55f * bead);
                            cc[k] = bg[k] + (g_ - bg[k]) * fade;
                        }
                        F h = .0105f * sc * FL / q[2] * (1 - .35f * u);
                        if (h > 5)
                            h = 5;
                        F op = h < .45f ? .30f + .70f * h / .45f : 1;
                        h = fmaxf(h, .45f);
                        if (hv) {
                            seg(pv, q, h, h, cp, cc, op * .9f * sm(0, .16f, fade), 1);
                            if (h > 1.6f) {
                                F k0[3], k1_[3], z0[3] = {pv[0], pv[1], pv[2] * .999f},
                                                 z1[3] = {q[0], q[1], q[2] * .999f};
                                for (int k = 0; k < 3; k++) {
                                    k0[k] = cp[k] * 1.35f + .10f * fade;
                                    k1_[k] = cc[k] * 1.35f + .10f * fade;
                                }
                                seg(z0, z1, h * .34f, h * .34f, k0, k1_, .85f * sm(0, .16f, fade), 1);
                            }
                        }
                        memcpy(pv, q, 12);
                        memcpy(cp, cc, 12);
                        hv = 1;
                    }
                }
                if (hv && I[25] > 0 && fade > .05f) {
                    F g[3] = {1.75f * I[25] * fade * gain, .86f * I[25] * fade * gain, .20f * I[25] * fade * gain};
                    F h = .0165f * sc * FL / q[2];
                    if (h < .7f)
                        dot(q[0], q[1], q[2], g, h * h * 3.0f + .02f);
                    else {
                        const F *A = Q[NS - 1], *D = Q[NS - 2];
                        F e0[3], e1[3], w0[3], w1[3];
                        F tx = A[1] - D[1], ty = D[0] - A[0], tl = 1 / sqrtf(tx * tx + ty * ty + 1e-9f);
                        for (int k = 0; k < 3; k++) {
                            F dd = (M[k * 3] * tx + M[k * 3 + 1] * ty) * tl * .052f * sc;
                            F c_ = I[k] + sc * (M[k * 3] * A[0] + M[k * 3 + 1] * A[1] + M[k * 3 + 2] * A[2]);
                            w0[k] = c_ - dd;
                            w1[k] = c_ + dd;
                        }
                        if (prj(w0, e0) && prj(w1, e1)) {
                            if (h > 22)
                                h = 22;
                            F g2[3] = {g[0] * .45f, g[1] * .40f, g[2] * .4f};
                            F em[3] = {(e0[0] + e1[0]) * .5f, (e0[1] + e1[1]) * .5f, (e0[2] + e1[2]) * .5f};
                            seg(em, e0, h, h * .55f, g, g2, 1, 1);
                            seg(em, e1, h, h * .55f, g, g2, 1, 1);
                        }
                    }
                }
            }
    }
}

API void setv(int v, int b, const F *p, const F *q) {
    memcpy(PET[v][b], p, sizeof PET[v][b]);
    memcpy(STA[v][b], q, sizeof STA[v][b]);
}
// ground: n vertices pos3 col3 mark1, m triangles
API void mesh(const F *v, int n, const int *t, int m) {
    P3 *p = malloc(sizeof(P3) * n);
    char *k = malloc(n);
    for (int i = 0; i < n; i++) {
        F o[3];
        k[i] = prj(v + i * 6, o);
        p[i].x = o[0];
        p[i].y = o[1];
        p[i].z = o[2];
        memcpy(p[i].c, v + i * 6 + 3, 12);
    }
    SILK = 0;
    for (int i = 0; i < m; i++) {
        int a = t[i * 3], b = t[i * 3 + 1], c = t[i * 3 + 2];
        if (k[a] && k[b] && k[c])
            tri(p + a, p + b, p + c);
    }
    free(p);
    free(k);
}
// strands: s of them, q points each: pos3; per strand: w0 w1 c0(3) c1(3) gold fade
API void strands(const F *p, const F *a, int s, int q) {
    for (int m = 0; m < s; m++)
        for (int ps = 0; ps < 2; ps++) {
            if (ps && a[m * 10] * FL < .2f)
                break;
            const F *A = a + m * 10;
            F pv[3], cp[3];
            int hv = 0;
            F o[3];
            if (A[9] < .02f)
                continue;
            for (int i = 0; i < q; i++) {
                const F *w = p + ((size_t)m * q + i) * 3;
                if (!prj(w, o)) {
                    hv = 0;
                    continue;
                }
                F u = (F)i / (q - 1), c[3];
                F f = A[9] * sm(.03f, .35f, o[2]);
                for (int k = 0; k < 3; k++)
                    c[k] = (A[2 + k] + (A[5 + k] - A[2 + k]) * u) * f;
                F h = (A[0] + (A[1] - A[0]) * u) * FL / o[2];
                if (h > 160)
                    h = 160;
                F op = h < .45f ? h / .45f : 1;
                h = fmaxf(h, .45f);
                op *= sm(0, .15f, f);
                if (hv) {
                    if (!ps)
                        seg(pv, o, h, h, cp, c, op * .95f, 1);
                    else if (h > 1.5f) {
                        F k0[3], k1[3], z0[3] = {pv[0], pv[1], pv[2] * .999f}, z1[3] = {o[0], o[1], o[2] * .999f};
                        for (int k = 0; k < 3; k++) {
                            k0[k] = cp[k] * 1.45f + .02f * f;
                            k1[k] = c[k] * 1.45f + .02f * f;
                        }
                        seg(z0, z1, h * .30f, h * .30f, k0, k1, .70f * op, 1);
                    }
                }
                memcpy(pv, o, 12);
                memcpy(cp, c, 12);
                hv = 1;
            }
            if (!ps && hv && A[8] > 0) {
                F f = A[9] * sm(.03f, .35f, o[2]);
                F g[3] = {1.75f * A[8] * f, .86f * A[8] * f, .20f * A[8] * f};
                F h = A[0] * 1.30f * FL / o[2];
                if (h < .7f)
                    dot(o[0], o[1], o[2], g, h * h * 3 + .02f);
                else {
                    const F *w = p + ((size_t)m * q + q - 1) * 3, *w2 = w - 3;
                    F tx = w[1] - w2[1], ty = w2[0] - w[0], l = 1 / sqrtf(tx * tx + ty * ty + 1e-12f),
                      L = A[0] * 4.2f;
                    F e0[3], e1[3], a0[3] = {w[0] - tx * l * L, w[1] - ty * l * L, w[2]},
                                    a1[3] = {w[0] + tx * l * L, w[1] + ty * l * L, w[2]};
                    if (prj(a0, e0) && prj(a1, e1)) {
                        if (h > 22)
                            h = 22;
                        F g2[3] = {g[0] * .45f, g[1] * .4f, g[2] * .4f};
                        F em[3] = {(e0[0] + e1[0]) * .5f, (e0[1] + e1[1]) * .5f, (e0[2] + e1[2]) * .5f * .999f};
                        seg(em, e0, h, h * .55f, g, g2, 1, 1);
                        seg(em, e1, h, h * .55f, g, g2, 1, 1);
                    }
                }
            }
        }
}
API void finish(F *c, const F *b1, const F *b2, int w, int h, F g1, F g2, F ex, unsigned seed, unsigned char *o) {
#define BI(b, s, x, y, k)                                                                                            \
    ({                                                                                                               \
        F fx = ((x) + .5f) / s - .5f, fy = ((y) + .5f) / s - .5f;                                                    \
        fx = fx < 0 ? 0 : fx;                                                                                        \
        fy = fy < 0 ? 0 : fy;                                                                                        \
        int bw = w / s, bh = h / s;                                                                                  \
        int ix = fx, iy = fy;                                                                                        \
        if (ix > bw - 2)                                                                                             \
            ix = bw - 2;                                                                                             \
        if (iy > bh - 2)                                                                                             \
            iy = bh - 2;                                                                                             \
        fx -= ix;                                                                                                    \
        fy -= iy;                                                                                                    \
        fx = fx > 1 ? 1 : fx;                                                                                        \
        fy = fy > 1 ? 1 : fy;                                                                                        \
        const F *q = b + ((size_t)iy * bw + ix) * 3 + k;                                                             \
        (q[0] * (1 - fx) + q[3] * fx) * (1 - fy) + (q[bw * 3] * (1 - fx) + q[bw * 3 + 3] * fx) * fy;                 \
    })
    for (int y = 0; y < h; y++)
        for (int x = 0; x < w; x++) {
            size_t i = ((size_t)y * w + x) * 3;
            F v[3], mx = 0;
            F dx = (x - w * .5f) / w, dy = (y - h * .5f) / h;
            F vg = 1 - .55f * (dx * dx + dy * dy);
            unsigned s = seed * 73856093u ^ (unsigned)x * 19349663u ^ (unsigned)y * 83492791u;
            s ^= s >> 13;
            s *= 1274126177u;
            s ^= s >> 16;
            F nz = ((s & 1023) / 1023.f - .5f);
            for (int k = 0; k < 3; k++) {
                v[k] = (c[i + k] + g1 * BI(b1, 4, x, y, k) + g2 * BI(b2, 16, x, y, k)) * ex * vg;
                if (v[k] > mx)
                    mx = v[k];
            }
            F m = 1 / (1 + .30f * mx), e = mx > 1.6f ? (mx - 1.6f) * .06f : 0;
            for (int k = 0; k < 3; k++) {
                F q = v[k] * m + e;
                q = q < 0 ? 0 : q;
                q = powf(q, 1 / 2.15f);
                q = q * q * 1.10f * .62f + q * .38f;
                q += nz * .011f;
                o[i + k] = q <= 0 ? 0 : q >= 1 ? 255 : (unsigned char)(q * 255 + .5f);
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
from scipy.interpolate import CubicHermiteSpline, PchipInterpolator
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

W, TOP = (int(a) for a in ARGS[ARGS.index("--draw") + 1 :][:2])        # how big the picture is
S = min(W / 1080, TOP / 1306)
cv2.setNumThreads(1)


# ======================================================================================
#  the flowers
# ======================================================================================
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
step = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
UP = np.array([0, 0, 1.0])

# ---- a spider lily: six florets, thirty-six petals ----------


def floret(k):
    a = k * np.pi / 3 + 0.26
    out = np.array([np.cos(a), np.sin(a), 0])
    axis = unit(out * 0.90 + UP * 0.44)
    side = unit(np.cross(UP, axis))
    return axis, side, np.cross(axis, side)


def stamen(k, j, open=1.0, n=17, wild=0.0):
    axis, side, top = floret(k)
    b = j * np.pi / 3 + 0.5
    away = np.cos(b) * side + np.sin(b) * top
    u = np.linspace(0, 1, n)[:, None]
    long = (2.05 + 0.30 * np.sin(k * 7 + j * 4 + wild)) * open
    return axis * 0.30 + long * (
        axis * (0.86 * u - 0.12 * u * u) + away * 0.20 * np.sin(1.9 * u) + UP * 0.72 * u**2.3
    )


# ======================================================================================
#  the shape of a heart
# ======================================================================================
A3 = lambda *a: np.array(a, float)


def cone(p, a, b, ra, rb):  # a fat finger from a to b
    a, b = A3(*a), A3(*b)
    d = b - a
    t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (
        ra + (rb - ra) * (t * t * (3 - 2 * t) * 0.35 + 0.65 * t)
    )


def egg(p, c, r):
    q = (p - A3(*c)) / A3(*r)
    k = np.linalg.norm(q, axis=-1)
    return (k - 1) * min(r)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def bow(P, n=26):
    P = np.array(P, float)
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 3 * P[0] + 3 * (1 - t) ** 2 * t * P[1] + 3 * (1 - t) * t * t * P[2] + t**3 * P[3]


def pipe(p, line, r, cut=True):  # a round pipe along a line, cut flat at its far end
    if p.ndim == 2 and len(p) < 50:  # a few points: all the pieces of the line at once
        w, r = np.diff(line, axis=0), np.broadcast_to(r, len(line))
        q = p[:, None] - line[:-1]
        t = np.clip((q * w).sum(-1) / (w * w).sum(-1), 0, 1)
        d = np.minimum((np.linalg.norm(q - t[..., None] * w, axis=-1) - (r[:-1] + np.diff(r) * t)).min(1), 9.0)
        return np.maximum(d, (p - line[-1]) @ unit(line[-1] - line[-2])) if cut else d
    d = np.full(p.shape[:-1], 9.0)
    r = np.broadcast_to(r, (len(line),)) if np.ndim(r) == 0 else np.asarray(r)
    for a, b, u, v in zip(line[:-1], line[1:], r[:-1], r[1:]):
        w = b - a
        t = np.clip(((p - a) @ w) / (w @ w), 0, 1)
        d = np.minimum(d, np.linalg.norm(p - a - t[..., None] * w, axis=-1) - (u + (v - u) * t))
    if cut:
        n = unit(line[-1] - line[-2])
        d = np.maximum(d, (p - line[-1]) @ n)
    return d


MX, MY, MZ = -0.03, 0.04, 1.00  # the mouth the blue one grows from
straight = lambda a, b: np.linspace(A3(*a), A3(*b), 6)
AORTA = straight((MX, MY, 0.10), (MX, MY, MZ))
ARCH = bow([(MX + 0.05, MY + 0.02, 0.62), (0.18, 0.10, 1.00), (0.50, 0.26, 0.98), (0.60, 0.36, 0.42)])
LUNG = bow([(0.13, -0.40, 0.20), (0.16, -0.42, 0.56), (0.24, -0.30, 0.76), (0.52, -0.14, 0.86)])
CAVA = bow([(-0.47, 0.02, 0.20), (-0.48, 0.03, 0.50), (-0.47, 0.05, 0.70), (-0.45, 0.05, 0.84)])
LOW = bow([(-0.40, 0.16, -0.10), (-0.44, 0.18, -0.35), (-0.47, 0.18, -0.50), (-0.46, 0.18, -0.70)])
SIDE = [
    straight((0.50, 0.20, 0.36), (0.93, 0.10, 0.47)),
    straight((0.50, 0.24, 0.18), (0.94, 0.18, 0.20)),
    straight((-0.45, 0.24, 0.30), (-0.88, 0.22, 0.38)),
    straight((-0.45, 0.24, 0.12), (-0.87, 0.24, 0.12)),
]
KEEP_BLUE = [LUNG, CAVA, LOW]


def outer(p):
    lv = cone(p, (0.17, 0.08, 0.02), (0.44, -0.08, -0.88), 0.53, 0.19)
    rv = cone(p, (-0.20, -0.12, 0.0), (0.22, -0.17, -0.66), 0.48, 0.24)
    d = smin(lv, rv, 0.055)
    d = smin(d, egg(p, (-0.50, 0.02, 0.24), (0.27, 0.32, 0.34)), 0.07)
    d = smin(d, egg(p, (0.50, -0.02, 0.34), (0.20, 0.27, 0.17)), 0.05)
    d = smin(d, egg(p, (0.02, 0.16, 0.32), (0.52, 0.34, 0.24)), 0.10)
    for l, r, k in (
        (AORTA, 0.185, 0.07),
        (ARCH, 0.145, 0.06),
        (LUNG, 0.148, 0.07),
        (CAVA, 0.125, 0.06),
        (LOW, 0.10, 0.05),
        *[(s, 0.078, 0.05) for s in SIDE],
    ):
        d = smin(d, pipe(p, l, r), k) if k > 0.05 else np.minimum(d, smin(d, pipe(p, l, r), k))
    x = p[..., 0]
    y = p[..., 1]
    z = p[..., 2]
    d = d + 0.010 * np.sin(9 * x + 4 * z) * np.sin(8 * y - 5 * z + 1) * (1 - step(0.2, 0.5, z))
    return np.maximum(d, z - MZ)


ROOM = A3(0.06, 0.03, -0.04)


def inner(p):  # the road down, and the room at its end
    q = (p - ROOM) / A3(0.44, 0.36, 0.44)
    room = (np.linalg.norm(q, axis=-1) - 1) * 0.36
    d = smin(room, pipe(p, np.vstack([AORTA, [[MX, MY, 1.2]]]), 0.145, False), 0.10)
    for l, r in ((LUNG, 0.112), (CAVA, 0.090), (LOW, 0.07), *[(s, 0.052) for s in SIDE]):
        n = unit(l[-1] - l[-2])
        d = np.minimum(d, pipe(p, np.linspace(l[-1] - n * 0.22, l[-1] + n * 0.10, 4), r, False))
    return d


def solid(p):
    return np.maximum(outer(p), -inner(p))


def plant(out):
    """grow the heart: its skin, the flowers on it and the small roads. it takes a few seconds, once"""
    from skimage.measure import marching_cubes

    lo, hi, h = A3(-1.05, -0.85, -1.20), A3(1.10, 0.80, 1.10), 0.0165
    g = [np.arange(a, b, h) for a, b in zip(lo, hi)]
    G = np.stack(np.meshgrid(*g, indexing="ij"), -1)
    D = np.concatenate([solid(G[i : i + 8]) for i in range(0, len(G), 8)]).astype(np.float32)
    v, f, _, _ = marching_cubes(D, 0.0)
    v = v * h + lo
    e = 0.012
    I = np.eye(3) * e

    def grad(F, p):
        return unit(np.stack([F(p + I[k]) - F(p - I[k]) for k in range(3)], -1))

    n = grad(solid, v)
    ins = inner(v) > -0.012
    ins &= outer(v) < -0.01
    # flowers, never too close to each other
    w = np.random.default_rng(11)
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    ar = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    m = 190000
    i = w.choice(len(f), m, p=ar / ar.sum())
    r = w.random((m, 2))
    r[r.sum(1) > 1] = 1 - r[r.sum(1) > 1]
    p = a[i] + (b[i] - a[i]) * r[:, :1] + (c[i] - a[i]) * r[:, 1:]
    pi = (inner(p) > -0.012) & (outer(p) < -0.01)
    blue = np.minimum.reduce([pipe(p, l, 0.0, False) for l in KEEP_BLUE])
    art = np.minimum(pipe(p, AORTA[2:], 0.0, False), pipe(p, ARCH, 0.0, False))
    side = np.minimum.reduce([pipe(p, s[1:], 0.0, False) for s in SIDE])
    kind = np.zeros(m, int)
    kind[(art < 0.215) & (p[:, 2] > 0.42)] = 1
    kind[(blue < 0.185) & ((p[:, 2] > 0.36) | (p[:, 2] < -0.45) & (p[:, 0] < -0.3))] = 2
    kind[(side < 0.10) & (np.abs(p[:, 0]) > 0.68)] = 1
    kind[pi] = 3
    gap = np.where(kind == 0, 0.0365, np.where(kind == 3, 0.038, 0.031))
    tree, free, keep = cKDTree(p), np.ones(m, bool), []
    for j in range(m):
        if free[j]:
            keep.append(j)
            near = np.array(tree.query_ball_point(p[j], 0.038))
            near = near[near > j]
            free[near[((p[near] - p[j]) ** 2).sum(1) < gap[near] ** 2]] = False
    p, kind = p[keep], kind[keep]
    N = grad(solid, p)
    ao = lambda p, n: np.clip(
        0.40 * np.clip(outer(p + n * 0.06) / 0.06, 0, 1)
        + 0.35 * np.clip(outer(p + n * 0.16) / 0.16, 0, 1)
        + 0.25 * np.clip(outer(p + n * 0.34) / 0.34, 0, 1),
        0,
        1,
    )
    # the small roads on the outside: they run down to the tip and split
    lines = []

    seven = np.vstack([np.zeros(3), I, -I])

    def feel(x):  # how far the skin is, and where it looks
        d = outer(x + seven)
        return d[0], unit(d[1:4] - d[4:])

    def drop(x):  # onto the skin
        for _ in range(5):
            d, n = feel(x)
            x = x - n * d
        return x

    def grow(x, d, L, wd, col, dep, rg):
        st = 0.030
        P = [drop(x)]
        W = [wd * 0.3]
        k = int(L / st)
        turn = 0.0
        for s in range(k):
            x = P[-1]
            nn = feel(x)[1]
            turn = turn * 0.82 + rg.normal() * 0.11
            tip = A3(0.42, -0.10, -1.05) - x
            tip = tip - nn * (tip @ nn)
            dd = unit(d - nn * (d @ nn))
            dd = unit(dd + unit(tip) * 0.16)
            sd = np.cross(nn, dd)
            dd = unit(dd + sd * turn)
            y = drop(x + dd * st)
            if y[2] > 0.44 or np.linalg.norm(y - x) > 2.2 * st:
                break
            P.append(y)
            W.append(wd * (1 - 0.78 * (s + 1) / k) * min(1, 0.35 + s * 0.13))
            d = dd
            if dep and s > 1 and s % (4 if dep > 1 else 5) == (1 if dep > 1 else 3) and k - s > 5:
                q = 1 if (s // 4 + dep) % 2 else -1
                an = q * (0.72 + 0.25 * rg.random())
                grow(
                    y,
                    dd * np.cos(an) + sd * np.sin(an),
                    (k - s) * st * (0.50 + 0.35 * rg.random()),
                    W[-1] * 0.60,
                    col,
                    dep - 1,
                    rg,
                )
        if len(P) > 3:
            lines.append((np.array(P), np.array(W), col))

    rg = np.random.default_rng(21)
    grow(A3(0.27, -0.66, 0.18), A3(0.12, 0.0, -1), 1.42, 0.0100, 0, 2, rg)
    grow(A3(0.33, -0.62, 0.16), A3(0.30, 0.1, -1), 1.36, 0.0078, 1, 2, rg)
    grow(A3(-0.22, -0.62, 0.20), A3(-1, 0.2, -0.50), 1.30, 0.0092, 0, 2, rg)
    grow(A3(-0.30, -0.52, 0.08), A3(-0.7, 0.3, -1), 1.15, 0.0072, 1, 2, rg)
    grow(A3(0.02, -0.66, 0.04), A3(-0.25, 0, -1), 0.95, 0.0066, 0, 2, rg)
    grow(A3(0.60, -0.30, 0.12), A3(0.6, 0.4, -0.9), 1.05, 0.0080, 0, 2, rg)
    grow(A3(0.68, -0.12, 0.14), A3(0.5, 0.6, -0.9), 1.0, 0.0066, 1, 2, rg)
    grow(A3(-0.60, -0.24, 0.40), A3(-0.3, 0.2, -1), 0.6, 0.0060, 1, 1, rg)
    grow(A3(0.52, -0.24, 0.46), A3(0.4, -0.1, -1), 0.4, 0.0060, 0, 1, rg)
    grow(A3(-0.10, 0.60, 0.1), A3(0.1, 0.0, -1), 1.2, 0.010, 1, 2, rg)
    grow(A3(0.30, 0.60, 0.1), A3(0.2, 0.0, -1), 1.2, 0.010, 0, 2, rg)
    q = 14
    VP = []
    VA = []
    for P, W_, col in lines:
        s = np.arange(len(P))
        off = grad(outer, P)
        P = P + off * (0.036 + 0.6 * W_[:, None])
        for i0 in range(0, len(P) - 1, 6):
            i1 = min(i0 + 6, len(P) - 1)
            t = np.linspace(i0, i1, q)
            VP.append(np.stack([np.interp(t, s, P[:, k]) for k in range(3)], 1))
            VA.append([W_[i0], W_[i1], col])
    VP, VA = np.array(VP), np.array(VA)
    big = VA[:, 0] > 0.0034
    tr = cKDTree(VP[big].reshape(-1, 3))
    d, j = tr.query(p)
    wd = np.repeat(VA[big, 0], q)[j]
    hide = (kind == 0) & (d < 0.034 + wd * 1.3)
    # gold where the big rooms meet
    seam = np.abs(
        cone(p, (0.17, 0.08, 0.02), (0.44, -0.08, -0.88), 0.53, 0.19)
        - cone(p, (-0.20, -0.12, 0.0), (0.22, -0.17, -0.66), 0.48, 0.24)
    )
    crown = (kind == 0) & (
        np.abs(p[:, 2] - (0.17 + 0.10 * np.sin(p[:, 0] * 2))) < 0.050 + 0.03 * np.sin(p[:, 0] * 17 + p[:, 1] * 9)
    )
    fatw = np.clip((0.050 - seam) / 0.04, 0, 1) * (kind == 0) * step(-0.85, -0.3, p[:, 2])
    fatw = np.maximum(fatw, crown * 0.9) * (w.random(len(p)) < 0.75)
    k = ~hide
    tmp = out.with_name(f"heart-{os.getpid()}.npz")
    np.savez(
        tmp,
        v=v,
        f=f,
        vn=n,
        vin=ins,
        vao=np.where(ins, 1, ao(v, n)),
        p=p[k],
        n=N[k],
        kind=kind[k],
        ao=np.where(kind[k] == 3, 1, ao(p[k], N[k])),
        fat=fatw[k],
        VP=VP,
        VA=VA,
    )
    os.replace(tmp, out)


GROWN = HOME / "lungs.npz"
if not GROWN.exists():
    say("growing the heart and the lungs (once)")
    HOME.mkdir(parents=True, exist_ok=True)
    HEART = HOME / "heart.npz"
    if not HEART.exists():
        plant(HEART)

# ======================================================================================
#  the shape of two lungs, and the roads inside them
# ======================================================================================
A = lambda *a: np.array(a, float)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


smax = lambda a, b, k: -smin(-a, -b, k)
MZ = 1.30
HC = A(0.10, -0.31, -0.26)
HS = 0.44  # the mouth of the windpipe, the heart: where and how big


def lobe(
    p, sd
):  # sd -1: right lung (left in the picture, three parts), +1: the left one (two parts, room for the heart)
    x, y, z = p[..., 0] * sd, p[..., 1], p[..., 2]
    h = np.clip((z + 0.75) / 1.65, 0, 1.1)
    w = mix(0.56, 0.30, h**1.7)
    cx = mix(0.63, 0.40, h**1.5)
    d_ = mix(0.47, 0.30, h**1.8)
    q = np.sqrt(
        ((x - cx) / w) ** 2
        + ((y - 0.04) / d_) ** 2
        + (np.maximum(z - 0.30, 0) / 0.66) ** 2
        + (np.maximum(-0.35 - z, 0) / 0.85) ** 2
    )
    d = (q - 1) * 0.30
    d = smax(d, 0.115 + 0.04 * np.abs(z) - x, 0.07)  # flat towards the middle
    d = smax(d, 0.86 - np.sqrt((x - 0.50) ** 2 + (y - 0.10) ** 2 + (z + 1.62) ** 2) - 0.02, 0.07)  # it sits on a dome
    if sd > 0:
        d = smax(d, 0.40 - np.sqrt((x - 0.10) ** 2 + ((y + 0.32) * 0.85) ** 2 + ((z + 0.30) * 0.82) ** 2), 0.08)
    f = lambda k: np.exp(-((k / 0.022) ** 2)) * 0.045  # the folds between the parts
    d = (
        d + f(z - (0.02 + 0.55 * (y) + 0.10 * x) * 1.0 + 0.12)
        if sd > 0
        else d
        + f(z + 0.30 + 0.55 * y * 1.0 - 0.16 * (x - 0.6))
        + f(z - 0.20 - 0.10 * (x - 0.6)) * step(0.05, -0.05, y)
    )
    return d


lungs = lambda p: np.minimum(lobe(p, -1), lobe(p, 1))


def pipe(p):
    r = np.hypot(p[..., 0], p[..., 1] - 0.02)
    z = p[..., 2]
    return np.maximum(np.maximum(r - 0.128 - 0.006 * np.cos(z * 2 * np.pi / 0.088), z - MZ), 0.46 - z)


def mesh(fn, lo, hi, h):
    g = [np.arange(a, b, h) for a, b in zip(lo, hi)]
    D = fn(np.stack(np.meshgrid(*g, indexing="ij"), -1)).astype(np.float32)
    v, f, _, _ = marching_cubes(D, 0.0)
    v = v * h + A(*lo)
    n = unit(np.stack([fn(v + e) - fn(v - e) for e in np.eye(3) * h * 0.6], -1))
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    if (np.cross(b - a, c - a) * n[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    return v, np.ascontiguousarray(f, np.int32), n


def on(v, f, n, seed):
    g = np.random.default_rng(seed)
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    m = np.cross(b - a, c - a)
    ar = np.linalg.norm(m, axis=1)
    N = n * 12
    k = g.choice(len(f), N, p=ar / ar.sum())
    u = g.random((N, 2))
    u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
    p = a[k] + (b - a)[k] * u[:, :1] + (c - a)[k] * u[:, 1:]
    gap = np.sqrt(ar.sum() / 2 / n) * 0.80
    t = cKDTree(p)
    keep = np.ones(N, bool)
    for i in range(N):
        if keep[i]:
            for j in t.query_ball_point(p[i], gap):
                if j > i:
                    keep[j] = False
    return p[keep][:n], unit(m[k])[keep][:n], ar.sum() / 2


def ao(fn, p, n):
    return np.clip(
        sum(k * np.clip(fn(p + n * a) / a, 0, 1) for k, a in zip((0.40, 0.35, 0.25), (0.06, 0.16, 0.34))), 0, 1
    )


C0 = A(0, 0.02, 0.47)


def herm(a, b, da, db, q=9):
    t = np.linspace(0, 1, q)[:, None]
    return (
        (2 * t**3 - 3 * t * t + 1) * a
        + (t**3 - 2 * t * t + t) * da
        + (3 * t * t - 2 * t**3) * b
        + (t**3 - t * t) * db
    )


EDGE = []
STEM = []  # points, width at both ends, way from the heart at both ends


def grow(node, d, idx, P, l0, total, g, dep):
    q = P[idx]
    c = q.mean(0)
    n = len(idx)
    if n <= 6:
        for i in idx:
            e = P[i] - node
            le = np.linalg.norm(e)
            STEM.append((i, herm(node, P[i], d * le * 0.7, unit(NORM[i]) * le * 0.7, 6), l0, l0 + le))
        return
    f = 0.30 if dep == 0 else 0.46
    to = node + (c - node) * f + g.normal(size=3) * 0.02 * min(1, n / 60)
    e = to - node
    le = np.linalg.norm(e)
    out = unit(unit(e) + 0.35 * d)
    w = lambda m: 0.0021 + 0.034 * (m / total) ** 0.44
    r = q - to
    u, s, vt = np.linalg.svd(r - r.mean(0), full_matrices=False)
    side = (r @ vt[0]) > np.median(r @ vt[0])
    EDGE.append((herm(node, to, d * le * 0.9, out * le * 0.9), w(n), w(n / 2), l0, l0 + le))
    for s_ in (side, ~side):
        if s_.any():
            grow(to, out, idx[s_], P, l0 + le, total, g, dep + 1)


if not GROWN.exists():  # one road leaves the heart, and it splits until there is a flower at every end
    P = []
    N = []
    K = []
    lo, hi = (-1.35, -0.62, -1.25), (1.35, 0.70, 1.10)
    out = {}
    for sd in (-1, 1):
        v, f, n = mesh(lambda p: lobe(p, sd), lo, hi, 0.022)
        p, nn, ar = on(v, f, 2550, 5 + sd)
        P.append(p)
        N.append(nn)
        K.append(np.full(len(p), 0 if sd < 0 else 1))
        out[f"v{sd}"], out[f"f{sd}"], out[f"n{sd}"] = v, f, n
    v, f, n = mesh(pipe, (-0.2, -0.2, 0.42), (0.2, 0.24, 1.36), 0.012)
    p, nn, ar = on(v, f, 900, 9)
    k = (nn[:, 2] < 0.5) & (nn[:, 2] > -0.5)
    P.append(p[k])
    N.append(nn[k])
    K.append(np.full(k.sum(), 2))
    P, N, K = np.concatenate(P), np.concatenate(N), np.concatenate(K)
    NORM = N
    every = lambda p: np.minimum(lungs(p), pipe(p))
    AO = ao(every, P, N)
    g = np.random.default_rng(3)
    LEN = np.zeros(len(P))
    LH = 0.36
    for sd, k_ in ((-1, 0), (1, 1)):
        idx = np.flatnonzero(K == k_)
        hil = A(sd * 0.30, 0.03, 0.20 if sd < 0 else 0.16)
        d = unit(A(sd * 0.9, 0, -0.45))
        le = np.linalg.norm(hil - C0)
        EDGE.append((herm(C0, hil, A(sd * 0.10, 0, -0.28), d * 0.30), 0.040, 0.036, LH, LH + le))
        grow(hil, d, idx, P, LH + le, len(idx), g, 0)
    for i, _, _, l1 in STEM:
        LEN[i] = l1
    LEN[K == 2] = LH + (P[K == 2][:, 2] - 0.47) * 1.1
    # from the heart up to where the windpipe splits: two roads
    top = HC + A(-0.03, 0.02, 0.36)
    for dx in (-0.05, 0.045):
        EDGE.append(
            (
                herm(top + A(dx, 0, -0.06), C0 + A(dx * 0.5, 0, 0.02), A(dx * 2, -0.10, 0.35), A(-dx, 0.05, 0.30)),
                0.020,
                0.022,
                0.0,
                LH,
            )
        )
    HV = np.load(HEART)
    hv, hf, hn = HV["v"], HV["f"], HV["vn"]
    kk = ~HV["vin"]
    hf = hf[kk[hf].all(1)]
    hp, hN, _ = on(hv, hf, 2500, 4)
    t = cKDTree(HV["p"])
    j = t.query(hp)[1]
    out.update(
        P=P,
        N=N,
        K=K,
        AO=AO,
        LEN=LEN,
        EP=np.array([e[0] for e in EDGE]),
        EA=np.array([e[1:] for e in EDGE]),
        SI=np.array([s[0] for s in STEM]),
        SP=np.array([s[1] for s in STEM]),
        SL=np.array([s[2:] for s in STEM]),
        HP=hp * HS + HC,
        HN=hN,
        HA=HV["ao"][j],
        HK=HV["kind"][j],
        HF=hf,
        HGV=hv * HS + HC,
        HGN=hn,
        HGA=HV["vao"],
        HVP=HV["VP"] * HS + HC,
        HVT=HV["VA"],
    )
    part = HOME / f"lungs-{os.getpid()}.npz"
    np.savez(part, **out)
    os.replace(part, GROWN)


# ======================================================================================
#  the scene
# ======================================================================================
C32 = lambda a: np.ascontiguousarray(a, np.float32)
ge = np.random.default_rng(5)
lib = painter()
c_ = lambda a: a.ctypes.data_as(ctypes.c_void_p)
cf = ctypes.c_float
VA, BL = 12, 32
P = np.zeros((VA, BL, 36, 25, 9), np.float32)
Q = np.zeros((VA, BL, 36, 17, 3), np.float32)


def lily(i, o, v, n=25):  # softer curl: a star of petals, not a ball
    k, j = i // 6, i % 6
    ax, sd, tp = floret(k)
    w = np.random.default_rng(500 + v * 40 + i)
    b = j * np.pi / 3 + 0.30 * (k % 2) + 0.18 * w.normal()
    aw = np.cos(b) * sd + np.sin(b) * tp
    u = np.linspace(0, 1, n)[:, None]
    turn = (2.45 + 0.40 * w.normal() * 0.7) * o * u**1.05
    al = ax * np.cos(turn) + aw * np.sin(turn)
    p = ax * 0.26 + np.cumsum(al, 0) * (1.62 + 0.16 * w.normal()) * mix(0.5, 1, o) / n
    f = ax * np.sin(turn) - aw * np.cos(turn)
    return p, f, np.cross(al, f) * 0.125 * np.sin(np.pi * (0.04 + 0.95 * u)) ** 0.72 * mix(0.35, 1, o)


for v in range(6):
    for b in range(BL):
        o = 0.10 + 0.90 * (b / (BL - 1)) ** 0.8
        for i in range(36):
            p, n, w = lily(i, o, v)
            P[v, b, i] = np.concatenate([p, n, w], 1)
            Q[v, b, i] = stamen(i // 6, i % 6, max(o, 0.12) ** 1.2, 17, v * 2.3)
lib.init(c_(P), c_(Q))


def about(a):
    c, s = np.cos(a), np.sin(a)
    z = 0 * a
    return np.stack([np.stack([c, -s, z], -1), np.stack([s, c, z], -1), np.stack([z, z, z + 1], -1)], -2)


Q0 = Q[:6].copy()
for v in range(6):  # shorter threads: here the petals must be seen
    r_ = Q0[v][:, :, :1]
    Q[v] = r_ + (Q0[v] - r_) * 0.56
lib.init(c_(P), c_(Q))


def crown(layer, ring, op):  # the blue one: petals that let go and bend all the way back
    p = np.zeros((36, 25, 9), np.float32)
    q = np.zeros((36, 17, 3), np.float32)
    w = np.random.default_rng(170 + layer)
    u = np.linspace(0, 1, 25)
    t = np.linspace(0, 1, 17)
    A0, TN, LN, WD = ((62, 3.35, 1.62, 0.105), (74, 3.05, 1.72, 0.098), (84, 2.55, 1.62, 0.086))[layer]
    op2 = step(0, 1, op)
    for i in range(36):
        a = (i + (0, 0.5, 0.25)[layer] + 0.22 * w.normal()) * np.pi / 18
        out = np.array([np.cos(a), np.sin(a), 0])
        sd = np.array([-np.sin(a), np.cos(a), 0])
        L = LN * (0.86 + 0.26 * w.random()) * mix(0.55, 1, op2)
        al = (
            np.radians(mix(88, A0 + 5 * w.normal(), op2))
            - TN * (0.88 + 0.22 * w.random()) * mix(0.05, 1, op2) * u**1.55
        )
        b = 0.16 * w.normal() * np.sin(np.pi * u * 0.9) * L * 0.5
        dx = np.cos(al) * L / 24
        dz = np.sin(al) * L / 24
        r = ring + np.r_[0, np.cumsum(dx)[:-1]]
        z = np.r_[0, np.cumsum(dz)[:-1]]
        c = out * r[:, None] + UP * z[:, None] + sd * b[:, None]
        d = unit(np.gradient(c, axis=0))
        f = unit(np.cross(d, sd))
        wd = WD * (0.85 + 0.3 * w.random()) * np.sin(np.pi * (0.07 + 0.925 * u)) ** 0.70 * mix(0.55, 1, op2)
        p[i] = np.concatenate([c, f, sd * wd[:, None]], 1)
        a += 0.05 * w.normal()
        out = np.array([np.cos(a), np.sin(a), 0])
        L = (2.15 + 0.75 * w.random()) * mix(0.30, 1, op2)
        e0, e1 = np.radians((30, 46, 62)[layer] + 7 * w.normal()), np.radians((78, 82, 86)[layer] + 6 * w.normal())
        al = mix(np.radians(87), e0 + (e1 - e0) * t**1.15, op2)
        q[i] = (
            out * (ring + np.r_[0, np.cumsum(np.cos(al) * L / 16)[:-1]])[:, None]
            + UP * np.r_[0, np.cumsum(np.sin(al) * L / 16)[:-1]][:, None]
        )
    return p, q


# ---- the lungs ----------------------------------------------
Z = np.load(GROWN)
PP, NN, KI, AO, LEN = [Z[k] for k in ("P", "N", "K", "AO", "LEN")]
n_ = len(PP)
rr = ge.random((n_, 8))
SMALL = 1 / 24
MOUTH = np.array([0, 0.02, MZ])
DEEP = 1.00
AN = HC + np.array([-0.02, 0, 0.05])
PLACE = MOUTH - UP * DEEP - AN * SMALL
MID = np.array([0, -0.05, 0.33])
HIL = np.array([[-0.30, 0.03, 0.20], [0.30, 0.03, 0.16], [0, 0.02, 0.6]])[KI]
KEY = unit(np.array([-0.50, -0.62, 0.62]))
RIM = unit(np.array([0.85, 0.30, 0.25]))


def shine(n, ao):
    l = np.clip(n @ KEY, 0, 1)
    return np.clip(
        (0.16 + 0.86 * l**1.3 + 0.18 * np.clip(-n[:, 1], 0, 1)) * (0.12 + 0.88 * ao**1.35), 0, 1
    ), np.clip(n @ RIM, 0, 1) ** 2 * (0.25 + 0.75 * ao)


def ramp(R, s):
    s = np.clip(s, 0, 1) * 2
    i = np.minimum(s.astype(int), 1)
    f = (s - i)[:, None, None]
    return R[i] * (1 - f) + R[i + 1] * f


BLUE = np.array([[0.006, 0.018, 0.34], [0.070, 0.27, 1.75], [0.55, 0.92, 2.0]])
WHITE = np.array([[0.070, 0.085, 0.15], [0.78, 0.90, 1.22], [1.25, 1.30, 1.50]])
RED = np.array(
    [
        [[0.040, 0.000, 0.004], [0.30, 0.002, 0.014], [0.55, 0.03, 0.03]],
        [[0.10, 0.0008, 0.006], [0.88, 0.008, 0.034], [1.40, 0.085, 0.085]],
        [[0.24, 0.002, 0.011], [1.52, 0.026, 0.060], [1.95, 0.27, 0.21]],
    ]
)
ROSE = np.array(
    [
        [[0.050, 0.000, 0.006], [0.34, 0.004, 0.030], [0.60, 0.05, 0.06]],
        [[0.14, 0.003, 0.014], [1.15, 0.055, 0.11], [1.6, 0.35, 0.30]],
        [[0.26, 0.010, 0.03], [1.75, 0.20, 0.24], [2.0, 0.85, 0.65]],
    ]
)
BLU = np.array(
    [
        [[0.001, 0.003, 0.050], [0.006, 0.020, 0.26], [0.03, 0.06, 0.40]],
        [[0.004, 0.014, 0.22], [0.030, 0.13, 1.10], [0.22, 0.42, 1.45]],
        [[0.012, 0.05, 0.55], [0.12, 0.46, 2.1], [0.85, 1.25, 2.3]],
    ]
)
SH, RI = shine(NN, AO)
TIP = (rr[:, 7] > 0.955) & (SH > 0.34)
ring = 0.5 + 0.5 * np.cos((PP[:, 2] - MZ) * 2 * np.pi / 0.088)
COL = np.where(
    (KI == 2)[:, None, None],
    ramp(ROSE, SH * (0.35 + 0.65 * ring)) * (0.5 + 0.5 * ring)[:, None, None]
    + WHITE[None] * (0.30 * ring * SH)[:, None, None],
    ramp(RED, SH),
)
COL = np.where(
    (TIP & (KI < 2))[:, None, None],
    np.array([[0.16, 0.10, 0.15], [1.10, 0.86, 1.05], [1.7, 1.5, 1.7]])[None] * (0.35 + 1.05 * SH)[:, None, None],
    COL,
)
COL = COL + np.array([[0.01, 0.01, 0.06], [0.10, 0.12, 0.75], [0.25, 0.35, 1.1]])[None] * RI[:, None, None]
GAIN = (0.08 + 0.95 * SH + 0.30 * RI) * (0.40 + 1.10 * rr[:, 6] ** 1.5)
GAIN = np.where(TIP & (KI < 2), 0.75 + 0.55 * SH, GAIN)
SZ = np.where(KI < 2, 0.0325, 0.0200) * (0.82 + 0.42 * rr[:, 2])


def turnto(g):
    a = np.where(np.abs(g[:, 2:3]) < 0.9, np.array([[0, 0, 1.0]]), np.array([[1.0, 0, 0]]))
    x = unit(np.cross(a, g))
    y = np.cross(g, x)
    return np.stack([x, y, g], -1)


TU = turnto(unit(NN + 0.20 * ge.normal(size=(n_, 3)))) @ about(rr[:, 0] * 6.283)
# the heart that everybody knows, now blue
HP, HN, HA, HK = Z["HP"], Z["HN"], Z["HA"], Z["HK"]
m_h = len(HP)
hr = ge.random((m_h, 6))
hs, hri = shine(HN, HA)
HT = turnto(unit(HN + 0.18 * ge.normal(size=(m_h, 3)))) @ about(hr[:, 0] * 6.283)
HCOL = ramp(BLU, np.clip(hs * 1.15 + 0.10, 0, 1)) + BLU[2][None] * (0.30 * hri)[:, None, None]
HCOL = np.where((HK == 2)[:, None, None], HCOL * np.array([1.9, 0.8, 0.9]), HCOL)
HSZ = 0.0128 * (0.85 + 0.35 * hr[:, 1])
HV, HVN, HVA, HF = Z["HGV"], Z["HGN"], Z["HGA"], np.ascontiguousarray(Z["HF"], np.int32)
hgs, _ = shine(HVN, HVA)
# the wall of the windpipe and of the dark room under it
gw = np.random.default_rng(8)
w1 = gw.random((620, 2))
w2 = unit(gw.normal(size=(1500, 3)))
RM = 0.34
w2 = w2[(w2[:, 2] < 0.90)]
zw = MZ - 0.03 - w1[:, 0] * (DEEP - RM * 0.80 - 0.10)
aw = w1[:, 1] * 2 * np.pi
WP = np.concatenate(
    [np.stack([0.100 * np.cos(aw), 0.02 + 0.100 * np.sin(aw), zw], 1), MOUTH - UP * DEEP + UP * 0.02 + w2 * RM]
)
WN = np.concatenate([np.stack([-np.cos(aw), -np.sin(aw), 0 * aw + 0.35], 1), -w2])
nw = len(WP)
wr = gw.random((nw, 5))
WT = turnto(unit(WN + 0.25 * gw.normal(size=(nw, 3)))) @ about(wr[:, 0] * 6.283)
# ---- lub, dub. and a breath ---------------------------------
BEATS = 10
BREATHS = 3


def squeeze(ph):
    ph = np.asarray(ph) % 1.0
    g = lambda c, w: sum(np.exp(-(((ph - c + k) / w) ** 2)) for k in (-1, 0, 1))
    return g(0.12, 0.075) + 0.50 * g(0.36, 0.075)


def breath(t, lag=0.0):
    x = np.cos(2 * np.pi * (BREATHS * t - lag))
    return 0.5 + 0.5 * (x + 0.12 * (1 - x * x))  # 1 full, 0 empty


def beat(p, t):
    q = (p - HC) / HS
    c = squeeze(t * BEATS - 0.10 * np.clip(1 - q[:, 2], 0, 2))[:, None] * (1 - step(0.30, 0.62, q[:, 2]))[:, None]
    return HC + (p - HC) * (1 - np.array([0.080, 0.080, 0.036]) * c)


def swell(p, t, h=HIL, k=None):  # they grow to the sides, to the front and down, the windpipe does not
    b = breath(t) - 0.5
    k = (np.abs(h[:, :1]) > 0.1) if k is None else k
    return h + (p - h) * (1 + np.array([0.115, 0.150, 0.080]) * b * k) - UP * (0.035 * b) * k


def swell_all(p, t):
    x = p[:, :1]
    k = step(0.12, 0.40, np.abs(x))
    h = np.concatenate([np.sign(x) * 0.30, 0 * x + 0.03, 0 * x + 0.18], 1)
    return swell(p, t, h, k)


# ---- the way ------------------------------------------------
H0 = 4.30
TB = 0.235
E0 = 5.0
r1 = lambda h: (h + DEEP) / SMALL
VV = 0.75
k0 = np.array([0, 0.09, 0.165, TB])
v0 = np.log([H0, 3.80, 2.10, 0.80])
kt = np.array([TB, 0.30, 0.375, 0.45, 0.55, 0.70, 0.86, 1.0])
kr = np.log([r1(0.80), r1(0.0), 10.5, 4.6, 3.35, 3.85, 4.32, H0])
s1 = PchipInterpolator(kt, kr).derivative()(kt)
s1[-1] = -VV / H0
s0 = PchipInterpolator(k0, v0).derivative()(k0)
s0[0] = -VV / H0
s0[-1] = s1[0] * r1(0.80) * SMALL / 0.80
RH0, RH1 = CubicHermiteSpline(k0, v0, s0), CubicHermiteSpline(kt, kr, s1)
ELV = PchipInterpolator(
    [0, 0.035, 0.080, 0.145, 0.215, 0.36, 0.44, 0.54, 0.68, 0.84, 1.0],
    np.radians([E0, 6.2, 15, 56, 90, 90, 58, 14, 4, 3, E0]),
)
AZM = PchipInterpolator([0, 0.12, 0.26, 0.42, 0.56, 0.72, 0.88, 1.0], np.radians([-7, -10, 6, 34, 30, 14, -4, -7]))


def path(t):
    first = t < TB
    p = float(np.exp((RH0 if first else RH1)(t)))
    e, a = float(ELV(t)), float(AZM(t))
    d = np.array([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)])
    r = np.array([np.cos(a), np.sin(a), 0])
    if first:
        k = float(step(0, 0.19, t))
        L = MID * (1 - k) + MOUTH * k
        return (L + d * p - PLACE) / SMALL, np.stack([r, np.cross(d, r), d]), p, True
    k = float(1 - step(0.44, 0.74, t))
    L = MID * (1 - k) + AN * k
    return L + d * p, np.stack([r, np.cross(d, r), d]), p, False


BLUM = np.array([[0.55, 0.62, 0.80], [0.95, 1.0, 1.0], [1.6, 2.3, 1.12]])


def front(tau):
    return 2.75 * np.maximum((tau - 0.47) / 0.335, 0) ** 1.12 - 0.02  # how far the way has grown


def bloom(tau, l):
    x = (front(tau) - l - 0.03) / 0.42
    return step(0, 1, x), np.exp(-(((x - 0.45) / 0.42) ** 2)) * (x > -1)


EP, EA = Z["EP"], Z["EA"]
TB_ = []
gt = np.random.default_rng(12)
for e in np.flatnonzero(EA[:, 0] > 0.0095):
    q, (w0, w1, l0, l1) = EP[e], EA[e]
    le = np.linalg.norm(np.diff(q, axis=0), axis=1).sum()
    m = max(3, int(2 * np.pi * (w0 + w1) / 2 * le / (0.0118**2) * 0.95))
    u = (np.arange(m) + gt.random(m)) / m
    a = np.arange(m) * 2.39996 + gt.random(m) * 0.7
    j = u * (len(q) - 1)
    i = np.minimum(j.astype(int), len(q) - 2)
    f = (j - i)[:, None]
    p = q[i] * (1 - f) + q[i + 1] * f
    d = unit(q[i + 1] - q[i])
    x = unit(np.cross(d, np.array([0.13, 1, 0.21])))
    y = np.cross(d, x)
    n = x * np.cos(a)[:, None] + y * np.sin(a)[:, None]
    TB_.append(
        np.concatenate(
            [
                p + n * (mix(w0, w1, u) * 0.92)[:, None],
                n,
                (l0 + (l1 - l0) * u)[:, None],
                mix(w0, w1, u)[:, None],
                np.full((m, 1), e),
            ],
            1,
        )
    )
TB_ = np.concatenate(TB_)
tn = len(TB_)
tr_ = gt.random((tn, 5))
TT = turnto(unit(TB_[:, 3:6] + 0.2 * gt.normal(size=(tn, 3)))) @ about(tr_[:, 0] * 6.283)
tsh, tri = shine(TB_[:, 3:6], np.full(tn, 0.72))
TCOL = ramp(BLU, np.clip(tsh * 1.1 + 0.12, 0, 1)) + BLU[2][None] * (0.25 * tri)[:, None, None]
NEAR = np.isin(TB_[:, 8].astype(int), np.flatnonzero(EA[:, 2] < 0.40))


def twigs(tau, t, s, o, fade, out, low):  # the thick branches are made of them as well
    x = front(tau) - TB_[:, 6]
    lit = step(0, 0.09, x)
    k = np.flatnonzero((lit > 0.02) & (~NEAR | (low > 0.02)))
    if not len(k) or fade <= 0:
        return
    q = TB_[k]
    x, lit = x[k], lit[k] * np.where(NEAR[k], low, 1.0)
    n = len(k)
    hot = np.exp(-(((x - 0.05) / 0.13) ** 2))
    pu = squeeze(t * BEATS - 0.55 * q[:, 6])
    I = np.zeros((n, 30))
    I[:, :3] = (
        swell_all(q[:, :3] - q[:, 3:6] * (q[:, 7] * 0.92 * (1 - np.sqrt(step(0, 0.075, x))))[:, None], t) * s + o
    )
    I[:, 3:12] = TT[k].reshape(n, 9)
    I[:, 12] = np.minimum(0.0118, 0.0045 + 0.30 * q[:, 7]) * (0.8 + 0.45 * tr_[k, 1]) * s * np.sqrt(lit)
    I[:, 13] = (tr_[k, 2] * 6).astype(int)
    I[:, 14] = 0.75
    I[:, 15:24] = (TCOL[k] + WHITE[None] * (hot * 0.55)[:, None, None]).reshape(n, 9)
    I[:, 24] = (0.26 + 1.0 * tsh[k]) * (0.80 + 0.75 * pu) * (1 + 1.2 * hot)
    I[:, 25] = (0.2 + 0.9 * (tr_[k, 3] > 0.7)) * (0.6 + 0.7 * pu) + 1.2 * hot
    I[:, 28] = fade
    I[:, 29] = tr_[k, 4] * 6.28
    out["I"].append(I)


def tree(tau, t, s, o, fade, out, low=1.0):
    x = front(tau)
    if x <= 0 or fade <= 0:
        return
    b = float(breath(t))
    for q, w0, w1, l0, l1, cap in (
        (Z["EP"], Z["EA"][:, 0], Z["EA"][:, 1], Z["EA"][:, 2], Z["EA"][:, 3], 1),
        (Z["SP"], np.full(len(Z["SP"]), 0.0021), np.full(len(Z["SP"]), 0.0015), Z["SL"][:, 0], Z["SL"][:, 1], 0),
    ):
        u = np.clip((x - np.where(w0 > 0.0095, 0.03 + 2.2 * w0, 0.0) - l0) / (l1 - l0), 0, 1)
        k = np.flatnonzero((u > 0) & ((low > 0.5) | (l0 > 0.40)))
        q, w0, w1, l0, l1, u = q[k], w0[k], w1[k], l0[k], l1[k], u[k]
        n, m = q.shape[:2]
        if not n:
            return
        j = u[:, None] * np.linspace(0, 1, m)[None] * (m - 1)
        i = np.minimum(j.astype(int), m - 2)
        f = (j - i)[..., None]
        r = np.arange(n)[:, None]
        q = q[r, i] * (1 - f) + q[r, i + 1] * f
        lm = (l0 + l1) / 2
        hot = np.exp(-(((x - lm) / 0.16) ** 2))
        pu = squeeze(t * BEATS - 0.55 * lm)
        old = step(0.2, 1.2, x - lm)
        A = np.zeros((n, 10))
        A[:, 0] = w0 * s
        A[:, 1] = mix(w0, w1, u) * s
        c = (np.array([0.030, 0.13, 0.85]) if cap else np.array([0.040, 0.10, 0.62]))[None] * (
            (1.15 + 1.35 * pu) * (1 - 0.40 * old * b)
        )[:, None] + np.array([0.30, 0.75, 1.6])[None] * (hot * 1.5)[:, None]
        c = c * np.where(w0 > 0.0095, 0.30, 1.0)[:, None]
        A[:, 2:5] = c * 0.85
        A[:, 5:8] = c * 1.15
        A[:, 9] = fade
        out["H"].append((swell_all(q.reshape(-1, 3), t).reshape(q.shape) * s + o, A))


def level(m, t, out):  # m=0: the lungs around us, m=1: the ones that wait
    tau = t + 1 - m
    s = SMALL ** (m - 1.0)
    o = -PLACE / SMALL if m == 0 else np.zeros(3)
    fade = float(t < 0.45) if m == 0 else 1.0
    eye = EYE[0]
    if fade <= 0:
        return
    inn = m == 0 and t > 0.292
    br = float(breath(t))
    if not inn:  # red ones
        lit, fr = bloom(tau, LEN + 0.12 * (rr[:, 3] - 0.5))
        fr = fr * (m == 1)
        k = np.nonzero(lit > 0.02)[0]
        if len(k):
            lit, fr = lit[k], fr[k]
            n = len(k)
            b = breath(t, 0.05 * LEN[k] * 0 + 0.045 * rr[k, 1])
            wv = 0.05 * np.sin(2 * np.pi * t * (1 + np.floor(rr[k, 3] * 2)) + rr[k, 4] * 6.28)
            T = TU[k] @ (
                np.eye(3)
                + np.stack(
                    [
                        np.stack([0 * wv, 0 * wv, wv], -1),
                        np.stack([0 * wv, 0 * wv, 0.6 * wv], -1),
                        np.stack([-wv, -0.6 * wv, 0 * wv], -1),
                    ],
                    -2,
                )
            )
            tr = KI[k] == 2
            op = np.where(tr, 0.55 + 0.30 * b, 0.16 + 0.68 * b**1.15)
            I = np.zeros((n, 30))
            pu = squeeze(t * BEATS - 0.55 * LEN[k])
            sz = SZ[k] * np.where(tr, 1, 0.74 + 0.34 * b)
            I[:, :3] = swell(PP[k] + NN[k] * (sz * (0.3 + 1.1 * rr[k, 1] * b))[:, None], t, HIL[k]) * s + o
            I[:, 3:12] = T.reshape(n, 9)
            I[:, 12] = sz * s * np.sqrt(lit)
            I[:, 13] = (rr[k, 5] * 6).astype(int)
            I[:, 14] = np.clip(op * step(0.1, 1.0, lit), 0.03, 1)
            I[:, 15:24] = (COL[k] * lit[:, None, None] + BLUE[None] * (fr * 0.45)[:, None, None]).reshape(n, 9)
            I[:, 24] = GAIN[k] * (lit * (0.60 + 0.42 * b) + 0.9 * fr)
            I[:, 25] = (0.20 + 1.0 * SH[k] + 1.8 * (rr[k, 5] > 0.75)) * lit * (0.35 + 0.75 * b) + 1.5 * fr
            I[:, 28] = fade
            I[:, 29] = rr[k, 4] * 6.28
            out["I"].append(I)
        low = 1.0 if m else float(1 - step(0.13, 0.19, t))
        tree(tau, t, s, o, fade, out, low)
        twigs(tau, t, s, o, fade, out, low)
        # the blue heart. it is the first thing you see, and the last
        dim = float(mix(0.55, 1, step(0.05, 0.20, t))) if m == 1 else 1.0
        p_ = squeeze(t * BEATS - 0.10 * np.clip(1 - (HP[:, 2] - HC[2]) / HS, 0, 2))
        alone = 1 - step(0.3, 1.4, front(tau))
        I = np.zeros((m_h, 30))
        I[:, :3] = beat(HP + HN * (HSZ * 0.8)[:, None], t) * s + o
        I[:, 3:12] = HT.reshape(m_h, 9)
        I[:, 12] = HSZ * s
        I[:, 13] = (hr[:, 2] * 6).astype(int)
        I[:, 14] = 0.72
        I[:, 15:24] = HCOL.reshape(m_h, 9)
        I[:, 24] = (
            (0.12 + 1.05 * hs) * (0.42 + 0.95 * hr[:, 5] ** 1.4) * (0.85 + 0.75 * p_) * (1 + 0.25 * alone) * dim
        )
        I[:, 25] = (0.2 + 0.9 * (hr[:, 3] > 0.7)) * (0.6 + 0.7 * p_) * dim
        I[:, 28] = fade
        I[:, 29] = hr[:, 4] * 6.28
        out["I"].append(I)
        out["G"].append(
            (
                beat(HV, t) * s + o,
                np.array([0.0015, 0.006, 0.045]) * (0.3 + 1.2 * hgs[:, None]) * (0.8 + 0.6 * squeeze(t * BEATS)) * dim
                + NIGHT,
                HF,
            )
        )
        # the flower that grows out of it
        op = 1.0 if m == 0 else float(step(0.735, 0.90, tau))
        if op > 0:
            pb = float(squeeze(t * BEATS - 0.35))
            mo = MOUTH * s + o
            for q in range(3):
                v = 6 + q + 3 * (m == 0)
                a, b = crown(q, 0.52, op * (0.80 + 0.13 * br + 0.05 * pb))
                sc = mix(0.30, 1, op)
                a, b = C32(a), C32(b)
                lib.setv(v, 0, c_(a), c_(b))
                J = np.zeros((1, 30))
                J[0, :3] = mo - UP * 0.02 * s
                J[0, 3:12] = np.eye(3).ravel()
                J[0, 12] = 0.200 * s * sc
                J[0, 13] = v
                J[0, 15:24] = (BLUE * BLUM[q]).ravel()
                J[0, 24] = (0.80, 0.95, 1.2)[q] * (1 + 0.35 * pb)
                J[0, 25] = (0.2, 0.7, 1.1)[q] * op
                J[0, 28] = fade
                out["I"].append(J)
    if m == 0 and t > 0.10:  # inside
        near = np.linalg.norm(WP - (MOUTH - UP * DEEP), axis=1)
        on = float(step(0.10, 0.20, t))
        pu = squeeze(t * BEATS - 0.3 * near)
        I = np.zeros((nw, 30))
        I[:, :3] = WP * s + o
        d = np.linalg.norm(I[:, :3] - eye, axis=1)
        I[:, 3:12] = WT.reshape(nw, 9)
        I[:, 12] = np.where(np.arange(nw) < len(zw), 0.0165, 0.0225) * (0.8 + 0.5 * wr[:, 1]) * s
        I[:, 13] = (wr[:, 2] * 6).astype(int)
        I[:, 14] = 0.9
        li = 1 / (1 + (near / 0.20) ** 2) * (0.5 + 0.9 * pu)
        I[:, 15:24] = (
            (RED[1] * 1.25)[None] * ((0.45 + 0.75 * wr[:, 3] ** 1.5) * (0.9 + 0.65 * pu))[:, None, None]
            + BLUE[None] * (li * 0.85)[:, None, None]
        ).reshape(nw, 9)
        I[:, 24] = 0.74 * on
        I[:, 25] = (0.4 + 1.2 * (wr[:, 4] > 0.7)) * on
        I[:, 28] = fade * on * np.exp(-d / 11.0)
        I[:, 29] = wr[:, 4] * 6.28
        out["I"].append(I)
        q = DP[:130]
        z = MZ - 0.02 - ((q[:, 2] + 2 * t) % 1.0) * 1.0
        rad = 0.030 + 0.055 * np.sqrt(q[:, 0])
        an = q[:, 1] * 6.283 + 2.5 * z
        J = np.zeros((130, 30))
        J[:, :3] = np.stack([rad * np.cos(an), 0.02 + rad * np.sin(an), z], 1) * s + o
        if t > 0.36:  # nobody stands in front of the blue one
            ax = unit(AN - eye)
            v = J[:, :3] - eye
            al = v @ ax
            la = v - al[:, None] * ax
            ln = np.linalg.norm(la, axis=1)[:, None]
            J[:, :3] = (
                eye
                + al[:, None] * ax
                + la
                / np.maximum(ln, 1e-6)
                * np.sqrt(ln**2 + ((np.clip(al, 0, 99)[:, None] * 0.17 + 0.55) * step(0.36, 0.40, t)) ** 2)
            )
        J[:, 3:12] = turnto(
            unit(np.stack([np.cos(6.283 * (q[:, 3] + t)), np.sin(6.283 * (q[:, 4] + t)), 0.4 + 0 * z], 1))
        ).reshape(130, 9)
        J[:, 12] = 0.0060 * (0.6 + 0.8 * q[:, 3]) * s
        J[:, 13] = (q[:, 4] * 6).astype(int)
        J[:, 14] = 1
        J[:, 15:24] = np.where(q[:, 4, None] > 0.80, WHITE.ravel()[None] * 1.7, RED[2].ravel()[None])
        J[:, 24] = 0.9
        J[:, 25] = 1.3
        J[:, 28] = (
            fade
            * float(step(0.12, 0.22, t))
            * np.exp(-np.linalg.norm(J[:, :3] - eye, axis=1) / 14.0)
            * np.sin(np.pi * ((q[:, 2] + 2 * t) % 1.0)) ** 0.5
        )
        out["I"].append(J)


EYE = [None]
NIGHT = np.array([0.0016, 0.0016, 0.0050])
DR = np.random.default_rng(33)
DP = DR.random((900, 5))


def dust(t):  # it goes in and out with every breath
    o = []
    a = DP[:, 1] * 6.283
    r = 1.0 + 3.2 * DP[:, 0] ** 0.8
    b = float(breath(t)) - 0.5
    r = r * (1 - 0.07 * b)
    p = np.stack([r * np.cos(a), r * np.sin(a), -1.5 + 3.6 * ((DP[:, 2] + t) % 1.0)], 1)
    p[:, 0] += 0.10 * np.sin(2 * np.pi * (t + DP[:, 3]))
    ed = np.sin(np.pi * ((DP[:, 2] + t) % 1.0)) ** 0.6
    c = (
        np.where(DP[:, 3:4] < 0.55, np.array([[1.9, 0.30, 0.12]]), np.array([[0.40, 0.60, 1.7]]))
        * (0.12 + 0.95 * DP[:, 4:5] ** 2)
        * ed[:, None]
    )
    w = 0.0040 * (0.5 + 0.8 * DP[:, 4] ** 3)
    for m in (0, 1):
        s, f = (1 / SMALL, 1 - step(0.12, 0.22, t)) if m == 0 else (1.0, step(0.50, 0.72, t))
        if f > 0:
            o.append(np.concatenate([p * s + (0 if m else -PLACE / SMALL), (w * s)[:, None], c * f], 1))
    q = DP[:600]
    r = 0.9 + 5.0 * q[:, 0] ** 1.1
    a = q[:, 1] * 6.283
    f = step(0.24, 0.34, t) * (1 - step(0.52, 0.68, t))
    if f > 0:
        p = np.stack([AN[0] + r * np.cos(a), AN[1] + r * np.sin(a), AN[2] - 3.5 + q[:, 2] * 10.5], 1)
        o.append(
            np.concatenate(
                [
                    p,
                    (0.0050 * (0.4 + q[:, 3]))[:, None] * np.maximum(1, r[:, None] / 3),
                    np.where(q[:, 4:5] > 0.35, np.array([[0.35, 0.65, 1.9]]), np.array([[1.8, 0.25, 0.15]]))
                    * (0.15 + 0.8 * q[:, 3:4] ** 2)
                    * f,
                ],
                1,
            )
        )
    return C32(np.concatenate(o)) if o else np.zeros((0, 7), np.float32)


CY = 0.500


def picture(t, seed=1):
    t = t % 1.0
    eye, O, p, first = path(t)
    EYE[0] = eye
    F = 1560 * S
    cy = TOP * CY
    pb = float(squeeze(t * BEATS + 0.02))
    br = float(breath(t))
    bg = C32(NIGHT)
    yy = (np.arange(TOP, dtype=np.float32)[:, None] - cy) / S
    xx = (np.arange(W, dtype=np.float32)[None] - W / 2) / S
    c = np.empty((TOP, W, 3), np.float32)
    c[:] = NIGHT.astype(np.float32)
    for m, g in ((0, 1 - step(0.08, 0.20, t)), (1, step(0.56, 0.82, t))):  # a soft light behind them
        if g > 0:
            q = MID * (1 / SMALL if m == 0 else 1) + (-PLACE / SMALL if m == 0 else 0) - eye
            zc = -(O[2] @ q)
            px, py = F / S * (O[0] @ q) / zc, -F / S * (O[1] @ q) / zc
            r = np.sqrt((xx - px) ** 2 + ((yy - py) * 0.86) ** 2)
            R = 1560 * 1.0 / (zc * (SMALL if m == 0 else 1))
            gl = np.exp(-((r / (R * 1.35)) ** 2)) * 0.75 + np.exp(-((r / (R * 0.75)) ** 2))
            up = np.exp(-((xx - px) ** 2 + (yy - py + R * 1.0) ** 2) / (R * 0.62) ** 2)
            k = float(g) * (0.62 + 0.50 * br)
            c += (
                gl[..., None] * np.array([0.085, 0.006, 0.018], np.float32) * k
                + up[..., None] * np.array([0.006, 0.020, 0.105], np.float32) * k
            )
    h = AN * (1 / SMALL if t < TB * 0.9 else 1) + (-PLACE / SMALL if t < TB * 0.9 else 0) - eye
    zc = -(O[2] @ h)
    al = float(step(0.34, 0.44, t) * (1 - step(0.56, 0.78, t)))
    if al > 0 and zc > 0:
        r = np.sqrt((xx - F / S * (O[0] @ h) / zc) ** 2 + (yy + F / S * (O[1] @ h) / zc) ** 2)
        R = 1560 * 0.55 / zc
        c += (
            (np.exp(-((r / R) ** 2)) * 0.6 + np.exp(-((r / (R * 2.2)) ** 2)) * 0.35)[..., None]
            * np.array([0.008, 0.030, 0.170], np.float32)
            * al
            * (0.7 + 0.8 * pb)
        )
    lt = unit(O[0] * -0.50 + O[1] * 0.62 + O[2] * 0.62)
    cam = C32([*eye, *O.ravel(), F, W / 2, cy, *lt, 0.02])
    room = float(1 - step(0.36, 0.45, t))

    def paint(c, who):
        z = np.full((TOP, W), 1e9, np.float32)
        lib.begin(c_(c), c_(z), W, TOP, c_(cam))
        o = dict(I=[], G=[], H=[])
        for m in who:
            level(m, t, o)
        for v, k, f in o["G"]:
            q = C32(np.concatenate([v, np.broadcast_to(k, v.shape)], 1))
            lib.mesh(c_(q), len(q), c_(f), len(f))
        for q, a in o["H"]:
            q, a = C32(q), C32(a)
            lib.strands(c_(q), c_(a), len(a), q.shape[1])
        I = np.concatenate(o["I"])
        d = np.linalg.norm(I[:, :3] - eye, axis=1)
        I = C32(I[np.argsort(-d)])
        lib.lilies(c_(I), len(I), c_(bg), cf(0.0))
        D = dust(t)
        if len(D):
            lib.glow(c_(D), len(D))
        return c

    if 0 < room < 1:
        far = paint(c.copy(), (1,))
        c = paint(c, (0, 1))
        c *= room
        far *= 1 - room
        c += far
        del far  # the dark room melts away
    else:
        c = paint(c, (0, 1) if room else (1,))
    hi_ = float(1 - step(0.12, 0.24, t)) if t < 0.3 else float(step(0.55, 0.80, t))
    q4 = cv2.resize(c, (W // 4, TOP // 4), interpolation=cv2.INTER_AREA)
    m_ = q4.max(-1, keepdims=True)
    q4 = np.minimum(q4 * np.clip((m_ - 0.45) / np.maximum(m_, 1e-5), 0, 1), 6)
    k = S / 2
    b1 = cv2.GaussianBlur(q4, (0, 0), 5.5 * k)
    q16 = cv2.resize(q4, (W // 16, TOP // 16), interpolation=cv2.INTER_AREA)
    b2 = cv2.GaussianBlur(q16, (0, 0), 7 * k) + 0.6 * cv2.GaussianBlur(q16, (0, 0), 18 * k)
    r = np.empty((TOP, W, 3), np.uint8)
    lib.finish(
        c_(c),
        c_(C32(b1)),
        c_(C32(b2)),
        W,
        TOP,
        cf(mix(0.34, 0.22, hi_)),
        cf(mix(0.46, 0.26, hi_)),
        cf(1.18),
        seed,
        c_(r),
    )
    return r


# ---- drawing, one picture after another, for the window --------------------------------
if __name__ == "__main__":
    out, sys.stdout = sys.stdout.buffer, sys.stderr
    if not WINDOWS:
        os.nice(5)                                                    # the window goes first
    out.write(b"!")
    out.flush()
    for line in sys.stdin:
        i = int(line)
        data = cv2.imencode(".jpg", picture(i / FRAMES, i + 1)[..., ::-1], [1, 96, 7, 0x111111])[1].tobytes()
        out.write(len(data).to_bytes(4, "little") + data)
        out.flush()
