#!/usr/bin/env python3
"""
the infinite lily
=================
one blue spider lily. every petal is a road, every road is full of flowers, and one of
them is this flower again. we fall into it, forever.
no photos, no video, no 3D program: every petal is calculated while you watch.

    python infinite_lily.py          opens a window and there it is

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
NEEDS = dict(numpy="numpy", scipy="scipy", cv2="opencv-python-headless", PIL="pillow")
HOME = Path.home() / ".python-flowers" / "lily"                      # the painter, kept for next time
TITLE, WAIT = "the infinite lily", "planting the flowers"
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
#  the painter. it knows how to draw a lily and the light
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
#define V 6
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
static inline F haze(F d) { return expf(-fmaxf(d - 4.2f, 0) * FG) * sm(.35f, 2.6f, d); }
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
        F fade = expf(-fmaxf(dist - 4.2f, 0) * fog) * sm(.55f, 3.4f, dist + (sc > 20 ? 9 : 0)) * I[28];
        if (sc < 2.5f && fade < .035f)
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
                        F h = .0076f * sc * FL / q[2] * (1 - .35f * u);
                        if (h > 8)
                            h = 8;
                        F op = h < .45f ? h / .45f : 1;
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
from scipy.spatial import cKDTree

W, TOP = (int(a) for a in ARGS[ARGS.index("--draw") + 1 :][:2])        # how big the picture is
S = min(W / 1080, TOP / 1306)
cv2.setNumThreads(1)


# ======================================================================================
#  the flower and the fall
# ======================================================================================
rng = np.random.default_rng(7)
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


def petal(k, j, open=1.0, n=25, wild=0.0):
    axis, side, top = floret(k)
    b = j * np.pi / 3 + 0.30 * (k % 2)
    away = np.cos(b) * side + np.sin(b) * top
    u = np.linspace(0, 1, n)[:, None]
    turn = (3.55 + 0.45 * np.sin(k * 5 + j * 3 + wild)) * open * u**0.92  # it curls back on itself
    along = axis * np.cos(turn) + away * np.sin(turn)
    length = (1.42 + 0.16 * np.sin(k * 3 + j * 7 + wild)) * mix(0.55, 1, open)
    p = axis * 0.30 + np.cumsum(along, 0) * length / n
    face = axis * np.sin(turn) - away * np.cos(turn)  # the side the light falls on
    wide = 0.112 * np.sin(np.pi * (0.05 + 0.93 * u)) ** 0.60 * mix(0.30, 1, open)
    return p, face, np.cross(along, face) * wide


def ruffle(u, v, i, w):  # nothing alive has a straight edge
    f = u * 30 + i * 1.7 + 1.3 * (v > 0)
    return (0.026 * np.sin(f) + 0.014 * np.sin(f * 2.3 + 1)) * np.abs(v) ** 3 * step(0.05, 0.3, u) + 0.30 * w * (
        v * v - 0.5
    )


def stamen(k, j, open=1.0, n=17, wild=0.0):
    axis, side, top = floret(k)
    b = j * np.pi / 3 + 0.5
    away = np.cos(b) * side + np.sin(b) * top
    u = np.linspace(0, 1, n)[:, None]
    long = (2.05 + 0.30 * np.sin(k * 7 + j * 4 + wild)) * open
    return axis * 0.30 + long * (
        axis * (0.86 * u - 0.12 * u * u) + away * 0.20 * np.sin(1.9 * u) + UP * 0.72 * u**2.3
    )


# ---- a road of flowers on every petal -----------------------
SMALL = 1 / 66  # how much smaller the next flower is


def field(per=300):
    where, normal, along = [], [], []
    for k in range(6):
        for j in range(6):
            p, n, w = petal(k, j, n=200)
            u = rng.random(per * 3)
            i = (u * 198).astype(int)
            v = rng.uniform(-0.93, 0.93, per * 3)
            keep = (rng.random(per * 3) < np.linalg.norm(w[i], axis=1) / 0.112) & (u > 0.05)
            i, v = i[keep], v[keep]
            lift = ruffle(i / 199, v, k * 6 + j, np.linalg.norm(w[i], axis=1))
            where.append(p[i] + w[i] * v[:, None] + n[i] * lift[:, None])
            normal.append(n[i])
            along.append(unit(p[i + 1] - p[i]))
    where, normal, along = map(np.concatenate, (where, normal, along))
    kept = []  # nobody stands on anybody
    grid = {}
    for m in rng.permutation(len(where)):
        c = tuple((where[m] / 0.024).astype(int))
        near = [
            q
            for a in (-1, 0, 1)
            for b in (-1, 0, 1)
            for d in (-1, 0, 1)
            for q in grid.get((c[0] + a, c[1] + b, c[2] + d), ())
        ]
        if all(((where[m] - where[q]) ** 2).sum() > 0.0235**2 for q in near):
            grid.setdefault(c, []).append(m)
            kept.append(m)
    return where[kept], normal[kept], along[kept]


# ---- falling in, forever ------------------------------------


class Fall:
    """x -> place + small * turn @ x carries the flower onto one of its own flowers.
    do it again and again: there is a point that never moves. we fall towards it"""

    def __init__(s, place, turn, small=SMALL):
        s.place, s.turn, s.small = place, turn, small
        s.still = np.linalg.solve(np.eye(3) - small * turn, place)
        w = np.arccos(np.clip((np.trace(turn) - 1) / 2, -1, 1))
        s.angle = w
        s.axis = unit(np.array([turn[2, 1] - turn[1, 2], turn[0, 2] - turn[2, 0], turn[1, 0] - turn[0, 1]]))

    def spin(s, t):
        x, y, z = s.axis
        K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
        return np.eye(3) + np.sin(s.angle * t) * K + (1 - np.cos(s.angle * t)) * K @ K

    def at(s, x, t):  # t = 1 is one flower deeper
        return s.still + s.small**t * (x - s.still) @ s.spin(t).T


C32 = lambda a: np.ascontiguousarray(a, np.float32)
lib = painter()
c_ = lambda a: a.ctypes.data_as(ctypes.c_void_p)
VA, BL = 6, 32
P = np.zeros((VA, BL, 36, 25, 9), np.float32)
Q = np.zeros((VA, BL, 36, 17, 3), np.float32)
for v in range(VA):
    for b in range(BL):
        o = 0.10 + 0.90 * (b / (BL - 1)) ** 0.8
        for i in range(36):
            p, n, w = petal(i // 6, i % 6, o, 25, v * 1.9)
            P[v, b, i] = np.concatenate([p, n, w], 1)
            Q[v, b, i] = stamen(i // 6, i % 6, max(o, 0.12) ** 1.2, 17, v * 2.3)
lib.init(c_(P), c_(Q))
A, N, L = field()
GR = unit(N + 0.45 * UP)  # they all lean a little towards the light
G = [petal(i // 6, i % 6, n=260) for i in range(36)]
B = np.concatenate(
    [
        p + w * v + n * ruffle(np.linspace(0, 1, 260), v, i, np.linalg.norm(w, axis=1))[:, None]
        for i, (p, n, w) in enumerate(G)
        for v in np.linspace(-1, 1, 13)
    ]
)
ID = np.concatenate([np.full(260 * 13, i) for i in range(36)])
TREE = cKDTree(B)


def lift(g):  # shortest turn that stands a flower along g
    x = np.cross(np.broadcast_to(UP, g.shape), g)
    s = np.linalg.norm(x, axis=-1)
    c = g[..., 2]
    a = x / np.maximum(s, 1e-9)[..., None]
    K = np.zeros(g.shape[:-1] + (3, 3))
    K[..., 0, 1] = -a[..., 2]
    K[..., 0, 2] = a[..., 1]
    K[..., 1, 0] = a[..., 2]
    K[..., 1, 2] = -a[..., 0]
    K[..., 2, 0] = -a[..., 1]
    K[..., 2, 1] = a[..., 0]
    return np.eye(3) + K * s[..., None, None] + (K @ K) * (1 - c)[..., None, None]


rr = np.random.default_rng(3).random((len(A), 8))
OWN = ID[TREE.query(A)[1]]


def free(X, r):
    l = TREE.query_ball_point(X, r * SMALL)
    return np.array([all(ID[z] == OWN[i] for z in q) for i, q in enumerate(l)])


def pick():  # open sky above, nothing between it and us, now or when we arrive
    T = lift(GR)
    ok = np.ones(len(A), bool)
    for q in (2.5, 3.6, 4.8, 6.0):
        ok &= free(A + GR * q * SMALL, 3.0)
    v = np.array(
        [
            np.sin(np.radians(-6)) * np.cos(np.radians(9)),
            -np.cos(np.radians(-6)) * np.cos(np.radians(9)),
            np.sin(np.radians(9)),
        ]
    )
    loc = T @ v
    for q in (2.0, 3.5, 5.0, 7.0, 10.0, 15.0):
        ok &= free(A + GR * 2.6 * SMALL + loc * q * SMALL, 1.6)
    c0 = np.array([0, 0, 0.62]) + 5.5 * v
    d = unit(c0 - A)
    for q in (4.0, 8.0, 14.0, 22.0, 34.0, 50.0):
        ok &= free(A + GR * 2.6 * SMALL + d * q * SMALL, 2.0)
    sc = GR @ unit(np.array([0.08, -0.50, 0.86])) + 0.35 * (unit(A) @ unit(np.array([0.05, -0.8, 0.6])))
    return int(np.argmax(np.where(ok, sc, -9)))


def about(a):
    c, s = np.cos(a), np.sin(a)
    z = 0 * a
    return np.stack([np.stack([c, -s, z], -1), np.stack([s, c, z], -1), np.stack([z, z, z + 1], -1)], -2)


CH = pick()
SP = rr[:, 0] * 6.283
SP[CH] = 0
TU = lift(GR) @ about(SP)
STEM = 0.95 + 0.7 * rr[:, 1]
STEM[CH] = 2.5
HEAD = A + GR * (STEM * SMALL)[:, None]  # where each bloom floats
fall = Fall(HEAD[CH], TU[CH])
SZ = 0.80 + 0.38 * rr[:, 2]
SZ[CH] = 1.0
D0 = 5.5
EL = np.radians(9)
AZ = np.radians(-6)
C0 = np.array([0, 0, 0.62]) + D0 * np.array([np.sin(AZ) * np.cos(EL), -np.cos(AZ) * np.cos(EL), np.sin(EL)])
LOOK = np.array([0, 0, 0.62])
b_ = unit(C0 - LOOK)
r_ = unit(np.cross(UP, b_))
O0 = np.stack([r_, np.cross(b_, r_), b_])


def rot(ax, a):
    x, y, z = ax
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


def path(u):  # in units of the flower we are looking at
    m = np.floor(u)
    f = u - m
    h = np.sin(np.pi * f) ** 2
    R = fall.spin(u)
    e = R @ (C0 - fall.still)
    O = O0 @ R.T
    q = rot(O[0], -0.20 * h) @ rot(O[1], 0.55 * np.sin(2 * np.pi * f) * h)
    roll = rot(O[2], 0.30 * np.sin(2 * np.pi * f) * h)
    return q @ e * (1 - 0.10 * h), (O @ q.T) @ roll.T


def in_hero(u):
    return fall.still + SMALL**u * path(u)[0]


def clear():  # nobody stands in our way
    k = np.ones(len(A), bool)
    d = np.linalg.norm(HEAD - HEAD[CH], axis=1)
    k &= d > 4.3 * SMALL
    TIP = [HEAD + GR * q * SMALL for q in (0, 0.9, 1.8, 2.6)]
    for u in np.linspace(0.35, 1, 140):
        c = in_hero(u)
        k &= np.linalg.norm(HEAD - c, axis=1) > 2.3 * SMALL
        if u > 0.80:
            s = HEAD[CH] - c
            t = np.clip(((HEAD - c) @ s) / (s @ s), 0, 1)
            for q in TIP:
                t = np.clip(((q - c) @ s) / (s @ s), 0, 1)
                k &= np.linalg.norm(q - c - t[:, None] * s, axis=1) > mix(0.7, 1.7, step(0.8, 1, u)) * SMALL
    for q in (0.4, 1.2, 2.2):
        k &= free(HEAD + GR * q * SMALL, 1.25)  # nor grows through somebody else's road
    k[CH] = True
    return k


KEEP = np.nonzero(clear())[0]
FAR = np.linalg.norm(A - A[CH], axis=1)
FAR = FAR / FAR.max()
BLUE = np.array([[0.006, 0.018, 0.34], [0.070, 0.27, 1.75], [0.55, 0.92, 2.0]])
RED = np.array([[0.13, 0.0015, 0.006], [1.30, 0.030, 0.050], [1.75, 0.27, 0.15]])
BEATS = 10


def tint(k, m):
    return BLUE[None] * (1 - k)[:, None, None] + RED[None] * k[:, None, None]


def children(m, u, t):  # the flowers standing on flower number m
    phi = u - m
    fade = float(step(-0.30, -0.10, phi))
    if fade <= 0:
        return None
    k = KEEP
    s = SMALL ** (m + 1 - u)
    R = fall.spin(m)
    x = (HEAD[k] - fall.still) @ R.T * SMALL ** (m - u)
    n = len(k)
    I = np.zeros((n, 30))
    sw = 0.05 * np.sin(2 * np.pi * (t * (1 + np.floor(rr[k, 3] * 2)) + rr[k, 4]))
    sz = 0.05 * np.sin(2 * np.pi * (t + rr[k, 5]))
    sw[k == CH] = sz[k == CH] = 0
    T = R @ TU[k]
    T = T @ (
        np.eye(3)
        + np.stack(
            [
                np.stack([0 * sw, 0 * sw, sw], -1),
                np.stack([0 * sw, 0 * sw, sz], -1),
                np.stack([-sw, -sz, 0 * sw], -1),
            ],
            -2,
        )
    )
    wave = (phi - 0.15 - 0.30 * (1 - FAR[k]) ** 2.2 - 0.05 * rr[k, 3]) / 0.17
    red = step(0, 1, wave)
    red[k == CH] = 0
    op = 0.42 + 0.58 * step(-0.1, 1.0, wave)
    op[k == CH] = 1
    I[:, :3] = x
    I[:, 3:12] = T.reshape(n, 9)
    I[:, 12] = s * SZ[k]
    I[:, 13] = (rr[k, 6] * VA).astype(int)
    I[k == CH, 13] = 0
    I[:, 14] = op
    I[:, 15:24] = tint(red, m).reshape(n, 9)
    ri = np.linalg.norm(x, axis=1)
    bt = (t * BEATS) % 1
    pu = np.exp(-(((ri - 26 * bt**0.8) / (1.6 + 7 * bt)) ** 2)) * (1 - bt) ** 1.1 * step(0, 1, wave)
    I[:, 24] = (0.80 + 0.45 * rr[k, 7]) * (1 + 1.5 * pu)
    I[:, 25] = 1 + 2.2 * pu
    I[k == CH, 24] = 1.15 * (1 + 0.22 * np.exp(-bt * 6))
    I[k == CH, 25] = 1
    I[:, 27] = STEM[k] / SZ[k]
    I[:, 28] = fade
    I[:, 29] = rr[k, 4] * 6.28
    if phi < 0.62:  # from afar they carry the light and the shadow of the petal they stand on
        ex = (R.T @ eye_) * SMALL ** (u - m) + fall.still
        ld = N[k] @ (R.T @ LT_)
        bk = A[k] @ unit(ex)
        sh = (
            (0.20 + 0.80 * step(0.30, 1.05, np.linalg.norm(A[k] - [0, 0, 0.1], axis=1)))
            * (0.22 + 0.78 * step(-0.85, 0.75, bk))
            * (0.50 + 0.95 * np.maximum(ld, 0) + 0.55 * np.maximum(-ld, 0) ** 2)
        )
        sh = sh * 1.25 + 0.50 * np.maximum(ld, 0) ** 8
        q = float(1 - step(0.14, 0.55, phi))
        I[:, 24] *= np.where(k == CH, 1, mix(1, sh, q))
    return I


def hero(m, u, t):  # the flower itself: skin first, ground later
    phi = u - m
    I = np.zeros((1, 30))
    I[0, :3] = fall.spin(m) @ (-fall.still) * SMALL ** (m - u)
    I[0, 3:12] = fall.spin(m).ravel()
    I[0, 12] = SMALL ** (m - u)
    I[0, 14] = 1
    red = np.array([float(step(0.20, 0.46, phi))])
    I[0, 15:24] = tint(red, m).ravel()
    I[0, 24] = mix(1.15 * (1 + 0.22 * np.exp(-((t * BEATS) % 1) * 6)), 0.62, float(step(-0.2, 0.5, phi)))
    I[0, 25] = 1
    I[0, 26] = 0.90 * float(step(-0.16, 0.16, phi))
    I[0, 27] = 2.5
    I[0, 28] = 1
    return I


gd = np.random.default_rng(21)
DU = gd.normal(size=(1500, 3))
DU = unit(DU)
DE = gd.random((1500, 3))


def dust(u):  # specks of light, the same at every depth
    o = []
    for m in (int(u) - 2, int(u) - 1, int(u), int(u) + 1):
        r = D0 * SMALL ** (m + DE[:, 0] - u)
        k = (r < 3.2 * D0) & (r > 0.03 * D0)
        p = (DU[k] @ fall.spin(m).T) * r[k, None]
        c = np.where(DE[k, 1:2] < 0.22, np.array([[1.9, 1.0, 0.25]]), np.array([[0.35, 0.55, 1.5]])) * (
            0.25 + DE[k, 2:3]
        )
        o.append(np.concatenate([p, (r[k] * 0.0016 * (0.5 + DE[k, 2]))[:, None], c], 1))
    return C32(np.concatenate(o))


yy, xx = np.mgrid[0 : TOP // 8, 0 : W // 8].astype(np.float32)
HALO = np.exp(-(((xx / (W // 8) - 0.5) / 0.44) ** 2 + ((yy / (TOP // 8) - 0.47) / 0.42) ** 2))
HALO = cv2.resize(HALO, (W, TOP), interpolation=cv2.INTER_CUBIC)[..., None]


def picture(u, t=0.0, seed=1, still=False):
    u = u % 1
    eye, O = path(u)
    f_ = u % 1
    n_ = int(u)
    warm = float(step(0.22, 0.48, f_) * (1 - step(0.80, 0.98, f_)))
    g = mix(np.array([0.0045, 0.014, 0.060]), np.array([0.050, 0.007, 0.020]), warm)
    bg = C32(g * 0.35)
    c = C32(HALO * g + np.array([0.0010, 0.0016, 0.0045]))
    z = np.full((TOP, W), 1e9, np.float32)
    global eye_, LT_
    lt = unit(O[0] * -0.45 + O[1] * 0.75 - O[2] * 0.45)
    eye_, LT_ = eye, lt
    F = 1560 * S
    cam = C32([*eye, *O.ravel(), F, W / 2, TOP * 0.47, *lt, 0.012 * D0])
    lib.begin(c_(c), c_(z), W, TOP, c_(cam))
    Is = [hero(n_ - 1, u, t), hero(n_, u, t)]
    for m in (n_ - 1, n_, n_ + 1):
        q = children(m, u, t)
        if q is not None:
            if m == n_ - 1:
                q = q[KEEP != CH]  # that one is flower 0, already here
            Is.append(q)
    I = np.concatenate(Is)
    d = np.linalg.norm(I[:, :3] - eye, axis=1)
    I = C32(I[np.argsort(-d)])
    lib.lilies(c_(I), len(I), c_(bg), ctypes.c_float(0.17))
    D = dust(u)
    lib.glow(c_(D), len(D))
    q4 = cv2.resize(c, (W // 4, TOP // 4), interpolation=cv2.INTER_AREA)
    m_ = q4.max(-1, keepdims=True)
    q4 = np.minimum(q4 * np.clip((m_ - 0.45) / np.maximum(m_, 1e-5), 0, 1), 6)
    k = S / 2
    b1 = cv2.GaussianBlur(q4, (0, 0), 5.5 * k)
    q16 = cv2.resize(q4, (W // 16, TOP // 16), interpolation=cv2.INTER_AREA)
    b2 = cv2.GaussianBlur(q16, (0, 0), 7 * k) + 0.6 * cv2.GaussianBlur(q16, (0, 0), 18 * k)
    o = np.empty((TOP, W, 3), np.uint8)
    lib.finish(
        c_(c),
        c_(C32(b1)),
        c_(C32(b2)),
        W,
        TOP,
        ctypes.c_float(0.36),
        ctypes.c_float(0.46),
        ctypes.c_float(1.18),
        seed,
        c_(o),
    )
    return o


when = lambda x: x - 0.03 * np.sin(2 * np.pi * x)  # a breath at the flower, then faster


# ---- drawing, one picture after another, for the window --------------------------------
if __name__ == "__main__":
    out, sys.stdout = sys.stdout.buffer, sys.stderr
    if not WINDOWS:
        os.nice(5)                                                    # the window goes first
    out.write(b"!")
    out.flush()
    for line in sys.stdin:
        i = int(line)
        data = cv2.imencode(".jpg", picture(when(i / FRAMES), i / FRAMES, i + 1)[..., ::-1], [1, 96, 7, 0x111111])[1].tobytes()
        out.write(len(data).to_bytes(4, "little") + data)
        out.flush()
