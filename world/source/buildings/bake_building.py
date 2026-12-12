# Bakes one look of a Blender building into game PBR maps and exports a GLB.
# Same method as the refuge (12-10/11): join the look, split off glass and metal (kept as plain PBR
# values), put walls on their own 4096 atlas and everything else on a 4096 detail atlas, bake colour
# (diffuse colour only), roughness and tangent normal with Cycles, then export a y-up GLB with JPEG maps.
# Run shrink_glb.mjs on the GLB afterwards.
#
# Call: bake_look(scene_name, collections, prefix, glb_path, wall_mats)
import bpy, os

PLAIN = {'Glass_dark', 'Iron', 'Gutter', 'Alu', 'Solar', 'Solar_frame', 'Inn_void'}

def _sel(objs, active=None):
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        if o: o.select_set(False)
    for o in objs: o.hide_viewport = False; o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]

def _split(o, mats, name):
    """Move faces whose material is in mats to a new object; returns it (or None)."""
    names = [s.material.name if s.material else '' for s in o.material_slots]
    idx = {i for i, n in enumerate(names) if n in mats}
    if not idx: return None
    for p in o.data.polygons: p.select = p.material_index in idx
    _sel([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    new = [x for x in bpy.context.selected_objects if x != o]
    if not new: return None
    new[0].name = name; new[0].data.name = name
    return new[0]

def _bake(o, img_prefix, size, bake_dir):
    _sel([o])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.002)
    bpy.ops.uv.pack_islands(margin=0.002)
    bpy.ops.object.mode_set(mode='OBJECT')
    mats = [s.material for s in o.material_slots if s.material]
    imgs = {}
    for k in ('albedo', 'rough', 'normal'):
        n = '%s_%s' % (img_prefix, k)
        old = bpy.data.images.get(n)
        if old: bpy.data.images.remove(old)
        im = bpy.data.images.new(n, size, size, alpha=False)
        if k != 'albedo': im.colorspace_settings.name = 'Non-Color'
        im.filepath_raw = os.path.join(bake_dir, n + '.png'); im.file_format = 'PNG'
        imgs[k] = im
    for k, typ in (('albedo', 'DIFFUSE'), ('rough', 'ROUGHNESS'), ('normal', 'NORMAL')):
        for m in mats:
            nt = m.node_tree; nd = nt.nodes.get('__bake_tgt') or nt.nodes.new('ShaderNodeTexImage')
            nd.name = '__bake_tgt'; nd.image = imgs[k]; nt.nodes.active = nd
        kw = dict(type=typ, margin=8, use_clear=True)
        if typ == 'DIFFUSE': kw['pass_filter'] = {'COLOR'}
        if typ == 'NORMAL': kw['normal_space'] = 'TANGENT'
        bpy.ops.object.bake(**kw); imgs[k].save()
    for m in mats:
        nd = m.node_tree.nodes.get('__bake_tgt')
        if nd: m.node_tree.nodes.remove(nd)
    # one PBR material for the baked part
    pm = bpy.data.materials.get(img_prefix + '_PBR') or bpy.data.materials.new(img_prefix + '_PBR')
    pm.use_nodes = True; nt = pm.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Metallic'].default_value = 0.0
    ta = nt.nodes.new('ShaderNodeTexImage'); ta.image = imgs['albedo']
    tr = nt.nodes.new('ShaderNodeTexImage'); tr.image = imgs['rough']
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = imgs['normal']
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(ta.outputs['Color'], b.inputs['Base Color']); nt.links.new(tr.outputs['Color'], b.inputs['Roughness'])
    nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    o.data.materials.clear(); o.data.materials.append(pm)

def bake_look(scene_name, collections, prefix, glb_path, wall_mats, bake_dir):
    sc = bpy.data.scenes[scene_name]
    if bpy.context.window: bpy.context.window.scene = sc
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 4
    try: sc.cycles.device = 'GPU'
    except Exception: pass
    bc = bpy.data.collections.get('Bake_' + prefix)
    if bc:
        for o in list(bc.objects): bpy.data.objects.remove(o, do_unlink=True)
    else:
        bc = bpy.data.collections.new('Bake_' + prefix); sc.collection.children.link(bc)
    bc.hide_viewport = False; bc.hide_render = False
    copies = []
    for cn in collections:
        for o in bpy.data.collections[cn].objects:
            if o.type != 'MESH': continue
            c = o.copy(); c.data = o.data.copy(); bc.objects.link(c); copies.append(c)
    _sel(copies); bpy.ops.object.join()
    whole = bpy.context.view_layer.objects.active; whole.name = prefix + '_all'
    plain = _split(whole, PLAIN, prefix + '_plain')
    walls = _split(whole, set(wall_mats), prefix + '_walls')
    whole.name = prefix + '_detail'
    if walls: _bake(walls, prefix + '_walls', 4096, bake_dir)
    _bake(whole, prefix + '_detail', 4096, bake_dir)
    parts = [x for x in (walls, whole, plain) if x]
    _sel(parts)
    bpy.ops.export_scene.gltf(filepath=glb_path, export_format='GLB', use_selection=True, export_yup=True,
                              export_image_format='JPEG', export_image_quality=85, export_apply=True, export_animations=False)
    bc.hide_viewport = True; bc.hide_render = True
    return [p.name for p in parts]
