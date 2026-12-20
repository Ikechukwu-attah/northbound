#!/usr/bin/env python3
"""Bake conservative pedestrian routes from Toronto road geometry + sidewalk inventory.
Requires GDAL (system python). Inventory indicates presence, NOT surveyed curb/door lines.
Usage: /usr/bin/python3 scripts/build-toronto-navigation.py path/to/Sidewalk_Inventory_wgs84.shp
"""
import sys,json,gzip,math,collections,pathlib
from osgeo import ogr
root=pathlib.Path(__file__).resolve().parents[1]
manifest=json.loads((root/'public/toronto/manifest.json').read_text())
anchors=json.loads((root/'data/osm/geo.json').read_text())['places']
anchors['listing-room']={'c':[anchors['home']['c'][0]-.004,anchors['home']['c'][1]]}
destinations={'queen-cafe':[('queen','cafe','Queen Street café')],'kensington':[('home','home','Starter home'),('listing-room','home','Rental room'),('kensington','gateway','Kensington Market')],
'bloor-yonge':[('reference','office','Developer workplace'),('bank','bank','Credit union')],
'north-york':[('nycentre','office','Cleaning workplace'),('nylibrary','gateway','North York library')],
'east-york':[('eycafe','cafe','Danforth café')],'scarborough':[('scafe','cafe','Scarborough café'),('stc','gateway','Scarborough Town Centre')],
'harbourfront':[], 'etobicoke':[('mimico','cafe','Mimico Bakery')], 'york':[('weston','gateway','Weston')], 'queen-west':[]}
# New fictional businesses are anchored to the sampled neighbourhood, never to a
# claimed real tenant. Keep original destination order to preserve saved graph indices.
for cafe in json.loads((root/'data/toronto/neighbourhood-cafes.json').read_text()):
    anchors[cafe['id']]={'c':cafe['anchor']}
    destinations[cafe['area']].append((cafe['id'],'cafe',cafe['name']))
# Willowdale Cafe is already an existing game destination. Its mapped branch is
# simulated at North York Centre; retain the original geographic travel anchor.
anchors['willowdale']={'c':next(a['anchor'] for a in manifest['areas'] if a['id']=='north-york')}
destinations['north-york'].append(('willowdale','cafe','Willowdale Café'))
# A place can be a fictional tenant near the neighbourhood centre; select a
# collision-checked building in the bounded sample, even if the nearest block
# does not have a connected sidewalk in the inventory.
flexible={'harbourfront-cafe','queen-west-cafe','weston-cafe','kensington-cafe','mimico','willowdale'}
ds=ogr.Open(sys.argv[1]);layer=ds.GetLayer();inventory={}
for f in layer:
    if f['GEO_ID'] is not None:
        inventory[str(int(f['GEO_ID']))]=((f['LINEAR_N_1'] or '').casefold(),f['SDWLK_Code'])
def dist(a,b):return math.hypot(a[0]-b[0],a[1]-b[1])
def roundpt(p):return tuple(round(v,2) for v in p)
def local(a,p):
    lon,lat=a;scale=math.cos(math.radians(lat));merc=lambda t:math.log(math.tan(math.pi/4+math.radians(t)/2))
    return ((math.radians(p[0]-lon))*6378137*scale,(merc(lat)-merc(p[1]))*6378137*scale)
def build(a):
    paths=a.get('parts',[a['path']]);data=json.loads(gzip.decompress(b''.join((root/'public'/p.strip('/')).read_bytes() for p in paths)))
    bounds=[]; buckets=collections.defaultdict(list)
    for b in data['buildings']:
        pts=[data['indices'][i]*3 for i in range(b[5]*3,(b[5]+b[6])*3)]
        xs=[data['vertices'][i]*data['unit'] for i in pts];zs=[data['vertices'][i+2]*data['unit'] for i in pts]
        box=(min(xs),min(zs),max(xs),max(zs),b[0],b[1]);bounds.append(box)
        for x in range(math.floor((box[0]-.4)/12),math.floor((box[2]+.4)/12)+1):
            for z in range(math.floor((box[1]-.4)/12),math.floor((box[3]+.4)/12)+1):buckets[x,z].append(box)
    def clear(p):return max(abs(v) for v in p)<=a['radius'] and not any(b[0]-.27<p[0]<b[2]+.27 and b[1]-.27<p[1]<b[3]+.27 for b in buckets[math.floor(p[0]/12),math.floor(p[1]/12)])
    def segment(p,q):
        l=dist(p,q);n=max(1,math.ceil(l/.28))
        return all(clear((p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n)) for i in range(n+1))
    points=[];edges=set();known={};junctions=collections.defaultdict(list)
    def node(p):
        p=roundpt(p)
        if p not in known:known[p]=len(points);points.append(p)
        return known[p]
    def edge(i,j):
        if i!=j and segment(points[i],points[j]):edges.add(tuple(sorted((i,j))))
    for r in data['roads']:
        old=inventory.get(r['id'])
        if not old or old[0]!=r['name'].casefold() or old[1] not in (1,2,4,5,7,11):continue
        code=old[1]
        if code!=11 and not 201200<=r['code']<=201600:continue
        for p,q in zip(r['points'],r['points'][1:]):
            length=dist(p,q)
            if length<.15:continue
            nx=(q[1]-p[1])/length;nz=-(q[0]-p[0])/length
            for side in ([0] if code==11 else [-1,1]):
                x,z=nx*side,nz*side
                if code in (1,2) and (abs(z)<abs(x) or (z>0)!=(code==1)):continue
                if code in (4,5) and (abs(x)<abs(z) or (x>0)!=(code==5)):continue
                n=max(1,math.ceil(length/2.8));prev=None
                for k in range(n+1):
                    center=(p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n)
                    off=0 if not side else r['width']/2+1.00
                    point=roundpt((center[0]+x*off,center[1]+z*off))
                    if not clear(point):prev=None;continue
                    i=node(point)
                    if prev is not None:edge(prev,i)
                    prev=i
                    if k in (0,n):junctions[roundpt(center)].append((i,r['id'],side,min(dist(center,r["points"][0]),dist(center,r["points"][-1]))<.02))
    # Only inferred crossing connections at shared surveyed road centreline endpoints.
    for center,items in junctions.items():
        for k,(i,r,side,end) in enumerate(items):
            for j,s,other,other_end in items[k+1:]:
                if (r==s and side==other or r!=s and end and other_end) and dist(points[i],points[j])<=19:edge(i,j)
    adjacency=collections.defaultdict(list)
    for i,j in edges:adjacency[i].append(j);adjacency[j].append(i)
    unseen=set(adjacency);components=[]
    while unseen:
        i=min(unseen);unseen.remove(i);comp={i};stack=[i]
        while stack:
            for j in adjacency[stack.pop()]:
                if j in unseen:unseen.remove(j);comp.add(j);stack.append(j)
        components.append(comp)
    if not components:return None
    keep=max(components,key=len);order=sorted(keep);renumber={v:i for i,v in enumerate(order)}
    points=[points[i] for i in order];edges={tuple(sorted((renumber[i],renumber[j]))) for i,j in edges if i in keep and j in keep}
    base_count=len(points);doors=[];used=set()
    for place,kind,label in destinations.get(a['id'],[]):
        anchor=local(a['anchor'],anchors[place]['c'])
        if kind=='gateway':
            i=min(range(base_count),key=lambda i:dist(points[i],anchor))
            if dist(points[i],anchor)<=125:doors.append({'place':place,'kind':kind,'label':label,'node':i,'building':None})
            continue
        candidates=[]
        for b in bounds:
            if b[4] in used or kind=='home' and b[5]>15:continue
            bx,bz=(b[0]+b[2])/2,(b[1]+b[3])/2
            if dist((bx,bz),anchor)>(a['radius']*1.42 if place in flexible else 125):continue
            for i in range(base_count):
                p=points[i]
                if dist(p,(bx,bz))>max(b[2]-b[0],b[3]-b[1])+25:continue
                # Exterior approach aligned with nearest footprint edge. Not a surveyed door.
                door=(max(b[0]-.7,min(b[2]+.7,p[0])),max(b[1]-.7,min(b[3]+.7,p[1])))
                door=roundpt(door);d=dist(p,door)
                if d<.1 or d>18 or not segment(p,door):continue
                candidates.append((dist((bx,bz),anchor)+d*2,i,door,b[4]))
        if candidates:
            _,i,door,bid=min(candidates);j=len(points);points.append(door);edges.add(tuple(sorted((i,j))));used.add(bid)
            doors.append({'place':place,'kind':kind,'label':label,'node':j,'building':bid})
    if not doors:return None
    print(a['id'],base_count,len(edges),[(d['place'],d['building'],round(dist(points[d['node']],local(a['anchor'],anchors[d['place']]['c'])),1)) for d in doors])
    return {'id':a['id'],'nodes':points,'edges':sorted(edges),'doors':doors}
out={'version':1,'source':'City of Toronto sidewalk presence inventory (2019), joined by GEO_ID and name to 2026 street centrelines; inferred offsets, crossings and simulated entrances. Open Government Licence – Toronto.','areas':[result for a in manifest['areas'] if (result:=build(a))]}
p=root/'data/toronto';p.mkdir(exist_ok=True);(p/'geographic-navigation.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
