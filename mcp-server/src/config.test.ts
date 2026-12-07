import { describe, expect, it } from 'vitest';
import { readConfig } from './config.js';
import { RoomFlowApi } from './api.js';

const env = {
  ROOMFLOW_API_URL: 'http://127.0.0.1:3000/api/agent/',
  ROOMFLOW_API_KEY: 'test-only-not-a-real-credential-123456',
  ROOMFLOW_AGENT_USER_ID: 'agent-1',
};

describe('MCP konfiguracija in varen HTTP odjemalec', () => {
  it('prebere okolje in normalizira končno poševnico', () => {
    expect(readConfig(env).apiUrl).toBe('http://127.0.0.1:3000/api/agent');
  });
  it.each([
    { ROOMFLOW_API_KEY: '' }, { ROOMFLOW_API_KEY: 'short' },
    { ROOMFLOW_API_KEY: 'a key with spaces but more than 32 characters' },
    { ROOMFLOW_AGENT_USER_ID: '' }, { ROOMFLOW_API_URL: 'invalid' },
    { ROOMFLOW_API_URL: 'http://example.org/api/agent' },
    { ROOMFLOW_API_URL: 'https://user:password@example.org/api/agent' },
    { ROOMFLOW_API_URL: 'https://example.org/api/agent?key=secret' },
    { ROOMFLOW_API_URL: 'https://example.org/api/agent#fragment' },
    { ROOMFLOW_API_URL: 'https://example.org/api' },
  ])('zavrne neveljavno konfiguracijo: %j', overrides => {
    expect(() => readConfig({ ...env, ...overrides })).toThrow();
  });
  it('sprejme HTTPS backend', () => {
    expect(readConfig({ ...env, ROOMFLOW_API_URL: 'https://example.org/api/agent' }).apiUrl)
      .toBe('https://example.org/api/agent');
  });
  it('ne vrne skrivnosti iz transportne napake', async () => {
    const api = new RoomFlowApi(readConfig(env), async () => { throw new Error(env.ROOMFLOW_API_KEY); });
    await expect(api.listRooms()).rejects.toThrow('Povezava z RoomFlow ni uspela');
    await api.listRooms().catch(error => expect(String(error)).not.toContain(env.ROOMFLOW_API_KEY));
  });
  it('zavrne neveljaven JSON', async () => {
    const api = new RoomFlowApi(readConfig(env), async () => new Response('not json'));
    await expect(api.listRooms()).rejects.toThrow('neveljaven JSON');
  });
});
