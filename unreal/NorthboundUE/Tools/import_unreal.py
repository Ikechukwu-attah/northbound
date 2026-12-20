"""Run only inside Unreal Editor Python after prepare_data.py and export_blender.py.
Creates a playable level and imports licensed textures, meshes, skins and animations.
Generated .uasset/.umap files must be inspected and saved by UE on the target machine.
"""
from pathlib import Path
import json
import unreal as u

ROOT = Path(u.Paths.project_dir()).resolve()
STAGED = ROOT / 'Staged'
BASE = '/Game/NorthboundAssets'
TOOLS = u.AssetToolsHelpers.get_asset_tools()
ED = u.EditorAssetLibrary
MEL = u.MaterialEditingLibrary


def task(path, folder, name, options=None):
    if not path.is_file():
        raise FileNotFoundError(path)
    t = u.AssetImportTask()
    t.set_editor_property('filename', str(path))
    t.set_editor_property('destination_path', folder)
    t.set_editor_property('destination_name', name)
    t.set_editor_property('automated', True)
    t.set_editor_property('replace_existing', True)
    t.set_editor_property('save', True)
    if options:
        t.set_editor_property('options', options)
    TOOLS.import_asset_tasks([t])
    result = [ED.load_asset(p) for p in t.get_editor_property('imported_object_paths')]
    if not result:
        raise RuntimeError('Import returned no assets: ' + str(path))
    return result


def texture(path, channel):
    name = 'T_' + path.stem.replace('-', '_')
    result = task(path, BASE+'/Textures', name)
    tex = next(a for a in result if isinstance(a,u.Texture2D))
    if channel == 'normal':
        tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_NORMALMAP)
        tex.set_editor_property('srgb',False)
    elif channel == 'rough':
        tex.set_editor_property('srgb',False)
        tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_MASKS)
    ED.save_loaded_asset(tex)
    return tex


def material(name, prefix=None, rgb=(.5,.5,.5), rough=.65, metal=0):
    folder = BASE+'/Materials'
    path = folder+'/M_'+name
    m = ED.load_asset(path) if ED.does_asset_exist(path) else TOOLS.create_asset('M_'+name,folder,u.Material,u.MaterialFactoryNew())
    MEL.delete_all_material_expressions(m)
    def scalar(value, prop, y):
        ex = MEL.create_material_expression(m,u.MaterialExpressionConstant,-280,y)
        ex.set_editor_property('r',value)
        MEL.connect_material_property(ex,'',prop)
    def sample(ch, prop, y):
        p = STAGED/(prefix+'-'+ch+'.jpg') if prefix else None
        if p and p.is_file():
            ex = MEL.create_material_expression(m,u.MaterialExpressionTextureSample,-320,y)
            ex.set_editor_property('texture',texture(p,ch))
            if ch == 'normal':
                ex.set_editor_property('sampler_type',u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
            elif ch == 'rough':
                ex.set_editor_property('sampler_type',u.MaterialSamplerType.SAMPLERTYPE_MASKS)
            MEL.connect_material_property(ex,'R' if ch=='rough' else 'RGB',prop)
            return True
        return False
    if not sample('diff',u.MaterialProperty.MP_BASE_COLOR,0):
        c = MEL.create_material_expression(m,u.MaterialExpressionConstant3Vector,-320,0)
        c.set_editor_property('constant',u.LinearColor(*rgb,1))
        MEL.connect_material_property(c,'',u.MaterialProperty.MP_BASE_COLOR)
    if not sample('rough',u.MaterialProperty.MP_ROUGHNESS,300):
        scalar(rough,u.MaterialProperty.MP_ROUGHNESS,300)
    sample('normal',u.MaterialProperty.MP_NORMAL,600)
    scalar(metal,u.MaterialProperty.MP_METALLIC,900)
    # Source municipal meshes can retain isolated winding inconsistencies.
    m.set_editor_property('two_sided',True)
    MEL.recompile_material(m)
    ED.save_loaded_asset(m)


def fbx(path, skeletal):
    options = u.FbxImportUI()
    options.set_editor_property('automated_import_should_detect_type',False)
    options.set_editor_property('mesh_type_to_import',u.FBXImportType.FBXIT_SKELETAL_MESH if skeletal else u.FBXImportType.FBXIT_STATIC_MESH)
    options.set_editor_property('import_as_skeletal',skeletal)
    options.set_editor_property('import_mesh',True)
    options.set_editor_property('import_materials',True)
    options.set_editor_property('import_textures',True)
    if skeletal:
        options.set_editor_property('import_animations',True)
        folder = BASE+'/Characters/'+path.stem
    else:
        options.static_mesh_import_data.set_editor_property('combine_meshes',True)
        options.static_mesh_import_data.set_editor_property('auto_generate_collision',False)
        options.static_mesh_import_data.set_editor_property('generate_lightmap_u_vs',True)
        folder=BASE+'/Props'
    imported=task(path,folder,path.stem,options)
    cls = u.SkeletalMesh if skeletal else u.StaticMesh
    mesh=next((a for a in imported if isinstance(a,cls)),None)
    if not mesh:
        raise RuntimeError('Missing imported mesh: '+str(path))
    if not skeletal:
        expected=folder+'/'+path.stem
        if mesh.get_path_name().split('.')[0]!=expected:
            if ED.does_asset_exist(expected):
                raise RuntimeError('Conflicting mesh name '+expected)
            if not ED.rename_asset(mesh.get_path_name(),expected):
                raise RuntimeError('Could not normalize mesh name '+expected)
        ED.save_loaded_asset(mesh)
    animations=[a.get_path_name() for a in imported if isinstance(a,u.AnimSequence)]
    return {'mesh':mesh.get_path_name(),'animations':animations}


def make_map():
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    map_path='/Game/Maps/Toronto'
    if ED.does_asset_exist(map_path):
        levels.load_level(map_path)
        # Preserve handmade edits; this generator owns the initial lighting and start only.
        return
    if not levels.new_level(map_path):
        raise RuntimeError('Could not create Toronto level')
    def spawn(cls,x=0,y=0,z=0,pitch=0,yaw=0,roll=0):
        return actors.spawn_actor_from_class(cls,u.Vector(x,y,z),u.Rotator(pitch,yaw,roll))
    sun=spawn(u.DirectionalLight,z=1500,pitch=-40,yaw=35)
    sun_component=sun.get_component_by_class(u.DirectionalLightComponent)
    sun_component.set_editor_property('intensity',65000.0)
    sun_component.set_editor_property('atmosphere_sun_light',True)
    spawn(u.SkyAtmosphere)
    sky=spawn(u.SkyLight,z=500)
    sky.get_component_by_class(u.SkyLightComponent).set_editor_property('real_time_capture',True)
    spawn(u.ExponentialHeightFog)
    spawn(u.PlayerStart,z=150)
    levels.save_current_level()


def main():
    if not (ROOT/'Content/TorontoData/manifest.json').is_file():
        raise RuntimeError('Run prepare_data.py before Unreal import')
    # Use FBX's explicit static/skeletal import options rather than Interchange defaults.
    u.SystemLibrary.execute_console_command(u.EditorLevelLibrary.get_editor_world(),'Interchange.FeatureFlags.Import.FBX 0')
    for name,prefix,rgb,rough,metal in [
        ('Asphalt','asphalt_02',(.12,.12,.12),.85,0),
        ('Pavement','concrete_pavement_02',(.55,.55,.55),.85,0),
        ('Concrete','concrete_wall_003',(.55,.58,.59),.72,0),
        ('Brick','red_brick',(.42,.18,.12),.83,0),
        ('Roof',None,(.15,.16,.17),.78,0),
        ('Plaster','painted_plaster_wall',(.9,.9,.88),.78,0),
        ('Wood','wood_floor',(.58,.42,.25),.55,0),
        ('Carpet',None,(.26,.29,.32),.95,0),
        ('WhiteLaminate',None,(.88,.90,.91),.45,0),
    ]:
        material(name,prefix,rgb,rough,metal)
    paths=sorted((STAGED/'fbx').glob('*.fbx'))
    if not paths:
        raise RuntimeError('Run Blender export before Unreal import')
    catalog={}
    for path in paths:
        u.log('Importing '+path.name)
        catalog[path.stem]=fbx(path,path.stem.startswith('human_'))
    (ROOT/'Content/TorontoData/asset_catalog.json').write_text(json.dumps(catalog))
    make_map()
    ED.save_directory(BASE,only_if_is_dirty=True,recursive=True)
    u.log('Northbound asset import complete. Verify lighting, spawn, collision, materials and character animation in PIE.')

main()
