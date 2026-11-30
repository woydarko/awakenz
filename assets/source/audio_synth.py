"""Awakenz audio, made entirely in code (numpy/scipy synthesis, no recorded samples).

Usage: python assets/source/audio_synth.py <scratch_dir>
Writes 48 kHz WAVs to <scratch_dir>, then encodes Ogg Vorbis into assets/audio/ with ffmpeg.
Deterministic: fixed RNG seeds, so a rerun gives the same files (up to encoder version).
"""
import os
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio')


def t_axis(sec):
    return np.arange(int(sec * SR)) / SR


def filt(x, kind, f):
    return sosfilt(butter(4, f, btype=kind, fs=SR, output='sos'), x)


def phase(freq):
    return 2 * np.pi * np.cumsum(freq) / SR


def saw(ph, harmonics=10):
    return sum(np.sin(k * ph) / k for k in range(1, harmonics + 1)) * 0.6


def fade(x, a=0.004, r=0.05):
    n = len(x)
    e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nr:
        e[n - nr:] *= np.linspace(1, 0, nr)
    return x * e


def peak_norm(x, dbfs=-3.0):
    return x / np.max(np.abs(x)) * 10 ** (dbfs / 20)


# ---------------------------------------------------------------- SFX
def sfx_laser(rng):
    """Spark drone shot (owner 2026-11-28: the shot was inaudible, and should read as a laser): a bright detuned saw
    pair diving 2.6 kHz -> 420 Hz, a sub kick for punch, a short hiss of zap at the start, a 55 Hz energy wobble."""
    t = t_axis(0.26)
    f = 420 + 2180 * np.exp(-t / 0.05)
    env = np.minimum(1, t / 0.002) * np.exp(-t / 0.09)
    tone = (saw(phase(f), 6) + saw(phase(f * 1.012), 6)) * 0.5 * (1 + 0.3 * np.sin(2 * np.pi * 55 * t))
    kick = np.sin(phase(60 + 100 * np.exp(-t / 0.02))) * np.exp(-t / 0.05)
    zap = filt(rng.standard_normal(len(t)), 'bandpass', (3000, 9000)) * np.exp(-t / 0.006)
    x = np.tanh(1.6 * (0.8 * tone * env + 0.6 * kick + 0.35 * zap))
    return fade(x, a=0.001, r=0.04)


def sfx_hit(rng):
    """Heavy metal impact: pitch-dropping thump, inharmonic plate modes, a short click."""
    t = t_axis(0.9)
    thump = np.sin(phase(55 + 90 * np.exp(-t / 0.03))) * np.exp(-t / 0.18)
    modes = zip((212, 487, 811, 1263, 1874, 2650), (0.45, 0.3, 0.22, 0.15, 0.1, 0.07), (1, .7, .55, .4, .3, .2))
    metal = sum(a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-t / tau) for f, tau, a in modes)
    click = filt(rng.standard_normal(len(t)), 'bandpass', (1000, 6000)) * np.exp(-t / 0.008)
    x = np.tanh(1.4 * (0.9 * thump + 0.35 * metal / 2.5 + 0.5 * click))
    return fade(x, a=0.001, r=0.1)


def sfx_charge(rng):
    """Pylon charging: two-octave rising buzz with speeding tremolo and a shimmer, 2.0 s."""
    t = t_axis(2.0)
    f = 180 * 2 ** (2 * t / 2.0)
    tone = saw(phase(f), 8) + 0.5 * saw(phase(f * 1.005), 8)
    trem = 0.75 + 0.25 * np.sin(phase(6 + 10 * t / 2.0))
    shimmer = filt(rng.standard_normal(len(t)), 'bandpass', (3000, 8000)) * 0.15 * (t / 2.0)
    x = (tone * trem * (0.45 + 0.55 * t / 2.0)) + shimmer
    x = filt(x, 'lowpass', 5000)
    return fade(x, a=0.01, r=0.06)


def sfx_shield_break(rng):
    """Energy shield shatter: crack, falling zap, glassy shards, low boom."""
    t = t_axis(1.4)
    crack = filt(rng.standard_normal(len(t)), 'highpass', 2000) * np.exp(-t / 0.03)
    zap = np.sin(phase(120 + 1680 * np.exp(-t / 0.12))) * np.exp(-t / 0.35)
    shards = np.zeros_like(t)
    for _ in range(40):
        on = rng.uniform(0, 0.25)
        f = rng.uniform(2000, 9000)
        tau = rng.uniform(0.05, 0.3)
        tt = np.clip(t - on, 0, None)
        shards += (t >= on) * np.sin(2 * np.pi * f * tt) * np.exp(-tt / tau) * rng.uniform(0.3, 1)
    boom = np.sin(phase(45 + 40 * np.exp(-t / 0.05))) * np.exp(-t / 0.3)
    x = 0.7 * crack + 0.5 * zap + 0.12 * shards / 4 + 0.9 * boom
    return fade(np.tanh(1.2 * x), a=0.001, r=0.15)


def sfx_steam(rng):
    """Steam vent blast: band-limited hiss, hard onset, fluttering sustain, 2.0 s (vent is on for 2 s)."""
    t = t_axis(2.0)
    hiss = filt(rng.standard_normal(len(t)), 'bandpass', (700, 7000))
    air = filt(rng.standard_normal(len(t)), 'highpass', 6000) * 0.3
    flutter = 0.8 + 0.2 * filt(rng.standard_normal(len(t)), 'lowpass', 12) * 8
    env = np.minimum(1, t / 0.03) * (0.75 + 0.25 * np.exp(-t / 0.15))
    x = (hiss + air) * flutter * env
    return fade(x, a=0.0, r=0.35)


def sfx_victory(rng):
    """Victory sting: D major arpeggio into a held chord, brassy saws plus bell partials, 3.2 s."""
    t = t_axis(3.2)
    x = np.zeros_like(t)
    notes = [(0.0, 62), (0.14, 66), (0.28, 69), (0.42, 74), (0.42, 50), (0.42, 57)]
    for on, midi in notes:
        f = 440 * 2 ** ((midi - 69) / 12)
        tt = np.clip(t - on, 0, None)
        gate = (t >= on)
        env = np.minimum(1, tt / 0.01) * np.exp(-tt / (1.6 if on > 0.4 else 0.5))
        brass = filt(saw(2 * np.pi * f * tt, 12) + saw(2 * np.pi * f * 1.004 * tt, 12), 'lowpass', 3500)
        bell = sum(np.sin(2 * np.pi * f * k * tt) * np.exp(-tt / (0.8 / k)) / k for k in (1, 2.76, 5.4))
        x += gate * env * (0.5 * brass + 0.4 * bell)
    return fade(x, a=0.002, r=0.4)


def sfx_rumble(rng):
    """Arm-sweep telegraph rumble: low filtered noise plus a wobbling 42 Hz tone, swelling over 1.6 s."""
    t = t_axis(1.6)
    brown = np.cumsum(rng.standard_normal(len(t)))
    brown = filt(brown - np.mean(brown), 'highpass', 25)
    brown = filt(brown, 'lowpass', 180)
    brown /= np.max(np.abs(brown))
    tone = np.sin(2 * np.pi * 42 * t) * (0.7 + 0.3 * np.sin(2 * np.pi * 7 * t))
    grit = filt(rng.standard_normal(len(t)), 'bandpass', (200, 900)) * 0.08
    x = (0.8 * brown + 0.7 * tone + grit) * (0.6 + 0.4 * t / 1.6)
    return fade(np.tanh(1.5 * x), a=0.015, r=0.3)


def crackle(rng, t, start, end, rate, band=(1800, 7000)):
    """Sparse electric crackle: random clicks between start and end seconds, band-passed."""
    x = np.zeros(len(t))
    n = int((end - start) * rate)
    for at in rng.uniform(start, end, n):
        i = int(at * SR)
        k = min(len(t) - i, int(0.004 * SR))
        x[i:i + k] += rng.standard_normal(k) * np.exp(-np.arange(k) / (0.0008 * SR)) * rng.uniform(0.3, 1)
    return filt(x, 'bandpass', band)


def sfx_explosion(rng):
    """Core death (owner 2026-11-30): a sub boom diving 95 -> 28 Hz, a dark noise blast, a rolling rumble tail and
    electric crackle as the core shorts out."""
    t = t_axis(2.8)
    boom = np.sin(phase(28 + 67 * np.exp(-t / 0.18))) * np.exp(-t / 0.7)
    blast = filt(rng.standard_normal(len(t)), 'lowpass', 2200) * np.exp(-t / 0.22)
    brown = np.cumsum(rng.standard_normal(len(t)))
    brown = filt(filt(brown - np.mean(brown), 'highpass', 25), 'lowpass', 260)
    brown /= np.max(np.abs(brown))
    tail = brown * np.exp(-t / 1.1)
    x = 1.1 * boom + 0.8 * blast + 0.7 * tail + 0.35 * crackle(rng, t, 0.15, 2.2, 22)
    return fade(np.tanh(1.8 * x), a=0.001, r=0.4)


def sfx_charge_up(rng):
    """Relay charging, 1.3 s: an exponential whine 110 -> 900 Hz (saw + sine an octave up) with a tremolo that
    speeds from 6 to 34 Hz, over a rising hiss; it swells to the end and cuts, so the shot lands on the cut."""
    t = t_axis(1.3)
    k = t / 1.3
    f = 110 * (900 / 110) ** k
    trem = 0.75 + 0.25 * np.sin(phase(6 + 28 * k))
    tone = (0.6 * saw(phase(f), 8) + 0.5 * np.sin(phase(2 * f))) * trem
    hiss = filt(rng.standard_normal(len(t)), 'highpass', 3000) * k ** 2 * 0.25
    x = (tone + hiss) * (0.15 + 0.85 * k ** 1.6)
    return fade(np.tanh(1.4 * x), a=0.02, r=0.02)


def sfx_beam_fire(rng):
    """Relay beam into the core, 1.7 s: a sub kick, a bright detuned saw pair diving 2.4 kHz -> 300 Hz, a thick
    beam hum (55/110 Hz saws through a closing low-pass) that rings out, a zap at the attack and a crackle tail."""
    t = t_axis(1.7)
    kick = np.sin(phase(35 + 85 * np.exp(-t / 0.03))) * np.exp(-t / 0.12)
    f = 300 + 2100 * np.exp(-t / 0.07)
    dive = (saw(phase(f), 6) + saw(phase(f * 1.015), 6)) * 0.5 * np.exp(-t / 0.18)
    hum = saw(phase(np.full(len(t), 55.0)), 12) + 0.7 * saw(phase(np.full(len(t), 110.4)), 10)
    hum = filt(hum, 'lowpass', 1400) * np.exp(-t / 0.55) * (1 + 0.25 * np.sin(2 * np.pi * 9 * t))
    zap = filt(rng.standard_normal(len(t)), 'bandpass', (2500, 9000)) * np.exp(-t / 0.01)
    x = 0.9 * kick + 0.7 * dive + 0.6 * hum + 0.4 * zap + 0.3 * crackle(rng, t, 0.08, 1.4, 30)
    return fade(np.tanh(1.7 * x), a=0.001, r=0.25)


# ---------------------------------------------------------------- music
BPM = 150
BEAT = 60 / BPM
BARS = 32
LOOP = BARS * 4 * BEAT  # 51.2 s


def music_boss(rng):
    """Boss loop (owner 2026-11-28: the old 120 BPM loop was not intense enough). D Phrygian, 150 BPM, 32 bars
    (51.2 s), four 8-bar sections: A tension (kick, gallop bass, pad), B adds snare and brass stabs, C is the full
    fight (double kicks, taiko, lead, anvil hits), D drops to taiko and brass, then a riser back into A.
    Rendered circularly so the end flows into the start."""
    tail = 4.0
    n = int(LOOP * SR)
    L = np.zeros(int((LOOP + tail) * SR))
    R = np.zeros_like(L)
    duck = np.ones_like(L)  # sidechain: bass and pad dip under every kick

    def add(sig, start, pan=0.0, gain=1.0, ducked=False):
        i = int(start * SR)
        j = min(i + len(sig), len(L))
        v = sig[:j - i] * gain * (duck[i:j] if ducked else 1)
        L[i:j] += v * (1 - pan) / 2 * 2 ** 0.5
        R[i:j] += v * (1 + pan) / 2 * 2 ** 0.5

    def hz(m):
        return 440 * 2 ** ((m - 69) / 12)

    def kick_at(t0, gain=1.0):
        add(kick, t0, gain=gain)
        i = int(t0 * SR)
        k = min(int(0.18 * SR), len(duck) - i)
        duck[i:i + k] = np.minimum(duck[i:i + k], 1 - 0.6 * np.exp(-np.arange(k) / SR / 0.06))

    # voices
    tk = t_axis(0.4)
    kick = np.tanh(2.2 * np.sin(phase(42 + 140 * np.exp(-tk / 0.03))) * np.exp(-tk / 0.2))
    ts = t_axis(0.3)
    snare = (filt(rng.standard_normal(len(ts)), 'bandpass', (1200, 7000)) * np.exp(-ts / 0.09)
             + 0.7 * np.sin(phase(200 + 60 * np.exp(-ts / 0.01))) * np.exp(-ts / 0.05))
    th = t_axis(0.05)
    hat = filt(rng.standard_normal(len(th)), 'highpass', 8000) * np.exp(-th / 0.012)
    tt = t_axis(0.9)
    taiko = (np.tanh(1.8 * np.sin(phase(52 + 40 * np.exp(-tt / 0.05))) * np.exp(-tt / 0.35))
             + 0.25 * filt(rng.standard_normal(len(tt)), 'lowpass', 900) * np.exp(-tt / 0.03))
    ta = t_axis(1.2)
    anvil = sum(a * np.sin(2 * np.pi * f * ta) * np.exp(-ta / tau)
                for f, tau, a in ((523, 0.5, 0.5), (1347, 0.3, 0.35), (2210, 0.18, 0.25), (3480, 0.1, 0.15)))
    anvil = anvil + filt(rng.standard_normal(len(ta)), 'highpass', 3000) * np.exp(-ta / 0.004)

    def brass(m, dur):
        tb = t_axis(dur)
        env = np.minimum(1, tb / 0.015) * np.exp(-tb / (dur * 0.7))
        v = sum(saw(2 * np.pi * hz(m) * d * tb, 10) for d in (0.993, 0.998, 1.0, 1.004, 1.009)) / 5
        bright = filt(v, 'lowpass', 2400) * np.exp(-tb / 0.12) + filt(v, 'lowpass', 700)
        return fade(np.tanh(1.4 * bright * env), 0.002, 0.05)

    # D Phrygian: Dm Eb Dm C, then Bb A in section D
    prog = [(38, [62, 65, 69]), (39, [63, 67, 70]), (38, [62, 65, 69]), (36, [60, 64, 67])]
    prog_d = [(34, [58, 62, 65]), (33, [61, 64, 69])]
    gallop = [0, 0, 0, 12, 0, 0, 1, 0, 0, 0, 0, 12, 0, 0, 3, 1]  # 16ths, semitones over the root
    lead = [74, 75, 74, 72, 70, 72, 69, 70]  # one note per half bar in section C

    for bar in range(BARS):
        b0 = bar * 4 * BEAT
        sec = bar // 8  # 0 A, 1 B, 2 C, 3 D
        root, triad = (prog_d[(bar // 2) % 2] if sec == 3 else prog[(bar // 2) % 4])
        last = bar % 8 == 7
        # kick: four on the floor; C adds 16th doubles; D keeps beats 1 and 3
        for b in ([0, 2] if sec == 3 else [0, 1, 2, 3]):
            kick_at(b0 + b * BEAT, 0.95)
            if sec == 2 and b in (1, 3):
                kick_at(b0 + (b + 0.75) * BEAT, 0.6)
        # snare backbeat in B and C, a 16th roll into each section change
        if sec in (1, 2):
            for b in (1, 3):
                add(snare, b0 + b * BEAT, gain=0.5)
        if last:
            for k in range(8):
                add(snare, b0 + (2 + k / 4) * BEAT, gain=0.18 + 0.05 * k, pan=-0.3 + 0.08 * k)
        # 16th hats with accents, quieter in D
        for k in range(16):
            add(hat, b0 + k * BEAT / 4, pan=0.35, gain=(0.1 if k % 4 == 2 else 0.045) * (0.5 if sec == 3 else 1))
        # taiko: C on every downbeat, D carries the groove
        if sec == 2:
            add(taiko, b0, pan=-0.2, gain=0.6)
        if sec == 3:
            for b in (0, 0.75, 1.5, 3):
                add(taiko, b0 + b * BEAT, pan=0.25 * (b - 1.5), gain=0.55)
        # anvil: a machine hit every second bar in B and C
        if sec in (1, 2) and bar % 2 == 1:
            add(anvil, b0 + 2.75 * BEAT, pan=0.4, gain=0.22)
        # gallop bass, distorted, ducked under the kick (D: every other bar)
        if sec != 3 or bar % 2 == 0:
            for k, off in enumerate(gallop):
                tb = t_axis(0.16)
                v = np.tanh(2.5 * filt(saw(2 * np.pi * hz(root + off) * tb, 12), 'lowpass', 650)) * np.exp(-tb / 0.1)
                add(fade(v, 0.002, 0.02), b0 + k * BEAT / 4, gain=0.42, ducked=True)
        # dark pad, one chord per 2 bars, ducked
        if bar % 2 == 0:
            tp = t_axis(8 * BEAT + 0.5)
            for m in triad:
                for det, pan in ((0.996, -0.7), (1.004, 0.7)):
                    v = filt(saw(2 * np.pi * hz(m - 12) * det * tp, 8), 'lowpass', 900)
                    add(fade(v, 0.4, 0.5), b0, pan=pan, gain=0.05, ducked=True)
        # brass stabs in B, C and D, syncopated (1, the and of 2, 4)
        if sec >= 1:
            for b, dur in ((0, 0.5), (1.5, 0.3), (3, 0.45)):
                for m, pan in ((root + 12, -0.35), (root + 19, 0.35), (root + 24, 0.0)):
                    add(brass(m, dur), b0 + b * BEAT, pan=pan, gain=0.16)
        # lead in C: square-ish, half-bar notes with vibrato and a short echo
        if sec == 2:
            for h in range(2):
                m = lead[(bar % 4) * 2 + h]
                tl = t_axis(2 * BEAT)
                vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * tl)
                v = sum(np.sin(k * 2 * np.pi * hz(m) * vib * tl) / k for k in (1, 3, 5, 7, 9))
                v = v * np.minimum(1, tl / 0.01) * np.exp(-tl / 0.5)
                v = filt(fade(v, 0.005, 0.08), 'lowpass', 3500)
                st = b0 + h * 2 * BEAT
                add(v, st, gain=0.1)
                add(v, st + 0.75 * BEAT, pan=-0.6, gain=0.04)
        # riser on the last bar of each section: noise sweeping up
        if last:
            tr = t_axis(4 * BEAT)
            chunks = np.array_split(rng.standard_normal(len(tr)), 16)
            sw = np.concatenate([filt(c, 'bandpass', (300 + 3000 * f, 900 + 7000 * f))
                                 for c, f in zip(chunks, np.linspace(0, 1, 16))])
            add(sw * (tr / tr[-1]) ** 2, b0, gain=0.12)

    out = np.stack([L, R], axis=1)
    out = np.tanh(1.3 * out) / np.tanh(1.3)  # gentle bus glue
    # wrap the tail into the head: loop point is sample-continuous
    head = out[:n].copy()
    head[:len(out) - n] += out[n:]
    return head


def encode(name, x, stereo=False):
    os.makedirs(OUT, exist_ok=True)
    wav = os.path.join(SCRATCH, name + '.wav')
    # shield_break: bright transients overshoot ~3 dB after Vorbis, so it gets more headroom (<= -1 dBTP)
    data = peak_norm(x, {'music_boss': -4.0, 'sfx_shield_break': -5.0}.get(name, -3.0))
    wavfile.write(wav, SR, (data * 32767).astype(np.int16))
    ogg = os.path.join(OUT, name + '.ogg')
    q = '4' if stereo else '3'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', q, '-ar', '44100',
                    ogg], check=True)
    return ogg


if __name__ == '__main__':
    SCRATCH = sys.argv[1]
    os.makedirs(SCRATCH, exist_ok=True)
    gens = [sfx_hit, sfx_charge, sfx_shield_break, sfx_steam, sfx_victory, sfx_rumble]
    only = sys.argv[2:]  # optional: names to (re)build, e.g. sfx_laser; several files were replaced by ElevenLabs takes
    if only:
        for name in only:
            x = globals()[name](np.random.default_rng(200))
            print(encode(name, x, stereo=x.ndim == 2))
        sys.exit(0)
    for i, g in enumerate(gens):
        print(encode(g.__name__, g(np.random.default_rng(100 + i))))
    m = music_boss(np.random.default_rng(7))
    assert m.shape == (int(LOOP * SR), 2)
    print(encode('music_boss', m, stereo=True))
