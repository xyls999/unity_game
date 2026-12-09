"""Generate an energetic 8-bit / 16-bit chiptune electronic title screen theme.
Inspired by classic high-energy arcade and open-source pixel game soundtracks.
Uses pure NumPy synthesis and FFmpeg encoding.
"""
from pathlib import Path
import json, subprocess, tempfile, wave
import numpy as np

OUT = Path(__file__).resolve().parents[1] / 'assets/audio'
FS = 32000
BPM = 146
BEAT = 60.0 / BPM
BARS = 16
TOTAL_LEN = BEAT * 4 * BARS

audio = np.zeros((int(FS * TOTAL_LEN), 2))
rng = np.random.default_rng(2026)

def midi_f(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))

def square_wave(f, t, duty=0.5):
    cycle = (f * t) % 1.0
    return np.where(cycle < duty, 1.0, -1.0)

def triangle_wave(f, t):
    cycle = (f * t) % 1.0
    return 2.0 * np.abs(2.0 * cycle - 1.0) - 1.0

def add(at, dur, f, amp, kind='pulse', pan=0.0, duty=0.5):
    if dur <= 0 or amp <= 0: return
    t = np.arange(int(FS * dur)) / FS
    if kind == 'pulse':
        # Chiptune pulse wave with snappy envelope
        env = np.minimum(1.0, t / 0.008) * np.exp(-t * 8.5)
        out = square_wave(f, t, duty) * env
    elif kind == 'bass':
        # Chiptune triangle bass
        env = np.minimum(1.0, t / 0.01) * np.exp(-t * 6.0)
        out = triangle_wave(f, t) * env
    elif kind == 'noise_snare':
        # 8-bit noise snare
        noise = rng.choice([-1.0, 1.0], size=len(t))
        env = np.exp(-t * 22.0)
        out = noise * env
    elif kind == 'noise_hat':
        # 8-bit noise closed hi-hat
        noise = rng.choice([-1.0, 1.0], size=len(t))
        env = np.exp(-t * 55.0)
        out = noise * env
    elif kind == 'kick':
        # Chiptune pitch-dropping kick
        pitch = f * np.exp(-t * 35.0)
        env = np.exp(-t * 14.0)
        out = np.sin(2 * np.pi * pitch * t) * env
    else:
        out = np.sin(2 * np.pi * f * t)

    out[-min(len(t), 200):] *= np.linspace(1, 0, min(len(t), 200))
    idx = (np.arange(len(t)) + int(at * FS)) % len(audio)
    pan_l = max(0.0, min(1.0, 0.5 - pan * 0.4))
    pan_r = max(0.0, min(1.0, 0.5 + pan * 0.4))
    np.add.at(audio[:, 0], idx, out * amp * pan_l)
    np.add.at(audio[:, 1], idx, out * amp * pan_r)

# Chord progression (A minor -> F major -> C major -> G major, 4 bars repeated 4 times)
prog = [
    (57, [57, 60, 64, 69]), # Am
    (53, [53, 57, 60, 65]), # F
    (48, [48, 52, 55, 60]), # C
    (55, [55, 59, 62, 67]), # G
]

for bar in range(BARS):
    t_bar = bar * 4 * BEAT
    root, chord = prog[bar % len(prog)]

    # 1. 8-Bit Drum Kit (Kick on 1, 3; Snare on 2, 4; 16th Hats)
    for b in range(4):
        t_beat = t_bar + b * BEAT
        if b in (0, 2):
            add(t_beat, 0.25, 140, 0.35, 'kick', 0.0)
        else:
            add(t_beat, 0.18, 0, 0.24, 'noise_snare', 0.1)

    for h in range(16):
        t_hat = t_bar + h * (BEAT * 0.25)
        add(t_hat, 0.06, 0, 0.08 if h % 2 == 1 else 0.05, 'noise_hat', -0.2)

    # 2. Pumping Triangle Bass (Driving 8th notes)
    for step in range(8):
        t_step = t_bar + step * (BEAT * 0.5)
        pitch = root - 12 if step not in (3, 7) else root - 5
        add(t_step, BEAT * 0.45, midi_f(pitch), 0.28, 'bass', 0.0)

    # 3. High-Speed 16th-Note Chiptune Arpeggios (Fast cascading energy)
    for sub in range(16):
        t_sub = t_bar + sub * (BEAT * 0.25)
        note = chord[sub % len(chord)] + (12 if (sub // 4) % 2 == 1 else 0)
        add(t_sub, 0.14, midi_f(note), 0.12, 'pulse', -0.3 if sub % 2 == 0 else 0.3, duty=0.25)

    # 4. Heroic Catchy Chiptune Melody (Square lead, bars 4..16)
    if bar >= 4:
        melody_bars = [
            [(0, 69, 1.0), (1.5, 72, 0.5), (2.0, 71, 0.5), (2.5, 69, 1.0)],
            [(0, 65, 1.0), (1.5, 69, 0.5), (2.0, 67, 0.5), (2.5, 65, 1.0)],
            [(0, 64, 1.0), (1.5, 67, 0.5), (2.0, 65, 0.5), (2.5, 64, 1.0)],
            [(0, 67, 1.5), (2.0, 71, 1.0), (3.0, 72, 1.0)],
        ]
        ph = melody_bars[bar % 4]
        for start_b, m_note, dur_b in ph:
            add(t_bar + start_b * BEAT, dur_b * BEAT * 0.9, midi_f(m_note + 12), 0.22, 'pulse', 0.1, duty=0.5)

master = np.tanh(audio * 1.3) * 32767.0
pcm = master.astype('<i2')

with tempfile.TemporaryDirectory() as temp:
    wav = Path(temp) / 'menu.wav'
    with wave.open(str(wav), 'wb') as f:
        f.setparams((2, 2, FS, 0, 'NONE', ''))
        f.writeframes(pcm.tobytes())
    for name in ['bgm_menu.ogg', 'bgm_main_menu.ogg']:
        subprocess.run([
            'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
            '-i', str(wav), '-c:a', 'libvorbis', '-q:a', '4', str(OUT / name)
        ], check=True)
        print('Generated', name)

# Update manifest
manifest = OUT / 'audio-manifest.json'
m = json.loads(manifest.read_text(encoding='utf8'))
m['assets'] = [a for a in m['assets'] if a['key'] not in ('bgm_menu', 'bgm_main_menu')]
m['assets'].insert(0, dict(key='bgm_menu', url='audio/bgm_menu.ogg', type='bgm', loop=True, volume=0.52))
m['assets'].insert(1, dict(key='bgm_main_menu', url='audio/bgm_menu.ogg', type='bgm', loop=True, volume=0.52))
manifest.write_text(json.dumps(m, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
print('Audio manifest updated with retro electronic title BGM.')
