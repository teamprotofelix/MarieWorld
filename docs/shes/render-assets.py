"""Run with Blender 4.3 in background mode, then see pack-assets.py."""
import bpy
import math
import os
import sys
from mathutils import Vector

TAU = math.tau
OUT = sys.argv[-1]
COLORS = {
    'hecc': (.18, .72, 1), 'sbe-02': (1, .55, .12),
    'sze-03': (.72, .61, 1), 'sde-04': (1, .15, .49), 'mde-05': (.22, .95, .75)
}
BUS = [(.16,.52,1),(1,.52,.09),(.69,.53,1),(1,.13,.48),(.19,.95,.68)]

def material(name, color, metal=.45, light=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    for key, value in {'Base Color':(*color, 1), 'Metallic':metal, 'Roughness':.31,
                       'Emission Color':(*color, 1), 'Emission Strength':light}.items():
        shader.inputs[key].default_value = value
    return mat

def mesh(operator, mat, **kwargs):
    operator(**kwargs)
    obj = bpy.context.object
    obj.data.materials.append(mat)
    return obj

def block(position, dimensions, mat, rotation=0):
    obj = mesh(bpy.ops.mesh.primitive_cube_add, mat, size=1, location=position)
    obj.dimensions = dimensions
    obj.rotation_euler.z = rotation
    return obj

def ring(radius, thickness, position, mat, tilt=(0,0,0)):
    return mesh(bpy.ops.mesh.primitive_torus_add, mat, major_segments=48, minor_segments=8,
                major_radius=radius, minor_radius=thickness, location=position, rotation=tilt)

def cylinder(r, depth, z, mat):
    return mesh(bpy.ops.mesh.primitive_cylinder_add, mat, vertices=48, radius=r,
                depth=depth, location=(0,0,z))

def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def lamp(position, target, energy, color, size):
    bpy.ops.object.light_add(type='AREA', location=position)
    lamp = bpy.context.object
    lamp.data.energy, lamp.data.color, lamp.data.size = energy, color, size
    aim(lamp, target)

def render(name, width, height, samples=8):
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.eevee.taa_render_samples = samples
    scene.render.filepath = os.path.join(OUT, key, name + '.png')
    bpy.ops.render.render(write_still=True)

for key, color in COLORS.items():
    os.makedirs(os.path.join(OUT, key), exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.render.image_settings.file_format = 'PNG'
    scene.world = bpy.data.worlds.new('Hangar night')
    scene.world.color = (.16,.18,.23)
    scene.view_settings.view_transform = 'AgX'
    scene.use_nodes = True
    nodes = scene.node_tree.nodes
    glow = nodes.new('CompositorNodeGlare')
    glow.glare_type, glow.threshold = 'FOG_GLOW', 1.15
    scene.node_tree.links.new(nodes.get('Render Layers').outputs['Image'], glow.inputs['Image'])
    scene.node_tree.links.new(glow.outputs['Image'], nodes.get('Composite').inputs['Image'])
    metal = material('Titanium', (.18,.25,.32))
    trim = material('Ceramic edge', (.49,.59,.64))
    dark = material('Carbon panels', (.035,.055,.079))
    white = material('Warm cabin LEDs', (1,.74,.46), .1, 3)
    accent = material('Field emission', color, .15, 3)
    coremat = material('Core material', (.001,.001,.003) if key=='sbe-02' else color, .15, 0 if key=='sbe-02' else .65)
    core_position = (0,0,2.85)
    orb = mesh(bpy.ops.mesh.primitive_ico_sphere_add, coremat, radius=.75, subdivisions=3, location=core_position)
    if key in ('sze-03','mde-05'):
        orb.scale = (.92,.92,1.4)
    moving = []
    for i in range(4):
        palette = material('Spectrum '+str(i), BUS[i], .1, 3) if key=='mde-05' else accent
        radius = 1.12+i*.22
        tilt = (.11*i, .04*i, i*.65) if key=='sbe-02' else (.62*i+.18, .2*i, i*.6)
        attachment = ring(radius,.045,core_position,palette,tilt)
        ring(radius+.09,.08,core_position,metal,tilt)
        for k in range(5):
            a = k*TAU/5+i*.8
            marker = mesh(bpy.ops.mesh.primitive_ico_sphere_add, palette, subdivisions=1, radius=.10)
            moving.append((marker,radius,a,attachment.rotation_euler.to_matrix(),i))
    cylinder(2.12,.32,.14,metal)
    cylinder(1.65,.45,.41,dark)
    ring(1.83,.04,(0,0,.32),accent)
    for i in range(12):
        a = TAU*i/12
        block((1.63*math.cos(a),1.63*math.sin(a),.58),(.29,.14,.16),trim,a)
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    scene.camera = camera
    camera.location = (5.8,-7.6,5.2)
    camera.data.lens = 48
    aim(camera,(0,0,2.25))
    lamp((0,-4,6),(0,0,2),1700,(.68,.82,1),6)
    lamp((2,4,5),(0,0,2),1500,color,5)
    lamp((-4,0,3),(0,0,2),900,(1,.63,.34),4)
    for frame in range(0 if '--rooms-only' in sys.argv else 12):
        phase = frame*TAU/12
        for marker,radius,a,rotation,i in moving:
            angle = a+phase*(1 if i%2==0 else -1)
            marker.location = Vector(core_position)+rotation@Vector((radius*math.cos(angle),radius*math.sin(angle),0))
        orb.rotation_euler.z = phase
        accent.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value = 2.7+.65*math.sin(phase)
        render('frame-'+str(frame).zfill(2),768,768,4)
    # Monochrome orthographic silhouette for the guidebook's conceptual drawing.
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 8.7
    aim(camera,(0,0,1.75))
    render('schematic', 2560,1440)
    camera.data.type = 'PERSP'
    camera.data.lens = 29
    camera.location = (2.6,-6.2,4.12)
    aim(camera,(0,0,2.45))
    block((0,0,-.24),(27,28,.38),dark)
    for x in range(-6,7):
        for y in range(-5,6):
            block((x*1.7,y*1.7,-.034),(1.66,1.66,.064),metal if (x+y)%4 else dark)
    for i in range(10):
        a = i*TAU/10
        x,y = 7.7*math.cos(a),7.7*math.sin(a)
        block((x,y,2.7),(.57,3.4,5.4),dark,a)
        block((x*.95,y*.95,2.6),(.3,.19,5.2),trim,a)
        block((x*.915,y*.915,3.6),(.05,1.95,.055),white,a)
        for level in (1.3,2.1,3.1):
            block((x*.955,y*.955,level),(.11,2.8,.05),metal,a)
        if key=='hecc' or i%2==0:
            bus = material('Bus '+str(i),BUS[i//2],.1,2) if key=='hecc' else accent
            block((x*.54,y*.54,.05),(4.4,.06,.07),bus,a)
            block((x*.64,y*.64,.45),(1.28,.82,.9),dark,a)
            block((x*.64,y*.64,.93),(1.04,.63,.06),bus,a)
    block((0,0,6.2),(17,17,.25),dark)
    for i in range(12):
        a = i*TAU/12
        x,y = 5.7*math.cos(a),5.7*math.sin(a)
        block((x,y,5.16),(.16,.12,1.8),trim,a)
        block((x*.80,y*.80,5.36),(2.4,.10,.14),white if i%3==0 else trim,a)
        block((x*.79,y*.79,.025),(2.8,.06,.018),trim,a)
    for side in (-1,1):
        x = 3.05*side
        for y in (-4.7,-3.2,-1.7,.0,1.7,3.2,4.7):
            block((x,y,.55),(.10,.10,1.1),trim)
        block((x,0,1.04),(.082,9.5,.08),metal)
        block((x,0,.78),(.044,9.5,.045),white)
    lamp((0,4.3,4.5),(0,6,2.4),750,(.36,.63,1),4)
    lamp((0,-5,4.5),(0,0,.8),450,(1,.69,.40),4)
    for z in (4.95,5.7):
        ring(5.8,.09,(0,0,z),trim)
    render('room',2560,1440,16)
