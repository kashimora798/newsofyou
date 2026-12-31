#!/usr/bin/env python3
"""
the eye
=======
an eye made of 13,036 spider lilies. behind the pupil there is a field at night, and
the field, seen from above, is the same eye again. it never ends.
no photos, no video, no 3D program: every petal is calculated while you watch.

    python flower_eye.py             opens a window and there it is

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
HOME = Path.home() / ".python-flowers" / "eye"                      # the painter, kept for next time
TITLE, WAIT = "the eye", "planting 13,036 flowers"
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
#  the painter. it knows how to draw a lily, a lash, the ground and the light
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
    for (int m = 0; m < s; m++) {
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
            if (h > 14)
                h = 14;
            F op = h < .45f ? h / .45f : 1;
            h = fmaxf(h, .45f);
            op *= sm(0, .15f, f);
            if (hv) {
                seg(pv, o, h, h, cp, c, op * .95f, 1);
                if (h > 1.5f) {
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
        if (hv && A[8] > 0) {
            F f = A[9] * sm(.03f, .35f, o[2]);
            F g[3] = {1.75f * A[8] * f, .86f * A[8] * f, .20f * A[8] * f};
            F h = A[0] * 1.30f * FL / o[2];
            if (h < .7f)
                dot(o[0], o[1], o[2], g, h * h * 3 + .02f);
            else {
                const F *w = p + ((size_t)m * q + q - 1) * 3, *w2 = w - 3;
                F tx = w[1] - w2[1], ty = w2[0] - w[0], l = 1 / sqrtf(tx * tx + ty * ty + 1e-12f), L = A[0] * 4.2f;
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

W, TOP = (int(a) for a in ARGS[ARGS.index("--draw") + 1 :][:2])        # how big the picture is
S = min(W / 1080, TOP / 1306)
cv2.setNumThreads(1)


# ======================================================================================
#  the scene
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
# ---- the shape of an eye ------------------------------------
IC = np.array([0, 0.07])
IR = 0.40
PR = 0.150
SMALL = 1 / 40
DEEP = 0.40


def bez(a, b, c, d, n=400):
    t = np.linspace(0, 1, n)[:, None]
    return (
        (1 - t) ** 3 * np.array(a)
        + 3 * (1 - t) ** 2 * t * np.array(b)
        + 3 * (1 - t) * t * t * np.array(c)
        + t**3 * np.array(d)
    )


UPPER = bez((-1.02, -0.13), (-0.62, 0.55), (0.36, 0.70), (1.02, 0.05))
LOWER = bez((-1.02, -0.13), (-0.50, -0.36), (0.52, -0.60), (1.02, 0.05))
CREASE = bez((-0.98, 0.12), (-0.62, 0.86), (0.44, 0.98), (1.22, 0.20))
BAG = bez((-0.92, -0.34), (-0.45, -0.66), (0.48, -0.86), (1.02, -0.30))
BROW = bez((-1.12, 0.86), (-0.55, 1.17), (0.55, 1.32), (1.50, 0.80))
yU = lambda x: np.interp(x, UPPER[:, 0], UPPER[:, 1])
yL = lambda x: np.interp(x, LOWER[:, 0], LOWER[:, 1])
far = lambda C, x, y: cKDTree(C).query(np.stack([x, y], -1))[0]
inside = lambda x, y: (np.abs(x) < 1.02) & (y < yU(x)) & (y > yL(x))


def ground(x, y):  # a face, seen from very close
    r = np.hypot(x, y)
    k = 1 - step(2.2, 4.5, r)
    th = np.arctan2(y, x)
    l = np.log(np.maximum(r, 0.3))
    ball = 0.20 * np.exp(-(((x / 0.98) ** 2 + ((y - 0.04) / 0.60) ** 2) ** 1.2))
    brow = (
        0.24
        * np.exp(-(((y - 1.10 + 0.16 * (x - 0.15) ** 2) / 0.27) ** 2))
        * step(-1.9, -1.0, x)
        * (1 - step(1.2, 2.0, x))
    )
    nose = 0.60 * (1 - step(-2.3, -1.12, x + 0.12 * np.minimum(y, 0)))
    cheek = 0.17 * (1 - step(-1.7, -0.62, y))
    f = (
        (ball + brow + nose + cheek) * k
        - 0.075 * np.exp(-((far(CREASE, x, y) / 0.035) ** 2))
        - 0.030 * np.exp(-((far(BAG, x, y) / 0.05) ** 2))
    )
    i = inside(x, y)
    e = np.minimum(far(UPPER, x, y), far(LOWER, x, y))
    f = f + 0.045 * np.exp(-((e / 0.05) ** 2)) * ~i - np.where(i, 0.055 * step(0, 0.05, e), 0)
    return f + (1 - k) * r * (0.030 * np.sin(3 * th + 2.1 * l) + 0.022 * np.sin(5 * th - 3.3 * l + 1))


LI = unit(np.array([-0.42, 0.62, 0.66]))


def shade(x, y):
    e = 0.012 * np.maximum(1, np.hypot(x, y) / 1.3)
    z = ground(x, y)
    gx = (ground(x + e, y) - ground(x - e, y)) / (2 * e)
    gy = (ground(x, y + e) - ground(x, y - e)) / (2 * e)
    n = unit(np.stack([-gx * 1.5, -gy * 1.5, np.ones_like(x)], -1))
    l = np.clip(n @ LI, 0, 1)
    r = np.hypot(x, y)
    s = np.clip((l - 0.18) / 0.78, 0, 1) ** 1.5
    s *= 1 - 0.80 * np.exp(-((far(CREASE, x, y) / 0.040) ** 2))
    s *= 1 - 0.30 * np.exp(-(((x + 1.15) / 0.35) ** 2) - ((y - 0.25) / 0.45) ** 2)
    s *= 1 - 0.55 * np.exp(-((np.minimum(far(BROW, x, y), 9) / 0.13) ** 2))
    return z, n, mix(s, 0.55 + 0.25 * np.sin(x * 1.7) * np.sin(y * 1.3 + 1), step(2.0, 3.5, r))


def scatter(box, gap, n, ok, old=None):
    p = ge.random((n, 2)) * (np.array(box[1]) - box[0]) + box[0]
    p = p[ok(p[:, 0], p[:, 1])]
    grid = {}
    o = [] if old is None else list(old)
    for q in o:
        grid.setdefault((int(q[0] // gap), int(q[1] // gap)), []).append(q)
    r = []
    for q in p:
        a, b = int(q[0] // gap), int(q[1] // gap)
        if all(
            (q[0] - z[0]) ** 2 + (q[1] - z[1]) ** 2 > gap * gap
            for i in (-1, 0, 1)
            for j in (-1, 0, 1)
            for z in grid.get((a + i, b + j), ())
        ):
            grid.setdefault((a, b), []).append(q)
            r.append(q)
    return np.array(r)


G0 = 0.046
R1 = 1.30
skin = scatter(
    ((-R1, -R1), (R1, R1)),
    G0,
    26000,
    lambda x, y: (np.hypot(x, y) < R1) & ~inside(x, y) & (np.minimum(far(UPPER, x, y), far(LOWER, x, y)) > 0.022),
)
lp = scatter(((np.log(R1) + 0.02, 0), (np.log(70.0), 2 * np.pi)), G0 / R1, 150000, lambda a, b: a > 0)
wide = np.exp(lp[:, :1]) * np.stack([np.cos(lp[:, 1]), np.sin(lp[:, 1])], 1)
white = scatter(
    ((-1.02, -0.6), (1.02, 0.6)),
    0.031,
    14000,
    lambda x, y: inside(x, y)
    & (np.hypot(x - IC[0], y - IC[1]) > IR * 1.03)
    & (np.minimum(far(UPPER, x, y), far(LOWER, x, y)) > 0.020),
)
seam = np.concatenate([C[ge.integers(4, 396, 150)] + ge.normal(size=(150, 2)) * 0.007 for C in (UPPER, LOWER)])
NF = len(seam)  # they hide the edge of the lids until the light comes
XY = np.concatenate([seam, skin, wide, white])
NW = len(white)
isw = np.arange(len(XY)) >= len(XY) - NW
isf = np.arange(len(XY)) < NF
R_ = np.hypot(*XY.T)
SZ0 = np.where(isw, 0.0145, 0.0245 * np.maximum(1, R_ / R1))
rr = ge.random((len(XY), 8))
SZ = SZ0 * (0.82 + 0.42 * rr[:, 2])
Z0, NN, SH = shade(XY[:, 0], XY[:, 1])
shw = (
    (1 - 0.80 * np.exp(-((np.maximum(yU(XY[:, 0]) - XY[:, 1], 0) / 0.10) ** 2)))
    * (1 - 0.45 * step(0.62, 1.02, np.abs(XY[:, 0])))
    * (0.62 + 0.38 * step(-0.45, 0.1, XY[:, 1] + 0.2 * 0))
)
SH = np.where(isw, shw, SH)


def lift(g):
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


def about(a):
    c, s = np.cos(a), np.sin(a)
    z = 0 * a
    return np.stack([np.stack([c, -s, z], -1), np.stack([s, c, z], -1), np.stack([z, z, z + 1], -1)], -2)


GR = unit(
    NN * np.array([0.5, 0.5, 1]) + 0.22 * np.concatenate([ge.normal(size=(len(XY), 2)), np.zeros((len(XY), 1))], 1)
)
TU = lift(GR) @ about(rr[:, 0] * 6.283)
STEM = 0.8 + 2.2 * rr[:, 1]
STEM[isw] = 0.9
HEAD = np.concatenate([XY, Z0[:, None]], 1) + GR * (STEM * SZ)[:, None]
CZ = float(ground(np.array([IC[0] + IR]), np.array([IC[1]]))[0])
CEN = np.array([IC[0], IC[1], CZ])
PLACE = np.array([IC[0] - IC[0] * SMALL, IC[1] - IC[1] * SMALL, -DEEP])  # the next pupil hangs right under this one
# ---- the iris is one blue spider lily, seen from above ------
IS = 0.25


def iris(v, layer, wideo, sp=0.0):  # wideo: how far the pupil has opened
    p = np.zeros((36, 25, 9), np.float32)
    q = np.zeros((36, 17, 3), np.float32)
    r0 = PR * wideo / IS
    r1 = (IR * (1.07, 0.92, 0.64)[layer]) / IS
    u = np.linspace(0, 1, 25)[:, None]
    t = np.linspace(0, 1, 17)[:, None]
    w = np.random.default_rng(70 + layer)
    for i in range(36):
        a = (i + 0.5 * (layer % 2) + 0.33 * w.normal() * 0.6) * np.pi / 18
        out = np.array([np.cos(a), np.sin(a), 0])
        sd = np.array([-np.sin(a), np.cos(a), 0])
        L = (r1 - r0) * (0.93 + 0.10 * w.random())
        hi = (0.50, 0.66, 0.78)[layer] * (0.85 + 0.3 * w.random())
        bend = 0.10 * w.normal()
        rad = r0 + L * np.sin(u * np.pi * 0.62) / np.sin(np.pi * 0.62) * np.minimum(1, 1)
        rad = (
            r0
            + L * (1 - (1 - np.minimum(u / mix(1.0, 0.72, sp), 1)) ** mix(1.35, 1.7, sp))
            - L * 0.16 * sp * step(0.72, 1, u)
        )
        rad = rad + L * sp * (0.42 * np.sin(np.pi * np.minimum(u / 0.8, 1) * 0.5) - 0.55 * step(0.62, 1, u))
        z = hi * (1 + 0.9 * sp) * np.sin(np.pi * np.minimum(u * 1.06, 1)) ** 0.8 * (1 - 0.15 * u) - (
            0.10 + 0.22 * sp
        ) * step(0.70, 1, u)
        c = out * rad + UP * z + sd * bend * np.sin(np.pi * u) * L
        d = unit(np.gradient(c, axis=0))
        f = unit(np.cross(sd, d) * -1)
        f = np.where((f @ UP)[:, None] < 0, -f, f) if 0 else unit(np.cross(d, sd))
        wd = (0.062 + 0.018 * w.random()) * np.sin(np.pi * (0.10 + 0.895 * u)) ** 0.75 * (rad / r1) ** 0.5 * 1.45
        p[i] = np.concatenate([c, f, sd * wd], 1)
        a = a + 0.06 * w.normal()
        out = np.array([np.cos(a), np.sin(a), 0])
        r2 = r1 * (0.86 + 0.10 * w.random()) * (1 + 0.95 * sp * (0.8 + 0.4 * w.random()))
        hh = (1.55 + 0.5 * w.random()) * (1 + 0.22 * sp)
        q[i] = (
            out * (r0 + (r2 - r0) * (1 - (1 - t) ** mix(2.2, 1.45, sp)))
            + UP * (hh * t ** mix(1.9, 1.75, sp))
            + 0 * sd
        )
    return p, q


BASE = [iris(0, l, 1.0) for l in range(3)]
# ---- lashes, brow, the wet edge of the lids -----------------


def hairs():
    q = 14
    pts = []
    att = []
    t = np.linspace(0, 1, q)[:, None]
    w = np.random.default_rng(9)

    def add(root, dirn, L, up, bow, wd, c0, c1, gold):
        s = np.array([-dirn[1], dirn[0]])
        xy = root + dirn * L * (t - 0.18 * t * t) + s * bow * L * t * t
        z = (
            ground(np.array([root[0]]), np.array([root[1]]))[0] + up * np.sin(t * 1.9) / np.sin(1.9) * 1.0
            if up > 0
            else 0
        )
        pts.append(np.concatenate([xy, np.broadcast_to(z, (q, 1))], 1))
        att.append([wd, wd * 0.42, *c0, *c1, gold, 1])

    for C, n, sg, L0, up in ((UPPER, 138, 1, 0.36, 0.30), (LOWER, 92, -1, 0.17, 0.12)):
        for i in range(n):
            f = (i + 0.5 + 0.5 * w.normal() * 0.6) / n
            f = np.clip(f, 0.045, 0.985)
            j = int(f * 399)
            r = C[j]
            tn = C[min(j + 3, 399)] - C[max(j - 3, 0)]
            nn = unit(np.array([-tn[1], tn[0]])) * sg
            cl = (round(f * n / 4.0) * 4.0 / n - f) * 1.6 * n / 100
            fan = (f - 0.42) * 1.5 + cl
            d = unit(nn + np.array([fan, 0]) * 0.9)
            L = (
                L0
                * (0.55 + 0.75 * np.sin(np.pi * min(f * 0.85 + 0.08, 1)) ** 0.7)
                * (0.62 + 0.52 * w.random())
                * (1 + 0.25 * step(0.5, 0.95, f))
            )
            add(
                r + nn * 0.008,
                d,
                L,
                up * (0.8 + 0.4 * w.random()),
                (0.10 if sg > 0 else -0.10) * (1 if fan > 0 else -1) + 0.05 * w.normal(),
                0.0040 if sg > 0 else 0.0029,
                (0.20, 0.002, 0.010),
                (1.30, 0.10, 0.07),
                0.85 if sg > 0 else 0.6,
            )
    for i in range(330):
        f = w.random() ** 0.85
        j = int(f * 399)
        tn = unit(BROW[min(j + 4, 399)] - BROW[max(j - 4, 0)])
        nn = np.array([-tn[1], tn[0]])
        off = w.normal() * 0.050 * (1.25 - 0.85 * f)
        a = mix(1.05, -0.10, min(f * 2.2, 1)) - off * 4
        d = np.cos(a) * tn + np.sin(a) * nn
        add(
            BROW[j] + nn * off,
            d,
            0.15 + 0.10 * w.random(),
            0.07,
            -0.18,
            0.0030,
            (0.20, 0.003, 0.010),
            (0.72, 0.030, 0.035),
            0,
        )
    pts = np.array(pts)
    att = np.array(att)
    k = []
    for C, off in ((UPPER, 1), (LOWER, -1)):
        e = C[np.linspace(0, 399, 15).astype(int)]
    return pts, att


HP, HA = hairs()


def rims():
    p = []
    a = []
    for C in (UPPER, LOWER):
        n = C[::7]
        z = ground(n[:, 0], n[:, 1])
        for i in range(0, len(n) - 13, 13):
            j = np.arange(i, i + 14)
            p.append(np.concatenate([n[j], z[j][:, None] + 0.012], 1))
            a.append([0.0042, 0.0042, 0.95, 0.050, 0.065, 0.95, 0.050, 0.065, 0, 1])
        j = np.arange(len(n) - 14, len(n))
        p.append(np.concatenate([n[j], z[j][:, None] + 0.012], 1))
        a.append([0.0042, 0.0042, 0.95, 0.050, 0.065, 0.95, 0.050, 0.065, 0, 1])
    return np.array(p), np.array(a)


RP, RA = rims()
# ---- ground under the flowers -------------------------------
nt, nr = 360, 230
rad = np.concatenate([np.geomspace(1, 2.6 / PR * 1.0, 150), np.geomspace(2.6 / PR * 1.05, 75 / PR, nr - 150)])
TH = np.linspace(0, 2 * np.pi, nt, endpoint=False)
gr = rad[:, None] * PR
GXX = IC[0] * (1) + gr * np.cos(TH)
GYY = IC[1] + gr * np.sin(TH)
gz, gn, gs = shade(GXX.ravel(), GYY.ravel())
gi = inside(GXX.ravel(), GYY.ravel())
gz = np.where(np.hypot(GXX.ravel() - IC[0], GYY.ravel() - IC[1]) < IR * 1.05, CZ - 0.01, gz)
GV = np.stack([GXX.ravel(), GYY.ravel(), gz], 1)
GC = np.where(
    gi[:, None], np.array([0.020, 0.030, 0.060]), np.array([0.060, 0.002, 0.006]) * (0.25 + 1.1 * gs[:, None])
)
gd_ = np.hypot(GXX.ravel() - IC[0], GYY.ravel() - IC[1])
GC = np.where((gd_ < IR * 1.05)[:, None], np.array([0.003, 0.008, 0.040]), GC)
ii = np.arange(nr - 1)[:, None] * nt + np.arange(nt)
jj = np.arange(nr - 1)[:, None] * nt + (np.arange(nt) + 1) % nt
GT = np.concatenate(
    [np.stack([ii, jj, ii + nt], -1).reshape(-1, 3), np.stack([jj, jj + nt, ii + nt], -1).reshape(-1, 3)]
).astype(np.int32)
# ---- the way in ---------------------------------------------
H0 = 3.24
rho0 = (H0 + DEEP) / SMALL
VV = 2.4
kt = np.array([0, 0.12, 0.215, 0.32, 0.45, 0.60, 0.74, 0.88, 1.0])
kr = np.log(np.array([rho0, (H0 * 0.52 + DEEP) / SMALL, 14.5, 8.2, 5.0, 3.9, 3.45, 3.60, H0]))
sl = PchipInterpolator(kt, kr).derivative()(kt)
sl[0] = -VV / (H0 + DEEP)
sl[-1] = -VV / H0
RHO = CubicHermiteSpline(kt, kr, sl)
ELV = PchipInterpolator(
    [0, 0.20, 0.31, 0.42, 0.56, 0.70, 0.82, 0.90, 1.0], np.radians([90, 90, 50, 20, 17, 34, 74, 89.6, 90])
)
AZM = PchipInterpolator([0, 0.17, 0.30, 0.46, 0.62, 0.80, 0.92, 1.0], np.radians([0, 0, -24, -40, -24, -5, 0, 0]))
LKZ = PchipInterpolator([0, 0.21, 0.44, 0.60, 0.84, 1], [0, 0, 0.40, 0.34, 0, 0])


def path(t):  # in units of the eye we are falling into; returns eye, axes (rows: right, up, back)
    p, e, a = np.exp(RHO(t)), ELV(t), AZM(t)
    d = np.array([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)])
    r = np.array([np.cos(a), np.sin(a), 0])
    L = np.array([IC[0], IC[1], 0.0]) + UP * LKZ(t)
    return L + d * p, np.stack([r, np.cross(d, r), d])


BLUE = np.array([[0.006, 0.018, 0.34], [0.070, 0.27, 1.75], [0.55, 0.92, 2.0]])
WHITE = np.array([[0.070, 0.085, 0.15], [0.78, 0.90, 1.22], [1.25, 1.30, 1.50]])
RAMP = np.array(
    [
        [[0.040, 0.000, 0.004], [0.30, 0.002, 0.014], [0.55, 0.03, 0.03]],
        [[0.10, 0.0010, 0.005], [0.92, 0.012, 0.030], [1.40, 0.13, 0.08]],
        [[0.24, 0.003, 0.009], [1.62, 0.045, 0.045], [1.95, 0.42, 0.20]],
    ]
)


def ramp(s):
    s = np.clip(s, 0, 1) * 2
    i = np.minimum(s.astype(int), 1)
    f = (s - i)[:, None, None]
    return RAMP[i] * (1 - f) + RAMP[i + 1] * f


PLAIN = RAMP[1][None]
COL = np.where(
    isw[:, None, None],
    mix(
        WHITE[None],
        np.array([[0.20, 0.02, 0.04], [1.35, 0.28, 0.36], [1.7, 0.8, 0.8]])[None],
        step(-0.80, -0.95, XY[:, 0])[:, None, None],
    ),
    ramp(SH),
)
GAIN = np.where(
    isw, (0.10 + 0.92 * SH) * (0.70 + 0.55 * rr[:, 7]), (0.11 + 0.60 * SH) * (0.52 + 0.95 * rr[:, 7] ** 1.5)
)


def clear():
    k = np.ones(len(XY), bool)
    for t in np.linspace(0.27, 1, 240):
        c, _ = path(t)
        k &= np.linalg.norm(HEAD - c, axis=1) > 3.6 * SZ + 0.10
    return k


KEEP = np.nonzero(clear())[0]
LR = np.log(np.maximum(np.hypot(XY[:, 0] - IC[0], XY[:, 1] - IC[1]), 0.3))
fogk = lambda d, r: np.exp(-np.maximum(d - 4.2, 0) * 0.42 / np.maximum(r, 3.24))
BL_ = lambda r: 1 / (1 + (r / 0.95) ** 2.2)  # how far the light of the blue one reaches


def light(tau, lr):  # the fire that runs over the land
    x = (mix(-1.3, 5.2, step(0.44, 0.72, tau) * 0.35 + 0.65 * np.clip((tau - 0.44) / 0.27, 0, 1)) - lr) / 0.55
    return step(0, 1, x), np.exp(-(((x - 0.5) / 0.55) ** 2))


def level(m, t, p, eye, bg, out):  # m=0: the eye behind us, 1: the one ahead, 2: the one it hides
    tau = t + 1 - m
    s = SMALL ** (m - 1.0)
    o = {0: -PLACE / SMALL, 1: np.zeros(3), 2: PLACE}[m]
    TW = 2 * np.pi * t
    fade = (
        float(1 - step(0.30, 0.42, t))
        if m == 0
        else float(mix(0.26, 1, step(0.04, 0.17, tau)) * step(-0.24, -0.02, tau))
    )
    if fade <= 0:
        return
    rl = p if m == 1 else (max(p * SMALL - DEEP, 0.1) if m == 0 else (p + DEEP) / SMALL)
    hz = lambda q: fogk(np.linalg.norm(q - eye, axis=-1) / s, rl)
    k = KEEP
    n = len(k)
    I = np.zeros((n, 30))
    I[:, :3] = HEAD[k] * s + o
    sw = 0.05 * np.sin(TW * (1 + np.floor(rr[k, 3] * 2)) + rr[k, 4] * 6.28)
    sz = 0.05 * np.sin(TW + rr[k, 5] * 6.28)
    T = TU[k] @ (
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
    lit, fr = light(tau, LR[k] + 0.35 * (rr[k, 3] - 0.5))
    bz = (
        BL_(np.exp(LR[k])) * float(mix(0.22, 1, step(0.28, 0.46, tau)))
        + 0.85
        * np.exp(-(((R_[k] - 7 * ((t * 10) % 1) ** 0.8) / (0.30 + 1.2 * ((t * 10) % 1))) ** 2))
        * (1 - (t * 10) % 1) ** 1.3
        * float(step(0.26, 0.40, tau))
    )[:, None, None]
    co = (
        COL[k] * lit[:, None, None]
        + PLAIN * (0.25 * (1 - lit[:, None, None]))
        + BLUE[None] * bz * (0.55 - 0.47 * lit[:, None, None])
    )
    I[:, 3:12] = T.reshape(n, 9)
    I[:, 12] = SZ[k] * s * np.where(isf[k], np.maximum(1 - 1.6 * light(tau, LR[k])[0], 0), 1)
    I[:, 13] = (rr[k, 6] * 6).astype(int)
    I[:, 14] = 0.24 + 0.76 * step(0, 0.9, lit)
    bt = (t * 10) % 1
    pu = np.exp(-(((R_[k] - 9 * bt**0.8) / (0.35 + 2 * bt)) ** 2)) * (1 - bt) ** 1.2 * lit
    I[:, 15:24] = co.reshape(n, 9)
    I[:, 24] = GAIN[k] * (lit + 0.45 * pu + 1.3 * fr) + (1 - lit) * (0.62 + 0.3 * rr[k, 7])
    I[:, 25] = np.where(isw[k], 0.50, 0.6 + 1.1 * SH[k] + 2.2 * (rr[k, 5] > 0.72)) * (0.10 + 0.90 * lit) + 1.8 * fr
    I[:, 27] = STEM[k]
    I[:, 28] = fade * hz(I[:, :3])
    I[:, 29] = rr[k, 4] * 6.28
    out["I"].append(I[I[:, 12] > 1e-4 * s])
    wd = 1 + 0.42 * float(step(0, 0.13, t)) if m == 0 else 1.0
    sp = float(step(0.26, 0.50, tau) * (1 - step(0.62, 0.86, tau))) if m == 1 else 0.0
    for l in range(3):
        v = 6 + l + 3 * (m == 0)
        pp, q = BASE[l] if wd == 1 and sp == 0 else iris(v, l, wd, sp)
        pp, q = C32(pp), C32(q)
        if m < 2:
            lib.setv(v, 0, c_(pp), c_(q))
        J = np.zeros((1, 30))
        J[0, :3] = CEN * s + o
        J[0, 3:12] = np.eye(3).ravel()
        J[0, 12] = IS * s
        J[0, 13] = v
        J[0, 15:24] = (BLUE * np.array([[0.55, 0.62, 0.80], [0.95, 1.0, 1.0], [1.6, 2.3, 1.12]])[l]).ravel()
        J[0, 24] = (0.74, 0.88, 1.15)[l] * (1 + 0.25 * np.exp(-bt * 6)) * (1 + 0.25 * float(1 - light(tau, 0.0)[0]))
        J[0, 25] = (0.0, 0.55, 1.0)[l]
        J[0, 28] = (
            (fade if m != 1 else max(fade, 0.57)) * (1 if m < 2 else 2.2 * fade / 0.26) * float(hz(J[:, :3])[0])
        )
        J[0, 28] = min(J[0, 28], 1)
        out["I"].append(J)
    ca = float(step(0.86, 0.97, tau)) if m == 1 else (float(1 - step(0.03, 0.15, t)) if m == 0 else 0.0)
    if ca > 0:
        for x_, y_, z_, k_ in (
            (-0.120, 0.150, 0.20, 0.021),
            (-0.082, 0.118, 0.20, 0.011),
            (0.118, -0.150, 0.14, 0.009),
        ):
            J = np.zeros((1, 30))
            J[0, :3] = (CEN + [x_, y_, z_]) * s + o
            J[0, 3:12] = np.eye(3).ravel()
            J[0, 12] = k_ * s * (0.4 + 0.6 * ca)
            J[0, 13] = 2
            J[0, 14] = 1
            J[0, 15:24] = np.array([[0.5, 0.6, 0.9], [2.2, 2.4, 2.9], [2.6, 2.7, 3.0]]).ravel()
            J[0, 24] = ca * 1.25
            J[0, 25] = 0.25 * ca
            J[0, 28] = ca
            out["I"].append(J)
    gv = GV.copy()
    if wd != 1:
        d = gd_
        f = np.clip(1 - (d - PR) / (IR - PR), 0, 1) * (wd - 1) * PR
        gv[:, 0] += np.cos(np.tile(TH, nr)) * f
        gv[:, 1] += np.sin(np.tile(TH, nr)) * f
    gl, _ = light(tau, np.log(np.maximum(gd_, 0.3)))
    gc = (
        GC * gl[:, None]
        + np.array([0.006, 0.001, 0.003]) * (1 - gl[:, None])
        + BL_(gd_)[:, None]
        * float(mix(0.22, 1, step(0.28, 0.46, tau)))
        * np.array([0.004, 0.018, 0.105])
        * (1 - 0.75 * gl[:, None])
    )
    gv = gv * s + o
    f = hz(gv)[:, None] * fade
    out["G"].append((gv, bg + (gc - bg) * f))
    A = np.concatenate([HA, RA]).copy()
    pt = np.concatenate([HP, RP])
    la, fa = light(tau, np.log(np.maximum(np.hypot(pt[:, 0, 0] - IC[0], pt[:, 0, 1] - IC[1]), 0.3)) + 0.25)
    A[:, :2] *= s
    A[:, 2:8] = (
        A[:, 2:8] * (0.035 + 0.965 * la[:, None] + 0.7 * fa[:, None])
        + np.tile(np.array([0.006, 0.028, 0.15]), 2)
        * (BL_(np.hypot(pt[:, 0, 0] - IC[0], pt[:, 0, 1] - IC[1])) * (1 - la))[:, None]
    )
    A[:, 8] *= 0.03 + 0.97 * la + 1.2 * fa
    sway = np.zeros_like(pt)
    u = np.linspace(0, 1, 14)[None, :, None] ** 2
    ph = np.arange(len(pt))[:, None, None] * 0.35
    sway[..., :1] = 0.012 * u * np.sin(TW * 2 + ph)
    sway[len(HP) :] = 0
    q = (pt + sway) * s + o
    A[:, 9] *= fade * hz(q[:, 7])
    out["H"].append((q, A))


DR = np.random.default_rng(33)
DP = DR.random((900, 5))


def dust(t):
    r = 0.42 * np.exp(DP[:, 0] * 4.3)
    a = DP[:, 1] * 6.283
    p = np.stack([r * np.cos(a), r * np.sin(a), 0.05 + DP[:, 2] ** 1.4 * np.maximum(r, 0.8) * 1.2], 1)
    p[:, 2] += 0.04 * np.sin(2 * np.pi * (t + DP[:, 3]))
    c = np.where(DP[:, 3:4] < 0.35, np.array([[1.9, 1.0, 0.25]]), np.array([[0.45, 0.65, 1.6]])) * (0.25 + DP[:, 4:5])
    w = 0.0042 * (0.5 + DP[:, 4]) * np.maximum(1, r / 1.5) ** 0.8
    o = []
    for m in (0, 1):
        s, f = (
            (1 / SMALL, 0.6 * (1 - step(0.25, 0.4, t)))
            if m == 0
            else (1.0, step(0.1, 0.3, t) * mix(1, 0.6, step(0.8, 1, t)))
        )
        q = p * s + (0 if m else -PLACE / SMALL)
        o.append(np.concatenate([q, (w * s)[:, None], c * f], 1))
    return C32(np.concatenate(o))


CY = 0.545
ST = np.random.default_rng(4)
SD = unit(ST.normal(size=(2600, 3)) * np.array([1, 1, 0.62]))
SD[:, 2] = np.abs(SD[:, 2])
SB = ST.random(2600)


def picture(t, seed=1):
    t = t % 1.0
    eye, O = path(t)
    e = ELV(t)
    low = float(1 - step(np.radians(24), np.radians(78), e))
    p = float(np.exp(RHO(t)))
    lit = float(light(t, 3.2)[0])
    F = 1560 * S
    cy = TOP * CY
    hc = mix(np.array([0.014, 0.034, 0.150]), np.array([0.120, 0.012, 0.050]), lit)
    bg = C32(hc * low * 0.80)
    hz = cy - F * np.tan(np.clip(e, 0, 1.4))
    yy = np.arange(TOP, dtype=np.float32)[:, None]
    xx = np.arange(W, dtype=np.float32)[None]
    sky = np.where(yy < hz, np.exp(-np.abs((yy - hz) / (300 * S)) ** 1.35), 1.0)
    c = np.empty((TOP, W, 3), np.float32)
    c[:] = np.array([0.0015, 0.0020, 0.0070], np.float32)
    c += (sky[..., None] * hc.astype(np.float32) * 0.80 + np.array([0.003, 0.005, 0.024], np.float32)) * low
    z = np.full((TOP, W), 1e9, np.float32)
    lt = unit(O[0] * -0.45 + O[1] * 0.75 - O[2] * 0.45 * low + O[2] * 0.6 * (1 - low))
    cam = C32([*eye, *O.ravel(), F, W / 2, cy, *lt, 0.02])
    lib.begin(c_(c), c_(z), W, TOP, c_(cam))
    o = dict(I=[], G=[], H=[])
    for m in (0, 1, 2):
        level(m, t, p, eye, bg, o)
    if low > 0.02:
        q = SD * 4000
        tw = 0.6 + 0.4 * np.sin(2 * np.pi * (t * 3 + SB * 9))
        g = (
            (np.array([0.55, 0.70, 1.3]) + (SB[:, None] > 0.8) * np.array([0.9, 0.3, -0.4]))
            * (SB[:, None] ** 6 * 2.6 + 0.22)
            * tw[:, None]
            * low
            * step(0.02, 0.35, SD[:, 2:3])
        )
        D = C32(np.concatenate([q, (4000 * 0.00055 * (0.5 + 1.1 * SB**5))[:, None], g], 1))
        lib.glow(c_(D), len(D))
    for v, k in o["G"]:
        q = C32(np.concatenate([v, k], 1))
        lib.mesh(c_(q), len(q), c_(GT), len(GT))
    I = np.concatenate(o["I"])
    d = np.linalg.norm(I[:, :3] - eye, axis=1)
    I = C32(I[np.argsort(-d)])
    lib.lilies(c_(I), len(I), c_(bg), cf(0.0))
    for q, a in o["H"]:
        q, a = C32(q), C32(a)
        lib.strands(c_(q), c_(a), len(a), q.shape[1])
    D = dust(t)
    lib.glow(c_(D), len(D))
    for s_, o_, g_ in ((1 / SMALL, -PLACE / SMALL, 1 - step(0.03, 0.15, t)), (1.0, np.zeros(3), step(0.86, 0.97, t))):
        if g_ > 0:
            D = C32(
                [
                    [*((CEN + [x_, y_, z_ + 0.02]) * s_ + o_), r_ * s_, *(np.array([0.75, 0.9, 1.35]) * g_ * b_)]
                    for x_, y_, z_, r_, b_ in (
                        (-0.120, 0.150, 0.20, 0.034, 1.5),
                        (-0.082, 0.118, 0.20, 0.018, 1.0),
                        (0.118, -0.150, 0.14, 0.020, 0.6),
                    )
                ]
            )
            lib.glow(c_(D), len(D))
    hi_ = float(light(t, 1.0)[0]) if t > 0.2 else float(1 - step(0.10, 0.22, t))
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
        cf(mix(0.34, 0.20, hi_)),
        cf(mix(0.46, 0.22, hi_)),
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
