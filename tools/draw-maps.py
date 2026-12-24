# Draws the swamp, the treetops and the castle in the look of the first map, the castle's chandelier, and the small
# pictures you choose a map with. Needs numpy and pillow. Run in the game's folder: python3 tools/draw-maps.py [names]
# 564 x 356 big pixels, saved four times as large. y = 0 is the top of the arena and 238 is the floor, as in js/sim.js.
import sys
import numpy as np
from PIL import Image, ImageDraw
W, U, H, Z = 564, 54, 356, 4
Y, X = np.mgrid[-U:H - U, 0:W].astype(float); X += .5; Y += .5
bg = np.zeros((H, W, 3))
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
ramp = lambda *c: np.array([rgb(x) for x in c])
def fill(m, c, a=1.):
    c = rgb(c) if isinstance(c, str) else c
    if c.ndim == 3: c = c[m]
    bg[m] = bg[m] * (1 - a) + c * a
def tone(cols, v): return ramp(*cols)[np.clip((v * len(cols)).astype(int), 0, len(cols) - 1)]
def poly(p):
    im = Image.new('L', (W, H)); ImageDraw.Draw(im).polygon([(a, b + U) for a, b in p], fill=255); return np.array(im) > 0
def zig(x, per, amp=1., ph=0): t = ((x + ph) / per) % 1; return amp * (1 - abs(2 * t - 1))
def disc(x, y, r, sy=1.): return np.hypot(X - x, (Y - y) * sy) < r
def dot(x, y, c, w=1, h=1):
    x, y = int(x), int(y) + U; bg[max(0, y):max(0, y + h), max(0, x):max(0, x + w)] = rgb(c)
def leaves(cx, cy, rx, ry, n, sd, C):
    r = np.random.RandomState(sd)
    for k, c in enumerate(C):
        f = k / len(C)
        for _ in range(int(n * (1 - .5 * f))):
            a, q = r.rand() * 6.28, r.rand() ** .5 * (1 - .12 * f)
            px, py, R = cx + np.cos(a) * q * rx - 7 * f, cy + np.sin(a) * q * ry - 5 * f, r.uniform(6.5, 11) * (1 - .62 * f)
            fill(np.hypot(X - px, (Y - py) * 1.15) < R * (1 + .18 * np.sin(6 * np.arctan2(Y - py, X - px) + a)), c)
def bark(m, cols, mid, half, seed=0, edge=None, light=-1):
    v = zig(X + 3 * np.sin(Y * .09 + seed), 13, 1) * .8 + .35 * zig(X * 1.3 + Y * .2, 7, 1) + light * (X - mid) / (half * 1.6)
    fill(m, ramp(*cols)[np.clip((v * 2.2 + 1.2).astype(int), 0, len(cols) - 1)])
    if edge:
        s = np.roll(m, 2 if light < 0 else -2, 1); fill(m & ~s & (X > 3) & (X < W - 3), edge)
def vine(x, y, l, c, c2, sd=0):
    fill((abs(X - x - 1.6 * np.sin(Y * .2 + sd)) < .8) & (Y > y) & (Y < y + l), c)
    for k in range(3, int(l), 6): fill(disc(x + 1.6 * np.sin((y + k) * .2 + sd) + 2 * (-1) ** (k // 6), y + k, 1.7), c2)
def cloud(x, y, s, c1, c2):
    for u, v, r in ((-34, 5, 9), (-18, 0, 13), (2, -5, 16), (20, 0, 12), (36, 5, 8)): fill(disc(x + u * s, y + v * s, r * s, 1.5) & (Y < y + 7 * s), c1)
    for u, v, r in ((-20, -3, 8), (0, -9, 11), (18, -3, 7)): fill(disc(x + u * s, y + v * s, r * s, 1.5), c2)
def finish(path, lights, rays=None, dark=.42, motes=(), n=40, seed=4):
    im = np.asarray(Image.fromarray(np.clip(bg, 0, 255).astype('uint8')).resize((W * Z, H * Z), 0)).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); yy -= U - .5; xx += .5
    L = np.zeros((H, W, 3), np.float32)
    for x, y, r, c, a in lights: L += (rgb(c) * (np.clip(1 - np.hypot(xx - x, yy - y) / r, 0, 1) ** 2 * a)[..., None]).astype(np.float32)
    if rays: L += rays(xx, yy)
    v = 1 - dark * np.clip(np.hypot((xx - 282) / 330, (yy - 130) / 180) - .6, 0, 1)
    big = lambda z: np.asarray(Image.fromarray(np.clip(z, 0, 255).astype('uint8')).resize((W * Z, H * Z), 2)).astype(np.float32)
    im = (255 - (255 - im) * (255 - big(L)) / 255) * (big(v * 255)[..., None] / 255)
    r = np.random.RandomState(seed)
    for _ in range(n):
        x, y = r.randint(0, W) * Z, (r.randint(20, 235) + U) * Z; im[y:y + Z, x:x + Z] = rgb(r.choice(motes))
    Image.fromarray(im.astype('uint8')).save(path)
def outline(m, c):
    o = m.copy()
    for a, b in ((1, 0), (-1, 0), (1, 1), (-1, 1)): o |= np.roll(m, a, b)
    fill(o & ~m, c)

# ------------------------------------------------------------------ The swamp
def swamp():
    rs = np.random.RandomState(3)
    fill(X > -1, tone(['#10183a', '#152348', '#1b3356', '#234a66', '#2f6673', '#48877c', '#77ac82', '#b3cd8c', '#e2e3a0'], (Y + 54) / 262))
    for _ in range(70): dot(rs.randint(0, W), rs.randint(-52, 50), rs.choice(['#9fc4d8', '#d8efe0', '#5f88a0']))
    fill(disc(300, 98, 52), '#8fbf92', .3); fill(disc(300, 98, 42), '#cfe0a0', .35); fill(disc(300, 98, 33), '#f6f2c4'); fill(disc(292, 90, 6), '#dfe0a8'); fill(disc(312, 104, 8), '#e4e4ae'); fill(disc(300, 116, 4), '#dfe0a8')
    for x, y, l in ((60, 70, 90), (380, 62, 120), (210, 108, 130), (440, 118, 80)): fill((abs(X - x - l / 2) < l / 2 - abs(Y - y) * 6) & (abs(Y - y) < 4), '#7fb091', .55)
    # Trees far away, paler the further they are
    def tree(x, w, foot, c, c2, crown, sd):
        r = np.random.RandomState(sd); mid = x + 4 * np.sin(Y * .03 + sd); up = np.clip(foot - Y, 0, 400)
        half = w * (.5 + .9 * np.exp(-up / (w * 1.6)))
        m = (abs(X - mid) < half) & (Y < foot); fill(m, c); fill(m & (X < mid - half * .45), c2)
        for d in (-1, 1): # roots that stand in the water
            for k in range(3): fill((abs(X - (x + d * (w * .5 + (k + 1) * w * .55 * np.clip(1 - (foot - Y) / (w * (1.2 + .5 * k)), 0, 1) ** .6))) < max(1, w * .12)) & (Y < foot + 1) & (Y > foot - w * (1.2 + .5 * k)), c)
        for k in range(5):
            a = x + r.uniform(-w * 2.4, w * 2.4); b = crown + r.uniform(-20, 16)
            leaves(a, b, w * 1.5 + 6, 10, 9, sd * 9 + k, [c, c, c2])
            for _ in range(4):
                q = a + r.uniform(-w * 1.6, w * 1.6); fill((abs(X - q) < 1) & (Y > b) & (Y < b + r.uniform(14, 40)), c)
    for i, x in enumerate((22, 88, 140, 196, 246, 352, 398, 462, 540)): tree(x, 7, 208, '#4b8079', '#5b9485', 6 + 12 * (i % 3), 11 + i)
    for k in range(4): fill((Y > 172 + k * 9 + 3 * np.sin(X * .03 + k)) & (Y < 214), '#b9d6a0', .13)
    for i, x in enumerate((58, 166, 432, 506)): tree(x, 13, 216, '#255057', '#33686a', -12 + 10 * (i % 2), 31 + i)
    # Water behind the bank
    wt = Y > 204
    fill(wt, tone(['#8dbb8c', '#5d9a86', '#3b7a78', '#2a6068', '#1f4c5a'], (Y - 204) / 46))
    for _ in range(170):
        y = rs.randint(205, 238); x = rs.randint(0, W); l = rs.randint(3, 8 + (y - 200) // 3); near = abs(x + l / 2 - 300) < 26 + (y - 204)
        dot(x, y, '#f6f2c4' if near and rs.rand() < .8 else rs.choice(['#6fae92', '#23525c', '#9fcfa0']), l)
    # The old frog idol, half sunk
    O, D, M, Lt = '#0f2a33', '#2a4f50', '#437066', '#6b9a78'
    b = poly([(352, 226), (348, 196), (358, 176), (376, 164), (412, 164), (430, 176), (440, 196), (436, 226)]) | disc(374, 160, 14) | disc(414, 160, 14)
    outline(b, O); fill(b, M); fill(b & (X > 404 + zig(Y, 17, 6)), D); fill(b & (zig(X * .8 + Y, 29) > .86), D); fill(b & (Y < 170) & (X < 410) & (zig(X + Y, 11) > .3), Lt)
    for x in (374, 414): fill(disc(x, 158, 9), O); fill(disc(x, 158, 7), '#c8f06a'); fill((abs(X - x) < 6) & (abs(Y - 158) < 1.6), '#16301c')
    fill((abs(Y - 184 - ((X - 394) / 15) ** 2 * -1.2) < 1.6) & (abs(X - 394) < 34), O)
    for x in (367, 421): fill((abs(X - x) < 8) & (Y > 200) & (zig(X, 5.4) > .35), O)
    for x, y, r in ((356, 180, 5), (432, 184, 6), (394, 166, 4), (362, 208, 5)): leaves(x, y, r, 3, 4, int(x), ['#2c7a4a', '#4fa353', '#93cf5c'])
    # The bank everyone fights on
    top = 221 + 3 * np.sin(X * .02 + 1) + 1.4 * np.sin(X * .07); bank = Y > top
    fill(bank, tone(['#5b8a46', '#467a42', '#34663e', '#29533a', '#204435', '#18362f', '#122a29'], (Y - 220) / 82)); fill(bank & (Y < top + 2), '#a5cf5e')
    for _ in range(26):
        x, y, w = rs.randint(20, 545), rs.randint(228, 292), rs.randint(14, 40); m = (np.hypot((X - x) / w, (Y - y) / (w * .17)) + .1 * np.sin(X * .4) < 1) & bank
        fill(m, '#1d4a55'); fill(m & (Y < y - w * .06), '#16373f'); fill(m & (abs(Y - y - w * .05) < .8) & (zig(X + 5 * np.sin(X * .13), 23) > .45), '#8fc8a0')
    for _ in range(900):
        x, y = rs.randint(0, W), rs.randint(224, 300); h = rs.randint(1, 4)
        if y > 221 + 3 * np.sin(x * .02 + 1) + 5: dot(x, y - h, rs.choice(['#6fa04a', '#3f7c43', '#275a3c', '#1a4034']), 1, h)
    # Big trees at both sides: the walls
    B = ['#141a26', '#22303a', '#33454a', '#4a615a', '#6d8568']
    for s in (0, 1):
        q = W - X if s else X
        edge = 40 + 4 * np.sin(Y * .045 + s) + np.clip(Y - 188, 0, 60) ** 1.5 * .055 * (Y < 246)
        m = (q < edge) & (Y < 244); bark(m, B, (W - 18) if s else 18, 30, s, '#b9d98a' if s else '#8fb88a', 1 if s else -1); 
        for k in range(6):
            x, y = rs.randint(2, 40), rs.randint(60, 236); leaves(W - x if s else x, y, 6, 3, 4, k + s * 9, ['#24593f', '#3d8a49', '#83c456'])
        for k in range(4): # glowing mushrooms
            y = (206, 199, 88, 82)[k]; x = (44, 37, 38, 32)[k]; x = W - x if s else x
            fill((abs(X - x) < 1.4) & (Y > y) & (Y < y + 6), '#cfe8d8'); fill((np.hypot((X - x) / 6, (Y - y) / 5) < 1) & (Y < y + 1), '#2fb6a8'); fill((np.hypot((X - x + 1) / 4, (Y - y + 1) / 3) < 1) & (Y < y), '#a6ffe6')
    # Branches from the walls
    for s in (0, 1):
        f = lambda p: poly([(W - a if s else a, b) for a, b in p])
        m = f([(30, 148), (134, 147), (142, 151), (120, 157), (84, 163), (56, 178), (30, 190)]); outline(m, '#0c1420'); bark(m, B, 90, 90, 3); fill(m & (Y > 157 - (0 if s else 0) + zig(X, 11, 5)), '#1b2630')
        q = W - X if s else X
        fill((q > 40) & (q < 142) & (Y > 145) & (Y < 150 + zig(X, 8, 4)), '#2f7a42'); fill((q > 40) & (q < 142) & (Y > 145) & (Y < 147.2), '#b4e060')
        for x, l in ((62, 30), (78, 18), (104, 26), (120, 13), (132, 20)): vine(W - x if s else x, 150, l, '#3a7a48', '#6aae50', x)
    # The stump in the middle
    m = (abs(X - 282 - 2 * np.sin(Y * .1)) < 45 + np.clip(Y - 206, 0, 40) ** 1.4 * .22) & (Y > 184) & (Y < 240 + zig(X, 21, 6)); outline(m, '#0c1420'); bark(m, ['#1d1a24', '#33292e', '#4d3d38', '#6b5644', '#917653'], 282, 52, 5, '#d8d08c')
    e = np.hypot((X - 282) / 52, (Y - 185) / 5.4); fill(e < 1.05, '#0c1420'); fill(e < 1, '#a88a5c'); fill((e < .8) & (e > .62), '#7e6446'); fill((e < .42) & (e > .24), '#7e6446'); fill((e < 1) & (Y < 182.3), '#e4cf8a')
    fill((e < 1) & (abs(X - 282) > 34), '#4f9a48'); fill((e < 1) & (abs(X - 282) > 34) & (Y < 184), '#a5d85c')
    for x, l in ((236, 24), (250, 14), (318, 28), (330, 16)): vine(x, 186, l, '#3a7a48', '#6aae50', x)
    # The hanging planks above it
    for x in (244, 320): fill((abs(X - x - 1.2 * np.sin(Y * .13)) < 1.2) & (Y < 106), '#2c5a40'); [fill(disc(x + 2 * (-1) ** (k // 7), k, 2), '#5da04e') for k in range(-50, 100, 7)]
    m = (abs(X - 282) < 45) & (Y > 103) & (Y < 111); outline(m, '#0c1420'); fill(m, '#6e5a42'); fill(m & (Y > 108), '#443832'); fill(m & (zig(X, 15) < .12), '#2a2226'); fill(m & (Y < 105.2), '#b4e060'); fill(m & (Y < 107) & (Y > 105) & (zig(X, 9) > .4), '#3f8a45')
    for x, l in ((252, 13), (276, 20), (306, 11)): vine(x, 111, l, '#3a7a48', '#6aae50', x)
    # Leaves and moss that hang in from above
    for s in (0, 1):
        for x, y, a, b in ((20, -34, 74, 26), (96, -48, 60, 16)): leaves(W - x if s else x, y, a, b, 70, x + s, ['#0e2230', '#143440', '#1d4a48', '#2c6a50', '#4f9455'])
        for k in range(17):
            x = 4 + k * 8.5 + rs.uniform(-3, 3); l = rs.uniform(16, 52) * (1 - k / 26); fill((abs((W - X if s else X) - x) < 1.5 * np.clip(1 - (Y + 14) / (l + 14), .3, 1)) & (Y > -28) & (Y < l - 8), rs.choice(['#1d4a48', '#2c6a50', '#397a55']))
    # Reeds and lily pads up close
    for _ in range(46):
        x = rs.choice([rs.randint(0, 150), rs.randint(410, 564), rs.randint(0, 564)]); h = rs.randint(12, 34); c = rs.choice(['#0c2024', '#12302e', '#1a4034']); d = rs.uniform(-.2, .2)
        fill((abs(X - x - d * (302 - Y)) < 1) & (Y > 302 - h), c)
        if h > 24: fill((abs(X - x - d * (302 - Y)) < 2) & (Y > 300 - h) & (Y < 308 - h), '#4a3428')
    for i in range(W): dot(i, 298 - int(2 * abs(np.sin(i * .37)) + rs.randint(0, 3)), '#0c2024' if i % 3 else '#173a34', 1, 12)
    glow = [(300, 98, 190, '#e8e08a', .42), (300, 98, 60, '#fff6c0', .4), (374, 158, 26, '#c8f06a', .5), (414, 158, 26, '#c8f06a', .5), (300, 212, 130, '#d8e08a', .22)]
    for x, y in ((44, 204), (520, 204), (36, 84), (528, 84)): glow.append((x, y, 44, '#3fe6cc', .5))
    r = np.random.RandomState(12)
    for _ in range(26): x, y = r.randint(50, 514), r.randint(90, 232); dot(x, y, '#f4ff9a', 1 + (_ % 3 == 0)); glow.append((x, y, 11, '#d8ff6a', .55))
    return glow, None, .5, ['#d8ff9a', '#a6ffe6'], 14

# ------------------------------------------------------------------ The treetops
def treetops():
    rs = np.random.RandomState(5)
    fill(X > -1, tone(['#2c2f6b', '#3b3a7d', '#54468c', '#774f96', '#a05c97', '#c96f90', '#e88a86', '#f8a97e', '#ffca86', '#ffe3a2'], (Y + 54) / 268))
    for _ in range(46): dot(rs.randint(0, W), rs.randint(-52, 20), rs.choice(['#c8b8f0', '#f0dcff', '#8f80c8']))
    fill(disc(196, 150, 50), '#ffd08a', .45); fill(disc(196, 150, 38), '#ffe7a8', .7); fill(disc(196, 150, 28), '#fffbe0')
    cloud(92, 34, 1., '#8a5a9c', '#d98aa4'); cloud(440, 22, 1.2, '#7a5499', '#c47fa8'); cloud(330, 66, .8, '#c87498', '#ffb79c'); cloud(500, 92, .7, '#e08c90', '#ffd0a4'); cloud(60, 104, .6, '#f0a088', '#ffe0b0')
    # Giant trees that stand out of the clouds
    def giant(x, w, y, c, cols, sd):
        r = np.random.RandomState(sd); m = (abs(X - x - 3 * np.sin(Y * .03 + sd)) < w * (.5 + .1 * np.sin(Y * .1))) & (Y > y); fill(m, c[0]); fill(m & (X < x - w * .1), c[1])
        for k in range(3):
            a, b = x + (k - 1) * w * 2.4, y + abs(k - 1) * 13 + 4; leaves(a, b, w * 2.1, w * 1.15, 22, sd + k, cols)
    for x, w, y, sd in ((272, 7, 128, 2), (346, 9, 112, 3), (418, 6, 134, 4), (488, 8, 122, 5), (84, 7, 136, 7)): giant(x, w, y, ['#a5627f', '#cf8488'], ['#a8607f', '#bd6f82', '#d98a84', '#f2ab88'], sd)
    def sea(y0, c1, c2, c3, sd, r0, step):
        r = np.random.RandomState(sd)
        for x in range(-10, W + 20, step):
            y = y0 + 6 * np.sin(x * .02 + sd) + r.uniform(-4, 4); R = r.uniform(.7, 1.2) * r0
            fill(disc(x, y, R, 1.25), c1); fill(disc(x - R * .18, y - R * .2, R * .74, 1.25), c2); fill(disc(x - R * .3, y - R * .36, R * .4, 1.3), c3)
        fill(Y > y0 + r0 * .5 + 6 * np.sin(X * .02 + sd), c1)
    sea(196, '#e2938f', '#f3b095', '#ffd2a6', 1, 15, 15)
    for x, w, y, sd in ((222, 14, 150, 12), (386, 15, 146, 14)): giant(x, w, y, ['#6d3f63', '#8d5268'], ['#5f3a60', '#7a4766', '#a35c66', '#cf7d62', '#f0a862'], sd)
    sea(222, '#c0708f', '#df8f97', '#ffc0a0', 3, 19, 17); sea(256, '#8d5488', '#b56f94', '#eaa09c', 6, 24, 19); sea(290, '#5a3d78', '#7b5088', '#b87496', 9, 24, 18)
    # Birds
    for x, y in ((240, 60), (252, 66), (232, 70), (408, 82), (420, 78)):
        for d in (-1, 1):
            for k in range(5): dot(x + d * k, y - [0, 1, 2, 2, 1][k], '#4a2f5c')
    B = ['#2b1726', '#4a2730', '#743f38', '#a5633f', '#dc9a55']; G = ['#4a1f3c', '#7a2c3a', '#b04a36', '#d9743a', '#f3a544', '#ffd873']
    # The trunks at both sides: walls you can climb back up on
    for s in (0, 1):
        q = W - X if s else X; m = q < 38 + 3 * np.sin(Y * .04 + s * 2); bark(m, B, W - 16 if s else 16, 30, s, '#ffd79a', 1 if s else -1)
        x = W - 20 if s else 20; e = np.hypot((X - x) / 8, (Y - 96) / 12); fill(e < 1, '#4a2730'); fill(e < .72, '#1c0f1c')
        # A shelf mushroom above each gap
        for y, a in ((192, 86), (204, 58)):
            c = np.hypot((q - 34) / (a - 34), (Y - y - 1) / 12); m = (q > 34) & (c < 1) & (Y > y); outline(m, '#24101e'); fill(m, '#e9d2b0'); fill(m & (zig(X, 5) < .3) , '#b89078'); fill(m & (Y < y + 5), '#c8452e'); fill(m & (Y < y + 1.8), '#ff9a5a')
            for k in (44, 58, 72): fill((abs(q - k) < 2.6) & (abs(Y - y - 3) < 1.2) & (k < a - 6), '#ffe9c8')
    # The bough everyone fights on, with a gap at both ends
    t = np.clip(1 - ((X - 282) / 166) ** 8, 0, 1); bot = 243 + 20 * np.clip(1 - ((X - 282) / 162) ** 2, 0, 1) ** .7 + zig(X, 17, 3)
    m = (abs(X - 282) < 162) & (Y > 238) & (Y < bot); outline(m, '#1c0f1c')
    v = zig(Y + 3 * np.sin(X * .06), 9, 1) * .8 + .4 * zig(Y * 1.4 + X * .15, 6, 1) - (Y - 250) / 22; fill(m, ramp(*B)[np.clip((v * 2.1 + .9).astype(int), 0, 4)])
    for x in (176, 292, 372): e = np.hypot((X - x) / 7, (Y - 251) / 4.4); fill((e < 1) & m, '#2b1726'); fill((e < .6) & m, '#743f38')
    # It hangs in the crown of the tree below
    for x, y, rx, n, sd in ((168, 267, 48, 34, 1), (396, 267, 50, 34, 2), (282, 278, 96, 60, 3)): leaves(x, y, rx, 13, n, sd, G)
    m2 = (abs(X - 282) < 163) & (Y > 235.5) & (Y < 240 + zig(X, 9, 5)); fill(m2, '#7d8a36'); fill(m2 & (Y < 238), '#d8e060')
    for _ in range(170):
        x = rs.randint(121, 443); h = rs.randint(1, 5); dot(x, 237 - h, rs.choice(['#b8cc50', '#8a9a3c', '#e8d860']), 1, h)
    for x, l in ((130, 22), (148, 14), (206, 18), (330, 20), (414, 15), (434, 24)): vine(x, 243, l, '#7a5a34', '#c0a040', x)
    # The long rope bridge in the middle
    for x in (194, 370):
        fill((abs(X - x) < 1.2) & (Y < 166), '#4a2f3a'); fill((abs(X - x + .8) < .6) & (Y < 166) & (zig(Y, 5) > .5), '#c89a68')
    m = (abs(X - 282) < 92) & (Y > 163) & (Y < 170); outline(m, '#24101e'); fill(m, '#a5633f'); fill(m & (Y > 167.4), '#5f3434'); fill(m & (zig(X, 12) < .17), '#3a1c28'); fill(m & (Y < 165), '#ffc878')
    r1 = 147 + 13 * (1 - ((X - 282) / 88) ** 2); fill((abs(Y - r1) < .9) & (abs(X - 282) < 88), '#6e4440')
    for x in range(206, 366, 16): fill((abs(X - x) < .6) & (Y > r1) & (Y < 164), '#6e4440')
    # Left: a nest. Right: the porch of a tree house
    leaves(154, 122, 42, 9, 20, 41, G[:5]); m = (abs(X - 152) < 38) & (Y > 111) & (Y < 126 - ((X - 152) / 14) ** 2 * 1.1); outline(m, '#24101e'); fill(m, '#6e4a34'); fill(m & (zig(X + Y * 2, 7) > .55), '#a87a46'); fill(m & (zig(X - Y * 2.4, 9) > .7), '#3e2628'); fill(m & (Y < 113), '#ffd98a')
    for x in (150, 158): fill((np.hypot((X - x) / 3.6, (Y - 109) / 4.6) < 1) & (Y < 112), '#e8f0f4'); fill(disc(x - 1, 108, 1.3), '#ffffff'); fill(disc(x + 1, 110, 1), '#8fb0d8')
    fill(poly([(0, 126), (118, 113), (118, 117), (0, 140)]), '#4a2730'); fill(poly([(0, 126), (118, 113), (118, 114.6), (0, 129)]), '#dc9a55')
    hx = 446; m = (abs(X - hx) < 27) & (Y > 74) & (Y < 112); outline(m, '#24101e'); fill(m, '#8a5038'); fill(m & (zig(Y, 7) < .2), '#5f3434'); fill(m & (X < hx - 20), '#c07a48')
    fill((abs(X - hx - 6) < 7) & (Y > 88) & (Y < 112), '#3a1c28'); fill((abs(X - hx - 6) < 5) & (Y > 90) & (Y < 112), '#ffcf6a'); fill(disc(hx - 13, 92, 6), '#3a1c28'); fill(disc(hx - 13, 92, 4.4), '#ffe08a'); fill((abs(X - hx + 13) < .7) & disc(hx - 13, 92, 5), '#3a1c28')
    r = poly([(408, 78), (446, 46), (486, 78)]); outline(r, '#24101e'); fill(r, '#b04a36'); fill(r & (zig(Y + abs(X - hx) * .1, 8) < .22), '#6d2834'); fill(r & (X < hx) & (Y < 78 - (X - 408) * .84 + 3.4), '#ffb05a')
    m = (X > 376) & (X < 454 + 30) & (Y > 111) & (Y < 118); outline(m, '#24101e'); fill(m, '#a5633f'); fill(m & (Y > 115.4), '#5f3434'); fill(m & (zig(X, 11) < .17), '#3a1c28'); fill(m & (Y < 113), '#ffc878')
    fill(poly([(484, 114), (W, 122), (W, 142), (470, 118)]), '#4a2730'); fill(poly([(404, 118), (410, 118), (476, 146), (530, 150), (530, 156), (470, 152)]), '#4a2730')
    for x in (382, 398): fill((abs(X - x) < 1) & (Y > 101) & (Y < 112), '#5f3434')
    fill((X > 378) & (X < 419) & (abs(Y - 101) < 1), '#c07a48'); fill((abs(X - 382) < .7) & (Y > 118) & (Y < 126), '#3a1c28'); fill(disc(382, 129, 4), '#3a1c28'); fill(disc(382, 129, 2.8), '#fff0a0')
    # Crowns in the corners
    for s in (0, 1):
        for x, y, a, b, n in ((22, -30, 92, 34, 120), (120, -52, 70, 16, 50)): leaves(W - x if s else x, y, a, b, n, x + s, G)
        for k in range(7): x = 14 + k * 17; vine(W - x if s else x, -8 - k * 2, rs.uniform(16, 40), '#7a2c3a', '#e08a3e', k)
    for _ in range(44): x, y = rs.randint(40, 524), rs.randint(-10, 262); c = rs.choice(['#f3a544', '#d9743a', '#ffd873', '#b04a36']); dot(x, y, c, 2); dot(x + 1, y + 1, c)
    def rays(xx, yy):
        an = np.degrees(np.arctan2(yy - 150, xx - 196)); d = np.hypot(xx - 196, yy - 150)
        q = np.clip(np.sin(np.radians(an * 9)) + .6 * np.sin(np.radians(an * 5 + 40)), 0, 1.6) * np.clip(1 - d / 330, 0, 1) * np.clip((d - 30) / 40, 0, 1) * .16
        return (rgb('#ffd890') * q[..., None]).astype(np.float32)
    return [(196, 150, 230, '#ff9a4a', .42), (196, 150, 70, '#fff0b0', .5), (452, 102, 50, '#ffb84a', .5), (382, 129, 34, '#ffe07a', .6)], rays, .42, ['#ffe9a8', '#ffc070', '#ffffff'], 30

# ------------------------------------------------------------------ The castle
def castle():
    rs = np.random.RandomState(9)
    # The back wall
    fill(X > -1, tone(['#191a38', '#1e2044', '#24274f', '#2a2e5a', '#303564', '#343a6c'], (Y + 54) / 270))
    for i, y in enumerate(range(-54, 216, 12)):
        fill((Y > y) & (Y < y + 1.2), '#171834'); x = -(i % 2) * 14 - rs.randint(0, 8)
        while x < W:
            w = rs.randint(20, 32); fill((abs(X - x) < .7) & (Y > y) & (Y < y + 12), '#171834'); k = rs.rand()
            if k < .22: fill((X > x + 1) & (X < x + w - 1) & (Y > y + 1.2) & (Y < y + 11.5), '#3b4276' if k < .11 else '#20224a', .8)
            fill((X > x + 1) & (X < x + w - 1) & (Y > y + 1.2) & (Y < y + 2.4), '#454c84', .6); x += w
    # Windows with the night outside
    def window(cx, w, y0, y1):
        a = lambda g: ((abs(X - cx) < w + g) & (Y > y0 + w * 1.25) & (Y < y1 + g)) | ((np.hypot(X - cx - (w * .55), (Y - y0 - w * 1.25)) < w * 1.55 + g) & (np.hypot(X - cx + (w * .55), (Y - y0 - w * 1.25)) < w * 1.55 + g) & (Y <= y0 + w * 1.25))
        fill(a(8), '#12122a'); fill(a(6.5), '#5a5f96'); fill(a(6.5) & (X > cx + w * .3), '#40457a'); fill(a(6.5) & (zig(Y + abs(X - cx) * .3, 13) < .13), '#262950'); fill(a(1.4), '#12122a'); return a(0)
    def night(m, bright=0):
        fill(m, tone(['#101a4a', '#17276a', '#213a8a', '#3159a6', '#4f83c0', '#86b6d8'], (Y - 0) / 190))
    c = window(282, 56, -30, 178); night(c)
    for _ in range(90):
        x, y = rs.randint(226, 338), rs.randint(-30, 120)
        if c[y + U, x]: dot(x, y, rs.choice(['#ffffff', '#b8d0ff', '#6f90d8']))
    fill(c & disc(300, 58, 40), '#5b86cc', .4); fill(c & disc(300, 58, 31), '#a8c8f0', .5); fill(c & disc(300, 58, 25), '#f2f6ff'); 
    for x, y, r in ((292, 50, 5), (308, 64, 6), (304, 46, 3), (291, 68, 3)): fill(disc(x, y, r), '#cddcf6')
    for x, y, l in ((226, 86, 80), (270, 100, 80), (236, 40, 50)): fill(c & (abs(X - x - l / 2) < l / 2 - abs(Y - y) * 5) & (abs(Y - y) < 4), '#7ea6dc', .7)
    # Other towers far away
    T = np.zeros_like(c)
    for x, w, y in ((240, 8, 120), (254, 5, 134), (322, 9, 112), (308, 5, 130)): T |= ((abs(X - x) < w) & (Y > y)) | ((abs(X - x) < w * 1.4 * np.clip((Y - y + w * 3) / (w * 3), 0, 1)) & (Y <= y) & (Y > y - w * 3))
    T |= Y > 156 + 7 * np.sin(X * .07) + zig(X, 11, 5); fill(c & T, '#1d2c66'); fill(c & T & (zig(X, 9) > .7) & (Y > 160), '#263a7c')
    for x, y in ((240, 128), (322, 122), (322, 134), (254, 142), (308, 138)): dot(x, y, '#ffd87a', 2, 3)
    for x in (254, 310): fill(c & (abs(X - x) < 1.4), '#12122a')
    fill(c & (abs(X - 282) < 1.8), '#12122a')
    for y in (40, 92, 138): fill(c & (abs(Y - y) < 1.2), '#12122a')
    # Colored glass along the edge, with a paw at the top
    rim = c & ~(np.roll(c, 7, 1) & np.roll(c, -7, 1) & np.roll(c, 7, 0)); fill(rim, tone(['#7a32d0', '#c04a9c', '#e8904a', '#2f9a7a', '#2f6ad0'], ((Y + 40) / 34) % 1)); fill(rim & (zig(Y + X * .4, 9) < .2), '#12122a')
    for x, y, r in ((282, 12, 9), (270, 0, 4), (278, -7, 4), (287, -7, 4), (295, 0, 4)): fill(disc(x, y, r + 1.6), '#12122a')
    for x, y, r in ((282, 12, 9), (270, 0, 4), (278, -7, 4), (287, -7, 4), (295, 0, 4)): fill(disc(x, y, r), '#ffd06a'); fill(disc(x - 1, y - 1, r * .55), '#fff0b0')
    for cx in (138, 426):
        c = window(cx, 25, 12, 150); night(c)
        for _ in range(16):
            x, y = cx + rs.randint(-22, 22), rs.randint(20, 100)
            if c[y + U, x]: dot(x, y, '#cfe0ff')
        fill(c & (Y > 128 + 4 * np.sin(X * .2)), '#1d2c66'); fill(c & (abs(X - cx) < 1.3), '#12122a'); fill(c & ((abs(Y - 70) < 1) | (abs(Y - 108) < 1)), '#12122a')
        rim = c & ~(np.roll(c, 4, 1) & np.roll(c, -4, 1) & np.roll(c, 4, 0)); fill(rim, tone(['#2f9a7a', '#2f6ad0', '#7a32d0', '#c04a9c'], ((Y + 40) / 30) % 1))
    # Pillars with banners
    for x in (88, 196, 368, 476):
        m = abs(X - x) < 14; fill(abs(X - x) < 15.4, '#101026'); v = (X - x + 14) / 28; fill(m, tone(['#6a71aa', '#565d96', '#454b80', '#373c6c', '#2b2f58', '#23264a'], v)); fill(m & (zig(Y, 26, 1, x) < .07), '#23264a'); fill(m & (zig(X - x + 14, 7) < .16), '#373c6c')
        for y, w in ((-22, 20), (206, 19), (212, 22)): fill((abs(X - x) < w + 1.4) & (abs(Y - y) < 4.4), '#101026'); fill((abs(X - x) < w) & (abs(Y - y) < 3), '#565d96'); fill((abs(X - x) < w) & (Y > y - 3) & (Y < y - 1.4), '#8d95cc')
    for x, a, b, cc in ((196, '#6a28b8', '#9a50ea', '#431a80'), (368, '#6a28b8', '#9a50ea', '#431a80')):
        m = (abs(X - x) < 11) & (Y > 2) & (Y < 84 - abs(X - x) * -.9 - 8); fill((abs(X - x) < 12.4) & (Y > 1) & (Y < 78.4 + abs(X - x) * .9), '#101026'); fill(m, a); fill(m & (zig(X + 2 * np.sin(Y * .08), 9) > .72), b); fill(m & (X > x + 6), cc); fill(m & (abs(abs(X - x) - 9) < 1), '#ffd06a'); fill((abs(X - x) < 14) & (abs(Y - 2) < 1.6), '#ffd06a')
        for u, v, r in ((0, 40, 4.6), (-5.4, 33, 2), (-2, 29.6, 2), (2.4, 29.6, 2), (5.6, 33, 2)): fill(disc(x + u, v, r), '#ffd06a')
    # The floor
    fl = Y > 214; per = (X - 282) / (Y - 150 + 1e-6); row = np.log(np.clip(Y - 196, 1, 999)) * 5.2
    fill(fl, tone(['#4a5088', '#434980', '#3a3f72', '#303462', '#272a52', '#1e2042', '#171834'], (Y - 214) / 88)); fill(fl & ((np.floor(per * 5.5) + np.floor(row)) % 2 == 0), '#141430', .28)
    fill(fl & ((abs(per * 5.5 - np.round(per * 5.5)) < .035) | (abs(row - np.round(row)) < .06)), '#15162f', .8); fill(fl & (Y < 216), '#7c84bc'); fill((Y > 211) & (Y <= 214), '#101026')
    car = fl & (abs(per) < .62); fill(car, tone(['#b03a58', '#9a2f50', '#842648', '#6c1e40', '#541838'], (Y - 214) / 88)); fill(car & (abs(per) > .52), '#e0a84a'); fill(car & (abs(per) > .575), '#8a2848'); fill(car & (abs(per) < .5) & (zig(per * 60, 13) > .8) & (zig(Y, 11) > .55), '#c85068', .7)
    # The throne
    O = '#101026'; th = poly([(262, 214), (262, 172), (268, 158), (276, 164), (282, 148), (288, 164), (296, 158), (302, 172), (302, 214)]); outline(th, O); fill(th, '#c08a3a'); fill(th & (X < 268), '#ffd87a'); fill(th & (X > 297), '#7e5228')
    fill(poly([(269, 206), (269, 176), (282, 168), (295, 176), (295, 206)]), '#5a1c80'); fill(poly([(271, 200), (271, 178), (282, 171), (282, 200)]), '#8a3cc0'); s = poly([(256, 200), (308, 200), (308, 207), (256, 207)]); outline(s, O); fill(s, '#e0a84a'); fill(s & (Y < 202), '#fff0a8')
    for y, w in ((214, 46), (219, 60)): fill((abs(X - 282) < w + 1.3) & (Y > y - 1) & (Y < y + 6), O); fill((abs(X - 282) < w) & (Y > y) & (Y < y + 5), '#565d96'); fill((abs(X - 282) < w) & (Y > y) & (Y < y + 1.6), '#98a0d4'); fill((abs(X - 282) < 26) & (Y > y) & (Y < y + 5), '#b03a58')
    # Walls at both sides, with a balcony each
    glow = []
    for s in (0, 1):
        q = W - X if s else X; m = q < 44; fill(q < 45.5, O); fill(m, tone(['#23264a', '#2b2f58', '#373c6c', '#454b80', '#565d96', '#7c84bc'], q / 44))
        for i, y in enumerate(range(-54, 302, 17)):
            fill(m & (abs(Y - y) < .9), '#1a1b38'); fill(m & (abs(q - (12 + 18 * (i % 2))) < .8) & (Y > y) & (Y < y + 17), '#1a1b38'); fill(m & (Y > y + .9) & (Y < y + 2.4), '#8d95cc', .35)
        b = (q > 40) & (q < 130) & (Y > 167) & (Y < 176); k = poly([(W - a if s else a, b_) for a, b_ in ((44, 176), (112, 176), (92, 184), (70, 188), (44, 206))])
        outline(b | k, O); fill(k, '#565d96'); fill(k & (zig(X, 12) < .2), '#373c6c'); fill(b, '#9aa2d2'); fill(b & (Y > 172.4), '#6a71aa'); fill(b & (zig(X, 15) < .1), '#454b80'); fill(b & (Y < 169.4), '#f0f2ff')
        # A torch on the wall
        x = 58; X0 = W - x if s else x; fill((abs(X - X0) < 2) & (Y > 118) & (Y < 134), O); fill((abs(X - X0) < 5) & (abs(Y - 118) < 2), '#c08a3a'); fill((q > 44) & (q < 58) & (abs(Y - 130) < 1.4), '#c08a3a')
        for r, cc, dy in ((6, '#e0502a', 0), (4.4, '#ff9a3a', 1), (2.6, '#fff0a0', 2)): fill((abs(X - X0) < r * np.clip((Y - 102 - dy) / 10, 0, 1)) & (Y < 116) & (Y > 102 + dy), cc)
        glow += [(X0, 110, 92, '#ff8a3a', .6), (X0, 110, 26, '#ffe08a', .6)]
        # The wild grows back in
        for x, y, l in ((8, -40, 90), (20, -50, 70), (33, -44, 118), (39, 20, 60)): vine(W - x if s else x, y, l, '#24604a', '#3f9a58', x)
        for x, y, a in ((14, -44, 34), (34, 64, 5), (8, 236, 14), (30, 240, 9), (120, 181, 5)): leaves(W - x if s else x, y, a, a * .35 + 2, 8 + a // 2, x + s, ['#123a3a', '#1c5a44', '#2f8a50', '#6cc05a'])
        for x, l in ((112, 22), (122, 34), (60, 16)): vine(W - x if s else x, 176, l, '#24604a', '#3f9a58', x)
    # Rubble and grass up close
    for x, y, w in ((34, 262, 26), (66, 272, 16), (520, 266, 28), (486, 276, 15), (548, 284, 24), (12, 286, 22)):
        m = poly([(x - w, y + w * .5), (x - w * .7, y - w * .2), (x - w * .1, y - w * .5), (x + w * .6, y - w * .25), (x + w, y + w * .5)]); outline(m, O); fill(m, '#373c6c'); fill(m & (Y < y - w * .1 + (X - x) * .2), '#6a71aa'); fill(m & (X > x + w * .3), '#23264a')
        leaves(x - w * .3, y - w * .35, w * .4, 3, 5, int(x), ['#1c5a44', '#2f8a50', '#6cc05a'])
    for i in range(W):
        if abs(i - 282) > 120 + 20 * np.sin(i): h = int(3 + 4 * abs(np.sin(i * .37)) + rs.randint(0, 5)); dot(i, 302 - h, '#0f2c30' if i % 3 else '#1c5a44', 1, h)
    glow += [(300, 58, 150, '#7aa8ff', .4), (300, 58, 46, '#e8f0ff', .4)]
    def rays(xx, yy): # moonlight that falls in through the windows
        q = 0
        for cx, w, a in ((282, 46, .2), (138, 20, .13), (426, 20, .13)):
            u = (xx - cx + (yy - 60) * .3) / (w + np.clip(yy - 60, 0, 999) * .12); q = q + np.clip(1 - abs(u), 0, 1) ** .6 * np.clip((yy - 40) / 60, 0, 1) * np.clip(1 - (yy - 60) / 250, 0, 1) * a * (.75 + .25 * np.sin(u * 9))
        return (rgb('#9cc0ff') * q[..., None]).astype(np.float32)
    return glow, rays, .5, ['#cfe0ff', '#ffe0a0'], 34

# Drawn on its own, because it can fall. The chain is drawn by js/render.js.
def lamp():
    O = '#101026'; bg[:] = -1
    for d in (-1, 1): fill(poly([(282, 100), (282 + d * 56, 127), (282 + d * 53, 128), (282, 104)]), O); fill(poly([(282, 101), (282 + d * 56, 127.4), (282, 102.6)]), '#c08a3a')
    m = (abs(X - 282) < 60) & (Y > 127) & (Y < 135 - ((X - 282) / 60) ** 2 * 2); outline(m, O); fill(m, '#a8702e'); fill(m & (Y < 129.2), '#ffe08a'); fill(m & (Y > 132), '#6e4424'); fill(m & (zig(X, 10) < .16) & (Y > 129), '#6e4424')
    fill(disc(282, 138, 5), O); fill(disc(282, 138, 3.6), '#c08a3a')
    for d in (-56, -38, -20, 20, 38, 56):
        x = 282 + d; fill((abs(X - x) < 2.4) & (Y > 134) & (Y < 143), O); fill((abs(X - x) < 1.4) & (Y > 134) & (Y < 142), '#f4ead0'); fill(disc(x, 145.4, 2.2) , '#ffb04a'); fill(disc(x, 145, 1.2), '#fff6c0');
    m = bg[..., 0] >= 0; im = np.dstack([np.clip(bg, 0, 255), m * 255.]).astype('uint8')
    Image.fromarray(im, 'RGBA').crop((218, 98 + U, 346, 150 + U)).save('assets/chandelier.png')

names = sys.argv[1:] or ['swamp', 'treetops', 'castle', 'lamp', 'small']
for name, f in (('swamp', swamp), ('treetops', treetops), ('castle', castle)):
    if name not in names: continue
    bg[:] = 0; lights, rays, dark, motes, n = f(); finish(f'assets/{name}.png', lights, rays, dark, motes, n)
if 'lamp' in names: lamp()
if 'small' in names:
    S = [Image.open(f'assets/{n}.png').convert('RGB').crop((0, 216, 2256, 1296)).resize((376, 180), 1) for n in ('first-map-tall', 'swamp', 'treetops', 'castle')]
    c = Image.open('assets/chandelier.png').resize((128 * 4, 52 * 4), 0).resize((85, 35), 1); S[3].paste(c, (145, 65), c)
    for n, im in zip(('first-map-tall', 'swamp', 'treetops', 'castle'), S): im.save(f'assets/{n}-small.jpg', quality=88)
    mix = Image.new('RGB', (376, 180)) # a slice of each, for Random
    for k, im in enumerate(S):
        m = Image.new('L', (376, 180)); x, s = k * 94, 22
        ImageDraw.Draw(m).polygon([(x + (s if k else 0), 0), (x + 94 + (s if k < 3 else 0), 0), (x + 94 - (s if k < 3 else 0), 180), (x - (s if k else 0), 180)], fill=255)
        mix.paste(im.transform(im.size, Image.AFFINE, (1, 0, 141 - x, 0, 1, 0)), (0, 0), m)
    Image.blend(mix, Image.new('RGB', (376, 180), (14, 15, 10)), .4).save('assets/random-small.jpg', quality=88)
