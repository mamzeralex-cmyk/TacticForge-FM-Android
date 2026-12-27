# TacticForge FM - Agent Instructions

These instructions apply to the entire repository, including the Unity 3D prototype and Android project.

## Project boundaries

- Inspect the repository structure before changing anything.
- Keep the Unity 3D prototype and Android application/build pipeline separate. Do not move files or merge their implementations unless the task explicitly requires it.
- Treat `Unity3D/` as the home of the Unity prototype. Do not assume Unity Editor or Play Mode is available in an Android-only environment.
- Preserve existing gameplay, project assets, save data formats, and public interfaces unless the requested task requires a change.

## Required workflow

1. Inspect the relevant files, history, and existing tests before editing. Find the root cause rather than masking symptoms.
2. State a short implementation plan and identify the files that will change.
3. For behavior changes, add or update a focused test first where the project supports it. Confirm the test exposes the issue before applying the fix.
4. Make the smallest coherent change. Avoid unrelated refactors, mass formatting, speculative rewrites, and duplicate implementations.
5. Run the narrowest relevant tests, then broader checks when practical. Review the final diff for regressions and accidental files.
6. Report exactly what changed and which checks actually ran. Never claim a Unity scene, animation, physics behavior, APK, or device test passed unless that test was actually performed.

## Unity 3D match quality

- Prioritize believable football locomotion, body balance, foot contact, knee flexion, turning, ball control, passing, shooting, and player spacing.
- Avoid cosmetic-only fixes when the underlying rig, animation, movement controller, or ball interaction is the cause.
- Preserve the 22-player match setup, team identity, tactical roles, and the existing match camera unless the task explicitly changes them.
- Verify animation and physics changes in Unity Play Mode when available. If Play Mode is unavailable, state that source-level checks are not a substitute for visual runtime validation.

## Git and build safety

- Work on a dedicated feature branch. Do not commit directly to `main`, force-push, or merge a pull request unless explicitly instructed.
- Before starting any GitHub Actions build, inspect the repository's active workflow runs.
- Never start a second APK build while another APK build is running. Never cancel an active build merely to start a new one.
- Do not trigger APK, release, or Unity builds unless the user explicitly asks for a build.
- Do not change workflow concurrency, signing configuration, release credentials, package identifiers, or version codes without an explicit task.
- Keep credentials, OAuth tokens, signing keys, proxy keys, and private configuration out of source control, logs, prompts, and test fixtures.

## Mobile-agent limits

- An Android-hosted agent may inspect and edit repository files and run available shell tests, but it does not replace the Unity Editor, a physical-device test, or a full Android build environment.
- Check which tools and SDKs are actually installed before choosing commands. Do not install system-level tools, enable Shizuku/root, or grant additional Android privileges unless the user explicitly approves.
- Ask for confirmation before destructive operations, broad dependency upgrades, deleting assets, or changing project-wide architecture.
