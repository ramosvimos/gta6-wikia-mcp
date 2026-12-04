import assert from 'node:assert/strict';
import test from 'node:test';
import { handleJsonRpc } from '../src/mcp.js';
import worker from '../src/worker.js';

function callTool(name, args = {}) {
  const res = handleJsonRpc({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name, arguments: args },
  });
  assert.equal(res.error, undefined);
  assert.equal(res.result.isError, false);
  return JSON.parse(res.result.content[0].text);
}

test('MCP initialize & tools/list', () => {
  const init = handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(init.result.serverInfo.name, 'gta6-wikia-mcp');
  assert.ok(init.result.capabilities.tools);

  const list = handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal(list.result.tools.length, 6);
});

test('get_safe_code returns verified code and deep link', () => {
  const out = callTool('get_safe_code', { query: 'Kingpin Bowling' });
  assert.ok(out.codes.length >= 1);
  assert.equal(out.codes[0].code, '0300');
  assert.match(out.codes[0].url, /^https:\/\/gta6wikia\.app\/gta-6\/safe-codes#/);
});

test('get_cheat_code returns D-pad sequence and PS5 instructions', () => {
  const out = callTool('get_cheat_code', { query: '250000', platform: 'ps5' });
  assert.equal(out.cheats.length, 1);
  assert.match(out.cheats[0].dpad, /Up, Right, Down, Left/);
  assert.match(out.activation, /L1 \+ press R1/);
});

test('get_mission_guide enforces spoiler-free max_chapter guard', () => {
  const ch1Only = callTool('get_mission_guide', { max_chapter: 1, limit: 30 });
  assert.ok(ch1Only.missions.length > 0);
  assert.ok(ch1Only.hiddenBySpoilerGuard > 0);
  for (const m of ch1Only.missions) {
    assert.ok(m.chapter <= 1);
  }
});

test('find_map_location returns interactive map pin URL', () => {
  const out = callTool('find_map_location', { query: 'Ajax Gym' });
  assert.ok(out.locations.length >= 1);
  assert.equal(out.locations[0].name, 'Ajax Gym');
  assert.match(out.locations[0].url, /^https:\/\/gta6wikia\.app\/gta-6\/map\?place=/);
});

test('get_trophy_guide supports include_hidden=false and missable_only', () => {
  const visibleOnly = callTool('get_trophy_guide', { include_hidden: false, limit: 55 });
  assert.equal(visibleOnly.trophies.length, 27);
  assert.ok(visibleOnly.trophies.every((t) => !t.hidden));

  const missables = callTool('get_trophy_guide', { missable_only: true });
  assert.ok(missables.trophies.length >= 1);
  assert.ok(missables.trophies.every((t) => t.missable));
});

test('search_gta6_wiki searches across categories and hides endings when max_chapter < 5', () => {
  const res = callTool('search_gta6_wiki', { query: 'ending', max_chapter: 2 });
  assert.ok(res.results.every((r) => r.type !== 'endings'));

  const resAll = callTool('search_gta6_wiki', { query: 'emerus' });
  assert.ok(resAll.results.length >= 1);
});

test('Cloudflare Worker HTTP endpoints (/health, /, POST /mcp)', async () => {
  const health = await worker.fetch(new Request('https://mcp.gta6wikia.app/health'));
  assert.equal(health.status, 200);
  const hJson = await health.json();
  assert.equal(hJson.ok, true);
  assert.equal(hJson.data.counts.mapLocations, 978);

  const home = await worker.fetch(new Request('https://mcp.gta6wikia.app/'));
  assert.equal(home.status, 200);
  assert.match(await home.text(), /GTA 6 Wikia MCP Server/);

  const mcpRes = await worker.fetch(
    new Request('https://mcp.gta6wikia.app/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'ping' }),
    })
  );
  assert.equal(mcpRes.status, 200);
  const mcpJson = await mcpRes.json();
  assert.deepEqual(mcpJson, { jsonrpc: '2.0', id: 9, result: {} });
});
