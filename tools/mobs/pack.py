"""
Makes the game's models smaller to download, changing nothing you can see:

    python tools/mobs/pack.py public/models/*.glb

  - the boxes of a bone become one mesh (the game merges them on loading anyway)
  - the walk cycle goes: the game moves the bones itself (src/render/Models.js)
  - normals and texture coordinates take 4 bytes each (KHR_mesh_quantization)
  - the two pictures are stored with a palette, every pixel the same
Run again on a packed file it changes nothing. lib.py runs it on every export.
"""
import io, json, struct, sys
from PIL import Image

SIZE = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
CODE = {5120: 'b', 5121: 'B', 5122: 'h', 5123: 'H', 5125: 'I', 5126: 'f'}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def png(data):
    """The same pixels, with a palette when there are 256 colours or fewer."""
    im = Image.open(io.BytesIO(data)).convert('RGBA')
    px = list(zip(*[iter(im.tobytes())] * 4))
    seen = {c: i for i, c in enumerate(sorted(set(px), key=lambda c: c[3]))}     # clear ones first: a short tRNS
    if len(seen) > 256: return data
    out = Image.new('P', im.size)
    out.putpalette([v for c in seen for v in c[:3]])
    out.putdata([seen[c] for c in px])
    clear = bytes(c[3] for c in seen if c[3] < 255)
    buf = io.BytesIO()
    out.save(buf, 'PNG', optimize=True, bits=next(b for b in (1, 2, 4, 8) if len(seen) <= 1 << b), **({'transparency': clear} if clear else {}))
    back = list(zip(*[iter(Image.open(io.BytesIO(buf.getvalue())).convert("RGBA").tobytes())] * 4))
    assert back == px, 'a pixel changed'
    return min(buf.getvalue(), data, key=len)


def pack(path):
    raw = open(path, 'rb').read()
    n = struct.unpack_from('<I', raw, 12)[0]
    doc, blob = json.loads(raw[20:20 + n]), raw[28 + n:]

    def read(i):
        a = doc['accessors'][i]
        v = doc['bufferViews'][a['bufferView']]
        w, s = WIDE[a['type']], SIZE[a['componentType']]
        at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        step = v.get('byteStride', w * s)
        rows = [struct.unpack_from(f"<{w}{CODE[a['componentType']]}", blob, at + k * step) for k in range(a['count'])]
        if a.get('normalized'):
            top = {5120: 127, 5123: 65535}[a['componentType']]
            rows = [tuple(c / top for c in r) for r in rows]
        return rows

    views, accs, data = [], [], bytearray()
    def view(b, **more):
        views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(b), **more))
        data.extend(b + b'\0' * (-len(b) % 4))
        return len(views) - 1
    def acc(**a):
        accs.append(a)
        return len(accs) - 1

    # --- one mesh a bone
    nodes, meshes = doc['nodes'], []
    plain = lambda k: set(k) <= {'mesh', 'name'} or all(k.get(f, d) == d for f, d in (('translation', [0, 0, 0]), ('rotation', [0, 0, 0, 1]), ('scale', [1, 1, 1]))) and 'children' not in k and 'matrix' not in k
    gone = set()
    for node in nodes:
        kids = [c for c in node.get('children', []) if 'mesh' in nodes[c] and plain(nodes[c])]
        if not kids: continue
        prims = [p for c in kids for p in doc['meshes'][nodes[c]['mesh']]['primitives']]
        if len({p.get('material') for p in prims}) != 1: raise SystemExit(f'{path}: two materials on one bone')
        pos, nor, uv, idx = [], [], [], []
        for p in prims:
            base = len(pos)
            pos += read(p['attributes']['POSITION']); nor += read(p['attributes']['NORMAL']); uv += read(p['attributes']['TEXCOORD_0'])
            idx += [base + r[0] for r in read(p['indices'])]
        clamp = lambda v, lo, hi: max(lo, min(hi, v))
        P = acc(bufferView=view(struct.pack(f'<{len(pos) * 3}f', *(c for r in pos for c in r)), target=34962), componentType=5126, count=len(pos), type='VEC3',
                min=[min(r[k] for r in pos) for k in range(3)], max=[max(r[k] for r in pos) for k in range(3)])
        N = acc(bufferView=view(struct.pack(f'<{len(nor) * 4}b', *(c for r in nor for c in (*(clamp(round(v * 127), -127, 127) for v in r), 0))), target=34962, byteStride=4), componentType=5120, normalized=True, count=len(nor), type='VEC3')
        U = acc(bufferView=view(struct.pack(f'<{len(uv) * 2}H', *(clamp(round(c * 65535), 0, 65535) for r in uv for c in r)), target=34962), componentType=5123, normalized=True, count=len(uv), type='VEC2')
        big = len(pos) > 65535
        I = acc(bufferView=view(struct.pack(f"<{len(idx)}{'I' if big else 'H'}", *idx), target=34963), componentType=5125 if big else 5123, count=len(idx), type='SCALAR')
        keep = kids[0]
        meshes.append(dict(name=nodes[keep].get('name', 'mesh'), primitives=[dict(attributes=dict(POSITION=P, NORMAL=N, TEXCOORD_0=U), indices=I, material=prims[0].get('material', 0))]))
        nodes[keep] = dict(name=nodes[keep].get('name', 'mesh'), mesh=len(meshes) - 1, _new=True)
        gone.update(kids[1:])
        node['children'] = [c for c in node['children'] if c not in kids[1:]]
    left = [k for i, k in enumerate(nodes) if i not in gone and 'mesh' in k and '_new' not in k]
    if left: raise SystemExit(f"{path}: a mesh outside the bones: {left[0].get('name')}")

    number = {}
    for i in range(len(nodes)):
        if i not in gone: number[i] = len(number)
    out = []
    for i, k in enumerate(nodes):
        if i in gone: continue
        k.pop('_new', None)
        if k.get('children'): k['children'] = [number[c] for c in k['children']]
        out.append(k)
    for s in doc['scenes']: s['nodes'] = [number[c] for c in s['nodes']]
    for im in doc.get('images', []):
        v = doc['bufferViews'][im['bufferView']]
        im['bufferView'] = view(png(blob[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))
    doc.pop('animations', None)
    doc.update(nodes=out, meshes=meshes, accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(data))])
    for k in ('extensionsUsed', 'extensionsRequired'):
        doc[k] = sorted({*doc.get(k, []), 'KHR_mesh_quantization'})
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    new = struct.pack('<III', 0x46546c67, 2, 28 + len(text) + len(data)) + struct.pack('<II', len(text), 0x4e4f534a) + text + struct.pack('<II', len(data), 0x004e4942) + bytes(data)
    if len(new) < len(raw):
        with open(path, 'wb') as f: f.write(new)
    return len(raw), min(len(new), len(raw))


if __name__ == '__main__':
    was = now = 0
    for p in sys.argv[1:]:
        a, b = pack(p)
        was += a; now += b
    print(f'{len(sys.argv) - 1} models: {was / 1024:.0f} KB, now {now / 1024:.0f} KB')
