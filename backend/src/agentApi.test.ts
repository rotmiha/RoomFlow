import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAgentApi, type AgentAccess } from './agentApi';
import { createApp } from './app';
import type { PrismaClient } from '../generated/prisma/client';

const apiKey = 'test-only-agent-key-with-at-least-32-characters';
const db = {
  room: { findMany: vi.fn(), findFirst: vi.fn() },
  user: { findUnique: vi.fn() },
  reservation: { updateMany: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn() },
  blockedSlot: { count: vi.fn() },
  $transaction: vi.fn(),
};
function app(access: AgentAccess = { apiKey, userId: 'agent-1' }) {
  const server = express();
  server.use('/api/agent', createAgentApi(createApp(db as unknown as PrismaClient), access));
  return server;
}
beforeEach(() => {
  vi.resetAllMocks();
  db.room.findMany.mockResolvedValue([]);
  db.user.findUnique.mockResolvedValue({ id: 'agent-1' });
  db.reservation.findMany.mockResolvedValue([]);
  db.reservation.updateMany.mockResolvedValue({ count: 1 });
  db.room.findFirst.mockResolvedValue({ id: 'room-1' });
  db.reservation.count.mockResolvedValue(0);
  db.blockedSlot.count.mockResolvedValue(0);
  db.reservation.create.mockImplementation(async ({ data }) => ({ id: 'created-1', ...data }));
  db.$transaction.mockImplementation(async fn => fn(db));
});

describe('Agentov vhod na obstoječi RoomFlow API', () => {
  it.each([undefined, 'Bearer wrong', 'Basic credentials'])('zavrne nepooblaščen dostop: %s', async header => {
    const req = request(app()).get('/api/agent/rooms');
    if (header) req.set('Authorization', header);
    expect((await req).status).toBe(401);
    expect(db.room.findMany).not.toHaveBeenCalled();
  });
  it.each([{}, { apiKey, userId: '' }, { apiKey: 'short', userId: 'agent-1' }])('onemogoči nepopolno konfiguracijo', async access => {
    expect((await request(app(access)).get('/api/agent/rooms')).status).toBe(503);
  });
  it('s ključem uporabi obstoječi handler sob', async () => {
    const room = { id: 'room-1', name: 'Atlas' };
    db.room.findMany.mockResolvedValue([room]);
    const res = await request(app()).get('/api/agent/rooms').set('Authorization', `Bearer ${apiKey}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([room]);
  });
  it('dovoli samo seznam rezervacij agentovega računa', async () => {
    const own = await request(app()).get('/api/agent/users/agent-1/reservations').set('Authorization', `Bearer ${apiKey}`);
    expect(own.status).toBe(200);
    const other = await request(app()).get('/api/agent/users/other/reservations').set('Authorization', `Bearer ${apiKey}`);
    expect(other.status).toBe(403);
    expect(db.reservation.findMany).toHaveBeenCalledTimes(1);
    expect(db.reservation.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'agent-1' } }));
  });
  it('veže preklic na agentov ID in ohrani preverjanje lastništva', async () => {
    const res = await request(app()).patch('/api/agent/reservations/booking-1/cancel')
      .set('Authorization', `Bearer ${apiKey}`).send({});
    expect(res.status).toBe(200);
    expect(db.reservation.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'booking-1', userId: 'agent-1', status: 'CONFIRMED' },
    }));
  });
  it('zavrne podtaknjenega uporabnika pred pisanjem', async () => {
    const res = await request(app()).patch('/api/agent/reservations/booking-1/cancel')
      .set('Authorization', `Bearer ${apiKey}`).send({ userId: 'other' });
    expect(res.status).toBe(403);
    expect(db.reservation.updateMany).not.toHaveBeenCalled();
  });
  it('ustvari rezervacijo prek obstoječe transakcije za agentov račun', async () => {
    const res = await request(app()).post('/api/agent/reservations')
      .set('Authorization', `Bearer ${apiKey}`).send({
        roomId: 'room-1', start: '2026-12-15T10:00:00Z', end: '2026-12-15T11:00:00Z',
      });
    expect(res.status).toBe(201);
    expect(res.body.userId).toBe('agent-1');
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
  });
  it('ne prekliče rezervacije drugega uporabnika', async () => {
    db.reservation.updateMany.mockResolvedValue({ count: 0 });
    const res = await request(app()).patch('/api/agent/reservations/other-booking/cancel')
      .set('Authorization', `Bearer ${apiKey}`).send({ userId: 'agent-1' });
    expect(res.status).toBe(404);
  });
  it('ne dovoli novih ali skrbniških poti samodejno', async () => {
    const res = await request(app()).get('/api/agent/health').set('Authorization', `Bearer ${apiKey}`);
    expect(res.status).toBe(404);
  });
  it('zavrne tabelo namesto JSON objekta', async () => {
    const res = await request(app()).post('/api/agent/reservations')
      .set('Authorization', `Bearer ${apiKey}`).send([]);
    expect(res.status).toBe(400);
  });
});
