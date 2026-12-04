#!/usr/bin/env node
/**
 * Local stdio MCP transport (zero external dependencies).
 * Usage: node src/stdio.js  (or npx gta6-wikia-mcp)
 */
import readline from 'node:readline';
import { handleJsonRpc } from './mcp.js';

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let message;
  try {
    message = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      `${JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error: invalid JSON' },
      })}\n`
    );
    return;
  }

  const response = handleJsonRpc(message);
  if (response !== null) {
    process.stdout.write(`${JSON.stringify(response)}\n`);
  }
});
