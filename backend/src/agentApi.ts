import { createHash, timingSafeEqual } from 'node:crypto';
import express, { type RequestHandler } from 'express';

export type AgentAccess = { apiKey?: string; userId?: string };

// Reuse existing handlers after authenticating the dedicated agent principal.
export function createAgentApi(api: RequestHandler, access: AgentAccess) {
  const router = express.Router();
  router.use((req, res, next) => {
    if (!access.apiKey || access.apiKey.length < 32 || /\s/.test(access.apiKey) || !access.userId?.trim()) {
      return res.status(503).json({ error: 'Agentov API ni nastavljen.' });
    }
    const token = /^Bearer (\S+)$/i.exec(req.get('Authorization') ?? '')?.[1];
    const digest = (value: string) => createHash('sha256').update(value).digest();
    if (!token || !timingSafeEqual(digest(token), digest(access.apiKey))) {
      res.set('WWW-Authenticate', 'Bearer');
      return res.status(401).json({ error: 'Neveljaven API ključ.' });
    }
    next();
  });
  router.use(express.json({ limit: '16kb' }));
  router.use((req, res, next) => {
    const ownReservations = `/users/${encodeURIComponent(access.userId!)}/reservations`;
    if (req.method === 'GET' && /^\/users\/[^/]+\/reservations$/.test(req.path)
      && req.path !== ownReservations) {
      return res.status(403).json({ error: 'Dovoljen je samo dostop do agentovih rezervacij.' });
    }
    const read = req.method === 'GET' && (req.path === '/rooms'
      || /^\/rooms\/[^/]+\/availability$/.test(req.path) || req.path === ownReservations);
    const write = (req.method === 'POST' && req.path === '/reservations')
      || (req.method === 'PATCH' && /^\/reservations\/[^/]+\/cancel$/.test(req.path));
    if (!read && !write) {
      return res.status(404).json({ error: 'Operacija agentu ni na voljo.' });
    }
    if (write) {
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({ error: 'Pričakovan je JSON objekt.' });
      }
      if (req.body.userId !== undefined && req.body.userId !== access.userId) {
        return res.status(403).json({ error: 'Agent ne sme uporabljati drugega uporabnika.' });
      }
      req.body.userId = access.userId;
    }
    next();
  });
  router.use(api);
  router.use((_req, res) => res.status(404).json({ error: 'Operacija ne obstaja.' }));
  return router;
}
