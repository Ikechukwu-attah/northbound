"""Fetch only public topographic municipal tree points within the existing tiles.
No private addresses or inspection attributes are collected. Points near gameplay
routes/buildings are excluded because the source has no surveyed trunk clearance."""
import math,json,gzip,subprocess,concurrent.futures
from pathlib import Path
root=Path(__file__).resolve().parents[1]
manifest=json.loads((root/'public/toronto/manifest.json').read_text())
def local(a,p):
 lon,lat=a;scale=math.cos(math.radians(lat));merc=lambda t:math.log(math.tan(math.pi/4+math.radians(t)/2))
 return (math.radians(p[0]-lon)*6378137*scale,(merc(lat)-merc(p[1]))*6378137*scale)
def query(a):
 lon,lat=a['anchor'];r=a['radius'];dx=r/(111319*math.cos(math.radians(lat)));dy=r/111319
 args={'f':'geojson','geometry':','.join(map(str,[lon-dx,lat-dy,lon+dx,lat+dy])),'geometryType':'esriGeometryEnvelope','inSR':'4326','outSR':'4326','spatialRel':'esriSpatialRelIntersects','returnGeometry':'true','outFields':'OBJECTID','where':'1=1','resultRecordCount':'2000'}
 cmd=['curl','-fsSL','--max-time','25','-G','https://gis.toronto.ca/arcgis/rest/services/cot_geospatial3/FeatureServer/10/query']
 for k,v in args.items():cmd.extend(['--data-urlencode',k+'='+v])
 result=json.loads(subprocess.check_output(cmd))
 if 'features' not in result or result.get('properties',{}).get('exceededTransferLimit'):raise ValueError(a['id']+str(result)[:300])
 pts=[local(a['anchor'],f['geometry']['coordinates']) for f in result['features'] if f.get('geometry',{}).get('type')=='Point']
 data=json.loads(gzip.decompress(b''.join((root/'public'/p.lstrip('/')).read_bytes() for p in a.get('parts',[a['path']]))))
 bounds=[]
 for b in data['buildings']:
  indices=[data['indices'][i]*3 for i in range(b[5]*3,(b[5]+b[6])*3)];xs=[data['vertices'][i]*data['unit'] for i in indices];zs=[data['vertices'][i+2]*data['unit'] for i in indices];bounds.append((min(xs),min(zs),max(xs),max(zs)))
 def distance(p,a,b):
  dx=b[0]-a[0];dz=b[1]-a[1];t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz or 1)));return math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t)
 roads=[(p,q,r['width']) for r in data['roads'] for p,q in zip(r['points'],r['points'][1:])]
 accepted=[]
 for x,z in pts:
  if max(abs(x),abs(z))>r-2 or any(b[0]-1<x<b[2]+1 and b[1]-1<z<b[3]+1 for b in bounds):continue
  if any(distance((x,z),p,q)<w/2+.45 for p,q,w in roads):continue
  if any(math.hypot(x-p[0],z-p[1])<3 for p in accepted):continue
  accepted.append([round(x,2),round(z,2)])
 print(a['id'],len(pts),len(accepted),flush=True);return a['id'],accepted[:700]
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as e: result=dict(e.map(query,manifest['areas']))
(root/'data/toronto/trees.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
