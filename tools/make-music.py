#!/usr/bin/env python3
"""Writes the music of the game: python3 tools/make-music.py

The notes are below. FluidSynth plays them with recordings of real instruments (the MuseScore General
sound library), then this mixes them, adds the room, and saves assets/music/*.mp3.
Needs: apt install fluidsynth ffmpeg musescore-general-soundfont-lossless, pip install numpy scipy mido
"""
import re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import mido, numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

FONT = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'
OUT = Path(__file__).resolve().parent.parent / 'assets' / 'music'
RATE, TICKS = 44100, 480
EXTRA = 1.0  # seconds from the start repeated at the end; js/music.js loops inside the file, so there is never a gap
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def pitch(name):
    m = re.fullmatch(r'([A-G])([#b]?)(-?\d)', name)
    return STEP[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)


class Part:
    """One instrument. Notes are (beat, length, pitch, loudness). gain: how loud it is in the mix, in dB, while it plays."""
    def __init__(self, bank, program, gain, pan=0.0, room=0.2, low=30, high=16000, loose=0.008, swell=False, drums=False):
        self.bank, self.program, self.gain, self.pan, self.room = bank, program, gain, pan, room
        self.low, self.high, self.loose, self.swell, self.drums = low, high, loose, swell, drums
        self.notes, self.breath = [], []

    def add(self, beat, length, notes, loud=90):
        for n in ([notes] if isinstance(notes, (int, str)) else notes):
            self.notes.append((beat, length, pitch(n) if isinstance(n, str) else n, loud))

    def line(self, beat, text, loud=90, up=0, hold=0.96):
        """'D5:1.5 E5:.5 -:1' is notes and their beats; - is a rest. '!' plays one harder."""
        for word in text.replace('|', ' ').split():
            name, length = word.split(':'); length = float(length)
            hard = name.endswith('!'); name = name.rstrip('!')
            if name != '-': self.add(beat, length * hold, pitch(name) + up, min(127, loud + (16 if hard else 0)))
            beat += length
        return beat

    def curve(self, start, end, a, b):
        """For the bowed and blown ones: gets louder or softer from a to b."""
        n = max(2, int((end - start) * 4))
        self.breath += [(start + (end - start) * i / n, a + (b - a) * i / n) for i in range(n)]

    def midi(self, path, tempo, rng):
        f = mido.MidiFile(ticks_per_beat=TICKS); t = mido.MidiTrack(); f.tracks.append(t)
        ch, ev = 9 if self.drums else 0, []
        say = lambda at, order, kind, **k: ev.append((max(0, int(at * TICKS)), order, mido.Message(kind, channel=ch, **k)))
        if not self.drums: say(0, 0, 'control_change', control=0, value=self.bank)
        say(0, 1, 'program_change', program=self.program)
        if self.swell: say(0, 2, 'control_change', control=2, value=80)
        for at, v in self.breath: say(at, 2, 'control_change', control=2, value=int(np.clip(v, 1, 127)))
        ends = {}  # the same note again right after: let go first
        for at, length, n, loud in sorted(self.notes):
            at = max(0, at + rng.normal(0, self.loose) * tempo / 60)
            if n in ends and ends[n][0] > at - 0.01: ends[n][0] = at - 0.01
            e = [at + length]; ends[n] = e
            ev.append((int(at * TICKS), 4, mido.Message('note_on', channel=ch, note=n, velocity=int(np.clip(loud + rng.normal(0, 5), 1, 127)))))
            say_end = lambda e=e, n=n: (int(e[0] * TICKS), 3, mido.Message('note_off', channel=ch, note=n))
            ev.append(say_end)
        ev = sorted([e() if callable(e) else e for e in ev], key=lambda e: e[:2])
        t.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(tempo)))
        now = 0
        for at, _, m in ev: t.append(m.copy(time=at - now)); now = at
        f.save(path)


def hall(seconds, rng):
    """The echo of a room: dense noise that dies away, the high tones first."""
    n = int(seconds * 1.4 * RATE); t = np.arange(n) / RATE; out = np.zeros((n, 2))
    for lo, hi, part in ((120, 500, 1.0), (500, 2500, 0.85), (2500, 8000, 0.45)):
        band = sosfilt(butter(2, (lo, hi), 'band', fs=RATE, output='sos'), rng.normal(size=(n, 2)), axis=0)
        out += band * np.exp(-6.9 * t / (seconds * part))[:, None]
    out *= np.minimum(1, t / 0.012)[:, None]
    out = np.vstack([np.zeros((int(0.018 * RATE), 2)), out])
    return out / np.sqrt((out ** 2).sum(0).mean())


def build(name, tempo, beats, parts, room, loud):
    rng = np.random.default_rng(7); length = int(round(beats * 60 / tempo * RATE))
    with tempfile.TemporaryDirectory() as tmp:
        def play(item):
            k, p = item; mid, wav = f'{tmp}/{k}.mid', f'{tmp}/{k}.f32'
            subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.5', '-R', '0', '-C', '0', '-r', str(RATE), '-O', 'float', '-T', 'raw', '-F', wav, FONT, mid], check=True, capture_output=True)
            x = np.fromfile(wav, np.float32).reshape(-1, 2).astype(float)
            x = sosfilt(butter(2, (p.low, p.high), 'band', fs=RATE, output='sos'), x, axis=0)
            return k, x * np.array([min(1, 1 - p.pan), min(1, 1 + p.pan)]) * 10 ** ((p.gain - playing(x)) / 20)
        for k, p in parts.items(): p.midi(f'{tmp}/{k}.mid', tempo, rng)
        with ThreadPoolExecutor(4) as pool: stems = dict(pool.map(play, parts.items()))
    if '--parts' in sys.argv: np.savez(f'/tmp/{name}-parts.npz', **{k: x[:length].astype(np.float32) for k, x in stems.items()})
    echo = hall(room, rng); size = length + int(12 * RATE)
    dry, wet = np.zeros((size, 2)), np.zeros((size, 2))
    for k, x in stems.items():
        x = x[:size]; dry[:len(x)] += x; wet[:len(x)] += x * parts[k].room
    wet = np.stack([fftconvolve(wet[:, c], echo[:, c]) for c in (0, 1)], 1)[:size]
    mix = dry + wet
    # What rings on after the last bar goes over the first bar, as it does every time the music comes around.
    whole = mix[:length].copy()
    for at in range(length, size, length): rest = mix[at:at + length]; whole[:len(rest)] += rest
    whole = np.vstack([whole, whole[:int(EXTRA * RATE)]])
    # A little less rumble and a little more sparkle, for small speakers.
    split = lambda kind, hz: sosfilt(butter(1, hz, kind, fs=RATE, output='sos'), whole, axis=0)
    whole = whole - 0.35 * split('low', 90) + 0.45 * split('high', 2500)
    # Even out the loudest moments a little, then set the overall loudness.
    raw = whole / np.abs(whole).max()
    for _ in range(4):
        got = loudness(raw); raw = np.tanh(raw * 10 ** ((loud - got) / 20) * 1.1) / 1.1
    raw *= min(1, 0.89 / np.abs(raw).max())
    OUT.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', '-metadata', f'title=Law of the Wild: {name}', str(OUT / f'{name}.mp3')], input=raw.astype('<f4').tobytes(), check=True)
    print(f'{name}: {length / RATE:.4f} s, {loudness(raw):.1f} LUFS')


def playing(x):
    """How loud a part is, in dB, not counting where it's silent."""
    n = len(x) // 8820; blocks = (x[:n * 8820] ** 2).reshape(n, -1).mean(1)
    return 10 * np.log10(blocks[blocks > blocks.max() / 1000].mean())


def loudness(x):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype('<f4').tobytes(), capture_output=True)
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr.decode())[-1])


# The melody all pieces share, 16 bars
THEME = [
    'A4:1 D5:1.5 E5:.5 F5!:1', 'E5:.5 F5:.5 D5:3', 'C5:1 F5:1.5 G5:.5 A5!:1', 'G5:.5 A5:.5 G5:1 E5:2',
    'Bb5!:1.5 A5:.5 G5:1 F5:1', 'A5:1.5 F5:.5 D5:2', 'F5:1 E5:.5 D5:.5 E5:1 F5:1', 'E5:3 C#5:1',
    'A4:1 D5:1.5 E5:.5 F5!:1', 'F5:.5 G5:.5 F5:1 D5:2', 'C5:1 F5:1.5 G5:.5 A5!:1', 'C6!:1.5 Bb5:.5 G5:2',
    'Bb5:1 D6!:1.5 C6:.5 Bb5:1', 'A5:1 C#6:1 E6!:2', 'D6:1.5 A5:.5 F5:1 E5:1', 'D5:4',
]
THEME_CHORDS = 'Dm Bb F C Gm Dm Bb A Dm Bb F C Gm A Dm Dm'.split()
CHORDS = {'Dm': ('D', 'F', 'A'), 'Bb': ('Bb', 'D', 'F'), 'F': ('F', 'A', 'C'), 'C': ('C', 'E', 'G'), 'Gm': ('G', 'Bb', 'D'), 'A': ('A', 'C#', 'E'), 'Am': ('A', 'C', 'E')}


def voice(chord, low):
    """The three notes of a chord, each at or above the note `low`."""
    low = pitch(low); return sorted(low + (pitch(n + '4') - low) % 12 for n in CHORDS[chord])


def root(chord, low):
    low = pitch(low); return low + (pitch(CHORDS[chord][0] + '4') - low) % 12


def fight():
    """Fast and heavy: war drums, shamisen, low strings and horns. 64 bars."""
    p = {
        'taiko': Part(0, 116, -20, 0, .22, 35, 9000), 'bigdrum': Part(8, 116, -27, 0, .25, 30, 5000),
        'kit': Part(128, 16, -21, 0, .10, 35, 15000, .004, drums=True), 'cymbal': Part(128, 48, -31, .1, .2, 200, 15000, drums=True),
        'bass': Part(0, 34, -22, 0, .02, 38, 5000, .004), 'guitar': Part(0, 30, -29, -.35, .08, 110, 5200, .005), 'guitar2': Part(0, 29, -29, .35, .08, 110, 5200, .009),
        'shamisen': Part(0, 106, -24, -.22, .16, 140, 12000, .006), 'koto': Part(0, 107, -26, .3, .28, 140, 12000, .006),
        'celli': Part(40, 48, -27, .25, .2, 60, 9000, .007), 'violins': Part(20, 48, -28, -.3, .24, 180, 11000, .009),
        'strings': Part(17, 49, -29, 0, .32, 120, 9000, .012, swell=True), 'horns': Part(17, 60, -23.5, .15, .34, 80, 8000, .01, swell=True),
        'brass': Part(0, 61, -26, -.12, .26, 90, 9000, .007), 'flute': Part(17, 77, -20.5, .08, .34, 250, 11000, .012, swell=True), 'choir': Part(17, 52, -31, 0, .4, 150, 8000, .015, swell=True),
    }
    chords = 'Dm Dm Bb C Dm Dm Bb C'.split() + 'Dm Dm Bb C Dm Dm Bb A'.split() + THEME_CHORDS + 'Dm Bb Gm Am Dm Bb Gm A'.split() + 'Gm Gm Dm Dm Bb Bb A A'.split() + THEME_CHORDS
    riff = [
        'D4!:.5 D4:.25 D4:.25 F4:.5 G4!:.5 D4:.25 D4:.25 A4!:.5 G4:.5 F4:.5', 'D4!:.5 D4:.25 D4:.25 C5!:.5 A4:.5 G4:.25 A4:.25 G4:.5 F4:.5 C4:.5',
        'Bb3!:.5 D4:.25 D4:.25 F4:.5 G4!:.5 D4:.25 D4:.25 A4!:.5 G4:.5 F4:.5', 'C4!:.5 E4:.25 E4:.25 G4:.5 A4!:.5 C5!:.5 A4:.5 G4:.25 A4:.25 G4:.5',
    ]
    last = 'A3!:.5 C#4:.25 C#4:.25 E4:.5 G4!:.5 A4!:.5 C#5:.5 E5!:1'
    war = [(0, 122, 45), (.75, 80, 50), (1.5, 104, 45), (2, 84, 50), (2.5, 112, 45), (3, 72, 52), (3.25, 78, 52), (3.5, 100, 47)]
    for bar, c in enumerate(chords):
        b, end = bar * 4, bar % 8 == 7
        sec = 'intro' if bar < 8 else 'riff' if bar < 16 else 'theme' if bar < 32 else 'calm' if bar < 40 else 'build' if bar < 48 else 'big'
        full = sec in ('riff', 'theme', 'big')
        # Drums
        if sec != 'calm':
            for at, loud, n in war: p['taiko'].add(b + at, .5, n, loud - (16 if sec == 'theme' else 0))
            if full or sec == 'intro': p['bigdrum'].add(b, 1, 40, 112)
        else:
            for at, loud, n in ((0, 92, 45), (2.5, 58, 50), (3, 70, 47)): p['taiko'].add(b + at, .5, n, loud)
        if full:
            for at in ((0, 1.5, 2.5) if bar % 2 else (0, .75, 2.5)): p['kit'].add(b + at, .2, 36, 112)
            for at in (1, 3): p['kit'].add(b + at, .2, 38, 110)
            p['kit'].add(b + (3.75 if bar % 2 else 2.25), .1, 38, 42)
            for k in range(8): p['kit'].add(b + k / 2, .1, 51 if sec == 'big' else 42, 84 if k % 2 == 0 else 56)
        if end and sec != 'calm':
            for k in range(8): p['kit'].add(b + 2 + k / 4, .2, (50, 50, 48, 48, 47, 47, 43, 41)[k], 84 + 5 * k)
        if bar in (8, 16, 24, 48, 56): p['kit'].add(b, 2, 49, 108); p['cymbal'].add(b, 3, 57, 96)
        # Bass and guitars
        r = root(c, 'A1' if c in ('A', 'Bb', 'Am') else 'C2')
        if sec == 'calm': p['bass'].add(b, 3.8, r, 74)
        elif sec == 'build':
            for k in range(8): p['bass'].add(b + k / 2, .42, r, 78 + (bar - 40) * 4)
        else:
            for at, l, o in ((0, .7, 0), (.75, .2, 0), (1, .4, 0), (1.5, .45, 12), (2, .45, 0), (2.5, .45, 0), (3, .45, 12), (3.5, .45, 7)): p['bass'].add(b + at, l, r + o, 100 if at in (0, 2.5) else 84)
        g = root(c, 'A2')
        if full:
            for name in ('guitar', 'guitar2'):
                if sec == 'riff': [p[name].add(b + at, l, [g, g + 7], 104) for at, l in ((0, .65), (.75, .2), (1.5, .9), (2.5, .45), (3.5, .4))]
                else: p[name].add(b, 2.4, [g, g + 7], 98); p[name].add(b + 2.5, 1.4, [g, g + 7], 92)
        # The shamisen riff
        if sec in ('intro', 'riff'): p['shamisen'].line(b, last if c == 'A' else riff[bar % 4], 100, hold=.9)
        if sec == 'riff': p['koto'].line(b, last if c == 'A' else riff[bar % 4], 72, up=12, hold=.9)
        v = voice(c, 'A4')
        if sec in ('theme', 'big'):
            for k, i in enumerate((0, 1, 2, 1, 0, 1, 2, 1)): p['shamisen'].add(b + k / 2, .4, v[i] - 12, 88 if k in (0, 3, 6) else 64)
        if sec == 'calm':
            for k, i in enumerate((0, 1, 2, 3, 2, 1, 2, 1)): p['koto'].add(b + k / 2, 1.6, (v + [v[0] + 12])[i], 92 if k == 0 else 74)
        # Strings: quick bows that push forward, long ones underneath
        low = voice(c, 'A2' if c != 'C' else 'G2')
        if sec == 'intro' and bar >= 4 or sec in ('riff', 'big', 'build'):
            for k in range(16):
                if k % 4 != 3 or sec == 'build': p['celli'].add(b + k / 4, .2, low[0] if k % 4 else low[(k // 4) % 3], (100 if k % 4 == 0 else 72) + (bar - 44) * 3 * (sec == 'build'))
        if sec in ('build', 'big'):
            for k in range(8): p['violins'].add(b + k / 2, .38, v[(0, 1, 2, 1, 2, 1, 0, 1)[k]] + (12 if sec == 'big' and bar % 4 > 1 else 0), 84 + (bar - 44) * 2 * (sec == 'build'))
        if sec != 'riff' and bar > 3:
            p['strings'].add(b, 3.95, voice(c, 'F3'), 90)
        if sec in ('calm', 'big', 'build'): p['choir'].add(b, 3.95, voice(c, 'A3'), 88)
        # Brass hits
        if sec == 'riff' or sec == 'big' and bar % 4 == 3:
            for at, l in ((0, .3), (1.5, .3), (2.5, .6)): p['brass'].add(b + at, l, voice(c, 'A3'), 104 if at == 0 else 92)
        if sec == 'build': p['horns'].add(b, 3.9, [root(c, 'A2'), root(c, 'A2') + 7, root(c, 'A3')], 96)
    # The melody: first the flute alone, later horns and flute together
    for i, bar in enumerate(THEME):
        p['flute'].line(64 + i * 4, bar, 98); p['flute'].line(192 + i * 4, bar, 104)
        p['horns'].line(192 + i * 4, bar, 104, up=-12)
        if i >= 8: p['horns'].line(64 + i * 4, bar, 88, up=-12)
        for start in (64, 192): p['flute'].curve(start + i * 4, start + i * 4 + 2, 84, 108); p['flute'].curve(start + i * 4 + 2, start + i * 4 + 4, 108, 82)
    p['flute'].line(128, 'A5:2 F5:1 E5:1 | D5:3 -:1 | D5:1.5 G5:.5 Bb5:2 | A5:4 | F5:1 A5:1 D6:2 | C6:1 Bb5:1 F5:2 | G5:1 A5:1 Bb5:1 D6:1 | C#6:3 -:1', 84)
    p['flute'].curve(128, 160, 70, 98)
    p['horns'].curve(64, 128, 78, 84); p['horns'].curve(160, 191, 50, 122); p['horns'].curve(192, 256, 102, 106)
    p['strings'].curve(16, 32, 40, 84); p['strings'].curve(64, 128, 68, 80); p['strings'].curve(128, 160, 58, 72); p['strings'].curve(160, 191, 56, 118); p['strings'].curve(192, 256, 88, 94)
    p['choir'].curve(128, 160, 62, 76); p['choir'].curve(160, 191, 60, 116); p['choir'].curve(192, 256, 88, 92)
    for k in range(32): p['kit'].add(184 + k / 4, .2, 38, 36 + 2.6 * k)  # a snare roll into the last part
    build('fight', 150, 256, p, 1.7, -15)


def menu():
    """Calm, a forest in the evening: koto, bamboo flute, harp and soft strings. 40 bars."""
    p = {
        'koto': Part(0, 107, -21.5, -.2, .4, 110, 12000, .012), 'harp': Part(0, 46, -25, .3, .42, 60, 11000, .014), 'flute': Part(17, 77, -20, .05, .5, 250, 10000, .02, swell=True),
        'cello': Part(17, 42, -23, .18, .42, 60, 8000, .018, swell=True), 'strings': Part(17, 49, -28, 0, .5, 100, 8000, .02, swell=True), 'violins': Part(21, 49, -31, -.25, .5, 200, 8500, .02, swell=True),
        'bass': Part(50, 45, -26, 0, .25, 38, 4000, .01), 'taiko': Part(0, 116, -30, 0, .45, 35, 4000, .01), 'marimba': Part(0, 12, -32, .4, .4, 100, 8000, .01), 'choir': Part(17, 52, -33, 0, .55, 150, 7000, .02, swell=True),
    }
    chords = 'Dm Bb F C Dm Bb Gm A'.split() + THEME_CHORDS + 'Bb F Gm Dm Bb F Gm A'.split() + THEME_CHORDS[8:]
    for bar, c in enumerate(chords):
        b, v, late = bar * 4, voice(c, 'A3'), bar >= 32
        notes = v + [n + 12 for n in v]
        for k, i in enumerate((0, 2, 3, 4, 5, 4, 3, 2) if bar % 2 else (0, 1, 2, 3, 4, 3, 2, 1)):
            if 8 <= bar < 24 and k in (3, 7) and bar % 2: continue
            p['koto' if bar < 24 or late else 'harp'].add(b + k / 2, 1.8, notes[i], (90 if k == 0 else 66) - (12 if 8 <= bar < 24 or late else 0))
        if bar >= 8: p['harp'].add(b, 3, [root(c, 'A2'), root(c, 'A2') + 12], 74)
        if bar >= 4:
            r = root(c, 'A1' if c in ('A', 'Bb') else 'C2'); p['bass'].add(b, 1.6, r, 88); p['bass'].add(b + 2.5, 1, r + 7, 68)
        if bar >= 4: p['strings'].add(b, 3.97, voice(c, 'E3'), 80)
        if bar >= 16: p['violins'].add(b, 3.97, voice(c, 'F4')[1:], 76)
        if bar >= 24: p['choir'].add(b, 3.97, voice(c, 'A3'), 76)
        if bar >= 8:
            for at, loud, n in ((0, 72, 43), (1.5, 38, 50), (2.5, 52, 45), (3.5, 34, 50)): p['taiko'].add(b + at, .5, n, loud)
        if bar >= 16:
            for k in range(8): p['marimba'].add(b + k / 2, .4, v[(0, 2, 1, 2, 0, 2, 1, 2)[k]] + 12, 62 if k in (0, 3, 6) else 42)
    for i, bar in enumerate(THEME):
        p['flute'].line(32 + i * 4, bar, 88)
        for start in ((32, 128) if i >= 8 else (32,)):
            at = start + (i - 8 if start == 128 else i) * 4
            p['flute'].curve(at, at + 2, 70, 98); p['flute'].curve(at + 2, at + 4, 98, 66)
        if i >= 8: p['flute'].line(128 + (i - 8) * 4, bar, 92); p['cello'].line(128 + (i - 8) * 4, bar, 82, up=-24)
    p['cello'].line(96, 'D4:2 F4:1 D4:1 | C4:3 A3:1 | Bb3:1.5 C4:.5 D4:2 | A3:4 | D4:1 F4:1 Bb4:2 | A4:2 F4:1 C4:1 | D4:1.5 Eb4:.5 D4:1 Bb3:1 | A3:4', 92)
    for i in range(8): p['cello'].curve(96 + i * 4, 98 + i * 4, 74, 104); p['cello'].curve(98 + i * 4, 100 + i * 4, 104, 72)
    p['cello'].curve(128, 160, 78, 74)
    p['strings'].curve(16, 32, 34, 62); p['strings'].curve(32, 96, 62, 74); p['strings'].curve(96, 144, 70, 84); p['strings'].curve(144, 159, 84, 36)
    p['violins'].curve(64, 80, 40, 70); p['violins'].curve(80, 144, 64, 80); p['violins'].curve(144, 159, 80, 34)
    p['choir'].curve(96, 128, 44, 74); p['choir'].curve(128, 159, 74, 34)
    build('menu', 84, 160, p, 2.6, -18)


def select():
    """Choosing your fighter: a stomping groove that says something big is about to start. 32 bars."""
    p = {
        'taiko': Part(0, 116, -21, 0, .24, 35, 9000), 'bigdrum': Part(8, 116, -27, 0, .28, 30, 5000),
        'kit': Part(128, 16, -22, 0, .12, 35, 15000, .004, drums=True), 'cymbal': Part(128, 48, -31, .1, .25, 200, 15000, drums=True),
        'bass': Part(0, 34, -21.5, 0, .02, 38, 5000, .004), 'shamisen': Part(0, 106, -22, -.24, .18, 140, 12000, .006), 'koto': Part(0, 107, -24.5, .3, .3, 140, 12000, .008),
        'celli': Part(40, 48, -26, .22, .22, 60, 9000, .007), 'plucked': Part(0, 45, -27, -.3, .3, 140, 11000, .008),
        'strings': Part(17, 49, -30, 0, .36, 120, 9000, .015, swell=True), 'horns': Part(17, 60, -24, .15, .36, 80, 8000, .01, swell=True), 'brass': Part(0, 61, -26.5, -.12, .28, 90, 9000, .007),
        'flute': Part(17, 77, -20.5, .06, .4, 250, 11000, .014, swell=True), 'choir': Part(17, 52, -31, 0, .45, 150, 8000, .02, swell=True),
    }
    chords = 'Dm Dm Bb C Dm Dm Gm A'.split() + THEME_CHORDS[:8] + 'Bb C Dm Dm Gm Gm A A'.split() + THEME_CHORDS[8:]
    riff = [
        'D4!:.75 D4:.25 F4:.5 G4!:.5 -:.5 A4:.5 G4:.5 F4:.5', 'D4!:.75 D4:.25 A4:.5 C5!:.5 -:.5 A4:.25 G4:.25 F4:.5 C4:.5',
        'Bb3!:.75 D4:.25 F4:.5 G4!:.5 -:.5 A4:.5 G4:.5 F4:.5', 'C4!:.75 E4:.25 G4:.5 A4!:.5 -:.5 C5:.5 A4:.5 G4:.5',
    ]
    turn = {'Gm': 'G3!:.75 Bb3:.25 D4:.5 G4!:.5 -:.5 Bb4:.5 A4:.5 G4:.5', 'A': 'A3!:.75 C#4:.25 E4:.5 G4!:.5 A4!:.5 C#5:.5 E5!:1'}
    for bar, c in enumerate(chords):
        b, sec, end = bar * 4, ('start', 'hook', 'wait', 'big')[bar // 8], bar % 8 == 7
        full = sec in ('hook', 'big')
        # A stomp, not a run: heavy on 1, an answer before 3
        for at, loud, n in ((0, 122, 43), (.75, 74, 50), (1.5, 100, 45), (2.5, 114, 43), (3, 66, 52), (3.5, 88, 47)):
            if sec != 'wait' or at in (0, 2.5): p['taiko'].add(b + at, .5, n, loud - (18 if sec == 'wait' else 0))
        if bar % 2 == 0 or full: p['bigdrum'].add(b, 1, 40, 108)
        if sec != 'wait':
            for at in (0, 1.5, 2.5): p['kit'].add(b + at, .2, 36, 108)
            for at in (1, 3): p['kit'].add(b + at, .2, 38 if full else 37, 104)
        for k in range(8): p['kit'].add(b + k / 2, .1, 46 if full and k == 7 else 42, (78 if k % 2 == 0 else 54) - (16 if sec == 'wait' else 0))
        if end:
            for k in range(8): p['kit'].add(b + 2 + k / 4, .2, (50, 50, 48, 48, 47, 47, 43, 41)[k], 80 + 5 * k)
        if bar in (8, 24): p['kit'].add(b, 2, 49, 104); p['cymbal'].add(b, 3, 57, 92)
        r = root(c, 'A1' if c in ('A', 'Bb', 'Am') else 'C2')
        if sec == 'wait':
            for k in range(8): p['bass'].add(b + k / 2, .4, r, 74 + (bar - 16) * 3)
        else:
            for at, l, o in ((0, .7, 0), (.75, .2, 0), (1.5, .45, 12), (2.5, .45, 0), (3, .4, 7), (3.5, .45, 12)): p['bass'].add(b + at, l, r + o, 104 if at in (0, 2.5) else 86)
        # The shamisen has the riff, and steps back a little when the melody comes in
        if sec != 'wait': p['shamisen'].line(b, turn.get(c) if c in turn else riff[{'Bb': 2, 'C': 3, 'F': 3}.get(c, bar % 2)], 100 if sec == 'start' else 82, hold=.9) if c != 'F' else [p['shamisen'].add(b + k / 2, .4, (voice(c, 'A3') + [0])[(0, 1, 2, 1)[k % 4]], 80) for k in range(8)]
        v = voice(c, 'A4')
        if sec == 'wait':
            for k, i in enumerate((0, 1, 2, 3, 2, 1, 2, 1)): p['koto'].add(b + k / 2, 1.4, (v + [v[0] + 12])[i], (96 if k == 0 else 78))
        else:
            for k, i in ((1, 1), (3, 2), (6, 2), (7, 1)): p['plucked'].add(b + k / 2, .4, v[i], 88)
        low = voice(c, 'A2' if c != 'C' else 'G2')
        if sec != 'start' or bar >= 4:
            for k in range(8): p['celli'].add(b + k / 2, .3, low[0] if k % 2 == 0 else low[(k // 2) % 3], (96 if k % 4 == 0 else 76) + (bar - 20) * 3 * (sec == 'wait'))
        if bar >= 8: p['strings'].add(b, 3.95, voice(c, 'F3'), 88)
        if sec in ('wait', 'big'): p['choir'].add(b, 3.95, voice(c, 'A3'), 86)
        if sec == 'big' or sec == 'start' and bar % 4 == 3:
            for at, l in ((0, .3), (1.5, .3), (2.5, .5)): p['brass'].add(b + at, l, voice(c, 'A3'), 104 if at == 0 else 90)
    for i, bar in enumerate(THEME):
        at = (32 if i < 8 else 96 - 32) + i * 4
        p['flute'].line(at, bar, 98); p['flute'].curve(at, at + 2, 80, 106); p['flute'].curve(at + 2, at + 4, 106, 78)
        if i >= 8: p['horns'].line(at, bar, 102, up=-12)
    p['horns'].curve(96, 128, 98, 104)
    p['strings'].curve(32, 64, 60, 76); p['strings'].curve(64, 95, 50, 112); p['strings'].curve(96, 128, 86, 92)
    p['choir'].curve(64, 95, 50, 112); p['choir'].curve(96, 128, 86, 90)
    for k in range(16): p['kit'].add(92 + k / 4, .2, 38, 44 + 4 * k)
    build('select', 112, 128, p, 1.9, -16)


if __name__ == '__main__':
    for name in [a for a in sys.argv[1:] if a[0] != '-'] or ('menu', 'select', 'fight'): {'menu': menu, 'select': select, 'fight': fight}[name]()
