// Run the real published MCP executable, with no editor connected and no map writes.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';

const file = process.argv[2];
if (!file) throw new Error('Pass the unpacked petitmaker-mcp.mjs path');
const child = spawn(process.execPath, [file], { stdio: ['pipe', 'pipe', 'pipe'] });
const pending = new Map();
const lines = createInterface({ input: child.stdout });
let seq = 0;
lines.on('line', line => {
  const result = JSON.parse(line);
  pending.get(result.id)?.(result);
});
function send(method, params) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(method + ' timeout')); }, 10000);
    pending.set(id, result => { clearTimeout(timer); pending.delete(id); resolve(result); });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
try {
  const init = await send('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'petit-planner-probe', version: '0.1.0' } });
  assert.ok(init.result?.serverInfo);
  child.stdin.write(JSON.stringify({jsonrpc: '2.0', method: 'notifications/initialized'}) + '\n');
  const catalog = await send('tools/list', {});
  const names = catalog.result.tools.map(t => t.name);
  for (const name of ['live_connect', 'get_selection', 'inspect_region', 'get_objects', 'get_catalog_item', 'view_map', 'evaluate_map', 'check_build', 'place_object', 'undo']) assert.ok(names.includes(name), name);
  const resources = await send('resources/list', {});
  for (const uri of ['petitmaker://map', 'petitmaker://guide/rules', 'petitmaker://guide/catalog']) assert.ok(resources.result.resources.some(r => r.uri === uri), uri);
  const read = await send('tools/call', {name: 'get_selection', arguments: {}});
  assert.equal(read.result?.isError, true, 'unpaired read should fail closed');
  const connect = await send('tools/call', {name: 'live_connect', arguments: {}});
  assert.equal(connect.result?.isError ?? false, false);
  assert.match(JSON.stringify(connect.result), /#pair=/);
  console.log('PASS: actual MCP initialize, tool discovery, unpaired read rejection, pairing link generation (secret omitted)');
} finally {
  lines.close();
  child.stdin.end();
  child.kill();
}
