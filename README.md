# Yingbao Night Shift — Morning Brief Agent

Built for the **Night Shift** hackathon (WeMakeDevs, 17–24 Dec 2026).
An overnight agent team that patrols our own public GitHub repositories
while we sleep, fixes small safe problems, and leaves an honest morning
brief: what it fixed, what it could not fix, and what needs a human decision.

## How it works

```
Scout (checks) -> Triage -> Fixer (Tirion) -> Reporter (morning brief)
```

- **Scout** runs deterministic checks (readme drift, dependencies, vulnerabilities), emits findings list.
- **Triage** sorts findings by severity (high>medium>low) and fixable (fixable first).
- **Fixer** picks first fixable finding, calls `tirion` with minimal prompt, runs npm test, doss not commit.
- **Reporter** writes morning brief (HTML + plain text) from run logs.

## Usage

### Dry run (no external calls)
```bash
npm run brief
# or
node src/cli.js --dry-run --out /tmp/night-brief
```

### Real night shift
```bash
npm run night -- --repos .,./other-repo --rounds 2
```

### Resume from checkpoint
```bash
npm run night -- --repos . --resume
```

## Quality gate

The night shift does NOT merge PRs automatically. Code-logic changes must pass SonarQube Cloud quality gate.

## Tools used

 (outdated/vulnerable dependencies,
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
npm test        # unit tests
npm run brief   # dry-run patrol + morning brief, no fixes applied
node src/cli.js --rounds 12 --interval-min 35 --out runs/2026-12-20  # overnight
node src/cli.js --resume --out runs/2026-12-20  # resume after pull-the-plug
```

Model gateway (any OpenAI-compatible endpoint):

```bash
export OMEGA_MODEL_BASE_URL="https://your-gateway.example/v1"
export FREELLMAPI_KEY="..."   # never commit keys
```

## Status

Scout/Fixer/Reporter built with Tirion (2026-12-17), 17 unit tests green,
dry-run morning brief verified. Still to come: the >=6h unattended
overnight run (logs + brief committed under `runs/`), pull-the-plug demo
video, and final submission.

## License

MIT
