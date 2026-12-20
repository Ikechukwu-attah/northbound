"""Offline Blender 4.3+ character build using MPFB 2.0.18 + CC0 system assets.
Usage: blender -b --python scripts/build-realistic-characters.py -- MPFB_SRC SYSTEM_ASSETS OUT
Model exports are CC0-derived; Blender and MPFB are build tools only.
"""
import bpy,sys,math,pathlib,gzip
from mathutils import Vector,Quaternion
src,assets,out=map(pathlib.Path,sys.argv[sys.argv.index('--')+1:])
out.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(src))
# Source checkout is not installed as a Blender extension; isolate build preferences.
bpy.utils.extension_path_user=lambda package,*args,**kwargs:str(out.parent/'mpfb-build-user')
bpy.ops.preferences.addon_enable(module='mpfb')
from mpfb.services.humanservice import HumanService
from mpfb.services.targetservice import TargetService
from mpfb.services.clothesservice import ClothesService
def texmat(obj,name,mhmat=None,diffuse=None,alpha=False):
    vals={}
    if mhmat:
        for line in mhmat.read_text().splitlines():
            l=line.split(' ',1)
            if len(l)==2: vals[l[0]]=l[1].strip()
        if not diffuse and vals.get('diffuseTexture'):diffuse=mhmat.parent/vals['diffuseTexture']
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    obj.data.materials.clear();obj.data.materials.append(mat)
    nodes=mat.node_tree.nodes;links=mat.node_tree.links;b=nodes.get('Principled BSDF');b.inputs['Roughness'].default_value=.68
    def image(path,kind):
        if not path or not path.exists():return None
        im=bpy.data.images.load(str(path),check_existing=True)
        limit=1024 if name=='Skin' else 512
        if max(im.size)>limit:
            factor=limit/max(im.size);im.scale(round(im.size[0]*factor),round(im.size[1]*factor))
        temp=out.parent/'character-textures';temp.mkdir(exist_ok=True);im.filepath_raw=str(temp/(path.stem+'-resized.png'));im.file_format='PNG';im.save()
        if kind=='normal':im.colorspace_settings.name='Non-Color'
        n=nodes.new('ShaderNodeTexImage');n.image=im;return n
    n=image(diffuse,'color')
    if n:
        links.new(n.outputs['Color'],b.inputs['Base Color'])
        if alpha:
            links.new(n.outputs['Alpha'],b.inputs['Alpha']);mat.surface_render_method='DITHERED'
    n=image(mhmat.parent/vals['normalmapTexture'] if mhmat and vals.get('normalmapTexture') else None,'normal')
    if n:
        normal=nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.55;links.new(n.outputs['Color'],normal.inputs['Color']);links.new(normal.outputs['Normal'],b.inputs['Normal'])
    return mat
def add(h,kind,folder,name,matname,alpha=False):
    directory=assets/folder/name;mh=directory/(name+'.mhclo')
    obj=HumanService.add_mhclo_asset(str(mh),h,asset_type=kind,subdiv_levels=0,material_type='GAMEENGINE')
    if folder=='eyes':texmat(obj,matname,diffuse=assets/'eyes/materials/brown_eye.png')
    else:texmat(obj,matname,mhmat=directory/(name+'.mhmat'),alpha=alpha)
    return obj
def pose(rig,frame,phase,walk):
    bones=rig.pose.bones
    for b in bones:b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion()
    for sign,side in [(1,'l'),(-1,'r')]:
        swing=math.sin(phase)*sign if walk else 0
        def rotation(name,x=0,y=0,z=0):
            b=bones[name+'_'+side];q=b.bone.matrix_local.to_quaternion()
            rot=Quaternion((1,0,0),math.radians(x))@Quaternion((0,1,0),math.radians(y))@Quaternion((0,0,1),math.radians(z))
            b.rotation_quaternion=q.inverted()@rot@q
        rotation('upperarm',-swing*19,sign*39)
        rotation('lowerarm',22+swing*6,sign*5)
        rotation('thigh',swing*20,sign*4)
        rotation('calf',-max(0,-swing)*31)
        rotation('foot',max(0,-swing)*12)
    b=bones['spine_03'];b.rotation_quaternion=Quaternion((0,0,1),math.sin(phase)*.035 if walk else math.sin(phase)*.008)
    for b in bones:b.keyframe_insert('rotation_quaternion',frame=frame,group=b.name)
def build(gender,complexion):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    for action in list(bpy.data.actions):bpy.data.actions.remove(action)
    m=TargetService.get_default_macro_info_dict();m.update(gender=1.0 if gender=='male' else 0.0,age=.44,muscle=.46,weight=.48)
    race='african' if complexion=='dark' else 'caucasian';m['race']={k:float(k==race) for k in ['african','asian','caucasian']}
    h=HumanService.create_human(macro_detail_dict=m)
    rig=HumanService.add_builtin_rig(h,'game_engine');rig.name='CharacterRig'
    name='young_'+race+'_'+gender
    texmat(h,'Skin',assets/'skins'/name/(name+'.mhmat'))
    suit=gender+'_casualsuit01'
    add(h,'Clothes','clothes',suit,'Clothing')
    add(h,'Clothes','clothes','shoes01','Shoes')
    add(h,'Hair','hair','short01' if gender=='male' else 'bob01','Hair',True)
    add(h,'Eyebrows','eyebrows','eyebrow001','Brows',True)
    add(h,'Eyes','eyes','low-poly','Eyes')
    # Remove helper and clothes-occluded skin geometry without applying the armature.
    bpy.ops.object.select_all(action='DESELECT');h.select_set(True);bpy.context.view_layer.objects.active=h
    if h.data.shape_keys:bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
    groups=[g.index for g in h.vertex_groups if g.name.startswith('Delete.')]
    delete=[v.index for v in h.data.vertices if any(g.group in groups and g.weight>.5 for g in v.groups)]
    if delete:
        vg=h.vertex_groups.new(name='OccludedSkin');vg.add(delete,1,'REPLACE');mask=h.modifiers.new('Occluded skin','MASK');mask.vertex_group=vg.name;mask.invert_vertex_group=True
    for obj in list(bpy.context.scene.objects):
        if obj.type!='MESH':continue
        bpy.context.view_layer.objects.active=obj
        if obj.data.shape_keys:bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
        for mod in list(obj.modifiers):
            if mod.type=='MASK':
                bpy.ops.object.modifier_apply(modifier=mod.name)
        for face in obj.data.polygons:face.use_smooth=True
    rig.animation_data_create()
    for label,walk,length in [('Idle',False,48),('Walk',True,28)]:
        action=bpy.data.actions.new(label);rig.animation_data.action=action;action.use_fake_user=True
        for i in range(0,9):pose(rig,1+round(length*i/8),i*math.tau/8,walk)
        for fc in action.fcurves:
            for k in fc.keyframe_points:k.interpolation='LINEAR'
    rig.animation_data.action=bpy.data.actions['Idle'];bpy.context.scene.frame_set(1);bpy.context.scene.render.fps=30
    p=out/(gender+'-'+complexion+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_apply=False,export_image_format='JPEG',export_jpeg_quality=82)
    compressed=gzip.compress(p.read_bytes(),compresslevel=9,mtime=0);p.unlink()
    for i in range(0,len(compressed),700*1024):(out/(gender+'-'+complexion+'.glb.gz.part'+str(i//(700*1024)).zfill(2))).write_bytes(compressed[i:i+700*1024])
    print('CHARACTER',gender,complexion,len(compressed),flush=True)
for gender in ['male','female']:
    for complexion in ['dark','light']:build(gender,complexion)
