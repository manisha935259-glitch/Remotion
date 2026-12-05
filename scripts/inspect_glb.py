import json, struct, sys

path = "assets/voyager.glb"
data = open(path, "rb").read()
magic, ver, length = struct.unpack("<4sII", data[:12])
print("magic", magic, "version", ver, "bytes", len(data))

js, off = None, 12
while off < len(data):
    clen, ctype = struct.unpack("<I4s", data[off:off + 8])
    if ctype == b"JSON\x00"[:4]:
        js = json.loads(data[off + 8:off + 8 + clen])
    off += 8 + clen
if js is None:
    sys.exit("JSON chunk nahi mila")

nodes = js.get("nodes", [])
meshes = js.get("meshes", [])
acc = js.get("accessors", [])
print("nodes", len(nodes), "meshes", len(meshes), "materials", len(js.get("materials", [])),
      "textures", len(js.get("textures", [])))


def ident():
    return [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]


def mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def local(n):
    if "matrix" in n:
        m = n["matrix"]  # column-major
        return [[m[c * 4 + r] for c in range(4)] for r in range(4)]
    t = n.get("translation", [0, 0, 0])
    q = n.get("rotation", [0, 0, 0, 1])
    s = n.get("scale", [1, 1, 1])
    x, y, z, w = q
    r = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    m = ident()
    for i in range(3):
        for j in range(3):
            m[i][j] = r[i][j] * s[j]
        m[i][3] = t[i]
    return m


def apply(m, p):
    return [sum(m[i][k] * p[k] for k in range(3)) + m[i][3] for i in range(3)]


rows = []
lo = [1e18] * 3
hi = [-1e18] * 3


def walk(i, parent, depth):
    n = nodes[i]
    w = mul(parent, local(n))
    bb = None
    if "mesh" in n:
        mn, mx = [1e18] * 3, [-1e18] * 3
        for prim in meshes[n["mesh"]].get("primitives", []):
            a = acc[prim["attributes"]["POSITION"]]
            for cx in (a["min"][0], a["max"][0]):
                for cy in (a["min"][1], a["max"][1]):
                    for cz in (a["min"][2], a["max"][2]):
                        p = apply(w, [cx, cy, cz])
                        for k in range(3):
                            mn[k], mx[k] = min(mn[k], p[k]), max(mx[k], p[k])
        bb = (mn, mx)
        for k in range(3):
            lo[k], hi[k] = min(lo[k], mn[k]), max(hi[k], mx[k])
    rows.append((depth, i, n.get("name", "?"), bb))
    for c in n.get("children", []):
        walk(c, w, depth + 1)


for sc in js.get("scenes", [{"nodes": list(range(len(nodes)))}])[:1]:
    for r in sc.get("nodes", []):
        walk(r, ident(), 0)

f = lambda v: "[" + ", ".join(f"{x:.2f}" for x in v) + "]"
print("\nNODE TREE (name | mesh bbox min | max | size)")
for d, i, name, bb in rows:
    line = "  " * d + f"#{i} {name}"
    if bb:
        size = [bb[1][k] - bb[0][k] for k in range(3)]
        line += f" | min {f(bb[0])} | max {f(bb[1])} | size {f(size)}"
    print(line)
print("\nWHOLE MODEL min", f(lo), "max", f(hi), "size", f([hi[k] - lo[k] for k in range(3)]))
print("materials:", [m.get("name") for m in js.get("materials", [])])
