"""Run with Blender: blender -b -t 4 -P Tools/export_blender.py
Build individual detailed props and rigged character FBX files from bundled GLBs.
"""
import bpy
from pathlib import Path

STAGED = Path(__file__).resolve().parents[1] / 'Staged'
DEST = STAGED / 'fbx'
DEST.mkdir(exist_ok=True)


def load(filename):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = 1
    bpy.ops.import_scene.gltf(filepath=str(STAGED/filename))


def export(name, objects, animated=False):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = next(o for o in objects if o.type in ('MESH','ARMATURE'))
    bpy.ops.export_scene.fbx(filepath=str(DEST/(name+'.fbx')), use_selection=True,
        object_types={'ARMATURE','MESH','EMPTY'}, apply_unit_scale=True, apply_scale_options='FBX_SCALE_UNITS',
        axis_forward='-Y', axis_up='Z', add_leaf_bones=False, path_mode='COPY', embed_textures=True,
        bake_anim=animated, bake_anim_use_all_actions=animated, bake_anim_use_nla_strips=animated)


def children(root):
    return [root, *root.children_recursive]


for filename,prefix in [('furnishings.glb','furn-'),('props.glb','detail-')]:
    load(filename)
    roots = [o for o in bpy.context.scene.objects if o.type == 'EMPTY' and o.name.startswith(prefix)]
    assert roots, filename
    for root in roots:
        descendants = children(root)
        assert any(o.type=='MESH' for o in descendants), root.name
        export(root.name.replace('-','_'),descendants)

for filename in ['sofa_02.glb','dining_chair_02.glb']:
    load(filename)
    export(Path(filename).stem,list(bpy.context.scene.objects))

for name in ['male-dark','male-light','female-dark','female-light']:
    load(name+'.glb')
    assert any(o.type=='ARMATURE' for o in bpy.context.scene.objects), name
    export('human_'+name.replace('-','_'),list(bpy.context.scene.objects),True)
print('Prepared',len(list(DEST.glob('*.fbx'))),'FBX assets')
