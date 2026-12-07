import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { readConfig } from './config.js';

// This command intentionally creates and then cancels one agent-owned test booking.
const config = readConfig();
const client = new Client({ name: 'roomflow-agent-demo', version: '1.0.0' });
const transport = new StdioClientTransport({
  command: process.execPath, args: [fileURLToPath(new URL('./index.js', import.meta.url))],
  env: { ROOMFLOW_API_URL: config.apiUrl, ROOMFLOW_API_KEY: config.apiKey, ROOMFLOW_AGENT_USER_ID: config.userId },
});
async function call<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const result = await client.callTool({ name, arguments: args });
  assert.ok(!result.isError, JSON.stringify(result.content));
  const text = result.content.find(block => block.type === 'text');
  if (!text || text.type !== 'text') throw new Error('MCP odgovor nima besedila.');
  console.log(`tools/call ${name}: OK`);
  return JSON.parse(text.text) as T;
}
let created: { id: string; status: string } | undefined;
let cancelled = false;
try {
  await client.connect(transport);
  console.log(`tools/list: ${(await client.listTools()).tools.length} orodij`);
  await client.readResource({ uri: 'roomflow://model' });
  console.log('resources/read roomflow://model: OK');
  const rooms = await call<{ id: string; name: string }[]>('list_rooms');
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + 1);
  while ([0, 6].includes(start.getUTCDay())) start.setUTCDate(start.getUTCDate() + 1);
  start.setUTCHours(9, 0, 0, 0);
  const end = new Date(start.getTime() + 30 * 60_000);
  let room: { id: string; name: string } | undefined;
  for (const candidate of rooms) {
    const availability = await call<{ available: boolean }>('check_availability', {
      roomId: candidate.id, start: start.toISOString(), end: end.toISOString(),
    });
    if (availability.available) { room = candidate; break; }
  }
  if (!room) throw new Error('Za demonstracijski termin ni proste sobe. Nobena rezervacija ni ustvarjena.');
  created = await call('create_reservation', { roomId: room.id, start: start.toISOString(), end: end.toISOString(), purpose: 'MCP demonstracija' });
  assert.ok(created?.id);
  console.log(JSON.stringify({ reservationId: created.id, status: created.status, start: start.toISOString(), end: end.toISOString() }));
  const mine = await call<{ id: string }[]>('list_my_reservations');
  assert.ok(mine.some(item => item.id === created!.id));
  if (created.status === 'CONFIRMED') {
    await call('cancel_reservation', { reservationId: created.id });
    cancelled = true;
    const after = await call<{ id: string; status: string }[]>('list_my_reservations');
    assert.ok(after.some(item => item.id === created!.id && item.status === 'CANCELLED'));
  } else {
    console.log('Rezervacija ni CONFIRMED; obstoječi API je ne more preklicati. Preveri jo v agentovem seznamu.');
  }
  console.log('RoomFlow MCP demo: PASS (HTTP backend; stanje podatkov preverjeno prek API)');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Demonstracija ni uspela.');
  process.exitCode = 1;
} finally {
  if (created?.status === 'CONFIRMED' && !cancelled) {
    try { await call('cancel_reservation', { reservationId: created.id }); }
    catch { console.error(`Preveri testno rezervacijo ${created.id}; samodejni preklic ni uspel.`); }
  }
  await client.close();
}
