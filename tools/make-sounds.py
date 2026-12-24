# Makes every sound effect in assets/sounds. Run it again after changing a sound:
#   python3 tools/make-sounds.py            all of them
#   python3 tools/make-sounds.py howl ko    only these
# It needs numpy and ffmpeg. js/effects.js decides when each sound plays, and how loud.
#
# Nothing here is a plain tone. Each sound is built in layers, like in a film: the air that moves, the
# thing that is hit (wood, steel, stone, a body), the small pieces that fly off, and the place around it.
import os
import subprocess
import sys
import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sounds')
rng = np.random.default_rng(1)


# ---------------------------------------------------------------- Building blocks
def T(sec):
    return np.arange(int(sec * SR)) / SR


def noise(sec, tilt=0.0):
    """Noise. tilt: 0 is white, 1 is softer (pink), 2 is a deep rumble."""
    n = int(sec * SR)
    f = np.fft.rfftfreq(n, 1 / SR)
    s = np.fft.rfft(rng.standard_normal(n)) * np.maximum(f, 30) ** (-tilt / 2)
    x = np.fft.irfft(s, n)
    return x / (np.std(x) + 1e-9)


def fall(sec, decay, attack=0.001):
    """Up in `attack` seconds, then down to a thousandth over `decay`."""
    t = T(sec)
    return np.minimum(t / attack, 1) * np.exp(-6.9 * np.maximum(t - attack, 0) / decay)


def swell(sec, peak, sharp=2.0):
    """Rises to `peak` (0 to 1 of the length) and falls again."""
    u = np.linspace(0, 1, int(sec * SR))
    return np.where(u < peak, u / peak, (1 - u) / (1 - peak)) ** sharp


def path(sec, *points):
    """A curve through (time from 0 to 1, value) points, smooth in pitch."""
    u = np.linspace(0, 1, int(sec * SR))
    return np.exp(np.interp(u, [p[0] for p in points], np.log([p[1] for p in points])))


def sculpt(x, gain):
    """Filters x with gain(f, u): f in Hz, u from 0 to 1 through the sound. This is what makes air sound like it moves."""
    N, H = 1024, 256
    w = np.hanning(N + 1)[:-1]
    pad = np.concatenate([np.zeros(N), x, np.zeros(N * 2)])
    count = (len(pad) - N) // H
    at = np.arange(count)[:, None] * H
    frames = pad[at + np.arange(N)[None, :]] * w
    f = np.fft.rfftfreq(N, 1 / SR)[None, :]
    u = np.clip((at + N / 2 - N) / max(1, len(x)), 0, 1)
    done = np.fft.irfft(np.fft.rfft(frames) * gain(np.maximum(f, 20), u), N) * w
    out = np.zeros(len(pad))
    for k in range(count):
        out[k * H:k * H + N] += done[k]
    return out[N:N + len(x)] / 1.5


def hump(center, width):
    """A soft band around `center` Hz, `width` in octaves. Both may be functions of u."""
    c = center if callable(center) else (lambda u: center)
    return lambda f, u: np.exp(-0.5 * (np.log2(f / c(u)) / width) ** 2)


def glide(*points):
    xs, ys = [p[0] for p in points], np.log([p[1] for p in points])
    return lambda u: np.exp(np.interp(u, xs, ys))


def keep(lo=0, hi=1e9):
    """Everything between lo and hi, with soft edges."""
    return lambda f, u: 1 / (1 + (lo / f) ** 4) / (1 + (f / hi) ** 4)


def tone(freq, phase=0.0):
    return np.sin(2 * np.pi * np.cumsum(freq) / SR + phase)


def thump(sec, hi, lo, decay, drop=0.03, drive=2.0):
    """The weight of a hit: a drum skin that is loud and high for an instant and then sinks."""
    t = T(sec)
    x = tone(lo + (hi - lo) * np.exp(-t / drop)) * fall(sec, decay, 0.0015)
    return np.tanh(x * drive) / np.tanh(drive)


def ring(sec, freqs, decays, amps, spread=0.003):
    """Something hard that keeps ringing. Every note is two notes a hair apart, as in real metal and wood."""
    t = T(sec)
    out = np.zeros(len(t))
    for f, d, a in zip(freqs, decays, amps):
        if f > SR * 0.45:
            continue
        for k in (1, 1 + rng.uniform(0.3, 1) * spread):
            out += a * np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6.28)) * np.exp(-6.9 * t / d)
    return out * np.minimum(t / 0.0006, 1)


def steel(sec, base, decay, bright=1.0, n=14):
    """A blade: many notes that don't fit together, the high ones gone first."""
    r = np.sort(np.concatenate([[1, 2.756, 5.404], rng.uniform(1.3, 13, n - 3)]))
    return ring(sec, base * r, decay / (1 + 0.22 * r), bright ** r / r ** 0.45) / 3


def wood(sec, base, decay, n=7):
    r = np.concatenate([[1, 2.57, 4.1], rng.uniform(1.4, 7, n - 3)])
    return ring(sec, base * r, decay / r ** 0.8, 1 / r ** 0.8, 0.01) / 2


def pieces(sec, count, low, high, size=0.02, start=0.0, when=2.0, hard=0.5):
    """Lots of small bits landing: stones, splinters, shards. when: higher puts more of them early."""
    out = np.zeros(int(sec * SR))
    for _ in range(count):
        at = int((start + (sec - start) * 0.92 * rng.uniform() ** when) * SR)
        d = size * rng.uniform(0.4, 1.8)
        f = np.exp(rng.uniform(np.log(low), np.log(high)))
        t = T(d)
        bit = np.exp(-6 * t / d) * (hard * np.sin(2 * np.pi * f * t) + hard * 0.6 * np.sin(2 * np.pi * f * 2.31 * t) + (1 - hard) * 0.8 * rng.standard_normal(len(t)))
        bit = bit[:max(0, len(out) - at)] * rng.uniform(0.15, 1) ** 1.6
        out[at:at + len(bit)] += bit
    return out


def flutter(sec, rate, depth=0.8, uneven=0.25):
    """Loud and quiet in turns, never quite in time: cloth, wings, silk."""
    n = int(sec * SR)
    r = rate * (1 + uneven * np.interp(np.arange(n), np.linspace(0, n, 12), rng.uniform(-1, 1, 12)))
    return 1 - depth + depth * np.abs(np.sin(np.pi * np.cumsum(r) / SR)) ** 1.5


def air(sec, lo, mid, hi, peak=0.45, width=0.55, sharp=2.0, tilt=0.6):
    """Something that rushes past: the pitch of the wind goes up and comes down again."""
    x = sculpt(noise(sec, tilt), hump(glide((0, lo), (peak, mid), (1, hi)), width))
    return x / (np.std(x) + 1e-9) * swell(sec, peak, sharp) * 0.4


def voice(sec, pitch, mouth, rough=0.0, breath=0.05, top=40):
    """An animal's throat. pitch: Hz for every sample. mouth: list of (glide, width in Hz, strength), the shapes that make it 'aw' or 'oo'."""
    n = len(pitch)
    u = np.linspace(0, 1, n)
    wobble = np.interp(np.arange(n), np.linspace(0, n, max(4, int(sec * 38))), rng.normal(0, 1, max(4, int(sec * 38))))
    p = pitch * (1 + 0.006 * wobble)
    growl = 1 + rough * np.interp(np.arange(n), np.arange(0, n, 90), rng.normal(0, 1, len(np.arange(0, n, 90))))
    ph = 2 * np.pi * np.cumsum(p) / SR
    if rough:
        ph += rough * 1.4 * np.sin(ph * 0.5)  # half as fast as the voice: that is what a growl is
    out = np.zeros(n)

    def shape(f):
        g = 0.02
        for c, w, a in mouth:
            g = g + a / (1 + ((f - c(u)) / w) ** 2)
        return g
    for h in range(1, top):
        f = p * h
        out += np.where(f < 9000, shape(f) * np.sin(h * ph + h * h * 0.31) / h ** 0.75, 0)
    wind = sculpt(noise(sec, 0.4), lambda f, q: sum(a / (1 + ((f - c(q)) / (w * 2.5)) ** 2) for c, w, a in mouth))[:n]
    return (out / (np.std(out) + 1e-9) * growl + breath * 6 * wind / (np.std(wind) + 1e-9)) * 0.3


def place(x, wet=0.16, size=0.55, dark=3200, tail=None):
    """The clearing in the forest: a few early echoes from trunks and the cliff, then a soft dark tail."""
    n = int(size * SR)
    ir = noise(size) * np.exp(-6.9 * np.arange(n) / n) * np.minimum(np.arange(n) / (0.012 * SR), 1)
    ir = sculpt(ir, lambda f, u: 1 / (1 + (f / (dark * (1 - 0.75 * u))) ** 2) / (1 + (140 / f) ** 2))
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    for d, a in ((0.011, 0.35), (0.019, 0.28), (0.031, 0.22), (0.047, 0.16)):
        ir[int(d * rng.uniform(0.9, 1.1) * SR)] += a * rng.choice([-1, 1])
    m = len(x) + n
    out = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)
    out[:len(x)] = out[:len(x)] * wet + x
    out[len(x):] *= wet
    return out if tail is None else out[:int(tail * SR)]


def mix(*parts):
    """Lays sounds over each other. A part is a sound, or (sound, loudness, seconds to wait)."""
    parts = [p if isinstance(p, tuple) else (p,) for p in parts]
    parts = [(p[0], p[1] if len(p) > 1 else 1, int((p[2] if len(p) > 2 else 0) * SR)) for p in parts]
    out = np.zeros(max(len(x) + d for x, _, d in parts))
    for x, a, d in parts:
        out[d:d + len(x)] += x * a
    return out


def warm(x, drive):
    return np.tanh(x * drive) / np.tanh(drive)


def finish(x, loud):
    """The same loudness for every sound of a kind, no click at the end, no silence at the start."""
    x = np.concatenate([x, np.zeros(SR // 4)])
    f = np.maximum(np.fft.rfftfreq(len(x), 1 / SR), 1)
    s = np.fft.rfft(x) / (1 + (42 / f) ** 4)
    s *= 0.5 + 0.5 / (1 + (130 / f) ** 2)  # small speakers can't play the lowest notes, so those leave some room
    s *= 1 + 0.7 / (1 + (1400 / f) ** 2)  # and the slap of a hit has to be clear on them
    x = np.fft.irfft(s, len(x))[:-SR // 8]
    heard = np.fft.irfft(s / (1 + (260 / f) ** 2), len(x))  # ears hardly notice the lowest notes
    n = int(0.05 * SR)
    power = np.convolve(heard ** 2, np.ones(n) / n, 'same')
    x = x * min(loud * 0.62 / np.sqrt(power.max() + 1e-12), 1.9 / np.abs(x).max())
    x = np.where(np.abs(x) > 0.7, np.sign(x) * (0.7 + 0.28 * np.tanh((np.abs(x) - 0.7) / 0.28)), x)
    big = np.nonzero(np.abs(x) > 0.004)[0]
    first = max(0, big[0] - 40)
    x = x[first:min(len(x), big[-1] + 400)]
    e = min(len(x) // 3, int(0.03 * SR))
    x[-e:] *= np.linspace(1, 0, e) ** 1.5
    x[:20] *= np.linspace(0, 1, 20)
    return x


# ---------------------------------------------------------------- Parts that many sounds share
def smack(sec=0.2, bright=1.0, decay=0.07):
    """Skin and fur: a wide slap that goes dull very quickly."""
    x = sculpt(noise(sec, 0.3), lambda f, u: 1 / (1 + (f / (600 + 6500 * bright * np.exp(-u * 14))) ** 3) / (1 + (170 / f) ** 2))
    return x * fall(sec, decay, 0.0008) * 0.7


def crunch(sec=0.16, n=26):
    return sculpt(pieces(sec, n, 260, 1500, 0.012, 0, 2.6, 0.35), keep(200, 4200))


def earth(sec, n=60, deep=1.0):
    """Dirt and stones thrown up, and falling back down."""
    lump = sculpt(noise(sec, 1.4), lambda f, u: 1 / (1 + (f / (300 + 1800 * np.exp(-u * 7))) ** 2)) * fall(sec, sec * 0.7, 0.004)
    return lump * 0.5 * deep + sculpt(pieces(sec, n, 300, 2600, 0.018, 0.02, 1.5, 0.3), keep(180, 5200)) * 0.55


def shine(sec, notes, start=0.2, gap=0.03, decay=0.7):
    """Magic: small glass bells that arrive one after another, blurred by the air. Quiet under everything else."""
    out = np.zeros(int(sec * SR))
    for k, f in enumerate(notes):
        d = int((start + gap * k * rng.uniform(0.7, 1.3)) * SR)
        r = np.array([1, 2.01, 2.83, 4.2, 5.43])
        x = ring(sec, f * r, decay / r ** 0.7, np.array([1, 0.35, 0.45, 0.2, 0.15]), 0.006) * np.minimum(T(sec) / 0.008, 1)
        out[d:] += x[:len(out) - d] * rng.uniform(0.6, 1)
    return out / max(1, len(notes)) ** 0.6


def breath(sec, lo, hi, peak=0.6, width=0.8):
    """Magic as a wind with a pitch in it: several narrow bands that move together."""
    out = np.zeros(int(sec * SR))
    for k in (1, 1.5, 2.25, 3.4):
        x = sculpt(noise(sec, 0.2), hump(glide((0, lo * k), (peak, hi * k), (1, hi * k * 0.8)), 0.07 * width))
        out += x / (np.std(x) + 1e-9) / k
    return out * 0.22 * swell(sec, peak, 1.4)


def blast(sec, size=1.0):
    """An explosion: the crack, the fireball, the ground."""
    fire = sculpt(noise(sec, 0.9), lambda f, u: 1 / (1 + (f / (180 + 5200 * np.exp(-u * 9 / size))) ** 2)) * fall(sec, sec * 0.85, 0.002)
    fire *= 1 + 0.35 * np.interp(np.arange(len(fire)), np.arange(0, len(fire), 700), rng.normal(0, 1, len(np.arange(0, len(fire), 700))))
    return warm(mix((thump(sec, 170, 38 / size ** 0.3, 0.45 * size, 0.045, 3), 0.95), (fire, 0.75), (smack(0.12, 1.6, 0.03), 0.7)), 1.7)


MAW = [(glide((0, 420), (0.25, 720), (1, 380)), 130, 1), (glide((0, 800), (0.25, 1150), (1, 720)), 170, 0.55), (glide((0, 2500), (1, 2400)), 350, 0.12)]


def howl_of(sec, top, start=0.62):
    u = np.linspace(0, 1, int(sec * SR))
    p = path(sec, (0, top * start), (0.16, top * 0.97), (0.24, top), (0.62, top * 0.985), (0.85, top * 0.86), (1, top * 0.62))
    p = p * (1 + 0.012 * np.sin(2 * np.pi * 5.3 * u * sec) * np.clip((u - 0.25) * 4, 0, 1))
    return voice(sec, p, MAW, 0.05, 0.035) * np.minimum(u / 0.07, 1) * np.minimum((1 - u) / 0.3, 1) ** 1.3


def growl_of(sec, top):
    p = path(sec, (0, top * 0.8), (0.3, top), (1, top * 0.6))
    return voice(sec, p, [(glide((0, 380), (0.3, 760), (1, 420)), 190, 1), (glide((0, 1200), (0.3, 1700), (1, 1100)), 260, 0.6), (glide((0, 2700), (1, 2600)), 420, 0.25)], 0.34, 0.16) * swell(sec, 0.25, 0.8)


# ---------------------------------------------------------------- The sounds: name, how many versions, loudness, how to make one
SOUNDS = {}


def sound(name, count=1, loud=0.3):
    def add(make):
        SOUNDS[name] = (count, loud, make)
        return make
    return add


# --- Hits
@sound('hit-light', 5)
def _():
    return place(warm(mix((smack(0.16, rng.uniform(0.7, 1.1), 0.06), 0.9), (thump(0.2, rng.uniform(210, 260), rng.uniform(82, 100), 0.12, 0.016), 0.85), (crunch(0.1, 14), 0.35)), 1.6), 0.1, 0.3)


@sound('hit-heavy', 5, 0.36)
def _():
    return place(warm(mix((smack(0.24, 1.2, 0.1), 0.9), (thump(0.42, rng.uniform(190, 230), rng.uniform(46, 56), 0.32, 0.03, 3), 1.1), (crunch(0.2, 40), 0.65), (smack(0.1, 0.5, 0.05), 0.5, 0.012)), 2.2), 0.16, 0.5)


@sound('hit-small', 4, 0.24)
def _():
    return place(mix((smack(0.09, rng.uniform(0.6, 1.2), 0.035), 1), (thump(0.1, 260, 130, 0.06, 0.01), 0.5)), 0.08, 0.2)


# The blade, claw or leg on top of a hit
@sound('cut', 4, 0.22)
def _():
    slice_ = sculpt(noise(0.2), hump(glide((0, 3200), (0.3, 7200), (1, 4200)), 0.6)) * fall(0.2, rng.uniform(0.08, 0.13), 0.004) * 0.8
    wet = sculpt(pieces(0.14, 22, 500, 2600, 0.009, 0.01, 1.8, 0.15), keep(400, 5000))
    return place(mix(slice_, (wet, 0.5), (steel(0.35, rng.uniform(1500, 1900), 0.28, 0.93), 0.16)), 0.12, 0.3)


@sound('cut-heavy', 3, 0.26)
def _():
    slice_ = sculpt(noise(0.34), hump(glide((0, 1800), (0.18, 6800), (1, 2400)), 0.75)) * fall(0.34, 0.24, 0.006)
    return place(mix((slice_, 0.9), (steel(0.7, rng.uniform(950, 1250), 0.6, 0.94), 0.28), (crunch(0.18, 30), 0.5, 0.01)), 0.18, 0.5)


@sound('crack', 4, 0.22)  # shell, horn and spider legs
def _():
    return place(mix((wood(0.2, rng.uniform(520, 760), 0.09), 0.7), (pieces(0.14, 24, 900, 4200, 0.006, 0, 2.6, 0.5), 0.6), (smack(0.05, 1.4, 0.015), 0.5)), 0.1, 0.25)


@sound('spike', 1, 0.34)
def _():
    return place(mix((air(0.22, 2600, 900, 240, 0.35), 0.6), (thump(0.6, 240, 42, 0.45, 0.05, 3), 1), (smack(0.2, 1.4, 0.1), 0.6)), 0.2, 0.6)


# --- Air
@sound('swing', 5, 0.17)
def _():
    k = rng.uniform(0.88, 1.15)
    return air(rng.uniform(0.15, 0.19), 420 * k, 1900 * k, 700 * k, 0.5, 0.5)


@sound('swing-heavy', 4, 0.24)
def _():
    k = rng.uniform(0.88, 1.12)
    return mix(air(0.3, 190 * k, 980 * k, 260 * k, 0.5, 0.6), (air(0.26, 600 * k, 2600 * k, 900 * k, 0.55, 0.5), 0.35, 0.02))


@sound('swing-blade', 4, 0.15)
def _():
    k = rng.uniform(0.9, 1.12)
    return mix(air(0.2, 1600 * k, 5200 * k, 2400 * k, 0.45, 0.35, 2.4, 0), (steel(0.26, 2300 * k, 0.22, 0.9) * np.minimum(T(0.26) / 0.05, 1), 0.06, 0.03))


# --- Guarding
@sound('block', 4, 0.24)
def _():
    return place(mix((wood(0.24, rng.uniform(290, 380), 0.14), 0.9), (steel(0.3, rng.uniform(820, 1000), 0.2, 0.86), 0.32), (smack(0.08, 1.3, 0.03), 0.8), (thump(0.14, 210, 110, 0.09, 0.012), 0.5)), 0.12, 0.3)


@sound('block-heavy', 3, 0.32)
def _():
    return place(warm(mix((wood(0.36, rng.uniform(170, 220), 0.24), 1), (steel(0.6, rng.uniform(480, 600), 0.45, 0.86), 0.42), (smack(0.12, 1.4, 0.05), 0.9), (thump(0.3, 180, 62, 0.22, 0.02), 0.9)), 1.4), 0.18, 0.5)


@sound('parry', 2, 0.3)
def _():
    scrape = sculpt(noise(0.16), hump(glide((0, 3000), (1, 8800)), 0.4)) * fall(0.16, 0.12, 0.002)
    return place(mix((steel(1.2, rng.uniform(1180, 1320), 1.1, 0.95, 18), 0.85), (scrape, 0.5), (smack(0.05, 2, 0.02), 0.9), (thump(0.14, 260, 120, 0.09, 0.01), 0.5)), 0.24, 0.8, 5000)


@sound('guard-break', 1, 0.38)
def _():
    shards = sculpt(pieces(0.95, 95, 1500, 7600, 0.045, 0.01, 2.4, 0.8), keep(900))
    return place(warm(mix((thump(0.5, 200, 44, 0.36, 0.035, 3), 1), (wood(0.35, 240, 0.2), 0.9), (shards, 0.5), (smack(0.2, 1.8, 0.1), 0.9), (steel(0.9, 640, 0.7, 0.88), 0.35)), 1.6), 0.24, 0.8)


@sound('armor', 2, 0.3)
def _():
    return place(mix((ring(0.5, [96, 211, 347, 520, 790, 1130], [0.4, 0.3, 0.24, 0.16, 0.1, 0.07], [1, 0.8, 0.7, 0.5, 0.4, 0.3], 0.01), 0.5), (smack(0.1, 0.9, 0.04), 0.9), (pieces(0.3, 18, 600, 2400, 0.012, 0.02, 1.6), 0.35)), 0.15, 0.4)


@sound('counter', 1, 0.32)
def _():
    back = place(steel(0.8, 900, 0.7, 0.94), 0.5, 0.6)[:int(0.32 * SR)][::-1] * np.linspace(0, 1, int(0.32 * SR)) ** 2
    return place(mix((back, 0.7), (steel(1.1, 760, 1.0, 0.94), 0.5, 0.3), (thump(0.6, 170, 40, 0.5, 0.05, 3), 1, 0.3), (smack(0.15, 1.6, 0.06), 0.8, 0.3)), 0.25, 0.9)


@sound('absorb', 2, 0.26)
def _():
    return place(mix((ring(0.7, [130, 262, 398, 611, 930], [0.6, 0.5, 0.35, 0.25, 0.15], [1, 0.7, 0.5, 0.3, 0.2], 0.012), 0.5), (breath(0.35, 900, 260, 0.2), 0.9), (smack(0.08, 0.5, 0.04), 0.7)), 0.3, 0.6)


# --- Bodies
@sound('throw', 1, 0.32)
def _():
    cloth = sculpt(noise(0.2, 0.5), hump(glide((0, 900), (0.5, 2400), (1, 900)), 0.7)) * fall(0.2, 0.17, 0.02) * flutter(0.2, 32)
    return place(mix((cloth, 0.8), (smack(0.1, 0.8, 0.05), 0.8), (air(0.32, 200, 1100, 300, 0.5), 1, 0.06), (thump(0.4, 170, 50, 0.3, 0.03, 3), 1, 0.05)), 0.14, 0.4)


@sound('slam', 2, 0.38)  # against a wall
def _():
    return place(warm(mix((thump(0.6, 180, 40, 0.45, 0.04, 3), 1.1), (wood(0.4, rng.uniform(120, 150), 0.3), 0.9), (smack(0.24, 1.2, 0.12), 0.9), (pieces(0.7, 46, 280, 2200, 0.02, 0.04, 1.5, 0.4), 0.6)), 1.8), 0.22, 0.7)


@sound('bounce', 2, 0.3)  # off the floor
def _():
    return place(mix((thump(0.34, 170, 56, 0.24, 0.03, 2.5), 1), (smack(0.16, 0.6, 0.08), 0.8), (earth(0.4, 24), 0.6, 0.01)), 0.12, 0.35)


@sound('ko', 1, 0.42)
def _():
    big = mix((thump(1.8, 210, 33, 1.5, 0.07, 4), 1.2), (smack(0.35, 1.8, 0.2), 1), (crunch(0.3, 70), 0.9), (blast(1.3, 1.6), 0.6, 0.02), (steel(2.0, 330, 1.9, 0.9), 0.3))
    return place(warm(big, 1.9), 0.4, 1.8, 2600)


@sound('root', 1, 0.34)
def _():
    return place(mix((thump(0.5, 160, 40, 0.38, 0.04, 3), 1), (earth(0.7, 60), 1), (crunch(0.3, 34), 0.5, 0.03)), 0.14, 0.4)


# --- Moving
@sound('jump', 3, 0.15)
def _():
    k = rng.uniform(0.9, 1.15)
    return mix(air(0.2, 300 * k, 900 * k, 1500 * k, 0.35, 0.7), (smack(0.07, 0.35, 0.04), 0.5), (earth(0.14, 10), 0.35))


@sound('land', 4, 0.17)
def _():
    return place(mix((thump(0.16, 130, 66, 0.1, 0.015), 0.9), (smack(0.08, 0.3, 0.05), 0.7), (sculpt(pieces(0.2, 20, 700, 4200, 0.01, 0, 1.8, 0.1), keep(500, 6000)), 0.45)), 0.06, 0.2)


@sound('flap', 3, 0.18)  # the jump in the air
def _():
    k = rng.uniform(0.9, 1.1)
    feather = sculpt(noise(0.24, 0.6), hump(glide((0, 500 * k), (0.4, 1300 * k), (1, 420 * k)), 0.8)) * swell(0.24, 0.3, 1.4) * flutter(0.24, 46, 0.45)
    return mix((feather, 1), (thump(0.14, 130, 70, 0.1, 0.02), 0.45))


@sound('kick-off', 2, 0.2)  # jumping off a wall
def _():
    return place(mix((wood(0.16, rng.uniform(190, 240), 0.1), 0.8), (smack(0.09, 0.8, 0.04), 0.8), (air(0.2, 400, 1500, 700, 0.4), 0.7, 0.02)), 0.12, 0.3)


@sound('roll', 3, 0.17)
def _():
    leaves = sculpt(pieces(0.38, 90, 1200, 6200, 0.012, 0, 1.0, 0.05), keep(900, 7000)) * swell(0.38, 0.4, 0.8)
    return mix((leaves, 0.7), (air(0.36, 220, 700, 260, 0.45, 0.7), 0.8), (thump(0.12, 110, 62, 0.09, 0.02), 0.6, 0.04), (thump(0.12, 104, 58, 0.09, 0.02), 0.45, 0.19))


@sound('dash', 3, 0.2)
def _():
    k = rng.uniform(0.92, 1.1)
    return mix(air(0.26, 700 * k, 2600 * k, 500 * k, 0.22, 0.65, 1.6), (earth(0.24, 22), 0.4), (thump(0.12, 150, 74, 0.09, 0.015), 0.5))


@sound('dash-magic', 2, 0.3)  # a dash that cuts
def _():
    return place(mix(air(0.34, 500, 4200, 500, 0.24, 0.7, 1.4), (thump(0.4, 260, 52, 0.28, 0.05), 0.8), (steel(0.5, 1700, 0.45, 0.94), 0.16, 0.04)), 0.22, 0.5)


@sound('dive', 1, 0.24)
def _():
    return mix(air(0.5, 2200, 1100, 380, 0.75, 0.5, 1.5), (air(0.5, 420, 260, 120, 0.8, 0.6, 1.4), 0.7))


@sound('skid', 2, 0.22)
def _():
    x = sculpt(noise(0.36, 0.5), hump(glide((0, 2600), (1, 900)), 0.7)) * fall(0.36, 0.34, 0.015) * flutter(0.36, 60, 0.5, 0.5)
    return mix((x, 0.7), (earth(0.4, 46), 0.8))


# --- Earth
@sound('crater', 2, 0.38)
def _():
    return place(warm(mix((thump(0.9, 170, 36, 0.7, 0.06, 3.5), 1.2), (earth(1.1, 110), 1.1), (smack(0.25, 1.2, 0.12), 0.7)), 1.6), 0.22, 0.8)


@sound('crater-big', 1, 0.42)
def _():
    return place(warm(mix((thump(1.5, 190, 31, 1.2, 0.08, 4), 1.3), (earth(1.7, 190), 1.2), (blast(1.0, 1.4), 0.6)), 1.8), 0.3, 1.3)


@sound('rock', 3, 0.3)  # stone that breaks through the ground
def _():
    grind = sculpt(noise(0.3, 1), hump(glide((0, 260), (1, 700)), 0.8)) * swell(0.3, 0.35, 1) * flutter(0.3, 70, 0.7, 0.6)
    return place(mix((grind, 0.8), (ring(0.3, [140, 317, 523, 871, 1290], [0.2, 0.16, 0.12, 0.08, 0.05], [1, 0.8, 0.6, 0.4, 0.3], 0.01), 0.45), (thump(0.34, 150, 48, 0.26, 0.03, 3), 1), (pieces(0.5, 50, 350, 2600, 0.02, 0.02, 1.7, 0.4), 0.7)), 0.14, 0.4)


@sound('dig', 3, 0.2)
def _():
    return mix((earth(0.26, 34), 1), (thump(0.1, 120, 70, 0.07, 0.015), 0.4))


@sound('crumble', 3, 0.26)
def _():
    return place(mix((earth(0.45, 60), 0.9), (crunch(0.24, 50), 0.8), (thump(0.2, 170, 70, 0.14, 0.02), 0.6)), 0.12, 0.35)


@sound('ball-roll', 1, 0.26)  # riding the dung ball
def _():
    n = 0.85
    return mix((sculpt(noise(n, 1.6), keep(50, 420)) * flutter(n, 11, 0.6), 0.7), (sculpt(pieces(n, 110, 260, 1700, 0.016, 0, 1, 0.3), keep(200, 3200)) * flutter(n, 11, 0.5), 0.6)) * swell(n, 0.4, 0.5)


@sound('world', 1, 0.36)  # the giant ball crosses the field
def _():
    n = 3.0
    deep = sculpt(noise(n, 2), keep(32, 240)) * flutter(n, 5.5, 0.5)
    return warm(mix((deep, 0.8), (sculpt(pieces(n, 420, 160, 1500, 0.03, 0, 1, 0.35), keep(120, 2600)) * flutter(n, 5.5, 0.5), 0.75)), 1.5) * np.minimum(T(n) / 0.4, 1) * np.minimum((n - T(n)) / 0.6, 1)


# --- Magic and fire
@sound('cast', 3, 0.2)
def _():
    k = rng.uniform(0.92, 1.1)
    return place(mix((breath(0.36, 380 * k, 1150 * k, 0.45), 1), (air(0.3, 500, 2600, 900, 0.4, 0.6), 0.6), (shine(0.6, 1500 * k * np.array([1, 1.34, 1.78]), 0.06), 0.16), (thump(0.2, 200, 86, 0.14, 0.03), 0.5)), 0.3, 0.7)


@sound('cast-big', 1, 0.32)
def _():
    return place(mix((breath(0.5, 260, 1000, 0.3), 1), (air(0.45, 300, 2200, 400, 0.25, 0.7, 1.5), 1), (thump(0.6, 230, 44, 0.42, 0.05, 3), 1), (smack(0.12, 1.5, 0.05), 0.6)), 0.3, 0.8)


@sound('smoke', 3, 0.22)
def _():
    puff = sculpt(noise(0.42, 0.9), lambda f, u: 1 / (1 + (f / (260 + 3600 * np.exp(-u * 8))) ** 2) / (1 + (120 / f) ** 2)) * fall(0.42, 0.36, 0.006)
    return place(mix((puff, 1), (thump(0.2, 180, 62, 0.14, 0.025), 0.8), (breath(0.3, 700, 300, 0.2), 0.35)), 0.2, 0.45)


@sound('stance', 1, 0.2)
def _():
    return place(mix((breath(0.5, 240, 330, 0.3, 1.4), 1), (steel(0.9, 540, 0.8, 0.8), 0.2, 0.05), (air(0.4, 300, 700, 250, 0.4), 0.5)), 0.4, 0.8)


@sound('charged', 1, 0.24)
def _():
    n = 0.42
    return place(mix((breath(n, 300, 1500, 0.85), 1), (sculpt(noise(n, 0.4), hump(glide((0, 600), (1, 5200)), 0.4)) * np.linspace(0, 1, int(n * SR)) ** 2, 0.5), (steel(0.8, 1050, 0.7, 0.93), 0.35, 0.38), (thump(0.3, 170, 70, 0.22, 0.03), 0.7, 0.38)), 0.3, 0.7)


@sound('boom', 3, 0.36)
def _():
    return place(mix((blast(rng.uniform(0.7, 0.85), 1), 1), (pieces(0.7, 34, 400, 3000, 0.02, 0.06, 1.5, 0.3), 0.35)), 0.24, 0.8)


@sound('boom-big', 1, 0.42)
def _():
    return place(mix((blast(1.6, 2), 1), (earth(1.6, 130), 0.7, 0.05)), 0.35, 1.5)


@sound('boom-magic', 2, 0.34)  # Evenfall's mines and orb
def _():
    k = rng.uniform(0.94, 1.08)
    suck = breath(0.09, 400, 1800, 0.95)
    return place(mix((suck, 0.6), (blast(0.7, 1), 0.8, 0.07), (breath(0.6, 1500 * k, 420 * k, 0.1), 0.9, 0.07), (shine(1.0, 980 * k * np.array([1, 1.19, 1.5, 1.78, 2.38]), 0.02, 0.035, 0.8), 0.2, 0.07)), 0.36, 1.1, 4200)


@sound('shock', 1, 0.4)
def _():
    return place(mix((blast(1.0, 1.4), 1), (ring(1.2, [92, 187, 291, 443, 702], [1.1, 0.9, 0.7, 0.4, 0.2], [1, 0.8, 0.6, 0.4, 0.25], 0.012), 0.35), (air(0.6, 1600, 700, 150, 0.12, 0.8, 1.2), 0.7)), 0.3, 1.1)


@sound('beam', 2, 0.32)  # moonbeams
def _():
    n = 0.62
    col = sculpt(noise(n, 0.2), hump(glide((0, 5200), (0.15, 1500), (1, 700)), 0.9)) * fall(n, 0.55, 0.004)
    return place(mix((col, 0.8), (breath(n, 1100, 620, 0.08), 1.0), (thump(0.5, 260, 46, 0.36, 0.05, 3), 0.9), (shine(0.9, [1240, 1660, 2490], 0.02), 0.16)), 0.35, 1.0, 4200)


@sound('royal', 1, 0.4)  # Narendra's beam across the field
def _():
    n = 0.7
    roar = sculpt(noise(n, 0.7), lambda f, u: np.exp(-0.5 * (np.log2(f / 420) / 1.5) ** 2) + 0.5 * np.exp(-0.5 * (np.log2(f / (2100 + 900 * u)) / 0.35) ** 2))
    roar = roar * np.minimum(T(n) / 0.015, 1) * np.minimum((n - T(n)) / 0.1, 1) * flutter(n, 34, 0.35, 0.5)
    return place(warm(mix((roar, 0.6), (thump(0.7, 220, 38, 0.6, 0.06, 4), 1), (blast(0.9, 1.5), 0.9, 0.52)), 1.6), 0.3, 1.2)


@sound('night', 1, 0.34)
def _():
    n = 1.7
    choir = sum(voice(n, path(n, (0, f * 0.94), (0.4, f), (1, f)), [(glide((0, 340), (1, 460)), 120, 1), (glide((0, 760), (1, 900)), 160, 0.4)], 0.02, 0.09, 24) for f in (98, 147, 175, 233)) * swell(n, 0.45, 1.3)
    return place(mix((choir, 0.45), (breath(n, 200, 520, 0.5), 0.8), (thump(1.3, 120, 34, 1.1, 0.1, 3), 0.9, 0.3), (shine(1.6, [880, 1046, 1318, 1760, 2093], 0.4, 0.09, 1.2), 0.14)), 0.45, 1.8)


@sound('tornado', 1, 0.24)
def _():
    n = 1.8
    x = sum(sculpt(noise(n, 0.6), hump(lambda u, a=a, r=r: a * (1 + 0.16 * np.sin(2 * np.pi * r * u * n + a) + 0.1 * np.sin(5.1 * r * u * n)), 0.36)) / (np.log2(a / 90)) for a, r in ((260, 1.7), (560, 2.3), (1300, 2.9), (2700, 3.3)))
    return x * np.minimum(T(n) / 0.12, 1) * np.minimum((n - T(n)) / 0.7, 1)


@sound('thunder', 2, 0.4)
def _():
    crack = np.zeros(int(0.4 * SR))
    for _k in range(9):
        at = int(rng.uniform(0, 0.12) * SR)
        c = smack(0.12, 2.4, 0.04) * rng.uniform(0.4, 1)
        crack[at:at + len(c)] += c
    roll = sculpt(noise(1.6, 1.6), keep(35, 380)) * fall(1.6, 1.5, 0.03) * (0.6 + 0.4 * flutter(1.6, 4, 1, 0.8))
    return place(warm(mix((crack, 1), (roll, 0.8, 0.04), (thump(0.8, 190, 36, 0.6, 0.05, 3), 0.8)), 1.8), 0.3, 1.2)


@sound('burn', 3, 0.14)
def _():
    return mix((sculpt(noise(0.28, 0.8), hump(glide((0, 700), (1, 1500)), 0.9)) * swell(0.28, 0.25, 1.2), 0.5), (pieces(0.28, 26, 1500, 6500, 0.005, 0, 1.1, 0.25), 0.7))


@sound('ice', 2, 0.3)
def _():
    return place(mix((pieces(0.8, 90, 2100, 8800, 0.05, 0, 2.6, 0.85), 0.6), (smack(0.09, 2, 0.03), 0.8), (crunch(0.2, 40), 0.5), (steel(0.7, 1900, 0.5, 0.92), 0.25)), 0.25, 0.7, 5200)


@sound('heal', 1, 0.2)
def _():
    return place(mix((breath(0.7, 420, 760, 0.4), 0.9), (shine(1.2, 587 * np.array([1, 1.26, 1.5, 2]), 0.05, 0.07, 1.0), 0.4)), 0.4, 1.0, 4000)


@sound('wild', 1, 0.36)
def _():
    back = blast(0.3, 0.8)[::-1] * np.linspace(0, 1, int(0.3 * SR)) ** 3
    return place(mix((back[-int(0.1 * SR):], 0.7), (blast(0.7, 1.2), 0.9, 0.1), (breath(0.6, 500, 1700, 0.2), 1, 0.1), (growl_of(0.4, 130), 0.3, 0.1)), 0.3, 0.9)


@sound('super', 1, 0.4)
def _():
    rise = breath(0.4, 220, 1500, 0.95)
    drum = mix((thump(1.3, 170, 41, 1.1, 0.06, 4), 1.2), (wood(0.4, 140, 0.3), 0.5), (smack(0.2, 1.3, 0.08), 0.8))
    return place(warm(mix((rise, 0.7), (air(0.4, 200, 3400, 3600, 0.95, 0.6), 0.6), (drum, 1, 0.38), (steel(1.8, 410, 1.7, 0.9, 20), 0.32, 0.38)), 1.5), 0.4, 1.6)


# --- Silk, wood and feathers
@sound('thread', 2, 0.22)
def _():
    zip_ = sculpt(noise(0.24), hump(glide((0, 1100), (1, 6400)), 0.28)) * swell(0.24, 0.6, 0.9) * flutter(0.24, 150, 0.5, 0.2)
    return place(mix((zip_, 0.8), (ring(0.3, [310, 624, 941, 1262], [0.25, 0.2, 0.14, 0.1], [1, 0.6, 0.5, 0.3], 0.008), 0.25, 0.2)), 0.15, 0.4)


@sound('web', 2, 0.24)
def _():
    sticky = sculpt(pieces(0.42, 120, 420, 3000, 0.01, 0, 1.3, 0.12), keep(300, 5200)) * flutter(0.42, 26, 0.6)
    return place(mix((sticky, 0.9), (sculpt(noise(0.26), hump(glide((0, 900), (1, 4200)), 0.4)) * swell(0.26, 0.3, 1.2), 0.6), (thump(0.16, 150, 76, 0.12, 0.02), 0.6)), 0.14, 0.35)


@sound('cocoon', 1, 0.32)
def _():
    n = 0.8
    wraps = sum((np.pad(sculpt(noise(0.2), hump(glide((0, 700 + 160 * k), (1, 3600)), 0.4)) * swell(0.2, 0.5, 1.2), (int(0.13 * k * SR), int((n - 0.2 - 0.13 * k) * SR) + 8))[:int(n * SR)]) for k in range(4))
    return place(mix((wraps, 0.8), (sculpt(pieces(n, 150, 400, 2600, 0.011, 0, 1, 0.1), keep(300, 4600)), 0.7), (thump(0.4, 170, 56, 0.3, 0.03, 3), 1, 0.5)), 0.16, 0.4)


@sound('struggle', 4, 0.17)
def _():
    k = rng.uniform(0.85, 1.2)
    return mix((sculpt(pieces(0.18, 44, 500 * k, 2800 * k, 0.01, 0, 1.2, 0.12), keep(350, 4800)), 0.8), (sculpt(noise(0.16, 0.7), hump(650 * k, 0.7)) * swell(0.16, 0.35, 1.2), 0.6))


@sound('free', 1, 0.32)
def _():
    rip = sculpt(noise(0.4, 0.2), hump(glide((0, 900), (1, 3800)), 0.8)) * swell(0.4, 0.55, 0.8) * flutter(0.4, 95, 0.75, 0.6)
    return place(mix((rip, 0.9), (air(0.34, 300, 1900, 700, 0.4), 0.8, 0.12), (thump(0.34, 200, 60, 0.24, 0.03, 3), 0.9, 0.18)), 0.16, 0.4)


@sound('bolt', 3, 0.28)  # the string, the wooden arm, the bolt leaving
def _():
    k = rng.uniform(0.94, 1.08)
    string = ring(0.3, 118 * k * np.array([1, 2.02, 3.05, 4.1, 5.2, 6.3]), [0.24, 0.2, 0.15, 0.11, 0.08, 0.06], [1, 0.9, 0.7, 0.6, 0.4, 0.3], 0.02)
    return place(mix((string, 0.32), (wood(0.2, 330 * k, 0.11), 0.8), (smack(0.05, 1.4, 0.02), 0.8), (air(0.24, 3200, 2000, 800, 0.2, 0.5, 1.3), 0.7, 0.01)), 0.13, 0.35)


@sound('spear', 1, 0.38)
def _():
    string = ring(0.6, 62 * np.array([1, 2.02, 3.05, 4.1, 5.2, 6.3, 7.5]), [0.5, 0.42, 0.3, 0.2, 0.15, 0.1, 0.08], [1, 0.9, 0.8, 0.6, 0.5, 0.3, 0.3], 0.02)
    return place(warm(mix((string, 0.45), (wood(0.4, 170, 0.24), 1), (smack(0.1, 1.8, 0.04), 1), (thump(0.5, 210, 46, 0.36, 0.04, 3), 1), (air(0.5, 3600, 1700, 400, 0.12, 0.6, 1.2), 1)), 1.6), 0.24, 0.8)


@sound('build', 1, 0.26)  # the small ballista is put together
def _():
    return place(mix(*[(wood(0.16, f, 0.1), 0.9, d) for f, d in ((310, 0), (390, 0.09), (260, 0.2))], *[(smack(0.05, 1, 0.02), 0.6, d) for d in (0, 0.09, 0.2)], (ring(0.2, [240, 490, 760], [0.16, 0.12, 0.08], [1, 0.6, 0.4], 0.01), 0.3, 0.22)), 0.13, 0.35)


@sound('snap', 1, 0.32)
def _():
    return place(mix((wood(0.3, 280, 0.16), 1), (crunch(0.3, 60), 0.9), (pieces(0.6, 40, 500, 2400, 0.03, 0.05, 1.5, 0.75), 0.6), (smack(0.07, 1.6, 0.03), 0.9)), 0.16, 0.45)


@sound('feathers', 3, 0.2)
def _():
    n = 0.42
    wings = sculpt(noise(n, 0.5), hump(glide((0, 700), (0.4, 1700), (1, 600)), 0.8)) * swell(n, 0.3, 1.1) * flutter(n, 24, 0.75, 0.3)
    return place(mix((wings, 0.9), (breath(n, 500, 1200, 0.4), 0.4)), 0.2, 0.5)


@sound('knives', 2, 0.24)
def _():
    parts = []
    for k in range(3):
        parts += [(air(0.16, 1500, 5000, 2600, 0.35, 0.35, 1.8, 0), 0.9, k * 0.035), (steel(0.3, rng.uniform(2300, 3000), 0.24, 0.92), 0.14, k * 0.035)]
    return place(mix(*parts), 0.14, 0.35)


@sound('spin', 1, 0.28)
def _():
    n = 0.62
    return place(mix((sculpt(noise(n, 0.5), hump(glide((0, 500), (0.6, 2100), (1, 700)), 0.6)) * flutter(n, 15, 0.9, 0.1) * swell(n, 0.55, 0.7), 1), (steel(n, 1900, 0.6, 0.92) * flutter(n, 15, 0.9, 0.1), 0.12)), 0.14, 0.4)


@sound('drill', 1, 0.28)
def _():
    n = 0.7
    return mix((sculpt(noise(n, 0.4), hump(glide((0, 700), (1, 1900)), 0.5)) * flutter(n, 30, 0.85, 0.1), 0.9), (sculpt(pieces(n, 120, 700, 3000, 0.008, 0, 1, 0.4), keep(500, 5000)) * flutter(n, 30, 0.6), 0.6)) * swell(n, 0.5, 0.5)


# --- Mr. Wiggles
@sound('shield-throw', 2, 0.26)
def _():
    n = 0.4
    return place(mix((air(n, 500, 2200, 700, 0.3, 0.5, 1.4) * flutter(n, 17, 0.6, 0.1), 1.1), (steel(0.7, 720, 0.6, 0.86), 0.24), (thump(0.14, 170, 90, 0.1, 0.02), 0.5)), 0.15, 0.4)


@sound('clang', 3, 0.28)
def _():
    return place(mix((steel(1.0, rng.uniform(560, 680), 0.85, 0.88, 16), 0.8), (smack(0.06, 1.6, 0.025), 0.9), (thump(0.14, 230, 110, 0.09, 0.012), 0.5)), 0.2, 0.6)


@sound('catch', 2, 0.24)
def _():
    return place(mix((smack(0.09, 0.7, 0.045), 1), (steel(0.45, rng.uniform(640, 720), 0.3, 0.82), 0.4), (thump(0.16, 190, 90, 0.11, 0.015), 0.7)), 0.12, 0.3)


@sound('whistle', 1, 0.2)  # two fingers in the mouth, not a flute
def _():
    n = 0.36
    p = path(n, (0, 1500), (0.25, 2250), (0.5, 1750), (0.8, 2700), (1, 2600))
    lips = sculpt(noise(n), hump(glide((0, 1500), (0.25, 2250), (0.5, 1750), (0.8, 2700), (1, 2600)), 0.09))
    return place((tone(p * (1 + 0.004 * np.interp(np.arange(len(p)), np.arange(0, len(p), 300), rng.normal(0, 1, len(np.arange(0, len(p), 300)))))) * 0.5 + lips * 1.6) * swell(n, 0.45, 0.6), 0.3, 0.7, 5000)


@sound('growl', 3, 0.26)
def _():
    return place(growl_of(rng.uniform(0.3, 0.4), rng.uniform(125, 160)), 0.1, 0.3)


@sound('howl', 1, 0.32)
def _():
    return place(mix((howl_of(1.25, 470), 1), (howl_of(1.1, 474), 0.25, 0.04)), 0.4, 1.4, 3000)


@sound('transform', 1, 0.42)
def _():
    pack = mix((howl_of(2.1, 392, 0.5), 1), (howl_of(1.9, 494, 0.6), 0.4, 0.22), (howl_of(1.7, 587, 0.6), 0.22, 0.42))
    return place(mix((pack, 0.9), (blast(1.3, 1.7), 0.8), (growl_of(0.6, 95), 0.5), (sculpt(pieces(1.1, 40, 800, 5200, 0.06, 0.03, 1.6, 0.85), keep(500)), 0.3)), 0.42, 1.8, 3000)


@sound('bell', 1, 0.3)
def _():
    r = np.array([0.5, 1, 1.19, 1.5, 2, 2.52, 3.02, 4.1, 5.35])
    return place(mix((ring(2.0, 410 * r, 1.9 / r ** 0.6, [0.5, 1, 0.7, 0.4, 0.8, 0.3, 0.4, 0.25, 0.15], 0.004), 0.35), (smack(0.05, 1.3, 0.02), 0.7)), 0.3, 1.0)


@sound('calm', 1, 0.2)
def _():
    return place(mix((breath(0.8, 900, 300, 0.15), 1), (growl_of(0.4, 100), 0.16)), 0.4, 0.9)


# --- Bogwick: water, and things that are wet
def bubbles(sec, count, low, high, when=1.3, size=0.05):
    """Water makes its sound with the air caught in it: every bubble is a short note that slides up as it closes."""
    out = np.zeros(int(sec * SR))
    for _ in range(count):
        f = np.exp(rng.uniform(np.log(low), np.log(high)))
        d = size * rng.uniform(0.5, 1.5) * (low / f) ** 0.35
        t = T(d)
        bit = np.sin(2 * np.pi * f * (t + rng.uniform(0.15, 0.6) * t * t / d)) * np.exp(-5 * t / d) * np.minimum(t / 0.002, 1)
        at = int(sec * 0.92 * rng.uniform() ** when * SR)
        bit = bit[:max(0, len(out) - at)] * rng.uniform(0.1, 1) ** 1.8
        out[at:at + len(bit)] += bit
    return out


def water(sec, size=1.0):
    """A splash: the slap on the surface, the sheet of water, the drops that rain back down."""
    sheet = sculpt(noise(sec, 0.5), lambda f, u: np.exp(-0.5 * (np.log2(f / (2600 / size * np.exp(-u * 1.6) + 350)) / 1.25) ** 2)) * fall(sec, sec * 0.8, 0.014 * size)
    sheet *= 0.7 + 0.3 * flutter(sec, 23, 1, 0.8)
    drops = sculpt(pieces(sec, int(70 * size), 1600, 7000, 0.008, 0.05, 1.0, 0.55), keep(1200, 9000))
    return mix((sheet, 0.8), (drops, 0.35), (bubbles(sec, int(46 * size), 320 / size, 2200), 0.55, 0.02), (thump(0.3 * size, 170, 62 / size ** 0.4, 0.2 * size, 0.025), 0.8))


def mud(sec=0.2, n=30):
    """Something slimy that is pulled apart."""
    return mix((sculpt(pieces(sec, n * 2, 380, 2400, 0.009, 0, 1.4, 0.12), keep(250, 4600)), 0.8), (bubbles(sec, n, 260, 1300, 1.3, 0.03), 0.8))


def croak_of(sec, rate, throat, end=1.0):
    """A frog: quick pulses of air that make a big skin bag ring."""
    n = int(sec * SR)
    out = np.zeros(n + SR // 10)
    at = 0.0
    while at < sec:
        u = at / sec
        loud = min(u / 0.12, 1) * min((1 - u) / 0.25, 1) * rng.uniform(0.8, 1)
        t = T(0.05)
        for f, d, a in ((throat, 0.045, 1), (throat * 2.3, 0.026, 0.8), (throat * 4.1, 0.015, 0.45), (throat * 6.4, 0.009, 0.25)):
            f *= 1 + 0.12 * u
            i = int(at * SR)
            out[i:i + len(t)] += loud * a * np.sin(2 * np.pi * f * t + 0.4) * np.exp(-6.9 * t / d) * np.minimum(t / 0.0008, 1)
        at += rng.uniform(0.95, 1.05) / (rate * (1 + (end - 1) * u))
    wet = sculpt(noise(sec, 0.5), hump(throat * 2.6, 0.7)) * swell(sec, 0.3, 1)
    return mix((out, 0.8), (wet, 0.06))


@sound('staff', 4, 0.22)
def _():
    return place(mix((wood(0.24, rng.uniform(410, 540), 0.13), 1), (smack(0.05, 1.1, 0.02), 0.6), (bubbles(0.16, 8, 700, 2400), 0.2, 0.01)), 0.12, 0.3)


@sound('tongue', 3, 0.22)  # shoots out
def _():
    k = rng.uniform(0.92, 1.1)
    return mix((air(0.17, 700 * k, 3000 * k, 1500 * k, 0.55, 0.45, 1.6), 1), (mud(0.12, 12), 0.7), (smack(0.05, 0.9, 0.02), 0.5))


@sound('tongue-stick', 3, 0.26)
def _():
    return place(mix((smack(0.1, 1.2, 0.04), 1), (mud(0.18, 26), 0.9, 0.008), (thump(0.12, 220, 100, 0.08, 0.012), 0.5)), 0.08, 0.2)


@sound('slurp', 2, 0.25)
def _():
    n = 0.3
    suck = sculpt(noise(n, 0.2), hump(glide((0, 700), (0.7, 2300), (1, 3400)), 0.22)) * swell(n, 0.75, 0.8) * flutter(n, 58, 0.7, 0.5)
    return place(mix((suck, 0.8), (bubbles(n, 34, 500, 1900, 0.8, 0.025), 0.8), (smack(0.08, 1.1, 0.03), 0.9, n - 0.02), (thump(0.1, 230, 110, 0.07, 0.012), 0.6, n - 0.02)), 0.08, 0.2)


@sound('croak', 3, 0.24)
def _():
    k = rng.uniform(0.92, 1.12)
    return place(mix((croak_of(0.13, 62 * k, 330 * k, 1.2), 0.9), (croak_of(0.17, 74 * k, 400 * k, 1.35), 1, 0.17)), 0.14, 0.4)


@sound('croak-big', 1, 0.38)
def _():
    return place(warm(mix((croak_of(0.95, 34, 150, 1.25), 1), (croak_of(0.9, 34.6, 152, 1.25), 0.5, 0.02), (thump(0.8, 90, 45, 0.7, 0.1), 0.5)), 1.5), 0.4, 1.4, 2600)


@sound('squelch', 3, 0.28)  # his belly on the floor, a foot in the slime
def _():
    return place(mix((smack(0.14, 0.9, 0.06), 1), (mud(0.3, 44), 1, 0.01), (thump(0.2, 180, 72, 0.14, 0.02), 0.8)), 0.08, 0.25)


@sound('splash', 3, 0.3)
def _():
    return place(water(rng.uniform(0.55, 0.65), 1), 0.14, 0.45)


@sound('splash-big', 2, 0.4)
def _():
    return place(warm(mix((water(1.25, 2), 1), (thump(0.7, 170, 38, 0.5, 0.05, 3), 0.9), (water(0.7, 1), 0.4, 0.16)), 1.5), 0.24, 0.9)


@sound('plop', 3, 0.24)
def _():
    f = rng.uniform(330, 460)
    t = T(0.11)
    drop = np.sin(2 * np.pi * f * (t + 3.6 * t * t)) * np.exp(-5 * t / 0.11) * np.minimum(t / 0.003, 1)
    return place(mix((drop, 0.6), (bubbles(0.24, 14, 600, 2400), 0.7, 0.02), (sculpt(noise(0.16, 0.3), hump(2400, 0.8)) * fall(0.16, 0.12, 0.006), 0.4), (thump(0.1, 180, 90, 0.07, 0.015), 0.5)), 0.12, 0.3)


@sound('boing', 2, 0.28)  # a thick leaf that gives, and throws him back up
def _():
    n = 0.3
    skin = tone(path(n, (0, 74), (0.12, 92), (0.5, 150), (1, 172)) * (1 + 0.05 * np.sin(2 * np.pi * 19 * T(n)))) * fall(n, 0.27, 0.006)
    return place(mix((warm(skin, 2.2), 0.8), (sculpt(noise(0.2, 0.4), hump(1500, 0.8)) * fall(0.2, 0.13, 0.004), 0.5), (bubbles(0.26, 14, 420, 1500), 0.5, 0.02), (air(0.26, 400, 1500, 800, 0.4), 0.6, 0.05)), 0.12, 0.3)


@sound('sprout', 1, 0.24)
def _():
    leaf = sculpt(pieces(0.4, 80, 900, 4600, 0.012, 0, 0.8, 0.1), keep(700, 6000)) * swell(0.4, 0.6, 0.8)
    return place(mix((leaf, 0.9), (bubbles(0.45, 26, 380, 1700, 0.8), 0.8), (breath(0.4, 300, 800, 0.7), 0.5), (smack(0.08, 0.6, 0.04), 0.6, 0.3)), 0.2, 0.5)


@sound('gulp', 2, 0.3)
def _():
    parts = []
    for d, f in ((0, 210), (0.1, 150)):
        t = T(0.1)
        parts += [(np.sin(2 * np.pi * f * (t + 4.2 * t * t)) * np.exp(-5 * t / 0.1) * np.minimum(t / 0.004, 1), 0.9, d), (smack(0.05, 0.4, 0.02), 0.6, d)]
    return place(mix(*parts, (mud(0.22, 18), 0.6), (thump(0.2, 130, 60, 0.15, 0.03), 0.8, 0.12)), 0.08, 0.25)


@sound('spit', 2, 0.28)
def _():
    return place(mix((smack(0.07, 1.5, 0.025), 1), (air(0.26, 1900, 1300, 500, 0.15, 0.6, 1.3), 0.9), (water(0.3, 0.6), 0.6, 0.01), (thump(0.16, 230, 90, 0.11, 0.015), 0.7)), 0.1, 0.3)


@sound('munch', 2, 0.26)
def _():
    return place(mix((crunch(0.14, 30), 1), (smack(0.07, 0.8, 0.03), 0.8), (mud(0.18, 20), 0.6, 0.05), (crunch(0.1, 18), 0.6, 0.13)), 0.06, 0.2)


@sound('wave', 1, 0.42)  # the flood: it comes from far away, breaks, and runs out
def _():
    n = 3.4
    roar = sculpt(noise(n, 0.9), lambda f, u: 1 / (1 + (f / (260 + 3400 * np.exp(-((u - 0.24) / 0.2) ** 2))) ** 1.6)) * swell(n, 0.22, 1.3)
    hiss = sculpt(noise(n), hump(glide((0, 1800), (0.25, 4200), (1, 2200)), 0.7)) * swell(n, 0.3, 2.2) * flutter(n, 9, 0.35, 0.7)
    return place(warm(mix((roar, 1.1), (hiss, 0.4), (bubbles(n, 260, 160, 1400, 1.0, 0.09) * swell(n, 0.35, 0.9), 0.7), (thump(1.4, 110, 34, 1.2, 0.1, 3), 0.9, 0.55)), 1.6), 0.25, 1.2)


# --- Tribbles: a cat, and everything he knocks off a shelf
def meow_of(sec, top, low=0.62, rough=0.04):
    """Mouth shut, wide open, and closing again: m, ee, ow."""
    p = path(sec, (0, top * 0.72), (0.18, top * 0.96), (0.4, top), (0.7, top * 0.84), (1, top * low))
    mouth = [(glide((0, 420), (0.25, 820), (0.55, 1050), (1, 520)), 170, 1), (glide((0, 1500), (0.25, 2350), (0.55, 1700), (1, 950)), 260, 0.75), (glide((0, 3000), (0.4, 3500), (1, 2700)), 420, 0.3)]
    return voice(sec, p, mouth, rough, 0.045) * swell(sec, 0.36, 0.75)


def purr_of(sec, rate=25):
    """Breath chopped up by a throat that opens and shuts, in and out."""
    n = int(sec * SR)
    u = np.arange(n) / SR
    beat = np.maximum(np.sin(2 * np.pi * rate * u + 0.4 * np.sin(2 * np.pi * 1.1 * u)), 0) ** 2.2
    chest = sculpt(noise(sec, 1.1), lambda f, q: np.exp(-0.5 * (np.log2(f / 210) / 0.75) ** 2) + 0.35 * np.exp(-0.5 * (np.log2(f / 900) / 0.6) ** 2))[:n]
    return chest / (np.std(chest) + 1e-9) * (0.15 + beat) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.9 * u)) * swell(sec, 0.3, 0.6) * 0.4


@sound('meow', 3, 0.24)
def _():
    return place(meow_of(rng.uniform(0.42, 0.6), rng.uniform(560, 680)), 0.12, 0.35)


@sound('meow-big', 1, 0.4)  # all nine of them
def _():
    crowd = [(meow_of(rng.uniform(0.9, 1.3), top, 0.55, 0.1), loud, wait) for top, loud, wait in ((330, 1, 0), (496, 0.55, 0.05), (662, 0.4, 0.12), (415, 0.5, 0.18), (780, 0.25, 0.25))]
    return place(mix(*crowd, (thump(1.0, 150, 42, 0.8, 0.05, 3), 0.6), (growl_of(0.7, 110), 0.3)), 0.4, 1.5)


@sound('purr', 1, 0.2)
def _():
    return purr_of(1.1)


@sound('hiss', 1, 0.3)
def _():
    spit = sculpt(noise(0.55, 0.1), hump(glide((0, 3000), (0.15, 5200), (1, 3600)), 0.75))
    return place(mix((spit / np.std(spit) * swell(0.55, 0.12, 0.9) * 0.4, 1), (meow_of(0.4, 900, 0.8, 0.5), 0.5)), 0.12, 0.35)


@sound('paw', 3, 0.34)  # one as big as a sofa
def _():
    pad = sculpt(noise(0.3, 0.9), keep(90, 900)) * fall(0.3, 0.16, 0.006)
    return place(mix((thump(0.6, 130, 48, 0.4, 0.04, 2.6), 1.1), (pad, 0.7), (breath(0.3, 500, 1300, 0.2), 0.35), (smack(0.1, 0.4, 0.05), 0.4)), 0.22, 0.6)


@sound('bap', 4, 0.2)
def _():
    return mix((smack(0.09, rng.uniform(0.5, 0.75), 0.04), 1), (thump(0.12, rng.uniform(230, 270), 130, 0.07, 0.012, 1.4), 0.6))


@sound('glass', 3, 0.3)
def _():
    clink = ring(0.5, np.array([1, 1.58, 2.24, 2.91, 3.7]) * rng.uniform(1700, 2100), [0.2, 0.16, 0.12, 0.1, 0.08], [1, 0.8, 0.6, 0.5, 0.4], 0.006)
    return place(mix((smack(0.06, 1.4, 0.02), 1), (clink, 0.22), (pieces(0.6, 46, 1900, 7800, 0.05, 0.004, 2.4, 0.9), 0.75), (wood(0.1, 420, 0.05), 0.5)), 0.14, 0.4)


@sound('cardboard', 3, 0.26)
def _():
    flap = sculpt(noise(0.2, 0.6), hump(glide((0, 500), (0.4, 1500), (1, 700)), 0.8)) * swell(0.2, 0.3, 1.2) * flutter(0.2, 46, 0.5)
    return place(mix((flap, 0.7), (wood(0.16, rng.uniform(150, 185), 0.07), 1, 0.05), (thump(0.2, 190, 95, 0.12, 0.02, 1.6), 0.8, 0.05), (crunch(0.14, 14), 0.4, 0.03)), 0.1, 0.25)


@sound('dream', 2, 0.24)
def _():
    n = np.array([1, 1.498, 2.0, 2.997]) * rng.uniform(430, 450)
    bowl = ring(1.2, n, [1.1, 0.9, 0.7, 0.5], [1, 0.6, 0.45, 0.2], 0.012) * np.minimum(T(1.2) / 0.05, 1) / 2
    return place(mix((bowl, 0.4), (breath(0.9, 1400, 500, 0.3), 0.8), (bubbles(0.5, 8, 500, 1500), 0.3, 0.05)), 0.4, 1.2)


# --- The match and the menus
@sound('fight', 1, 0.36)
def _():
    g = np.sort(rng.uniform(1, 9, 26))
    gong = ring(2.6, 128 * g, 2.5 / g ** 0.45, np.minimum(g / 2.5, 1) / g ** 0.35, 0.008) * np.minimum(T(2.6) / 0.03, 1) / 4
    return place(mix((gong, 0.8), (thump(0.9, 130, 52, 0.7, 0.05, 3), 1.1), (wood(0.2, 170, 0.14), 0.4)), 0.3, 1.2)


def taiko(f=62):
    return mix((thump(0.9, f * 2.4, f, 0.65, 0.03, 2.6), 1.1), (wood(0.2, f * 3.4, 0.12), 0.35), (smack(0.09, 0.7, 0.04), 0.7))


@sound('victory', 1, 0.38)
def _():
    beats = [(0, 0.6, 78), (0.14, 0.7, 78), (0.28, 0.8, 70), (0.56, 1.2, 54)]
    return place(mix(*[(taiko(f), a, d) for d, a, f in beats], (steel(1.8, 300, 1.7, 0.88, 20), 0.22, 0.56)), 0.35, 1.5)


@sound('card', 3, 0.2)
def _():
    paper = sculpt(noise(0.12), hump(glide((0, 2200), (1, 5400)), 0.7)) * swell(0.12, 0.6, 1.1) * flutter(0.12, 60, 0.4)
    return place(mix((paper, 0.7), (smack(0.06, 1, 0.025), 1, 0.09), (wood(0.12, 300, 0.07), 0.5, 0.09)), 0.1, 0.25)


@sound('menu-move', 3, 0.12)
def _():
    return place(mix((wood(0.1, rng.uniform(620, 700), 0.05), 0.8), (smack(0.03, 0.9, 0.012), 0.7)), 0.12, 0.25)


@sound('menu-press', 2, 0.22)
def _():
    return place(mix((wood(0.2, rng.uniform(235, 260), 0.12), 0.9), (smack(0.05, 0.8, 0.02), 0.7), (thump(0.24, 160, 76, 0.17, 0.02), 0.8)), 0.16, 0.4)


@sound('pop', 3, 0.2)  # a fighter bursts out of their frame
def _():
    rush = sculpt(noise(0.3), hump(glide((0, 420), (0.5, 2600), (1, 900)), 0.7)) * swell(0.3, 0.3, 1.6)
    return place(mix((rush, 0.8), (thump(0.3, 210, 74, 0.2, 0.025, 2.4), 1, 0.05), (wood(0.16, rng.uniform(330, 370), 0.09), 0.5, 0.05)), 0.2, 0.5)


@sound('chosen', 1, 0.36)  # you picked your fighter
def _():
    g = np.sort(rng.uniform(1, 9, 24))
    gong = ring(1.9, 150 * g, 1.7 / g ** 0.45, np.minimum(g / 2.5, 1) / g ** 0.35, 0.008) * np.minimum(T(1.9) / 0.02, 1) / 4
    return place(mix((taiko(66), 0.9), (taiko(54), 1.2, 0.13), (steel(1.3, 420, 1.1, 0.9, 18), 0.25, 0.13), (gong, 0.55, 0.13)), 0.3, 1.1)


@sound('not-yet', 2, 0.15)  # a special that is still resting
def _():
    return mix((wood(0.1, rng.uniform(150, 170), 0.06), 1), (smack(0.05, 0.25, 0.03), 0.8))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    asked = sys.argv[1:]
    for name, (count, loud, make) in SOUNDS.items():
        if asked and name not in asked:
            continue
        rng = np.random.default_rng(sum(ord(c) * 31 ** (i % 5) for i, c in enumerate(name)))  # the same sound every time, whichever ones you make
        for n in range(1, count + 1):
            x = finish(make(), loud)
            data = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
            to = os.path.join(OUT, f'{name}-{n}.flac')
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-compression_level', '12', to], input=data, check=True)
    print('List for js/effects.js:', ' '.join(f'{name}:{count}' for name, (count, _, _) in SOUNDS.items()))
