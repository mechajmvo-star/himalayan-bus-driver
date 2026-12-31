import bpy
import bmesh
import math
import os
from mathutils import Euler, Vector

os.makedirs("assets/models", exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color, roughness=0.5, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = 'BLEND'
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_uv_box_projection(obj, scale=1.0):
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data
    verts = mesh.vertices
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop_idx in poly.loop_indices:
            v = verts[mesh.loops[loop_idx].vertex_index].co
            if az >= ax and az >= ay:
                u, w = v.x * scale, v.y * scale
            elif ax >= ay and ax >= az:
                u, w = v.y * scale, v.z * scale
            else:
                u, w = v.x * scale, v.z * scale
            uv_layer[loop_idx].uv = (u, w)


def add_vertex_ao(obj, base_tint=(1.0, 1.0, 1.0)):
    mesh = obj.data
    if not mesh.color_attributes:
        mesh.color_attributes.new(name="Col", type='BYTE_COLOR', domain='CORNER')
    col_attr = mesh.color_attributes.active_color
    verts = mesh.vertices
    zs = [v.co.z for v in verts]
    min_z = min(zs) if zs else 0.0
    max_z = max(zs) if zs else 1.0
    span = max(max_z - min_z, 0.001)
    for poly in mesh.polygons:
        for loop_idx in poly.loop_indices:
            v = verts[mesh.loops[loop_idx].vertex_index]
            t = (v.co.z - min_z) / span
            ao = 0.74 + 0.26 * min(1.0, max(0.0, t))
            col_attr.data[loop_idx].color = (
                base_tint[0] * ao,
                base_tint[1] * ao,
                base_tint[2] * ao,
                1.0,
            )


def finalize_mesh_obj(obj, mat, uv_scale=0.5, smooth=False):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    add_uv_box_projection(obj, scale=uv_scale)
    add_vertex_ao(obj)
    for p in obj.data.polygons:
        p.use_smooth = smooth


def create_box(name, size, loc, mat, bevel=0.04, parent=None, uv_scale=0.5, rot=(0.0, 0.0, 0.0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = rot
    finalize_mesh_obj(obj, mat, uv_scale=uv_scale)
    if parent:
        obj.parent = parent
    return obj


def create_plane_uv(name, width, height, loc, rot, mat, parent=None):
    """Creates a quad with exact 0..1 UVs for live dashboard canvas texture."""
    bm = bmesh.new()
    hw, hh = width * 0.5, height * 0.5
    v0 = bm.verts.new((-hw, 0.0, -hh))
    v1 = bm.verts.new((hw, 0.0, -hh))
    v2 = bm.verts.new((hw, 0.0, hh))
    v3 = bm.verts.new((-hw, 0.0, hh))
    face = bm.faces.new((v0, v1, v2, v3))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(face.loops, uvs):
        loop[uv_layer].uv = uv
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    add_vertex_ao(obj)
    if parent:
        obj.parent = parent
    return obj


def create_cylinder(name, radius, depth, segments, loc, rot, mat, parent=None, uv_scale=0.5):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius,
        radius2=radius,
        depth=depth,
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = rot
    finalize_mesh_obj(obj, mat, uv_scale=uv_scale, smooth=True)
    if parent:
        obj.parent = parent
    return obj


def create_cone(name, r1, r2, depth, segments, loc, mat, parent=None, uv_scale=0.5, smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=r1,
        radius2=r2,
        depth=depth,
    )
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    finalize_mesh_obj(obj, mat, uv_scale=uv_scale, smooth=smooth)
    if parent:
        obj.parent = parent
    return obj


def create_torus_ring(name, major_r, minor_r, major_seg, minor_seg, loc, mat, parent=None):
    bm = bmesh.new()
    verts_grid = []
    for i in range(major_seg):
        theta = (i / major_seg) * math.tau
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(minor_seg):
            phi = (j / minor_seg) * math.tau
            cp, sp = math.cos(phi), math.sin(phi)
            r = major_r + minor_r * cp
            x = r * ct
            y = r * st
            z = minor_r * sp
            ring.append(bm.verts.new((x, y, z)))
        verts_grid.append(ring)
    for i in range(major_seg):
        ni = (i + 1) % major_seg
        for j in range(minor_seg):
            nj = (j + 1) % minor_seg
            bm.faces.new((
                verts_grid[i][j],
                verts_grid[ni][j],
                verts_grid[ni][nj],
                verts_grid[i][nj],
            ))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    finalize_mesh_obj(obj, mat, uv_scale=2.0, smooth=True)
    if parent:
        obj.parent = parent
    return obj


def build_nepal_bus():
    """
    Upgraded realistic Nepali mountain bus:
      - Front faces -Y in Blender -> +Z in Three.js
      - Driver right-hand drive at -X (Nepal drives on left)
      - Ground at Z=0 (tires rest at Z=0)
      - Includes properly pivoted SteeringColumn -> SteeringWheelSpin,
        live DashScreen quad, Wiper_L/R, MirrorGlass_L/R, BrakeLight_L/R,
        ReverseLight_L/R, RoofRackGroup + ACUnitGroup (swappable per model),
        seated passengers & bus conductor!
    """
    clear_scene()

    root = bpy.data.objects.new("BusRoot", None)
    bpy.context.collection.objects.link(root)

    # Materials
    m_body = make_mat("BusPaint", (0.78, 0.14, 0.12), roughness=0.32, metallic=0.22)
    m_trim = make_mat("BusTrim", (0.94, 0.72, 0.12), roughness=0.38, metallic=0.28)
    m_roof = make_mat("BusRoof", (0.92, 0.92, 0.90), roughness=0.45, metallic=0.12)
    m_dark = make_mat("ChassisDark", (0.10, 0.11, 0.13), roughness=0.68, metallic=0.38)
    m_chrome = make_mat("Chrome", (0.86, 0.88, 0.92), roughness=0.14, metallic=0.94)
    # Crystal-clear subtly tinted glass so cockpit view is razor-sharp and unobstructed!
    m_glass = make_mat("WindshieldGlass", (0.62, 0.78, 0.86), roughness=0.04, metallic=0.08, alpha=0.09)
    m_mirror = make_mat("MirrorGlass", (0.76, 0.86, 0.94), roughness=0.03, metallic=0.96)
    m_tire = make_mat("TireRubber", (0.07, 0.07, 0.08), roughness=0.88, metallic=0.0)
    m_rim = make_mat("WheelRim", (0.76, 0.78, 0.80), roughness=0.24, metallic=0.85)
    m_headlight = make_mat("Headlight", (1.0, 0.96, 0.86), roughness=0.08, emission=(1.0, 0.95, 0.78), emission_strength=2.5)
    m_taillight = make_mat("Taillight", (0.88, 0.08, 0.06), roughness=0.18, emission=(0.95, 0.08, 0.05), emission_strength=0.6)
    m_reverse = make_mat("ReverseLight", (0.95, 0.95, 0.92), roughness=0.15, emission=(1.0, 0.98, 0.92), emission_strength=0.1)
    m_indicator = make_mat("Indicator", (0.98, 0.58, 0.06), roughness=0.22, emission=(1.0, 0.58, 0.05), emission_strength=0.2)
    m_interior = make_mat("InteriorPanel", (0.20, 0.21, 0.24), roughness=0.76, metallic=0.05)
    m_seat = make_mat("SeatFabric", (0.16, 0.28, 0.44), roughness=0.84, metallic=0.0)
    m_dash = make_mat("Dashboard", (0.11, 0.12, 0.14), roughness=0.62, metallic=0.12)
    m_dash_screen = make_mat("DashScreenMat", (0.08, 0.14, 0.18), roughness=0.22, emission=(0.1, 0.2, 0.25), emission_strength=0.8)
    m_luggage1 = make_mat("LuggageRed", (0.60, 0.16, 0.14), roughness=0.76)
    m_luggage2 = make_mat("LuggageBlue", (0.14, 0.32, 0.54), roughness=0.76)
    m_luggage3 = make_mat("LuggageTan", (0.66, 0.54, 0.34), roughness=0.80)
    m_flag1 = make_mat("FlagOrange", (0.95, 0.42, 0.08), roughness=0.7)
    m_flag2 = make_mat("FlagBlue", (0.12, 0.44, 0.85), roughness=0.7)
    m_skin = make_mat("PaxSkin", (0.76, 0.56, 0.42), roughness=0.68)
    m_shirt1 = make_mat("PaxShirt1", (0.78, 0.24, 0.20), roughness=0.82)
    m_shirt2 = make_mat("PaxShirt2", (0.20, 0.52, 0.38), roughness=0.82)
    m_shirt3 = make_mat("PaxShirt3", (0.85, 0.65, 0.18), roughness=0.82)
    m_cond = make_mat("ConductorVest", (0.14, 0.34, 0.62), roughness=0.75)

    # 1. Undercarriage, Chassis & Bumpers
    create_box("ChassisFrame", (2.16, 7.9, 0.38), (0.0, 0.0, 0.60), m_dark, bevel=0.03, parent=root)
    create_box("FrontBumper", (2.50, 0.40, 0.40), (0.0, -4.20, 0.62), m_chrome, bevel=0.05, parent=root)
    # Nepali highway chrome bullbar
    create_box("Bullbar_Top", (1.68, 0.08, 0.08), (0.0, -4.40, 1.06), m_chrome, bevel=0.02, parent=root)
    create_box("Bullbar_L", (0.08, 0.16, 0.52), (0.78, -4.34, 0.82), m_chrome, bevel=0.02, parent=root)
    create_box("Bullbar_R", (0.08, 0.16, 0.52), (-0.78, -4.34, 0.82), m_chrome, bevel=0.02, parent=root)
    create_box("RearBumper", (2.48, 0.36, 0.38), (0.0, 4.18, 0.62), m_dark, bevel=0.04, parent=root)

    # 2. Lower Body Shell (painted) & Nepali Decorative Stripes
    create_box("BusBody_Lower", (2.44, 8.24, 1.06), (0.0, 0.0, 1.28), m_body, bevel=0.08, parent=root)
    create_box("BusTrim_Stripe", (2.48, 8.28, 0.18), (0.0, 0.0, 1.56), m_trim, bevel=0.02, parent=root)
    create_box("BusTrim_LowerStripe", (2.47, 8.26, 0.10), (0.0, 0.0, 0.96), m_trim, bevel=0.01, parent=root)
    # Wheel arch mudguards
    for wx in [-1.22, 1.22]:
        for wy in [-2.62, 2.38]:
            create_box(f"Mudguard_{wx}_{wy}", (0.14, 1.24, 0.14), (wx, wy, 1.12), m_dark, bevel=0.02, parent=root)

    # 3. Upper Window Pillars & Roof (hollow cabin so cockpit & side views see cleanly!)
    create_box("BusRoof_Main", (2.42, 8.18, 0.24), (0.0, 0.0, 2.94), m_roof, bevel=0.09, parent=root)
    create_box("BusBody_FrontBrow", (2.42, 0.44, 0.26), (0.0, -3.96, 2.78), m_body, bevel=0.06, parent=root)
    # Destination LED Board above windshield
    create_box("DestBoard", (1.32, 0.08, 0.16), (0.0, -4.18, 2.78), m_dash_screen, bevel=0.01, parent=root)
    create_box("BusBody_RearCap", (2.42, 0.34, 1.28), (0.0, 4.00, 2.38), m_body, bevel=0.06, parent=root)

    # Side Pillars (slim front A-pillars for wide panoramic cockpit visibility)
    pillar_ys = [-3.98, -2.35, -0.75, 0.85, 2.45, 3.92]
    for idx, py in enumerate(pillar_ys):
        pw = 0.09 if idx == 0 else 0.13
        pd = 0.12 if idx == 0 else 0.16
        create_box(f"Pillar_L_{idx}", (pw, pd, 1.22), (1.16, py, 2.36), m_body, bevel=0.02, parent=root)
        create_box(f"Pillar_R_{idx}", (pw, pd, 1.22), (-1.16, py, 2.36), m_body, bevel=0.02, parent=root)

    # Clear Glass Panes
    create_box("Windshield_Front", (2.22, 0.03, 1.08), (0.0, -4.08, 2.28), m_glass, bevel=0.01, parent=root)
    create_box("Window_Left", (0.03, 7.6, 0.96), (1.18, 0.05, 2.36), m_glass, bevel=0.0, parent=root)
    create_box("Window_Right", (0.03, 7.6, 0.96), (-1.18, 0.05, 2.36), m_glass, bevel=0.0, parent=root)
    create_box("Window_Rear", (1.96, 0.04, 0.85), (0.0, 4.14, 2.40), m_glass, bevel=0.01, parent=root)

    # Front Grille & Lights
    create_box("FrontGrille", (1.44, 0.08, 0.56), (0.0, -4.14, 1.24), m_dark, bevel=0.02, parent=root)
    for i in range(4):
        create_box(f"GrilleBar_{i}", (1.38, 0.04, 0.04), (0.0, -4.18, 1.04 + i * 0.13), m_chrome, bevel=0.005, parent=root)
    # Headlights + Fog lamps
    create_box("Headlight_L", (0.36, 0.10, 0.22), (0.86, -4.14, 1.14), m_headlight, bevel=0.02, parent=root)
    create_box("Headlight_R", (0.36, 0.10, 0.22), (-0.86, -4.14, 1.14), m_headlight, bevel=0.02, parent=root)
    create_box("Headlight_FogL", (0.20, 0.08, 0.12), (0.86, -4.18, 0.86), m_headlight, bevel=0.01, parent=root)
    create_box("Headlight_FogR", (0.20, 0.08, 0.12), (-0.86, -4.18, 0.86), m_headlight, bevel=0.01, parent=root)
    # Front Indicators
    create_box("Indicator_FL", (0.20, 0.10, 0.16), (1.08, -4.13, 1.40), m_indicator, bevel=0.01, parent=root)
    create_box("Indicator_FR", (0.20, 0.10, 0.16), (-1.08, -4.13, 1.40), m_indicator, bevel=0.01, parent=root)
    # Brake/Tail lights, Reverse lights & Rear Indicators
    create_box("BrakeLight_L", (0.36, 0.10, 0.24), (0.86, 4.14, 1.18), m_taillight, bevel=0.02, parent=root)
    create_box("BrakeLight_R", (0.36, 0.10, 0.24), (-0.86, 4.14, 1.18), m_taillight, bevel=0.02, parent=root)
    create_box("ReverseLight_L", (0.20, 0.09, 0.14), (0.52, 4.14, 1.18), m_reverse, bevel=0.01, parent=root)
    create_box("ReverseLight_R", (0.20, 0.09, 0.14), (-0.52, 4.14, 1.18), m_reverse, bevel=0.01, parent=root)
    create_box("Indicator_RL", (0.20, 0.10, 0.18), (1.08, 4.14, 1.44), m_indicator, bevel=0.01, parent=root)
    create_box("Indicator_RR", (0.20, 0.10, 0.18), (-1.08, 4.14, 1.44), m_indicator, bevel=0.01, parent=root)

    # Working Windshield Wipers (pivoted at base of windshield so rotation.z in Three.js sweeps left/right!)
    for wname, wx in [("Wiper_L", 0.45), ("Wiper_R", -0.45)]:
        wpivot = bpy.data.objects.new(wname, None)
        bpy.context.collection.objects.link(wpivot)
        wpivot.location = Vector((wx, -4.12, 1.76))
        wpivot.parent = root
        create_box(f"{wname}_Arm", (0.03, 0.03, 0.62), (0.0, 0.0, 0.31), m_dark, bevel=0.004, parent=wpivot)
        create_box(f"{wname}_Blade", (0.025, 0.04, 0.48), (0.0, 0.01, 0.46), m_tire, bevel=0.003, parent=wpivot)

    # Detailed Rearview Side Mirrors (positioned forward of A-pillars & angled toward driver!)
    for side, sx, yaw_deg in [("L", 1.36, -16.0), ("R", -1.36, 16.0)]:
        create_box(f"MirrorArmTop_{side}", (0.28, 0.22, 0.045), (sx * 0.92, -4.08, 2.52), m_dark, bevel=0.01, parent=root)
        create_box(f"MirrorArmBot_{side}", (0.26, 0.22, 0.045), (sx * 0.92, -4.08, 2.02), m_dark, bevel=0.01, parent=root)
        m_grp = bpy.data.objects.new(f"MirrorMount_{side}", None)
        bpy.context.collection.objects.link(m_grp)
        m_grp.location = Vector((sx, -4.16, 2.27))
        m_grp.rotation_euler = (0.0, 0.0, math.radians(yaw_deg))
        m_grp.parent = root
        create_box(f"MirrorHead_{side}", (0.16, 0.10, 0.52), (0.0, 0.0, 0.0), m_dark, bevel=0.02, parent=m_grp)
        create_box(f"MirrorGlass_{side}", (0.13, 0.02, 0.46), (0.0, 0.055, 0.0), m_mirror, bevel=0.0, parent=m_grp)

    # 4A. Rooftop Luggage Rack Group (shown on Local / Mini / Workhorse / Offroad buses)
    rack_group = bpy.data.objects.new("RoofRackGroup", None)
    bpy.context.collection.objects.link(rack_group)
    rack_group.parent = root
    create_box("RoofRack_Base", (2.10, 6.2, 0.06), (0.0, 0.35, 3.12), m_dark, bevel=0.01, parent=rack_group)
    create_box("RoofRack_RailL", (0.06, 6.2, 0.24), (1.04, 0.35, 3.24), m_chrome, bevel=0.01, parent=rack_group)
    create_box("RoofRack_RailR", (0.06, 6.2, 0.24), (-1.04, 0.35, 3.24), m_chrome, bevel=0.01, parent=rack_group)
    create_box("RoofRack_RailF", (2.10, 0.06, 0.24), (0.0, -2.74, 3.24), m_chrome, bevel=0.01, parent=rack_group)
    create_box("RoofRack_RailB", (2.10, 0.06, 0.24), (0.0, 3.44, 3.24), m_chrome, bevel=0.01, parent=rack_group)
    create_box("Cargo_1", (0.88, 1.15, 0.44), (-0.42, -0.6, 3.36), m_luggage1, bevel=0.08, parent=rack_group)
    create_box("Cargo_2", (0.82, 0.95, 0.40), (0.46, -0.2, 3.34), m_luggage2, bevel=0.07, parent=rack_group)
    create_box("Cargo_3", (1.25, 1.05, 0.38), (0.0, 1.05, 3.33), m_luggage3, bevel=0.06, parent=rack_group)
    create_cylinder("RoofSpareTire", 0.42, 0.26, 16, (0.0, 2.55, 3.28), (0.0, 0.0, 0.0), m_tire, parent=rack_group)
    # Colorful Nepali decorative pennants on front rack rail
    for fi in range(6):
        fx = -0.85 + fi * 0.34
        create_box(f"Pennant_{fi}", (0.14, 0.02, 0.16), (fx, -2.78, 3.16), m_flag1 if fi % 2 == 0 else m_flag2, bevel=0.0, parent=rack_group)

    # 4B. Sleek AC Pod Group (shown on Deluxe Tourist / Night / Luxury / Electric coaches)
    ac_group = bpy.data.objects.new("ACUnitGroup", None)
    bpy.context.collection.objects.link(ac_group)
    ac_group.parent = root
    create_box("AC_PodMain", (1.72, 3.6, 0.36), (0.0, 0.15, 3.22), m_roof, bevel=0.12, parent=ac_group)
    create_box("AC_VentL", (0.28, 2.8, 0.06), (0.58, 0.15, 3.41), m_dark, bevel=0.01, parent=ac_group)
    create_box("AC_VentR", (0.28, 2.8, 0.06), (-0.58, 0.15, 3.41), m_dark, bevel=0.01, parent=ac_group)

    # 5. Articulated Boarding Door
    door_pivot = bpy.data.objects.new("DoorFront", None)
    bpy.context.collection.objects.link(door_pivot)
    door_pivot.location = Vector((1.22, -3.52, 1.48))
    door_pivot.parent = root
    create_box("DoorLeaf", (0.08, 0.88, 1.98), (0.0, 0.44, 0.0), m_trim, bevel=0.02, parent=door_pivot)
    create_box("DoorGlass", (0.09, 0.66, 0.82), (0.0, 0.44, 0.42), m_glass, bevel=0.01, parent=door_pivot)

    # 6. Detailed Driver Cockpit & Passenger Cabin
    create_box("InteriorFloor", (2.22, 7.8, 0.08), (0.0, 0.0, 0.88), m_interior, bevel=0.01, parent=root)
    # Sculpted curved-top dashboard console + instrument hood (kept low enough for crisp windshield sightline!)
    create_box("DashboardConsole", (2.18, 0.62, 0.50), (0.0, -3.76, 1.50), m_dash, bevel=0.04, parent=root)
    create_box("GaugeHood", (0.86, 0.34, 0.24), (-0.62, -3.62, 1.84), m_dash, bevel=0.04, parent=root)
    # Live 3D Instrument Cluster Screen facing driver (+Y in Blender -> -Z in Three.js)
    create_plane_uv(
        "DashScreen",
        0.74,
        0.21,
        (-0.62, -3.44, 1.83),
        (math.radians(-18), 0.0, math.pi),
        m_dash_screen,
        parent=root,
    )
    # Articulated Gear Stick beside driver (pivoted at base so gear shifting animates!)
    gear_pivot = bpy.data.objects.new("GearStickPivot", None)
    bpy.context.collection.objects.link(gear_pivot)
    gear_pivot.location = Vector((-0.18, -3.18, 1.00))
    gear_pivot.parent = root
    create_cylinder("GearStick", 0.022, 0.50, 8, (0.0, 0.0, 0.25), (0.0, 0.0, 0.0), m_chrome, parent=gear_pivot)
    create_box("GearKnob", (0.065, 0.065, 0.075), (0.0, 0.0, 0.52), m_dark, bevel=0.02, parent=gear_pivot)

    # PROPERLY PIVOTED STEERING WHEEL:
    # SteeringColumn tilts toward the driver (+Y in Blender).
    # Child SteeringWheelSpin sits at column top with rim in local XY (spindle = local Z in Blender = local Y in glTF).
    steer_col = bpy.data.objects.new("SteeringColumn", None)
    bpy.context.collection.objects.link(steer_col)
    steer_col.location = Vector((-0.62, -3.42, 1.54))
    steer_col.rotation_euler = (math.radians(-56), 0.0, 0.0)
    steer_col.parent = root
    create_cylinder("SteerShaft", 0.042, 0.36, 10, (0.0, 0.0, 0.14), (0.0, 0.0, 0.0), m_dark, parent=steer_col)

    steer_spin = bpy.data.objects.new("SteeringWheelSpin", None)
    bpy.context.collection.objects.link(steer_spin)
    steer_spin.location = Vector((0.0, 0.0, 0.33))
    steer_spin.parent = steer_col
    create_cylinder("SteerHub", 0.075, 0.06, 14, (0.0, 0.0, 0.0), (0.0, 0.0, 0.0), m_dark, parent=steer_spin)
    create_torus_ring("SteerRim", 0.22, 0.024, 24, 10, (0.0, 0.0, 0.0), m_dark, parent=steer_spin)
    create_box("SteerSpokeH", (0.42, 0.036, 0.024), (0.0, 0.0, -0.01), m_chrome, bevel=0.005, parent=steer_spin)
    create_box("SteerSpokeV", (0.036, 0.20, 0.024), (0.0, -0.10, -0.01), m_chrome, bevel=0.005, parent=steer_spin)

    # Driver Seat (positioned slightly back so driver eye camera at y=-3.00 never clips seatback)
    create_box("DriverSeatBase", (0.56, 0.54, 0.44), (-0.62, -2.72, 1.18), m_seat, bevel=0.04, parent=root)
    create_box("DriverSeatBack", (0.54, 0.14, 0.70), (-0.62, -2.44, 1.60), m_seat, bevel=0.04, parent=root)
    seat_positions = []
    for r in range(6):
        sy = -1.65 + r * 0.96
        for side_idx, sx in enumerate([-0.68, 0.68]):
            create_box(f"SeatBase_{r}_{side_idx}", (0.78, 0.52, 0.36), (sx, sy, 1.14), m_seat, bevel=0.04, parent=root)
            create_box(f"SeatBack_{r}_{side_idx}", (0.76, 0.14, 0.64), (sx, sy + 0.24, 1.54), m_seat, bevel=0.04, parent=root)
            seat_positions.append((sx, sy))

    # Seated Passengers inside cabin (8 visible slots toggled by passenger count)
    shirt_mats = [m_shirt1, m_shirt2, m_shirt3]
    for p_idx in range(8):
        sx, sy = seat_positions[p_idx]
        p_grp = bpy.data.objects.new(f"SeatedPax_{p_idx}", None)
        bpy.context.collection.objects.link(p_grp)
        p_grp.location = Vector((sx, sy - 0.04, 1.32))
        p_grp.parent = root
        create_box(f"SPaxTorso_{p_idx}", (0.38, 0.24, 0.46), (0.0, 0.0, 0.24), shirt_mats[p_idx % 3], bevel=0.05, parent=p_grp)
        create_box(f"SPaxHead_{p_idx}", (0.22, 0.22, 0.24), (0.0, 0.0, 0.60), m_skin, bevel=0.07, parent=p_grp)

    # Nepali Bus Conductor standing near the boarding door
    cond = bpy.data.objects.new("ConductorNPC", None)
    bpy.context.collection.objects.link(cond)
    cond.location = Vector((0.68, -2.95, 0.92))
    cond.parent = root
    create_box("CondLegs", (0.32, 0.20, 0.72), (0.0, 0.0, 0.36), m_dark, bevel=0.04, parent=cond)
    create_box("CondTorso", (0.40, 0.24, 0.58), (0.0, 0.0, 1.00), m_cond, bevel=0.05, parent=cond)
    create_box("CondHead", (0.22, 0.22, 0.24), (0.0, 0.0, 1.42), m_skin, bevel=0.07, parent=cond)
    create_box("CondCap", (0.23, 0.24, 0.09), (0.0, -0.02, 1.56), m_flag1, bevel=0.02, parent=cond)

    # 7. Four Articulated Wheels (outer steer pivot -> inner roll pivot so steering & spin never fight!)
    wheel_specs = [
        ("Wheel_FL", (1.16, -2.62, 0.52)),
        ("Wheel_FR", (-1.16, -2.62, 0.52)),
        ("Wheel_RL", (1.16, 2.38, 0.52)),
        ("Wheel_RR", (-1.16, 2.38, 0.52)),
    ]
    for wname, wloc in wheel_specs:
        wpivot = bpy.data.objects.new(wname, None)
        bpy.context.collection.objects.link(wpivot)
        wpivot.location = Vector(wloc)
        wpivot.parent = root
        wspin = bpy.data.objects.new(f"{wname}_Spin", None)
        bpy.context.collection.objects.link(wspin)
        wspin.parent = wpivot
        create_cylinder(f"{wname}_Tire", 0.52, 0.36, 22, (0.0, 0.0, 0.0), (0.0, math.pi / 2, 0.0), m_tire, parent=wspin)
        create_cylinder(f"{wname}_Rim", 0.30, 0.38, 14, (0.0, 0.0, 0.0), (0.0, math.pi / 2, 0.0), m_rim, parent=wspin)
        create_cylinder(f"{wname}_Hub", 0.12, 0.41, 10, (0.0, 0.0, 0.0), (0.0, math.pi / 2, 0.0), m_dark, parent=wspin)

    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath("assets/models/nepal_bus.glb"),
        export_format='GLB',
        export_lights=False,
        export_yup=True,
        export_image_format='WEBP',
        export_image_quality=85,
    )
    print("Exported assets/models/nepal_bus.glb")


class MergedProp:
    """Collects boxes and cylinders into one bmesh per material.

    A prop built this way exports as a handful of meshes instead of dozens, so
    the game can clone it for every village without spending many draw calls.
    """

    def __init__(self, name, parent):
        self.name = name
        self.parent = parent
        self.bms = {}

    def _bm(self, mat):
        if mat.name not in self.bms:
            self.bms[mat.name] = (mat, bmesh.new())
        return self.bms[mat.name][1]

    @staticmethod
    def _place(bm, verts, loc, rot):
        if any(abs(r) > 1e-9 for r in rot):
            bmesh.ops.rotate(bm, cent=(0.0, 0.0, 0.0), matrix=Euler(rot).to_matrix(), verts=verts)
        bmesh.ops.translate(bm, vec=Vector(loc), verts=verts)

    # Vertex lists come straight from the bmesh.ops result. Slicing bm.verts by index is unsafe here,
    # because bevels free vertex slots that later primitives reuse.
    def box(self, mat, size, loc, rot=(0.0, 0.0, 0.0), bevel=0.0):
        bm = self._bm(mat)
        verts = bmesh.ops.create_cube(bm, size=1.0)["verts"]
        bmesh.ops.scale(bm, vec=Vector(size), verts=verts)
        self._place(bm, verts, loc, rot)
        if bevel > 0.0:
            edges = list({e for v in verts for e in v.link_edges})
            bmesh.ops.bevel(bm, geom=edges, offset=min(bevel, 0.2 * min(size)), segments=1, affect='EDGES')

    def cylinder(self, mat, radius, depth, segments, loc, rot=(0.0, 0.0, 0.0)):
        bm = self._bm(mat)
        verts = bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segments, radius1=radius, radius2=radius, depth=depth
        )["verts"]
        self._place(bm, verts, loc, rot)

    def finish(self):
        for mat, bm in self.bms.values():
            mesh = bpy.data.meshes.new(f"{self.name}_{mat.name}")
            bm.to_mesh(mesh)
            bm.free()
            mesh.materials.append(mat)
            obj = bpy.data.objects.new(f"{self.name}_{mat.name}", mesh)
            bpy.context.collection.objects.link(obj)
            obj.parent = self.parent


HOUSE_STYLES = {
    # ochre-banded walls under a terracotta Mangalore-tile roof (traditional hill house)
    "tile": {"wall": (0.90, 0.86, 0.74), "accent": (0.74, 0.42, 0.20), "roof": (0.62, 0.26, 0.16), "roof_row": (0.42, 0.16, 0.10)},
    # pastel walls under a corrugated galvanised sloped roof (common in the middle hills)
    "tin": {"wall": (0.93, 0.85, 0.58), "accent": (0.62, 0.16, 0.12), "roof": (0.46, 0.52, 0.57), "roof_row": (0.30, 0.34, 0.38)},
    # concrete house with a roof terrace, parapet and blue water tank (newer town houses)
    "flat": {"wall": (0.86, 0.72, 0.68), "accent": (0.58, 0.30, 0.30), "roof": (0.66, 0.66, 0.64), "roof_row": (0.50, 0.50, 0.50)},
}


def build_nepali_house(root_name, style, shared):
    """Two-storey Nepali hill house with carved jhyal windows and a front balcony.

    The origin is the ground-level centre of the footprint, and the front faces
    -Y, the same convention the old NepaliHouse used, so world.ts placement still works.
    """
    pal = HOUSE_STYLES[style]
    W, D = 6.4, 5.0
    hd = D / 2.0
    m_wall = make_mat(f"{root_name}_Wall", pal["wall"], roughness=0.9)
    m_accent = make_mat(f"{root_name}_Accent", pal["accent"], roughness=0.8)
    m_roof = make_mat(f"{root_name}_Roof", pal["roof"], roughness=0.42 if style == "tin" else 0.7,
                      metallic=0.45 if style == "tin" else 0.0)
    m_roof_row = make_mat(f"{root_name}_RoofRow", pal["roof_row"], roughness=0.75)
    m_glass = make_mat(f"{root_name}_Glass", (0.10, 0.15, 0.19), roughness=0.12, metallic=0.2)
    m_concrete = make_mat(f"{root_name}_Concrete", (0.70, 0.70, 0.68), roughness=0.92)
    m_water = make_mat(f"{root_name}_WaterTank", (0.20, 0.45, 0.74), roughness=0.38)

    root = bpy.data.objects.new(root_name, None)
    bpy.context.collection.objects.link(root)
    g = MergedProp(root_name, root)
    stone, wood, wood_red, iron = shared["stone"], shared["wood"], shared["wood_red"], shared["iron"]

    # --- Stone plinth, walls and bands
    g.box(stone, (W + 0.3, D + 0.3, 1.0), (0.0, 0.0, 0.5), bevel=0.02)
    g.box(stone, (W + 0.36, D + 0.36, 0.10), (0.0, 0.0, 1.05), bevel=0.02)
    g.box(m_wall, (W, D, 2.4), (0.0, 0.0, 2.25), bevel=0.03)
    g.box(m_accent, (W + 0.14, D + 0.14, 0.20), (0.0, 0.0, 3.55), bevel=0.02)
    g.box(m_wall, (W, D, 2.8), (0.0, 0.0, 5.05), bevel=0.03)
    g.box(m_accent, (W + 0.16, D + 0.16, 0.22), (0.0, 0.0, 6.56), bevel=0.02)

    # --- Ground floor front: entrance platform and door with a timber frame
    g.box(stone, (1.8, 1.4, 1.1), (-1.2, -3.35, 0.55), bevel=0.03)
    g.box(stone, (1.8, 0.4, 0.55), (-1.2, -4.25, 0.275), bevel=0.03)
    g.box(wood_red, (1.0, 0.05, 2.1), (-1.2, -hd - 0.03, 2.15))
    g.box(wood, (1.4, 0.12, 0.16), (-1.2, -hd - 0.06, 3.28))
    for dx in (-0.62, 0.62):
        g.box(wood, (0.16, 0.12, 2.2), (-1.2 + dx, -hd - 0.06, 2.2))
    for dz in (1.6, 2.15, 2.7):
        g.box(wood, (0.9, 0.03, 0.07), (-1.2, -hd - 0.08, dz))

    # --- Ground floor shop window with an iron grill on the right, small window on the left
    g.box(m_glass, (1.1, 0.04, 0.95), (1.6, -hd - 0.02, 2.25))
    g.box(wood, (1.3, 0.1, 0.1), (1.6, -hd - 0.05, 2.8))
    g.box(wood, (1.3, 0.1, 0.1), (1.6, -hd - 0.05, 1.73))
    for dx in (-0.6, 0.6):
        g.box(wood, (0.1, 0.1, 1.05), (1.6 + dx, -hd - 0.05, 2.25))
    for dx in (-0.4, -0.2, 0.0, 0.2, 0.4):
        g.box(iron, (0.03, 0.04, 0.95), (1.6 + dx, -hd - 0.08, 2.25), bevel=0.0)
    g.box(stone, (1.4, 0.2, 0.06), (1.6, -hd - 0.1, 1.71))
    g.box(m_glass, (0.7, 0.04, 0.7), (-2.6, -hd - 0.02, 2.3))
    g.box(wood, (0.8, 0.1, 0.1), (-2.6, -hd - 0.05, 2.7))
    g.box(wood, (0.8, 0.1, 0.1), (-2.6, -hd - 0.05, 1.95))

    # --- Upper floor: front balcony on brackets, timber posts, rails and balusters
    g.box(wood, (5.8, 1.0, 0.16), (0.0, -3.0, 4.30))
    for bx in (-2.4, -0.8, 0.8, 2.4):
        g.box(wood, (0.12, 0.6, 0.4), (bx, -2.9, 4.0), bevel=0.01)
    for px in (-2.7, -1.35, 0.0, 1.35, 2.7):
        g.box(wood, (0.14, 0.14, 0.95), (px, -3.42, 4.85), bevel=0.01)
    g.box(wood, (5.8, 0.12, 0.12), (0.0, -3.42, 5.27))
    g.box(wood, (5.8, 0.08, 0.08), (0.0, -3.42, 4.75))
    for i in range(27):
        bx = -2.6 + 0.2 * i
        g.box(wood, (0.05, 0.05, 0.8), (bx, -3.42, 4.78), bevel=0.0)

    # --- Jhyal (carved wood) windows above the balcony, plus one on each side wall
    for wx in (-2.0, 0.0, 2.0):
        g.box(wood_red, (0.9, 0.12, 0.1), (wx, -hd - 0.06, 6.3))
        g.box(wood_red, (0.9, 0.12, 0.1), (wx, -hd - 0.06, 5.4))
        g.box(wood_red, (0.1, 0.12, 1.0), (wx - 0.45, -hd - 0.06, 5.85))
        g.box(wood_red, (0.1, 0.12, 1.0), (wx + 0.45, -hd - 0.06, 5.85))
        g.box(m_glass, (0.8, 0.03, 0.8), (wx, -hd - 0.02, 5.85))
        for dx in (-0.27, 0.0, 0.27):
            g.box(wood, (0.04, 0.05, 0.8), (wx + dx, -hd - 0.1, 5.85), bevel=0.0)
        for dz in (5.7, 6.0):
            g.box(wood, (0.8, 0.05, 0.04), (wx, -hd - 0.1, dz), bevel=0.0)
        g.box(wood_red, (1.3, 0.2, 0.08), (wx, -hd - 0.12, 5.31))
    for sx in (-1, 1):
        x = sx * (W / 2.0)
        g.box(m_glass, (0.04, 0.9, 0.9), (x - sx * 0.01, 0.0, 5.6))
        g.box(wood_red, (0.1, 0.96, 0.1), (x + sx * 0.02, 0.0, 6.1))
        g.box(wood_red, (0.1, 0.96, 0.1), (x + sx * 0.02, 0.0, 5.1))
        g.box(wood_red, (0.1, 0.1, 1.0), (x + sx * 0.02, -0.5, 5.6))
        g.box(wood_red, (0.1, 0.1, 1.0), (x + sx * 0.02, 0.5, 5.6))

    # --- Roof
    eave_z = 6.67
    theta = math.radians(24.0)
    tan_t = math.tan(theta)
    if style in ("tile", "tin"):
        half_depth = 3.4
        span_x = W + 1.2
        for side in (-1, 1):
            y_c = side * (half_depth / 2.0)
            z_c = eave_z + (half_depth / 2.0) * tan_t + 0.08
            rot = (-side * theta, 0.0, 0.0)
            g.box(m_roof, (span_x, half_depth + 0.4, 0.16), (0.0, y_c, z_c), rot=rot, bevel=0.01)
            if style == "tile":
                for k in range(8):
                    d = 0.4 * (k + 1)
                    y_k = side * (half_depth - d)
                    z_k = eave_z + d * tan_t
                    off = 0.09
                    g.box(m_roof_row, (span_x - 0.1, 0.05, 0.07),
                          (0.0, y_k + side * off * math.sin(theta), z_k + off * math.cos(theta)), rot=rot, bevel=0.0)
            else:
                for i in range(-14, 15):
                    g.box(m_roof, (0.12, half_depth + 0.4, 0.1),
                          (i * 0.25, y_c, z_c + 0.05), rot=rot, bevel=0.0)
            g.box(wood, (span_x + 0.1, 0.12, 0.22), (0.0, side * (half_depth + 0.04), eave_z - 0.02))
        g.box(m_roof_row, (span_x, 0.42, 0.22), (0.0, 0.0, eave_z + half_depth * tan_t + 0.1))
    else:
        g.box(m_concrete, (W + 0.24, D + 0.24, 0.24), (0.0, 0.0, eave_z + 0.12), bevel=0.02)
        g.box(m_wall, (W + 0.24, 0.14, 0.9), (0.0, -(D + 0.24) / 2.0 + 0.07, 7.36))
        g.box(m_wall, (W + 0.24, 0.14, 0.9), (0.0, (D + 0.24) / 2.0 - 0.07, 7.36))
        g.box(m_wall, (0.14, D + 0.24, 0.9), (-(W + 0.24) / 2.0 + 0.07, 0.0, 7.36))
        g.box(m_wall, (0.14, D + 0.24, 0.9), ((W + 0.24) / 2.0 - 0.07, 0.0, 7.36))
        g.box(m_concrete, (1.1, 1.1, 0.4), (1.8, 0.9, 7.11))
        g.cylinder(m_water, 0.55, 1.1, 16, (1.8, 0.9, 7.86))
        g.box(m_wall, (2.0, 1.8, 1.6), (-1.5, 0.6, 7.71))
        g.box(m_concrete, (2.2, 2.0, 0.14), (-1.5, 0.6, 8.58))

    # --- Prayer flag line on two poles (five colours: blue, white, red, green, yellow)
    if style == "flat":
        pole_x, pole_y, base_z, top_z = 2.9, -2.5, 7.81, 9.0
    else:
        pole_x, pole_y, base_z, top_z = 3.6, -3.4, 6.6, 8.2
    for sx in (-1, 1):
        g.cylinder(shared["pole"], 0.035, top_z - base_z, 6, (sx * pole_x, pole_y, (base_z + top_z) / 2.0))
    rope_z = top_z - 0.25
    g.box(shared["rope"], (2.0 * pole_x, 0.02, 0.02), (0.0, pole_y, rope_z), bevel=0.0)
    for i, f in enumerate((-0.66, -0.33, 0.0, 0.33, 0.66)):
        g.box(shared["flags"][i], (0.46, 0.02, 0.5), (f * pole_x, pole_y, rope_z - 0.27), bevel=0.0)

    g.finish()


def build_nepali_villager(root_name, shirt_rgb, trouser_rgb):
    """A standing roadside villager, about 1.8 m tall, with its feet on Z=0.

    The arms and legs hang from pivot empties (<root>_HipL/_HipR, <root>_ShoulderL/_ShoulderR), so the
    game can swing them for a walk cycle. The figure's front is -Y in Blender, which is +Z after the glTF export.
    """
    m_shirt = make_mat(f"{root_name}_Shirt", shirt_rgb, roughness=0.8)
    m_trou = make_mat(f"{root_name}_Trousers", trouser_rgb, roughness=0.85)
    m_skin = make_mat(f"{root_name}_Skin", (0.50, 0.34, 0.23), roughness=0.6)

    root = bpy.data.objects.new(root_name, None)
    bpy.context.collection.objects.link(root)
    create_box(f"{root_name}_Torso", (0.40, 0.22, 0.62), (0.0, 0.0, 1.24), m_shirt, bevel=0.05, parent=root)
    # Head: a low-poly sphere (a bevelled box looks like a cross at this size)
    head_bm = bmesh.new()
    bmesh.ops.create_uvsphere(head_bm, u_segments=10, v_segments=7, radius=0.115)
    head_mesh = bpy.data.meshes.new(f"{root_name}_Head")
    head_bm.to_mesh(head_mesh)
    head_bm.free()
    head = bpy.data.objects.new(f"{root_name}_Head", head_mesh)
    bpy.context.collection.objects.link(head)
    head.location = Vector((0.0, 0.0, 1.66))
    finalize_mesh_obj(head, m_skin, uv_scale=0.5)
    head.parent = root
    for side, sx in (("L", 1.0), ("R", -1.0)):
        hip = bpy.data.objects.new(f"{root_name}_Hip{side}", None)
        bpy.context.collection.objects.link(hip)
        hip.location = Vector((0.11 * sx, 0.0, 0.92))
        hip.parent = root
        create_box(f"{root_name}_Leg{side}", (0.14, 0.14, 0.92), (0.0, 0.0, -0.46), m_trou, bevel=0.03, parent=hip)

        shoulder = bpy.data.objects.new(f"{root_name}_Shoulder{side}", None)
        bpy.context.collection.objects.link(shoulder)
        shoulder.location = Vector((0.27 * sx, 0.0, 1.50))
        shoulder.parent = root
        create_box(f"{root_name}_Arm{side}", (0.12, 0.12, 0.66), (0.0, 0.0, -0.33), m_shirt, bevel=0.03, parent=shoulder)
    return root


def build_nepal_props():
    clear_scene()

    m_wall = make_mat("NepaliWall", (0.91, 0.86, 0.76), roughness=0.82)
    m_ochre = make_mat("NepaliOchre", (0.76, 0.44, 0.22), roughness=0.84)
    m_terracotta = make_mat("RoofTile", (0.62, 0.23, 0.15), roughness=0.70)
    m_tin = make_mat("TinRoof", (0.22, 0.42, 0.56), roughness=0.45, metallic=0.42)
    m_wood = make_mat("CarvedWood", (0.28, 0.16, 0.08), roughness=0.78)
    m_stone = make_mat("MountainStone", (0.48, 0.47, 0.44), roughness=0.88)
    m_gold = make_mat("StupaGold", (0.94, 0.75, 0.18), roughness=0.22, metallic=0.88)
    m_pine = make_mat("PineFoliage", (0.11, 0.29, 0.13), roughness=0.86)
    m_pine_dark = make_mat("PineFoliageDark", (0.08, 0.22, 0.10), roughness=0.88)
    m_trunk = make_mat("PineTrunk", (0.28, 0.17, 0.10), roughness=0.92)
    m_canopy = make_mat("FuelCanopy", (0.12, 0.46, 0.28), roughness=0.42, metallic=0.25)
    m_pump = make_mat("FuelPump", (0.84, 0.18, 0.14), roughness=0.38, metallic=0.30)
    m_cloth = make_mat("PassengerCoat", (0.22, 0.38, 0.58), roughness=0.82)
    m_skin = make_mat("PassengerSkin", (0.76, 0.56, 0.42), roughness=0.70)
    m_pack = make_mat("PassengerPack", (0.80, 0.42, 0.12), roughness=0.80)
    m_topi = make_mat("DhakaTopi", (0.78, 0.16, 0.18), roughness=0.78)
    m_sign_y = make_mat("SignYellow", (0.96, 0.76, 0.08), roughness=0.35)
    m_sign_r = make_mat("SignRed", (0.84, 0.12, 0.10), roughness=0.35)
    m_metal = make_mat("SignPost", (0.68, 0.70, 0.72), roughness=0.45, metallic=0.72)

    # 1-3. Nepali houses in three village styles (tile roof, tin roof, concrete flat roof).
    # They share the origin on purpose: world.ts clones each one as a prototype, so none is meant to be viewed together.
    house_shared = {
        "stone": m_stone,
        "wood": m_wood,
        "wood_red": make_mat("HouseRedPaint", (0.52, 0.12, 0.10), roughness=0.6),
        "iron": make_mat("HouseIron", (0.16, 0.16, 0.17), roughness=0.45, metallic=0.8),
        "pole": m_metal,
        "rope": make_mat("HouseRope", (0.18, 0.13, 0.09), roughness=0.9),
        "flags": [
            make_mat("PrayerFlagBlue", (0.10, 0.32, 0.80), roughness=0.8),
            make_mat("PrayerFlagWhite", (0.92, 0.92, 0.90), roughness=0.8),
            make_mat("PrayerFlagRed", (0.82, 0.10, 0.10), roughness=0.8),
            make_mat("PrayerFlagGreen", (0.10, 0.56, 0.24), roughness=0.8),
            make_mat("PrayerFlagYellow", (0.95, 0.78, 0.10), roughness=0.8),
        ],
    }
    build_nepali_house("NepaliHouse", "tile", house_shared)
    build_nepali_house("NepaliHouseTin", "tin", house_shared)
    build_nepali_house("NepaliHouseFlat", "flat", house_shared)

    # Roadside villagers: three clothing variants, animated in world.ts
    build_nepali_villager("NepaliVillagerA", (0.52, 0.16, 0.14), (0.20, 0.21, 0.16))
    build_nepali_villager("NepaliVillagerB", (0.20, 0.30, 0.48), (0.17, 0.17, 0.19))
    build_nepali_villager("NepaliVillagerC", (0.72, 0.70, 0.64), (0.26, 0.24, 0.20))

    # 2. NepaliShop / Roadside Chiya Pasal (X=10)
    shop = bpy.data.objects.new("NepaliShop", None)
    bpy.context.collection.objects.link(shop)
    shop.location = Vector((10.0, 0.0, 0.0))
    create_box("Shop_Body", (4.8, 3.6, 3.1), (0.0, 0.0, 1.55), m_wall, bevel=0.04, parent=shop)
    create_box("Shop_Roof", (5.4, 4.4, 0.18), (0.0, -0.2, 3.25), m_tin, bevel=0.02, rot=(math.radians(10), 0.0, 0.0), parent=shop)
    create_box("Shop_Awning", (4.9, 1.5, 0.10), (0.0, -2.3, 2.35), m_sign_r, bevel=0.02, rot=(math.radians(16), 0.0, 0.0), parent=shop)
    create_box("Shop_Counter", (3.6, 0.7, 1.05), (0.0, -1.9, 0.52), m_wood, bevel=0.03, parent=shop)
    create_box("Shop_Sign", (3.2, 0.12, 0.55), (0.0, -1.85, 2.95), m_sign_y, bevel=0.02, parent=shop)

    # 3. StupaTemple (X=20)
    stupa = bpy.data.objects.new("StupaTemple", None)
    bpy.context.collection.objects.link(stupa)
    stupa.location = Vector((20.0, 0.0, 0.0))
    create_box("Stupa_Plinth1", (6.0, 6.0, 0.7), (0.0, 0.0, 0.35), m_stone, bevel=0.06, parent=stupa)
    create_box("Stupa_Plinth2", (4.8, 4.8, 0.6), (0.0, 0.0, 1.00), m_wall, bevel=0.06, parent=stupa)
    create_cylinder("Stupa_Dome", 2.15, 2.1, 20, (0.0, 0.0, 2.30), (0.0, 0.0, 0.0), m_wall, parent=stupa)
    create_box("Stupa_Harmika", (1.25, 1.25, 0.92), (0.0, 0.0, 3.75), m_gold, bevel=0.04, parent=stupa)
    create_cone("Stupa_Spire", 0.62, 0.05, 2.6, 14, (0.0, 0.0, 5.45), m_gold, parent=stupa, smooth=True)

    # 4. PineTree (X=30) - multi-tiered realistic Himalayan deodar pine
    tree = bpy.data.objects.new("PineTree", None)
    bpy.context.collection.objects.link(tree)
    tree.location = Vector((30.0, 0.0, 0.0))
    create_cone("Tree_Trunk", 0.34, 0.14, 4.0, 8, (0.0, 0.0, 2.0), m_trunk, parent=tree, smooth=True)
    create_cone("Tree_Tier1", 2.7, 0.6, 2.6, 10, (0.0, 0.0, 3.2), m_pine_dark, parent=tree)
    create_cone("Tree_Tier2", 2.3, 0.5, 2.5, 10, (0.0, 0.0, 4.8), m_pine, parent=tree)
    create_cone("Tree_Tier3", 1.85, 0.4, 2.3, 10, (0.0, 0.0, 6.4), m_pine_dark, parent=tree)
    create_cone("Tree_Tier4", 1.35, 0.25, 2.1, 10, (0.0, 0.0, 7.9), m_pine, parent=tree)
    create_cone("Tree_Tier5", 0.85, 0.04, 1.8, 8, (0.0, 0.0, 9.3), m_pine, parent=tree)

    # 5. PetrolPump (X=40)
    station = bpy.data.objects.new("PetrolPump", None)
    bpy.context.collection.objects.link(station)
    station.location = Vector((40.0, 0.0, 0.0))
    create_box("Station_Island", (4.8, 2.2, 0.32), (0.0, 0.0, 0.16), m_stone, bevel=0.04, parent=station)
    create_box("Station_PillarL", (0.36, 0.36, 4.5), (-2.0, 0.0, 2.25), m_wall, bevel=0.02, parent=station)
    create_box("Station_PillarR", (0.36, 0.36, 4.5), (2.0, 0.0, 2.25), m_wall, bevel=0.02, parent=station)
    create_box("Station_Canopy", (7.8, 4.8, 0.58), (0.0, 0.0, 4.72), m_canopy, bevel=0.06, parent=station)
    create_box("Station_Fascia", (7.9, 4.9, 0.16), (0.0, 0.0, 4.50), m_sign_y, bevel=0.01, parent=station)
    create_box("FuelDispenser1", (0.75, 0.55, 1.80), (-0.75, 0.0, 1.18), m_pump, bevel=0.05, parent=station)
    create_box("FuelDispenser2", (0.75, 0.55, 1.80), (0.75, 0.0, 1.18), m_pump, bevel=0.05, parent=station)

    # 6. Passenger (X=50)
    pax = bpy.data.objects.new("Passenger", None)
    bpy.context.collection.objects.link(pax)
    pax.location = Vector((50.0, 0.0, 0.0))
    create_box("Pax_LegL", (0.16, 0.18, 0.78), (-0.11, 0.0, 0.39), m_wood, bevel=0.03, parent=pax)
    create_box("Pax_LegR", (0.16, 0.18, 0.78), (0.11, 0.0, 0.39), m_wood, bevel=0.03, parent=pax)
    create_box("Pax_Torso", (0.44, 0.26, 0.66), (0.0, 0.0, 1.10), m_cloth, bevel=0.06, parent=pax)
    create_box("Pax_Head", (0.25, 0.25, 0.26), (0.0, 0.0, 1.57), m_skin, bevel=0.08, parent=pax)
    create_box("Pax_Topi", (0.26, 0.24, 0.12), (0.0, 0.0, 1.74), m_topi, bevel=0.03, parent=pax)
    create_box("Pax_Backpack", (0.34, 0.18, 0.44), (0.0, 0.20, 1.12), m_pack, bevel=0.05, parent=pax)

    # 7. TrafficSign (X=60)
    sign = bpy.data.objects.new("TrafficSign", None)
    bpy.context.collection.objects.link(sign)
    sign.location = Vector((60.0, 0.0, 0.0))
    create_cylinder("Sign_Pole", 0.05, 2.5, 8, (0.0, 0.0, 1.25), (0.0, 0.0, 0.0), m_metal, parent=sign)
    create_box("Sign_Board", (0.78, 0.06, 0.78), (0.0, 0.0, 2.45), m_sign_r, bevel=0.02, rot=(0.0, math.radians(45), 0.0), parent=sign)
    create_box("Sign_Inner", (0.60, 0.07, 0.60), (0.0, 0.0, 2.45), m_sign_y, bevel=0.01, rot=(0.0, math.radians(45), 0.0), parent=sign)

    # 8. KmStone (X=68)
    km = bpy.data.objects.new("KmStone", None)
    bpy.context.collection.objects.link(km)
    km.location = Vector((68.0, 0.0, 0.0))
    create_box("Km_Base", (0.48, 0.24, 0.62), (0.0, 0.0, 0.31), m_wall, bevel=0.03, parent=km)
    create_box("Km_Top", (0.48, 0.24, 0.26), (0.0, 0.0, 0.75), m_sign_y, bevel=0.04, parent=km)

    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath("assets/models/nepal_props.glb"),
        export_format='GLB',
        export_lights=False,
        export_yup=True,
        export_image_format='WEBP',
        export_image_quality=85,
    )
    print("Exported assets/models/nepal_props.glb")


def build_nepal_traffic():
    """
    Exports assets/models/nepal_traffic.glb containing 5 distinct Nepali AI traffic vehicles
    (TrafficBus, TrafficCar, TrafficJeep, TrafficTruck, TrafficMoto), each facing -Y in Blender (+Z in Three.js),
    resting on Z=0 with UV maps, vertex AO, headlights, and brake lights.
    """
    clear_scene()

    m_dark = make_mat("TrafficDark", (0.10, 0.11, 0.13), roughness=0.68, metallic=0.35)
    m_tire = make_mat("TrafficTire", (0.07, 0.07, 0.08), roughness=0.88)
    m_rim = make_mat("TrafficRim", (0.76, 0.78, 0.82), roughness=0.25, metallic=0.82)
    m_glass = make_mat("TrafficGlass", (0.16, 0.24, 0.30), roughness=0.08, metallic=0.35)
    m_hl = make_mat("TrafficHeadlight", (1.0, 0.96, 0.84), roughness=0.1, emission=(1.0, 0.94, 0.76), emission_strength=0.4)
    m_tl = make_mat("TrafficTaillight", (0.85, 0.08, 0.06), roughness=0.15, emission=(0.95, 0.08, 0.05), emission_strength=0.3)

    m_bus_paint = make_mat("TrafficBusPaint", (0.14, 0.44, 0.68), roughness=0.35, metallic=0.22)
    m_bus_trim = make_mat("TrafficBusTrim", (0.94, 0.74, 0.14), roughness=0.38, metallic=0.25)
    m_car_paint = make_mat("TrafficCarPaint", (0.84, 0.86, 0.88), roughness=0.28, metallic=0.32)
    m_jeep_paint = make_mat("TrafficJeepPaint", (0.18, 0.48, 0.30), roughness=0.38, metallic=0.22)
    m_truck_cab = make_mat("TrafficTruckCab", (0.84, 0.38, 0.10), roughness=0.36, metallic=0.24)
    m_truck_bed = make_mat("TrafficTruckBed", (0.48, 0.30, 0.16), roughness=0.82)
    m_moto_paint = make_mat("TrafficMotoPaint", (0.78, 0.14, 0.14), roughness=0.30, metallic=0.35)
    m_rider = make_mat("TrafficRider", (0.16, 0.20, 0.28), roughness=0.78)
    m_helmet = make_mat("TrafficHelmet", (0.92, 0.92, 0.94), roughness=0.25)

    def add_wheel_pair(parent, prefix, half_x, y_pos, radius, width):
        for side, sx in [("L", half_x), ("R", -half_x)]:
            create_cylinder(f"{prefix}_W_{side}", radius, width, 16, (sx, y_pos, radius), (0.0, math.pi / 2, 0.0), m_tire, parent=parent)
            create_cylinder(f"{prefix}_R_{side}", radius * 0.56, width + 0.02, 12, (sx, y_pos, radius), (0.0, math.pi / 2, 0.0), m_rim, parent=parent)

    # 1. TrafficBus (oncoming Nepali local bus)
    bus = bpy.data.objects.new("TrafficBus", None)
    bpy.context.collection.objects.link(bus)
    create_box("TBus_Body", (2.36, 7.8, 2.18), (0.0, 0.0, 1.68), m_bus_paint, bevel=0.08, parent=bus)
    create_box("TBus_Stripe", (2.40, 7.84, 0.24), (0.0, 0.0, 1.48), m_bus_trim, bevel=0.02, parent=bus)
    create_box("TBus_Windshield", (2.14, 0.08, 0.96), (0.0, -3.90, 2.18), m_glass, bevel=0.01, parent=bus)
    create_box("TBus_SideWinL", (0.06, 6.8, 0.86), (1.18, 0.0, 2.20), m_glass, bevel=0.0, parent=bus)
    create_box("TBus_SideWinR", (0.06, 6.8, 0.86), (-1.18, 0.0, 2.20), m_glass, bevel=0.0, parent=bus)
    create_box("TBus_Rack", (1.96, 5.4, 0.16), (0.0, 0.2, 2.84), m_dark, bevel=0.02, parent=bus)
    create_box("TBus_BumperF", (2.42, 0.28, 0.34), (0.0, -3.98, 0.62), m_dark, bevel=0.03, parent=bus)
    create_box("TBus_HL_L", (0.34, 0.10, 0.20), (0.82, -3.92, 1.06), m_hl, bevel=0.01, parent=bus)
    create_box("TBus_HL_R", (0.34, 0.10, 0.20), (-0.82, -3.92, 1.06), m_hl, bevel=0.01, parent=bus)
    create_box("TBus_TL_L", (0.32, 0.10, 0.22), (0.82, 3.92, 1.10), m_tl, bevel=0.01, parent=bus)
    create_box("TBus_TL_R", (0.32, 0.10, 0.22), (-0.82, 3.92, 1.10), m_tl, bevel=0.01, parent=bus)
    add_wheel_pair(bus, "TBusF", 1.12, -2.45, 0.48, 0.34)
    add_wheel_pair(bus, "TBusR", 1.12, 2.25, 0.48, 0.34)

    # 2. TrafficCar (Nepali sedan / taxi)
    car = bpy.data.objects.new("TrafficCar", None)
    bpy.context.collection.objects.link(car)
    car.location = Vector((10.0, 0.0, 0.0))
    create_box("TCar_Lower", (1.76, 4.15, 0.72), (0.0, 0.0, 0.68), m_car_paint, bevel=0.07, parent=car)
    create_box("TCar_Cabin", (1.56, 2.10, 0.62), (0.0, 0.18, 1.28), m_car_paint, bevel=0.08, parent=car)
    create_box("TCar_GlassF", (1.42, 0.08, 0.50), (0.0, -0.86, 1.26), m_glass, bevel=0.01, rot=(math.radians(20), 0.0, 0.0), parent=car)
    create_box("TCar_GlassS", (1.58, 1.72, 0.44), (0.0, 0.18, 1.28), m_glass, bevel=0.01, parent=car)
    create_box("TCar_HL_L", (0.28, 0.08, 0.16), (0.62, -2.08, 0.76), m_hl, bevel=0.01, parent=car)
    create_box("TCar_HL_R", (0.28, 0.08, 0.16), (-0.62, -2.08, 0.76), m_hl, bevel=0.01, parent=car)
    create_box("TCar_TL_L", (0.28, 0.08, 0.16), (0.62, 2.08, 0.78), m_tl, bevel=0.01, parent=car)
    create_box("TCar_TL_R", (0.28, 0.08, 0.16), (-0.62, 2.08, 0.78), m_tl, bevel=0.01, parent=car)
    add_wheel_pair(car, "TCarF", 0.84, -1.32, 0.34, 0.22)
    add_wheel_pair(car, "TCarR", 0.84, 1.32, 0.34, 0.22)

    # 3. TrafficJeep (Himalayan passenger 4x4 jeep)
    jeep = bpy.data.objects.new("TrafficJeep", None)
    bpy.context.collection.objects.link(jeep)
    jeep.location = Vector((20.0, 0.0, 0.0))
    create_box("TJeep_Lower", (1.88, 4.45, 0.86), (0.0, 0.0, 0.84), m_jeep_paint, bevel=0.06, parent=jeep)
    create_box("TJeep_Cabin", (1.80, 2.85, 0.82), (0.0, 0.55, 1.62), m_jeep_paint, bevel=0.05, parent=jeep)
    create_box("TJeep_GlassF", (1.64, 0.08, 0.64), (0.0, -0.88, 1.62), m_glass, bevel=0.01, parent=jeep)
    create_box("TJeep_GlassS", (1.82, 2.40, 0.58), (0.0, 0.58, 1.64), m_glass, bevel=0.0, parent=jeep)
    create_box("TJeep_Rack", (1.62, 2.50, 0.12), (0.0, 0.55, 2.08), m_dark, bevel=0.02, parent=jeep)
    create_box("TJeep_Bumper", (1.92, 0.24, 0.28), (0.0, -2.28, 0.54), m_dark, bevel=0.03, parent=jeep)
    create_box("TJeep_HL_L", (0.28, 0.09, 0.18), (0.66, -2.24, 0.96), m_hl, bevel=0.01, parent=jeep)
    create_box("TJeep_HL_R", (0.28, 0.09, 0.18), (-0.66, -2.24, 0.96), m_hl, bevel=0.01, parent=jeep)
    create_box("TJeep_TL_L", (0.24, 0.09, 0.22), (0.72, 2.24, 0.94), m_tl, bevel=0.01, parent=jeep)
    create_box("TJeep_TL_R", (0.24, 0.09, 0.22), (-0.72, 2.24, 0.94), m_tl, bevel=0.01, parent=jeep)
    add_wheel_pair(jeep, "TJeepF", 0.92, -1.42, 0.42, 0.26)
    add_wheel_pair(jeep, "TJeepR", 0.92, 1.42, 0.42, 0.26)

    # 4. TrafficTruck (Nepali highway cargo truck)
    truck = bpy.data.objects.new("TrafficTruck", None)
    bpy.context.collection.objects.link(truck)
    truck.location = Vector((30.0, 0.0, 0.0))
    create_box("TTruck_Chassis", (2.10, 6.8, 0.34), (0.0, 0.0, 0.62), m_dark, bevel=0.03, parent=truck)
    create_box("TTruck_Cab", (2.22, 2.05, 1.92), (0.0, -2.35, 1.72), m_truck_cab, bevel=0.06, parent=truck)
    create_box("TTruck_Windshield", (1.96, 0.08, 0.78), (0.0, -3.38, 2.12), m_glass, bevel=0.01, parent=truck)
    create_box("TTruck_Cargo", (2.28, 4.65, 1.85), (0.0, 1.15, 1.75), m_truck_bed, bevel=0.05, parent=truck)
    create_box("TTruck_Stripe", (2.32, 4.68, 0.22), (0.0, 1.15, 1.68), m_bus_trim, bevel=0.01, parent=truck)
    create_box("TTruck_HL_L", (0.30, 0.10, 0.20), (0.78, -3.40, 1.08), m_hl, bevel=0.01, parent=truck)
    create_box("TTruck_HL_R", (0.30, 0.10, 0.20), (-0.78, -3.40, 1.08), m_hl, bevel=0.01, parent=truck)
    create_box("TTruck_TL_L", (0.28, 0.10, 0.20), (0.82, 3.48, 0.92), m_tl, bevel=0.01, parent=truck)
    create_box("TTruck_TL_R", (0.28, 0.10, 0.20), (-0.82, 3.48, 0.92), m_tl, bevel=0.01, parent=truck)
    add_wheel_pair(truck, "TTruckF", 1.06, -2.30, 0.48, 0.32)
    add_wheel_pair(truck, "TTruckR", 1.06, 2.00, 0.48, 0.36)

    # 5. TrafficMoto (mountain motorcycle + rider)
    moto = bpy.data.objects.new("TrafficMoto", None)
    bpy.context.collection.objects.link(moto)
    moto.location = Vector((40.0, 0.0, 0.0))
    create_cylinder("TMoto_WF", 0.32, 0.12, 16, (0.0, -0.72, 0.32), (0.0, math.pi / 2, 0.0), m_tire, parent=moto)
    create_cylinder("TMoto_WR", 0.32, 0.14, 16, (0.0, 0.72, 0.32), (0.0, math.pi / 2, 0.0), m_tire, parent=moto)
    create_box("TMoto_Frame", (0.34, 1.38, 0.44), (0.0, 0.0, 0.66), m_moto_paint, bevel=0.05, parent=moto)
    create_box("TMoto_Handle", (0.74, 0.08, 0.08), (0.0, -0.52, 1.02), m_dark, bevel=0.01, parent=moto)
    create_box("TMoto_HL", (0.18, 0.12, 0.16), (0.0, -0.74, 0.94), m_hl, bevel=0.02, parent=moto)
    create_box("TMoto_TL", (0.14, 0.08, 0.12), (0.0, 0.76, 0.78), m_tl, bevel=0.01, parent=moto)
    create_box("TMoto_RiderBody", (0.40, 0.28, 0.62), (0.0, 0.06, 1.24), m_rider, bevel=0.06, rot=(math.radians(-14), 0.0, 0.0), parent=moto)
    create_box("TMoto_Helmet", (0.28, 0.30, 0.28), (0.0, -0.02, 1.68), m_helmet, bevel=0.09, parent=moto)

    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath("assets/models/nepal_traffic.glb"),
        export_format='GLB',
        export_lights=False,
        export_yup=True,
        export_image_format='WEBP',
        export_image_quality=85,
    )
    print("Exported assets/models/nepal_traffic.glb")


if __name__ == "__main__":
    build_nepal_bus()
    build_nepal_props()
    build_nepal_traffic()
