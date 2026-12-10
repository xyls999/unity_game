"""Synthesize high-energy, stirring gladiatorial duel battle OST: bgm_pvp_duel (>2 min)
Fast 152 BPM F-minor harmonic battle chiptune anthem with heavy driving percussion,
dramatic brass hits, complex polyphonic leads, and epic climax.
"""
from pathlib import Path
import wave, subprocess, tempfile
import numpy as np

FS = 44100
PEAK_TARGET = 0.84
OUT = Path(__file__).resolve().parents[1] / 'assets/audio'

def midi_f(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))

def square_wave(f, t, duty=0.5):
    cycle = (f * t) % 1.0
    val = np.where(cycle < duty, 1.0, -1.0)
    val -= (2.0 * duty - 1.0)
    return val

def triangle_wave(f, t):
    cycle = (f * t) % 1.0
    return 2.0 * np.abs(2.0 * cycle - 1.0) - 1.0

def make_pvp_ost():
    bpm = 152
    beat = 60.0 / bpm
    bars = 80  # ~2 min 06 sec
    total_len = beat * 4 * bars
    audio = np.zeros((int(FS * total_len), 2))
    rng = np.random.default_rng(202612)

    def add(at, dur, f, amp, kind='pulse', pan=0.0, duty=0.5):
        if dur <= 0 or amp <= 0: return
        t = np.arange(int(FS * dur)) / FS
        if kind == 'pulse':
            env = np.minimum(1.0, t / 0.005) * np.exp(-t * 8.5)
            out = square_wave(f, t, duty) * env
        elif kind == 'bass':
            env = np.minimum(1.0, t / 0.008) * np.exp(-t * 5.0)
            out = triangle_wave(f, t) * env
        elif kind == 'kick':
            pitch = f * np.exp(-t * 42.0)
            env = np.exp(-t * 16.0)
            out = np.sin(2 * np.pi * pitch * t) * env
        elif kind == 'snare':
            noise = rng.choice([-1.0, 1.0], size=len(t))
            env = np.exp(-t * 26.0)
            out = noise * env
        elif kind == 'hat':
            noise = rng.choice([-1.0, 1.0], size=len(t))
            env = np.exp(-t * 68.0)
            out = noise * env
        elif kind == 'brass':
            env = np.minimum(1.0, t / 0.015) * np.exp(-t * 4.5)
            out = np.tanh((np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 2 * t) + 0.3 * np.sin(2 * np.pi * f * 3 * t)) * 1.5) * env
        elif kind == 'lead':
            env = np.minimum(1.0, t / 0.006) * np.exp(-t * 7.0)
            raw = square_wave(f, t, duty) + 0.4 * square_wave(f * 2.0, t, duty)
            out = np.tanh(raw * 1.4) * env
        else:
            out = np.sin(2 * np.pi * f * t) * np.exp(-t * 10.0)

        left = out * (1.0 - max(0.0, pan))
        right = out * (1.0 + min(0.0, pan))
        start_idx = int(at * FS)
        end_idx = min(len(audio), start_idx + len(out))
        actual_len = end_idx - start_idx
        if actual_len > 0:
            audio[start_idx:end_idx, 0] += left[:actual_len] * amp
            audio[start_idx:end_idx, 1] += right[:actual_len] * amp

    # F Harmonic Minor scale (F, G, Ab, Bb, C, Db, E)
    # MIDI base F2 = 41, F3 = 53, F4 = 65, F5 = 77
    scale = [53, 55, 56, 58, 60, 61, 64, 65, 67, 68, 70, 72, 73, 76, 77]
    root = 53

    for b in range(bars):
        bar_start = b * 4 * beat
        m_type = 'intro' if b < 8 else ('verse' if b < 24 else ('buildup' if b < 32 else ('chorus' if b < 48 else ('bridge' if b < 56 else ('climax' if b < 72 else 'outro')))))

        # Rhythm section
        for step in range(16):
            t = bar_start + step * (beat / 4)
            is_downbeat = step % 4 == 0
            is_backbeat = step in (4, 12)

            # Kick pattern (driving double-kick in chorus/climax)
            if m_type in ('chorus', 'climax'):
                if step in (0, 3, 6, 8, 10, 14):
                    add(t, 0.22, 145.0, 0.46, 'kick')
            elif m_type in ('verse', 'buildup'):
                if is_downbeat or step == 10:
                    add(t, 0.22, 140.0, 0.42, 'kick')

            # Snare
            if is_backbeat and m_type not in ('intro',):
                add(t, 0.18, 220.0, 0.38, 'snare')

            # Hi-hats
            if m_type != 'intro':
                hat_amp = 0.18 if (step % 2 == 1 or m_type == 'climax') else 0.10
                add(t, 0.06, 8000.0, hat_amp, 'hat', pan=0.25)

        # Bassline
        bass_note = root - 12 if (b % 4 < 2) else root - 12 + (5 if b % 4 == 2 else 7)
        for step in range(8):
            t = bar_start + step * (beat / 2)
            n = bass_note if step % 2 == 0 else (bass_note + 7 if step % 4 == 1 else bass_note + 3)
            add(t, beat * 0.45, midi_f(n), 0.34, 'bass')

        # Brass chords / stabs
        if m_type in ('verse', 'chorus', 'climax'):
            if b % 2 == 0:
                chord = [root, root + 3, root + 7]
                for note in chord:
                    add(bar_start, beat * 1.2, midi_f(note + 12), 0.22, 'brass')
                    add(bar_start + beat * 2, beat * 0.8, midi_f(note + 12), 0.18, 'brass')

        # Lead melody
        if m_type in ('verse', 'chorus', 'climax'):
            melody_notes = [0, 3, 7, 11, 12, 11, 7, 3, 2, 5, 8, 12, 10, 7, 3, 0]
            for step in range(8):
                t = bar_start + step * (beat / 2)
                idx = (b * 8 + step) % len(melody_notes)
                deg = melody_notes[idx]
                f = midi_f(root + 12 + deg)
                amp = 0.28 if m_type != 'climax' else 0.34
                add(t, beat * 0.48, f, amp, 'lead', pan=-0.15)
                # Octave echo
                if m_type == 'climax':
                    add(t, beat * 0.48, f * 2.0, 0.18, 'pulse', pan=0.2, duty=0.25)

    # Master limiter & normalizer
    peak = np.max(np.abs(audio))
    if peak > 0:
        audio = (audio / peak) * PEAK_TARGET

    wav_path = OUT / 'bgm_pvp_duel.wav'
    ogg_path = OUT / 'bgm_pvp_duel.ogg'

    int16_audio = (audio * 32767).astype(np.int16)
    with wave.open(str(wav_path), 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(FS)
        wf.writeframes(int16_audio.tobytes())

    # Encode to Vorbis OGG
    try:
        subprocess.run(['ffmpeg', '-y', '-i', str(wav_path), '-c:a', 'libvorbis', '-q:a', '5', str(ogg_path)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(f"Generated {ogg_path.name} and {wav_path.name}")
    except Exception as e:
        print(f"Generated {wav_path.name} (ffmpeg conversion failed: {e})")

if __name__ == '__main__':
    make_pvp_ost()
