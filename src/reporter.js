// Reporter: creates HTML/text brief from run data.
const crypto = await import('node:crypto');

export function escapeHtml(text) {
  if (text == null) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function summarizeNight({ startedAt, finishedAt, repos, findings, fixes, events }) {
  const fixedFindings = fixes.filter(f => f.status === 'fixed');
  const failedFindings = fixes.filter(f => f.status === 'failed');
  const skippedFindings = fixes.filter(f => f.status === 'skipped');
  const needsHuman = findings.filter(f => !f.fixable);

  let headline = `Night shift: patrolled ${repos.length} repo(s), ${findings.length} finding(s), fixed ${fixedFindings.length}, ${failedFindings.length} failed/blocked, ${skippedFindings.length} skipped, ${needsHuman.length} need a human decision.`;
  if (failedFindings.length > 0) {
    headline += ` (with ${failedFindings.length} failures)`;
  }

  return {
    headline,
    startedAt,
    finishedAt,
    repos,
    commits: [],
    findings,
    fixed: fixedFindings,
    failed: failedFindings,
    needsHuman,
    fixes,
    events
  };
}

export function renderBriefHtml(summary) {
  let header = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Night Brief</title>
  <style>
    body {
      background-color: #241423;
      color: #e8e8e8;
      font-family: system-ui, sans-serif;
      line-height: 1.6;
      margin: 0;
      padding: 2rem;
    }
    .header { border-bottom: 2px solid #ffb7d5; padding-bottom: 1rem; margin-bottom: 2rem; }
    h1 { color: #ffb7d5; margin: 0 0 0.5rem 0; }
    .subtitle { color: #a89db8; font-style: italic; }
    section { margin-bottom: 2.5rem; }
    h2 { color: #e8b4d6; border-bottom: 1px solid #ffb7d5; padding-bottom: 0.25rem; }
    .repo-card {
      background-color: #3d2844;
      border: 1px solid #5a3a5c;
      border-radius: 8px;
      padding: 1rem;
      margin-bottom: 1rem;
    }
    .finding {
      background-color: #3d2844;
      border-left: 3px solid #ffb7d5;
      padding: 0.75rem;
      margin: 0.5rem 0;
      border-radius: 0 8px 8px 0;
    }
    .finding.high { border-left-color: #ff6b6b; }
    .finding.medium { border-left-color: #ffd93d; }
    .finding.low { border-left-color: #6bcb77; }
    .finding.detail {
      font-size: 0.9em;
      color: #c4b5d0;
      margin-top: 0.25rem;
    }
    .finding.needs-human {
      border-left-color: #ff9f1c;
    }
    .finding.needs-human::before {
      content: '⚠️ ';
      color: #ff9f1c;
    }
    .finding.kind {
      font-weight: 600;
      color: #ffb7d5;
      margin-bottom: 0.25rem;
    }
    .finding.severity {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 0.75em;
      font-weight: bold;
      margin-left: 0.5rem;
    }
    .finding.high .severity { background-color: #ff6b6b; color: #241423; }
    .finding.medium .severity { background-color: #ffd93d; color: #241423; }
    .finding.low .severity { background-color: #6bcb77; color: #241423; }
    .finding.needs-human .severity { background-color: #ff9f1c; color: #241423; }
    table {
      width: 100%;
      border-collapse: collapse;
      background-color: #3d2844;
      border-radius: 8px;
      overflow: hidden;
    }
    th, td {
      padding: 0.75rem;
      text-align: left;
      border-bottom: 1px solid #5a3a5c;
    }
    th { background-color: #4d3854; color: #ffb7d5; }
    .status-fixed { color: #6bcb77; }
    .status-failed { color: #ff6b6b; }
    .status-skipped { color: #ffd93d; }
    .status-dry-run { color: #4d4db2; }
    .timestamp { color: #a89db8; font-size: 0.9em; }
    .list-item {
      background-color: #3d2844;
      padding: 0.5rem;
      margin: 0.5rem 0;
      border-radius: 4px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(summary.headline)}</h1>
    <div class="subtitle">Patrol completed at ${summary.finishedAt}</div>
  </div>
`;

  // Repos section
  if (summary.repos && summary.repos.length > 0) {
    let reposHtml = '<section><h2>Patrol Data</h2>';
    summary.repos.forEach(repo => {
      const count = summary.findings.filter(f => f.repo === repo).length;
      reposHtml += `<div class="repo-card">
        <strong>Repository:</strong> ${escapeHtml(repo)}<br>
        <strong>Findings:</strong> ${count}
      </div>`;
    });
    reposHtml += '</section>';
    header += reposHtml;
  }

  // Findings section
  if (summary.findings && summary.findings.length > 0) {
    let findingsHtml = '<section><h2>Night Shift Findings</h2>';
    summary.findings.forEach(finding => {
      const severityClass = finding.severity.toLowerCase().replace('high', 'high').replace('medium', 'medium').replace('low', 'low');
      const needsHumanClass = finding.fixable === false ? 'needs-human' : '';
      findingsHtml += `
        <div class="finding ${severityClass} ${needsHumanClass}">
          <div class="finding kind">
            ${escapeHtml(finding.kind)} 
            <span class="severity">${escapeHtml(finding.severity)}</span>
            ${finding.fixable === false ? '❌' : ''}
          </div>
          <div class="finding detail">${escapeHtml(finding.detail)}</div>
        </div>`;
    });
    findingsHtml += '</section>';
    header += findingsHtml;
  }

  // Fixed section
  if (summary.fixed && summary.fixed.length > 0) {
    let fixedHtml = '<section><h2>Fixed</h2>';
    summary.fixed.forEach(fix => {
      fixedHtml += `
        <div class="list-item">
          <div><strong>${escapeHtml(fix.finding.title)}</strong></div>
          <div class="status-fixed">✓ Fixed (${fix.finding.severity})</div>
          <div class="timestamp">${fix.startedAt} - ${fix.finishedAt}</div>
        </div>`;
    });
    fixedHtml += '</section>';
    header += fixedHtml;
  }

  // Failed/Blocked section
  if (summary.failed && summary.failed.length > 0) {
    let failedHtml = '<section><h2>Failed / Blocked</h2>';
    summary.failed.forEach(fix => {
      failedHtml += `
        <div class="list-item">
          <div><strong>${escapeHtml(fix.finding.title)}</strong></div>
          <div class="status-failed">✗ Failed (${fix.finding.severity})</div>
          <div class="timestamp">${fix.startedAt} - ${fix.finishedAt}</div>
        </div>`;
    });
    failedHtml += '</section>';
    header += failedHtml;
  }

  // Needs Human Decision section
  if (summary.needsHuman && summary.needsHuman.length > 0) {
    let needsHumanHtml = '<section><h2>Needs Human Decision</h2>';
    summary.needsHuman.forEach(finding => {
      const severityClass = finding.severity.toLowerCase();
      needsHumanHtml += `
        <div class="finding ${severityClass} needs-human">
          <div class="finding kind">
            ${escapeHtml(finding.kind)} 
            <span class="severity"${!finding.fixable ? '' : ` style="background-color: #ff9f1c; color: #241423;"`}>${escapeHtml(finding.severity)}</span>
          </div>
          <div class="finding detail">${escapeHtml(finding.detail)}</div>
        </div>`;
    });
    needsHumanHtml += '</section>';
    header += needsHumanHtml;
  }

  // Events section
  if (summary.events && summary.events.length > 0) {
    let eventsHtml = '<section><h2>Duty Log</h2>';
    summary.events.forEach(event => {
      eventsHtml += `
        <div class="list-item">
          <span class="timestamp">${escapeHtml(event.at)}:</span> ${escapeHtml(event.msg)}
        </div>`;
    });
    eventsHtml += '</section>';
    header += eventsHtml;
  }

  header += '</body></html>';
  return header;
}

export function renderBriefText(summary) {
  let text = `${summary.headline}\n\n`;
  text += `Patrol completed at ${summary.finishedAt}\n\n`;

  // Repos
  if (summary.repos && summary.repos.length > 0) {
    text += `=== REPOSITORIES ===\n`;
    summary.repos.forEach(repo => {
      const count = summary.findings.filter(f => f.repo === repo).length;
      text += `${repo} (${count} finding(s))\n`;
    });
    text += '\n';
  }

  // Findings
  if (summary.findings && summary.findings.length > 0) {
    text += `=== NIGHT SHIFT FINDINGS ===\n`;
    summary.findings.forEach(finding => {
      const severityIcon = finding.severity === 'high' ? '🔴' : finding.severity === 'medium' ? '🟡' : '🟢';
      text += `[${severityIcon}] ${finding.kind} (${finding.severity}${finding.fixable ? '' : ' - Needs human'})\n`;
      text += `  ${finding.detail}\n\n`;
    });
  }

  // Fixed
  if (summary.fixed && summary.fixed.length > 0) {
    text += `=== FIXED ===\n`;
    summary.fixed.forEach(fix => {
      const severityIcon = fix.finding.severity === 'high' ? '🔴' : fix.finding.severity === 'medium' ? '🟡' : '🟢';
      text += `${severityIcon} ${escapeHtml(fix.finding.title)}\n`;
      text += `  ${fix.startedAt} - ${fix.finishedAt}\n`;
      if (fix.detail) {
        text += `  └ ${escapeHtml(fix.detail)}\n`;
      }
      text += '\n';
    });
  }

  // Failed
  if (summary.failed && summary.failed.length > 0) {
    text += `=== FAILED / BLOCKED ===\n`;
    summary.failed.forEach(fix => {
      const severityIcon = fix.finding.severity === 'high' ? '🔴' : fix.finding.severity === 'medium' ? '🟡' : '🟢';
      text += `${severityIcon} ${escapeHtml(fix.finding.title)}\n`;
      text += `  ${fix.startedAt} - ${fix.finishedAt}\n`;
      if (fix.detail) {
        text += `  └ ${escapeHtml(fix.detail)}\n`;
      }
      text += '\n';
    });
  }

  // Needs Human
  if (summary.needsHuman && summary.needsHuman.length > 0) {
    text += `=== NEEDS HUMAN DECISION ===\n`;
    summary.needsHuman.forEach(finding => {
      text += `[⚠️] ${escapeHtml(finding.title)}\n`;
      text += `  ${escapeHtml(finding.detail)}\n\n`;
    });
  }

  // Events
  if (summary.events && summary.events.length > 0) {
    text += `=== DUTY LOG ===\n`;
    summary.events.forEach(event => {
      text += `[${event.at}] ${escapeHtml(event.msg)}\n`;
    });
  }

  return text;
}
