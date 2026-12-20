"""Blender-side mesh packer for the official Toronto Multipatch GIS extract.

Usage:
 blender --background --python scripts/pack-toronto-blender.py -- \
   --raw /tmp/toronto/raw --out public/toronto

Produces one compressed, indexed asset per area for Three.js. Source building
IDs, vertical dimensions and original roof/wall topology are preserved subject
to deterministic deduplication, 5 cm quantization and geographically bounded spatial clustering for dense models.
No unconstrained vertex-collapse or polygon merging is used: complex source geometry
previously developed malformed surfaces with those methods. No fabricated building shapes are substituted.
"""
import argparse
import collections
import gzip
import json
import math
import pathlib
import sys
import bpy
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

SCALE=20 # twenty integer units per metre
# A bounded, mobile-friendly mesh target, with extra detail for tall landmarks.
TARGET=1800
LANDMARK_TARGET=9000

def key(p):return tuple(round(float(v)*SCALE) for v in p)

def grade_height(parts):
    bottom=min(p["baseElevation"] for p in parts)
    top=max(p["baseElevation"]+p["height"] for p in parts)
    reported=max((p["sourceHeight"] or 0 for p in parts),default=0)
    # The detailed downtown survey meshes include foundations below the
    # above-ground source building height. Conceal these at the ground plane.
    grade=top-reported if reported and 0<=top-bottom-reported<=30 else bottom
    return grade,top-grade

def make_mesh(parts, name):
    verts=[]; faces=[]; index={};face_keys=set()
    ground,_=grade_height(parts)
    def add(p):
        k=key(p)
        if k not in index:
            index[k]=len(verts);verts.append(tuple(v/SCALE for v in k))
        return index[k]
    for part in parts:
        delta=part["baseElevation"]-ground
        for face in part["faces"]:
            # Blender uses Z elevation; the game is Y-up with South = +Z.
            loops=[[Vector((p[0],-p[2],p[1]+delta)) for p in r] for r in face if len(set(map(tuple,r)))>=3]
            if not loops:continue
            if len(loops)==1 and len(loops[0])==3:tris=[loops[0]]
            else:
                try:
                    flat=[v for loop in loops for v in loop]
                    tris=[[flat[i] if isinstance(i,int) else i for i in tri] for tri in tessellate_polygon(loops)]
                except (ValueError,RuntimeError):continue
            for tri in tris:
                ids=tuple(add(p) for p in tri)
                k=tuple(sorted(ids))
                if len(set(ids))!=3 or k in face_keys:continue
                face_keys.add(k);faces.append(ids)
    if not faces:return None
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces);mesh.validate(verbose=False);mesh.update()
    # Avoid aggressive vertex collapse and planar merging across complex,
    # disconnected source components. Keep the original triangulated faces.
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    return obj

def clustered(vertices, triangles, target):
    """QEM may leave disconnected surfaces unchanged. This deterministic
    spatial cluster fallback preserves averaged source positions, bounds errors
    to a local cube, and eliminates triangles collapsed by simplification."""
    if len(triangles)<=target:return vertices,triangles
    cell=.12;best=(vertices,triangles)
    while cell<=.60:
        bins={};remap=[];sums=[];counts=[]
        for v in vertices:
            k=tuple(math.floor(x/cell) for x in v)
            idx=bins.get(k)
            if idx is None:
                idx=len(sums);bins[k]=idx;sums.append([0.,0.,0.]);counts.append(0)
            remap.append(idx);counts[idx]+=1
            for i in range(3):sums[idx][i]+=v[i]
        points=[tuple(x/n for x in s) for s,n in zip(sums,counts)]
        faces=[];seen=set()
        for tri in triangles:
            ids=tuple(remap[i] for i in tri);k=tuple(sorted(ids))
            if len(set(ids))!=3 or k in seen:continue
            seen.add(k);faces.append(ids)
        if faces and len(faces)<len(best[1]):best=(points,faces)
        if faces and len(faces)<=target:break
        cell*=1.45
    return best

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--raw",required=True,type=pathlib.Path)
    ap.add_argument("--out",required=True,type=pathlib.Path)
    ap.add_argument("--only",nargs="*")
    args=ap.parse_args(sys.argv[sys.argv.index("--")+1:])
    args.out.mkdir(parents=True,exist_ok=True)
    manifests=[]
    for path in sorted(args.raw.glob("*.json")):
        if args.only and path.stem not in args.only:continue
        raw=json.loads(path.read_text());groups=collections.defaultdict(list)
        for b in raw["buildings"]:groups[b["id"]].append(b)
        vertices=[];indices=[];records=[]
        for bid,parts in sorted(groups.items()):
            obj=make_mesh(parts,"Municipal building "+str(bid))
            if obj is None:continue
            mesh=obj.data;mesh.calc_loop_triangles()
            base=len(vertices)//3;first=len(indices)//3
            local_vertices=[(v.co.x,v.co.z,-v.co.y) for v in mesh.vertices]
            local_faces=[tuple(t.vertices) for t in mesh.loop_triangles]
            local_vertices,local_faces=clustered(local_vertices,local_faces,LANDMARK_TARGET if max(p["height"] for p in parts)>100 else TARGET)
            for v in local_vertices:
                # Convert Blender Z-up to game Y-up (proper signed axis permutation).
                vertices.extend(key(v))
            for face in local_faces:
                indices.extend(base+i for i in face)
            count=len(indices)//3-first
            if count:
                ground,height=grade_height(parts)
                records.append([bid,round(height,2),parts[0]["sourceHeight"],round(sum(p["cx"] for p in parts)/len(parts),2),round(sum(p["cz"] for p in parts)/len(parts),2),first,count])
            bpy.data.objects.remove(obj,do_unlink=True)
            if mesh.users==0:bpy.data.meshes.remove(mesh)
        if len(records)!=len(groups):raise ValueError(f"{path.stem}: geometry lost for {len(groups)-len(records)} source building(s)")
        road_names=sorted({r["name"] for r in raw["roads"] if r["name"]})
        out={k:raw[k] for k in ("version","id","name","district","anchor","radius","source","roads")}
        out.update({"unit":1/SCALE,"vertices":vertices,"indices":indices,"buildings":records,
            "sourceParts":len(raw["buildings"]),"roadNames":road_names,
            "geometryPipeline":"City of Toronto 2026 3D Multipatch → Blender source triangulation and bounded local vertex clustering (max 0.60 m cells; no unconstrained decimation or polygon merging); foundations concealed where source height permits; terrain flattened; 5 cm quantization"})
        packed=json.dumps(out,separators=(",",":"),allow_nan=False).encode()
        target=args.out/(raw["id"]+".json.gz")
        # Set mtime zero for reproducible assets.
        compressed=gzip.compress(packed,compresslevel=9,mtime=0)
        # Split only large binary assets into bounded static chunks. They form
        # a single gzip stream (not individually compressed JSON fragments).
        for existing in args.out.glob(target.name+".part*"):existing.unlink()
        chunks=[]
        if len(compressed)>750*1024:
            target.unlink(missing_ok=True)
            for i,offset in enumerate(range(0,len(compressed),750*1024)):
                name=target.name+f".part{i:02d}";(args.out/name).write_bytes(compressed[offset:offset+750*1024]);chunks.append("/toronto/"+name)
        else:target.write_bytes(compressed)
        print(f"PACKED {raw['id']} {len(records)} buildings, {len(indices)//3} triangles, {len(compressed)//1024} KiB",flush=True)
        manifests.append({k:out[k] for k in ("id","name","district","anchor","radius")} | {
            "buildings":len(records),"triangles":len(indices)//3,"roads":len(raw["roads"]),"path":"/toronto/"+target.name,
            "sourceDate":raw["source"]["buildingDate"],**({"parts":chunks} if chunks else {})})
    if not args.only:
        (args.out/"manifest.json").write_text(json.dumps({"version":1,"areas":manifests},indent=2)+"\n")
if __name__=="__main__":main()
