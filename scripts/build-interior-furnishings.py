"""Original modular furniture for Northbound. Run: blender -b -t 4 -P scripts/build-interior-furnishings.py.
Dimensions are local game units; runtime scales X/Z to the collision footprint."""
import bpy, math, random, gzip, collections
from pathlib import Path
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name,color,rough=.65,metal=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    return m
oak=mat('Natural oak',(.43,.24,.12),.52); walnut=mat('Walnut',(.19,.09,.045),.48); textile=mat('Woven teal',(.075,.20,.21),.91);linen=mat('Warm linen',(.78,.73,.62),.91);white=mat('Ivory cotton',(.89,.86,.78),.9); steel=mat('Powder coated steel',(.035,.04,.045),.4,.35);glass=mat('Screen glass',(.055,.11,.15),.22,.2); ceramic=mat('Terracotta',(.44,.19,.09),.82);green=mat('Leaf green',(.08,.25,.09),.7)
def root(name):
    global r
    r=bpy.data.objects.new('furn-'+name,None);bpy.context.collection.objects.link(r)
def box(name,xyz,size,m,bevel=.035):
    x,y,z=xyz;w,h,d=size
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y));o=bpy.context.object;o.name=name;o.dimensions=(w,d,h);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        b=o.modifiers.new('Rounded edges','BEVEL');b.width=min(bevel,min(size)*.45);b.segments=3;bpy.ops.object.modifier_apply(modifier=b.name)
    o.data.materials.append(m);o.parent=r
    return o
def legs(w,d,h=.54):
    for x in (-w/2+.14,w/2-.14):
        for z in (-d/2+.14,d/2-.14):box('Leg',(x,h/2,z),(.10,h,.10),steel,.012)
def worktop(w,d):
    legs(w,d,1.07);box('Solid wood top',(0,1.12,0),(w,.12,d),oak,.025)
root('bed');box('Platform',(0,.30,0),(2,.35,3.1),walnut);legs(2,3.1,.13);box('Upholstered headboard',(0,1,-1.45),(2,1.8,.20),textile,.08);box('Mattress',(0,.60,.04),(1.90,.28,2.88),white,.12);box('Duvet',(0,.79,.37),(1.92,.18,2.25),linen,.08)
for x in (-.47,.47):box('Pillow',(x,.85,-.98),(.82,.24,.61),white,.11)
box('Folded throw',(0,.90,1.02),(1.91,.08,.65),textile,.03)
root('sofa');legs(3,1.35,.17);box('Upholstered frame',(0,.43,0),(3,.48,1.35),textile,.12);box('Back frame',(0,1,.51),(2.98,.86,.30),textile,.09)
for x in (-1.36,1.36):box('Rounded arm',(x,.85,0),(.27,.73,1.33),textile,.10)
for x in (-.60,.60):
    box('Seat cushion',(x,.76,-.1),(1.16,.22,.93),textile,.10);box('Back cushion',(x,1.10,.34),(1.17,.58,.28),textile,.10)
box('Accent pillow',(-1.04,1.04,.02),(.37,.44,.25),linen,.10)
root('desk');worktop(2.8,1.25)
box('Monitor base',(0,1.20,-.27),(.58,.045,.35),steel,.012);box('Monitor stand',(0,1.48,-.34),(.12,.55,.10),steel,.02);box('Monitor',(0,1.78,-.37),(1.14,.65,.09),steel,.03);box('Display',(0,1.78,-.316),(1.04,.56,.018),glass,.008);box('Keyboard',(0,1.21,.26),(.77,.045,.26),steel,.012);box('Mouse',(.58,1.23,.25),(.13,.08,.22),steel,.04)
for z in (-.5,.5):box('Drawer unit',(-.91,.56,z*.4),(.63,.98,.42),walnut,.025)
root('table');worktop(3,1.8)
root('chair');legs(.9,.9,.50);box('Seat',(0,.59,0),(.88,.19,.85),textile,.09);box('Backrest',(0,1.21,-.34),(.84,.83,.17),textile,.08)
for x in (-.36,.36):box('Back support',(x,.91,-.36),(.07,.80,.07),steel,.015)
root('wardrobe');box('Cabinet',(0,1.28,0),(1.1,2.56,1.7),oak,.025)
for z in (-.41,.41):
    box('Cabinet door',(.53,1.30,z),(.04,2.37,.78),walnut,.012);box('Brushed metal handle',(.57,1.30,z*.28),(.05,.35,.05),steel,.013)
root('plant')
bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=.26,radius2=.38,depth=.54,location=(0,0,.27));o=bpy.context.object;o.name='Terra cotta planter';o.data.materials.append(ceramic);o.parent=r
box('Soil',(0,.53,0),(.55,.04,.55),walnut,.02)
rng=random.Random(29)
for k in range(15):
    a=k*2.39996;height=.7+rng.random()*.82;rad=.18+rng.random()*.14
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=(math.cos(a)*rad,math.sin(a)*rad,height));o=bpy.context.object;o.name='Leaf';o.scale=(.12,.055,.27);o.rotation_euler=(.55*math.sin(a),.55*math.cos(a),a);o.data.materials.append(green);o.parent=r
# Contemporary commercial fit-out: separate models, not a global recolour of homes.
laminate=mat('Office matte white laminate',(.79,.81,.82),.36)
lightgrey=mat('Light grey powder coating',(.52,.56,.59),.43,.18)
charcoal=mat('Charcoal mesh textile',(.045,.052,.059),.94)
silver=mat('Anodized aluminium',(.54,.58,.61),.3,.66)
paper=mat('Printer paper',(.93,.94,.95),.88)
screen=mat('Active display',(.14,.22,.29),.27,.13)
blue=mat('Blue folder',(.08,.24,.49),.72)
def cylinder(name,xyz,radius,depth,material,angle=0):
    x,y,z=xyz;bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=radius,depth=depth,location=(x,-z,y))
    o=bpy.context.object;o.name=name;o.rotation_euler[1]=angle;o.data.materials.append(material);o.parent=r
    return o
def office_top(w,d):
    for x in (-w/2+.19,w/2-.19):
        box('T-frame upright',(x,.54,0),(.12,1.08,.16),lightgrey,.018)
        box('T-frame floor rail',(x,.05,0),(.14,.10,d-.12),lightgrey,.02)
    box('Cable support beam',(0,.88,-.18),(w-.34,.10,.10),lightgrey,.01)
    box('White laminate top',(0,1.12,0),(w,.085,d),laminate,.02)
def monitor(x):
    box('Monitor stand base',(x,1.19,-.34),(.38,.045,.29),steel,.02)
    box('Monitor stand',(x,1.43,-.42),(.08,.48,.08),steel,.013)
    box('Slim display housing',(x,1.68,-.42),(1.02,.58,.065),steel,.025)
    box('Display panel',(x,1.68,-.381),(.963,.526,.014),screen,.008)
    box('Application header',(x,1.90,-.369),(.94,.055,.007),lightgrey,.003)
    box('Code editor sidebar',(x-.405,1.66,-.368),(.12,.40,.007),glass,.003)
    for n in range(7):
        w=.26+.045*((n*7)%8)
        box('Screen line',(x-.29+w/2,1.85-.049*n,-.367),(w,.018,.006),blue if n%3==0 else lightgrey,.003)
root('office-desk');office_top(2.8,1.25);monitor(-.48);monitor(.55)
box('White filing pedestal',(-.97,.49,.12),(.55,.94,.68),laminate,.03)
for j in range(3):
    y=.21+j*.28;box('Drawer face',(-.97,y,.48),(.51,.255,.035),lightgrey,.014);box('Recessed pull',(-.97,y+.07,.507),(.24,.03,.02),steel,.01)
box('Keyboard body',(0,1.19,.22),(.85,.045,.28),steel,.014)
for row in range(5):
    for col in range(14):box('Keyboard key',(-.37+col*.056,1.22,.115+row*.052),(.047,.022,.043),charcoal,.006)
box('Mouse',(.62,1.21,.24),(.15,.09,.22),steel,.045)
box('Notebook',(.98,1.17,-.13),(.29,.04,.39),blue,.008)
box('Notebook page',(.98,1.195,-.13),(.265,.01,.36),paper,.003)
cylinder('Paper coffee cup',(1.09,1.29,.37),.085,.23,paper);cylinder('Cup lid',(1.09,1.415,.37),.09,.025,steel)
root('office-table');office_top(3,1.8)
box('Power module',(0,1.173,0),(.55,.016,.20),lightgrey,.018)
for x in (-.15,.12):box('Electrical socket',(x,1.185,0),(.085,.008,.075),steel,.008)
for x,z in [(-.85,.32),(.72,-.3)]:
    box('Meeting pad',(x,1.177,z),(.34,.026,.44),paper,.007)
    box('Pen',(x+.12,1.202,z),(.025,.025,.32),steel,.009)
root('office-chair')
cylinder('Gas lift',(0,.40,0),.073,.46,silver)
for n in range(5):
    a=n*math.tau/5;leg=box('Five-star base',(math.sin(a)*.17,.12,math.cos(a)*.17),(.10,.10,.36),steel,.021);leg.rotation_euler[2]=-a
    cylinder('Caster',(math.sin(a)*.35,.085,math.cos(a)*.35),.072,.085,steel,math.pi/2)
box('Moulded seat',(0,.66,0),(.83,.17,.80),charcoal,.08)
box('Backrest shell',(0,1.2,-.34),(.80,.90,.16),steel,.08)
box('Mesh backrest',(0,1.2,-.245),(.70,.78,.045),charcoal,.045)
for x in (-.38,.38):
    box('Arm support',(x,.87,0),(.075,.35,.10),steel,.016)
    box('Arm pad',(x,1.055,.02),(.12,.09,.47),charcoal,.035)
root('office-wardrobe')
box('White storage cabinet',(0,1.25,0),(1.07,2.5,1.66),laminate,.035)
for z in (-.41,.41):
    box('Light grey cabinet door',(.527,1.27,z),(.04,2.39,.78),lightgrey,.02)
    box('Brushed metal pull',(.56,1.25,z*.23),(.065,.34,.045),silver,.016)
root('office-counter')
box('Reception case',(0,.72,0),(3.25,1.44,1.25),laminate,.045)
box('Reception work surface',(0,1.19,-.26),(3.10,.08,.74),lightgrey,.018)
box('Reception transaction top',(0,1.48,.35),(3.28,.07,.45),laminate,.025)
box('Reception charcoal inset base',(0,.09,0),(3.06,.14,1.10),steel,.02)
box('Reception front panel',(0,.82,.63),(2.90,.90,.025),lightgrey,.02)
box('Reception computer',(0,1.57,-.34),(.84,.54,.08),steel,.02)
box('Reception display',(0,1.57,-.292),(.77,.46,.016),screen,.006)
root('office-plant')
cylinder('Light stone planter',(0,.36,0),.34,.70,lightgrey)
cylinder('Topsoil',(0,.72,0),.31,.025,walnut)
for k in range(19):
    a=k*2.39996;height=.86+rng.random()*.85;rad=.13+rng.random()*.20
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,location=(math.cos(a)*rad,math.sin(a)*rad,height))
    o=bpy.context.object;o.name='Plant leaf';o.scale=(.12,.04,.27);o.rotation_euler=(.58*math.sin(a),.58*math.cos(a),a);o.data.materials.append(green);o.parent=r
# Batch each root's original geometry by material to keep draw calls bounded.
for parent in [o for o in bpy.context.scene.objects if o.name.startswith('furn-')]:
    groups=collections.defaultdict(list)
    for child in list(parent.children):
        if child.type=='MESH' and len(child.data.materials)==1:
            groups[child.data.materials[0].name].append(child)
    for name,objects in groups.items():
        if len(objects)<2:continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        bpy.ops.object.join()
        bpy.context.object.name=parent.name+' '+name
out=Path(__file__).resolve().parents[1]/'public/toronto/furnishings.glb'
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_apply=True)
out.with_suffix('.glb.gz').write_bytes(gzip.compress(out.read_bytes(),compresslevel=9,mtime=0))
out.unlink()
