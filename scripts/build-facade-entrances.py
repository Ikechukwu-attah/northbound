"""Choose visible simulated doors on municipal source walls, not on empty land.
Append collision-checked links to the existing graph; preserve all saved node IDs.
Fictional businesses/homes are assigned to sampled source buildings, not verified tenants."""
import json,gzip,math,pathlib
root=pathlib.Path(__file__).resolve().parents[1];data=root/'data/toronto'
nav=json.loads((data/'geographic-navigation.json').read_text())['areas']
manifest=json.loads((root/'public/toronto/manifest.json').read_text())['areas']
coll=json.loads((data/'geographic-collision.json').read_text())
fixtures=json.loads((data/'street-furniture.json').read_text())
extra={'york':[('listing-basement','42 Oakwood Lane')],'north-york':[('listing-apartment','26 Willowdale Lane')],'east-york':[('listing-two-bedroom','64 Danforth Lane')],'kensington':[('listing-roommates','12 Junction Lane')]}
out={}
def dist(a,b):return math.hypot(a[0]-b[0],a[1]-b[1])
def rounded(p):return [round(n,2) for n in p]
for area in nav:
    aid=area['id']; summary=next(a for a in manifest if a['id']==aid)
    mesh=json.loads(gzip.decompress(b''.join((root/'public'/p.strip('/')).read_bytes() for p in summary.get('parts',[summary['path']]))))
    source=coll[aid];f=fixtures[aid];poles=[(s['point'],.048) for s in f['signs']]+[(s['point'],.13) for s in f['lamps']]+[(h['point'],.15) for s in f['signals'] for h in s['heads']]
    boxes=source['boxes']+[[p[0]-r,p[1]-r,p[0]+r,p[1]+r]for p,r in poles]
    def clear(p,r=.23):
        return max(map(abs,p))<=source['radius'] and not any(b[0]-r<p[0]<b[2]+r and b[1]-r<p[1]<b[3]+r for b in boxes)
    def segment(p,q,r=.23):
        n=max(1,math.ceil(dist(p,q)/.1));return all(clear([p[0]+(q[0]-p[0])*i/n,p[1]+(q[1]-p[1])*i/n],r)for i in range(n+1))
    def vertices(b):
        for i in range(b[5]*3,(b[5]+b[6])*3,3):
            yield [tuple(x*mesh['unit'] for x in mesh['vertices'][mesh['indices'][k]*3:mesh['indices'][k]*3+3])for k in range(i,i+3)]
    def slices(b,height):
        for v in vertices(b):
            u=[v[1][i]-v[0][i]for i in range(3)];w=[v[2][i]-v[0][i]for i in range(3)]
            normal=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]
            if abs(normal[1])>.15*math.hypot(*normal) or math.hypot(*normal)<.00001:continue
            pts=[]
            for i,a in enumerate(v):
                c=v[(i+1)%3]
                if (a[1]-height)*(c[1]-height)<0:
                    t=(height-a[1])/(c[1]-a[1]);pts.append([a[0]+(c[0]-a[0])*t,a[2]+(c[2]-a[2])*t])
            if len(pts)==2 and dist(*pts)>.05:yield pts
    def candidate(b,anchor):
        best=None
        wall_segments=list(slices(b,1.16))
        def visible(q,p):
            dx=p[0]-q[0];dz=p[1]-q[1]
            for a,c in wall_segments:
                ex=c[0]-a[0];ez=c[1]-a[1];den=dx*ez-dz*ex
                if abs(den)<1e-8:continue
                ax=a[0]-q[0];az=a[1]-q[1]
                t=(ax*ez-az*ex)/den;u=(ax*dz-az*dx)/den
                if .035<t<.99 and 0<=u<=1:return False
            return True
        for a,c in wall_segments:
            length=dist(a,c)
            if length<1.25:continue
            dx=(c[0]-a[0])/length;dz=(c[1]-a[1])/length
            for t in list(range(1,max(2,math.ceil(length))))+[length*.5]:
                if not .64<=t<=length-.64:continue
                q=[a[0]+dx*t,a[1]+dz*t]
                for sign in [-1,1]:
                    nx=sign*-dz;nz=sign*dx
                    for offset in [1.65,2.35,3.1]:
                        p=rounded([q[0]+nx*offset,q[1]+nz*offset])
                        score=dist(p,anchor)+offset*.3
                        if best and score>=best[0]:continue
                        if not clear(p) or not visible(q,p):continue
                        candidates=sorted(range(len(area['nodes'])),key=lambda i:dist(p,area['nodes'][i]))[:12]
                        link=next((i for i in candidates if dist(p,area['nodes'][i])<=18 and segment(p,area['nodes'][i])),None)
                        if link is None:continue
                        best=(score,{'building':b[0],'wall':rounded(q),'yaw':round(math.atan2(nx,nz),6),'approach':p,'link':link})
        return best
    assigned=set(d['building']for d in area['doors'] if d['building'] is not None);items=[]
    for door in area['doors']:
        if door['building'] is None:continue
        anchor=area['nodes'][door['node']]
        building=next(b for b in mesh['buildings']if b[0]==door['building'])
        best=candidate(building,anchor)
        # Merged municipal massing can have no accessible outer wall. Preserve
        # the intended neighbourhood but use a reachable nearby simulated tenant.
        if best is None:
            picks=sorted((b for b in mesh['buildings']if b[0] not in assigned),key=lambda b:dist(anchor,b[3:5]))[:30]
            for b in picks:
                v=candidate(b,anchor)
                if v and (not best or v[0]<best[0]):best=v
        if best is None:raise RuntimeError(f'No door for {aid} {door}')
        item={**{k:door[k]for k in ['place','kind','label']},'legacyNode':door['node'],**best[1]};assigned.add(item['building']);items.append(item)
        print(aid,door['place'],round(best[0],1),'building',door['building'],'->',item['building'],flush=True)
    for place,label in extra.get(aid,[]):
        anchor=next((area['nodes'][d['node']] for d in area['doors'] if d['kind']=='cafe'),[0,0])
        picks=sorted((b for b in mesh['buildings']if b[0] not in assigned and b[1]<40),key=lambda b:dist(anchor,b[3:5]))[:40]
        best=None
        for b in picks:
            v=candidate(b,anchor)
            if v and (not best or v[0]<best[0]):best=v
        if not best:raise RuntimeError(place)
        item={'place':place,'kind':'home','label':label,**best[1]};items.append(item);assigned.add(item['building'])
        print(aid,place,'new fictional entrance',item['building'],flush=True)
    out[aid]=items
(data/'facade-entrances.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
