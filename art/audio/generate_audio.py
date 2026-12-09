#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
《沉渊回响》 Echoes of the Deep — 离线程序化音频生成器
======================================================

仅依赖 numpy（本地、离线）合成原创暗黑像素 / 深渊氛围 BGM 与清晰瞬态 SFX。
不读取麦克风，不引用任何外部版权音频；所有波形均由基础振荡器 / 滤波噪声实时生成。

输出（16-bit PCM WAV, 44100 Hz；ffmpeg 可用时附带 OGG）：
  assets/audio/bgm_*.wav / .ogg   4 条无缝循环 BGM
  assets/audio/sfx_*.wav / .ogg   28 条短音效
  assets/audio/audio-manifest.json 清单

用法：
  python generate_audio.py            # 生成全部音频 + 清单 + 校验报告
  python generate_audio.py --no-ogg  # 跳过 OGG 压缩
"""

import json
import math
import os
import subprocess
import sys
import wave

import numpy as np

# ---------------------------------------------------------------------------
# 路径与全局配置
# ---------------------------------------------------------------------------

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
AUDIO_DIR = os.path.join(ROOT, "assets", "audio")

SR = 44100
SEED = 20261208
rng = np.random.default_rng(SEED)

# 母带峰值上限：留足 headroom，避免削波
PEAK_TARGET = 0.90
PEAK_LIMIT = 0.98

# ---------------------------------------------------------------------------
# 基础 DSP 原语
# ---------------------------------------------------------------------------

def midi(m):
    """MIDI 音高 -> 频率 (Hz)。"""
    return 440.0 * 2.0 ** ((m - 69) / 12.0)


def t_array(dur):
    return np.arange(max(1, int(round(dur * SR)))) / SR


def osc(kind, freq, dur, detune=0.0, bend=None):
    """基础振荡器。bend=(f0,f1) 表示音高线性滑变。"""
    t = t_array(dur)
    f = freq + detune
    if bend is not None:
        f = f + (bend[1] - bend[0]) * t / max(dur, 1e-6)
        f = np.maximum(f, 1.0)
        ph = np.cumsum(f) / SR
    else:
        ph = f * t
    if kind == "sine":
        return np.sin(2 * np.pi * ph)
    if kind == "square":
        return np.sign(np.sin(2 * np.pi * ph))
    if kind == "saw":
        return 2.0 * (ph - np.floor(0.5 + ph))
    if kind == "tri":
        return 2.0 * np.abs(2.0 * (ph - np.floor(ph + 0.5))) - 1.0
    raise ValueError(kind)


def make_noise(dur, seed_off=0):
    r = np.random.default_rng(SEED + seed_off)
    return r.uniform(-1.0, 1.0, int(round(dur * SR)))


def lp_fft(x, cutoff, order=2.0):
    """FFT 低通（线性相位，环境/铺底适用）。"""
    if cutoff <= 0:
        return np.zeros_like(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1.0 / SR)
    mag = 1.0 / np.sqrt(1.0 + (f / cutoff) ** (2.0 * order))
    return np.fft.irfft(X * mag, n=len(x))


def hp_fft(x, cutoff, order=2.0):
    if cutoff <= 0:
        return x.copy()
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1.0 / SR)
    f[0] = 1e-9
    mag = 1.0 / np.sqrt(1.0 + (cutoff / f) ** (2.0 * order))
    mag[0] = 0.0
    return np.fft.irfft(X * mag, n=len(x))


def adsr(n, attack, decay, sustain_level, release):
    a = max(1, int(attack * SR))
    d = max(1, int(decay * SR))
    r = max(1, int(release * SR))
    total = a + d + r
    if total > n:
        a = max(1, round(a * n / total))
        d = max(1, round(d * n / total))
        r = max(1, n - a - d)
        if r < 1:
            r = 1
            a = max(1, n - d - r)
    s = max(0, n - a - d - r)
    env = np.zeros(n)
    env[:a] = np.linspace(0.0, 1.0, a)
    env[a:a + d] = np.linspace(1.0, sustain_level, d)
    if s > 0:
        env[a + d:a + d + s] = sustain_level
    tail = a + d + s
    env[tail:tail + r] = np.linspace(sustain_level, 0.0, min(r, n - tail))
    return env


def reverb_taps(x, taps=(0.13, 0.21, 0.31, 0.43), decay=0.35, mix=0.3):
    """抽头延迟混响，模拟深渊空旷回声。"""
    out = x.copy()
    for d in taps:
        n = int(d * SR)
        if n < len(x):
            delayed = np.zeros_like(x)
            delayed[n:] = x[:-n] * decay
            out += delayed
    return (1.0 - mix) * x + mix * out


def wrap_crossfade(x, fade=0.08):
    """尾-头重叠交叉淡化：尾段材料叠入头段，保证循环接缝连续。"""
    f = int(fade * SR)
    if f * 2 >= len(x):
        return x
    g = np.linspace(0.0, 1.0, f)
    head = x[:f].copy()
    tail = x[-f:].copy()
    y = np.empty(len(x) - f)
    y[:f] = head * g + tail * (1.0 - g)
    y[f:] = x[f:len(x) - f]
    return y


def master_fix(x, peak=PEAK_TARGET):
    """软削波 + 归一化到目标峰值，避免削波失真。"""
    x = np.tanh(x * 1.25) / np.tanh(1.25)
    pk = float(np.max(np.abs(x))) if len(x) else 0.0
    if pk > 1e-8:
        scale = min(peak / pk, 1.5)
        x = x * scale
    return x.astype(np.float32)


def combine(*arrs):
    """等长对齐叠加：短信号补零到最长。"""
    n = max(len(a) for a in arrs)
    out = np.zeros(n)
    for a in arrs:
        out[:len(a)] += a
    return out


def place(buf, seg, start):
    """把 seg 放入 buf 的指定秒位置（越界自动截断）。"""
    i = int(round(start * SR))
    n = min(len(seg), len(buf) - i)
    if n > 0 and i < len(buf):
        buf[i:i + n] += seg[:n]


class Track:
    """按秒计时的混音轨。"""

    def __init__(self, dur):
        self.buf = np.zeros(int(round(dur * SR)), dtype=np.float64)

    def add(self, voice, start=0.0, gain=1.0):
        i = int(round(start * SR))
        n = min(len(voice), len(self.buf) - i)
        if n > 0 and i < len(self.buf):
            self.buf[i:i + n] += voice[:n] * gain

    def render(self):
        return self.buf


# ---------------------------------------------------------------------------
# 常用音色
# ---------------------------------------------------------------------------

def bell(freq, dur, gain=0.2, partials=(1.0, 2.01, 2.74, 4.16)):
    t = t_array(dur)
    v = np.zeros_like(t)
    for k, p in enumerate(partials):
        v += (gain / (k + 1)) * np.sin(2 * np.pi * freq * p * t) * np.exp(-t * (2.5 + k * 1.6))
    return v


def warm_pad(freqs, dur, gain=0.15, cutoff=900.0):
    v = np.zeros(int(round(dur * SR)))
    for f in freqs:
        v += osc("sine", f, dur) + 0.35 * osc("tri", f, dur)
    v /= max(1, len(freqs))
    env = adsr(len(v), 0.4, 0.2, 0.85, 0.5)
    return lp_fft(v * env, cutoff) * gain


def pluck(freq, dur, gain=0.15, harmonics=(1.0, 2.0, 3.01)):
    t = t_array(dur)
    v = np.zeros_like(t)
    for k, h in enumerate(harmonics):
        v += (gain / (k + 1)) * np.sin(2 * np.pi * freq * h * t) * np.exp(-t * (5.0 + k * 2.0))
    return v


# ===========================================================================
# BGM 合成
# ===========================================================================

def bgm_main_menu():
    """冷蓝深渊：D 小调，空旷 drone + 远处钟声 + 水滴回声。约 32 秒。"""
    dur = 32.0
    tr = Track(dur)

    # 深渊底层 drone：D1 + 五度 A1，缓慢呼吸
    drone = osc("sine", midi(26), dur) + 0.6 * osc("sine", midi(33), dur)
    drone += 0.25 * osc("sine", midi(38), dur, detune=1.5)
    lfo = 0.75 + 0.25 * np.sin(2 * np.pi * 0.08 * np.arange(int(dur * SR)) / SR)
    tr.add(lp_fft(drone * lfo, 260.0), gain=0.20)

    # 黑水氛围噪声（极低通）
    amb = lp_fft(make_noise(dur, seed_off=1), 160.0)
    tr.add(amb, gain=0.05)

    # 稀疏钟声动机：Dm(add9) 音列，长混响
    bell_seq = [50, 53, 57, 60, 57, 53, 55, 50]  # MIDI
    times = [0.0, 4.0, 8.0, 12.0, 17.0, 21.0, 25.0, 29.0]
    for st, m in zip(times, bell_seq):
        b = reverb_taps(bell(midi(m), 3.5, gain=0.22), mix=0.45)
        tr.add(b, start=st, gain=0.9)

    # 缓慢分解和弦（高音区，极轻）
    arp = [50, 53, 57, 59, 57, 53]
    for i, m in enumerate(arp):
        tr.add(pluck(midi(m + 12), 1.6, gain=0.07), start=2.0 + i * 1.8)

    # 水滴：随机高音短音 + 回声
    for i in range(10):
        st = rng.uniform(0.5, dur - 1.0)
        f = rng.uniform(900, 1500)
        drop = osc("sine", f, 0.18, bend=(f, f * 0.6))
        drop *= np.exp(-np.linspace(0, 9, len(drop)))
        tr.add(reverb_taps(drop, taps=(0.18, 0.37), decay=0.3, mix=0.4), start=st, gain=0.06)

    x = wrap_crossfade(tr.render(), 0.10)
    return master_fix(x, PEAK_TARGET)


def bgm_combat():
    """普通战斗：A 小调，112 BPM，驱动贝斯脉冲 + 芯片方波 riff。约 27 秒。"""
    bpm = 112
    beat = 60.0 / bpm
    bars = 12
    dur = bars * 4 * beat
    tr = Track(dur)

    # 贝斯：八分音符脉冲 A1 / E2
    bass_pat = [33, 33, 45, 33, 33, 41, 33, 45]
    step = beat / 2
    for b in range(bars):
        for i, m in enumerate(bass_pat):
            st = b * 4 * beat + i * step
            v = osc("square", midi(m), step * 0.9)
            v *= adsr(len(v), 0.005, 0.05, 0.6, 0.04)
            tr.add(lp_fft(v, 420.0), start=st, gain=0.20)

    # 底鼓：1、3 拍；军鼓噪声：2、4 拍
    for b in range(bars):
        for k in (0, 2):
            st = b * 4 * beat + k * beat
            kick = osc("sine", 120.0, 0.18, bend=(120.0, 48.0))
            kick *= np.exp(-np.linspace(0, 10, len(kick)))
            tr.add(kick, start=st, gain=0.28)
        for k in (1, 3):
            st = b * 4 * beat + k * beat
            sn = hp_fft(make_noise(0.14, seed_off=10 + b), 1800.0)
            sn *= np.exp(-np.linspace(0, 12, len(sn)))
            tr.add(sn, start=st, gain=0.12)

    # 踩镲：反拍十六分
    for b in range(bars):
        for i in range(8):
            st = b * 4 * beat + i * step + step / 2
            h = hp_fft(make_noise(0.05, seed_off=200 + b * 8 + i), 6500.0)
            h *= np.exp(-np.linspace(0, 18, len(h)))
            tr.add(h, start=st, gain=0.05)

    # 芯片方波主音 riff（A 小调，两段循环）
    riff = [69, 72, 76, 81, 79, 76, 74, 72, 69, 72, 76, 79, 77, 76, 74, 71]
    for b in range(bars):
        for i, m in enumerate(riff):
            st = b * 4 * beat + i * step
            v = osc("square", midi(m), step * 0.85)
            v *= adsr(len(v), 0.004, 0.04, 0.7, 0.03)
            tr.add(lp_fft(v, 2200.0), start=st, gain=0.10)

    # 紧张铺底：detuned saw 簇
    pad = warm_pad([midi(45), midi(52), midi(57)], dur, gain=0.05, cutoff=700.0)
    tr.add(pad, gain=1.0)

    x = wrap_crossfade(tr.render(), 0.06)
    return master_fix(x, PEAK_TARGET)


def bgm_camp():
    """暖橙余辉：F 大调，温暖铺底 + 拨弦旋律 + 篝火噼啪。约 30 秒。"""
    dur = 30.0
    tr = Track(dur)

    # 暖和弦进行：F - C - Dm - Bb，每段 7.5 秒
    chords = [
        [53, 57, 60],   # F
        [48, 52, 55],   # C
        [50, 53, 57],   # Dm
        [46, 50, 53],   # Bb
    ]
    seg = dur / len(chords)
    for i, chord in enumerate(chords):
        freqs = [midi(m) for m in chord]
        tr.add(warm_pad(freqs, seg + 0.4, gain=0.16, cutoff=1100.0), start=i * seg)

    # 低音持续 F2
    tr.add(lp_fft(osc("sine", midi(41), dur), 300.0), gain=0.10)

    # 拨弦旋律（五声音阶倾向，柔和）
    melody = [65, 64, 60, 62, 65, 69, 67, 64, 62, 60, 62, 64]
    mt = [0.5, 2.2, 3.6, 5.4, 8.0, 9.6, 11.2, 13.0, 15.5, 17.2, 19.0, 21.0]
    for st, m in zip(mt, melody):
        tr.add(pluck(midi(m), 1.4, gain=0.11), start=st)

    # 篝火噼啪：随机短噪声脉冲
    crackle = np.zeros(int(round(dur * SR)))
    for k in range(70):
        i = int(rng.integers(0, len(crackle)))
        L = int(rng.uniform(0.004, 0.018) * SR)
        amp = rng.uniform(0.04, 0.16)
        seg_n = make_noise(L / SR, seed_off=k) * np.exp(-np.linspace(0, 6, L)) * amp
        crackle[i:i + L] += seg_n
    tr.add(lp_fft(crackle, 1700.0), gain=0.8)

    # 远处余辉铃音
    for st in (6.0, 15.0, 24.0):
        tr.add(bell(midi(72), 2.5, gain=0.10), start=st)

    x = wrap_crossfade(tr.render(), 0.10)
    return master_fix(x, PEAK_TARGET)


def bgm_boss():
    """Boss 战：E 小调 + 三全音张力，132 BPM，重低音打击 + 失谐锯齿。约 32 秒。"""
    bpm = 132
    beat = 60.0 / bpm
    bars = 16
    dur = bars * 4 * beat
    tr = Track(dur)

    # 压迫 drone：E1 与三全音 Bb1 失谐叠加
    drone = osc("sine", midi(28), dur) + 0.5 * osc("sine", midi(34), dur, detune=2.0)
    drone += 0.3 * osc("saw", midi(28), dur, detune=3.0)
    tr.add(lp_fft(drone, 300.0), gain=0.18)

    # 重击：每两拍一次低音轰击
    for b in range(bars):
        for k in range(2):
            st = b * 4 * beat + k * 2 * beat
            boom = osc("sine", 72.0, 0.3, bend=(72.0, 38.0))
            boom *= np.exp(-np.linspace(0, 8, len(boom)))
            impact = lp_fft(make_noise(0.3, seed_off=300 + b * 2 + k), 500.0)
            impact *= np.exp(-np.linspace(0, 14, len(impact)))
            tr.add(combine(boom, impact * 0.5), start=st, gain=0.30)

    # 失真踩镲 / 打击噪声
    for b in range(bars):
        for i in range(8):
            st = b * 4 * beat + i * beat / 2
            h = hp_fft(make_noise(0.06, seed_off=400 + b * 8 + i), 3000.0)
            h *= np.exp(-np.linspace(0, 16, len(h)))
            tr.add(h, start=st, gain=0.07)

    # 失谐锯齿主音：E 小调 + 小二度碰撞
    riff = [64, 67, 71, 74, 73, 71, 67, 64, 65, 67, 71, 76, 74, 71, 69, 67]
    step = beat / 2
    for b in range(bars):
        for i, m in enumerate(riff):
            st = b * 4 * beat + i * step
            v = osc("saw", midi(m), step * 0.8) + 0.6 * osc("saw", midi(m), step * 0.8, detune=4.0)
            v *= adsr(len(v), 0.005, 0.05, 0.7, 0.04)
            tr.add(lp_fft(v, 1900.0), start=st, gain=0.09)

    # 中段张力 riser
    riser_t = dur * 0.5
    riser = hp_fft(make_noise(2.0, seed_off=999), 400.0)
    riser *= np.linspace(0.0, 1.0, len(riser)) ** 2
    tr.add(riser, start=riser_t, gain=0.10)

    x = wrap_crossfade(tr.render(), 0.06)
    return master_fix(x, PEAK_TARGET)


# ===========================================================================
# SFX 合成（短音效：清晰瞬态、不刺耳）
# ===========================================================================

def sfx_ui_hover():
    v = osc("sine", 880.0, 0.06, bend=(880.0, 1174.0))
    v *= np.exp(-np.linspace(0, 14, len(v)))
    return v


def sfx_ui_click():
    a = osc("square", 1250.0, 0.035)
    a *= np.exp(-np.linspace(0, 22, len(a)))
    n = hp_fft(make_noise(0.02, seed_off=11), 3000.0)
    return combine(a, n * 0.4)


def sfx_ui_back():
    v = osc("sine", 620.0, 0.07, bend=(620.0, 392.0))
    v *= np.exp(-np.linspace(0, 12, len(v)))
    return v


def sfx_swing():
    dur = 0.20
    n = hp_fft(make_noise(dur, seed_off=21), 900.0)
    n *= np.sin(np.linspace(0, math.pi, len(n)))  # 扫频包络
    sw = osc("saw", 300.0, dur, bend=(300.0, 110.0))
    return lp_fft(n * 0.7 + sw * 0.3, 2400.0)


def sfx_bow_shoot():
    dur = 0.14
    twang = osc("sine", 220.0, dur, bend=(220.0, 85.0))
    twang *= np.exp(-np.linspace(0, 16, len(twang)))
    snap = hp_fft(make_noise(0.05, seed_off=22), 2500.0) * 0.5
    return combine(twang, snap)


def sfx_cast():
    dur = 0.38
    t = t_array(dur)
    v = np.zeros_like(t)
    for f in (420.0, 630.0, 840.0):
        v += osc("sine", f, dur, bend=(f, f * 2.4))
    v /= 3.0
    v *= adsr(len(v), 0.05, 0.1, 0.6, 0.15)
    return reverb_taps(v, taps=(0.09, 0.17), decay=0.3, mix=0.3)


def sfx_hit():
    dur = 0.12
    thump = osc("square", 150.0, dur, bend=(150.0, 90.0))
    thump *= np.exp(-np.linspace(0, 18, len(thump)))
    n = lp_fft(make_noise(dur, seed_off=31), 1800.0)
    n *= np.exp(-np.linspace(0, 20, len(n)))
    return thump * 0.7 + n * 0.5


def sfx_crit():
    dur = 0.22
    clank = osc("square", 920.0, dur) + 0.7 * osc("square", 1380.0, dur)
    clank *= np.exp(-np.linspace(0, 14, len(clank)))
    n = hp_fft(make_noise(dur, seed_off=32), 2000.0) * 0.5
    thump = osc("sine", 110.0, 0.1, bend=(110.0, 60.0))
    thump *= np.exp(-np.linspace(0, 16, len(thump)))
    return combine(clank * 0.6, n, thump)


def sfx_hero_hurt():
    dur = 0.25
    g = osc("saw", 180.0, dur, bend=(180.0, 85.0))
    g *= adsr(len(g), 0.01, 0.08, 0.5, 0.1)
    n = lp_fft(make_noise(dur, seed_off=41), 900.0) * 0.5
    return g + n


def sfx_hero_down():
    dur = 0.85
    t = t_array(dur)
    v = np.zeros_like(t)
    for i, f in enumerate((300.0, 220.0, 150.0, 90.0)):
        seg = osc("sine", f, 0.3, bend=(f, f * 0.7))
        seg *= np.exp(-np.linspace(0, 6, len(seg)))
        place(v, seg, i * 0.18)
    return reverb_taps(v, taps=(0.12, 0.25), decay=0.35, mix=0.3)


def sfx_coin():
    dur = 0.16
    v = np.zeros(int(dur * SR))
    a = osc("sine", 1568.0, 0.08)
    a *= np.exp(-np.linspace(0, 20, len(a)))
    b = osc("sine", 2093.0, 0.12)
    b *= np.exp(-np.linspace(0, 16, len(b)))
    place(v, a, 0.0)
    place(v, b, 0.06)
    return v


def sfx_exp_gain():
    dur = 0.18
    v = np.zeros(int(dur * SR))
    a = osc("sine", 660.0, 0.08)
    a *= np.exp(-np.linspace(0, 16, len(a)))
    b = osc("sine", 990.0, 0.1)
    b *= np.exp(-np.linspace(0, 14, len(b)))
    place(v, a, 0.0)
    place(v, b, 0.07)
    return v


def sfx_level_up():
    dur = 0.6
    notes = [72, 76, 79, 84]
    v = np.zeros(int(dur * SR))
    for i, m in enumerate(notes):
        st = i * 0.11
        seg = bell(midi(m), 0.35, gain=0.2)
        place(v, seg, st)
    return reverb_taps(v, taps=(0.08,), decay=0.3, mix=0.2)


def sfx_purchase():
    dur = 0.26
    v = np.zeros(int(dur * SR))
    a = osc("sine", 1046.5, 0.09)
    a *= np.exp(-np.linspace(0, 16, len(a)))
    b = osc("sine", 1318.5, 0.16)
    b *= np.exp(-np.linspace(0, 12, len(b)))
    coin = osc("sine", 1568.0, 0.06)
    coin *= np.exp(-np.linspace(0, 20, len(coin)))
    place(v, a, 0.0)
    place(v, b, 0.08)
    place(v, coin * 0.5, 0.0)
    return v


def sfx_build():
    dur = 0.45
    v = np.zeros(int(dur * SR))
    for i, st in enumerate((0.0, 0.18)):
        hammer = osc("sine", 180.0, 0.1, bend=(180.0, 120.0))
        hammer *= np.exp(-np.linspace(0, 16, len(hammer)))
        wood = lp_fft(make_noise(0.08, seed_off=51 + i), 800.0) * 0.5
        seg = combine(hammer, wood)
        place(v, seg, st)
    return v


def sfx_ascension():
    dur = 1.2
    t = t_array(dur)
    v = np.zeros_like(t)
    for m in (57, 60, 64, 69):
        v += osc("sine", midi(m), dur)
    v /= 4.0
    v *= adsr(len(v), 0.25, 0.3, 0.7, 0.4)
    shimmer = bell(midi(81), dur, gain=0.12)
    return reverb_taps(v + shimmer, taps=(0.15, 0.29), decay=0.4, mix=0.35)


def sfx_wave_start():
    dur = 0.85
    v = np.zeros(int(dur * SR))
    horn = osc("saw", midi(45), 0.5) + 0.5 * osc("saw", midi(52), 0.5)
    horn *= adsr(len(horn), 0.06, 0.1, 0.8, 0.2)
    v[:len(horn)] += horn
    hit = osc("sine", 90.0, 0.2, bend=(90.0, 50.0))
    hit *= np.exp(-np.linspace(0, 12, len(hit)))
    v[:len(hit)] += hit * 0.8
    return lp_fft(v, 1200.0)


def sfx_wave_clear():
    dur = 0.7
    notes = [69, 72, 76]
    v = np.zeros(int(dur * SR))
    for i, m in enumerate(notes):
        st = i * 0.14
        seg = bell(midi(m), 0.3, gain=0.18)
        place(v, seg, st)
    return v


def sfx_boss_teaser():
    dur = 1.8
    t = t_array(dur)
    drone = osc("sine", 55.0, dur) + 0.4 * osc("sine", 58.0, dur)
    drone *= np.clip(np.linspace(0.1, 1.0, len(drone)), 0, 1)
    v = drone
    # 两声心跳重击
    for st in (0.5, 1.1):
        boom = osc("sine", 70.0, 0.25, bend=(70.0, 36.0))
        boom *= np.exp(-np.linspace(0, 10, len(boom)))
        v[int(st * SR):int(st * SR) + len(boom)] += boom * 0.8
    cluster = osc("saw", midi(62), 0.5) + 0.6 * osc("saw", midi(63), 0.5)
    cluster *= adsr(len(cluster), 0.2, 0.1, 0.5, 0.2)
    v[-len(cluster):] += cluster * 0.3
    return reverb_taps(lp_fft(v, 600.0), taps=(0.2,), decay=0.4, mix=0.3)


def sfx_enemy_death():
    dur = 0.35
    v = osc("square", 400.0, dur, bend=(400.0, 70.0))
    v *= np.exp(-np.linspace(0, 8, len(v)))
    n = lp_fft(make_noise(dur, seed_off=61), 1200.0)
    n *= np.exp(-np.linspace(0, 10, len(n)))
    return v * 0.6 + n * 0.5


def sfx_charge():
    dur = 0.5
    n = hp_fft(make_noise(dur, seed_off=71), 500.0)
    sweep = np.linspace(0.2, 1.0, len(n))
    return n * sweep * np.sin(np.linspace(0, math.pi, len(n)))


def sfx_self_destruct():
    dur = 0.7
    build = lp_fft(make_noise(0.35, seed_off=81), 1000.0)
    build *= np.linspace(0.1, 1.0, len(build))
    boom = osc("sine", 65.0, 0.35, bend=(65.0, 35.0))
    boom *= np.exp(-np.linspace(0, 9, len(boom)))
    blast = lp_fft(make_noise(0.35, seed_off=82), 900.0)
    blast *= np.exp(-np.linspace(0, 8, len(blast)))
    v = np.zeros(int(dur * SR))
    v[:len(build)] += build * 0.5
    v[int(0.35 * SR):int(0.35 * SR) + len(boom)] += boom
    v[int(0.35 * SR):int(0.35 * SR) + len(blast)] += blast * 0.7
    return v


def sfx_heal():
    dur = 0.8
    notes = [65, 69, 72, 76]
    v = np.zeros(int(dur * SR))
    for i, m in enumerate(notes):
        st = i * 0.12
        seg = pluck(midi(m), 0.5, gain=0.14)
        place(v, seg, st)
    pad = warm_pad([midi(57), midi(60)], dur, gain=0.08, cutoff=1400.0)
    return reverb_taps(v + pad, taps=(0.1,), decay=0.3, mix=0.25)


def sfx_summon():
    dur = 0.65
    riser = hp_fft(make_noise(dur, seed_off=91), 300.0)
    riser *= np.linspace(0.0, 1.0, len(riser)) ** 2
    gong = osc("sine", 196.0, 0.4) * np.exp(-np.linspace(0, 5, int(0.4 * SR)))
    v = riser * 0.5
    v[-len(gong):] += gong * 0.6
    return reverb_taps(v, taps=(0.13, 0.24), decay=0.35, mix=0.3)


def sfx_commander_deploy():
    dur = 0.5
    pulse = osc("square", 110.0, dur, bend=(110.0, 82.0))
    pulse *= adsr(len(pulse), 0.02, 0.1, 0.5, 0.2)
    echo = reverb_taps(pulse, taps=(0.12, 0.27), decay=0.3, mix=0.3)
    marker = osc("sine", 520.0, 0.08) * np.exp(-np.linspace(0, 16, int(0.08 * SR)))
    v = echo
    v[:len(marker)] += marker * 0.4
    return lp_fft(v, 1000.0)


def sfx_commander_fury():
    dur = 0.9
    v = np.zeros(int(dur * SR))
    for m in (40, 43, 46):
        v += osc("saw", midi(m), dur, bend=(midi(m), midi(m) * 1.3))
    v /= 3.0
    v *= adsr(len(v), 0.15, 0.2, 0.7, 0.3)
    n = hp_fft(make_noise(dur, seed_off=101), 1500.0) * 0.4
    return lp_fft(v + n, 1600.0)


def sfx_victory():
    dur = 1.6
    notes = [65, 69, 72, 76, 79, 84]
    v = np.zeros(int(dur * SR))
    for i, m in enumerate(notes):
        st = i * 0.16
        seg = bell(midi(m), 0.6, gain=0.18)
        place(v, seg, st)
    pad = warm_pad([midi(57), midi(60), midi(64)], dur, gain=0.1, cutoff=1200.0)
    return reverb_taps(v + pad, taps=(0.12, 0.22), decay=0.35, mix=0.25)


def sfx_defeat():
    dur = 1.6
    notes = [57, 53, 50, 45]
    v = np.zeros(int(dur * SR))
    for i, m in enumerate(notes):
        st = i * 0.32
        seg = osc("sine", midi(m), 0.5, bend=(midi(m), midi(m) * 0.92))
        seg *= np.exp(-np.linspace(0, 4, len(seg)))
        v[int(st * SR):int(st * SR) + len(seg)] += seg
    pad = warm_pad([midi(45), midi(52)], dur, gain=0.08, cutoff=600.0)
    return reverb_taps(v + pad, taps=(0.18,), decay=0.4, mix=0.3)


# ---------------------------------------------------------------------------
# 资产注册表：key -> (builder, type, category, loop, volume, 中文名/用途)
# ---------------------------------------------------------------------------

ASSETS = [
    # BGM
    ("bgm_main_menu", bgm_main_menu, "bgm", "menu", True, 0.55, "主菜单 · 冷蓝深渊"),
    ("bgm_combat", bgm_combat, "bgm", "combat", True, 0.60, "普通战斗"),
    ("bgm_camp", bgm_camp, "bgm", "camp", True, 0.55, "休息营地 · 暖橙余辉"),
    ("bgm_boss", bgm_boss, "bgm", "boss", True, 0.62, "Boss 战"),
    # UI
    ("sfx_ui_hover", sfx_ui_hover, "sfx", "ui", False, 0.35, "UI 悬停"),
    ("sfx_ui_click", sfx_ui_click, "sfx", "ui", False, 0.45, "UI 点击/确认"),
    ("sfx_ui_back", sfx_ui_back, "sfx", "ui", False, 0.38, "UI 返回/取消"),
    # 战斗
    ("sfx_swing", sfx_swing, "sfx", "combat", False, 0.60, "近战挥砍"),
    ("sfx_bow_shoot", sfx_bow_shoot, "sfx", "combat", False, 0.55, "弓箭发射"),
    ("sfx_cast", sfx_cast, "sfx", "combat", False, 0.55, "法术施放"),
    ("sfx_hit", sfx_hit, "sfx", "combat", False, 0.65, "普通命中"),
    ("sfx_crit", sfx_crit, "sfx", "combat", False, 0.70, "暴击命中"),
    ("sfx_hero_hurt", sfx_hero_hurt, "sfx", "hero", False, 0.60, "英雄受击"),
    ("sfx_hero_down", sfx_hero_down, "sfx", "hero", False, 0.55, "英雄倒地/溃散"),
    # 掉落与成长
    ("sfx_coin", sfx_coin, "sfx", "loot", False, 0.50, "拾取金币"),
    ("sfx_exp_gain", sfx_exp_gain, "sfx", "loot", False, 0.45, "获得经验"),
    ("sfx_level_up", sfx_level_up, "sfx", "progression", False, 0.55, "等级提升"),
    ("sfx_purchase", sfx_purchase, "sfx", "camp", False, 0.50, "商店购买"),
    ("sfx_build", sfx_build, "sfx", "camp", False, 0.55, "营地建筑建造"),
    ("sfx_ascension", sfx_ascension, "sfx", "progression", False, 0.55, "转职完成"),
    # 波次
    ("sfx_wave_start", sfx_wave_start, "sfx", "wave", False, 0.60, "波次开始"),
    ("sfx_wave_clear", sfx_wave_clear, "sfx", "wave", False, 0.55, "波次完成"),
    ("sfx_boss_teaser", sfx_boss_teaser, "sfx", "boss", False, 0.60, "Boss 预告转场"),
    # 怪物
    ("sfx_enemy_death", sfx_enemy_death, "sfx", "enemy", False, 0.55, "普通怪物死亡"),
    ("sfx_charge", sfx_charge, "sfx", "enemy", False, 0.55, "獠兽/狂狼冲锋"),
    ("sfx_self_destruct", sfx_self_destruct, "sfx", "enemy", False, 0.60, "孢子虫自爆"),
    ("sfx_heal", sfx_heal, "sfx", "support", False, 0.50, "治疗生效"),
    ("sfx_summon", sfx_summon, "sfx", "enemy", False, 0.55, "召唤影蚀体"),
    # 指挥官
    ("sfx_commander_deploy", sfx_commander_deploy, "sfx", "commander", False, 0.55, "代理布阵/集结点"),
    ("sfx_commander_fury", sfx_commander_fury, "sfx", "commander", False, 0.60, "代理深渊之怒狂暴"),
    # 结算
    ("sfx_victory", sfx_victory, "sfx", "outcome", False, 0.55, "英雄胜利"),
    ("sfx_defeat", sfx_defeat, "sfx", "outcome", False, 0.55, "全队阵亡/失败"),
]


# ---------------------------------------------------------------------------
# 写文件
# ---------------------------------------------------------------------------

def write_wav(path, x, stereo=False, loop_fade=False):
    x = master_fix(np.asarray(x, dtype=np.float64))
    if loop_fade:
        z = max(1, int(0.015 * SR))
        fade_in = np.linspace(0.0, 1.0, z)
        fade_out = np.linspace(1.0, 0.0, z)
    if stereo:
        left = x.copy()
        delay = int(0.012 * SR)
        right = np.zeros_like(x)
        right[delay:] = x[:-delay]
        if loop_fade:
            left[:z] *= fade_in
            left[-z:] *= fade_out
            right[:z] *= fade_in
            right[-z:] *= fade_out
        data = np.stack([left, right], axis=1)
    else:
        if loop_fade:
            x[:z] *= fade_in
            x[-z:] *= fade_out
        data = x.reshape(-1, 1)
    data = np.clip(data, -0.99, 0.99)
    pcm = (data * 32767.0).round().astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(pcm.shape[1])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    return pcm


def encode_ogg(wav_path, ogg_path):
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", wav_path, "-c:a", "libvorbis", "-q:a", "4", ogg_path,
    ]
    subprocess.run(cmd, check=True, capture_output=True)


def read_wav_info(path):
    with wave.open(path, "rb") as w:
        n = w.getnframes()
        sr = w.getframerate()
        ch = w.getnchannels()
        sw = w.getsampwidth()
        raw = w.readframes(n)
    import numpy as np
    pcm = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    peak = float(np.max(np.abs(pcm))) if len(pcm) else 0.0
    return {
        "channels": ch,
        "sampleWidth": sw,
        "sampleRate": sr,
        "frames": n,
        "durationMs": round(n / sr * 1000),
        "peak": round(peak, 4),
        "nonEmpty": n > 0 and os.path.getsize(path) > 0,
    }


def main():
    use_ogg = "--no-ogg" not in sys.argv
    os.makedirs(AUDIO_DIR, exist_ok=True)

    manifest = []
    report = {"seed": SEED, "sampleRate": SR, "assets": []}

    for key, builder, atype, category, loop, volume, label in ASSETS:
        x = builder()
        wav_name = f"{key}.wav"
        wav_path = os.path.join(AUDIO_DIR, wav_name)
        stereo = atype == "bgm"
        write_wav(wav_path, x, stereo=stereo, loop_fade=stereo)

        entry = {
            "key": key,
            "url": f"audio/{wav_name}",
            "type": atype,
            "category": category,
            "loop": bool(loop),
            "volume": volume,
            "durationMs": 0,
            "label": label,
        }

        info = read_wav_info(wav_path)
        entry["durationMs"] = info["durationMs"]

        if use_ogg:
            ogg_name = f"{key}.ogg"
            ogg_path = os.path.join(AUDIO_DIR, ogg_name)
            encode_ogg(wav_path, ogg_path)
            entry["oggUrl"] = f"audio/{ogg_name}"

        # 校验断言
        assert info["nonEmpty"], f"{key}: WAV 为空"
        assert info["sampleRate"] == SR, f"{key}: 采样率错误 {info['sampleRate']}"
        assert info["sampleWidth"] == 2, f"{key}: 非 16-bit"
        assert info["peak"] <= PEAK_LIMIT, f"{key}: 峰值超限 {info['peak']}"

        manifest.append(entry)
        report["assets"].append({"key": key, **info, "file": wav_name})
        print(f"[ok] {key:28s} {info['durationMs']:5d} ms  peak={info['peak']:.3f}  {label}")

    manifest_path = os.path.join(AUDIO_DIR, "audio-manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump({"version": 1, "sampleRate": SR, "assets": manifest}, f,
                  ensure_ascii=False, indent=2)

    # 清单自校验：URL 存在、时长一致、key 唯一
    keys = [e["key"] for e in manifest]
    assert len(keys) == len(set(keys)), "manifest key 重复"
    for e in manifest:
        p = os.path.join(AUDIO_DIR, os.path.basename(e["url"]))
        assert os.path.isfile(p), f"清单文件缺失: {e['url']}"
        assert e["durationMs"] > 0

    reportPath = os.path.join(SCRIPT_DIR, "validation-report.json")
    with open(reportPath, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    print("\n=== 汇总 ===")
    print(f"资产数量: {len(manifest)}（BGM {sum(e['type']=='bgm' for e in manifest)} / "
          f"SFX {sum(e['type']=='sfx' for e in manifest)}）")
    print(f"清单: {manifest_path}")
    print(f"校验报告: {reportPath}")
    print(f"峰值上限: {PEAK_LIMIT}（全部通过）")


if __name__ == "__main__":
    main()
