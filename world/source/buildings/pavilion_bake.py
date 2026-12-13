import bpy, os
bpy.ops.wm.open_mainfile(filepath='/home/claude/pav/pavilion.blend')
exec(open('/home/claude/pav/bake_building_local.py').read())
os.makedirs('/home/claude/pav/bake', exist_ok=True)
for look in ('inuse', 'ruin'):
    print('PARTS', bake_look('Pavilion', ['Pav_Common', 'Pav_Look_' + look], 'pav_' + look,
          '/home/claude/pav/pavilion_%s.glb' % look, ['Wood_pav', 'Plinth_rubble'], '/home/claude/pav/bake'))
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/pav/pavilion_baked.blend')
