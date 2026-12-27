# Natural Footballer Motion Implementation Plan

> **For agentic workers:** Use inline execution with this plan, task by task. Each task follows test-first order.

**Goal:** Synchronize footballer animation with physics speed, give the pelvis/spine/chest coordinated motion, and retain physically validated ball contacts.

**Architecture:** Keep Rigidbody translation and the current gameplay controller. Add one bounded playback-rate synchronizer based on active Humanoid clip cycle durations and the existing distance-driven gait formula, plus distribute the existing body lean through new Humanoid pivots.

**Tech Stack:** Unity C#, Humanoid Animator, Python CI regression scripts.

**Spec:** `docs/superpowers/specs/2026-12-27-natural-footballer-motion-design.md`

## Global Constraints
- Animator root motion remains disabled.
- The Rigidbody remains the movement authority.
- Preserve current player capsule, ball Rigidbody, measured toe-contact checks, and mobile animation LOD.
- Do not add a per-frame heap allocation.
- Do not start overlapping APK builds.

## Review Focus
- Blend has no current clip information or zero total weight; playback falls back safely to 1.
- Near-zero speed does not leave a stale playback multiplier applied.
- Special contacts do not get slowed or accelerated by the locomotion rate controller.
- Avatar lacks a separate Spine transform; wrapper setup does not wrap the same bone twice.
- Nested pelvis/spine/chest pivots preserve bind pose and existing kick/dribble IK ownership.

---

### Task 1: Physics-synchronized Humanoid playback

**Files:**
- Modify: `Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs`
- Test: `scripts/ci/test_unity3d_hybrid_locomotion.py`

**Interfaces:**
- Produces: cached blended-clip duration measurement and smoothed Animator playback-rate helper.
- Consumes: existing `CurrentVelocity`, `MoveSpeedParameter`, `HybridLocomotionEnabled`, and contact-animation state.

- [ ] Add regression checks for clip-weighted cycle duration, bounded rate, idle/invalid-data fallback, special-action bypass, and both detail paths.
- [ ] Run the test and confirm it fails on the current controller.
- [ ] Implement the allocation-free synchronizer and call it in normal and reduced-detail locomotion.
- [ ] Re-run the regression test.

### Task 2: Distributed pelvis, spine and chest motion

**Files:**
- Modify: `Unity3D/Assets/Scripts/Runtime/PrototypeMatchController.cs`
- Test: `scripts/ci/test_unity3d_hybrid_locomotion.py`

**Interfaces:**
- Consumes: Task 1 changes and existing `SetBodyLeanLocalPosition/Rotation` contact animation API.
- Produces: configured pelvis and optional spine motion pivots; existing helper API remains stable.

- [ ] Add failing checks for Hips/Spine wrapper configuration, rest-pose capture, distributed rotation, pelvis displacement, and reduced-detail body balance.
- [ ] Run the test and confirm it fails on the current controller.
- [ ] Implement wrappers and distribute the existing procedural pose across pelvis/spine/chest.
- [ ] Re-run regression tests.

### Task 3: Ball-contact and mobile-performance guardrails

**Files:**
- Modify: `scripts/ci/test_unity3d_hybrid_locomotion.py`
- Verify: `scripts/ci/test_locomotion_retargeting.py`, `scripts/ci/test_unity3d_performance_monitor.py`, `scripts/ci/test_unity3d_mobile_animation_lod.py`, `scripts/ci/test_footballer_mesh_budget.py`, `scripts/ci/test_unity3d_render_scale.py`, `scripts/ci/validate_unity3d_restarts.py`

- [ ] Add/retain checks that failed boot contacts do not launch the ball and successful dribble impulses are gated by measured boot contact.
- [ ] Run all affected CI validations and inspect the output.
- [ ] Create one APK build only after all validations pass and no other APK run is active.
- [ ] Inspect Unity build logs and artifact upload; do not claim device-side visual success until a new recording is inspected.

## Final verification
- Check that clip queries use a reusable List overload and no per-frame array allocation.
- Check pelvis/spine wrappers preserve the existing Humanoid hierarchy and fallback rig.
- Check no changes to Rigidbody movement, ball launch, contact tolerances, or LOD thresholds.
