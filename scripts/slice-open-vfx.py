"""Slice authentic CC BY 4.0 pixel VFX spritesheets from RagnaPixel Studio into animation frames."""
from pathlib import Path
from PIL import Image

SRC = Path(__file__).resolve().parents[1] / 'assets/vfx/ragnapixel_particle_fx/spritesheets'
OUT = Path(__file__).resolve().parents[1] / 'apps/client/public/vfx/pixel'
OUT.mkdir(parents=True, exist_ok=True)

def slice_sheet(sheet_name, frame_w, frame_h, out_prefix, max_frames=6):
    path = SRC / sheet_name
    if not path.exists():
        print('Not found:', path)
        return
    im = Image.open(path)
    cols = im.width // frame_w
    rows = im.height // frame_h
    count = 0
    for r in range(rows):
        for c in range(cols):
            box = (c * frame_w, r * frame_h, (c + 1) * frame_w, (r + 1) * frame_h)
            frame = im.crop(box)
            if frame.getbbox(): # Skip completely empty frames
                frame.save(OUT / f'{out_prefix}_{count}.png')
                count += 1
                if count >= max_frames:
                    print(f'Sliced {count} frames for {out_prefix}')
                    return

if __name__ == '__main__':
    # 1. Sparks / Impact (96x96)
    slice_sheet('Sparks-Sheet.png', 96, 96, 'spark', 6)
    # 2. Electric (96x96)
    slice_sheet('Eletric A-Sheet.png', 96, 96, 'electric', 5)
    # 3. Fire / Burst (96x96)
    slice_sheet('Fire+Sparks-Sheet.png', 96, 96, 'fire', 6)
    # 4. Splatter / Acid (150x150)
    slice_sheet('Splatter-Sheet.png', 150, 150, 'splatter', 6)
