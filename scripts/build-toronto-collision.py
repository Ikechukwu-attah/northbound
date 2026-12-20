#!/usr/bin/env python3
"""Bake conservative ground-level collision bounds from the shipped municipal
building meshes. No runtime GIS service, and no changes to saved nav nodes."""
import gzip,json,pathlib,math
root=pathlib.Path(__file__).resolve().parents[1]
manifest=json.loads((root/'public/toronto/manifest.json').read_text())
areas={}
for a in manifest['areas']:
    data=json.loads(gzip.decompress(b''.join((root/'public'/p.lstrip('/')).read_bytes() for p in a.get('parts',[a['path']]))))
    boxes=[]
    for b in data['buildings']:
        pts=(data['indices'][i]*3 for i in range(b[5]*3,(b[5]+b[6])*3))
        x0=z0=math.inf;x1=z1=-math.inf
        for i in pts:
            x=data['vertices'][i]*data['unit'];z=data['vertices'][i+2]*data['unit']
            x0=min(x0,x);z0=min(z0,z);x1=max(x1,x);z1=max(z1,z)
        boxes.append([round(x0,2),round(z0,2),round(x1,2),round(z1,2)])
    areas[a['id']]={'radius':a['radius'],'boxes':boxes}
(root/'data/toronto/geographic-collision.json').write_text(json.dumps(areas,separators=(',',':'))+'\n')
