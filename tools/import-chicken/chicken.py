import bpy, sys
src, tex, out = sys.argv[1], sys.argv[2], sys.argv[3]
bpy.ops.wm.open_mainfile(filepath=src)
keep = {'idle','walk','eat','jump'}
for a in list(bpy.data.actions):
    if a.name not in keep: bpy.data.actions.remove(a)
img = bpy.data.images.load(tex)
img.scale(512, 512)
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    for s in o.material_slots:
        m = s.material
        m.use_nodes = True
        nt = m.node_tree
        bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Roughness'].default_value = 0.9
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; t.interpolation = 'Closest'
        nt.links.new(t.outputs['Color'], bsdf.inputs['Base Color'])
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_image_format='AUTO')
print('EXPORTED')
