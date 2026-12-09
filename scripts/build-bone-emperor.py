"""Bake dedicated Primordial Bone Emperor sprite for Wave 10."""
from pathlib import Path
from PIL import Image, ImageColor

OUT = Path(__file__).resolve().parents[1] / 'apps/client/public/sprites/act-one'
P = {
    '.': (0, 0, 0, 0),
    '@': '#0d121a', # Dark obsidian outline
    'b': '#2b1b22', # Dark royal mantle
    'r': '#691e2b', # Imperial crimson
    'R': '#a12b3e', # Brilliant imperial red
    'g': '#7a5a22', # Dark gold
    'G': '#c49a37', # Imperial gold
    'Y': '#fce38a', # Royal shining crown gold
    's': '#4a4843', # Ancient bone shadow
    'w': '#b8b29c', # Bone white
    'W': '#f7f3dc', # Pale emperor skull
    'e': '#ff3838', # Glowing scarlet eyes
}

emperor = [
    '...@G@.@YG@.@G@.....',
    '..@YGG@GYYG@GGY@....',
    '..@YYGGYYYYGGYY@....',
    '..@YGGGGGGGGGGY@....',
    '...@YYYYYYYYYY@.....',
    '....@wwWwwWww@......',
    '...@w@wWe@WeW@......',
    '...@wewWe@WeW@......',
    '....@WWWWsWW@...@G@.',
    '....@swwWwws@...@Y@.',
    '..@@r@swwws@r@@.@g@.',
    '.@RRrGGGGGGGrRR@@g@.',
    '@rRsw@WWWW@wsRr@@G@.',
    '@Rrsw@w@@w@wsrr@.@g@',
    '@Rr@sw@@@@ws@rr@.@g@',
    '@Rrsw@WWWW@wsrr@.@g@',
    '@rb@sGGGGGGs@br@.@g@',
    '@rb@@w@@@@w@@br@.@@.',
    '@r@ws@swws@sw@r@....',
    '@b@w@.@ww@.@w@b@....',
    '@b@w@.@ww@.@w@b@....',
    '@bb@@.@@@@.@@bb@....',
    '.@@s@.@@@@.@s@@.....',
    '..@w@......@w@......',
    '..@@@......@@@......',
]

im = Image.new('RGBA', (max(map(len, emperor)), len(emperor)))
for y, row in enumerate(emperor):
    for x, c in enumerate(row):
        col = P.get(c, P['s'])
        im.putpixel((x, y), ImageColor.getcolor(col, 'RGBA') if isinstance(col, str) else col)

im.save(OUT / 'bone-emperor.png')
print('Baked bone-emperor.png successfully.')
