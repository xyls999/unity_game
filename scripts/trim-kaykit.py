"""Compact the bundled KayKit GLBs to the animation clips used by ActorRig."""
import json
import struct
from pathlib import Path

CLIPS = {'Idle', 'Running_A', 'Death_A', '1H_Melee_Attack_Chop', '1H_Ranged_Shoot', 'Spellcast_Shoot', 'Hit_A'}


def trim(path):
    data = path.read_bytes()
    size, = struct.unpack_from('<I', data, 12)
    doc = json.loads(data[20:20 + size]); binary = data[28 + size:]
    doc['animations'] = [a for a in doc['animations'] if a['name'] in CLIPS]
    refs = []
    for mesh in doc['meshes']:
        for p in mesh['primitives']:
            refs.extend((p['attributes'], key) for key in p['attributes'])
            if 'indices' in p: refs.append((p, 'indices'))
    refs.extend((s, 'inverseBindMatrices') for s in doc['skins'])
    for a in doc['animations']:
        refs.extend((s, k) for s in a['samplers'] for k in ('input', 'output'))
    def restrict(table, refs):
        keep = sorted({obj[k] for obj, k in refs}); ids = {v: i for i, v in enumerate(keep)}
        doc[table] = [doc[table][i] for i in keep]
        for obj, k in refs: obj[k] = ids[obj[k]]
    restrict('accessors', refs)
    restrict('bufferViews', [(x, 'bufferView') for x in doc['accessors'] + doc['images']])
    out = bytearray()
    for view in doc['bufferViews']:
        start = view.get('byteOffset', 0); view['byteOffset'] = len(out)
        out.extend(binary[start:start + view['byteLength']]); out.extend(b'\0' * (-len(out) % 4))
    doc['buffers'][0]['byteLength'] = len(out)
    text = json.dumps(doc, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(text) + len(out), len(text), b'JSON') + text + struct.pack('<I4s', len(out), b'BIN\0') + out)
    print(path.name, len(data), '->', path.stat().st_size)


if __name__ == '__main__':
    for file in (Path(__file__).resolve().parents[1] / 'apps/client/public/models').glob('*.glb'): trim(file)
