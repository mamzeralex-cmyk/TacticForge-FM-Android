---
name: tacticforge-safe-development
description: Safely investigate, modify, test, review, and build TacticForge FM without overlapping APK builds or mixing the classic Android and Unity 3D projects.
---

# TacticForge Safe Development

Use this workflow for every non-trivial code change.

## 1. Identify the target
- Determine whether the request concerns the classic Android game or Unity 3D prototype.
- Inspect the active branch and working tree.
- Locate the runtime owner of the reported behavior.
- Check relevant recent commits and Actions runs.

## 2. Establish a regression
- Capture the failing behavior in a focused test, diagnostic, or reproducible scene.
- Prefer deterministic tests for movement math, state transitions, and UI wiring.
- For visual or animation defects, define observable acceptance criteria and identify the required device/scene check.

## 3. Plan and isolate
- List the files to change and why.
- Use a dedicated branch or Git worktree.
- Keep classic Android and Unity prototype edits separate unless integration is explicitly requested.

## 4. Implement
- Fix the root cause with the smallest safe change.
- Preserve animation ownership, physics units, timing, save compatibility, and existing gameplay contracts.
- Do not replace real behavior with hardcoded display values or placeholder success states.

## 5. Verify
- Run the new regression test and relevant existing tests.
- Run the project validators and inspect the complete diff.
- For Unity movement, inspect idle, jog, sprint, braking, turning, dribbling, passing, shooting, and goalkeeper actions.
- For FPS/performance work, report measured frame time and FPS, not target settings.

## 6. Build gate
- Build only when explicitly requested.
- Before a build, inspect GitHub Actions and confirm no Android or Unity APK build is active.
- Run one build at a time. Wait for the upload step and verify the artifact exists.
- If Unity compilation stalls or fails, inspect the runner/logs before deciding what to do. Never start a second build to "unstick" the first.

## 7. Report
State the root cause, exact files, tests and outcomes, commit/branch, build status, artifact availability, and any device-only checks still needed.
