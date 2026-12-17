// Fixer: calls Tirion (gamma) to fix a specific finding.
export function buildTirionArgs(finding, opts = {}) {
  const maxModelRequests = String(opts.maxModelRequests ?? 12);
  const timeoutSec = String(opts.timeoutSec ?? 600);
  const promptText = `Tirion, fix ONLY this finding in the current repo: ${finding.title}.\n\n${finding.detail}\n\nDo the minimal change necessary. Run npm test after the fix. Do not commit. Do not touch secrets.`;
  
  return [
    '--build-provider-profile', 'gateway',
    '--build-base-model', 'auto',
    '--prompt', promptText,
    '--format', 'jsonl',
    '--access', 'workspace',
    '--max-model-requests', maxModelRequests,
    '--timeout', timeoutSec
  ];
}

export async function runFixer(finding, { cwd, dryRun, execImpl }) {
  const startedAt = new Date().toISOString();
  
  // If not fixable, skip
  if (!finding.fixable) {
    return {
      status: 'skipped',
      finding,
      detail: 'not auto-fixable, needs human',
      startedAt,
      finishedAt: new Date().toISOString()
    };
  }

  const args = buildTirionArgs(finding);
  
  if (dryRun) {
    const detail = `Would run: tirion ${args.join(' ')}`;
    return {
      status: 'dry-run',
      finding,
      detail,
      startedAt,
      finishedAt: new Date().toISOString()
    };
  }

  // Use execImpl if provided for testing, otherwise use actual command
  let stdout = '';
  let stderr = '';
  let code = 1;
  
  if (execImpl) {
    const result = await execImpl('tirion', args, { cwd });
    code = result.code;
    stdout = result.stdout;
    stderr = result.stderr;
  } else {
    const { execFile } = await import('node:child_process');
    const result = await new Promise((resolve, reject) => {
      execFile('tirion', args, { 
        cwd, 
        env: process.env,
        timeout: 600 * 1000, // 10 minutes
        encoding: 'utf-8'
      }, (err, stdoutText, stderrText) => {
        resolve({ err, stdout: stdoutText || '', stderr: stderrText || '' });
      });
    });
    code = result.err?.code ?? 1;
    stdout = result.stdout;
    stderr = result.stderr;
  }

  const finishedAt = new Date().toISOString();
  const detail = stdout.slice(-2000); // Last 2000 chars of output
  
  if (code === 0) {
    return {
      status: 'fixed',
      finding,
      detail,
      startedAt,
      finishedAt
    };
  } else {
    return {
      status: 'failed',
      finding,
      detail: `${stdout}\n\nstderr: ${stderr}`,
      startedAt,
      finishedAt
    };
  }
}
