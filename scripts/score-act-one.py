"""Render high-energy retro and Souls-like orchestral battle music loops.
Uses NumPy synthesis and FFmpeg encoding. No external copyrighted samples.
"""
from pathlib import Path
import json, subprocess, tempfile, wave
import numpy as np

OUT = Path(__file__).resolve().parents[1] / 'assets/audio'
FS = 32000
keys = ('crypt', 'mire', 'briar', 'forge', 'crown')

def render_track(i):
    rng = np.random.default_rng(888 + i)
    
    # 0: Crypt (120 BPM, driving gothic march)
    # 1: Mire (114 BPM, toxic heavy pulse)
    # 2: Briar (128 BPM, aggressive battle rhythm)
    # 3: Forge (126 BPM, industrial anvil war beat)
    # 4: Crown (134 BPM, DARK SOULS style epic dark-fantasy orchestral boss)
    bpms = [120, 114, 128, 126, 134]
    bpm = bpms[i]
    beat = 60.0 / bpm
    bars = 16 if i == 4 else 12
    beats_per_bar = 4
    total_len = beat * beats_per_bar * bars
    audio = np.zeros((int(FS * total_len), 2))

    def add(at, dur, f, amp, kind, pan=0.0):
        if dur <= 0 or amp <= 0: return
        t = np.arange(int(FS * dur)) / FS
        if kind == 'timpani':
            # Thunderous orchestral war drum with pitch drop and distortion
            pitch_env = f * (1.0 + 1.8 * np.exp(-t * 22.0))
            sub = np.sin(2 * np.pi * pitch_env * t)
            noise = rng.uniform(-1, 1, len(t))
            noise = np.convolve(noise, np.ones(12)/12, mode='same')
            env = np.exp(-t * 7.5)
            out = np.tanh((sub * 1.2 + noise * 0.35) * 1.5) * env
        elif kind == 'brass':
            # Staccato dark orchestral horns / trombones with rich harmonics
            env = np.minimum(1.0, t / 0.02) * np.exp(-t * 4.2)
            out = (
                np.sin(2 * np.pi * f * t) * 1.0 +
                np.sin(2 * np.pi * f * 2.0 * t) * 0.65 +
                np.sin(2 * np.pi * f * 3.0 * t) * 0.35 +
                np.sin(2 * np.pi * f * 4.0 * t) * 0.2 +
                np.sin(2 * np.pi * f * 5.0 * t) * 0.1
            ) * env
            out = np.tanh(out * 1.2)
        elif kind == 'choir':
            # Eerie gothic vocal pad / organ chords with vibrato
            vib = np.sin(2 * np.pi * 5.5 * t) * 0.015
            env = np.minimum(1.0, t / 0.12) * np.minimum(1.0, (dur - t) / 0.15)
            out = (
                np.sin(2 * np.pi * f * (1 + vib) * t) * 0.8 +
                np.sin(2 * np.pi * f * 2.0 * (1 + vib) * t) * 0.4 +
                np.sin(2 * np.pi * f * 3.0 * t) * 0.25 +
                np.sin(2 * np.pi * f * 4.0 * t) * 0.15
            ) * env
        elif kind == 'bell':
            # Gothic cathedral tolling bell / anvil
            env = np.exp(-t * 3.2)
            out = (
                np.sin(2 * np.pi * f * t) * 1.0 +
                np.sin(2 * np.pi * f * 2.01 * t) * 0.5 +
                np.sin(2 * np.pi * f * 2.98 * t) * 0.3 +
                np.sin(2 * np.pi * f * 4.15 * t) * 0.15
            ) * env
        else: # 'strings'
            saw = (2 * ((f * t) % 1) - 1)
            env = np.minimum(1.0, t / 0.05) * np.exp(-t * 5.0)
            out = saw * env

        out[-min(len(t), 400):] *= np.linspace(1, 0, min(len(t), 400))
        idx = (np.arange(len(t)) + int(at * FS)) % len(audio)
        pan_l = max(0.0, min(1.0, 0.5 - pan * 0.4))
        pan_r = max(0.0, min(1.0, 0.5 + pan * 0.4))
        np.add.at(audio[:, 0], idx, out * amp * pan_l)
        np.add.at(audio[:, 1], idx, out * amp * pan_r)

    def midi_f(m):
        return 440.0 * (2.0 ** ((m - 69) / 12.0))

    if i == 4:
        # === CROWN: DARK SOULS BOSS ORCHESTRAL FIGHT ===
        # D minor / Phrygian: D (38), Eb (39), F (41), G (43), A (45), Bb (46), C# (49), D (50)
        root = 38
        scale = [38, 39, 41, 43, 45, 46, 49, 50, 53, 57, 62]
        
        for bar in range(bars):
            t_bar = bar * beats_per_bar * beat
            
            # 1. Driving Timpani / War Drum gallop: 8th notes with accent on 1 and 3
            for step in range(8):
                t_step = t_bar + step * (beat * 0.5)
                accent = 1.3 if step in (0, 4) else (0.85 if step in (2, 6) else 0.6)
                add(t_step, 0.45, 42 if step in (0, 4) else 48, 0.28 * accent, 'timpani', 0.0)
            
            # Anvil / Bell strike on beat 1 and 3
            add(t_bar, 1.4, midi_f(50), 0.22, 'bell', -0.3)
            add(t_bar + beat * 2, 1.2, midi_f(46), 0.18, 'bell', 0.3)

            # 2. Aggressive Low Brass Ostinato (16th rhythm gallop: D-D-D Eb-Eb-Eb F-D-A)
            prog_root = root if bar % 4 < 2 else (39 if bar % 4 == 2 else 41)
            for sub in range(8):
                t_sub = t_bar + sub * (beat * 0.5)
                note = prog_root if sub < 4 else (prog_root + 3 if sub < 6 else prog_root + 7)
                add(t_sub, 0.35, midi_f(note - 12), 0.22, 'brass', -0.25 if sub % 2 == 0 else 0.25)

            # 3. Gothic Dark Choir / Organ Chords
            chord_notes = [prog_root + 12, prog_root + 15, prog_root + 19]
            for c_note in chord_notes:
                add(t_bar, beat * beats_per_bar * 0.95, midi_f(c_note), 0.08, 'choir', (c_note % 3 - 1) * 0.4)

            # 4. Melodic Brass / String Fanfare (Bars 4..12)
            if bar >= 4:
                melody = [50, 53, 49, 50, 53, 57, 58, 57]
                m_note = melody[bar % len(melody)]
                add(t_bar + beat * 1.0, beat * 2.2, midi_f(m_note), 0.19, 'brass', 0.1)
                add(t_bar + beat * 1.0, beat * 2.0, midi_f(m_note + 12), 0.09, 'strings', -0.2)

    else:
        # === STAGES 1-4: HIGH-ENERGY RETRO DRIVING COMBAT ===
        stage_scales = [
            [38, 41, 45, 48, 50, 53], # Crypt: D minor driving beat
            [36, 40, 43, 46, 48, 51], # Mire: C Phrygian heavy bass
            [40, 43, 47, 50, 52, 55], # Briar: E minor furious orc march
            [33, 37, 40, 43, 45, 48], # Forge: A minor industrial forge beat
        ]
        sc = stage_scales[i]
        
        for bar in range(bars):
            t_bar = bar * beats_per_bar * beat
            
            # Driving combat drums
            for step in range(4):
                t_step = t_bar + step * beat
                add(t_step, 0.35, 48, 0.24, 'timpani', -0.1 if step % 2 == 0 else 0.1)
                if step in (1, 3):
                    add(t_step + beat * 0.5, 0.15, 72, 0.12, 'bell', 0.25)

            # Pumping bass synth / brass
            root_n = sc[0] if bar % 4 != 3 else sc[2]
            for b_step in range(8):
                t_b = t_bar + b_step * (beat * 0.5)
                n = root_n if b_step not in (3, 7) else root_n + 5
                add(t_b, 0.32, midi_f(n), 0.18, 'brass', -0.2 if b_step % 2 == 0 else 0.2)

            # Lead melody motif
            lead_idx = (bar * 2) % len(sc)
            add(t_bar + beat * 0.5, beat * 1.4, midi_f(sc[lead_idx] + 12), 0.14, 'bell', 0.2)
            add(t_bar + beat * 2.5, beat * 1.2, midi_f(sc[(lead_idx + 2) % len(sc)] + 12), 0.13, 'bell', -0.2)

    # Master limiter & 16-bit PCM conversion
    master = np.tanh(audio * 1.35) * 32767.0
    return master.astype('<i2')

if __name__ == '__main__':
    manifest = OUT / 'audio-manifest.json'
    m = json.loads(manifest.read_text(encoding='utf8'))
    m['assets'] = [a for a in m['assets'] if not a['key'].startswith('bgm_act_')]
    
    for i, kind in enumerate(keys):
        key = 'bgm_act_' + kind
        with tempfile.TemporaryDirectory() as temp:
            wav = Path(temp) / 'track.wav'
            with wave.open(str(wav), 'wb') as f:
                f.setparams((2, 2, FS, 0, 'NONE', ''))
                f.writeframes(render_track(i).tobytes())
            ogg_path = OUT / (key + '.ogg')
            subprocess.run([
                'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
                '-i', str(wav), '-c:a', 'libvorbis', '-q:a', '4', str(ogg_path)
            ], check=True)
        m['assets'].append(dict(key=key, url='audio/' + key + '.ogg', type='bgm', loop=True, volume=0.55))
        print('Generated high-energy track:', key, flush=True)

    manifest.write_text(json.dumps(m, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    print('Audio manifest updated successfully.')
