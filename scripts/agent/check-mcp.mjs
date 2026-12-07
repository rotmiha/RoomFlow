// Reproducible stdio MCP smoke test. Run with the local frontend on port 5173.
// The browser uses explicitly mocked demo API responses, not a live database.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const config = readFileSync('.codex/config.toml', 'utf8');
const args = JSON.parse(config.match(/^args = (\[.*\])$/m)[1]);
const cli = process.env.PLAYWRIGHT_MCP_CLI;
const server = cli
  ? spawn(process.execPath, [cli, ...args.slice(2)], { windowsHide: true })
  : process.platform === 'win32'
    ? spawn('cmd.exe', ['/d', '/s', '/c', `npx ${args.map(arg => `"${arg}"`).join(' ')}`], { windowsHide: true })
    : spawn('npx', args);

let id = 0;
const pending = new Map();
const lines = createInterface({ input: server.stdout });
server.stderr.on('data', data => process.stderr.write(data));
server.on('error', error => {
  for (const { reject } of pending.values()) reject(error);
});
server.on('exit', code => {
  for (const { reject } of pending.values()) reject(new Error(`MCP se je ustavil: ${code}`));
});
lines.on('line', line => {
  let message;
  try { message = JSON.parse(line); } catch { return; }
  const task = pending.get(message.id);
  if (!task) return;
  pending.delete(message.id);
  if (message.error) task.reject(new Error(JSON.stringify(message.error)));
  else task.resolve(message.result);
});

function send(method, params = {}) {
  const requestId = ++id;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(requestId);
      reject(new Error(`MCP timeout: ${method}`));
    }, 60_000);
    pending.set(requestId, {
      resolve: result => { clearTimeout(timer); resolve(result); },
      reject: error => { clearTimeout(timer); reject(error); },
    });
    server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params })}\n`);
  });
}

async function call(name, arguments_) {
  const result = await send('tools/call', { name, arguments: arguments_ });
  const output = result.content?.filter(item => item.type === 'text').map(item => item.text).join('\n') ?? '';
  assert.ok(!result.isError && !output.includes('### Error'), output);
  console.log(`${name}: OK`);
  return output;
}

try {
  const initialized = await send('initialize', {
    protocolVersion: '2024-11-05', capabilities: {},
    clientInfo: { name: 'roomflow-agent-check', version: '1.0.0' },
  });
  assert.ok(initialized.serverInfo);
  console.log(`MCP initialize: ${initialized.serverInfo.name} ${initialized.serverInfo.version}`);
  server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  const catalog = await send('tools/list');
  console.log(`MCP tools: ${catalog.tools.map(tool => tool.name).join(', ')}`);
  assert.ok(catalog.tools.some(tool => tool.name === 'browser_run_code_unsafe'));
  console.log(`tools/list: ${catalog.tools.length} tools`);
  await call('browser_run_code_unsafe', { code: `async (page) => {
    const rooms = [
      { id: 'mcp-a', name: 'Atlas MCP', building: 'A', floor: 1, capacity: 6, equipment: 'Projektor' },
      { id: 'mcp-b', name: 'Borealis MCP', building: 'A', floor: 2, capacity: 10, equipment: 'Projektor' }
    ];
    let reservations = 0;
    await page.route('**/rooms**', async route => {
      const url = new URL(route.request().url());
      let data = rooms;
      if (url.pathname.includes('/alternatives')) data = [{ ...rooms[1], score: 3,
        matches: { building: true, capacity: true, equipment: true } }];
      else if (url.pathname.includes('/availability')) data = { available: url.pathname.includes('mcp-b') };
      await route.fulfill({ json: data });
    });
    await page.route('**/reservations', async route => {
      if (route.request().method() === 'POST') reservations++;
      await route.fulfill({ json: { id: 'mcp-booking' } });
    });
    await page.route('**/users/*/reservations', route => route.fulfill({ json: [] }));
    await page.goto('http://localhost:5173');
    await page.getByRole('heading', { name: 'Atlas MCP' }).waitFor();
    await page.getByRole('combobox', { name: 'Konferenčna soba', exact: true }).selectOption('mcp-a');
    await page.getByLabel('Začetek rezervacije').fill('2026-12-15T10:00');
    await page.getByLabel('Konec rezervacije').fill('2026-12-15T11:00');
    await page.getByLabel('Namen sestanka').fill('MCP preverjanje');
    await page.getByRole('button', { name: 'Rezerviraj sobo', exact: true }).click();
    await page.getByRole('button', { name: 'Poišči alternativne sobe' }).click();
    await page.getByRole('button', { name: 'Izberi alternativo Borealis MCP' }).click();
    if (await page.getByRole('combobox', { name: 'Konferenčna soba', exact: true }).inputValue() !== 'mcp-b') throw new Error('Napačna soba');
    if (await page.getByLabel('Začetek rezervacije').inputValue() !== '2026-12-15T10:00') throw new Error('Spremenjen termin');
    if (await page.getByLabel('Namen sestanka').inputValue() !== 'MCP preverjanje') throw new Error('Izgubljen namen');
    if (reservations !== 0) throw new Error('Samodejna rezervacija');
    await page.getByRole('button', { name: 'Rezerviraj sobo', exact: true }).click();
    await page.getByText('Rezervacija uspešna! ID: mcp-booking').waitFor();
    if (reservations !== 1) throw new Error('Rezervacija ni bila oddana enkrat');
    return { selectedRoom: 'mcp-b', preservedInterval: true, preservedPurpose: true, reservations, dataSource: 'mocked API' };
  }` });
  const snapshot = await call('browser_snapshot', {});
  assert.match(snapshot, /Rezervacija uspešna/);
  console.log('US-12 browser flow: PASS (mocked API, real React app and browser)');
  await call('browser_close', {});
} catch (error) {
  console.error(error);
  try { console.error(await call('browser_snapshot', {})); } catch { /* Original failure is reported above. */ }
  try { console.error(await call('browser_console_messages', { level: 'error' })); } catch { /* Keep original failure. */ }
  process.exitCode = 1;
} finally {
  server.stdin.end();
  server.kill();
  lines.close();
}
