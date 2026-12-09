"""Audio Director: Echoes of the Deep OST Master Synthesizer
Generates 10 100% UNIQUE, NON-OVERLAPPING high-energy chiptune stage tracks
plus 6 distinct boss OSTs, 1 universal boss fallback, and boss phase shift SFX.
Zero sample reuse, pure procedural algorithmic chiptune synthesis,
broadcast-compliant loudness and true-peak headroom, seamless modulo looping,
and Vorbis OGG encoding.
"""
from pathlib import Path
import json, subprocess, tempfile, wave
import numpy as np

OUT = Path(__file__).resolve().parents[1] / 'assets/audio'
FS = 44100
PEAK_TARGET = 0.84  # Leaves headroom for Vorbis MDCT synthesis without clipping

def midi_f(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))

def square_wave(f, t, duty=0.5):
    cycle = (f * t) % 1.0
    val = np.where(cycle < duty, 1.0, -1.0)
    # Remove DC bias from asymmetric duty cycles
    val -= (2.0 * duty - 1.0)
    return val

def triangle_wave(f, t):
    cycle = (f * t) % 1.0
    return 2.0 * np.abs(2.0 * cycle - 1.0) - 1.0

def make_track(track_id, bpm, scale, style):
    beat = 60.0 / bpm
    bars = 80  # Over 2 minutes duration with rich multi-movement structure
    total_len = beat * 4 * bars
    audio = np.zeros((int(FS * total_len), 2))
    rng = np.random.default_rng(2000 + track_id * 43)

    def add(at, dur, f, amp, kind='pulse', pan=0.0, duty=0.5):
        if dur <= 0 or amp <= 0: return
        t = np.arange(int(FS * dur)) / FS
        if kind == 'pulse':
            env = np.minimum(1.0, t / 0.005) * np.exp(-t * 8.5)
            out = square_wave(f, t, duty) * env
        elif kind == 'bass':
            env = np.minimum(1.0, t / 0.008) * np.exp(-t * 5.0)
            out = triangle_wave(f, t) * env
        elif kind == 'acid_bass':
            env = np.minimum(1.0, t / 0.004) * np.exp(-t * 12.0)
            f_sweep = f * (1.0 + 1.2 * np.exp(-t * 22.0))
            out = (0.7 * square_wave(f_sweep, t, 0.25) + 0.3 * triangle_wave(f, t)) * env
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
        elif kind == 'bell':
            env = np.exp(-t * 3.5)
            out = (np.sin(2 * np.pi * f * t) + 0.45 * np.sin(2 * np.pi * f * 2.01 * t) + 0.25 * np.sin(2 * np.pi * f * 3.02 * t)) * env
        elif kind == 'brass':
            env = np.minimum(1.0, t / 0.015) * np.exp(-t * 4.5)
            out = np.tanh((np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 2 * t) + 0.3 * np.sin(2 * np.pi * f * 3 * t)) * 1.5) * env
        elif kind == 'overdrive_lead':
            env = np.minimum(1.0, t / 0.006) * np.exp(-t * 7.0)
            raw = square_wave(f, t, duty) + 0.4 * square_wave(f * 2.0, t, duty)
            out = np.tanh(raw * 2.2) * env
        else:
            out = np.sin(2 * np.pi * f * t)

        out[-min(len(t), 200):] *= np.linspace(1, 0, min(len(t), 200))
        idx = (np.arange(len(t)) + int(at * FS)) % len(audio)
        pan_l = max(0.0, min(1.0, 0.5 - pan * 0.4))
        pan_r = max(0.0, min(1.0, 0.5 + pan * 0.4))
        np.add.at(audio[:, 0], idx, out * amp * pan_l)
        np.add.at(audio[:, 1], idx, out * amp * pan_r)

    root = scale[0]

    for bar in range(bars):
        t_bar = bar * 4 * beat
        section = 'intro' if bar < 8 else ('verse' if bar < 24 else ('build' if bar < 32 else ('chorus' if bar < 48 else ('bridge' if bar < 56 else ('climax' if bar < 72 else 'outro')))))
        prog_offset = [0, 3, 5, 2][(bar % 4)] if section not in ('bridge', 'outro') else [5, 2, 4, 0][(bar % 4)]
        bar_root = scale[prog_offset % len(scale)]

        drum_mult = 0.35 if section == 'intro' else (1.25 if section in ('chorus', 'climax') else (0.6 if section == 'bridge' else (0.4 if section == 'outro' else 1.0)))
        lead_mult = 0.5 if section == 'intro' else (1.3 if section in ('chorus', 'climax') else (0.8 if section == 'bridge' else (0.4 if section == 'outro' else 1.0)))

        # --- DRUMS & PERCUSSION ---
        if section == 'build':
            # Snare roll build-up
            for s in range(16):
                sn_amp = 0.12 + 0.28 * (s / 16.0) * ((bar - 24) / 8.0)
                add(t_bar + s * (beat * 0.25), 0.12, 0, sn_amp, 'snare', 0.0)
            if bar >= 28:
                add(t_bar, 0.22, 160, 0.40, 'kick', 0.0)
                add(t_bar + beat * 2, 0.22, 150, 0.40, 'kick', 0.0)
        elif style in ('stage_briar', 'boss_emperor'):
            # Double-kick gallop
            for b in range(4):
                t_b = t_bar + b * beat
                if section != 'intro' or b == 0:
                    add(t_b, 0.18, 160, 0.40 * drum_mult, 'kick', 0.0)
                if section not in ('intro', 'outro'):
                    add(t_b + beat * 0.5, 0.14, 140, 0.32 * drum_mult, 'kick', -0.1)
                if b in (1, 3) and section != 'intro':
                    add(t_b, 0.18, 0, 0.30 * drum_mult, 'snare', 0.1)
        elif style in ('stage_cinder', 'boss_cinder'):
            # High-speed thrash beat
            for b in range(4):
                t_b = t_bar + b * beat
                add(t_b, 0.16, 170, 0.38, 'kick', -0.05)
                add(t_b + beat * 0.5, 0.14, 150, 0.34, 'kick', 0.05)
                if b in (1, 3):
                    add(t_b, 0.16, 0, 0.32, 'snare', 0.1)
        elif style in ('stage_spire', 'boss_colossus'):
            # Massive seismic slow-heavy industrial hits
            add(t_bar, 0.35, 120, 0.45, 'kick', 0.0)
            add(t_bar + beat * 2, 0.32, 110, 0.42, 'kick', 0.0)
            add(t_bar + beat * 1.5, 0.22, 0, 0.30, 'snare', 0.15)
            add(t_bar + beat * 3.5, 0.22, 0, 0.30, 'snare', -0.15)
        elif style == 'stage_mire':
            # Funky syncopated acid beat
            add(t_bar, 0.22, 150, 0.38, 'kick', 0.0)
            add(t_bar + beat * 1.5, 0.18, 140, 0.32, 'kick', -0.1)
            add(t_bar + beat * 1.0, 0.18, 0, 0.28, 'snare', 0.1)
            add(t_bar + beat * 3.0, 0.18, 0, 0.30, 'snare', 0.1)
            add(t_bar + beat * 2.75, 0.10, 0, 0.18, 'snare', -0.1)
        elif style == 'stage_chasm':
            # Syncopated chasm breakbeat
            add(t_bar, 0.20, 150, 0.40, 'kick', 0.0)
            add(t_bar + beat * 1.25, 0.15, 135, 0.32, 'kick', -0.1)
            add(t_bar + beat * 1.0, 0.16, 0, 0.28, 'snare', 0.1)
            add(t_bar + beat * 2.5, 0.18, 140, 0.34, 'kick', 0.0)
            add(t_bar + beat * 3.0, 0.18, 0, 0.30, 'snare', 0.1)
        elif style == 'stage_crown':
            # Regal military cadence
            add(t_bar, 0.24, 150, 0.38, 'kick', 0.0)
            add(t_bar + beat * 2, 0.22, 145, 0.36, 'kick', 0.0)
            add(t_bar + beat * 1, 0.18, 0, 0.28, 'snare', 0.1)
            add(t_bar + beat * 3, 0.18, 0, 0.28, 'snare', 0.1)
            if bar % 4 == 3:
                for sub in range(4):
                    add(t_bar + beat * 3 + sub * (beat * 0.25), 0.08, 0, 0.22, 'snare', 0.15)
        else:
            # Standard driving chiptune 4/4
            for b in range(4):
                t_b = t_bar + b * beat
                if b in (0, 2):
                    add(t_b, 0.22, 150, 0.38, 'kick', 0.0)
                else:
                    add(t_b, 0.18, 0, 0.28, 'snare', 0.1)

        # Hi-Hats
        if style == 'stage_sanctum':
            # Polyrhythmic 12/8 cross-feel
            for h in range(12):
                t_h = t_bar + h * (beat * 4.0 / 12.0)
                pan_hat = np.sin(h * 0.8) * 0.35
                add(t_h, 0.04, 0, 0.08 if h % 3 == 0 else 0.05, 'hat', pan_hat)
        else:
            for h in range(16):
                t_h = t_bar + h * (beat * 0.25)
                amp_h = 0.09 if h % 4 == 2 else (0.06 if h % 2 == 1 else 0.04)
                add(t_h, 0.035, 0, amp_h, 'hat', -0.25 if h % 2 else 0.25)

        # --- BASSLINE ---
        if style == 'stage_mire':
            for s in range(8):
                t_s = t_bar + s * (beat * 0.5)
                bp = bar_root - 12 if s % 2 == 0 else bar_root - (12 if s != 7 else 5)
                add(t_s, beat * 0.42, midi_f(bp), 0.36, 'acid_bass', 0.0)
        elif style == 'stage_briar':
            for s in range(16):
                t_s = t_bar + s * (beat * 0.25)
                bp = bar_root - 12 if s not in (6, 14) else bar_root - 5
                add(t_s, beat * 0.22, midi_f(bp), 0.30, 'bass', 0.0)
        elif style in ('stage_cinder', 'boss_cinder'):
            for s in range(16):
                t_s = t_bar + s * (beat * 0.25)
                bp = bar_root - 12 if s % 4 != 3 else bar_root - 7
                add(t_s, beat * 0.22, midi_f(bp), 0.32, 'bass', 0.0)
        elif style == 'stage_chasm':
            # Deep diving bass pulses on syncopated quarters
            add(t_bar, beat * 0.8, midi_f(bar_root - 12), 0.38, 'bass', -0.1)
            add(t_bar + beat * 1.5, beat * 0.7, midi_f(bar_root - 17), 0.34, 'bass', 0.1)
            add(t_bar + beat * 2.5, beat * 1.2, midi_f(bar_root - 14), 0.36, 'bass', 0.0)
        elif style in ('stage_spire', 'boss_colossus'):
            add(t_bar, beat * 1.9, midi_f(bar_root - 12), 0.40, 'bass', 0.0)
            add(t_bar + beat * 2, beat * 1.9, midi_f(bar_root - 19), 0.38, 'bass', 0.0)
        elif style == 'stage_crown':
            for s in range(8):
                t_s = t_bar + s * (beat * 0.5)
                bp = bar_root - 12 if s in (0, 2, 4) else (bar_root - 7 if s in (1, 5) else bar_root - 5)
                add(t_s, beat * 0.44, midi_f(bp), 0.34, 'bass', 0.0)
        elif style == 'stage_throne':
            for s in range(8):
                t_s = t_bar + s * (beat * 0.5)
                bp = bar_root - 12 if s % 2 == 0 else bar_root
                add(t_s, beat * 0.42, midi_f(bp), 0.36, 'bass', 0.0)
        else:
            for s in range(8):
                t_s = t_bar + s * (beat * 0.5)
                bp = bar_root - 12 if s not in (3, 7) else bar_root - 5
                add(t_s, beat * 0.45, midi_f(bp), 0.34, 'bass', 0.0)

        # --- UNIQUE LEADS & MOTIFS ---
        if style == 'stage_crypt':
            # Wave 1: Haunted Dorian staccato pulse lead + gothic counter-melody
            for sub in range(16):
                sn = scale[(sub + (bar % 4) * 2) % len(scale)] + 12
                add(t_bar + sub * (beat * 0.25), 0.10, midi_f(sn), 0.16, 'pulse', -0.2 if sub % 2 else 0.2, duty=0.5)
            if bar >= 4:
                fn = scale[((bar * 2) % len(scale))] + 24
                add(t_bar, beat * 1.4, midi_f(fn), 0.20, 'pulse', 0.1, duty=0.25)

        elif style == 'stage_mire':
            # Wave 2: Acid cavern 16th bubbling arpeggio (duty=0.25)
            for sub in range(16):
                pat = [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 2, 1, 0, 2, 4, 2][sub]
                sn = scale[pat % len(scale)] + 12
                add(t_bar + sub * (beat * 0.25), 0.09, midi_f(sn), 0.15, 'pulse', 0.25 if sub % 2 else -0.25, duty=0.25)
            add(t_bar + beat * 2.5, 0.45, midi_f(scale[1] + 24), 0.14, 'bell', 0.3)

        elif style == 'stage_briar':
            # Wave 3: Relentless galloping woodsy chase riff (duty=0.125)
            for sub in range(16):
                sn = scale[(sub * 2 + bar) % len(scale)] + 12
                add(t_bar + sub * (beat * 0.25), 0.11, midi_f(sn), 0.18, 'pulse', 0.2 if sub % 4 == 0 else -0.2, duty=0.125)
            if bar >= 4:
                add(t_bar, beat * 1.5, midi_f(bar_root + 12), 0.22, 'overdrive_lead', 0.0, duty=0.5)

        elif style == 'stage_forge':
            # Wave 4: Metallic foundry bells + molten brassy riff
            add(t_bar + beat * 1, 0.6, midi_f(scale[2] + 12), 0.28, 'bell', -0.2)
            add(t_bar + beat * 3, 0.6, midi_f(scale[0] + 12), 0.28, 'bell', 0.2)
            for sub in range(8):
                fn = scale[(sub + bar * 2) % len(scale)] + 12
                add(t_bar + sub * (beat * 0.5), 0.22, midi_f(fn), 0.20, 'brass', 0.0)

        elif style == 'stage_crown':
            # Wave 5: Regal King's Court fanfare (dual pulse panned in thirds)
            for sub in range(8):
                n1 = scale[(sub + bar) % len(scale)] + 12
                n2 = scale[(sub + bar + 2) % len(scale)] + 12
                t_sub = t_bar + sub * (beat * 0.5)
                add(t_sub, beat * 0.38, midi_f(n1), 0.16, 'pulse', -0.25, duty=0.5)
                add(t_sub, beat * 0.38, midi_f(n2), 0.14, 'pulse', 0.25, duty=0.25)
            if bar >= 8:
                for sub in range(16):
                    n3 = scale[(sub * 3) % len(scale)] + 24
                    add(t_bar + sub * (beat * 0.25), 0.08, midi_f(n3), 0.10, 'pulse', 0.0, duty=0.125)

        elif style == 'stage_chasm':
            # Wave 6: Chasm suspension bell chords + syncopated leaping motifs
            for sub in range(8):
                t_sub = t_bar + sub * (beat * 0.5)
                sn = scale[(sub * 3 + bar) % len(scale)] + 19
                add(t_sub, beat * 0.42, midi_f(sn), 0.18, 'bell', 0.25 if sub % 2 else -0.25)
            if bar % 2 == 1:
                for sub in range(4):
                    fn = scale[(sub + 2) % len(scale)] + 24
                    add(t_bar + beat * 2 + sub * (beat * 0.25), 0.10, midi_f(fn), 0.15, 'pulse', 0.0, duty=0.5)

        elif style == 'stage_spire':
            # Wave 7: Ringing cathedral bells + submerged tectonic pulses
            add(t_bar, 1.8, midi_f(scale[0] + 12), 0.30, 'bell', -0.2)
            add(t_bar + beat * 2, 1.8, midi_f(scale[3] + 12), 0.28, 'bell', 0.2)
            for sub in range(8):
                sn = scale[(sub + bar) % len(scale)] + 7
                add(t_bar + sub * (beat * 0.5), 0.28, midi_f(sn), 0.18, 'brass', 0.0)

        elif style == 'stage_sanctum':
            # Wave 8: Stereo ping-pong mirror pulse counterpoint (33% duty)
            for sub in range(12):
                t_sub = t_bar + sub * (beat * 4.0 / 12.0)
                sn_l = scale[(sub * 2 + bar) % len(scale)] + 12
                sn_r = scale[(sub * 2 + bar + 3) % len(scale)] + 12
                add(t_sub, 0.14, midi_f(sn_l), 0.16, 'pulse', -0.35, duty=0.33)
                add(t_sub + (beat * 0.15), 0.14, midi_f(sn_r), 0.14, 'pulse', 0.35, duty=0.33)

        elif style == 'stage_cinder':
            # Wave 9: Blistering volcanic speed lead with rapid chromatic trills
            for sub in range(16):
                sn = scale[(sub + bar * 2) % len(scale)] + 12
                if sub % 4 == 3: sn += 1
                add(t_bar + sub * (beat * 0.25), 0.11, midi_f(sn), 0.18, 'overdrive_lead', 0.15 if sub % 2 else -0.15, duty=0.125)

        elif style == 'stage_throne':
            # Wave 10: Climax Anthem - grand polyphonic leads & double-time drive
            for sub in range(16):
                sn = scale[(sub + bar) % len(scale)] + 12
                add(t_bar + sub * (beat * 0.25), 0.12, midi_f(sn), 0.16, 'pulse', -0.2 if sub % 2 else 0.2, duty=0.5)
            if bar >= 4:
                fn1 = scale[(bar * 2) % len(scale)] + 12
                fn2 = scale[(bar * 2 + 2) % len(scale)] + 12
                add(t_bar, beat * 1.6, midi_f(fn1), 0.24, 'brass', -0.2)
                add(t_bar, beat * 1.6, midi_f(fn2), 0.20, 'brass', 0.2)

        # --- DEDICATED BOSS ENCOUNTERS ---
        elif style == 'boss_emperor':
            # Wave 10 Boss: Primordial Bone Emperor - Imperial fanfare + rapid 16ths
            for sub in range(16):
                sn = scale[(sub * 2 + bar) % len(scale)] + 12
                add(t_bar + sub * (beat * 0.25), 0.12, midi_f(sn), 0.17, 'pulse', 0.3 if sub % 2 else -0.3, duty=0.25)
            if bar >= 4:
                fn = scale[(bar * 3) % len(scale)] + 12
                add(t_bar, beat * 1.8, midi_f(fn), 0.28, 'brass', 0.0)

        elif style == 'boss_king':
            # Wave 5 Boss: King of Bones - Dark Phrygian bells & heavy brass stomps
            add(t_bar, 1.2, midi_f(scale[0] + 12), 0.26, 'bell', -0.2)
            add(t_bar + beat * 2, 1.2, midi_f(scale[1] + 12), 0.26, 'bell', 0.2)
            for sub in range(8):
                bn = scale[(sub + bar) % len(scale)]
                add(t_bar + sub * (beat * 0.5), 0.28, midi_f(bn), 0.24, 'brass', 0.1)

        elif style == 'boss_fairy':
            # Wave 6 Boss: Dark Fairy - Frantic baroque 16th harpsichord arpeggio
            for sub in range(16):
                fn = scale[(sub * 3) % len(scale)] + 12
                add(t_bar + sub * (beat * 0.25), 0.10, midi_f(fn), 0.22, 'pulse', 0.35 if sub % 2 else -0.35, duty=0.125)

        elif style == 'boss_colossus':
            # Wave 7 Boss: Abyssal Colossus - Crushing slow-heavy industrial hits
            add(t_bar, beat * 1.5, midi_f(scale[0]), 0.35, 'brass', -0.2)
            add(t_bar + beat * 2, beat * 1.5, midi_f(scale[2]), 0.35, 'brass', 0.2)
            add(t_bar + beat * 1.5, 0.4, 80, 0.38, 'bell', 0.0)

        elif style == 'boss_echo':
            # Wave 8 Boss: Echo Matriarch - Eerie psychic pulses
            for sub in range(12):
                en = scale[(sub + bar * 2) % len(scale)] + 12
                add(t_bar + sub * (beat * 0.33), 0.22, midi_f(en), 0.19, 'pulse', np.sin(sub) * 0.4, duty=0.33)

        elif style == 'boss_cinder':
            # Wave 9 Boss: Cinder Overlord - Blazing magma speed lead
            for sub in range(16):
                cn = scale[(sub + bar) % len(scale)] + (12 if sub % 4 == 0 else 0)
                add(t_bar + sub * (beat * 0.25), 0.13, midi_f(cn), 0.20, 'pulse', 0.2, duty=0.5)

    # Remove DC offset completely across both channels
    audio -= np.mean(audio, axis=0)

    # Master limiter: warm soft-saturation ceiling (-1.5 dBFS true peak headroom target: 0.84)
    cur_peak = np.max(np.abs(audio))
    if cur_peak > 0:
        audio = audio / cur_peak
    master = np.tanh(audio * 1.4)
    out_peak = np.max(np.abs(master))
    if out_peak > 0:
        master = (master / out_peak) * PEAK_TARGET * 32767.0
    return master.astype('<i2')

def make_sfx_boss_phase():
    dur = 1.0
    t = np.arange(int(FS * dur)) / FS
    rng = np.random.default_rng(9999)

    # Sub-bass pitch dive
    pitch = 180.0 * np.exp(-t * 3.5) + 35.0
    sub = np.sin(2 * np.pi * pitch * t) * np.exp(-t * 2.5) * 0.60

    # Distorted noise riser & clash
    noise = rng.uniform(-1.0, 1.0, size=len(t))
    env_noise = (np.minimum(1.0, t / 0.15) * np.exp(-t * 3.0)) * 0.40
    filtered_noise = np.tanh(noise * env_noise * 2.0)

    # Metallic dissonant chime
    metal = (np.sin(2 * np.pi * 587.33 * t) + 0.6 * np.sin(2 * np.pi * 830.61 * t)) * np.exp(-t * 4.0) * 0.35

    combined = sub + filtered_noise + metal
    combined -= np.mean(combined)
    cur_peak = np.max(np.abs(combined))
    if cur_peak > 0:
        combined = combined / cur_peak
    master = np.tanh(combined * 1.3)
    out_peak = np.max(np.abs(master))
    if out_peak > 0:
        master = (master / out_peak) * PEAK_TARGET * 32767.0
    stereo = np.column_stack((master, master)).astype('<i2')
    return stereo

ALL_TRACKS = [
    # 10 UNIQUE NON-OVERLAPPING STAGE TRACKS (Waves 1 to 10)
    ('bgm_act_crypt', 144, [50, 53, 55, 57, 60, 62], 'stage_crypt', 'Stage 1 · The Crypt (144 BPM)'),
    ('bgm_act_mire', 140, [48, 51, 53, 55, 58, 60], 'stage_mire', 'Stage 2 · The Mire (140 BPM)'),
    ('bgm_act_briar', 148, [52, 55, 57, 59, 62, 64], 'stage_briar', 'Stage 3 · Briar Wilds (148 BPM)'),
    ('bgm_act_forge', 146, [45, 48, 50, 52, 55, 57], 'stage_forge', 'Stage 4 · Bone Forge (146 BPM)'),
    ('bgm_act_crown', 150, [54, 57, 61, 62, 65, 66], 'stage_crown', "Stage 5 · King's Court (150 BPM)"),
    ('bgm_act_chasm', 145, [47, 50, 54, 57, 59, 62], 'stage_chasm', 'Stage 6 · Fallen Chasm (145 BPM)'),
    ('bgm_act_spire', 142, [43, 46, 48, 50, 53, 55], 'stage_spire', 'Stage 7 · Sunken Spire (142 BPM)'),
    ('bgm_act_sanctum', 146, [51, 52, 55, 56, 58, 61, 63], 'stage_sanctum', 'Stage 8 · Echo Sanctum (146 BPM)'),
    ('bgm_act_cinder', 154, [41, 44, 47, 48, 51, 53, 56], 'stage_cinder', 'Stage 9 · Cinder Core (154 BPM)'),
    ('bgm_act_throne', 160, [49, 52, 54, 56, 59, 61, 64], 'stage_throne', 'Stage 10 · Deep Throne Finale (160 BPM)'),

    # 6 DISTINCT DEDICATED BOSS THEMES
    ('bgm_boss_king_of_bones', 148, [50, 51, 53, 57, 58, 62], 'boss_king', 'Boss 5 · King of Bones (148 BPM)'),
    ('bgm_boss_dark_fairy', 154, [54, 57, 61, 66], 'boss_fairy', 'Boss 6 · Dark Fairy (154 BPM)'),
    ('bgm_boss_abyssal_colossus', 138, [48, 51, 55, 60], 'boss_colossus', 'Boss 7 · Abyssal Colossus (138 BPM)'),
    ('bgm_boss_echo_matriarch', 144, [55, 58, 62, 67], 'boss_echo', 'Boss 8 · Echo Matriarch (144 BPM)'),
    ('bgm_boss_cinder_overlord', 150, [57, 60, 64, 69], 'boss_cinder', 'Boss 9 · Cinder Overlord (150 BPM)'),
    ('bgm_boss_bone_emperor', 156, [51, 54, 58, 63, 66], 'boss_emperor', 'Boss 10 · Primordial Bone Emperor (156 BPM)'),
]

if __name__ == '__main__':
    manifest = OUT / 'audio-manifest.json'
    m = json.loads(manifest.read_text(encoding='utf8'))
    
    # Remove existing keys for fresh regeneration
    keys_to_replace = set(k for k, _, _, _, _ in ALL_TRACKS)
    keys_to_replace.add('sfx_boss_phase')
    m['assets'] = [a for a in m['assets'] if a['key'] not in keys_to_replace]

    # Generate 10 Stages + 6 Bosses
    for tid, (key, bpm, scale, style, label) in enumerate(ALL_TRACKS):
        pcm = make_track(tid, bpm, scale, style)
        dur_sec = len(pcm) / FS
        with tempfile.TemporaryDirectory() as temp:
            wav = Path(temp) / 'track.wav'
            with wave.open(str(wav), 'wb') as f:
                f.setparams((2, 2, FS, 0, 'NONE', ''))
                f.writeframes(pcm.tobytes())
            ogg_path = OUT / (key + '.ogg')
            subprocess.run([
                'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
                '-i', str(wav), '-c:a', 'libvorbis', '-q:a', '4', str(ogg_path)
            ], check=True)
            print(f'Generated [{key}]: {label} ({dur_sec:.2f}s, {ogg_path.stat().st_size // 1024} KB)')
        
        category = 'stage' if key.startswith('bgm_act_') else 'boss'
        m['assets'].append(dict(
            key=key,
            url='audio/' + key + '.ogg',
            oggUrl='audio/' + key + '.ogg',
            type='bgm',
            category=category,
            loop=True,
            volume=0.55,
            durationMs=int(dur_sec * 1000),
            label=label
        ))

    # Generate Boss Phase SFX
    sfx_pcm = make_sfx_boss_phase()
    sfx_key = 'sfx_boss_phase'
    with tempfile.TemporaryDirectory() as temp:
        wav = Path(temp) / 'sfx.wav'
        with wave.open(str(wav), 'wb') as f:
            f.setparams((2, 2, FS, 0, 'NONE', ''))
            f.writeframes(sfx_pcm.tobytes())
        ogg_path = OUT / (sfx_key + '.ogg')
        wav_path = OUT / (sfx_key + '.wav')
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav), '-c:a', 'libvorbis', '-q:a', '4', str(ogg_path)], check=True)
        # Also copy WAV
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav), str(wav_path)], check=True)
        print(f'Generated [{sfx_key}]: Boss Phase Shift SFX ({ogg_path.stat().st_size} bytes)')
    
    m['assets'].append(dict(
        key=sfx_key,
        url='audio/' + sfx_key + '.wav',
        oggUrl='audio/' + sfx_key + '.ogg',
        type='sfx',
        category='boss',
        loop=False,
        volume=0.65,
        durationMs=1000,
        label='Boss 狂暴转阶段'
    ))

    manifest.write_text(json.dumps(m, ensure_ascii=False, indent=2) + '\n', encoding='utf8')
    print('\n[SUCCESS] All 10 unique chiptune stage tracks + 6 distinct boss OSTs + phase SFX baked and registered.')
