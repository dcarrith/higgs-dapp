import { describe, it, expect } from 'vitest';
import {
  parseSemver,
  bumpSemver,
  readCanonicalVersion,
  checkAll
} from '../../scripts/version.mjs';
import { handleRequest } from '../../server/server.js';

function invokeGateway(method, url, headers = {}) {
  return new Promise((resolve) => {
    let statusCode = 200;
    const resHeaders = {};
    let body = '';
    const req = {
      method,
      url,
      headers: { host: 'localhost:3001', ...headers },
      on: () => {}
    };
    const res = {
      setHeader: (k, v) => {
        resHeaders[k.toLowerCase()] = v;
      },
      writeHead: (code, hdrs = {}) => {
        statusCode = code;
        for (const [k, v] of Object.entries(hdrs)) {
          resHeaders[k.toLowerCase()] = v;
        }
      },
      write: (chunk) => {
        body += chunk;
      },
      end: (chunk = '') => {
        body += chunk;
        resolve({ statusCode, headers: resHeaders, body });
      }
    };
    handleRequest(req, res);
  });
}

describe('HIGGS dApp SemVer 2.0.0 Governance & DevSecOps Telemetry', () => {
  it('parses and bumps SemVer 2.0.0 versions accurately', () => {
    expect(parseSemver('2.0.0')).toMatchObject({ major: 2, minor: 0, patch: 0 });
    expect(parseSemver('v2.1.3-rc.1')).toMatchObject({
      major: 2,
      minor: 1,
      patch: 3,
      prerelease: 'rc.1'
    });
    expect(parseSemver('latest')).toBeNull();
    expect(bumpSemver('2.0.0', 'patch')).toBe('2.0.1');
    expect(bumpSemver('2.0.0', 'minor')).toBe('2.1.0');
    expect(bumpSemver('2.0.0', 'major')).toBe('3.0.0');
    expect(bumpSemver('2.0.0', '2.5.0')).toBe('2.5.0');
  });

  it('enforces zero SemVer drift across VERSION, package.json, Dockerfile, and k8s/deployment.yaml', () => {
    const canonical = readCanonicalVersion();
    expect(parseSemver(canonical)).not.toBeNull();
    const drift = checkAll(canonical);
    expect(drift).toEqual([]);
  });

  it('exposes canonical SemVer version on /api/health', async () => {
    const res = await invokeGateway('GET', '/api/health');
    expect(res.statusCode).toBe(200);
    const json = JSON.parse(res.body);
    expect(json.status).toBe('ok');
    expect(json.service).toBe('higgs-dig-relay-gateway');
    expect(json.version).toBeTruthy();
  });

  it('blocks unauthenticated public access to /api/admin/reports with HTTP 403', async () => {
    const unauth = await invokeGateway('GET', '/api/admin/reports');
    expect(unauth.statusCode).toBe(403);

    const validDid = await invokeGateway('GET', '/api/admin/reports', {
      'x-higgs-admin-did': 'did:chia:1founderhiggsglobal000000000000'
    });
    expect(validDid.statusCode).toBe(200);
    const parsed = JSON.parse(validDid.body);
    expect(Array.isArray(parsed.reports)).toBe(true);
  });
});
