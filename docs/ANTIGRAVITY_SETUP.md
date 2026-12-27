# Google Antigravity CLI for TacticForge FM

This repository includes Antigravity workspace rules, a TacticForge engineering agent, and a repeatable development skill.

## What is connected

- `AGENTS.md` provides always-on project constraints.
- `.agents/agents/tacticforge-engineer.md` defines the `tacticforge-engineer` custom agent.
- `.agents/skills/tacticforge-safe-development/SKILL.md` defines the safe investigation/test/build workflow.

Antigravity discovers these files from the repository workspace. They become available after you open this repository as a workspace in Antigravity CLI or the Antigravity app.

## Install the official CLI

Official project: https://github.com/google-antigravity/antigravity-cli

Official documentation: https://antigravity.google/docs/cli/overview

Linux / macOS:
```bash
curl -fsSL https://antigravity.google/cli/install.sh | bash
```

Windows PowerShell:
```powershell
irm https://antigravity.google/cli/install.ps1 | iex
```

Restart the terminal if needed, then verify:
```bash
agy --version
agy login
agy login --status
```

The first sign-in uses your Google account and browser-based authentication. Do not copy OAuth tokens or credential files into this repository.

## Open TacticForge

From the repository root:
```bash
agy
```

Inside the CLI:
```text
/agents
```

Select `tacticforge-engineer`. You can also list available agents with:
```bash
agy agents
```

A useful first request:
```text
Inspect the Unity 3D footballer locomotion system. Do not edit anything yet.
Trace the Animator, root movement, foot IK, and ball-contact animation ownership.
Report the root cause of unnatural running and propose a test-first plan.
```

## Security defaults

- Keep Antigravity in its default review/approval mode initially.
- Do not use `--dangerously-skip-permissions`.
- Do not grant blanket shell, network, or filesystem access.
- Review every proposed diff and command.
- Never store Google credentials, Gemini API keys, Android signing keys, or passwords in Git.
- The CLI may collect interaction data under Google's terms and settings. Review the current Google data-use settings before enabling it.

## Important limits

Adding these workspace files does not install the Antigravity binary or sign in to a Google account. Those steps must be completed on the computer where the repository is checked out. Once installed and authenticated, the agent can work in that local workspace. The repository configuration itself is shared through Git.
