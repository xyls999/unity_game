"""Fetch the cited CC0/ISC asset sources used by Act One. Requires requests and Pillow."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from io import BytesIO
import hashlib
import zipfile
import requests
from PIL import Image

PUBLIC = Path(__file__).resolve().parents[1] / 'apps/client/public'
TEXTURES = ('forest_floor','seaworn_stone_tiles','volcanic_rock_tiles','monastery_stone_floor','mixed_stone_tiles')
MODELS = ('coast_rocks_02','tree_stump_01','barrel_stove','moon_rock_03','large_iron_gate')


def fetch(url):
    reply=requests.get(url,timeout=30);reply.raise_for_status();return reply.content


def save(file, record):
    if file.exists() and hashlib.md5(file.read_bytes()).hexdigest()==record.get('md5'):return
    data=fetch(record['url'])
    if record.get('md5') and hashlib.md5(data).hexdigest()!=record['md5']:raise ValueError('Checksum mismatch: '+str(file))
    file.parent.mkdir(parents=True,exist_ok=True);file.write_bytes(data)


def poly(job):
    name,kind=job
    data=requests.get('https://api.polyhaven.com/files/'+name,timeout=15).json()
    if kind=='tex':
        for tag in ('Diffuse','nor_gl','arm'):
            save(PUBLIC/'models'/'terrain'/name/(tag+'.jpg'),data[tag]['1k']['jpg'])
    else:
        base=PUBLIC/'models'/'scans'/name
        item=data['gltf']['1k']['gltf'];save(base/(name+'.gltf'),item)
        for rel,record in item['include'].items():save(base/rel,record)
    print('Poly Haven CC0:',name,flush=True)


def icons():
    out=PUBLIC/'ui/glyphs';out.mkdir(parents=True,exist_ok=True)
    base='https://raw.githubusercontent.com/lucide-icons/lucide/0.468.0/'
    for n in ('swords','target','sparkles','flame','moon','ghost'):
        data=fetch(base+'icons/'+n+'.svg').decode().replace('currentColor','#ddc899')
        (out/(n+'.svg')).write_text(data,encoding='utf8')
    (out/'LUCIDE-LICENSE.txt').write_bytes(fetch(base+'LICENSE'))


def motes():
    url='https://kenney.nl/media/pages/assets/particle-pack/f8fe0f8cb8-1677578741/kenney_particle-pack.zip'
    try:data=fetch(url)
    except requests.RequestException:
        data=fetch('https://codeload.github.com/Calinou/kenney-particle-pack/zip/refs/heads/master')
    z=zipfile.ZipFile(BytesIO(data))
    out=PUBLIC/'vfx/kenney';out.mkdir(parents=True,exist_ok=True)
    for name in ('spark_01','smoke_02','light_01'):
        found=next(p for p in z.namelist() if p.lower().endswith('/'+name+'.png'))
        im=Image.open(BytesIO(z.read(found))).convert('RGBA');im.thumbnail((128,128));im.save(out/(name+'.webp'),quality=91)
    license_file=next(p for p in z.namelist() if Path(p).name.lower() in {'license.txt','license.md','license'})
    (out/'KENNEY-LICENSE.txt').write_bytes(z.read(license_file))


if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(poly,[(k,'tex') for k in TEXTURES]+[(k,'model') for k in MODELS]))
    icons()
    motes()
