import json, math
from pyproj import Transformer
T = Transformer.from_crs("EPSG:4326","EPSG:32632",always_xy=True)
E0,N0 = 342911, 5098980
def sc(lon,lat):
    e,n = T.transform(lon,lat); return [round(e-E0,1), round(-(n-N0),1)]
d = json.load(open('ign_extract.json'))
out = {"lifts":{}, "buildings":{}, "tracks":[]}
for l in d['lifts']:
    pts=[sc(p[0],p[1])+[p[2]] for p in l['g']]
    L=sum(math.dist(pts[i][:2],pts[i+1][:2]) for i in range(len(pts)-1))
    print(l['id'], 'bottom',pts[0],'top',pts[-1],'len %.0f'%L)
    out['lifts'][l['id']]={"name":l['name'],"line":[[p[0],p[1]] for p in pts],"z_ign":[p[2] for p in pts]}
for b in d['buildings']:
    ring=[sc(*p) for p in b['g']][:-1]
    cx=sum(p[0] for p in ring)/len(ring); cz=sum(p[1] for p in ring)/len(ring)
    a=0.5*abs(sum(ring[i][0]*ring[(i+1)%len(ring)][1]-ring[(i+1)%len(ring)][0]*ring[i][1] for i in range(len(ring))))
    print(b['id'], 'c=(%.0f,%.0f) area %.0f m2 h %s'%(cx,cz,a,b['h']))
    out['buildings'][b['id']]={"ign":b['ign'],"ring":ring,"height_m":b['h'],"ground_m":b['z']}
for k,g in d['tracks']:
    out['tracks'].append({"kind":"gravel" if k=="E" else "cart","line":[sc(*p) for p in g]})
json.dump(out,open('ign_scene.json','w'))
