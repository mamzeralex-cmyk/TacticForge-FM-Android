"""Convert the committed CMU BVH segment to an FBX Unity can import.

Unity does not import BVH natively, so the mocap segment shipped in
the project is FBX (binary), converted once from CmuRunStraight.bvh
with Blender. Run with Blender (or any bpy-capable Python):

    blender --background --python scripts/mocap/bvh_to_fbx.py -- \
        scripts/mocap/CmuRunStraight.bvh \
        Unity3D/Assets/Art/CmuRun/CmuRunStraight.fbx

The BVH is in centimetres (see prepare_cmu_run.py); the export bakes
every frame at the scene rate of 120 fps, FBX units = centimetres,
forward -Z / up Y (the Blender->Unity convention). The script
verifies the cm import scale (hips height ~1.0 m for this subject)
and prints the armature travel so the result can be checked against
Art/CmuRun/analysis.json (travel 2.554 m over 85 frame intervals).
"""
import sys

import bpy


def clean_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    src, dst = argv[0], argv[1]

    scene = bpy.context.scene
    scene.render.fps = 120
    scene.render.fps_base = 1.0

    bpy.ops.import_anim.bvh(
        filepath=src,
        global_scale=0.01,
        frame_start=1,
        use_cyclic=False,
        rotate_mode="NATIVE",
        axis_forward="-Z",
        axis_up="Y",
    )
    arm = next(o for o in scene.objects if o.type == "ARMATURE")
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)

    # Scale sanity: hips height at the first frame (BVH is cm; the
    # importer scale above must land the skeleton in metres).
    scene.frame_set(1)
    hips = arm.pose.bones["Hips"]
    bpy.context.view_layer.update()
    hips_z = (arm.matrix_world @ hips.head).z
    print(f"[BVH2FBX] hips height frame1 = {hips_z:.3f} m")
    if not (0.8 < hips_z < 1.25):
        raise SystemExit(f"unexpected hips height {hips_z}; fix global_scale")

    action = arm.animation_data.action
    start, end = action.frame_range
    scene.frame_start = int(start)
    scene.frame_end = int(end)
    print(f"[BVH2FBX] action range {start}..{end} "
          f"({int(end - start)} intervals @120fps)")

    # Travel + forward check in Blender world space.
    def hips_world(frame):
        scene.frame_set(frame)
        bpy.context.view_layer.update()
        return arm.matrix_world @ arm.pose.bones["Hips"].head

    p0 = hips_world(int(start))
    p1 = hips_world(int(end))
    # Rest-pose forward (toe vs ankle) in armature space: frame poses
    # swing the toe around, so the rest skeleton is the facing truth.
    toe_w = arm.matrix_world @ arm.data.bones["LeftToeBase"].head_local
    foot_w = arm.matrix_world @ arm.data.bones["LeftFoot"].head_local
    travel = p1 - p0
    fwd = (toe_w - foot_w)
    fwd.z = 0.0
    travel_flat = travel.copy()
    travel_flat.z = 0.0
    align = travel_flat.normalized().dot(fwd.normalized()) if fwd.length else 0.0
    print(f"[BVH2FBX] hips travel = {travel_flat.length:.3f} m "
          f"dir=({travel_flat.x:.2f},{travel_flat.y:.2f},{travel_flat.z:.2f}) "
          f"forward-align={align:.2f}")

    bpy.ops.export_scene.fbx(
        filepath=dst,
        use_selection=True,
        apply_unit_scale=True,
        global_scale=1.0,
        apply_scale_options="FBX_SCALE_UNITS",
        bake_space_transform=False,
        object_types={"ARMATURE"},
        use_mesh_modifiers=False,
        bake_anim=True,
        bake_anim_use_all_bones=True,
        bake_anim_use_nla_strips=False,
        bake_anim_use_all_actions=False,
        bake_anim_force_startend_keying=True,
        bake_anim_step=1.0,
        bake_anim_simplify_factor=0.0,
        path_mode="COPY",
        embed_textures=False,
        batch_mode="OFF",
        axis_forward="-Z",
        axis_up="Y",
        add_leaf_bones=False,
        primary_bone_axis="Y",
        secondary_bone_axis="X",
    )
    print(f"[BVH2FBX] wrote {dst}")


if __name__ == "__main__":
    clean_scene()
    main()
