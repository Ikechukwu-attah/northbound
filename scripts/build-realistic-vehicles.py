"""Original metric automotive geometry; export Blender PBR GLB for browser instancing.
Run blender -b -t 4 -P scripts/build-realistic-vehicles.py.
"""
import bpy, math, gzip, collections
from pathlib import Path
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
out=Path(__file__).resolve().parents[1]/'public/toronto/detail'
def mat(n,c,r=.5,m=0):
 a=bpy.data.materials.new(n);a.diffuse_color=(*c,1);a.use_nodes=True;p=a.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=m;return a
rubber=mat('Tire rubber',(.018,.019,.021),.86);trim=mat('Satin black trim',(.025,.03,.033),.48);glass=mat('Tinted automotive glazing',(.045,.072,.085),.14,.54);chrome=mat('Machined alloy',(.62,.67,.70),.23,.86);brake=mat('Cast iron brake',(.19,.2,.19),.6,.6);light=mat('Clear headlamp optics',(.85,.9,.94),.13,.35);red=mat('Red lamp lenses',(.57,.014,.021),.22,.25);amber=mat('Indicator',(.95,.35,.025),.23,.2);plate=mat('Ontario white plate',(.89,.89,.85),.57);paintwhite=mat('Pearl white automotive paint',(.83,.84,.82),.22,.38);paintblue=mat('Metallic slate automotive paint',(.055,.105,.155),.21,.56);paintred=mat('Burgundy metallic automotive paint',(.29,.035,.053),.22,.52);ttcred=mat('Transit red',(.68,.019,.018),.29,.25)
def xyz(p):return (p[0],-p[2],p[1])
def parent(n):
 global root
 root=bpy.data.objects.new(n,None);bpy.context.collection.objects.link(root)
def finish(o,n,m,smooth=False):
 o.name=n;o.parent=root;o.data.materials.append(m)
 if smooth:
  for p in o.data.polygons:p.use_smooth=True
 return o
def mesh(n,verts,faces,m,smooth=False):
 me=bpy.data.meshes.new(n);me.from_pydata([xyz(v) for v in verts],[],faces);me.update();o=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(o);return finish(o,n,m,smooth)
def box(n,p,s,m,b=.025,rot=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(p));o=bpy.context.object;o.dimensions=(s[0],s[2],s[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if b:
  mod=o.modifiers.new('Fillet','BEVEL');mod.width=min(b,min(s)*.4);mod.segments=3;bpy.ops.object.modifier_apply(modifier=mod.name);mod=o.modifiers.new('Normal','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=mod.name)
 if rot:o.rotation_euler.y=rot
 return finish(o,n,m)
def cyl(n,p,r,d,m):
 bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=d,location=xyz(p));o=bpy.context.object;o.rotation_euler.y=math.pi/2;return finish(o,n,m,True)
def ell(n,p,s,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,location=xyz(p));o=bpy.context.object;o.scale=(s[0],s[2],s[1]);return finish(o,n,m,True)
def beam(n,a,b,r,m):
 va,vb=Vector(xyz(a)),Vector(xyz(b));v=vb-va;bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=r,depth=v.length,location=(va+vb)/2);o=bpy.context.object;o.rotation_euler=v.to_track_quat('Z','Y').to_euler();return finish(o,n,m,True)
def wheel(x,z,r=.345,w=.22):
 # Rounded tire shoulders, recessed wheel and five alloy spokes.
 bpy.ops.mesh.primitive_torus_add(major_segments=32,minor_segments=12,location=xyz((x,r,z)),major_radius=r*.75,minor_radius=r*.25);o=bpy.context.object;o.rotation_euler.y=math.pi/2;o.scale.z=w/(2*r*.25);finish(o,'Radial tire',rubber,True)
 s=1 if x>0 else -1;face=x+s*w*.43;cyl('Brake rotor',(face-s*.025,r,z),r*.58,.033,brake);cyl('Alloy rim',(face,r,z),r*.69,.035,chrome);cyl('Dark rim well',(face+s*.021,r,z),r*.61,.016,trim)
 for j in range(5):
  a=j*math.tau/5;rr=r*.37;box('Alloy spoke',(face+s*.032,r+math.cos(a)*rr,z+math.sin(a)*rr),(.038,r*.54,r*.105),chrome,.012, -a)
 cyl('Center cap',(face+s*.053,r,z),r*.18,.028,chrome)
def automobile(name,paint,suv=False):
 parent(name);L=4.62 if suv else 4.55;W=.91 if suv else .89;ax=1.37;R=.39 if suv else .345;belt=1.04 if suv else .94
 # Cross sections follow bumper, hood, shoulder and wheel openings. Wheel cut-outs
 # are part of the side surface, not painted over a rectangular block.
 zs=sorted(set([-L/2,-L/2+.07,-L/2+.22,-1.8,-1.1,-.8,0,.8,1.1,1.8,L/2-.22,L/2-.07,L/2]+[round(a+(R+.065)*math.cos(j*math.pi/18),5) for a in [-ax,ax] for j in range(19)]))
 vs=[];fs=[]
 for z in zs:
  end=max(0,(abs(z)-(L/2-.35))/.35);wd=W*(1-.17*end*end);h=belt-.13*end;low=.24
  for a in [-ax,ax]:
   if abs(z-a)<R+.064:low=max(low,R+math.sqrt(max(0,(R+.064)**2-(z-a)**2)))
  vs += [(-wd*.94,low,z),(-wd,low+.035,z),(-wd,h-.16,z),(-wd*.95,h-.035,z),(-wd*.77,h,z),(0,h+.025,z),(wd*.77,h,z),(wd*.95,h-.035,z),(wd,h-.16,z),(wd,low+.035,z),(wd*.94,low,z)]
 for k in range(len(zs)-1):
  for j in range(10):fs.append((k*11+j,k*11+j+1,(k+1)*11+j+1,(k+1)*11+j))
 fs.append(tuple(range(10,-1,-1)));fs.append(tuple((len(zs)-1)*11+j for j in range(11)));o=mesh('Sculpted body and fenders',vs,fs,paint,True)
 # Curved cabin roof, glazed windshield ends, side windows, pillars.
 roof=1.68 if suv else 1.47
 sec=[(-1.25,belt+.04,W*.87),(-.82,roof-.07,W*.72),(-.52,roof,W*.72),(.52 if not suv else 1.05,roof-.01,W*.72),(1.24 if not suv else 1.53,belt+.04,W*.87)]
 for k in range(len(sec)-1):
  z0,h0,w0=sec[k];z1,h1,w1=sec[k+1]
  mesh('Roof / windshield / rear glass',[(-w0,h0,z0),(0,h0+.02,z0),(w0,h0,z0),(-w1,h1,z1),(0,h1+.02,z1),(w1,h1,z1)],[(0,3,4,1),(1,4,5,2)],glass if k in [0,len(sec)-2] else paint,True)
  for s in [-1,1]:
   mesh('Side glass',[(s*W*.89,belt,z0),(s*w0,h0,z0),(s*w1,h1,z1),(s*W*.89,belt,z1)],[(0,1,2,3)],glass)
 for s in [-1,1]:
  for z,h,w in sec[1:-1]:beam('Structural cabin pillar',(s*W*.9,belt,z),(s*w,h,z),.031,paint)
  beam('Chrome belt trim',(s*W*.90,belt,-1.25),(s*W*.90,belt,sec[-1][0]),.012,chrome)
  for z in [-.60,.50]:
   box('Door pull',(s*(W+.002),belt-.16,z),(.045,.045,.18),chrome,.018)
   box('Door seam',(s*(W+.006),belt-.34,z+.29),(.009,.31,.012),trim,.003)
  ell('Mirror housing',(s*(W+.10),belt+.15,-.75),(.15,.07,.105),paint);box('Mirror glass',(s*(W+.10),belt+.15,-.67),(.19,.09,.02),chrome,.02)
  for z in [-ax,ax]:wheel(s*(W-.065),z,R,.24)
  # Lens modules wrap round the nose and tail.
  for end,material in [(-1,light),(1,red)]:
   pz=end*(L/2-.035);box('Lamp cluster',(s*.62,belt-.24,pz),(.40,.14,.08),trim,.05);box('Lens',(s*.62,belt-.23,pz+end*.04),(.35,.105,.029),material,.036);box('Light signature',(s*.62,belt-.19,pz+end*.05),(.31,.023,.02),light if end<0 else red,.01)
  box('Side sill',(s*(W-.02),.28,0),(.14,.13,2.05),trim,.045)
 box('Front lower intake',(0,.43,-L/2+.025),(.96,.22,.105),trim,.065)
 for i in range(5):box('Grille louvre',(0,.36+i*.035,-L/2-.033),(.87,.014,.014),chrome,.003)
 box('Plate rear',(0,.51,L/2+.035),(.32,.155,.025),plate,.007);box('Plate front',(0,.56,-L/2-.044),(.32,.155,.025),plate,.007)
 box('Lower rear valance',(0,.29,L/2-.075),(1.46,.13,.15),trim,.046)
automobile('car-white',paintwhite);automobile('car-slate',paintblue);automobile('car-red-suv',paintred,True)
def bus():
 parent('ttc-bus');L=11.9
 box('Curved transit body',(0,1.69,0),(2.50,2.68,L),ttcred,.22);box('Wraparound black window band',(0,2.03,0),(2.53,1.25,L-.20),trim,.13);box('White lower-panel band',(0,1.22,0),(2.55,.36,L-.10),paintwhite,.08)
 for s in [-1,1]:
  for z in [-4.8,-3.45,-2.05,-.65,.75,2.15,3.55,4.75]:
   if s<0 and z in [-.65,4.75]:continue
   box('Reflective side window',(s*1.28,2.05,z),(.045,1.00,1.16),glass,.025);box('Window gasket',(s*1.31,2.50,z),(.025,.025,1.14),chrome,.005)
  for z in [-.65,4.75]:
   if s==1:continue
   box('Passenger door',(s*1.30,1.52,z),(.078,2.12,1.16),trim,.035)
   for dz in [-.285,.285]:box('Door glazing',(s*1.35,1.68,z+dz),(.024,1.67,.49),glass,.017)
   box('Step marking',(s*1.35,.5,z),(.026,.07,1.10),amber,.005)
  for z in [-3.45,3.45]:wheel(s*1.13,z,.51,.28)
  box('Mirror support',(s*1.35,2.48,5.3),(.36,.09,.17),trim,.025);box('Transit mirror',(s*1.57,2.27,5.3),(.13,.40,.22),trim,.045)
  box('Front headlight',(s*.97,.93,6.0),(.35,.30,.09),trim,.05);box('Headlight optics',(s*.97,.93,6.06),(.24,.13,.04),light,.023);box('Rear LED lamp',(s*1.0,1,-6.0),(.22,.40,.05),red,.03)
 box('Windshield',(0,2.03,5.99),(2.26,1.18,.11),glass,.10);box('Windshield divider',(0,2.02,6.055),(.04,1.14,.027),trim,.006)
 for x in [-.58,.58]:box('Wiper',(x,1.52,6.06),(.78,.035,.026),trim,.009)
 box('Destination panel',(0,2.86,5.98),(2.12,.31,.08),trim,.04);box('Rear window',(0,2.08,-5.99),(2.03,.87,.08),glass,.07)
 box('Front bumper',(0,.48,6.0),(2.40,.25,.12),ttcred,.075);box('Rear engine door',(0,1.0,-6.0),(1.59,.77,.06),ttcred,.035)
 for i in range(9):box('Rear radiator slot',(0,.74+i*.059,-6.04),(1.29,.025,.025),trim,.005)
 # Winged emblem geometry and route indicator housing use original geometry; paint scheme follows the modern red/white LFS.
 for side in [-1,1]:
  box('Wing badge backing',(side*1.296,1.23,.2),(.03,.25,.82),ttcred,.025)
  for i in range(3):
   for sign in [-1,1]:box('Wing detail',(side*1.316,1.17+i*.055,.2+sign*.25),(.02,.025,.25-i*.036),paintwhite,.005)
 box('Front badge',(0,1.18,6.058),(.56,.21,.032),ttcred,.015)
 for i in range(3):
  for sign in [-1,1]: box('Front badge wing',(sign*.19,1.13+i*.045,6.082),(.19-i*.025,.02,.015),paintwhite,.005)
 box('Roof HVAC',(0,3.1,-2.8),(1.75,.24,3.0),paintwhite,.12)
 for i in range(10): box('HVAC grille',(0,3.25,-4+i*.25),(1.43,.015,.055),trim,.008)
bus()
# Original Toronto Flexity-inspired single-ended five-section car, metric
# (30.186 m bumper-to-bumper, 2.54 m body). TTC vehicle engineering report.
parent('ttc-streetcar')
bounds=[-15.093,-7.60,-3.50,3.50,7.60,15.093]
for k in range(5):
 lo,hi=bounds[k],bounds[k+1];z=(lo+hi)/2;length=hi-lo-.26
 # Transverse shell sections taper at the ends and around the roof.
 bodyLength=length-(.58 if k in [0,4] else 0)
 bodyZ=z+(.29 if k==0 else -.29 if k==4 else 0)
 box('White low-floor bodyside',(0,1.63,bodyZ),(2.50,2.65,bodyLength),paintwhite,.22)
 box('Red skirt',(0,.57,bodyZ),(2.51,.57,bodyLength-.08),ttcred,.16)
 box('Red roof shoulder',(0,2.95,bodyZ),(2.49,.21,bodyLength-.05),ttcred,.09)
 box('Light gray roof',(0,3.10,bodyZ),(2.37,.26,bodyLength-.10),paintwhite,.10)
 for side in [-1,1]:
  box('Continuous charcoal glazing surround',(side*1.256,2.04,bodyZ),(.022,1.33,bodyLength-.16),trim,.008)
  # Four pairs of curb-side passenger doors across articulated modules.
  door=side<0 and k in [0,1,3,4]
  dz=bodyZ+(.65 if k==4 else -.40 if k==0 else 0)
  if door:
   box('Flush double passenger doors',(side*1.259,1.49,dz),(.026,2.30,1.30),trim,.009)
   for d in [-.33,.33]:
    box('Passenger door tinted glass',(side*1.273,1.71,dz+d),(.012,1.60,.53),glass,.005)
    box('Passenger door lower white panel',(side*1.273,.67,dz+d),(.012,.44,.53),paintwhite,.005)
   box('Yellow threshold',(side*1.269,.40,dz),(.02,.055,1.25),amber,.006)
  for j in range(max(2,int(bodyLength/1.45))):
   count=max(2,int(bodyLength/1.45));step=(bodyLength-.24)/count;w=bodyZ-bodyLength/2+.12+(j+.5)*step
   if door and abs(w-dz)<.66+step*.50:continue
   box('Tinted passenger window',(side*1.267,2.06,w),(.013,1.13,step-.075),glass,.006)
  box('Red sill stripe',(side*1.263,.94,bodyZ),(.014,.12,bodyLength-.18),ttcred,.005)
  if k in [0,2,4]:
   for wheelz in [bodyZ-.91,bodyZ+.91]:
    cyl('Steel rail wheel',(side*.75,.34,wheelz),.34,.16,brake)
 if k in [0,2,4]:
  box('Recessed roof equipment',(0,3.25,bodyZ),(1.52,.21,bodyLength*.47),chrome,.08)
  for dz in [-.46,-.23,0,.23,.46]:
   box('Roof ventilation louvers',(0,3.364,bodyZ+dz),(1.33,.024,.045),trim,.008)
for z in bounds[1:-1]:
 for d in [-.11,-.055,0,.055,.11]:
  box('Flexible rubber bellows',(0,1.69,z+d),(2.38,2.58,.045),rubber,.014)
# Shaped wraparound front: continuous windscreen with curved corner panels,
# sloped roof and narrow red nose (no duplicate driver cab at the rear).
for sign in [-1,1]:
 z=sign*14.62
 box('Tapered end shell',(0,1.62,z),(2.38,2.58,.85),ttcred,.23)
 box('End white lower panel',(0,.80,sign*14.96),(2.06,.36,.15),paintwhite,.06)
 box('Dark wraparound end glass',(0,2.04,sign*15.055),(2.13,1.26,.065),glass,.024)
 for side in [-1,1]:
  mesh('Wraparound corner glass',[(side*1.067,1.42,sign*15.085),(side*1.202,1.42,sign*14.55),(side*1.202,2.66,sign*14.55),(side*1.067,2.66,sign*15.085)],[(0,1,2,3)],glass)
  box('End light cluster',(side*.84,.99,sign*15.076),(.23,.37,.032),trim,.012)
  for yy in [.89,1.08]:box('LED light',(side*.84,yy,sign*15.095),(.16,.092,.018),light if sign==1 else red,.009)
 if sign==1:
  box('Front destination display',(0,2.81,15.06),(1.80,.25,.065),trim,.023)
  box('Windscreen wiper',(.31,1.64,15.098),(.035,.43,.016),trim,.004, -.50)
 else:box('Rear fleet-number panel',(0,2.81,-15.06),(.65,.20,.035),paintwhite,.01)
box('Pantograph mount',(0,3.40,-3),(1.38,.12,1.26),trim,.04)
for side in [-1,1]:
 beam('Pantograph lower arm',(side*.40,3.46,-3.49),(side*.24,4.09,-2.25),.052,chrome)
 beam('Pantograph upper arm',(side*.24,4.09,-2.25),(side*.35,4.68,-3.03),.046,chrome)
box('Contact strip',(0,4.71,-3.03),(1.45,.075,.25),trim,.02)
# Merge each material under each named root for efficient instanced drawing.
for p in [o for o in bpy.context.scene.objects if o.type=='EMPTY']:
 groups=collections.defaultdict(list)
 for o in list(p.children):groups[o.data.materials[0].name].append(o)
 for n,group in groups.items():
  bpy.ops.object.select_all(action='DESELECT')
  for o in group:o.select_set(True)
  bpy.context.view_layer.objects.active=group[0]
  if len(group)>1:bpy.ops.object.join()
  group[0].name=p.name+' - '+n
p=out/'vehicles.glb';bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',export_apply=True,export_yup=True);data=gzip.compress(p.read_bytes(),compresslevel=7,mtime=0);p.unlink()
for old in out.glob('vehicles.glb.gz.part*'):old.unlink()
for i in range(0,len(data),700*1024):(out/('vehicles.glb.gz.part%02d'%(i//(700*1024)))).write_bytes(data[i:i+700*1024])
print('VEHICLES',len(data),flush=True)
