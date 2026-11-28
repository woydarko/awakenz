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


# ---------------------------------------------------------------- music
BPM = 120
BEAT = 60 / BPM
BARS = 24
LOOP = BARS * 4 * BEAT  # 48 s


def music_boss(rng):
    """D minor boss loop, 120 BPM, 24 bars (48 s), rendered circularly so the end flows into the start."""
    tail = 4.0
    n = int(LOOP * SR)
    L = np.zeros(int((LOOP + tail) * SR))
    R = np.zeros_like(L)

    def add(sig, start, pan=0.0, gain=1.0):
        i = int(start * SR)
        j = min(i + len(sig), len(L))
        L[i:j] += sig[:j - i] * gain * (1 - pan) / 2 * 2 ** 0.5
        R[i:j] += sig[:j - i] * gain * (1 + pan) / 2 * 2 ** 0.5

    def hz(m):
        return 440 * 2 ** ((m - 69) / 12)

    # drum voices
    tk = t_axis(0.35)
    kick = np.sin(phase(45 + 110 * np.exp(-tk / 0.04))) * np.exp(-tk / 0.22)
    ts = t_axis(0.25)
    snare = (filt(rng.standard_normal(len(ts)), 'bandpass', (1500, 6000)) * np.exp(-ts / 0.07)
             + 0.6 * np.sin(2 * np.pi * 185 * ts) * np.exp(-ts / 0.05))
    th = t_axis(0.06)
    hat = filt(rng.standard_normal(len(th)), 'highpass', 7000) * np.exp(-th / 0.015)
    tt = t_axis(0.4)
    tom = np.sin(phase(70 + 50 * np.exp(-tt / 0.06))) * np.exp(-tt / 0.18)

    chords = [(50, [62, 65, 69]), (46, [62, 65, 70]), (48, [64, 67, 72]), (45, [61, 64, 69])]  # Dm Bb C A
    bass_pat = [0, 0, 12, 0, 0, 7, 0, 10]
    for bar in range(BARS):
        b0 = bar * 4 * BEAT
        sec = bar // 8  # 0 = A, 1 = B, 2 = C
        root, triad = chords[(bar // 2) % 4]
        # drums
        for beat in (0, 1.5, 2, 2.75 if sec else 3.5):
            add(kick, b0 + beat * BEAT, gain=0.9)
        for beat in (1, 3):
            add(snare, b0 + beat * BEAT, gain=0.45)
        for k in range(8):
            add(hat, b0 + k * BEAT / 2, pan=0.3, gain=0.11 if k % 2 else 0.06)
        if sec == 2 and bar % 4 == 3:
            for k in range(8):
                add(tom, b0 + (2 + k / 4) * BEAT, pan=-0.4 + 0.1 * k, gain=0.5)
        # bass ostinato in 8ths
        for k, off in enumerate(bass_pat):
            tb = t_axis(0.24)
            v = filt(saw(2 * np.pi * hz(root - 12 + off) * tb, 16), 'lowpass', 420) * np.exp(-tb / 0.2)
            add(fade(v, 0.003, 0.03), b0 + k * BEAT / 2, gain=0.55)
        # pad, one chord per 2 bars
        if bar % 2 == 0:
            tp = t_axis(4 * BEAT * 2 + 0.6)
            for m in triad:
                for det, pan in ((0.997, -0.6), (1.003, 0.6)):
                    v = filt(saw(2 * np.pi * hz(m - 12) * det * tp, 8), 'lowpass', 1100)
                    add(fade(v, 0.3, 0.6), b0, pan=pan, gain=0.07)
        # lead arpeggio in 16ths (sections B and C), ping-pong echo
        if sec >= 1:
            arp = triad + [triad[0] + 12] if sec == 1 else [triad[0] + 12, triad[2], triad[1], triad[2]]
            for k in range(16):
                m = arp[k % 4] + 12
                tl = t_axis(0.11)
                v = sum(np.sin(h * 2 * np.pi * hz(m) * tl) / h for h in (1, 3, 5, 7)) * np.exp(-tl / 0.06)
                v = fade(v, 0.002, 0.02)
                st = b0 + k * BEAT / 4
                add(v, st, pan=0.0, gain=0.09)
                add(v, st + 3 * BEAT / 4, pan=-0.7, gain=0.04)
                add(v, st + 6 * BEAT / 4, pan=0.7, gain=0.02)
    # wrap the tail into the head: loop point is sample-continuous
    out = np.stack([L, R], axis=1)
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
            print(encode(name, globals()[name](np.random.default_rng(200))))
        sys.exit(0)
    for i, g in enumerate(gens):
        print(encode(g.__name__, g(np.random.default_rng(100 + i))))
    m = music_boss(np.random.default_rng(7))
    assert m.shape == (int(LOOP * SR), 2)
    print(encode('music_boss', m, stereo=True))
