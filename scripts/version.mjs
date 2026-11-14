#!/usr/bin/env node
/**
 * HIGGS Sovereign Web3 Social Network dApp — Canonical SemVer 2.0.0 Manager
 *
 * Single source of truth: /VERSION
 * Synchronizes and verifies lockstep versions across:
 *   - VERSION
 *   - package.json
 *   - Dockerfile (ARG HIGGS_VERSION)
 *   - k8s/deployment.yaml (app.kubernetes.io/version, HIGGS_APP_VERSION, image: higgs-dapp:v<SEMVER>)
 *
 * Usage:
 *   node scripts/version.mjs --current
 *   node scripts/version.mjs --check
 *   node scripts/version.mjs --bump <patch|minor|major|X.Y.Z>
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SEMVER_RE =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export function parseSemver(raw) {
  const v = String(raw ?? '').trim().replace(/^v/, '');
  const m = SEMVER_RE.exec(v);
  if (!m) return null;
  return {
    raw: v,
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ?? null,
    build: m[5] ?? null
  };
}

export function bumpSemver(current, kind) {
  const p = parseSemver(current);
  if (!p) throw new Error(`Invalid current SemVer: "${current}"`);
  switch (kind) {
    case 'major':
      return `${p.major + 1}.0.0`;
    case 'minor':
      return `${p.major}.${p.minor + 1}.0`;
    case 'patch':
      return `${p.major}.${p.minor}.${p.patch + 1}`;
    default: {
      const explicit = parseSemver(kind);
      if (!explicit) {
        throw new Error(`Invalid bump target "${kind}". Expected patch | minor | major | <X.Y.Z>`);
      }
      return explicit.raw;
    }
  }
}

export function readCanonicalVersion(rootDir = ROOT) {
  const versionPath = path.join(rootDir, 'VERSION');
  if (!fs.existsSync(versionPath)) {
    throw new Error(`Missing canonical VERSION file at ${versionPath}`);
  }
  const raw = fs.readFileSync(versionPath, 'utf8').trim();
  const parsed = parseSemver(raw);
  if (!parsed) {
    throw new Error(`VERSION file contains invalid SemVer 2.0.0 string: "${raw}"`);
  }
  return parsed.raw;
}

function getTargets(rootDir = ROOT) {
  return [
    {
      rel: 'package.json',
      extract: (txt) => JSON.parse(txt).version,
      apply: (txt, v) => txt.replace(/^(\s*"version"\s*:\s*")[^"]+(")/m, `$1${v}$2`)
    },
    {
      rel: 'Dockerfile',
      extract: (txt) => {
        const matches = [...txt.matchAll(/^ARG HIGGS_VERSION="([^"]+)"/gm)].map((m) => m[1]);
        if (matches.length === 0) return null;
        return matches.every((m) => m === matches[0]) ? matches[0] : `MISMATCH(${matches.join(',')})`;
      },
      apply: (txt, v) => txt.replace(/^(ARG HIGGS_VERSION=")[^"]+(")/gm, `$1${v}$2`)
    },
    {
      rel: 'k8s/deployment.yaml',
      extract: (txt) => {
        const img = /^\s*image:\s*higgs-dapp:v([^\s#]+)/m.exec(txt)?.[1] ?? null;
        const lbl = /^\s*app\.kubernetes\.io\/version:\s*"([^"]+)"/m.exec(txt)?.[1] ?? null;
        const envVal = /- name:\s*HIGGS_APP_VERSION\s*\n\s*value:\s*"([^"]+)"/m.exec(txt)?.[1] ?? null;
        if (/^\s*image:\s*higgs-dapp:latest\b/m.test(txt)) {
          return 'DRIFT(:latest)';
        }
        if (img && lbl && envVal && img === lbl && lbl === envVal) {
          return img;
        }
        return `MISMATCH(image=${img},label=${lbl},env=${envVal})`;
      },
      apply: (txt, v) =>
        txt
          .replace(/^(\s*app\.kubernetes\.io\/version:\s*")[^"]+(")/gm, `$1${v}$2`)
          .replace(/^(\s*image:\s*higgs-dapp:)(?:v[^\s#]+|latest)/gm, `$1v${v}`)
          .replace(/(- name:\s*HIGGS_APP_VERSION\s*\n\s*value:\s*")[^"]+(")/gm, `$1${v}$2`)
    }
  ].map((t) => ({ ...t, abs: path.join(rootDir, t.rel) }));
}

export function checkAll(expected, rootDir = ROOT) {
  const drift = [];
  for (const t of getTargets(rootDir)) {
    if (!fs.existsSync(t.abs)) {
      drift.push({ file: t.rel, found: '<missing>', expected });
      continue;
    }
    const txt = fs.readFileSync(t.abs, 'utf8');
    const found = t.extract(txt);
    if (found !== expected) {
      drift.push({ file: t.rel, found: found ?? '<unparsed>', expected });
    }
  }
  return drift;
}

export function applyAll(nextVersion, rootDir = ROOT) {
  fs.writeFileSync(path.join(rootDir, 'VERSION'), `${nextVersion}\n`, 'utf8');
  for (const t of getTargets(rootDir)) {
    if (!fs.existsSync(t.abs)) continue;
    const before = fs.readFileSync(t.abs, 'utf8');
    const after = t.apply(before, nextVersion);
    fs.writeFileSync(t.abs, after, 'utf8');
  }
}

const isCliEntry =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCliEntry) {
  const args = process.argv.slice(2);
  const mode = args[0] ?? '--current';

  try {
    if (mode === '--current') {
      process.stdout.write(`${readCanonicalVersion()}\n`);
      process.exit(0);
    }

    if (mode === '--check') {
      const canonical = readCanonicalVersion();
      const drift = checkAll(canonical);
      if (drift.length > 0) {
        console.error(`SemVer drift detected (canonical VERSION = ${canonical}):`);
        for (const d of drift) {
          console.error(`  - ${d.file}: found "${d.found}", expected "${d.expected}"`);
        }
        process.exit(1);
      }
      console.log(`All HIGGS dApp manifests synchronized at SemVer v${canonical}`);
      process.exit(0);
    }

    if (mode === '--bump') {
      const target = args[1];
      if (!target) {
        console.error('Usage: node scripts/version.mjs --bump <patch|minor|major|X.Y.Z>');
        process.exit(2);
      }
      const prev = readCanonicalVersion();
      const next = bumpSemver(prev, target);
      applyAll(next);
      const drift = checkAll(next);
      if (drift.length > 0) {
        console.error('Post-bump verification failed:', drift);
        process.exit(1);
      }
      console.log(`Bumped HIGGS dApp SemVer: v${prev} -> v${next}`);
      process.exit(0);
    }

    console.error(`Unknown flag "${mode}". Expected --current | --check | --bump <kind>`);
    process.exit(2);
  } catch (err) {
    console.error(`version.mjs error: ${err.message}`);
    process.exit(1);
  }
}
