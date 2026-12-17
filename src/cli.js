#!/usr/bin/env node
import { runNight, omegaHeadline } from "./night.js";

// Parse command line
const args = process.argv.slice(2);
const opts = {
  repos: [],
  rounds: 1,
  intervalMin: 0,
  out: undefined,
  dryRun: false,
  resume: false
};

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  switch (arg) {
    case '--repos':
      opts.repos = args[++i].split(',');
      break;
    case '--rounds':
      opts.rounds = Number.parseInt(args[++i], 10);
      break;
    case '--interval-min':
      opts.intervalMin = Number.parseInt(args[++i], 10);
      break;
    case '--out':
      opts.out = args[++i];
      break;
    case '--dry-run':
      opts.dryRun = true;
      break;
    case '--resume':
      opts.resume = true;
      break;
    default:
      if (arg.startsWith('--')) {
        console.error(`Unknown option: ${arg}`);
        process.exit(2);
      } else {
        console.error(`Unexpected argument: ${arg}`);
        process.exit(2);
      }
  }
}

// Apply defaults
if (opts.repos.length === 0) {
  opts.repos = [process.cwd()];
}

// Run night shift
void (async () => {
  try {
    const summary = await runNight({ repos: opts.repos, rounds: opts.rounds, intervalMs: opts.intervalMin * 60000, outDir: opts.out, dryRun: opts.dryRun, resume: opts.resume });

    // Print headline
    const headline = summary.headline;
    if (opts.dryRun) {
      console.log(`DRY RUN MODE\n\n${headline}\n\nBrief files:\n  ${opts.out}/morning-brief.html\n  ${opts.out}/morning-brief.txt`);
    } else {
      console.log(headline);
    }

    // Generate Omega headline if possible
    try {
      const omegaHeadlineText = await omegaHeadline(summary, opts.env);
      if (omegaHeadlineText && typeof omegaHeadlineText === 'string') {
        console.log(`\n[Omega headline] ${omegaHeadlineText}`);
      }
    } catch {
      // Ignore Omega headline errors
    }

    process.exit(0);
  } catch (error) {
    console.error(`Night shift failed: ${error.message}`);
    process.exit(1);
  }
})();
