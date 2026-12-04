import { getStats, handleJsonRpc, SERVER_INFO, TOOLS } from './mcp.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id',
};

function renderLandingPage(origin) {
  const stats = getStats();
  const mcpUrl = `${origin}/mcp`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>GTA 6 Wikia MCP Server — Unofficial Companion API</title>
  <style>
    :root { color-scheme: light dark; }
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 20px; line-height: 1.6; }
    code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    pre { padding: 14px; border-radius: 8px; background: rgba(127,127,127,0.12); overflow-x: auto; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; background: rgba(127,127,127,0.18); font-size: 13px; margin-right: 6px; }
    a { color: #d6336c; }
  </style>
</head>
<body>
  <h1>GTA 6 Wikia MCP Server</h1>
  <p>Unofficial read-only <strong>Model Context Protocol (MCP)</strong> server for <em>Grand Theft Auto VI</em>, powered by <a href="https://gta6wikia.app">gta6wikia.app</a>.</p>
  <p>
    <span class="badge">${stats.counts.mapLocations} Map Locations</span>
    <span class="badge">${stats.counts.missions} Story Missions</span>
    <span class="badge">${stats.counts.safeCodes} Safe Codes</span>
    <span class="badge">${stats.counts.cheats} Console Cheats</span>
    <span class="badge">${stats.counts.trophies} Trophies</span>
  </p>
  <h2>Endpoint</h2>
  <pre>POST ${mcpUrl}</pre>
  <h2>Available Tools (${TOOLS.length})</h2>
  <ul>
    ${TOOLS.map((t) => `<li><code>${t.name}</code> — ${t.description}</li>`).join('\n    ')}
  </ul>
  <h2>Quick Client Config (Claude / Cursor / Windsurf)</h2>
  <pre>{
  "mcpServers": {
    "gta6-wikia": {
      "url": "${mcpUrl}"
    }
  }
}</pre>
  <p><small>Independent fan project unaffiliated with Rockstar Games or Take-Two Interactive. Full interactive Leonida map &amp; screenshot guides at <a href="https://gta6wikia.app">gta6wikia.app</a>.</small></p>
</body>
</html>`;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/health') {
      return new Response(
        JSON.stringify({ ok: true, server: SERVER_INFO, data: getStats() }),
        {
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
        }
      );
    }

    if (url.pathname === '/' && request.method === 'GET') {
      return new Response(renderLandingPage(url.origin), {
        headers: { ...CORS_HEADERS, 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    if (url.pathname === '/mcp' && request.method === 'POST') {
      let body;
      try {
        body = await request.json();
      } catch {
        return new Response(
          JSON.stringify({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: 'Parse error: invalid JSON' },
          }),
          {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
          }
        );
      }

      if (Array.isArray(body)) {
        const responses = body.map(handleJsonRpc).filter((r) => r !== null);
        if (responses.length === 0) {
          return new Response(null, { status: 202, headers: CORS_HEADERS });
        }
        return new Response(JSON.stringify(responses), {
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
        });
      }

      const response = handleJsonRpc(body);
      if (response === null) {
        return new Response(null, { status: 202, headers: CORS_HEADERS });
      }
      return new Response(JSON.stringify(response), {
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
    });
  },
};
