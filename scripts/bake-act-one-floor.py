"""Reduce CC0 photo-scans to coarse indexed terrain for the 2D mode, not a tint on the same tile."""
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps

ROOT=Path(__file__).resolve().parents[1]/'apps/client/public'
THEMES={
 'mire':('seaworn_stone_tiles',('#263b36','#6d8871')),
 'briar':('forest_floor',('#283326','#777554')),
 'forge':('volcanic_rock_tiles',('#27232a','#9a6d5b')),
 'crown':('mixed_stone_tiles',('#272838','#756d81')),
}
out=ROOT/'sprites/act-one';out.mkdir(parents=True,exist_ok=True)
for name,(source,palette) in THEMES.items():
 im=Image.open(ROOT/'models'/'terrain'/source/'Diffuse.jpg').convert('L').resize((96,96),Image.Resampling.LANCZOS)
 im=ImageOps.autocontrast(im.filter(ImageFilter.GaussianBlur(1.1)),cutoff=(5,4))
 im=im.point(lambda value: round(65+value*.55))
 im=ImageOps.colorize(im,*palette).quantize(colors=12)
 im.save(out/('floor-'+name+'.png'))
 print(source,'→',name)
