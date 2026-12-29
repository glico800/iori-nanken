# 地図を 作る。地球地図日本（国土地理院）の japan.geojson と Natural Earth の 湖 → map.js
# つかいかた: python3 build_map.py（mapshaper と shapely が 必要。中の パスは 自分の 場所に かえてね）
import json, subprocess, os
from shapely.geometry import shape, mapping, box, MultiPolygon
from shapely.ops import unary_union
G = '/tmp/geo/'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'map.js')
d = json.load(open(G + 'land.json'))
# とおくの 小さい 島は、ピースが 小さくなりすぎるので はぶく（のこす 範囲）
KEEP = {13: box(138, 35.3, 141, 37), 46: box(128.9, 30.1, 132, 33), 47: box(127.0, 25.9, 128.5, 27.2)}
for f in d['features']:
    i = f['properties']['id']; s = shape(f['geometry']).buffer(0)
    if i in KEEP:
        k = KEEP[i]; s = MultiPolygon([p for p in getattr(s, 'geoms', [s]) if k.contains(p.centroid)])
    if i == 25:  # びわ湖の 形に あなを あける
        for l in json.load(open(G + 'lakes.json'))['features']:
            if l['properties']['name'] == 'Biwa Ko': s = s.difference(shape(l['geometry']))
    f['geometry'] = mapping(s); f['properties'] = {'id': i}
json.dump(d, open(G + 'in.json', 'w'))
subprocess.run([G + 'node_modules/.bin/mapshaper', G + 'in.json', '-proj', '+proj=lcc +lat_1=33 +lat_2=44 +lat_0=38 +lon_0=137', '-simplify', 'visvalingam', 'weighted', 'interval=900', 'keep-shapes',
                '-filter-islands', 'min-area=9km2', '-clean', '-o', G + 'out.json', 'format=geojson', 'precision=1', 'force'], check=True)
o = json.load(open(G + 'out.json'))
P = {}
for f in o['features']:
    s = shape(f['geometry']); i = f['properties']['id']; P[i] = [p for p in getattr(s, 'geoms', [s])]
# 沖縄は 九州の 左下に 近づけて、1.5倍にする（地図では わくで かこむ）
K = unary_union(P[46]).bounds; O = unary_union(P[47]).bounds; Z = 1.5
def pt(i, x, y):
    if i == 47: x = (x - O[2]) * Z + K[0] - 60000; y = (y - O[1]) * Z + K[1] + 10000
    return [round((x + 800000) / 500), round((900000 - y) / 500)]      # 1 = 500メートル
rows = []; n = 0
for i in range(1, 48):
    rs = []
    for p in sorted(P[i], key=lambda p: -p.area):
        for r in [p.exterior, *p.interiors]:
            q = []
            for x, y in r.coords:
                v = pt(i, x, y)
                if not q or q[-1] != v: q.append(v)
            if len(q) > 3: rs.append([c for v in q[:-1] for c in v]); n += len(q) - 1
    rows.append(json.dumps(rs, separators=(',', ':')))
open(OUT, 'w').write('// 日本地図の 形。出典：地球地図日本（国土地理院）を 加工、びわ湖は Natural Earth\n// 県の 番号じゅん（北海道＝1番目）。[x,y,x,y,…] の わを ならべた もの。koe/build_map.py で 作る\nconst SHAPES = [\n' + ',\n'.join(rows) + '\n];\n')
allx = [c for r in rows for ring in json.loads(r) for c in ring[::2]]; ally = [c for r in rows for ring in json.loads(r) for c in ring[1::2]]
print(n, 'points', os.path.getsize(OUT), min(allx), max(allx), min(ally), max(ally), {i: len(P[i]) for i in P})
