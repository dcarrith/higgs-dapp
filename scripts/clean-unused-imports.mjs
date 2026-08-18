/**
 * One-shot maintenance script: removes unused import specifiers flagged by ESLint.
 * Driven entirely by `eslint -f json` output so it only touches what the linter proves unused.
 */
import { execSync } from 'child_process';
import fs from 'fs';

let raw;
try {
  raw = execSync('npx eslint . -f json', { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
} catch (err) {
  raw = err.stdout || ''; // eslint exits 1 when it reports errors; JSON is still on stdout
}
const out = JSON.parse(raw);
let totalRemoved = 0;

for (const file of out) {
  const msgs = file.messages.filter(m => m.ruleId === 'no-unused-vars');
  if (!msgs.length) continue;
  let lines = fs.readFileSync(file.filePath, 'utf8').split('\n');
  let changed = false;
  let blankedFirstLine = false;

  for (const m of msgs) {
    const lineIdx = m.line - 1;
    if (lineIdx < 0 || lineIdx >= lines.length) continue;
    const line = lines[lineIdx];
    if (!/^\s*import /.test(line)) continue;

    const match = m.message.match(/^'([^']+)' is defined but never used/);
    if (!match) continue;
    const name = match[1];
    let newLine = line;

    if (name === 'React') {
      if (/^import React, /.test(newLine)) {
        // import React, { a } from -> import { a } from
        newLine = newLine.replace(/^(\s*import) React, /, '$1 ');
      } else if (/^import React from /.test(newLine)) {
        // whole line unused
        lines[lineIdx] = '';
        if (lineIdx === 0) blankedFirstLine = true;
        changed = true;
        continue;
      } else {
        continue; // unexpected shape; leave for manual review
      }
    } else {
      const braceMatch = newLine.match(/\{([^}]*)\}/);
      if (!braceMatch) continue;
      const specs = braceMatch[1].split(',').map(s => s.trim()).filter(Boolean);
      const kept = specs.filter(spec => {
        const local = spec.includes(' as ') ? spec.split(' as ')[1].trim() : spec;
        return local !== name;
      });
      if (kept.length === specs.length) continue; // not found in braces
      newLine = newLine.replace(braceMatch[0], `{ ${kept.join(', ')} }`);
    }

    lines[lineIdx] = newLine;
    changed = true;
    totalRemoved += 1;
  }

  if (changed) {
    // Drop a leading blank line created by removing the whole first-line import
    if (blankedFirstLine && lines[0].trim() === '') {
      lines = lines.slice(1);
    }
    fs.writeFileSync(file.filePath, lines.join('\n'));
  }
}

console.log(`Removed ${totalRemoved} unused import specifier(s).`);
