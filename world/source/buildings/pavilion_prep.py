# open refuge.blend for its materials, strip it to one empty scene, build the pavilion, save pavilion.blend
import bpy, sys, math
bpy.ops.wm.open_mainfile(filepath='/home/claude/pav/refuge.blend')
keep = bpy.data.scenes['Scene']
for sc in list(bpy.data.scenes):
    if sc != keep: bpy.data.scenes.remove(sc)
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
for c in list(bpy.data.collections): bpy.data.collections.remove(c)
keep.name = 'Pavilion'
exec(open('/home/claude/pav/build_pavilion.py').read())
for _ in range(3): bpy.ops.outliner.orphans_purge(do_recursive=True) if False else bpy.data.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/pav/pavilion.blend')
n = sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH')
print('OBJ', [(o.name, len(o.data.polygons)) for o in bpy.data.objects], 'faces', n, 'mats', [m.name for m in bpy.data.materials])
