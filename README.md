# Yingbao Night Shift — Morning Brief Agent

Built for the **Night Shift** hackathon (WeMakeDevs, 17–24 Dec 2026).
An overnight agent team that patrols our own public GitHub repositories
while we sleep, fixes small safe problems, and leaves an honest morning
brief: what it fixed, what it could not fix, and what needs a human decision.

## How it works

```
Scout (checks) -> Triage -> Fixer (Tirion) -> SonarQube quality gate -> Reporter (morning brief)
```

- **Scout** runs deterministic checks (outdated/vulnerable dependencies,
  new issues, README-vs-code drift, open SonarQube issues) and emits a
  structured findings list. Facts come from tool output, not the model.
- **Fixer** picks one low-risk finding per round and calls **Tirion**
  headlessly (`tirion --prompt`, workspace access, capped model requests)
  on a dedicated branch, runs tests, and opens a PR.
- **Quality gate decides**: if the SonarQube Cloud quality gate fails,
  the PR is **not merged** — it stays open with the failure recorded in
  the morning brief. Code-logic changes are never auto-merged.
- **Reporter** writes the morning brief (HTML + plain text) from the
  night's timestamped run logs, including failures and skipped work.
- The whole flow is an **Omega** workflow with per-step checkpoints
  (`FileWorkflowRunStore`), a hard spend budget, and idempotent side
  effects, so killing the process mid-run and restarting resumes from
  the last completed step without redoing finished work.

## Tools used

- **Tirion** (Sonar coding agent) — primary builder of this codebase and
  the runtime Fixer worker, via a custom OpenAI-compatible endpoint.
- **Omega** (`@future-agi/omega*` 1.4.1) — workflow runtime, checkpoints,
  spend budget, model routing (`chatCompletionsModel`).
- **SonarQube Cloud** — quality gate on `main` and on Fixer PRs.
- Other AI assistance (planning/review) is disclosed here as required;
  Tirion is the main builder and every code change goes through it.

## Run

Requires Node >= 22.18.

```bash
npm install
npm run check   # verifies Omega packages; pings the model gateway if configured
```

Model gateway (any OpenAI-compatible endpoint):

```bash
export OMEGA_MODEL_BASE_URL="https://your-gateway.example/v1"
export FREELLMAPI_KEY="..."   # never commit keys
```

## Status

Day 1 skeleton (2026-12-17): repository, Omega 1.4.1 install verified,
environment check. Scout/Fixer/Reporter land during the hackathon week,
followed by a >=6h unattended overnight run whose logs and morning brief
will be committed under `runs/`.

## License

MIT
