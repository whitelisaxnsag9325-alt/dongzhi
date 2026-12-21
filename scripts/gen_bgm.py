"""
Synthesize a sparkling, rhythmically lively yet cozy winter-night music-box,
plucked pizzicato & sleigh-bell BGM (104 BPM, seamlessly looping) that pairs
vividly with the 14.5s Mental Canvas 4-act kinetic camera tour.
"""
import math
import subprocess
import tempfile
import wave
from pathlib import Path
import numpy as np
import imageio_ffmpeg

OUT_MP3 = Path(__file__).resolve().parent.parent / "public" / "assets" / "bgm_winter.mp3"
OUT_MP3.parent.mkdir(parents=True, exist_ok=True)

SR = 44100
BPM = 104.0
BEAT = 60.0 / BPM
BAR = BEAT * 4.0
NUM_BARS = 16
TOTAL_DUR = NUM_BARS * BAR
N = int(round(TOTAL_DUR * SR))


def m2f(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def add_bell_piano(buf_l, buf_r, start_s, midi, dur_s, vel=0.26, pan=0.0):
    i0 = int(start_s * SR)
    n_len = int((dur_s + 1.1) * SR)
    if i0 >= len(buf_l):
        return
    n_len = min(n_len, len(buf_l) - i0)
    if n_len <= 0:
        return
    t = np.arange(n_len, dtype=np.float64) / SR
    f = m2f(midi)
    sig = (
        1.00 * np.sin(2 * math.pi * f * t)
        + 0.36 * np.sin(2 * math.pi * f * 2.001 * t) * np.exp(-t * 2.6)
        + 0.14 * np.sin(2 * math.pi * f * 3.004 * t) * np.exp(-t * 4.8)
        + 0.06 * np.sin(2 * math.pi * f * 5.010 * t) * np.exp(-t * 8.2)
    )
    env = (1.0 - np.exp(-t / 0.008)) * np.exp(-t / (dur_s * 0.85 + 0.38)) * vel
    out = sig * env
    l_g = math.cos((pan + 1.0) * math.pi / 4.0)
    r_g = math.sin((pan + 1.0) * math.pi / 4.0)
    buf_l[i0 : i0 + n_len] += out * l_g
    buf_r[i0 : i0 + n_len] += out * r_g


def add_celesta(buf_l, buf_r, start_s, midi, vel=0.17, pan=0.0):
    i0 = int(start_s * SR)
    n_len = int(2.0 * SR)
    if i0 >= len(buf_l):
        return
    n_len = min(n_len, len(buf_l) - i0)
    if n_len <= 0:
        return
    t = np.arange(n_len, dtype=np.float64) / SR
    f = m2f(midi)
    sig = (
        1.00 * np.sin(2 * math.pi * f * t)
        + 0.28 * np.sin(2 * math.pi * f * 2.756 * t) * np.exp(-t * 5.0)
        + 0.10 * np.sin(2 * math.pi * f * 5.404 * t) * np.exp(-t * 10.5)
    )
    env = (1.0 - np.exp(-t / 0.0025)) * np.exp(-t / 0.78) * vel
    out = sig * env
    l_g = math.cos((pan + 1.0) * math.pi / 4.0)
    r_g = math.sin((pan + 1.0) * math.pi / 4.0)
    buf_l[i0 : i0 + n_len] += out * l_g
    buf_r[i0 : i0 + n_len] += out * r_g


def add_pizzicato_bass(buf_l, buf_r, start_s, midi, vel=0.22):
    i0 = int(start_s * SR)
    n_len = int(0.42 * SR)
    if i0 >= len(buf_l):
        return
    n_len = min(n_len, len(buf_l) - i0)
    if n_len <= 0:
        return
    t = np.arange(n_len, dtype=np.float64) / SR
    f = m2f(midi)
    sig = 1.0 * np.sin(2 * math.pi * f * t) + 0.45 * np.sin(2 * math.pi * f * 2.0 * t) * np.exp(-t * 9.0)
    env = (1.0 - np.exp(-t / 0.006)) * np.exp(-t / 0.14) * vel
    buf_l[i0 : i0 + n_len] += sig * env * 0.72
    buf_r[i0 : i0 + n_len] += sig * env * 0.72


def add_sleigh_shimmer(buf_l, buf_r, start_s, vel=0.055, pan=0.0):
    """Crisp light winter shaker / sleigh-bell rhythmic accent."""
    i0 = int(start_s * SR)
    n_len = int(0.14 * SR)
    if i0 >= len(buf_l):
        return
    n_len = min(n_len, len(buf_l) - i0)
    if n_len <= 0:
        return
    t = np.arange(n_len, dtype=np.float64) / SR
    # Sum of high inharmonic metallic bell partials
    sig = (
        np.sin(2 * math.pi * 5420 * t)
        + 0.8 * np.sin(2 * math.pi * 6890 * t)
        + 0.7 * np.sin(2 * math.pi * 8310 * t)
        + 0.5 * np.sin(2 * math.pi * 9740 * t)
    ) * 0.25
    env = (1.0 - np.exp(-t / 0.004)) * np.exp(-t / 0.036) * vel
    l_g = math.cos((pan + 1.0) * math.pi / 4.0)
    r_g = math.sin((pan + 1.0) * math.pi / 4.0)
    buf_l[i0 : i0 + n_len] += sig * env * l_g
    buf_r[i0 : i0 + n_len] += sig * env * r_g


def add_soft_kick(buf_l, buf_r, start_s, vel=0.16):
    """Gentle warm heartbeat pulse to give the kinetic camera cuts crisp groove."""
    i0 = int(start_s * SR)
    n_len = int(0.18 * SR)
    if i0 >= len(buf_l):
        return
    n_len = min(n_len, len(buf_l) - i0)
    if n_len <= 0:
        return
    t = np.arange(n_len, dtype=np.float64) / SR
    phase = 2 * math.pi * (52.0 * t + 70.0 * (1.0 - np.exp(-t * 28.0)) / 28.0)
    sig = np.sin(phase) * np.exp(-t / 0.055) * vel
    buf_l[i0 : i0 + n_len] += sig
    buf_r[i0 : i0 + n_len] += sig


def add_warm_pad(buf_l, buf_r, start_s, notes, dur_s, vel=0.036):
    i0 = int(start_s * SR)
    n_len = int((dur_s + 0.6) * SR)
    if i0 >= len(buf_l):
        return
    n_len = min(n_len, len(buf_l) - i0)
    if n_len <= 0:
        return
    t = np.arange(n_len, dtype=np.float64) / SR
    fi = np.clip(t / 0.55, 0.0, 1.0)
    fo = np.clip((dur_s + 0.5 - t) / 0.65, 0.0, 1.0)
    env = np.sin(fi * math.pi / 2) * np.sin(fo * math.pi / 2) * vel
    sl = np.zeros(n_len, dtype=np.float64)
    sr = np.zeros(n_len, dtype=np.float64)
    for idx, m in enumerate(notes):
        f = m2f(m)
        det = 0.0018 * (idx - 1)
        sl += np.sin(2 * math.pi * f * (1.0 - det) * t) + 0.14 * np.sin(2 * math.pi * f * 2.0 * t)
        sr += np.sin(2 * math.pi * f * (1.0 + det) * t) + 0.14 * np.sin(2 * math.pi * f * 2.0 * t)
    buf_l[i0 : i0 + n_len] += sl * env
    buf_r[i0 : i0 + n_len] += sr * env


def stereo_reverb(x_l, x_r):
    out_l = x_l.copy()
    out_r = x_r.copy()
    taps = [
        (int(0.031 * SR), 0.22, 0.15),
        (int(0.067 * SR), 0.16, 0.20),
        (int(0.119 * SR), 0.13, 0.11),
        (int(0.181 * SR), 0.09, 0.12),
        (int(0.263 * SR), 0.06, 0.07),
    ]
    for d, gl, gr in taps:
        out_l[d:] += x_l[:-d] * gl + x_r[:-d] * (gr * 0.45)
        out_r[d:] += x_r[:-d] * gr + x_l[:-d] * (gl * 0.45)
    return out_l, out_r


def build_bgm():
    tail_n = int(2.2 * SR)
    buf_l = np.zeros(N + tail_n, dtype=np.float64)
    buf_r = np.zeros(N + tail_n, dtype=np.float64)

    # Bright, heartwarming G-Major / E-Minor festive winter chord progression
    chords = [
        (55, [62, 67, 71, 74, 71, 67, 74, 71], [55, 62, 67, 71]),  # Gmaj7
        (52, [59, 64, 67, 71, 67, 64, 71, 67], [52, 59, 64, 67]),  # Em7
        (48, [55, 60, 64, 67, 64, 60, 67, 64], [48, 55, 60, 64]),  # Cmaj7
        (50, [57, 62, 66, 69, 66, 62, 69, 66], [50, 57, 62, 66]),  # D6/9
        (59, [62, 66, 71, 74, 71, 66, 74, 71], [59, 62, 66, 71]),  # Bm7
        (52, [59, 64, 67, 74, 67, 64, 71, 67], [52, 59, 64, 67]),  # Em9
        (48, [55, 60, 64, 69, 64, 60, 67, 64], [48, 55, 60, 64]),  # Cmaj9
        (50, [57, 60, 64, 67, 66, 62, 69, 66], [50, 57, 62, 66]),  # D9sus4 -> D7
    ]

    # Bouncy, memorable music-box & piano melody (in beats across 8 bars = 32 beats)
    melody = [
        (0.0, 74, 0.75, 0.25), (0.75, 76, 0.75, 0.22), (1.5, 79, 1.0, 0.27), (2.5, 78, 0.5, 0.21), (3.0, 74, 1.0, 0.24),
        (4.0, 71, 1.0, 0.23), (5.0, 74, 0.75, 0.24), (5.75, 76, 0.75, 0.22), (6.5, 74, 1.5, 0.24),
        (8.0, 72, 0.75, 0.24), (8.75, 74, 0.75, 0.22), (9.5, 76, 1.0, 0.26), (10.5, 79, 0.75, 0.27), (11.25, 76, 0.75, 0.22),
        (12.0, 74, 1.5, 0.25), (13.5, 71, 0.5, 0.19), (14.0, 69, 1.5, 0.22),
        (16.0, 74, 0.75, 0.25), (16.75, 78, 0.75, 0.24), (17.5, 81, 1.0, 0.28), (18.5, 79, 0.5, 0.23), (19.0, 78, 1.0, 0.25),
        (20.0, 76, 0.75, 0.24), (20.75, 79, 0.75, 0.25), (21.5, 76, 1.0, 0.24), (22.5, 74, 1.5, 0.23),
        (24.0, 72, 0.75, 0.24), (24.75, 76, 0.75, 0.24), (25.5, 79, 1.0, 0.27), (26.5, 76, 0.5, 0.21), (27.0, 74, 1.0, 0.24),
        (28.0, 74, 0.75, 0.24), (28.75, 76, 0.75, 0.23), (29.5, 78, 1.0, 0.26), (30.5, 79, 1.5, 0.27),
    ]

    for rep in range(2):
        base_bar = rep * 8
        for bi, (bass, arp, pad) in enumerate(chords):
            bt = (base_bar + bi) * BAR
            add_warm_pad(buf_l, buf_r, bt, pad, BAR, vel=0.032 if rep == 0 else 0.044)
            # Bouncy bass pulse on beats 0, 1.5, 2.5
            add_pizzicato_bass(buf_l, buf_r, bt + 0.0 * BEAT, bass, vel=0.22)
            add_pizzicato_bass(buf_l, buf_r, bt + 1.5 * BEAT, bass + 7, vel=0.14)
            add_pizzicato_bass(buf_l, buf_r, bt + 2.5 * BEAT, bass, vel=0.18)
            add_pizzicato_bass(buf_l, buf_r, bt + 3.5 * BEAT, bass + 12, vel=0.11)

            # Soft heartbeat kick & crisp winter sleigh-bell groove
            add_soft_kick(buf_l, buf_r, bt + 0.0 * BEAT, vel=0.14 if rep == 0 else 0.17)
            add_soft_kick(buf_l, buf_r, bt + 2.0 * BEAT, vel=0.11 if rep == 0 else 0.14)
            for sb in [0.5, 1.0, 1.5, 2.5, 3.0, 3.5]:
                accent = 1.25 if sb in (1.0, 3.0) else 0.65
                pan = 0.28 if sb in (1.0, 2.5) else -0.28
                add_sleigh_shimmer(buf_l, buf_r, bt + sb * BEAT, vel=0.045 * accent * (1.0 if rep == 0 else 1.25), pan=pan)

            # Sparkling eighth-note harp/piano arpeggio
            for si, note in enumerate(arp):
                st = bt + si * (BEAT * 0.5)
                pan = -0.4 + (si / 7.0) * 0.8
                add_bell_piano(buf_l, buf_r, st, note, BEAT * 0.9, vel=0.095, pan=pan)

        pt = base_bar * BAR
        for b_off, midi, d_b, vel in melody:
            t0 = pt + b_off * BEAT
            add_bell_piano(buf_l, buf_r, t0, midi, d_b * BEAT * 1.1, vel=vel, pan=0.12)
            add_celesta(buf_l, buf_r, t0 + 0.008, midi + 12, vel=vel * (0.48 if rep == 0 else 0.65), pan=-0.22)

    buf_l, buf_r = stereo_reverb(buf_l, buf_r)
    loop_l = buf_l[:N].copy()
    loop_r = buf_r[:N].copy()
    loop_l[:tail_n] += buf_l[N : N + tail_n]
    loop_r[:tail_n] += buf_r[N : N + tail_n]

    peak = max(np.max(np.abs(loop_l)), np.max(np.abs(loop_r)), 1e-6)
    gain = 0.86 / peak
    loop_l = np.tanh(loop_l * gain * 1.06) * 0.90
    loop_r = np.tanh(loop_r * gain * 1.06) * 0.90

    stereo = np.stack([loop_l, loop_r], axis=1)
    pcm16 = np.clip(stereo * 32767.0, -32768, 32767).astype(np.int16)

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        wav_path = Path(tf.name)
    try:
        with wave.open(str(wav_path), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(pcm16.tobytes())
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
        subprocess.run(
            [ffmpeg, "-y", "-i", str(wav_path), "-codec:a", "libmp3lame", "-b:a", "96k", "-ar", "44100", str(OUT_MP3)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        print(f"[OK] Generated lively winter BGM: {OUT_MP3} ({OUT_MP3.stat().st_size / 1024:.1f} KB, {TOTAL_DUR:.1f}s)")
    finally:
        if wav_path.exists():
            wav_path.unlink()


if __name__ == "__main__":
    build_bgm()
