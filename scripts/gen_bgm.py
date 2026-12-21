"""
Synthesize a warm, cozy, seamlessly looping winter-night music-box & soft felt-piano BGM,
and encode it into a lightweight MP3 (public/assets/bgm_winter.mp3) via imageio-ffmpeg.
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
BPM = 76.0
BEAT = 60.0 / BPM
BAR = BEAT * 4.0
NUM_BARS = 16
TOTAL_DUR = NUM_BARS * BAR
N = int(round(TOTAL_DUR * SR))

# MIDI note -> frequency
def m2f(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def add_felt_piano(buf_l, buf_r, start_s, midi, dur_s, vel=0.28, pan=0.0):
    i0 = int(start_s * SR)
    n_len = int((dur_s + 1.4) * SR)
    if i0 >= len(buf_l):
        return
    n_len = min(n_len, len(buf_l) - i0)
    if n_len <= 0:
        return
    t = np.arange(n_len, dtype=np.float64) / SR
    f = m2f(midi)
    # Warm felt piano: strong fundamental, gentle 2nd & 3rd, very soft higher partials
    sig = (
        1.00 * np.sin(2 * math.pi * f * t)
        + 0.32 * np.sin(2 * math.pi * f * 2.001 * t) * np.exp(-t * 1.9)
        + 0.11 * np.sin(2 * math.pi * f * 3.003 * t) * np.exp(-t * 3.6)
        + 0.04 * np.sin(2 * math.pi * f * 4.006 * t) * np.exp(-t * 5.8)
    )
    attack = 1.0 - np.exp(-t / 0.014)
    decay = np.exp(-t / (dur_s * 0.95 + 0.55))
    env = attack * decay * vel
    out = sig * env
    l_gain = math.cos((pan + 1.0) * math.pi / 4.0)
    r_gain = math.sin((pan + 1.0) * math.pi / 4.0)
    buf_l[i0 : i0 + n_len] += out * l_gain
    buf_r[i0 : i0 + n_len] += out * r_gain


def add_music_box(buf_l, buf_r, start_s, midi, vel=0.14, pan=0.0):
    i0 = int(start_s * SR)
    n_len = int(2.6 * SR)
    if i0 >= len(buf_l):
        return
    n_len = min(n_len, len(buf_l) - i0)
    if n_len <= 0:
        return
    t = np.arange(n_len, dtype=np.float64) / SR
    f = m2f(midi)
    # Crystalline celesta / music-box tone
    sig = (
        1.00 * np.sin(2 * math.pi * f * t)
        + 0.24 * np.sin(2 * math.pi * f * 2.756 * t) * np.exp(-t * 4.2)
        + 0.08 * np.sin(2 * math.pi * f * 5.404 * t) * np.exp(-t * 8.5)
    )
    env = (1.0 - np.exp(-t / 0.0035)) * np.exp(-t / 1.15) * vel
    out = sig * env
    l_gain = math.cos((pan + 1.0) * math.pi / 4.0)
    r_gain = math.sin((pan + 1.0) * math.pi / 4.0)
    buf_l[i0 : i0 + n_len] += out * l_gain
    buf_r[i0 : i0 + n_len] += out * r_gain


def add_warm_pad(buf_l, buf_r, start_s, notes, dur_s, vel=0.045):
    i0 = int(start_s * SR)
    n_len = int((dur_s + 0.9) * SR)
    if i0 >= len(buf_l):
        return
    n_len = min(n_len, len(buf_l) - i0)
    if n_len <= 0:
        return
    t = np.arange(n_len, dtype=np.float64) / SR
    fade_in = np.clip(t / 0.85, 0.0, 1.0)
    fade_out = np.clip((dur_s + 0.7 - t) / 0.95, 0.0, 1.0)
    env = np.sin(fade_in * math.pi / 2) * np.sin(fade_out * math.pi / 2) * vel
    sig_l = np.zeros(n_len, dtype=np.float64)
    sig_r = np.zeros(n_len, dtype=np.float64)
    for idx, m in enumerate(notes):
        f = m2f(m)
        det = 0.0018 * (idx - 1)
        sig_l += np.sin(2 * math.pi * f * (1.0 - det) * t) + 0.16 * np.sin(2 * math.pi * f * 2.0 * t)
        sig_r += np.sin(2 * math.pi * f * (1.0 + det) * t) + 0.16 * np.sin(2 * math.pi * f * 2.0 * t)
    buf_l[i0 : i0 + n_len] += sig_l * env
    buf_r[i0 : i0 + n_len] += sig_r * env


def simple_reverb(x_l, x_r):
    # Lush stereo feedback delay network approximation (lightweight & musical)
    out_l = x_l.copy()
    out_r = x_r.copy()
    taps = [
        (int(0.037 * SR), 0.24, 0.16),
        (int(0.071 * SR), 0.18, 0.22),
        (int(0.113 * SR), 0.15, 0.13),
        (int(0.179 * SR), 0.11, 0.14),
        (int(0.251 * SR), 0.08, 0.09),
        (int(0.347 * SR), 0.06, 0.05),
    ]
    for d, gl, gr in taps:
        out_l[d:] += x_l[:-d] * gl + x_r[:-d] * (gr * 0.45)
        out_r[d:] += x_r[:-d] * gr + x_l[:-d] * (gl * 0.45)
    # Gentle low-pass smoothing on reverb tail
    return out_l, out_r


def build_bgm():
    # Extra 2.5s tail that we fold back to the start for a 100% seamless loop
    tail_n = int(2.6 * SR)
    buf_l = np.zeros(N + tail_n, dtype=np.float64)
    buf_r = np.zeros(N + tail_n, dtype=np.float64)

    # Cozy Winter Solstice progression in F Major / D Minor pentatonic warmth
    # 8-bar phrase repeated twice with richer sparkling music-box counter-melody on bars 8-15
    chords = [
        # (bass, arpeggio_notes, pad_notes)
        (53, [60, 64, 69, 64, 60, 69, 64, 60], [53, 60, 64, 69]),  # Fmaj7
        (50, [57, 60, 65, 60, 57, 65, 60, 57], [50, 57, 60, 65]),  # Dm7
        (46, [53, 57, 62, 57, 53, 62, 57, 53], [46, 53, 57, 62]),  # Bbmaj7
        (48, [55, 60, 64, 60, 55, 62, 60, 55], [48, 55, 60, 64]),  # C6 / C9
        (52, [55, 60, 64, 67, 64, 60, 55, 60], [52, 59, 62, 67]),  # Em7/Am feel -> C/E
        (50, [57, 62, 65, 69, 65, 62, 57, 62], [50, 57, 60, 65]),  # Dm9
        (46, [53, 57, 60, 65, 60, 57, 53, 57], [46, 53, 57, 60]),  # Bbmaj9
        (48, [55, 58, 62, 65, 62, 58, 55, 60], [48, 55, 60, 62]),  # C9sus4 -> resolve to F
    ]

    # Tender lyrical melody (in beats relative to 8-bar phrase: (beat_offset, midi, dur_beats, vel))
    melody_a = [
        (0.0, 72, 1.5, 0.25), (1.5, 74, 0.5, 0.20), (2.0, 77, 1.5, 0.26), (3.5, 76, 0.5, 0.20),
        (4.0, 72, 2.5, 0.24), (7.0, 69, 1.0, 0.21),
        (8.0, 70, 1.5, 0.24), (9.5, 72, 0.5, 0.20), (10.0, 74, 1.5, 0.25), (11.5, 72, 0.5, 0.20),
        (12.0, 67, 3.0, 0.23), (15.0, 69, 1.0, 0.19),
        (16.0, 72, 1.0, 0.24), (17.0, 76, 1.0, 0.25), (18.0, 79, 1.5, 0.27), (19.5, 77, 0.5, 0.21),
        (20.0, 74, 2.0, 0.24), (22.0, 72, 1.0, 0.21), (23.0, 69, 1.0, 0.20),
        (24.0, 70, 1.5, 0.24), (25.5, 69, 0.5, 0.20), (26.0, 67, 1.5, 0.22), (27.5, 69, 0.5, 0.20),
        (28.0, 72, 3.2, 0.24),
    ]

    # Delicate shimmering high music-box accents
    sparkles = [
        (0.0, 84), (2.0, 81), (4.5, 86), (6.5, 84),
        (8.0, 82), (10.0, 81), (12.5, 79), (14.5, 84),
        (16.0, 88), (18.0, 86), (20.5, 84), (22.5, 81),
        (24.0, 82), (26.0, 84), (28.5, 81), (30.5, 79),
    ]

    for rep in range(2):
        base_bar = rep * 8
        for bi, (bass, arp, pad) in enumerate(chords):
            bar_t = (base_bar + bi) * BAR
            add_warm_pad(buf_l, buf_r, bar_t, pad, BAR, vel=0.038 if rep == 0 else 0.048)
            add_felt_piano(buf_l, buf_r, bar_t, bass, BAR * 0.95, vel=0.22, pan=-0.28)
            for si, note in enumerate(arp):
                st = bar_t + si * (BEAT * 0.5)
                pan = -0.35 + (si / 7.0) * 0.70
                add_felt_piano(buf_l, buf_r, st, note, BEAT * 1.4, vel=0.105 + (0.015 if si % 2 == 0 else 0.0), pan=pan)

        phrase_t = base_bar * BAR
        for b_off, midi, d_beats, vel in melody_a:
            t0 = phrase_t + b_off * BEAT
            add_felt_piano(buf_l, buf_r, t0, midi, d_beats * BEAT * 1.15, vel=vel, pan=0.14)
            if rep == 1:
                # Octave music-box shimmer in second phrase
                add_music_box(buf_l, buf_r, t0 + 0.012, midi + 12, vel=vel * 0.42, pan=-0.22)

        for b_off, midi in sparkles:
            t0 = phrase_t + b_off * BEAT
            add_music_box(buf_l, buf_r, t0, midi, vel=0.075 if rep == 0 else 0.105, pan=0.32 if (int(b_off) % 2 == 0) else -0.32)

    buf_l, buf_r = simple_reverb(buf_l, buf_r)

    # Fold reverb tail seamlessly into beginning for click-free infinite looping
    loop_l = buf_l[:N].copy()
    loop_r = buf_r[:N].copy()
    loop_l[:tail_n] += buf_l[N : N + tail_n]
    loop_r[:tail_n] += buf_r[N : N + tail_n]

    # Soft normalize with gentle warm limiter
    peak = max(np.max(np.abs(loop_l)), np.max(np.abs(loop_r)), 1e-6)
    gain = 0.84 / peak
    loop_l = np.tanh(loop_l * gain * 1.05) * 0.90
    loop_r = np.tanh(loop_r * gain * 1.05) * 0.90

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
        cmd = [
            ffmpeg, "-y", "-i", str(wav_path),
            "-codec:a", "libmp3lame", "-b:a", "96k",
            "-ar", "44100",
            str(OUT_MP3),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(f"[OK] Generated seamless winter BGM: {OUT_MP3} ({OUT_MP3.stat().st_size / 1024:.1f} KB, {TOTAL_DUR:.1f}s)")
    finally:
        if wav_path.exists():
            wav_path.unlink()


if __name__ == "__main__":
    build_bgm()
