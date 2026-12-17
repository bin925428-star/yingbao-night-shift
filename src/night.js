// Night: orchestrator using Omega to patrol repos.
import { runAgent, chatCompletionsModel } from '@future-agi/omega-core';
import { scoutRepo } from "./scout.js";
import { runFixer } from "./fixer.js";
import { triage } from "./scout.js";
import { summarizeNight, renderBriefHtml, renderBriefText } from "./reporter.js";

export function createGatewayModel(env = process.env) {
  const baseUrl = env.OMEGA_MODEL_BASE_URL;
  const apiKey = env.FREELLMAPI_KEY ?? env.OMEGA_MODEL_API_KEY;
  
  if (!baseUrl || !apiKey) {
    return null;
  }
  
  // Get the model name, default to 'auto'
  const model = env.OMEGA_MODEL || 'auto';
  
  // Return a provider with get/complete method
  return chatCompletionsModel({
    id: 'gateway',
    baseUrl,
    model,
    apiKey,
    streamOptions: null
  });
}

export const SPEND_BUDGET = {
  maxRunTokens: 2_000_000,
  reserveOutputTokens: 4096,
  mode: 'block'
};

export async function runNight(opts) {
  opts = {
    repos: [process.cwd()],
    rounds: 1,
    intervalMs: 0,
    dryRun: false,
    outDir: undefined,
    now: () => new Date(),
    sleepImpl: async (ms) => {
      await new Promise(resolve => setTimeout(resolve, ms));
    },
    scoutImpl: scoutRepo,
    fixerImpl: runFixer,
    modelSummaryImpl: null,
    ...opts
  };

  // Ensure events initialized before use
  if (!opts.events) opts.events = [];

  const cwd = process.cwd();
  // outDir precedence: --out flag takes priority over default
  const outDir = opts.outDir || `runs/${opts.now().toISOString().split('T')[0]}`;

  // Ensure output directory exists
  const fs = await import('node:fs/promises');
  await fs.mkdir(outDir, { recursive: true });
  
  const checkpointPath = `${outDir}/checkpoint.json`;
  
  // Load checkpoint if resume requested
  let checkpoint = null;
  if (opts.resume) {
    try {
      const checkpointData = await fs.readFile(checkpointPath, 'utf-8');
      checkpoint = JSON.parse(checkpointData);
      opts.events.push({ at: opts.now().toISOString(), msg: `Resumed from checkpoint` });
    } catch {
      // No checkpoint, start fresh
    }
  }

  const startedAt = opts.now().toISOString();
  if (!opts.events) opts.events = [];

  // Initialize checkpoint if none exists
  if (!checkpoint) {
    checkpoint = {
      startedAt,
      completedRounds: [],
      events: opts.events
    };
  }

  // Run rounds
  let allFindings = [];
  let fixes = [];
  let findingsByRepo = {};

  for (let round = 0; round < opts.rounds; round++) {
    const roundLabel = `Round ${round + 1}/${opts.rounds}`;
    opts.events.push({ at: opts.now().toISOString(), msg: `${roundLabel}: starting` });

    // Check if this round was already completed (resume support)
    if (checkpoint.completedRounds.some(cr => cr.round === round)) {
      opts.events.push({ at: opts.now().toISOString(), msg: `${roundLabel}: skipping completed round` });
      continue;
    }

    opts.events.push({ at: opts.now().toISOString(), msg: `${roundLabel}: scouting repos` });
    findingsByRepo = {};
    allFindings = [];

    for (const repo of opts.repos) {
      const result = await opts.scoutImpl(repo);
      
      // Store findings with detection timestamp
      for (const finding of result.findings) {
        if (!findingsByRepo[repo]) {
          findingsByRepo[repo] = [];
        }
        findingsByRepo[repo].push(finding);
      }
    }

    // Collect all findings
    for (const repo in findingsByRepo) {
      for (const finding of findingsByRepo[repo]) {
        allFindings.push({ ...finding, repo });
      }
    }

    // Triage findings
    const findings = triage(allFindings);

    // Find first fixable finding
    const fixable = findings.find(f => f.fixable);
    
    if (fixable) {
      opts.events.push({ at: opts.now().toISOString(), msg: `${roundLabel}: fixing ${fixable.title}` });
      opts.events.push({ at: opts.now().toISOString(), msg: `${roundLabel}: fixing ${fixable.title} (severity: ${fixable.severity})` });

      const fixResult = await opts.fixerImpl(fixable, {
        cwd,
        dryRun: opts.dryRun
      });

      fixes.push(fixResult);
      opts.events.push({ at: opts.now().toISOString(), msg: `${roundLabel}: ${fixResult.status} - ${fixResult.title}` });
    } else {
      opts.events.push({ at: opts.now().toISOString(), msg: `${roundLabel}: no fixable findings, done` });
    }

    // Log event
    const logPath = `${outDir}/run-log.jsonl`;
    const logEntry = {
      at: opts.now().toISOString(),
      type: 'round',
      round,
      date: new Date().toISOString(),
      summary: { findings: findings.length, fixable }
    };
    
    await fs.appendFile(logPath, JSON.stringify(logEntry) + '\n', 'utf-8');

    // Write checkpoint
    checkpoint.completedRounds.push({ round, completedAt: opts.now().toISOString() });
    await fs.writeFile(checkpointPath, JSON.stringify(checkpoint, null, 2), 'utf-8');

    if (opts.intervalMs > 0 && round < opts.rounds - 1) {
      opts.events.push({ at: opts.now().toISOString(), msg: `${roundLabel}: sleeping ${opts.intervalMs}ms before next round` });
      await opts.sleepImpl(opts.intervalMs);
    }
  }

  // Generate summary using summarizeNight from reporter.js
  const summary = summarizeNight({ 
    startedAt, 
    finishedAt: opts.now().toISOString(), 
    repos: opts.repos, 
    findings: allFindings, 
    fixes, 
    events: opts.events 
  });

  // Generate output files
  const htmlPath = `${outDir}/morning-brief.html`;
  const txtPath = `${outDir}/morning-brief.txt`;
  const jsonPath = `${outDir}/summary.json`;
  
  await fs.writeFile(htmlPath, renderBriefHtml(summary), 'utf-8');
  await fs.writeFile(txtPath, renderBriefText(summary), 'utf-8');
  await fs.writeFile(jsonPath, JSON.stringify(summary, null, 2), 'utf-8');

  return summary;
}

export async function omegaHeadline(summary, env = process.env) {
  const provider = createGatewayModel(env);
  if (!provider) return summary.headline;
  try {
    const result = await runAgent(
      {
        name: "night-reporter",
        instructions:
          "Write ONE honest headline sentence for this overnight patrol summary. Mention failures if any. No markdown.",
        model: "gateway",
      },
      JSON.stringify({ counts: summary.counts, headline: summary.headline }),
      { providers: [provider], spendBudget: SPEND_BUDGET, maxTurns: 1 },
    );
    const raw = result?.content ?? result?.output;
    const text = typeof raw === "string" ? raw.trim() : "";
    return text || summary.headline;
  } catch {
    return summary.headline;
  }
}
