"""Bake iconic pixelated crescent slash wave animation frames.
Replaces plain geometric canvas arcs with authentic pixel blade waves.
"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / 'apps/client/public/sprites/act-one'
OUT.mkdir(parents=True, exist_ok=True)

# 4-frame crescent slash wave (Width: 96, Height: 64)
# Colors: White core (#ffffff), Amber energy (#f5c368), Orange outer edge (#d97736), Deep glow (#8a3b14)
W, H = 96, 64

def make_slash_frame(stage):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    
    cx, cy = 24, 32
    if stage == 0:
        # Frame 0: Quick sharp crescent ignition
        # Outer orange
        d.chord([cx - 10, cy - 24, cx + 38, cy + 24], -70, 70, fill='#d97736')
        d.ellipse([cx - 20, cy - 20, cx + 24, cy + 20], fill=(0, 0, 0, 0))
        # Inner amber
        d.chord([cx - 6, cy - 21, cx + 34, cy + 21], -65, 65, fill='#f5c368')
        d.ellipse([cx - 16, cy - 18, cx + 22, cy + 18], fill=(0, 0, 0, 0))
        # White blade edge
        d.chord([cx - 2, cy - 18, cx + 30, cy + 18], -55, 55, fill='#ffffff')
        d.ellipse([cx - 12, cy - 15, cx + 20, cy + 15], fill=(0, 0, 0, 0))
    elif stage == 1:
        # Frame 1: Full-force sweeping wide crescent wave
        # Outer deep glow & orange teeth
        d.chord([cx - 6, cy - 31, cx + 64, cy + 31], -80, 80, fill='#d97736')
        d.ellipse([cx - 22, cy - 26, cx + 42, cy + 26], fill=(0, 0, 0, 0))
        # Inner brilliant amber
        d.chord([cx - 2, cy - 28, cx + 58, cy + 28], -75, 75, fill='#f5c368')
        d.ellipse([cx - 18, cy - 23, cx + 38, cy + 23], fill=(0, 0, 0, 0))
        # Razor white core
        d.chord([cx + 3, cy - 24, cx + 52, cy + 24], -68, 68, fill='#ffffff')
        d.ellipse([cx - 12, cy - 19, cx + 34, cy + 19], fill=(0, 0, 0, 0))
        # Energy trail particles
        for px, py in [(cx + 20, cy - 22), (cx + 48, cy - 14), (cx + 52, cy + 12), (cx + 24, cy + 22)]:
            d.rectangle([px, py, px + 2, py + 2], fill='#f5c368')
    elif stage == 2:
        # Frame 2: Expanded cutting wave crest with fading trail
        d.chord([cx + 4, cy - 30, cx + 68, cy + 30], -75, 75, fill='#c46a2a')
        d.ellipse([cx - 10, cy - 25, cx + 48, cy + 25], fill=(0, 0, 0, 0))
        # Amber core
        d.chord([cx + 8, cy - 26, cx + 64, cy + 26], -68, 68, fill='#f5c368')
        d.ellipse([cx - 6, cy - 21, cx + 46, cy + 21], fill=(0, 0, 0, 0))
        # Core highlights
        d.chord([cx + 14, cy - 20, cx + 58, cy + 20], -55, 55, fill='#fff4d4')
        d.ellipse([cx - 2, cy - 16, cx + 42, cy + 16], fill=(0, 0, 0, 0))
        for px, py in [(cx + 34, cy - 24), (cx + 56, cy - 8), (cx + 58, cy + 6), (cx + 36, cy + 24), (cx + 18, cy - 16)]:
            d.rectangle([px, py, px + 3, py + 2], fill='#f5c368')
    else:
        # Frame 3: Dispersing energy dissipating into spark particles
        for px, py, s, c in [
            (cx + 38, cy - 22, 3, '#d97736'),
            (cx + 46, cy - 16, 2, '#f5c368'),
            (cx + 54, cy - 10, 4, '#fff2c6'),
            (cx + 58, cy, 4, '#fff2c6'),
            (cx + 54, cy + 10, 3, '#f5c368'),
            (cx + 44, cy + 18, 3, '#d97736'),
            (cx + 32, cy + 22, 2, '#d97736'),
            (cx + 28, cy - 18, 2, '#8a3b14'),
        ]:
            d.rectangle([px, py, px + s, py + s], fill=c)
    
    return im

for i in range(4):
    frame = make_slash_frame(i)
    path = OUT / f'slash_wave_{i}.png'
    frame.save(path)
    print('Baked', path.name)
