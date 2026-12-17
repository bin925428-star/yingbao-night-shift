// Scout: reads repo and emits findings (node ESM, no deps beyond omega).
import { createHash } from 'node:crypto';

export function checkReadmeDrift(readmeText, packageJson) {
  const findings = [];
  if (!readmeText || typeof readmeText !== 'string') {
    return findings;
  }

  const scripts = packageJson?.scripts || {};
  const scriptNames = Object.keys(scripts);

  const readmeScripts = readmeText.matchAll(/npm run\s+([a-zA-Z0-9_-]+)/g);
  for (const match of readmeScripts) {
    const scriptName = match[1];
    if (!scriptNames.includes(scriptName)) {
      findings.push({
        kind: 'readme-drift',
        severity: 'low',
        title: `README mentions missing script: npm run ${scriptName}`,
        detail: `README references "npm run ${scriptName}" but no corresponding script exists in package.json.`,
        fixable: true
      });
    }
  }

  return findings;
}

export function checkDependencies(packageJson, lockExists) {
  const findings = [];
  
  if (!lockExists) {
    findings.push({
      kind: 'deps',
      severity: 'medium',
      title: 'No package-lock.json',
      detail: 'No package-lock.json file found in this repository.',
      fixable: false
    });
  }

  const deps = { ...packageJson?.dependencies, ...packageJson?.devDependencies };
  for (const [name, version] of Object.entries(deps)) {
    if (version === '*' || version === 'latest' || typeof version !== 'string') {
      findings.push({
        kind: 'deps',
        severity: 'low',
        title: `Dependency ${name} uses wildcard or latest version`,
        detail: `Dependency "${name}" has version "${version}" which is not pinned.`,
        fixable: false
      });
    }
  }

  return findings;
}

export async function fingerprint(finding) {
  const data = `${finding.kind}:${finding.title}`;
  const crypto = createHash('sha256');
  const hash = crypto.update(data).digest('hex');
  return hash.substring(0, 12);
}

export async function scoutRepo(dir) {
  const startAt = new Date().toISOString();
  const repo = dir;
  const findings = [];
  
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const crypto = await import('node:crypto');
  const child_process = await import('node:child_process');
  
  let packageJson = null;
  let readmeText = null;
  let lockExists = false;

  // Check for README.md
  try {
    readmeText = await fs.readFile(path.join(dir, 'README.md'), 'utf-8');
  } catch (err) {
    findings.push({
      kind: 'repo-not-logged',
      severity: 'high',
      title: 'No README.md found in repository',
      detail: 'README.md is missing from this repository.',
      fixable: false,
      fingerprint: crypto.createHash('sha256').update('repo-not-logged:No README.md found in repository').digest('hex').substring(0, 12)
    });
  }

  // Check for package.json
  try {
    packageJson = JSON.parse(await fs.readFile(path.join(dir, 'package.json'), 'utf-8'));
  } catch (err) {
    findings.push({
      kind: 'missing-package-json',
      severity: 'high',
      title: 'No package.json found in repository',
      detail: 'package.json is required for dependency checking.',
      fixable: false,
      fingerprint: crypto.createHash('sha256').update('missing-package-json:No package.json found in repository').digest('hex').substring(0, 12)
    });
  }

  // Check for lock file
  try {
    await fs.access(path.join(dir, 'package-lock.json'));
    lockExists = true;
  } catch {
    lockExists = false;
  }

  // Run npm audit
  let vulnerabilitiesTotal = 0;
  let auditFailed = false;
  try {
    const result = await new Promise((resolve, reject) => {
      child_process.execFile('npm', ['audit', '--json'], { 
        cwd: dir, 
        timeout: 60000,
        encoding: 'utf-8' 
      }, (err, stdout, stderr) => {
        if (err) {
          resolve({ error: stderr || err.message, ok: false });
        } else {
          try {
            const data = JSON.parse(stdout);
            vulnerabilitiesTotal = data.metadata?.vulnerabilities?.total ?? 0;
            resolve({ ok: true, data });
          } catch {
            resolve({ ok: true, data: null });
          }
        }
      });
    });

    if (result.error) {
      auditFailed = true;
    }
  } catch {
    auditFailed = true;
  }

  if (vulnerabilitiesTotal > 0) {
    findings.push({
      kind: 'vuln',
      severity: vulnerabilitiesTotal > 10 ? 'high' : 'medium',
      title: `Found ${vulnerabilitiesTotal} dependency vulnerabilities`,
      detail: `npm audit reported ${vulnerabilitiesTotal} vulnerabilities in this repository.`,
      fixable: false,
      fingerprint: crypto.createHash('sha256').update(`vuln:${vulnerabilitiesTotal} vulnerabilities`).digest('hex').substring(0, 12)
    });
  }

  // Collect findings from helpers
  if (packageJson) {
    findings.push(...checkReadmeDrift(readmeText, packageJson));
    findings.push(...checkDependencies(packageJson, lockExists));
  }

  return {
    repo,
    findings,
    checkedAt: startAt
  };
}

export function triage(findings) {
  const sorted = [...findings];
  sorted.sort((a, b) => {
    // Severity: high > medium > low
    const severityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
    const severityDiff = severityOrder[b.severity] - severityOrder[a.severity];
    if (severityDiff !== 0) return severityDiff;
    // Within same severity, fixable first
    return b.fixable - a.fixable;
  });
  return sorted;
}
