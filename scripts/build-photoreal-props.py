"""Original Blender geometry for the high-detail street and interior kits.
Run: blender -b -t 4 -P scripts/build-photoreal-props.py -- /path/to/downloaded/polyhaven
No geometry here purports to reproduce a specific real Toronto property."""
import bpy, math, random, sys, gzip, collections
from pathlib import Path
from mathutils import Vector
root=Path(sys.argv[sys.argv.index('--')+1])
out=Path(__file__).resolve().parents[1]/'public/toronto/detail';out.mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,c,r=.65,m=0):
 a=bpy.data.materials.new(name);a.diffuse_color=(*c,1);a.use_nodes=True;p=a.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=m;return a
white=mat('Warm white satin lacquer',(.80,.80,.77),.35);dark=mat('Graphite',(.025,.031,.04),.45);steel=mat('Brushed stainless steel',(.49,.52,.55),.3,.72);glass=mat('Dark reflective glass',(.065,.10,.14),.19,.45);wood=mat('Natural warm oak',(.43,.27,.15),.52);paper=mat('Cream ceramic',(.83,.80,.74),.50);black=mat('Rubber',(.018,.018,.02),.93);red=mat('Rear reflector',(.45,.025,.015),.3);lamp=mat('Headlamp',(.79,.85,.89),.18,.25)
def parent(name):
 global r
 r=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(r);return r
def finish(o,name,material,smooth=False):
 o.name=name;o.data.materials.append(material);o.parent=r
 if smooth:
  for p in o.data.polygons:p.use_smooth=True
 return o
def box(name,p,s,m,b=.025):
 x,y,z=p;w,h,d=s
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y));o=bpy.context.object;o.dimensions=(w,d,h);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if b:
  mod=o.modifiers.new('Rounded edges','BEVEL');mod.width=min(b,min(s)*.4);mod.segments=3;bpy.ops.object.modifier_apply(modifier=mod.name);mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=mod.name)
 return finish(o,name,m)
def cylinder(name,p,radius,depth,m,axis=None):
 x,y,z=p;bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=radius,depth=depth,location=(x,-z,y));o=bpy.context.object
 if axis=='x':o.rotation_euler.y=math.pi/2
 if axis=='z':o.rotation_euler.x=math.pi/2
 return finish(o,name,m,True)
def ellipsoid(name,p,s,m):
 x,y,z=p;bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,location=(x,-z,y));o=bpy.context.object;o.scale=(s[0],s[2],s[1]);return finish(o,name,m,True)
def export(name):
 p=out/(name+'.glb');bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',export_apply=True,export_yup=True,export_image_format='AUTO');data=gzip.compress(p.read_bytes(),compresslevel=7,mtime=0);p.unlink()
 for i in range(0,len(data),700*1024):(out/(name+'.glb.gz.part%02d'%(i//(700*1024)))).write_bytes(data[i:i+700*1024])
 print(name,len(data),flush=True)
# Modern kitchen units, all fit the existing 1.5 x 1.4 metre collision envelope.
parent('detail-stove')
box('Range body',(0,.62,0),(1.42,1.23,1.34),steel,.035);box('Glass cooktop',(0,1.265,0),(1.44,.05,1.37),dark,.018)
for x in (-.34,.34):
 for z in (-.33,.33):cylinder('Induction ring',(x,1.297,z),.23,.011,glass);cylinder('Interior ring',(x,1.305,z),.19,.008,dark)
box('Oven door',(0,.64,.68),(1.28,.76,.06),dark,.04);box('Oven glazed insert',(0,.65,.72),(1.04,.49,.020),glass,.02);box('Oven handle',(0,1.02,.75),(1.04,.065,.09),steel,.025)
for x in (-.45,-.15,.15,.45):cylinder('Dial',(x,1.14,.72),.067,.045,steel,'z')
box('Wall-mounted hood',(0,2.55,-.40),(1.45,.18,.60),steel,.04);box('Extractor chimney',(0,2.85,-.56),(.45,.50,.25),steel,.025)
parent('detail-sink');box('Cabinet carcass',(0,.60,0),(1.44,1.20,1.34),white,.02);box('Counter surface',(0,1.23,0),(1.48,.07,1.36),paper,.025)
for x in (-.36,.36):box('Shaker door',(x,.62,.68),(.69,1.03,.045),white,.012);box('Pull',(x,.99,.72),(.30,.045,.06),steel,.012)
box('Recessed sink',(0,1.28,0),(1.08,.038,.83),steel,.015);box('Basin',(0,1.303,0),(.87,.016,.61),dark,.055);cylinder('Waste',(0,1.32,0),.09,.012,steel)
cylinder('Mixer neck',(0,1.48,-.41),.042,.38,steel);cylinder('Mixer nozzle',(0,1.67,-.23),.042,.36,steel,'z')
box('Wall cabinet',(0,2.55,-.40),(1.46,.89,.52),white,.025)
for x in (-.36,.36):box('Upper cupboard face',(x,2.55,-.12),(.69,.85,.045),white,.012);box('Cupboard pull',(x,2.25,-.073),(.25,.035,.055),steel,.01)
parent('detail-table');box('Oak top',(0,1.16,0),(2.28,.105,1.58),wood,.07)
for x in (-.93,.93):
 for z in (-.60,.60):box('Tapered leg',(x,.54,z),(.11,1.08,.11),wood,.018)
for x in (-.58,.58):
 for z in (-.43,.43):
  cylinder('Stoneware dinner plate',(x,1.228,z),.21,.032,paper);cylinder('Ceramic mug',(x+.24,1.29,z),.063,.13,paper)
box('Woven table runner',(0,1.22,0),(.28,.012,1.49),mat('Linen runner',(.33,.37,.35),.92),.008)
parent('detail-tree')
rng=random.Random(541);bark=mat('Tree bark',(.16,.105,.068),.96);greens=[mat('Leaf '+str(i),c,.85) for i,c in enumerate([(.09,.21,.043),(.17,.29,.055),(.25,.36,.074),(.32,.41,.08),(.11,.27,.057)])]
def branch(a,b,r1,r2):
 v=Vector((b[0]-a[0],-(b[2]-a[2]),b[1]-a[1]));mid=tuple((a[i]+b[i])/2 for i in range(3));bpy.ops.mesh.primitive_cone_add(vertices=9,radius1=r1,radius2=r2,depth=v.length,location=(mid[0],-mid[2],mid[1]));o=bpy.context.object;o.rotation_euler=v.to_track_quat('Z','Y').to_euler();finish(o,'Branch',bark,True)
branch((0,0,0),(.04,3.5,.1),.16,.055)
leafverts=[];faces=[];inds=[]
for j in range(17):
 a=j*2.399963;origin=(0,1.8+j*.095,0);end=(math.cos(a)*(1.3+rng.random()*.7),3.2+rng.random()*1.7,math.sin(a)*(1.3+rng.random()*.7));branch(origin,end,.065,.015)
 for b in range(5):
  tip=(end[0]+rng.uniform(-.7,.7),end[1]+rng.uniform(.05,.7),end[2]+rng.uniform(-.7,.7));branch(end,tip,.023,.006)
  for k in range(45):
   cx,cy,cz=tip[0]+rng.uniform(-.6,.6),tip[1]+rng.uniform(-.48,.48),tip[2]+rng.uniform(-.6,.6)
   angle=rng.uniform(0,math.tau);u=Vector((math.cos(angle),math.sin(angle),rng.uniform(-.6,.6))).normalized()*.105;v=Vector((-u.y,u.x,rng.uniform(-.85,.85))).normalized()*.19;q=Vector((cx,-cz,cy));n=len(leafverts);leafverts.extend([q-u,q+v,q+u,q-v]);faces.append((n,n+1,n+2,n+3));inds.append(rng.randrange(len(greens)))
mesh=bpy.data.meshes.new('Broadleaf canopy');mesh.from_pydata(leafverts,[],faces);o=bpy.data.objects.new('Broadleaf canopy',mesh);bpy.context.collection.objects.link(o);o.parent=r
for m in greens:mesh.materials.append(m)
for p,i in zip(mesh.polygons,inds):p.material_index=i
# Original sedan, not an imitation of a particular vehicle.
parent('detail-sedan');paint=mat('Blue grey automotive paint',(.11,.17,.23),.25,.57)
box('Lower body',(0,.57,0),(1.75,.67,4.42),paint,.25);box('Rocker panels',(0,.32,0),(1.73,.17,3.74),dark,.08)
# Lofted cabin tapered toward the roof, with real window surfaces.
sections=[(-1.35,.83,.73),(-.78,1.43,.72),(.55,1.46,.70),(1.26,.83,.74)]
verts=[]
for z,h,w in sections:verts.extend([(-w,-z,.82),(w,-z,.82),(-w*.82,-z,h),(w*.82,-z,h)])
faces=[]
for i in range(3):
 a=4*i;b=a+4;faces.extend([(a,a+2,b+2,b),(a+1,b+1,b+3,a+3),(a+2,a+3,b+3,b+2)])
mesh=bpy.data.meshes.new('Cabin');mesh.from_pydata(verts,[],faces);o=bpy.data.objects.new('Glazing and metal roof',mesh);bpy.context.collection.objects.link(o);o.parent=r;mesh.materials.append(glass);mesh.materials.append(paint)
for p in mesh.polygons:p.material_index=1 if p.index==5 else 0
# Close windshield ends, add trim/pillars.
for z,h,w in sections[1:3]:box('Roof pillar',(0,(h+.82)/2,z),(1.38,h-.82,.045),paint,.018)
for s in (-1,1):
 for z in (-1.39,1.38):
  cylinder('Tyre',(s*.86,.36,z),.34,.22,black,'x');cylinder('Alloy wheel',(s*.99,.36,z),.235,.025,steel,'x');cylinder('Hub',(s*1.012,.36,z),.065,.027,dark,'x')
 for z in (-.68,.33):box('Door handle',(s*.88,.78,z),(.035,.045,.17),steel,.012)
 ellipsoid('Mirror',(s*.96,1.0,-.71),(.15,.065,.12),paint)
 for z,m in [(-2.18,lamp),(2.18,red)]:box('Light unit',(s*.60,.65,z),(.43,.18,.07),m,.055)
box('Front intake',(0,.46,-2.19),(.88,.2,.07),dark,.035)
box('Rear plate',(0,.48,2.22),(.30,.13,.024),paper,.005)
# Pack original detail assets before importing separately licensed .gltf.
for p in [o for o in bpy.context.scene.objects if o.name.startswith('detail-')]:
    groups=collections.defaultdict(list)
    for child in list(p.children):
        if child.type=='MESH' and len(child.data.materials)==1:groups[child.data.materials[0].name].append(child)
    for name,meshes in groups.items():
        if len(meshes)<2:continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in meshes:o.select_set(True)
        bpy.context.view_layer.objects.active=meshes[0];bpy.ops.object.join()
export('props')
for name,label,desired in [('sofa_02','detail-sofa',(3,1.20,1.35)),('dining_chair_02','detail-chair',(.90,1.15,.90))]:
 p=root/name/(name+'_1k.gltf')
 if not p.exists():continue
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 bpy.ops.import_scene.gltf(filepath=str(p));meshobjs=[o for o in bpy.context.scene.objects if o.type=='MESH']
 corners=[o.matrix_world@Vector(v) for o in meshobjs for v in o.bound_box]
 lo=Vector(tuple(min(v[i] for v in corners) for i in range(3)));hi=Vector(tuple(max(v[i] for v in corners) for i in range(3)));center=(lo+hi)/2
 container=parent(label)
 for o in list(bpy.context.scene.objects):
  if o!=container and o.parent is None:o.parent=container
 sx,sy,sz=desired[0]/(hi.x-lo.x),desired[2]/(hi.y-lo.y),desired[1]/(hi.z-lo.z);container.scale=(sx,sy,sz);container.location=(-center.x*sx,-center.y*sy,-lo.z*sz)
 export(name)
