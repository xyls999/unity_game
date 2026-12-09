"""Convert the bundled CC0 Poly Haven scans into oriented, textured 3D Gaussian splats.

Requires Pillow and NumPy. This is mesh-surface conversion, not image-trained 3DGS.
Output uses the 32-byte .splat record format (xyz, scale, RGBA, wxyz rotation).
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'apps/client/public/models'
RNG = np.random.default_rng(773)


def bake(name, count, output, mesh_index=0):
    folder = ROOT / 'scans' / name
    gltf = json.loads((folder / (name + '.gltf')).read_text())
    data = (folder / gltf['buffers'][0]['uri']).read_bytes()

    def accessor(index):
        acc = gltf['accessors'][index]
        view = gltf['bufferViews'][acc['bufferView']]
        dtype = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[acc['componentType']]
        width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[acc['type']]
        offset = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
        return np.frombuffer(data, dtype, acc['count'] * width, offset).reshape(-1, width)

    p = gltf['meshes'][mesh_index]['primitives'][0]
    ix = accessor(p['indices']).reshape(-1, 3)
    verts = accessor(p['attributes']['POSITION'])
    triangle = verts[ix]
    t0, t1, t2 = triangle.transpose(1, 0, 2)
    area = .5 * np.linalg.norm(np.cross(t1 - t0, t2 - t0), axis=1)
    idx = ix[RNG.choice(len(ix), count, p=area/area.sum())]
    u, v = RNG.random((2, count))
    u = np.sqrt(u)
    weights = np.array([1-u, u*(1-v), u*v]).T[..., None]
    xyz = np.sum(verts[idx] * weights, axis=1)
    normal = np.sum(accessor(p['attributes']['NORMAL'])[idx] * weights, axis=1)
    normal /= np.maximum(1e-6, np.linalg.norm(normal, axis=1, keepdims=True))
    uv = np.sum(accessor(p['attributes']['TEXCOORD_0'])[idx] * weights, axis=1)
    path = next(folder.glob('textures/*_diff_1k.jpg'))
    tex = np.asarray(Image.open(path).convert('RGB'), dtype=np.float32) / 255
    h, w, _ = tex.shape
    rgb = tex[(uv[:, 1] % 1 * (h-1)).astype(int), (uv[:, 0] % 1 * (w-1)).astype(int)]
    # Encode scene-matched cool sky and faint warm bounce into this static decoration.
    light = np.maximum(0, normal @ np.array([-.42, .78, .48]))[:, None]
    rgb = np.clip((rgb ** 1.35) * (.65+light*.60) * np.array([.78,.94,1.12]) + [.012,.020,.029], 0, 1)
    # Unit quaternion rotating +Z into the sampled surface normal.
    quat = np.column_stack([1+normal[:, 2], -normal[:, 1], normal[:, 0], np.zeros(count)])
    bad = np.linalg.norm(quat,axis=1)<1e-5
    quat[bad] = [0,1,0,0]
    quat /= np.linalg.norm(quat, axis=1, keepdims=True)
    size = np.sqrt(area.sum()/count) * .88
    xyz[:, 0] -= (verts[:, 0].min()+verts[:, 0].max())*.5
    xyz[:, 1] -= verts[:, 1].min()
    xyz[:, 2] -= (verts[:, 2].min()+verts[:, 2].max())*.5
    blob = np.zeros(count, dtype=[('pos','<f4',3),('scale','<f4',3),('rgba','u1',4),('rot','u1',4)])
    blob['pos'] = xyz
    blob['scale'] = [size,size,size*.32]
    blob['rgba'][:, :3] = np.round(rgb*255).astype('u1')
    blob['rgba'][:, 3] = 216
    blob['rot'] = np.clip(np.rint(quat*128+128),0,255).astype('u1')
    dest = ROOT / 'splats' / (output+'.splat')
    dest.parent.mkdir(exist_ok=True)
    blob.tofile(dest)
    print(f'{output}: {len(blob)} oriented splats, {dest.stat().st_size} bytes')


if __name__ == '__main__':
    bake('gothic_statue', 13800, 'weathered-effigy')
    bake('rock_moss_set_01', 12600, 'moss-boulder')
    bake('dead_tree_trunk_02', 10800, 'buried-timber')