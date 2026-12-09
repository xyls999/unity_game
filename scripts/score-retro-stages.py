"""Generate 5 high-energy 140+ BPM chiptune stage tracks matching the title screen style.
Pure NumPy synthesis, FFmpeg encoding, zero external audio samples.
"""
from pathlib import Path
import json, subprocess, tempfile, wave
import numpy as np

OUT = Path(__file__).resolve().parents[1] / 'assets/audio'
FS = 32000
keys = ('crypt', 'mire', 'briar', 'forge', 'crown')

def midi_f(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))

def square_wave(f, t, duty=0.5):
    cycle = (f * t) % 1.0
    return np.where(cycle < duty, 1.0, -1.0)

def triangle_wave(f, t):
    cycle = (f * t) % 1.0
    return 2.0 * np.abs(2.0 * cycle - 1.0) - 1.0

def render_chiptune_stage(i):
    rng = np.random.default_rng(3000 + i)
    bpms = [144, 140, 148, 146, 154]
    bpm = bpms[i]
    beat = 60.0 / bpm
    bars = 16
    total_len = beat * 4 * bars
    audio = np.zeros((int(FS * total_len), 2))

    def add(at, dur, f, amp, kind='pulse', pan=0.0, duty=0.5):
        if dur <= 0 or amp <= 0: return
        t = np.arange(int(FS * dur)) / FS
        if kind == 'pulse':
            env = np.minimum(1.0, t / 0.006) * np.exp(-t * 9.0)
            out = square_wave(f, t, duty) * env
        elif kind == 'bass':
            env = np.minimum(1.0, t / 0.008) * np.exp(-t * 5.5)
            out = triangle_wave(f, t) * env
        elif kind == 'kick':
            pitch = f * np.exp(-t * 38.0)
            env = np.exp(-t * 15.0)
            out = np.sin(2 * np.pi * pitch * t) * env
        elif kind == 'snare':
            noise = rng.choice([-1.0, 1.0], size=len(t))
            env = np.exp(-t * 24.0)
            out = noise * env
        elif kind == 'hat':
            noise = rng.choice([-1.0, 1.0], size=len(t))
            env = np.exp(-t * 60.0)
            out = noise * env
        elif kind == 'bell':
            env = np.exp(-t * 4.0)
            out = (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2.0 * t)) * env
        else:
            out = np.sin(2 * np.pi * f * t)

        out[-min(len(t), 200):] *= np.linspace(1, 0, min(len(t), 200))
        idx = (np.arange(len(t)) + int(at * FS)) % len(audio)
        pan_l = max(0.0, min(1.0, 0.5 - pan * 0.4))
        pan_r = max(0.0, min(1.0, 0.5 + pan * 0.4))
        np.add.at(audio[:, 0], idx, out * amp * pan_l)
        np.add.at(audio[:, 1], idx, out * amp * pan_r)

    # Biome progressions:
    # 0: Crypt: Dm -> Bb -> Gm -> A
    # 1: Mire: Cm -> Ab -> Fm -> G
    # 2: Briar: Em -> C -> Am -> Bm
    # 3: Forge: Am -> F -> Dm -> E
    # 4: Crown: Dm -> F -> Gm -> A# -> A (Epic fast boss rush)
    scales = [
        [(50, [50, 53, 57, 62]), (46, [46, 50, 53, 58]), (43, [43, 47, 50, 55]), (45, [45, 49, 52, 57])],
        [(48, [48, 51, 55, 60]), (44, [44, 48, 51, 56]), (41, [41, 45, 48, 53]), (43, [43, 47, 50, 55])],
        [(52, [52, 55, 59, 64]), (48, [48, 52, 55, 60]), (45, [45, 48, 52, 57]), (47, [47, 50, 54, 59])],
        [(45, [45, 48, 52, 57]), (41, [41, 45, 48, 53]), (38, [38, 41, 45, 50]), (40, [40, 44, 47, 52])],
        [(50, [50, 53, 57, 62]), (53, [53, 57, 60, 65]), (55, [55, 58, 62, 67]), (45, [45, 49, 52, 57])],
    ]
    chords = scales[i]

    for bar in range(bars):
        t_bar = bar * 4 * beat
        root, chord = chords[bar % len(chords)]

        # 1. Energetic Drums
        for b in range(4):
            t_beat = t_bar + b * beat
            if b in (0, 2):
                add(t_beat, 0.25, 145 + i * 5, 0.36, 'kick', 0.0)
            else:
                add(t_beat, 0.18, 0, 0.26, 'snare', 0.1)

        # Driving 16th hats
        for h in range(16):
            t_hat = t_bar + h * (beat * 0.25)
            add(t_hat, 0.05, 0, 0.07 if h % 2 == 1 else 0.04, 'hat', -0.2)

        # 2. Driving Bass
        for step in range(8):
            t_step = t_bar + step * (beat * 0.5)
            p = root - 12 if step not in (3, 7) else root - 5
            add(t_step, beat * 0.45, midi_f(p), 0.30, 'bass', 0.0)

        # 3. High-Speed 16th Arpeggiator (Chiptune excitement)
        for sub in range(16):
            t_sub = t_bar + sub * (beat * 0.25)
            n = chord[sub % len(chord)] + (12 if (sub // 4) % 2 == 1 else 0)
            add(t_sub, 0.12, midi_f(n), 0.14, 'pulse', -0.3 if sub % 2 == 0 else 0.3, duty=0.25)

        # 4. Melodic Lead (Bars 4..16)
        if bar >= 4:
            m_notes = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[1] + 12]
            for m_step, mn in enumerate(m_notes):
                add(t_bar + m_step * beat, beat * 0.85, midi_f(mn + 12), 0.22, 'pulse', 0.1, duty=0.5)

    master = np.tanh(audio * 1.35) * 32767.0
    return master.astype('<i2')

if __name__ == '__main__':
    for i, kind in enumerate(keys):
        key = 'bgm_act_' + kind
        with tempfile.TemporaryDirectory() as temp:
            wav = Path(temp) / 'track.wav'
            with wave.open(str(wav), 'wb') as f:
                f.setparams((2, 2, FS, 0, 'NONE', ''))
                f.writeframes(render_chiptune_stage(i).tobytes())
            ogg_path = OUT / (key + '.ogg')
            subprocess.run([
                'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
                '-i', str(wav), '-c:a', 'libvorbis', '-q:a', '4', str(ogg_path)
            ], check=True)
        print('Synthesized high-energy chiptune:', key)
    print('All 5 stage soundtracks upgraded to matching high-energy chiptune style.')
