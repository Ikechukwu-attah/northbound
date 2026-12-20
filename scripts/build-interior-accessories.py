"""Adapt CC0 Poly Haven models into the Northbound interior scale.
blender -b -t 4 -P scripts/build-interior-accessories.py -- /path/to/asset-dir
Input glTF files and textures come from the official Poly Haven API.
"""
import bpy, sys, gzip
from pathlib import Path
from mathutils import Vector
source=Path(sys.argv[sys.argv.index('--')+1])
out=Path(__file__).resolve().parents[1]/'public/toronto/detail'
bpy.ops.wm.read_factory_settings(use_empty=True)
for asset,name,width,height,depth in [
 ('desk_lamp_arm_01','accessory-desk-lamp',.34,.48,.30),
 ('potted_plant_01','accessory-plant',.65,1.20,.65),
 ('modern_ceiling_lamp_01','accessory-ceiling-lamp',.50,.16,.50),
]:
 before=set(bpy.data.objects)
 bpy.ops.import_scene.gltf(filepath=str(source/asset/(asset+'_1k.gltf')))
 objects=[obj for obj in bpy.data.objects if obj not in before]
 meshes=[obj for obj in objects if obj.type=='MESH']
 # Repack images as 512px for the browser static-host budget, preserving alpha.
 for im in {n.image for obj in meshes for mat in obj.data.materials if mat and mat.use_nodes for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image}:
  if max(im.size)>512: im.scale(*(max(1,round(x*512/max(im.size))) for x in im.size))
  im.pack()
 # Collapse detailed dense vegetation without altering material assignments.
 for obj in meshes:
  if len(obj.data.polygons)>12000:
   bpy.context.view_layer.objects.active=obj
   mod=obj.modifiers.new('Browser LOD','DECIMATE');mod.ratio=max(.05,12000/len(obj.data.polygons))
   bpy.ops.object.modifier_apply(modifier=mod.name)
 bpy.context.view_layer.update()
 coords=[obj.matrix_world @ Vector(v) for obj in meshes for v in obj.bound_box]
 mn=Vector(tuple(min(v[i] for v in coords) for i in range(3)));mx=Vector(tuple(max(v[i] for v in coords) for i in range(3)))
 size=mx-mn;center=(mn+mx)/2
 root=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(root)
 for obj in objects:
  if obj.parent not in objects:
   matrix=obj.matrix_world.copy();obj.parent=root;obj.matrix_world=matrix
 root.scale=(width/max(.001,size.x),depth/max(.001,size.y),height/max(.001,size.z))
 root.location=(-center.x*root.scale.x,-center.y*root.scale.y,-mn.z*root.scale.z)
 # Apply the offset and scale to children while retaining a neutral named root
 # (runtime furniture clones reference this hierarchy directly).
 bpy.context.view_layer.update()
 for child in list(root.children):
  mat=child.matrix_world.copy();child.parent=None;child.matrix_world=mat
 root.location=(0,0,0);root.scale=(1,1,1)
 bpy.context.view_layer.update()
 for obj in objects:
  if obj.parent is None:
   mat=obj.matrix_world.copy();obj.parent=root;obj.matrix_world=mat
 print(name,len(meshes),sum(len(o.data.polygons) for o in meshes),flush=True)
path=out/'accessories.glb';bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_apply=True)
raw=gzip.compress(path.read_bytes(),compresslevel=8,mtime=0);path.unlink()
for old in out.glob('accessories.glb.gz.part*'):old.unlink()
for i in range(0,len(raw),700*1024):(out/('accessories.glb.gz.part%02d'%(i//(700*1024)))).write_bytes(raw[i:i+700*1024])
print('Accessories',len(raw),'bytes',flush=True)
