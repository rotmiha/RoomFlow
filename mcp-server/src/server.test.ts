import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createRoomFlowServer } from './server.js';

const apiKey = 'test-only-not-a-real-credential-123456';
const calls: { method: string; path: string; body: Record<string, unknown>; authorization?: string }[] = [];
let fail = false;
let reservationStatus = 'CONFIRMED';
let booking: Record<string, unknown> | null = null;
const backend = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
  calls.push({ method: req.method!, path: req.url!, body, authorization: req.headers.authorization });
  res.setHeader('Content-Type', 'application/json');
  if (fail) {
    res.statusCode = 409;
    res.end(JSON.stringify({ error: `unsafe response ${apiKey}` }));
  } else if (req.url === '/api/agent/rooms') {
    res.end(JSON.stringify([{ id: 'room-1', name: 'Atlas', capacity: 8 }]));
  } else if (req.url?.includes('/availability?')) {
    res.end(JSON.stringify({ available: true }));
  } else if (req.method === 'POST' && req.url === '/api/agent/reservations') {
    booking = { ...body, id: 'booking-1', status: reservationStatus };
    res.statusCode = 201;
    res.end(JSON.stringify(booking));
  } else if (req.method === 'PATCH') {
    booking = { ...booking, status: 'CANCELLED' };
    res.end(JSON.stringify({ message: 'Rezervacija je preklicana.' }));
  } else {
    res.end(JSON.stringify(booking ? [booking] : []));
  }
});
const client = new Client({ name: 'roomflow-contract-tests', version: '1.0.0' });
let apiUrl: string;
let mcp: ReturnType<typeof createRoomFlowServer>;
const interval = { roomId: 'room-1', start: '2026-12-15T10:00:00+01:00', end: '2026-12-15T11:00:00+01:00' };

beforeAll(async () => {
  await new Promise<void>(resolve => backend.listen(0, '127.0.0.1', resolve));
  const address = backend.address();
  if (!address || typeof address === 'string') throw new Error('Testni HTTP strežnik se ni zagnal.');
  apiUrl = `http://127.0.0.1:${address.port}/api/agent`;
  mcp = createRoomFlowServer({ apiUrl, apiKey, userId: 'agent-1' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([mcp.connect(serverSide), client.connect(clientSide)]);
}, 20_000);
beforeEach(() => { calls.length = 0; fail = false; booking = null; reservationStatus = 'CONFIRMED'; });
afterAll(async () => {
  await client.close();
  await mcp.close();
  await new Promise<void>((resolve, reject) => backend.close(error => error ? reject(error) : resolve()));
});

describe('MCP prek uradnih transportov z nadomeščenim HTTP backendom', () => {
  it('zažene tudi vstopno datoteko kot pravi stdio strežnik', async () => {
    const stdio = new Client({ name: 'roomflow-stdio-test', version: '1.0.0' });
    try {
      await stdio.connect(new StdioClientTransport({
        command: process.execPath,
        args: ['--import', import.meta.resolve('tsx'), fileURLToPath(new URL('./index.ts', import.meta.url))],
        env: { ROOMFLOW_API_URL: apiUrl, ROOMFLOW_API_KEY: apiKey, ROOMFLOW_AGENT_USER_ID: 'agent-1' },
      }));
      expect((await stdio.listTools()).tools).toHaveLength(5);
    } finally { await stdio.close(); }
  });
  it('objavi pet opisanih orodij z JSON shemami ter uporaben resource', async () => {
    const { tools } = await client.listTools();
    expect(tools.map(tool => tool.name).sort()).toEqual([
      'cancel_reservation', 'check_availability', 'create_reservation', 'list_my_reservations', 'list_rooms',
    ]);
    for (const tool of tools) {
      expect(tool.description).toBeTruthy();
      expect(tool.inputSchema.type).toBe('object');
    }
    expect((await client.listResources()).resources[0].uri).toBe('roomflow://model');
    const resource = await client.readResource({ uri: 'roomflow://model' });
    expect(resource.contents[0]).toMatchObject({ mimeType: 'text/markdown', text: expect.stringContaining('BlockedSlot') });
    expect(calls).toHaveLength(0);
  });

  it('prebere, preveri, zapiše, prebere lastne rezervacije in prekliče brez poljubnega userId', async () => {
    expect((await client.callTool({ name: 'list_rooms', arguments: {} })).isError).not.toBe(true);
    await client.callTool({ name: 'check_availability', arguments: interval });
    const created = await client.callTool({ name: 'create_reservation', arguments: { ...interval, purpose: 'SDK test' } });
    expect(created.isError).not.toBe(true);
    expect(calls[2]).toMatchObject({ method: 'POST', path: '/api/agent/reservations', body: { ...interval, userId: 'agent-1', purpose: 'SDK test' } });
    expect((await client.callTool({ name: 'list_my_reservations', arguments: {} })).isError).not.toBe(true);
    expect(calls[3].path).toBe('/api/agent/users/agent-1/reservations');
    await client.callTool({ name: 'cancel_reservation', arguments: { reservationId: 'booking-1' } });
    expect(calls[4]).toMatchObject({ method: 'PATCH', path: '/api/agent/reservations/booking-1/cancel', body: { userId: 'agent-1' } });
    expect(calls.every(call => call.authorization === `Bearer ${apiKey}`)).toBe(true);
    expect(calls[1].path).toContain(encodeURIComponent(interval.start));
  });

  it.each([
    { ...interval, start: 'invalid' }, { ...interval, end: interval.start },
    { ...interval, roomId: '' }, { ...interval, userId: 'other' },
    { ...interval, start: '2026-12-15T10:00:00' },
    { ...interval, start: '2026-02-30T10:00:00Z' },
    { ...interval, purpose: 'x'.repeat(501) },
  ])('zavrne neveljavne argumente brez HTTP zahteve: %j', async args => {
    const result = await client.callTool({ name: 'create_reservation', arguments: args });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
  it('vrne poslovno napako brez skrivnosti in brez samodejne ponovitve pisanja', async () => {
    fail = true;
    const result = await client.callTool({ name: 'create_reservation', arguments: interval });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result)).toContain('409');
    expect(JSON.stringify(result)).not.toContain(apiKey);
    expect(calls).toHaveLength(1);
  });
  it('ohrani PENDING iz backenda in ga ne preimenuje v potrditev', async () => {
    reservationStatus = 'PENDING';
    const result = await client.callTool({ name: 'create_reservation', arguments: interval });
    expect(result.isError).not.toBe(true);
    expect(JSON.stringify(result.content)).toContain('PENDING');
    expect(JSON.stringify(result.content)).not.toContain('CONFIRMED');
  });
});
