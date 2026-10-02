/**
 * Test setup: run BEFORE server.js is imported. The gateway reads
 * CHIA_MCP_TOKEN / CHIA_MCP_URL and DATA_DIR at module load, so all of
 * these must be set here (ES module imports are hoisted and evaluated
 * in import order — setup.js is imported first in server.test.js).
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Isolate the persisted DataStore file: without this, upsert/persist tests
// write straight into the real data/datastores.json (test pollution).
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'higgs-dstore-test-'));

process.env.CHIA_MCP_TOKEN = 'test-mcp-token';
process.env.CHIA_MCP_URL = 'http://chaimcp.test/mcp';
